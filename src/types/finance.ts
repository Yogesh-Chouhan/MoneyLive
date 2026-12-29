export type LanguageCode = "en" | "hi";
export type ThemeMode = "light" | "dark" | "system";

export type OccupationRole =
  | "student"
  | "teacher"
  | "homemaker"
  | "business_owner"
  | "salaried"
  | "daily_wage"
  | "freelancer"
  | "content_creator"
  | "farmer"
  | "retired"
  | "other";

export type IncomeType = "fixed" | "variable" | "irregular" | "one_time";
export type FrequencyType = "daily" | "weekly" | "monthly" | "yearly" | "custom";
export type IncomeStatus = "expected" | "received";

export type CategoryGroupKey =
  | "fixed_essential"
  | "family_occasions"
  | "emergency_fund"
  | "planned_expense"
  | "savings_loved_ones"
  | "personal_lifestyle"
  | "financial_goals"
  | "debt_management"
  | "custom";

export type AllocationType = "percentage" | "fixed";
export type BudgetingMethod = "percentage" | "fixed" | "mixed";
export type BudgetingPeriod = "monthly" | "weekly" | "custom";

export type FundKind =
  | "emergency"
  | "planned_expense"
  | "birthday_occasion"
  | "loved_ones";

export type FamilyRelationship =
  | "father"
  | "mother"
  | "brother"
  | "sister"
  | "spouse"
  | "son"
  | "daughter"
  | "other";

export type LiabilityType =
  | "personal_loan"
  | "home_loan"
  | "vehicle_loan"
  | "credit_card"
  | "business_loan"
  | "other";

export type ExpenseTransactionType = "expense" | "debt_payment" | "fund_expense";
export type EntryMethod = "manual" | "voice" | "quick";

export type LedgerEntryType =
  | "income_received"
  | "expense_recorded"
  | "allocation_reserved"
  | "fund_contribution"
  | "fund_withdrawal"
  | "loan_received"
  | "budget_reallocation"
  | "correction";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  displayName: string;
  currency: "INR";
  onboardingCompleted: boolean;
  onboardingStep: number;
  onboardingDraft: OnboardingDraft;
  businessModeEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserPreferences {
  language: LanguageCode;
  theme: ThemeMode;
  budgetingMethod: BudgetingMethod;
  budgetingPeriod: BudgetingPeriod;
  carryForwardUnused: boolean;
  remindExpenses: boolean;
  remindBills: boolean;
  remindBirthdays: boolean;
  remindGoals: boolean;
  remindMonthlyReport: boolean;
  alertOverspending: boolean;
}

export interface IncomeSource {
  id: string;
  userId: string;
  name: string;
  roleKey?: OccupationRole | string;
  expectedAmount: number;
  incomeType: IncomeType;
  frequency: FrequencyType;
  expectedPaymentDay?: number;
  isActive: boolean;
  isBusinessRevenue: boolean;
  profitMarginPercent?: number;
  notes?: string;
  createdAt: string;
}

export interface IncomeTransaction {
  id: string;
  userId: string;
  sourceId?: string;
  sourceName: string;
  grossAmount: number;
  businessExpenses: number;
  netPersonalIncome: number; // Always grossAmount - businessExpenses (0 if loan/transfer)
  expectedDate?: string;
  actualReceiptDate?: string;
  status: IncomeStatus;
  isLoanOrTransfer: boolean;
  notes?: string;
  createdAt: string;
}

export interface ExpenseCategory {
  id: string;
  userId: string;
  parentId?: string;
  name: string;
  nameHi?: string;
  groupKey: CategoryGroupKey;
  icon: string;
  color: string;
  isSystem: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface BudgetAllocation {
  id: string;
  userId: string;
  categoryId?: string;
  categoryName: string;
  periodKey: string; // e.g. "2026-12"
  allocationType: AllocationType;
  percentageValue: number;
  fixedAmount: number;
  computedAmount: number;
  carryForwardAmount: number;
  notes?: string;
}

export interface ExpenseTransaction {
  id: string;
  userId: string;
  categoryId?: string;
  subcategoryId?: string;
  categoryName: string;
  subcategoryName?: string;
  allocationId?: string;
  fundId?: string;
  amount: number;
  transactionDate: string; // YYYY-MM-DD
  description: string;
  paymentMethod?: string;
  transactionType: ExpenseTransactionType;
  entryMethod: EntryMethod;
  isCorrected: boolean;
  correctedFromId?: string;
  createdAt: string;
}

export interface FamilyMember {
  id: string;
  userId: string;
  name: string;
  relationship: FamilyRelationship;
  birthday?: string; // YYYY-MM-DD
  anniversary?: string;
  notes?: string;
}

export interface SavingsFund {
  id: string;
  userId: string;
  name: string;
  fundKind: FundKind;
  familyMemberId?: string;
  targetAmount: number;
  currentBalance: number;
  monthlyContribution: number;
  targetDate?: string;
  occasionDate?: string;
  reminderDaysBefore: number;
  isActive: boolean;
}

export interface FundTransaction {
  id: string;
  userId: string;
  fundId: string;
  transactionKind: "contribution" | "withdrawal" | "occasion_expense";
  amount: number;
  reason: string;
  transactionDate: string;
  linkedExpenseId?: string;
  createdAt: string;
}

export interface FinancialGoal {
  id: string;
  userId: string;
  title: string;
  goalType: string;
  familyMemberId?: string;
  targetAmount: number;
  currentAmount: number;
  targetDate?: string;
  monthlyRecommended: number;
  reminderDaysBefore: number;
  isActive: boolean;
}

export interface RecurringCommitment {
  id: string;
  userId: string;
  title: string;
  categoryId?: string;
  categoryName: string;
  amount: number;
  frequency: FrequencyType;
  dueDay?: number;
  nextDueDate?: string;
  isActive: boolean;
  autoRemind: boolean;
}

export interface Liability {
  id: string;
  userId: string;
  name: string;
  liabilityType: LiabilityType;
  isBusinessLiability: boolean;
  principalAmount: number;
  outstandingAmount: number;
  emiAmount: number;
  interestRate?: number;
  paymentDay?: number;
  nextDueDate?: string;
  isActive: boolean;
}

export interface AppNotification {
  id: string;
  userId: string;
  notificationType: string;
  title: string;
  message: string;
  isRead: boolean;
  referenceType?: string;
  referenceId?: string;
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  entryType: LedgerEntryType;
  amount: number;
  signedImpact: number;
  categoryName: string;
  description: string;
  reason: string;
  previousBalance: number;
  updatedBalance: number;
  referenceType?: string;
  referenceId?: string;
  occurredAt: string;
}

export interface OnboardingIncomeDraft {
  id: string;
  name: string;
  roleKey: OccupationRole | string;
  expectedAmount: number;
  actualReceivedNow: number;
  incomeType: IncomeType;
  frequency: FrequencyType;
  expectedPaymentDay: number;
  actualReceiptDate?: string;
  isActive: boolean;
  isBusinessRevenue: boolean;
  businessExpenses: number;
}

export interface OnboardingResponsibilityDraft {
  id: string;
  title: string;
  amount: number;
  frequency: FrequencyType;
  dueDay: number;
  groupKey: CategoryGroupKey;
}

export interface OnboardingFamilyDraft {
  id: string;
  name: string;
  relationship: FamilyRelationship;
  birthday?: string;
  anniversary?: string;
  plannedOccasionBudget: number;
}

export interface OnboardingGoalDraft {
  id: string;
  title: string;
  goalType: string;
  targetAmount: number;
  currentAmount: number;
  targetDate: string;
  fundKind: FundKind;
}

export interface OnboardingLiabilityDraft {
  id: string;
  name: string;
  liabilityType: LiabilityType;
  isBusinessLiability: boolean;
  principalAmount: number;
  outstandingAmount: number;
  emiAmount: number;
  interestRate?: number;
  paymentDay: number;
}

export interface OnboardingDraft {
  fullName?: string;
  roles: OccupationRole[];
  customRoleLabel?: string;
  incomeSources: OnboardingIncomeDraft[];
  responsibilities: OnboardingResponsibilityDraft[];
  manageFamilyFinances?: boolean;
  familyMembers: OnboardingFamilyDraft[];
  goals: OnboardingGoalDraft[];
  hasLiabilities?: boolean;
  liabilities: OnboardingLiabilityDraft[];
  budgetingMethod: BudgetingMethod;
  budgetingPeriod: BudgetingPeriod;
  carryForwardUnused: boolean;
  reminders: {
    expenses: boolean;
    bills: boolean;
    birthdays: boolean;
    goals: boolean;
    monthlyReport: boolean;
    overspending: boolean;
  };
}

export interface UserWorkspaceData {
  profile: UserProfile;
  roles: OccupationRole[];
  preferences: UserPreferences;
  incomeSources: IncomeSource[];
  incomeTransactions: IncomeTransaction[];
  categories: ExpenseCategory[];
  allocations: BudgetAllocation[];
  expenses: ExpenseTransaction[];
  familyMembers: FamilyMember[];
  savingsFunds: SavingsFund[];
  fundTransactions: FundTransaction[];
  goals: FinancialGoal[];
  commitments: RecurringCommitment[];
  liabilities: Liability[];
  notifications: AppNotification[];
  ledger: LedgerEntry[];
}
