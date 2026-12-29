"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Sparkles,
  LogOut,
  AlertCircle,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatINR, todayISO } from "@/lib/format/currency";
import {
  createEmptyOnboardingDraft,
  getDynamicIncomeSuggestions,
  getDynamicResponsibilitySuggestions,
  GOAL_SUGGESTIONS,
  OCCUPATION_ROLES,
} from "@/lib/onboarding/catalog";
import type {
  FamilyRelationship,
  FrequencyType,
  IncomeType,
  LiabilityType,
  OccupationRole,
  OnboardingDraft,
} from "@/types/finance";

const TOTAL_STEPS = 10;

const STEP_TITLES = [
  "Occupation & Roles",
  "Dynamic Income Sources",
  "Income Details",
  "Financial Responsibilities",
  "Family & Dependents",
  "Savings & Future Goals",
  "Loans & Liabilities",
  "Budgeting Preferences",
  "Financial Reminders",
  "Review & Launch",
];

function makeLocalId(prefix: string) {
  return `${prefix}-${Math.random().toString(36).slice(2, 9)}`;
}

export function OnboardingWizard({ onCancelEdit }: { onCancelEdit?: () => void }) {
  const { workspace, saveOnboardingProgress, completeOnboarding, signOut } = useFinance();

  const initialDraft: OnboardingDraft = useMemo(() => {
    if (
      workspace?.profile.onboardingDraft &&
      Object.keys(workspace.profile.onboardingDraft).length > 0
    ) {
      return {
        ...createEmptyOnboardingDraft(),
        ...workspace.profile.onboardingDraft,
        fullName: workspace.profile.onboardingDraft.fullName || workspace.profile.fullName,
      };
    }
    return {
      ...createEmptyOnboardingDraft(),
      fullName: workspace?.profile.fullName ?? "",
    };
  }, [workspace]);

  const [step, setStep] = useState<number>(() =>
    workspace?.profile.onboardingCompleted
      ? 1
      : Math.min(TOTAL_STEPS, Math.max(1, workspace?.profile.onboardingStep ?? 1))
  );
  const [draft, setDraft] = useState<OnboardingDraft>(initialDraft);
  const [customIncomeName, setCustomIncomeName] = useState("");
  const [customRespName, setCustomRespName] = useState("");
  const [customGoalName, setCustomGoalName] = useState("");
  const [saving, setSaving] = useState(false);

  const dynamicIncomeSuggestions = useMemo(
    () => getDynamicIncomeSuggestions(draft.roles),
    [draft.roles]
  );

  const dynamicResponsibilities = useMemo(
    () => getDynamicResponsibilitySuggestions(draft.roles),
    [draft.roles]
  );

  async function goToStep(nextStep: number) {
    const clamped = Math.min(TOTAL_STEPS, Math.max(1, nextStep));
    setStep(clamped);
    await saveOnboardingProgress(clamped, draft);
  }

  function toggleRole(role: OccupationRole) {
    setDraft((prev) => {
      const exists = prev.roles.includes(role);
      const roles = exists ? prev.roles.filter((r) => r !== role) : [...prev.roles, role];
      return { ...prev, roles };
    });
  }

  function toggleIncomeSuggestion(name: string, roleKey: OccupationRole, incomeType: IncomeType, frequency: FrequencyType, isBusinessRevenue = false) {
    setDraft((prev) => {
      const exists = prev.incomeSources.some(
        (s) => s.name.toLowerCase() === name.toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          incomeSources: prev.incomeSources.filter(
            (s) => s.name.toLowerCase() !== name.toLowerCase()
          ),
        };
      }
      return {
        ...prev,
        incomeSources: [
          ...prev.incomeSources,
          {
            id: makeLocalId("src"),
            name,
            roleKey,
            expectedAmount: 0,
            actualReceivedNow: 0,
            incomeType,
            frequency,
            expectedPaymentDay: 5,
            actualReceiptDate: todayISO(),
            isActive: true,
            isBusinessRevenue,
            businessExpenses: 0,
          },
        ],
      };
    });
  }

  function addCustomIncome() {
    if (!customIncomeName.trim()) return;
    toggleIncomeSuggestion(customIncomeName.trim(), draft.roles[0] ?? "other", "variable", "monthly", false);
    setCustomIncomeName("");
  }

  function toggleResponsibility(title: string, groupKey: OnboardingDraft["responsibilities"][number]["groupKey"], frequency: FrequencyType) {
    setDraft((prev) => {
      const exists = prev.responsibilities.some(
        (r) => r.title.toLowerCase() === title.toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          responsibilities: prev.responsibilities.filter(
            (r) => r.title.toLowerCase() !== title.toLowerCase()
          ),
        };
      }
      return {
        ...prev,
        responsibilities: [
          ...prev.responsibilities,
          {
            id: makeLocalId("resp"),
            title,
            amount: 0,
            frequency,
            dueDay: 5,
            groupKey,
          },
        ],
      };
    });
  }

  function addCustomResponsibility() {
    if (!customRespName.trim()) return;
    toggleResponsibility(customRespName.trim(), "custom", "monthly");
    setCustomRespName("");
  }

  function addFamilyRow(relationship: FamilyRelationship = "mother") {
    setDraft((prev) => ({
      ...prev,
      manageFamilyFinances: true,
      familyMembers: [
        ...prev.familyMembers,
        {
          id: makeLocalId("fam"),
          name: "",
          relationship,
          birthday: "",
          plannedOccasionBudget: 5000,
        },
      ],
    }));
  }

  function toggleGoalSuggestion(title: string, goalType: string, fundKind: OnboardingDraft["goals"][number]["fundKind"]) {
    setDraft((prev) => {
      const exists = prev.goals.some(
        (g) => g.title.toLowerCase() === title.toLowerCase()
      );
      if (exists) {
        return {
          ...prev,
          goals: prev.goals.filter((g) => g.title.toLowerCase() !== title.toLowerCase()),
        };
      }
      return {
        ...prev,
        goals: [
          ...prev.goals,
          {
            id: makeLocalId("goal"),
            title,
            goalType,
            targetAmount: 25000,
            currentAmount: 0,
            targetDate: "",
            fundKind,
          },
        ],
      };
    });
  }

  function addCustomGoal() {
    if (!customGoalName.trim()) return;
    toggleGoalSuggestion(customGoalName.trim(), "custom", "planned_expense");
    setCustomGoalName("");
  }

  function addLiabilityRow(liabilityType: LiabilityType = "personal_loan") {
    setDraft((prev) => ({
      ...prev,
      hasLiabilities: true,
      liabilities: [
        ...prev.liabilities,
        {
          id: makeLocalId("liab"),
          name: "",
          liabilityType,
          isBusinessLiability: liabilityType === "business_loan",
          principalAmount: 0,
          outstandingAmount: 0,
          emiAmount: 0,
          interestRate: undefined,
          paymentDay: 10,
        },
      ],
    }));
  }

  async function handleComplete() {
    setSaving(true);
    await completeOnboarding(draft);
    setSaving(false);
    if (onCancelEdit) onCancelEdit();
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-6 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              <Sparkles className="w-4 h-4" />
              <span>Personalized Setup • Step {step} of {TOTAL_STEPS}</span>
            </div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
              {STEP_TITLES[step - 1]}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            {onCancelEdit ? (
              <button
                type="button"
                onClick={onCancelEdit}
                className="px-3 py-2 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Back to App
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            )}
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mb-6">
          <div
            className="h-full bg-teal-600 transition-all duration-300"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>

        {/* Card Content */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8">
          {/* STEP 1: OCCUPATION & ROLE SELECTION */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  value={draft.fullName ?? ""}
                  onChange={(e) => setDraft((p) => ({ ...p, fullName: e.target.value }))}
                  placeholder="Enter your name"
                  className="w-full max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  What best describes your current activities?
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  Select all that apply (e.g., Teacher + Business Owner + Content Creator). Your
                  next questions will adapt automatically.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {OCCUPATION_ROLES.map((role) => {
                  const selected = draft.roles.includes(role.key);
                  return (
                    <button
                      key={role.key}
                      type="button"
                      onClick={() => toggleRole(role.key)}
                      className={`text-left rounded-xl border p-4 transition ${
                        selected
                          ? "border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-teal-600"
                          : "border-slate-200 dark:border-slate-800 hover:border-teal-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm text-slate-900 dark:text-white">
                          {role.label}
                        </span>
                        {selected && (
                          <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                        {role.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              {draft.roles.includes("other") && (
                <div>
                  <label className="block text-xs font-medium mb-1">Describe your role</label>
                  <input
                    type="text"
                    value={draft.customRoleLabel ?? ""}
                    onChange={(e) => setDraft((p) => ({ ...p, customRoleLabel: e.target.value }))}
                    placeholder="e.g., Musician, Driver, Consultant"
                    className="w-full max-w-md rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {/* STEP 2: DYNAMIC INCOME SOURCES */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">
                  Select your income sources
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Generated dynamically for:{" "}
                  <span className="font-medium text-teal-700 dark:text-teal-400">
                    {draft.roles.length > 0 ? draft.roles.join(", ") : "General Profile"}
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  <strong>Accounting Rule:</strong> Business revenue is tracked separately from
                  business profit &amp; personal income. Loans and borrowed funds are never counted
                  as earned income.
                </span>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {dynamicIncomeSuggestions.map((s) => {
                  const active = draft.incomeSources.some(
                    (item) => item.name.toLowerCase() === s.name.toLowerCase()
                  );
                  return (
                    <button
                      key={s.name}
                      type="button"
                      onClick={() =>
                        toggleIncomeSuggestion(
                          s.name,
                          s.roleKey,
                          s.defaultType,
                          s.defaultFrequency,
                          Boolean(s.isBusinessRevenue)
                        )
                      }
                      className={`px-3.5 py-2 rounded-xl border text-sm font-medium transition flex items-center gap-2 ${
                        active
                          ? "bg-teal-700 border-teal-700 text-white"
                          : "bg-white dark:bg-slate-950 border-slate-300 dark:border-slate-700 hover:border-teal-500"
                      }`}
                    >
                      <span>{s.name}</span>
                      {s.isBusinessRevenue && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/15">
                          Business
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Custom Income Input */}
              <div className="flex gap-2 max-w-md pt-2">
                <input
                  type="text"
                  value={customIncomeName}
                  onChange={(e) => setCustomIncomeName(e.target.value)}
                  placeholder="Add custom income source..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomIncome}
                  className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-sm font-medium"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: INCOME DETAILS */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Income Source Details</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Separate expected amounts from actual money received so far this period.
                </p>
              </div>

              {draft.incomeSources.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-sm text-slate-500">
                  No income sources selected yet. You can go back to Step 2 or skip and add income later.
                </div>
              ) : (
                <div className="space-y-4">
                  {draft.incomeSources.map((src, idx) => (
                    <div
                      key={src.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <input
                          type="text"
                          value={src.name}
                          onChange={(e) => {
                            const val = e.target.value;
                            setDraft((p) => ({
                              ...p,
                              incomeSources: p.incomeSources.map((item, i) =>
                                i === idx ? { ...item, name: val } : item
                              ),
                            }));
                          }}
                          className="font-semibold text-sm bg-transparent border-b border-transparent focus:border-teal-600 focus:outline-none"
                        />
                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-1.5 text-xs">
                            <input
                              type="checkbox"
                              checked={src.isBusinessRevenue}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setDraft((p) => ({
                                  ...p,
                                  incomeSources: p.incomeSources.map((item, i) =>
                                    i === idx ? { ...item, isBusinessRevenue: checked } : item
                                  ),
                                }));
                              }}
                            />
                            <span>Business Revenue</span>
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((p) => ({
                                ...p,
                                incomeSources: p.incomeSources.filter((_, i) => i !== idx),
                              }))
                            }
                            className="text-red-500 hover:text-red-700"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Expected Amount (₹)</label>
                          <input
                            type="number"
                            min={0}
                            value={src.expectedAmount}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                incomeSources: p.incomeSources.map((item, i) =>
                                  i === idx ? { ...item, expectedAmount: Number(e.target.value) } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-slate-500 mb-1">
                            Actual Received Now (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={src.actualReceivedNow}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                incomeSources: p.incomeSources.map((item, i) =>
                                  i === idx ? { ...item, actualReceivedNow: Number(e.target.value) } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
                          />
                        </div>

                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Type</label>
                          <select
                            value={src.incomeType}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                incomeSources: p.incomeSources.map((item, i) =>
                                  i === idx ? { ...item, incomeType: e.target.value as IncomeType } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                          >
                            <option value="fixed">Fixed</option>
                            <option value="variable">Variable</option>
                            <option value="irregular">Irregular</option>
                            <option value="one_time">One-time</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs text-slate-500 mb-1">Frequency</label>
                          <select
                            value={src.frequency}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                incomeSources: p.incomeSources.map((item, i) =>
                                  i === idx ? { ...item, frequency: e.target.value as FrequencyType } : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                          >
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="yearly">Yearly</option>
                            <option value="custom">Custom</option>
                          </select>
                        </div>
                      </div>

                      {src.isBusinessRevenue && (
                        <div className="max-w-xs">
                          <label className="block text-xs text-slate-500 mb-1">
                            Business Expenses Deducted (₹)
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={src.businessExpenses}
                            onChange={(e) =>
                              setDraft((p) => ({
                                ...p,
                                incomeSources: p.incomeSources.map((item, i) =>
                                  i === idx
                                    ? { ...item, businessExpenses: Number(e.target.value) }
                                    : item
                                ),
                              }))
                            }
                            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 4: FINANCIAL RESPONSIBILITIES */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">Regular Financial Responsibilities</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Select your recurring household, work, and family expenses, then enter estimated amounts.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {dynamicResponsibilities.map((r) => {
                  const selected = draft.responsibilities.some(
                    (x) => x.title.toLowerCase() === r.title.toLowerCase()
                  );
                  return (
                    <button
                      key={r.title}
                      type="button"
                      onClick={() => toggleResponsibility(r.title, r.groupKey, r.defaultFrequency)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
                        selected
                          ? "bg-teal-700 border-teal-700 text-white"
                          : "border-slate-300 dark:border-slate-700 hover:border-teal-500"
                      }`}
                    >
                      {r.title}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={customRespName}
                  onChange={(e) => setCustomRespName(e.target.value)}
                  placeholder="Add custom responsibility..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomResponsibility}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-sm font-medium"
                >
                  Add
                </button>
              </div>

              {draft.responsibilities.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  {draft.responsibilities.map((resp, idx) => (
                    <div
                      key={resp.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center rounded-xl border border-slate-200 dark:border-slate-800 p-3"
                    >
                      <div className="sm:col-span-4 font-medium text-sm">{resp.title}</div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          min={0}
                          placeholder="Amount (₹)"
                          value={resp.amount}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              responsibilities: p.responsibilities.map((item, i) =>
                                i === idx ? { ...item, amount: Number(e.target.value) } : item
                              ),
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <select
                          value={resp.frequency}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              responsibilities: p.responsibilities.map((item, i) =>
                                i === idx
                                  ? { ...item, frequency: e.target.value as FrequencyType }
                                  : item
                              ),
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-sm"
                        >
                          <option value="monthly">Monthly</option>
                          <option value="weekly">Weekly</option>
                          <option value="yearly">Yearly</option>
                          <option value="daily">Daily</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={resp.dueDay}
                          onChange={(e) =>
                            setDraft((p) => ({
                              ...p,
                              responsibilities: p.responsibilities.map((item, i) =>
                                i === idx ? { ...item, dueDay: Number(e.target.value) } : item
                              ),
                            }))
                          }
                          title="Due day of month"
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                        />
                      </div>
                      <div className="sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((p) => ({
                              ...p,
                              responsibilities: p.responsibilities.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STEP 5: FAMILY & DEPENDENTS */}
          {step === 5 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Family &amp; Loved Ones (Optional)</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Plan ahead for birthdays, anniversaries, and family gifts without forcing sensitive details.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["mother", "Mother"],
                    ["father", "Father"],
                    ["spouse", "Wife / Husband"],
                    ["brother", "Brother"],
                    ["sister", "Sister"],
                    ["son", "Son"],
                    ["daughter", "Daughter"],
                    ["other", "Other Member"],
                  ] as Array<[FamilyRelationship, string]>
                ).map(([rel, label]) => (
                  <button
                    key={rel}
                    type="button"
                    onClick={() => addFamilyRow(rel)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-teal-600 text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add {label}</span>
                  </button>
                ))}
              </div>

              {draft.familyMembers.map((m, idx) => (
                <div
                  key={m.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-slate-500 mb-1">Relationship</label>
                    <select
                      value={m.relationship}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          familyMembers: p.familyMembers.map((item, i) =>
                            i === idx
                              ? { ...item, relationship: e.target.value as FamilyRelationship }
                              : item
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                    >
                      <option value="father">Father</option>
                      <option value="mother">Mother</option>
                      <option value="brother">Brother</option>
                      <option value="sister">Sister</option>
                      <option value="spouse">Wife / Husband</option>
                      <option value="son">Son</option>
                      <option value="daughter">Daughter</option>
                      <option value="other">Other</option>
                    </select>
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-slate-500 mb-1">Name (Optional)</label>
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          familyMembers: p.familyMembers.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="e.g., Kamla Devi"
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-slate-500 mb-1">Birthday / Occasion</label>
                    <input
                      type="date"
                      value={m.birthday ?? ""}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          familyMembers: p.familyMembers.map((item, i) =>
                            i === idx ? { ...item, birthday: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-500 mb-1">Budget (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={m.plannedOccasionBudget}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          familyMembers: p.familyMembers.map((item, i) =>
                            i === idx
                              ? { ...item, plannedOccasionBudget: Number(e.target.value) }
                              : item
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end pb-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          familyMembers: p.familyMembers.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 6: SAVINGS & FUTURE GOALS */}
          {step === 6 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Savings &amp; Future Goals</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Emergency funds stay distinct from planned expense funds and personal goals.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {GOAL_SUGGESTIONS.map((g) => {
                  const selected = draft.goals.some(
                    (x) => x.title.toLowerCase() === g.title.toLowerCase()
                  );
                  return (
                    <button
                      key={g.title}
                      type="button"
                      onClick={() => toggleGoalSuggestion(g.title, g.goalType, g.fundKind)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-medium transition ${
                        selected
                          ? "bg-teal-700 border-teal-700 text-white"
                          : "border-slate-300 dark:border-slate-700 hover:border-teal-500"
                      }`}
                    >
                      {g.title}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2 max-w-md">
                <input
                  type="text"
                  value={customGoalName}
                  onChange={(e) => setCustomGoalName(e.target.value)}
                  placeholder="Add custom savings goal..."
                  className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
                />
                <button
                  type="button"
                  onClick={addCustomGoal}
                  className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-sm font-medium"
                >
                  Add
                </button>
              </div>

              {draft.goals.map((g, idx) => (
                <div
                  key={g.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end rounded-xl border border-slate-200 dark:border-slate-800 p-3.5"
                >
                  <div className="sm:col-span-4 font-medium text-sm">{g.title}</div>
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-slate-500 mb-1">Target (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={g.targetAmount}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          goals: p.goals.map((item, i) =>
                            i === idx ? { ...item, targetAmount: Number(e.target.value) } : item
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-500 mb-1">Saved (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={g.currentAmount}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          goals: p.goals.map((item, i) =>
                            i === idx ? { ...item, currentAmount: Number(e.target.value) } : item
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs text-slate-500 mb-1">Target Date</label>
                    <input
                      type="date"
                      value={g.targetDate}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          goals: p.goals.map((item, i) =>
                            i === idx ? { ...item, targetDate: e.target.value } : item
                          ),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end pb-1">
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          goals: p.goals.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-red-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 7: LOANS & LIABILITIES */}
          {step === 7 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Loans &amp; Liabilities (Optional)</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Business liabilities are kept strictly separate from personal liabilities.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["personal_loan", "Personal Loan"],
                    ["home_loan", "Home Loan"],
                    ["vehicle_loan", "Vehicle Loan"],
                    ["credit_card", "Credit Card Dues"],
                    ["business_loan", "Business Loan"],
                  ] as Array<[LiabilityType, string]>
                ).map(([type, label]) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => addLiabilityRow(type)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-teal-600 text-xs font-medium"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add {label}</span>
                  </button>
                ))}
              </div>

              {draft.liabilities.map((liab, idx) => (
                <div
                  key={liab.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={liab.name}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          liabilities: p.liabilities.map((item, i) =>
                            i === idx ? { ...item, name: e.target.value } : item
                          ),
                        }))
                      }
                      placeholder="Loan / Card Name"
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={liab.isBusinessLiability}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            liabilities: p.liabilities.map((item, i) =>
                              i === idx
                                ? { ...item, isBusinessLiability: e.target.checked }
                                : item
                            ),
                          }))
                        }
                      />
                      <span>Business Liability</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Principal (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={liab.principalAmount}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            liabilities: p.liabilities.map((item, i) =>
                              i === idx
                                ? { ...item, principalAmount: Number(e.target.value) }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Outstanding (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={liab.outstandingAmount}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            liabilities: p.liabilities.map((item, i) =>
                              i === idx
                                ? { ...item, outstandingAmount: Number(e.target.value) }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Monthly EMI (₹)</label>
                      <input
                        type="number"
                        min={0}
                        value={liab.emiAmount}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            liabilities: p.liabilities.map((item, i) =>
                              i === idx ? { ...item, emiAmount: Number(e.target.value) } : item
                            ),
                          }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div className="flex items-end justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            liabilities: p.liabilities.filter((_, i) => i !== idx),
                          }))
                        }
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* STEP 8: BUDGETING PREFERENCES */}
          {step === 8 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">How do you prefer to allocate your income?</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                  {(
                    [
                      ["percentage", "Percentage-based", "e.g. 30% Household, 15% Savings"],
                      ["fixed", "Fixed-amount", "e.g. ₹12,000 Rent, ₹3,000 Petrol"],
                      ["mixed", "Combination (Recommended)", "Fixed bills + Percentage savings"],
                    ] as const
                  ).map(([key, title, desc]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setDraft((p) => ({ ...p, budgetingMethod: key }))}
                      className={`text-left rounded-xl border p-4 ${
                        draft.budgetingMethod === key
                          ? "border-teal-600 bg-teal-50/70 dark:bg-teal-950/40 ring-1 ring-teal-600"
                          : "border-slate-200 dark:border-slate-800"
                      }`}
                    >
                      <div className="font-semibold text-sm">{title}</div>
                      <div className="text-xs text-slate-500 mt-1">{desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1">
                    Budgeting Period
                  </label>
                  <select
                    value={draft.budgetingPeriod}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        budgetingPeriod: e.target.value as OnboardingDraft["budgetingPeriod"],
                      }))
                    }
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                    <option value="custom">Custom</option>
                  </select>
                </div>

                <label className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.carryForwardUnused}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, carryForwardUnused: e.target.checked }))
                    }
                  />
                  <div>
                    <div className="text-sm font-medium">Carry forward unused category balances</div>
                    <div className="text-xs text-slate-500">
                      Uncheck to return unused budget to unallocated balance each period.
                    </div>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* STEP 9: REMINDERS & BEHAVIOUR */}
          {step === 9 && (
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold">Reminders &amp; Alerts</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Choose which proactive financial alerts you want inside MoneyLive.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {(
                  [
                    ["expenses", "Expense logging reminders"],
                    ["bills", "Upcoming bill due reminders"],
                    ["birthdays", "Birthday & occasion fund reminders"],
                    ["goals", "Savings goal reminders"],
                    ["monthlyReport", "Monthly financial report summary"],
                    ["overspending", "Budget overspending alerts"],
                  ] as const
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-3 rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={draft.reminders[key]}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          reminders: { ...p.reminders, [key]: e.target.checked },
                        }))
                      }
                    />
                    <span className="text-sm font-medium">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* STEP 10: REVIEW & PROFILE CREATION */}
          {step === 10 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-base font-semibold">Review Your Personalized Financial Profile</h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  You can jump back to edit any section now or update your profile later without losing transaction history.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold">Roles &amp; Profile</span>
                    <button type="button" onClick={() => void goToStep(1)} className="text-xs text-teal-600 hover:underline">
                      Edit
                    </button>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {draft.fullName || "User"} • {draft.roles.join(", ") || "General"}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold">Income Sources ({draft.incomeSources.length})</span>
                    <button type="button" onClick={() => void goToStep(3)} className="text-xs text-teal-600 hover:underline">
                      Edit
                    </button>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    Received now:{" "}
                    {formatINR(
                      draft.incomeSources.reduce(
                        (s, i) => s + Math.max(0, (i.actualReceivedNow || 0) - (i.isBusinessRevenue ? i.businessExpenses || 0 : 0)),
                        0
                      )
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold">Responsibilities ({draft.responsibilities.length})</span>
                    <button type="button" onClick={() => void goToStep(4)} className="text-xs text-teal-600 hover:underline">
                      Edit
                    </button>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    Planned total:{" "}
                    {formatINR(draft.responsibilities.reduce((s, r) => s + (r.amount || 0), 0))}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-semibold">Family &amp; Goals</span>
                    <button type="button" onClick={() => void goToStep(6)} className="text-xs text-teal-600 hover:underline">
                      Edit
                    </button>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {draft.familyMembers.length} family member(s), {draft.goals.length} goal(s),{" "}
                    {draft.liabilities.length} liability(ies)
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-8 pt-5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => void goToStep(step - 1)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-medium disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="flex items-center gap-2">
              {step > 1 && step < TOTAL_STEPS && (
                <button
                  type="button"
                  onClick={() => void goToStep(step + 1)}
                  className="px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Skip
                </button>
              )}

              {step < TOTAL_STEPS ? (
                <button
                  type="button"
                  onClick={() => void goToStep(step + 1)}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
                >
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleComplete()}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
                >
                  <Check className="w-4 h-4" />
                  <span>{saving ? "Building Workspace..." : "Save & Open Dashboard"}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
