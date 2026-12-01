"use client"

import { useQueryClient } from "@tanstack/react-query"
import { Info, TriangleAlert } from "lucide-react"
import { type FormEvent, useState } from "react"
import { toast } from "sonner"

import { Field } from "@/components/field"
import { ResponsiveDialog } from "@/components/responsive-dialog"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { api, fieldErrors } from "@/lib/api"
import type { PVEGuest, VSphereSnapshot } from "@/lib/services"

import { useVmJob, vmKeys } from "../api"
import { Callout, CheckRow } from "./form-parts"
import { errorText, Footer, focusOnPointer } from "./guest-dialogs"
import { guestName, guestState } from "./meta"

type LayerProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  guest: PVEGuest
  onDone?: () => void
}

// "Before update 2026-12-01 14:30": a readable default people can keep.
function defaultName() {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `Snapshot ${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function VsSnapshotDialog({
  open,
  onOpenChange,
  guest,
  onDone,
}: LayerProps) {
  const queryClient = useQueryClient()
  const take = useVmJob(
    (body: Parameters<typeof api.virtualMachines.createVsphereSnapshot>[2]) =>
      api.virtualMachines.createVsphereSnapshot(
        guest.cluster_id,
        guest.vmid,
        body,
      ),
  )
  const running = guestState(guest) === "running"
  const tools = guest.tools === "running"
  const [name, setName] = useState(defaultName)
  const [description, setDescription] = useState("")
  const [memory, setMemory] = useState(false)
  const [quiesce, setQuiesce] = useState(false)
  const [error, setError] = useState("")

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError("Give the snapshot a name")
    take.mutate(
      {
        name: name.trim(),
        description: description.trim() || undefined,
        memory: (running && memory) || undefined,
        quiesce: (running && tools && !memory && quiesce) || undefined,
      },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({
            queryKey: vmKeys.vsVm(guest.cluster_id, guest.vmid),
          })
          onOpenChange(false)
          onDone?.()
        },
        onError: (err) => {
          const f = fieldErrors(err)
          if (f.name) setError(f.name)
          else toast.error(errorText(err))
        },
      },
    )
  }

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Take a snapshot"
      description={`${guestName(guest)} as it is now. You can go back to it later.`}
      footer={
        <Footer
          form="vs-snapshot"
          pending={take.isPending}
          label="Take snapshot"
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <form id="vs-snapshot" onSubmit={submit} className="grid gap-4">
        <Field label="Name" error={error}>
          {(p) => (
            <Input
              {...p}
              ref={focusOnPointer}
              value={name}
              maxLength={80}
              onChange={(e) => {
                setName(e.target.value)
                setError("")
              }}
              autoComplete="off"
            />
          )}
        </Field>
        <Field
          label="Note"
          hint="What's in it, e.g. “before the PHP 8.3 upgrade”"
        >
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          )}
        </Field>
        {running && (
          <div className="grid gap-3">
            <CheckRow
              checked={memory}
              onChange={setMemory}
              label="Include memory"
              text="Going back resumes it exactly where it was, programs still running. Takes longer and as much space as its memory."
            />
            <CheckRow
              checked={quiesce && !memory}
              onChange={setQuiesce}
              disabled={!tools || memory}
              label="Settle the file systems first"
              text={
                tools
                  ? "VMware Tools flushes and pauses writes for a moment, so databases and files are consistent."
                  : "Needs VMware Tools running in the guest."
              }
            />
          </div>
        )}
        <Callout icon={<Info />}>
          A snapshot isn&apos;t a backup: it lives on the same datastore, and a
          long chain slows the machine down. Delete it once you no longer need
          it.
        </Callout>
      </form>
    </ResponsiveDialog>
  )
}

export function VsRevertDialog({
  open,
  onOpenChange,
  guest,
  snapshot,
  onDone,
}: LayerProps & { snapshot: VSphereSnapshot }) {
  const revert = useVmJob((stayOff: boolean) =>
    api.virtualMachines.revertVsphereSnapshot(
      guest.cluster_id,
      guest.vmid,
      snapshot.id,
      { stay_off: stayOff || undefined },
    ),
  )
  const [stayOff, setStayOff] = useState(false)
  // The machine takes the snapshot's power state: one taken with memory
  // comes back running, one without comes back off.
  const comesBackOn = snapshot.memory
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Go back to “${snapshot.name}”?`}
      description={`${guestName(guest)} returns to how it was on ${new Date(snapshot.created).toLocaleString()}. What changed since is lost, unless you take a snapshot first.`}
      footer={
        <Footer
          form="vs-revert"
          pending={revert.isPending}
          label="Go back"
          destructive
          onCancel={() => onOpenChange(false)}
        />
      }
    >
      <form
        id="vs-revert"
        className="grid gap-4"
        onSubmit={(e) => {
          e.preventDefault()
          revert.mutate(stayOff, {
            onSuccess: () => {
              onOpenChange(false)
              onDone?.()
            },
            onError: (err) => toast.error(errorText(err)),
          })
        }}
      >
        <Callout tone="warning" icon={<TriangleAlert />}>
          {comesBackOn
            ? "It was taken with memory: the machine comes back running, exactly where it was then."
            : "It was taken without memory: the machine comes back powered off, as if it had been switched off then."}
        </Callout>
        {comesBackOn && (
          <CheckRow
            checked={stayOff}
            onChange={setStayOff}
            label="Don't resume it"
            text="The machine waits suspended at that point; start it when you're ready."
          />
        )}
      </form>
    </ResponsiveDialog>
  )
}
