"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { ClientListItem } from "@/types";

const STORAGE_KEY = "seo_platform_active_client_id";

type ClientContextValue = {
  clients: ClientListItem[];
  loading: boolean;
  error: string | null;
  refreshClients: () => Promise<void>;
  activeClientId: string | null;
  setActiveClientId: (id: string | null) => void;
  activeClient: ClientListItem | null;
};

const ClientContext = createContext<ClientContextValue | null>(null);

export function ClientProvider({ children }: { children: ReactNode }) {
  const [clients, setClients] = useState<ClientListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeClientId, setActiveClientIdState] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);

  const refreshClients = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/clients", { credentials: "include" });
      if (!res.ok) {
        const j = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(j.error ?? "Failed to load clients");
      }
      const list = (await res.json()) as ClientListItem[];
      setClients(list);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load clients");
      setClients([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshClients();
  }, [refreshClients]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        setActiveClientIdState(saved);
      }
    } catch {
      /* ignore */
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady || loading) return;
    const ids = new Set(clients.map((c) => c.id));
    if (activeClientId && !ids.has(activeClientId)) {
      setActiveClientIdState(null);
      try {
        localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
  }, [storageReady, loading, clients, activeClientId]);

  const setActiveClientId = useCallback((id: string | null) => {
    setActiveClientIdState(id);
    try {
      if (id) {
        localStorage.setItem(STORAGE_KEY, id);
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const activeClient = useMemo(
    () => clients.find((c) => c.id === activeClientId) ?? null,
    [clients, activeClientId],
  );

  const value = useMemo<ClientContextValue>(
    () => ({
      clients,
      loading,
      error,
      refreshClients,
      activeClientId,
      setActiveClientId,
      activeClient,
    }),
    [clients, loading, error, refreshClients, activeClientId, setActiveClientId, activeClient],
  );

  return <ClientContext.Provider value={value}>{children}</ClientContext.Provider>;
}

export function useClientContext(): ClientContextValue {
  const ctx = useContext(ClientContext);
  if (!ctx) {
    throw new Error("useClientContext must be used within ClientProvider");
  }
  return ctx;
}
