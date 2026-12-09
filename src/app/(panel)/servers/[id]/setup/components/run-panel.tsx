"use client"

import {
  Bell,
  ChartLine,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  CircleX,
  HeartPulse,
  KeyRound,
  LoaderCircle,
  type LucideIcon,
  NotebookPen,
  Power,
  ScrollText,
  Sparkles,
} from "lucide-react"
import Link from "next/link"

import { useJobLog } from "@/components/jobs/api"
import { useJobActions } from "@/components/jobs/jobs-provider"
import { JobBar } from "@/components/jobs/meta"
import { Button } from "@/components/ui/button"
import type { Job } from "@/lib/services"
import { cn } from "@/lib/utils"
import { usePowerActions } from "../../components/power/power"
import { SectionActions } from "../../components/section-actions"
import { useServerPage } from "../../components/server-page"
import {
  resultsFromLog,
  type SetupResult,
  type StepKey,
  type StepResult,
  stepMeta,
} from "./steps"

// The order the backend runs steps in (server_setup.go setupOrder).
const runOrder = [
  "hostname",
  "clock",
  "swap",
  "upgrade",
  "auto_updates",
  "fail2ban",
  "firewall",
  "ssh",
] as const

type RowState = "pending" | "running" | StepResult["status"]

const rowMeta: Record<
  RowState,
  { icon: LucideIcon; tone: string; label: string }
> = {
  pending: { icon: CircleDashed, tone: "text-ash", label: "Waiting" },
  running: { icon: LoaderCircle, tone: "text-brand", label: "Working" },
  done: { icon: CircleCheck, tone: "text-success", label: "Done" },
  skipped: { icon: CircleMinus, tone: "text-ash", label: "Skipped" },
  failed: { icon: CircleX, tone: "text-destructive", label: "Failed" },
}

export function RunPanel({
  job,
  onClose,
  alerts,
}: {
  job: Job
  onClose: () => void
  alerts?: number
}) {
  const { server, phone, can } = useServerPage()
  const actions = useJobActions()
  const power = usePowerActions()
  const log = useJobLog(job.id, job.state)
  const text = log.data?.log
  const result = (log.data?.result ?? job.result) as SetupResult | undefined
  const finished = !!job.finished_at
  const running = job.state === "running" || job.state === "queued"

  // Which steps: the result, else the job's first log line.
  const fromLog = /^Steps: (.+)$/m.exec(text ?? "")?.[1]?.split(" ") ?? []
  const steps: string[] = result?.steps?.map((r) => r.step) ?? fromLog
  const logged = resultsFromLog(text)
  const outcome = new Map(result?.steps?.map((r) => [r.step, r]) ?? [])
  const current =
    running && job.progress.items_total
      ? (steps[job.progress.items] ?? null)
      : null

  const rows = runOrder
    .filter((k) => steps.includes(k))
    .map((k) => {
      const r = outcome.get(k) ?? logged.get(k)
      const state: RowState = r
        ? r.status
        : k === current
          ? "running"
          : finished
            ? "skipped"
            : "pending"
      return { key: k as StepKey, state, message: r?.message }
    })
  const failed = rows.filter((r) => r.state === "failed").length
  const doneCount = rows.filter((r) => r.state === "done").length
  const reboot = !!result?.reboot_required

  const title = running
    ? `Setting up ${server.name}`
    : job.state === "canceled"
      ? "Stopped"
      : job.state === "interrupted"
        ? "Interrupted: Morche stopped while it ran"
        : failed
          ? `${failed} of ${rows.length} step${rows.length === 1 ? "" : "s"} failed`
          : `${server.name} is set up`
  const sub = running
    ? "It keeps going on the server if you leave this page."
    : failed
      ? "The other steps went through. Open the log to see why, fix it, then run the failed ones again."
      : `${doneCount} step${doneCount === 1 ? "" : "s"} done${rows.length - doneCount ? `, ${rows.length - doneCount} had nothing to do` : ""}.`

  const toolbar = (
    <SectionActions>
      <p className="me-auto self-center truncate text-caption text-muted-foreground max-md:hidden">
        {job.title}
      </p>
      <Button
        variant="outline"
        className="max-md:h-11 max-md:flex-1"
        onClick={() => actions.show(job.id)}
      >
        <ScrollText />
        Log
      </Button>
      {finished && (
        <Button className="max-md:h-11 max-md:flex-1" onClick={onClose}>
          {failed ? "Back to the steps" : "Done"}
        </Button>
      )}
    </SectionActions>
  )

  return (
    <>
      {toolbar}
      <div
        className={cn(
          "grid grid-cols-[minmax(0,1fr)] items-start gap-6",
          !phone && "xl:grid-cols-[minmax(0,1fr)_22rem]",
          phone && "px-4 pt-4 pb-6",
        )}
      >
        <section
          aria-live="polite"
          className="flex min-w-0 flex-col gap-5 md:rounded-2xl md:border md:border-border md:bg-card md:p-6 md:shadow-sm xl:p-8"
        >
          <header className="flex items-start gap-4">
            <span
              className={cn(
                "flex size-11 shrink-0 items-center justify-center rounded-2xl",
                running
                  ? "bg-brand-soft text-brand-strong"
                  : failed || job.state !== "succeeded"
                    ? "bg-destructive/10 text-destructive"
                    : "bg-success/10 text-success",
              )}
            >
              {running ? (
                <LoaderCircle className="size-5 animate-spin" />
              ) : failed || job.state !== "succeeded" ? (
                <CircleX className="size-5" />
              ) : (
                <Sparkles className="size-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-subheading font-normal">{title}</h2>
              <p className="mt-0.5 text-body-sm text-muted-foreground">{sub}</p>
            </div>
          </header>
          {running && <JobBar job={job} />}

          <ol className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {alerts ? (
              <Row
                icon={Bell}
                title="Alerts"
                state="done"
                message={`Added ${alerts} alert rule${alerts === 1 ? "" : "s"}`}
              />
            ) : null}
            {rows.map((r) => (
              <Row
                key={r.key}
                icon={stepMeta[r.key].icon}
                title={stepMeta[r.key].title}
                state={r.state}
                message={
                  r.state === "running"
                    ? job.progress.current || job.progress.phase
                    : r.message
                }
                mono={r.state === "running"}
              />
            ))}
          </ol>

          {reboot && (
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-warning/40 bg-warning/5 px-4 py-3">
              <Power className="size-5 shrink-0 text-warning" />
              <p className="min-w-0 flex-1 text-body-sm">
                <span className="font-medium">
                  A restart finishes the updates.
                </span>{" "}
                <span className="text-muted-foreground">
                  The new kernel or libraries load only then.
                </span>
              </p>
              {can("engineer") && (
                <Button
                  variant="outline"
                  className="max-md:h-11 max-md:w-full"
                  onClick={() => power.ask("reboot")}
                >
                  Restart…
                </Button>
              )}
            </div>
          )}
        </section>

        <NextIdeas serverId={server.id} finished={finished} />
      </div>
    </>
  )
}

function Row({
  icon: Icon,
  title,
  state,
  message,
  mono,
}: {
  icon: LucideIcon
  title: string
  state: RowState
  message?: string
  mono?: boolean
}) {
  const m = rowMeta[state]
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-3">
      <Icon className="size-5 shrink-0 text-ash" />
      <div className="min-w-0 flex-1">
        <p className="text-body-sm font-medium">{title}</p>
        {message && (
          <p
            className={cn(
              "truncate text-caption text-muted-foreground",
              mono && "font-mono",
              state === "failed" && "whitespace-normal text-destructive",
            )}
            title={message}
          >
            {message}
          </p>
        )}
      </div>
      <span
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 text-caption",
          m.tone,
        )}
      >
        <m.icon
          className={cn("size-4", state === "running" && "animate-spin")}
        />
        {m.label}
      </span>
    </li>
  )
}

// What usually comes after the basics, as links to the pages that do it.
function NextIdeas({
  serverId,
  finished,
}: {
  serverId: string
  finished: boolean
}) {
  const ideas: {
    icon: LucideIcon
    title: string
    body: string
    href: string
  }[] = [
    {
      icon: HeartPulse,
      title: "Watch what it serves",
      body: "A monitor checks a website or port from outside and tells you when it stops answering.",
      href: `/servers/${serverId}/monitors`,
    },
    {
      icon: ChartLine,
      title: "See its numbers",
      body: "CPU, memory, disk and network over time, with the alert rules beside them.",
      href: `/servers/${serverId}/metrics`,
    },
    {
      icon: KeyRound,
      title: "Give your team their own logins",
      body: "One user per person with sudo, instead of a shared password.",
      href: `/servers/${serverId}/users`,
    },
    {
      icon: NotebookPen,
      title: "Write down what it's for",
      body: "A pinned note on the overview: owner, purpose, how to restart the app.",
      href: `/servers/${serverId}/notes`,
    },
  ]
  return (
    <aside className="flex flex-col gap-3">
      <h3 className="font-label text-caption tracking-label text-ash uppercase">
        {finished ? "What next" : "While you wait"}
      </h3>
      {ideas.map((i) => (
        <Link
          key={i.title}
          href={i.href}
          className="flex gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm transition-colors outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
            <i.icon className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-body-sm font-medium">{i.title}</span>
            <span className="block text-caption text-muted-foreground">
              {i.body}
            </span>
          </span>
        </Link>
      ))}
    </aside>
  )
}
