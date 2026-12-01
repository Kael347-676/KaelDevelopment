import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import type {
  AssetLicense,
  DonationEvent,
  LicenseVerifyLog,
  SaweriaBridge,
  StorageInfo,
  StoreData,
} from "./types";

const REDIS_KEY = "bloxbridge:store:v1";

function getRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || "";
  if (url && token) {
    return { url: url.replace(/\/$/, ""), token };
  }
  return null;
}

export function getStorageInfo(): StorageInfo {
  if (getRedisCredentials()) {
    return {
      mode: "upstash",
      persistent: true,
      label: "Upstash Redis (Permanen)",
    };
  }
  if (process.env.VERCEL) {
    return {
      mode: "vercel-tmp",
      persistent: false,
      label: "Vercel /tmp (Sementara — sambungkan Upstash Redis)",
    };
  }
  return {
    mode: "local-file",
    persistent: true,
    label: "JSON Lokal (data/store.json)",
  };
}

function getLocalFilePath(): string {
  if (process.env.VERCEL) {
    return path.join("/tmp", "bloxbridge-store.json");
  }
  return path.join(process.cwd(), "data", "store.json");
}

function emptyStore(): StoreData {
  return {
    licenses: [],
    bridges: [],
    donations: [],
    logs: [],
  };
}

async function readFromRedis(url: string, token: string): Promise<StoreData> {
  const res = await fetch(`${url}/get/${encodeURIComponent(REDIS_KEY)}`, {
    headers: { Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis GET failed: ${res.status}`);
  }
  const json = (await res.json()) as { result: string | null };
  if (!json.result) return emptyStore();
  try {
    const parsed = JSON.parse(json.result) as Partial<StoreData>;
    return {
      licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
      bridges: Array.isArray(parsed.bridges) ? parsed.bridges : [],
      donations: Array.isArray(parsed.donations) ? parsed.donations : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return emptyStore();
  }
}

async function writeToRedis(
  url: string,
  token: string,
  data: StoreData
): Promise<void> {
  const res = await fetch(`${url}/set/${encodeURIComponent(REDIS_KEY)}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(data),
    cache: "no-store",
  });
  if (!res.ok) {
    throw new Error(`Redis SET failed: ${res.status}`);
  }
}

async function readFromLocalFile(): Promise<StoreData> {
  const filePath = getLocalFilePath();
  try {
    const raw = await fs.readFile(filePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreData>;
    return {
      licenses: Array.isArray(parsed.licenses) ? parsed.licenses : [],
      bridges: Array.isArray(parsed.bridges) ? parsed.bridges : [],
      donations: Array.isArray(parsed.donations) ? parsed.donations : [],
      logs: Array.isArray(parsed.logs) ? parsed.logs : [],
    };
  } catch {
    return emptyStore();
  }
}

async function writeToLocalFile(data: StoreData): Promise<void> {
  const filePath = getLocalFilePath();
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2), "utf8");
}

export async function readStore(): Promise<StoreData> {
  const redis = getRedisCredentials();
  if (redis) {
    return readFromRedis(redis.url, redis.token);
  }
  return readFromLocalFile();
}

export async function writeStore(data: StoreData): Promise<void> {
  // Keep donations & logs bounded so storage stays fast and lean
  const trimmed: StoreData = {
    licenses: data.licenses,
    bridges: data.bridges,
    donations: data.donations.slice(0, 300),
    logs: data.logs.slice(0, 300),
  };
  const redis = getRedisCredentials();
  if (redis) {
    await writeToRedis(redis.url, redis.token, trimmed);
    return;
  }
  await writeToLocalFile(trimmed);
}

export function generateLicenseKey(): string {
  const part = () => crypto.randomBytes(2).toString("hex").toUpperCase();
  return `BLX-${part()}-${part()}-${part()}`;
}

export function generateBridgeId(): string {
  return `brg_${crypto.randomBytes(5).toString("hex")}`;
}

export function generatePollToken(): string {
  return `ptk_${crypto.randomBytes(16).toString("hex")}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString("hex")}`;
}

export function parseIdList(input: unknown): string[] {
  if (Array.isArray(input)) {
    return input
      .map((x) => String(x).trim())
      .filter((x) => x.length > 0);
  }
  if (typeof input === "string") {
    return input
      .split(/[\s,;]+/)
      .map((x) => x.trim())
      .filter((x) => x.length > 0);
  }
  return [];
}

export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "••••••••";
  return `${value.slice(0, 4)}••••${value.slice(-4)}`;
}

export type PublicBridge = Omit<SaweriaBridge, "robloxApiKey" | "webhookSecret"> & {
  hasRobloxApiKey: boolean;
  robloxApiKeyPreview: string;
  hasWebhookSecret: boolean;
  webhookSecretPreview: string;
};

export function toPublicBridge(b: SaweriaBridge): PublicBridge {
  const { robloxApiKey, webhookSecret, ...rest } = b;
  return {
    ...rest,
    hasRobloxApiKey: Boolean(robloxApiKey),
    robloxApiKeyPreview: maskSecret(robloxApiKey),
    hasWebhookSecret: Boolean(webhookSecret),
    webhookSecretPreview: maskSecret(webhookSecret),
  };
}

export type { AssetLicense, DonationEvent, LicenseVerifyLog, SaweriaBridge };
