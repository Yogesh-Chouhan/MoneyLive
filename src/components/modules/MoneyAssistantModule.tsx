"use client";

import React, { useMemo, useState } from "react";
import { Bot, Send, Calculator, Lightbulb } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import {
  answerMoneyQuestion,
  SUGGESTED_ASSISTANT_PROMPTS,
  type AssistantResponse,
} from "@/lib/assistant/moneyAssistant";
import {
  checkAffordability,
  generateFinancialInsights,
  type AffordabilityReport,
} from "@/lib/finance/accounting";
import { formatINR } from "@/lib/format/currency";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  response?: AssistantResponse;
}

export function MoneyAssistantModule() {
  const { workspace, periodKey } = useFinance();

  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: "Namaste! I am your offline, zero-cost Money Assistant. I query your real MoneyLive income, budget, expense, bill, and family fund records directly.",
    },
  ]);

  // Affordability Checker state
  const [purchaseAmt, setPurchaseAmt] = useState("3500");
  const [purchaseCat, setPurchaseCat] = useState("Shopping");
  const [affordReport, setAffordReport] = useState<AffordabilityReport | null>(null);

  const insights = useMemo(
    () => (workspace ? generateFinancialInsights(workspace, periodKey) : []),
    [workspace, periodKey]
  );

  if (!workspace) return null;

  function askQuestion(qText: string) {
    if (!qText.trim() || !workspace) return;
    const res = answerMoneyQuestion(qText, workspace, periodKey);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: "user", text: qText },
      {
        id: `a-${Date.now() + 1}`,
        role: "assistant",
        text: res.answer,
        response: res,
      },
    ]);
    setInput("");
  }

  function handleCheckAffordability(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(purchaseAmt);
    if (!amt || amt <= 0 || !workspace) return;
    setAffordReport(checkAffordability(workspace, amt, purchaseCat, periodKey));
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Money Assistant &amp; Financial Intelligence
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Powered by deterministic rule-based calculations &amp; database queries — no paid AI API required.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Chat Interface */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col h-[540px]">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-700 text-white flex items-center justify-center">
              <Bot className="w-4 h-4" />
            </div>
            <div>
              <div className="font-semibold text-sm">Money Assistant</div>
              <div className="text-[11px] text-slate-500">
                100% deterministic • Uses your actual records
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm space-y-2 ${
                    m.role === "user"
                      ? "bg-teal-700 text-white"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  }`}
                >
                  <div>{m.text}</div>
                  {m.response?.dataPoints && m.response.dataPoints.length > 0 && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      {m.response.dataPoints.map((dp) => (
                        <div
                          key={dp.label}
                          className="rounded-lg bg-white/80 dark:bg-slate-900/80 px-2.5 py-1.5 text-xs"
                        >
                          <div className="text-slate-500">{dp.label}</div>
                          <div className="font-semibold">{dp.value}</div>
                        </div>
                      ))}
                    </div>
                  )}
                  {m.response?.limitationNote && (
                    <div className="text-xs text-slate-500 border-t border-slate-300/50 pt-1">
                      {m.response.limitationNote}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Suggested Prompts */}
          <div className="px-4 py-2 border-t border-slate-100 dark:border-slate-800 flex gap-1.5 overflow-x-auto">
            {SUGGESTED_ASSISTANT_PROMPTS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => askQuestion(p)}
                className="shrink-0 text-[11px] px-2.5 py-1 rounded-full border border-slate-300 dark:border-slate-700 hover:border-teal-600"
              >
                {p}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              askQuestion(input);
            }}
            className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about spending, petrol budget, mother's savings, bills..."
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Right Column: Affordability Checker + Insights */}
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleCheckAffordability}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Calculator className="w-4 h-4 text-teal-600" />
              <span>Purchase Affordability Checker</span>
            </h3>
            <p className="text-xs text-slate-500">
              Simulate a purchase before spending to see its impact on budgets and 30-day upcoming bills.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="number"
                min={1}
                required
                value={purchaseAmt}
                onChange={(e) => setPurchaseAmt(e.target.value)}
                placeholder="Amount (₹)"
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
              <select
                value={purchaseCat}
                onChange={(e) => setPurchaseCat(e.target.value)}
                className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {workspace.categories
                  .filter((c) => c.isActive)
                  .map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
              </select>
            </div>
            <button
              type="submit"
              className="w-full rounded-xl bg-slate-900 dark:bg-slate-700 text-white py-2 text-sm font-semibold"
            >
              Check Impact
            </button>

            {affordReport && (
              <div
                className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                  affordReport.verdict === "comfortable"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200"
                    : affordReport.verdict === "tight"
                    ? "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-200"
                    : "bg-red-50 border-red-200 text-red-900 dark:bg-red-950/30 dark:border-red-800 dark:text-red-200"
                }`}
              >
                <div className="font-bold uppercase">Verdict: {affordReport.verdict}</div>
                <div>{affordReport.explanation}</div>
                <div className="pt-1 text-[11px] opacity-85">
                  30-day upcoming bills: {formatINR(affordReport.upcomingCommitmentsNext30Days)} •
                  Discretionary after purchase:{" "}
                  {formatINR(affordReport.netDiscretionaryAfterCommitments)}
                </div>
              </div>
            )}
          </form>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <span>Financial Intelligence Insights</span>
            </h3>
            {insights.length === 0 ? (
              <p className="text-xs text-slate-500">
                Everything looks balanced! Add more transactions to receive trend alerts.
              </p>
            ) : (
              <div className="space-y-2.5">
                {insights.map((ins) => (
                  <div
                    key={ins.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs"
                  >
                    <div className="font-semibold text-sm">{ins.title}</div>
                    <div className="text-slate-600 dark:text-slate-300 mt-0.5">{ins.detail}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
