"use client"

import { useMutation, useQuery } from "@tanstack/react-query"

import { type ApiError, api } from "@/lib/api"
import type {
  AlertRuleBody,
  Job,
  ServerSetup,
  ServerSetupBody,
} from "@/lib/services"

// Under ["server-setup", id], which a finished setup job refreshes
// (refreshAfterJob), together with the pages it touched.
export const setupKeys = {
  all: (id: string) => ["server-setup", id] as const,
  overview: (id: string) => ["server-setup", id, "overview"] as const,
}

// One SSH round trip that reads everything the wizard decides from.
export function useServerSetup(id: string) {
  return useQuery<ServerSetup, ApiError>({
    queryKey: setupKeys.overview(id),
    queryFn: () => api.quickSetup.getServerSetup(id),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

export function useRunSetup(id: string) {
  return useMutation<Job, ApiError, ServerSetupBody>({
    mutationFn: (body) => api.quickSetup.runServerSetup(id, body),
  })
}

// Alert rules live in Morche, not on the server, so the wizard adds them
// itself, in the server's own workspace.
export function useAddAlertRules(workspaceId: string) {
  return useMutation<unknown, ApiError, AlertRuleBody[]>({
    mutationFn: async (rules) => {
      for (const r of rules)
        await api.alerts.createAlertRule(r, {
          headers: { "X-Workspace-Id": workspaceId },
        })
    },
  })
}
