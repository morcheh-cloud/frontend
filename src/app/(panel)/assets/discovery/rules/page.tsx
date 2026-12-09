import type { Metadata } from "next"
import { Suspense } from "react"

import { DiscoveryRulesView } from "../../components/discovery-rules"

export const metadata: Metadata = { title: "Discovery rules" }

// Waits on data loaded in the browser: skip instant-navigation checks.
export const instant = false

export default function Page() {
  return (
    <Suspense>
      <DiscoveryRulesView />
    </Suspense>
  )
}
