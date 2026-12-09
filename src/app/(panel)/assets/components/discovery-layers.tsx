"use client"

import {
  CheckCheck,
  EyeOff,
  GitMerge,
  History,
  ListPlus,
  RotateCcw,
  ScanSearch,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { toast } from "sonner"

import { Facts, SheetItems } from "@/app/(panel)/servers/[id]/components/parts"
import { timeAgo } from "@/app/(panel)/servers/components/meta"
import { BottomSheet } from "@/components/bottom-sheet"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"
import { formatSize } from "@/lib/format"
import type {
  AssetDiscovery,
  AssetDiscoverySource,
  AssetDiscoverySources,
} from "@/lib/services"
import { cn } from "@/lib/utils"
import {
  useSaveDiscoverySources,
  useSeenDiscoveryChanges,
  useSetDiscoveryState,
  useTrackDiscovery,
} from "../api"
import {
  deviceOf,
  everyText,
  findingSources,
  handledText,
  intervals,
  kindMeta,
  sourceLabel,
  sourceMeta,
  untilText,
  viaLabels,
} from "./discovery-meta"
import { FindingPills, useFindingMenu, useManage } from "./discovery-parts"
import { assetHref } from "./meta"
import { Choose } from "./parts"

// ---- One finding ----

const text = (v: unknown) =>
  Array.isArray(v) ? v.join(", ") : v == null ? "" : String(v)

function factsOf(x: AssetDiscovery) {
  const d = x.data ?? {}
  const rows: { label: string; value: ReactNode; wide?: boolean }[] = []
  const add = (label: string, v: unknown, wide = false) => {
    const t = text(v)
    if (t && t !== "0") rows.push({ label, value: t, wide })
  }
  switch (x.kind) {
    case "database":
      add("Service", d.service)
      add("Port", d.port)
      add("Server", d.server_name)
      add("Exposure", d.exposure)
      add("Container", d.container)
      break
    case "virtual_machine":
      add(d.guest_kind === "vmware" ? "vCenter" : "Cluster", d.cluster_name)
      add(d.guest_kind === "vmware" ? "Host" : "Node", d.node)
      if (d.guest_kind !== "vmware") add("VMID", d.vmid)
      add("Status", d.status)
      add("CPUs", d.cpus)
      if (typeof d.maxmem === "number" && d.maxmem > 0)
        add("Memory", formatSize(d.maxmem))
      if (typeof d.maxdisk === "number" && d.maxdisk > 0)
        add("Disk", formatSize(d.maxdisk))
      add("Operating system", d.os, true)
      add("Addresses", d.ips, true)
      break
    case "cloud_server":
      add("Account", d.account_name)
      add("Provider", d.provider)
      add("Region", d.region)
      add("Plan", d.plan)
      add("State", d.state)
      add("Operating system", d.os)
      add("Addresses", d.ips, true)
      break
    case "domain":
      add("Zone", d.zone)
      add("DNS server", d.dns_server_name)
      break
    case "network_device": {
      const snmp = (d.snmp ?? {}) as Record<string, unknown>
      add("Type", deviceOf(d.type).label)
      add("Addresses", d.ips, true)
      add("MAC address", d.mac)
      add("Maker", d.vendor)
      add("Model", d.model)
      add("Serial number", d.serial)
      add("Firmware", d.firmware)
      add("Host names", d.hostnames, true)
      add("Plugged into", d.attached_text, true)
      add("Location (SNMP)", snmp.location)
      if (typeof snmp.ports === "number" && snmp.ports > 0)
        add("Ports", `${snmp.up ?? 0} of ${snmp.ports} up`)
      add("Web page", d.web_title, true)
      add(
        "Seen by",
        (Array.isArray(d.via) ? d.via : []).map((v) => viaLabels[v] ?? v),
        true,
      )
      add("Why this type", d.type_why, true)
      add("Morche server", d.panel_server_name)
      break
    }
  }
  return rows
}

export function FindingLayer({
  open,
  onOpenChange,
  item,
  phone,
  can,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: AssetDiscovery
  phone: boolean
  can: boolean
}) {
  if (!item) return null
  const title = item.title
  const subtitle = `${kindMeta[item.kind]?.one ?? item.kind} · ${findingSources(item).map(sourceLabel).join(" + ")}`
  const body = (
    <FindingBody
      item={item}
      phone={phone}
      can={can}
      onClose={() => onOpenChange(false)}
    />
  )
  if (phone) {
    return (
      <BottomSheet
        open={open}
        onOpenChange={onOpenChange}
        title={title}
        full
        header={
          <div className="px-6 pt-1 pb-3">
            <p className="truncate text-subheading font-medium">{title}</p>
            <p className="text-body-sm text-muted-foreground">{subtitle}</p>
          </div>
        }
      >
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {body}
        </div>
      </BottomSheet>
    )
  }
  return (
    <Sheet open={open} onOpenChange={(next) => onOpenChange(next)}>
      <SheetContent className="w-full gap-0 data-[side=right]:sm:max-w-lg">
        <SheetHeader className="border-b border-border px-6 py-4">
          <SheetTitle className="truncate text-body">{title}</SheetTitle>
          <SheetDescription>{subtitle}</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5">{body}</div>
      </SheetContent>
    </Sheet>
  )
}

function FindingBody({
  item: x,
  phone,
  can,
  onClose,
}: {
  item: AssetDiscovery
  phone: boolean
  can: boolean
  onClose: () => void
}) {
  const router = useRouter()
  const manage = useManage(x)
  const state = useSetDiscoveryState()
  const track = useTrackDiscovery()
  const seen = useSeenDiscoveryChanges()
  const menu = useFindingMenu(x)
  const fail = (e: Error) => toast.error(e.message)
  const handled = handledText(x)
  const facts = factsOf(x)

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap gap-1.5 px-2">
        <FindingPills item={x} />
      </div>
      <p className="px-2 text-body-sm text-muted-foreground">{x.detail}</p>

      {can && x.state === "new" && (
        <div className="flex flex-wrap gap-2 px-2">
          {manage && (
            <Button
              className={cn(phone && "h-11 flex-1")}
              onClick={() => {
                onClose()
                manage.go()
              }}
            >
              {manage.label}
            </Button>
          )}
          {x.kind !== "virtual_machine" && (
            <Button
              variant="outline"
              className={cn(phone && "h-11 flex-1")}
              disabled={track.isPending}
              onClick={() =>
                track.mutate([x.id], {
                  onSuccess: (r) => {
                    const a = r.items[0]
                    if (a) toast.success(`${a.name} added to the inventory`)
                  },
                  onError: fail,
                })
              }
            >
              <ListPlus />
              Just list it
            </Button>
          )}
          <Button
            variant="ghost"
            className={cn(phone && "h-11")}
            onClick={() =>
              state.mutate({ ids: [x.id], state: "ignored" }, { onError: fail })
            }
          >
            <EyeOff />
            Ignore
          </Button>
        </div>
      )}

      {facts.length > 0 && <Facts items={facts} />}
      {x.kind === "network_device" && <DeviceSections item={x} />}

      {x.seen_in.length > 0 && (
        <section className="px-2">
          <h3 className="flex items-center gap-2 text-body-sm font-medium">
            <GitMerge className="size-4 text-ash" />
            Also seen as
          </h3>
          <p className="text-caption text-muted-foreground">
            The same machine, by its addresses: shown once so you decide once.
          </p>
          <ul className="mt-2 grid gap-2">
            {x.seen_in.map((s) => (
              <li
                key={s.key}
                className="rounded-xl border border-border px-3 py-2"
              >
                <p className="flex items-center gap-2 text-body-sm">
                  <span className="truncate font-medium">{s.title}</span>
                  <span className="ms-auto shrink-0 text-caption text-ash">
                    {sourceLabel(s.source)}
                  </span>
                </p>
                <p className="truncate text-caption text-muted-foreground">
                  {s.detail}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="px-2">
        <div className="flex items-center gap-2">
          <h3 className="flex flex-1 items-center gap-2 text-body-sm font-medium">
            <History className="size-4 text-ash" />
            Changes
          </h3>
          {can && x.changes_unseen && (
            <Button
              size="sm"
              variant="ghost"
              disabled={seen.isPending}
              onClick={() => seen.mutate([x.id], { onError: fail })}
            >
              <CheckCheck />
              Mark as seen
            </Button>
          )}
        </div>
        {x.changes.length === 0 ? (
          <p className="mt-1 text-caption text-muted-foreground">
            Nothing changed since it was first seen{" "}
            {timeAgo(x.first_seen).toLowerCase()}.
          </p>
        ) : (
          <ol className="mt-2 grid gap-2 border-s border-border ps-4">
            {x.changes.map((c) => (
              <li
                key={`${c.at}-${c.field}-${c.from}-${c.to}`}
                className="relative"
              >
                <span
                  aria-hidden
                  className={cn(
                    "absolute -start-[1.3rem] top-1.5 size-2 rounded-full",
                    x.changes_unseen && c.at === x.changes[0]?.at
                      ? "bg-warning"
                      : "bg-mist",
                  )}
                />
                <p className="text-body-sm">
                  <span className="font-medium">{c.field}</span>{" "}
                  <span className="text-muted-foreground">{c.from}</span>
                  {" → "}
                  <span>{c.to}</span>
                </p>
                <p className="text-caption text-ash">{timeAgo(c.at)}</p>
              </li>
            ))}
          </ol>
        )}
      </section>

      <Facts
        items={[
          { label: "First seen", value: timeAgo(x.first_seen) },
          { label: "Last seen", value: timeAgo(x.last_seen) },
          ...(x.state !== "new"
            ? [
                {
                  label: x.state === "ignored" ? "Ignored" : "Done",
                  value: `${handled}${x.handled_at ? ` · ${timeAgo(x.handled_at)}` : ""}`,
                  wide: true,
                },
              ]
            : []),
        ]}
      />

      {x.asset_id && (
        <div className="px-2">
          <Button
            variant="outline"
            className={cn(phone && "h-11 w-full")}
            onClick={() => {
              onClose()
              router.push(assetHref(x.asset_id ?? ""))
            }}
          >
            Open the asset
          </Button>
        </div>
      )}
      {can && x.state === "ignored" && (
        <div className="px-2">
          <Button
            variant="outline"
            className={cn(phone && "h-11 w-full")}
            onClick={() =>
              state.mutate({ ids: [x.id], state: "new" }, { onError: fail })
            }
          >
            <RotateCcw />
            Bring back to review
          </Button>
        </div>
      )}
      {can && menu.some((g) => g.length > 0) && (
        <div className="-mx-2">
          <SheetItems groups={menu} onOpenChange={() => onClose()} />
        </div>
      )}
    </div>
  )
}

// ---- Sources ----

export function SourcesLayer({
  open,
  onOpenChange,
  phone,
  data,
  canEdit,
  canRun,
  busy,
  onRead,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  phone: boolean
  data?: AssetDiscoverySources
  canEdit: boolean
  canRun: boolean
  busy: boolean
  onRead: (source: string) => void
}) {
  const save = useSaveDiscoverySources()
  const items = data?.items ?? []
  const change = (
    s: AssetDiscoverySource,
    patch: Partial<AssetDiscoverySource>,
  ) =>
    save.mutate(
      items.map((i) =>
        i.source === s.source
          ? { source: i.source, enabled: i.enabled, hours: i.hours, ...patch }
          : { source: i.source, enabled: i.enabled, hours: i.hours },
      ),
      {
        onSuccess: () => toast.success(`${sourceLabel(s.source)} saved`),
        onError: (e) => toast.error(e.message),
      },
    )

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Sources"
      description="What discovery reads, and how often each source is read on its own."
      className="sm:max-w-2xl"
    >
      <div className="grid gap-3">
        <p
          className={cn(
            "rounded-xl px-3 py-2 text-caption",
            data?.auto_discover
              ? "bg-subtle text-muted-foreground"
              : "bg-warning/10 text-warning",
          )}
        >
          {data?.auto_discover
            ? `Looking on a schedule is on: a source set to “As the workspace” is read ${everyText(data.discover_hours)}.`
            : "Looking on a schedule is off: sources are read only when someone presses Look now."}{" "}
          <Link href="/assets/settings" className="underline">
            Change it in Settings
          </Link>
        </p>
        <ul className="grid gap-2">
          {items.map((s) => {
            const meta = sourceMeta[s.source]
            const Icon = meta.icon
            return (
              <li
                key={s.source}
                className="grid gap-3 rounded-2xl border border-border p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-body-sm font-medium">{meta.label}</p>
                    <p className="text-caption text-muted-foreground">
                      {meta.reads}: {meta.finds.toLowerCase()}.
                    </p>
                    <p className="text-caption text-ash">
                      {s.targets === 0 ? meta.none : meta.target(s.targets)}
                      {s.finished_at
                        ? ` · read ${timeAgo(s.finished_at).toLowerCase()}, ${s.found} found`
                        : " · not read yet"}
                      {s.next_at ? ` · next ${untilText(s.next_at)}` : ""}
                    </p>
                  </div>
                  <Switch
                    aria-label={`Read ${meta.label}`}
                    checked={s.enabled}
                    disabled={!canEdit || save.isPending}
                    onCheckedChange={(enabled) => change(s, { enabled })}
                  />
                </div>
                {s.problems.length > 0 && (
                  <ul className="grid gap-1 rounded-xl bg-warning/10 px-3 py-2 text-caption text-warning">
                    {s.problems.map((p) => (
                      <li key={p} className="break-words">
                        {p}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-center gap-2">
                  {canEdit ? (
                    <div className={cn(phone ? "w-full" : "w-52")}>
                      <Choose
                        allowNone={false}
                        value={String(s.hours)}
                        onChange={(v) => change(s, { hours: Number(v) })}
                        options={intervals}
                        className={cn(!phone && "h-9")}
                      />
                    </div>
                  ) : (
                    <span className="text-caption text-muted-foreground">
                      {s.hours ? everyText(s.hours) : "As the workspace"}
                    </span>
                  )}
                  {canRun && (
                    <Button
                      variant="outline"
                      className={cn(phone ? "h-11 w-full" : "h-9")}
                      disabled={busy || s.targets === 0}
                      onClick={() => onRead(s.source)}
                    >
                      <ScanSearch />
                      Read now
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
        {!canEdit && (
          <p className="text-caption text-ash">
            Only a workspace Owner can change the sources.
          </p>
        )}
      </div>
    </ResponsiveDialog>
  )
}

// Open ports and the devices it connects to, for a network device.
function DeviceSections({ item: x }: { item: AssetDiscovery }) {
  const d = x.data ?? {}
  const ports = (Array.isArray(d.ports) ? d.ports : []) as {
    port: number
    service?: string
    product?: string
    version?: string
  }[]
  const links = (Array.isArray(d.links) ? d.links : []) as {
    device: string
    name: string
    local_port?: string
    remote_port?: string
    via: string
  }[]
  const services = (Array.isArray(d.services) ? d.services : []) as string[]
  if (ports.length === 0 && links.length === 0 && services.length === 0)
    return null
  return (
    <div className="grid gap-4 px-2">
      {links.length > 0 && (
        <section>
          <h3 className="text-body-sm font-medium">Connected to</h3>
          <ul className="mt-2 grid gap-1.5">
            {links.map((l) => (
              <li
                key={l.device}
                className="flex min-w-0 items-center gap-2 rounded-xl border border-border px-3 py-2 text-body-sm"
              >
                <span className="min-w-0 flex-1 truncate font-medium">
                  {l.name}
                </span>
                <span className="shrink-0 font-mono text-caption text-muted-foreground">
                  {[l.local_port, l.remote_port].filter(Boolean).join(" ↔ ")}
                </span>
                <span className="shrink-0 text-caption text-ash uppercase">
                  {l.via}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {ports.length > 0 && (
        <section>
          <h3 className="text-body-sm font-medium">Open ports</h3>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {ports.map((p) => (
              <li
                key={p.port}
                title={[p.product, p.version].filter(Boolean).join(" ")}
                className="inline-flex h-7 items-center gap-1.5 rounded-full bg-muted px-2.5 text-caption"
              >
                <span className="font-mono tabular-nums">{p.port}</span>
                {p.service && (
                  <span className="text-muted-foreground">{p.service}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {services.length > 0 && (
        <section>
          <h3 className="text-body-sm font-medium">Announces (mDNS)</h3>
          <p className="mt-1 font-mono text-caption text-muted-foreground">
            {services.join(" · ")}
          </p>
        </section>
      )}
    </div>
  )
}
