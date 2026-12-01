"use client"

import { Camera, Ellipsis, MapPin, RotateCcw, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { VSphereSnapshot } from "@/lib/services"
import { cn } from "@/lib/utils"

import {
  Empty,
  type Item,
  ItemMenu,
  type Note,
  Notices,
} from "../../../../../servers/[id]/components/parts"
import { timeAgo } from "../../../../../servers/components/meta"
import { useVmActions } from "../../../../components/vm-actions"
import { MenuRow, Panel, TabBar, TabBody, Tag } from "../kit"
import { useVsPage } from "./vs-page"

// VMware's advice: a snapshot is for a few days, and a chain gets slower
// with every level.
const OLD_DAYS = 3
const DEEP = 3

type Row = VSphereSnapshot & { depth: number; children: number }

// The tree in order, each with its depth (parents come before children).
function treeOf(list: VSphereSnapshot[]): Row[] {
  const kids = new Map<number, VSphereSnapshot[]>()
  for (const s of list) kids.set(s.parent, [...(kids.get(s.parent) ?? []), s])
  const out: Row[] = []
  const walk = (parent: number, depth: number) => {
    for (const s of (kids.get(parent) ?? []).toSorted(
      (a, b) => Date.parse(a.created) - Date.parse(b.created),
    )) {
      out.push({ ...s, depth, children: kids.get(s.id)?.length ?? 0 })
      walk(s.id, depth + 1)
    }
  }
  walk(0, 0)
  return out
}

const ageDays = (s: VSphereSnapshot) =>
  (Date.now() - Date.parse(s.created)) / 86_400_000

export function VsSnapshots() {
  const { vm, phone, can } = useVsPage()
  const a = useVmActions()
  const engineer = can("engineer")
  const rows = treeOf(vm.snapshots)
  const old = rows.filter((s) => ageDays(s) > OLD_DAYS)
  const deepest = Math.max(0, ...rows.map((r) => r.depth + 1))

  const notes: Note[] = []
  if (old.length > 0)
    notes.push({
      key: "old",
      warn: true,
      title: `${old.length} ${old.length === 1 ? "snapshot is" : "snapshots are"} older than ${OLD_DAYS} days`,
      body: "Snapshots keep growing with every write and slow the machine down. Delete the ones you no longer need; a backup is the place for keeping.",
    })
  if (deepest > DEEP)
    notes.push({
      key: "deep",
      warn: true,
      title: `A chain ${deepest} snapshots deep`,
      body: "Every read goes through each level. Deleting old ones merges them back.",
    })

  const menu = (s: Row): Item[][] =>
    engineer
      ? [
          [
            {
              key: "revert",
              label: s.current ? "Go back to it again" : "Go back to it",
              icon: <RotateCcw />,
              onSelect: () => a.vsRevert(vm, s),
            },
          ],
          [
            {
              key: "delete",
              label: "Delete",
              icon: <Trash2 />,
              destructive: true,
              onSelect: () => a.vsDeleteSnapshot(vm, s),
            },
          ],
        ]
      : []

  const more: Item[][] =
    engineer && rows.length > 1
      ? [
          [
            {
              key: "delete-all",
              label: "Delete every snapshot",
              icon: <Trash2 />,
              destructive: true,
              onSelect: () => a.vsDeleteAllSnapshots(vm),
            },
          ],
        ]
      : []

  const takeButton = engineer && !vm.template && (
    <Button onClick={() => a.snapshot(vm)} className="max-md:h-11">
      <Camera />
      Take snapshot
    </Button>
  )

  if (rows.length === 0)
    return (
      <Empty
        icon={Camera}
        title="No snapshots"
        body="A snapshot keeps the machine as it is now, so you can go back if an update or a change goes wrong."
        action={takeButton}
        className="m-4 md:m-6"
      />
    )

  return (
    <TabBody>
      <TabBar>
        <span className="text-caption text-muted-foreground">
          {rows.length} {rows.length === 1 ? "snapshot" : "snapshots"}
        </span>
        <div className="ms-auto flex items-center gap-2">
          {more.length > 0 && (
            <ItemMenu
              label="More"
              groups={more}
              trigger={
                <Button
                  variant="outline"
                  size="icon"
                  aria-label="More"
                  className="max-md:size-11"
                >
                  <Ellipsis />
                </Button>
              }
            />
          )}
          {takeButton}
        </div>
      </TabBar>
      <Notices notes={notes} className="max-md:mt-0" />
      <Panel flush>
        <ul className="divide-y divide-border">
          {rows.map((s) => (
            <li
              key={s.id}
              style={
                phone
                  ? undefined
                  : { paddingInlineStart: `${s.depth * 1.5}rem` }
              }
            >
              <MenuRow
                id={`vs-snap-${s.id}`}
                phone={phone}
                label={s.name}
                icon={s.current ? <MapPin /> : <Camera />}
                title={
                  <>
                    <span className="truncate">{s.name}</span>
                    {s.current && <Tag tone="brand">You are here</Tag>}
                    {s.memory && <Tag>With memory</Tag>}
                    {s.quiesced && <Tag>Settled</Tag>}
                    {ageDays(s) > OLD_DAYS && (
                      <Tag tone="warning">
                        {Math.floor(ageDays(s))} days old
                      </Tag>
                    )}
                  </>
                }
                sub={
                  <span className={cn(phone && s.depth > 0 && "ps-0")}>
                    {phone && s.depth > 0 && `${"› ".repeat(s.depth)}`}
                    {timeAgo(s.created)} ·{" "}
                    {new Date(s.created).toLocaleString()}
                    {s.description && ` · ${s.description}`}
                  </span>
                }
                groups={menu(s)}
              />
            </li>
          ))}
        </ul>
      </Panel>
      <p className="text-caption text-ash max-md:px-4 max-md:py-3">
        Going back puts the machine as it was then; deleting merges a
        snapshot&apos;s changes into what came after it and frees its space.
      </p>
    </TabBody>
  )
}
