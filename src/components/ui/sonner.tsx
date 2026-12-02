"use client"

import {
  CircleAlert,
  CircleCheck,
  Info,
  Loader2,
  TriangleAlert,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

import { useTheme } from "@/components/theme"

// Our own toast look (sonner unstyled): a card with a tinted icon tile, title,
// a clamped description and the action beside it. Desktop: bottom right.
// Phones: full width, above the tab bar.
const Toaster = ({ ...props }: ToasterProps) => {
  const { resolved } = useTheme()
  return (
    <Sonner
      theme={resolved}
      position="bottom-right"
      gap={10}
      visibleToasts={4}
      closeButton
      offset={20}
      mobileOffset={{
        bottom: "calc(4rem + env(safe-area-inset-bottom) + 0.5rem)",
        left: 12,
        right: 12,
      }}
      className="toaster group"
      icons={{
        success: <CircleCheck className="size-4" />,
        info: <Info className="size-4" />,
        warning: <TriangleAlert className="size-4" />,
        error: <CircleAlert className="size-4" />,
        loading: <Loader2 className="size-4 animate-spin" />,
      }}
      style={{ "--width": "380px" } as React.CSSProperties}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "group/toast flex w-(--width) items-start gap-3 overflow-hidden rounded-2xl border border-border bg-popover p-3.5 pe-10 text-popover-foreground shadow-md max-[600px]:w-full *:transition-opacity data-[expanded=false]:data-[front=false]:*:opacity-0",
          icon: "mt-px flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground group-data-[type=error]/toast:bg-destructive/10 group-data-[type=error]/toast:text-destructive group-data-[type=info]/toast:bg-brand-soft group-data-[type=info]/toast:text-brand-strong group-data-[type=loading]/toast:bg-brand-soft group-data-[type=loading]/toast:text-brand-strong group-data-[type=success]/toast:bg-success/10 group-data-[type=success]/toast:text-success group-data-[type=warning]/toast:bg-warning/10 group-data-[type=warning]/toast:text-warning [&>svg]:m-0",
          content: "flex min-w-0 flex-1 flex-col gap-0.5 py-1.5",
          title: "text-body-sm font-medium break-words",
          description:
            "line-clamp-3 text-caption break-words text-muted-foreground",
          actionButton:
            "mt-0.5 h-8 shrink-0 self-start rounded-lg bg-muted px-3 text-caption font-medium text-foreground outline-none hover:bg-mist focus-visible:ring-3 focus-visible:ring-ring/50",
          cancelButton:
            "mt-0.5 h-8 shrink-0 self-start rounded-lg px-3 text-caption font-medium text-muted-foreground outline-none hover:bg-muted",
          closeButton:
            "absolute end-2 top-2 flex size-7 items-center justify-center rounded-lg text-ash outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 [&>svg]:size-3.5",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
