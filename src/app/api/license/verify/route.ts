import { NextResponse } from "next/server";
import { generateId, readStore, writeStore } from "@/lib/storage";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const licenseKey = String(body.licenseKey ?? "").trim().toUpperCase();
    const placeId = String(body.placeId ?? "").trim();
    const universeId = String(body.universeId ?? "").trim();
    const creatorId = String(body.creatorId ?? "").trim();
    const jobId = String(body.jobId ?? "").trim();

    if (!licenseKey) {
      return NextResponse.json(
        { valid: false, reason: "License key tidak disertakan." },
        { status: 400 }
      );
    }

    const store = await readStore();
    const idx = store.licenses.findIndex(
      (l) => l.licenseKey.toUpperCase() === licenseKey
    );

    const recordLog = async (
      valid: boolean,
      reason: string,
      assetName: string
    ) => {
      store.logs.unshift({
        id: generateId("log"),
        licenseKey,
        assetName,
        valid,
        reason,
        placeId,
        universeId,
        creatorId,
        timestamp: new Date().toISOString(),
      });
      await writeStore(store);
    };

    if (idx === -1) {
      await recordLog(false, "License key tidak ditemukan", "Unknown");
      return NextResponse.json(
        { valid: false, reason: "License key tidak ditemukan." },
        { status: 404 }
      );
    }

    const lic = store.licenses[idx];

    if (lic.status !== "active") {
      const reason =
        lic.status === "revoked"
          ? "Lisensi telah dicabut (revoked)."
          : "Lisensi sedang ditangguhkan (suspended).";
      await recordLog(false, reason, lic.assetName);
      return NextResponse.json({ valid: false, reason }, { status: 403 });
    }

    if (lic.expiresAt && new Date(lic.expiresAt).getTime() < Date.now()) {
      const reason = "Masa berlaku lisensi sudah habis (expired).";
      await recordLog(false, reason, lic.assetName);
      return NextResponse.json({ valid: false, reason }, { status: 403 });
    }

    if (
      lic.allowedUniverseIds.length > 0 &&
      (!universeId || !lic.allowedUniverseIds.includes(universeId))
    ) {
      const reason = `Universe ID (${universeId || "kosong"}) tidak terdaftar pada lisensi ini.`;
      await recordLog(false, reason, lic.assetName);
      return NextResponse.json({ valid: false, reason }, { status: 403 });
    }

    if (
      lic.allowedPlaceIds.length > 0 &&
      (!placeId || !lic.allowedPlaceIds.includes(placeId))
    ) {
      const reason = `Place ID (${placeId || "kosong"}) tidak terdaftar pada lisensi ini.`;
      await recordLog(false, reason, lic.assetName);
      return NextResponse.json({ valid: false, reason }, { status: 403 });
    }

    if (
      lic.allowedCreatorIds.length > 0 &&
      (!creatorId || !lic.allowedCreatorIds.includes(creatorId))
    ) {
      const reason = `Creator/Group ID (${creatorId || "kosong"}) tidak terdaftar pada lisensi ini.`;
      await recordLog(false, reason, lic.assetName);
      return NextResponse.json({ valid: false, reason }, { status: 403 });
    }

    lic.lastVerifiedAt = new Date().toISOString();
    lic.verifyCount = (lic.verifyCount || 0) + 1;
    lic.lastGameInfo = { placeId, universeId, creatorId, jobId };
    store.licenses[idx] = lic;

    await recordLog(true, "Valid", lic.assetName);

    return NextResponse.json({
      valid: true,
      reason: "Lisensi valid",
      assetName: lic.assetName,
      buyerName: lic.buyerName,
      expiresAt: lic.expiresAt,
      serverTime: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json(
      { valid: false, reason: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }
}
