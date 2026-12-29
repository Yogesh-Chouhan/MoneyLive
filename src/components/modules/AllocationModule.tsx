"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, ArrowLeftRight, Plus, Trash2, PieChart as PieIcon } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { calculateIncomeSummary, evaluateAllocations } from "@/lib/finance/accounting";
import { formatINR, formatPeriodLabel } from "@/lib/format/currency";

export function AllocationModule() {
  const {
    workspace,
    periodKey,
    upsertAllocation,
    deleteAllocation,
    reallocateBetweenCategories,
  } = useFinance();

  const [categoryName, setCategoryName] = useState("");
  const [allocationType, setAllocationType] = useState<"percentage" | "fixed">("fixed");
  const [percentageValue, setPercentageValue] = useState("10");
  const [fixedAmount, setFixedAmount] = useState("");
  const [notes, setNotes] = useState("");

  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [moveAmount, setMoveAmount] = useState("");
  const [moveFeedback, setMoveFeedback] = useState<string | null>(null);

  const summary = useMemo(() => {
    if (!workspace) return null;
    const income = calculateIncomeSummary(workspace.incomeTransactions, periodKey)
      .totalActualEarnedIncome;
    return evaluateAllocations(
      workspace.allocations,
      workspace.expenses,
      income,
      periodKey,
      workspace.preferences.carryForwardUnused
    );
  }, [workspace, periodKey]);

  if (!workspace || !summary) return null;

  const activeCategoryNames = Array.from(
    new Set(workspace.categories.filter((c) => c.isActive).map((c) => c.name))
  );

  function handleAddAllocation(e: React.FormEvent) {
    e.preventDefault();
    if (!categoryName.trim()) return;
    const cat = workspace!.categories.find(
      (c) => c.name.toLowerCase() === categoryName.trim().toLowerCase()
    );
    upsertAllocation({
      categoryId: cat?.id,
      categoryName: categoryName.trim(),
      allocationType,
      percentageValue: allocationType === "percentage" ? Number(percentageValue) || 0 : 0,
      fixedAmount: allocationType === "fixed" ? Number(fixedAmount) || 0 : 0,
      notes: notes.trim() || undefined,
    });
    setCategoryName("");
    setFixedAmount("");
    setNotes("");
  }

  function handleReallocate(e: React.FormEvent) {
    e.preventDefault();
    setMoveFeedback(null);
    const res = reallocateBetweenCategories(
      fromId,
      toId,
      Number(moveAmount) || 0,
      "User-initiated budget reallocation"
    );
    if (!res.ok) {
      setMoveFeedback(res.error ?? "Failed to reallocate.");
      return;
    }
    setMoveAmount("");
    setMoveFeedback("Budget reallocated cleanly without affecting income or expenses.");
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Income Allocation Engine
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          &ldquo;Give Every Rupee a Purpose&rdquo; for{" "}
          {formatPeriodLabel(periodKey, workspace.preferences.language)}. Mix percentage-based and
          fixed-amount allocations freely.
        </p>
      </div>

      {/* Warning Banner (Rule: never silently modify user allocations) */}
      {summary.hasWarning && (
        <div className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          <div className="text-sm text-red-900 dark:text-red-200 space-y-1">
            <div className="font-semibold">Allocation Warning — Your values were NOT altered</div>
            {summary.warnings.map((w, idx) => (
              <div key={idx}>{w}</div>
            ))}
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">Available Actual Income</div>
          <div className="text-2xl font-bold mt-1">{formatINR(summary.availableIncome)}</div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">Total Allocated</div>
          <div className="text-2xl font-bold text-teal-700 dark:text-teal-400 mt-1">
            {formatINR(summary.totalAllocated)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {summary.totalPercentage.toFixed(1)}% + {formatINR(summary.totalFixedAmount)} fixed
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">Unallocated Balance</div>
          <div className="text-2xl font-bold text-amber-600 mt-1">
            {formatINR(summary.unallocatedBalance)}
          </div>
        </div>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs text-slate-500">Over-allocated Difference</div>
          <div
            className={`text-2xl font-bold mt-1 ${
              summary.overAllocatedBy > 0 ? "text-red-600" : "text-emerald-600"
            }`}
          >
            {formatINR(summary.overAllocatedBy)}
          </div>
        </div>
      </div>

      {/* Add Allocation + Reallocate Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleAddAllocation}
          className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <h3 className="font-semibold text-base flex items-center gap-2">
            <PieIcon className="w-4 h-4 text-teal-600" />
            <span>Create or Update Category Allocation</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Category</label>
              <input
                list="moneylive-cats"
                required
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                placeholder="Choose or type category..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <datalist id="moneylive-cats">
                {activeCategoryNames.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Allocation Method</label>
              <select
                value={allocationType}
                onChange={(e) =>
                  setAllocationType(e.target.value as "percentage" | "fixed")
                }
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="fixed">Fixed Rupee Amount (₹)</option>
                <option value="percentage">Percentage of Income (%)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {allocationType === "percentage" ? (
              <div>
                <label className="block text-xs text-slate-500 mb-1">
                  Percentage (%) — Equates to{" "}
                  {formatINR(((Number(percentageValue) || 0) / 100) * summary.availableIncome)}
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.5"
                  value={percentageValue}
                  onChange={(e) => setPercentageValue(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs text-slate-500 mb-1">Fixed Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={fixedAmount}
                  onChange={(e) => setFixedAmount(e.target.value)}
                  placeholder="e.g., 5000"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-slate-500 mb-1">Purpose / Note</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Optional note..."
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Save Allocation</span>
          </button>
        </form>

        {/* Budget Reallocation */}
        <form
          onSubmit={handleReallocate}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3.5"
        >
          <h3 className="font-semibold text-base flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-teal-600" />
            <span>Reallocate Between Budgets</span>
          </h3>
          <p className="text-xs text-slate-500">
            Internal transfer between categories — never counts as new income or expense.
          </p>

          <select
            required
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="">From category...</option>
            {summary.items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.categoryName} ({formatINR(i.computedAmount)})
              </option>
            ))}
          </select>

          <select
            required
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          >
            <option value="">To category...</option>
            {summary.items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.categoryName} ({formatINR(i.computedAmount)})
              </option>
            ))}
          </select>

          <input
            type="number"
            required
            min={1}
            value={moveAmount}
            onChange={(e) => setMoveAmount(e.target.value)}
            placeholder="Amount to move (₹)"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />

          {moveFeedback && (
            <div className="text-xs rounded-xl bg-slate-100 dark:bg-slate-800 px-3 py-2">
              {moveFeedback}
            </div>
          )}

          <button
            type="submit"
            className="w-full rounded-xl bg-slate-900 dark:bg-slate-700 text-white font-semibold py-2.5 text-sm"
          >
            Move Budget
          </button>
        </form>
      </div>

      {/* Allocation Utilization Cards */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <h3 className="font-semibold text-base">
          Allocated Budgets &amp; Utilization ({summary.items.length})
        </h3>
        {summary.items.length === 0 ? (
          <div className="py-8 text-center text-sm text-slate-500">
            No allocations set for {formatPeriodLabel(periodKey)}. Create your first allocation above.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.items.map((item) => {
              const barWidth = Math.min(100, Math.max(0, item.utilizationPercent));
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-2">
                        <span>{item.categoryName}</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                          {item.allocationType === "percentage"
                            ? `${item.percentageValue}%`
                            : "Fixed"}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        Allocated: {formatINR(item.effectiveBudget)} • Spent:{" "}
                        {formatINR(item.spentAmount)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteAllocation(item.id)}
                      className="text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        item.isOverspent
                          ? "bg-red-600"
                          : item.utilizationPercent >= 80
                          ? "bg-amber-500"
                          : "bg-teal-600"
                      }`}
                      style={{ width: `${barWidth}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <span
                      className={
                        item.isOverspent
                          ? "font-semibold text-red-600"
                          : "text-emerald-700 dark:text-emerald-400 font-medium"
                      }
                    >
                      {item.isOverspent
                        ? `Overspent by ${formatINR(Math.abs(item.remainingAmount))}`
                        : `Remaining: ${formatINR(item.remainingAmount)}`}
                    </span>
                    <span className="text-slate-500">{item.utilizationPercent}% used</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
