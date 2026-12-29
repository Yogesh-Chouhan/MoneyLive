"use client";

import React, { useMemo, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { FileBarChart2, ScrollText } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  calculateDashboardSnapshot,
  calculateIncomeSummary,
} from "@/lib/finance/accounting";
import {
  formatINR,
  formatPeriodLabel,
  getPreviousPeriodKey,
} from "@/lib/format/currency";

export function ReportsAndLedgerModule({
  defaultView = "reports",
}: {
  defaultView?: "reports" | "ledger";
}) {
  const { workspace, periodKey } = useFinance();
  const [view, setView] = useState<"reports" | "ledger">(defaultView);

  const snapshot = useMemo(
    () => (workspace ? calculateDashboardSnapshot(workspace, periodKey) : null),
    [workspace, periodKey]
  );

  // Build 6-month trend ending at periodKey
  const sixMonthSeries = useMemo(() => {
    if (!workspace) return [];
    const keys: string[] = [];
    let cursor = periodKey;
    for (let i = 0; i < 6; i++) {
      keys.unshift(cursor);
      cursor = getPreviousPeriodKey(cursor);
    }
    return keys.map((k) => {
      const inc = calculateIncomeSummary(workspace.incomeTransactions, k)
        .totalActualEarnedIncome;
      const exp = workspace.expenses
        .filter((e) => e.transactionDate.startsWith(k))
        .reduce((s, e) => s + e.amount, 0);
      return {
        month: k,
        income: inc,
        expenses: exp,
        netSaved: Math.max(0, inc - exp),
      };
    });
  }, [workspace, periodKey]);

  if (!workspace || !snapshot) return null;

  const yearPrefix = periodKey.slice(0, 4);
  const yearlyActualIncome = workspace.incomeTransactions
    .filter(
      (t) =>
        t.status === "received" &&
        !t.isLoanOrTransfer &&
        (t.actualReceiptDate || "").startsWith(yearPrefix)
    )
    .reduce((s, t) => s + t.netPersonalIncome, 0);
  const yearlyActualExpenses = workspace.expenses
    .filter((e) => e.transactionDate.startsWith(yearPrefix))
    .reduce((s, e) => s + e.amount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            {view === "reports" ? "Monthly & Annual Financial Reports" : "Complete Activity Ledger"}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Actuals separated from planned amounts • Every balance change carries an auditable reason.
          </p>
        </div>
        <div className="flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => setView("reports")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              view === "reports"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <FileBarChart2 className="w-3.5 h-3.5" />
            <span>Reports</span>
          </button>
          <button
            type="button"
            onClick={() => setView("ledger")}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg ${
              view === "ledger"
                ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                : "text-slate-600 dark:text-slate-400"
            }`}
          >
            <ScrollText className="w-3.5 h-3.5" />
            <span>Activity Ledger</span>
          </button>
        </div>
      </div>

      {view === "reports" ? (
        <div className="space-y-6">
          {/* Annual & Monthly Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">{formatPeriodLabel(periodKey)} Income</div>
              <div className="text-xl font-bold text-emerald-600 mt-1">
                {formatINR(snapshot.incomeSummary.totalActualEarnedIncome)}
              </div>
              <div className="text-[11px] text-slate-500">
                Planned/Expected pending: {formatINR(snapshot.incomeSummary.totalExpectedIncome)}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">{formatPeriodLabel(periodKey)} Expenses</div>
              <div className="text-xl font-bold text-red-600 mt-1">
                {formatINR(snapshot.totalActualExpenses)}
              </div>
              <div className="text-[11px] text-slate-500">
                Planned budget: {formatINR(snapshot.allocationSummary.totalAllocated)}
              </div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">{yearPrefix} Annual Income</div>
              <div className="text-xl font-bold mt-1">{formatINR(yearlyActualIncome)}</div>
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs text-slate-500">{yearPrefix} Annual Expenses</div>
              <div className="text-xl font-bold mt-1">{formatINR(yearlyActualExpenses)}</div>
            </div>
          </div>

          {/* 6-Month Comparison Chart */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <h3 className="font-semibold text-base mb-4">6-Month Income vs Expenses Trend</h3>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sixMonthSeries}>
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

          {/* Category-wise Budget Report */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
            <h3 className="font-semibold text-base mb-3">
              Category-wise Planned vs Actual Report ({formatPeriodLabel(periodKey)})
            </h3>
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  <th className="py-2 pr-4">Category</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Planned Budget</th>
                  <th className="py-2 pr-4">Actual Spent</th>
                  <th className="py-2 pr-4">Variance</th>
                  <th className="py-2">Utilization</th>
                </tr>
              </thead>
              <tbody>
                {snapshot.allocationSummary.items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-4 font-medium">{item.categoryName}</td>
                    <td className="py-2.5 pr-4 text-xs capitalize">{item.allocationType}</td>
                    <td className="py-2.5 pr-4">{formatINR(item.effectiveBudget)}</td>
                    <td className="py-2.5 pr-4">{formatINR(item.spentAmount)}</td>
                    <td
                      className={`py-2.5 pr-4 font-semibold ${
                        item.remainingAmount < 0 ? "text-red-600" : "text-emerald-600"
                      }`}
                    >
                      {formatINR(item.remainingAmount)}
                    </td>
                    <td className="py-2.5 text-xs">{item.utilizationPercent}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* COMPLETE FINANCIAL ACTIVITY LEDGER */
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
          <h3 className="font-semibold text-base mb-3">
            Auditable Financial Activity Ledger ({workspace.ledger.length} entries)
          </h3>
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <th className="py-2 pr-3">Date &amp; Time</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Category</th>
                <th className="py-2 pr-3">Description &amp; Reason</th>
                <th className="py-2 pr-3 text-right">Impact</th>
                <th className="py-2 pr-3 text-right">Prev Bal</th>
                <th className="py-2 text-right">Updated Bal</th>
              </tr>
            </thead>
            <tbody>
              {workspace.ledger.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-slate-500">
                    No ledger entries yet.
                  </td>
                </tr>
              ) : (
                workspace.ledger.map((l) => (
                  <tr key={l.id} className="border-b border-slate-100 dark:border-slate-800/60">
                    <td className="py-2.5 pr-3 font-mono text-xs whitespace-nowrap">
                      {new Date(l.occurredAt).toLocaleString("en-IN", {
                        dateStyle: "short",
                        timeStyle: "short",
                      })}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                        {l.entryType.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-medium">{l.categoryName}</td>
                    <td className="py-2.5 pr-3">
                      <div className="text-xs font-medium">{l.description}</div>
                      <div className="text-[11px] text-slate-500">{l.reason}</div>
                    </td>
                    <td
                      className={`py-2.5 pr-3 text-right font-semibold whitespace-nowrap ${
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
                        : `${formatINR(l.amount)} (Internal)`}
                    </td>
                    <td className="py-2.5 pr-3 text-right text-xs text-slate-500">
                      {formatINR(l.previousBalance)}
                    </td>
                    <td className="py-2.5 text-right text-xs font-semibold">
                      {formatINR(l.updatedBalance)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
