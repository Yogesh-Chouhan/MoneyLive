import {
  calculateDashboardSnapshot,
  checkAffordability,
} from "@/lib/finance/accounting";
import {
  formatINR,
  formatPeriodLabel,
  getPeriodKey,
  getPreviousPeriodKey,
} from "@/lib/format/currency";
import type { UserWorkspaceData } from "@/types/finance";

export interface AssistantResponse {
  answer: string;
  intent: string;
  dataPoints?: Array<{ label: string; value: string }>;
  limitationNote?: string;
}

export interface AssistantProvider {
  name: string;
  answer(query: string, workspace: UserWorkspaceData, periodKey?: string): Promise<AssistantResponse>;
}

export const SUGGESTED_ASSISTANT_PROMPTS = [
  "How much did I spend this month?",
  "How much money is remaining in my petrol budget?",
  "How much have I saved for my mother?",
  "Which category has exceeded its budget?",
  "How much income did I receive from teaching?",
  "Which bills are due next month?",
  "Compare this month with last month.",
  "Can I afford 3000 for shopping?",
];

/**
 * Local, zero-cost Rule-Based Money Assistant.
 * Queries actual workspace data deterministically; never invents numbers.
 */
export function answerMoneyQuestion(
  rawQuery: string,
  workspace: UserWorkspaceData,
  periodKey = getPeriodKey()
): AssistantResponse {
  const query = rawQuery.trim();
  const lower = query.toLowerCase();
  const snapshot = calculateDashboardSnapshot(workspace, periodKey);

  if (!query) {
    return {
      intent: "empty",
      answer: "Ask me about your income, category budgets, expenses, savings for loved ones, upcoming bills, or affordability.",
    };
  }

  // 1. Affordability check: "Can I afford 5000 for shopping?"
  if (lower.includes("afford") || lower.includes("खरीद") || lower.includes("खर्च कर सकता")) {
    const amtMatch = query.match(/(\d+(?:,\d+)*(?:\.\d{1,2})?)/);
    if (!amtMatch) {
      return {
        intent: "affordability_missing_amount",
        answer: "Please include an amount so I can check your affordability, e.g., \"Can I afford 3000 for shopping?\"",
      };
    }
    const amount = Number(amtMatch[1].replace(/,/g, ""));
    const matchedCat =
      snapshot.allocationSummary.items.find((i) =>
        lower.includes(i.categoryName.toLowerCase())
      )?.categoryName ?? "Personal Lifestyle";
    const report = checkAffordability(workspace, amount, matchedCat, periodKey);
    return {
      intent: "affordability_check",
      answer: `Affordability check for ${formatINR(amount)} (${matchedCat}): ${report.verdict.toUpperCase()}. ${report.explanation}`,
      dataPoints: [
        { label: "Unallocated Balance After", value: formatINR(report.unallocatedAfterPurchase) },
        { label: "Upcoming 30-Day Bills", value: formatINR(report.upcomingCommitmentsNext30Days) },
        { label: "Discretionary Cash After Bills", value: formatINR(report.netDiscretionaryAfterCommitments) },
      ],
    };
  }

  // 2. Compare this month with last month
  if (lower.includes("compare") || lower.includes("last month") || lower.includes("पिछले महीने")) {
    const prevKey = getPreviousPeriodKey(periodKey);
    const prevSnapshot = calculateDashboardSnapshot(workspace, prevKey);
    const expDiff = snapshot.totalActualExpenses - prevSnapshot.totalActualExpenses;
    const incDiff =
      snapshot.incomeSummary.totalActualEarnedIncome -
      prevSnapshot.incomeSummary.totalActualEarnedIncome;

    return {
      intent: "month_comparison",
      answer: `Comparing ${formatPeriodLabel(periodKey)} vs ${formatPeriodLabel(prevKey)}: Actual income changed by ${incDiff >= 0 ? "+" : ""}${formatINR(incDiff)}, and actual expenses changed by ${expDiff >= 0 ? "+" : ""}${formatINR(expDiff)}.`,
      dataPoints: [
        { label: `${formatPeriodLabel(periodKey)} Income`, value: formatINR(snapshot.incomeSummary.totalActualEarnedIncome) },
        { label: `${formatPeriodLabel(prevKey)} Income`, value: formatINR(prevSnapshot.incomeSummary.totalActualEarnedIncome) },
        { label: `${formatPeriodLabel(periodKey)} Expenses`, value: formatINR(snapshot.totalActualExpenses) },
        { label: `${formatPeriodLabel(prevKey)} Expenses`, value: formatINR(prevSnapshot.totalActualExpenses) },
      ],
    };
  }

  // 3. Exceeded / overspent budgets
  if (
    lower.includes("exceed") ||
    lower.includes("overspen") ||
    lower.includes("over budget") ||
    lower.includes("बजट से ज्यादा")
  ) {
    const overspent = snapshot.allocationSummary.items.filter((i) => i.isOverspent);
    if (overspent.length === 0) {
      return {
        intent: "overspent_categories",
        answer: `Good news! None of your allocated categories have exceeded their budget in ${formatPeriodLabel(periodKey)}.`,
      };
    }
    return {
      intent: "overspent_categories",
      answer: `${overspent.length} ${overspent.length === 1 ? "category has" : "categories have"} exceeded budget in ${formatPeriodLabel(periodKey)}: ${overspent
        .map(
          (i) =>
            `${i.categoryName} (overspent by ${formatINR(Math.abs(i.remainingAmount))})`
        )
        .join(", ")}.`,
      dataPoints: overspent.map((i) => ({
        label: i.categoryName,
        value: `${formatINR(i.spentAmount)} / ${formatINR(i.effectiveBudget)}`,
      })),
    };
  }

  // 4. Upcoming bills
  if (lower.includes("bill") || lower.includes("due") || lower.includes("बिल")) {
    if (snapshot.upcomingBills.length === 0) {
      return {
        intent: "upcoming_bills",
        answer: "You do not have any active recurring bills or commitments recorded yet. Add bills under Profile or Allocation to track due dates.",
      };
    }
    const totalBills = snapshot.upcomingBills.reduce((s, b) => s + b.amount, 0);
    return {
      intent: "upcoming_bills",
      answer: `You have ${snapshot.upcomingBills.length} upcoming recurring commitments totaling ${formatINR(totalBills)}: ${snapshot.upcomingBills
        .slice(0, 5)
        .map((b) => `${b.title} (${formatINR(b.amount)}, due in ${b.daysUntilDue}d)`)
        .join("; ")}.`,
      dataPoints: snapshot.upcomingBills.slice(0, 5).map((b) => ({
        label: b.title,
        value: `${formatINR(b.amount)} (${b.daysUntilDue} days)`,
      })),
    };
  }

  // 5. Savings for a family member / loved one ("mother", "father", etc.)
  const relationships = ["mother", "father", "brother", "sister", "spouse", "wife", "husband", "son", "daughter"];
  const mentionedRel = relationships.find((r) => lower.includes(r));
  const mentionedMember = workspace.familyMembers.find(
    (m) =>
      lower.includes(m.name.toLowerCase()) ||
      (mentionedRel &&
        (m.relationship === mentionedRel ||
          (mentionedRel === "wife" && m.relationship === "spouse") ||
          (mentionedRel === "husband" && m.relationship === "spouse")))
  );

  if (mentionedRel || mentionedMember || lower.includes("saved for") || lower.includes("बचत")) {
    const matchingFunds = workspace.savingsFunds.filter((f) => {
      if (mentionedMember && f.familyMemberId === mentionedMember.id) return true;
      if (mentionedRel && f.name.toLowerCase().includes(mentionedRel)) return true;
      return false;
    });

    if (matchingFunds.length > 0) {
      const totalSaved = matchingFunds.reduce((s, f) => s + f.currentBalance, 0);
      const totalTarget = matchingFunds.reduce((s, f) => s + f.targetAmount, 0);
      return {
        intent: "loved_one_savings",
        answer: `You have saved ${formatINR(totalSaved)} across ${matchingFunds.length} fund(s) for ${mentionedMember?.name ?? mentionedRel}: ${matchingFunds
          .map(
            (f) =>
              `${f.name}: ${formatINR(f.currentBalance)} / ${formatINR(f.targetAmount)}`
          )
          .join("; ")}.`,
        dataPoints: [
          { label: "Saved", value: formatINR(totalSaved) },
          { label: "Target", value: formatINR(totalTarget) },
          { label: "Remaining", value: formatINR(Math.max(0, totalTarget - totalSaved)) },
        ],
      };
    }

    if (lower.includes("total saving") || lower.includes("emergency")) {
      return {
        intent: "savings_summary",
        answer: `Your Emergency Fund balance is ${formatINR(snapshot.totalEmergencyBalance)}, Planned Funds are ${formatINR(snapshot.totalPlannedFundsBalance)}, and Loved Ones / Occasion Funds are ${formatINR(snapshot.totalLovedOnesSavings)}.`,
      };
    }

    return {
      intent: "loved_one_savings_not_found",
      answer: `I couldn't find a dedicated savings fund for "${mentionedRel ?? "that family member"}" in your Goals & Funds yet.`,
    };
  }

  // 6. Specific category budget remaining ("remaining in my petrol budget")
  if (lower.includes("remaining") || lower.includes("budget") || lower.includes("left in") || lower.includes("बजट")) {
    const matchingAlloc = snapshot.allocationSummary.items.find((i) =>
      lower.includes(i.categoryName.toLowerCase())
    );
    if (matchingAlloc) {
      return {
        intent: "category_budget_remaining",
        answer: `In ${formatPeriodLabel(periodKey)}, your ${matchingAlloc.categoryName} budget is ${formatINR(matchingAlloc.effectiveBudget)}. You have spent ${formatINR(matchingAlloc.spentAmount)}, leaving ${formatINR(matchingAlloc.remainingAmount)} remaining.`,
        dataPoints: [
          { label: "Allocated", value: formatINR(matchingAlloc.effectiveBudget) },
          { label: "Spent", value: formatINR(matchingAlloc.spentAmount) },
          { label: "Remaining", value: formatINR(matchingAlloc.remainingAmount) },
        ],
      };
    }

    return {
      intent: "overall_budget_remaining",
      answer: `For ${formatPeriodLabel(periodKey)}, you have allocated ${formatINR(snapshot.allocationSummary.totalAllocated)} out of ${formatINR(snapshot.incomeSummary.totalActualEarnedIncome)} actual income, spent ${formatINR(snapshot.totalActualExpenses)}, and have ${formatINR(snapshot.remainingBudget)} remaining in allocated budgets (plus ${formatINR(snapshot.allocationSummary.unallocatedBalance)} unallocated).`,
    };
  }

  // 7. Income received (overall or from a specific source like "teaching")
  if (lower.includes("income") || lower.includes("earn") || lower.includes("receive") || lower.includes("salary") || lower.includes("आय")) {
    const matchingSource = snapshot.incomeSummary.bySource.find((s) =>
      lower.includes(s.sourceName.toLowerCase())
    );
    // Also match partial words like "teaching" -> "School Salary" or "Private Tuition" or "Coaching"
    const teachingMatches = lower.includes("teach")
      ? snapshot.incomeSummary.bySource.filter((s) =>
          /teach|school|college|tuition|coaching|course/i.test(s.sourceName)
        )
      : [];

    if (matchingSource) {
      return {
        intent: "income_by_source",
        answer: `Actual income received from ${matchingSource.sourceName} in ${formatPeriodLabel(periodKey)}: ${formatINR(matchingSource.actual)} (Expected: ${formatINR(matchingSource.expected)}).`,
      };
    }

    if (teachingMatches.length > 0) {
      const sum = teachingMatches.reduce((acc, s) => acc + s.actual, 0);
      return {
        intent: "income_by_domain",
        answer: `Actual teaching-related income received in ${formatPeriodLabel(periodKey)} is ${formatINR(sum)} across: ${teachingMatches
          .map((s) => `${s.sourceName} (${formatINR(s.actual)})`)
          .join(", ")}.`,
      };
    }

    return {
      intent: "income_summary",
      answer: `Total actual earned income in ${formatPeriodLabel(periodKey)} is ${formatINR(snapshot.incomeSummary.totalActualEarnedIncome)}. Pending expected income (not yet received) is ${formatINR(snapshot.incomeSummary.totalExpectedIncome)}.`,
      dataPoints: snapshot.incomeSummary.bySource.map((s) => ({
        label: s.sourceName,
        value: formatINR(s.actual),
      })),
    };
  }

  // 8. Total spent this month
  if (lower.includes("spend") || lower.includes("spent") || lower.includes("expense") || lower.includes("खर्च")) {
    const byCat = new Map<string, number>();
    for (const exp of workspace.expenses.filter((e) => getPeriodKey(e.transactionDate) === periodKey)) {
      byCat.set(exp.categoryName, (byCat.get(exp.categoryName) ?? 0) + exp.amount);
    }
    const topCats = Array.from(byCat.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return {
      intent: "monthly_spending",
      answer: `You have spent ${formatINR(snapshot.totalActualExpenses)} in ${formatPeriodLabel(periodKey)}.${
        topCats.length > 0
          ? ` Top categories: ${topCats.map(([c, v]) => `${c} (${formatINR(v)})`).join(", ")}.`
          : ""
      }`,
      dataPoints: topCats.map(([c, v]) => ({ label: c, value: formatINR(v) })),
    };
  }

  // 9. Honest limitation fallback
  return {
    intent: "unsupported_query",
    answer:
      "I am a rule-based offline Money Assistant using only your recorded MoneyLive data. I cannot reliably answer that specific question from the available financial tables.",
    limitationNote:
      "Try asking about monthly spending, category budget remaining, income by source, savings for a family member, exceeded budgets, upcoming bills, month comparisons, or affordability.",
  };
}

export class RuleBasedAssistantProvider implements AssistantProvider {
  name = "MoneyLive Local Rule Engine (Free)";

  async answer(
    query: string,
    workspace: UserWorkspaceData,
    periodKey = getPeriodKey()
  ): Promise<AssistantResponse> {
    return answerMoneyQuestion(query, workspace, periodKey);
  }
}
