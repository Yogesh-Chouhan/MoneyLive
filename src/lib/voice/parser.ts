import { todayISO } from "@/lib/format/currency";
import type { ExpenseCategory } from "@/types/finance";

export interface ParsedVoiceExpense {
  amount: number;
  categoryName: string;
  categoryId?: string;
  description: string;
  transactionDate: string;
  paymentMethod?: string;
  confidence: "high" | "medium" | "low";
}

interface KeywordRule {
  keywords: string[];
  categoryName: string;
}

const KEYWORD_RULES: KeywordRule[] = [
  { keywords: ["petrol", "diesel", "fuel", "cng", "पेट्रोल", "डीजल", "ईंधन"], categoryName: "Petrol" },
  { keywords: ["milk", "doodh", "दूध"], categoryName: "Milk" },
  { keywords: ["groceries", "grocery", "ration", "sabzi", "vegetables", "atta", "rice", "kirana", "राशन", "सब्जी", "किराना"], categoryName: "Household Ration" },
  { keywords: ["rent", "kiraya", "किराया"], categoryName: "House Rent" },
  { keywords: ["electricity", "bijli", "light bill", "बिजली"], categoryName: "Electricity" },
  { keywords: ["water", "paani", "पानी"], categoryName: "Water" },
  { keywords: ["gas", "cylinder", "lpg", "गैस", "सिलेंडर"], categoryName: "Gas" },
  { keywords: ["recharge", "mobile", "phone bill", "रिचार्ज", "मोबाइल"], categoryName: "Mobile Recharge" },
  { keywords: ["internet", "wifi", "broadband", "इंटरनेट", "वाईफाई"], categoryName: "Internet" },
  { keywords: ["school", "fees", "tuition", "फीस", "स्कूल"], categoryName: "School Fees" },
  { keywords: ["emi", "loan", "installment", "किस्त", "ईएमआई"], categoryName: "EMI" },
  { keywords: ["restaurant", "food", "dinner", "lunch", "snacks", "tea", "chai", "coffee", "खाना", "नाश्ता", "चाय"], categoryName: "Restaurants" },
  { keywords: ["shopping", "clothes", "shirt", "shoes", "amazon", "flipkart", "शॉपिंग", "कपड़े"], categoryName: "Shopping" },
  { keywords: ["medicine", "doctor", "medical", "hospital", "pharmacy", "दवा", "डॉक्टर"], categoryName: "Medical Emergency" },
  { keywords: ["birthday", "cake", "gift", "जन्मदिन", "गिफ्ट", "तोहफा"], categoryName: "Family Functions" },
  { keywords: ["auto", "cab", "uber", "ola", "bus", "train", "metro", "travel", "ऑटो", "बस", "ट्रेन"], categoryName: "Personal Travel" },
  { keywords: ["movie", "entertainment", "netflix", "फिल्म", "मनोरंजन"], categoryName: "Entertainment" },
];

const PAYMENT_KEYWORDS: Array<{ keywords: string[]; method: string }> = [
  { keywords: ["upi", "gpay", "phonepe", "paytm", "यूपीआई"], method: "UPI" },
  { keywords: ["cash", "नकद", "कैश"], method: "Cash" },
  { keywords: ["card", "credit card", "debit card", "कार्ड"], method: "Card" },
  { keywords: ["bank", "netbanking", "neft", "imps"], method: "Bank Transfer" },
];

/**
 * Local, zero-cost rule-based Voice Expense Parser.
 * Supports English, Hindi, and Hinglish, including multi-item phrases like:
 * "Spent 100 rupees on milk and 200 rupees on petrol"
 */
export function parseVoiceExpenseText(
  rawText: string,
  categories: ExpenseCategory[],
  referenceDate = todayISO()
): ParsedVoiceExpense[] {
  const cleaned = rawText.trim();
  if (!cleaned) return [];

  // Split multi-item utterances on "and", "aur", "और", or commas
  const segments = cleaned
    .split(/\s*(?:,|\band\b|\baur\b|और)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const transactionDate = detectDate(cleaned, referenceDate);
  const globalPayment = detectPaymentMethod(cleaned);

  const results: ParsedVoiceExpense[] = [];

  for (const segment of segments) {
    const amountMatch = segment.match(/(\d+(?:,\d+)*(?:\.\d{1,2})?)/);
    if (!amountMatch) continue;

    const amount = Number(amountMatch[1].replace(/,/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) continue;

    const matchedCategory = matchCategoryFromSegment(segment, categories);
    const paymentMethod = detectPaymentMethod(segment) ?? globalPayment;

    results.push({
      amount,
      categoryName: matchedCategory.categoryName,
      categoryId: matchedCategory.categoryId,
      description: segment,
      transactionDate,
      paymentMethod,
      confidence: matchedCategory.matched ? "high" : "medium",
    });
  }

  return results;
}

function detectDate(text: string, referenceDate: string): string {
  const lower = text.toLowerCase();
  if (lower.includes("yesterday") || lower.includes("kal") || text.includes("कल")) {
    const d = new Date(referenceDate);
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }
  return referenceDate;
}

function detectPaymentMethod(text: string): string | undefined {
  const lower = text.toLowerCase();
  for (const rule of PAYMENT_KEYWORDS) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      return rule.method;
    }
  }
  return undefined;
}

function matchCategoryFromSegment(
  segment: string,
  categories: ExpenseCategory[]
): { categoryName: string; categoryId?: string; matched: boolean } {
  const lower = segment.toLowerCase();

  // First check user's own active categories directly
  for (const cat of categories.filter((c) => c.isActive)) {
    if (
      lower.includes(cat.name.toLowerCase()) ||
      (cat.nameHi && segment.includes(cat.nameHi))
    ) {
      return { categoryName: cat.name, categoryId: cat.id, matched: true };
    }
  }

  // Fallback to multilingual keyword rules
  for (const rule of KEYWORD_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      const cat = categories.find(
        (c) => c.isActive && c.name.toLowerCase() === rule.categoryName.toLowerCase()
      );
      return {
        categoryName: cat?.name ?? rule.categoryName,
        categoryId: cat?.id,
        matched: true,
      };
    }
  }

  return { categoryName: "Personal Lifestyle", matched: false };
}
