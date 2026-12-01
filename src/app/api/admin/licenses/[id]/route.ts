import { NextResponse } from "next/server";
import { isAuthenticated } from "@/lib/auth";
import { parseIdList, readStore, writeStore } from "@/lib/storage";
import type { LicenseStatus } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = await readStore();
  const idx = store.licenses.findIndex((l) => l.id === id);
  if (idx === -1) {
    return NextResponse.json({ error: "Lisensi tidak ditemukan." }, { status: 404 });
  }

  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = store.licenses[idx];

    if (typeof body.assetName === "string" && body.assetName.trim()) {
      current.assetName = body.assetName.trim();
    }
    if (typeof body.buyerName === "string" && body.buyerName.trim()) {
      current.buyerName = body.buyerName.trim();
    }
    if (typeof body.buyerContact === "string") {
      current.buyerContact = body.buyerContact.trim();
    }
    if (body.allowedUniverseIds !== undefined) {
      current.allowedUniverseIds = parseIdList(body.allowedUniverseIds);
    }
    if (body.allowedPlaceIds !== undefined) {
      current.allowedPlaceIds = parseIdList(body.allowedPlaceIds);
    }
    if (body.allowedCreatorIds !== undefined) {
      current.allowedCreatorIds = parseIdList(body.allowedCreatorIds);
    }
    if (
      body.status === "active" ||
      body.status === "suspended" ||
      body.status === "revoked"
    ) {
      current.status = body.status as LicenseStatus;
    }
    if (body.expiresAt !== undefined) {
      const raw = String(body.expiresAt ?? "").trim();
      current.expiresAt = raw ? new Date(raw).toISOString() : null;
    }
    if (typeof body.notes === "string") {
      current.notes = body.notes.trim();
    }

    store.licenses[idx] = current;
    await writeStore(store);

    return NextResponse.json({ ok: true, license: current });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memperbarui lisensi." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!(await isAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const store = await readStore();
  const before = store.licenses.length;
  store.licenses = store.licenses.filter((l) => l.id !== id);

  if (store.licenses.length === before) {
    return NextResponse.json({ error: "Lisensi tidak ditemukan." }, { status: 404 });
  }

  await writeStore(store);
  return NextResponse.json({ ok: true });
}
