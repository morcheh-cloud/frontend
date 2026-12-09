"use client"

import { useMutation } from "@tanstack/react-query"
import { ArrowLeft, CircleAlert, LoaderCircle, Smartphone } from "lucide-react"
import { type SubmitEvent, useState } from "react"

import { CodeInput } from "@/components/two-factor/code-input"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { ApiError, api, fieldErrors } from "@/lib/api"
import type { PanelUser } from "@/lib/services"

// After a right password, for an account with an authenticator app: the code
// (or a recovery code). The attempt is held in an HttpOnly cookie for five
// minutes; after that, or too many wrong codes, it starts over.
export function TwoFactorStep({
  onSignedIn,
  onStartOver,
}: {
  onSignedIn: (user: PanelUser) => void
  onStartOver: (timedOut: boolean) => void
}) {
  const [code, setCode] = useState("")
  const [recovery, setRecovery] = useState(false)

  const check = useMutation({
    mutationFn: (value: string) => api.auth.authLoginTwoFactor({ code: value }),
    onSuccess: (result) => {
      if (result.user) onSignedIn(result.user)
    },
    onError: (error) => {
      setCode("")
      // The attempt ran out (time or tries): back to the password.
      if (error instanceof ApiError && error.status === 401) onStartOver(true)
    },
  })

  const submit = (value = code) => {
    if (check.isPending) return
    if (recovery ? value.trim().length >= 10 : value.length === 6) {
      check.mutate(value)
    }
  }

  const error = check.error
  const message =
    error instanceof ApiError
      ? (fieldErrors(error).code ?? error.message)
      : error
        ? "Couldn't reach the server. Check your connection and try again."
        : null

  return (
    <form
      onSubmit={(e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault()
        submit()
      }}
      noValidate
      className="flex flex-col gap-5"
    >
      <div className="flex items-start gap-3">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
          <Smartphone className="size-5" />
        </div>
        <p className="text-body-sm text-muted-foreground">
          {recovery
            ? "Enter one of the recovery codes you saved when you set up the app. Each works once."
            : "Open your authenticator app and enter the 6-digit code it shows for Morche."}
        </p>
      </div>

      {message && (
        <div
          role="alert"
          className="flex gap-2.5 rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2.5 text-body-sm text-foreground"
        >
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
          <p>{message}</p>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor="two-factor-code">
          {recovery ? "Recovery code" : "Code"}
        </Label>
        <CodeInput
          id="two-factor-code"
          name="code"
          autoFocus
          recovery={recovery}
          value={code}
          onChange={setCode}
          onComplete={submit}
          disabled={check.isPending}
          aria-invalid={message ? true : undefined}
        />
      </div>

      <Button
        type="submit"
        size="lg"
        className="w-full"
        disabled={
          check.isPending ||
          (recovery ? code.trim().length < 10 : code.length !== 6)
        }
      >
        {check.isPending ? (
          <>
            <LoaderCircle className="animate-spin" />
            Checking…
          </>
        ) : (
          "Sign in"
        )}
      </Button>

      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-1.5 text-body-sm text-muted-foreground outline-none hover:text-foreground focus-visible:underline md:min-h-0"
          onClick={() => onStartOver(false)}
        >
          <ArrowLeft className="size-4" />
          Back
        </button>
        <button
          type="button"
          className="inline-flex min-h-11 items-center text-body-sm font-medium text-brand underline-offset-4 outline-none hover:underline focus-visible:underline md:min-h-0"
          onClick={() => {
            setRecovery((r) => !r)
            setCode("")
            check.reset()
          }}
        >
          {recovery ? "Use the app instead" : "Lost your phone?"}
        </button>
      </div>
    </form>
  )
}
