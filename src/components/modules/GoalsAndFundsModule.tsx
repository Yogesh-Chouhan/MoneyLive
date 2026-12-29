"use client";

import React, { useState } from "react";
import {
  Shield,
  Cake,
  Heart,
  Calendar,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  Landmark,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { calculateMonthlyReservation } from "@/lib/finance/accounting";
import { formatINR, nextOccurrenceDays, todayISO } from "@/lib/format/currency";
import type { FamilyRelationship, FundKind, LiabilityType } from "@/types/finance";

export function GoalsAndFundsModule() {
  const {
    workspace,
    addFamilyMember,
    addSavingsFund,
    contributeToFund,
    withdrawFromFund,
    addLiability,
    recordLiabilityPayment,
  } = useFinance();

  const [tab, setTab] = useState<"funds" | "birthdays" | "loved_ones" | "liabilities">("funds");

  // New Fund form
  const [fundName, setFundName] = useState("");
  const [fundKind, setFundKind] = useState<FundKind>("emergency");
  const [fundTarget, setFundTarget] = useState("");
  const [fundDate, setFundDate] = useState("");
  const [fundMemberId, setFundMemberId] = useState("");

  // Contribution / Withdrawal state
  const [activeFundId, setActiveFundId] = useState<string | null>(null);
  const [txMode, setTxMode] = useState<"contribute" | "withdraw" | "occasion_expense">("contribute");
  const [txAmount, setTxAmount] = useState("");
  const [txReason, setTxReason] = useState("");
  const [txFeedback, setTxFeedback] = useState<string | null>(null);

  // Birthday / Family member form
  const [memName, setMemName] = useState("");
  const [memRel, setMemRel] = useState<FamilyRelationship>("mother");
  const [memBday, setMemBday] = useState("");
  const [memBudget, setMemBudget] = useState("6000");

  // Liability form
  const [liabName, setLiabName] = useState("");
  const [liabType, setLiabType] = useState<LiabilityType>("personal_loan");
  const [liabIsBiz, setLiabIsBiz] = useState(false);
  const [liabOutstanding, setLiabOutstanding] = useState("");
  const [liabEmi, setLiabEmi] = useState("");

  if (!workspace) return null;

  const today = todayISO();

  function handleAddFund(e: React.FormEvent) {
    e.preventDefault();
    if (!fundName.trim()) return;
    const target = Number(fundTarget) || 0;
    const calc = calculateMonthlyReservation(target, 0, fundDate || undefined, today);
    addSavingsFund({
      name: fundName.trim(),
      fundKind,
      familyMemberId: fundMemberId || undefined,
      targetAmount: target,
      currentBalance: 0,
      monthlyContribution: calc.monthlyRequired,
      targetDate: fundDate || undefined,
      occasionDate: fundKind === "birthday_occasion" ? fundDate || undefined : undefined,
      reminderDaysBefore: 14,
      isActive: true,
    });
    setFundName("");
    setFundTarget("");
    setFundDate("");
  }

  function handleFundAction(e: React.FormEvent) {
    e.preventDefault();
    if (!activeFundId) return;
    const amt = Number(txAmount);
    if (!amt || amt <= 0) return;

    if (txMode === "contribute") {
      contributeToFund(activeFundId, amt, txReason.trim() || "Monthly savings contribution");
      setTxFeedback("Contribution recorded.");
    } else {
      const res = withdrawFromFund(
        activeFundId,
        amt,
        txReason.trim() || "Fund utilization",
        txMode === "occasion_expense"
      );
      if (!res.ok) {
        setTxFeedback(res.error ?? "Unable to withdraw.");
        return;
      }
      setTxFeedback(
        txMode === "occasion_expense"
          ? "Occasion expense deducted from fund and added to expenses."
          : "Withdrawal recorded."
      );
    }
    setTxAmount("");
    setTxReason("");
    setActiveFundId(null);
  }

  function handleAddBirthdayMember(e: React.FormEvent) {
    e.preventDefault();
    if (!memName.trim()) return;
    addFamilyMember({
      name: memName.trim(),
      relationship: memRel,
      birthday: memBday || undefined,
    });
    const budget = Number(memBudget) || 5000;
    const calc = calculateMonthlyReservation(budget, 0, memBday || undefined, today);
    addSavingsFund({
      name: `${memName.trim()} Birthday Fund`,
      fundKind: "birthday_occasion",
      targetAmount: budget,
      currentBalance: 0,
      monthlyContribution: calc.monthlyRequired,
      targetDate: memBday || undefined,
      occasionDate: memBday || undefined,
      reminderDaysBefore: 14,
      isActive: true,
    });
    setMemName("");
    setMemBday("");
  }

  function handleAddLiability(e: React.FormEvent) {
    e.preventDefault();
    if (!liabName.trim()) return;
    const out = Number(liabOutstanding) || 0;
    addLiability({
      name: liabName.trim(),
      liabilityType: liabType,
      isBusinessLiability: liabIsBiz || liabType === "business_loan",
      principalAmount: out,
      outstandingAmount: out,
      emiAmount: Number(liabEmi) || 0,
      paymentDay: 10,
      isActive: true,
    });
    setLiabName("");
    setLiabOutstanding("");
    setLiabEmi("");
  }

  const emergencyAndPlanned = workspace.savingsFunds.filter(
    (f) => f.fundKind === "emergency" || f.fundKind === "planned_expense"
  );
  const birthdayFunds = workspace.savingsFunds.filter(
    (f) => f.fundKind === "birthday_occasion"
  );
  const lovedOneFunds = workspace.savingsFunds.filter(
    (f) => f.fundKind === "loved_ones"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Goals, Dedicated Funds &amp; Liabilities
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Emergency funds stay separate from planned expenses, family occasions, and loved ones&apos; savings.
          </p>
        </div>
        <div className="flex flex-wrap rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
          {(
            [
              ["funds", "Emergency & Planned"],
              ["birthdays", "Birthdays & Occasions"],
              ["loved_ones", "Loved Ones"],
              ["liabilities", "Loans & Liabilities"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                tab === id
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {txFeedback && (
        <div className="rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 px-4 py-2.5 text-xs text-teal-900 dark:text-teal-200">
          {txFeedback}
        </div>
      )}

      {/* Fund Transaction Modal/Panel */}
      {activeFundId && (
        <form
          onSubmit={handleFundAction}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-teal-400 p-5 space-y-3"
        >
          <div className="font-semibold text-sm">
            {txMode === "contribute"
              ? "Add Contribution to Fund"
              : txMode === "occasion_expense"
              ? "Record Occasion Expense from Fund"
              : "Withdraw from Fund"}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="number"
              required
              min={1}
              value={txAmount}
              onChange={(e) => setTxAmount(e.target.value)}
              placeholder="Amount (₹)"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              value={txReason}
              onChange={(e) => setTxReason(e.target.value)}
              placeholder="Reason (e.g., Mother birthday gift)"
              className="sm:col-span-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setActiveFundId(null)}
              className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
            >
              Confirm
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: EMERGENCY & PLANNED FUNDS */}
      {tab === "funds" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddFund}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Plus className="w-4 h-4 text-teal-600" />
              <span>Create Dedicated Savings Fund</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={fundName}
                onChange={(e) => setFundName(e.target.value)}
                placeholder="Fund Name (e.g., Medical Emergency)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <select
                value={fundKind}
                onChange={(e) => setFundKind(e.target.value as FundKind)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="emergency">Emergency Fund</option>
                <option value="planned_expense">Planned Expense Fund</option>
                <option value="loved_ones">Savings for Loved One</option>
                <option value="birthday_occasion">Birthday / Occasion</option>
              </select>
              <input
                type="number"
                required
                min={1}
                value={fundTarget}
                onChange={(e) => setFundTarget(e.target.value)}
                placeholder="Target Amount (₹)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="date"
                value={fundDate}
                onChange={(e) => setFundDate(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold px-4 py-2"
              >
                Add Fund
              </button>
            </div>
            {fundKind === "loved_ones" && workspace.familyMembers.length > 0 && (
              <select
                value={fundMemberId}
                onChange={(e) => setFundMemberId(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Link to family member (optional)...</option>
                {workspace.familyMembers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.relationship})
                  </option>
                ))}
              </select>
            )}
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {emergencyAndPlanned.map((f) => {
              const pct =
                f.targetAmount > 0
                  ? Math.min(100, Math.round((f.currentBalance / f.targetAmount) * 100))
                  : 0;
              const calc = calculateMonthlyReservation(
                f.targetAmount,
                f.currentBalance,
                f.targetDate,
                today
              );
              return (
                <div
                  key={f.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      {f.fundKind === "emergency" ? (
                        <Shield className="w-5 h-5 text-red-600" />
                      ) : (
                        <Calendar className="w-5 h-5 text-blue-600" />
                      )}
                      <div>
                        <div className="font-semibold text-sm">{f.name}</div>
                        <div className="text-xs text-slate-500 capitalize">
                          {f.fundKind.replace("_", " ")}
                          {f.targetDate ? ` • Target: ${f.targetDate}` : ""}
                        </div>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                      {pct}%
                    </span>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full ${
                        f.fundKind === "emergency" ? "bg-red-600" : "bg-blue-600"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex flex-wrap justify-between text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      Saved: <strong>{formatINR(f.currentBalance)}</strong> /{" "}
                      {formatINR(f.targetAmount)}
                    </span>
                    <span>
                      Recommended: <strong>{formatINR(calc.monthlyRequired)}/mo</strong>
                    </span>
                  </div>

                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFundId(f.id);
                        setTxMode("contribute");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-medium"
                    >
                      <ArrowUpRight className="w-3.5 h-3.5" />
                      <span>Contribute</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFundId(f.id);
                        setTxMode("withdraw");
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      <ArrowDownLeft className="w-3.5 h-3.5" />
                      <span>Withdraw</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: BIRTHDAYS & SPECIAL OCCASIONS */}
      {tab === "birthdays" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddBirthdayMember}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Cake className="w-4 h-4 text-pink-600" />
              <span>Add Family Birthday / Occasion Fund</span>
            </h3>
            <p className="text-xs text-slate-500">
              Calculates exact monthly reserve needed. Birthdays are never auto-charged as an expense unless you record an actual gift/celebration expense.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={memName}
                onChange={(e) => setMemName(e.target.value)}
                placeholder="Person's Name"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <select
                value={memRel}
                onChange={(e) => setMemRel(e.target.value as FamilyRelationship)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="mother">Mother</option>
                <option value="father">Father</option>
                <option value="spouse">Wife / Husband</option>
                <option value="brother">Brother</option>
                <option value="sister">Sister</option>
                <option value="son">Son</option>
                <option value="daughter">Daughter</option>
                <option value="other">Other</option>
              </select>
              <input
                type="date"
                required
                value={memBday}
                onChange={(e) => setMemBday(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="number"
                required
                min={100}
                value={memBudget}
                onChange={(e) => setMemBudget(e.target.value)}
                placeholder="Planned Budget ₹"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-sm font-semibold px-4 py-2"
              >
                Add Occasion Fund
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {birthdayFunds.map((f) => {
              const occasion = f.occasionDate || f.targetDate;
              const nextInfo = occasion ? nextOccurrenceDays(occasion, today) : null;
              const calc = calculateMonthlyReservation(
                f.targetAmount,
                f.currentBalance,
                nextInfo?.nextDate ?? occasion,
                today
              );
              return (
                <div
                  key={f.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <div className="font-semibold text-sm flex items-center gap-2">
                        <Cake className="w-4 h-4 text-pink-600" />
                        <span>{f.name}</span>
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {nextInfo
                          ? `Next occasion: ${nextInfo.nextDate} (${nextInfo.daysRemaining} days away)`
                          : "No date set"}
                      </div>
                    </div>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-200">
                      Reserve {formatINR(calc.monthlyRequired)}/mo
                    </span>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300">
                    Saved <strong>{formatINR(f.currentBalance)}</strong> of{" "}
                    <strong>{formatINR(f.targetAmount)}</strong> planned budget
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFundId(f.id);
                        setTxMode("contribute");
                      }}
                      className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-medium"
                    >
                      Reserve Money
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveFundId(f.id);
                        setTxMode("occasion_expense");
                      }}
                      className="px-3 py-1.5 rounded-xl border border-pink-300 text-pink-700 dark:text-pink-300 text-xs font-medium"
                    >
                      Record Actual Birthday Expense
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: SAVINGS FOR LOVED ONES */}
      {tab === "loved_ones" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {lovedOneFunds.length === 0 ? (
            <div className="md:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
              No dedicated Loved Ones savings goals yet. Create one under the Emergency &amp; Planned tab by choosing &ldquo;Savings for Loved One&rdquo;.
            </div>
          ) : (
            lovedOneFunds.map((f) => {
              const remaining = Math.max(0, f.targetAmount - f.currentBalance);
              const calc = calculateMonthlyReservation(
                f.targetAmount,
                f.currentBalance,
                f.targetDate,
                today
              );
              return (
                <div
                  key={f.id}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
                >
                  <div className="flex items-center gap-2 font-semibold text-sm">
                    <Heart className="w-4 h-4 text-purple-600" />
                    <span>{f.name}</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5">
                      <div className="text-slate-500">Target</div>
                      <div className="font-bold mt-0.5">{formatINR(f.targetAmount)}</div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5">
                      <div className="text-slate-500">Saved</div>
                      <div className="font-bold text-emerald-600 mt-0.5">
                        {formatINR(f.currentBalance)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 p-2.5">
                      <div className="text-slate-500">Remaining</div>
                      <div className="font-bold text-amber-600 mt-0.5">{formatINR(remaining)}</div>
                    </div>
                  </div>
                  <div className="text-xs text-slate-500">
                    Recommended monthly contribution: {formatINR(calc.monthlyRequired)}/month
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveFundId(f.id);
                      setTxMode("contribute");
                    }}
                    className="px-3.5 py-1.5 rounded-xl bg-purple-700 text-white text-xs font-medium"
                  >
                    Add Savings Contribution
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 4: LOANS & LIABILITIES */}
      {tab === "liabilities" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddLiability}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-semibold text-sm flex items-center gap-2">
              <Landmark className="w-4 h-4 text-slate-600" />
              <span>Add Loan / Liability (Personal &amp; Business Kept Separate)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                required
                value={liabName}
                onChange={(e) => setLiabName(e.target.value)}
                placeholder="Loan / Credit Card Name"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <select
                value={liabType}
                onChange={(e) => setLiabType(e.target.value as LiabilityType)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="personal_loan">Personal Loan</option>
                <option value="home_loan">Home Loan</option>
                <option value="vehicle_loan">Vehicle Loan</option>
                <option value="credit_card">Credit Card Dues</option>
                <option value="business_loan">Business Loan</option>
                <option value="other">Other</option>
              </select>
              <input
                type="number"
                required
                min={0}
                value={liabOutstanding}
                onChange={(e) => setLiabOutstanding(e.target.value)}
                placeholder="Outstanding ₹"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                value={liabEmi}
                onChange={(e) => setLiabEmi(e.target.value)}
                placeholder="Monthly EMI ₹"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-sm font-semibold px-4 py-2"
              >
                Add Liability
              </button>
            </div>
            <label className="inline-flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={liabIsBiz || liabType === "business_loan"}
                onChange={(e) => setLiabIsBiz(e.target.checked)}
              />
              <span>Classify as Business Liability (separate from personal debt)</span>
            </label>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {workspace.liabilities.map((l) => (
              <div
                key={l.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-2.5"
              >
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-semibold text-sm">{l.name}</div>
                    <div className="text-xs text-slate-500 capitalize">
                      {l.liabilityType.replace("_", " ")} •{" "}
                      {l.isBusinessLiability ? "Business Liability" : "Personal Liability"}
                    </div>
                  </div>
                  <span className="text-sm font-bold text-red-600">
                    {formatINR(l.outstandingAmount)} left
                  </span>
                </div>
                <div className="text-xs text-slate-500">
                  Monthly EMI: {formatINR(l.emiAmount)}
                </div>
                {l.emiAmount > 0 && l.outstandingAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => recordLiabilityPayment(l.id, l.emiAmount)}
                    className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-medium"
                  >
                    Record EMI Payment ({formatINR(l.emiAmount)})
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
