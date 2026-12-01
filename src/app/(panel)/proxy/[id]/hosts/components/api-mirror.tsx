"use client"

import { Check, Plus } from "lucide-react"

import { CopyCode } from "@/components/code-block"
import { cn } from "@/lib/utils"
import { type Draft, freshPath, type PathDraft } from "./draft"

// Public APIs a mirror can pass on: each gets its own path on the site, the
// path taken off before sending (/openai/v1/models goes as /v1/models).
type Provider = {
  key: string
  name: string
  path: string
  origin: string
  // What a client adds after the path for its base URL.
  base: string
  // Has a WebSocket API (OpenAI's Realtime).
  ws?: boolean
}

export const mirrorProviders: Provider[] = [
  {
    key: "openai",
    name: "OpenAI",
    path: "/openai/",
    origin: "https://api.openai.com",
    base: "/v1",
    ws: true,
  },
  {
    key: "anthropic",
    name: "Anthropic",
    path: "/anthropic/",
    origin: "https://api.anthropic.com",
    base: "",
  },
  {
    key: "gemini",
    name: "Gemini",
    path: "/gemini/",
    origin: "https://generativelanguage.googleapis.com",
    base: "",
  },
  {
    key: "openrouter",
    name: "OpenRouter",
    path: "/openrouter/",
    origin: "https://openrouter.ai",
    base: "/api/v1",
  },
  {
    key: "groq",
    name: "Groq",
    path: "/groq/",
    origin: "https://api.groq.com",
    base: "/openai/v1",
  },
  {
    key: "mistral",
    name: "Mistral",
    path: "/mistral/",
    origin: "https://api.mistral.ai",
    base: "/v1",
  },
  {
    key: "deepseek",
    name: "DeepSeek",
    path: "/deepseek/",
    origin: "https://api.deepseek.com",
    base: "/v1",
  },
  {
    key: "xai",
    name: "xAI",
    path: "/xai/",
    origin: "https://api.x.ai",
    base: "/v1",
  },
]

const providerRow = (p: Provider): PathDraft =>
  freshPath({
    path: p.path,
    upstream: p.origin,
    stripPrefix: true,
    websockets: !!p.ws,
  })

// The site's own address answers a short note instead of passing / on.
const rootRow = () =>
  freshPath({
    match: "exact",
    path: "/",
    action: "return",
    status: "200",
    body: "API mirror",
  })

const rowOf = (d: Draft, p: Provider) =>
  d.paths.find(
    (x) => x.action === "proxy" && x.path.trim() === p.path && !!x.upstream,
  )

// The template's settings: answers streamed as they come (chat streams),
// no cache, the APIs' certificates checked, long waits for slow models.
export function mirrorPatch(): Partial<Draft> {
  const first = mirrorProviders[0]
  return {
    websockets: false,
    preserveHost: false,
    noBuffering: true,
    cache: false,
    upVerify: true,
    maxBody: "100",
    timeout: "600",
    hDotfiles: true,
    paths: [rootRow(), providerRow(first)],
  }
}

// Shown under the template's note: which APIs the mirror passes on, and the
// base URL each client should use.
export function MirrorProviders({
  draft,
  set,
}: {
  draft: Draft
  set: (patch: Partial<Draft>) => void
}) {
  const domain =
    draft.domains.split(/[\s,]+/).find((d) => d && !d.startsWith("*")) ??
    "your-domain"
  const on = mirrorProviders.filter((p) => rowOf(draft, p))

  const toggle = (p: Provider) => {
    const row = rowOf(draft, p)
    if (!row) {
      set({
        paths: [...draft.paths, providerRow(p)],
        ...(draft.upstream.trim() ? {} : { upstream: p.origin }),
      })
      return
    }
    const paths = draft.paths.filter((x) => x.key !== row.key)
    // The site's own address follows the APIs still listed.
    const next = mirrorProviders.find((x) => x !== p && rowOf(draft, x))
    set({
      paths,
      ...(next && draft.upstream.trim() === p.origin
        ? { upstream: next.origin }
        : {}),
    })
  }

  return (
    <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-subtle p-3">
      <div className="flex flex-col gap-2">
        <span className="text-caption font-medium">APIs to pass on</span>
        <div className="flex flex-wrap gap-2">
          {mirrorProviders.map((p) => {
            const active = !!rowOf(draft, p)
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={active}
                onClick={() => toggle(p)}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-full border px-3 text-body-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 max-md:h-11 [&_svg]:size-3.5",
                  active
                    ? "border-brand bg-brand-soft text-brand-strong"
                    : "border-input bg-card text-muted-foreground hover:text-foreground",
                )}
              >
                {active ? <Check /> : <Plus />}
                {p.name}
              </button>
            )
          })}
        </div>
      </div>
      {on.length > 0 ? (
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-caption font-medium">
            Base URL for your clients
          </span>
          {on.map((p) => {
            const url = `https://${domain}${p.path.replace(/\/$/, "")}${p.base}`
            return (
              <div key={p.key} className="flex min-w-0 items-center gap-2">
                <span className="w-24 shrink-0 text-caption text-muted-foreground">
                  {p.name}
                </span>
                <code className="min-w-0 flex-1 truncate font-mono text-caption">
                  {url}
                </code>
                <CopyCode text={url} label={`${p.name} base URL`} />
              </div>
            )
          })}
        </div>
      ) : (
        <p className="text-caption text-muted-foreground">
          Pick at least one API.
        </p>
      )}
      <p className="text-caption text-muted-foreground">
        Requests and keys pass through untouched; each caller sends their own
        key. The proxy's server must be somewhere the API doesn't block. Anyone
        who knows the address can use it: limit who gets in under Security or
        Rate limit.
      </p>
    </div>
  )
}
