"use client"

import { Disc, ExternalLink, HardDrive, Info, Network } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { formatSize } from "@/lib/format"

import { Pairs, Panel, TabBar, TabBody, Tag } from "../kit"
import { useVsPage } from "./vs-page"

const yesNo = (on: boolean) => (on ? "On" : "Off")

// "vmx-19" → "19 (vmx-19)"; the number is what vSphere's compatibility
// table names.
const hwLabel = (v: string) => {
  const n = /^vmx-(\d+)$/.exec(v)?.[1]
  return n ? `Version ${n}` : v
}

const firmwareLabel: Record<string, string> = {
  bios: "BIOS",
  efi: "UEFI",
}

export function VsHardware() {
  const { vm, phone } = useVsPage()
  const sockets =
    vm.cores_per_socket > 0 ? Math.max(1, vm.cpus / vm.cores_per_socket) : 1
  const provisioned = vm.disks.reduce((sum, d) => sum + d.capacity, 0)

  return (
    <TabBody>
      <TabBar>
        <span className="flex items-center gap-2 text-body-sm text-muted-foreground">
          <Info className="size-4 shrink-0" />
          {phone
            ? "Change hardware in the vSphere Client."
            : "Read from vSphere. Change the hardware in the vSphere Client; it shows here within seconds."}
        </span>
        {vm.web_url && (
          <a
            href={vm.web_url}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({
              variant: "outline",
              size: "sm",
              className: "ms-auto max-md:hidden",
            })}
          >
            <ExternalLink />
            Open in vSphere Client
          </a>
        )}
      </TabBar>
      <div className="grid min-w-0 gap-4 max-md:gap-0 lg:grid-cols-2">
        <Panel title="Processor and memory">
          <Pairs
            items={[
              {
                label: "vCPUs",
                value: `${vm.cpus}${sockets > 1 ? ` · ${sockets} sockets × ${vm.cores_per_socket} cores` : ""}`,
              },
              { label: "Memory", value: formatSize(vm.maxmem) },
              { label: "Add CPUs while on", value: yesNo(vm.cpu_hot_add) },
              { label: "Add memory while on", value: yesNo(vm.mem_hot_add) },
            ]}
          />
        </Panel>
        <Panel title="Machine">
          <Pairs
            items={[
              { label: "Guest OS", value: vm.os },
              {
                label: "Firmware",
                value: firmwareLabel[vm.firmware] ?? vm.firmware,
              },
              { label: "Compatibility", value: hwLabel(vm.hw_version) },
              { label: "Host", value: vm.node },
              { label: "Configuration", value: vm.vm_path, mono: true },
              { label: "UUID", value: vm.uuid, mono: true },
            ]}
          />
        </Panel>
        <Panel
          title="Disks"
          aside={vm.disks.length > 1 && `${formatSize(provisioned)} in all`}
          className="lg:col-span-2"
        >
          {vm.disks.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">No disks.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {vm.disks.map((d) => (
                <li key={d.label + d.file} className="flex gap-3 py-2.5">
                  <HardDrive className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-body-sm">
                      <span className="font-medium">{d.label}</span>
                      <span className="tabular-nums">
                        {formatSize(d.capacity)}
                      </span>
                      <Tag>{d.thin ? "Thin" : "Thick"}</Tag>
                      {d.mode && d.mode !== "persistent" && (
                        <Tag tone="brand">{d.mode.replaceAll("_", " ")}</Tag>
                      )}
                      {/-\d{6}\.vmdk$/.test(d.file) && (
                        <Tag tone="warning">Runs on a snapshot</Tag>
                      )}
                    </div>
                    <div className="mt-0.5 text-caption break-all text-muted-foreground">
                      {d.datastore && (
                        <span className="text-foreground">
                          {d.datastore} ·{" "}
                        </span>
                      )}
                      <span className="font-mono">
                        {d.file.replace(/^\[[^\]]*\]\s*/, "")}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Network adapters">
          {vm.nics.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">
              No network adapters.
            </p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {vm.nics.map((n) => (
                <li key={n.label + n.mac} className="flex gap-3 py-2.5">
                  <Network className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-body-sm">
                      <span className="font-medium">{n.label}</span>
                      <span className="text-muted-foreground">{n.type}</span>
                      {!n.connected && <Tag tone="warning">Unplugged</Tag>}
                    </div>
                    <div className="mt-0.5 text-caption break-all text-muted-foreground">
                      <span className="text-foreground">{n.network}</span> ·{" "}
                      <span className="font-mono">{n.mac}</span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="CD/DVD drives">
          {vm.cdroms.length === 0 ? (
            <p className="text-body-sm text-muted-foreground">None.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-border">
              {vm.cdroms.map((c) => {
                const [label, ...rest] = c.split(": ")
                const what = rest.join(": ")
                return (
                  <li key={c} className="flex gap-3 py-2.5">
                    <Disc className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0 flex-1 text-body-sm">
                      <span className="font-medium">{label}</span>
                      <div className="mt-0.5 font-mono text-caption break-all text-muted-foreground">
                        {what === "empty" ? "Empty" : what}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Panel>
      </div>
    </TabBody>
  )
}
