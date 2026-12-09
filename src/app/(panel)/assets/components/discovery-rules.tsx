"use client"

import {
  ArrowDown,
  ArrowUp,
  EyeOff,
  ListPlus,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react"
import { useQueryStates } from "nuqs"
import { useEffect, useState } from "react"
import { toast } from "sonner"

import { Empty } from "@/app/(panel)/servers/[id]/components/parts"
import { Field } from "@/components/field"
import { usePageCrumbs } from "@/components/panel/breadcrumbs"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useIsPhone } from "@/hooks/useIsPhone"
import { fieldErrors } from "@/lib/api"
import type { AssetDiscovery, AssetDiscoveryRule } from "@/lib/services"
import { cn } from "@/lib/utils"
import {
  useDiscoveries,
  useDiscoveryRules,
  useSaveDiscoveryRules,
} from "../api"
import {
  deviceMeta,
  deviceTypes,
  discoveryKinds,
  exposures,
  kindMeta,
  ruleSentence,
  ruleStartParsers,
  ruleTakes,
  sourceMeta,
} from "./discovery-meta"
import { environments } from "./meta"
import { Choose, joinOwner, PersonPicker, splitOwner } from "./parts"
import { useAssetsCan } from "./permissions"
import { AssetsShell } from "./shell"

type Row = AssetDiscoveryRule & { key: string; owner: string }

let n = 0
const rowOf = (r: AssetDiscoveryRule): Row => ({
  ...r,
  key: `r${++n}`,
  owner: joinOwner(r.owner_user_id, r.owner_group_id),
})
const blank = (patch: Partial<AssetDiscoveryRule> = {}): Row =>
  rowOf({
    name: "",
    enabled: true,
    action: "ignore",
    kinds: [],
    sources: [],
    server_ids: [],
    pattern: "",
    exposure: "",
    device_types: [],
    handled: 0,
    ...patch,
  })

const bodyOf = (r: Row): AssetDiscoveryRule => {
  const o = splitOwner(r.owner)
  const list = r.action === "list"
  return {
    id: r.id,
    name: r.name.trim(),
    enabled: r.enabled,
    action: r.action,
    kinds: r.kinds,
    sources: r.sources,
    server_ids: r.server_ids,
    pattern: r.pattern.trim(),
    exposure: r.exposure,
    device_types: r.device_types ?? [],
    owner_user_id: list ? o.user || undefined : undefined,
    owner_group_id: list ? o.group || undefined : undefined,
    environment: list ? r.environment || undefined : undefined,
    handled: 0,
  }
}
const serial = (rows: Row[]) => JSON.stringify(rows.map(bodyOf))

// What's wrong with a rule before sending it (the backend checks the same).
function problemOf(r: Row) {
  if (
    !r.name.trim() &&
    !r.pattern.trim() &&
    r.kinds.length === 0 &&
    r.sources.length === 0 &&
    r.server_ids.length === 0 &&
    !r.exposure &&
    !r.device_types?.length
  )
    return "Say what it matches: a kind, source, server, exposure or name"
  if (
    r.action === "list" &&
    r.kinds.length === 1 &&
    r.kinds[0] === "virtual_machine"
  )
    return "Machines on a platform are in the inventory already: pick another kind or Ignore"
  return ""
}

export function DiscoveryRulesView() {
  const phone = useIsPhone()
  const rules = useDiscoveryRules()
  const found = useDiscoveries()
  usePageCrumbs([{ href: "/assets/discovery/rules", label: "Rules" }])
  if (phone === null) return null
  return (
    <AssetsShell
      phone={phone}
      title="Discovery rules"
      section="discovery-rules"
    >
      {rules.isPending || found.isPending ? (
        <Skeleton className={cn("h-64 rounded-2xl", phone && "mx-4")} />
      ) : (
        <Rules
          key={JSON.stringify(rules.data)}
          saved={rules.data ?? []}
          items={found.data?.items ?? []}
          phone={phone}
        />
      )}
    </AssetsShell>
  )
}

function Rules({
  saved,
  items,
  phone,
}: {
  saved: AssetDiscoveryRule[]
  items: AssetDiscovery[]
  phone: boolean
}) {
  const can = useAssetsCan()
  const save = useSaveDiscoveryRules()
  const [start, setStart] = useQueryStates(ruleStartParsers)
  const [rows, setRows] = useState<Row[]>(() => saved.map(rowOf))
  const [initial] = useState(() => serial(saved.map(rowOf)))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [applyNow, setApplyNow] = useState(true)
  const dirty = serial(rows) !== initial

  // A rule started from a finding ("Ignore ones like it…") arrives in the URL.
  useEffect(() => {
    if (!start.action || !can.edit) return
    setRows((rs) => [
      ...rs,
      blank({
        action: start.action ?? "ignore",
        kinds: start.kind ? [start.kind] : [],
        sources: start.source ? [start.source] : [],
        server_ids: start.server ? [start.server] : [],
        pattern: start.pattern ?? "",
        exposure: (start.exposure ?? "") as AssetDiscoveryRule["exposure"],
        device_types: start.type ? [start.type] : [],
      }),
    ])
    setStart(null)
  }, [start, setStart, can.edit])

  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [dirty])

  const set = (key: string, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const move = (i: number, d: number) =>
    setRows((rs) => {
      const next = [...rs]
      const [x] = next.splice(i, 1)
      next.splice(i + d, 0, x)
      return next
    })

  // Servers the findings mention, for the server chips.
  const servers = new Map<string, string>()
  for (const d of items)
    if (d.server_id) servers.set(d.server_id, d.server_name || "A server")
  const serverName = (id: string) => servers.get(id) ?? "a removed server"

  const takes = ruleTakes(rows.map(bodyOf), items)
  const waiting = items.filter((d) => d.state === "new" && !d.gone)
  const taken = [...takes.values()].reduce((a, l) => a + l.length, 0)

  const submit = () => {
    const bad = rows.find((r) => problemOf(r))
    if (bad) {
      setErrors({ [`${bad.key}.rule`]: problemOf(bad) })
      toast.error("A rule needs fixing")
      return
    }
    setErrors({})
    save.mutate(
      { items: rows.map(bodyOf), apply_now: applyNow && taken > 0 },
      {
        onSuccess: (r) => {
          const done = r.ignored + r.listed
          toast.success(
            done > 0
              ? `Rules saved: ${r.ignored} ignored, ${r.listed} listed`
              : "Rules saved",
          )
        },
        onError: (e) => {
          const fe = fieldErrors(e)
          const out: Record<string, string> = {}
          for (const [k, v] of Object.entries(fe)) {
            const m = /^items\[(\d+)\]\.(\w+)/.exec(k)
            const row = m ? rows[Number(m[1])] : undefined
            if (row)
              out[`${row.key}.${m?.[2] === "pattern" ? "pattern" : "rule"}`] = v
          }
          setErrors(out)
          toast.error(e.message)
        },
      },
    )
  }

  const editable = can.edit

  return (
    <div
      className={cn(
        "grid gap-6",
        phone ? "px-4" : "xl:grid-cols-[minmax(0,1fr)_20rem]",
      )}
    >
      <section className="min-w-0">
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1">
            {!phone && (
              <h2 className="text-body font-medium">Discovery rules</h2>
            )}
            <p className="text-caption text-muted-foreground">
              A new finding is handled by the first rule that matches it:
              ignored, or listed as an asset. The rest waits for you.
            </p>
          </div>
          {editable && (
            <Button
              variant="outline"
              className={cn("h-11 md:h-9", phone && "w-full")}
              onClick={() => setRows((r) => [...r, blank()])}
            >
              <Plus />
              Add a rule
            </Button>
          )}
        </div>

        {rows.length === 0 ? (
          <Empty
            className="mt-3"
            icon={Wand2}
            title="No rules yet"
            body="Rules spare you the same answer every time: ignore every Redis open only to its own machine, list every domain as an asset owned by the web team…"
            action={
              editable && (
                <Button onClick={() => setRows([blank()])}>
                  Add the first rule
                </Button>
              )
            }
          />
        ) : (
          <ol className="mt-3 grid gap-3">
            {rows.map((r, i) => (
              <RuleCard
                key={r.key}
                r={r}
                i={i}
                count={rows.length}
                editable={editable}
                phone={phone}
                takes={takes.get(i) ?? []}
                errors={errors}
                servers={servers}
                serverName={serverName}
                onChange={(patch) => set(r.key, patch)}
                onMove={(d) => move(i, d)}
                onRemove={() =>
                  setRows((rs) => rs.filter((x) => x.key !== r.key))
                }
              />
            ))}
          </ol>
        )}

        {editable && (dirty || rows.length > 0) && (
          <div
            className={cn(
              "sticky z-10 mt-4 flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-border bg-card px-4 py-2.5 shadow-md",
              phone
                ? "bottom-[calc(--spacing(16)+env(safe-area-inset-bottom)+--spacing(2))]"
                : "bottom-4",
            )}
          >
            <span className="me-auto text-caption text-muted-foreground">
              {dirty ? "Unsaved changes" : "Saved"}
            </span>
            {taken > 0 && (
              <span className="flex items-center gap-2 text-body-sm">
                <Checkbox
                  id="discovery-apply-now"
                  checked={applyNow}
                  onCheckedChange={(v) => setApplyNow(!!v)}
                />
                <label htmlFor="discovery-apply-now">
                  Also handle the {taken} waiting now
                </label>
              </span>
            )}
            <Button
              variant="ghost"
              disabled={!dirty}
              onClick={() => setRows(saved.map(rowOf))}
            >
              Undo
            </Button>
            <Button
              disabled={(!dirty && !(applyNow && taken > 0)) || save.isPending}
              onClick={submit}
            >
              {save.isPending ? "Saving…" : dirty ? "Save rules" : "Apply now"}
            </Button>
          </div>
        )}
      </section>

      {!phone && (
        <aside className="hidden xl:block">
          <div className="sticky top-[calc(3rem+1px+--spacing(5))] grid gap-3 rounded-2xl border border-border p-5">
            <h3 className="text-body-sm font-medium">Right now</h3>
            <Meter
              label="Waiting for review"
              value={waiting.length}
              max={Math.max(1, waiting.length)}
            />
            <Meter
              label="The rules would take"
              value={taken}
              max={Math.max(1, waiting.length)}
              brand
            />
            <Meter
              label="Left for you"
              value={waiting.length - taken}
              max={Math.max(1, waiting.length)}
            />
            <p className="text-caption text-ash">
              Rules run after every look, on what's new. Order matters: the
              first match wins, so put narrow rules above broad ones.
            </p>
          </div>
        </aside>
      )}
    </div>
  )
}

function Meter({
  label,
  value,
  max,
  brand,
}: {
  label: string
  value: number
  max: number
  brand?: boolean
}) {
  return (
    <div>
      <p className="flex items-baseline justify-between text-caption text-muted-foreground">
        {label}
        <span className="text-body-sm text-foreground tabular-nums">
          {value}
        </span>
      </p>
      <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted">
        <span
          className={cn(
            "block h-full rounded-full",
            brand ? "bg-brand" : "bg-mist",
          )}
          style={{ width: `${(value / max) * 100}%` }}
        />
      </span>
    </div>
  )
}

function Chips<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string
  options: { value: T; label: string; disabled?: boolean }[]
  value: T[]
  onChange: (v: T[]) => void
  disabled?: boolean
}) {
  return (
    <div>
      <span className="text-caption text-ash">{label}</span>
      <div className="mt-1 flex flex-wrap gap-1.5">
        {options.map((o) => {
          const on = value.includes(o.value)
          return (
            <button
              key={o.value}
              type="button"
              aria-pressed={on}
              disabled={disabled || o.disabled}
              onClick={() =>
                onChange(
                  on ? value.filter((x) => x !== o.value) : [...value, o.value],
                )
              }
              className="h-9 rounded-full border border-border px-3 text-caption hover:bg-subtle disabled:opacity-50 aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-strong md:h-7 md:px-2.5"
            >
              {o.label}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function RuleCard({
  r,
  i,
  count,
  editable,
  phone,
  takes,
  errors,
  servers,
  serverName,
  onChange,
  onMove,
  onRemove,
}: {
  r: Row
  i: number
  count: number
  editable: boolean
  phone: boolean
  takes: AssetDiscovery[]
  errors: Record<string, string>
  servers: Map<string, string>
  serverName: (id: string) => string
  onChange: (patch: Partial<Row>) => void
  onMove: (d: number) => void
  onRemove: () => void
}) {
  const list = r.action === "list"
  const dbOnly = r.kinds.length === 0 || r.kinds.every((k) => k === "database")
  const serverOptions = [...new Set([...servers.keys(), ...r.server_ids])].map(
    (id) => ({ value: id, label: serverName(id) }),
  )
  const problem = errors[`${r.key}.rule`]

  return (
    <li
      className={cn(
        "rounded-2xl border border-border p-4",
        !r.enabled && "bg-subtle",
        problem && "border-destructive/50",
      )}
    >
      <div className="flex items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-caption tabular-nums">
          {i + 1}
        </span>
        <Input
          aria-label="Rule name"
          placeholder="Name (optional), e.g. Local Redis is fine"
          value={r.name}
          maxLength={100}
          disabled={!editable}
          onChange={(e) => onChange({ name: e.target.value })}
          className="h-9 min-w-0 flex-1"
        />
        <Switch
          aria-label="Rule on"
          checked={r.enabled}
          disabled={!editable}
          onCheckedChange={(enabled) => onChange({ enabled })}
        />
        {editable && (
          <>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Move up"
              disabled={i === 0}
              onClick={() => onMove(-1)}
            >
              <ArrowUp />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Move down"
              disabled={i === count - 1}
              onClick={() => onMove(1)}
            >
              <ArrowDown />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Remove rule"
              onClick={onRemove}
            >
              <Trash2 />
            </Button>
          </>
        )}
      </div>

      <fieldset disabled={!editable} className="mt-3 grid gap-4">
        <div className={cn("grid gap-2", !phone && "grid-cols-2")}>
          {(
            [
              {
                value: "ignore",
                icon: EyeOff,
                title: "Ignore it",
                hint: "It moves to Ignored; Bring back undoes it",
              },
              {
                value: "list",
                icon: ListPlus,
                title: "List it as an asset",
                hint: "Added to the inventory, not managed by Morche",
              },
            ] as const
          ).map((a) => (
            <button
              key={a.value}
              type="button"
              aria-pressed={r.action === a.value}
              onClick={() => onChange({ action: a.value })}
              className="flex items-start gap-3 rounded-xl border border-border p-3 text-start hover:bg-subtle aria-pressed:border-brand aria-pressed:bg-brand-soft/60"
            >
              <a.icon className="mt-0.5 size-4 shrink-0 text-brand" />
              <span className="min-w-0">
                <span className="block text-body-sm font-medium">
                  {a.title}
                </span>
                <span className="block text-caption text-muted-foreground">
                  {a.hint}
                </span>
              </span>
            </button>
          ))}
        </div>

        <Chips
          label="Kinds (none = any)"
          value={r.kinds}
          onChange={(kinds) => onChange({ kinds })}
          options={discoveryKinds.map((k) => ({
            value: k,
            label: kindMeta[k].label,
            disabled: list && k === "virtual_machine",
          }))}
        />
        <Chips
          label="Found in (none = any source)"
          value={r.sources}
          onChange={(sources) => onChange({ sources })}
          options={Object.keys(sourceMeta).map((s) => ({
            value: s,
            label: sourceMeta[s].label,
          }))}
        />
        {(r.kinds.length === 0 || r.kinds.includes("network_device")) && (
          <Chips
            label="Network devices that are (none = any)"
            value={r.device_types ?? []}
            onChange={(device_types) => onChange({ device_types })}
            options={deviceTypes.map((t) => ({
              value: t,
              label: deviceMeta[t].plural,
            }))}
          />
        )}
        {dbOnly && (
          <div>
            <span className="text-caption text-ash">Reachable (databases)</span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {[{ value: "", label: "Any way" }, ...exposures].map((e) => (
                <button
                  key={e.value}
                  type="button"
                  aria-pressed={r.exposure === e.value}
                  onClick={() =>
                    onChange({
                      exposure: e.value as AssetDiscoveryRule["exposure"],
                    })
                  }
                  className="h-9 rounded-full border border-border px-3 text-caption hover:bg-subtle aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-strong md:h-7 md:px-2.5"
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>
        )}
        {dbOnly && serverOptions.length > 0 && (
          <Chips
            label="On servers (none = any)"
            value={r.server_ids}
            onChange={(server_ids) => onChange({ server_ids })}
            options={serverOptions}
          />
        )}
        <div className={cn("grid gap-3", !phone && "lg:grid-cols-2")}>
          <Field
            label="Name looks like"
            hint="* and ? work, plain text = contains, e.g. redis* or staging"
            error={errors[`${r.key}.pattern`]}
          >
            {(p) => (
              <Input
                {...p}
                value={r.pattern}
                maxLength={200}
                autoCapitalize="none"
                spellCheck={false}
                onChange={(e) => onChange({ pattern: e.target.value })}
              />
            )}
          </Field>
          {list && (
            <Field label="Owner" hint="Empty = the owner rules decide">
              {(p) => (
                <PersonPicker
                  id={p.id}
                  value={r.owner}
                  onChange={(owner) => onChange({ owner })}
                  groups
                  placeholder="As the owner rules say"
                />
              )}
            </Field>
          )}
          {list && (
            <Field label="Environment">
              {(p) => (
                <Choose
                  id={p.id}
                  value={r.environment ?? ""}
                  onChange={(v) =>
                    onChange({
                      environment: v as AssetDiscoveryRule["environment"],
                    })
                  }
                  options={environments}
                />
              )}
            </Field>
          )}
        </div>
      </fieldset>

      <div className="mt-4 rounded-xl bg-subtle px-3 py-2.5">
        <p className="text-body-sm">{ruleSentence(r, serverName)}.</p>
        <p className="mt-0.5 text-caption text-muted-foreground">
          {!r.enabled
            ? "Off: takes nothing."
            : takes.length === 0
              ? "Takes nothing that's waiting now."
              : `Takes ${takes.length} waiting now: ${takes
                  .slice(0, 3)
                  .map((d) => d.title)
                  .join(", ")}${takes.length > 3 ? "…" : ""}`}
          {r.handled > 0 && ` Has handled ${r.handled} so far.`}
        </p>
        {problem && (
          <p className="mt-1 text-caption text-destructive">{problem}</p>
        )}
      </div>
    </li>
  )
}
