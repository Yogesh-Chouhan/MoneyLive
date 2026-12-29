import { describe, expect, it, beforeEach } from "vitest";
import { canDeleteCategory } from "@/lib/finance/categories";
import { createDemoWorkspace } from "./demoSeed";
import {
  loginLocalUser,
  registerLocalUser,
  loadLocalWorkspace,
  saveLocalWorkspace,
} from "./localStore";
import { calculateDashboardSnapshot } from "@/lib/finance/accounting";

// Minimal localStorage mock for Node Vitest environment
function installLocalStorageMock() {
  const store = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
  };
  Object.defineProperty(globalThis, "window", {
    value: { localStorage: mockStorage },
    configurable: true,
    writable: true,
  });
}

describe("Data Isolation, Persistence, Demo Integrity & Category Protection", () => {
  beforeEach(() => {
    installLocalStorageMock();
  });

  it("isolates user workspaces and persists across logout/login", () => {
    const u1 = registerLocalUser("user1@example.com", "secret12", "User One");
    const u2 = registerLocalUser("user2@example.com", "secret34", "User Two");
    expect(u1.error).toBeUndefined();
    expect(u2.error).toBeUndefined();
    expect(u1.user!.id).not.toBe(u2.user!.id);

    // Modify user1 workspace
    const ws1 = u1.workspace!;
    ws1.expenses.push({
      id: "exp-u1",
      userId: u1.user!.id,
      categoryName: "Petrol",
      amount: 400,
      transactionDate: "2026-12-20",
      description: "U1 fuel",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: "2026-12-20T10:00:00Z",
    });
    saveLocalWorkspace(u1.user!.id, ws1);

    // Verify User 2 cannot see User 1's expense
    const ws2 = loadLocalWorkspace(u2.user!.id)!;
    expect(ws2.expenses).toHaveLength(0);

    // Verify User 1 data persists on re-login
    const login1 = loginLocalUser("user1@example.com", "secret12");
    expect(login1.workspace?.expenses).toHaveLength(1);
    expect(login1.workspace?.expenses[0].amount).toBe(400);
  });

  it("blocks deleting categories with historical transactions", () => {
    const blocked = canDeleteCategory("cat-petrol", [], new Set(["cat-petrol"]));
    expect(blocked.allowed).toBe(false);

    const allowed = canDeleteCategory("cat-unused", [], new Set(["cat-petrol"]));
    expect(allowed.allowed).toBe(true);
  });

  it("builds consistent demo persona reports matching transactions", () => {
    const demo = createDemoWorkspace("teacher_business", "demo-1");
    const snap = calculateDashboardSnapshot(demo);
    // School Salary 42000 + Coaching (24000 - 6000 = 18000) = 60000 actual; 8000 expected excluded
    expect(snap.incomeSummary.totalActualEarnedIncome).toBe(60000);
    expect(snap.incomeSummary.totalExpectedIncome).toBe(8000);
    expect(snap.incomeSummary.totalBusinessRevenue).toBe(24000);
    expect(snap.incomeSummary.totalBusinessProfit).toBe(18000);
    expect(snap.upcomingBirthdays.length).toBe(2);
  });
});
