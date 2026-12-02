interface CachedGroupOwner {
  ownerUserId: string | null;
  groupName: string | null;
  expiresAt: number;
}

const groupOwnerCache = new Map<string, CachedGroupOwner>();
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 menit

/**
 * Mengambil User ID pemilik (Owner) dari sebuah Roblox Community/Group
 * menggunakan Roblox Public Groups API (gratis, tanpa API key).
 */
export async function getRobloxGroupOwner(groupId: string): Promise<{
  ownerUserId: string | null;
  groupName: string | null;
  error?: string;
}> {
  const cleanId = String(groupId || "").trim();
  if (!/^\d+$/.test(cleanId)) {
    return { ownerUserId: null, groupName: null, error: "Group ID tidak valid" };
  }

  const cached = groupOwnerCache.get(cleanId);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      ownerUserId: cached.ownerUserId,
      groupName: cached.groupName,
    };
  }

  try {
    const res = await fetch(
      `https://groups.roblox.com/v1/groups/${encodeURIComponent(cleanId)}`,
      {
        headers: { Accept: "application/json" },
        cache: "no-store",
      }
    );

    if (!res.ok) {
      return {
        ownerUserId: null,
        groupName: null,
        error: `Roblox Groups API HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as {
      id?: number;
      name?: string;
      owner?: { userId?: number; username?: string } | null;
    };

    const ownerUserId =
      data.owner && data.owner.userId ? String(data.owner.userId) : null;
    const groupName = data.name ? String(data.name) : null;

    groupOwnerCache.set(cleanId, {
      ownerUserId,
      groupName,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return { ownerUserId, groupName };
  } catch (err) {
    return {
      ownerUserId: null,
      groupName: null,
      error:
        err instanceof Error
          ? err.message
          : "Gagal menghubungi Roblox Groups API",
    };
  }
}

/**
 * Mencari info akun Roblox berdasarkan User ID atau Username.
 */
export async function resolveRobloxUser(query: string): Promise<{
  userId: string;
  username: string;
  displayName: string;
} | null> {
  const clean = query.trim().replace(/^@/, "");
  if (!clean) return null;

  try {
    if (/^\d+$/.test(clean)) {
      const res = await fetch(
        `https://users.roblox.com/v1/users/${encodeURIComponent(clean)}`,
        {
          headers: { Accept: "application/json" },
          cache: "no-store",
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        id?: number;
        name?: string;
        displayName?: string;
      };
      if (!data.id || !data.name) return null;
      return {
        userId: String(data.id),
        username: data.name,
        displayName: data.displayName || data.name,
      };
    }

    const res = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        usernames: [clean],
        excludeBannedUsers: false,
      }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      data?: Array<{ id?: number; name?: string; displayName?: string }>;
    };
    const first = json.data?.[0];
    if (!first || !first.id || !first.name) return null;
    return {
      userId: String(first.id),
      username: first.name,
      displayName: first.displayName || first.name,
    };
  } catch {
    return null;
  }
}
