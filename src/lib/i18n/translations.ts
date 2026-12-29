import type { LanguageCode } from "@/types/finance";

export interface Dictionary {
  appName: string;
  tagline: string;
  nav: {
    dashboard: string;
    income: string;
    allocation: string;
    expenses: string;
    goalsFunds: string;
    assistant: string;
    reports: string;
    settings: string;
    ledger: string;
    help: string;
  };
  dashboard: {
    title: string;
    actualIncome: string;
    allocatedAmount: string;
    actualExpenses: string;
    remainingBudget: string;
    unallocatedBalance: string;
    savingsContributions: string;
    upcomingBills: string;
    upcomingBirthdays: string;
    activeGoals: string;
    recentTransactions: string;
    quickExpense: string;
    voiceEntry: string;
    expectedNote: string;
  };
  common: {
    save: string;
    cancel: string;
    add: string;
    edit: string;
    delete: string;
    back: string;
    next: string;
    skip: string;
    finish: string;
    loading: string;
    noData: string;
    demoBadge: string;
    month: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, Dictionary> = {
  en: {
    appName: "MoneyLive",
    tagline: "Give Every Rupee a Purpose",
    nav: {
      dashboard: "Dashboard",
      income: "Income",
      allocation: "Allocation",
      expenses: "Expenses",
      goalsFunds: "Goals & Funds",
      assistant: "Money Assistant",
      reports: "Reports",
      settings: "Profile & Settings",
      ledger: "Ledger",
      help: "User Guide",
    },
    dashboard: {
      title: "Financial Command Center",
      actualIncome: "Total Actual Income",
      allocatedAmount: "Total Allocated",
      actualExpenses: "Total Actual Expenses",
      remainingBudget: "Remaining Budget",
      unallocatedBalance: "Unallocated Balance",
      savingsContributions: "Savings Contributions",
      upcomingBills: "Upcoming Bills",
      upcomingBirthdays: "Upcoming Birthdays",
      activeGoals: "Active Financial Goals",
      recentTransactions: "Recent Transactions",
      quickExpense: "Quick Expense",
      voiceEntry: "Voice Entry",
      expectedNote: "Expected income is tracked separately and never counted until received.",
    },
    common: {
      save: "Save",
      cancel: "Cancel",
      add: "Add",
      edit: "Edit",
      delete: "Delete",
      back: "Back",
      next: "Continue",
      skip: "Skip",
      finish: "Finish & Build Dashboard",
      loading: "Loading your financial workspace...",
      noData: "No records yet for this period.",
      demoBadge: "Local Sandbox / Demo Mode",
      month: "Period",
    },
  },
  hi: {
    appName: "MoneyLive",
    tagline: "हर रुपये को एक उद्देश्य दें",
    nav: {
      dashboard: "डैशबोर्ड",
      income: "आय (Income)",
      allocation: "बजट आवंटन",
      expenses: "खर्च (Expenses)",
      goalsFunds: "लक्ष्य और फंड",
      assistant: "मनी असिस्टेंट",
      reports: "रिपोर्ट्स",
      settings: "प्रोफ़ाइल और सेटिंग्स",
      ledger: "लेज़र (खाता)",
      help: "उपयोग गाइड (Help)",
    },
    dashboard: {
      title: "वित्तीय कमांड सेंटर",
      actualIncome: "कुल वास्तविक आय",
      allocatedAmount: "कुल आवंटित राशि",
      actualExpenses: "कुल वास्तविक खर्च",
      remainingBudget: "शेष बजट",
      unallocatedBalance: "बिना आवंटित शेष",
      savingsContributions: "बचत योगदान",
      upcomingBills: "आगामी बिल",
      upcomingBirthdays: "आगामी जन्मदिन",
      activeGoals: "सक्रिय वित्तीय लक्ष्य",
      recentTransactions: "हाल के लेन-देन",
      quickExpense: "त्वरित खर्च",
      voiceEntry: "आवाज़ से जोड़ें",
      expectedNote: "अपेक्षित आय अलग रखी जाती है और प्राप्त होने तक आय में नहीं गिनी जाती।",
    },
    common: {
      save: "सहेजें",
      cancel: "रद्द करें",
      add: "जोड़ें",
      edit: "संपादित करें",
      delete: "हटाएं",
      back: "पीछे",
      next: "आगे बढ़ें",
      skip: "छोड़ें",
      finish: "डैशबोर्ड बनाएं",
      loading: "आपका वित्तीय डेटा लोड हो रहा है...",
      noData: "इस अवधि के लिए अभी कोई रिकॉर्ड नहीं है।",
      demoBadge: "लोकल सैंडबॉक्स / डेमो मोड",
      month: "अवधि",
    },
  },
};

export function t(lang: LanguageCode): Dictionary {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}
