-- ============================================================================
-- Tabungan-APK: Automatic Calculation Engine & Atomic Financial RPCs
-- Timezone: Asia/Jakarta | Currency: IDR
-- ============================================================================

-- 1. Count due periods for a single rule segment [p_seg_start, p_seg_end]
CREATE OR REPLACE FUNCTION public.count_due_periods(
  p_frequency TEXT,
  p_custom_schedule JSONB,
  p_rule_effective_from DATE,
  p_seg_start DATE,
  p_seg_end DATE
)
RETURNS INTEGER
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_count INTEGER := 0;
  v_due_day INTEGER;
  v_interval_days INTEGER;
  v_d DATE;
  v_weekdays INTEGER[];
  v_dates INTEGER[];
  v_month_start DATE;
  v_month_end DATE;
  v_target_dom INTEGER;
  v_candidate DATE;
BEGIN
  IF p_seg_end < p_seg_start THEN
    RETURN 0;
  END IF;

  IF p_frequency = 'daily' THEN
    RETURN (p_seg_end - p_seg_start) + 1;

  ELSIF p_frequency = 'weekly' THEN
    v_due_day := NULLIF(p_custom_schedule->>'due_day', '')::INTEGER;
    IF v_due_day IS NOT NULL AND v_due_day BETWEEN 1 AND 7 THEN
      SELECT COUNT(*)::INTEGER INTO v_count
      FROM generate_series(p_seg_start, p_seg_end, interval '1 day') AS d
      WHERE EXTRACT(ISODOW FROM d)::INTEGER = v_due_day;
      RETURN v_count;
    ELSE
      -- Every 7 days anchored at p_rule_effective_from
      v_d := p_rule_effective_from;
      IF v_d < p_seg_start THEN
        v_d := v_d + (((p_seg_start - v_d + 6) / 7) * 7);
      END IF;
      WHILE v_d <= p_seg_end LOOP
        v_count := v_count + 1;
        v_d := v_d + 7;
      END LOOP;
      RETURN v_count;
    END IF;

  ELSIF p_frequency = 'monthly' THEN
    v_target_dom := COALESCE(
      NULLIF(p_custom_schedule->>'due_day', '')::INTEGER,
      EXTRACT(DAY FROM p_rule_effective_from)::INTEGER
    );
    v_target_dom := GREATEST(1, LEAST(31, v_target_dom));

    v_month_start := date_trunc('month', p_seg_start)::DATE;
    v_month_end := date_trunc('month', p_seg_end)::DATE;

    WHILE v_month_start <= v_month_end LOOP
      -- Clamp day-of-month to last day of that month
      v_candidate := (
        v_month_start + (
          LEAST(
            v_target_dom,
            EXTRACT(DAY FROM (v_month_start + interval '1 month' - interval '1 day'))::INTEGER
          ) - 1
        )
      );
      IF v_candidate >= p_seg_start AND v_candidate <= p_seg_end THEN
        v_count := v_count + 1;
      END IF;
      v_month_start := (v_month_start + interval '1 month')::DATE;
    END LOOP;
    RETURN v_count;

  ELSIF p_frequency = 'custom' THEN
    -- Option A: interval_days
    v_interval_days := NULLIF(p_custom_schedule->>'interval_days', '')::INTEGER;
    IF v_interval_days IS NOT NULL AND v_interval_days > 0 THEN
      v_d := p_rule_effective_from;
      IF v_d < p_seg_start THEN
        v_d := v_d + (((p_seg_start - v_d + v_interval_days - 1) / v_interval_days) * v_interval_days);
      END IF;
      WHILE v_d <= p_seg_end LOOP
        v_count := v_count + 1;
        v_d := v_d + v_interval_days;
      END LOOP;
      RETURN v_count;
    END IF;

    -- Option B: weekdays array (1=Mon..7=Sun)
    IF p_custom_schedule ? 'weekdays' AND jsonb_array_length(p_custom_schedule->'weekdays') > 0 THEN
      SELECT ARRAY(
        SELECT (elem::TEXT)::INTEGER
        FROM jsonb_array_elements(p_custom_schedule->'weekdays') AS elem
      ) INTO v_weekdays;

      SELECT COUNT(*)::INTEGER INTO v_count
      FROM generate_series(p_seg_start, p_seg_end, interval '1 day') AS d
      WHERE EXTRACT(ISODOW FROM d)::INTEGER = ANY(v_weekdays);
      RETURN v_count;
    END IF;

    -- Option C: dates array (day of month 1..31)
    IF p_custom_schedule ? 'dates' AND jsonb_array_length(p_custom_schedule->'dates') > 0 THEN
      SELECT ARRAY(
        SELECT (elem::TEXT)::INTEGER
        FROM jsonb_array_elements(p_custom_schedule->'dates') AS elem
      ) INTO v_dates;

      SELECT COUNT(*)::INTEGER INTO v_count
      FROM generate_series(p_seg_start, p_seg_end, interval '1 day') AS d
      WHERE EXTRACT(DAY FROM d)::INTEGER = ANY(v_dates);
      RETURN v_count;
    END IF;

    RETURN 0;
  END IF;

  RETURN 0;
END;
$$;

-- 2. Calculate single member savings summary (Authoritative Server-Side Calculation)
CREATE OR REPLACE FUNCTION public.get_member_savings_summary(
  p_group_id UUID,
  p_member_id UUID DEFAULT auth.uid(),
  p_as_of_date DATE DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::DATE
)
RETURNS TABLE (
  group_id UUID,
  member_id UUID,
  target_amount NUMERIC(15, 2),
  total_obligation NUMERIC(15, 2),
  total_paid NUMERIC(15, 2),
  shortage NUMERIC(15, 2),
  overpayment NUMERIC(15, 2),
  remaining_target NUMERIC(15, 2),
  progress_pct NUMERIC(5, 2),
  status TEXT,
  member_start_date DATE
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_target NUMERIC(15, 2) := 0;
  v_group_start DATE;
  v_group_end DATE;
  v_joined_date DATE;
  v_member_start DATE;
  v_calc_end DATE;
  v_obligation NUMERIC(15, 2) := 0;
  v_paid NUMERIC(15, 2) := 0;
  v_shortage NUMERIC(15, 2) := 0;
  v_overpayment NUMERIC(15, 2) := 0;
  v_remaining NUMERIC(15, 2) := 0;
  v_progress NUMERIC(5, 2) := 0;
  v_status TEXT := 'Belum membayar';
  v_rule RECORD;
  v_seg_start DATE;
  v_seg_end DATE;
  v_periods INTEGER;
BEGIN
  -- Security check: only admin or the member themselves
  IF NOT (public.is_admin() OR p_member_id = auth.uid()) THEN
    RAISE EXCEPTION 'Akses ditolak: Anda tidak memiliki izin melihat data anggota lain.';
  END IF;

  SELECT g.target_amount, g.start_date, g.end_date
  INTO v_target, v_group_start, v_group_end
  FROM public.savings_groups g
  WHERE g.id = p_group_id;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  SELECT (gm.joined_at AT TIME ZONE 'Asia/Jakarta')::DATE
  INTO v_joined_date
  FROM public.group_members gm
  WHERE gm.group_id = p_group_id AND gm.user_id = p_member_id;

  v_member_start := GREATEST(v_group_start, COALESCE(v_joined_date, v_group_start));
  v_calc_end := LEAST(COALESCE(v_group_end, p_as_of_date), p_as_of_date);

  IF v_calc_end >= v_member_start THEN
    FOR v_rule IN
      SELECT s.deposit_amount, s.frequency, s.custom_schedule, s.effective_from, s.effective_until
      FROM public.savings_settings s
      WHERE s.group_id = p_group_id
        AND s.effective_from <= v_calc_end
        AND (s.effective_until IS NULL OR s.effective_until >= v_member_start)
      ORDER BY s.effective_from ASC
    LOOP
      v_seg_start := GREATEST(v_member_start, v_rule.effective_from);
      v_seg_end := LEAST(v_calc_end, COALESCE(v_rule.effective_until, v_calc_end));
      v_periods := public.count_due_periods(
        v_rule.frequency,
        COALESCE(v_rule.custom_schedule, '{}'::jsonb),
        v_rule.effective_from,
        v_seg_start,
        v_seg_end
      );
      v_obligation := v_obligation + (v_periods * v_rule.deposit_amount);
    END LOOP;
  END IF;

  SELECT COALESCE(SUM(t.amount), 0)
  INTO v_paid
  FROM public.savings_transactions t
  WHERE t.group_id = p_group_id
    AND t.member_id = p_member_id
    AND t.status = 'completed';

  v_shortage := GREATEST(0, v_obligation - v_paid);
  v_overpayment := GREATEST(0, v_paid - v_obligation);
  v_remaining := GREATEST(0, v_target - v_paid);

  IF v_target > 0 THEN
    v_progress := LEAST(100, ROUND((v_paid / v_target) * 100, 2));
  ELSE
    v_progress := 100;
  END IF;

  IF v_target > 0 AND v_paid >= v_target THEN
    v_status := 'Target tercapai';
  ELSIF v_paid = 0 THEN
    v_status := 'Belum membayar';
  ELSIF v_paid < v_obligation THEN
    v_status := 'Kurang setoran';
  ELSE
    v_status := 'Sesuai jadwal';
  END IF;

  RETURN QUERY SELECT
    p_group_id,
    p_member_id,
    v_target,
    v_obligation,
    v_paid,
    v_shortage,
    v_overpayment,
    v_remaining,
    v_progress,
    v_status,
    v_member_start;
END;
$$;

-- 3. Get all members savings summary for Admin
CREATE OR REPLACE FUNCTION public.get_all_members_savings_summary(
  p_group_id UUID,
  p_as_of_date DATE DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::DATE
)
RETURNS TABLE (
  member_id UUID,
  full_name TEXT,
  username TEXT,
  email TEXT,
  phone TEXT,
  avatar_url TEXT,
  member_status TEXT,
  joined_at TIMESTAMPTZ,
  target_amount NUMERIC(15, 2),
  total_obligation NUMERIC(15, 2),
  total_paid NUMERIC(15, 2),
  shortage NUMERIC(15, 2),
  overpayment NUMERIC(15, 2),
  remaining_target NUMERIC(15, 2),
  progress_pct NUMERIC(5, 2),
  savings_status TEXT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat melihat ringkasan seluruh anggota.';
  END IF;

  RETURN QUERY
  SELECT
    p.id AS member_id,
    p.full_name,
    p.username,
    p.email,
    p.phone,
    p.avatar_url,
    gm.status AS member_status,
    gm.joined_at,
    s.target_amount,
    s.total_obligation,
    s.total_paid,
    s.shortage,
    s.overpayment,
    s.remaining_target,
    s.progress_pct,
    s.status AS savings_status
  FROM public.group_members gm
  JOIN public.profiles p ON p.id = gm.user_id
  CROSS JOIN LATERAL public.get_member_savings_summary(p_group_id, gm.user_id, p_as_of_date) s
  WHERE gm.group_id = p_group_id
  ORDER BY p.full_name ASC;
END;
$$;

-- 4. Admin Dashboard Aggregate Stats
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_stats(
  p_group_id UUID,
  p_as_of_date DATE DEFAULT (now() AT TIME ZONE 'Asia/Jakarta')::DATE
)
RETURNS TABLE (
  total_collected NUMERIC(15, 2),
  total_expenses NUMERIC(15, 2),
  cash_balance NUMERIC(15, 2),
  active_member_count INTEGER,
  total_member_count INTEGER,
  target_per_member NUMERIC(15, 2),
  total_group_target NUMERIC(15, 2),
  shortage_member_count INTEGER
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_collected NUMERIC(15, 2) := 0;
  v_expenses NUMERIC(15, 2) := 0;
  v_active_members INTEGER := 0;
  v_total_members INTEGER := 0;
  v_target NUMERIC(15, 2) := 0;
  v_shortage_count INTEGER := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat mengakses statistik dashboard.';
  END IF;

  SELECT g.target_amount INTO v_target
  FROM public.savings_groups g WHERE g.id = p_group_id;
  v_target := COALESCE(v_target, 0);

  SELECT COALESCE(SUM(t.amount), 0) INTO v_collected
  FROM public.savings_transactions t
  WHERE t.group_id = p_group_id AND t.status = 'completed';

  SELECT COALESCE(SUM(e.amount), 0) INTO v_expenses
  FROM public.cash_expenses e
  WHERE e.group_id = p_group_id AND e.status = 'active';

  SELECT
    COUNT(*) FILTER (WHERE gm.status = 'active')::INTEGER,
    COUNT(*)::INTEGER
  INTO v_active_members, v_total_members
  FROM public.group_members gm
  WHERE gm.group_id = p_group_id;

  SELECT COUNT(*)::INTEGER INTO v_shortage_count
  FROM public.get_all_members_savings_summary(p_group_id, p_as_of_date) m
  WHERE m.member_status = 'active' AND m.shortage > 0;

  RETURN QUERY SELECT
    v_collected,
    v_expenses,
    (v_collected - v_expenses),
    v_active_members,
    v_total_members,
    v_target,
    (v_target * v_active_members),
    v_shortage_count;
END;
$$;

-- 5. Atomic RPC: Record Payment + Audit Log + Notification
CREATE OR REPLACE FUNCTION public.record_savings_payment(
  p_group_id UUID,
  p_member_id UUID,
  p_amount NUMERIC(15, 2),
  p_payment_date DATE,
  p_payment_method TEXT DEFAULT 'transfer',
  p_description TEXT DEFAULT NULL,
  p_proof_url TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx_id UUID;
  v_target NUMERIC(15, 2);
  v_total_paid NUMERIC(15, 2);
  v_prev_paid NUMERIC(15, 2);
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat mencatat pembayaran.';
  END IF;

  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Nominal pembayaran harus lebih dari 0.';
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO v_prev_paid
  FROM public.savings_transactions
  WHERE group_id = p_group_id AND member_id = p_member_id AND status = 'completed';

  INSERT INTO public.savings_transactions (
    group_id, member_id, recorded_by, amount, payment_date, payment_method, description, proof_url, status
  ) VALUES (
    p_group_id, p_member_id, auth.uid(), p_amount, p_payment_date, p_payment_method, p_description, p_proof_url, 'completed'
  )
  RETURNING id INTO v_tx_id;

  -- Audit log
  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(),
    'CREATE_PAYMENT',
    'savings_transactions',
    v_tx_id,
    jsonb_build_object(
      'member_id', p_member_id,
      'amount', p_amount,
      'payment_date', p_payment_date,
      'payment_method', p_payment_method
    )
  );

  -- Payment notification to member
  INSERT INTO public.notifications (user_id, title, message, type)
  VALUES (
    p_member_id,
    'Pembayaran Berhasil Dicatat',
    'Setoran sebesar Rp' || to_char(p_amount, 'FM999,999,999,990') || ' pada ' || to_char(p_payment_date, 'DD Mon YYYY') || ' telah dicatat oleh admin.',
    'payment_recorded'
  );

  -- Check if target newly reached
  SELECT target_amount INTO v_target FROM public.savings_groups WHERE id = p_group_id;
  v_total_paid := v_prev_paid + p_amount;
  IF v_target > 0 AND v_prev_paid < v_target AND v_total_paid >= v_target THEN
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
      p_member_id,
      'Selamat! Target Tabungan Tercapai!',
      'Tabungan kamu telah mencapai target Rp' || to_char(v_target, 'FM999,999,999,990') || '. Siap liburan bersama!',
      'target_reached'
    );
  END IF;

  RETURN v_tx_id;
END;
$$;

-- 6. Atomic RPC: Edit Payment + Audit Log
CREATE OR REPLACE FUNCTION public.update_savings_transaction(
  p_tx_id UUID,
  p_amount NUMERIC(15, 2),
  p_payment_date DATE,
  p_payment_method TEXT,
  p_description TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old RECORD;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat mengedit transaksi.';
  END IF;

  SELECT * INTO v_old FROM public.savings_transactions WHERE id = p_tx_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan.';
  END IF;

  UPDATE public.savings_transactions
  SET
    amount = p_amount,
    payment_date = p_payment_date,
    payment_method = p_payment_method,
    description = p_description
  WHERE id = p_tx_id;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(),
    'UPDATE_PAYMENT',
    'savings_transactions',
    p_tx_id,
    jsonb_build_object(
      'old_amount', v_old.amount,
      'new_amount', p_amount,
      'old_date', v_old.payment_date,
      'new_date', p_payment_date
    )
  );
END;
$$;

-- 7. Atomic RPC: Cancel Payment (Never Hard Delete) + Audit Log
CREATE OR REPLACE FUNCTION public.cancel_savings_transaction(
  p_tx_id UUID,
  p_reason TEXT DEFAULT 'Dibatalkan oleh admin'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_tx RECORD;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat membatalkan transaksi.';
  END IF;

  SELECT * INTO v_tx FROM public.savings_transactions WHERE id = p_tx_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan.';
  END IF;

  IF v_tx.status = 'cancelled' THEN
    RETURN;
  END IF;

  UPDATE public.savings_transactions
  SET
    status = 'cancelled',
    description = COALESCE(description || ' | ', '') || 'Dibatalkan: ' || COALESCE(p_reason, '-')
  WHERE id = p_tx_id;

  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(),
    'CANCEL_PAYMENT',
    'savings_transactions',
    p_tx_id,
    jsonb_build_object(
      'member_id', v_tx.member_id,
      'amount', v_tx.amount,
      'reason', p_reason
    )
  );
END;
$$;

-- 8. Atomic RPC: Update Savings Settings + History + Notify Members
CREATE OR REPLACE FUNCTION public.update_savings_settings(
  p_group_id UUID,
  p_deposit_amount NUMERIC(15, 2),
  p_frequency TEXT,
  p_custom_schedule JSONB,
  p_effective_from DATE
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_old RECORD;
  v_new_id UUID;
  v_member RECORD;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya admin yang dapat mengubah pengaturan tabungan.';
  END IF;

  -- Find current active setting
  SELECT * INTO v_old
  FROM public.savings_settings
  WHERE group_id = p_group_id
    AND (effective_until IS NULL OR effective_until >= p_effective_from)
  ORDER BY effective_from DESC
  LIMIT 1;

  IF FOUND THEN
    IF v_old.effective_from = p_effective_from THEN
      UPDATE public.savings_settings
      SET effective_until = p_effective_from - 1
      WHERE id = v_old.id AND effective_from < p_effective_from;
      -- If same effective_from, replace the rule for that date
      IF v_old.effective_from = p_effective_from THEN
        DELETE FROM public.savings_settings WHERE id = v_old.id;
      END IF;
    ELSE
      UPDATE public.savings_settings
      SET effective_until = p_effective_from - 1
      WHERE id = v_old.id;
    END IF;
  END IF;

  INSERT INTO public.savings_settings (
    group_id, deposit_amount, frequency, custom_schedule, effective_from, created_by
  ) VALUES (
    p_group_id, p_deposit_amount, p_frequency, COALESCE(p_custom_schedule, '{}'::jsonb), p_effective_from, auth.uid()
  )
  RETURNING id INTO v_new_id;

  -- Save history
  INSERT INTO public.savings_setting_histories (
    group_id, old_values, new_values, effective_date, changed_by
  ) VALUES (
    p_group_id,
    CASE WHEN v_old.id IS NOT NULL THEN jsonb_build_object(
      'deposit_amount', v_old.deposit_amount,
      'frequency', v_old.frequency,
      'custom_schedule', v_old.custom_schedule
    ) ELSE NULL END,
    jsonb_build_object(
      'deposit_amount', p_deposit_amount,
      'frequency', p_frequency,
      'custom_schedule', COALESCE(p_custom_schedule, '{}'::jsonb)
    ),
    p_effective_from,
    auth.uid()
  );

  -- Activity log
  INSERT INTO public.activity_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (
    auth.uid(),
    'UPDATE_SAVINGS_SETTINGS',
    'savings_settings',
    v_new_id,
    jsonb_build_object(
      'deposit_amount', p_deposit_amount,
      'frequency', p_frequency,
      'effective_from', p_effective_from
    )
  );

  -- Notify all active members
  FOR v_member IN
    SELECT user_id FROM public.group_members WHERE group_id = p_group_id AND status = 'active'
  LOOP
    INSERT INTO public.notifications (user_id, title, message, type)
    VALUES (
      v_member.user_id,
      'Perubahan Aturan Setoran',
      'Mulai ' || to_char(p_effective_from, 'DD Mon YYYY') || ', nominal setoran menjadi Rp' || to_char(p_deposit_amount, 'FM999,999,999,990') || ' (' || p_frequency || ').',
      CASE WHEN v_old.id IS NOT NULL AND v_old.deposit_amount <> p_deposit_amount THEN 'amount_changed' ELSE 'schedule_changed' END
    );
  END LOOP;

  RETURN v_new_id;
END;
$$;
