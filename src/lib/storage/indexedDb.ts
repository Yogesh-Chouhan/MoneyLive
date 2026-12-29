import type { LocalUserRecord } from "./localStore";
import type { UserWorkspaceData } from "@/types/finance";

export interface BackupHistoryEntry {
  id: string;
  timestamp: string;
  destination: "google_drive" | "local_file";
  encrypted: boolean;
  status: "success" | "failed";
  recordCount: number;
  message: string;
}

export interface BackupMetadata {
  userId: string;
  googleConnected: boolean;
  googleEmail?: string;
  googleName?: string;
  autoBackupEnabled: boolean;
  encryptionEnabled: boolean;
  lastBackupAt?: string;
  lastBackupStatus: "idle" | "pending" | "success" | "failed";
  lastBackupMessage?: string;
  lastUploadedHash?: string;
  pendingOfflineSync: boolean;
  history: BackupHistoryEntry[];
}

const DB_NAME = "moneylive_db_v1";
const DB_VERSION = 1;

const STORE_USERS = "users";
const STORE_SESSION = "sessions";
const STORE_WORKSPACES = "workspaces";
const STORE_BACKUP_META = "backup_meta";

const LEGACY_USERS_KEY = "arthasetu_local_users_v1";
const LEGACY_SESSION_KEY = "arthasetu_local_session_v1";
const LEGACY_WORKSPACE_PREFIX = "arthasetu_ws_v1_";
const MIGRATION_FLAG_KEY = "moneylive_idb_migrated_v1";

export interface SessionRecord {
  key: "active";
  userId: string;
  email: string;
  isDemo: boolean;
}

function hasIndexedDB(): boolean {
  return typeof window !== "undefined" && typeof window.indexedDB !== "undefined";
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!hasIndexedDB()) {
      reject(new Error("IndexedDB is not supported in this environment."));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_USERS)) {
        db.createObjectStore(STORE_USERS, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_WORKSPACES)) {
        db.createObjectStore(STORE_WORKSPACES, { keyPath: "profile.id" });
      }
      if (!db.objectStoreNames.contains(STORE_BACKUP_META)) {
        db.createObjectStore(STORE_BACKUP_META, { keyPath: "userId" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB."));
  });
}

async function idbGet<T>(storeName: string, key: string): Promise<T | null> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.get(key);
    req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB read failed (${storeName})`));
  });
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB getAll failed (${storeName})`));
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.put(value);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB write failed (${storeName})`));
  });
}

async function idbDelete(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    const req = store.delete(key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`IndexedDB delete failed (${storeName})`));
  });
}

/**
 * Safely migrates any pre-existing localStorage users, active session,
 * and workspaces into IndexedDB without deleting or overwriting existing records.
 */
export async function migrateLegacyLocalStorageToIdb(): Promise<void> {
  if (typeof window === "undefined" || !hasIndexedDB()) return;
  try {
    if (window.localStorage.getItem(MIGRATION_FLAG_KEY) === "done") return;

    const rawUsers = window.localStorage.getItem(LEGACY_USERS_KEY);
    if (rawUsers) {
      const users = JSON.parse(rawUsers) as LocalUserRecord[];
      for (const u of users) {
        const existing = await idbGet<LocalUserRecord>(STORE_USERS, u.id);
        if (!existing) {
          await idbPut(STORE_USERS, u);
        }
      }
    }

    const rawSession = window.localStorage.getItem(LEGACY_SESSION_KEY);
    if (rawSession) {
      const s = JSON.parse(rawSession) as { userId: string; email: string; isDemo: boolean };
      const existingSession = await idbGet<SessionRecord>(STORE_SESSION, "active");
      if (!existingSession && s?.userId) {
        await idbPut<SessionRecord>(STORE_SESSION, { key: "active", ...s });
      }
    }

    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(LEGACY_WORKSPACE_PREFIX)) {
        const rawWs = window.localStorage.getItem(key);
        if (!rawWs) continue;
        const ws = JSON.parse(rawWs) as UserWorkspaceData;
        if (ws?.profile?.id) {
          const existingWs = await idbGet<UserWorkspaceData>(STORE_WORKSPACES, ws.profile.id);
          if (!existingWs) {
            await idbPut(STORE_WORKSPACES, ws);
          }
        }
      }
    }

    window.localStorage.setItem(MIGRATION_FLAG_KEY, "done");
  } catch (err) {
    console.warn("Legacy localStorage migration warning:", err);
  }
}

export async function idbGetUsers(): Promise<LocalUserRecord[]> {
  if (!hasIndexedDB()) return [];
  return idbGetAll<LocalUserRecord>(STORE_USERS);
}

export async function idbSaveUser(user: LocalUserRecord): Promise<void> {
  await idbPut(STORE_USERS, user);
}

export async function idbGetSession(): Promise<SessionRecord | null> {
  if (!hasIndexedDB()) return null;
  return idbGet<SessionRecord>(STORE_SESSION, "active");
}

export async function idbSetSession(session: Omit<SessionRecord, "key">): Promise<void> {
  await idbPut<SessionRecord>(STORE_SESSION, { key: "active", ...session });
}

export async function idbClearSession(): Promise<void> {
  if (!hasIndexedDB()) return;
  await idbDelete(STORE_SESSION, "active");
}

export async function idbLoadWorkspace(userId: string): Promise<UserWorkspaceData | null> {
  if (!hasIndexedDB()) return null;
  return idbGet<UserWorkspaceData>(STORE_WORKSPACES, userId);
}

export async function idbSaveWorkspace(workspace: UserWorkspaceData): Promise<void> {
  await idbPut(STORE_WORKSPACES, workspace);
}

export function createDefaultBackupMeta(userId: string): BackupMetadata {
  return {
    userId,
    googleConnected: false,
    autoBackupEnabled: false,
    encryptionEnabled: false,
    lastBackupStatus: "idle",
    pendingOfflineSync: false,
    history: [],
  };
}

export async function idbLoadBackupMeta(userId: string): Promise<BackupMetadata> {
  if (!hasIndexedDB()) return createDefaultBackupMeta(userId);
  const existing = await idbGet<BackupMetadata>(STORE_BACKUP_META, userId);
  return existing ?? createDefaultBackupMeta(userId);
}

export async function idbSaveBackupMeta(meta: BackupMetadata): Promise<void> {
  if (!hasIndexedDB()) return;
  await idbPut(STORE_BACKUP_META, meta);
}

export async function requestPersistentStorage(): Promise<{
  supported: boolean;
  persisted: boolean;
}> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.persist !== "function"
  ) {
    return { supported: false, persisted: false };
  }
  try {
    const already =
      typeof navigator.storage.persisted === "function"
        ? await navigator.storage.persisted()
        : false;
    if (already) return { supported: true, persisted: true };
    const granted = await navigator.storage.persist();
    return { supported: true, persisted: granted };
  } catch {
    return { supported: true, persisted: false };
  }
}

export async function getStorageEstimate(): Promise<{
  usageBytes: number;
  quotaBytes: number;
} | null> {
  if (
    typeof navigator === "undefined" ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== "function"
  ) {
    return null;
  }
  try {
    const est = await navigator.storage.estimate();
    return {
      usageBytes: est.usage ?? 0,
      quotaBytes: est.quota ?? 0,
    };
  } catch {
    return null;
  }
}
