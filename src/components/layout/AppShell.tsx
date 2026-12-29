"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  IndianRupee,
  PieChart,
  Receipt,
  Target,
  Bot,
  FileBarChart2,
  Settings,
  ScrollText,
  Bell,
  Moon,
  Sun,
  Languages,
  Zap,
  X,
  Menu,
  HelpCircle,
  Wifi,
  WifiOff,
  AlertTriangle,
  RefreshCw,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { t } from "@/lib/i18n/translations";
import { todayISO } from "@/lib/format/currency";
import { DashboardModule, type NavTab } from "@/components/modules/DashboardModule";
import { IncomeModule } from "@/components/modules/IncomeModule";
import { AllocationModule } from "@/components/modules/AllocationModule";
import { ExpenseModule } from "@/components/modules/ExpenseModule";
import { GoalsAndFundsModule } from "@/components/modules/GoalsAndFundsModule";
import { MoneyAssistantModule } from "@/components/modules/MoneyAssistantModule";
import { ReportsAndLedgerModule } from "@/components/modules/ReportsAndLedgerModule";
import { SettingsModule } from "@/components/modules/SettingsModule";
import { HelpModule } from "@/components/modules/HelpModule";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";

export function AppShell() {
  const {
    workspace,
    periodKey,
    setPeriodKey,
    isDemoSession,
    storageError,
    clearStorageError,
    pwa,
    hasUnsavedChanges,
    updatePreferences,
    markAllNotificationsRead,
    recordExpense,
  } = useFinance();

  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [editingOnboarding, setEditingOnboarding] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickModalOpen, setQuickModalOpen] = useState(false);

  // Quick expense modal fields
  const [qAmount, setQAmount] = useState("");
  const [qCategory, setQCategory] = useState("Petrol");
  const [qDesc, setQDesc] = useState("");

  if (!workspace) return null;

  if (editingOnboarding) {
    return <OnboardingWizard onCancelEdit={() => setEditingOnboarding(false)} />;
  }

  const dict = t(workspace.preferences.language);
  const unreadCount = workspace.notifications.filter((n) => !n.isRead).length;

  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "dashboard", label: dict.nav.dashboard, icon: LayoutDashboard },
    { id: "income", label: dict.nav.income, icon: IndianRupee },
    { id: "allocation", label: dict.nav.allocation, icon: PieChart },
    { id: "expenses", label: dict.nav.expenses, icon: Receipt },
    { id: "goals", label: dict.nav.goalsFunds, icon: Target },
    { id: "assistant", label: dict.nav.assistant, icon: Bot },
    { id: "reports", label: dict.nav.reports, icon: FileBarChart2 },
    { id: "ledger", label: dict.nav.ledger, icon: ScrollText },
    { id: "settings", label: dict.nav.settings, icon: Settings },
    { id: "help", label: dict.nav.help, icon: HelpCircle },
  ];

  function handleQuickSubmit(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(qAmount);
    if (!amt || amt <= 0) return;
    recordExpense({
      amount: amt,
      categoryName: qCategory,
      transactionDate: todayISO(),
      description: qDesc.trim() || `Quick expense: ${qCategory}`,
      paymentMethod: "UPI",
      entryMethod: "quick",
    });
    setQAmount("");
    setQDesc("");
    setQuickModalOpen(false);
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <div className="text-xl font-bold text-teal-700 dark:text-teal-400 tracking-tight">
            {dict.appName}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">{dict.tagline}</div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                  active
                    ? "bg-teal-700 text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setQuickModalOpen(true)}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold py-2.5 text-sm transition"
          >
            <Zap className="w-4 h-4" />
            <span>{dict.dashboard.quickExpense}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-64 bg-white dark:bg-slate-900 h-full p-4 flex flex-col z-10">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="font-bold text-teal-700 dark:text-teal-400">
                {dict.appName}
              </span>
              <button type="button" onClick={() => setMobileMenuOpen(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 pt-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.id
                        ? "bg-teal-700 text-white"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 dark:border-slate-700"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            {isDemoSession && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                {dict.common.demoBadge}
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                pwa.isOnline
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-300"
              }`}
              title={
                pwa.isOnline
                  ? "Online: Local IndexedDB + optional sync/backup available"
                  : "Offline: Working from local IndexedDB"
              }
            >
              {pwa.isOnline ? (
                <Wifi className="w-3 h-3" />
              ) : (
                <WifiOff className="w-3 h-3" />
              )}
              <span>{pwa.isOnline ? "Online" : "Offline"}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setQuickModalOpen(true)}
              className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-semibold"
              title="Quick Expense"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>

            <input
              type="month"
              value={periodKey}
              onChange={(e) => setPeriodKey(e.target.value)}
              aria-label="Select budgeting month"
              className="rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-medium"
            />

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  language: workspace.preferences.language === "en" ? "hi" : "en",
                })
              }
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
              title="Switch English / Hindi"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{workspace.preferences.language === "en" ? "EN" : "हिंदी"}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  theme: workspace.preferences.theme === "dark" ? "light" : "dark",
                })
              }
              className="p-2 rounded-xl border border-slate-300 dark:border-slate-700"
              title="Toggle Light/Dark Mode"
            >
              {workspace.preferences.theme === "dark" ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("help")}
              className={`p-2 rounded-xl border ${
                activeTab === "help"
                  ? "border-teal-600 bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-300"
                  : "border-slate-300 dark:border-slate-700"
              }`}
              title={dict.nav.help}
              aria-label={dict.nav.help}
            >
              <HelpCircle className="w-4 h-4" />
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2 rounded-xl border border-slate-300 dark:border-slate-700"
                title="Activity Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-red-600 text-white text-[10px] flex items-center justify-center font-bold">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold pb-1 border-b border-slate-200 dark:border-slate-800">
                    <span>Notifications</span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-teal-700 dark:text-teal-400 hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-2">
                    {workspace.notifications.length === 0 ? (
                      <div className="text-xs text-slate-500 py-3 text-center">
                        No notifications yet.
                      </div>
                    ) : (
                      workspace.notifications.slice(0, 8).map((n) => (
                        <div
                          key={n.id}
                          className={`rounded-xl p-2.5 text-xs ${
                            n.isRead
                              ? "bg-slate-50 dark:bg-slate-950 opacity-75"
                              : "bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800"
                          }`}
                        >
                          <div className="font-semibold">{n.title}</div>
                          <div className="text-slate-600 dark:text-slate-300 mt-0.5">
                            {n.message}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Active Module Content */}
        <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-8 max-w-7xl w-full mx-auto space-y-4">
          {storageError && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-300 dark:border-red-800 px-4 py-2.5 text-xs text-red-800 dark:text-red-200 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{storageError}</span>
              </div>
              <button type="button" onClick={clearStorageError} className="underline">
                Dismiss
              </button>
            </div>
          )}

          {pwa.updateAvailable && (
            <div className="rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-300 dark:border-teal-800 px-4 py-2.5 text-xs text-teal-900 dark:text-teal-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-4 h-4 shrink-0" />
                <span>
                  New MoneyLive update ready (v{pwa.appVersion}).
                  {hasUnsavedChanges
                    ? " Finish your active form or click Confirm Reload."
                    : " Reload safely without losing data."}
                </span>
              </div>
              <button
                type="button"
                onClick={() => pwa.applyUpdate(hasUnsavedChanges, pwa.pendingSafeReload)}
                className="px-3 py-1 rounded-lg bg-teal-700 text-white font-semibold"
              >
                {pwa.pendingSafeReload ? "Confirm Reload" : "Update App"}
              </button>
            </div>
          )}

          {activeTab === "dashboard" && (
            <DashboardModule
              onNavigate={setActiveTab}
              onOpenQuickExpense={() => setQuickModalOpen(true)}
            />
          )}
          {activeTab === "income" && <IncomeModule />}
          {activeTab === "allocation" && <AllocationModule />}
          {activeTab === "expenses" && <ExpenseModule />}
          {activeTab === "goals" && <GoalsAndFundsModule />}
          {activeTab === "assistant" && <MoneyAssistantModule />}
          {activeTab === "reports" && <ReportsAndLedgerModule defaultView="reports" />}
          {activeTab === "ledger" && <ReportsAndLedgerModule defaultView="ledger" />}
          {activeTab === "settings" && (
            <SettingsModule onEditOnboarding={() => setEditingOnboarding(true)} />
          )}
          {activeTab === "help" && <HelpModule />}
        </main>
      </div>

      {/* Mobile Bottom Quick Nav */}
      <nav className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center justify-around py-1.5 px-2">
        {[
          navItems[0],
          navItems[1],
          navItems[2],
          navItems[3],
          navItems[5],
        ].map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-lg text-[10px] font-medium ${
                active ? "text-teal-700 dark:text-teal-400" : "text-slate-500"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label.split(" ")[0]}</span>
            </button>
          );
        })}
      </nav>

      {/* Quick Expense Modal */}
      {quickModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleQuickSubmit}
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <span>Quick Expense Entry</span>
              </h3>
              <button type="button" onClick={() => setQuickModalOpen(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Amount (₹)</label>
              <input
                type="number"
                required
                min={1}
                autoFocus
                value={qAmount}
                onChange={(e) => setQAmount(e.target.value)}
                placeholder="250"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-base font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-500 mb-1">Category</label>
              <select
                value={qCategory}
                onChange={(e) => setQCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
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

            <div>
              <label className="block text-xs text-slate-500 mb-1">Description (Optional)</label>
              <input
                type="text"
                value={qDesc}
                onChange={(e) => setQDesc(e.target.value)}
                placeholder="e.g., Petrol refill"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold"
              >
                Save Expense
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
