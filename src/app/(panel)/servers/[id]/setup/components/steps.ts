import {
  Bell,
  BrickWallShield,
  Clock,
  KeyRound,
  type LucideIcon,
  MemoryStick,
  PackageCheck,
  RefreshCw,
  ServerCog,
  ShieldBan,
} from "lucide-react"

import { presets } from "@/app/(panel)/alerts/components/rules-meta"
import { formatSize } from "@/lib/format"
import type {
  AlertRule,
  AlertRuleBody,
  ServerSetup,
  ServerSetupBody,
  SetupSSH,
} from "@/lib/services"

// The wizard's steps in the order it shows them: what protects the server
// first, then housekeeping, then Morche's own alerts. The backend runs them
// in its own order (name and clock first, sshd last).
export const stepKeys = [
  "upgrade",
  "auto_updates",
  "firewall",
  "fail2ban",
  "ssh",
  "clock",
  "swap",
  "hostname",
  "alerts",
] as const

export type StepKey = (typeof stepKeys)[number]
export type ServerStep = Exclude<StepKey, "alerts">

// done: nothing to do · todo: recommended · optional: up to you ·
// unavailable: can't be done here (the reason says why).
export type StepState = "done" | "todo" | "optional" | "unavailable"

export type StepInfo = {
  state: StepState
  // What it is now, in a few words.
  now: string
  reason?: string
}

export type StepMeta = {
  key: StepKey
  title: string
  icon: LucideIcon
  // One line on the rail and in the review.
  short: string
  why: string
}

export const stepMeta: Record<StepKey, StepMeta> = {
  upgrade: {
    key: "upgrade",
    title: "Install updates",
    icon: RefreshCw,
    short: "Bring every package up to date",
    why: "A new server's image is often weeks old. Updating first closes known holes before anything else goes on it.",
  },
  auto_updates: {
    key: "auto_updates",
    title: "Automatic security updates",
    icon: PackageCheck,
    short: "Security fixes install by themselves",
    why: "Most break-ins use holes that already have a fix. With this on, the server installs security updates every day without waiting for you.",
  },
  firewall: {
    key: "firewall",
    title: "Firewall",
    icon: BrickWallShield,
    short: "Only the ports you choose are open",
    why: "Programs often listen on more ports than you think. A firewall that lets in only SSH and the ports you name keeps the rest out of reach.",
  },
  fail2ban: {
    key: "fail2ban",
    title: "Fail2ban",
    icon: ShieldBan,
    short: "Ban addresses that keep guessing passwords",
    why: "Every server on the internet gets password guesses within minutes. Fail2ban blocks an address after a few failed sign-ins.",
  },
  ssh: {
    key: "ssh",
    title: "Safer SSH",
    icon: KeyRound,
    short: "Keys instead of passwords, no root login",
    why: "SSH is the door to the whole server. Signing in with keys only, and never straight as root, stops password guessing for good.",
  },
  clock: {
    key: "clock",
    title: "Time zone and time sync",
    icon: Clock,
    short: "A correct clock in your time zone",
    why: "Logs, cron jobs, certificates and two-factor codes all need a correct clock. Time sync keeps it right; the time zone decides when jobs run.",
  },
  swap: {
    key: "swap",
    title: "Swap",
    icon: MemoryStick,
    short: "Room to spare when memory runs out",
    why: "Without swap, the kernel kills a program the moment memory runs out. A swap file gives it room to breathe through a spike.",
  },
  hostname: {
    key: "hostname",
    title: "Server name",
    icon: ServerCog,
    short: "The name the server calls itself",
    why: "The name shows in the prompt, in logs and in emails the server sends. A clear one avoids running a command on the wrong machine.",
  },
  alerts: {
    key: "alerts",
    title: "Alerts",
    icon: Bell,
    short: "Hear about it when the server is down or full",
    why: "Morche watches the server all the time; alert rules make it tell you, on your notification channels, before your users do.",
  },
}

// ---- Alerts ----

// The ready-made rules the wizard offers, from the alert presets.
export const alertKeys = ["down", "disk", "memory", "cpu"] as const
export type AlertKey = (typeof alertKeys)[number]

export function alertPreset(key: AlertKey) {
  const p = presets.find((x) => x.key === key)
  if (!p) throw new Error(`no alert preset ${key}`)
  return p
}

// The rules already covering this server, by preset.
export function coveredAlerts(rules: AlertRule[] | undefined) {
  const out = new Set<AlertKey>()
  for (const r of rules ?? []) {
    if (!r.enabled) continue
    for (const k of alertKeys)
      if (r.metric === alertPreset(k).metric) out.add(k)
  }
  return out
}

// ---- The draft ----

export type SSHChoice = {
  rootLogin: "keep" | "no" | "prohibit-password"
  passwordLogin: "keep" | "off"
  maxAuthTries: boolean
  noX11: boolean
  dropDead: boolean
  loginGrace: boolean
}

export type Port = { port: number; protocol: "tcp" | "udp" }

export type Draft = {
  pick: Record<StepKey, boolean>
  upgradeMode: "all" | "security" | "full"
  ports: Port[]
  ssh: SSHChoice
  timezone: string
  ntp: boolean
  swapMB: number
  swappiness: number
  hostname: string
  alerts: AlertKey[]
}

const rootLogins = new Set(["yes"])

// What Morche would change in sshd, given how it signs in itself: never
// anything that would lock it out.
export function sshDefaults(s: ServerSetup): SSHChoice {
  const key = s.login.method === "key"
  const root = s.login.user === "root"
  const now = s.ssh
  let rootLogin: SSHChoice["rootLogin"] = "keep"
  if (rootLogins.has(now.permit_root_login ?? "")) {
    if (!root) rootLogin = "no"
    else if (key) rootLogin = "prohibit-password"
  }
  return {
    rootLogin,
    passwordLogin: key && now.password_login ? "off" : "keep",
    maxAuthTries: (now.max_auth_tries ?? 6) > 3,
    noX11: now.x11_forwarding,
    dropDead: now.client_alive_interval === 0,
    loginGrace: now.login_grace_seconds > 60,
  }
}

export function sshChanges(c: SSHChoice) {
  return (
    c.rootLogin !== "keep" ||
    c.passwordLogin !== "keep" ||
    c.maxAuthTries ||
    c.noX11 ||
    c.dropDead ||
    c.loginGrace
  )
}

// What's wrong with sshd as it is, worst first.
export function sshFindings(s: ServerSetup) {
  const n = s.ssh
  const out: { text: string; serious: boolean }[] = []
  if (n.empty_passwords)
    out.push({ text: "Accounts without a password can sign in", serious: true })
  if (n.permit_root_login === "yes")
    out.push({ text: "root can sign in with a password", serious: true })
  if (n.password_login)
    out.push({ text: "Anyone can try passwords", serious: true })
  if ((n.max_auth_tries ?? 0) > 3)
    out.push({
      text: `${n.max_auth_tries} password tries per connection`,
      serious: false,
    })
  if (n.x11_forwarding)
    out.push({ text: "X11 forwarding is on", serious: false })
  if (n.client_alive_interval === 0)
    out.push({ text: "Dead connections stay open", serious: false })
  if (n.login_grace_seconds > 60)
    out.push({
      text: `${n.login_grace_seconds} s allowed to sign in`,
      serious: false,
    })
  return out
}

export function browserZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return ""
  }
}

const UTC = new Set(["UTC", "Etc/UTC", "Etc/GMT", "GMT", "Universal", "Zulu"])

export function initialDraft(
  s: ServerSetup,
  info: Record<StepKey, StepInfo>,
  serverName: string,
): Draft {
  const pick = {} as Record<StepKey, boolean>
  for (const k of stepKeys) pick[k] = info[k].state === "todo"
  // A server left on UTC is usually on purpose (logs line up); offer the
  // browser's zone only when it has none at all.
  const zone = s.clock.timezone || browserZone()
  return {
    pick,
    upgradeMode: "all",
    ports: [],
    ssh: sshDefaults(s),
    timezone: zone,
    ntp: true,
    swapMB: s.memory.suggested_mb,
    swappiness: 10,
    hostname: s.hostname || hostnameOf(serverName),
    alerts: ["down", "disk", "memory"],
  }
}

// A host name from Morche's name for the server: web 1 → web-1.
export function hostnameOf(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9.-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 63)
}

export const hostnameRe =
  /^[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?(\.[A-Za-z0-9]([A-Za-z0-9-]{0,61}[A-Za-z0-9])?)*$/

// ---- Reading the server ----

const DAY = 86_400

export function stepInfo(
  s: ServerSetup,
  alertRules: AlertRule[] | undefined,
  canAlerts: boolean,
): Record<StepKey, StepInfo> {
  const root = s.access !== "user"
  const noRoot = "Needs root or sudo for Morche's login on this server"
  const noPm = !s.package_manager
  const out = {} as Record<StepKey, StepInfo>

  // Updates.
  const u = s.updates
  const listsAge = u.lists_at ? Date.now() / 1000 - u.lists_at : 0
  if (!root) out.upgrade = { state: "unavailable", now: "", reason: noRoot }
  else if (noPm)
    out.upgrade = {
      state: "unavailable",
      now: "",
      reason: "No supported package manager",
    }
  else if (!u.known)
    out.upgrade = { state: "optional", now: "Not known without checking" }
  else if (u.count > 0)
    out.upgrade = {
      state: "todo",
      now:
        `${u.count} update${u.count === 1 ? "" : "s"} waiting` +
        (u.security ? `, ${u.security} for security` : ""),
    }
  else if (listsAge > 7 * DAY)
    out.upgrade = {
      state: "todo",
      now: `Package lists are ${Math.floor(listsAge / DAY)} days old`,
    }
  else out.upgrade = { state: "done", now: "Up to date" }

  // Automatic updates.
  const a = s.auto_updates
  if (!root)
    out.auto_updates = { state: "unavailable", now: "", reason: noRoot }
  else if (!a.supported)
    out.auto_updates = {
      state: "unavailable",
      now: "",
      reason: `Morche turns them on with apt or dnf; this server uses ${s.package_manager || "neither"}`,
    }
  else if (a.enabled)
    out.auto_updates = { state: "done", now: `On (${a.tool || "on"})` }
  else
    out.auto_updates = {
      state: "todo",
      now: a.tool ? `${a.tool} is installed but off` : "Off",
    }

  // Firewall.
  const f = s.firewall
  if (!root) out.firewall = { state: "unavailable", now: "", reason: noRoot }
  else if (f.active) out.firewall = { state: "done", now: `${f.backend} is on` }
  else if (f.backend)
    out.firewall = { state: "todo", now: `${f.backend} is installed but off` }
  else if (f.installer)
    out.firewall = {
      state: "todo",
      now: `No firewall; Morche installs ${f.installer}`,
    }
  else
    out.firewall = {
      state: "unavailable",
      now: "",
      reason: "No firewall Morche can install with this package manager",
    }

  // Fail2ban.
  const b = s.fail2ban
  if (!root) out.fail2ban = { state: "unavailable", now: "", reason: noRoot }
  else if (b.running && b.ssh_jail)
    out.fail2ban = { state: "done", now: "Guarding SSH" }
  else if (noPm && !b.installed)
    out.fail2ban = {
      state: "unavailable",
      now: "",
      reason: "No supported package manager",
    }
  else
    out.fail2ban = {
      state: "todo",
      now: b.running
        ? "Running, but not guarding SSH"
        : b.installed
          ? "Installed but not running"
          : "Not installed",
    }

  // SSH.
  if (!root || !s.ssh.readable)
    out.ssh = {
      state: "unavailable",
      now: "",
      reason: root ? "sshd's settings couldn't be read" : noRoot,
    }
  else {
    const findings = sshFindings(s)
    const possible = sshChanges(sshDefaults(s))
    if (findings.length === 0)
      out.ssh = { state: "done", now: "Follows good practice" }
    else if (!possible)
      out.ssh = {
        state: "optional",
        now: findings[0].text,
        reason:
          "Morche itself signs in with a password, so it can't turn passwords off. Give it an SSH key first.",
      }
    else
      out.ssh = {
        state: findings.some((x) => x.serious) ? "todo" : "optional",
        now: `${findings.length} thing${findings.length === 1 ? "" : "s"} to tighten`,
      }
  }

  // Clock.
  const c = s.clock
  if (!root) out.clock = { state: "unavailable", now: "", reason: noRoot }
  else if (!c.ntp && c.can_ntp)
    out.clock = {
      state: "todo",
      now: `Time sync is off · ${c.timezone || "no time zone"}`,
    }
  else
    out.clock = {
      state: "optional",
      now:
        (c.ntp ? (c.synced ? "In sync" : "Time sync on") : "No time sync") +
        ` · ${c.timezone || "no time zone"}${UTC.has(c.timezone) ? " (UTC)" : ""}`,
    }

  // Swap.
  const m = s.memory
  if (!root) out.swap = { state: "unavailable", now: "", reason: noRoot }
  else if (s.container)
    out.swap = {
      state: "unavailable",
      now: "",
      reason: `A container (${s.container}) can't have its own swap`,
    }
  else if (m.swap > 0)
    out.swap = { state: "done", now: `${formatSize(m.swap)} of swap` }
  else if (m.swap_file)
    out.swap = {
      state: "unavailable",
      now: "",
      reason:
        "/swapfile is there but not in use: turn it on or remove it by hand",
    }
  else
    out.swap = {
      state: m.total >= 16 * 2 ** 30 ? "optional" : "todo",
      now: `No swap · ${formatSize(m.total)} of memory`,
    }

  // Name.
  if (!root) out.hostname = { state: "unavailable", now: "", reason: noRoot }
  else if (s.container === "docker" || s.container === "podman")
    out.hostname = {
      state: "unavailable",
      now: "",
      reason: `${s.container === "docker" ? "Docker" : "Podman"} sets this container's name: change it in its compose file or run options`,
    }
  else
    out.hostname = {
      state: "optional",
      now: `Called ${s.hostname || "nothing"}`,
    }

  // Alerts.
  const covered = coveredAlerts(alertRules)
  if (!canAlerts)
    out.alerts = {
      state: "unavailable",
      now: "",
      reason: "Adding alert rules needs Engineer access to the workspace",
    }
  else if (covered.has("down") && covered.has("disk"))
    out.alerts = {
      state: "done",
      now: `${covered.size} of the usual rules cover it`,
    }
  else
    out.alerts = {
      state: "todo",
      now:
        covered.size === 0
          ? "No alert rules cover this server"
          : `${covered.size} of the usual rules cover it`,
    }
  return out
}

// ---- Sending ----

export function serverSteps(d: Draft, info: Record<StepKey, StepInfo>) {
  return stepKeys.filter(
    (k): k is ServerStep =>
      k !== "alerts" && d.pick[k] && info[k].state !== "unavailable",
  )
}

export function sshBody(c: SSHChoice): SetupSSH {
  return {
    ...(c.rootLogin !== "keep" && { root_login: c.rootLogin }),
    ...(c.passwordLogin === "off" && { password_login: false }),
    ...(c.maxAuthTries && { max_auth_tries: 3 }),
    ...(c.noX11 && { no_x11: true }),
    ...(c.dropDead && { drop_dead: true }),
    ...(c.loginGrace && { login_grace_seconds: 30 }),
  }
}

export function setupBody(
  d: Draft,
  info: Record<StepKey, StepInfo>,
): ServerSetupBody | null {
  const steps = serverSteps(d, info)
  if (steps.length === 0) return null
  const has = (k: ServerStep) => steps.includes(k)
  return {
    steps,
    ...(has("hostname") && { hostname: d.hostname.trim() }),
    ...(has("clock") && { timezone: d.timezone.trim(), ntp: d.ntp }),
    ...(has("swap") && { swap_mb: d.swapMB, swappiness: d.swappiness }),
    ...(has("upgrade") && { upgrade_mode: d.upgradeMode }),
    ...(has("firewall") &&
      d.ports.length > 0 && {
        firewall_ports: d.ports.map((p) => ({
          port: p.port,
          protocol: p.protocol,
        })),
      }),
    ...(has("ssh") && { ssh: sshBody(d.ssh) }),
  }
}

export function alertBodies(
  d: Draft,
  serverId: string,
  covered: Set<AlertKey>,
  channels: string[],
): AlertRuleBody[] {
  return d.alerts
    .filter((k) => !covered.has(k))
    .map((k) => {
      const p = alertPreset(k)
      return {
        name: p.name,
        metric: p.metric,
        op: p.op,
        threshold: p.threshold,
        for_minutes: p.forMinutes,
        severity: p.severity,
        scope: "servers",
        server_ids: [serverId],
        channel_ids: channels,
        enabled: true,
      }
    })
}

// ---- Checking a step's options ----

export function stepProblem(
  k: StepKey,
  d: Draft,
  s: ServerSetup,
): string | null {
  switch (k) {
    case "hostname":
      if (!hostnameRe.test(d.hostname.trim()))
        return "Use letters, digits, hyphens and dots; no spaces"
      return null
    case "clock":
      if (!d.timezone.trim() && !d.ntp)
        return "Pick a time zone or turn time sync on"
      return null
    case "swap": {
      if (d.swapMB < 256) return "Give at least 256 MB"
      if (d.swapMB > 16384) return "At most 16 GB"
      const free = s.memory.disk_free
      if (free > 0 && d.swapMB * 2 ** 20 > free - 2 ** 30)
        return `Only ${formatSize(free)} free on the disk`
      return null
    }
    case "ssh":
      return sshChanges(d.ssh) ? null : "Pick at least one thing to change"
    case "alerts":
      return d.alerts.length ? null : "Pick at least one alert"
  }
  return null
}

// ---- The run's outcome ----

export type StepResult = {
  step: string
  status: "done" | "skipped" | "failed"
  message?: string
}

export type SetupResult = {
  server_id: string
  steps: StepResult[]
  reboot_required: boolean
}

// The job logs "<== step status: message" after each step, so its
// outcome shows while the rest still run.
export function resultsFromLog(log: string | undefined) {
  const out = new Map<string, StepResult>()
  for (const line of (log ?? "").split("\n")) {
    const m = /^<== (\w+) (done|skipped|failed): ?(.*)$/.exec(line)
    if (m)
      out.set(m[1], {
        step: m[1],
        status: m[2] as StepResult["status"],
        message: m[3],
      })
  }
  return out
}

// One line on what a picked step will do, for its switch and the review.
export function summaryOf(k: StepKey, d: Draft, s: ServerSetup) {
  switch (k) {
    case "upgrade":
      return {
        all: "Install every update waiting",
        security: "Install the security updates waiting",
        full: "Full upgrade, adding or removing packages if needed",
      }[d.upgradeMode]
    case "auto_updates":
      return s.auto_updates.tool
        ? `Turn ${s.auto_updates.tool} on`
        : `Install ${s.package_manager === "apt-get" ? "unattended-upgrades" : "dnf-automatic"} and turn it on`
    case "firewall": {
      const extra = d.ports.map(
        (p) => `${p.port}${p.protocol === "udp" ? "/udp" : ""}`,
      )
      const lets = `SSH${extra.length ? `, ${extra.join(", ")}` : ""}`
      if (s.firewall.active)
        return extra.length
          ? `Let ${extra.join(", ")} in too`
          : "Nothing to add"
      return `${s.firewall.backend ? "Turn" : `Install ${s.firewall.installer} and turn`} it on; only ${lets} get in`
    }
    case "fail2ban":
      return s.fail2ban.installed
        ? "Guard SSH and start it"
        : "Install it and guard SSH"
    case "ssh": {
      const c = d.ssh
      const out: string[] = []
      if (c.rootLogin === "no") out.push("no root login")
      if (c.rootLogin === "prohibit-password") out.push("root with a key only")
      if (c.passwordLogin === "off") out.push("keys only")
      if (c.maxAuthTries) out.push("3 tries")
      if (c.loginGrace) out.push("30 s to sign in")
      if (c.dropDead) out.push("dead connections closed")
      if (c.noX11) out.push("no X11")
      return out.length ? capital(out.join(", ")) : "Nothing to change"
    }
    case "clock": {
      const out: string[] = []
      if (d.timezone && d.timezone !== s.clock.timezone)
        out.push(`time zone ${d.timezone}`)
      if (d.ntp && !s.clock.ntp && s.clock.can_ntp) out.push("time sync on")
      return out.length ? capital(out.join(", ")) : "Already as picked"
    }
    case "swap":
      return `A ${formatSize(d.swapMB * 2 ** 20)} swap file${d.swappiness ? ", used only when memory runs short" : ""}`
    case "hostname":
      return d.hostname === s.hostname
        ? "Already called that"
        : `Rename it to ${d.hostname}`
    case "alerts":
      return d.alerts.length
        ? capital(
            d.alerts.map((k) => alertPreset(k).name.toLowerCase()).join(", "),
          )
        : "No rules"
  }
}

function capital(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1)
}
