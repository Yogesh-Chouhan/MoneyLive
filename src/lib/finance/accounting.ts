import {
  daysUntilDate,
  getPeriodKey,
  getPreviousPeriodKey,
  nextOccurrenceDays,
  todayISO,
} from "@/lib/format/currency";
import type {
  BudgetAllocation,
  ExpenseTransaction,
  FinancialGoal,
  IncomeTransaction,
  LedgerEntry,
  RecurringCommitment,
  UserWorkspaceData,
} from "@/types/finance";

export interface IncomeSummary {
  totalActualEarnedIncome: number; // Sum of received netPersonalIncome where !isLoanOrTransfer
  totalExpectedIncome: number; // Sum of expected netPersonalIncome where !isLoanOrTransfer
  totalBusinessRevenue: number; // Gross business revenue received
  totalBusinessExpenses: number; // Business costs deducted before personal profit
  totalBusinessProfit: number; // Net business profit received
  totalBorrowedFunds: number; // Loans / borrowed funds (never counted as earned income)
  bySource: Array<{
    sourceName: string;
    expected: number;
    actual: number;
    businessExpenses: number;
    count: number;
  }>;
}

export interface ComputedAllocation extends BudgetAllocation {
  effectiveBudget: number; // computedAmount + carryForwardAmount
  spentAmount: number;
  remainingAmount: number;
  utilizationPercent: number;
  isOverspent: boolean;
}

export interface AllocationValidationResult {
  availableIncome: number;
  totalPercentage: number;
  totalFixedAmount: number;
  totalPercentageRupees: number;
  totalAllocated: number;
  unallocatedBalance: number;
  overAllocatedBy: number;
  percentageOver100By: number;
  hasWarning: boolean;
  warnings: string[];
  items: ComputedAllocation[];
}

export interface DashboardSnapshot {
  periodKey: string;
  incomeSummary: IncomeSummary;
  allocationSummary: AllocationValidationResult;
  totalActualExpenses: number;
  remainingBudget: number;
  totalSavingsContributions: number;
  totalEmergencyBalance: number;
  totalPlannedFundsBalance: number;
  totalLovedOnesSavings: number;
  totalPersonalLiabilities: number;
  totalBusinessLiabilities: number;
  upcomingBills: Array<RecurringCommitment & { daysUntilDue: number }>;
  upcomingBirthdays: Array<{
    id: string;
    name: string;
    relationship: string;
    date: string;
    daysRemaining: number;
    fundBalance: number;
    targetBudget: number;
    recommendedMonthly: number;
  }>;
  activeGoals: FinancialGoal[];
  recentTransactions: LedgerEntry[];
}

export interface AffordabilityReport {
  purchaseAmount: number;
  canAffordFromUnallocated: boolean;
  canAffordFromCategory: boolean;
  unallocatedAfterPurchase: number;
  categoryRemainingBefore: number;
  categoryRemainingAfter: number;
  upcomingCommitmentsNext30Days: number;
  netDiscretionaryAfterCommitments: number;
  verdict: "comfortable" | "tight" | "risky";
  explanation: string;
}

export interface FinancialInsight {
  id: string;
  severity: "info" | "warning" | "critical" | "positive";
  title: string;
  detail: string;
}

/**
 * Accounting Rules 1, 5, 6:
 * - Actual income & expected income stay separate.
 * - Loans / borrowed funds are tracked separately and never added to earned income.
 * - Business revenue and business profit remain distinct.
 */
export function calculateIncomeSummary(
  transactions: IncomeTransaction[],
  periodKey?: string
): IncomeSummary {
  const filtered = periodKey
    ? transactions.filter((tx) => {
        const refDate =
          tx.status === "received"
            ? tx.actualReceiptDate || tx.expectedDate
            : tx.expectedDate || tx.actualReceiptDate;
        return refDate ? getPeriodKey(refDate) === periodKey : false;
      })
    : transactions;

  let totalActualEarnedIncome = 0;
  let totalExpectedIncome = 0;
  let totalBusinessRevenue = 0;
  let totalBusinessExpenses = 0;
  let totalBusinessProfit = 0;
  let totalBorrowedFunds = 0;

  const sourceMap = new Map<
    string,
    { expected: number; actual: number; businessExpenses: number; count: number }
  >();

  for (const tx of filtered) {
    const net = Math.max(0, tx.grossAmount - (tx.businessExpenses || 0));

    if (tx.isLoanOrTransfer) {
      if (tx.status === "received") {
        totalBorrowedFunds += tx.grossAmount;
      }
      continue;
    }

    const bucket = sourceMap.get(tx.sourceName) ?? {
      expected: 0,
      actual: 0,
      businessExpenses: 0,
      count: 0,
    };

    if (tx.status === "received") {
      totalActualEarnedIncome += net;
      bucket.actual += net;
      bucket.businessExpenses += tx.businessExpenses || 0;
      bucket.count += 1;

      if ((tx.businessExpenses || 0) > 0) {
        totalBusinessRevenue += tx.grossAmount;
        totalBusinessExpenses += tx.businessExpenses;
        totalBusinessProfit += net;
      }
    } else {
      totalExpectedIncome += net;
      bucket.expected += net;
    }

    sourceMap.set(tx.sourceName, bucket);
  }

  return {
    totalActualEarnedIncome: roundMoney(totalActualEarnedIncome),
    totalExpectedIncome: roundMoney(totalExpectedIncome),
    totalBusinessRevenue: roundMoney(totalBusinessRevenue),
    totalBusinessExpenses: roundMoney(totalBusinessExpenses),
    totalBusinessProfit: roundMoney(totalBusinessProfit),
    totalBorrowedFunds: roundMoney(totalBorrowedFunds),
    bySource: Array.from(sourceMap.entries()).map(([sourceName, stats]) => ({
      sourceName,
      expected: roundMoney(stats.expected),
      actual: roundMoney(stats.actual),
      businessExpenses: roundMoney(stats.businessExpenses),
      count: stats.count,
    })),
  };
}

/**
 * Accounting Rules 2, 7, 9, 10:
 * - Supports percentage-based, fixed-amount, and mixed allocations.
 * - Never silently modifies user allocations if total exceeds income or 100%.
 * - Explains exact rupee difference when over-allocated.
 */
export function evaluateAllocations(
  allocations: BudgetAllocation[],
  expenses: ExpenseTransaction[],
  availableIncome: number,
  periodKey: string,
  carryForwardUnused = true
): AllocationValidationResult {
  const periodAllocations = allocations.filter((a) => a.periodKey === periodKey);
  const periodExpenses = expenses.filter(
    (e) => getPeriodKey(e.transactionDate) === periodKey
  );

  let totalPercentage = 0;
  let totalFixedAmount = 0;
  let totalPercentageRupees = 0;

  const items: ComputedAllocation[] = periodAllocations.map((alloc) => {
    const computedAmount =
      alloc.allocationType === "percentage"
        ? roundMoney((Math.max(0, alloc.percentageValue) / 100) * Math.max(0, availableIncome))
        : roundMoney(Math.max(0, alloc.fixedAmount));

    if (alloc.allocationType === "percentage") {
      totalPercentage += Math.max(0, alloc.percentageValue);
      totalPercentageRupees += computedAmount;
    } else {
      totalFixedAmount += computedAmount;
    }

    const carryForward = carryForwardUnused ? Math.max(0, alloc.carryForwardAmount || 0) : 0;
    const effectiveBudget = roundMoney(computedAmount + carryForward);

    const spentAmount = roundMoney(
      periodExpenses
        .filter((e) => matchesAllocation(e, alloc))
        .reduce((sum, e) => sum + e.amount, 0)
    );

    const remainingAmount = roundMoney(effectiveBudget - spentAmount);
    const utilizationPercent =
      effectiveBudget > 0 ? Math.round((spentAmount / effectiveBudget) * 100) : spentAmount > 0 ? 100 : 0;

    return {
      ...alloc,
      computedAmount,
      effectiveBudget,
      spentAmount,
      remainingAmount,
      utilizationPercent,
      isOverspent: spentAmount > effectiveBudget,
    };
  });

  const totalAllocated = roundMoney(totalFixedAmount + totalPercentageRupees);
  const unallocatedBalance = roundMoney(Math.max(0, availableIncome - totalAllocated));
  const overAllocatedBy = roundMoney(Math.max(0, totalAllocated - availableIncome));
  const percentageOver100By = roundMoney(Math.max(0, totalPercentage - 100));

  const warnings: string[] = [];
  if (percentageOver100By > 0) {
    warnings.push(
      `Percentage allocations sum to ${totalPercentage.toFixed(1)}%, exceeding 100% by ${percentageOver100By.toFixed(1)}%.`
    );
  }
  if (overAllocatedBy > 0) {
    warnings.push(
      `Total allocated (₹${totalAllocated.toLocaleString("en-IN")}) exceeds actual received income (₹${availableIncome.toLocaleString("en-IN")}) by ₹${overAllocatedBy.toLocaleString("en-IN")}.`
    );
  }

  return {
    availableIncome: roundMoney(availableIncome),
    totalPercentage: roundMoney(totalPercentage),
    totalFixedAmount: roundMoney(totalFixedAmount),
    totalPercentageRupees: roundMoney(totalPercentageRupees),
    totalAllocated,
    unallocatedBalance,
    overAllocatedBy,
    percentageOver100By,
    hasWarning: warnings.length > 0,
    warnings,
    items,
  };
}

function matchesAllocation(expense: ExpenseTransaction, alloc: BudgetAllocation): boolean {
  if (expense.allocationId && expense.allocationId === alloc.id) return true;
  if (expense.categoryId && alloc.categoryId && expense.categoryId === alloc.categoryId) return true;
  if (expense.subcategoryId && alloc.categoryId && expense.subcategoryId === alloc.categoryId) return true;
  const expCat = expense.categoryName.trim().toLowerCase();
  const expSub = (expense.subcategoryName ?? "").trim().toLowerCase();
  const allocName = alloc.categoryName.trim().toLowerCase();
  return expCat === allocName || (expSub !== "" && expSub === allocName);
}

/**
 * Calculates required monthly reservation for birthdays, occasions, and goals.
 * Example: Target ₹6,000, Saved ₹0, 6 months left => ₹1,000/month.
 */
export function calculateMonthlyReservation(
  targetAmount: number,
  currentBalance: number,
  targetDateStr?: string,
  referenceDateStr?: string
): { monthsRemaining: number; remainingNeeded: number; monthlyRequired: number } {
  const remainingNeeded = roundMoney(Math.max(0, targetAmount - currentBalance));
  if (!targetDateStr || remainingNeeded <= 0) {
    return {
      monthsRemaining: 0,
      remainingNeeded,
      monthlyRequired: remainingNeeded,
    };
  }

  const ref = referenceDateStr ? new Date(referenceDateStr) : new Date();
  const target = new Date(targetDateStr);
  if (Number.isNaN(target.getTime())) {
    return { monthsRemaining: 1, remainingNeeded, monthlyRequired: remainingNeeded };
  }

  const monthDiff =
    (target.getFullYear() - ref.getFullYear()) * 12 + (target.getMonth() - ref.getMonth());
  const monthsRemaining = Math.max(1, monthDiff);
  return {
    monthsRemaining,
    remainingNeeded,
    monthlyRequired: roundMoney(remainingNeeded / monthsRemaining),
  };
}

/**
 * Accounting Rule 3:
 * Moving money between budget categories must NOT count as new income or expense.
 */
export function performBudgetReallocation(
  allocations: BudgetAllocation[],
  fromAllocationId: string,
  toAllocationId: string,
  amount: number,
  userId: string,
  previousAvailableBalance: number,
  reason?: string
): {
  updatedAllocations: BudgetAllocation[];
  ledgerEntry: LedgerEntry;
  error?: string;
} {
  if (amount <= 0) {
    return {
      updatedAllocations: allocations,
      ledgerEntry: createNoopLedger(userId, previousAvailableBalance),
      error: "Transfer amount must be greater than zero.",
    };
  }

  const fromAlloc = allocations.find((a) => a.id === fromAllocationId);
  const toAlloc = allocations.find((a) => a.id === toAllocationId);
  if (!fromAlloc || !toAlloc) {
    return {
      updatedAllocations: allocations,
      ledgerEntry: createNoopLedger(userId, previousAvailableBalance),
      error: "Selected allocation categories were not found.",
    };
  }
  if (fromAlloc.id === toAlloc.id) {
    return {
      updatedAllocations: allocations,
      ledgerEntry: createNoopLedger(userId, previousAvailableBalance),
      error: "Source and destination categories must be different.",
    };
  }

  const sourceAvailable =
    fromAlloc.allocationType === "fixed" ? fromAlloc.fixedAmount : fromAlloc.computedAmount;
  if (sourceAvailable < amount) {
    return {
      updatedAllocations: allocations,
      ledgerEntry: createNoopLedger(userId, previousAvailableBalance),
      error: `Cannot move ₹${amount.toLocaleString("en-IN")} from ${fromAlloc.categoryName}; available budget is ₹${sourceAvailable.toLocaleString("en-IN")}.`,
    };
  }

  const updatedAllocations = allocations.map((a) => {
    if (a.id === fromAlloc.id) {
      return {
        ...a,
        allocationType: "fixed" as const,
        fixedAmount: roundMoney(sourceAvailable - amount),
        computedAmount: roundMoney(sourceAvailable - amount),
      };
    }
    if (a.id === toAlloc.id) {
      const targetCurrent =
        toAlloc.allocationType === "fixed" ? toAlloc.fixedAmount : toAlloc.computedAmount;
      return {
        ...a,
        allocationType: "fixed" as const,
        fixedAmount: roundMoney(targetCurrent + amount),
        computedAmount: roundMoney(targetCurrent + amount),
      };
    }
    return a;
  });

  const ledgerEntry: LedgerEntry = {
    id: `led-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    userId,
    entryType: "budget_reallocation",
    amount: roundMoney(amount),
    signedImpact: 0, // Internal reallocation does NOT alter net balance, income, or expense
    categoryName: `${fromAlloc.categoryName} → ${toAlloc.categoryName}`,
    description: `Budget reallocation of ₹${amount.toLocaleString("en-IN")} from ${fromAlloc.categoryName} to ${toAlloc.categoryName}`,
    reason: reason || "Internal budget reallocation (not a new income or expense)",
    previousBalance: previousAvailableBalance,
    updatedBalance: previousAvailableBalance,
    referenceType: "budget_allocation",
    referenceId: toAlloc.id,
    occurredAt: new Date().toISOString(),
  };

  return { updatedAllocations, ledgerEntry };
}

function createNoopLedger(userId: string, balance: number): LedgerEntry {
  return {
    id: "",
    userId,
    entryType: "budget_reallocation",
    amount: 0,
    signedImpact: 0,
    categoryName: "",
    description: "",
    reason: "",
    previousBalance: balance,
    updatedBalance: balance,
    occurredAt: new Date().toISOString(),
  };
}

export function calculateDashboardSnapshot(
  workspace: UserWorkspaceData,
  periodKey = getPeriodKey()
): DashboardSnapshot {
  const incomeSummary = calculateIncomeSummary(workspace.incomeTransactions, periodKey);
  const allocationSummary = evaluateAllocations(
    workspace.allocations,
    workspace.expenses,
    incomeSummary.totalActualEarnedIncome,
    periodKey,
    workspace.preferences.carryForwardUnused
  );

  const periodExpenses = workspace.expenses.filter(
    (e) => getPeriodKey(e.transactionDate) === periodKey
  );
  const totalActualExpenses = roundMoney(
    periodExpenses.reduce((sum, e) => sum + e.amount, 0)
  );

  const remainingBudget = roundMoney(
    allocationSummary.totalAllocated - totalActualExpenses
  );

  const periodContributions = workspace.fundTransactions.filter(
    (ft) =>
      ft.transactionKind === "contribution" &&
      getPeriodKey(ft.transactionDate) === periodKey
  );
  const totalSavingsContributions = roundMoney(
    periodContributions.reduce((sum, ft) => sum + ft.amount, 0)
  );

  const totalEmergencyBalance = roundMoney(
    workspace.savingsFunds
      .filter((f) => f.fundKind === "emergency" && f.isActive)
      .reduce((sum, f) => sum + f.currentBalance, 0)
  );
  const totalPlannedFundsBalance = roundMoney(
    workspace.savingsFunds
      .filter((f) => f.fundKind === "planned_expense" && f.isActive)
      .reduce((sum, f) => sum + f.currentBalance, 0)
  );
  const totalLovedOnesSavings = roundMoney(
    workspace.savingsFunds
      .filter(
        (f) =>
          (f.fundKind === "loved_ones" || f.fundKind === "birthday_occasion") &&
          f.isActive
      )
      .reduce((sum, f) => sum + f.currentBalance, 0)
  );

  const totalPersonalLiabilities = roundMoney(
    workspace.liabilities
      .filter((l) => l.isActive && !l.isBusinessLiability)
      .reduce((sum, l) => sum + l.outstandingAmount, 0)
  );
  const totalBusinessLiabilities = roundMoney(
    workspace.liabilities
      .filter((l) => l.isActive && l.isBusinessLiability)
      .reduce((sum, l) => sum + l.outstandingAmount, 0)
  );

  const today = todayISO();
  const upcomingBills = workspace.commitments
    .filter((c) => c.isActive)
    .map((c) => {
      let dueStr = c.nextDueDate;
      if (!dueStr && c.dueDay) {
        const now = new Date();
        const dueDate = new Date(now.getFullYear(), now.getMonth(), c.dueDay);
        if (dueDate < new Date(now.getFullYear(), now.getMonth(), now.getDate())) {
          dueDate.setMonth(dueDate.getMonth() + 1);
        }
        dueStr = `${dueDate.getFullYear()}-${String(dueDate.getMonth() + 1).padStart(
          2,
          "0"
        )}-${String(dueDate.getDate()).padStart(2, "0")}`;
      }
      const daysUntilDue = dueStr ? daysUntilDate(dueStr, today) : 999;
      return { ...c, nextDueDate: dueStr, daysUntilDue };
    })
    .sort((a, b) => a.daysUntilDue - b.daysUntilDue);

  const upcomingBirthdays = workspace.familyMembers
    .filter((m) => Boolean(m.birthday))
    .map((m) => {
      const { daysRemaining, nextDate } = nextOccurrenceDays(m.birthday!, today);
      const linkedFund = workspace.savingsFunds.find(
        (f) => f.familyMemberId === m.id && f.fundKind === "birthday_occasion"
      );
      const targetBudget = linkedFund?.targetAmount ?? 0;
      const fundBalance = linkedFund?.currentBalance ?? 0;
      const { monthlyRequired } = calculateMonthlyReservation(
        targetBudget,
        fundBalance,
        nextDate,
        today
      );
      return {
        id: m.id,
        name: m.name,
        relationship: m.relationship,
        date: nextDate,
        daysRemaining,
        fundBalance,
        targetBudget,
        recommendedMonthly: monthlyRequired,
      };
    })
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  return {
    periodKey,
    incomeSummary,
    allocationSummary,
    totalActualExpenses,
    remainingBudget,
    totalSavingsContributions,
    totalEmergencyBalance,
    totalPlannedFundsBalance,
    totalLovedOnesSavings,
    totalPersonalLiabilities,
    totalBusinessLiabilities,
    upcomingBills,
    upcomingBirthdays,
    activeGoals: workspace.goals.filter((g) => g.isActive),
    recentTransactions: [...workspace.ledger]
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, 12),
  };
}

export function checkAffordability(
  workspace: UserWorkspaceData,
  purchaseAmount: number,
  categoryName: string,
  periodKey = getPeriodKey()
): AffordabilityReport {
  const snapshot = calculateDashboardSnapshot(workspace, periodKey);
  const matchingAlloc = snapshot.allocationSummary.items.find(
    (item) => item.categoryName.toLowerCase() === categoryName.toLowerCase()
  );

  const categoryRemainingBefore = matchingAlloc ? matchingAlloc.remainingAmount : 0;
  const categoryRemainingAfter = roundMoney(categoryRemainingBefore - purchaseAmount);
  const unallocatedAfterPurchase = roundMoney(
    snapshot.allocationSummary.unallocatedBalance - purchaseAmount
  );

  const upcomingCommitmentsNext30Days = roundMoney(
    snapshot.upcomingBills
      .filter((b) => b.daysUntilDue >= 0 && b.daysUntilDue <= 30)
      .reduce((sum, b) => sum + b.amount, 0)
  );

  const currentCashLeft = roundMoney(
    snapshot.incomeSummary.totalActualEarnedIncome - snapshot.totalActualExpenses
  );
  const netDiscretionaryAfterCommitments = roundMoney(
    currentCashLeft - upcomingCommitmentsNext30Days - purchaseAmount
  );

  const canAffordFromCategory = matchingAlloc ? categoryRemainingAfter >= 0 : false;
  const canAffordFromUnallocated = unallocatedAfterPurchase >= 0;

  let verdict: "comfortable" | "tight" | "risky" = "comfortable";
  let explanation = "";

  if (netDiscretionaryAfterCommitments < 0) {
    verdict = "risky";
    explanation = `Spending ₹${purchaseAmount.toLocaleString("en-IN")} leaves ₹${netDiscretionaryAfterCommitments.toLocaleString("en-IN")} after upcoming 30-day bills (₹${upcomingCommitmentsNext30Days.toLocaleString("en-IN")}). This may cause end-of-month shortfall.`;
  } else if (!canAffordFromCategory && !canAffordFromUnallocated) {
    verdict = "tight";
    explanation = `This exceeds both the ${categoryName} budget and your unallocated balance (₹${snapshot.allocationSummary.unallocatedBalance.toLocaleString("en-IN")}). Consider reallocating from another non-essential category first.`;
  } else if (canAffordFromCategory) {
    verdict = "comfortable";
    explanation = `Covered within your ${categoryName} budget (₹${categoryRemainingAfter.toLocaleString("en-IN")} will remain) without impacting upcoming bills.`;
  } else {
    verdict = "tight";
    explanation = `Fits inside your unallocated balance (₹${unallocatedAfterPurchase.toLocaleString("en-IN")} remaining), though it exceeds the ${categoryName} allocation.`;
  }

  return {
    purchaseAmount,
    canAffordFromUnallocated,
    canAffordFromCategory,
    unallocatedAfterPurchase,
    categoryRemainingBefore,
    categoryRemainingAfter,
    upcomingCommitmentsNext30Days,
    netDiscretionaryAfterCommitments,
    verdict,
    explanation,
  };
}

export function generateFinancialInsights(
  workspace: UserWorkspaceData,
  periodKey = getPeriodKey()
): FinancialInsight[] {
  const insights: FinancialInsight[] = [];
  const current = calculateDashboardSnapshot(workspace, periodKey);
  const prevKey = getPreviousPeriodKey(periodKey);
  const previous = calculateDashboardSnapshot(workspace, prevKey);

  // 1. Overspending check
  const overspent = current.allocationSummary.items.filter((i) => i.isOverspent);
  if (overspent.length > 0) {
    insights.push({
      id: "insight-overspent",
      severity: "critical",
      title: `${overspent.length} budget ${overspent.length === 1 ? "category" : "categories"} exceeded`,
      detail: overspent
        .map(
          (i) =>
            `${i.categoryName} is over by ₹${Math.abs(i.remainingAmount).toLocaleString("en-IN")}`
        )
        .join("; "),
    });
  }

  // 2. Unallocated cash insight
  if (current.allocationSummary.unallocatedBalance > 0) {
    insights.push({
      id: "insight-unallocated",
      severity: "info",
      title: `₹${current.allocationSummary.unallocatedBalance.toLocaleString("en-IN")} unallocated income`,
      detail:
        "Give every rupee a purpose by assigning this surplus to your Emergency Fund, Birthdays, or Goals.",
    });
  }

  // 3. Over-allocation warning
  if (current.allocationSummary.hasWarning) {
    insights.push({
      id: "insight-overallocation",
      severity: "warning",
      title: "Allocation exceeds received income",
      detail: current.allocationSummary.warnings.join(" "),
    });
  }

  // 4. Month-over-month expense comparison
  if (previous.totalActualExpenses > 0 && current.totalActualExpenses > 0) {
    const diff = current.totalActualExpenses - previous.totalActualExpenses;
    const pct = Math.round((diff / previous.totalActualExpenses) * 100);
    if (pct >= 20) {
      insights.push({
        id: "insight-mom-spike",
        severity: "warning",
        title: `Spending is ${pct}% higher than last month`,
        detail: `You spent ₹${current.totalActualExpenses.toLocaleString("en-IN")} vs ₹${previous.totalActualExpenses.toLocaleString("en-IN")} in ${prevKey}.`,
      });
    } else if (pct <= -10) {
      insights.push({
        id: "insight-mom-save",
        severity: "positive",
        title: `Spending is down ${Math.abs(pct)}% vs last month`,
        detail: `Great discipline: ₹${Math.abs(diff).toLocaleString("en-IN")} less spent compared to ${prevKey}.`,
      });
    }
  }

  // 5. Upcoming birthdays needing savings
  const soonBirthdays = current.upcomingBirthdays.filter(
    (b) => b.daysRemaining <= 60 && b.targetBudget > b.fundBalance
  );
  for (const b of soonBirthdays.slice(0, 2)) {
    insights.push({
      id: `insight-bday-${b.id}`,
      severity: "info",
      title: `${b.name}'s birthday in ${b.daysRemaining} days`,
      detail: `Reserve ₹${b.recommendedMonthly.toLocaleString("en-IN")}/month (₹${(b.targetBudget - b.fundBalance).toLocaleString("en-IN")} still needed).`,
    });
  }

  // 6. Emergency fund readiness
  if (
    current.incomeSummary.totalActualEarnedIncome > 0 &&
    current.totalEmergencyBalance < current.incomeSummary.totalActualEarnedIncome * 3
  ) {
    const recommended3Mo = roundMoney(current.incomeSummary.totalActualEarnedIncome * 3);
    insights.push({
      id: "insight-emergency",
      severity: "info",
      title: "Build a 3-month emergency cushion",
      detail: `Your Emergency Fund is ₹${current.totalEmergencyBalance.toLocaleString("en-IN")} toward a 3-month buffer of ₹${recommended3Mo.toLocaleString("en-IN")}.`,
    });
  }

  return insights;
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
