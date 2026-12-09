import {
  AtSign,
  Box,
  Camera,
  Cloud,
  Cpu,
  Database,
  Globe,
  HardDrive,
  Laptop,
  type LucideIcon,
  MonitorCog,
  Network,
  Phone,
  Printer,
  Radio,
  Router,
  Server,
  ShieldCheck,
  Smartphone,
  Unplug,
  Wifi,
  Zap,
} from "lucide-react"
import { createSerializer, parseAsString, parseAsStringLiteral } from "nuqs"

import type { AssetDiscovery, AssetDiscoveryRule } from "@/lib/services"

// ---- Kinds and sources ----

export const discoveryKinds = [
  "database",
  "virtual_machine",
  "cloud_server",
  "domain",
  "network_device",
] as const
export type DiscoveryKind = (typeof discoveryKinds)[number]

export const kindMeta: Record<
  string,
  { icon: LucideIcon; label: string; group: string; one: string }
> = {
  database: {
    icon: Database,
    label: "Databases",
    one: "Database",
    group: "Databases nobody added",
  },
  virtual_machine: {
    icon: Box,
    label: "Virtual machines",
    one: "Virtual machine",
    group: "Virtual machines that aren't servers",
  },
  cloud_server: {
    icon: Cloud,
    label: "Cloud servers",
    one: "Cloud server",
    group: "Cloud servers that aren't servers",
  },
  domain: {
    icon: AtSign,
    label: "Domains",
    one: "Domain",
    group: "Domains not in the inventory",
  },
  network_device: {
    icon: Router,
    label: "Network devices",
    one: "Network device",
    group: "Devices on the network",
  },
}

// What a network device is (the backend's netscan types), most specific
// first; `network` = other devices plug into it.
export const deviceTypes = [
  "router",
  "switch",
  "access_point",
  "firewall",
  "printer",
  "camera",
  "phone",
  "ups",
  "nas",
  "server",
  "computer",
  "mobile",
  "iot",
  "unknown",
] as const
export type DeviceType = (typeof deviceTypes)[number]

export const deviceMeta: Record<
  string,
  { icon: LucideIcon; label: string; plural: string; network?: boolean }
> = {
  router: { icon: Router, label: "Router", plural: "Routers", network: true },
  switch: { icon: Network, label: "Switch", plural: "Switches", network: true },
  access_point: {
    icon: Wifi,
    label: "Access point",
    plural: "Access points",
    network: true,
  },
  firewall: {
    icon: ShieldCheck,
    label: "Firewall",
    plural: "Firewalls",
    network: true,
  },
  printer: { icon: Printer, label: "Printer", plural: "Printers" },
  camera: { icon: Camera, label: "Camera", plural: "Cameras" },
  phone: { icon: Phone, label: "IP phone", plural: "IP phones" },
  ups: { icon: Zap, label: "UPS", plural: "UPSes" },
  nas: { icon: HardDrive, label: "NAS", plural: "NAS boxes" },
  server: { icon: Server, label: "Server", plural: "Servers" },
  computer: { icon: Laptop, label: "Computer", plural: "Computers" },
  mobile: {
    icon: Smartphone,
    label: "Phone or tablet",
    plural: "Phones and tablets",
  },
  iot: { icon: Cpu, label: "Smart device", plural: "Smart devices" },
  unknown: { icon: Unplug, label: "Device", plural: "Unknown devices" },
}

export const deviceOf = (t: unknown) =>
  deviceMeta[typeof t === "string" ? t : "unknown"] ?? deviceMeta.unknown

export const deviceTypeOf = (d: AssetDiscovery) =>
  (typeof d.data?.type === "string" ? d.data.type : "unknown") as string

// How a device was seen, in plain words.
export const viaLabels: Record<string, string> = {
  server: "Morche's server",
  neighbors: "a server's neighbour table",
  dhcp: "DHCP leases",
  sweep: "the sweep",
  ports: "the port scan",
  mdns: "mDNS",
  upnp: "UPnP",
  snmp: "SNMP",
  "router-arp": "a router's ARP table",
  lldp: "LLDP",
  cdp: "CDP",
  mndp: "MikroTik neighbours",
  mikrotik: "MikroTik",
  unifi: "UniFi",
}

export const radioIcon = Radio

export const discoverySources = [
  "ports",
  "proxmox",
  "cloud",
  "dns",
  "network",
] as const
export type DiscoverySourceKey = (typeof discoverySources)[number]

export const sourceMeta: Record<
  string,
  {
    icon: LucideIcon
    label: string
    reads: string
    target: (n: number) => string
    none: string
    finds: string
  }
> = {
  ports: {
    icon: Network,
    label: "Open ports",
    reads: "Each online server's listening ports",
    target: (n) => `${n} online ${n === 1 ? "server" : "servers"}`,
    none: "No server is online",
    finds: "Databases nobody added",
  },
  proxmox: {
    icon: MonitorCog,
    label: "VM platforms",
    reads: "Proxmox clusters and vCenters",
    target: (n) => `${n} ${n === 1 ? "connection" : "connections"}`,
    none: "No Proxmox or vSphere connected",
    finds: "Machines that aren't servers",
  },
  cloud: {
    icon: Cloud,
    label: "Cloud accounts",
    reads: "Servers rented from providers",
    target: (n) => `${n} ${n === 1 ? "account" : "accounts"}`,
    none: "No cloud account connected",
    finds: "Cloud servers that aren't servers",
  },
  dns: {
    icon: Globe,
    label: "DNS zones",
    reads: "Primary zones on your DNS servers",
    target: (n) => `${n} DNS ${n === 1 ? "server" : "servers"}`,
    none: "No DNS server connected",
    finds: "Domains not in the inventory",
  },
  network: {
    icon: Router,
    label: "The network",
    reads:
      "Servers' neighbour tables and DHCP leases, the ranges you scan, SNMP and routers/controllers",
    target: (n) =>
      `${n} ${n === 1 ? "range or controller" : "ranges and controllers"}`,
    none: "Neighbour tables only: set up a range to scan",
    finds: "Switches, routers, printers, cameras and every other device",
  },
}

export const sourceLabel = (s: string) => sourceMeta[s]?.label ?? s

// How often a source is read on its own; 0 = the workspace's interval.
export const intervals = [
  { value: "0", label: "As the workspace" },
  { value: "1", label: "Every hour" },
  { value: "6", label: "Every 6 hours" },
  { value: "12", label: "Every 12 hours" },
  { value: "24", label: "Every day" },
  { value: "72", label: "Every 3 days" },
  { value: "168", label: "Every week" },
] as const

export function everyText(hours: number) {
  if (hours === 1) return "every hour"
  if (hours % 168 === 0)
    return hours === 168 ? "every week" : `every ${hours / 168} weeks`
  if (hours % 24 === 0)
    return hours === 24 ? "every day" : `every ${hours / 24} days`
  return `every ${hours} hours`
}

export const exposures = [
  { value: "public", label: "Open to the internet" },
  { value: "private", label: "Local network only" },
  { value: "local", label: "This machine only" },
] as const

// ---- Findings ----

export function findingSources(d: AssetDiscovery) {
  return d.sources?.length ? d.sources : [d.source]
}

export const merged = (d: AssetDiscovery) => (d.seen_in?.length ?? 0) > 0

// Who or what decided a finding's state, in plain words.
export function handledText(d: AssetDiscovery) {
  if (d.state === "new") return ""
  if (d.rule_id || d.handled_by === "rule")
    return `by rule ${d.rule_name ? `“${d.rule_name}”` : "(removed)"}`
  if (d.handled_by === "Morche" || (d.state === "accepted" && !d.asset_id))
    return "because Morche manages it now"
  return d.handled_by ? `by ${d.handled_by}` : ""
}

// ---- Rules ----

// Mirrors the backend's discoveryRuleMatches.
export function ruleMatches(r: AssetDiscoveryRule, d: AssetDiscovery) {
  if (!r.enabled) return false
  if (r.action === "list" && d.kind === "virtual_machine") return false
  if (r.kinds.length > 0 && !r.kinds.includes(d.kind)) return false
  if (
    r.sources.length > 0 &&
    !findingSources(d).some((s) => r.sources.includes(s))
  )
    return false
  if (r.server_ids.length > 0 && !r.server_ids.includes(d.server_id ?? ""))
    return false
  if (r.exposure && d.data?.exposure !== r.exposure) return false
  if (
    r.device_types?.length &&
    (d.kind !== "network_device" || !r.device_types.includes(deviceTypeOf(d)))
  )
    return false
  return patternMatches(r.pattern, d.title)
}

// * and ? work, plain text = contains, case ignored (path.Match in Go).
export function patternMatches(pattern: string, name: string) {
  if (!pattern) return true
  let pat = pattern.toLowerCase()
  if (!/[*?[]/.test(pat)) pat = `*${pat}*`
  const re = pat
    .split("")
    .map((c) =>
      c === "*"
        ? "[^/]*"
        : c === "?"
          ? "[^/]"
          : c.replace(/[\\^$.|+(){}\]]/g, "\\$&"),
    )
    .join("")
  try {
    return new RegExp(`^${re}$`).test(name.toLowerCase())
  } catch {
    return false
  }
}

// Which rule takes each waiting finding now, first match wins.
export function ruleTakes(
  rules: AssetDiscoveryRule[],
  items: AssetDiscovery[],
) {
  const taken = new Map<number, AssetDiscovery[]>()
  for (const d of items) {
    if (d.state !== "new" || d.gone) continue
    const i = rules.findIndex((r) => ruleMatches(r, d))
    if (i < 0) continue
    taken.set(i, [...(taken.get(i) ?? []), d])
  }
  return taken
}

// A rule in plain words, e.g. "Ignore databases on db-1 open to this machine
// only whose name has redis".
export function ruleSentence(
  r: AssetDiscoveryRule,
  serverName: (id: string) => string,
) {
  const kinds = r.kinds.length
    ? r.kinds.map((k) => kindMeta[k]?.label.toLowerCase() ?? k).join(" or ")
    : "anything"
  const parts = [`${r.action === "ignore" ? "Ignore" : "List"} ${kinds}`]
  if (r.sources.length)
    parts.push(`found in ${r.sources.map(sourceLabel).join(" or ")}`)
  if (r.server_ids.length)
    parts.push(`on ${r.server_ids.map(serverName).join(" or ")}`)
  if (r.exposure)
    parts.push(
      (
        exposures.find((e) => e.value === r.exposure)?.label ?? r.exposure
      ).toLowerCase(),
    )
  if (r.device_types?.length)
    parts.push(
      `that are ${r.device_types.map((t) => deviceOf(t).plural.toLowerCase()).join(" or ")}`,
    )
  if (r.pattern) parts.push(`named like “${r.pattern}”`)
  return parts.join(", ")
}

// ---- Links ----

const ruleStart = {
  action: parseAsStringLiteral(["ignore", "list"] as const),
  kind: parseAsString,
  source: parseAsString,
  server: parseAsString,
  pattern: parseAsString,
  exposure: parseAsString,
  type: parseAsString,
}

export const ruleStartParsers = ruleStart
export const newDiscoveryRuleHref = (v: {
  action?: "ignore" | "list"
  kind?: string
  source?: string
  server?: string
  pattern?: string
  exposure?: string
  type?: string
}) => createSerializer(ruleStart)("/assets/discovery/rules", v)

// A rule that would take this finding and the ones like it.
export function ruleFromFinding(d: AssetDiscovery, action: "ignore" | "list") {
  const exposure =
    d.kind === "database" && typeof d.data?.exposure === "string"
      ? (d.data.exposure as string)
      : undefined
  const service =
    d.kind === "database" && typeof d.data?.service === "string"
      ? (d.data.service as string)
      : undefined
  if (d.kind === "network_device")
    return newDiscoveryRuleHref({ action, kind: d.kind, type: deviceTypeOf(d) })
  return newDiscoveryRuleHref({
    action,
    kind: d.kind,
    server: d.server_id || undefined,
    exposure,
    pattern: service ? `${service}*` : undefined,
  })
}

export const discoveryShows = ["new", "changed", "ignored", "accepted"] as const
export const discoveryParsers = {
  show: parseAsStringLiteral(discoveryShows).withDefault("new"),
  q: parseAsString.withDefault(""),
  source: parseAsString.withDefault(""),
  kind: parseAsString.withDefault(""),
  type: parseAsString.withDefault(""),
}
export const discoveryHref = createSerializer(discoveryParsers)

export function untilText(iso: string) {
  const ms = new Date(iso).getTime() - Date.now()
  if (ms <= 60_000) return "soon"
  const m = Math.round(ms / 60_000)
  if (m < 60) return `in ${m} min`
  const h = Math.round(m / 60)
  if (h < 48) return `in ${h} h`
  return `in ${Math.round(h / 24)} days`
}
