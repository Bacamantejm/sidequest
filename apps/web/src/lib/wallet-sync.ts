import { TREAT_SHOP_MAP, type ShopItemId } from "@sidequest/shared";
import type { DemoUser } from "@/lib/demo-auth";
import { getDemoWalletSnapshot, type WalletSnapshot } from "@/lib/demo-wallet";
import { getSupabaseServiceConfig, sbRest } from "@/lib/supabase/service-rest";

export interface PersistedWalletMeta {
  ownedItems: ShopItemId[];
  equippedFrame: ShopItemId | null;
  streakFreezes: number;
}

function isShopItemId(val: unknown): val is ShopItemId {
  return typeof val === "string" && val in TREAT_SHOP_MAP;
}

function parseWalletMeta(meta?: Record<string, unknown> | null): PersistedWalletMeta | null {
  if (!meta) return null;
  const rawOwned = Array.isArray(meta.owned_items) ? meta.owned_items.filter(isShopItemId) : [];
  const rawEquipped = isShopItemId(meta.equipped_frame) ? meta.equipped_frame : null;
  const rawFreezes =
    typeof meta.streak_freezes === "number" && Number.isFinite(meta.streak_freezes)
      ? Math.max(0, Math.min(2, Math.floor(meta.streak_freezes)))
      : 0;
  return {
    ownedItems: rawOwned,
    equippedFrame: rawEquipped,
    streakFreezes: rawFreezes,
  };
}

export async function readSupabaseWalletMeta(userId: string): Promise<PersistedWalletMeta | null> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg || !userId) return null;

  try {
    const res = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user_metadata?: Record<string, unknown> };
    return parseWalletMeta(data.user_metadata);
  } catch {
    return null;
  }
}

export async function syncSupabaseWalletState(
  userId: string,
  state: {
    creditsBalance?: number;
    ownedItems?: ShopItemId[];
    equippedFrame?: ShopItemId | null;
    streakFreezes?: number;
  },
): Promise<void> {
  const cfg = getSupabaseServiceConfig();
  if (!cfg || !userId) return;

  if (typeof state.creditsBalance === "number" && Number.isFinite(state.creditsBalance)) {
    await sbRest(cfg, `profiles?id=eq.${encodeURIComponent(userId)}`, {
      method: "PATCH",
      body: {
        credits_balance: Math.max(0, Math.floor(state.creditsBalance)),
        updated_at: new Date().toISOString(),
      },
    });
  }

  if (
    state.ownedItems === undefined &&
    state.equippedFrame === undefined &&
    state.streakFreezes === undefined
  ) {
    return;
  }

  try {
    const res = await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
      },
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = (await res.json()) as { user_metadata?: Record<string, unknown> };
    const existingMeta = data.user_metadata ?? {};
    const nextMeta: Record<string, unknown> = { ...existingMeta };
    if (state.ownedItems !== undefined) nextMeta.owned_items = state.ownedItems;
    if (state.equippedFrame !== undefined) nextMeta.equipped_frame = state.equippedFrame;
    if (state.streakFreezes !== undefined) nextMeta.streak_freezes = state.streakFreezes;

    await fetch(`${cfg.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
      method: "PUT",
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ user_metadata: nextMeta }),
    });
  } catch {
    // non-fatal metadata sync failure
  }
}

export async function getWalletSnapshotAsync(user: DemoUser): Promise<WalletSnapshot> {
  const local = getDemoWalletSnapshot(user);
  const remoteMeta = await readSupabaseWalletMeta(user.id);
  if (!remoteMeta) return local;

  const mergedOwned = Array.from(new Set([...remoteMeta.ownedItems, ...local.ownedItems]));
  const equippedFrame =
    remoteMeta.equippedFrame !== null ? remoteMeta.equippedFrame : local.equippedFrame;
  const streakFreezes = Math.max(remoteMeta.streakFreezes, local.streakFreezes);

  return {
    ...local,
    ownedItems: mergedOwned,
    equippedFrame,
    streakFreezes,
  };
}
