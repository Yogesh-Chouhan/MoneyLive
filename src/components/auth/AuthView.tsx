"use client";

import React, { useState } from "react";
import { ShieldCheck, Sparkles, Lock, UserPlus, LogIn, PlayCircle, Database } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";

export function AuthView() {
  const { signIn, signUp, enterDemoMode, isSupabaseReady, authError, clearAuthError } =
    useFinance();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    if (mode === "login") {
      await signIn(email, password);
    } else {
      await signUp(email, password, fullName);
    }
    setSubmitting(false);
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Left Hero Panel */}
      <div className="lg:w-1/2 bg-gradient-to-br from-teal-800 via-teal-700 to-emerald-800 text-white p-8 lg:p-14 flex flex-col justify-between">
        <div>
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-medium mb-8">
            <Sparkles className="w-3.5 h-3.5 text-teal-200" />
            <span>Intelligent Personal Money Management</span>
          </div>
          <h1 className="text-3xl lg:text-5xl font-bold tracking-tight mb-4">
            MoneyLive
          </h1>
          <p className="text-xl lg:text-2xl text-teal-100 font-medium mb-6">
            &ldquo;Give Every Rupee a Purpose.&rdquo;
          </p>
          <p className="text-teal-50/90 text-sm lg:text-base max-w-lg leading-relaxed">
            Built for students, teachers, homemakers, salaried professionals, daily-wage workers,
            freelancers, content creators, and business owners. Allocate income intelligently,
            protect emergency &amp; family funds, and avoid end-of-month financial regret.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-10">
          <div className="rounded-xl bg-white/10 border border-white/15 p-4">
            <ShieldCheck className="w-5 h-5 text-teal-200 mb-2" />
            <h3 className="font-semibold text-sm">Strict Accounting Rules</h3>
            <p className="text-xs text-teal-100/80 mt-1">
              Expected vs actual income, business revenue vs profit, and loans kept completely separate.
            </p>
          </div>
          <div className="rounded-xl bg-white/10 border border-white/15 p-4">
            <Lock className="w-5 h-5 text-teal-200 mb-2" />
            <h3 className="font-semibold text-sm">Zero Paid AI Required</h3>
            <p className="text-xs text-teal-100/80 mt-1">
              Free browser voice entry (EN/HI/Hinglish) and deterministic rule-based Money Assistant.
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:w-1/2 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md space-y-6">
          {/* Storage Mode Banner */}
          <div
            className={`rounded-xl border p-3.5 text-xs flex items-start gap-2.5 ${
              isSupabaseReady
                ? "bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/40 dark:border-emerald-800 dark:text-emerald-200"
                : "bg-amber-50 border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-800 dark:text-amber-200"
            }`}
          >
            <Database className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              {isSupabaseReady ? (
                <span>
                  <strong>Supabase PostgreSQL + RLS Connected:</strong> Accounts and transactions
                  persist securely in your Supabase database.
                </span>
              ) : (
                <span>
                  <strong>Offline-First IndexedDB Active:</strong> All accounts and financial records
                  persist permanently on this device in IndexedDB and work offline. Optional Google Drive
                  backup is available inside Settings.
                </span>
              )}
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm p-6 sm:p-8">
            <div className="flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 mb-6">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  clearAuthError();
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                  mode === "login"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  clearAuthError();
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-lg transition ${
                  mode === "register"
                    ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm"
                    : "text-slate-600 dark:text-slate-400"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "register" && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g., Ramesh Sharma"
                    className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Password (min 6 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              {authError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition"
              >
                {mode === "login" ? (
                  <>
                    <LogIn className="w-4 h-4" />
                    <span>{submitting ? "Signing in..." : "Sign In"}</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4" />
                    <span>{submitting ? "Creating account..." : "Register & Start Onboarding"}</span>
                  </>
                )}
              </button>
            </form>

            {/* Clearly Identified Demo Environment */}
            <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Explore Demo Environment (Realistic Sample Data)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => enterDemoMode("teacher_business")}
                  className="flex items-center justify-center gap-2 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/30 hover:bg-teal-100 dark:hover:bg-teal-900/40 text-teal-900 dark:text-teal-200 px-3 py-2.5 text-xs font-medium transition"
                >
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Teacher + Coaching Owner</span>
                </button>
                <button
                  type="button"
                  onClick={() => enterDemoMode("student_creator")}
                  className="flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 px-3 py-2.5 text-xs font-medium transition"
                >
                  <PlayCircle className="w-4 h-4 shrink-0" />
                  <span>Student + Creator</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
