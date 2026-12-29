import { getPeriodKey, getPreviousPeriodKey, todayISO } from "@/lib/format/currency";
import { buildWorkspaceFromOnboarding, createEmptyOnboardingDraft } from "@/lib/onboarding/catalog";
import type { UserWorkspaceData } from "@/types/finance";

export type DemoPersonaKey = "teacher_business" | "student_creator";

export function createDemoWorkspace(
  persona: DemoPersonaKey,
  userId = "demo-user-1"
): UserWorkspaceData {
  const today = todayISO();
  const currentPeriod = getPeriodKey(today);
  const prevPeriod = getPreviousPeriodKey(currentPeriod);
  const [curYear, curMonth] = currentPeriod.split("-");
  const [prevYear, prevMonth] = prevPeriod.split("-");

  if (persona === "student_creator") {
    const draft = createEmptyOnboardingDraft();
    draft.fullName = "Ananya Gupta";
    draft.roles = ["student", "content_creator", "freelancer"];
    draft.incomeSources = [
      {
        id: "src-stu-1",
        name: "Pocket Money",
        roleKey: "student",
        expectedAmount: 8000,
        actualReceivedNow: 8000,
        incomeType: "fixed",
        frequency: "monthly",
        expectedPaymentDay: 1,
        actualReceiptDate: `${curYear}-${curMonth}-01`,
        isActive: true,
        isBusinessRevenue: false,
        businessExpenses: 0,
      },
      {
        id: "src-stu-2",
        name: "YouTube & Reels Editing",
        roleKey: "content_creator",
        expectedAmount: 14000,
        actualReceivedNow: 12500,
        incomeType: "variable",
        frequency: "monthly",
        expectedPaymentDay: 12,
        actualReceiptDate: `${curYear}-${curMonth}-12`,
        isActive: true,
        isBusinessRevenue: true,
        businessExpenses: 1500,
      },
    ];
    draft.responsibilities = [
      { id: "r-stu-1", title: "Hostel / Mess Fees", amount: 5500, frequency: "monthly", dueDay: 5, groupKey: "fixed_essential" },
      { id: "r-stu-2", title: "Internet", amount: 799, frequency: "monthly", dueDay: 8, groupKey: "fixed_essential" },
      { id: "r-stu-3", title: "Petrol", amount: 1500, frequency: "monthly", dueDay: 10, groupKey: "fixed_essential" },
      { id: "r-stu-4", title: "Personal Lifestyle", amount: 2500, frequency: "monthly", dueDay: 15, groupKey: "personal_lifestyle" },
    ];
    draft.familyMembers = [
      { id: "fam-stu-1", name: "Sunita Gupta", relationship: "mother", birthday: "2027-04-18", plannedOccasionBudget: 4000 },
    ];
    draft.goals = [
      { id: "goal-stu-1", title: "Emergency Fund", goalType: "emergency", targetAmount: 40000, currentAmount: 11000, targetDate: "2027-10-01", fundKind: "emergency" },
      { id: "goal-stu-2", title: "Creator Camera Mic Upgrade", goalType: "custom", targetAmount: 15000, currentAmount: 4500, targetDate: "2027-05-01", fundKind: "planned_expense" },
    ];

    const ws = buildWorkspaceFromOnboarding(userId, "ananya.demo@moneylive.local", draft);
    ws.expenses.push(
      {
        id: "exp-stu-1",
        userId,
        categoryName: "Hostel / Mess Fees",
        amount: 5500,
        transactionDate: `${curYear}-${curMonth}-05`,
        description: "Monthly hostel & mess",
        paymentMethod: "UPI",
        transactionType: "expense",
        entryMethod: "manual",
        isCorrected: false,
        createdAt: `${curYear}-${curMonth}-05T09:00:00Z`,
      },
      {
        id: "exp-stu-2",
        userId,
        categoryName: "Petrol",
        amount: 450,
        transactionDate: `${curYear}-${curMonth}-11`,
        description: "Scooter fuel",
        paymentMethod: "UPI",
        transactionType: "expense",
        entryMethod: "quick",
        isCorrected: false,
        createdAt: `${curYear}-${curMonth}-11T16:30:00Z`,
      }
    );
    return ws;
  }

  // Default realistic persona: Teacher + Coaching Business Owner
  const draft = createEmptyOnboardingDraft();
  draft.fullName = "Ramesh Sharma";
  draft.roles = ["teacher", "business_owner"];
  draft.incomeSources = [
    {
      id: "src-ram-1",
      name: "School Salary",
      roleKey: "teacher",
      expectedAmount: 42000,
      actualReceivedNow: 42000,
      incomeType: "fixed",
      frequency: "monthly",
      expectedPaymentDay: 5,
      actualReceiptDate: `${curYear}-${curMonth}-05`,
      isActive: true,
      isBusinessRevenue: false,
      businessExpenses: 0,
    },
    {
      id: "src-ram-2",
      name: "Evening Coaching Center",
      roleKey: "business_owner",
      expectedAmount: 25000,
      actualReceivedNow: 24000,
      incomeType: "variable",
      frequency: "monthly",
      expectedPaymentDay: 15,
      actualReceiptDate: `${curYear}-${curMonth}-14`,
      isActive: true,
      isBusinessRevenue: true,
      businessExpenses: 6000,
    },
    {
      id: "src-ram-3",
      name: "Online Course Sales",
      roleKey: "teacher",
      expectedAmount: 8000,
      actualReceivedNow: 0,
      incomeType: "irregular",
      frequency: "monthly",
      expectedPaymentDay: 25,
      isActive: true,
      isBusinessRevenue: false,
      businessExpenses: 0,
    },
  ];
  draft.responsibilities = [
    { id: "r-ram-1", title: "House Rent", amount: 12000, frequency: "monthly", dueDay: 5, groupKey: "fixed_essential" },
    { id: "r-ram-2", title: "Household Ration", amount: 8500, frequency: "monthly", dueDay: 7, groupKey: "fixed_essential" },
    { id: "r-ram-3", title: "Petrol", amount: 3000, frequency: "monthly", dueDay: 10, groupKey: "fixed_essential" },
    { id: "r-ram-4", title: "Electricity", amount: 2200, frequency: "monthly", dueDay: 18, groupKey: "fixed_essential" },
    { id: "r-ram-5", title: "Milk", amount: 1800, frequency: "monthly", dueDay: 20, groupKey: "fixed_essential" },
    { id: "r-ram-6", title: "School Fees", amount: 4500, frequency: "monthly", dueDay: 12, groupKey: "fixed_essential" },
  ];
  draft.familyMembers = [
    { id: "fam-ram-1", name: "Kamla Devi", relationship: "mother", birthday: "2027-06-20", plannedOccasionBudget: 6000 },
    { id: "fam-ram-2", name: "Priya Sharma", relationship: "spouse", birthday: "2027-03-14", plannedOccasionBudget: 8000 },
  ];
  draft.goals = [
    { id: "goal-ram-1", title: "Medical & Family Emergency Fund", goalType: "emergency", targetAmount: 150000, currentAmount: 42000, targetDate: "2027-12-01", fundKind: "emergency" },
    { id: "goal-ram-2", title: "Mother Pilgrimage & Gift", goalType: "gift", targetAmount: 20000, currentAmount: 5000, targetDate: "2027-08-15", fundKind: "loved_ones" },
    { id: "goal-ram-3", title: "Annual Insurance & Vehicle Servicing", goalType: "insurance", targetAmount: 18000, currentAmount: 6000, targetDate: "2027-04-30", fundKind: "planned_expense" },
  ];
  draft.hasLiabilities = true;
  draft.liabilities = [
    { id: "liab-ram-1", name: "Two-Wheeler Loan", liabilityType: "vehicle_loan", isBusinessLiability: false, principalAmount: 85000, outstandingAmount: 34000, emiAmount: 3200, interestRate: 9.5, paymentDay: 10 },
  ];

  const ws = buildWorkspaceFromOnboarding(userId, "ramesh.demo@moneylive.local", draft);

  // Add realistic previous month + current month transactions for charts & comparison
  ws.incomeTransactions.push(
    {
      id: "inc-prev-1",
      userId,
      sourceId: "src-ram-1",
      sourceName: "School Salary",
      grossAmount: 42000,
      businessExpenses: 0,
      netPersonalIncome: 42000,
      expectedDate: `${prevYear}-${prevMonth}-05`,
      actualReceiptDate: `${prevYear}-${prevMonth}-05`,
      status: "received",
      isLoanOrTransfer: false,
      notes: "Previous month salary",
      createdAt: `${prevYear}-${prevMonth}-05T10:00:00Z`,
    },
    {
      id: "inc-prev-2",
      userId,
      sourceId: "src-ram-2",
      sourceName: "Evening Coaching Center",
      grossAmount: 22000,
      businessExpenses: 5500,
      netPersonalIncome: 16500,
      expectedDate: `${prevYear}-${prevMonth}-15`,
      actualReceiptDate: `${prevYear}-${prevMonth}-15`,
      status: "received",
      isLoanOrTransfer: false,
      notes: "Previous month coaching profit",
      createdAt: `${prevYear}-${prevMonth}-15T10:00:00Z`,
    },
    {
      id: "inc-exp-3",
      userId,
      sourceId: "src-ram-3",
      sourceName: "Online Course Sales",
      grossAmount: 8000,
      businessExpenses: 0,
      netPersonalIncome: 8000,
      expectedDate: `${curYear}-${curMonth}-28`,
      status: "expected",
      isLoanOrTransfer: false,
      notes: "Expected payout (not yet received)",
      createdAt: `${curYear}-${curMonth}-02T10:00:00Z`,
    }
  );

  // Also add percentage-based Emergency Reserve allocation to show mixed allocations
  ws.allocations.push({
    id: "alloc-ram-emg",
    userId,
    categoryName: "Emergency Fund",
    periodKey: currentPeriod,
    allocationType: "percentage",
    percentageValue: 15,
    fixedAmount: 0,
    computedAmount: 9000,
    carryForwardAmount: 0,
    notes: "15% of monthly actual income reserved for emergency safety",
  });

  // Mother birthday fund initial balance
  const motherBdayFund = ws.savingsFunds.find((f) => f.familyMemberId === "fam-ram-1");
  if (motherBdayFund) {
    motherBdayFund.currentBalance = 2000;
  }

  ws.expenses.push(
    {
      id: "exp-ram-1",
      userId,
      categoryName: "House Rent",
      amount: 12000,
      transactionDate: `${curYear}-${curMonth}-05`,
      description: "Monthly house rent",
      paymentMethod: "UPI",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: `${curYear}-${curMonth}-05T11:00:00Z`,
    },
    {
      id: "exp-ram-2",
      userId,
      categoryName: "Household Ration",
      amount: 5400,
      transactionDate: `${curYear}-${curMonth}-08`,
      description: "Atta, dal, oil, vegetables",
      paymentMethod: "UPI",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: `${curYear}-${curMonth}-08T18:30:00Z`,
    },
    {
      id: "exp-ram-3",
      userId,
      categoryName: "Petrol",
      amount: 1250,
      transactionDate: `${curYear}-${curMonth}-12`,
      description: "Bike fuel refills",
      paymentMethod: "Cash",
      transactionType: "expense",
      entryMethod: "quick",
      isCorrected: false,
      createdAt: `${curYear}-${curMonth}-12T09:15:00Z`,
    },
    {
      id: "exp-ram-4",
      userId,
      categoryName: "School Fees",
      amount: 4500,
      transactionDate: `${curYear}-${curMonth}-13`,
      description: "Child tuition & school fees",
      paymentMethod: "Bank Transfer",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: `${curYear}-${curMonth}-13T10:00:00Z`,
    },
    {
      id: "exp-ram-5",
      userId,
      categoryName: "Milk",
      amount: 1100,
      transactionDate: `${curYear}-${curMonth}-16`,
      description: "Dairy milk subscription",
      paymentMethod: "Cash",
      transactionType: "expense",
      entryMethod: "voice",
      isCorrected: false,
      createdAt: `${curYear}-${curMonth}-16T08:00:00Z`,
    },
    {
      id: "exp-prev-1",
      userId,
      categoryName: "House Rent",
      amount: 12000,
      transactionDate: `${prevYear}-${prevMonth}-05`,
      description: "Last month rent",
      paymentMethod: "UPI",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: `${prevYear}-${prevMonth}-05T11:00:00Z`,
    },
    {
      id: "exp-prev-2",
      userId,
      categoryName: "Household Ration",
      amount: 9200,
      transactionDate: `${prevYear}-${prevMonth}-10`,
      description: "Festival groceries & ration",
      paymentMethod: "UPI",
      transactionType: "expense",
      entryMethod: "manual",
      isCorrected: false,
      createdAt: `${prevYear}-${prevMonth}-10T18:00:00Z`,
    }
  );

  ws.fundTransactions.push({
    id: "ftx-ram-1",
    userId,
    fundId: ws.savingsFunds[0]?.id ?? "fund-emg",
    transactionKind: "contribution",
    amount: 6000,
    reason: "Monthly emergency fund contribution",
    transactionDate: `${curYear}-${curMonth}-06`,
    createdAt: `${curYear}-${curMonth}-06T12:00:00Z`,
  });

  ws.ledger.push(
    {
      id: "led-ram-exp-1",
      userId,
      entryType: "expense_recorded",
      amount: 12000,
      signedImpact: -12000,
      categoryName: "House Rent",
      description: "Monthly house rent",
      reason: "Expense deducted from House Rent budget",
      previousBalance: 60000,
      updatedBalance: 48000,
      occurredAt: `${curYear}-${curMonth}-05T11:00:00Z`,
    },
    {
      id: "led-ram-fund-1",
      userId,
      entryType: "fund_contribution",
      amount: 6000,
      signedImpact: -6000,
      categoryName: "Emergency Fund",
      description: "Monthly emergency fund contribution",
      reason: "Reserved into Medical & Family Emergency Fund",
      previousBalance: 48000,
      updatedBalance: 42000,
      occurredAt: `${curYear}-${curMonth}-06T12:00:00Z`,
    }
  );

  return ws;
}
