"use client";

import React, { useMemo } from "react";
import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  Wallet,
  TrendingDown,
  PieChart as PieIcon,
  PiggyBank,
  ShieldCheck,
  Cake,
  CalendarClock,
  Target,
  Zap,
  AlertTriangle,
  Briefcase,
} from "lucide-react";
import { useDashboardSnapshot, useFinance } from "@/context/FinanceContext";
import {
  calculateIncomeSummary,
  generateFinancialInsights,
} from "@/lib/finance/accounting";
import {
  formatINR,
  formatPeriodLabel,
  getPreviousPeriodKey,
} from "@/lib/format/currency";
import { t } from "@/lib/i18n/translations";

const CHART_COLORS = [
  "#0f766e",
  "#0284c7",
  "#d97706",
  "#db2777",
  "#7c3aed",
  "#059669",
  "#dc2626",
  "#475569",
];

export type NavTab =
  | "dashboard"
  | "income"
  | "allocation"
  | "expenses"
  | "goals"
  | "assistant"
  | "reports"
  | "ledger"
  | "settings"
  | "help";

export function DashboardModule({
  onNavigate,
  onOpenQuickExpense,
}: {
  onNavigate: (tab: NavTab) => void;
  onOpenQuickExpense: () => void;
}) {
  const { workspace, periodKey } = useFinance();
  const snapshot = useDashboardSnapshot();

  const insights = useMemo(
    () => (workspace ? generateFinancialInsights(workspace, periodKey) : []),
    [workspace, periodKey]
  );

  const monthlyComparisonData = useMemo(() => {
    if (!workspace) return [];
    const keys: string[] = [];
    let cur = periodKey;
    for (let i = 0; i < 4; i++) {
      keys.unshift(cur);
      cur = getPreviousPeriodKey(cur);
    }
    return keys.map((k) => {
      const inc = calculateIncomeSummary(workspace.incomeTransactions, k)
        .totalActualEarnedIncome;
      const exp = workspace.expenses
        .filter((e) => e.transactionDate.startsWith(k))
        .reduce((s, e) => s + e.amount, 0);
      return { month: k, income: inc, expenses: exp };
    });
  }, [workspace, periodKey]);

  const expenseDistributionData = useMemo(() => {
    if (!workspace) return [];
    const map = new Map<string, number>();
    for (const e of workspace.expenses.filter((x) =>
      x.transactionDate.startsWith(periodKey)
    )) {
      map.set(e.categoryName, (map.get(e.categoryName) ?? 0) + e.amount);
    }
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [workspace, periodKey]);

  if (!workspace || !snapshot) return null;

  const dict = t(workspace.preferences.language);
  const incomeDistribution = snapshot.incomeSummary.bySource
    .filter((s) => s.actual > 0)
    .map((s) => ({ name: s.sourceName, value: s.actual }));

  const savingsProgressData = workspace.savingsFunds
    .filter((f) => f.isActive)
    .slice(0, 5)
    .map((f) => ({
      name: f.name.length > 18 ? `${f.name.slice(0, 16)}…` : f.name,
      saved: f.currentBalance,
      remaining: Math.max(0, f.targetAmount - f.currentBalance),
    }));

  const showBusinessCard =
    workspace.profile.businessModeEnabled ||
    snapshot.incomeSummary.totalBusinessRevenue > 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {dict.dashboard.title}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            {workspace.profile.displayName} •{" "}
            {formatPeriodLabel(periodKey, workspace.preferences.language)} •{" "}
            {dict.dashboard.expectedNote}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenQuickExpense}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold shadow-sm"
        >
          <Zap className="w-4 h-4" />
          <span>{dict.dashboard.quickExpense}</span>
        </button>
      </div>

      {/* Allocation Over-Limit Warning */}
      {snapshot.allocationSummary.hasWarning && (
        <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm text-red-900 dark:text-red-200">
            <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
            <div>{snapshot.allocationSummary.warnings.join(" ")}</div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("allocation")}
            className="shrink-0 text-xs font-semibold text-red-700 dark:text-red-300 underline"
          >
            Fix Allocation
          </button>
        </div>
      )}

      {/* Top 6 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{dict.dashboard.actualIncome}</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-700 dark:text-emerald-400 mt-1.5">
            {formatINR(snapshot.incomeSummary.totalActualEarnedIncome)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Expected pending: {formatINR(snapshot.incomeSummary.totalExpectedIncome)}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{dict.dashboard.allocatedAmount}</span>
            <PieIcon className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl font-bold mt-1.5">
            {formatINR(snapshot.allocationSummary.totalAllocated)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {snapshot.allocationSummary.items.length} active budget buckets
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{dict.dashboard.actualExpenses}</span>
            <TrendingDown className="w-4 h-4 text-red-600" />
          </div>
          <div className="text-xl font-bold text-red-600 dark:text-red-400 mt-1.5">
            {formatINR(snapshot.totalActualExpenses)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {workspace.expenses.filter((e) => e.transactionDate.startsWith(periodKey)).length}{" "}
            transactions
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{dict.dashboard.remainingBudget}</span>
            <ShieldCheck className="w-4 h-4 text-blue-600" />
          </div>
          <div
            className={`text-xl font-bold mt-1.5 ${
              snapshot.remainingBudget < 0 ? "text-red-600" : "text-slate-900 dark:text-white"
            }`}
          >
            {formatINR(snapshot.remainingBudget)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Allocated minus spent</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{dict.dashboard.unallocatedBalance}</span>
            <Zap className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-xl font-bold text-amber-600 mt-1.5">
            {formatINR(snapshot.allocationSummary.unallocatedBalance)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Ready to assign purpose</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{dict.dashboard.savingsContributions}</span>
            <PiggyBank className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-xl font-bold text-purple-700 dark:text-purple-400 mt-1.5">
            {formatINR(snapshot.totalSavingsContributions)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Emergency bal: {formatINR(snapshot.totalEmergencyBalance)}
          </div>
        </div>
      </div>

      {/* Adaptive Business Strip (shown only if user has business mode / revenue) */}
      {showBusinessCard && (
        <div className="rounded-2xl bg-gradient-to-r from-slate-900 to-teal-900 text-white p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Briefcase className="w-5 h-5 text-teal-300" />
            <div>
              <div className="text-sm font-semibold">Business Revenue vs Personal Profit</div>
              <div className="text-xs text-teal-100/80">
                Business expenses and business liabilities are separated from household finances.
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-6 text-xs">
            <div>
              <div className="text-teal-200">Gross Revenue</div>
              <div className="text-base font-bold">
                {formatINR(snapshot.incomeSummary.totalBusinessRevenue)}
              </div>
            </div>
            <div>
              <div className="text-teal-200">Business Costs</div>
              <div className="text-base font-bold">
                {formatINR(snapshot.incomeSummary.totalBusinessExpenses)}
              </div>
            </div>
            <div>
              <div className="text-teal-200">Net Profit</div>
              <div className="text-base font-bold text-emerald-300">
                {formatINR(snapshot.incomeSummary.totalBusinessProfit)}
              </div>
            </div>
            {snapshot.totalBusinessLiabilities > 0 && (
              <div>
                <div className="text-teal-200">Business Debt</div>
                <div className="text-base font-bold text-amber-300">
                  {formatINR(snapshot.totalBusinessLiabilities)}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Charts Row 1: Monthly Income vs Expenses + Expense Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-semibold text-base mb-4">Monthly Income vs Expenses</h3>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyComparisonData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(v) => formatINR(Number(v))} />
                <Legend />
                <Bar dataKey="income" name="Actual Income" fill="#0f766e" radius={[6, 6, 0, 0]} />
                <Bar dataKey="expenses" name="Actual Expenses" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-semibold text-base mb-4">Expense Distribution</h3>
          {expenseDistributionData.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              No expenses recorded in {periodKey} yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={expenseDistributionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={72}
                  >
                    {expenseDistributionData.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatINR(Number(v))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row 2: Income Distribution + Savings Progress + Category Utilization */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-semibold text-base mb-4">Income Distribution</h3>
          {incomeDistribution.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">
              Record actual income to view breakdown.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={incomeDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={42}
                    outerRadius={74}
                  >
                    {incomeDistribution.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatINR(Number(v))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-semibold text-base mb-4">Savings Progress</h3>
          {savingsProgressData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">
              Create an Emergency or Goal fund to track progress.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={savingsProgressData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis type="number" tick={{ fontSize: 11 }} />
                  <YAxis dataKey="name" type="category" width={105} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatINR(Number(v))} />
                  <Bar dataKey="saved" stackId="a" name="Saved" fill="#059669" />
                  <Bar dataKey="remaining" stackId="a" name="Remaining" fill="#cbd5e1" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-base">Category Budget Utilization</h3>
            <button
              type="button"
              onClick={() => onNavigate("allocation")}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
            >
              Manage
            </button>
          </div>
          <div className="space-y-3">
            {snapshot.allocationSummary.items.slice(0, 5).map((item) => (
              <div key={item.id} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium truncate">{item.categoryName}</span>
                  <span>
                    {formatINR(item.spentAmount)} / {formatINR(item.effectiveBudget)}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full ${
                      item.isOverspent
                        ? "bg-red-600"
                        : item.utilizationPercent >= 80
                        ? "bg-amber-500"
                        : "bg-teal-600"
                    }`}
                    style={{ width: `${Math.min(100, item.utilizationPercent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Upcoming Bills, Upcoming Birthdays, Goals, Insights & Recent Ledger */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Upcoming Bills */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-teal-600" />
              <span>{dict.dashboard.upcomingBills}</span>
            </h3>
            <span className="text-xs text-slate-500">{snapshot.upcomingBills.length}</span>
          </div>
          {snapshot.upcomingBills.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming recurring bills configured.</p>
          ) : (
            <div className="space-y-2">
              {snapshot.upcomingBills.slice(0, 5).map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between text-xs rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2"
                >
                  <div>
                    <div className="font-medium">{b.title}</div>
                    <div className="text-slate-500">Due in {b.daysUntilDue} days</div>
                  </div>
                  <div className="font-semibold">{formatINR(b.amount)}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Upcoming Birthdays (Adaptive: shows helpful prompt or birthdays) */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Cake className="w-4 h-4 text-pink-600" />
              <span>{dict.dashboard.upcomingBirthdays}</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate("goals")}
              className="text-xs text-teal-700 dark:text-teal-400 hover:underline"
            >
              View Funds
            </button>
          </div>
          {snapshot.upcomingBirthdays.length === 0 ? (
            <p className="text-xs text-slate-500">
              No family birthdays tracked yet. Add loved ones in Goals &amp; Funds to reserve monthly.
            </p>
          ) : (
            <div className="space-y-2">
              {snapshot.upcomingBirthdays.slice(0, 4).map((b) => (
                <div
                  key={b.id}
                  className="rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs flex justify-between items-center"
                >
                  <div>
                    <div className="font-medium">
                      {b.name} ({b.relationship})
                    </div>
                    <div className="text-slate-500">
                      {b.daysRemaining} days left • Reserve {formatINR(b.recommendedMonthly)}/mo
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-semibold">{formatINR(b.fundBalance)}</div>
                    <div className="text-[10px] text-slate-500">of {formatINR(b.targetBudget)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Active Financial Goals & Insights */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-600" />
              <span>{dict.dashboard.activeGoals} &amp; Insights</span>
            </h3>
          </div>
          <div className="space-y-2">
            {snapshot.activeGoals.slice(0, 3).map((g) => (
              <div
                key={g.id}
                className="rounded-xl bg-slate-50 dark:bg-slate-950 px-3 py-2 text-xs flex justify-between"
              >
                <span className="font-medium">{g.title}</span>
                <span>
                  {formatINR(g.currentAmount)} / {formatINR(g.targetAmount)}
                </span>
              </div>
            ))}
            {insights.slice(0, 2).map((ins) => (
              <div
                key={ins.id}
                className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 px-3 py-2 text-xs"
              >
                <div className="font-semibold">{ins.title}</div>
                <div className="text-slate-600 dark:text-slate-300 mt-0.5">{ins.detail}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Transactions Ledger Preview */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-base">{dict.dashboard.recentTransactions}</h3>
          <button
            type="button"
            onClick={() => onNavigate("ledger")}
            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
          >
            Open Full Activity Ledger
          </button>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800/60">
          {snapshot.recentTransactions.slice(0, 6).map((l) => (
            <div key={l.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-medium">{l.description}</div>
                <div className="text-xs text-slate-500">
                  {l.categoryName} • {l.reason}
                </div>
              </div>
              <div
                className={`font-semibold whitespace-nowrap ${
                  l.signedImpact > 0
                    ? "text-emerald-600"
                    : l.signedImpact < 0
                    ? "text-red-600"
                    : "text-slate-500"
                }`}
              >
                {l.signedImpact > 0
                  ? `+${formatINR(l.signedImpact)}`
                  : l.signedImpact < 0
                  ? formatINR(l.signedImpact)
                  : `${formatINR(l.amount)} (Reserved)`}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
