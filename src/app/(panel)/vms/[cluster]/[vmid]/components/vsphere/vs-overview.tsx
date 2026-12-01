"use client"

import { ArrowUpRight, HardDrive, Link2, Monitor, Network } from "lucide-react"
import Link from "next/link"
import type { ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { useStoredChoice } from "@/hooks/useStoredChoice"
import { formatDuration, formatSize } from "@/lib/format"
import { cn } from "@/lib/utils"

import { Meter } from "../../../../../servers/[id]/components/resources"
import { statusMeta } from "../../../../../servers/components/meta"
import { type Timeframe, useVsPerformance } from "../../../../api"
import { guestState, vmHref } from "../../../../components/meta"
import {
  RrdCharts,
  TimeframePicker,
  timeframes,
} from "../../../../components/parts"
import { useVmActions } from "../../../../components/vm-actions"
import { Pairs, Panel, TabBar, TabBody, Tag } from "../kit"
import { useVsPage } from "./vs-page"

const tfValues = timeframes.map((t) => t.value)

export const toolsLabel: Record<string, string> = {
  running: "Running",
  "not running": "Not running",
  "not installed": "Not installed",
  unknown: "Unknown",
}

export const healthMeta: Record<string, { label: string; tone: string }> = {
  green: { label: "Healthy", tone: "bg-success" },
  yellow: { label: "Warning", tone: "bg-warning" },
  red: { label: "Alert", tone: "bg-destructive" },
  gray: { label: "Unknown", tone: "bg-mist" },
}

export function VsOverview() {
  const { vm, phone } = useVsPage()
  const [tf, setTf] = useStoredChoice<Timeframe>(
    "morche.vms.timeframe",
    tfValues,
  )
  const perf = useVsPerformance(vm.cluster_id, vm.vmid, tf)
  const running = guestState(vm) === "running"

  return (
    <TabBody>
      <div className="grid min-w-0 gap-4 max-md:gap-0 xl:grid-cols-[minmax(0,2fr)_minmax(20rem,1fr)]">
        <div className="flex min-w-0 flex-col gap-4 max-md:gap-0">
          {running && <LiveNow />}
          <section className="flex min-w-0 flex-col gap-3 max-md:gap-0">
            <TabBar className="max-md:border-t-0">
              {phone && (
                <span className="font-label text-caption tracking-label text-ash uppercase">
                  History
                </span>
              )}
              <div className="max-md:ms-auto max-md:max-w-full max-md:overflow-x-auto">
                <TimeframePicker value={tf} onChange={setTf} />
              </div>
              {!phone && (
                <span className="text-caption text-ash">
                  {tf === "hour"
                    ? "vCenter's real-time samples, every 20 s"
                    : "Recorded by vCenter"}
                </span>
              )}
            </TabBar>
            {tf === "hour" && !running ? (
              <p className="text-body-sm text-muted-foreground max-md:px-4 max-md:py-3">
                vCenter keeps real-time numbers only while the machine runs.
                Pick Day or longer for its history.
              </p>
            ) : (
              <RrdCharts
                points={(perf.data?.points ?? []) as Record<string, number>[]}
                kind="guest"
                loading={perf.isLoading}
              />
            )}
            {perf.error && (
              <p className="text-body-sm text-destructive max-md:px-4 max-md:py-3">
                Couldn't read the history: {perf.error.message}
              </p>
            )}
          </section>
          <GuestDisks />
        </div>
        <div className="flex min-w-0 flex-col gap-4 max-md:gap-0">
          <About />
          <Interfaces />
          <LinkedServer />
          <Notes />
        </div>
      </div>
    </TabBody>
  )
}

function Tile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-2xl border border-border p-4 max-md:rounded-none max-md:border-0 max-md:px-4 max-md:py-3">
      <div className="mb-2 text-caption text-muted-foreground">{label}</div>
      {children}
    </div>
  )
}

// What it uses right now (vCenter's quick stats, every few seconds).
function LiveNow() {
  const { vm } = useVsPage()
  const cpu = Math.min(100, vm.cpu * 100)
  const mem = vm.maxmem ? (vm.mem / vm.maxmem) * 100 : 0
  const thin = vm.maxdisk > vm.disk
  return (
    <div className="grid grid-cols-2 gap-4 max-md:gap-0 max-md:divide-y max-md:divide-border max-md:border-b max-md:border-border lg:grid-cols-4">
      <Tile label="CPU">
        <div className="mb-2 text-subheading font-light tabular-nums">
          {cpu > 0 && cpu < 1 ? "<1" : Math.round(cpu)}%
        </div>
        <Meter value={cpu} label="CPU" />
        <div className="mt-1.5 text-caption text-ash">
          of {vm.cpus} {vm.cpus === 1 ? "vCPU" : "vCPUs"}
        </div>
      </Tile>
      <Tile label="Active memory">
        <div className="mb-2 text-subheading font-light tabular-nums">
          {formatSize(vm.mem)}
        </div>
        <Meter value={mem} label="Active memory" />
        <div className="mt-1.5 text-caption text-ash">
          of {formatSize(vm.maxmem)}
        </div>
      </Tile>
      <Tile label="On the datastores">
        <div className="mb-2 text-subheading font-light tabular-nums">
          {formatSize(vm.disk)}
        </div>
        {thin && (
          <Meter
            value={vm.maxdisk ? (vm.disk / vm.maxdisk) * 100 : 0}
            label="Disk space"
          />
        )}
        <div className="mt-1.5 text-caption text-ash">
          {thin
            ? `of ${formatSize(vm.maxdisk)} it may grow to`
            : "All of it set aside"}
        </div>
      </Tile>
      <Tile label="Up for">
        <div className="mb-2 text-subheading font-light tabular-nums">
          {vm.uptime ? formatDuration(vm.uptime) : "—"}
        </div>
        <div className="text-caption text-ash">
          {vm.boot_time
            ? `Started ${new Date(vm.boot_time).toLocaleString()}`
            : "VMware Tools reports it"}
        </div>
      </Tile>
    </div>
  )
}

function About() {
  const { vm } = useVsPage()
  const health = healthMeta[vm.health] ?? healthMeta.gray
  const sockets =
    vm.cores_per_socket > 0 ? Math.max(1, vm.cpus / vm.cores_per_socket) : 0
  return (
    <Panel
      title="About"
      aside={
        <Link
          href={vmHref(vm.cluster_id, vm.vmid, "hardware")}
          className="flex items-center gap-1 text-brand hover:underline max-md:min-h-11"
        >
          Hardware
          <ArrowUpRight className="size-3.5" />
        </Link>
      }
    >
      <Pairs
        items={[
          {
            label: "Health",
            value: (
              <span className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-full", health.tone)} />
                {health.label}
              </span>
            ),
          },
          { label: "Operating system", value: vm.os },
          {
            label: "Processor",
            value: `${vm.cpus} ${vm.cpus === 1 ? "vCPU" : "vCPUs"}${sockets > 1 ? ` · ${sockets} sockets` : ""}`,
          },
          { label: "Memory", value: formatSize(vm.maxmem) },
          { label: "Host", value: vm.node },
          { label: "Folder", value: vm.pool },
          { label: "Resource pool", value: vm.resource_pool },
          { label: "Datastores", value: vm.datastores.join(", ") },
          {
            label: "VMware Tools",
            value: `${toolsLabel[vm.tools ?? "unknown"] ?? vm.tools}${vm.tools_version ? ` · ${vm.tools_version}` : ""}`,
          },
          { label: "Guest host name", value: vm.host_name, mono: true },
          { label: "ID", value: `vm-${vm.vmid}`, mono: true },
        ]}
      />
    </Panel>
  )
}

// Addresses as VMware Tools reports them, per network adapter.
function Interfaces() {
  const { vm } = useVsPage()
  if (vm.nics.length === 0) return null
  return (
    <Panel title="Network">
      <ul className="flex flex-col divide-y divide-border">
        {vm.nics.map((n) => (
          <li key={n.label + n.mac} className="flex items-start gap-3 py-2.5">
            <Network className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-body-sm">
                <span className="font-medium">{n.network || n.label}</span>
                <span className="text-muted-foreground">{n.label}</span>
                {!n.connected && <Tag tone="warning">Unplugged</Tag>}
              </div>
              {n.ips.length > 0 ? (
                <div className="mt-0.5 font-mono text-caption break-all">
                  {n.ips.join("  ")}
                </div>
              ) : (
                <div className="mt-0.5 text-caption text-ash">
                  {vm.tools === "running"
                    ? "No address reported"
                    : "VMware Tools reports its addresses"}
                </div>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  )
}

// File systems inside the guest (VMware Tools), fullest first.
function GuestDisks() {
  const { vm } = useVsPage()
  const disks = vm.guest_disks
    .filter((d) => d.capacity > 0)
    .toSorted((a, b) => b.capacity - b.free - (a.capacity - a.free))
  if (disks.length === 0) return null
  return (
    <Panel title="Inside the guest">
      <ul className="flex flex-col divide-y divide-border">
        {disks.map((d) => {
          const used = d.capacity - d.free
          const pct = (used / d.capacity) * 100
          return (
            <li key={d.path} className="flex items-center gap-3 py-2.5">
              <HardDrive className="size-4 shrink-0 text-muted-foreground" />
              <span className="w-28 min-w-0 shrink-0 truncate font-mono text-caption sm:w-40">
                {d.path}
              </span>
              <Meter value={pct} label={d.path} className="min-w-0 flex-1" />
              <span className="w-32 shrink-0 text-end text-caption text-muted-foreground tabular-nums max-sm:w-20">
                <span className="max-sm:hidden">{formatSize(used)} of </span>
                {formatSize(d.capacity)}
              </span>
            </li>
          )
        })}
      </ul>
    </Panel>
  )
}

function LinkedServer() {
  const { vm, can } = useVsPage()
  const a = useVmActions()
  if (!vm.link) {
    if (!can("engineer") || vm.template) return null
    return (
      <Panel title="Server">
        <p className="text-body-sm text-muted-foreground">
          Link it to a server in Morche to open its terminal, files and services
          from here, and see both sides on one page.
        </p>
        <Button
          variant="outline"
          className="mt-3 max-md:w-full"
          onClick={() => a.link(vm)}
        >
          <Link2 />
          Link to a server…
        </Button>
      </Panel>
    )
  }
  const status =
    statusMeta[vm.link.server_status as keyof typeof statusMeta] ??
    statusMeta.unknown
  return (
    <Panel title="Server">
      <Link
        href={`/servers/${vm.link.server_id}`}
        className="-mx-2 flex items-center gap-3 rounded-lg p-2 hover:bg-muted max-md:min-h-14"
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Monitor className="size-4.5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-sm font-medium">
            {vm.link.server_name}
          </span>
          <span className="flex items-center gap-1.5 text-caption text-muted-foreground">
            <span className={cn("size-1.5 rounded-full", status.dot)} />
            {status.label}
          </span>
        </span>
        <ArrowUpRight className="size-4 text-ash" />
      </Link>
    </Panel>
  )
}

function Notes() {
  const { vm } = useVsPage()
  if (!vm.notes?.trim()) return null
  return (
    <Panel title="Notes">
      <p className="text-body-sm whitespace-pre-wrap text-muted-foreground">
        {vm.notes.trim()}
      </p>
    </Panel>
  )
}
