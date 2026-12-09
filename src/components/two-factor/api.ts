"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { meKey } from "@/components/auth/keys"
import { api } from "@/lib/api"

// Under ["auth"], so every re-check of the session refreshes it too.
export const twoFactorKey = ["auth", "two-factor"] as const

export function useTwoFactor(enabled = true) {
  return useQuery({
    queryKey: twoFactorKey,
    queryFn: () => api.auth.getTwoFactor(),
    enabled,
  })
}

// After any change: the state here and the user's `two_factor` flag.
function useRefresh() {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: twoFactorKey })
    queryClient.invalidateQueries({ queryKey: meKey })
  }
}

// The secret lives only in the component that asked: never cached.
export function useSetupTwoFactor() {
  return useMutation({
    mutationFn: (body: { password: string; code?: string }) =>
      api.auth.setupTwoFactor(body),
    gcTime: 0,
  })
}

// Recovery codes are shown once: the answer stays in the mutation only.
export function useEnableTwoFactor() {
  return useMutation({
    mutationFn: (code: string) => api.auth.enableTwoFactor({ code }),
    gcTime: 0,
  })
}

export function useDisableTwoFactor() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (body: { password: string; code: string }) =>
      api.auth.disableTwoFactor(body),
    onSuccess: refresh,
  })
}

export function useNewRecoveryCodes() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (body: { password: string; code: string }) =>
      api.auth.newRecoveryCodes(body),
    onSuccess: refresh,
    gcTime: 0,
  })
}

export { useRefresh as useRefreshTwoFactor }
