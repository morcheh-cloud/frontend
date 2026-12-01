"use client"

import { CircleAlert, History, Info, TriangleAlert } from "lucide-react"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import type { VSphereEvent } from "@/lib/services"
import { cn } from "@/lib/utils"

import {
  Empty,
  SearchBox,
  Segmented,
} from "../../../../../servers/[id]/components/parts"
import { useVsEvents } from "../../../../api"
import { TabLoading } from "../guest-page"
import { Panel, TabBar, TabBody } from "../kit"
import { useVsPage } from "./vs-page"

type Show = "all" | "problems"

const severityIcon = {
  info: Info,
  warning: TriangleAlert,
  error: CircleAlert,
} as const

const dayLabel = (d: Date) => {
  const today = new Date()
  const yesterday = new Date(today.getTime() - 86_400_000)
  if (d.toDateString() === today.toDateString()) return "Today"
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday"
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: d.getFullYear() === today.getFullYear() ? undefined : "numeric",
  })
}

function byDay(list: VSphereEvent[]) {
  const out: { day: string; items: VSphereEvent[] }[] = []
  for (const e of list) {
    const day = dayLabel(new Date(e.time))
    const last = out.at(-1)
    if (last?.day === day) last.items.push(e)
    else out.push({ day, items: [e] })
  }
  return out
}

export function VsActivity() {
  const { vm, phone } = useVsPage()
  const events = useVsEvents(vm.cluster_id, vm.vmid)
  const [show, setShow] = useState<Show>("all")
  const [q, setQ] = useState("")

  if (!events.data) {
    if (events.error)
      return (
        <Empty
          icon={History}
          title="Couldn't read its events"
          body={events.error.message}
          action={
            <Button variant="outline" onClick={() => events.refetch()}>
              Try again
            </Button>
          }
          className="m-4 md:m-6"
        />
      )
    return <TabLoading />
  }

  const all = events.data.items
  const problems = all.filter((e) => e.severity !== "info").length
  const needle = q.trim().toLowerCase()
  const shown = all.filter(
    (e) =>
      (show === "all" || e.severity !== "info") &&
      (!needle ||
        `${e.message} ${e.user} ${e.type}`.toLowerCase().includes(needle)),
  )

  return (
    <TabBody>
      <TabBar>
        <Segmented
          label="Show"
          value={show}
          onChange={setShow}
          items={[
            { value: "all", label: `All ${all.length}` },
            { value: "problems", label: `Warnings ${problems}` },
          ]}
        />
        <SearchBox
          value={q}
          onChange={setQ}
          placeholder="Search events"
          label="Search events"
          className={phone ? "w-full min-w-0" : "w-64"}
        />
        {!phone && (
          <span className="ms-auto text-caption text-ash">
            The latest {all.length} events vCenter keeps for it
          </span>
        )}
      </TabBar>
      {shown.length === 0 ? (
        <Empty
          icon={History}
          title={all.length ? "Nothing matches" : "No events yet"}
          body={
            all.length
              ? "Try other words, or show every event."
              : "vCenter logs power changes, moves, snapshots and alarms here."
          }
          className="max-md:mt-4"
        />
      ) : (
        byDay(shown).map((g) => (
          <Panel key={g.day} title={g.day} flush>
            <ul className="divide-y divide-border">
              {g.items.map((e) => {
                const Icon = severityIcon[e.severity]
                return (
                  <li key={e.id} className="flex gap-3 px-5 py-3 max-md:px-4">
                    <Icon
                      className={cn(
                        "mt-0.5 size-4 shrink-0",
                        e.severity === "error" && "text-destructive",
                        e.severity === "warning" && "text-warning",
                        e.severity === "info" && "text-ash",
                      )}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-body-sm break-words">
                        {e.message || e.type}
                      </p>
                      <p className="mt-0.5 text-caption text-muted-foreground">
                        {new Date(e.time).toLocaleTimeString()}
                        {e.user && ` · ${e.user}`}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ul>
          </Panel>
        ))
      )}
    </TabBody>
  )
}
