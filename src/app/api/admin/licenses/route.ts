import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { resolveRobloxUser } from "@/lib/roblox";
import {
  generateId,
  generateLicenseKey,
  parseIdList,
  readStore,
  writeStore,
} from "@/lib/storage";
import type { AssetLicense } from "@/lib/types";

function slugifyAssetCode(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "asset"
  );
}

export async function GET() {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const store = await readStore();
  return NextResponse.json({ licenses: store.licenses });
}

export async function POST(request: Request) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const assetName = String(body.assetName ?? "").trim();
    let buyerName = String(body.buyerName ?? "").trim();
    let robloxUserId = String(body.robloxUserId ?? "").trim();
    let robloxUsername = String(body.robloxUsername ?? "").trim();
    const allowedUniverseIds = parseIdList(body.allowedUniverseIds);
    const allowedPlaceIds = parseIdList(body.allowedPlaceIds);
    const allowedCreatorIds = parseIdList(body.allowedCreatorIds);

    if (!assetName) {
      return NextResponse.json(
        { error: "Nama asset wajib diisi." },
        { status: 400 }
      );
    }

    // Jika admin memasukkan username atau userId, coba lengkapi otomatis dari Roblox API
    if (robloxUserId && !/^\d+$/.test(robloxUserId)) {
      const resolved = await resolveRobloxUser(robloxUserId);
      if (!resolved) {
        return NextResponse.json(
          { error: `Akun Roblox "${robloxUserId}" tidak ditemukan.` },
          { status: 404 }
        );
      }
      robloxUserId = resolved.userId;
      robloxUsername = resolved.username;
      if (!buyerName) buyerName = resolved.displayName || resolved.username;
    } else if (robloxUserId && !robloxUsername) {
      const resolved = await resolveRobloxUser(robloxUserId);
      if (resolved) {
        robloxUsername = resolved.username;
        if (!buyerName) buyerName = resolved.displayName || resolved.username;
      }
    }

    if (!robloxUserId && allowedUniverseIds.length === 0 && allowedPlaceIds.length === 0) {
      return NextResponse.json(
        {
          error:
            "Isi minimal Roblox User ID / Username pembeli (atau Universe ID jika hanya kunci per map).",
        },
        { status: 400 }
      );
    }

    if (!buyerName) {
      buyerName = robloxUsername || `User ${robloxUserId}` || "Pembeli";
    }

    const store = await readStore();
    const customKey = String(body.licenseKey ?? "").trim().toUpperCase();
    const licenseKey = customKey || generateLicenseKey();

    if (store.licenses.some((l) => l.licenseKey.toUpperCase() === licenseKey)) {
      return NextResponse.json(
        { error: "License key sudah digunakan." },
        { status: 409 }
      );
    }

    const assetCodeRaw = String(body.assetCode ?? "").trim();
    const assetCode = assetCodeRaw
      ? assetCodeRaw.toLowerCase() === "*"
        ? "all"
        : assetCodeRaw.toLowerCase()
      : slugifyAssetCode(assetName);

    const expiresAtRaw = String(body.expiresAt ?? "").trim();
    const expiresAt = expiresAtRaw ? new Date(expiresAtRaw).toISOString() : null;

    const license: AssetLicense = {
      id: generateId("lic"),
      licenseKey,
      assetCode,
      assetName,
      buyerName,
      buyerContact: String(body.buyerContact ?? "").trim(),
      robloxUserId,
      robloxUsername,
      allowOwnedCommunities: body.allowOwnedCommunities !== false,
      allowedUniverseIds,
      allowedPlaceIds,
      allowedCreatorIds,
      status: "active",
      expiresAt,
      createdAt: new Date().toISOString(),
      lastVerifiedAt: null,
      verifyCount: 0,
      lastGameInfo: null,
      notes: String(body.notes ?? "").trim(),
    };

    store.licenses.unshift(license);
    await writeStore(store);

    return NextResponse.json({ ok: true, license }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal membuat lisensi." },
      { status: 400 }
    );
  }
}
