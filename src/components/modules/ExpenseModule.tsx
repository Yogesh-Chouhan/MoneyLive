"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Zap,
  Plus,
  Check,
  Tag,
  Edit2,
  Trash2,
  Power,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { formatINR, todayISO } from "@/lib/format/currency";
import { CATEGORY_GROUP_LABELS } from "@/lib/finance/categories";
import { parseVoiceExpenseText, type ParsedVoiceExpense } from "@/lib/voice/parser";
import type { CategoryGroupKey } from "@/types/finance";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

const QUICK_SHORTCUTS = [
  { label: "Petrol", amount: 250 },
  { label: "Milk", amount: 70 },
  { label: "Household Ration", amount: 500 },
  { label: "Restaurants", amount: 150 },
  { label: "Personal Travel", amount: 100 },
  { label: "Mobile Recharge", amount: 299 },
];

export function ExpenseModule() {
  const {
    workspace,
    periodKey,
    recordExpense,
    recordExpensesBatch,
    updateExpense,
    deleteExpense,
    addCategory,
    renameCategory,
    toggleCategoryActive,
    removeCategory,
    setHasUnsavedChanges,
  } = useFinance();

  const [editingExpId, setEditingExpId] = useState<string | null>(null);
  const [editExpAmount, setEditExpAmount] = useState("");
  const [editExpDesc, setEditExpDesc] = useState("");

  const [tab, setTab] = useState<"manual" | "voice" | "quick" | "categories">("manual");

  // Manual form state
  const [amount, setAmount] = useState("");
  const [categoryName, setCategoryName] = useState("Petrol");
  const [subcategoryName, setSubcategoryName] = useState("");
  const [txDate, setTxDate] = useState(() => todayISO());
  const [description, setDescription] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");
  const [fundId, setFundId] = useState("");

  // Voice entry state
  const [voiceText, setVoiceText] = useState("");
  const [voiceLang, setVoiceLang] = useState<"en-IN" | "hi-IN">("en-IN");
  const [listening, setListening] = useState(false);
  const [voiceMessage, setVoiceMessage] = useState<string | null>(null);
  const [parsedItems, setParsedItems] = useState<ParsedVoiceExpense[]>([]);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  // Category manager state
  const [newCatName, setNewCatName] = useState("");
  const [newCatGroup, setNewCatGroup] = useState<CategoryGroupKey>("fixed_essential");
  const [catNotice, setCatNotice] = useState<string | null>(null);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  useEffect(() => {
    setHasUnsavedChanges(
      Boolean(amount.trim() || voiceText.trim() || parsedItems.length > 0 || editingExpId)
    );
    return () => setHasUnsavedChanges(false);
  }, [amount, voiceText, parsedItems.length, editingExpId, setHasUnsavedChanges]);

  const activeCategories = useMemo(
    () => (workspace ? workspace.categories.filter((c) => c.isActive) : []),
    [workspace]
  );

  if (!workspace) return null;

  const periodExpenses = workspace.expenses.filter((e) =>
    e.transactionDate.startsWith(periodKey)
  );

  function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) return;
    const cat = activeCategories.find(
      (c) => c.name.toLowerCase() === categoryName.toLowerCase()
    );
    recordExpense({
      amount: amt,
      categoryId: cat?.id,
      categoryName: cat?.name ?? categoryName,
      subcategoryName: subcategoryName.trim() || undefined,
      transactionDate: txDate,
      description: description.trim() || categoryName,
      paymentMethod,
      entryMethod: "manual",
      fundId: fundId || undefined,
    });
    setAmount("");
    setDescription("");
    setSubcategoryName("");
  }

  function startListening() {
    setVoiceMessage(null);
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstanceLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstanceLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceMessage(
        "Browser Speech Recognition is unavailable in this browser. Type or paste your phrase below (e.g., 'Spent 100 rupees on milk and 200 rupees on petrol')."
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript ?? "";
      setVoiceText(transcript);
      const parsed = parseVoiceExpenseText(transcript, workspace!.categories, todayISO());
      setParsedItems(parsed);
    };
    rec.onerror = (ev) => {
      setVoiceMessage(`Speech recognition error (${ev.error}). You can still edit/type below.`);
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  function stopListening() {
    recognitionRef.current?.stop();
    setListening(false);
  }

  function handleParseVoiceText() {
    const parsed = parseVoiceExpenseText(voiceText, workspace!.categories, todayISO());
    setParsedItems(parsed);
    if (parsed.length === 0) {
      setVoiceMessage("Could not detect an amount. Try e.g. 'Spent 250 rupees on petrol today'.");
    } else {
      setVoiceMessage(null);
    }
  }

  function confirmParsedVoiceItems() {
    recordExpensesBatch(
      parsedItems
        .filter((item) => item.amount > 0)
        .map((item) => ({
          amount: item.amount,
          categoryId: item.categoryId,
          categoryName: item.categoryName,
          transactionDate: item.transactionDate,
          description: item.description,
          paymentMethod: item.paymentMethod,
          entryMethod: "voice" as const,
        }))
    );
    setParsedItems([]);
    setVoiceText("");
    setVoiceMessage("Confirmed and saved to your expense ledger.");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Expense Management &amp; Categories
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Manual, Voice (EN/HI/Hinglish), or 1-tap Quick Entry — automatically deducts from matching budgets.
          </p>
        </div>

        <div className="flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1">
          {(
            [
              ["manual", "Manual"],
              ["voice", "Voice Entry"],
              ["quick", "Quick Entry"],
              ["categories", "Categories"],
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

      {/* MANUAL ENTRY */}
      {tab === "manual" && (
        <form
          onSubmit={handleManualSubmit}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4"
        >
          <h3 className="font-semibold text-base">Record Expense</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Amount (₹)</label>
              <input
                type="number"
                required
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Category</label>
              <select
                value={categoryName}
                onChange={(e) => setCategoryName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {activeCategories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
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

            <div>
              <label className="block text-xs text-slate-500 mb-1">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="UPI">UPI</option>
                <option value="Cash">Cash</option>
                <option value="Card">Debit / Credit Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-slate-500 mb-1">Description</label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Bike petrol, evening groceries"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-500 mb-1">
                Deduct from Dedicated Fund (Optional)
              </label>
              <select
                value={fundId}
                onChange={(e) => setFundId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                <option value="">Regular Monthly Budget</option>
                {workspace.savingsFunds
                  .filter((f) => f.isActive)
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} (Bal: {formatINR(f.currentBalance)})
                    </option>
                  ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" />
            <span>Save Expense</span>
          </button>
        </form>
      )}

      {/* VOICE ENTRY */}
      {tab === "voice" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-base">
                Voice Expense Entry (Zero Paid AI — Local Rule Parser)
              </h3>
              <p className="text-xs text-slate-500">
                Try saying: &ldquo;Spent 250 rupees on petrol today&rdquo; or &ldquo;Spent 100 rupees on milk and 200 rupees on petrol&rdquo;
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                value={voiceLang}
                onChange={(e) => setVoiceLang(e.target.value as "en-IN" | "hi-IN")}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
              >
                <option value="en-IN">English / Hinglish (en-IN)</option>
                <option value="hi-IN">Hindi (hi-IN)</option>
              </select>
              <button
                type="button"
                onClick={listening ? stopListening : startListening}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-white ${
                  listening ? "bg-red-600 animate-pulse" : "bg-teal-700 hover:bg-teal-800"
                }`}
              >
                {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                <span>{listening ? "Stop Listening" : "Speak Expense"}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={voiceText}
              onChange={(e) => setVoiceText(e.target.value)}
              placeholder="Or type/edit phrase here: Spent 100 rupees on milk and 200 rupees on petrol"
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
            />
            <button
              type="button"
              onClick={handleParseVoiceText}
              className="px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-sm font-semibold"
            >
              Interpret Phrase
            </button>
          </div>

          {voiceMessage && (
            <div className="rounded-xl bg-slate-100 dark:bg-slate-800 px-3.5 py-2.5 text-xs">
              {voiceMessage}
            </div>
          )}

          {/* Confirmation Screen before saving */}
          {parsedItems.length > 0 && (
            <div className="rounded-xl border border-teal-300 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/20 p-4 space-y-3">
              <div className="font-semibold text-sm">
                Confirm Interpreted Expenses ({parsedItems.length})
              </div>
              {parsedItems.map((item, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-center bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800"
                >
                  <input
                    type="number"
                    value={item.amount}
                    onChange={(e) =>
                      setParsedItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, amount: Number(e.target.value) } : x
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm font-semibold"
                  />
                  <select
                    value={item.categoryName}
                    onChange={(e) =>
                      setParsedItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, categoryName: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                  >
                    {activeCategories.map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={item.description}
                    onChange={(e) =>
                      setParsedItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, description: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                  />
                  <input
                    type="date"
                    value={item.transactionDate}
                    onChange={(e) =>
                      setParsedItems((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, transactionDate: e.target.value } : x
                        )
                      )
                    }
                    className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-sm"
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setParsedItems([])}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={confirmParsedVoiceItems}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirm &amp; Save All</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* QUICK ENTRY */}
      {tab === "quick" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-500" />
            <h3 className="font-semibold text-base">1-Tap Frequent Expense Shortcuts</h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {QUICK_SHORTCUTS.map((sc) => (
              <button
                key={sc.label}
                type="button"
                onClick={() =>
                  recordExpense({
                    amount: sc.amount,
                    categoryName: sc.label,
                    transactionDate: todayISO(),
                    description: `Quick entry: ${sc.label}`,
                    paymentMethod: "UPI",
                    entryMethod: "quick",
                  })
                }
                className="rounded-xl border border-slate-200 dark:border-slate-700 hover:border-teal-600 hover:bg-teal-50/50 dark:hover:bg-teal-950/30 p-3.5 text-left transition"
              >
                <div className="text-xs text-slate-500">{sc.label}</div>
                <div className="text-lg font-bold text-slate-900 dark:text-white mt-1">
                  {formatINR(sc.amount)}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* CATEGORY MANAGEMENT */}
      {tab === "categories" && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="font-semibold text-base flex items-center gap-2">
            <Tag className="w-4 h-4 text-teal-600" />
            <span>Editable Category Hierarchy</span>
          </h3>
          <p className="text-xs text-slate-500">
            Historical transactions are always preserved when categories are renamed or disabled.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newCatName.trim()) return;
              addCategory({ name: newCatName, groupKey: newCatGroup });
              setNewCatName("");
            }}
            className="flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="New category name..."
              className="flex-1 min-w-[200px] rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <select
              value={newCatGroup}
              onChange={(e) => setNewCatGroup(e.target.value as CategoryGroupKey)}
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {Object.entries(CATEGORY_GROUP_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.en}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-700 text-white text-sm font-semibold"
            >
              Add Category
            </button>
          </form>

          {catNotice && (
            <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 px-3 py-2 text-xs text-amber-900 dark:text-amber-200">
              {catNotice}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {workspace.categories.map((c) => (
              <div
                key={c.id}
                className={`rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 ${
                  c.isActive
                    ? "border-slate-200 dark:border-slate-800"
                    : "border-slate-200/50 dark:border-slate-800/40 opacity-55"
                }`}
              >
                {editingCatId === c.id ? (
                  <div className="flex items-center gap-1.5 flex-1">
                    <input
                      type="text"
                      value={editingCatName}
                      onChange={(e) => setEditingCatName(e.target.value)}
                      className="flex-1 rounded border border-teal-500 px-2 py-0.5 text-xs bg-white dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        renameCategory(c.id, editingCatName);
                        setEditingCatId(null);
                      }}
                      className="text-xs text-teal-600 font-semibold"
                    >
                      Save
                    </button>
                  </div>
                ) : (
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{c.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {CATEGORY_GROUP_LABELS[c.groupKey]?.en ?? c.groupKey}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    title="Rename"
                    onClick={() => {
                      setEditingCatId(c.id);
                      setEditingCatName(c.name);
                    }}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title={c.isActive ? "Disable" : "Enable"}
                    onClick={() => toggleCategoryActive(c.id)}
                    className="p-1 text-slate-400 hover:text-amber-600"
                  >
                    <Power className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    onClick={() => {
                      const res = removeCategory(c.id);
                      if (!res.ok) setCatNotice(res.reason ?? "Cannot delete.");
                      else setCatNotice(null);
                    }}
                    className="p-1 text-slate-400 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Expense History Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
        <h3 className="font-semibold text-base mb-3">
          Expenses Recorded ({periodExpenses.length})
        </h3>
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              <th className="py-2 pr-4">Date</th>
              <th className="py-2 pr-4">Category</th>
              <th className="py-2 pr-4">Description</th>
              <th className="py-2 pr-4">Method</th>
              <th className="py-2 pr-4">Entry</th>
              <th className="py-2 pr-4 text-right">Amount</th>
              <th className="py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {periodExpenses.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-6 text-center text-slate-500">
                  No expenses recorded for {periodKey} yet.
                </td>
              </tr>
            ) : (
              periodExpenses.map((e) => (
                <tr key={e.id} className="border-b border-slate-100 dark:border-slate-800/60">
                  <td className="py-2.5 pr-4 font-mono text-xs">{e.transactionDate}</td>
                  <td className="py-2.5 pr-4 font-medium">{e.categoryName}</td>
                  <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                    {editingExpId === e.id ? (
                      <input
                        type="text"
                        value={editExpDesc}
                        onChange={(ev) => setEditExpDesc(ev.target.value)}
                        className="w-full rounded border border-teal-500 px-2 py-0.5 text-xs bg-white dark:bg-slate-950"
                      />
                    ) : (
                      e.description
                    )}
                  </td>
                  <td className="py-2.5 pr-4 text-xs">{e.paymentMethod ?? "—"}</td>
                  <td className="py-2.5 pr-4">
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 capitalize">
                      {e.entryMethod}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-right font-semibold text-red-600 dark:text-red-400">
                    {editingExpId === e.id ? (
                      <input
                        type="number"
                        min={1}
                        value={editExpAmount}
                        onChange={(ev) => setEditExpAmount(ev.target.value)}
                        className="w-20 rounded border border-teal-500 px-2 py-0.5 text-xs text-right bg-white dark:bg-slate-950"
                      />
                    ) : (
                      `-${formatINR(e.amount)}`
                    )}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    {editingExpId === e.id ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            const nextAmt = Number(editExpAmount);
                            if (nextAmt > 0) {
                              updateExpense(e.id, {
                                amount: nextAmt,
                                description: editExpDesc.trim() || e.categoryName,
                              });
                            }
                            setEditingExpId(null);
                          }}
                          className="text-xs font-semibold text-teal-700 dark:text-teal-400"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingExpId(null)}
                          className="text-xs text-slate-500"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit expense"
                          onClick={() => {
                            setEditingExpId(e.id);
                            setEditExpAmount(String(e.amount));
                            setEditExpDesc(e.description);
                          }}
                          className="p-1 text-slate-400 hover:text-teal-700"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Delete expense"
                          onClick={() => deleteExpense(e.id)}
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
