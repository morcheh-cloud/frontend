"use client"

import { X } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { Job } from "@/lib/services"
import { cn } from "@/lib/utils"
import { isActive, useJobList } from "./api"
import {
  doneTitle,
  JobBar,
  JobIcon,
  progressText,
  resultText,
  stateLabels,
  tookText,
} from "./meta"

export type ToastAction = { label: string; onClick: () => void }

const tones = {
  active: { tile: "bg-brand-soft text-brand-strong", text: "text-brand" },
  succeeded: { tile: "bg-success/10 text-success", text: "text-success" },
  failed: {
    tile: "bg-destructive/10 text-destructive",
    text: "text-destructive",
  },
  canceled: { tile: "bg-muted text-muted-foreground", text: "text-ash" },
}

function toneOf(job: Job) {
  if (isActive(job)) return tones.active
  if (job.state === "succeeded") return tones.succeeded
  if (job.state === "canceled") return tones.canceled
  return tones.failed
}

// A background task's toast: what it is, how it went (live while it runs),
// why it failed, and what to do next.
function JobToast({
  id,
  job: initial,
  actions,
}: {
  id: string | number
  job: Job
  actions: ToastAction[]
}) {
  // Follows the job live while it runs; a finished one stays as it was.
  const { data } = useJobList()
  const live = data?.find((j) => j.id === initial.id)
  const job = isActive(initial) && live ? live : initial
  const tone = toneOf(job)
  const active = isActive(job)
  const failed = job.state === "failed" || job.state === "interrupted"
  const title = job.state === "succeeded" ? doneTitle(job.title) : job.title
  const detail =
    job.state === "succeeded"
      ? [resultText(job), tookText(job) && `took ${tookText(job)}`]
          .filter(Boolean)
          .join(" · ")
      : ""

  return (
    <div className="flex w-full min-w-0 items-start gap-3">
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          tone.tile,
        )}
      >
        <JobIcon kind={job.kind} className="size-4" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span
          className={cn(
            "font-label text-[11px] leading-4 tracking-label uppercase",
            tone.text,
          )}
        >
          {active ? "Running in the background" : stateLabels[job.state]}
        </span>
        <p className="line-clamp-2 text-body-sm font-medium break-words">
          {title}
        </p>
        {active && (
          <div className="mt-1 flex flex-col gap-1.5">
            <JobBar job={job} />
            <span className="truncate text-caption text-muted-foreground tabular-nums">
              {progressText(job)}
            </span>
          </div>
        )}
        {detail && (
          <p className="truncate text-caption text-muted-foreground">
            {detail}
          </p>
        )}
        {failed && job.error && (
          <div className="mt-1 rounded-lg border border-border bg-subtle px-2.5 py-2">
            <p
              title={job.error}
              className="line-clamp-3 font-mono text-[12px] leading-[1.5] break-words text-muted-foreground"
            >
              {job.error}
            </p>
          </div>
        )}
        {actions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {actions.map((a, i) => (
              <Button
                key={a.label}
                size="sm"
                variant={i === 0 ? "outline" : "ghost"}
                className="h-8 max-md:h-9"
                onClick={() => {
                  toast.dismiss(id)
                  a.onClick()
                }}
              >
                {a.label}
              </Button>
            ))}
          </div>
        )}
      </div>
      <button
        type="button"
        aria-label="Close"
        onClick={() => toast.dismiss(id)}
        className="absolute end-2 top-2 flex size-7 items-center justify-center rounded-lg text-ash outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 max-md:size-9"
      >
        <X className="size-3.5" />
      </button>
    </div>
  )
}

export function jobToast(
  job: Job,
  actions: ToastAction[],
  duration: number,
): void {
  toast.custom((id) => <JobToast id={id} job={job} actions={actions} />, {
    id: job.id,
    duration,
  })
}
