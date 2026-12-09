"use client"

import {
  CheckCheck,
  CheckSquare,
  EyeOff,
  GitMerge,
  History,
  ListPlus,
  type LucideIcon,
  Radar,
  RotateCcw,
  Router,
  ScanSearch,
  Settings2,
  SlidersHorizontal,
  Wand2,
  X,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useQueryStates } from "nuqs"
import { useState } from "react"
import { toast } from "sonner"

import {
  Empty,
  ItemMenu,
  SearchBox,
  Segmented,
} from "@/app/(panel)/servers/[id]/components/parts"
import { timeAgo } from "@/app/(panel)/servers/components/meta"
import { useJobList } from "@/components/jobs/api"
import { useJobActions } from "@/components/jobs/jobs-provider"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { useIsPhone } from "@/hooks/useIsPhone"
import { useOpen } from "@/hooks/useOpen"
import type { AssetDiscovery, AssetDiscoverySource } from "@/lib/services"
import { cn } from "@/lib/utils"
import {
  useDiscoveries,
  useDiscoveryRules,
  useDiscoverySources,
  useRunDiscovery,
  useSeenDiscoveryChanges,
  useSetDiscoveryState,
  useTrackDiscovery,
} from "../api"
import { FindingLayer, SourcesLayer } from "./discovery-layers"
import {
  deviceMeta,
  deviceTypeOf,
  deviceTypes,
  discoveryKinds,
  discoveryParsers,
  discoveryShows,
  findingSources,
  handledText,
  kindMeta,
  merged,
  ruleFromFinding,
  sourceLabel,
  sourceMeta,
} from "./discovery-meta"
import { FindingPills, useFindingMenu, useManage } from "./discovery-parts"
import { assetHref } from "./meta"
import { Choose } from "./parts"
import { useAssetsCan } from "./permissions"
import { AssetsShell } from "./shell"

type Show = (typeof discoveryShows)[number]

const showLabels: Record<Show, string> = {
  new: "To review",
  changed: "Changed",
  ignored: "Ignored",
  accepted: "Done",
}

function inShow(d: AssetDiscovery, show: Show) {
  if (show === "changed") return d.changes_unseen
  if (show === "new") return d.state === "new" && !d.gone
  return d.state === show
}

export function DiscoveryView() {
  const phone = useIsPhone()
  if (phone === null) return null
  return <Discovery phone={phone} />
}

function Discovery({ phone }: { phone: boolean }) {
  const can = useAssetsCan()
  const query = useDiscoveries()
  const sources = useDiscoverySources()
  const rules = useDiscoveryRules()
  const run = useRunDiscovery()
  const jobs = useJobActions()
  const list = useJobList()
  const [f, setF] = useQueryStates(discoveryParsers, { history: "replace" })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [selecting, setSelecting] = useState(false)
  const [detailsOpen, setDetailsOpen] = useOpen("discovery-finding")
  const [detailsId, setDetailsId] = useState("")
  const [sourcesOpen, setSourcesOpen] = useOpen("discovery-sources")

  const running = (list.data ?? []).some(
    (j) =>
      j.kind === "asset-discovery" &&
      (j.state === "queued" || j.state === "running"),
  )
  const items = query.data?.items ?? []
  const counts = Object.fromEntries(
    discoveryShows.map((s) => [s, items.filter((x) => inShow(x, s)).length]),
  ) as Record<Show, number>
  const q = f.q.trim().toLowerCase()
  // Kept for the type filter: shown in the toolbar only with Network devices.
  const shown = items.filter(
    (x) =>
      inShow(x, f.show) &&
      (!f.source || findingSources(x).includes(f.source)) &&
      (!f.kind || x.kind === f.kind) &&
      (!f.type ||
        (x.kind === "network_device" && deviceTypeOf(x) === f.type)) &&
      (!q ||
        `${x.title} ${x.detail} ${x.server_name ?? ""} ${x.seen_in.map((s) => s.title).join(" ")}`
          .toLowerCase()
          .includes(q)),
  )
  // Network devices group by what they are, network gear first.
  const groups = discoveryKinds
    .flatMap((k) =>
      k === "network_device"
        ? deviceTypes.map((t) => ({
            k: `${k}:${t}`,
            title: deviceMeta[t].plural,
            icon: deviceMeta[t].icon,
            one: deviceMeta[t].label,
            list: shown.filter((x) => x.kind === k && deviceTypeOf(x) === t),
          }))
        : [
            {
              k,
              title: kindMeta[k].group,
              icon: kindMeta[k].icon,
              one: kindMeta[k].one,
              list: shown.filter((x) => x.kind === k),
            },
          ],
    )
    .filter((g) => g.list.length > 0)
  const picked = shown.filter((x) => selected.has(x.id))
  const details = items.find((x) => x.id === detailsId)
  const activeRules = (rules.data ?? []).filter((r) => r.enabled).length

  const look = (only?: string[]) =>
    run.mutate(only, {
      onSuccess: (j) => jobs.track(j),
      onError: (e) => toast.error(e.message),
    })
  const toggle = (ids: string[], on: boolean) =>
    setSelected((s) => {
      const next = new Set(s)
      for (const id of ids) {
        if (on) next.add(id)
        else next.delete(id)
      }
      return next
    })
  const clear = () => {
    setSelected(new Set())
    setSelecting(false)
  }
  const openDetails = (id: string) => {
    setDetailsId(id)
    setDetailsOpen(true)
  }

  const multi = can.discover && (!phone || selecting)

  return (
    <AssetsShell
      phone={phone}
      title="Discovery"
      section="discovery"
      actions={
        <>
          {can.discover && (
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={selecting ? "Stop selecting" : "Select findings"}
              onClick={() => (selecting ? clear() : setSelecting(true))}
            >
              {selecting ? (
                <X className="size-5" />
              ) : (
                <CheckSquare className="size-5" />
              )}
            </Button>
          )}
          {can.discover && (
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label="Look now"
              disabled={running || run.isPending}
              onClick={() => look()}
            >
              <ScanSearch className="size-5" />
            </Button>
          )}
        </>
      }
    >
      <Hero
        phone={phone}
        running={running}
        counts={counts}
        lastAt={query.data?.last_discovery_at}
        merged={items.filter((x) => merged(x) && x.state === "new").length}
        rules={activeRules}
        canLook={can.discover}
        busy={running || run.isPending}
        onLook={() => look()}
        onChanged={() => setF({ show: "changed" })}
      />

      <SourceStrip
        phone={phone}
        items={sources.data?.items}
        running={running}
        onOpen={() => setSourcesOpen(true)}
      />

      <Toolbar
        phone={phone}
        show={f.show}
        counts={counts}
        onShow={(show) => {
          setF({ show })
          setSelected(new Set())
        }}
        q={f.q}
        onQ={(v) => setF({ q: v || null })}
        source={f.source}
        onSource={(v) => setF({ source: v || null })}
        kind={f.kind}
        onKind={(v) => setF({ kind: v || null, type: null })}
        type={f.type}
        onType={(v) => setF({ type: v || null })}
        rules={activeRules}
        onSources={() => setSourcesOpen(true)}
        onSeenAll={
          f.show === "changed" && can.discover && shown.length > 0
            ? () => shown.map((x) => x.id)
            : undefined
        }
      />

      {query.isPending ? (
        <Skeleton className={cn("h-48 rounded-2xl", phone && "mx-4")} />
      ) : groups.length === 0 ? (
        <Empty
          className={cn(phone && "mx-4")}
          icon={f.show === "changed" ? History : Radar}
          title={
            q || f.source || f.kind
              ? "Nothing matches"
              : f.show === "new"
                ? "Nothing to review"
                : f.show === "changed"
                  ? "No changes to look at"
                  : f.show === "ignored"
                    ? "Nothing ignored"
                    : "Nothing handled yet"
          }
          body={
            q || f.source || f.kind
              ? "Try another search, or clear the filters."
              : f.show === "new"
                ? "Everything discovery found is managed by Morche, in the inventory, or ignored."
                : f.show === "changed"
                  ? "When something discovery found changes (an address, a host, its exposure), it shows here until you mark it as seen."
                  : "Findings show here once you or a rule handle them."
          }
        />
      ) : (
        <div className={cn("grid gap-4", phone && "px-4")}>
          {groups.map((g) => (
            <Group
              key={g.k}
              title={g.title}
              icon={g.icon}
              one={g.one}
              list={g.list}
              phone={phone}
              multi={multi}
              selected={selected}
              onToggle={toggle}
              onOpen={openDetails}
              can={can.discover}
            />
          ))}
        </div>
      )}

      {picked.length > 0 && (
        <BulkBar
          phone={phone}
          picked={picked}
          onClear={clear}
          onDone={() => setSelected(new Set())}
        />
      )}

      <FindingLayer
        open={detailsOpen && !!details}
        onOpenChange={setDetailsOpen}
        item={details}
        phone={phone}
        can={can.discover}
      />
      <SourcesLayer
        open={sourcesOpen}
        onOpenChange={setSourcesOpen}
        phone={phone}
        data={sources.data}
        canEdit={can.own}
        canRun={can.discover}
        busy={running || run.isPending}
        onRead={(s) => look([s])}
      />
    </AssetsShell>
  )
}

// ---- Hero ----

function Hero({
  phone,
  running,
  counts,
  lastAt,
  merged: mergedCount,
  rules,
  canLook,
  busy,
  onLook,
  onChanged,
}: {
  phone: boolean
  running: boolean
  counts: Record<Show, number>
  lastAt?: string
  merged: number
  rules: number
  canLook: boolean
  busy: boolean
  onLook: () => void
  onChanged: () => void
}) {
  return (
    <section
      className={cn(
        "relative overflow-hidden border border-border",
        phone ? "mx-4 rounded-2xl p-4" : "rounded-3xl p-6",
      )}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -end-10 -top-16 size-56 rounded-full bg-brand-soft opacity-70 blur-3xl"
      />
      <div className="relative flex flex-wrap items-center gap-4">
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand text-primary-foreground",
            running && "animate-pulse",
          )}
        >
          <Radar className="size-6" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-subheading font-light">
            {counts.new
              ? `${counts.new} unlisted ${counts.new === 1 ? "thing" : "things"} to review`
              : "Nothing unlisted to review"}
          </h2>
          <p className="text-body-sm text-muted-foreground">
            {running
              ? "Looking now: reading open ports, VM platforms, cloud accounts and DNS zones…"
              : lastAt
                ? `Last look ${timeAgo(lastAt)}. Only what Morche can already reach is read: no network scans.`
                : "Not looked yet. Morche reads what it already reaches: open ports on servers, VM platforms, cloud accounts and DNS zones."}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {counts.changed > 0 && (
              <button
                type="button"
                onClick={onChanged}
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-warning/12 px-2.5 text-caption font-medium text-warning hover:bg-warning/20"
              >
                <History className="size-3.5" />
                {counts.changed} changed
              </button>
            )}
            {mergedCount > 0 && (
              <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted px-2.5 text-caption text-muted-foreground">
                <GitMerge className="size-3.5" />
                {mergedCount} seen by more than one source
              </span>
            )}
            <Link
              href="/assets/discovery/rules"
              className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted px-2.5 text-caption text-muted-foreground hover:text-foreground"
            >
              <Wand2 className="size-3.5" />
              {rules === 0
                ? "No rules yet"
                : `${rules} ${rules === 1 ? "rule" : "rules"} on`}
            </Link>
          </div>
        </div>
        {canLook && !phone && (
          <Button disabled={busy} onClick={onLook}>
            <ScanSearch />
            {running ? "Looking…" : "Look now"}
          </Button>
        )}
      </div>
    </section>
  )
}

// ---- Sources at a glance ----

function sourceTone(s: AssetDiscoverySource) {
  if (!s.enabled) return "off"
  if (!s.finished_at) return "never"
  if (!s.ok || s.problems.length > 0) return "problem"
  return "ok"
}

function SourceStrip({
  phone,
  items,
  running,
  onOpen,
}: {
  phone: boolean
  items?: AssetDiscoverySource[]
  running: boolean
  onOpen: () => void
}) {
  if (!items) {
    return (
      <Skeleton
        className={cn("h-20 rounded-2xl", phone && "mx-4")}
        aria-hidden
      />
    )
  }
  return (
    <ul
      aria-label="Sources"
      className={cn(
        "grid grid-cols-2 gap-2 lg:grid-cols-5 lg:gap-3 [&>li:last-child:nth-child(odd)]:col-span-2 lg:[&>li:last-child:nth-child(odd)]:col-span-1",
        phone && "px-4",
      )}
    >
      {items.map((s) => {
        const meta = sourceMeta[s.source]
        const Icon = meta.icon
        const tone = sourceTone(s)
        const reading =
          running &&
          s.started_at &&
          (!s.finished_at || s.started_at > s.finished_at)
        return (
          <li key={s.source} className="min-w-0">
            <button
              type="button"
              onClick={onOpen}
              className={cn(
                "flex w-full min-w-0 items-start gap-3 rounded-2xl border border-border p-3 text-start hover:bg-subtle",
                tone === "off" && "opacity-60",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-xl",
                  tone === "problem"
                    ? "bg-warning/12 text-warning"
                    : "bg-brand-soft text-brand-strong",
                  reading && "animate-pulse",
                )}
              >
                <Icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 text-body-sm font-medium">
                  <span className="truncate">{meta.label}</span>
                  {s.found > 0 && tone !== "off" && (
                    <span className="text-caption text-ash tabular-nums">
                      {s.found}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "block truncate text-caption",
                    tone === "problem" ? "text-warning" : "text-ash",
                  )}
                >
                  {reading
                    ? "Reading now…"
                    : tone === "off"
                      ? "Off"
                      : tone === "never"
                        ? s.targets === 0
                          ? meta.none
                          : "Not read yet"
                        : tone === "problem"
                          ? `${s.problems.length || 1} ${s.problems.length > 1 ? "problems" : "problem"} · ${timeAgo(s.finished_at ?? null)}`
                          : `Read ${timeAgo(s.finished_at ?? null)}`}
                </span>
                {!phone && (
                  <span className="block truncate text-caption text-ash">
                    {s.targets === 0 ? meta.none : meta.target(s.targets)}
                  </span>
                )}
              </span>
            </button>
          </li>
        )
      })}
    </ul>
  )
}

// ---- Toolbar ----

function Toolbar({
  phone,
  show,
  counts,
  onShow,
  q,
  onQ,
  source,
  onSource,
  kind,
  onKind,
  type,
  onType,
  rules,
  onSources,
  onSeenAll,
}: {
  phone: boolean
  show: Show
  counts: Record<Show, number>
  onShow: (s: Show) => void
  q: string
  onQ: (v: string) => void
  source: string
  onSource: (v: string) => void
  kind: string
  onKind: (v: string) => void
  type: string
  onType: (v: string) => void
  rules: number
  onSources: () => void
  onSeenAll?: () => string[]
}) {
  const seen = useSeenDiscoveryChanges()
  const seenAll = onSeenAll && (
    <Button
      variant="outline"
      className="h-11 md:h-9"
      disabled={seen.isPending}
      onClick={() =>
        seen.mutate(onSeenAll(), {
          onSuccess: () => toast.success("Changes marked as seen"),
          onError: (e) => toast.error(e.message),
        })
      }
    >
      <CheckCheck />
      Mark all as seen
    </Button>
  )
  const sourceOptions = Object.keys(sourceMeta).map((s) => ({
    value: s,
    label: sourceLabel(s),
  }))
  const kindOptions = discoveryKinds.map((k) => ({
    value: k,
    label: kindMeta[k].label,
  }))

  if (phone) {
    return (
      <div className="grid gap-2 px-4">
        <div className="flex gap-2">
          <SearchBox
            value={q}
            onChange={onQ}
            placeholder="Search findings"
            label="Search findings"
            className="min-w-0 flex-1"
          />
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Network"
            render={<Link href="/assets/discovery/network" />}
            nativeButton={false}
            className="size-11"
          >
            <Router />
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Rules"
            render={<Link href="/assets/discovery/rules" />}
            nativeButton={false}
            className="size-11"
          >
            <Wand2 />
          </Button>
          <Button
            variant="outline"
            size="icon-lg"
            aria-label="Sources"
            className="size-11"
            onClick={onSources}
          >
            <Settings2 />
          </Button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {discoveryShows.map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={show === s}
              onClick={() => onShow(s)}
              className="h-9 rounded-full border border-border px-3 text-body-sm aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-strong"
            >
              {showLabels[s]}
              {counts[s] > 0 && (
                <span className="ms-1 tabular-nums opacity-70">
                  {counts[s]}
                </span>
              )}
            </button>
          ))}
        </div>
        {seenAll}
      </div>
    )
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        label="Show"
        value={show}
        onChange={onShow}
        items={discoveryShows.map((s) => ({
          value: s,
          label: `${showLabels[s]}${counts[s] ? ` · ${counts[s]}` : ""}`,
        }))}
      />
      <SearchBox
        value={q}
        onChange={onQ}
        placeholder="Search findings"
        label="Search findings"
        className="md:w-56"
      />
      <Choose
        value={kind}
        onChange={onKind}
        options={kindOptions}
        placeholder="Any kind"
        className="h-9 w-36"
      />
      {kind === "network_device" && (
        <Choose
          value={type}
          onChange={onType}
          options={deviceTypes.map((t) => ({
            value: t,
            label: deviceMeta[t].plural,
          }))}
          placeholder="Any type"
          className="h-9 w-40"
        />
      )}
      <Choose
        value={source}
        onChange={onSource}
        options={sourceOptions}
        placeholder="Any source"
        className="h-9 w-36"
      />
      {seenAll}
      <div className="ms-auto flex items-center gap-2">
        <Button
          variant="outline"
          className="h-9"
          render={<Link href="/assets/discovery/network" />}
          nativeButton={false}
        >
          <Router />
          Network
        </Button>
        <Button
          variant="outline"
          className="h-9"
          render={<Link href="/assets/discovery/rules" />}
          nativeButton={false}
        >
          <Wand2 />
          Rules
          {rules > 0 && (
            <span className="text-caption text-ash tabular-nums">{rules}</span>
          )}
        </Button>
        <Button variant="outline" className="h-9" onClick={onSources}>
          <SlidersHorizontal />
          Sources
        </Button>
      </div>
    </div>
  )
}

// ---- The list ----

function Group({
  title,
  icon: Icon,
  one,
  list,
  phone,
  multi,
  selected,
  onToggle,
  onOpen,
  can,
}: {
  title: string
  icon: LucideIcon
  one: string
  list: AssetDiscovery[]
  phone: boolean
  multi: boolean
  selected: Set<string>
  onToggle: (ids: string[], on: boolean) => void
  onOpen: (id: string) => void
  can: boolean
}) {
  const ids = list.map((x) => x.id)
  const all = ids.every((id) => selected.has(id))
  const some = !all && ids.some((id) => selected.has(id))
  return (
    <section className="overflow-hidden rounded-2xl border border-border">
      <header className="flex items-center gap-2 border-b border-border bg-subtle px-4 py-2.5">
        {multi && (
          <Checkbox
            aria-label={`Select every ${one.toLowerCase()}`}
            checked={all}
            indeterminate={some}
            onCheckedChange={(on) => onToggle(ids, !!on)}
            className="me-1"
          />
        )}
        <Icon className="size-4 text-muted-foreground" />
        <h3 className="text-body-sm font-medium">{title}</h3>
        <span className="text-caption text-ash">{list.length}</span>
      </header>
      <ul className="divide-y divide-border">
        {list.map((x) => (
          <Finding
            key={x.id}
            item={x}
            phone={phone}
            multi={multi}
            checked={selected.has(x.id)}
            onCheck={(on) => onToggle([x.id], on)}
            onOpen={() => onOpen(x.id)}
            can={can}
          />
        ))}
      </ul>
    </section>
  )
}

function Finding({
  item: x,
  phone,
  multi,
  checked,
  onCheck,
  onOpen,
  can,
}: {
  item: AssetDiscovery
  phone: boolean
  multi: boolean
  checked: boolean
  onCheck: (on: boolean) => void
  onOpen: () => void
  can: boolean
}) {
  const manage = useManage(x)
  const state = useSetDiscoveryState()
  const track = useTrackDiscovery()
  const router = useRouter()
  const menu = useFindingMenu(x, onOpen)
  const handled = handledText(x)

  const listIt = () =>
    track.mutate([x.id], {
      onSuccess: (r) => {
        const a = r.items[0]
        if (a)
          toast.success(`${a.name} added to the inventory`, {
            action: {
              label: "Open",
              onClick: () => router.push(assetHref(a.id)),
            },
          })
      },
      onError: (e) => toast.error(e.message),
    })

  const pills = <FindingPills item={x} />

  if (phone) {
    return (
      <li className="flex min-h-14 items-center gap-3 px-4 py-3">
        {multi && (
          <Checkbox
            aria-label={`Select ${x.title}`}
            checked={checked}
            onCheckedChange={(on) => onCheck(!!on)}
          />
        )}
        <button
          type="button"
          onClick={multi ? () => onCheck(!checked) : onOpen}
          className={cn(
            "min-w-0 flex-1 text-start",
            x.gone && x.state !== "accepted" && "opacity-60",
          )}
        >
          <span className="block truncate text-body-sm font-medium">
            {x.title}
          </span>
          <span className="block truncate text-caption text-muted-foreground">
            {x.detail}
          </span>
          <span className="mt-1 flex flex-wrap gap-1">{pills}</span>
        </button>
      </li>
    )
  }

  return (
    <li
      className={cn(
        "flex items-center gap-3 px-4 py-3",
        checked && "bg-brand-soft/40",
      )}
    >
      {multi && (
        <Checkbox
          aria-label={`Select ${x.title}`}
          checked={checked}
          onCheckedChange={(on) => onCheck(!!on)}
        />
      )}
      <div
        className={cn(
          "min-w-0 flex-1",
          x.gone && x.state !== "accepted" && "opacity-60",
        )}
      >
        <p className="flex min-w-0 flex-wrap items-center gap-2 text-body-sm font-medium">
          <button
            type="button"
            onClick={onOpen}
            className="min-w-0 truncate text-start hover:underline"
          >
            {x.title}
          </button>
          {pills}
        </p>
        <p className="truncate text-caption text-muted-foreground">
          {x.detail}
        </p>
        <p className="truncate text-caption text-ash">
          {x.state === "new"
            ? `First seen ${timeAgo(x.first_seen)}`
            : `${x.state === "ignored" ? "Ignored" : "Done"} ${handled}${x.handled_at ? ` · ${timeAgo(x.handled_at)}` : ""}`}
          {x.changes_unseen && x.changes[0]
            ? ` · ${x.changes[0].field}: ${x.changes[0].from} → ${x.changes[0].to}`
            : ""}
        </p>
      </div>
      {can && x.state === "new" && (
        <div className="flex shrink-0 flex-wrap justify-end gap-2">
          {manage && (
            <Button size="sm" onClick={manage.go}>
              {manage.label}
            </Button>
          )}
          {x.kind !== "virtual_machine" && (
            <Button
              size="sm"
              variant="outline"
              disabled={track.isPending}
              onClick={listIt}
            >
              <ListPlus />
              Just list it
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() =>
              state.mutate(
                { ids: [x.id], state: "ignored" },
                { onError: (e) => toast.error(e.message) },
              )
            }
          >
            <EyeOff />
            Ignore
          </Button>
        </div>
      )}
      {x.state === "accepted" && x.asset_id && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => router.push(assetHref(x.asset_id ?? ""))}
        >
          Open asset
        </Button>
      )}
      <ItemMenu label={`More for ${x.title}`} groups={can ? menu : [menu[0]]} />
    </li>
  )
}

// ---- Selection ----

function BulkBar({
  phone,
  picked,
  onClear,
  onDone,
}: {
  phone: boolean
  picked: AssetDiscovery[]
  onClear: () => void
  onDone: () => void
}) {
  const router = useRouter()
  const state = useSetDiscoveryState()
  const track = useTrackDiscovery()
  const seen = useSeenDiscoveryChanges()
  const fail = (e: Error) => toast.error(e.message)
  const listable = picked.filter(
    (x) => x.state === "new" && !x.asset_id && x.kind !== "virtual_machine",
  )
  const waiting = picked.filter((x) => x.state === "new")
  const ignored = picked.filter((x) => x.state === "ignored")
  const changed = picked.filter((x) => x.changes_unseen)
  const kinds = new Set(waiting.map((x) => x.kind))
  const busy = state.isPending || track.isPending || seen.isPending

  return (
    <div
      className={cn(
        "sticky z-10 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card px-4 py-2.5 shadow-md",
        phone
          ? "bottom-[calc(--spacing(16)+env(safe-area-inset-bottom)+--spacing(2))] mx-4"
          : "bottom-4",
      )}
    >
      <span className="me-auto text-body-sm font-medium tabular-nums">
        {picked.length} selected
      </span>
      {listable.length > 0 && (
        <Button
          size="sm"
          disabled={busy}
          onClick={() =>
            track.mutate(
              listable.map((x) => x.id),
              {
                onSuccess: (r) => {
                  toast.success(
                    `${r.items.length} added to the inventory${r.skipped ? `, ${r.skipped} skipped` : ""}`,
                  )
                  onDone()
                },
                onError: fail,
              },
            )
          }
        >
          <ListPlus />
          List {listable.length}
        </Button>
      )}
      {waiting.length > 0 && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() =>
            state.mutate(
              { ids: waiting.map((x) => x.id), state: "ignored" },
              {
                onSuccess: () => {
                  toast.success(`${waiting.length} ignored`)
                  onDone()
                },
                onError: fail,
              },
            )
          }
        >
          <EyeOff />
          Ignore {waiting.length}
        </Button>
      )}
      {ignored.length > 0 && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() =>
            state.mutate(
              { ids: ignored.map((x) => x.id), state: "new" },
              { onSuccess: onDone, onError: fail },
            )
          }
        >
          <RotateCcw />
          Bring back {ignored.length}
        </Button>
      )}
      {changed.length > 0 && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={() =>
            seen.mutate(
              changed.map((x) => x.id),
              { onSuccess: onDone, onError: fail },
            )
          }
        >
          <CheckCheck />
          Seen
        </Button>
      )}
      {waiting.length > 0 && kinds.size === 1 && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => router.push(ruleFromFinding(waiting[0], "ignore"))}
        >
          <Wand2 />
          Make a rule
        </Button>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label="Clear the selection"
        onClick={onClear}
      >
        <X />
      </Button>
    </div>
  )
}
