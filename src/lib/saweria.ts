import crypto from "crypto";
import type { DonationEvent, SaweriaBridge } from "./types";

export interface SaweriaPayload {
  version?: string;
  created_at?: string;
  id?: string;
  type?: string;
  amount_raw?: number | string;
  amount?: number | string;
  cut?: number | string;
  donator_name?: string;
  donator_email?: string;
  message?: string;
}

/**
 * Verifies Saweria-Callback-Signature HMAC-SHA256 header using Stream Key.
 * Saweria computes HMAC-SHA256 hex digest over:
 * `${version}${id}${amount_raw}${donator_name}${donator_email}`
 * We also check raw body HMAC as fallback for custom webhook forwarders.
 */
export function verifySaweriaSignature(
  streamKey: string,
  signatureHeader: string | null,
  payload: SaweriaPayload,
  rawBody: string
): boolean {
  if (!streamKey) return true;
  if (!signatureHeader) return false;

  const provided = signatureHeader.trim().toLowerCase();

  const candidates = [
    `${payload.version ?? ""}${payload.id ?? ""}${payload.amount_raw ?? ""}${payload.donator_name ?? ""}${payload.donator_email ?? ""}`,
    rawBody,
  ];

  for (const data of candidates) {
    const digest = crypto
      .createHmac("sha256", streamKey)
      .update(data)
      .digest("hex")
      .toLowerCase();

    const a = Buffer.from(provided);
    const b = Buffer.from(digest);
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  return false;
}

/**
 * Publishes a donation event to all live servers of a Roblox Experience
 * using Roblox Open Cloud MessagingService API.
 */
export async function publishToRobloxOpenCloud(
  bridge: SaweriaBridge,
  donation: DonationEvent
): Promise<{ status: "sent" | "failed" | "skipped"; error: string | null }> {
  if (bridge.deliveryMode === "polling") {
    return { status: "skipped", error: null };
  }

  if (!bridge.robloxUniverseId || !bridge.robloxApiKey) {
    if (bridge.deliveryMode === "both") {
      return {
        status: "skipped",
        error: "Universe ID / Open Cloud API Key belum diisi (hanya mode Polling aktif)",
      };
    }
    return {
      status: "failed",
      error: "Universe ID atau Roblox Open Cloud API Key belum diatur",
    };
  }

  const topic = (bridge.messagingTopic || "SaweriaDonation").trim();
  const url = `https://apis.roblox.com/messaging-service/v1/universes/${encodeURIComponent(
    bridge.robloxUniverseId.trim()
  )}/topics/${encodeURIComponent(topic)}`;

  // Roblox MessagingService payload limit is 1024 bytes.
  const trimmedMessage = donation.message.slice(0, 260);
  const trimmedName = donation.donatorName.slice(0, 80);

  const messagePayload = JSON.stringify({
    id: donation.id,
    donator_name: trimmedName,
    amount: donation.amount,
    message: trimmedMessage,
    created_at: donation.createdAt,
    is_test: donation.isTest,
  });

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "x-api-key": bridge.robloxApiKey.trim(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ message: messagePayload }),
      cache: "no-store",
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        status: "failed",
        error: `HTTP ${res.status}: ${errText.slice(0, 180) || res.statusText}`,
      };
    }

    return { status: "sent", error: null };
  } catch (err) {
    return {
      status: "failed",
      error: err instanceof Error ? err.message : "Network error ke Roblox Open Cloud",
    };
  }
}
