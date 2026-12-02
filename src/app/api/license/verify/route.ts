import { NextResponse } from "next/server";
import { getRobloxGroupOwner } from "@/lib/roblox";
import { generateId, readStore, writeStore } from "@/lib/storage";
import type { AssetLicense } from "@/lib/types";

function matchesAssetCode(lic: AssetLicense, requestedCode: string): boolean {
  if (!requestedCode) return true;
  const licCode = (lic.assetCode || "all").trim().toLowerCase();
  if (licCode === "all" || licCode === "*") return true;
  return licCode === requestedCode.trim().toLowerCase();
}

function checkLicenseConstraints(
  lic: AssetLicense,
  params: {
    universeId: string;
    placeId: string;
    creatorId: string;
    isGroup: boolean;
    ownerUserId: string | null;
  }
): { ok: boolean; reason: string } {
  if (lic.status !== "active") {
    return {
      ok: false,
      reason:
        lic.status === "revoked"
          ? "Lisensi telah dicabut (revoked)."
          : "Lisensi sedang ditangguhkan (suspended).",
    };
  }

  if (lic.expiresAt && new Date(lic.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: "Masa berlaku lisensi sudah habis (expired)." };
  }

  // Cek pemilik akun Roblox (termasuk Community/Group milik sendiri)
  if (lic.robloxUserId) {
    const directCreatorAllowed =
      params.creatorId && lic.allowedCreatorIds.includes(params.creatorId);
    const allowComm = lic.allowOwnedCommunities !== false;

    if (params.isGroup) {
      const ownedByBuyer =
        allowComm &&
        Boolean(params.ownerUserId) &&
        params.ownerUserId === lic.robloxUserId;
      if (!ownedByBuyer && !directCreatorAllowed) {
        return {
          ok: false,
          reason: allowComm
            ? `Community ini bukan milik akun berlisensi (Owner ID: ${params.ownerUserId || "tidak diketahui"}).`
            : "Lisensi ini tidak mengizinkan map Community/Group.",
        };
      }
    } else {
      const ownedByBuyer =
        Boolean(params.ownerUserId) && params.ownerUserId === lic.robloxUserId;
      if (!ownedByBuyer && !directCreatorAllowed) {
        return {
          ok: false,
          reason: `Akun Roblox (${params.ownerUserId || "kosong"}) tidak cocok dengan pemilik lisensi.`,
        };
      }
    }
  } else if (
    lic.allowedCreatorIds.length > 0 &&
    (!params.creatorId || !lic.allowedCreatorIds.includes(params.creatorId))
  ) {
    return {
      ok: false,
      reason: `Creator/Group ID (${params.creatorId || "kosong"}) tidak terdaftar.`,
    };
  }

  // Filter tambahan opsional (kosong = semua map diizinkan!)
  if (
    lic.allowedUniverseIds.length > 0 &&
    (!params.universeId || !lic.allowedUniverseIds.includes(params.universeId))
  ) {
    return {
      ok: false,
      reason: `Universe ID (${params.universeId || "kosong"}) tidak terdaftar pada lisensi ini.`,
    };
  }

  if (
    lic.allowedPlaceIds.length > 0 &&
    (!params.placeId || !lic.allowedPlaceIds.includes(params.placeId))
  ) {
    return {
      ok: false,
      reason: `Place ID (${params.placeId || "kosong"}) tidak terdaftar pada lisensi ini.`,
    };
  }

  return { ok: true, reason: "Valid" };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const licenseKey = String(body.licenseKey ?? "").trim().toUpperCase();
    const assetCode = String(body.assetCode ?? "").trim().toLowerCase();
    const placeId = String(body.placeId ?? "").trim();
    const universeId = String(body.universeId ?? "").trim();
    const creatorId = String(body.creatorId ?? "").trim();
    const creatorTypeRaw = String(body.creatorType ?? "User").trim();
    const isGroup = creatorTypeRaw.toLowerCase() === "group";
    const creatorType = isGroup ? "Group" : "User";
    const jobId = String(body.jobId ?? "").trim();

    if (!licenseKey && !creatorId && !universeId && !placeId) {
      return NextResponse.json(
        {
          valid: false,
          reason:
            "Data identifikasi kosong. Kirim creatorId/creatorType atau universeId.",
        },
        { status: 400 }
      );
    }

    // Jika map berada di bawah Community/Group, otomatis cari pemilik (Owner) Group tersebut via Roblox API!
    let ownerUserId: string | null = isGroup ? null : creatorId || null;
    let groupName: string | null = null;
    let groupError: string | undefined;

    if (isGroup && creatorId) {
      const groupInfo = await getRobloxGroupOwner(creatorId);
      ownerUserId = groupInfo.ownerUserId;
      groupName = groupInfo.groupName;
      groupError = groupInfo.error;
    }

    const store = await readStore();

    const recordLog = async (
      valid: boolean,
      reason: string,
      assetName: string,
      keyLabel: string
    ) => {
      store.logs.unshift({
        id: generateId("log"),
        licenseKey: keyLabel,
        assetName,
        valid,
        reason,
        placeId,
        universeId,
        creatorId,
        creatorType,
        ownerUserId: ownerUserId || "",
        groupName: groupName || "",
        timestamp: new Date().toISOString(),
      });
      await writeStore(store);
    };

    const approve = async (idx: number, note: string) => {
      const lic = store.licenses[idx];
      lic.lastVerifiedAt = new Date().toISOString();
      lic.verifyCount = (lic.verifyCount || 0) + 1;
      lic.lastGameInfo = {
        placeId,
        universeId,
        creatorId,
        creatorType,
        ownerUserId: ownerUserId || undefined,
        groupName: groupName || undefined,
        jobId,
      };
      store.licenses[idx] = lic;

      const label = lic.robloxUsername
        ? `@${lic.robloxUsername} (${lic.robloxUserId})`
        : lic.robloxUserId
        ? `UID:${lic.robloxUserId}`
        : lic.licenseKey;

      await recordLog(true, note, lic.assetName, label);

      return NextResponse.json({
        valid: true,
        reason: note,
        assetName: lic.assetName,
        assetCode: lic.assetCode || "all",
        buyerName: lic.buyerName,
        robloxUserId: lic.robloxUserId || null,
        ownerUserId,
        groupName,
        expiresAt: lic.expiresAt,
        serverTime: new Date().toISOString(),
      });
    };

    // MODE 1: Jika script mengirim licenseKey eksplisit
    if (licenseKey) {
      const idx = store.licenses.findIndex(
        (l) => l.licenseKey.toUpperCase() === licenseKey
      );
      if (idx === -1) {
        await recordLog(false, "License key tidak ditemukan", assetCode || "Unknown", licenseKey);
        return NextResponse.json(
          { valid: false, reason: "License key tidak ditemukan." },
          { status: 404 }
        );
      }

      const lic = store.licenses[idx];
      const check = checkLicenseConstraints(lic, {
        universeId,
        placeId,
        creatorId,
        isGroup,
        ownerUserId,
      });

      if (!check.ok) {
        await recordLog(false, check.reason, lic.assetName, licenseKey);
        return NextResponse.json({ valid: false, reason: check.reason }, { status: 403 });
      }

      const note = isGroup && groupName
        ? `Valid via Key (Community '${groupName}', Owner ${ownerUserId})`
        : "Valid via License Key";
      return approve(idx, note);
    }

    // MODE 2 (UTAMA — TANPA KEY): Cek berdasarkan Akun Roblox + Community milik sendiri (atau Universe ID)
    let rejectionReason = "";
    let rejectionAsset = assetCode || "Unknown";

    for (let i = 0; i < store.licenses.length; i++) {
      const lic = store.licenses[i];
      if (!matchesAssetCode(lic, assetCode)) continue;

      const matchesByAccount =
        Boolean(lic.robloxUserId) &&
        Boolean(ownerUserId) &&
        lic.robloxUserId === ownerUserId;
      const matchesByCreatorId =
        Boolean(creatorId) && lic.allowedCreatorIds.includes(creatorId);
      const matchesByUniverseOnly =
        !lic.robloxUserId &&
        Boolean(universeId) &&
        lic.allowedUniverseIds.includes(universeId);
      const matchesByPlaceOnly =
        !lic.robloxUserId &&
        Boolean(placeId) &&
        lic.allowedPlaceIds.includes(placeId);

      if (
        !matchesByAccount &&
        !matchesByCreatorId &&
        !matchesByUniverseOnly &&
        !matchesByPlaceOnly
      ) {
        continue;
      }

      const check = checkLicenseConstraints(lic, {
        universeId,
        placeId,
        creatorId,
        isGroup,
        ownerUserId,
      });

      if (check.ok) {
        const note =
          isGroup && groupName
            ? `Valid — Community '${groupName}' milik akun ID ${ownerUserId}`
            : matchesByAccount
            ? `Valid — Akun Roblox ID ${ownerUserId}`
            : `Valid — Universe/Map terdaftar (${universeId || placeId})`;
        return approve(i, note);
      }

      // Simpan alasan penolakan yang paling spesifik (misal revoked / expired)
      rejectionReason = check.reason;
      rejectionAsset = lic.assetName;
    }

    const fallbackReason =
      rejectionReason ||
      (isGroup && !ownerUserId
        ? `Gagal verifikasi pemilik Community ${creatorId}${groupError ? ` (${groupError})` : ""}.`
        : isGroup
        ? `Pemilik Community '${groupName || creatorId}' (User ID: ${ownerUserId}) tidak memiliki lisensi${assetCode ? ` untuk '${assetCode}'` : ""}.`
        : `Akun Roblox ID ${ownerUserId || creatorId || "kosong"} tidak memiliki lisensi${assetCode ? ` untuk '${assetCode}'` : ""}.`);

    const logSubject = isGroup
      ? `Group:${creatorId} (Owner:${ownerUserId || "?"})`
      : `UID:${ownerUserId || creatorId || "?"}`;

    await recordLog(false, fallbackReason, rejectionAsset, logSubject);

    return NextResponse.json(
      {
        valid: false,
        reason: fallbackReason,
        ownerUserId,
        groupName,
      },
      { status: 403 }
    );
  } catch {
    return NextResponse.json(
      { valid: false, reason: "Payload JSON tidak valid." },
      { status: 400 }
    );
  }
}
