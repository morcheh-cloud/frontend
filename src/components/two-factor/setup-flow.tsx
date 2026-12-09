"use client"

import { Check, Copy, ExternalLink, LoaderCircle } from "lucide-react"
import { QRCodeSVG } from "qrcode.react"
import { type FormEvent, useState } from "react"

import { Field } from "@/components/field"
import { SecretInput } from "@/components/secret-input"
import { Button } from "@/components/ui/button"
import { useIsPhone } from "@/hooks/useIsPhone"
import { fieldErrors } from "@/lib/api"
import { useEnableTwoFactor, useSetupTwoFactor } from "./api"
import { CodeInput, CurrentCode } from "./code-input"
import { RecoveryCodes } from "./recovery-codes"

export const APPS_HINT =
  "Google Authenticator, Microsoft Authenticator, 1Password, Bitwarden, Authy or any app that makes 6-digit codes."

// Password → scan the QR code → type a code → keep the recovery codes.
// Nothing changes on the account until a code from the new app comes back,
// so this also moves the sign-in to a new phone. `onDone` runs only after the
// recovery codes were seen: the caller refreshes the user then, since that
// can take this screen away.
export function TwoFactorSetupFlow({
  moving = false,
  onDone,
}: {
  moving?: boolean
  onDone: () => void
}) {
  const setup = useSetupTwoFactor()
  const enable = useEnableTwoFactor()
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  // Moving: a code from the app in use now, too.
  const [current, setCurrent] = useState("")

  if (enable.data && setup.data) {
    return (
      <RecoveryCodes
        codes={enable.data.codes}
        account={setup.data.account}
        onDone={onDone}
      />
    )
  }

  if (!setup.data) {
    const errors = fieldErrors(setup.error)
    const submit = (e: FormEvent) => {
      e.preventDefault()
      setup.mutate(
        { password, code: moving ? current : undefined },
        {
          onSettled: () => setPassword(""),
          onError: (err) => {
            if (fieldErrors(err).code) setCurrent("")
          },
        },
      )
    }
    return (
      <form onSubmit={submit} className="flex flex-col gap-4">
        <p className="text-body-sm text-muted-foreground">
          {moving
            ? "Your current app keeps working until the new one gives its first code."
            : "After your password, Morche will ask for a 6-digit code from an app on your phone. Someone who learns your password still can't get in."}
        </p>
        <Field
          label="Your password"
          hint="To make sure it's you."
          error={
            errors.password ??
            (setup.error && !errors.password && !errors.code
              ? setup.error.message
              : undefined)
          }
        >
          {(field) => (
            <SecretInput
              {...field}
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          )}
        </Field>
        {moving && (
          <CurrentCode
            value={current}
            onChange={setCurrent}
            error={errors.code}
          />
        )}
        <Button
          type="submit"
          size="lg"
          disabled={!password || (moving && !current) || setup.isPending}
        >
          {setup.isPending && <LoaderCircle className="animate-spin" />}
          Continue
        </Button>
      </form>
    )
  }

  const errors = fieldErrors(enable.error)
  const codeError =
    errors.code ?? (enable.error ? enable.error.message : undefined)
  const confirm = (value = code) => {
    if (value.length === 6 && !enable.isPending) enable.mutate(value)
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        confirm()
      }}
      className="flex flex-col gap-5"
    >
      <Scan uri={setup.data.uri} secret={setup.data.secret} />
      <Field
        label="Code from the app"
        hint={`The app lists it as ${setup.data.issuer} (${setup.data.account}).`}
        error={codeError}
      >
        {(field) => (
          <CodeInput
            {...field}
            autoFocus
            value={code}
            onChange={(v) => {
              setCode(v)
              if (enable.error) enable.reset()
            }}
            onComplete={confirm}
          />
        )}
      </Field>
      <Button
        type="submit"
        size="lg"
        disabled={code.length !== 6 || enable.isPending}
      >
        {enable.isPending && <LoaderCircle className="animate-spin" />}
        {moving ? "Use this app" : "Turn on"}
      </Button>
    </form>
  )
}

// The QR code, the key to type by hand and, on phones (which can't scan their
// own screen), a link straight into the authenticator app.
function Scan({ uri, secret }: { uri: string; secret: string }) {
  const phone = useIsPhone()
  const [copied, setCopied] = useState(false)
  const grouped = secret.match(/.{1,4}/g)?.join(" ") ?? secret
  async function copy() {
    await navigator.clipboard.writeText(secret).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <div className="flex flex-col gap-4">
      <ol className="flex list-decimal flex-col gap-1 ps-5 text-body-sm text-muted-foreground">
        <li>Open your authenticator app. {APPS_HINT}</li>
        <li>
          {phone
            ? "Add it with the button below, or type the key in the app."
            : "Add an account and scan this code."}
        </li>
        <li>Type the 6-digit code it shows.</li>
      </ol>
      {phone && (
        <Button
          variant="outline"
          className="h-11"
          render={<a href={uri} />}
          nativeButton={false}
        >
          <ExternalLink />
          Add to authenticator app
        </Button>
      )}
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-border p-4 sm:flex-row sm:items-center">
        {/* A QR code is a picture that must stay dark on light to scan, in
            both themes, like the distro logos. */}
        <div className="shrink-0 rounded-lg bg-white p-2">
          <QRCodeSVG
            value={uri}
            size={phone ? 136 : 152}
            marginSize={0}
            fgColor="#1c2024"
            bgColor="#ffffff"
            title="QR code for your authenticator app"
          />
        </div>
        <div className="flex min-w-0 flex-col gap-1.5 self-stretch sm:justify-center">
          <p className="text-caption text-muted-foreground">
            Can't scan? Type this key:
          </p>
          <p className="font-mono text-body-sm break-words select-all">
            {grouped}
          </p>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-fit max-md:h-11"
            onClick={copy}
          >
            {copied ? <Check /> : <Copy />}
            {copied ? "Copied" : "Copy key"}
          </Button>
        </div>
      </div>
    </div>
  )
}
