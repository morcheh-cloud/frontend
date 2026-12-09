"use client"

import { Check, Copy, Download } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

// One-time codes, shown once. Done stays off until they say they kept them.
export function RecoveryCodes({
  codes,
  account,
  doneLabel = "Done",
  onDone,
}: {
  codes: string[]
  account: string
  doneLabel?: string
  onDone: () => void
}) {
  const [saved, setSaved] = useState(false)
  const [copied, setCopied] = useState(false)
  const text = codes.join("\n")

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Couldn't copy. Select the codes and copy them by hand.")
    }
  }

  function download() {
    const body = [
      `Morche recovery codes for ${account}`,
      `Made ${new Date().toLocaleString()}`,
      "",
      "Each code signs you in once, instead of the authenticator app.",
      "",
      ...codes,
      "",
    ].join("\n")
    const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }))
    const a = document.createElement("a")
    a.href = url
    a.download = "morche-recovery-codes.txt"
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body-sm text-muted-foreground">
        If you lose your phone, each of these signs you in once instead of the
        app. Keep them in a password manager or somewhere safe:{" "}
        <span className="font-medium text-foreground">
          they won't be shown again.
        </span>
      </p>
      <ol className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-2xl border border-border bg-subtle p-4 font-mono text-body-sm select-all">
        {codes.map((c) => (
          <li key={c} className="text-center tracking-wider">
            {c}
          </li>
        ))}
      </ol>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="max-md:h-11" onClick={copy}>
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy"}
        </Button>
        <Button variant="outline" className="max-md:h-11" onClick={download}>
          <Download />
          Download
        </Button>
      </div>
      <Label className="font-normal">
        <Checkbox checked={saved} onCheckedChange={(on) => setSaved(on)} />
        I've saved these codes
      </Label>
      <Button size="lg" disabled={!saved} onClick={onDone}>
        {doneLabel}
      </Button>
    </div>
  )
}
