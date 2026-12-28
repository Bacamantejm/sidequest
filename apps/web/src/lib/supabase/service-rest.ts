import { isSupabaseConfigured } from "@/lib/supabase/client";

export interface SupabaseServiceConfig {
  url: string;
  serviceKey: string;
}

export function getSupabaseServiceConfig(): SupabaseServiceConfig | null {
  if (!isSupabaseConfigured()) return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || url.includes("your-project-ref")) return null;
  return { url, serviceKey };
}

export async function sbRest<T>(
  cfg: SupabaseServiceConfig,
  pathAndQuery: string,
  init: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    prefer?: string;
  } = {},
): Promise<{ ok: boolean; data: T | null }> {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${pathAndQuery}`, {
      method: init.method ?? "GET",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        "Content-Type": "application/json",
        ...(init.prefer ? { Prefer: init.prefer } : {}),
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, data: null };
    const text = await res.text();
    if (!text) return { ok: true, data: null };
    return { ok: true, data: JSON.parse(text) as T };
  } catch {
    return { ok: false, data: null };
  }
}

export async function sbRpc<T>(
  cfg: SupabaseServiceConfig,
  fnName: string,
  args: Record<string, unknown>,
): Promise<{ ok: boolean; data: T | null; errorText?: string }> {
  try {
    const res = await fetch(`${cfg.url}/rest/v1/rpc/${fnName}`, {
      method: "POST",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(args),
      cache: "no-store",
    });
    const text = await res.text();
    if (!res.ok) return { ok: false, data: null, errorText: text };
    if (!text) return { ok: true, data: null };
    return { ok: true, data: JSON.parse(text) as T };
  } catch {
    return { ok: false, data: null, errorText: "Network error calling RPC." };
  }
}
