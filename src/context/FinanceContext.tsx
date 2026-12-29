"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  calculateDashboardSnapshot,
  calculateIncomeSummary,
  evaluateAllocations,
  performBudgetReallocation,
} from "@/lib/finance/accounting";
import { canDeleteCategory } from "@/lib/finance/categories";
import { getPeriodKey, todayISO } from "@/lib/format/currency";
import { buildWorkspaceFromOnboarding } from "@/lib/onboarding/catalog";
import {
  computeWorkspaceContentHash,
  serializeBackupForStorage,
} from "@/lib/backup/backupPayload";
import {
  downloadBackupFromGoogleDrive,
  fetchGoogleDriveUserInfo,
  isGoogleDriveConfigured,
  requestGoogleDriveAccessToken,
  revokeGoogleToken,
  uploadBackupToGoogleDrive,
} from "@/lib/backup/googleDrive";
import { usePwa, type PwaState } from "@/lib/pwa/usePwa";
import { type DemoPersonaKey } from "@/lib/storage/demoSeed";
import {
  createDefaultBackupMeta,
  idbLoadBackupMeta,
  idbSaveBackupMeta,
  requestPersistentStorage,
  type BackupMetadata,
} from "@/lib/storage/indexedDb";
import {
  clearSessionPrimary,
  createEmptyWorkspace,
  enterDemoPrimary,
  loadSessionPrimary,
  loadWorkspacePrimary,
  loginUserPrimary,
  registerUserPrimary,
  resetDemoPrimary,
  saveWorkspacePrimary,
} from "@/lib/storage/localStore";
import { getSupabaseBrowserClient, isSupabaseConfigured } from "@/lib/storage/supabase";
import { loadWorkspaceFromSupabase, syncWorkspaceToSupabase } from "@/lib/storage/supabaseStore";
import type {
  BudgetAllocation,
  EntryMethod,
  ExpenseCategory,
  ExpenseTransaction,
  ExpenseTransactionType,
  FamilyMember,
  FinancialGoal,
  IncomeSource,
  IncomeTransaction,
  LedgerEntry,
  Liability,
  OnboardingDraft,
  RecurringCommitment,
  SavingsFund,
  UserPreferences,
  UserWorkspaceData,
} from "@/types/finance";

export type StorageMode = "supabase" | "indexeddb_local";

interface FinanceContextValue {
  isLoading: boolean;
  storageMode: StorageMode;
  isSupabaseReady: boolean;
  isDemoSession: boolean;
  storagePersisted: boolean;
  storageError: string | null;
  clearStorageError: () => void;
  workspace: UserWorkspaceData | null;
  periodKey: string;
  setPeriodKey: (key: string) => void;
  authError: string | null;
  clearAuthError: () => void;

  // PWA & Unsaved Form Guard
  pwa: PwaState;
  hasUnsavedChanges: boolean;
  setHasUnsavedChanges: (dirty: boolean) => void;

  // Google Drive & Backup State
  googleDriveConfigured: boolean;
  googleTokenActive: boolean;
  backupMeta: BackupMetadata | null;
  sessionEncryptionPassword: string;
  setSessionEncryptionPassword: (pw: string) => void;
  connectGoogleDrive: () => Promise<{ ok: boolean; message: string }>;
  disconnectGoogleDrive: () => Promise<void>;
  backupToGoogleDriveNow: (passwordOverride?: string) => Promise<{ ok: boolean; message: string }>;
  fetchGoogleDriveBackupText: () => Promise<{ ok: boolean; rawText?: string; message: string }>;
  toggleAutoBackup: (enabled: boolean) => Promise<void>;
  setBackupEncryptionEnabled: (enabled: boolean) => Promise<void>;
  recordLocalBackupHistory: (encrypted: boolean, status: "success" | "failed", message: string) => Promise<void>;
  restoreWorkspaceFromBackup: (restored: UserWorkspaceData) => Promise<{ ok: boolean; message: string }>;

  // Auth actions
  signIn: (email: string, password: string) => Promise<boolean>;
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  enterDemoMode: (persona?: DemoPersonaKey) => Promise<void>;
  resetDemoMode: (persona?: DemoPersonaKey) => Promise<void>;

  // Onboarding
  saveOnboardingProgress: (step: number, draft: OnboardingDraft) => Promise<void>;
  completeOnboarding: (draft: OnboardingDraft) => Promise<void>;

  // Income
  addIncomeSource: (input: Omit<IncomeSource, "id" | "userId" | "createdAt">) => void;
  updateIncomeSource: (id: string, patch: Partial<IncomeSource>) => void;
  deleteIncomeSource: (id: string) => void;
  recordIncomeTransaction: (input: {
    sourceId?: string;
    sourceName: string;
    grossAmount: number;
    businessExpenses: number;
    expectedDate?: string;
    actualReceiptDate?: string;
    status: "expected" | "received";
    isLoanOrTransfer: boolean;
    notes?: string;
  }) => void;
  updateIncomeTransaction: (
    id: string,
    patch: Partial<Omit<IncomeTransaction, "id" | "userId" | "createdAt">>
  ) => void;
  deleteIncomeTransaction: (id: string) => void;
  markExpectedIncomeReceived: (txId: string, actualDate?: string) => void;

  // Allocations
  upsertAllocation: (input: {
    id?: string;
    categoryId?: string;
    categoryName: string;
    allocationType: "percentage" | "fixed";
    percentageValue: number;
    fixedAmount: number;
    notes?: string;
  }) => void;
  deleteAllocation: (id: string) => void;
  reallocateBetweenCategories: (
    fromId: string,
    toId: string,
    amount: number,
    reason?: string
  ) => { ok: boolean; error?: string };

  // Expenses & Categories
  recordExpense: (input: {
    amount: number;
    categoryId?: string;
    categoryName: string;
    subcategoryName?: string;
    transactionDate: string;
    description: string;
    paymentMethod?: string;
    transactionType?: ExpenseTransactionType;
    entryMethod: EntryMethod;
    fundId?: string;
  }) => void;
  recordExpensesBatch: (
    inputs: Array<{
      amount: number;
      categoryId?: string;
      categoryName: string;
      subcategoryName?: string;
      transactionDate: string;
      description: string;
      paymentMethod?: string;
      transactionType?: ExpenseTransactionType;
      entryMethod: EntryMethod;
      fundId?: string;
    }>
  ) => void;
  updateExpense: (
    id: string,
    patch: Partial<Omit<ExpenseTransaction, "id" | "userId" | "createdAt">>
  ) => void;
  deleteExpense: (id: string) => void;
  addCategory: (input: {
    name: string;
    nameHi?: string;
    parentId?: string;
    groupKey: ExpenseCategory["groupKey"];
    color?: string;
  }) => void;
  renameCategory: (id: string, newName: string) => void;
  toggleCategoryActive: (id: string) => void;
  removeCategory: (id: string) => { ok: boolean; reason?: string };

  // Goals, Funds, Family, Commitments, Liabilities
  addFamilyMember: (input: Omit<FamilyMember, "id" | "userId">) => void;
  addSavingsFund: (input: Omit<SavingsFund, "id" | "userId">) => void;
  contributeToFund: (fundId: string, amount: number, reason: string) => void;
  withdrawFromFund: (
    fundId: string,
    amount: number,
    reason: string,
    recordAsOccasionExpense?: boolean
  ) => { ok: boolean; error?: string };
  addGoal: (input: Omit<FinancialGoal, "id" | "userId">) => void;
  addCommitment: (input: Omit<RecurringCommitment, "id" | "userId">) => void;
  addLiability: (input: Omit<Liability, "id" | "userId">) => void;
  recordLiabilityPayment: (liabilityId: string, amount: number) => void;

  // Preferences & Notifications
  updatePreferences: (patch: Partial<UserPreferences>) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
}

const FinanceContext = createContext<FinanceContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function getLatestLedgerBalance(ws: UserWorkspaceData): number {
  if (ws.ledger.length === 0) {
    const inc = calculateIncomeSummary(ws.incomeTransactions).totalActualEarnedIncome;
    const exp = ws.expenses.reduce((s, e) => s + e.amount, 0);
    return Math.max(0, inc - exp);
  }
  const sorted = [...ws.ledger].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  return sorted[0].updatedBalance;
}

export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const supabaseReady = useMemo(() => isSupabaseConfigured(), []);
  const googleDriveConfigured = useMemo(() => isGoogleDriveConfigured(), []);
  const storageMode: StorageMode = supabaseReady ? "supabase" : "indexeddb_local";
  const pwa = usePwa();

  const [isLoading, setIsLoading] = useState(true);
  const [isDemoSession, setIsDemoSession] = useState(false);
  const [storagePersisted, setStoragePersisted] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [workspace, setWorkspace] = useState<UserWorkspaceData | null>(null);
  const [periodKey, setPeriodKey] = useState<string>(() => getPeriodKey());
  const [authError, setAuthError] = useState<string | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Backup metadata (IndexedDB) & strictly in-memory OAuth token + encryption password
  const [backupMeta, setBackupMeta] = useState<BackupMetadata | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [googleTokenExpiresAt, setGoogleTokenExpiresAt] = useState<number>(0);
  const [sessionEncryptionPassword, setSessionEncryptionPassword] = useState<string>("");

  const googleTokenActive = Boolean(googleAccessToken);

  useEffect(() => {
    if (!googleAccessToken || !googleTokenExpiresAt) return;
    const msLeft = Math.max(0, googleTokenExpiresAt - 15_000 - Date.now());
    const timer = setTimeout(() => {
      setGoogleAccessToken(null);
      setGoogleTokenExpiresAt(0);
    }, msLeft);
    return () => clearTimeout(timer);
  }, [googleAccessToken, googleTokenExpiresAt]);

  const persistWorkspace = useCallback(
    (next: UserWorkspaceData) => {
      const stamped: UserWorkspaceData = {
        ...next,
        profile: { ...next.profile, updatedAt: new Date().toISOString() },
      };
      setWorkspace(stamped);
      setStorageError(null);

      // IndexedDB is ALWAYS the primary local store so offline operations succeed reliably
      void saveWorkspacePrimary(stamped.profile.id, stamped).then((res) => {
        if (!res.ok) {
          setStorageError(res.error ?? "IndexedDB save failed.");
        }
      });

      if (storageMode === "supabase" && !isDemoSession && pwa.isOnline) {
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          void syncWorkspaceToSupabase(supabase, stamped);
        }
      }
    },
    [storageMode, isDemoSession, pwa.isOnline]
  );

  const updateBackupMetaState = useCallback(async (nextMeta: BackupMetadata) => {
    setBackupMeta(nextMeta);
    await idbSaveBackupMeta(nextMeta);
  }, []);

  // Sync theme to document root
  useEffect(() => {
    if (typeof document === "undefined") return;
    const theme = workspace?.preferences.theme ?? "light";
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else if (theme === "light") {
      root.classList.remove("dark");
    } else {
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      root.classList.toggle("dark", Boolean(prefersDark));
    }
  }, [workspace?.preferences.theme]);

  // Initial session hydration + persistent storage request
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const persistRes = await requestPersistentStorage();
        if (active) setStoragePersisted(persistRes.persisted);

        if (supabaseReady && typeof navigator !== "undefined" && navigator.onLine) {
          const supabase = getSupabaseBrowserClient();
          if (supabase) {
            const { data } = await supabase.auth.getUser();
            if (data.user && active) {
              const ws = await loadWorkspaceFromSupabase(
                supabase,
                data.user.id,
                data.user.email ?? ""
              );
              await saveWorkspacePrimary(ws.profile.id, ws);
              const meta = await idbLoadBackupMeta(ws.profile.id);
              if (active) {
                setWorkspace(ws);
                setBackupMeta(meta);
                setIsDemoSession(false);
              }
              return;
            }
          }
        }

        const localSession = await loadSessionPrimary();
        if (localSession && active) {
          const ws = await loadWorkspacePrimary(localSession.userId);
          if (ws && active) {
            const meta = await idbLoadBackupMeta(ws.profile.id);
            setWorkspace(ws);
            setBackupMeta(meta);
            setIsDemoSession(localSession.isDemo);
          }
        }
      } finally {
        if (active) setIsLoading(false);
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [supabaseReady]);

  // Google Drive Backup Core Executor (supports manual + auto-backup with retry)
  const executeGoogleDriveBackup = useCallback(
    async (
      targetWorkspace: UserWorkspaceData,
      currentMeta: BackupMetadata,
      token: string,
      passwordOverride?: string
    ): Promise<{ ok: boolean; message: string; expired?: boolean }> => {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineMeta: BackupMetadata = {
          ...currentMeta,
          lastBackupStatus: "pending",
          pendingOfflineSync: true,
          lastBackupMessage: "इंटरनेट उपलब्ध नहीं है। Backup बाद में किया जाएगा।",
        };
        await updateBackupMetaState(offlineMeta);
        return {
          ok: false,
          message: "इंटरनेट उपलब्ध नहीं है। Backup बाद में किया जाएगा।",
        };
      }

      const activePw = passwordOverride ?? sessionEncryptionPassword;
      if (currentMeta.encryptionEnabled && !activePw) {
        const errMsg =
          "Backup encryption is enabled. Enter your backup password to encrypt before uploading.";
        await updateBackupMetaState({
          ...currentMeta,
          lastBackupStatus: "failed",
          lastBackupMessage: errMsg,
        });
        return { ok: false, message: errMsg };
      }

      await updateBackupMetaState({
        ...currentMeta,
        lastBackupStatus: "pending",
        lastBackupMessage: "Uploading backup to Google Drive...",
      });

      try {
        const serialized = await serializeBackupForStorage(targetWorkspace, {
          encrypt: currentMeta.encryptionEnabled,
          password: activePw,
        });

        await uploadBackupToGoogleDrive(token, serialized.content);
        const now = new Date().toISOString();
        const contentHash = computeWorkspaceContentHash(targetWorkspace);
        const totalRecords =
          serialized.payload.counts.incomeTransactions +
          serialized.payload.counts.expenses +
          serialized.payload.counts.savingsFunds +
          serialized.payload.counts.goals;

        const okMsg = "आपका डेटा Google Drive में सफलतापूर्वक सुरक्षित कर दिया गया है।";
        const nextMeta: BackupMetadata = {
          ...currentMeta,
          lastBackupAt: now,
          lastBackupStatus: "success",
          lastBackupMessage: okMsg,
          lastUploadedHash: contentHash,
          pendingOfflineSync: false,
          history: [
            {
              id: makeId("bkp"),
              timestamp: now,
              destination: "google_drive" as const,
              encrypted: serialized.encrypted,
              status: "success" as const,
              recordCount: totalRecords,
              message: serialized.encrypted ? "Encrypted AES-GCM backup" : "Standard JSON backup",
            },
            ...currentMeta.history,
          ].slice(0, 20),
        };
        await updateBackupMetaState(nextMeta);
        return { ok: true, message: okMsg };
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : "Google Drive backup failed.";
        if (rawMsg === "GOOGLE_TOKEN_EXPIRED") {
          setGoogleAccessToken(null);
          setGoogleTokenExpiresAt(0);
          const expMsg =
            "Google session expired. Reconnect Google Account to back up. आपका पिछला Backup अभी भी सुरक्षित है।";
          await updateBackupMetaState({
            ...currentMeta,
            lastBackupStatus: "failed",
            lastBackupMessage: expMsg,
            pendingOfflineSync: true,
          });
          return { ok: false, message: expMsg, expired: true };
        }

        const failMsg = `${rawMsg} आपका पिछला Backup अभी भी सुरक्षित है।`;
        await updateBackupMetaState({
          ...currentMeta,
          lastBackupStatus: "failed",
          lastBackupMessage: failMsg,
          pendingOfflineSync: true,
        });
        return { ok: false, message: failMsg };
      }
    },
    [sessionEncryptionPassword, updateBackupMetaState]
  );

  const connectGoogleDrive = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    if (!workspace) return { ok: false, message: "Sign in to MoneyLive first." };
    try {
      const { accessToken, expiresAt } = await requestGoogleDriveAccessToken("consent");
      setGoogleAccessToken(accessToken);
      setGoogleTokenExpiresAt(expiresAt);
      const userInfo = await fetchGoogleDriveUserInfo(accessToken);
      const baseMeta = backupMeta ?? createDefaultBackupMeta(workspace.profile.id);
      await updateBackupMetaState({
        ...baseMeta,
        googleConnected: true,
        googleEmail: userInfo.email,
        googleName: userInfo.displayName,
      });
      return {
        ok: true,
        message: `Connected Google Drive (${userInfo.email || "Authorized"}).`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Could not connect Google Drive.",
      };
    }
  }, [workspace, backupMeta, updateBackupMetaState]);

  const disconnectGoogleDrive = useCallback(async () => {
    if (googleAccessToken) {
      revokeGoogleToken(googleAccessToken);
    }
    setGoogleAccessToken(null);
    setGoogleTokenExpiresAt(0);
    if (workspace) {
      const baseMeta = backupMeta ?? createDefaultBackupMeta(workspace.profile.id);
      await updateBackupMetaState({
        ...baseMeta,
        googleConnected: false,
        autoBackupEnabled: false,
        googleEmail: undefined,
        googleName: undefined,
      });
    }
  }, [googleAccessToken, workspace, backupMeta, updateBackupMetaState]);

  const backupToGoogleDriveNow = useCallback(
    async (passwordOverride?: string): Promise<{ ok: boolean; message: string }> => {
      if (!workspace) return { ok: false, message: "No active workspace." };
      const meta = backupMeta ?? createDefaultBackupMeta(workspace.profile.id);

      let token = googleAccessToken;
      if (!token || Date.now() >= googleTokenExpiresAt - 15_000) {
        try {
          const auth = await requestGoogleDriveAccessToken("");
          token = auth.accessToken;
          setGoogleAccessToken(auth.accessToken);
          setGoogleTokenExpiresAt(auth.expiresAt);
        } catch (err) {
          const msg =
            err instanceof Error
              ? err.message
              : "Please connect your Google Account first.";
          return { ok: false, message: msg };
        }
      }

      return executeGoogleDriveBackup(workspace, meta, token, passwordOverride);
    },
    [workspace, backupMeta, googleAccessToken, googleTokenExpiresAt, executeGoogleDriveBackup]
  );

  const fetchGoogleDriveBackupText = useCallback(async (): Promise<{
    ok: boolean;
    rawText?: string;
    message: string;
  }> => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      return {
        ok: false,
        message: "इंटरनेट उपलब्ध नहीं है। Google Drive से Restore करने के लिए ऑनलाइन आएं।",
      };
    }

    let token = googleAccessToken;
    if (!token || Date.now() >= googleTokenExpiresAt - 15_000) {
      try {
        const auth = await requestGoogleDriveAccessToken("consent");
        token = auth.accessToken;
        setGoogleAccessToken(auth.accessToken);
        setGoogleTokenExpiresAt(auth.expiresAt);
      } catch (err) {
        return {
          ok: false,
          message: err instanceof Error ? err.message : "Google authorization required.",
        };
      }
    }

    try {
      const { rawText } = await downloadBackupFromGoogleDrive(token);
      return { ok: true, rawText, message: "Downloaded backup from Google Drive." };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Download failed.";
      if (msg === "GOOGLE_TOKEN_EXPIRED") {
        setGoogleAccessToken(null);
        setGoogleTokenExpiresAt(0);
        return {
          ok: false,
          message: "Google session expired. Please click Connect Google Account and try again.",
        };
      }
      return { ok: false, message: msg };
    }
  }, [googleAccessToken, googleTokenExpiresAt]);

  const toggleAutoBackup = useCallback(
    async (enabled: boolean) => {
      if (!workspace) return;
      const baseMeta = backupMeta ?? createDefaultBackupMeta(workspace.profile.id);
      await updateBackupMetaState({ ...baseMeta, autoBackupEnabled: enabled });
    },
    [workspace, backupMeta, updateBackupMetaState]
  );

  const setBackupEncryptionEnabled = useCallback(
    async (enabled: boolean) => {
      if (!workspace) return;
      const baseMeta = backupMeta ?? createDefaultBackupMeta(workspace.profile.id);
      await updateBackupMetaState({ ...baseMeta, encryptionEnabled: enabled });
      if (!enabled) setSessionEncryptionPassword("");
    },
    [workspace, backupMeta, updateBackupMetaState]
  );

  const recordLocalBackupHistory = useCallback(
    async (encrypted: boolean, status: "success" | "failed", message: string) => {
      if (!workspace) return;
      const baseMeta = backupMeta ?? createDefaultBackupMeta(workspace.profile.id);
      const count =
        workspace.incomeTransactions.length +
        workspace.expenses.length +
        workspace.savingsFunds.length +
        workspace.goals.length;
      await updateBackupMetaState({
        ...baseMeta,
        history: [
          {
            id: makeId("bkp"),
            timestamp: new Date().toISOString(),
            destination: "local_file" as const,
            encrypted,
            status,
            recordCount: count,
            message,
          },
          ...baseMeta.history,
        ].slice(0, 20),
      });
    },
    [workspace, backupMeta, updateBackupMetaState]
  );

  const restoreWorkspaceFromBackup = useCallback(
    async (restored: UserWorkspaceData): Promise<{ ok: boolean; message: string }> => {
      const targetUserId = workspace?.profile.id || restored.profile.id;
      const normalized: UserWorkspaceData = {
        ...restored,
        profile: {
          ...restored.profile,
          id: targetUserId,
          updatedAt: new Date().toISOString(),
        },
      };
      const saved = await saveWorkspacePrimary(targetUserId, normalized);
      if (!saved.ok) {
        return {
          ok: false,
          message: saved.error ?? "Failed to write restored records to IndexedDB.",
        };
      }
      setWorkspace(normalized);
      return {
        ok: true,
        message: "आपका पूरा डेटा सफलतापूर्वक Restore कर दिया गया है।",
      };
    },
    [workspace]
  );

  // Debounced Automatic Backup when online, authorized, changed, and safe
  const autoBackupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const retryCountRef = useRef(0);

  useEffect(() => {
    if (
      !workspace ||
      !backupMeta ||
      !backupMeta.autoBackupEnabled ||
      !backupMeta.googleConnected ||
      hasUnsavedChanges
    ) {
      return;
    }

    const currentHash = computeWorkspaceContentHash(workspace);
    const needsUpload =
      currentHash !== backupMeta.lastUploadedHash || backupMeta.pendingOfflineSync;
    if (!needsUpload) return;

    if (!pwa.isOnline) {
      if (!backupMeta.pendingOfflineSync) {
        const offlineTimer = setTimeout(() => {
          void updateBackupMetaState({
            ...backupMeta,
            pendingOfflineSync: true,
            lastBackupStatus: "pending",
            lastBackupMessage: "इंटरनेट उपलब्ध नहीं है। Backup बाद में किया जाएगा।",
          });
        }, 0);
        return () => clearTimeout(offlineTimer);
      }
      return;
    }

    if (!googleTokenActive) return;
    if (backupMeta.encryptionEnabled && !sessionEncryptionPassword) return;

    if (autoBackupTimerRef.current) {
      clearTimeout(autoBackupTimerRef.current);
    }

    const delayMs = retryCountRef.current > 0 ? Math.min(30000, 4000 * retryCountRef.current) : 4000;
    autoBackupTimerRef.current = setTimeout(() => {
      void executeGoogleDriveBackup(workspace, backupMeta, googleAccessToken!).then((res) => {
        if (res.ok) {
          retryCountRef.current = 0;
        } else if (!res.expired && retryCountRef.current < 3) {
          retryCountRef.current += 1;
        }
      });
    }, delayMs);

    return () => {
      if (autoBackupTimerRef.current) clearTimeout(autoBackupTimerRef.current);
    };
  }, [
    workspace,
    backupMeta,
    pwa.isOnline,
    googleTokenActive,
    googleAccessToken,
    hasUnsavedChanges,
    sessionEncryptionPassword,
    executeGoogleDriveBackup,
    updateBackupMetaState,
  ]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setAuthError(null);
      if (supabaseReady && pwa.isOnline) {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return false;
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error || !data.user) {
          setAuthError(error?.message ?? "Unable to sign in.");
          return false;
        }
        const ws = await loadWorkspaceFromSupabase(supabase, data.user.id, data.user.email ?? email);
        await saveWorkspacePrimary(ws.profile.id, ws);
        const meta = await idbLoadBackupMeta(ws.profile.id);
        setIsDemoSession(false);
        setBackupMeta(meta);
        setWorkspace(ws);
        return true;
      }

      const res = await loginUserPrimary(email, password);
      if (res.error || !res.workspace) {
        setAuthError(res.error ?? "Login failed.");
        return false;
      }
      const meta = await idbLoadBackupMeta(res.workspace.profile.id);
      setIsDemoSession(false);
      setBackupMeta(meta);
      setWorkspace(res.workspace);
      return true;
    },
    [supabaseReady, pwa.isOnline]
  );

  const signUp = useCallback(
    async (email: string, password: string, fullName: string): Promise<boolean> => {
      setAuthError(null);
      if (supabaseReady && pwa.isOnline) {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return false;
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName } },
        });
        if (error) {
          setAuthError(error.message);
          return false;
        }
        if (!data.user) {
          setAuthError("Account created. Please verify your email if confirmation is enabled.");
          return false;
        }
        const ws = createEmptyWorkspace(data.user.id, email, fullName);
        await saveWorkspacePrimary(ws.profile.id, ws);
        const meta = await idbLoadBackupMeta(ws.profile.id);
        setIsDemoSession(false);
        setBackupMeta(meta);
        setWorkspace(ws);
        return true;
      }

      const res = await registerUserPrimary(email, password, fullName);
      if (res.error || !res.workspace) {
        setAuthError(res.error ?? "Registration failed.");
        return false;
      }
      const meta = await idbLoadBackupMeta(res.workspace.profile.id);
      setIsDemoSession(false);
      setBackupMeta(meta);
      setWorkspace(res.workspace);
      return true;
    },
    [supabaseReady, pwa.isOnline]
  );

  const signOut = useCallback(async () => {
    if (supabaseReady && !isDemoSession && pwa.isOnline) {
      const supabase = getSupabaseBrowserClient();
      await supabase?.auth.signOut();
    }
    await clearSessionPrimary();
    setGoogleAccessToken(null);
    setGoogleTokenExpiresAt(0);
    setSessionEncryptionPassword("");
    setBackupMeta(null);
    setIsDemoSession(false);
    setWorkspace(null);
  }, [supabaseReady, isDemoSession, pwa.isOnline]);

  const enterDemoMode = useCallback(async (persona: DemoPersonaKey = "teacher_business") => {
    setAuthError(null);
    const res = await enterDemoPrimary(persona);
    if (res.error || !res.workspace) {
      setAuthError(res.error ?? "Could not open demo workspace.");
      return;
    }
    const meta = await idbLoadBackupMeta(res.workspace.profile.id);
    setIsDemoSession(true);
    setBackupMeta(meta);
    setWorkspace(res.workspace);
  }, []);

  const resetDemoMode = useCallback(async (persona: DemoPersonaKey = "teacher_business") => {
    const res = await resetDemoPrimary(persona);
    if (res.error || !res.workspace) {
      setStorageError(res.error ?? "Could not reset demo workspace.");
      return;
    }
    setIsDemoSession(true);
    setWorkspace(res.workspace);
  }, []);

  const saveOnboardingProgress = useCallback(
    async (step: number, draft: OnboardingDraft) => {
      if (!workspace) return;
      const next: UserWorkspaceData = {
        ...workspace,
        profile: {
          ...workspace.profile,
          onboardingStep: step,
          onboardingDraft: draft,
          updatedAt: new Date().toISOString(),
        },
      };
      persistWorkspace(next);
    },
    [workspace, persistWorkspace]
  );

  const completeOnboarding = useCallback(
    async (draft: OnboardingDraft) => {
      if (!workspace) return;
      const built = buildWorkspaceFromOnboarding(
        workspace.profile.id,
        workspace.profile.email,
        draft,
        workspace.profile.onboardingCompleted ? workspace : undefined
      );
      persistWorkspace(built);
    },
    [workspace, persistWorkspace]
  );

  const addIncomeSource = useCallback(
    (input: Omit<IncomeSource, "id" | "userId" | "createdAt">) => {
      if (!workspace) return;
      const nextSource: IncomeSource = {
        ...input,
        id: makeId("src"),
        userId: workspace.profile.id,
        createdAt: new Date().toISOString(),
      };
      persistWorkspace({
        ...workspace,
        incomeSources: [...workspace.incomeSources, nextSource],
      });
    },
    [workspace, persistWorkspace]
  );

  const updateIncomeSource = useCallback(
    (id: string, patch: Partial<IncomeSource>) => {
      if (!workspace) return;
      persistWorkspace({
        ...workspace,
        incomeSources: workspace.incomeSources.map((s) =>
          s.id === id ? { ...s, ...patch } : s
        ),
      });
    },
    [workspace, persistWorkspace]
  );

  const deleteIncomeSource = useCallback(
    (id: string) => {
      if (!workspace) return;
      persistWorkspace({
        ...workspace,
        incomeSources: workspace.incomeSources.filter((s) => s.id !== id),
      });
    },
    [workspace, persistWorkspace]
  );

  const recordIncomeTransaction = useCallback(
    (input: {
      sourceId?: string;
      sourceName: string;
      grossAmount: number;
      businessExpenses: number;
      expectedDate?: string;
      actualReceiptDate?: string;
      status: "expected" | "received";
      isLoanOrTransfer: boolean;
      notes?: string;
    }) => {
      if (!workspace) return;
      const now = new Date().toISOString();
      const net = input.isLoanOrTransfer
        ? 0
        : Math.max(0, input.grossAmount - (input.businessExpenses || 0));
      const txId = makeId("inc");

      const newTx: IncomeTransaction = {
        id: txId,
        userId: workspace.profile.id,
        sourceId: input.sourceId,
        sourceName: input.sourceName,
        grossAmount: input.grossAmount,
        businessExpenses: input.businessExpenses,
        netPersonalIncome: net,
        expectedDate: input.expectedDate,
        actualReceiptDate: input.status === "received" ? input.actualReceiptDate || todayISO() : undefined,
        status: input.status,
        isLoanOrTransfer: input.isLoanOrTransfer,
        notes: input.notes,
        createdAt: now,
      };

      const ledgerAdditions: LedgerEntry[] = [];
      if (input.status === "received") {
        const prev = getLatestLedgerBalance(workspace);
        const impact = input.isLoanOrTransfer ? input.grossAmount : net;
        ledgerAdditions.push({
          id: makeId("led"),
          userId: workspace.profile.id,
          entryType: input.isLoanOrTransfer ? "loan_received" : "income_received",
          amount: impact,
          signedImpact: impact,
          categoryName: input.sourceName,
          description: input.isLoanOrTransfer
            ? `Borrowed funds / loan received (${input.sourceName})`
            : `Income received from ${input.sourceName}`,
          reason: input.isLoanOrTransfer
            ? "Loan / borrowed funds recorded separately — NOT counted as earned income"
            : input.businessExpenses > 0
            ? `Business revenue ₹${input.grossAmount.toLocaleString("en-IN")} minus business expenses ₹${input.businessExpenses.toLocaleString("en-IN")}`
            : "Actual income received",
          previousBalance: prev,
          updatedBalance: prev + impact,
          referenceType: "income_transaction",
          referenceId: txId,
          occurredAt: now,
        });
      }

      persistWorkspace({
        ...workspace,
        incomeTransactions: [newTx, ...workspace.incomeTransactions],
        ledger: [...ledgerAdditions, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const updateIncomeTransaction = useCallback(
    (id: string, patch: Partial<Omit<IncomeTransaction, "id" | "userId" | "createdAt">>) => {
      if (!workspace) return;
      const existing = workspace.incomeTransactions.find((t) => t.id === id);
      if (!existing) return;
      const now = new Date().toISOString();

      const updated: IncomeTransaction = { ...existing, ...patch };
      updated.netPersonalIncome = updated.isLoanOrTransfer
        ? 0
        : Math.max(0, updated.grossAmount - (updated.businessExpenses || 0));

      const oldImpact =
        existing.status === "received"
          ? existing.isLoanOrTransfer
            ? existing.grossAmount
            : existing.netPersonalIncome
          : 0;
      const newImpact =
        updated.status === "received"
          ? updated.isLoanOrTransfer
            ? updated.grossAmount
            : updated.netPersonalIncome
          : 0;
      const delta = newImpact - oldImpact;

      const prev = getLatestLedgerBalance(workspace);
      const correctionEntry: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "correction",
        amount: Math.abs(delta),
        signedImpact: delta,
        categoryName: updated.sourceName,
        description: `Edited income record (${updated.sourceName})`,
        reason: `Auditable adjustment from ₹${oldImpact.toLocaleString("en-IN")} to ₹${newImpact.toLocaleString("en-IN")}`,
        previousBalance: prev,
        updatedBalance: prev + delta,
        referenceType: "income_transaction",
        referenceId: id,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        incomeTransactions: workspace.incomeTransactions.map((t) => (t.id === id ? updated : t)),
        ledger: [correctionEntry, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const deleteIncomeTransaction = useCallback(
    (id: string) => {
      if (!workspace) return;
      const existing = workspace.incomeTransactions.find((t) => t.id === id);
      if (!existing) return;
      const now = new Date().toISOString();

      const oldImpact =
        existing.status === "received"
          ? existing.isLoanOrTransfer
            ? existing.grossAmount
            : existing.netPersonalIncome
          : 0;
      const prev = getLatestLedgerBalance(workspace);
      const ledgerAddition: LedgerEntry[] =
        oldImpact !== 0
          ? [
              {
                id: makeId("led"),
                userId: workspace.profile.id,
                entryType: "correction",
                amount: oldImpact,
                signedImpact: -oldImpact,
                categoryName: existing.sourceName,
                description: `Deleted income record (${existing.sourceName})`,
                reason: "Auditable removal of income entry",
                previousBalance: prev,
                updatedBalance: prev - oldImpact,
                referenceType: "income_transaction",
                referenceId: id,
                occurredAt: now,
              },
            ]
          : [];

      persistWorkspace({
        ...workspace,
        incomeTransactions: workspace.incomeTransactions.filter((t) => t.id !== id),
        ledger: [...ledgerAddition, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const markExpectedIncomeReceived = useCallback(
    (txId: string, actualDate = todayISO()) => {
      if (!workspace) return;
      const target = workspace.incomeTransactions.find((t) => t.id === txId);
      if (!target || target.status === "received") return;
      const now = new Date().toISOString();
      const prev = getLatestLedgerBalance(workspace);
      const impact = target.isLoanOrTransfer ? target.grossAmount : target.netPersonalIncome;

      const updatedTxs = workspace.incomeTransactions.map((t) =>
        t.id === txId ? { ...t, status: "received" as const, actualReceiptDate: actualDate } : t
      );

      const newLedger: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: target.isLoanOrTransfer ? "loan_received" : "income_received",
        amount: impact,
        signedImpact: impact,
        categoryName: target.sourceName,
        description: `Expected income marked as received (${target.sourceName})`,
        reason: "Converted from expected schedule to actual receipt",
        previousBalance: prev,
        updatedBalance: prev + impact,
        referenceType: "income_transaction",
        referenceId: txId,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        incomeTransactions: updatedTxs,
        ledger: [newLedger, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const upsertAllocation = useCallback(
    (input: {
      id?: string;
      categoryId?: string;
      categoryName: string;
      allocationType: "percentage" | "fixed";
      percentageValue: number;
      fixedAmount: number;
      notes?: string;
    }) => {
      if (!workspace) return;
      const income = calculateIncomeSummary(workspace.incomeTransactions, periodKey)
        .totalActualEarnedIncome;
      const computedAmount =
        input.allocationType === "percentage"
          ? Math.round(((input.percentageValue / 100) * income) * 100) / 100
          : input.fixedAmount;

      const existingIdx = workspace.allocations.findIndex(
        (a) =>
          (input.id && a.id === input.id) ||
          (a.periodKey === periodKey &&
            a.categoryName.toLowerCase() === input.categoryName.toLowerCase())
      );

      const nextAlloc: BudgetAllocation = {
        id: existingIdx >= 0 ? workspace.allocations[existingIdx].id : makeId("alloc"),
        userId: workspace.profile.id,
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        periodKey,
        allocationType: input.allocationType,
        percentageValue: input.allocationType === "percentage" ? input.percentageValue : 0,
        fixedAmount: input.allocationType === "fixed" ? input.fixedAmount : 0,
        computedAmount,
        carryForwardAmount:
          existingIdx >= 0 ? workspace.allocations[existingIdx].carryForwardAmount : 0,
        notes: input.notes,
      };

      const nextAllocations =
        existingIdx >= 0
          ? workspace.allocations.map((a, idx) => (idx === existingIdx ? nextAlloc : a))
          : [...workspace.allocations, nextAlloc];

      const prev = getLatestLedgerBalance(workspace);
      const ledgerEntry: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "allocation_reserved",
        amount: computedAmount,
        signedImpact: 0,
        categoryName: input.categoryName,
        description: `Monthly budget reserved for ${input.categoryName}`,
        reason:
          input.allocationType === "percentage"
            ? `${input.percentageValue}% allocation (not a bank transfer)`
            : `Fixed ₹${input.fixedAmount.toLocaleString("en-IN")} allocation (not a bank transfer)`,
        previousBalance: prev,
        updatedBalance: prev,
        referenceType: "budget_allocation",
        referenceId: nextAlloc.id,
        occurredAt: new Date().toISOString(),
      };

      persistWorkspace({
        ...workspace,
        allocations: nextAllocations,
        ledger: [ledgerEntry, ...workspace.ledger],
      });
    },
    [workspace, periodKey, persistWorkspace]
  );

  const deleteAllocation = useCallback(
    (id: string) => {
      if (!workspace) return;
      persistWorkspace({
        ...workspace,
        allocations: workspace.allocations.filter((a) => a.id !== id),
      });
    },
    [workspace, persistWorkspace]
  );

  const reallocateBetweenCategories = useCallback(
    (fromId: string, toId: string, amount: number, reason?: string) => {
      if (!workspace) return { ok: false, error: "Workspace not loaded." };
      const prev = getLatestLedgerBalance(workspace);
      const result = performBudgetReallocation(
        workspace.allocations,
        fromId,
        toId,
        amount,
        workspace.profile.id,
        prev,
        reason
      );
      if (result.error) return { ok: false, error: result.error };

      persistWorkspace({
        ...workspace,
        allocations: result.updatedAllocations,
        ledger: [result.ledgerEntry, ...workspace.ledger],
      });
      return { ok: true };
    },
    [workspace, persistWorkspace]
  );

  const recordExpensesBatch = useCallback(
    (
      inputs: Array<{
        amount: number;
        categoryId?: string;
        categoryName: string;
        subcategoryName?: string;
        transactionDate: string;
        description: string;
        paymentMethod?: string;
        transactionType?: ExpenseTransactionType;
        entryMethod: EntryMethod;
        fundId?: string;
      }>
    ) => {
      if (!workspace) return;
      const validInputs = inputs.filter((i) => i.amount > 0);
      if (validInputs.length === 0) return;

      const now = new Date().toISOString();
      let runningBalance = getLatestLedgerBalance(workspace);
      const addedExpenses: ExpenseTransaction[] = [];
      const addedLedger: LedgerEntry[] = [];
      let nextFunds = [...workspace.savingsFunds];
      const addedFundTxs = [...workspace.fundTransactions];
      const nextNotifications = [...workspace.notifications];

      for (const input of validInputs) {
        const txPeriod = getPeriodKey(input.transactionDate);
        const matchingAlloc = workspace.allocations.find(
          (a) =>
            a.periodKey === txPeriod &&
            a.categoryName.toLowerCase() === input.categoryName.toLowerCase()
        );

        const expId = makeId("exp");
        const newExpense: ExpenseTransaction = {
          id: expId,
          userId: workspace.profile.id,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          subcategoryName: input.subcategoryName,
          allocationId: matchingAlloc?.id,
          fundId: input.fundId,
          amount: input.amount,
          transactionDate: input.transactionDate,
          description: input.description || input.categoryName,
          paymentMethod: input.paymentMethod,
          transactionType: input.transactionType ?? (input.fundId ? "fund_expense" : "expense"),
          entryMethod: input.entryMethod,
          isCorrected: false,
          createdAt: now,
        };
        addedExpenses.unshift(newExpense);

        const prev = runningBalance;
        runningBalance = prev - input.amount;
        addedLedger.unshift({
          id: makeId("led"),
          userId: workspace.profile.id,
          entryType: "expense_recorded",
          amount: input.amount,
          signedImpact: -input.amount,
          categoryName: input.categoryName,
          description: input.description || `${input.categoryName} expense`,
          reason: input.fundId
            ? `Expense deducted from dedicated fund and recorded (${input.entryMethod})`
            : matchingAlloc
            ? `Deducted from ${matchingAlloc.categoryName} budget (${input.entryMethod} entry)`
            : `Unbudgeted expense recorded (${input.entryMethod} entry)`,
          previousBalance: prev,
          updatedBalance: runningBalance,
          referenceType: "expense_transaction",
          referenceId: expId,
          occurredAt: now,
        });

        if (input.fundId) {
          nextFunds = nextFunds.map((f) =>
            f.id === input.fundId
              ? { ...f, currentBalance: Math.max(0, f.currentBalance - input.amount) }
              : f
          );
          addedFundTxs.unshift({
            id: makeId("ftx"),
            userId: workspace.profile.id,
            fundId: input.fundId,
            transactionKind: "occasion_expense",
            amount: input.amount,
            reason: input.description || "Expense from dedicated fund",
            transactionDate: input.transactionDate,
            linkedExpenseId: expId,
            createdAt: now,
          });
        }

        if (workspace.preferences.alertOverspending && matchingAlloc) {
          const income = calculateIncomeSummary(workspace.incomeTransactions, txPeriod)
            .totalActualEarnedIncome;
          const evalRes = evaluateAllocations(
            workspace.allocations,
            [...addedExpenses, ...workspace.expenses],
            income,
            txPeriod,
            workspace.preferences.carryForwardUnused
          );
          const updatedAlloc = evalRes.items.find((i) => i.id === matchingAlloc.id);
          if (updatedAlloc && updatedAlloc.isOverspent) {
            nextNotifications.unshift({
              id: makeId("notif"),
              userId: workspace.profile.id,
              notificationType: "overspending",
              title: `Budget exceeded: ${updatedAlloc.categoryName}`,
              message: `Spent ₹${updatedAlloc.spentAmount.toLocaleString("en-IN")} against ₹${updatedAlloc.effectiveBudget.toLocaleString("en-IN")} allocated.`,
              isRead: false,
              referenceType: "budget_allocation",
              referenceId: updatedAlloc.id,
              createdAt: now,
            });
          }
        }
      }

      persistWorkspace({
        ...workspace,
        expenses: [...addedExpenses, ...workspace.expenses],
        savingsFunds: nextFunds,
        fundTransactions: addedFundTxs,
        notifications: nextNotifications,
        ledger: [...addedLedger, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const recordExpense = useCallback(
    (input: {
      amount: number;
      categoryId?: string;
      categoryName: string;
      subcategoryName?: string;
      transactionDate: string;
      description: string;
      paymentMethod?: string;
      transactionType?: ExpenseTransactionType;
      entryMethod: EntryMethod;
      fundId?: string;
    }) => {
      recordExpensesBatch([input]);
    },
    [recordExpensesBatch]
  );

  const updateExpense = useCallback(
    (
      id: string,
      patch: Partial<Omit<ExpenseTransaction, "id" | "userId" | "createdAt">>
    ) => {
      if (!workspace) return;
      const existing = workspace.expenses.find((e) => e.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const updated: ExpenseTransaction = {
        ...existing,
        ...patch,
        isCorrected: true,
      };
      const delta = existing.amount - updated.amount; // positive if new expense is smaller
      const prev = getLatestLedgerBalance(workspace);
      const correctionEntry: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "correction",
        amount: Math.abs(delta),
        signedImpact: delta,
        categoryName: updated.categoryName,
        description: `Edited expense (${updated.description || updated.categoryName})`,
        reason: `Expense adjusted from ₹${existing.amount.toLocaleString("en-IN")} to ₹${updated.amount.toLocaleString("en-IN")}`,
        previousBalance: prev,
        updatedBalance: prev + delta,
        referenceType: "expense_transaction",
        referenceId: id,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        expenses: workspace.expenses.map((e) => (e.id === id ? updated : e)),
        ledger: [correctionEntry, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const deleteExpense = useCallback(
    (id: string) => {
      if (!workspace) return;
      const existing = workspace.expenses.find((e) => e.id === id);
      if (!existing) return;
      const now = new Date().toISOString();
      const prev = getLatestLedgerBalance(workspace);

      let nextFunds = workspace.savingsFunds;
      if (existing.fundId) {
        nextFunds = workspace.savingsFunds.map((f) =>
          f.id === existing.fundId
            ? { ...f, currentBalance: f.currentBalance + existing.amount }
            : f
        );
      }

      const correctionEntry: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "correction",
        amount: existing.amount,
        signedImpact: existing.amount,
        categoryName: existing.categoryName,
        description: `Deleted expense (${existing.description || existing.categoryName})`,
        reason: `Removed expense of ₹${existing.amount.toLocaleString("en-IN")} and restored balance`,
        previousBalance: prev,
        updatedBalance: prev + existing.amount,
        referenceType: "expense_transaction",
        referenceId: id,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        expenses: workspace.expenses.filter((e) => e.id !== id),
        savingsFunds: nextFunds,
        ledger: [correctionEntry, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const addCategory = useCallback(
    (input: {
      name: string;
      nameHi?: string;
      parentId?: string;
      groupKey: ExpenseCategory["groupKey"];
      color?: string;
    }) => {
      if (!workspace) return;
      const newCat: ExpenseCategory = {
        id: makeId("cat"),
        userId: workspace.profile.id,
        parentId: input.parentId,
        name: input.name.trim(),
        nameHi: input.nameHi?.trim(),
        groupKey: input.groupKey,
        icon: "tag",
        color: input.color || "#0f766e",
        isSystem: false,
        isActive: true,
        sortOrder: workspace.categories.length + 1,
      };
      persistWorkspace({
        ...workspace,
        categories: [...workspace.categories, newCat],
      });
    },
    [workspace, persistWorkspace]
  );

  const renameCategory = useCallback(
    (id: string, newName: string) => {
      if (!workspace || !newName.trim()) return;
      persistWorkspace({
        ...workspace,
        categories: workspace.categories.map((c) =>
          c.id === id ? { ...c, name: newName.trim() } : c
        ),
      });
    },
    [workspace, persistWorkspace]
  );

  const toggleCategoryActive = useCallback(
    (id: string) => {
      if (!workspace) return;
      persistWorkspace({
        ...workspace,
        categories: workspace.categories.map((c) =>
          c.id === id ? { ...c, isActive: !c.isActive } : c
        ),
      });
    },
    [workspace, persistWorkspace]
  );

  const removeCategory = useCallback(
    (id: string) => {
      if (!workspace) return { ok: false, reason: "Workspace unavailable." };
      const usedIds = new Set<string>();
      for (const e of workspace.expenses) {
        if (e.categoryId) usedIds.add(e.categoryId);
        if (e.subcategoryId) usedIds.add(e.subcategoryId);
      }
      const check = canDeleteCategory(id, workspace.allocations, usedIds);
      if (!check.allowed) {
        return { ok: false, reason: check.reason };
      }
      persistWorkspace({
        ...workspace,
        categories: workspace.categories.filter((c) => c.id !== id),
      });
      return { ok: true };
    },
    [workspace, persistWorkspace]
  );

  const addFamilyMember = useCallback(
    (input: Omit<FamilyMember, "id" | "userId">) => {
      if (!workspace) return;
      const member: FamilyMember = {
        ...input,
        id: makeId("fam"),
        userId: workspace.profile.id,
      };
      persistWorkspace({
        ...workspace,
        familyMembers: [...workspace.familyMembers, member],
      });
    },
    [workspace, persistWorkspace]
  );

  const addSavingsFund = useCallback(
    (input: Omit<SavingsFund, "id" | "userId">) => {
      if (!workspace) return;
      const fund: SavingsFund = {
        ...input,
        id: makeId("fund"),
        userId: workspace.profile.id,
      };
      persistWorkspace({
        ...workspace,
        savingsFunds: [...workspace.savingsFunds, fund],
      });
    },
    [workspace, persistWorkspace]
  );

  const contributeToFund = useCallback(
    (fundId: string, amount: number, reason: string) => {
      if (!workspace || amount <= 0) return;
      const fund = workspace.savingsFunds.find((f) => f.id === fundId);
      if (!fund) return;
      const now = new Date().toISOString();
      const prev = getLatestLedgerBalance(workspace);

      const nextFunds = workspace.savingsFunds.map((f) =>
        f.id === fundId ? { ...f, currentBalance: f.currentBalance + amount } : f
      );
      const nextFundTx = {
        id: makeId("ftx"),
        userId: workspace.profile.id,
        fundId,
        transactionKind: "contribution" as const,
        amount,
        reason: reason || `Contribution to ${fund.name}`,
        transactionDate: todayISO(),
        createdAt: now,
      };
      const newLedger: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "fund_contribution",
        amount,
        signedImpact: -amount,
        categoryName: fund.name,
        description: `Fund contribution: ${fund.name}`,
        reason: reason || "Reserved into dedicated savings fund",
        previousBalance: prev,
        updatedBalance: prev - amount,
        referenceType: "savings_fund",
        referenceId: fundId,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        savingsFunds: nextFunds,
        fundTransactions: [nextFundTx, ...workspace.fundTransactions],
        ledger: [newLedger, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const withdrawFromFund = useCallback(
    (
      fundId: string,
      amount: number,
      reason: string,
      recordAsOccasionExpense = false
    ) => {
      if (!workspace || amount <= 0) {
        return { ok: false, error: "Amount must be greater than zero." };
      }
      const fund = workspace.savingsFunds.find((f) => f.id === fundId);
      if (!fund) return { ok: false, error: "Fund not found." };
      if (fund.currentBalance < amount) {
        return {
          ok: false,
          error: `Insufficient fund balance (₹${fund.currentBalance.toLocaleString("en-IN")}).`,
        };
      }

      const now = new Date().toISOString();
      const today = todayISO();
      const prev = getLatestLedgerBalance(workspace);
      const nextFunds = workspace.savingsFunds.map((f) =>
        f.id === fundId ? { ...f, currentBalance: f.currentBalance - amount } : f
      );

      let nextExpenses = workspace.expenses;
      let linkedExpenseId: string | undefined;

      if (recordAsOccasionExpense) {
        linkedExpenseId = makeId("exp");
        nextExpenses = [
          {
            id: linkedExpenseId,
            userId: workspace.profile.id,
            categoryName:
              fund.fundKind === "birthday_occasion" ? "Family Functions" : fund.name,
            amount,
            transactionDate: today,
            description: reason || `${fund.name} expense`,
            transactionType: "fund_expense",
            entryMethod: "manual",
            fundId,
            isCorrected: false,
            createdAt: now,
          },
          ...workspace.expenses,
        ];
      }

      const nextFundTx = {
        id: makeId("ftx"),
        userId: workspace.profile.id,
        fundId,
        transactionKind: recordAsOccasionExpense
          ? ("occasion_expense" as const)
          : ("withdrawal" as const),
        amount,
        reason: reason || `Withdrawal from ${fund.name}`,
        transactionDate: today,
        linkedExpenseId,
        createdAt: now,
      };

      const newLedger: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "fund_withdrawal",
        amount,
        signedImpact: recordAsOccasionExpense ? 0 : amount,
        categoryName: fund.name,
        description: recordAsOccasionExpense
          ? `Occasion expense paid from ${fund.name}`
          : `Withdrawal from ${fund.name}`,
        reason: reason || "Dedicated fund utilization",
        previousBalance: prev,
        updatedBalance: recordAsOccasionExpense ? prev : prev + amount,
        referenceType: "savings_fund",
        referenceId: fundId,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        savingsFunds: nextFunds,
        fundTransactions: [nextFundTx, ...workspace.fundTransactions],
        expenses: nextExpenses,
        ledger: [newLedger, ...workspace.ledger],
      });
      return { ok: true };
    },
    [workspace, persistWorkspace]
  );

  const addGoal = useCallback(
    (input: Omit<FinancialGoal, "id" | "userId">) => {
      if (!workspace) return;
      const goal: FinancialGoal = {
        ...input,
        id: makeId("goal"),
        userId: workspace.profile.id,
      };
      persistWorkspace({
        ...workspace,
        goals: [...workspace.goals, goal],
      });
    },
    [workspace, persistWorkspace]
  );

  const addCommitment = useCallback(
    (input: Omit<RecurringCommitment, "id" | "userId">) => {
      if (!workspace) return;
      const commitment: RecurringCommitment = {
        ...input,
        id: makeId("com"),
        userId: workspace.profile.id,
      };
      persistWorkspace({
        ...workspace,
        commitments: [...workspace.commitments, commitment],
      });
    },
    [workspace, persistWorkspace]
  );

  const addLiability = useCallback(
    (input: Omit<Liability, "id" | "userId">) => {
      if (!workspace) return;
      const liability: Liability = {
        ...input,
        id: makeId("liab"),
        userId: workspace.profile.id,
      };
      persistWorkspace({
        ...workspace,
        liabilities: [...workspace.liabilities, liability],
      });
    },
    [workspace, persistWorkspace]
  );

  const recordLiabilityPayment = useCallback(
    (liabilityId: string, amount: number) => {
      if (!workspace || amount <= 0) return;
      const liab = workspace.liabilities.find((l) => l.id === liabilityId);
      if (!liab) return;
      const now = new Date().toISOString();
      const prev = getLatestLedgerBalance(workspace);
      const expId = makeId("exp");

      const nextLiabilities = workspace.liabilities.map((l) =>
        l.id === liabilityId
          ? { ...l, outstandingAmount: Math.max(0, l.outstandingAmount - amount) }
          : l
      );

      const newExpense: ExpenseTransaction = {
        id: expId,
        userId: workspace.profile.id,
        categoryName: "EMI",
        amount,
        transactionDate: todayISO(),
        description: `${liab.name} EMI / Repayment`,
        transactionType: "debt_payment",
        entryMethod: "manual",
        isCorrected: false,
        createdAt: now,
      };

      const newLedger: LedgerEntry = {
        id: makeId("led"),
        userId: workspace.profile.id,
        entryType: "expense_recorded",
        amount,
        signedImpact: -amount,
        categoryName: "Debt Management",
        description: `Repayment toward ${liab.name}`,
        reason: `${liab.isBusinessLiability ? "Business" : "Personal"} liability reduced by ₹${amount.toLocaleString("en-IN")}`,
        previousBalance: prev,
        updatedBalance: prev - amount,
        referenceType: "liability",
        referenceId: liabilityId,
        occurredAt: now,
      };

      persistWorkspace({
        ...workspace,
        liabilities: nextLiabilities,
        expenses: [newExpense, ...workspace.expenses],
        ledger: [newLedger, ...workspace.ledger],
      });
    },
    [workspace, persistWorkspace]
  );

  const updatePreferences = useCallback(
    (patch: Partial<UserPreferences>) => {
      if (!workspace) return;
      persistWorkspace({
        ...workspace,
        preferences: { ...workspace.preferences, ...patch },
      });
    },
    [workspace, persistWorkspace]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      if (!workspace) return;
      persistWorkspace({
        ...workspace,
        notifications: workspace.notifications.map((n) =>
          n.id === id ? { ...n, isRead: true } : n
        ),
      });
    },
    [workspace, persistWorkspace]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!workspace) return;
    persistWorkspace({
      ...workspace,
      notifications: workspace.notifications.map((n) => ({ ...n, isRead: true })),
    });
  }, [workspace, persistWorkspace]);

  const value: FinanceContextValue = {
    isLoading,
    storageMode,
    isSupabaseReady: supabaseReady,
    isDemoSession,
    storagePersisted,
    storageError,
    clearStorageError: () => setStorageError(null),
    workspace,
    periodKey,
    setPeriodKey,
    authError,
    clearAuthError: () => setAuthError(null),
    pwa,
    hasUnsavedChanges,
    setHasUnsavedChanges,
    googleDriveConfigured,
    googleTokenActive,
    backupMeta,
    sessionEncryptionPassword,
    setSessionEncryptionPassword,
    connectGoogleDrive,
    disconnectGoogleDrive,
    backupToGoogleDriveNow,
    fetchGoogleDriveBackupText,
    toggleAutoBackup,
    setBackupEncryptionEnabled,
    recordLocalBackupHistory,
    restoreWorkspaceFromBackup,
    signIn,
    signUp,
    signOut,
    enterDemoMode,
    resetDemoMode,
    saveOnboardingProgress,
    completeOnboarding,
    addIncomeSource,
    updateIncomeSource,
    deleteIncomeSource,
    recordIncomeTransaction,
    updateIncomeTransaction,
    deleteIncomeTransaction,
    markExpectedIncomeReceived,
    upsertAllocation,
    deleteAllocation,
    reallocateBetweenCategories,
    recordExpense,
    recordExpensesBatch,
    updateExpense,
    deleteExpense,
    addCategory,
    renameCategory,
    toggleCategoryActive,
    removeCategory,
    addFamilyMember,
    addSavingsFund,
    contributeToFund,
    withdrawFromFund,
    addGoal,
    addCommitment,
    addLiability,
    recordLiabilityPayment,
    updatePreferences,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceContextValue {
  const ctx = useContext(FinanceContext);
  if (!ctx) {
    throw new Error("useFinance must be used inside FinanceProvider");
  }
  return ctx;
}

export function useDashboardSnapshot() {
  const { workspace, periodKey } = useFinance();
  return useMemo(
    () => (workspace ? calculateDashboardSnapshot(workspace, periodKey) : null),
    [workspace, periodKey]
  );
}
