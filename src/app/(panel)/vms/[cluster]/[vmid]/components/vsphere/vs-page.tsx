"use client"

import {
  ChevronLeft,
  Ellipsis,
  ExternalLink,
  Folder,
  Lock,
  Monitor,
  Play,
  Power,
  SquareTerminal,
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { createContext, type ReactNode, useContext } from "react"

import { type Level, levelLabels } from "@/components/auth/level"
import { BottomSheet } from "@/components/bottom-sheet"
import { HelpButton } from "@/components/help/help-link"
import { usePageCrumbs } from "@/components/panel/breadcrumbs"
import { Button, buttonVariants } from "@/components/ui/button"
import { useBack } from "@/hooks/useBack"
import { useIsPhone } from "@/hooks/useIsPhone"
import { useOpen } from "@/hooks/useOpen"
import { formatDuration } from "@/lib/format"
import type { PVECluster, VSphereVM } from "@/lib/services"
import { cn } from "@/lib/utils"

import {
  Empty,
  ItemMenu,
  type Note,
  Notices,
  SheetItems,
} from "../../../../../servers/[id]/components/parts"
import { notFound, useVsVm } from "../../../../api"
import {
  GuestTile,
  guestName,
  guestState,
  guestStateMeta,
  shortHost,
  type VmTab,
  vmHref,
} from "../../../../components/meta"
import { useVmCan } from "../../../../components/permissions"
import { useGuestMenu, useVmActions } from "../../../../components/vm-actions"
import { ConsoleView } from "../console-tab"
import {
  barButton,
  chipClass,
  guide,
  HeaderIcon,
  Loading,
  Missing,
  scrollIntoView,
  TabLoading,
  tabClass,
} from "../guest-page"
import { tabMeta } from "../tabs"
import { VsActivity } from "./vs-activity"
import { VsHardware } from "./vs-hardware"
import { VsOverview } from "./vs-overview"
import { VsSnapshots } from "./vs-snapshots"

// The tabs a vSphere machine has (the rest are Proxmox's own).
const vsTabs = [
  "overview",
  "console",
  "hardware",
  "snapshots",
  "activity",
] as const satisfies readonly VmTab[]
type VsTab = (typeof vsTabs)[number]

const isVsTab = (t: VmTab): t is VsTab =>
  (vsTabs as readonly string[]).includes(t)

type VsPage = {
  vm: VSphereVM
  cluster: PVECluster
  tab: VmTab
  phone: boolean
  can: (min: Level) => boolean
}

const Context = createContext<VsPage | null>(null)

export function useVsPage() {
  const ctx = useContext(Context)
  if (!ctx) throw new Error("useVsPage outside VsShell")
  return ctx
}

function tabsFor(vm: VSphereVM, can: (min: Level) => boolean) {
  return vsTabs.filter((t) => {
    const m = tabMeta[t]
    return !(t === "console" && vm.template) && can(m.min)
  })
}

export function VsShell({
  cluster,
  vmid,
  tab,
}: {
  cluster: PVECluster
  vmid: number
  tab: VmTab
}) {
  const query = useVsVm(cluster.id, vmid)
  const phone = useIsPhone()
  const vmCan = useVmCan()
  const vm = query.data
  const partial = !!(vm as { partial?: boolean } | undefined)?.partial

  usePageCrumbs(
    vm
      ? [
          { href: vmHref(cluster.id, vmid), label: guestName(vm) },
          ...(tab === "overview"
            ? []
            : [
                {
                  href: vmHref(cluster.id, vmid, tab),
                  label: tabMeta[tab].label,
                },
              ]),
        ]
      : [],
  )

  if (phone === null) return null
  if (!vm) {
    if (query.error)
      return (
        <Missing
          phone={phone}
          gone={notFound(query.error)}
          message={query.error.message}
          onRetry={() => query.refetch()}
        />
      )
    return <Loading phone={phone} />
  }

  const ctx: VsPage = {
    vm,
    cluster,
    tab,
    phone,
    can: (min) => vmCan(cluster, min),
  }
  const meta = tabMeta[tab]
  let body: ReactNode
  if (partial) body = <TabLoading />
  else if (!isVsTab(tab) || (tab === "console" && vm.template))
    body = (
      <Empty
        icon={meta.icon}
        title="Not for this machine"
        body={
          isVsTab(tab)
            ? "A template has no console: deploy a machine from it in the vSphere Client."
            : `${meta.label} is a Proxmox part. Manage this machine's ${meta.label.toLowerCase()} in the vSphere Client.`
        }
        className="m-4 md:m-6"
      />
    )
  else if (!ctx.can(meta.min))
    body = (
      <Empty
        icon={Lock}
        title={`You need ${levelLabels[meta.min]} access`}
        body="Ask a workspace Owner if you need it."
        className="m-4 md:m-6"
      />
    )
  else
    body = {
      overview: <VsOverview />,
      console: <ConsoleView guest={vm} phone={phone} can={ctx.can} />,
      hardware: <VsHardware />,
      snapshots: <VsSnapshots />,
      activity: <VsActivity />,
    }[tab]

  return (
    <Context.Provider value={ctx}>
      {phone ? (
        <PhoneChrome>{body}</PhoneChrome>
      ) : (
        <DesktopChrome>{body}</DesktopChrome>
      )}
    </Context.Provider>
  )
}

// ---- desktop

function DesktopChrome({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-[calc(100svh-3rem-1px)] flex-col">
      <Header />
      <TabBar />
      <VsNotices />
      <div className="flex min-w-0 flex-1 flex-col">{children}</div>
    </div>
  )
}

function useRemoved() {
  const router = useRouter()
  return () => router.replace("/vms")
}

function Header() {
  const { vm, can } = useVsPage()
  const menu = useGuestMenu()
  const a = useVmActions()
  const onRemoved = useRemoved()
  const groups = menu(vm, { open: false, onRemoved })
  const state = guestState(vm)
  const meta = guestStateMeta[state]
  const power = groups[1] ?? []

  return (
    <div className="flex w-full items-center gap-4 px-6 pt-5 pb-3">
      <GuestTile guest={vm} className="size-12 rounded-2xl" />
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-subheading font-medium">
          {guestName(vm)}
        </h1>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-muted-foreground">
          <span className="flex items-center gap-1.5 text-foreground">
            <span className={cn("size-2 rounded-full", meta.dot)} />
            {state === "paused" ? "Suspended" : meta.label}
            {state === "running" && vm.uptime > 0 && (
              <span className="text-muted-foreground">
                for {formatDuration(vm.uptime)}
              </span>
            )}
          </span>
          <span>
            on <span className="text-foreground">{vm.node}</span> ·{" "}
            {vm.cluster_name}
          </span>
          {vm.pool && (
            <span className="flex items-center gap-1">
              <Folder className="size-3.5" />
              {vm.pool}
            </span>
          )}
          {vm.ips[0] && (
            <span className="font-mono text-caption">{vm.ips[0]}</span>
          )}
          {vm.link && (
            <Link
              href={`/servers/${vm.link.server_id}`}
              className="flex items-center gap-1 hover:text-foreground"
            >
              <Monitor className="size-3.5" />
              {vm.link.server_name}
            </Link>
          )}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        {can("operator") && state === "stopped" && (
          <HeaderIcon
            label="Start"
            render={
              <Button
                variant="outline"
                size="icon"
                onClick={() => a.power(vm, "start")}
              />
            }
          >
            <Play />
          </HeaderIcon>
        )}
        {can("operator") && state !== "stopped" && power.length > 0 && (
          <ItemMenu
            label="Power"
            groups={[power]}
            trigger={
              <Button variant="outline" size="icon" aria-label="Power">
                <Power />
              </Button>
            }
          />
        )}
        {vm.web_url && (
          <HeaderIcon
            label="Open in vSphere Client"
            render={
              <a
                href={vm.web_url}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ variant: "outline", size: "icon" })}
              />
            }
          >
            <ExternalLink />
          </HeaderIcon>
        )}
        {can("engineer") && state === "running" && (
          <HeaderIcon
            label="Open console"
            render={
              <Link
                href={vmHref(vm.cluster_id, vm.vmid, "console")}
                className={buttonVariants({ size: "icon" })}
              />
            }
          >
            <SquareTerminal />
          </HeaderIcon>
        )}
        <ItemMenu
          label="Machine actions"
          groups={groups.filter((_, i) => i !== 1)}
          trigger={
            <Button variant="outline" size="icon" aria-label="Machine actions">
              <Ellipsis />
            </Button>
          }
        />
      </div>
    </div>
  )
}

function TabBar() {
  const { vm, tab, can } = useVsPage()
  return (
    <nav
      aria-label="Machine sections"
      className="sticky top-[calc(3rem+1px)] z-20 border-b border-border bg-background/90 px-4 backdrop-blur-md"
    >
      <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
        {tabsFor(vm, can).map((t) => {
          const m = tabMeta[t]
          return (
            <Link
              key={t}
              href={vmHref(vm.cluster_id, vm.vmid, t)}
              aria-current={t === tab ? "page" : undefined}
              className={tabClass}
            >
              <m.icon />
              {m.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

// What wants attention on the machine, above every tab.
function VsNotices() {
  const { vm } = useVsPage()
  const running = guestState(vm) === "running"
  const notes: Note[] = []
  if (vm.question)
    notes.push({
      key: "question",
      warn: true,
      title: "It's waiting for an answer",
      body: `${vm.question} Answer it in the vSphere Client; the machine stays paused until then.`,
    })
  if (vm.consolidate)
    notes.push({
      key: "consolidate",
      warn: true,
      title: "Its disks need consolidating",
      body: "Snapshot files were left behind. Run Snapshots › Consolidate in the vSphere Client.",
    })
  for (const [i, alarm] of (vm.alarms ?? []).entries())
    notes.push({
      key: `alarm-${i}`,
      warn: true,
      title: "vSphere alarm",
      body: alarm,
    })
  if (running && vm.tools === "not installed")
    notes.push({
      key: "tools",
      title: "VMware Tools isn't installed",
      body: "Without it there's no clean shutdown or restart, and no addresses or disk use from inside the guest.",
    })
  else if (running && vm.tools === "not running")
    notes.push({
      key: "tools",
      title: "VMware Tools isn't running",
      body: "Shut down and Restart need it; use Power off or Reset meanwhile.",
    })
  return <Notices notes={notes} className="mx-4 mt-4 md:mx-6" />
}

// ---- phone

function PhoneChrome({ children }: { children: ReactNode }) {
  const { vm, tab, can } = useVsPage()
  const back = useBack("/vms")
  const [sheetOpen, setSheetOpen] = useOpen("vm-page-sheet")
  const menu = useGuestMenu()
  const onRemoved = useRemoved()
  const state = guestState(vm)

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="flex h-12 items-center gap-1 px-1">
          <div className="flex w-22 shrink-0">
            <button
              type="button"
              aria-label="Back"
              onClick={back}
              className={barButton}
            >
              <ChevronLeft className="size-6 rtl:rotate-180" />
            </button>
          </div>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-body font-medium">{guestName(vm)}</h1>
            <p className="flex items-center justify-center gap-1 truncate text-caption text-muted-foreground">
              <span
                className={cn(
                  "size-1.5 rounded-full",
                  guestStateMeta[state].dot,
                )}
              />
              {guestStateMeta[state].label} · {shortHost(vm.node)}
            </p>
          </div>
          <HelpButton href={guide} label="Virtual machines guide" />
          <button
            type="button"
            aria-label="Machine actions"
            onClick={() => setSheetOpen(true)}
            className={barButton}
          >
            <Ellipsis className="size-5" />
          </button>
        </div>
        <nav
          aria-label="Machine sections"
          className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-2.5"
        >
          {tabsFor(vm, can).map((t) => (
            <Link
              key={t}
              href={vmHref(vm.cluster_id, vm.vmid, t)}
              replace
              aria-current={t === tab ? "page" : undefined}
              ref={t === tab ? scrollIntoView : undefined}
              className={chipClass}
            >
              {tabMeta[t].label}
            </Link>
          ))}
        </nav>
      </header>
      <VsNotices />
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(4rem+env(safe-area-inset-bottom))]">
        {children}
      </div>
      <BottomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={guestName(vm)}
      >
        <SheetItems
          groups={menu(vm, { open: false, onRemoved })}
          onOpenChange={setSheetOpen}
        />
      </BottomSheet>
    </>
  )
}
