"use client";

import React, { useState } from "react";
import {
  RefreshCw,
  UserCog,
  LogOut,
  Download,
  Upload,
  Cloud,
  CloudOff,
  Shield,
  Lock,
  Smartphone,
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertTriangle,
  History,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  parseAndValidateBackup,
  serializeBackupForStorage,
  type BackupPreviewSummary,
} from "@/lib/backup/backupPayload";
import type {
  BudgetingMethod,
  BudgetingPeriod,
  LanguageCode,
  ThemeMode,
  UserWorkspaceData,
} from "@/types/finance";

export function SettingsModule({
  onEditOnboarding,
}: {
  onEditOnboarding: () => void;
}) {
  const {
    workspace,
    storageMode,
    isDemoSession,
    storagePersisted,
    pwa,
    hasUnsavedChanges,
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
    updatePreferences,
    resetDemoMode,
    signOut,
  } = useFinance();

  const [installFeedback, setInstallFeedback] = useState<string | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);
  const [backupBusy, setBackupBusy] = useState(false);

  // Encryption password setup UI (strictly in-memory)
  const [pwInput, setPwInput] = useState(sessionEncryptionPassword);
  const [pwConfirm, setPwConfirm] = useState(sessionEncryptionPassword);
  const [pwNotice, setPwNotice] = useState<string | null>(null);

  // Restore Preview & Confirmation State
  const [pendingRawBackupText, setPendingRawBackupText] = useState<string | null>(null);
  const [pendingDecryptPw, setPendingDecryptPw] = useState("");
  const [needsDecryptPw, setNeedsDecryptPw] = useState(false);
  const [restorePreview, setRestorePreview] = useState<{
    preview: BackupPreviewSummary;
    workspace: UserWorkspaceData;
  } | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  if (!workspace) return null;

  async function handleInstall() {
    const res = await pwa.installApp();
    setInstallFeedback(res.message);
  }

  async function handleBackupNow() {
    setBackupBusy(true);
    setBackupFeedback(null);
    const res = await backupToGoogleDriveNow(
      backupMeta?.encryptionEnabled ? sessionEncryptionPassword : undefined
    );
    setBackupFeedback(res.message);
    setBackupBusy(false);
  }

  async function handleExportJson(encrypted: boolean) {
    setBackupFeedback(null);
    try {
      if (encrypted && !sessionEncryptionPassword) {
        setBackupFeedback(
          "Set your Backup Encryption Password under Privacy & Security first."
        );
        return;
      }
      const { content } = await serializeBackupForStorage(workspace!, {
        encrypt: encrypted,
        password: sessionEncryptionPassword,
      });
      const blob = new Blob([content], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = encrypted
        ? `MoneyLive_Backup_${stamp}.encrypted.json`
        : `MoneyLive_Backup_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);

      const msg = encrypted
        ? "Encrypted JSON backup downloaded cleanly."
        : "JSON backup downloaded cleanly.";
      await recordLocalBackupHistory(encrypted, "success", msg);
      setBackupFeedback(msg);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Local backup export failed.";
      await recordLocalBackupHistory(encrypted, "failed", msg);
      setBackupFeedback(msg);
    }
  }

  async function inspectRawBackup(rawText: string, pw?: string) {
    setRestoreError(null);
    setRestorePreview(null);
    const res = await parseAndValidateBackup(rawText, pw);
    if (res.ok) {
      setNeedsDecryptPw(false);
      setRestorePreview({ preview: res.preview, workspace: res.workspace });
    } else if (res.needsPassword) {
      setPendingRawBackupText(rawText);
      setNeedsDecryptPw(true);
      setRestoreError(res.message);
    } else {
      setNeedsDecryptPw(false);
      setPendingRawBackupText(null);
      setRestoreError(res.message);
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      setPendingRawBackupText(text);
      setPendingDecryptPw("");
      await inspectRawBackup(text);
    } catch {
      setRestoreError("Could not read the selected file.");
    }
  }

  async function handleFetchDriveBackup() {
    setBackupBusy(true);
    setRestoreError(null);
    setBackupFeedback(null);
    const res = await fetchGoogleDriveBackupText();
    setBackupBusy(false);
    if (!res.ok || !res.rawText) {
      setRestoreError(res.message);
      return;
    }
    setPendingRawBackupText(res.rawText);
    setPendingDecryptPw("");
    await inspectRawBackup(res.rawText);
  }

  async function handleConfirmRestore() {
    if (!restorePreview) return;
    const res = await restoreWorkspaceFromBackup(restorePreview.workspace);
    if (res.ok) {
      setRestorePreview(null);
      setPendingRawBackupText(null);
      setPendingDecryptPw("");
      setBackupFeedback(res.message);
    } else {
      setRestoreError(res.message);
    }
  }

  function handleSaveSessionEncryptionPassword(e: React.FormEvent) {
    e.preventDefault();
    setPwNotice(null);
    if (pwInput.length < 4) {
      setPwNotice("Encryption password must be at least 4 characters.");
      return;
    }
    if (pwInput !== pwConfirm) {
      setPwNotice("Passwords do not match.");
      return;
    }
    setSessionEncryptionPassword(pwInput);
    void setBackupEncryptionEnabled(true);
    setPwNotice(
      "Encryption active for this session (never stored on server, IndexedDB, or Google Drive)."
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Profile, Backup &amp; App Settings
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage offline storage, PWA updates, encrypted Google Drive backups, local JSON recovery, and preferences.
        </p>
      </div>

      {/* Profile Summary Card */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="font-bold text-lg">{workspace.profile.fullName}</div>
          <div className="text-xs text-slate-500">
            {workspace.profile.email} • Active roles:{" "}
            {workspace.roles.length > 0 ? workspace.roles.join(", ") : "Standard"}
          </div>
          <div className="text-xs text-teal-700 dark:text-teal-400 mt-1">
            Primary Local Database: IndexedDB (
            {storagePersisted ? "Persistent Storage Granted" : "Standard Browser Storage"})
            {storageMode === "supabase" && !isDemoSession ? " + Supabase Cloud Sync" : ""}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onEditOnboarding}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
          >
            <UserCog className="w-4 h-4" />
            <span>Edit Onboarding Profile</span>
          </button>

          {isDemoSession && (
            <button
              type="button"
              onClick={() => void resetDemoMode("teacher_business")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Demo Data</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-red-300 dark:border-red-800 text-red-600 text-xs font-medium"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: APPLICATION (PWA & UPDATES) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="font-semibold text-base flex items-center gap-2">
          <Smartphone className="w-4 h-4 text-teal-600" />
          <span>Application</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-slate-500">Application Version</div>
            <div className="font-bold text-sm mt-1">v{pwa.appVersion}</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              {pwa.swRegistered ? "Offline Cache Active" : "Caching on production build"}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-slate-500">Offline Status</div>
            <div className="font-bold text-sm mt-1 flex items-center gap-1.5">
              {pwa.isOnline ? (
                <>
                  <Wifi className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700 dark:text-emerald-400">Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-4 h-4 text-amber-600" />
                  <span className="text-amber-700 dark:text-amber-400">Offline Mode</span>
                </>
              )}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              All IndexedDB operations work offline
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 flex flex-col justify-between">
            <div className="text-slate-500">Install MoneyLive</div>
            <button
              type="button"
              onClick={() => void handleInstall()}
              className="mt-2 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold"
            >
              {pwa.isInstalled ? "Installed on Device" : "Install MoneyLive"}
            </button>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3 flex flex-col justify-between">
            <div className="text-slate-500">App Updates</div>
            <button
              type="button"
              disabled={pwa.checkingUpdate}
              onClick={() => void pwa.checkForUpdates()}
              className="mt-2 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold"
            >
              {pwa.checkingUpdate ? "Checking..." : "Check for Updates"}
            </button>
          </div>
        </div>

        {(installFeedback || pwa.updateMessage) && (
          <div className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 text-xs">
            {installFeedback || pwa.updateMessage}
          </div>
        )}

        {pwa.updateAvailable && (
          <div className="rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-300 dark:border-teal-800 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <strong>New app version ready!</strong> Updating code preserves all IndexedDB financial records.
              {hasUnsavedChanges && (
                <span className="block text-amber-700 dark:text-amber-300 mt-0.5">
                  You have an active unsaved form — finish saving or confirm reload below.
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => pwa.applyUpdate(hasUnsavedChanges, pwa.pendingSafeReload)}
              className="px-4 py-2 rounded-xl bg-teal-700 text-white font-semibold"
            >
              {pwa.pendingSafeReload ? "Confirm Reload Now" : "Update Now"}
            </button>
          </div>
        )}
      </div>

      {/* SECTION 2: DATA & BACKUP (GOOGLE DRIVE + LOCAL JSON) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Cloud className="w-4 h-4 text-teal-600" />
              <span>Data &amp; Backup (Google Drive + Local JSON)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Optional personal backup to your own Google Drive folder{" "}
              <code className="font-mono">MoneyLive Backups/MoneyLive_Backup.json</code> using minimal{" "}
              <code className="font-mono">drive.file</code> scope.
            </p>
          </div>

          {backupMeta?.googleConnected ? (
            <button
              type="button"
              onClick={() => void disconnectGoogleDrive()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-300 dark:border-red-800 text-red-600 text-xs font-semibold"
            >
              <CloudOff className="w-3.5 h-3.5" />
              <span>Disconnect Google ({backupMeta.googleEmail || "Connected"})</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!googleDriveConfigured}
              onClick={async () => {
                const res = await connectGoogleDrive();
                setBackupFeedback(res.message);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Connect Google Account</span>
            </button>
          )}
        </div>

        {!googleDriveConfigured && (
          <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200">
            <strong>Google Drive OAuth Setup Required:</strong> Set{" "}
            <code className="font-mono">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> in{" "}
            <code className="font-mono">.env.local</code> (or GitHub Actions Variables) to enable Google Drive backups. Local JSON backup &amp; IndexedDB work normally without Google login.
          </div>
        )}

        {/* Status Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-slate-500">Google Connection</div>
            <div className="font-semibold mt-1">
              {backupMeta?.googleConnected
                ? googleTokenActive
                  ? `Authorized (${backupMeta.googleEmail || "Ready"})`
                  : `Linked (${backupMeta.googleEmail || "Reconnect if expired"})`
                : "Not Connected (Optional)"}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-slate-500">Last Successful Backup</div>
            <div className="font-semibold mt-1">
              {backupMeta?.lastBackupAt
                ? new Date(backupMeta.lastBackupAt).toLocaleString("en-IN")
                : "No cloud backup yet"}
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-3">
            <div className="text-slate-500">Backup Status</div>
            <div className="font-semibold mt-1 capitalize flex items-center gap-1.5">
              {backupMeta?.lastBackupStatus === "success" && (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              )}
              {backupMeta?.lastBackupStatus === "failed" && (
                <AlertTriangle className="w-3.5 h-3.5 text-red-600" />
              )}
              <span>{backupMeta?.lastBackupStatus ?? "idle"}</span>
            </div>
          </div>
        </div>

        {/* Cloud & Local Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={backupBusy || !googleDriveConfigured}
            onClick={() => void handleBackupNow()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Cloud className="w-3.5 h-3.5" />
            <span>{backupBusy ? "Backing up..." : "Backup Now (Google Drive)"}</span>
          </button>

          <button
            type="button"
            disabled={backupBusy || !googleDriveConfigured}
            onClick={() => void handleFetchDriveBackup()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 disabled:opacity-50 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Restore from Google Drive</span>
          </button>

          <button
            type="button"
            onClick={() => void handleExportJson(false)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON Backup</span>
          </button>

          {backupMeta?.encryptionEnabled && (
            <button
              type="button"
              onClick={() => void handleExportJson(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-teal-400 text-teal-800 dark:text-teal-300 text-xs font-semibold"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Export Encrypted (.json)</span>
            </button>
          )}

          <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON Backup</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleImportFile(e)}
              className="hidden"
            />
          </label>
        </div>

        {/* Auto Backup Toggle */}
        <label className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(backupMeta?.autoBackupEnabled)}
            disabled={!backupMeta?.googleConnected}
            onChange={(e) => void toggleAutoBackup(e.target.checked)}
          />
          <div>
            <div className="font-semibold text-sm">Automatic Backup</div>
            <div className="text-slate-500">
              Automatically sync changes to Google Drive (debounced) when internet is available and authorized.
            </div>
          </div>
        </label>

        {(backupFeedback || backupMeta?.lastBackupMessage) && (
          <div className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 text-xs">
            {backupFeedback || backupMeta?.lastBackupMessage}
          </div>
        )}

        {/* Encrypted Backup Decryption Prompt */}
        {needsDecryptPw && pendingRawBackupText && (
          <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 space-y-3 text-xs">
            <div className="font-semibold text-sm">Enter Backup Decryption Password</div>
            <div className="flex flex-wrap gap-2">
              <input
                type="password"
                value={pendingDecryptPw}
                onChange={(e) => setPendingDecryptPw(e.target.value)}
                placeholder="Backup encryption password"
                className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => void inspectRawBackup(pendingRawBackupText, pendingDecryptPw)}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white font-semibold"
              >
                Unlock &amp; Preview
              </button>
            </div>
          </div>
        )}

        {restoreError && (
          <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
            {restoreError}
          </div>
        )}

        {/* Restore Preview & Explicit Confirmation */}
        {restorePreview && (
          <div className="rounded-2xl border-2 border-teal-600 bg-teal-50/40 dark:bg-teal-950/20 p-4 space-y-3 text-xs">
            <div className="font-bold text-sm text-slate-900 dark:text-white">
              Backup Preview — Confirm Before Overwriting Current Records
            </div>
            <div className="text-amber-800 dark:text-amber-200">
              Backup Restore करने से पहले मौजूदा डेटा का Backup बना लें। (Export your current JSON backup before overwriting if needed.)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2">
                <div className="text-slate-500">Profile</div>
                <div className="font-semibold">{restorePreview.preview.ownerName}</div>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2">
                <div className="text-slate-500">Exported At</div>
                <div className="font-semibold">
                  {new Date(restorePreview.preview.exportedAt).toLocaleString("en-IN")}
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2">
                <div className="text-slate-500">Income / Expenses</div>
                <div className="font-semibold">
                  {restorePreview.preview.counts.incomeTransactions} /{" "}
                  {restorePreview.preview.counts.expenses}
                </div>
              </div>
              <div className="rounded-lg bg-white dark:bg-slate-900 p-2">
                <div className="text-slate-500">Funds / Goals</div>
                <div className="font-semibold">
                  {restorePreview.preview.counts.savingsFunds} /{" "}
                  {restorePreview.preview.counts.goals}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRestorePreview(null)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRestore()}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white font-semibold"
              >
                Confirm &amp; Overwrite Local Data
              </button>
            </div>
          </div>
        )}

        {/* Backup History */}
        {backupMeta && backupMeta.history.length > 0 && (
          <div className="pt-2">
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5 mb-2">
              <History className="w-3.5 h-3.5" />
              <span>Backup History ({backupMeta.history.length})</span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
              {backupMeta.history.slice(0, 6).map((h) => (
                <div
                  key={h.id}
                  className="flex items-center justify-between rounded-lg bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  <div>
                    <span className="font-medium capitalize">
                      {h.destination.replace("_", " ")}
                    </span>{" "}
                    • {h.message}
                  </div>
                  <div className="text-slate-500">
                    {new Date(h.timestamp).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* SECTION 3: PRIVACY & SECURITY (AES-GCM CLIENT ENCRYPTION) */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="font-semibold text-base flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal-600" />
          <span>Privacy &amp; Security (Client-Side AES-GCM Encryption)</span>
        </h3>

        <label className="flex items-center gap-3 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(backupMeta?.encryptionEnabled)}
            onChange={(e) => void setBackupEncryptionEnabled(e.target.checked)}
          />
          <span className="font-medium">
            Encrypt backups using AES-GCM-256 before uploading to Google Drive
          </span>
        </label>

        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200">
          <strong>Important:</strong> Your encryption password and derived key are{" "}
          <strong>never stored</strong> on any server, IndexedDB, or Google Drive. If you forget
          your encryption password, encrypted backups cannot be decrypted or restored.
        </div>

        <form onSubmit={handleSaveSessionEncryptionPassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            type="password"
            value={pwInput}
            onChange={(e) => setPwInput(e.target.value)}
            placeholder="Backup encryption password"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <input
            type="password"
            value={pwConfirm}
            onChange={(e) => setPwConfirm(e.target.value)}
            placeholder="Confirm password"
            className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-semibold px-4 py-2"
          >
            Set Session Encryption Password
          </button>
        </form>

        {pwNotice && <div className="text-xs text-teal-700 dark:text-teal-400">{pwNotice}</div>}
      </div>

      {/* SECTION 4: DISPLAY & BUDGETING PREFERENCES */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="font-semibold text-base">Display &amp; Budgeting Preferences</h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Language</label>
            <select
              value={workspace.preferences.language}
              onChange={(e) =>
                updatePreferences({ language: e.target.value as LanguageCode })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="en">English</option>
              <option value="hi">हिंदी (Hindi)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Theme</label>
            <select
              value={workspace.preferences.theme}
              onChange={(e) => updatePreferences({ theme: e.target.value as ThemeMode })}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="light">Light Mode</option>
              <option value="dark">Dark Mode</option>
              <option value="system">System Default</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Allocation Method</label>
            <select
              value={workspace.preferences.budgetingMethod}
              onChange={(e) =>
                updatePreferences({ budgetingMethod: e.target.value as BudgetingMethod })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="mixed">Mixed (Fixed + %)</option>
              <option value="percentage">Percentage-based</option>
              <option value="fixed">Fixed-amount</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Budget Period</label>
            <select
              value={workspace.preferences.budgetingPeriod}
              onChange={(e) =>
                updatePreferences({ budgetingPeriod: e.target.value as BudgetingPeriod })
              }
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="monthly">Monthly</option>
              <option value="weekly">Weekly</option>
              <option value="custom">Custom</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          {(
            [
              ["carryForwardUnused", "Carry forward unused category balances"],
              ["remindExpenses", "Expense logging reminders"],
              ["remindBills", "Upcoming bill due reminders"],
              ["remindBirthdays", "Birthday & occasion reminders"],
              ["remindGoals", "Savings goal progress reminders"],
              ["alertOverspending", "Budget overspending alerts"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm cursor-pointer"
            >
              <input
                type="checkbox"
                checked={workspace.preferences[key]}
                onChange={(e) => updatePreferences({ [key]: e.target.checked })}
              />
              <span>{label}</span>
            </label>
          ))}
        </div>
      </div>
    </div>
  );
}
