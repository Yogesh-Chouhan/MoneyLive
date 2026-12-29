"use client";

import React, { useState } from "react";
import {
  BookOpen,
  Wallet,
  PieChart,
  Mic,
  Cake,
  Bot,
  ShieldCheck,
  Smartphone,
  Languages,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";

interface GuideSection {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  titleHi: string;
  titleEn: string;
  summaryHi: string;
  summaryEn: string;
  pointsHi: string[];
  pointsEn: string[];
  exampleHi?: string;
  exampleEn?: string;
}

const GUIDE_SECTIONS: GuideSection[] = [
  {
    id: "start",
    icon: BookOpen,
    titleHi: "1. शुरुआत और 10-कदम की सेटअप प्रक्रिया",
    titleEn: "1. Getting Started & Personalized Setup",
    summaryHi:
      "पहली बार लॉगिन करने पर ऐप आपके काम के हिसाब से अपने-आप सवाल बनाता है—चाहे आप छात्र हों, शिक्षक, गृहिणी, व्यापारी, फ्रीलांसर या कंटेंट क्रिएटर।",
    summaryEn:
      "On first login, MoneyLive adapts questions to your selected roles—Student, Teacher, Homemaker, Business Owner, Daily-wage Worker, Freelancer, or Content Creator.",
    pointsHi: [
      "आप एक साथ कई रोल चुन सकते हैं (जैसे Teacher + Business Owner)।",
      "अगर बीच में सेटअप छूट जाए तो भी आपकी जानकारी सुरक्षित रहती है।",
      "बाद में Profile & Settings → Edit Onboarding Profile से बिना पुराना डेटा खोए प्रोफ़ाइल बदल सकते हैं।",
    ],
    pointsEn: [
      "Select multiple roles together (e.g., Teacher + Business Owner + Content Creator).",
      "Onboarding progress saves automatically so you can resume anytime.",
      "Edit your profile later via Profile & Settings without losing historical transactions.",
    ],
  },
  {
    id: "income",
    icon: Wallet,
    titleHi: "2. आय प्रबंधन (Income) — असल पैसा बनाम उम्मीद",
    titleEn: "2. Income Management — Actual vs Expected",
    summaryHi:
      "MoneyLive हमेशा आपकी मिली हुई असली आय को उम्मीद की आय, व्यापार के खर्च और उधार से अलग रखता है।",
    summaryEn:
      "MoneyLive strictly separates actual received income from pending expected income, business costs, and borrowed funds.",
    pointsHi: [
      "Received Now (Actual): जब पैसा सच में हाथ या बैंक में आए, तभी इसे चुनें।",
      "Expected (Upcoming): मिलने वाली आय को अलग रखें; मिलने पर एक क्लिक में Mark Received करें।",
      "Business Revenue vs Profit: कुल कमाई में से व्यापार खर्च घटाकर असली निजी मुनाफा देखें।",
      "Loan / Borrowed Funds: किसी से उधार लिया पैसा कमाई में नहीं गिना जाता।",
    ],
    pointsEn: [
      "Received Now (Actual): Only money actually received counts toward spendable income.",
      "Expected (Upcoming): Tracked separately until you click Mark Received.",
      "Business Revenue vs Profit: Deduct business expenses to see true personal profit.",
      "Loans / Borrowed Funds: Recorded separately and never inflated as earned income.",
    ],
    exampleHi:
      "उदाहरण: कोचिंग से ₹24,000 मिले और ₹6,000 किराया/प्रिंटिंग खर्च हुआ, तो आपकी असली निजी आय ₹18,000 गिनी जाएगी।",
    exampleEn:
      "Example: If coaching collects ₹24,000 with ₹6,000 room/printing cost, personal earned profit is ₹18,000.",
  },
  {
    id: "allocation",
    icon: PieChart,
    titleHi: "3. बजट आवंटन (Allocation) — हर रुपये को उद्देश्य दें",
    titleEn: "3. Income Allocation Engine",
    summaryHi:
      "आय आने के बाद उसे ज़रूरी खर्च, परिवार, इमरजेंसी फंड और लक्ष्यों में बाँटें।",
    summaryEn:
      "Assign every rupee of actual income across fixed bills, percentage savings, and personal goals.",
    pointsHi: [
      "आप Fixed (₹), Percentage (%) या दोनों को मिलाकर (Mixed) बजट बना सकते हैं।",
      "अगर कुल आवंटन आपकी असली आय से ज़्यादा हो जाए, तो ऐप लाल चेतावनी दिखाकर ठीक अंतर (₹) बताता है।",
      "Reallocate Between Budgets से एक बजट से दूसरे बजट में पैसा भेज सकते हैं—इससे आय या खर्च नहीं बढ़ता।",
    ],
    pointsEn: [
      "Mix Fixed Rupee amounts (e.g., ₹12,000 Rent) and Percentages (e.g., 15% Emergency Fund).",
      "If allocations exceed income or 100%, MoneyLive warns with exact rupee differences without silently altering your numbers.",
      "Use Reallocate Between Budgets to move funds internally without creating fake income or expense.",
    ],
  },
  {
    id: "expenses",
    icon: Mic,
    titleHi: "4. खर्च लिखने के 3 आसान तरीके (Manual, Voice, Quick)",
    titleEn: "4. Recording Expenses — Manual, Voice & Quick Entry",
    summaryHi:
      "बिना किसी महंगे AI के आप बोलकर, 1-टैप शॉर्टकट से या सामान्य फॉर्म से तुरंत खर्च जोड़ सकते हैं।",
    summaryEn:
      "Record expenses in seconds via Manual form, local EN/HI/Hinglish Voice Entry, or 1-tap Quick shortcuts.",
    pointsHi: [
      "Manual: राशि, श्रेणी, तारीख, विवरण और UPI/Cash चुनें।",
      "Voice Entry: बोलें या लिखें, Interpret Phrase दबाएं, और सेव करने से पहले Confirm स्क्रीन पर जांचें।",
      "Quick Entry: ऊपर Add (⚡) बटन या Petrol ₹250, Milk ₹70 जैसे शॉर्टकट से 1 टैप में सेव करें।",
      "Categories टैब में नई श्रेणी जोड़ें या पुरानी श्रेणी को Disable करें (पुराने रिकॉर्ड कभी नहीं मिटते)।",
    ],
    pointsEn: [
      "Manual: Enter amount, category, date, description, and payment method (or link a dedicated fund).",
      "Voice Entry: Speak or type, click Interpret Phrase, and review/edit on the confirmation screen before saving.",
      "Quick Entry: Use the top Add (⚡) button or 1-tap shortcuts like Petrol ₹250 and Milk ₹70.",
      "Categories: Add, rename, or disable categories safely—historical records are always preserved.",
    ],
    exampleHi:
      "वॉइस उदाहरण: \"Spent 100 rupees on milk and 200 rupees on petrol\" या \"150 rupaye doodh pe kharch kiye\"",
    exampleEn:
      "Voice example: \"Spent 100 rupees on milk and 200 rupees on petrol\" saves both items together.",
  },
  {
    id: "goals",
    icon: Cake,
    titleHi: "5. परिवार, जन्मदिन, इमरजेंसी फंड और कर्ज",
    titleEn: "5. Emergency Funds, Birthdays, Loved Ones & Loans",
    summaryHi:
      "आपातकालीन पैसा और पहले से तय परिवार के अवसरों का पैसा अलग-अलग सुरक्षित रखें।",
    summaryEn:
      "Keep Emergency Funds distinct from Planned Expense Funds, family birthdays, and loved ones' savings.",
    pointsHi: [
      "Birthdays & Occasions: जन्मदिन और बजट डालें—ऐप हर महीने कितनी बचत करनी है अपने-आप बताता है।",
      "जन्मदिन की तारीख आने पर पैसा अपने-आप खर्च नहीं माना जाता; असल खर्च होने पर Record Actual Birthday Expense दबाएं।",
      "Loved Ones: माता, पिता, जीवनसाथी या बच्चों के लिए अलग बचत लक्ष्य रखें।",
      "Loans & Liabilities: निजी कर्ज और व्यापार का कर्ज अलग ट्रैक करें और Record EMI Payment से किस्त दर्ज करें।",
    ],
    pointsEn: [
      "Birthdays & Occasions: Automatically calculates required monthly reserve (e.g., ₹6,000 over 6 months = ₹1,000/mo).",
      "Arrival of a birthday never auto-creates an expense until you click Record Actual Birthday Expense.",
      "Loved Ones: Track dedicated savings targets for Mother, Father, Spouse, or Children.",
      "Loans & Liabilities: Track Personal vs Business loans separately and record EMI payments.",
    ],
  },
  {
    id: "assistant",
    icon: Bot,
    titleHi: "6. मनी असिस्टेंट और अफोर्डेबिलिटी चेकर",
    titleEn: "6. Money Assistant & Affordability Checker",
    summaryHi:
      "बिना किसी पेड AI API के अपने असली डेटा पर सवाल पूछें और कोई बड़ा खर्च करने से पहले उसका असर देखें।",
    summaryEn:
      "Ask questions directly against your real MoneyLive records with zero paid AI APIs.",
    pointsHi: [
      "\"How much did I spend this month?\" — इस महीने का कुल खर्च और टॉप श्रेणियाँ देखें।",
      "\"How much money is remaining in my petrol budget?\" — किसी खास बजट में शेष राशि जानें।",
      "\"How much have I saved for my mother?\" — परिवार के सदस्य के लिए हुई बचत जानें।",
      "Purchase Affordability Checker: कोई बड़ी खरीददारी करने से पहले जांचें कि अगले 30 दिन के बिल पर क्या असर पड़ेगा।",
    ],
    pointsEn: [
      "\"How much did I spend this month?\" — Shows actual spending and top categories.",
      "\"How much money is remaining in my petrol budget?\" — Shows allocated, spent, and left.",
      "\"How much have I saved for my mother?\" — Checks family savings funds.",
      "Purchase Affordability Checker: Simulates impact on remaining budget and 30-day upcoming bills.",
    ],
  },
  {
    id: "rules",
    icon: ShieldCheck,
    titleHi: "7. खाता बही (Ledger), रिपोर्ट्स और पक्के नियम",
    titleEn: "7. Reports, Activity Ledger & Core Accounting Rules",
    summaryHi:
      "हर एंट्री के पीछे साफ़ कारण और पिछला/नया बैलेंस दिखता है ताकि कोई उलझन न रहे।",
    summaryEn:
      "Every balance change is auditable with reason, previous balance, and updated balance.",
    pointsHi: [
      "Reports में महीने व साल की कुल आय-खर्च और 6 महीने की तुलना दिखती है।",
      "Activity Ledger में हर आय, खर्च, बजट आवंटन, फंड योगदान और ट्रांसफर का पूरा रिकॉर्ड मिलता है।",
      "अपेक्षित आय, उधार, और आंतरिक बजट ट्रांसफर कभी आपके असली खर्च या कमाई को गलत नहीं बढ़ाते।",
    ],
    pointsEn: [
      "Reports: Monthly, annual, category-wise variance, and 6-month trend comparisons.",
      "Activity Ledger: Inspect exact reason, signed impact, previous balance, and updated balance.",
      "Expected income, loans, and internal budget transfers never distort earned income or actual expenses.",
    ],
  },
  {
    id: "mobile",
    icon: Smartphone,
    titleHi: "8. मोबाइल उपयोग और भाषा सेटिंग्स",
    titleEn: "8. Mobile Usage & Language Tips",
    summaryHi:
      "मोबाइल पर नीचे 5 मुख्य बटन, ऊपर Add बटन और बाईं ओर मेनू (☰) से पूरा ऐप आसानी से चलता है।",
    summaryEn:
      "On phones, use the 5 bottom tabs, the top Add quick button, and the top-left Menu (☰) drawer.",
    pointsHi: [
      "ऊपर EN / हिंदी बटन से कभी भी ऐप की भाषा बदल सकते हैं।",
      "ऊपर चाँद/सूरज बटन से Light या Dark मोड चुनें।",
      "यदि आप Local Sandbox Mode में हैं तो डेटा आपके फोन के ब्राउज़र में सेव रहता है; फोन व पीसी सिंक के लिए Supabase जोड़ें।",
    ],
    pointsEn: [
      "Toggle EN / हिंदी anytime in the top header or Profile & Settings.",
      "Switch between Light and Dark mode using the sun/moon icon.",
      "In Local Sandbox Mode data stays in your browser; connect Supabase in .env.local to sync across phone and PC.",
    ],
  },
];

export function HelpModule() {
  const { workspace, updatePreferences } = useFinance();
  const [guideLang, setGuideLang] = useState<"hi" | "en">("hi");

  const isHi = guideLang === "hi";

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="rounded-2xl bg-gradient-to-br from-teal-700 to-emerald-800 text-white p-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-teal-100">
            <BookOpen className="w-4 h-4" />
            <span>{isHi ? "उपयोगकर्ता सहायता और गाइड" : "User Help & Quick Guide"}</span>
          </div>
          <h2 className="text-2xl font-bold mt-1">
            {isHi
              ? "MoneyLive को आसानी से कैसे इस्तेमाल करें"
              : "How to Use MoneyLive Step by Step"}
          </h2>
          <p className="text-sm text-teal-100/90 mt-1">
            {isHi
              ? "\"हर रुपये को एक उद्देश्य दें\" — आम उपयोगकर्ताओं के लिए सरल मार्गदर्शिका।"
              : "\"Give Every Rupee a Purpose\" — Plain-language guide for everyday users."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-white/15 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setGuideLang("hi")}
              className={`px-3 py-1.5 rounded-lg transition ${
                isHi ? "bg-white text-teal-900" : "text-white hover:bg-white/10"
              }`}
            >
              हिंदी में पढ़ें
            </button>
            <button
              type="button"
              onClick={() => setGuideLang("en")}
              className={`px-3 py-1.5 rounded-lg transition ${
                !isHi ? "bg-white text-teal-900" : "text-white hover:bg-white/10"
              }`}
            >
              Read in English
            </button>
          </div>

          {workspace && workspace.preferences.language !== guideLang && (
            <button
              type="button"
              onClick={() => updatePreferences({ language: guideLang })}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-semibold"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>
                {guideLang === "hi" ? "पूरा ऐप हिंदी में करें" : "Switch App to English"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Guide Sections Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {GUIDE_SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const title = isHi ? sec.titleHi : sec.titleEn;
          const summary = isHi ? sec.summaryHi : sec.summaryEn;
          const points = isHi ? sec.pointsHi : sec.pointsEn;
          const example = isHi ? sec.exampleHi : sec.exampleEn;

          return (
            <div
              key={sec.id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
            >
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 dark:text-white">{title}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {summary}
                  </p>
                </div>
              </div>

              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 pl-1">
                {points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="text-teal-600 font-bold mt-0.5">•</span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>

              {example && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 px-3 py-2 text-xs text-amber-950 dark:text-amber-200">
                  {example}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
