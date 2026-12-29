"use client";

import React from "react";
import { useFinance } from "@/context/FinanceContext";
import { AuthView } from "@/components/auth/AuthView";
import { OnboardingWizard } from "@/components/onboarding/OnboardingWizard";
import { AppShell } from "@/components/layout/AppShell";

export default function HomePage() {
  const { isLoading, workspace } = useFinance();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-full border-4 border-teal-600 border-t-transparent animate-spin mx-auto" />
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Loading your MoneyLive financial workspace...
          </p>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return <AuthView />;
  }

  if (!workspace.profile.onboardingCompleted) {
    return <OnboardingWizard />;
  }

  return <AppShell />;
}
