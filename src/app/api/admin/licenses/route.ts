import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import {
  generateId,
  generateLicenseKey,
  parseIdList,
  readStore,
  writeStore,
} from "@/lib/storage";
import type { AssetLicense } from "@/lib/types";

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
    const buyerName = String(body.buyerName ?? "").trim();

    if (!assetName || !buyerName) {
      return NextResponse.json(
        { error: "Nama asset dan nama pembeli wajib diisi." },
        { status: 400 }
      );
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

    const expiresAtRaw = String(body.expiresAt ?? "").trim();
    const expiresAt = expiresAtRaw ? new Date(expiresAtRaw).toISOString() : null;

    const license: AssetLicense = {
      id: generateId("lic"),
      licenseKey,
      assetName,
      buyerName,
      buyerContact: String(body.buyerContact ?? "").trim(),
      allowedUniverseIds: parseIdList(body.allowedUniverseIds),
      allowedPlaceIds: parseIdList(body.allowedPlaceIds),
      allowedCreatorIds: parseIdList(body.allowedCreatorIds),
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
