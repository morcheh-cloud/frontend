import { Suspense } from "react"

import { SetupView } from "./components/setup-view"

// Waits on the server loaded in the browser: skip instant-navigation checks.
export const instant = false

export default function SetupPage() {
  return (
    <Suspense>
      <SetupView />
    </Suspense>
  )
}
