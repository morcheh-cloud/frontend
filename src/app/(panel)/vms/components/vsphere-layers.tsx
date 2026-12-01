"use client"

import { Monitor, Server } from "lucide-react"

import { Button } from "@/components/ui/button"
import { formatDuration, formatSize } from "@/lib/format"
import type { PVENode, PVEStorage } from "@/lib/services"
import { cn } from "@/lib/utils"

import { Pairs, Panel } from "../[cluster]/[vmid]/components/kit"
import { nodeStatusMeta, storageActive } from "./meta"
import { CpuUsage, Usage, VmLayer } from "./parts"

// An ESXi host as the lists read it. vSphere's own pages hold the rest.
export function VsHostLayer({
  open,
  onOpenChange,
  host,
  onMachines,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  host: PVENode | null
  onMachines: (h: PVENode) => void
}) {
  const h = host
  const st = h ? nodeStatusMeta[h.status] : null
  return (
    <VmLayer
      open={open}
      onOpenChange={onOpenChange}
      title={h?.node ?? "Host"}
      description={h?.product}
      footer={
        h && (
          <Button
            variant="outline"
            className="max-md:h-11 max-md:w-full"
            onClick={() => onMachines(h)}
          >
            <Monitor />
            Show its {h.guests} machines
          </Button>
        )
      }
    >
      {h && st && (
        <div className="flex flex-col gap-4">
          <Panel>
            <Pairs
              items={[
                {
                  label: "State",
                  value: (
                    <span className="flex items-center gap-1.5">
                      <span className={cn("size-2 rounded-full", st.dot)} />
                      {st.label}
                    </span>
                  ),
                },
                { label: "Cluster", value: h.group || "Standalone" },
                { label: "Connection", value: h.cluster_name },
                {
                  label: "CPU",
                  value:
                    h.status === "offline" ? (
                      `${h.max_cpu} cores`
                    ) : (
                      <CpuUsage cpu={h.cpu} cores={h.max_cpu} />
                    ),
                },
                {
                  label: "Memory",
                  value:
                    h.status === "offline" ? (
                      formatSize(h.max_mem)
                    ) : (
                      <Usage used={h.mem} total={h.max_mem} label="Memory" />
                    ),
                },
                {
                  label: "Machines",
                  value: `${h.running} of ${h.guests} running`,
                },
                {
                  label: "Up for",
                  value: h.uptime ? formatDuration(h.uptime) : "",
                },
              ]}
            />
          </Panel>
          {h.status === "maintenance" && (
            <p className="text-body-sm text-muted-foreground">
              In maintenance mode: vSphere starts no machines on it until it
              leaves. It doesn&apos;t count as down for alerts.
            </p>
          )}
        </div>
      )}
    </VmLayer>
  )
}

export function VsDatastoreLayer({
  open,
  onOpenChange,
  datastore,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  datastore: PVEStorage | null
}) {
  const d = datastore
  const hosts = d?.hosts ?? []
  return (
    <VmLayer
      open={open}
      onOpenChange={onOpenChange}
      title={d?.storage ?? "Datastore"}
      description={d && `${d.type} datastore · ${d.cluster_name}`}
    >
      {d && (
        <div className="flex flex-col gap-4">
          <Panel>
            <Pairs
              items={[
                {
                  label: "State",
                  value: storageActive(d) ? "Accessible" : "Not accessible",
                },
                {
                  label: "Used",
                  value: <Usage used={d.used} total={d.total} label="Used" />,
                },
                {
                  label: "Free",
                  value: d.total ? formatSize(d.total - d.used) : "",
                },
                { label: "Type", value: d.type },
              ]}
            />
          </Panel>
          <Panel
            title={`Mounted on ${hosts.length} ${hosts.length === 1 ? "host" : "hosts"}`}
          >
            <ul className="flex flex-col divide-y divide-border">
              {hosts.map((h) => (
                <li key={h} className="flex items-center gap-3 py-2.5">
                  <Server className="size-4 shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate text-body-sm">{h}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>
      )}
    </VmLayer>
  )
}
