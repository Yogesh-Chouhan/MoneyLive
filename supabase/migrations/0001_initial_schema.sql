-- MoneyLive: Intelligent Personal Money Management App
-- Initial PostgreSQL Schema + Row Level Security (RLS)
-- Compatible with Supabase PostgreSQL 15+

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- Helper Trigger: Auto-update updated_at
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  display_name TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'INR',
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  onboarding_step INTEGER NOT NULL DEFAULT 1,
  onboarding_draft JSONB NOT NULL DEFAULT '{}'::jsonb,
  business_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 2. USER ROLES (Multiple occupations per user)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role_key TEXT NOT NULL CHECK (
    role_key IN (
      'student',
      'teacher',
      'homemaker',
      'business_owner',
      'salaried',
      'daily_wage',
      'freelancer',
      'content_creator',
      'farmer',
      'retired',
      'other'
    )
  ),
  custom_label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, role_key)
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id);

-- ============================================================================
-- 3. USER PREFERENCES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'hi')),
  theme TEXT NOT NULL DEFAULT 'light' CHECK (theme IN ('light', 'dark', 'system')),
  budgeting_method TEXT NOT NULL DEFAULT 'mixed' CHECK (budgeting_method IN ('percentage', 'fixed', 'mixed')),
  budgeting_period TEXT NOT NULL DEFAULT 'monthly' CHECK (budgeting_period IN ('monthly', 'weekly', 'custom')),
  carry_forward_unused BOOLEAN NOT NULL DEFAULT TRUE,
  remind_expenses BOOLEAN NOT NULL DEFAULT TRUE,
  remind_bills BOOLEAN NOT NULL DEFAULT TRUE,
  remind_birthdays BOOLEAN NOT NULL DEFAULT TRUE,
  remind_goals BOOLEAN NOT NULL DEFAULT TRUE,
  remind_monthly_report BOOLEAN NOT NULL DEFAULT TRUE,
  alert_overspending BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_user_preferences_updated_at
  BEFORE UPDATE ON public.user_preferences
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 4. INCOME SOURCES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.income_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  role_key TEXT,
  expected_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (expected_amount >= 0),
  income_type TEXT NOT NULL DEFAULT 'fixed' CHECK (income_type IN ('fixed', 'variable', 'irregular', 'one_time')),
  frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly', 'custom')),
  expected_payment_day INTEGER CHECK (expected_payment_day BETWEEN 1 AND 31),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_business_revenue BOOLEAN NOT NULL DEFAULT FALSE,
  profit_margin_percent NUMERIC(5, 2) CHECK (profit_margin_percent IS NULL OR (profit_margin_percent >= 0 AND profit_margin_percent <= 100)),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_income_sources_user_id ON public.income_sources(user_id);

CREATE TRIGGER trg_income_sources_updated_at
  BEFORE UPDATE ON public.income_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 5. INCOME TRANSACTIONS
-- Note: Expected vs Actual income and Business Revenue vs Profit are separate.
--       Loans/borrowed funds have is_loan_or_transfer = TRUE and are never earned income.
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.income_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_id UUID REFERENCES public.income_sources(id) ON DELETE SET NULL,
  source_name TEXT NOT NULL,
  gross_amount NUMERIC(14, 2) NOT NULL CHECK (gross_amount >= 0),
  business_expenses NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (business_expenses >= 0),
  net_personal_income NUMERIC(14, 2) GENERATED ALWAYS AS (GREATEST(gross_amount - business_expenses, 0)) STORED,
  expected_date DATE,
  actual_receipt_date DATE,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('expected', 'received')),
  is_loan_or_transfer BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_income_tx_user_date ON public.income_transactions(user_id, actual_receipt_date DESC);

-- ============================================================================
-- 6. EXPENSE CATEGORIES (Hierarchical, editable, soft-disableable)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expense_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  name_hi TEXT,
  group_key TEXT NOT NULL DEFAULT 'custom' CHECK (
    group_key IN (
      'fixed_essential',
      'family_occasions',
      'emergency_fund',
      'planned_expense',
      'savings_loved_ones',
      'personal_lifestyle',
      'financial_goals',
      'debt_management',
      'custom'
    )
  ),
  icon TEXT NOT NULL DEFAULT 'wallet',
  color TEXT NOT NULL DEFAULT '#0f766e',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_user_id ON public.expense_categories(user_id);

-- ============================================================================
-- 7. BUDGET ALLOCATIONS (Percentage, Fixed, or Mixed per period)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.budget_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  period_key TEXT NOT NULL, -- e.g. '2026-12' or '2026-W52'
  allocation_type TEXT NOT NULL DEFAULT 'fixed' CHECK (allocation_type IN ('percentage', 'fixed')),
  percentage_value NUMERIC(6, 2) NOT NULL DEFAULT 0 CHECK (percentage_value >= 0 AND percentage_value <= 100),
  fixed_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (fixed_amount >= 0),
  computed_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (computed_amount >= 0),
  carry_forward_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_budget_allocations_user_period ON public.budget_allocations(user_id, period_key);

CREATE TRIGGER trg_budget_allocations_updated_at
  BEFORE UPDATE ON public.budget_allocations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 8. FAMILY MEMBERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.family_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  relationship TEXT NOT NULL CHECK (
    relationship IN ('father', 'mother', 'brother', 'sister', 'spouse', 'son', 'daughter', 'other')
  ),
  birthday DATE,
  anniversary DATE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_family_members_user_id ON public.family_members(user_id);

-- ============================================================================
-- 9. SAVINGS FUNDS (Emergency, Planned Expense, Birthday/Occasion, Loved Ones)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.savings_funds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  fund_kind TEXT NOT NULL CHECK (
    fund_kind IN ('emergency', 'planned_expense', 'birthday_occasion', 'loved_ones')
  ),
  family_member_id UUID REFERENCES public.family_members(id) ON DELETE SET NULL,
  target_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (target_amount >= 0),
  current_balance NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  monthly_contribution NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_contribution >= 0),
  target_date DATE,
  occasion_date DATE,
  reminder_days_before INTEGER NOT NULL DEFAULT 14,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_savings_funds_user_id ON public.savings_funds(user_id);

CREATE TRIGGER trg_savings_funds_updated_at
  BEFORE UPDATE ON public.savings_funds
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 10. FINANCIAL GOALS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.financial_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  goal_type TEXT NOT NULL DEFAULT 'custom',
  family_member_id UUID REFERENCES public.family_members(id) ON DELETE SET NULL,
  target_amount NUMERIC(14, 2) NOT NULL CHECK (target_amount >= 0),
  current_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date DATE,
  monthly_recommended NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (monthly_recommended >= 0),
  reminder_days_before INTEGER NOT NULL DEFAULT 14,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_financial_goals_user_id ON public.financial_goals(user_id);

CREATE TRIGGER trg_financial_goals_updated_at
  BEFORE UPDATE ON public.financial_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 11. EXPENSE TRANSACTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.expense_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  subcategory_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  subcategory_name TEXT,
  allocation_id UUID REFERENCES public.budget_allocations(id) ON DELETE SET NULL,
  fund_id UUID REFERENCES public.savings_funds(id) ON DELETE SET NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  description TEXT NOT NULL DEFAULT '',
  payment_method TEXT,
  transaction_type TEXT NOT NULL DEFAULT 'expense' CHECK (transaction_type IN ('expense', 'debt_payment', 'fund_expense')),
  entry_method TEXT NOT NULL DEFAULT 'manual' CHECK (entry_method IN ('manual', 'voice', 'quick')),
  is_corrected BOOLEAN NOT NULL DEFAULT FALSE,
  corrected_from_id UUID REFERENCES public.expense_transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_expense_tx_user_date ON public.expense_transactions(user_id, transaction_date DESC);

-- ============================================================================
-- 12. FUND TRANSACTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.fund_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fund_id UUID NOT NULL REFERENCES public.savings_funds(id) ON DELETE CASCADE,
  transaction_kind TEXT NOT NULL CHECK (transaction_kind IN ('contribution', 'withdrawal', 'occasion_expense')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  reason TEXT NOT NULL,
  transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
  linked_expense_id UUID REFERENCES public.expense_transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_fund_tx_user_fund ON public.fund_transactions(user_id, fund_id);

-- ============================================================================
-- 13. RECURRING COMMITMENTS (Upcoming Bills & Responsibilities)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.recurring_commitments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category_id UUID REFERENCES public.expense_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL,
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  frequency TEXT NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('daily', 'weekly', 'monthly', 'yearly', 'custom')),
  due_day INTEGER CHECK (due_day BETWEEN 1 AND 31),
  next_due_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  auto_remind BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_recurring_commitments_user ON public.recurring_commitments(user_id);

-- ============================================================================
-- 14. LIABILITIES (Personal & Business Loans kept separate)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.liabilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  liability_type TEXT NOT NULL CHECK (
    liability_type IN ('personal_loan', 'home_loan', 'vehicle_loan', 'credit_card', 'business_loan', 'other')
  ),
  is_business_liability BOOLEAN NOT NULL DEFAULT FALSE,
  principal_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (principal_amount >= 0),
  outstanding_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (outstanding_amount >= 0),
  emi_amount NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (emi_amount >= 0),
  interest_rate NUMERIC(5, 2),
  payment_day INTEGER CHECK (payment_day BETWEEN 1 AND 31),
  next_due_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_liabilities_user ON public.liabilities(user_id);

CREATE TRIGGER trg_liabilities_updated_at
  BEFORE UPDATE ON public.liabilities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- 15. REMINDERS & NOTIFICATIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reminders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reminder_type TEXT NOT NULL CHECK (
    reminder_type IN ('expense', 'bill', 'birthday', 'anniversary', 'savings_goal', 'monthly_report', 'overspending')
  ),
  title TEXT NOT NULL,
  due_date DATE,
  days_before INTEGER NOT NULL DEFAULT 7,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reminders_user ON public.reminders(user_id);

CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notification_type TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  reference_type TEXT,
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read, created_at DESC);

-- ============================================================================
-- 16. COMPLETE FINANCIAL ACTIVITY LEDGER (Audit Trail)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (
    entry_type IN (
      'income_received',
      'expense_recorded',
      'allocation_reserved',
      'fund_contribution',
      'fund_withdrawal',
      'loan_received',
      'budget_reallocation',
      'correction'
    )
  ),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  signed_impact NUMERIC(14, 2) NOT NULL DEFAULT 0,
  category_name TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL,
  reason TEXT NOT NULL,
  previous_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  updated_balance NUMERIC(14, 2) NOT NULL DEFAULT 0,
  reference_type TEXT,
  reference_id UUID,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ledger_user_occurred ON public.ledger_entries(user_id, occurred_at DESC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) - Strict user isolation on every table
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.income_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budget_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_funds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expense_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fund_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recurring_commitments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.liabilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

-- Profiles policies (id = auth.uid())
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "profiles_delete_own" ON public.profiles FOR DELETE USING (auth.uid() = id);

-- Standard user_id policies across all other tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'user_roles',
    'user_preferences',
    'income_sources',
    'income_transactions',
    'expense_categories',
    'budget_allocations',
    'family_members',
    'savings_funds',
    'financial_goals',
    'expense_transactions',
    'fund_transactions',
    'recurring_commitments',
    'liabilities',
    'reminders',
    'notifications',
    'ledger_entries'
  ] LOOP
    EXECUTE format('CREATE POLICY "%s_select_own" ON public.%I FOR SELECT USING (auth.uid() = user_id);', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_insert_own" ON public.%I FOR INSERT WITH CHECK (auth.uid() = user_id);', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_update_own" ON public.%I FOR UPDATE USING (auth.uid() = user_id);', tbl, tbl);
    EXECUTE format('CREATE POLICY "%s_delete_own" ON public.%I FOR DELETE USING (auth.uid() = user_id);', tbl, tbl);
  END LOOP;
END $$;

-- ============================================================================
-- AUTO-CREATE PROFILE & PREFERENCES ON SIGNUP
-- ============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, display_name)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(COALESCE(NEW.email, 'User'), '@', 1))
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
