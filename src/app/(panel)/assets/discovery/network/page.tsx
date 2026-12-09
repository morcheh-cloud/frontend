import type { Metadata } from "next"
import { Suspense } from "react"

import { NetworkSetupView } from "../../components/network-setup"

export const metadata: Metadata = { title: "Network discovery" }

// Waits on data loaded in the browser: skip instant-navigation checks.
export const instant = false

export default function Page() {
  return (
    <Suspense>
      <NetworkSetupView />
    </Suspense>
  )
}
