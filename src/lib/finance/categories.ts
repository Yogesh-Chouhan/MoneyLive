import type {
  BudgetAllocation,
  CategoryGroupKey,
  ExpenseCategory,
} from "@/types/finance";

export interface SuggestedCategorySeed {
  name: string;
  nameHi: string;
  groupKey: CategoryGroupKey;
  icon: string;
  color: string;
  subcategories: Array<{ name: string; nameHi: string }>;
}

export const CATEGORY_GROUP_LABELS: Record<
  CategoryGroupKey,
  { en: string; hi: string; color: string }
> = {
  fixed_essential: {
    en: "Fixed & Essential Expenses",
    hi: "नियमित और आवश्यक खर्च",
    color: "#0f766e",
  },
  family_occasions: {
    en: "Family & Occasions",
    hi: "परिवार और विशेष अवसर",
    color: "#db2777",
  },
  emergency_fund: {
    en: "Emergency Fund",
    hi: "आपातकालीन फंड",
    color: "#dc2626",
  },
  planned_expense: {
    en: "Planned Expense Fund",
    hi: "नियोजित खर्च फंड",
    color: "#2563eb",
  },
  savings_loved_ones: {
    en: "Savings for Loved Ones",
    hi: "प्रियजनों के लिए बचत",
    color: "#7c3aed",
  },
  personal_lifestyle: {
    en: "Personal Lifestyle",
    hi: "व्यक्तिगत जीवनशैली",
    color: "#d97706",
  },
  financial_goals: {
    en: "Financial Goals",
    hi: "वित्तीय लक्ष्य",
    color: "#059669",
  },
  debt_management: {
    en: "Debt Management",
    hi: "ऋण प्रबंधन",
    color: "#475569",
  },
  custom: {
    en: "Custom Categories",
    hi: "कस्टम श्रेणियां",
    color: "#0284c7",
  },
};

export const SUGGESTED_CATEGORIES: SuggestedCategorySeed[] = [
  {
    name: "Fixed & Essential Expenses",
    nameHi: "नियमित और आवश्यक खर्च",
    groupKey: "fixed_essential",
    icon: "home",
    color: "#0f766e",
    subcategories: [
      { name: "House Rent", nameHi: "घर का किराया" },
      { name: "Electricity", nameHi: "बिजली बिल" },
      { name: "Water", nameHi: "पानी बिल" },
      { name: "Gas", nameHi: "रसोई गैस" },
      { name: "Household Ration", nameHi: "घर का राशन" },
      { name: "Milk", nameHi: "दूध" },
      { name: "Petrol", nameHi: "पेट्रोल" },
      { name: "EMI", nameHi: "ईएमआई" },
      { name: "Mobile Recharge", nameHi: "मोबाइल रिचार्ज" },
      { name: "Internet", nameHi: "इंटरनेट" },
      { name: "School Fees", nameHi: "स्कूल फीस" },
    ],
  },
  {
    name: "Family & Occasions",
    nameHi: "परिवार और अवसर",
    groupKey: "family_occasions",
    icon: "cake",
    color: "#db2777",
    subcategories: [
      { name: "Father's Birthday", nameHi: "पिताजी का जन्मदिन" },
      { name: "Mother's Birthday", nameHi: "माताजी का जन्मदिन" },
      { name: "Brother's Birthday", nameHi: "भाई का जन्मदिन" },
      { name: "Sister's Birthday", nameHi: "बहन का जन्मदिन" },
      { name: "Spouse's Birthday", nameHi: "जीवनसाथी का जन्मदिन" },
      { name: "Children's Birthdays", nameHi: "बच्चों का जन्मदिन" },
      { name: "Wedding Anniversaries", nameHi: "शादी की सालगिरह" },
      { name: "Festivals", nameHi: "त्योहार" },
      { name: "Family Functions", nameHi: "पारिवारिक समारोह" },
    ],
  },
  {
    name: "Emergency Fund",
    nameHi: "आपातकालीन फंड",
    groupKey: "emergency_fund",
    icon: "shield",
    color: "#dc2626",
    subcategories: [
      { name: "Medical Emergency", nameHi: "चिकित्सा आपातकाल" },
      { name: "Job Loss Buffer", nameHi: "नौकरी सुरक्षा फंड" },
      { name: "Home Repairs", nameHi: "घर की मरम्मत" },
      { name: "Vehicle Emergency", nameHi: "वाहन आपातकाल" },
      { name: "Unexpected Family Requirements", nameHi: "आकस्मिक पारिवारिक जरूरत" },
    ],
  },
  {
    name: "Planned Expense Fund",
    nameHi: "नियोजित खर्च फंड",
    groupKey: "planned_expense",
    icon: "calendar",
    color: "#2563eb",
    subcategories: [
      { name: "Education Fees", nameHi: "शिक्षा शुल्क" },
      { name: "Annual Insurance", nameHi: "वार्षिक बीमा" },
      { name: "Vehicle Servicing", nameHi: "वाहन सर्विसिंग" },
      { name: "Home Maintenance", nameHi: "घर रखरखाव" },
      { name: "Travel Fund", nameHi: "यात्रा फंड" },
      { name: "Festivals & Functions", nameHi: "त्योहार और समारोह" },
    ],
  },
  {
    name: "Savings for Loved Ones",
    nameHi: "प्रियजनों के लिए बचत",
    groupKey: "savings_loved_ones",
    icon: "heart",
    color: "#7c3aed",
    subcategories: [
      { name: "Father", nameHi: "पिताजी" },
      { name: "Mother", nameHi: "माताजी" },
      { name: "Brother", nameHi: "भाई" },
      { name: "Sister", nameHi: "बहन" },
      { name: "Wife / Husband", nameHi: "पत्नी / पति" },
      { name: "Son / Daughter", nameHi: "पुत्र / पुत्री" },
    ],
  },
  {
    name: "Personal Lifestyle",
    nameHi: "व्यक्तिगत जीवनशैली",
    groupKey: "personal_lifestyle",
    icon: "sparkles",
    color: "#d97706",
    subcategories: [
      { name: "Shopping", nameHi: "खरीदारी" },
      { name: "Restaurants", nameHi: "रेस्तरां" },
      { name: "Entertainment", nameHi: "मनोरंजन" },
      { name: "Hobbies", nameHi: "शौक" },
      { name: "Personal Care", nameHi: "व्यक्तिगत देखभाल" },
      { name: "Personal Travel", nameHi: "यात्रा" },
    ],
  },
  {
    name: "Financial Goals",
    nameHi: "वित्तीय लक्ष्य",
    groupKey: "financial_goals",
    icon: "target",
    color: "#059669",
    subcategories: [
      { name: "Retirement", nameHi: "सेवानिवृत्ति" },
      { name: "House Purchase", nameHi: "घर खरीद" },
      { name: "Vehicle Purchase", nameHi: "वाहन खरीद" },
      { name: "Children's Future", nameHi: "बच्चों का भविष्य" },
      { name: "Long-Term Savings", nameHi: "दीर्घकालिक बचत" },
    ],
  },
  {
    name: "Debt Management",
    nameHi: "ऋण प्रबंधन",
    groupKey: "debt_management",
    icon: "credit-card",
    color: "#475569",
    subcategories: [
      { name: "Personal Loan", nameHi: "व्यक्तिगत ऋण" },
      { name: "Credit Card", nameHi: "क्रेडिट कार्ड" },
      { name: "Vehicle Loan", nameHi: "वाहन ऋण" },
      { name: "Home Loan", nameHi: "गृह ऋण" },
      { name: "Other Liabilities", nameHi: "अन्य देनदारियां" },
    ],
  },
];

export function buildDefaultCategoriesForUser(userId: string): ExpenseCategory[] {
  const result: ExpenseCategory[] = [];
  let sortOrder = 1;

  for (const group of SUGGESTED_CATEGORIES) {
    const parentId = `cat-${group.groupKey}-${sortOrder}`;
    result.push({
      id: parentId,
      userId,
      name: group.name,
      nameHi: group.nameHi,
      groupKey: group.groupKey,
      icon: group.icon,
      color: group.color,
      isSystem: true,
      isActive: true,
      sortOrder: sortOrder++,
    });

    for (const sub of group.subcategories) {
      result.push({
        id: `sub-${group.groupKey}-${sortOrder}`,
        userId,
        parentId,
        name: sub.name,
        nameHi: sub.nameHi,
        groupKey: group.groupKey,
        icon: group.icon,
        color: group.color,
        isSystem: true,
        isActive: true,
        sortOrder: sortOrder++,
      });
    }
  }

  return result;
}

export function canDeleteCategory(
  categoryId: string,
  allocations: BudgetAllocation[],
  expenseCategoryIds: Set<string>
): { allowed: boolean; reason?: string } {
  if (expenseCategoryIds.has(categoryId)) {
    return {
      allowed: false,
      reason:
        "This category has historical transactions. Disable it instead so historical records stay intact.",
    };
  }
  const hasAllocation = allocations.some((a) => a.categoryId === categoryId);
  if (hasAllocation) {
    return {
      allowed: false,
      reason:
        "This category is linked to a budget allocation. Remove or move the allocation first, or disable the category.",
    };
  }
  return { allowed: true };
}
