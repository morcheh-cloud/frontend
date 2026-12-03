"use client"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"

import usePersistedQuery from "@/hooks/usePersistedQuery"
import { api } from "@/lib/api"

const key = ["network-map"] as const

// The backend keeps the last scan: opening the page shows it at once (or runs
// the first one). A new scan only happens when the user asks (useRescan).
// A scan reads every server (seconds), so the last map is kept in IndexedDB:
// the page opens at once with it while the backend's copy is fetched.
export function useNetworkMap() {
  return usePersistedQuery({
    queryKey: key,
    ttl: 7 * 24 * 60 * 60 * 1000,
    queryFn: () => api.network.getNetworkMap(),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: false,
  })
}

export function useRescan() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: () => api.network.getNetworkMap({ refresh: true }),
    onSuccess: (map) => client.setQueryData(key, map),
    onError: (err) => toast.error(err.message),
  })
}
