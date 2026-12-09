"use client"

import { useQueryClient } from "@tanstack/react-query"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  ClipboardList,
  ListChecks,
  LoaderCircle,
  type LucideIcon,
  Play,
  RefreshCw,
  RotateCcw,
  TriangleAlert,
} from "lucide-react"
import { type ReactNode, useEffect, useState } from "react"
import { toast } from "sonner"
import {
  alertRuleKeys,
  useChannels,
  useServerAlertRules,
} from "@/app/(panel)/alerts/api"
import { Callout } from "@/app/(panel)/cronjobs/components/editor-parts"
import { useAccess } from "@/components/auth/auth"
import { atLeast } from "@/components/auth/level"
import { BottomSheet, SheetAction } from "@/components/bottom-sheet"
import { useDemo } from "@/components/demo/demo"
import { isActive, useJobList } from "@/components/jobs/api"
import { useJobActions } from "@/components/jobs/jobs-provider"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useOpen } from "@/hooks/useOpen"
import type { Job, ServerSetup } from "@/lib/services"
import { cn } from "@/lib/utils"
import { Empty, Loading } from "../../components/parts"
import { usePowerActions } from "../../components/power/power"
import { SectionActions } from "../../components/section-actions"
import { useServerPage } from "../../components/server-page"
import {
  setupKeys,
  useAddAlertRules,
  useRunSetup,
  useServerSetup,
} from "../api"
import { RunPanel } from "./run-panel"
import { StepOptions } from "./step-panels"
import {
  type AlertKey,
  alertBodies,
  coveredAlerts,
  type Draft,
  initialDraft,
  type StepInfo,
  type StepKey,
  type StepState,
  serverSteps,
  setupBody,
  stepInfo,
  stepKeys,
  stepMeta,
  stepProblem,
  summaryOf,
} from "./steps"

// localStorage: the last setup job whose results were closed, per server.
const seenKey = (id: string) => `morche.setup.seen.${id}`

export function SetupView() {
  const { server, phone } = useServerPage()
  const q = useServerSetup(server.id)
  const rules = useServerAlertRules(server.id)
  const jobs = useJobList()
  const [shown, setShown] = useState<string | null>(null)
  const [seen, setSeen] = useState<string | null>(null)
  useEffect(
    () => setSeen(localStorage.getItem(seenKey(server.id))),
    [server.id],
  )

  // The run on screen: one this tab started, one under way, or the last one
  // that ended within the hour and wasn't closed.
  const mine = (j: Job) =>
    j.kind === "server-setup" && j.refs.includes(server.id)
  const job =
    jobs.data?.find((j) => j.id === shown) ??
    jobs.data?.find((j) => mine(j) && isActive(j)) ??
    jobs.data?.find(
      (j) =>
        mine(j) &&
        j.id !== seen &&
        !!j.finished_at &&
        Date.now() - Date.parse(j.finished_at) < 3_600_000,
    )

  const close = (j: Job) => {
    localStorage.setItem(seenKey(server.id), j.id)
    setSeen(j.id)
    setShown(null)
    q.refetch()
  }

  const refresh = (
    <Button
      variant="outline"
      size="icon"
      className="max-md:size-11 md:size-9"
      aria-label="Check again"
      title="Check again"
      disabled={q.isFetching}
      onClick={() => q.refetch()}
    >
      <RefreshCw className={cn(q.isFetching && "animate-spin")} />
    </Button>
  )

  if (job)
    return (
      <RunPanel
        job={job}
        onClose={() => close(job)}
        alerts={alertsDone.current.get(job.id)}
      />
    )

  if (!q.data)
    return (
      <>
        <SectionActions>{refresh}</SectionActions>
        <div className="flex flex-col gap-4 max-md:gap-0 max-md:pb-6">
          {q.error ? (
            <Empty
              icon={TriangleAlert}
              title="Couldn't look the server over"
              body={q.error.message}
              className="max-md:mt-4"
              action={
                <Button variant="outline" onClick={() => q.refetch()}>
                  Try again
                </Button>
              }
            />
          ) : (
            <Loading phone={phone} />
          )}
        </div>
      </>
    )

  return (
    <Wizard
      key={q.data.checked_at}
      s={q.data}
      rules={rules.data}
      refresh={refresh}
      onStarted={(id) => setShown(id)}
    />
  )
}

// Alert rules the wizard added, by the job they went with ("" = no job), to
// list them with its results.
const alertsDone = { current: new Map<string, number>() }

function useCanAlerts(workspaceId: string) {
  const access = useAccess()
  const demo = useDemo()
  return !demo && atLeast(access.workspaceLevel(workspaceId), "engineer")
}

type At = StepKey | "review"

function Wizard({
  s,
  rules,
  refresh,
  onStarted,
}: {
  s: ServerSetup
  rules: Parameters<typeof coveredAlerts>[0]
  refresh: ReactNode
  onStarted: (job: string) => void
}) {
  const { server, phone, can } = useServerPage()
  const canAlerts = useCanAlerts(server.workspace_id)
  const info = stepInfo(s, rules, canAlerts)
  const covered = coveredAlerts(rules)
  const [d, setD] = useState<Draft>(() => initialDraft(s, info, server.name))
  const set = (patch: Partial<Draft>) => setD((x) => ({ ...x, ...patch }))
  const first = stepKeys.find((k) => info[k].state === "todo") ?? stepKeys[0]
  const [at, setAt] = useState<At>(first)
  const order: At[] = [...stepKeys, "review"]
  const i = order.indexOf(at)
  const go = (to: At) => {
    setAt(to)
    if (phone) window.scrollTo({ top: 0 })
  }
  const editable = can("engineer")

  const picked = stepKeys.filter((k) => d.pick[k] && pickable(k, info))
  const problems = picked.filter((k) => stepProblem(k, d, s))
  const done = stepKeys.filter((k) => info[k].state === "done").length
  const applicable = stepKeys.filter(
    (k) => info[k].state !== "unavailable",
  ).length

  const run = useRun(s, d, info, covered, onStarted)

  const toolbar = (
    <SectionActions>
      <p className="me-auto min-w-0 self-center truncate text-caption text-muted-foreground max-md:hidden">
        {s.os.name || "Unknown system"} · Morche signs in as {s.login.user}
        {s.access === "sudo" ? " with sudo" : ""} by {s.login.method} · checked{" "}
        {ago(s.checked_at)}
      </p>
      {refresh}
      {editable && at !== "review" && (
        <Button
          className="max-md:hidden"
          disabled={picked.length === 0}
          onClick={() => go("review")}
        >
          <ClipboardList />
          Review {picked.length} step{picked.length === 1 ? "" : "s"}
        </Button>
      )}
    </SectionActions>
  )

  const notes =
    s.access === "user" ? (
      <Callout icon={<TriangleAlert />} tone="warning">
        Morche's login ({s.login.user}) has no root or sudo here, so it can only
        look. Give it sudo without a password, or sign it in as root, to set the
        server up.
      </Callout>
    ) : !editable ? (
      <Callout icon={<TriangleAlert />}>
        You can see what this server needs; making changes needs Engineer access
        to it.
      </Callout>
    ) : null

  const panel =
    at === "review" ? (
      <ReviewPanel
        s={s}
        d={d}
        info={info}
        picked={picked}
        problems={problems}
        onGo={go}
        onRun={run.start}
        running={run.busy}
      />
    ) : (
      <StepPanel
        step={at}
        s={s}
        d={d}
        set={set}
        info={info[at]}
        covered={covered}
        editable={editable}
        canPick={editable && pickable(at, info)}
      />
    )

  const nav = (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        className="max-md:h-11 max-md:flex-1"
        disabled={i === 0}
        onClick={() => go(order[i - 1])}
      >
        <ArrowLeft />
        Back
      </Button>
      {at !== "review" && (
        <Button
          className="ms-auto max-md:h-11 max-md:flex-[2]"
          variant={i === order.length - 2 ? "default" : "outline"}
          onClick={() => go(order[i + 1])}
        >
          {i === order.length - 2 ? "Review" : "Next"}
          <ArrowRight />
        </Button>
      )}
    </div>
  )

  if (phone)
    return (
      <PhoneWizard
        toolbar={refresh}
        notes={notes}
        at={at}
        go={go}
        info={info}
        d={d}
        done={done}
        applicable={applicable}
        picked={picked.length}
        nav={at === "review" ? null : nav}
      >
        {panel}
      </PhoneWizard>
    )

  return (
    <>
      {toolbar}
      {notes}
      <div className="grid grid-cols-[17rem_minmax(0,1fr)] items-start gap-6 xl:grid-cols-[19rem_minmax(0,1fr)]">
        <Rail
          at={at}
          go={go}
          info={info}
          d={d}
          done={done}
          applicable={applicable}
          picked={picked.length}
        />
        <div className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm xl:p-8">
            {panel}
          </div>
          {at !== "review" && nav}
        </div>
      </div>
    </>
  )
}

// A step can be picked when it has something to do here.
function pickable(k: StepKey, info: Record<StepKey, StepInfo>) {
  const st = info[k].state
  if (st === "unavailable") return false
  if (st === "done")
    return !["auto_updates", "fail2ban", "swap", "ssh", "alerts"].includes(k)
  return true
}

// ---- Running ----

function useRun(
  s: ServerSetup,
  d: Draft,
  info: Record<StepKey, StepInfo>,
  covered: Set<AlertKey>,
  onStarted: (job: string) => void,
) {
  const { server } = useServerPage()
  const qc = useQueryClient()
  const jobs = useJobActions()
  const runSetup = useRunSetup(server.id)
  const addRules = useAddAlertRules(server.workspace_id)
  const channels = useChannels(server.workspace_id)
  const [busy, setBusy] = useState(false)

  const start = async () => {
    setBusy(true)
    try {
      let rules = 0
      if (d.pick.alerts && info.alerts.state !== "unavailable") {
        const bodies = alertBodies(
          d,
          server.id,
          covered,
          (channels.data ?? []).filter((c) => c.is_default).map((c) => c.id),
        )
        await addRules.mutateAsync(bodies)
        rules = bodies.length
        qc.invalidateQueries({ queryKey: alertRuleKeys.all })
      }
      const body = setupBody(d, info)
      if (!body) {
        toast.success(
          `Added ${rules} alert rule${rules === 1 ? "" : "s"} for ${server.name}`,
        )
        qc.invalidateQueries({ queryKey: setupKeys.all(server.id) })
        return
      }
      const job = await runSetup.mutateAsync(body)
      alertsDone.current.set(job.id, rules)
      jobs.track(job)
      onStarted(job.id)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return { start, busy: busy || s.running !== undefined }
}

// ---- Rail (desktop) ----

const stateMeta: Record<
  StepState,
  { label: string; icon: LucideIcon; tone: string }
> = {
  done: { label: "Done", icon: CircleCheck, tone: "text-success" },
  todo: { label: "Recommended", icon: CircleDashed, tone: "text-brand" },
  optional: { label: "Optional", icon: CircleDashed, tone: "text-ash" },
  unavailable: { label: "Not here", icon: CircleMinus, tone: "text-ash" },
}

function Rail({
  at,
  go,
  info,
  d,
  done,
  applicable,
  picked,
}: {
  at: At
  go: (to: At) => void
  info: Record<StepKey, StepInfo>
  d: Draft
  done: number
  applicable: number
  picked: number
}) {
  return (
    <nav
      aria-label="Steps"
      className="sticky top-[calc(3rem+1px+1rem)] flex flex-col gap-4 rounded-2xl border border-border bg-card p-3 shadow-sm"
    >
      <div className="flex items-center gap-3 px-2 pt-2">
        <ScoreRing done={done} of={applicable} size={52} />
        <div className="min-w-0">
          <p className="text-body-sm font-medium">
            {done} of {applicable} in place
          </p>
          <p className="text-caption text-muted-foreground">
            {picked ? `${picked} picked to do` : "Nothing picked yet"}
          </p>
        </div>
      </div>
      <ol className="flex flex-col gap-0.5">
        {stepKeys.map((k, n) => (
          <li key={k}>
            <RailRow
              n={n + 1}
              title={stepMeta[k].title}
              state={info[k].state}
              picked={d.pick[k] && pickable(k, info)}
              current={at === k}
              onClick={() => go(k)}
            />
          </li>
        ))}
        <li className="mt-1 border-t border-border pt-1.5">
          <button
            type="button"
            aria-current={at === "review" ? "step" : undefined}
            onClick={() => go("review")}
            className="flex h-10 w-full items-center gap-3 rounded-lg px-2 text-body-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=step]:bg-muted aria-[current=step]:font-medium"
          >
            <ListChecks className="size-4 text-brand" />
            Review and run
          </button>
        </li>
      </ol>
    </nav>
  )
}

function RailRow({
  n,
  title,
  state,
  picked,
  current,
  onClick,
}: {
  n: number
  title: string
  state: StepState
  picked: boolean
  current: boolean
  onClick: () => void
}) {
  const m = stateMeta[state]
  return (
    <button
      type="button"
      aria-current={current ? "step" : undefined}
      onClick={onClick}
      className="group flex min-h-10 w-full items-center gap-3 rounded-lg px-2 py-1.5 text-start outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 aria-[current=step]:bg-muted"
    >
      <StepBadge n={n} state={state} picked={picked} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-body-sm group-aria-[current=step]:font-medium">
          {title}
        </span>
        <span
          className={cn(
            "block truncate text-caption",
            picked ? "text-brand" : "text-ash",
          )}
        >
          {picked ? "Will do" : m.label}
        </span>
      </span>
    </button>
  )
}

// A step's number in a circle; a tick once it's in place; filled when it's
// picked.
function StepBadge({
  n,
  state,
  picked,
  size = "size-6",
}: {
  n: number
  state: StepState
  picked: boolean
  size?: string
}) {
  if (state === "done" && !picked)
    return (
      <span
        className={cn(
          "flex shrink-0 items-center justify-center rounded-full bg-success/15 text-success",
          size,
        )}
      >
        <Check className="size-3.5" />
      </span>
    )
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full text-caption tabular-nums",
        size,
        picked
          ? "bg-brand text-white"
          : state === "unavailable"
            ? "border border-dashed border-mist text-ash"
            : "border border-mist text-muted-foreground",
      )}
    >
      {n}
    </span>
  )
}

export function ScoreRing({
  done,
  of,
  size = 52,
}: {
  done: number
  of: number
  size?: number
}) {
  const r = 42
  const c = 2 * Math.PI * r
  const share = of ? done / of : 0
  return (
    <div
      role="img"
      aria-label={`${done} of ${of} in place`}
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="10"
          className="stroke-muted"
        />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="10"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - share)}
          className={cn(
            "transition-[stroke-dashoffset] duration-700",
            share >= 1 ? "stroke-success" : "stroke-brand",
          )}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-caption font-medium tabular-nums">
        {done}/{of}
      </span>
    </div>
  )
}

// ---- One step ----

function StepPanel({
  step,
  s,
  d,
  set,
  info,
  covered,
  editable,
  canPick,
}: {
  step: StepKey
  s: ServerSetup
  d: Draft
  set: (patch: Partial<Draft>) => void
  info: StepInfo
  covered: Set<AlertKey>
  editable: boolean
  canPick: boolean
}) {
  const { server, phone } = useServerPage()
  const m = stepMeta[step]
  const sm = stateMeta[info.state]
  const on = d.pick[step] && canPick
  const problem = on ? stepProblem(step, d, s) : null
  const Icon = m.icon
  return (
    <section aria-labelledby={`step-${step}`} className="flex flex-col gap-5">
      <header className="flex items-start gap-4">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-2xl",
            info.state === "done"
              ? "bg-success/10 text-success"
              : "bg-brand-soft text-brand-strong",
          )}
        >
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`step-${step}`} className="text-subheading font-normal">
            {m.title}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm">
            <span className={cn("inline-flex items-center gap-1", sm.tone)}>
              <sm.icon className="size-4" />
              {sm.label}
            </span>
            {info.now && (
              <span className="text-muted-foreground max-md:basis-full">
                <span className="max-md:hidden">· </span>
                {info.now}
              </span>
            )}
          </p>
        </div>
      </header>
      <p className="max-w-3xl text-body-sm text-muted-foreground">{m.why}</p>

      {info.state === "unavailable" ? (
        <Callout icon={<CircleMinus />}>{info.reason}</Callout>
      ) : (
        <>
          {info.reason && (
            <Callout icon={<TriangleAlert />} tone="warning">
              {info.reason}
            </Callout>
          )}
          {editable && (
            <label
              htmlFor={`pick-${step}`}
              className={cn(
                "flex min-h-14 items-center gap-4 rounded-xl border px-4 py-3",
                on ? "border-brand bg-brand-soft/50" : "border-border",
                canPick ? "cursor-pointer" : "opacity-70",
              )}
            >
              <span className="min-w-0 flex-1">
                <span className="block text-body-sm font-medium">
                  {canPick
                    ? on
                      ? "Morche will do this"
                      : "Skip this step"
                    : "Nothing to do here"}
                </span>
                <span className="block text-caption text-muted-foreground">
                  {canPick
                    ? on
                      ? summaryOf(step, d, s)
                      : "Turn it on to include it in the run."
                    : "It's already in place."}
                </span>
              </span>
              <Switch
                id={`pick-${step}`}
                checked={on}
                disabled={!canPick}
                onCheckedChange={(v) => set({ pick: { ...d.pick, [step]: v } })}
              />
            </label>
          )}
          {(on || !editable) && canPick && (
            <div className="flex flex-col gap-5">
              <StepOptions
                step={step}
                s={s}
                d={d}
                set={set}
                serverId={server.id}
                workspaceId={server.workspace_id}
                covered={covered}
              />
            </div>
          )}
          {problem && (
            <p className="text-body-sm text-destructive" role="alert">
              {problem}
            </p>
          )}
        </>
      )}
      {phone && <div className="h-2" />}
    </section>
  )
}

// ---- Review ----

function ReviewPanel({
  s,
  d,
  info,
  picked,
  problems,
  onGo,
  onRun,
  running,
}: {
  s: ServerSetup
  d: Draft
  info: Record<StepKey, StepInfo>
  picked: StepKey[]
  problems: StepKey[]
  onGo: (to: At) => void
  onRun: () => void
  running: boolean
}) {
  const { server, phone, can } = useServerPage()
  const power = usePowerActions()
  const skipped = stepKeys.filter(
    (k) => !picked.includes(k) && info[k].state === "todo",
  )
  const onServer = serverSteps(d, info)
  const minutes = estimate(onServer, s)
  const confirm = useOpen("setup-confirm")
  return (
    <section aria-labelledby="setup-review" className="flex flex-col gap-5">
      <header>
        <h2 id="setup-review" className="text-subheading font-normal">
          Look it over
        </h2>
        <p className="mt-0.5 text-body-sm text-muted-foreground">
          {picked.length === 0
            ? "Nothing is picked yet: go back and turn on the steps you want."
            : `Morche does these ${picked.length} step${picked.length === 1 ? "" : "s"} on ${server.name}, one after another${minutes ? `, in about ${minutes} minutes` : ""}. It keeps going if you leave this page.`}
        </p>
      </header>

      {picked.length > 0 && (
        <ol className="flex flex-col divide-y divide-border rounded-xl border border-border">
          {picked.map((k) => {
            const m = stepMeta[k]
            const bad = problems.includes(k)
            return (
              <li key={k} className="flex items-center gap-3 px-4 py-3">
                <m.icon
                  className={cn(
                    "size-5 shrink-0",
                    bad ? "text-destructive" : "text-brand",
                  )}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm font-medium">{m.title}</p>
                  <p
                    className={cn(
                      "text-caption",
                      bad ? "text-destructive" : "text-muted-foreground",
                    )}
                  >
                    {bad ? stepProblem(k, d, s) : summaryOf(k, d, s)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="max-md:h-11"
                  onClick={() => onGo(k)}
                >
                  {bad ? "Fix" : "Change"}
                </Button>
              </li>
            )
          })}
        </ol>
      )}

      {skipped.length > 0 && (
        <p className="text-body-sm text-muted-foreground">
          Recommended but skipped:{" "}
          {skipped.map((k, n) => (
            <span key={k}>
              {n > 0 && ", "}
              <button
                type="button"
                onClick={() => onGo(k)}
                className="text-brand underline-offset-4 hover:underline"
              >
                {stepMeta[k].title}
              </button>
            </span>
          ))}
        </p>
      )}

      {(picked.includes("ssh") || picked.includes("firewall")) && (
        <Callout icon={<RotateCcw />}>
          The firewall and SSH changes are kept only once Morche signs in again
          over a new connection; otherwise the server undoes them within 90
          seconds. Both can be taken back later from their pages' history.
        </Callout>
      )}
      {(picked.includes("upgrade") || s.updates.reboot_required) && (
        <Callout icon={<RefreshCw />}>
          Morche never restarts the server by itself. If updates need it, the
          results say so and offer a restart
          {s.updates.reboot_required && can("engineer") ? (
            <>
              {" "}
              (one is{" "}
              <button
                type="button"
                className="text-brand underline-offset-4 hover:underline"
                onClick={() => power.ask("reboot")}
              >
                already waiting
              </button>
              )
            </>
          ) : null}
          .
        </Callout>
      )}

      <div
        className={cn(
          "flex gap-2",
          phone &&
            "sticky bottom-[calc(--spacing(16)+env(safe-area-inset-bottom))] -mx-4 border-t border-border bg-background px-4 py-3",
        )}
      >
        <Button
          variant="outline"
          className="max-md:h-11 max-md:flex-1"
          onClick={() => onGo(stepKeys[stepKeys.length - 1])}
        >
          <ArrowLeft />
          Back
        </Button>
        <Button
          className="ms-auto max-md:h-11 max-md:flex-[2]"
          disabled={
            picked.length === 0 ||
            problems.length > 0 ||
            running ||
            !can("engineer") ||
            s.access === "user"
          }
          onClick={() =>
            picked.includes("ssh") || picked.includes("firewall")
              ? confirm[1](true)
              : onRun()
          }
        >
          {running ? <LoaderCircle className="animate-spin" /> : <Play />}
          Run {picked.length || ""} step{picked.length === 1 ? "" : "s"}
        </Button>
      </div>
      <ConfirmRun
        open={confirm[0]}
        setOpen={confirm[1]}
        s={s}
        d={d}
        picked={picked}
        onRun={onRun}
      />
    </section>
  )
}

function ConfirmRun({
  open,
  setOpen,
  s,
  d,
  picked,
  onRun,
}: {
  open: boolean
  setOpen: (v: boolean) => void
  s: ServerSetup
  d: Draft
  picked: StepKey[]
  onRun: () => void
}) {
  const { server } = useServerPage()
  const lines: string[] = []
  if (picked.includes("firewall"))
    lines.push(
      `Only SSH (port ${s.ssh.port || 22})${d.ports.length ? ` and ${d.ports.map((p) => p.port + (p.protocol === "udp" ? "/udp" : "")).join(", ")}` : ""} get in from outside.`,
    )
  if (picked.includes("ssh")) {
    if (d.ssh.passwordLogin === "off")
      lines.push("Nobody can sign in over SSH with a password any more.")
    if (d.ssh.rootLogin === "no") lines.push("root can't sign in over SSH.")
    if (d.ssh.rootLogin === "prohibit-password")
      lines.push("root can sign in with a key only.")
  }
  const body = (
    <div className="flex flex-col gap-3 text-body-sm">
      <p className="text-muted-foreground">After this, on {server.name}:</p>
      <ul className="flex flex-col gap-2">
        {lines.map((l) => (
          <li key={l} className="flex gap-2">
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            {l}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground">
        Make sure you and your team sign in the same way Morche will be able to,
        or keep a key ready.
      </p>
    </div>
  )
  const actions = (
    <>
      <Button
        variant="outline"
        className="max-md:h-11"
        onClick={() => setOpen(false)}
      >
        Not yet
      </Button>
      <Button
        className="max-md:h-11"
        onClick={() => {
          setOpen(false)
          onRun()
        }}
      >
        <Play />
        Run it
      </Button>
    </>
  )
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={setOpen}
      title="Before it runs"
      footer={actions}
    >
      {body}
    </ResponsiveDialog>
  )
}

// ---- Phone ----

function PhoneWizard({
  toolbar,
  notes,
  at,
  go,
  info,
  d,
  done,
  applicable,
  picked,
  nav,
  children,
}: {
  toolbar: ReactNode
  notes: ReactNode
  at: At
  go: (to: At) => void
  info: Record<StepKey, StepInfo>
  d: Draft
  done: number
  applicable: number
  picked: number
  nav: ReactNode
  children: ReactNode
}) {
  const [open, setOpen] = useOpen("setup-steps")
  const n = at === "review" ? stepKeys.length + 1 : stepKeys.indexOf(at) + 1
  return (
    <div className="flex flex-col">
      {notes && <div className="px-4 pt-3">{notes}</div>}
      <div className="mx-4 mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-xl border border-border px-3 text-start"
        >
          <ScoreRing done={done} of={applicable} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block text-caption text-muted-foreground">
              Step {n} of {stepKeys.length + 1}
            </span>
            <span className="block truncate text-body-sm font-medium">
              {at === "review" ? "Review and run" : stepMeta[at].title}
            </span>
          </span>
          <span className="text-caption text-brand">All steps</span>
        </button>
        {toolbar}
      </div>
      <div className="mt-2 flex gap-1 px-4" aria-hidden>
        {[...stepKeys, "review" as const].map((k) => (
          <span
            key={k}
            className={cn(
              "h-1 flex-1 rounded-full",
              k === at
                ? "bg-brand"
                : k !== "review" && d.pick[k] && pickable(k, info)
                  ? "bg-brand/40"
                  : "bg-muted",
            )}
          />
        ))}
      </div>
      <div className="px-4 pt-5 pb-4">{children}</div>
      {nav && (
        <div className="sticky bottom-[calc(--spacing(16)+env(safe-area-inset-bottom))] border-t border-border bg-background px-4 py-3">
          {nav}
        </div>
      )}
      <BottomSheet open={open} onOpenChange={setOpen} title="Steps">
        <div className="flex flex-col pb-4">
          <p className="px-4 pb-2 text-caption text-muted-foreground">
            {done} of {applicable} in place · {picked} picked to do
          </p>
          {stepKeys.map((k, i) => (
            <SheetAction
              key={k}
              icon={
                <StepBadge
                  n={i + 1}
                  state={info[k].state}
                  picked={d.pick[k] && pickable(k, info)}
                />
              }
              label={stepMeta[k].title}
              onClick={() => {
                setOpen(false)
                go(k)
              }}
            />
          ))}
          <SheetAction
            icon={<ListChecks className="size-5 text-brand" />}
            label="Review and run"
            onClick={() => {
              setOpen(false)
              go("review")
            }}
          />
        </div>
      </BottomSheet>
    </div>
  )
}

// ---- Bits ----

// Minutes the steps usually take, roughly.
function estimate(steps: string[], s: ServerSetup) {
  let m = 0
  for (const k of steps) {
    if (k === "upgrade") m += Math.min(15, 2 + Math.ceil(s.updates.count / 15))
    else if (["auto_updates", "fail2ban", "firewall"].includes(k)) m += 1
    else if (k === "swap") m += 1
  }
  return m
}

function ago(at: string) {
  const s = Math.max(0, (Date.now() - Date.parse(at)) / 1000)
  if (s < 60) return "just now"
  if (s < 3600) return `${Math.floor(s / 60)} min ago`
  return `${Math.floor(s / 3600)} h ago`
}
