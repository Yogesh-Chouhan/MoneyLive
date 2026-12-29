import { describe, expect, it } from "vitest";
import {
  calculateDashboardSnapshot,
  calculateIncomeSummary,
  calculateMonthlyReservation,
  checkAffordability,
  evaluateAllocations,
  performBudgetReallocation,
} from "./accounting";
import {
  buildWorkspaceFromOnboarding,
  createEmptyOnboardingDraft,
  getDynamicIncomeSuggestions,
} from "@/lib/onboarding/catalog";
import { parseVoiceExpenseText } from "@/lib/voice/parser";
import { buildDefaultCategoriesForUser } from "./categories";
import { answerMoneyQuestion } from "@/lib/assistant/moneyAssistant";
import type {
  BudgetAllocation,
  ExpenseTransaction,
  IncomeTransaction,
  UserWorkspaceData,
} from "@/types/finance";

describe("MoneyLive Accounting & Financial Engine", () => {
  it("separates expected income, actual income, business profit, and borrowed loans", () => {
    const txs: IncomeTransaction[] = [
      {
        id: "1",
        userId: "u1",
        sourceName: "School Salary",
        grossAmount: 35000,
        businessExpenses: 0,
        netPersonalIncome: 35000,
        actualReceiptDate: "2026-12-05",
        status: "received",
        isLoanOrTransfer: false,
        createdAt: "2026-12-05T10:00:00Z",
      },
      {
        id: "2",
        userId: "u1",
        sourceName: "Coaching Business",
        grossAmount: 20000,
        businessExpenses: 5000,
        netPersonalIncome: 15000,
        actualReceiptDate: "2026-12-10",
        status: "received",
        isLoanOrTransfer: false,
        createdAt: "2026-12-10T10:00:00Z",
      },
      {
        id: "3",
        userId: "u1",
        sourceName: "YouTube AdSense",
        grossAmount: 8000,
        businessExpenses: 0,
        netPersonalIncome: 8000,
        expectedDate: "2026-12-28",
        status: "expected",
        isLoanOrTransfer: false,
        createdAt: "2026-12-01T10:00:00Z",
      },
      {
        id: "4",
        userId: "u1",
        sourceName: "Friend Loan",
        grossAmount: 10000,
        businessExpenses: 0,
        netPersonalIncome: 0,
        actualReceiptDate: "2026-12-12",
        status: "received",
        isLoanOrTransfer: true,
        createdAt: "2026-12-12T10:00:00Z",
      },
    ];

    const summary = calculateIncomeSummary(txs, "2026-12");
    expect(summary.totalActualEarnedIncome).toBe(50000); // 35000 + 15000
    expect(summary.totalExpectedIncome).toBe(8000); // expected not counted in actual
    expect(summary.totalBusinessRevenue).toBe(20000);
    expect(summary.totalBusinessExpenses).toBe(5000);
    expect(summary.totalBusinessProfit).toBe(15000);
    expect(summary.totalBorrowedFunds).toBe(10000); // loan kept separate
  });

  it("evaluates mixed percentage & fixed allocations and warns without silent mutation", () => {
    const allocations: BudgetAllocation[] = [
      {
        id: "a1",
        userId: "u1",
        categoryName: "House Rent",
        periodKey: "2026-12",
        allocationType: "fixed",
        percentageValue: 0,
        fixedAmount: 15000,
        computedAmount: 15000,
        carryForwardAmount: 0,
      },
      {
        id: "a2",
        userId: "u1",
        categoryName: "Emergency Fund",
        periodKey: "2026-12",
        allocationType: "percentage",
        percentageValue: 20,
        fixedAmount: 0,
        computedAmount: 0,
        carryForwardAmount: 0,
      },
      {
        id: "a3",
        userId: "u1",
        categoryName: "Petrol",
        periodKey: "2026-12",
        allocationType: "fixed",
        percentageValue: 0,
        fixedAmount: 3000,
        computedAmount: 3000,
        carryForwardAmount: 0,
      },
    ];

    const expenses: ExpenseTransaction[] = [
      {
        id: "e1",
        userId: "u1",
        categoryName: "Petrol",
        amount: 750,
        transactionDate: "2026-12-14",
        description: "Bike petrol",
        transactionType: "expense",
        entryMethod: "quick",
        isCorrected: false,
        createdAt: "2026-12-14T10:00:00Z",
      },
    ];

    const validResult = evaluateAllocations(allocations, expenses, 50000, "2026-12");
    expect(validResult.hasWarning).toBe(false);
    expect(validResult.totalAllocated).toBe(28000); // 15000 + 10000 + 3000
    expect(validResult.unallocatedBalance).toBe(22000);
    const petrol = validResult.items.find((i) => i.categoryName === "Petrol");
    expect(petrol?.spentAmount).toBe(750);
    expect(petrol?.remainingAmount).toBe(2250);

    // Over-allocation check when income is only ₹20,000
    const overResult = evaluateAllocations(allocations, expenses, 20000, "2026-12");
    expect(overResult.hasWarning).toBe(true);
    expect(overResult.overAllocatedBy).toBe(2000); // 15000 + 4000 + 3000 = 22000 vs 20000
    expect(overResult.items[0].computedAmount).toBe(15000); // untouched!
  });

  it("reallocates budget between categories without counting as income or expense", () => {
    const allocations: BudgetAllocation[] = [
      {
        id: "a1",
        userId: "u1",
        categoryName: "Shopping",
        periodKey: "2026-12",
        allocationType: "fixed",
        percentageValue: 0,
        fixedAmount: 5000,
        computedAmount: 5000,
        carryForwardAmount: 0,
      },
      {
        id: "a2",
        userId: "u1",
        categoryName: "Household Ration",
        periodKey: "2026-12",
        allocationType: "fixed",
        percentageValue: 0,
        fixedAmount: 6000,
        computedAmount: 6000,
        carryForwardAmount: 0,
      },
    ];

    const res = performBudgetReallocation(allocations, "a1", "a2", 1500, "u1", 30000);
    expect(res.error).toBeUndefined();
    expect(res.updatedAllocations.find((a) => a.id === "a1")?.fixedAmount).toBe(3500);
    expect(res.updatedAllocations.find((a) => a.id === "a2")?.fixedAmount).toBe(7500);
    expect(res.ledgerEntry.signedImpact).toBe(0);
    expect(res.ledgerEntry.entryType).toBe("budget_reallocation");
  });

  it("calculates monthly birthday reservation accurately", () => {
    const res = calculateMonthlyReservation(6000, 0, "2027-06-15", "2026-12-15");
    expect(res.monthsRemaining).toBe(6);
    expect(res.monthlyRequired).toBe(1000);
  });

  it("generates dynamic multi-role onboarding and preserves historical data on re-edit", () => {
    const suggestions = getDynamicIncomeSuggestions([
      "teacher",
      "business_owner",
      "content_creator",
    ]);
    const names = suggestions.map((s) => s.name);
    expect(names).toContain("School Salary");
    expect(names).toContain("Coaching Fees");
    expect(names).toContain("Business Income");
    expect(names).toContain("YouTube");

    const draft = createEmptyOnboardingDraft();
    draft.fullName = "Asha Verma";
    draft.roles = ["teacher", "content_creator"];
    draft.incomeSources = [
      {
        id: "s1",
        name: "School Salary",
        roleKey: "teacher",
        expectedAmount: 40000,
        actualReceivedNow: 40000,
        incomeType: "fixed",
        frequency: "monthly",
        expectedPaymentDay: 5,
        actualReceiptDate: "2026-12-05",
        isActive: true,
        isBusinessRevenue: false,
        businessExpenses: 0,
      },
    ];
    draft.responsibilities = [
      {
        id: "r1",
        title: "Petrol",
        amount: 3000,
        frequency: "monthly",
        dueDay: 1,
        groupKey: "fixed_essential",
      },
    ];
    draft.familyMembers = [
      {
        id: "m1",
        name: "Mother",
        relationship: "mother",
        birthday: "2027-06-20",
        plannedOccasionBudget: 6000,
      },
    ];

    const workspace = buildWorkspaceFromOnboarding("u1", "asha@example.com", draft);
    expect(workspace.incomeTransactions).toHaveLength(1);
    expect(workspace.savingsFunds.some((f) => f.fundKind === "birthday_occasion")).toBe(true);

    // Add a historical expense then re-run onboarding edit
    workspace.expenses.push({
      id: "exp-hist",
      userId: "u1",
      categoryName: "Petrol",
      amount: 500,
      transactionDate: "2026-12-10",
      description: "Fuel",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: "2026-12-10T12:00:00Z",
    });

    const edited = buildWorkspaceFromOnboarding("u1", "asha@example.com", draft, workspace);
    expect(edited.expenses).toHaveLength(1);
    expect(edited.expenses[0].id).toBe("exp-hist");
  });

  it("parses single and multi-item voice expenses in English & Hinglish", () => {
    const categories = buildDefaultCategoriesForUser("u1");
    const single = parseVoiceExpenseText("Spent 250 rupees on petrol today via UPI", categories, "2026-12-26");
    expect(single).toHaveLength(1);
    expect(single[0].amount).toBe(250);
    expect(single[0].categoryName).toBe("Petrol");
    expect(single[0].paymentMethod).toBe("UPI");

    const multi = parseVoiceExpenseText(
      "Spent 100 rupees on milk and 200 rupees on petrol",
      categories,
      "2026-12-26"
    );
    expect(multi).toHaveLength(2);
    expect(multi[0]).toMatchObject({ amount: 100, categoryName: "Milk" });
    expect(multi[1]).toMatchObject({ amount: 200, categoryName: "Petrol" });
  });

  it("answers Money Assistant queries using real workspace data & affordability check", () => {
    const draft = createEmptyOnboardingDraft();
    draft.roles = ["teacher"];
    draft.incomeSources = [
      {
        id: "s1",
        name: "School Salary",
        roleKey: "teacher",
        expectedAmount: 40000,
        actualReceivedNow: 40000,
        incomeType: "fixed",
        frequency: "monthly",
        expectedPaymentDay: 5,
        actualReceiptDate: "2026-12-05",
        isActive: true,
        isBusinessRevenue: false,
        businessExpenses: 0,
      },
    ];
    draft.responsibilities = [
      {
        id: "r1",
        title: "Petrol",
        amount: 3000,
        frequency: "monthly",
        dueDay: 10,
        groupKey: "fixed_essential",
      },
    ];
    draft.familyMembers = [
      {
        id: "m1",
        name: "Kamla Devi",
        relationship: "mother",
        birthday: "2027-06-20",
        plannedOccasionBudget: 20000,
      },
    ];
    const ws: UserWorkspaceData = buildWorkspaceFromOnboarding("u1", "t@example.com", draft);
    ws.savingsFunds[0].currentBalance = 5000;
    ws.expenses.push({
      id: "e1",
      userId: "u1",
      categoryName: "Petrol",
      amount: 1200,
      transactionDate: "2026-12-12",
      description: "Fuel",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: "2026-12-12T10:00:00Z",
    });

    const spendAns = answerMoneyQuestion("How much did I spend this month?", ws, "2026-12");
    expect(spendAns.answer).toContain("₹1,200");

    const petrolAns = answerMoneyQuestion("How much money is remaining in my petrol budget?", ws, "2026-12");
    expect(petrolAns.answer).toContain("₹1,800");

    const motherAns = answerMoneyQuestion("How much have I saved for my mother?", ws, "2026-12");
    expect(motherAns.answer).toContain("₹5,000");

    const teachAns = answerMoneyQuestion("How much income did I receive from teaching?", ws, "2026-12");
    expect(teachAns.answer).toContain("₹40,000");

    const afford = checkAffordability(ws, 1000, "Petrol", "2026-12");
    expect(afford.verdict).toBe("comfortable");
    expect(afford.categoryRemainingAfter).toBe(800);

    const snapshot = calculateDashboardSnapshot(ws, "2026-12");
    expect(snapshot.incomeSummary.totalActualEarnedIncome).toBe(40000);
    expect(snapshot.totalActualExpenses).toBe(1200);
  });
});
