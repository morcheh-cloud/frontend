"use client"

import { type ComponentProps, useEffect, useRef } from "react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

// The 6-digit code from an authenticator app. With `recovery` it takes a
// recovery code (letters and a dash) instead. `onComplete` fires once six
// digits are in, so people don't have to press the button.
export function CodeInput({
  value,
  onChange,
  onComplete,
  recovery = false,
  autoFocus = false,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string
  onChange: (value: string) => void
  onComplete?: (code: string) => void
  recovery?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)

  // With a mouse only: on phones the keyboard would cover the screen at once.
  useEffect(() => {
    if (autoFocus && window.matchMedia("(pointer: fine)").matches) {
      ref.current?.focus()
    }
  }, [autoFocus])

  return (
    <Input
      ref={ref}
      {...props}
      value={value}
      onChange={(e) => {
        if (recovery) {
          onChange(e.target.value.toUpperCase().slice(0, 16))
          return
        }
        // Pasted "123 456" or "123-456" still works.
        const digits = e.target.value.replace(/\D/g, "").slice(0, 6)
        onChange(digits)
        if (digits.length === 6 && digits !== value) onComplete?.(digits)
      }}
      inputMode={recovery ? "text" : "numeric"}
      autoComplete="one-time-code"
      autoCapitalize={recovery ? "characters" : "none"}
      autoCorrect="off"
      spellCheck={false}
      enterKeyHint="go"
      placeholder={recovery ? "XXXXX-XXXXX" : "000000"}
      maxLength={recovery ? 16 : 6}
      className={cn(
        "h-12 text-center font-mono text-subheading tracking-[0.4em] placeholder:text-mist md:h-12",
        recovery && "tracking-[0.15em]",
        className,
      )}
    />
  )
}
