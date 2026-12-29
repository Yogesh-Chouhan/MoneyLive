"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Plus,
  CheckCircle2,
  Clock,
  Briefcase,
  Landmark,
  Trash2,
  IndianRupee,
  Edit2,
} from "lucide-react";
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
import { useFinance } from "@/context/FinanceContext";
import { calculateIncomeSummary } from "@/lib/finance/accounting";
import { formatINR, formatPeriodLabel, todayISO } from "@/lib/format/currency";
import type { FrequencyType, IncomeType } from "@/types/finance";

export function IncomeModule() {
  const {
    workspace,
    periodKey,
    addIncomeSource,
    updateIncomeSource,
    deleteIncomeSource,
    recordIncomeTransaction,
    updateIncomeTransaction,
    deleteIncomeTransaction,
    markExpectedIncomeReceived,
    setHasUnsavedChanges,
  } = useFinance();

  const [editingTxId, setEditingTxId] = useState<string | null>(null);
  const [editGross, setEditGross] = useState("");
  const [editBizExpense, setEditBizExpense] = useState("0");

  const [showAddSource, setShowAddSource] = useState(false);
  const [srcName, setSrcName] = useState("");
  const [srcExpected, setSrcExpected] = useState("");
  const [srcType, setSrcType] = useState<IncomeType>("variable");
  const [srcFreq, setSrcFreq] = useState<FrequencyType>("monthly");
  const [srcDay, setSrcDay] = useState("5");
  const [srcIsBiz, setSrcIsBiz] = useState(false);

  const [txSourceId, setTxSourceId] = useState("");
  const [txCustomSource, setTxCustomSource] = useState("");
  const [txGross, setTxGross] = useState("");
  const [txBizExpense, setTxBizExpense] = useState("0");
  const [txStatus, setTxStatus] = useState<"received" | "expected">("received");
  const [txDate, setTxDate] = useState(() => todayISO());
  const [txIsLoan, setTxIsLoan] = useState(false);
  const [txNotes, setTxNotes] = useState("");

  useEffect(() => {
    setHasUnsavedChanges(Boolean(txGross.trim() || srcName.trim() || editingTxId));
    return () => setHasUnsavedChanges(false);
  }, [txGross, srcName, editingTxId, setHasUnsavedChanges]);

  const summary = useMemo(
    () =>
      workspace
        ? calculateIncomeSummary(workspace.incomeTransactions, periodKey)
        : null,
    [workspace, periodKey]
  );

  if (!workspace || !summary) return null;

  function handleCreateSource(e: React.FormEvent) {
    e.preventDefault();
    if (!srcName.trim()) return;
    addIncomeSource({
      name: srcName.trim(),
      expectedAmount: Number(srcExpected) || 0,
      incomeType: srcType,
      frequency: srcFreq,
      expectedPaymentDay: Number(srcDay) || 5,
      isActive: true,
      isBusinessRevenue: srcIsBiz,
    });
    setSrcName("");
    setSrcExpected("");
    setSrcIsBiz(false);
    setShowAddSource(false);
  }

  function handleRecordIncome(e: React.FormEvent) {
    e.preventDefault();
    const selectedSrc = workspace!.incomeSources.find((s) => s.id === txSourceId);
    const sourceName = selectedSrc?.name ?? txCustomSource.trim();
    const gross = Number(txGross);
    if (!sourceName || !gross || gross <= 0) return;

    recordIncomeTransaction({
      sourceId: selectedSrc?.id,
      sourceName,
      grossAmount: gross,
      businessExpenses: txIsLoan ? 0 : Number(txBizExpense) || 0,
      expectedDate: txDate,
      actualReceiptDate: txStatus === "received" ? txDate : undefined,
      status: txStatus,
      isLoanOrTransfer: txIsLoan,
      notes: txNotes.trim() || undefined,
    });

    setTxGross("");
    setTxBizExpense("0");
    setTxNotes("");
    setTxIsLoan(false);
  }

  const periodTxs = workspace.incomeTransactions.filter((t) => {
    const d = t.status === "received" ? t.actualReceiptDate || t.expectedDate : t.expectedDate;
    return d ? d.startsWith(periodKey) : true;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Income Management
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Period: {formatPeriodLabel(periodKey, workspace.preferences.language)} • Expected
            income is never counted until actually received.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddSource((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
        >
          <Plus className="w-4 h-4" />
          <span>Add Income Source</span>
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Actual Received</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1">
            {formatINR(summary.totalActualEarnedIncome)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Net spendable earned income</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pending Expected</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {formatINR(summary.totalExpectedIncome)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Excluded from available income</div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Business Revenue vs Profit</span>
            <Briefcase className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
            {formatINR(summary.totalBusinessProfit)}{" "}
            <span className="text-xs font-normal text-slate-500">
              profit / {formatINR(summary.totalBusinessRevenue)} rev
            </span>
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Business costs: {formatINR(summary.totalBusinessExpenses)}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Borrowed / Loan Receipts</span>
            <Landmark className="w-4 h-4 text-slate-500" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
            {formatINR(summary.totalBorrowedFunds)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Not counted as earned income</div>
        </div>
      </div>

      {/* Add Income Source Drawer */}
      {showAddSource && (
        <form
          onSubmit={handleCreateSource}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-teal-300 dark:border-teal-800 p-5 space-y-4"
        >
          <h3 className="font-semibold text-sm">New Income Source</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input
              type="text"
              required
              value={srcName}
              onChange={(e) => setSrcName(e.target.value)}
              placeholder="Source name (e.g., Tuition)"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="number"
              min={0}
              value={srcExpected}
              onChange={(e) => setSrcExpected(e.target.value)}
              placeholder="Expected ₹"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <select
              value={srcType}
              onChange={(e) => setSrcType(e.target.value as IncomeType)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="fixed">Fixed</option>
              <option value="variable">Variable</option>
              <option value="irregular">Irregular</option>
              <option value="one_time">One-time</option>
            </select>
            <select
              value={srcFreq}
              onChange={(e) => setSrcFreq(e.target.value as FrequencyType)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
              <option value="yearly">Yearly</option>
              <option value="custom">Custom</option>
            </select>
            <input
              type="number"
              min={1}
              max={31}
              value={srcDay}
              onChange={(e) => setSrcDay(e.target.value)}
              placeholder="Expected day"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={srcIsBiz}
                onChange={(e) => setSrcIsBiz(e.target.checked)}
              />
              <span>This is Business Revenue (allows deducting business expenses before personal profit)</span>
            </label>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setShowAddSource(false)}
                className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
              >
                Save Source
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Main 2-column grid: Record Income + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={handleRecordIncome}
          className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <h3 className="font-semibold text-base flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-teal-600" />
            <span>Record Income / Receipt</span>
          </h3>

          <div>
            <label className="block text-xs text-slate-500 mb-1">Income Source</label>
            <select
              value={txSourceId}
              onChange={(e) => setTxSourceId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="">-- Custom / Other Source --</option>
              {workspace.incomeSources
                .filter((s) => s.isActive)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} {s.isBusinessRevenue ? "(Business)" : ""}
                  </option>
                ))}
            </select>
          </div>

          {!txSourceId && (
            <div>
              <label className="block text-xs text-slate-500 mb-1">Custom Source Name</label>
              <input
                type="text"
                required={!txSourceId}
                value={txCustomSource}
                onChange={(e) => setTxCustomSource(e.target.value)}
                placeholder="e.g., Freelance Logo, Friend Loan"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Gross Amount (₹)</label>
              <input
                type="number"
                required
                min={1}
                value={txGross}
                onChange={(e) => setTxGross(e.target.value)}
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Business Expense (₹)</label>
              <input
                type="number"
                min={0}
                disabled={txIsLoan}
                value={txBizExpense}
                onChange={(e) => setTxBizExpense(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm disabled:opacity-50"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Status</label>
              <select
                value={txStatus}
                onChange={(e) => setTxStatus(e.target.value as "received" | "expected")}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="received">Received Now (Actual)</option>
                <option value="expected">Expected (Upcoming)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">Date</label>
              <input
                type="date"
                value={txDate}
                onChange={(e) => setTxDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={txIsLoan}
              onChange={(e) => setTxIsLoan(e.target.checked)}
            />
            <span>Mark as Loan / Borrowed Funds (never counted as earned income)</span>
          </label>

          <input
            type="text"
            value={txNotes}
            onChange={(e) => setTxNotes(e.target.value)}
            placeholder="Optional note..."
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
          />

          <button
            type="submit"
            className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold py-2.5 text-sm"
          >
            {txStatus === "received" ? "Record Actual Receipt" : "Schedule Expected Income"}
          </button>
        </form>

        {/* Source Comparison Chart */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-semibold text-base mb-4">Income Source Comparison (Expected vs Actual)</h3>
          {summary.bySource.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-sm text-slate-500">
              Record income receipts or expected schedules to compare sources.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.bySource}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="sourceName" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val) => formatINR(Number(val))} />
                  <Legend />
                  <Bar dataKey="actual" name="Actual Received" fill="#0f766e" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="expected" name="Pending Expected" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Configured Income Sources */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <h3 className="font-semibold text-base mb-3">Your Income Sources ({workspace.incomeSources.length})</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {workspace.incomeSources.map((src) => (
            <div
              key={src.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-2"
            >
              <div>
                <div className="font-semibold text-sm flex items-center gap-2">
                  <span>{src.name}</span>
                  {src.isBusinessRevenue && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-200">
                      Business
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  Expected: {formatINR(src.expectedAmount)} • {src.incomeType} ({src.frequency})
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => updateIncomeSource(src.id, { isActive: !src.isActive })}
                  className={`text-[11px] px-2 py-0.5 rounded-full ${
                    src.isActive
                      ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                      : "bg-slate-200 text-slate-600"
                  }`}
                >
                  {src.isActive ? "Active" : "Paused"}
                </button>
                <button
                  type="button"
                  onClick={() => deleteIncomeSource(src.id)}
                  className="text-slate-400 hover:text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Income History Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
        <h3 className="font-semibold text-base mb-3">Income &amp; Receipt History</h3>
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Source</th>
              <th className="py-2 pr-4">Gross</th>
              <th className="py-2 pr-4">Biz Expense</th>
              <th className="py-2 pr-4">Net Earned</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {periodTxs.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No income transactions recorded for this period yet.
                </td>
              </tr>
            ) : (
              periodTxs.map((tx) => (
                <tr key={tx.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="py-2.5 pr-4 text-xs font-mono">
                    {tx.actualReceiptDate || tx.expectedDate || "—"}
                  </td>
                  <td className="py-2.5 pr-4 font-medium">
                    {tx.sourceName}
                    {tx.isLoanOrTransfer && (
                      <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                        Loan/Borrowed
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 pr-4">{formatINR(tx.grossAmount)}</td>
                  <td className="py-2.5 pr-4 text-slate-500">{formatINR(tx.businessExpenses)}</td>
                  <td className="py-2.5 pr-4 font-semibold text-emerald-700 dark:text-emerald-400">
                    {tx.isLoanOrTransfer ? "₹0 (Excluded)" : formatINR(tx.netPersonalIncome)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        tx.status === "received"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
                          : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                      }`}
                    >
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-2.5">
                    {editingTxId === tx.id ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          value={editGross}
                          onChange={(e) => setEditGross(e.target.value)}
                          className="w-20 rounded border border-teal-500 px-1.5 py-0.5 text-xs bg-white dark:bg-slate-950"
                          aria-label="Edit gross amount"
                        />
                        <input
                          type="number"
                          min={0}
                          value={editBizExpense}
                          onChange={(e) => setEditBizExpense(e.target.value)}
                          className="w-16 rounded border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 text-xs bg-white dark:bg-slate-950"
                          aria-label="Edit business expense"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            updateIncomeTransaction(tx.id, {
                              grossAmount: Math.max(0, Number(editGross) || 0),
                              businessExpenses: tx.isLoanOrTransfer
                                ? 0
                                : Math.max(0, Number(editBizExpense) || 0),
                            });
                            setEditingTxId(null);
                          }}
                          className="text-xs font-semibold text-teal-700 dark:text-teal-400"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingTxId(null)}
                          className="text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        {tx.status === "expected" && (
                          <button
                            type="button"
                            onClick={() => markExpectedIncomeReceived(tx.id)}
                            className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                          >
                            Mark Received
                          </button>
                        )}
                        <button
                          type="button"
                          title="Edit income record"
                          onClick={() => {
                            setEditingTxId(tx.id);
                            setEditGross(String(tx.grossAmount));
                            setEditBizExpense(String(tx.businessExpenses));
                          }}
                          className="p-1 text-slate-400 hover:text-teal-700"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete income record"
                          onClick={() => deleteIncomeTransaction(tx.id)}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
