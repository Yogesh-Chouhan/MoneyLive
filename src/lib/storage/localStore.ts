import { buildDefaultCategoriesForUser } from "@/lib/finance/categories";
import { createEmptyOnboardingDraft } from "@/lib/onboarding/catalog";
import { createDemoWorkspace, type DemoPersonaKey } from "./demoSeed";
import {
  idbClearSession,
  idbGetSession,
  idbGetUsers,
  idbLoadWorkspace,
  idbSaveUser,
  idbSaveWorkspace,
  idbSetSession,
  migrateLegacyLocalStorageToIdb,
} from "./indexedDb";
import type { UserWorkspaceData } from "@/types/finance";

export interface LocalUserRecord {
  id: string;
  email: string;
  fullName: string;
  passwordHash: string;
  createdAt: string;
}

const USERS_KEY = "arthasetu_local_users_v1";
const SESSION_KEY = "arthasetu_local_session_v1";
const WORKSPACE_PREFIX = "arthasetu_ws_v1_";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function simpleHash(input: string): string {
  // Deterministic lightweight hash for local sandbox isolation only (not used when Supabase Auth is active)
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `lh_${(h >>> 0).toString(16)}`;
}

export function getLocalUsers(): LocalUserRecord[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(USERS_KEY);
    return raw ? (JSON.parse(raw) as LocalUserRecord[]) : [];
  } catch {
    return [];
  }
}

export function getLocalSession(): { userId: string; email: string; isDemo: boolean } | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearLocalSession(): void {
  if (!isBrowser()) return;
  window.localStorage.removeItem(SESSION_KEY);
}

export function createEmptyWorkspace(
  userId: string,
  email: string,
  fullName: string
): UserWorkspaceData {
  const now = new Date().toISOString();
  return {
    profile: {
      id: userId,
      email,
      fullName,
      displayName: fullName.split(" ")[0] || email.split("@")[0],
      currency: "INR",
      onboardingCompleted: false,
      onboardingStep: 1,
      onboardingDraft: { ...createEmptyOnboardingDraft(), fullName },
      businessModeEnabled: false,
      createdAt: now,
      updatedAt: now,
    },
    roles: [],
    preferences: {
      language: "en",
      theme: "light",
      budgetingMethod: "mixed",
      budgetingPeriod: "monthly",
      carryForwardUnused: true,
      remindExpenses: true,
      remindBills: true,
      remindBirthdays: true,
      remindGoals: true,
      remindMonthlyReport: true,
      alertOverspending: true,
    },
    incomeSources: [],
    incomeTransactions: [],
    categories: buildDefaultCategoriesForUser(userId),
    allocations: [],
    expenses: [],
    familyMembers: [],
    savingsFunds: [],
    fundTransactions: [],
    goals: [],
    commitments: [],
    liabilities: [],
    notifications: [],
    ledger: [],
  };
}

export function registerLocalUser(
  email: string,
  password: string,
  fullName: string
): { user?: LocalUserRecord; workspace?: UserWorkspaceData; error?: string } {
  if (!isBrowser()) return { error: "Local storage is unavailable." };
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password || password.length < 6) {
    return { error: "Enter a valid email and a password of at least 6 characters." };
  }

  const users = getLocalUsers();
  if (users.some((u) => u.email === normalizedEmail)) {
    return { error: "An account with this email already exists in Local Sandbox." };
  }

  const newUser: LocalUserRecord = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    email: normalizedEmail,
    fullName: fullName.trim() || normalizedEmail.split("@")[0],
    passwordHash: simpleHash(`${normalizedEmail}:${password}`),
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  window.localStorage.setItem(USERS_KEY, JSON.stringify(users));

  const workspace = createEmptyWorkspace(newUser.id, newUser.email, newUser.fullName);
  saveLocalWorkspace(newUser.id, workspace);
  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ userId: newUser.id, email: newUser.email, isDemo: false })
  );

  return { user: newUser, workspace };
}

export function loginLocalUser(
  email: string,
  password: string
): { user?: LocalUserRecord; workspace?: UserWorkspaceData; error?: string } {
  if (!isBrowser()) return { error: "Local storage is unavailable." };
  const normalizedEmail = email.trim().toLowerCase();
  const users = getLocalUsers();
  const user = users.find((u) => u.email === normalizedEmail);
  if (!user || user.passwordHash !== simpleHash(`${normalizedEmail}:${password}`)) {
    return { error: "Invalid email or password in Local Sandbox." };
  }

  const workspace =
    loadLocalWorkspace(user.id) ??
    createEmptyWorkspace(user.id, user.email, user.fullName);

  window.localStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ userId: user.id, email: user.email, isDemo: false })
  );
  return { user, workspace };
}

export function enterLocalDemo(persona: DemoPersonaKey = "teacher_business"): UserWorkspaceData {
  const demoId = `demo-${persona}`;
  let existing = loadLocalWorkspace(demoId);
  if (!existing) {
    existing = createDemoWorkspace(persona, demoId);
    saveLocalWorkspace(demoId, existing);
  }
  if (isBrowser()) {
    window.localStorage.setItem(
      SESSION_KEY,
      JSON.stringify({
        userId: demoId,
        email: existing.profile.email,
        isDemo: true,
      })
    );
  }
  return existing;
}

export function resetLocalDemo(persona: DemoPersonaKey = "teacher_business"): UserWorkspaceData {
  const demoId = `demo-${persona}`;
  const fresh = createDemoWorkspace(persona, demoId);
  saveLocalWorkspace(demoId, fresh);
  return fresh;
}

export function loadLocalWorkspace(userId: string): UserWorkspaceData | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(`${WORKSPACE_PREFIX}${userId}`);
    return raw ? (JSON.parse(raw) as UserWorkspaceData) : null;
  } catch {
    return null;
  }
}

export function saveLocalWorkspace(userId: string, workspace: UserWorkspaceData): void {
  if (!isBrowser()) return;
  window.localStorage.setItem(`${WORKSPACE_PREFIX}${userId}`, JSON.stringify(workspace));
}

// ============================================================================
// IndexedDB-Primary Async Persistence (with Legacy Migration & Safe Errors)
// ============================================================================

export async function initPrimaryStorage(): Promise<void> {
  await migrateLegacyLocalStorageToIdb();
}

export async function loadSessionPrimary(): Promise<{
  userId: string;
  email: string;
  isDemo: boolean;
} | null> {
  try {
    await migrateLegacyLocalStorageToIdb();
    const s = await idbGetSession();
    if (s) return { userId: s.userId, email: s.email, isDemo: s.isDemo };
  } catch {
    // Fallback if IndexedDB unavailable
  }
  return getLocalSession();
}

export async function clearSessionPrimary(): Promise<void> {
  try {
    await idbClearSession();
  } catch {
    // ignore
  }
  clearLocalSession();
}

export async function loadWorkspacePrimary(userId: string): Promise<UserWorkspaceData | null> {
  try {
    const ws = await idbLoadWorkspace(userId);
    if (ws) return ws;
  } catch {
    // Fallback if IndexedDB unavailable
  }
  return loadLocalWorkspace(userId);
}

export async function saveWorkspacePrimary(
  userId: string,
  workspace: UserWorkspaceData
): Promise<{ ok: boolean; error?: string }> {
  try {
    await idbSaveWorkspace(workspace);
    return { ok: true };
  } catch (err) {
    // Never pretend success if IndexedDB write fails
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to save financial records to IndexedDB.",
    };
  }
}

export async function registerUserPrimary(
  email: string,
  password: string,
  fullName: string
): Promise<{ user?: LocalUserRecord; workspace?: UserWorkspaceData; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !password || password.length < 6) {
    return { error: "Enter a valid email and a password of at least 6 characters." };
  }

  try {
    await migrateLegacyLocalStorageToIdb();
    const users = await idbGetUsers();
    if (users.some((u) => u.email === normalizedEmail)) {
      return { error: "An account with this email already exists on this device." };
    }

    const newUser: LocalUserRecord = {
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      email: normalizedEmail,
      fullName: fullName.trim() || normalizedEmail.split("@")[0],
      passwordHash: simpleHash(`${normalizedEmail}:${password}`),
      createdAt: new Date().toISOString(),
    };

    await idbSaveUser(newUser);
    const workspace = createEmptyWorkspace(newUser.id, newUser.email, newUser.fullName);
    await idbSaveWorkspace(workspace);
    await idbSetSession({ userId: newUser.id, email: newUser.email, isDemo: false });
    return { user: newUser, workspace };
  } catch (err) {
    return {
      error:
        err instanceof Error
          ? err.message
          : "Failed to register user in IndexedDB.",
    };
  }
}

export async function loginUserPrimary(
  email: string,
  password: string
): Promise<{ user?: LocalUserRecord; workspace?: UserWorkspaceData; error?: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    await migrateLegacyLocalStorageToIdb();
    const users = await idbGetUsers();
    const user = users.find((u) => u.email === normalizedEmail);
    if (!user || user.passwordHash !== simpleHash(`${normalizedEmail}:${password}`)) {
      return { error: "Invalid email or password." };
    }

    const workspace =
      (await idbLoadWorkspace(user.id)) ??
      createEmptyWorkspace(user.id, user.email, user.fullName);
    await idbSaveWorkspace(workspace);
    await idbSetSession({ userId: user.id, email: user.email, isDemo: false });
    return { user, workspace };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to read account from IndexedDB.",
    };
  }
}

export async function enterDemoPrimary(
  persona: DemoPersonaKey = "teacher_business"
): Promise<{ workspace?: UserWorkspaceData; error?: string }> {
  const demoId = `demo-${persona}`;
  try {
    await migrateLegacyLocalStorageToIdb();
    let existing = await idbLoadWorkspace(demoId);
    if (!existing) {
      existing = createDemoWorkspace(persona, demoId);
      await idbSaveWorkspace(existing);
    }
    await idbSetSession({
      userId: demoId,
      email: existing.profile.email,
      isDemo: true,
    });
    return { workspace: existing };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to open demo workspace in IndexedDB.",
    };
  }
}

export async function resetDemoPrimary(
  persona: DemoPersonaKey = "teacher_business"
): Promise<{ workspace?: UserWorkspaceData; error?: string }> {
  const demoId = `demo-${persona}`;
  try {
    const fresh = createDemoWorkspace(persona, demoId);
    await idbSaveWorkspace(fresh);
    await idbSetSession({
      userId: demoId,
      email: fresh.profile.email,
      isDemo: true,
    });
    return { workspace: fresh };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to reset demo workspace.",
    };
  }
}
