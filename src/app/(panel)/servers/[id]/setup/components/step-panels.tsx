"use client"

import {
  Check,
  Container,
  Info,
  KeyRound,
  Plus,
  ShieldCheck,
  TriangleAlert,
  X,
} from "lucide-react"
import Link from "next/link"
import { type ReactNode, useState } from "react"

import { useChannels } from "@/app/(panel)/alerts/api"
import {
  Callout,
  ToggleRow,
} from "@/app/(panel)/cronjobs/components/editor-parts"
import { Field } from "@/components/field"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { formatSize } from "@/lib/format"
import type { ServerSetup } from "@/lib/services"
import { cn } from "@/lib/utils"
import { useServerActions } from "../../../components/server-actions"
import { Segmented } from "../../components/parts"
import { useServerPage } from "../../components/server-page"
import {
  type AlertKey,
  alertKeys,
  alertPreset,
  browserZone,
  type Draft,
  type Port,
  type SSHChoice,
  type StepKey,
  sshFindings,
} from "./steps"

export type PanelProps = {
  s: ServerSetup
  d: Draft
  set: (patch: Partial<Draft>) => void
  serverId: string
  workspaceId: string
  covered: Set<AlertKey>
}

export function StepOptions({ step, ...p }: PanelProps & { step: StepKey }) {
  switch (step) {
    case "upgrade":
      return <UpgradePanel {...p} />
    case "auto_updates":
      return <AutoUpdatesPanel {...p} />
    case "firewall":
      return <FirewallPanel {...p} />
    case "fail2ban":
      return <Fail2banPanel {...p} />
    case "ssh":
      return <SSHPanel {...p} />
    case "clock":
      return <ClockPanel {...p} />
    case "swap":
      return <SwapPanel {...p} />
    case "hostname":
      return <HostnamePanel {...p} />
    case "alerts":
      return <AlertsPanel {...p} />
  }
}

// A labelled block of options inside a step.
function Group({
  title,
  hint,
  children,
}: {
  title: string
  hint?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-3">
      <div>
        <h4 className="text-body-sm font-medium">{title}</h4>
        {hint && <p className="text-caption text-muted-foreground">{hint}</p>}
      </div>
      {children}
    </div>
  )
}

// One choice of a few, as cards: a title and a line on what it means.
function Choices<T extends string>({
  label,
  value,
  onChange,
  items,
}: {
  label: string
  value: T
  onChange: (v: T) => void
  items: {
    value: T
    title: string
    body: ReactNode
    disabled?: string
    tag?: string
  }[]
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]"
    >
      {items.map((it) => {
        const on = value === it.value
        return (
          // biome-ignore lint/a11y/useSemanticElements: a card, not a bare radio
          <button
            key={it.value}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!!it.disabled}
            onClick={() => onChange(it.value)}
            className={cn(
              "flex min-h-11 min-w-0 flex-col gap-0.5 rounded-xl border px-3.5 py-3 text-start transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60",
              on
                ? "border-brand bg-brand-soft/60"
                : "border-border hover:bg-muted/60",
            )}
          >
            <span className="flex items-center gap-2 text-body-sm font-medium">
              <span
                className={cn(
                  "flex size-4 shrink-0 items-center justify-center rounded-full border",
                  on ? "border-brand bg-brand text-white" : "border-mist",
                )}
              >
                {on && <span className="size-1.5 rounded-full bg-white" />}
              </span>
              <span className="min-w-0 truncate">{it.title}</span>
              {it.tag && (
                <span className="ms-auto shrink-0 rounded-full bg-brand-soft px-2 py-0.5 text-caption text-brand-strong">
                  {it.tag}
                </span>
              )}
            </span>
            <span className="ps-6 text-caption text-muted-foreground">
              {it.disabled ?? it.body}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ---- Updates ----

function UpgradePanel({ s, d, set }: PanelProps) {
  const apt = s.package_manager === "apt-get"
  return (
    <>
      <Group
        title="What to install"
        hint="It runs in the background; you can leave the page."
      >
        <Choices
          label="What to install"
          value={d.upgradeMode}
          onChange={(upgradeMode) => set({ upgradeMode })}
          items={[
            {
              value: "all",
              title: "Every update",
              tag: "Recommended",
              body: "What the package manager offers, nothing added or removed.",
            },
            {
              value: "security",
              title: "Security only",
              body: "Just the fixes for known holes.",
              disabled: apt ? undefined : "apt only",
            },
            {
              value: "full",
              title: "Full upgrade",
              body: "May also add or remove packages to finish an update.",
              disabled: apt ? undefined : "apt only",
            },
          ]}
        />
      </Group>
      {s.updates.reboot_required && (
        <Callout icon={<Info />}>
          The server already waits for a restart from an earlier update. Quick
          setup tells you at the end; restart it then.
        </Callout>
      )}
    </>
  )
}

function AutoUpdatesPanel({ s }: PanelProps) {
  const apt = s.package_manager === "apt-get"
  const tool = apt ? "unattended-upgrades" : "dnf-automatic"
  return (
    <Group title="What Morche does">
      <ul className="flex flex-col gap-2 text-body-sm">
        {!s.auto_updates.tool && (
          <Bullet>
            Installs <Code>{tool}</Code>
          </Bullet>
        )}
        <Bullet>
          {apt
            ? "Turns on the daily run (APT::Periodic), which installs security updates"
            : "Turns on its timer and lets it apply the updates it finds"}
        </Bullet>
        <Bullet>
          Never restarts the server by itself: the Packages page says when one
          is waiting
        </Bullet>
      </ul>
    </Group>
  )
}

// ---- Firewall ----

const portPresets: { label: string; ports: Port[] }[] = [
  {
    label: "Web (80, 443)",
    ports: [
      { port: 80, protocol: "tcp" },
      { port: 443, protocol: "tcp" },
    ],
  },
  { label: "HTTP/3 (443/udp)", ports: [{ port: 443, protocol: "udp" }] },
  { label: "Mail (25, 587, 993)", ports: [25, 587, 993].map(tcp) },
  { label: "WireGuard (51820/udp)", ports: [{ port: 51820, protocol: "udp" }] },
]

function tcp(port: number): Port {
  return { port, protocol: "tcp" }
}

const samePort = (a: Port, b: Port) =>
  a.port === b.port && a.protocol === b.protocol

function FirewallPanel({ s, d, set }: PanelProps) {
  const [text, setText] = useState("")
  const [udp, setUdp] = useState(false)
  const port = Number(text)
  const valid = Number.isInteger(port) && port >= 1 && port <= 65535
  const sshPort = s.ssh.port || 22
  const add = (ports: Port[]) =>
    set({
      ports: [
        ...d.ports,
        ...ports.filter((p) => !d.ports.some((q) => samePort(p, q))),
      ],
    })
  const remove = (p: Port) =>
    set({ ports: d.ports.filter((q) => !samePort(p, q)) })
  return (
    <>
      <Group
        title="What gets in"
        hint={
          s.firewall.active
            ? "It's already on: these are added to its rules."
            : "Everything else coming in is blocked. Going out stays open."
        }
      >
        <div className="flex flex-wrap gap-2">
          <PortChip fixed label={`SSH (${sshPort})`} />
          {d.ports.map((p) => (
            <PortChip
              key={`${p.port}/${p.protocol}`}
              label={`${p.port}${p.protocol === "udp" ? "/udp" : ""}`}
              onRemove={() => remove(p)}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {portPresets
            .filter(
              (x) => !x.ports.every((p) => d.ports.some((q) => samePort(p, q))),
            )
            .map((x) => (
              <Button
                key={x.label}
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => add(x.ports)}
              >
                <Plus />
                {x.label}
              </Button>
            ))}
        </div>
        <form
          className="flex flex-wrap items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!valid) return
            add([{ port, protocol: udp ? "udp" : "tcp" }])
            setText("")
          }}
        >
          <Field
            label="Another port"
            className="w-40"
            error={text && !valid ? "1 to 65535" : undefined}
          >
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                placeholder="8080"
                value={text}
                onChange={(e) => setText(e.target.value.replace(/\D/g, ""))}
              />
            )}
          </Field>
          <Segmented
            label="Protocol"
            value={udp ? "udp" : "tcp"}
            onChange={(v) => setUdp(v === "udp")}
            items={[
              { value: "tcp", label: "TCP" },
              { value: "udp", label: "UDP" },
            ]}
          />
          <Button type="submit" variant="outline" disabled={!valid}>
            Add
          </Button>
        </form>
      </Group>
      <Callout icon={<ShieldCheck />}>
        Morche lets its own SSH port in first. Turning the firewall on waits for
        Morche to sign in again over a new connection; if it can't, the server
        turns it back off within 90 seconds.
      </Callout>
      {s.docker && (
        <Callout icon={<Container />} tone="warning">
          Docker publishes container ports past ufw and firewalld. Limit who
          reaches them on the Firewall page's Containers tab afterwards.
        </Callout>
      )}
      {s.container && (
        <Callout icon={<TriangleAlert />} tone="warning">
          This server is a container ({s.container}): its host may not let a
          firewall run inside it.
        </Callout>
      )}
    </>
  )
}

function PortChip({
  label,
  fixed,
  onRemove,
}: {
  label: string
  fixed?: boolean
  onRemove?: () => void
}) {
  return (
    <span
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border ps-3 text-body-sm max-md:h-10",
        fixed
          ? "border-transparent bg-brand-soft pe-3 text-brand-strong"
          : "border-border pe-1",
      )}
    >
      {fixed && <Check className="size-3.5" />}
      {label}
      {onRemove && (
        <button
          type="button"
          aria-label={`Remove ${label}`}
          onClick={onRemove}
          className="flex size-6 items-center justify-center rounded-full text-ash hover:bg-muted hover:text-foreground max-md:size-8"
        >
          <X className="size-3.5" />
        </button>
      )}
    </span>
  )
}

function Fail2banPanel({ s }: PanelProps) {
  return (
    <Group title="What Morche does">
      <ul className="flex flex-col gap-2 text-body-sm">
        {!s.fail2ban.installed && (
          <Bullet>
            Installs <Code>fail2ban</Code>
            {s.package_manager === "dnf" || s.package_manager === "yum"
              ? " (from EPEL)"
              : ""}
          </Bullet>
        )}
        <Bullet>
          Turns on the <Code>sshd</Code> jail, reading the SSH log (or the
          journal when there is none)
        </Bullet>
        <Bullet>
          Bans an address for 10 minutes after 5 failed sign-ins in 10 minutes
          (fail2ban's defaults; change them on the Fail2ban page)
        </Bullet>
      </ul>
    </Group>
  )
}

// ---- SSH ----

function SSHPanel({ s, d, set }: PanelProps) {
  const { server } = useServerPage()
  const actions = useServerActions()
  const c = d.ssh
  const put = (patch: Partial<SSHChoice>) => set({ ssh: { ...c, ...patch } })
  const key = s.login.method === "key"
  const root = s.login.user === "root"
  const findings = sshFindings(s)
  const n = s.ssh
  return (
    <>
      {findings.length > 0 && (
        <ul className="flex flex-col gap-1.5">
          {findings.map((f) => (
            <li key={f.text} className="flex items-center gap-2 text-body-sm">
              <TriangleAlert
                className={cn(
                  "size-4 shrink-0",
                  f.serious ? "text-warning" : "text-ash",
                )}
              />
              {f.text}
            </li>
          ))}
        </ul>
      )}
      <Group
        title="Signing in as root"
        hint={`Now: ${n.permit_root_login || "unknown"}`}
      >
        <Choices
          label="Signing in as root"
          value={c.rootLogin}
          onChange={(rootLogin) => put({ rootLogin })}
          items={[
            {
              value: "no",
              title: "Never",
              tag: root ? undefined : "Recommended",
              body: "People sign in as themselves, then use sudo.",
              disabled: root
                ? "Morche signs in as root, so this would lock it out"
                : undefined,
            },
            {
              value: "prohibit-password",
              title: "With a key only",
              tag: root && key ? "Recommended" : undefined,
              body: "root can still sign in, never with a password.",
              disabled:
                root && !key
                  ? "Morche signs in as root with a password"
                  : undefined,
            },
            { value: "keep", title: "Leave it", body: "As it is now." },
          ]}
        />
      </Group>
      <Group
        title="Passwords"
        hint={`Now: ${n.password_login ? "allowed" : "off"}`}
      >
        <Choices
          label="Passwords"
          value={c.passwordLogin}
          onChange={(passwordLogin) => put({ passwordLogin })}
          items={[
            {
              value: "off",
              title: "Keys only",
              tag: key ? "Recommended" : undefined,
              body: "Nobody can sign in with a password; guessing stops working.",
              disabled: key
                ? undefined
                : "Morche signs in with a password: give it a key first",
            },
            { value: "keep", title: "Leave it", body: "As it is now." },
          ]}
        />
        {!key && (
          <Callout icon={<KeyRound />}>
            To turn passwords off, put an SSH key on the server for{" "}
            {s.login.user}, switch Morche's login to it, then run this step
            again.{" "}
            <button
              type="button"
              onClick={() => actions.editServer(server)}
              className="text-brand underline-offset-4 hover:underline"
            >
              Edit the server's login
            </button>
          </Callout>
        )}
      </Group>
      <Group title="Also">
        <div className="flex flex-col gap-1">
          <ToggleRow
            id="ssh-tries"
            label="3 tries per connection"
            hint={`Now ${n.max_auth_tries ?? "?"}. Slows down guessing.`}
            checked={c.maxAuthTries}
            onChange={(maxAuthTries) => put({ maxAuthTries })}
          />
          <ToggleRow
            id="ssh-grace"
            label="30 seconds to sign in"
            hint={`Now ${n.login_grace_seconds} s. Half-open connections go sooner.`}
            checked={c.loginGrace}
            onChange={(loginGrace) => put({ loginGrace })}
          />
          <ToggleRow
            id="ssh-dead"
            label="Close dead connections"
            hint="Asks quiet clients every 5 minutes; drops ones that stopped answering."
            checked={c.dropDead}
            onChange={(dropDead) => put({ dropDead })}
          />
          <ToggleRow
            id="ssh-x11"
            label="No X11 forwarding"
            hint={`Now ${n.x11_forwarding ? "on" : "off"}. Servers rarely need it.`}
            checked={c.noX11}
            onChange={(noX11) => put({ noX11 })}
          />
        </div>
      </Group>
      <Callout icon={<ShieldCheck />}>
        Morche writes these to{" "}
        <Code>/etc/ssh/sshd_config.d/00-morche.conf</Code>, tests them with{" "}
        <Code>sshd -t</Code>, then signs in again over a new connection before
        keeping them. If it can't, the server puts the old settings back within
        90 seconds. Sessions open now stay open.
      </Callout>
    </>
  )
}

// ---- Clock ----

const zones = (() => {
  try {
    return Intl.supportedValuesOf("timeZone")
  } catch {
    return [] as string[]
  }
})()

function ClockPanel({ s, d, set }: PanelProps) {
  const mine = browserZone()
  const known =
    !d.timezone ||
    zones.length === 0 ||
    zones.includes(d.timezone) ||
    d.timezone === "UTC" ||
    d.timezone.startsWith("Etc/")
  return (
    <>
      <Group title="Time zone">
        <div className="flex flex-wrap items-start gap-2">
          <Field
            label="Zone"
            className="w-72 max-md:w-full"
            hint={`Now ${s.clock.timezone || "not set"}. Logs and cron jobs follow it.`}
            error={known ? undefined : "Not a time zone name"}
          >
            {(p) => (
              <>
                <Input
                  {...p}
                  list="setup-zones"
                  value={d.timezone}
                  onChange={(e) => set({ timezone: e.target.value })}
                  placeholder="Asia/Tehran"
                />
                <datalist id="setup-zones">
                  {zones.map((z) => (
                    <option key={z} value={z} />
                  ))}
                </datalist>
              </>
            )}
          </Field>
          <div className="flex flex-wrap gap-2 md:mt-7">
            {mine && mine !== d.timezone && (
              <Button
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => set({ timezone: mine })}
              >
                Mine ({mine})
              </Button>
            )}
            {d.timezone !== "Etc/UTC" && (
              <Button
                variant="outline"
                size="sm"
                className="max-md:h-11"
                onClick={() => set({ timezone: "Etc/UTC" })}
              >
                UTC
              </Button>
            )}
          </div>
        </div>
      </Group>
      <ToggleRow
        id="setup-ntp"
        label="Keep the clock in step"
        hint={
          s.clock.can_ntp
            ? s.clock.ntp
              ? "Already on."
              : "Turns on time sync with the server's own time servers."
            : "No time sync service is installed (chrony or systemd-timesyncd)."
        }
        checked={d.ntp && s.clock.can_ntp}
        disabled={!s.clock.can_ntp || s.clock.ntp}
        onChange={(ntp) => set({ ntp })}
      />
    </>
  )
}

// ---- Swap ----

function SwapPanel({ s, d, set }: PanelProps) {
  const sizes = [...new Set([512, 1024, 2048, 4096, s.memory.suggested_mb])]
    .filter(
      (mb) =>
        mb * 2 ** 20 < s.memory.disk_free - 2 ** 30 || !s.memory.disk_free,
    )
    .sort((a, b) => a - b)
  return (
    <>
      <p className="text-body-sm text-muted-foreground">
        {formatSize(s.memory.total)} of memory ·{" "}
        {s.memory.disk_free
          ? `${formatSize(s.memory.disk_free)} free on /`
          : "free disk unknown"}
        {s.memory.root_fs ? ` (${s.memory.root_fs})` : ""}
      </p>
      <Group
        title="Size"
        hint={`A file at /swapfile, on at every boot. ${formatSize(s.memory.suggested_mb * 2 ** 20)} suits this server.`}
      >
        <div className="flex flex-wrap items-end gap-2">
          <Segmented
            label="Size"
            value={String(d.swapMB)}
            onChange={(v) => set({ swapMB: Number(v) })}
            items={sizes.map((mb) => ({
              value: String(mb),
              label: formatSize(mb * 2 ** 20),
            }))}
          />
          <Field label="Or in MB" className="w-32">
            {(p) => (
              <Input
                {...p}
                inputMode="numeric"
                value={String(d.swapMB)}
                onChange={(e) =>
                  set({ swapMB: Number(e.target.value.replace(/\D/g, "")) })
                }
              />
            )}
          </Field>
        </div>
      </Group>
      <ToggleRow
        id="setup-swappiness"
        label="Use it only when memory runs short"
        hint="Sets vm.swappiness to 10 (the kernel's default is 60), so programs stay in memory while it lasts."
        checked={d.swappiness > 0}
        onChange={(on) => set({ swappiness: on ? 10 : 0 })}
      />
    </>
  )
}

// ---- Name ----

function HostnamePanel({ s, d, set }: PanelProps) {
  return (
    <>
      <Field
        label="Name"
        className="max-w-md"
        hint="Letters, digits and hyphens; dots for a full name like web-1.example.com. Morche's own name for it stays."
      >
        {(p) => (
          <Input
            {...p}
            value={d.hostname}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            onChange={(e) => set({ hostname: e.target.value })}
            placeholder="web-1"
          />
        )}
      </Field>
      <div className="max-w-md rounded-xl bg-subtle px-4 py-3 font-mono text-caption text-muted-foreground">
        {s.login.user}@
        <span className="text-foreground">{d.hostname || "…"}</span>
        :~$
      </div>
      <p className="text-caption text-muted-foreground">
        /etc/hosts is updated too, so sudo doesn't stall looking the new name
        up.
      </p>
    </>
  )
}

// ---- Alerts ----

function AlertsPanel({ d, set, covered, workspaceId }: PanelProps) {
  const channels = useChannels(workspaceId)
  const defaults = (channels.data ?? []).filter((c) => c.is_default)
  const toggle = (k: AlertKey, on: boolean) =>
    set({
      alerts: on ? [...d.alerts, k] : d.alerts.filter((x) => x !== k),
    })
  return (
    <>
      <Group title="Rules for this server">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-2 lg:grid-cols-2">
          {alertKeys.map((k) => {
            const p = alertPreset(k)
            const has = covered.has(k)
            const id = `setup-alert-${k}`
            return (
              <label
                key={k}
                htmlFor={id}
                className={cn(
                  "flex min-h-11 items-start gap-3 rounded-xl border border-border px-3.5 py-3",
                  has ? "bg-subtle" : "cursor-pointer hover:bg-muted/60",
                )}
              >
                <Checkbox
                  id={id}
                  className="mt-0.5"
                  checked={has || d.alerts.includes(k)}
                  disabled={has}
                  onCheckedChange={(on) => toggle(k, on === true)}
                />
                <span className="min-w-0">
                  <span className="block text-body-sm font-medium">
                    {p.name}
                  </span>
                  <span className="block text-caption text-muted-foreground">
                    {has ? "Already on for this server" : alertHint[k]}
                  </span>
                </span>
              </label>
            )
          })}
        </div>
      </Group>
      <Callout icon={<Info />} tone={defaults.length ? undefined : "warning"}>
        {defaults.length ? (
          <>
            They're sent to {defaults.map((c) => c.name).join(", ")} (the
            workspace's default channels).
          </>
        ) : (
          <>
            The workspace has no default notification channel, so they'll only
            show in Morche.{" "}
            <Link
              href="/alerts/channels"
              className="text-brand underline-offset-4 hover:underline"
            >
              Add a channel
            </Link>
          </>
        )}
      </Callout>
    </>
  )
}

const alertHint: Record<AlertKey, string> = {
  down: "Morche can't reach it for 2 minutes",
  disk: "A disk passes 85% full",
  memory: "Memory stays above 90% for 10 minutes",
  cpu: "CPU stays above 90% for 10 minutes",
}

// ---- Bits ----

function Bullet({ children }: { children: ReactNode }) {
  return (
    <li className="flex gap-2">
      <Check className="mt-0.5 size-4 shrink-0 text-brand" />
      <span className="min-w-0">{children}</span>
    </li>
  )
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded bg-muted px-1 py-0.5 font-mono text-caption break-all">
      {children}
    </code>
  )
}
