-- MoneyLive Development Seed Script
-- NOTE: In Supabase, auth.users rows are created via Supabase Auth signup or Dashboard.
-- Run this optional helper function in the SQL Editor ONLY for a local/dev test user
-- by passing that test user's UUID from auth.users:
--   SELECT public.seed_demo_user_data('00000000-0000-0000-0000-000000000000');

CREATE OR REPLACE FUNCTION public.seed_demo_user_data(target_user_id UUID)
RETURNS VOID AS $$
DECLARE
  cat_rent UUID := gen_random_uuid();
  cat_ration UUID := gen_random_uuid();
  cat_petrol UUID := gen_random_uuid();
  cat_elec UUID := gen_random_uuid();
  cat_birthday UUID := gen_random_uuid();
  cat_emergency UUID := gen_random_uuid();
  src_salary UUID := gen_random_uuid();
  src_coaching UUID := gen_random_uuid();
  mem_mother UUID := gen_random_uuid();
  fund_emergency UUID := gen_random_uuid();
  fund_mother_bday UUID := gen_random_uuid();
BEGIN
  UPDATE public.profiles
  SET full_name = 'Ramesh Sharma',
      display_name = 'Ramesh',
      onboarding_completed = TRUE,
      onboarding_step = 10,
      business_mode_enabled = TRUE
  WHERE id = target_user_id;

  INSERT INTO public.user_roles (user_id, role_key) VALUES
    (target_user_id, 'teacher'),
    (target_user_id, 'business_owner')
  ON CONFLICT DO NOTHING;

  INSERT INTO public.income_sources (id, user_id, name, role_key, expected_amount, income_type, frequency, expected_payment_day, is_business_revenue, profit_margin_percent)
  VALUES
    (src_salary, target_user_id, 'School Salary', 'teacher', 42000, 'fixed', 'monthly', 5, FALSE, NULL),
    (src_coaching, target_user_id, 'Evening Coaching Center', 'business_owner', 25000, 'variable', 'monthly', 15, TRUE, 72);

  INSERT INTO public.income_transactions (user_id, source_id, source_name, gross_amount, business_expenses, expected_date, actual_receipt_date, status, is_loan_or_transfer, notes)
  VALUES
    (target_user_id, src_salary, 'School Salary', 42000, 0, CURRENT_DATE - 15, CURRENT_DATE - 15, 'received', FALSE, 'Monthly teaching salary'),
    (target_user_id, src_coaching, 'Evening Coaching Center', 25000, 7000, CURRENT_DATE - 7, CURRENT_DATE - 7, 'received', FALSE, 'Coaching fees minus room & printing cost');

  INSERT INTO public.expense_categories (id, user_id, name, name_hi, group_key, icon, color, is_system, sort_order)
  VALUES
    (cat_rent, target_user_id, 'House Rent', 'घर का किराया', 'fixed_essential', 'home', '#0f766e', TRUE, 1),
    (cat_ration, target_user_id, 'Household Ration', 'घर का राशन', 'fixed_essential', 'shopping-basket', '#0d9488', TRUE, 2),
    (cat_petrol, target_user_id, 'Petrol', 'पेट्रोल', 'fixed_essential', 'fuel', '#f59e0b', TRUE, 3),
    (cat_elec, target_user_id, 'Electricity', 'बिजली बिल', 'fixed_essential', 'zap', '#3b82f6', TRUE, 4),
    (cat_birthday, target_user_id, 'Family Birthdays', 'परिवार के जन्मदिन', 'family_occasions', 'cake', '#ec4899', TRUE, 5),
    (cat_emergency, target_user_id, 'Emergency Reserve', 'आपातकालीन फंड', 'emergency_fund', 'shield', '#ef4444', TRUE, 6);

  INSERT INTO public.budget_allocations (user_id, category_id, category_name, period_key, allocation_type, percentage_value, fixed_amount, computed_amount)
  VALUES
    (target_user_id, cat_rent, 'House Rent', to_char(CURRENT_DATE, 'YYYY-MM'), 'fixed', 0, 12000, 12000),
    (target_user_id, cat_ration, 'Household Ration', to_char(CURRENT_DATE, 'YYYY-MM'), 'fixed', 0, 8000, 8000),
    (target_user_id, cat_petrol, 'Petrol', to_char(CURRENT_DATE, 'YYYY-MM'), 'fixed', 0, 3000, 3000),
    (target_user_id, cat_elec, 'Electricity', to_char(CURRENT_DATE, 'YYYY-MM'), 'fixed', 0, 2000, 2000),
    (target_user_id, cat_emergency, 'Emergency Reserve', to_char(CURRENT_DATE, 'YYYY-MM'), 'percentage', 10, 0, 6000);

  INSERT INTO public.family_members (id, user_id, name, relationship, birthday)
  VALUES (mem_mother, target_user_id, 'Kamla Devi', 'mother', (CURRENT_DATE + INTERVAL '90 days')::date);

  INSERT INTO public.savings_funds (id, user_id, name, fund_kind, family_member_id, target_amount, current_balance, monthly_contribution, target_date, occasion_date)
  VALUES
    (fund_emergency, target_user_id, 'Medical & Family Emergency Fund', 'emergency', NULL, 150000, 42000, 6000, (CURRENT_DATE + INTERVAL '18 months')::date, NULL),
    (fund_mother_bday, target_user_id, 'Mother Birthday & Saree Gift', 'birthday_occasion', mem_mother, 6000, 3000, 1000, (CURRENT_DATE + INTERVAL '90 days')::date, (CURRENT_DATE + INTERVAL '90 days')::date);

  INSERT INTO public.expense_transactions (user_id, category_id, category_name, amount, transaction_date, description, payment_method, transaction_type, entry_method)
  VALUES
    (target_user_id, cat_rent, 'House Rent', 12000, CURRENT_DATE - 10, 'Monthly house rent', 'UPI', 'expense', 'manual'),
    (target_user_id, cat_ration, 'Household Ration', 4200, CURRENT_DATE - 6, 'Monthly groceries & flour', 'UPI', 'expense', 'manual'),
    (target_user_id, cat_petrol, 'Petrol', 650, CURRENT_DATE - 3, 'Bike petrol', 'Cash', 'expense', 'quick');
END;
$$ LANGUAGE plpgsql;
