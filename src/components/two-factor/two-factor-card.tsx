"use client"

import {
  KeyRound,
  LoaderCircle,
  ShieldCheck,
  ShieldOff,
  Smartphone,
} from "lucide-react"
import { type FormEvent, useState } from "react"
import { toast } from "sonner"

import { Field } from "@/components/field"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { SecretInput } from "@/components/secret-input"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { useOpen } from "@/hooks/useOpen"
import { fieldErrors } from "@/lib/api"
import { cn } from "@/lib/utils"
import {
  useDisableTwoFactor,
  useNewRecoveryCodes,
  useRefreshTwoFactor,
  useTwoFactor,
} from "./api"
import { CodeInput, CurrentCode } from "./code-input"
import { RecoveryCodes } from "./recovery-codes"
import { TwoFactorSetupFlow } from "./setup-flow"

// Account › Two-step sign-in: state, set up / move / new codes / turn off.
export function TwoFactorCard({ username }: { username: string }) {
  const state = useTwoFactor()
  const refresh = useRefreshTwoFactor()
  const [setupOpen, setSetupOpen] = useOpen("two-factor-setup")
  const [codesOpen, setCodesOpen] = useOpen("two-factor-codes")
  const [offOpen, setOffOpen] = useOpen("two-factor-off")
  // A fresh flow each time the dialog opens.
  const [nonce, setNonce] = useState(0)

  if (state.isPending) return <Skeleton className="h-24 rounded-2xl" />
  if (state.isError)
    return (
      <p className="text-body-sm text-destructive">
        Couldn't load it: {state.error.message}
      </p>
    )
  const s = state.data
  const low = s.enabled && s.recovery_left <= 3

  const openSetup = () => {
    setNonce((n) => n + 1)
    setSetupOpen(true)
  }
  const closeSetup = (open: boolean) => {
    setSetupOpen(open)
    // Closed half-way after turning it on: still show the new state.
    if (!open) refresh()
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-start gap-3 rounded-2xl border border-border p-4">
        <div
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-lg",
            s.enabled
              ? "bg-success/10 text-success"
              : "bg-muted text-muted-foreground",
          )}
        >
          {s.enabled ? (
            <ShieldCheck className="size-5" />
          ) : (
            <ShieldOff className="size-5" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-medium">
            {s.enabled ? "On" : "Off"}
            {s.required && (
              <span className="ms-2 rounded-full bg-brand-soft px-2 py-0.5 font-label text-caption tracking-label text-brand-strong uppercase">
                Required
              </span>
            )}
          </p>
          <p className="text-body-sm text-muted-foreground">
            {s.enabled
              ? `Since ${new Date(s.enabled_at ?? "").toLocaleDateString(undefined, { dateStyle: "medium" })}. Signing in asks for a code from your authenticator app.`
              : "Only your password protects this account."}
          </p>
          {s.enabled && (
            <p
              className={cn(
                "mt-2 flex items-center gap-1.5 text-body-sm",
                low ? "text-warning" : "text-muted-foreground",
              )}
            >
              <KeyRound className="size-4 shrink-0" />
              {s.recovery_left} of {s.recovery_total} recovery codes left
              {low && " — make new ones"}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 max-md:flex-col">
        {s.enabled ? (
          <>
            <Button
              variant="outline"
              className="max-md:h-11"
              onClick={openSetup}
            >
              <Smartphone />
              Move to a new phone
            </Button>
            <Button
              variant={low ? "default" : "outline"}
              className="max-md:h-11"
              onClick={() => {
                setNonce((n) => n + 1)
                setCodesOpen(true)
              }}
            >
              <KeyRound />
              New recovery codes
            </Button>
            {!s.required && (
              <Button
                variant="ghost"
                className="text-destructive hover:text-destructive max-md:h-11"
                onClick={() => {
                  setNonce((n) => n + 1)
                  setOffOpen(true)
                }}
              >
                Turn off
              </Button>
            )}
          </>
        ) : (
          <Button className="max-md:h-11" onClick={openSetup}>
            <ShieldCheck />
            Set up an authenticator app
          </Button>
        )}
      </div>

      <ResponsiveDialog
        open={setupOpen}
        onOpenChange={closeSetup}
        title={s.enabled ? "Move to a new phone" : "Set up two-step sign-in"}
        className="sm:max-w-lg"
      >
        <TwoFactorSetupFlow
          key={nonce}
          moving={s.enabled}
          onDone={() => {
            closeSetup(false)
            toast.success(
              s.enabled
                ? "Your new phone signs you in now"
                : "Two-step sign-in is on",
            )
          }}
        />
      </ResponsiveDialog>

      <ResponsiveDialog
        open={codesOpen}
        onOpenChange={setCodesOpen}
        title="New recovery codes"
        description="Your old codes stop working."
      >
        <NewCodes
          key={nonce}
          account={username}
          onDone={() => setCodesOpen(false)}
        />
      </ResponsiveDialog>

      <ResponsiveDialog
        open={offOpen}
        onOpenChange={setOffOpen}
        title="Turn off two-step sign-in?"
        description="Only your password will protect this account, and your recovery codes stop working."
      >
        <TurnOff
          key={nonce}
          onDone={() => {
            setOffOpen(false)
            toast.success("Two-step sign-in is off")
          }}
        />
      </ResponsiveDialog>
    </div>
  )
}

function NewCodes({
  account,
  onDone,
}: {
  account: string
  onDone: () => void
}) {
  const make = useNewRecoveryCodes()
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  if (make.data) {
    return (
      <RecoveryCodes
        codes={make.data.codes}
        account={account}
        onDone={onDone}
      />
    )
  }
  const errors = fieldErrors(make.error)
  const submit = (e: FormEvent) => {
    e.preventDefault()
    make.mutate(
      { password, code },
      { onSettled: () => setPassword(""), onError: () => setCode("") },
    )
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field
        label="Your password"
        error={
          errors.password ??
          (make.error && !errors.code ? make.error.message : undefined)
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
      <CurrentCode value={code} onChange={setCode} error={errors.code} />
      <Button
        type="submit"
        size="lg"
        disabled={!password || !code || make.isPending}
      >
        {make.isPending && <LoaderCircle className="animate-spin" />}
        Make new codes
      </Button>
    </form>
  )
}

function TurnOff({ onDone }: { onDone: () => void }) {
  const off = useDisableTwoFactor()
  const [password, setPassword] = useState("")
  const [code, setCode] = useState("")
  const [recovery, setRecovery] = useState(false)
  const errors = fieldErrors(off.error)
  const general =
    off.error && !errors.password && !errors.code ? off.error.message : null
  const submit = (e: FormEvent) => {
    e.preventDefault()
    off.mutate({ password, code }, { onSuccess: onDone })
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {general && (
        <p role="alert" className="text-body-sm text-destructive">
          {general}
        </p>
      )}
      <Field label="Your password" error={errors.password}>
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
      <Field
        label={recovery ? "A recovery code" : "Code from the app"}
        error={errors.code}
      >
        {(field) => (
          <CodeInput
            {...field}
            recovery={recovery}
            value={code}
            onChange={setCode}
          />
        )}
      </Field>
      <button
        type="button"
        className="-mt-2 w-fit text-body-sm font-medium text-brand underline-offset-4 hover:underline max-md:min-h-11"
        onClick={() => {
          setRecovery((r) => !r)
          setCode("")
        }}
      >
        {recovery
          ? "Use the app instead"
          : "Lost the phone? Use a recovery code"}
      </button>
      <Button
        type="submit"
        size="lg"
        variant="destructive"
        disabled={!password || !code || off.isPending}
      >
        {off.isPending && <LoaderCircle className="animate-spin" />}
        Turn off
      </Button>
    </form>
  )
}
