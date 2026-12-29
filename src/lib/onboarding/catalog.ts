import { getPeriodKey, todayISO } from "@/lib/format/currency";
import { calculateMonthlyReservation } from "@/lib/finance/accounting";
import { buildDefaultCategoriesForUser } from "@/lib/finance/categories";
import type {
  BudgetAllocation,
  CategoryGroupKey,
  FamilyMember,
  FinancialGoal,
  FundKind,
  IncomeSource,
  IncomeTransaction,
  IncomeType,
  FrequencyType,
  LedgerEntry,
  Liability,
  OccupationRole,
  OnboardingDraft,
  RecurringCommitment,
  SavingsFund,
  UserWorkspaceData,
} from "@/types/finance";

export interface RoleOption {
  key: OccupationRole;
  label: string;
  labelHi: string;
  description: string;
  isBusinessCapable?: boolean;
}

export const OCCUPATION_ROLES: RoleOption[] = [
  { key: "student", label: "Student", labelHi: "छात्र / छात्रा", description: "Pocket money, scholarships, part-time & creator gigs" },
  { key: "teacher", label: "Teacher / Faculty", labelHi: "शिक्षक / प्राध्यापक", description: "School/college salary, coaching, tuitions & courses" },
  { key: "homemaker", label: "Homemaker", labelHi: "गृहिणी", description: "Household allowance, home business & family budgeting" },
  { key: "business_owner", label: "Business Owner", labelHi: "व्यापारी / व्यवसाय मालिक", description: "Business revenue vs profit & business liabilities", isBusinessCapable: true },
  { key: "salaried", label: "Salaried Employee", labelHi: "नौकरीपेशा", description: "Monthly salary, bonus, reimbursements & EMIs" },
  { key: "daily_wage", label: "Daily-wage Worker", labelHi: "दैनिक मज़दूर", description: "Daily wages, contract work & irregular receipts" },
  { key: "freelancer", label: "Freelancer", labelHi: "फ्रीलांसर", description: "Client projects, retainers & variable cashflow", isBusinessCapable: true },
  { key: "content_creator", label: "Content Creator / Influencer", labelHi: "कंटेंट क्रिएटर", description: "YouTube, Instagram, sponsorships & brand deals" },
  { key: "farmer", label: "Farmer", labelHi: "किसान", description: "Crop harvest cycles, dairy & seasonal income", isBusinessCapable: true },
  { key: "retired", label: "Retired Person", labelHi: "सेवानिवृत्त", description: "Pension, fixed deposits, rental & medical funds" },
  { key: "other", label: "Other", labelHi: "अन्य", description: "Custom income sources & responsibilities" },
];

export interface IncomeSuggestion {
  name: string;
  roleKey: OccupationRole;
  defaultType: IncomeType;
  defaultFrequency: FrequencyType;
  isBusinessRevenue?: boolean;
}

const ROLE_INCOME_MAP: Record<OccupationRole, IncomeSuggestion[]> = {
  student: [
    { name: "Pocket Money", roleKey: "student", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Scholarship", roleKey: "student", defaultType: "irregular", defaultFrequency: "yearly" },
    { name: "Part-time Job", roleKey: "student", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "YouTube Earnings", roleKey: "student", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Instagram Earnings", roleKey: "student", defaultType: "irregular", defaultFrequency: "monthly" },
    { name: "Freelancing", roleKey: "student", defaultType: "variable", defaultFrequency: "custom" },
    { name: "Online Business", roleKey: "student", defaultType: "variable", defaultFrequency: "monthly", isBusinessRevenue: true },
  ],
  teacher: [
    { name: "School Salary", roleKey: "teacher", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "College Salary", roleKey: "teacher", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Coaching Fees", roleKey: "teacher", defaultType: "variable", defaultFrequency: "monthly", isBusinessRevenue: true },
    { name: "Private Tuition", roleKey: "teacher", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Online Teaching", roleKey: "teacher", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Course Sales", roleKey: "teacher", defaultType: "irregular", defaultFrequency: "monthly" },
    { name: "Rental Income", roleKey: "teacher", defaultType: "fixed", defaultFrequency: "monthly" },
  ],
  homemaker: [
    { name: "Household Allowance", roleKey: "homemaker", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Home Business", roleKey: "homemaker", defaultType: "variable", defaultFrequency: "monthly", isBusinessRevenue: true },
    { name: "Online Business", roleKey: "homemaker", defaultType: "variable", defaultFrequency: "monthly", isBusinessRevenue: true },
    { name: "Freelancing", roleKey: "homemaker", defaultType: "variable", defaultFrequency: "custom" },
    { name: "Social Media Earnings", roleKey: "homemaker", defaultType: "irregular", defaultFrequency: "monthly" },
    { name: "Rental Income", roleKey: "homemaker", defaultType: "fixed", defaultFrequency: "monthly" },
  ],
  business_owner: [
    { name: "Business Income", roleKey: "business_owner", defaultType: "variable", defaultFrequency: "monthly", isBusinessRevenue: true },
    { name: "Business Profit", roleKey: "business_owner", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Commission", roleKey: "business_owner", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Partnership Income", roleKey: "business_owner", defaultType: "irregular", defaultFrequency: "monthly" },
    { name: "Rental Income", roleKey: "business_owner", defaultType: "fixed", defaultFrequency: "monthly" },
  ],
  salaried: [
    { name: "Monthly Salary", roleKey: "salaried", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Performance Bonus", roleKey: "salaried", defaultType: "irregular", defaultFrequency: "yearly" },
    { name: "Overtime / Shift Pay", roleKey: "salaried", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Rental Income", roleKey: "salaried", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Dividend / Interest", roleKey: "salaried", defaultType: "irregular", defaultFrequency: "yearly" },
  ],
  daily_wage: [
    { name: "Daily Wages", roleKey: "daily_wage", defaultType: "variable", defaultFrequency: "daily" },
    { name: "Contract Work", roleKey: "daily_wage", defaultType: "irregular", defaultFrequency: "weekly" },
    { name: "Overtime", roleKey: "daily_wage", defaultType: "variable", defaultFrequency: "weekly" },
    { name: "Part-time Work", roleKey: "daily_wage", defaultType: "variable", defaultFrequency: "weekly" },
    { name: "Freelancing", roleKey: "daily_wage", defaultType: "irregular", defaultFrequency: "custom" },
  ],
  freelancer: [
    { name: "Client Retainer", roleKey: "freelancer", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Project Fees", roleKey: "freelancer", defaultType: "irregular", defaultFrequency: "custom", isBusinessRevenue: true },
    { name: "Consulting Income", roleKey: "freelancer", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Royalty / Licensing", roleKey: "freelancer", defaultType: "irregular", defaultFrequency: "yearly" },
  ],
  content_creator: [
    { name: "YouTube", roleKey: "content_creator", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Instagram", roleKey: "content_creator", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Facebook", roleKey: "content_creator", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Sponsorship", roleKey: "content_creator", defaultType: "irregular", defaultFrequency: "custom" },
    { name: "Affiliate Marketing", roleKey: "content_creator", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Brand Collaborations", roleKey: "content_creator", defaultType: "irregular", defaultFrequency: "custom" },
  ],
  farmer: [
    { name: "Crop Harvest Sales", roleKey: "farmer", defaultType: "irregular", defaultFrequency: "yearly", isBusinessRevenue: true },
    { name: "Dairy / Livestock Income", roleKey: "farmer", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Government Support / Subsidy", roleKey: "farmer", defaultType: "irregular", defaultFrequency: "yearly" },
    { name: "Equipment Rental", roleKey: "farmer", defaultType: "irregular", defaultFrequency: "custom" },
  ],
  retired: [
    { name: "Pension", roleKey: "retired", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "FD / Post Office Interest", roleKey: "retired", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Rental Income", roleKey: "retired", defaultType: "fixed", defaultFrequency: "monthly" },
    { name: "Advisory / Part-time", roleKey: "retired", defaultType: "irregular", defaultFrequency: "custom" },
  ],
  other: [
    { name: "Primary Income", roleKey: "other", defaultType: "variable", defaultFrequency: "monthly" },
    { name: "Side Income", roleKey: "other", defaultType: "irregular", defaultFrequency: "custom" },
  ],
};

export interface ResponsibilitySuggestion {
  title: string;
  groupKey: CategoryGroupKey;
  defaultFrequency: FrequencyType;
  relevantRoles?: OccupationRole[];
}

export const RESPONSIBILITY_SUGGESTIONS: ResponsibilitySuggestion[] = [
  { title: "Household Ration", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Electricity", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Water", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Gas", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "House Rent", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Vehicle EMI", groupKey: "debt_management", defaultFrequency: "monthly" },
  { title: "Home Loan EMI", groupKey: "debt_management", defaultFrequency: "monthly" },
  { title: "Vehicle Fuel", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Mobile Recharge", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Internet", groupKey: "fixed_essential", defaultFrequency: "monthly" },
  { title: "Coaching Rent", groupKey: "fixed_essential", defaultFrequency: "monthly", relevantRoles: ["teacher", "business_owner"] },
  { title: "Creator Gear / Software", groupKey: "planned_expense", defaultFrequency: "monthly", relevantRoles: ["content_creator", "freelancer"] },
  { title: "Hostel / Mess Fees", groupKey: "fixed_essential", defaultFrequency: "monthly", relevantRoles: ["student"] },
  { title: "College / Exam Fees", groupKey: "planned_expense", defaultFrequency: "yearly", relevantRoles: ["student"] },
  { title: "School Fees", groupKey: "fixed_essential", defaultFrequency: "monthly", relevantRoles: ["salaried", "business_owner", "teacher", "homemaker"] },
  { title: "Parents' Expenses", groupKey: "savings_loved_ones", defaultFrequency: "monthly" },
  { title: "Children's Expenses", groupKey: "savings_loved_ones", defaultFrequency: "monthly" },
  { title: "Medical Expenses", groupKey: "emergency_fund", defaultFrequency: "monthly" },
  { title: "Insurance", groupKey: "planned_expense", defaultFrequency: "yearly" },
  { title: "Personal Expenses", groupKey: "personal_lifestyle", defaultFrequency: "monthly" },
];

export const GOAL_SUGGESTIONS: Array<{
  title: string;
  goalType: string;
  fundKind: FundKind;
}> = [
  { title: "Emergency Fund", goalType: "emergency", fundKind: "emergency" },
  { title: "Medical Fund", goalType: "medical", fundKind: "emergency" },
  { title: "Education", goalType: "education", fundKind: "planned_expense" },
  { title: "Family Functions", goalType: "family_function", fundKind: "planned_expense" },
  { title: "Birthday Celebrations", goalType: "birthday", fundKind: "birthday_occasion" },
  { title: "Wedding Anniversary", goalType: "anniversary", fundKind: "birthday_occasion" },
  { title: "Vehicle Purchase", goalType: "vehicle", fundKind: "planned_expense" },
  { title: "House Purchase", goalType: "house", fundKind: "planned_expense" },
  { title: "Travel", goalType: "travel", fundKind: "planned_expense" },
  { title: "Retirement", goalType: "retirement", fundKind: "planned_expense" },
  { title: "Gifts for Loved Ones", goalType: "gift", fundKind: "loved_ones" },
];

export function getDynamicIncomeSuggestions(roles: OccupationRole[]): IncomeSuggestion[] {
  const seen = new Set<string>();
  const combined: IncomeSuggestion[] = [];
  const activeRoles = roles.length > 0 ? roles : (["other"] as OccupationRole[]);

  for (const role of activeRoles) {
    const items = ROLE_INCOME_MAP[role] ?? [];
    for (const item of items) {
      const key = item.name.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
    }
  }
  return combined;
}

export function getDynamicResponsibilitySuggestions(
  roles: OccupationRole[]
): ResponsibilitySuggestion[] {
  const roleSet = new Set(roles);
  return RESPONSIBILITY_SUGGESTIONS.filter((item) => {
    if (!item.relevantRoles || item.relevantRoles.length === 0) return true;
    return item.relevantRoles.some((r) => roleSet.has(r));
  });
}

export function createEmptyOnboardingDraft(): OnboardingDraft {
  return {
    fullName: "",
    roles: [],
    incomeSources: [],
    responsibilities: [],
    manageFamilyFinances: true,
    familyMembers: [],
    goals: [],
    hasLiabilities: false,
    liabilities: [],
    budgetingMethod: "mixed",
    budgetingPeriod: "monthly",
    carryForwardUnused: true,
    reminders: {
      expenses: true,
      bills: true,
      birthdays: true,
      goals: true,
      monthlyReport: true,
      overspending: true,
    },
  };
}

/**
 * Converts a completed onboarding draft into full workspace entities while
 * preserving any existing historical transactions if the user re-edits profile later.
 */
export function buildWorkspaceFromOnboarding(
  userId: string,
  email: string,
  draft: OnboardingDraft,
  existing?: UserWorkspaceData
): UserWorkspaceData {
  const now = new Date().toISOString();
  const today = todayISO();
  const periodKey = getPeriodKey(today);

  const categories =
    existing && existing.categories.length > 0
      ? existing.categories
      : buildDefaultCategoriesForUser(userId);

  const findCategoryId = (name: string) =>
    categories.find((c) => c.name.toLowerCase() === name.toLowerCase())?.id;

  const incomeSources: IncomeSource[] = draft.incomeSources.map((s) => ({
    id: s.id || `src-${Math.random().toString(36).slice(2, 9)}`,
    userId,
    name: s.name.trim(),
    roleKey: s.roleKey,
    expectedAmount: Math.max(0, Number(s.expectedAmount) || 0),
    incomeType: s.incomeType,
    frequency: s.frequency,
    expectedPaymentDay: s.expectedPaymentDay || 1,
    isActive: s.isActive,
    isBusinessRevenue: Boolean(s.isBusinessRevenue),
    notes: s.isBusinessRevenue ? "Business revenue tracked separately from profit" : undefined,
    createdAt: now,
  }));

  const incomeTransactions: IncomeTransaction[] = existing?.incomeTransactions
    ? [...existing.incomeTransactions]
    : [];
  const ledger: LedgerEntry[] = existing?.ledger ? [...existing.ledger] : [];
  let runningBalance = ledger.length > 0 ? ledger[0].updatedBalance : 0;

  if (!existing || existing.incomeTransactions.length === 0) {
    for (const s of draft.incomeSources) {
      const received = Math.max(0, Number(s.actualReceivedNow) || 0);
      if (received > 0) {
        const bizExp = s.isBusinessRevenue ? Math.max(0, Number(s.businessExpenses) || 0) : 0;
        const net = Math.max(0, received - bizExp);
        const txId = `inc-${Math.random().toString(36).slice(2, 9)}`;
        incomeTransactions.push({
          id: txId,
          userId,
          sourceId: s.id,
          sourceName: s.name,
          grossAmount: received,
          businessExpenses: bizExp,
          netPersonalIncome: net,
          expectedDate: s.actualReceiptDate || today,
          actualReceiptDate: s.actualReceiptDate || today,
          status: "received",
          isLoanOrTransfer: false,
          notes: "Recorded during onboarding",
          createdAt: now,
        });

        const prev = runningBalance;
        runningBalance = prev + net;
        ledger.push({
          id: `led-${Math.random().toString(36).slice(2, 9)}`,
          userId,
          entryType: "income_received",
          amount: net,
          signedImpact: net,
          categoryName: s.name,
          description: `Income received from ${s.name}`,
          reason: bizExp > 0
            ? `Gross business revenue ₹${received.toLocaleString("en-IN")} minus business expenses ₹${bizExp.toLocaleString("en-IN")}`
            : "Actual income received",
          previousBalance: prev,
          updatedBalance: runningBalance,
          referenceType: "income_transaction",
          referenceId: txId,
          occurredAt: now,
        });
      }
    }
  }

  const commitments: RecurringCommitment[] = draft.responsibilities.map((r) => ({
    id: r.id || `com-${Math.random().toString(36).slice(2, 9)}`,
    userId,
    title: r.title,
    categoryId: findCategoryId(r.title),
    categoryName: r.title,
    amount: Math.max(0, Number(r.amount) || 0),
    frequency: r.frequency,
    dueDay: r.dueDay || 5,
    isActive: true,
    autoRemind: draft.reminders.bills,
  }));

  // Create initial budget allocations from responsibilities if none exist yet
  const existingPeriodAllocs = (existing?.allocations ?? []).filter(
    (a) => a.periodKey === periodKey
  );
  const allocations: BudgetAllocation[] =
    existingPeriodAllocs.length > 0
      ? [...existing!.allocations]
      : draft.responsibilities
          .filter((r) => r.amount > 0)
          .map((r) => ({
            id: `alloc-${Math.random().toString(36).slice(2, 9)}`,
            userId,
            categoryId: findCategoryId(r.title),
            categoryName: r.title,
            periodKey,
            allocationType: "fixed" as const,
            percentageValue: 0,
            fixedAmount: Math.max(0, Number(r.amount) || 0),
            computedAmount: Math.max(0, Number(r.amount) || 0),
            carryForwardAmount: 0,
          }));

  const familyMembers: FamilyMember[] = draft.familyMembers.map((m) => ({
    id: m.id || `fam-${Math.random().toString(36).slice(2, 9)}`,
    userId,
    name: m.name.trim() || m.relationship,
    relationship: m.relationship,
    birthday: m.birthday || undefined,
    anniversary: m.anniversary || undefined,
  }));

  const savingsFunds: SavingsFund[] = existing?.savingsFunds
    ? [...existing.savingsFunds]
    : [];

  if (!existing || existing.savingsFunds.length === 0) {
    for (const m of draft.familyMembers) {
      if (m.birthday || m.plannedOccasionBudget > 0) {
        const calc = calculateMonthlyReservation(
          m.plannedOccasionBudget || 5000,
          0,
          m.birthday,
          today
        );
        savingsFunds.push({
          id: `fund-bday-${m.id}`,
          userId,
          name: `${m.name || m.relationship}'s Birthday Fund`,
          fundKind: "birthday_occasion",
          familyMemberId: m.id,
          targetAmount: Math.max(0, m.plannedOccasionBudget || 5000),
          currentBalance: 0,
          monthlyContribution: calc.monthlyRequired,
          targetDate: m.birthday || undefined,
          occasionDate: m.birthday || undefined,
          reminderDaysBefore: 14,
          isActive: true,
        });
      }
    }

    for (const g of draft.goals) {
      if (g.fundKind === "emergency" || g.fundKind === "planned_expense" || g.fundKind === "loved_ones") {
        const calc = calculateMonthlyReservation(
          g.targetAmount,
          g.currentAmount,
          g.targetDate,
          today
        );
        savingsFunds.push({
          id: `fund-goal-${g.id}`,
          userId,
          name: g.title,
          fundKind: g.fundKind,
          targetAmount: Math.max(0, g.targetAmount),
          currentBalance: Math.max(0, g.currentAmount),
          monthlyContribution: calc.monthlyRequired,
          targetDate: g.targetDate || undefined,
          reminderDaysBefore: 14,
          isActive: true,
        });
      }
    }
  }

  const goals: FinancialGoal[] = draft.goals.map((g) => {
    const calc = calculateMonthlyReservation(
      g.targetAmount,
      g.currentAmount,
      g.targetDate,
      today
    );
    return {
      id: g.id || `goal-${Math.random().toString(36).slice(2, 9)}`,
      userId,
      title: g.title,
      goalType: g.goalType,
      targetAmount: Math.max(0, g.targetAmount),
      currentAmount: Math.max(0, g.currentAmount),
      targetDate: g.targetDate || undefined,
      monthlyRecommended: calc.monthlyRequired,
      reminderDaysBefore: 14,
      isActive: true,
    };
  });

  const liabilities: Liability[] = draft.liabilities.map((l) => ({
    id: l.id || `liab-${Math.random().toString(36).slice(2, 9)}`,
    userId,
    name: l.name,
    liabilityType: l.liabilityType,
    isBusinessLiability: Boolean(l.isBusinessLiability),
    principalAmount: Math.max(0, l.principalAmount),
    outstandingAmount: Math.max(0, l.outstandingAmount),
    emiAmount: Math.max(0, l.emiAmount),
    interestRate: l.interestRate,
    paymentDay: l.paymentDay || 5,
    isActive: true,
  }));

  const fullName = draft.fullName?.trim() || existing?.profile.fullName || email.split("@")[0];
  const businessModeEnabled =
    draft.roles.includes("business_owner") ||
    draft.roles.includes("freelancer") ||
    draft.incomeSources.some((s) => s.isBusinessRevenue);

  return {
    profile: {
      id: userId,
      email,
      fullName,
      displayName: fullName.split(" ")[0] || fullName,
      currency: "INR",
      onboardingCompleted: true,
      onboardingStep: 10,
      onboardingDraft: draft,
      businessModeEnabled,
      createdAt: existing?.profile.createdAt ?? now,
      updatedAt: now,
    },
    roles: draft.roles,
    preferences: {
      language: existing?.preferences.language ?? "en",
      theme: existing?.preferences.theme ?? "light",
      budgetingMethod: draft.budgetingMethod,
      budgetingPeriod: draft.budgetingPeriod,
      carryForwardUnused: draft.carryForwardUnused,
      remindExpenses: draft.reminders.expenses,
      remindBills: draft.reminders.bills,
      remindBirthdays: draft.reminders.birthdays,
      remindGoals: draft.reminders.goals,
      remindMonthlyReport: draft.reminders.monthlyReport,
      alertOverspending: draft.reminders.overspending,
    },
    incomeSources,
    incomeTransactions,
    categories,
    allocations,
    expenses: existing?.expenses ?? [],
    familyMembers,
    savingsFunds,
    fundTransactions: existing?.fundTransactions ?? [],
    goals,
    commitments,
    liabilities,
    notifications: existing?.notifications ?? [
      {
        id: `notif-welcome-${Date.now()}`,
        userId,
        notificationType: "onboarding",
        title: "Welcome to MoneyLive",
        message: `Your personalized workspace is ready for ${draft.roles.join(", ") || "personal finance"}. Every rupee now has a clear purpose.`,
        isRead: false,
        createdAt: now,
      },
    ],
    ledger,
  };
}
