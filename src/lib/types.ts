export type LicenseStatus = "active" | "suspended" | "revoked";

export interface AssetLicense {
  id: string;
  licenseKey: string;
  assetName: string;
  buyerName: string;
  buyerContact: string;
  allowedUniverseIds: string[];
  allowedPlaceIds: string[];
  allowedCreatorIds: string[];
  status: LicenseStatus;
  expiresAt: string | null; // ISO date string or null for lifetime
  createdAt: string;
  lastVerifiedAt: string | null;
  verifyCount: number;
  lastGameInfo: {
    placeId?: string;
    universeId?: string;
    creatorId?: string;
    jobId?: string;
  } | null;
  notes: string;
}

export type DeliveryMode = "both" | "open_cloud" | "polling";

export interface SaweriaBridge {
  id: string;
  name: string;
  webhookSecret: string; // Saweria Stream Key (opsional untuk verifikasi signature)
  requireSignature: boolean;
  pollToken: string;
  deliveryMode: DeliveryMode;
  robloxUniverseId: string;
  robloxApiKey: string;
  messagingTopic: string;
  minAmount: number;
  enabled: boolean;
  linkedLicenseId: string | null;
  createdAt: string;
  totalDonationsCount: number;
  totalDonationsAmount: number;
}

export interface DonationEvent {
  id: string;
  bridgeId: string;
  bridgeName: string;
  saweriaId: string;
  donatorName: string;
  amount: number;
  message: string;
  isTest: boolean;
  createdAt: string;
  createdAtMs: number;
  openCloudStatus: "sent" | "failed" | "skipped";
  openCloudError: string | null;
}

export interface LicenseVerifyLog {
  id: string;
  licenseKey: string;
  assetName: string;
  valid: boolean;
  reason: string;
  placeId: string;
  universeId: string;
  creatorId: string;
  timestamp: string;
}

export interface StoreData {
  licenses: AssetLicense[];
  bridges: SaweriaBridge[];
  donations: DonationEvent[];
  logs: LicenseVerifyLog[];
}

export interface StorageInfo {
  mode: "supabase-pg" | "supabase-rest" | "upstash" | "local-file" | "vercel-tmp";
  persistent: boolean;
  label: string;
}
