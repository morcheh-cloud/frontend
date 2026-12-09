"use client"

import { useQuery } from "@tanstack/react-query"
import {
  BellRing,
  CircleCheck,
  KeyRound,
  Map as MapIcon,
  Pencil,
  Plus,
  Radar,
  Router,
  ScanSearch,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react"
import Link from "next/link"
import { useState } from "react"
import { toast } from "sonner"
import { useChannels } from "@/app/(panel)/alerts/api"
import { ToggleRow } from "@/app/(panel)/cronjobs/components/editor-parts"
import {
  Empty,
  type Item,
  ItemMenu,
  Segmented,
} from "@/app/(panel)/servers/[id]/components/parts"
import { timeAgo } from "@/app/(panel)/servers/components/meta"
import { useAccess } from "@/components/auth/auth"
import { Field } from "@/components/field"
import { useJobList } from "@/components/jobs/api"
import { useJobActions } from "@/components/jobs/jobs-provider"
import { usePageCrumbs } from "@/components/panel/breadcrumbs"
import { ConfirmDialog, ResponsiveDialog } from "@/components/responsive-dialog"
import { SecretInput } from "@/components/secret-input"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useIsPhone } from "@/hooks/useIsPhone"
import { useOpen } from "@/hooks/useOpen"
import { api, fieldErrors } from "@/lib/api"
import type {
  NetworkAlerts,
  NetworkController,
  NetworkScan,
  SNMPCredential,
} from "@/lib/services"
import { cn } from "@/lib/utils"
import {
  useDeleteNetworkController,
  useDeleteNetworkScan,
  useDeleteSNMPCredential,
  useInstallNetworkTools,
  useNetworkScanner,
  useNetworkSetup,
  useRunDiscovery,
  useSaveNetworkAlerts,
  useSaveNetworkController,
  useSaveNetworkScan,
  useSaveSNMPCredential,
  useTestNetworkController,
} from "../api"
import { Choose } from "./parts"
import { useAssetsCan } from "./permissions"
import { AssetsShell } from "./shell"

// Network discovery's setup: the ranges scanned (and from which server),
// SNMP logins and the routers/controllers read over their API.

const cidrRe = /^(\d{1,3}\.){3}\d{1,3}(\/(1[6-9]|2\d|3[0-2]))?$/

export function NetworkSetupView() {
  const phone = useIsPhone()
  usePageCrumbs([{ href: "/assets/discovery/network", label: "Network" }])
  if (phone === null) return null
  return <Setup phone={phone} />
}

type Layer =
  | { kind: "scan"; item?: NetworkScan }
  | { kind: "cred"; item?: SNMPCredential }
  | { kind: "ctl"; item?: NetworkController }

function Setup({ phone }: { phone: boolean }) {
  const can = useAssetsCan()
  const setup = useNetworkSetup()
  const run = useRunDiscovery()
  const jobs = useJobActions()
  const list = useJobList()
  const [layer, setLayer] = useState<Layer | null>(null)
  const [open, setOpen] = useOpen("network-setup-layer")
  const edit = (l: Layer) => {
    setLayer(l)
    setOpen(true)
  }
  const running = (list.data ?? []).some(
    (j) =>
      j.kind === "asset-discovery" &&
      (j.state === "queued" || j.state === "running"),
  )
  const s = setup.data
  const scans = s?.scans ?? []
  const creds = s?.credentials ?? []
  const ctls = s?.controllers ?? []

  return (
    <AssetsShell phone={phone} title="Network" section="network-discovery">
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
            <Router className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-subheading font-light">
              Every device on your network
            </h2>
            <p className="text-body-sm text-muted-foreground">
              Switches, routers, access points, printers, cameras, UPSes… found
              from a server inside the network, then drawn on the map with the
              switch port each one is plugged into.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                [scans.length, "range", "ranges"],
                [creds.length, "SNMP login", "SNMP logins"],
                [ctls.length, "controller", "controllers"],
              ].map(([n, one, many]) => (
                <span
                  key={String(one)}
                  className="inline-flex h-7 items-center rounded-full bg-muted px-2.5 text-caption text-muted-foreground"
                >
                  {n} {n === 1 ? one : many}
                </span>
              ))}
            </div>
          </div>
          <div className={cn("flex flex-wrap gap-2", phone && "w-full")}>
            <Button
              variant="outline"
              className={cn(phone && "h-11 flex-1")}
              render={<Link href="/network?view=physical" />}
              nativeButton={false}
            >
              <MapIcon />
              Open the map
            </Button>
            {can.discover && (
              <Button
                className={cn(phone && "h-11 flex-1")}
                disabled={running || run.isPending}
                onClick={() =>
                  run.mutate(["network"], {
                    onSuccess: (j) => jobs.track(j),
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                <ScanSearch />
                {running ? "Scanning…" : "Scan now"}
              </Button>
            )}
          </div>
        </div>
      </section>

      <p
        className={cn(
          "flex gap-2 rounded-2xl bg-warning/10 px-4 py-3 text-body-sm text-foreground",
          phone && "mx-4",
        )}
      >
        <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warning" />
        <span>
          Scanning sends traffic to every address in a range. An intrusion
          detection system or a strict firewall may flag it: tell your network
          team, scan only ranges you own, and keep <b>Gentle</b> unless you need
          speed. Neighbour tables and DHCP leases are always read, without
          sending anything.
        </span>
      </p>

      {setup.isPending ? (
        <Skeleton className={cn("h-64 rounded-2xl", phone && "mx-4")} />
      ) : (
        <div
          className={cn(
            "grid gap-6",
            phone
              ? "grid-cols-[minmax(0,1fr)] px-4"
              : "grid-cols-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]",
          )}
        >
          <Ranges
            scans={scans}
            can={can.own}
            onEdit={(item) => edit({ kind: "scan", item })}
          />
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-6">
            {s && <AlertsCard alerts={s.alerts} can={can.own} />}
            <Credentials
              creds={creds}
              can={can.own}
              onEdit={(item) => edit({ kind: "cred", item })}
            />
            <Controllers
              ctls={ctls}
              can={can.own}
              onEdit={(item) => edit({ kind: "ctl", item })}
            />
          </div>
        </div>
      )}

      {layer?.kind === "scan" && (
        <ScanDialog
          key={layer.item?.id ?? "new"}
          open={open}
          onOpenChange={setOpen}
          item={layer.item}
        />
      )}
      {layer?.kind === "cred" && (
        <CredDialog
          key={layer.item?.id ?? "new"}
          open={open}
          onOpenChange={setOpen}
          item={layer.item}
        />
      )}
      {layer?.kind === "ctl" && (
        <ControllerDialog
          key={layer.item?.id ?? "new"}
          open={open}
          onOpenChange={setOpen}
          item={layer.item}
        />
      )}
    </AssetsShell>
  )
}

function SectionHead({
  title,
  hint,
  action,
}: {
  title: string
  hint: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1">
        <h2 className="text-body font-medium">{title}</h2>
        <p className="text-caption text-muted-foreground">{hint}</p>
      </div>
      {action}
    </div>
  )
}

function LastRun({
  at,
  ok,
  problem,
  text,
}: {
  at?: string
  ok: boolean
  problem?: string
  text: string
}) {
  if (!at) return <p className="text-caption text-ash">Not run yet</p>
  return (
    <p
      className={cn(
        "flex min-w-0 items-start gap-1.5 text-caption",
        ok ? "text-muted-foreground" : "text-warning",
      )}
    >
      {ok ? (
        <CircleCheck className="mt-px size-3.5 shrink-0 text-success" />
      ) : (
        <TriangleAlert className="mt-px size-3.5 shrink-0" />
      )}
      <span className="min-w-0 break-words">
        {timeAgo(at)} · {ok ? text : problem}
      </span>
    </p>
  )
}

// ---- Ranges ----

function Ranges({
  scans,
  can,
  onEdit,
}: {
  scans: NetworkScan[]
  can: boolean
  onEdit: (s?: NetworkScan) => void
}) {
  const save = useSaveNetworkScan()
  const remove = useDeleteNetworkScan()
  const [gone, setGone] = useState<NetworkScan | null>(null)
  const [confirm, setConfirm] = useOpen("network-scan-remove")
  return (
    <section className="min-w-0">
      <SectionHead
        title="Ranges to scan"
        hint="Each range is scanned from a server inside it (or one that routes to it)."
        action={
          can && (
            <Button
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => onEdit()}
            >
              <Plus />
              Add a range
            </Button>
          )
        }
      />
      {scans.length === 0 ? (
        <Empty
          className="mt-3"
          icon={Radar}
          title="No range yet"
          body="Without one, only what servers already know is read: their neighbour tables and DHCP leases. Add your office LAN, e.g. 192.168.1.0/24, scanned from a server in it."
          action={can && <Button onClick={() => onEdit()}>Add a range</Button>}
        />
      ) : (
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3">
          {scans.map((s) => {
            const menu: Item[][] = [
              [
                {
                  key: "edit",
                  label: "Edit",
                  icon: <Pencil />,
                  onSelect: () => onEdit(s),
                },
              ],
              [
                {
                  key: "remove",
                  label: "Stop scanning it",
                  icon: <Trash2 />,
                  destructive: true,
                  onSelect: () => {
                    setGone(s)
                    setConfirm(true)
                  },
                },
              ],
            ]
            return (
              <li
                key={s.id}
                className={cn(
                  "rounded-2xl border border-border p-4",
                  !s.enabled && "bg-subtle",
                )}
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                    <Radar className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-body-sm font-medium">
                      {s.name || s.cidrs.join(", ")}
                    </p>
                    <p className="truncate text-caption text-muted-foreground">
                      From {s.server_name}
                      {s.server_status && s.server_status !== "online"
                        ? ` (${s.server_status})`
                        : ""}{" "}
                      · {s.intensity === "gentle" ? "Gentle" : "Normal"}
                      {[
                        s.fingerprint && "ports",
                        s.broadcast && "announcements",
                        s.snmp && "SNMP",
                      ]
                        .filter(Boolean)
                        .map((x) => ` · ${x}`)
                        .join("")}
                    </p>
                  </div>
                  {can && (
                    <>
                      <Switch
                        aria-label="Scan it"
                        checked={s.enabled}
                        disabled={save.isPending}
                        onCheckedChange={(enabled) =>
                          save.mutate(
                            { id: s.id, body: { ...s, enabled } },
                            { onError: (e) => toast.error(e.message) },
                          )
                        }
                      />
                      <ItemMenu label={`More for ${s.name}`} groups={menu} />
                    </>
                  )}
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {s.cidrs.map((c) => (
                    <span
                      key={c}
                      className="inline-flex h-7 items-center rounded-full bg-muted px-2.5 font-mono text-caption"
                    >
                      {c}
                    </span>
                  ))}
                </div>
                <div className="mt-2">
                  <LastRun
                    at={s.last_run_at}
                    ok={s.last_ok}
                    problem={s.last_problem}
                    text={`${s.last_found} ${s.last_found === 1 ? "host" : "hosts"} up`}
                  />
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title="Stop scanning this range?"
        description="Devices found in it stay in Discovery until they're not seen any more."
        confirmLabel="Stop scanning"
        destructive
        onConfirm={() =>
          gone &&
          remove.mutate(gone.id ?? "", {
            onSuccess: () => setConfirm(false),
            onError: (e) => toast.error(e.message),
          })
        }
      />
    </section>
  )
}

function ScanDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: NetworkScan
}) {
  const save = useSaveNetworkScan()
  const servers = useQuery({
    queryKey: ["servers", "network-scan-picks"],
    queryFn: () => api.servers.listServers({ limit: 500 }),
    enabled: open,
  })
  const [f, setF] = useState<NetworkScan>(
    item ?? {
      name: "",
      enabled: true,
      server_id: "",
      cidrs: [],
      intensity: "gentle",
      fingerprint: true,
      broadcast: true,
      snmp: true,
      last_found: 0,
      last_ok: false,
    },
  )
  const [typed, setTyped] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (p: Partial<NetworkScan>) => setF((x) => ({ ...x, ...p }))
  const addCidr = (raw: string) => {
    const parts = raw.split(/[\s,]+/).filter(Boolean)
    const bad = parts.find((p) => !cidrRe.test(p))
    if (bad) {
      setErrors({ cidrs: `${bad} isn't a range like 192.168.1.0/24` })
      return
    }
    setErrors({})
    set({ cidrs: [...new Set([...f.cidrs, ...parts])] })
    setTyped("")
  }
  const submit = () => {
    const pending = typed.trim()
    const cidrs = pending
      ? [...new Set([...f.cidrs, ...pending.split(/[\s,]+/).filter(Boolean)])]
      : f.cidrs
    if (!f.server_id)
      return setErrors({ server_id: "Pick the server that scans" })
    if (cidrs.length === 0) return setErrors({ cidrs: "Add a range" })
    save.mutate(
      { id: item?.id, body: { ...f, cidrs } },
      {
        onSuccess: () => {
          toast.success(item ? "Range saved" : "Range added")
          onOpenChange(false)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          const out: Record<string, string> = {}
          for (const [k, v] of Object.entries(fe))
            out[k.startsWith("cidrs") ? "cidrs" : k] = v
          setErrors(out)
          if (Object.keys(out).length === 0) toast.error(e.message)
        },
      },
    )
  }
  const options = (servers.data?.items ?? []).map((s) => ({
    value: s.id,
    label: s.name,
    hint: s.host,
  }))

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Edit the range" : "Add a range to scan"}
      className="sm:max-w-xl"
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={save.isPending} onClick={submit}>
            {save.isPending ? "Saving…" : item ? "Save" : "Add the range"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field
          label="Scan from"
          hint="A server inside the network, or one that routes to it"
          error={errors.server_id}
        >
          {(p) => (
            <Choose
              id={p.id}
              value={f.server_id}
              onChange={(server_id) => set({ server_id })}
              options={options}
              placeholder={servers.isPending ? "Loading…" : "Pick a server"}
            />
          )}
        </Field>
        {f.server_id && (
          <Scanner
            server={f.server_id}
            cidrs={f.cidrs}
            onAdd={(c) => addCidr(c)}
          />
        )}
        <Field
          label="Ranges"
          hint="IPv4 ranges (at most /16) or single addresses; Enter adds"
          error={errors.cidrs}
        >
          {(p) => (
            <div className="grid gap-2">
              {f.cidrs.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {f.cidrs.map((c) => (
                    <span
                      key={c}
                      className="inline-flex h-8 items-center gap-1 rounded-full bg-muted ps-3 pe-1 font-mono text-caption"
                    >
                      {c}
                      <button
                        type="button"
                        aria-label={`Remove ${c}`}
                        onClick={() =>
                          set({ cidrs: f.cidrs.filter((x) => x !== c) })
                        }
                        className="flex size-6 items-center justify-center rounded-full hover:bg-mist"
                      >
                        <X className="size-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <Input
                {...p}
                value={typed}
                placeholder="192.168.1.0/24"
                inputMode="decimal"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === ",") {
                    e.preventDefault()
                    if (typed.trim()) addCidr(typed)
                  }
                }}
                onBlur={() => typed.trim() && addCidr(typed)}
              />
            </div>
          )}
        </Field>
        <Field label="Name" hint="Optional, e.g. Office LAN">
          {(p) => (
            <Input
              {...p}
              value={f.name}
              maxLength={100}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        <div className="grid gap-1.5">
          <span className="text-body-sm font-medium">Pace</span>
          <Segmented
            label="Pace"
            value={f.intensity}
            onChange={(intensity) => set({ intensity })}
            items={[
              { value: "gentle", label: "Gentle" },
              { value: "normal", label: "Normal" },
            ]}
          />
          <span className="text-caption text-muted-foreground">
            {f.intensity === "gentle"
              ? "At most 40 packets a second: slow on big ranges, easy on the network and on intrusion detection."
              : "nmap's usual pace: a /24 takes about a minute, but it's noticeable."}
          </span>
        </div>
        <div className="grid gap-2">
          {(
            [
              [
                "fingerprint",
                "Read the open ports",
                "Tells a printer from a camera from a switch (about 40 common ports per host).",
              ],
              [
                "broadcast",
                "Listen for announcements",
                "mDNS/Bonjour and UPnP: names and models of printers, TVs, NAS boxes. Needs root or sudo.",
              ],
              [
                "snmp",
                "Ask over SNMP",
                "Model, serial, firmware, LLDP/CDP neighbours and which switch port each device is on. Uses the SNMP logins.",
              ],
            ] as const
          ).map(([k, title, hint]) => (
            <div key={k} className="rounded-xl border border-border px-3 py-1">
              <ToggleRow
                id={`scan-${k}`}
                label={title}
                hint={hint}
                checked={f[k]}
                onChange={(v) => set({ [k]: v } as Partial<NetworkScan>)}
              />
            </div>
          ))}
        </div>
        <ToggleRow
          id="scan-enabled"
          label="Scan it"
          checked={f.enabled}
          onChange={(enabled) => set({ enabled })}
        />
      </div>
    </ResponsiveDialog>
  )
}

// What the picked server can do: tools, root, and its networks as ranges.
function Scanner({
  server,
  cidrs,
  onAdd,
}: {
  server: string
  cidrs: string[]
  onAdd: (cidr: string) => void
}) {
  const scanner = useNetworkScanner(server)
  const install = useInstallNetworkTools()
  const jobs = useJobActions()
  const list = useJobList()
  const installing = (list.data ?? []).some(
    (j) =>
      j.kind === "network-tools-install" &&
      (j.state === "queued" || j.state === "running"),
  )
  if (scanner.isPending)
    return (
      <Skeleton className="h-20 rounded-xl" aria-label="Checking the server" />
    )
  if (scanner.isError)
    return (
      <p className="rounded-xl bg-warning/10 px-3 py-2 text-caption text-warning">
        Couldn't check the server: {scanner.error.message}
      </p>
    )
  const s = scanner.data
  const missing = [!s.nmap && "nmap", !s.snmp && "net-snmp"].filter(Boolean)
  const subnets = s.subnets.filter((c) => !cidrs.includes(c))
  return (
    <div className="grid gap-2 rounded-xl bg-subtle p-3 text-caption">
      <p className="flex flex-wrap items-center gap-2">
        {missing.length === 0 ? (
          <span className="flex items-center gap-1.5 text-success">
            <CircleCheck className="size-3.5" />
            nmap and net-snmp are installed
          </span>
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-warning">
              <TriangleAlert className="size-3.5" />
              {missing.join(" and ")}{" "}
              {missing.length === 1 ? "isn't" : "aren't"} installed
            </span>
            {s.access !== "user" && (
              <Button
                size="sm"
                variant="outline"
                disabled={install.isPending || installing}
                onClick={() =>
                  install.mutate(server, {
                    onSuccess: (j) => jobs.track(j),
                    onError: (e) => toast.error(e.message),
                  })
                }
              >
                {installing ? "Installing…" : "Install them"}
              </Button>
            )}
          </>
        )}
      </p>
      <p className="text-muted-foreground">
        {s.access === "user"
          ? "Morche's login here has no root or sudo: hosts are found, but MACs only on its own subnet, and announcements aren't heard."
          : `Runs as ${s.access === "root" ? "root" : "root through sudo"}: MAC addresses and announcements are read too.`}
      </p>
      {subnets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-muted-foreground">Its networks:</span>
          {subnets.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onAdd(c)}
              className="inline-flex h-7 items-center gap-1 rounded-full border border-border bg-card px-2.5 font-mono hover:border-brand hover:text-brand"
            >
              <Plus className="size-3" />
              {c}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ---- New devices ----

const alertModes = [
  {
    value: "all",
    label: "Every new device",
    hint: "Anything that shows up for the first time.",
  },
  {
    value: "unknown",
    label: "Only unidentified ones",
    hint: "No type could be worked out, or the MAC is randomised.",
  },
  {
    value: "off",
    label: "Don't send",
    hint: "Automations and webhooks still get the event.",
  },
] as const

function AlertsCard({ alerts, can }: { alerts: NetworkAlerts; can: boolean }) {
  const save = useSaveNetworkAlerts()
  const channels = useChannels()
  const change = (patch: Partial<NetworkAlerts>) =>
    save.mutate(
      { ...alerts, ...patch },
      {
        onSuccess: () => toast.success("Saved"),
        onError: (e) => toast.error(e.message),
      },
    )
  return (
    <section className="min-w-0 rounded-2xl border border-border p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning/12 text-warning">
          <BellRing className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-body font-medium">New devices</h2>
          <p className="text-caption text-muted-foreground">
            {alerts.baselined
              ? "A device seen for the first time is sent to your channels. Ignore rules and Morche's own servers never are."
              : "The first network read is taken as what's normal: from the next one, a device seen for the first time is sent to your channels."}
          </p>
        </div>
      </div>
      <fieldset disabled={!can || save.isPending} className="mt-3 grid gap-2">
        <legend className="sr-only">What to send</legend>
        {alertModes.map((m) => (
          <button
            key={m.value}
            type="button"
            aria-pressed={alerts.mode === m.value}
            onClick={() => change({ mode: m.value })}
            className="flex min-h-11 items-start gap-3 rounded-xl border border-border px-3 py-2 text-start hover:bg-subtle disabled:opacity-60 aria-pressed:border-brand aria-pressed:bg-brand-soft/60"
          >
            <span
              aria-hidden
              className={cn(
                "mt-1 size-3.5 shrink-0 rounded-full border-2",
                alerts.mode === m.value
                  ? "border-brand bg-brand shadow-[inset_0_0_0_2px_var(--color-card)]"
                  : "border-mist",
              )}
            />
            <span className="min-w-0">
              <span className="block text-body-sm font-medium">{m.label}</span>
              <span className="block text-caption text-muted-foreground">
                {m.hint}
              </span>
            </span>
          </button>
        ))}
      </fieldset>
      {alerts.mode !== "off" && (
        <div className="mt-3">
          <p className="text-caption text-ash">
            Send to (none ticked = the default channels)
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {(channels.data ?? []).map((c) => {
              const on = alerts.channel_ids.includes(c.id)
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  disabled={!can || save.isPending}
                  onClick={() =>
                    change({
                      channel_ids: on
                        ? alerts.channel_ids.filter((x) => x !== c.id)
                        : [...alerts.channel_ids, c.id],
                    })
                  }
                  className="inline-flex h-9 items-center rounded-full border border-border px-3 text-body-sm hover:bg-subtle disabled:opacity-60 aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-strong"
                >
                  {c.name}
                  {c.is_default && (
                    <span className="ms-1 text-caption text-ash">default</span>
                  )}
                </button>
              )
            })}
            {channels.data?.length === 0 && (
              <span className="text-body-sm text-ash">
                No channels yet:{" "}
                <Link href="/alerts/channels" className="text-brand">
                  add one
                </Link>
                .
              </span>
            )}
          </div>
        </div>
      )}
      <p className="mt-3 text-caption text-ash">
        Each new device is also the event <code>network.device_new</code>:{" "}
        <Link href="/automations/new" className="text-brand">
          an automation
        </Link>{" "}
        can react to it.
      </p>
    </section>
  )
}

// ---- SNMP logins ----

function Credentials({
  creds,
  can,
  onEdit,
}: {
  creds: SNMPCredential[]
  can: boolean
  onEdit: (c?: SNMPCredential) => void
}) {
  const remove = useDeleteSNMPCredential()
  return (
    <section className="min-w-0">
      <SectionHead
        title="SNMP logins"
        hint="Tried in order on every host until one answers. A read-only community or v3 user is enough."
        action={
          can && (
            <Button
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => onEdit()}
            >
              <Plus />
              Add
            </Button>
          )
        }
      />
      {creds.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-mist px-4 py-3 text-caption text-muted-foreground">
          No SNMP login: models, serials, neighbours and switch ports won't be
          read. Many devices answer the community <code>public</code> out of the
          box.
        </p>
      ) : (
        <ul className="mt-3 divide-y divide-border rounded-2xl border border-border">
          {creds.map((c) => (
            <li key={c.id} className="flex items-center gap-3 px-4 py-3">
              <KeyRound className="size-4 shrink-0 text-ash" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-body-sm font-medium">{c.name}</p>
                <p className="truncate text-caption text-muted-foreground">
                  {c.version === "v3"
                    ? `v3 · ${c.username}${c.auth_proto ? ` · ${c.auth_proto}` : ""}${c.priv_proto ? `/${c.priv_proto}` : ""}`
                    : "v2c community"}
                  {c.last_used_at
                    ? ` · ${c.last_answered} answered ${timeAgo(c.last_used_at).toLowerCase()}`
                    : ""}
                </p>
              </div>
              {can && (
                <ItemMenu
                  label={`More for ${c.name}`}
                  groups={[
                    [
                      {
                        key: "edit",
                        label: "Edit",
                        icon: <Pencil />,
                        onSelect: () => onEdit(c),
                      },
                    ],
                    [
                      {
                        key: "remove",
                        label: "Remove",
                        icon: <Trash2 />,
                        destructive: true,
                        onSelect: () =>
                          remove.mutate(c.id ?? "", {
                            onError: (e) => toast.error(e.message),
                          }),
                      },
                    ],
                  ]}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function CredDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: SNMPCredential
}) {
  const save = useSaveSNMPCredential()
  const [f, setF] = useState<SNMPCredential>(
    item
      ? { ...item, community: "", auth_pass: "", priv_pass: "" }
      : {
          name: "",
          version: "v2c",
          community: "",
          username: "",
          auth_proto: "SHA",
          auth_pass: "",
          priv_proto: "AES",
          priv_pass: "",
          has_auth_pass: false,
          has_community: false,
          has_priv_pass: false,
          last_answered: 0,
        },
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (p: Partial<SNMPCredential>) => setF((x) => ({ ...x, ...p }))
  const keep = (has: boolean) => (item && has ? "Saved: blank keeps it" : "")
  const submit = () =>
    save.mutate(
      { id: item?.id, body: f },
      {
        onSuccess: () => {
          toast.success("SNMP login saved")
          onOpenChange(false)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          setErrors(fe)
          if (Object.keys(fe).length === 0) toast.error(e.message)
        },
      },
    )
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? "Edit the SNMP login" : "Add an SNMP login"}
      footer={
        <>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={save.isPending} onClick={submit}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label="Name" hint="e.g. Office switches" error={errors.name}>
          {(p) => (
            <Input
              {...p}
              value={f.name}
              maxLength={100}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        <Segmented
          label="Version"
          value={f.version}
          onChange={(version) => set({ version })}
          items={[
            { value: "v2c", label: "v2c (community)" },
            { value: "v3", label: "v3 (user)" },
          ]}
        />
        {f.version === "v2c" ? (
          <Field
            label="Community"
            hint={keep(f.has_community) || "Read-only is enough"}
            error={errors.community}
          >
            {(p) => (
              <SecretInput
                {...p}
                label="community"
                value={f.community ?? ""}
                autoComplete="off"
                onChange={(e) => set({ community: e.target.value })}
              />
            )}
          </Field>
        ) : (
          <>
            <Field label="User" error={errors.username}>
              {(p) => (
                <Input
                  {...p}
                  value={f.username ?? ""}
                  autoCapitalize="none"
                  onChange={(e) => set({ username: e.target.value })}
                />
              )}
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Authentication">
                {(p) => (
                  <Choose
                    id={p.id}
                    value={f.auth_proto ?? ""}
                    onChange={(v) =>
                      set({ auth_proto: v as SNMPCredential["auth_proto"] })
                    }
                    placeholder="None"
                    options={[
                      "MD5",
                      "SHA",
                      "SHA-224",
                      "SHA-256",
                      "SHA-384",
                      "SHA-512",
                    ].map((v) => ({ value: v, label: v }))}
                  />
                )}
              </Field>
              {f.auth_proto && (
                <Field
                  label="Its password"
                  hint={keep(f.has_auth_pass) || "At least 8 characters"}
                  error={errors.auth_pass}
                >
                  {(p) => (
                    <SecretInput
                      {...p}
                      value={f.auth_pass ?? ""}
                      autoComplete="off"
                      onChange={(e) => set({ auth_pass: e.target.value })}
                    />
                  )}
                </Field>
              )}
            </div>
            {f.auth_proto && (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Encryption" error={errors.priv_proto}>
                  {(p) => (
                    <Choose
                      id={p.id}
                      value={f.priv_proto ?? ""}
                      onChange={(v) =>
                        set({ priv_proto: v as SNMPCredential["priv_proto"] })
                      }
                      placeholder="None"
                      options={["DES", "AES", "AES-192", "AES-256"].map(
                        (v) => ({ value: v, label: v }),
                      )}
                    />
                  )}
                </Field>
                {f.priv_proto && (
                  <Field
                    label="Its password"
                    hint={keep(f.has_priv_pass) || "At least 8 characters"}
                    error={errors.priv_pass}
                  >
                    {(p) => (
                      <SecretInput
                        {...p}
                        value={f.priv_pass ?? ""}
                        autoComplete="off"
                        onChange={(e) => set({ priv_pass: e.target.value })}
                      />
                    )}
                  </Field>
                )}
              </div>
            )}
          </>
        )}
        <p className="text-caption text-ash">
          Sealed in Morche and handed to the scanning server over SSH on stdin:
          never on a command line or in the audit log.
        </p>
      </div>
    </ResponsiveDialog>
  )
}

// ---- Routers and controllers ----

const kindInfo = {
  mikrotik: {
    label: "MikroTik",
    hint: "RouterOS 7 REST API: turn on the www-ssl (or www) service; a read-only user is enough.",
    url: "https://192.168.88.1",
  },
  unifi: {
    label: "UniFi",
    hint: "UniFi Network: a local read-only admin. UniFi OS consoles (UDM, Cloud Key) and the classic controller both work.",
    url: "https://192.168.1.1 or https://unifi:8443",
  },
} as const

function Controllers({
  ctls,
  can,
  onEdit,
}: {
  ctls: NetworkController[]
  can: boolean
  onEdit: (c?: NetworkController) => void
}) {
  const remove = useDeleteNetworkController()
  return (
    <section className="min-w-0">
      <SectionHead
        title="Routers and controllers"
        hint="Their DHCP leases, ARP and MAC tables, Wi-Fi clients and neighbours: the most exact source."
        action={
          can && (
            <Button
              variant="outline"
              className="h-11 md:h-9"
              onClick={() => onEdit()}
            >
              <Plus />
              Add
            </Button>
          )
        }
      />
      {ctls.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-mist px-4 py-3 text-caption text-muted-foreground">
          Have a MikroTik router or a UniFi controller? Add it and every client,
          access point and switch it knows shows up, with its port.
        </p>
      ) : (
        <ul className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-2">
          {ctls.map((c) => (
            <li key={c.id} className="rounded-2xl border border-border p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-strong">
                  <Router className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-body-sm font-medium">{c.name}</p>
                  <p className="truncate text-caption text-muted-foreground">
                    {kindInfo[c.kind].label} · {c.url}
                    {c.via_server_name ? ` · through ${c.via_server_name}` : ""}
                  </p>
                </div>
                {can && (
                  <ItemMenu
                    label={`More for ${c.name}`}
                    groups={[
                      [
                        {
                          key: "edit",
                          label: "Edit",
                          icon: <Pencil />,
                          onSelect: () => onEdit(c),
                        },
                      ],
                      [
                        {
                          key: "remove",
                          label: "Remove",
                          icon: <Trash2 />,
                          destructive: true,
                          onSelect: () =>
                            remove.mutate(c.id ?? "", {
                              onError: (e) => toast.error(e.message),
                            }),
                        },
                      ],
                    ]}
                  />
                )}
              </div>
              <div className="mt-2">
                <LastRun
                  at={c.last_run_at}
                  ok={c.last_ok}
                  problem={c.last_problem}
                  text={c.last_summary || "Read"}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function ControllerDialog({
  open,
  onOpenChange,
  item,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  item?: NetworkController
}) {
  const { admin } = useAccess()
  const save = useSaveNetworkController()
  const test = useTestNetworkController()
  const servers = useQuery({
    queryKey: ["servers", "network-scan-picks"],
    queryFn: () => api.servers.listServers({ limit: 500 }),
    enabled: open,
  })
  const [f, setF] = useState<NetworkController>(
    item
      ? { ...item, password: "" }
      : {
          name: "",
          kind: "mikrotik",
          url: "",
          username: "",
          password: "",
          site: "",
          via_server_id: "",
          allow_internal: false,
          verify_tls: false,
          enabled: true,
          has_password: false,
          last_ok: false,
        },
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const set = (p: Partial<NetworkController>) => {
    setF((x) => ({ ...x, ...p }))
    test.reset()
  }
  const submit = () =>
    save.mutate(
      { id: item?.id, body: f },
      {
        onSuccess: () => {
          toast.success("Saved")
          onOpenChange(false)
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          setErrors(fe)
          if (Object.keys(fe).length === 0) toast.error(e.message)
        },
      },
    )
  const result = test.data
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={item ? `Edit ${item.name}` : "Add a router or controller"}
      className="sm:max-w-xl"
      footer={
        <>
          <Button
            variant="outline"
            className="me-auto"
            disabled={test.isPending || !f.url}
            onClick={() =>
              test.mutate(
                { ...f, saved_id: item?.id },
                { onError: (e) => toast.error(e.message) },
              )
            }
          >
            {test.isPending ? "Trying…" : "Test"}
          </Button>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button disabled={save.isPending} onClick={submit}>
            {save.isPending ? "Saving…" : "Save"}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-2">
          {(["mikrotik", "unifi"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={f.kind === k}
              onClick={() => set({ kind: k })}
              className="rounded-xl border border-border p-3 text-start hover:bg-subtle aria-pressed:border-brand aria-pressed:bg-brand-soft/60"
            >
              <span className="block text-body-sm font-medium">
                {kindInfo[k].label}
              </span>
            </button>
          ))}
        </div>
        <p className="text-caption text-muted-foreground">
          {kindInfo[f.kind].hint}
        </p>
        <Field label="Name" error={errors.name}>
          {(p) => (
            <Input
              {...p}
              value={f.name}
              maxLength={100}
              placeholder={f.kind === "mikrotik" ? "Office router" : "UniFi"}
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        <Field label="Address" error={errors.url}>
          {(p) => (
            <Input
              {...p}
              value={f.url}
              placeholder={kindInfo[f.kind].url}
              autoCapitalize="none"
              spellCheck={false}
              inputMode="url"
              onChange={(e) => set({ url: e.target.value })}
            />
          )}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="User" error={errors.username}>
            {(p) => (
              <Input
                {...p}
                value={f.username}
                autoCapitalize="none"
                onChange={(e) => set({ username: e.target.value })}
              />
            )}
          </Field>
          <Field
            label="Password"
            hint={item?.has_password ? "Saved: blank keeps it" : undefined}
            error={errors.password}
          >
            {(p) => (
              <SecretInput
                {...p}
                value={f.password ?? ""}
                autoComplete="off"
                onChange={(e) => set({ password: e.target.value })}
              />
            )}
          </Field>
        </div>
        {f.kind === "unifi" && (
          <Field label="Site" hint="Empty = default">
            {(p) => (
              <Input
                {...p}
                value={f.site ?? ""}
                placeholder="default"
                onChange={(e) => set({ site: e.target.value })}
              />
            )}
          </Field>
        )}
        <Field
          label="Reach it from"
          hint="A server in the same network reaches a router Morche can't"
          error={errors.via_server_id}
        >
          {(p) => (
            <Choose
              id={p.id}
              value={f.via_server_id ?? ""}
              onChange={(via_server_id) => set({ via_server_id })}
              placeholder="Morche itself"
              options={(servers.data?.items ?? []).map((s) => ({
                value: s.id,
                label: `Through ${s.name}`,
              }))}
            />
          )}
        </Field>
        {!f.via_server_id && (
          <ToggleRow
            id="ctl-internal"
            label="Allow a private address"
            hint={
              admin || item?.allow_internal
                ? "Needed for 10.x, 172.16–31.x and 192.168.x addresses."
                : "Only a system admin can allow it: or reach it through a server."
            }
            checked={f.allow_internal}
            disabled={!admin && !item?.allow_internal}
            onChange={(allow_internal) => set({ allow_internal })}
          />
        )}
        <ToggleRow
          id="ctl-tls"
          label="Check its certificate"
          hint="Off for a self-signed one, as routers mostly have."
          checked={f.verify_tls}
          onChange={(verify_tls) => set({ verify_tls })}
        />
        <ToggleRow
          id="ctl-enabled"
          label="Read it"
          checked={f.enabled}
          onChange={(enabled) => set({ enabled })}
        />
        {result && (
          <p
            className={cn(
              "rounded-xl px-3 py-2 text-body-sm",
              result.ok
                ? "bg-success/10 text-success"
                : "bg-destructive/10 text-destructive",
            )}
          >
            {result.ok
              ? `It answered: ${result.summary || `${result.devices} devices`}.`
              : `It didn't answer: ${result.problem}`}
          </p>
        )}
      </div>
    </ResponsiveDialog>
  )
}
