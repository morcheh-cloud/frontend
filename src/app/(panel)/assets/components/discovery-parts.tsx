"use client"

import {
  Activity,
  CheckCheck,
  GitMerge,
  Info,
  ListChecks,
  ListPlus,
  RotateCcw,
  Wand2,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"

import { newDatabaseHref } from "@/app/(panel)/databases/components/meta"
import { newMonitorHref } from "@/app/(panel)/monitoring/components/meta"
import type { Item } from "@/app/(panel)/servers/[id]/components/parts"
import { queueAddServer } from "@/app/(panel)/servers/components/server-actions"
import type { AssetDiscovery } from "@/lib/services"
import { useSeenDiscoveryChanges, useSetDiscoveryState } from "../api"
import {
  deviceOf,
  findingSources,
  merged,
  ruleFromFinding,
} from "./discovery-meta"
import { assetHref } from "./meta"
import { Pill } from "./parts"

// Bits a finding's row and its details layer share.

// Managing it in Morche: the add form of its own section, filled in.
export function useManage(x: AssetDiscovery) {
  const router = useRouter()
  const d = x.data as Record<string, unknown>
  const ips = Array.isArray(d.ips) ? (d.ips as string[]) : []
  if (x.kind === "database")
    return {
      label: "Add to Databases",
      go: () =>
        router.push(
          newDatabaseHref({
            source: "connect",
            server: String(d.server_id ?? ""),
            engine: String(d.engine ?? ""),
          }),
        ),
    }
  if (
    (x.kind === "virtual_machine" ||
      x.kind === "cloud_server" ||
      (x.kind === "network_device" &&
        ["server", "computer", "nas"].includes(String(d.type)) &&
        Array.isArray(d.ports) &&
        (d.ports as { port: number }[]).some((p) => p.port === 22))) &&
    ips.length > 0
  )
    return {
      label: "Add as a server",
      go: () => {
        queueAddServer({ name: String(d.name ?? x.title), host: ips[0] })
        router.push("/servers")
      },
    }
  return null
}

export function useFindingMenu(x: AssetDiscovery, onOpen?: () => void) {
  const router = useRouter()
  const state = useSetDiscoveryState()
  const seen = useSeenDiscoveryChanges()
  const fail = (e: Error) => toast.error(e.message)
  const d = x.data as Record<string, unknown>
  const ip = Array.isArray(d.ips) ? String((d.ips as string[])[0] ?? "") : ""
  const groups: Item[][] = [
    onOpen
      ? [
          {
            key: "details",
            label: "Details",
            icon: <Info />,
            onSelect: onOpen,
          },
        ]
      : [],
    x.state === "new"
      ? [
          {
            key: "rule-ignore",
            label: "Ignore ones like it…",
            icon: <Wand2 />,
            onSelect: () => router.push(ruleFromFinding(x, "ignore")),
          },
          ...(x.kind !== "virtual_machine"
            ? [
                {
                  key: "rule-list",
                  label: "List ones like it by themselves…",
                  icon: <ListChecks />,
                  onSelect: () => router.push(ruleFromFinding(x, "list")),
                },
              ]
            : []),
        ]
      : [],
    [
      ...(x.changes_unseen
        ? [
            {
              key: "seen",
              label: "Mark changes as seen",
              icon: <CheckCheck />,
              onSelect: () => seen.mutate([x.id], { onError: fail }),
            },
          ]
        : []),
      ...(x.state === "ignored"
        ? [
            {
              key: "back",
              label: "Bring back to review",
              icon: <RotateCcw />,
              onSelect: () =>
                state.mutate({ ids: [x.id], state: "new" }, { onError: fail }),
            },
          ]
        : []),
      ...(x.kind === "network_device" && ip
        ? [
            {
              key: "watch",
              label: "Watch it with a monitor",
              icon: <Activity />,
              onSelect: () =>
                router.push(
                  newMonitorHref("/monitoring/new", { kind: "ping", host: ip }),
                ),
            },
          ]
        : []),
      ...(x.asset_id
        ? [
            {
              key: "asset",
              label: "Open asset",
              icon: <ListPlus />,
              onSelect: () => router.push(assetHref(x.asset_id ?? "")),
            },
          ]
        : []),
    ],
  ]
  return groups
}

export function FindingPills({ item: x }: { item: AssetDiscovery }) {
  return (
    <>
      {x.changes_unseen && <Pill tone="warning">Changed</Pill>}
      {x.gone && x.state !== "accepted" && <Pill>Not seen lately</Pill>}
      {x.data?.exposure === "public" && (
        <Pill tone="danger">Open to the internet</Pill>
      )}
      {x.kind === "network_device" && (
        <Pill>{deviceOf(x.data?.type).label}</Pill>
      )}
      {merged(x) && (
        <Pill tone="brand">
          <GitMerge className="size-3" />
          {findingSources(x).length} sources
        </Pill>
      )}
      {x.rule_id && <Pill>Rule</Pill>}
      {x.state === "accepted" && !x.asset_id && (
        <Pill tone="success">Managed in Morche</Pill>
      )}
    </>
  )
}
