import { z } from "zod";
import {
  decryptBackupJson,
  encryptBackupJson,
  isEncryptedEnvelope,
  type EncryptedBackupEnvelope,
} from "@/lib/crypto/backupCrypto";
import { APP_VERSION } from "@/lib/pwa/version";
import type { UserWorkspaceData } from "@/types/finance";

export const BACKUP_SCHEMA_VERSION = 1;

export interface BackupPreviewSummary {
  app: string;
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  encrypted: boolean;
  ownerName: string;
  counts: {
    incomeSources: number;
    incomeTransactions: number;
    expenses: number;
    categories: number;
    allocations: number;
    savingsFunds: number;
    goals: number;
    familyMembers: number;
    liabilities: number;
    ledger: number;
  };
}

export interface MoneyLiveBackupPayload {
  app: "MoneyLive";
  schemaVersion: number;
  appVersion: string;
  exportedAt: string;
  counts: BackupPreviewSummary["counts"];
  data: UserWorkspaceData;
}

const BackupSchema = z.object({
  app: z.literal("MoneyLive"),
  schemaVersion: z.number().int().min(1).max(BACKUP_SCHEMA_VERSION),
  appVersion: z.string(),
  exportedAt: z.string(),
  data: z.object({
    profile: z.object({
      id: z.string().min(1),
      fullName: z.string(),
      displayName: z.string(),
      currency: z.literal("INR"),
      onboardingCompleted: z.boolean(),
      onboardingStep: z.number(),
      onboardingDraft: z.record(z.string(), z.unknown()),
      businessModeEnabled: z.boolean(),
      createdAt: z.string(),
      updatedAt: z.string(),
      email: z.string().optional().default(""),
    }),
    roles: z.array(z.string()),
    preferences: z.record(z.string(), z.unknown()),
    incomeSources: z.array(z.unknown()),
    incomeTransactions: z.array(z.unknown()),
    categories: z.array(z.unknown()),
    allocations: z.array(z.unknown()),
    expenses: z.array(z.unknown()),
    familyMembers: z.array(z.unknown()),
    savingsFunds: z.array(z.unknown()),
    fundTransactions: z.array(z.unknown()),
    goals: z.array(z.unknown()),
    commitments: z.array(z.unknown()),
    liabilities: z.array(z.unknown()),
    notifications: z.array(z.unknown()),
    ledger: z.array(z.unknown()),
  }),
});

export function buildBackupPayload(
  workspace: UserWorkspaceData,
  appVersion = APP_VERSION
): MoneyLiveBackupPayload {
  // Never include passwords or auth tokens; clone cleanly
  const sanitizedData: UserWorkspaceData = {
    ...workspace,
    profile: {
      ...workspace.profile,
      // Keep display info without leaking unnecessary auth secrets
      email: workspace.profile.email || "",
    },
  };

  const counts: BackupPreviewSummary["counts"] = {
    incomeSources: sanitizedData.incomeSources.length,
    incomeTransactions: sanitizedData.incomeTransactions.length,
    expenses: sanitizedData.expenses.length,
    categories: sanitizedData.categories.length,
    allocations: sanitizedData.allocations.length,
    savingsFunds: sanitizedData.savingsFunds.length,
    goals: sanitizedData.goals.length,
    familyMembers: sanitizedData.familyMembers.length,
    liabilities: sanitizedData.liabilities.length,
    ledger: sanitizedData.ledger.length,
  };

  return {
    app: "MoneyLive",
    schemaVersion: BACKUP_SCHEMA_VERSION,
    appVersion,
    exportedAt: new Date().toISOString(),
    counts,
    data: sanitizedData,
  };
}

export async function serializeBackupForStorage(
  workspace: UserWorkspaceData,
  options: { encrypt: boolean; password?: string }
): Promise<{ content: string; encrypted: boolean; payload: MoneyLiveBackupPayload }> {
  const payload = buildBackupPayload(workspace);
  const plainJson = JSON.stringify(payload, null, 2);

  if (options.encrypt) {
    if (!options.password) {
      throw new Error(
        "Backup encryption is enabled. Enter your encryption password before uploading or downloading."
      );
    }
    const envelope = await encryptBackupJson(plainJson, options.password, BACKUP_SCHEMA_VERSION);
    return {
      content: JSON.stringify(envelope, null, 2),
      encrypted: true,
      payload,
    };
  }

  return {
    content: plainJson,
    encrypted: false,
    payload,
  };
}

export type ParseBackupResult =
  | {
      ok: true;
      needsPassword: false;
      preview: BackupPreviewSummary;
      workspace: UserWorkspaceData;
    }
  | {
      ok: false;
      needsPassword: true;
      envelope: EncryptedBackupEnvelope;
      message: string;
    }
  | {
      ok: false;
      needsPassword: false;
      message: string;
    };

export async function parseAndValidateBackup(
  rawText: string,
  decryptionPassword?: string
): Promise<ParseBackupResult> {
  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      needsPassword: false,
      message: "Corrupted backup file: not valid JSON.",
    };
  }

  let wasEncrypted = false;
  if (isEncryptedEnvelope(parsedJson)) {
    wasEncrypted = true;
    if (!decryptionPassword) {
      return {
        ok: false,
        needsPassword: true,
        envelope: parsedJson,
        message: "This backup is AES-GCM encrypted. Enter your backup password to preview and restore.",
      };
    }
    try {
      const decryptedText = await decryptBackupJson(parsedJson, decryptionPassword);
      parsedJson = JSON.parse(decryptedText);
    } catch (err) {
      return {
        ok: false,
        needsPassword: false,
        message:
          err instanceof Error
            ? err.message
            : "Unable to decrypt backup. Check your password or file integrity.",
      };
    }
  }

  const checked = BackupSchema.safeParse(parsedJson);
  if (!checked.success) {
    return {
      ok: false,
      needsPassword: false,
      message:
        "Incompatible or corrupted MoneyLive backup structure/schema version.",
    };
  }

  const valid = checked.data as unknown as MoneyLiveBackupPayload;
  const preview: BackupPreviewSummary = {
    app: valid.app,
    schemaVersion: valid.schemaVersion,
    appVersion: valid.appVersion,
    exportedAt: valid.exportedAt,
    encrypted: wasEncrypted,
    ownerName: valid.data.profile.fullName || valid.data.profile.displayName || "User",
    counts: {
      incomeSources: valid.data.incomeSources.length,
      incomeTransactions: valid.data.incomeTransactions.length,
      expenses: valid.data.expenses.length,
      categories: valid.data.categories.length,
      allocations: valid.data.allocations.length,
      savingsFunds: valid.data.savingsFunds.length,
      goals: valid.data.goals.length,
      familyMembers: valid.data.familyMembers.length,
      liabilities: valid.data.liabilities.length,
      ledger: valid.data.ledger.length,
    },
  };

  return {
    ok: true,
    needsPassword: false,
    preview,
    workspace: valid.data,
  };
}

export function computeWorkspaceContentHash(ws: UserWorkspaceData): string {
  const minimal = JSON.stringify({
    p: ws.profile.updatedAt,
    r: ws.roles,
    pr: ws.preferences,
    is: ws.incomeSources,
    it: ws.incomeTransactions,
    c: ws.categories,
    a: ws.allocations,
    e: ws.expenses,
    fm: ws.familyMembers,
    sf: ws.savingsFunds,
    ft: ws.fundTransactions,
    g: ws.goals,
    cm: ws.commitments,
    l: ws.liabilities,
    led: ws.ledger,
  });
  let h = 2166136261;
  for (let i = 0; i < minimal.length; i++) {
    h ^= minimal.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `h_${(h >>> 0).toString(16)}_${minimal.length}`;
}
