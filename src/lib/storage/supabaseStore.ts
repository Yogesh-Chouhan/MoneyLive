import type { SupabaseClient } from "@supabase/supabase-js";
import { buildDefaultCategoriesForUser } from "@/lib/finance/categories";
import { createEmptyOnboardingDraft } from "@/lib/onboarding/catalog";
import type { UserWorkspaceData } from "@/types/finance";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function mapUuidFactory() {
  const map = new Map<string, string>();
  return (id?: string): string => {
    if (id && UUID_REGEX.test(id)) return id;
    if (id && map.has(id)) return map.get(id)!;
    const generated =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
            const r = (Math.random() * 16) | 0;
            const v = c === "x" ? r : (r & 0x3) | 0x8;
            return v.toString(16);
          });
    if (id) map.set(id, generated);
    return generated;
  };
}

export async function loadWorkspaceFromSupabase(
  supabase: SupabaseClient,
  userId: string,
  email: string
): Promise<UserWorkspaceData> {
  const [
    profileRes,
    rolesRes,
    prefsRes,
    sourcesRes,
    incomeTxRes,
    categoriesRes,
    allocRes,
    expenseRes,
    familyRes,
    fundsRes,
    fundTxRes,
    goalsRes,
    commitmentsRes,
    liabilitiesRes,
    notifRes,
    ledgerRes,
  ] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
    supabase.from("user_roles").select("*").eq("user_id", userId),
    supabase.from("user_preferences").select("*").eq("user_id", userId).maybeSingle(),
    supabase.from("income_sources").select("*").eq("user_id", userId).order("created_at"),
    supabase.from("income_transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("expense_categories").select("*").eq("user_id", userId).order("sort_order"),
    supabase.from("budget_allocations").select("*").eq("user_id", userId),
    supabase.from("expense_transactions").select("*").eq("user_id", userId).order("transaction_date", { ascending: false }),
    supabase.from("family_members").select("*").eq("user_id", userId),
    supabase.from("savings_funds").select("*").eq("user_id", userId),
    supabase.from("fund_transactions").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("financial_goals").select("*").eq("user_id", userId),
    supabase.from("recurring_commitments").select("*").eq("user_id", userId),
    supabase.from("liabilities").select("*").eq("user_id", userId),
    supabase.from("notifications").select("*").eq("user_id", userId).order("created_at", { ascending: false }),
    supabase.from("ledger_entries").select("*").eq("user_id", userId).order("occurred_at", { ascending: false }),
  ]);

  const p = profileRes.data;
  const pr = prefsRes.data;
  const now = new Date().toISOString();

  const categories =
    categoriesRes.data && categoriesRes.data.length > 0
      ? categoriesRes.data.map((c) => ({
          id: c.id,
          userId: c.user_id,
          parentId: c.parent_id ?? undefined,
          name: c.name,
          nameHi: c.name_hi ?? undefined,
          groupKey: c.group_key,
          icon: c.icon,
          color: c.color,
          isSystem: c.is_system,
          isActive: c.is_active,
          sortOrder: c.sort_order,
        }))
      : buildDefaultCategoriesForUser(userId);

  return {
    profile: {
      id: userId,
      email,
      fullName: p?.full_name ?? email.split("@")[0],
      displayName: p?.display_name ?? email.split("@")[0],
      currency: "INR",
      onboardingCompleted: Boolean(p?.onboarding_completed),
      onboardingStep: p?.onboarding_step ?? 1,
      onboardingDraft:
        p?.onboarding_draft && Object.keys(p.onboarding_draft).length > 0
          ? p.onboarding_draft
          : createEmptyOnboardingDraft(),
      businessModeEnabled: Boolean(p?.business_mode_enabled),
      createdAt: p?.created_at ?? now,
      updatedAt: p?.updated_at ?? now,
    },
    roles: (rolesRes.data ?? []).map((r) => r.role_key),
    preferences: {
      language: pr?.language ?? "en",
      theme: pr?.theme ?? "light",
      budgetingMethod: pr?.budgeting_method ?? "mixed",
      budgetingPeriod: pr?.budgeting_period ?? "monthly",
      carryForwardUnused: pr?.carry_forward_unused ?? true,
      remindExpenses: pr?.remind_expenses ?? true,
      remindBills: pr?.remind_bills ?? true,
      remindBirthdays: pr?.remind_birthdays ?? true,
      remindGoals: pr?.remind_goals ?? true,
      remindMonthlyReport: pr?.remind_monthly_report ?? true,
      alertOverspending: pr?.alert_overspending ?? true,
    },
    incomeSources: (sourcesRes.data ?? []).map((s) => ({
      id: s.id,
      userId: s.user_id,
      name: s.name,
      roleKey: s.role_key ?? undefined,
      expectedAmount: Number(s.expected_amount),
      incomeType: s.income_type,
      frequency: s.frequency,
      expectedPaymentDay: s.expected_payment_day ?? undefined,
      isActive: s.is_active,
      isBusinessRevenue: s.is_business_revenue,
      profitMarginPercent: s.profit_margin_percent ?? undefined,
      notes: s.notes ?? undefined,
      createdAt: s.created_at,
    })),
    incomeTransactions: (incomeTxRes.data ?? []).map((tx) => ({
      id: tx.id,
      userId: tx.user_id,
      sourceId: tx.source_id ?? undefined,
      sourceName: tx.source_name,
      grossAmount: Number(tx.gross_amount),
      businessExpenses: Number(tx.business_expenses),
      netPersonalIncome: Number(tx.net_personal_income ?? tx.gross_amount - tx.business_expenses),
      expectedDate: tx.expected_date ?? undefined,
      actualReceiptDate: tx.actual_receipt_date ?? undefined,
      status: tx.status,
      isLoanOrTransfer: Boolean(tx.is_loan_or_transfer),
      notes: tx.notes ?? undefined,
      createdAt: tx.created_at,
    })),
    categories,
    allocations: (allocRes.data ?? []).map((a) => ({
      id: a.id,
      userId: a.user_id,
      categoryId: a.category_id ?? undefined,
      categoryName: a.category_name,
      periodKey: a.period_key,
      allocationType: a.allocation_type,
      percentageValue: Number(a.percentage_value),
      fixedAmount: Number(a.fixed_amount),
      computedAmount: Number(a.computed_amount),
      carryForwardAmount: Number(a.carry_forward_amount),
      notes: a.notes ?? undefined,
    })),
    expenses: (expenseRes.data ?? []).map((e) => ({
      id: e.id,
      userId: e.user_id,
      categoryId: e.category_id ?? undefined,
      subcategoryId: e.subcategory_id ?? undefined,
      categoryName: e.category_name,
      subcategoryName: e.subcategory_name ?? undefined,
      allocationId: e.allocation_id ?? undefined,
      fundId: e.fund_id ?? undefined,
      amount: Number(e.amount),
      transactionDate: e.transaction_date,
      description: e.description,
      paymentMethod: e.payment_method ?? undefined,
      transactionType: e.transaction_type,
      entryMethod: e.entry_method,
      isCorrected: e.is_corrected,
      correctedFromId: e.corrected_from_id ?? undefined,
      createdAt: e.created_at,
    })),
    familyMembers: (familyRes.data ?? []).map((m) => ({
      id: m.id,
      userId: m.user_id,
      name: m.name,
      relationship: m.relationship,
      birthday: m.birthday ?? undefined,
      anniversary: m.anniversary ?? undefined,
      notes: m.notes ?? undefined,
    })),
    savingsFunds: (fundsRes.data ?? []).map((f) => ({
      id: f.id,
      userId: f.user_id,
      name: f.name,
      fundKind: f.fund_kind,
      familyMemberId: f.family_member_id ?? undefined,
      targetAmount: Number(f.target_amount),
      currentBalance: Number(f.current_balance),
      monthlyContribution: Number(f.monthly_contribution),
      targetDate: f.target_date ?? undefined,
      occasionDate: f.occasion_date ?? undefined,
      reminderDaysBefore: f.reminder_days_before,
      isActive: f.is_active,
    })),
    fundTransactions: (fundTxRes.data ?? []).map((ft) => ({
      id: ft.id,
      userId: ft.user_id,
      fundId: ft.fund_id,
      transactionKind: ft.transaction_kind,
      amount: Number(ft.amount),
      reason: ft.reason,
      transactionDate: ft.transaction_date,
      linkedExpenseId: ft.linked_expense_id ?? undefined,
      createdAt: ft.created_at,
    })),
    goals: (goalsRes.data ?? []).map((g) => ({
      id: g.id,
      userId: g.user_id,
      title: g.title,
      goalType: g.goal_type,
      familyMemberId: g.family_member_id ?? undefined,
      targetAmount: Number(g.target_amount),
      currentAmount: Number(g.current_amount),
      targetDate: g.target_date ?? undefined,
      monthlyRecommended: Number(g.monthly_recommended),
      reminderDaysBefore: g.reminder_days_before,
      isActive: g.is_active,
    })),
    commitments: (commitmentsRes.data ?? []).map((c) => ({
      id: c.id,
      userId: c.user_id,
      title: c.title,
      categoryId: c.category_id ?? undefined,
      categoryName: c.category_name,
      amount: Number(c.amount),
      frequency: c.frequency,
      dueDay: c.due_day ?? undefined,
      nextDueDate: c.next_due_date ?? undefined,
      isActive: c.is_active,
      autoRemind: c.auto_remind,
    })),
    liabilities: (liabilitiesRes.data ?? []).map((l) => ({
      id: l.id,
      userId: l.user_id,
      name: l.name,
      liabilityType: l.liability_type,
      isBusinessLiability: l.is_business_liability,
      principalAmount: Number(l.principal_amount),
      outstandingAmount: Number(l.outstanding_amount),
      emiAmount: Number(l.emi_amount),
      interestRate: l.interest_rate ? Number(l.interest_rate) : undefined,
      paymentDay: l.payment_day ?? undefined,
      nextDueDate: l.next_due_date ?? undefined,
      isActive: l.is_active,
    })),
    notifications: (notifRes.data ?? []).map((n) => ({
      id: n.id,
      userId: n.user_id,
      notificationType: n.notification_type,
      title: n.title,
      message: n.message,
      isRead: n.is_read,
      referenceType: n.reference_type ?? undefined,
      referenceId: n.reference_id ?? undefined,
      createdAt: n.created_at,
    })),
    ledger: (ledgerRes.data ?? []).map((l) => ({
      id: l.id,
      userId: l.user_id,
      entryType: l.entry_type,
      amount: Number(l.amount),
      signedImpact: Number(l.signed_impact),
      categoryName: l.category_name,
      description: l.description,
      reason: l.reason,
      previousBalance: Number(l.previous_balance),
      updatedBalance: Number(l.updated_balance),
      referenceType: l.reference_type ?? undefined,
      referenceId: l.reference_id ?? undefined,
      occurredAt: l.occurred_at,
    })),
  };
}

export async function syncWorkspaceToSupabase(
  supabase: SupabaseClient,
  ws: UserWorkspaceData
): Promise<void> {
  const userId = ws.profile.id;
  const toUuid = mapUuidFactory();

  await supabase.from("profiles").upsert({
    id: userId,
    full_name: ws.profile.fullName,
    display_name: ws.profile.displayName,
    currency: ws.profile.currency,
    onboarding_completed: ws.profile.onboardingCompleted,
    onboarding_step: ws.profile.onboardingStep,
    onboarding_draft: ws.profile.onboardingDraft,
    business_mode_enabled: ws.profile.businessModeEnabled,
  });

  await supabase.from("user_preferences").upsert(
    {
      user_id: userId,
      language: ws.preferences.language,
      theme: ws.preferences.theme,
      budgeting_method: ws.preferences.budgetingMethod,
      budgeting_period: ws.preferences.budgetingPeriod,
      carry_forward_unused: ws.preferences.carryForwardUnused,
      remind_expenses: ws.preferences.remindExpenses,
      remind_bills: ws.preferences.remindBills,
      remind_birthdays: ws.preferences.remindBirthdays,
      remind_goals: ws.preferences.remindGoals,
      remind_monthly_report: ws.preferences.remindMonthlyReport,
      alert_overspending: ws.preferences.alertOverspending,
    },
    { onConflict: "user_id" }
  );

  await supabase.from("user_roles").delete().eq("user_id", userId);
  if (ws.roles.length > 0) {
    await supabase
      .from("user_roles")
      .insert(ws.roles.map((r) => ({ user_id: userId, role_key: r })));
  }

  if (ws.categories.length > 0) {
    // Upsert parents first, then children
    const parents = ws.categories.filter((c) => !c.parentId);
    const children = ws.categories.filter((c) => Boolean(c.parentId));
    for (const batch of [parents, children]) {
      if (batch.length === 0) continue;
      await supabase.from("expense_categories").upsert(
        batch.map((c) => ({
          id: toUuid(c.id),
          user_id: userId,
          parent_id: c.parentId ? toUuid(c.parentId) : null,
          name: c.name,
          name_hi: c.nameHi ?? null,
          group_key: c.groupKey,
          icon: c.icon,
          color: c.color,
          is_system: c.isSystem,
          is_active: c.isActive,
          sort_order: c.sortOrder,
        }))
      );
    }
  }

  if (ws.incomeSources.length > 0) {
    await supabase.from("income_sources").upsert(
      ws.incomeSources.map((s) => ({
        id: toUuid(s.id),
        user_id: userId,
        name: s.name,
        role_key: s.roleKey ?? null,
        expected_amount: s.expectedAmount,
        income_type: s.incomeType,
        frequency: s.frequency,
        expected_payment_day: s.expectedPaymentDay ?? null,
        is_active: s.isActive,
        is_business_revenue: s.isBusinessRevenue,
        profit_margin_percent: s.profitMarginPercent ?? null,
        notes: s.notes ?? null,
      }))
    );
  }

  if (ws.incomeTransactions.length > 0) {
    await supabase.from("income_transactions").upsert(
      ws.incomeTransactions.map((tx) => ({
        id: toUuid(tx.id),
        user_id: userId,
        source_id: tx.sourceId ? toUuid(tx.sourceId) : null,
        source_name: tx.sourceName,
        gross_amount: tx.grossAmount,
        business_expenses: tx.businessExpenses,
        expected_date: tx.expectedDate ?? null,
        actual_receipt_date: tx.actualReceiptDate ?? null,
        status: tx.status,
        is_loan_or_transfer: tx.isLoanOrTransfer,
        notes: tx.notes ?? null,
      }))
    );
  }

  if (ws.allocations.length > 0) {
    await supabase.from("budget_allocations").upsert(
      ws.allocations.map((a) => ({
        id: toUuid(a.id),
        user_id: userId,
        category_id: a.categoryId ? toUuid(a.categoryId) : null,
        category_name: a.categoryName,
        period_key: a.periodKey,
        allocation_type: a.allocationType,
        percentage_value: a.percentageValue,
        fixed_amount: a.fixedAmount,
        computed_amount: a.computedAmount,
        carry_forward_amount: a.carryForwardAmount,
        notes: a.notes ?? null,
      }))
    );
  }

  if (ws.familyMembers.length > 0) {
    await supabase.from("family_members").upsert(
      ws.familyMembers.map((m) => ({
        id: toUuid(m.id),
        user_id: userId,
        name: m.name,
        relationship: m.relationship,
        birthday: m.birthday ?? null,
        anniversary: m.anniversary ?? null,
        notes: m.notes ?? null,
      }))
    );
  }

  if (ws.savingsFunds.length > 0) {
    await supabase.from("savings_funds").upsert(
      ws.savingsFunds.map((f) => ({
        id: toUuid(f.id),
        user_id: userId,
        name: f.name,
        fund_kind: f.fundKind,
        family_member_id: f.familyMemberId ? toUuid(f.familyMemberId) : null,
        target_amount: f.targetAmount,
        current_balance: f.currentBalance,
        monthly_contribution: f.monthlyContribution,
        target_date: f.targetDate ?? null,
        occasion_date: f.occasionDate ?? null,
        reminder_days_before: f.reminderDaysBefore,
        is_active: f.isActive,
      }))
    );
  }

  if (ws.expenses.length > 0) {
    await supabase.from("expense_transactions").upsert(
      ws.expenses.map((e) => ({
        id: toUuid(e.id),
        user_id: userId,
        category_id: e.categoryId ? toUuid(e.categoryId) : null,
        subcategory_id: e.subcategoryId ? toUuid(e.subcategoryId) : null,
        category_name: e.categoryName,
        subcategory_name: e.subcategoryName ?? null,
        allocation_id: e.allocationId ? toUuid(e.allocationId) : null,
        fund_id: e.fundId ? toUuid(e.fundId) : null,
        amount: e.amount,
        transaction_date: e.transactionDate,
        description: e.description,
        payment_method: e.paymentMethod ?? null,
        transaction_type: e.transactionType,
        entry_method: e.entryMethod,
        is_corrected: e.isCorrected,
        corrected_from_id: e.correctedFromId ? toUuid(e.correctedFromId) : null,
      }))
    );
  }

  if (ws.fundTransactions.length > 0) {
    await supabase.from("fund_transactions").upsert(
      ws.fundTransactions.map((ft) => ({
        id: toUuid(ft.id),
        user_id: userId,
        fund_id: toUuid(ft.fundId),
        transaction_kind: ft.transactionKind,
        amount: ft.amount,
        reason: ft.reason,
        transaction_date: ft.transactionDate,
        linked_expense_id: ft.linkedExpenseId ? toUuid(ft.linkedExpenseId) : null,
      }))
    );
  }

  if (ws.goals.length > 0) {
    await supabase.from("financial_goals").upsert(
      ws.goals.map((g) => ({
        id: toUuid(g.id),
        user_id: userId,
        title: g.title,
        goal_type: g.goalType,
        family_member_id: g.familyMemberId ? toUuid(g.familyMemberId) : null,
        target_amount: g.targetAmount,
        current_amount: g.currentAmount,
        target_date: g.targetDate ?? null,
        monthly_recommended: g.monthlyRecommended,
        reminder_days_before: g.reminderDaysBefore,
        is_active: g.isActive,
      }))
    );
  }

  if (ws.commitments.length > 0) {
    await supabase.from("recurring_commitments").upsert(
      ws.commitments.map((c) => ({
        id: toUuid(c.id),
        user_id: userId,
        title: c.title,
        category_id: c.categoryId ? toUuid(c.categoryId) : null,
        category_name: c.categoryName,
        amount: c.amount,
        frequency: c.frequency,
        due_day: c.dueDay ?? null,
        next_due_date: c.nextDueDate ?? null,
        is_active: c.isActive,
        auto_remind: c.autoRemind,
      }))
    );
  }

  if (ws.liabilities.length > 0) {
    await supabase.from("liabilities").upsert(
      ws.liabilities.map((l) => ({
        id: toUuid(l.id),
        user_id: userId,
        name: l.name,
        liability_type: l.liabilityType,
        is_business_liability: l.isBusinessLiability,
        principal_amount: l.principalAmount,
        outstanding_amount: l.outstandingAmount,
        emi_amount: l.emiAmount,
        interest_rate: l.interestRate ?? null,
        payment_day: l.paymentDay ?? null,
        next_due_date: l.nextDueDate ?? null,
        is_active: l.isActive,
      }))
    );
  }

  if (ws.notifications.length > 0) {
    await supabase.from("notifications").upsert(
      ws.notifications.map((n) => ({
        id: toUuid(n.id),
        user_id: userId,
        notification_type: n.notificationType,
        title: n.title,
        message: n.message,
        is_read: n.isRead,
        reference_type: n.referenceType ?? null,
        reference_id: n.referenceId ? toUuid(n.referenceId) : null,
      }))
    );
  }

  if (ws.ledger.length > 0) {
    await supabase.from("ledger_entries").upsert(
      ws.ledger.map((l) => ({
        id: toUuid(l.id),
        user_id: userId,
        entry_type: l.entryType,
        amount: l.amount,
        signed_impact: l.signedImpact,
        category_name: l.categoryName,
        description: l.description,
        reason: l.reason,
        previous_balance: l.previousBalance,
        updated_balance: l.updatedBalance,
        reference_type: l.referenceType ?? null,
        reference_id: l.referenceId ? toUuid(l.referenceId) : null,
        occurred_at: l.occurredAt,
      }))
    );
  }
}
