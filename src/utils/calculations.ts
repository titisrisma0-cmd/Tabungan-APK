import type { CustomSchedule, DepositFrequency, MemberSavingsSummary, SavingsSetting } from '../types/database'

function parseISODate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function addDaysUTC(date: Date, days: number): Date {
  const res = new Date(date.getTime())
  res.setUTCDate(res.getUTCDate() + days)
  return res
}

function diffDaysUTC(start: Date, end: Date): number {
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000)
}

function isoDowUTC(date: Date): number {
  const d = date.getUTCDay()
  return d === 0 ? 7 : d
}

export function countDuePeriods(
  frequency: DepositFrequency,
  customSchedule: CustomSchedule | undefined,
  ruleEffectiveFrom: string,
  segStartStr: string,
  segEndStr: string
): number {
  const segStart = parseISODate(segStartStr)
  const segEnd = parseISODate(segEndStr)
  if (segEnd < segStart) return 0

  if (frequency === 'daily') {
    return diffDaysUTC(segStart, segEnd) + 1
  }

  if (frequency === 'weekly') {
    const dueDay = customSchedule?.due_day
    if (dueDay && dueDay >= 1 && dueDay <= 7) {
      let count = 0
      for (let d = segStart; d <= segEnd; d = addDaysUTC(d, 1)) {
        if (isoDowUTC(d) === dueDay) count++
      }
      return count
    }
    let d = parseISODate(ruleEffectiveFrom)
    if (d < segStart) {
      const delta = diffDaysUTC(d, segStart)
      d = addDaysUTC(d, Math.ceil(delta / 7) * 7)
    }
    let count = 0
    while (d <= segEnd) {
      count++
      d = addDaysUTC(d, 7)
    }
    return count
  }

  if (frequency === 'monthly') {
    const eff = parseISODate(ruleEffectiveFrom)
    const targetDom = Math.max(1, Math.min(31, customSchedule?.due_day ?? eff.getUTCDate()))
    let count = 0
    let y = segStart.getUTCFullYear()
    let m = segStart.getUTCMonth()
    const endY = segEnd.getUTCFullYear()
    const endM = segEnd.getUTCMonth()

    while (y < endY || (y === endY && m <= endM)) {
      const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate()
      const candidate = new Date(Date.UTC(y, m, Math.min(targetDom, lastDay)))
      if (candidate >= segStart && candidate <= segEnd) {
        count++
      }
      m++
      if (m > 11) {
        m = 0
        y++
      }
    }
    return count
  }

  if (frequency === 'custom') {
    const intervalDays = customSchedule?.interval_days
    if (intervalDays && intervalDays > 0) {
      let d = parseISODate(ruleEffectiveFrom)
      if (d < segStart) {
        const delta = diffDaysUTC(d, segStart)
        d = addDaysUTC(d, Math.ceil(delta / intervalDays) * intervalDays)
      }
      let count = 0
      while (d <= segEnd) {
        count++
        d = addDaysUTC(d, intervalDays)
      }
      return count
    }

    if (customSchedule?.weekdays && customSchedule.weekdays.length > 0) {
      const set = new Set(customSchedule.weekdays)
      let count = 0
      for (let d = segStart; d <= segEnd; d = addDaysUTC(d, 1)) {
        if (set.has(isoDowUTC(d))) count++
      }
      return count
    }

    if (customSchedule?.dates && customSchedule.dates.length > 0) {
      const set = new Set(customSchedule.dates)
      let count = 0
      for (let d = segStart; d <= segEnd; d = addDaysUTC(d, 1)) {
        if (set.has(d.getUTCDate())) count++
      }
      return count
    }
  }

  return 0
}

export function calculateMemberSavingsLocal(params: {
  groupId: string
  memberId: string
  targetAmount: number
  groupStartDate: string
  groupEndDate: string | null
  memberJoinedDate: string
  asOfDate: string
  rules: SavingsSetting[]
  completedPaymentsTotal: number
}): MemberSavingsSummary {
  const memberStart =
    params.memberJoinedDate > params.groupStartDate
      ? params.memberJoinedDate
      : params.groupStartDate

  const calcEnd =
    params.groupEndDate && params.groupEndDate < params.asOfDate
      ? params.groupEndDate
      : params.asOfDate

  let totalObligation = 0

  if (calcEnd >= memberStart) {
    const sorted = [...params.rules].sort((a, b) => a.effective_from.localeCompare(b.effective_from))
    for (const rule of sorted) {
      if (rule.effective_from > calcEnd) continue
      if (rule.effective_until && rule.effective_until < memberStart) continue

      const segStart = rule.effective_from > memberStart ? rule.effective_from : memberStart
      const segEnd =
        rule.effective_until && rule.effective_until < calcEnd ? rule.effective_until : calcEnd

      const periods = countDuePeriods(
        rule.frequency,
        rule.custom_schedule,
        rule.effective_from,
        segStart,
        segEnd
      )
      totalObligation += periods * Number(rule.deposit_amount)
    }
  }

  const totalPaid = Number(params.completedPaymentsTotal || 0)
  const targetAmount = Number(params.targetAmount || 0)
  const shortage = Math.max(0, totalObligation - totalPaid)
  const overpayment = Math.max(0, totalPaid - totalObligation)
  const remainingTarget = Math.max(0, targetAmount - totalPaid)
  const progressPct =
    targetAmount > 0 ? Math.min(100, Number(((totalPaid / targetAmount) * 100).toFixed(2))) : 100

  let status: MemberSavingsSummary['status'] = 'Sesuai jadwal'
  if (targetAmount > 0 && totalPaid >= targetAmount) {
    status = 'Target tercapai'
  } else if (totalPaid === 0) {
    status = 'Belum membayar'
  } else if (totalPaid < totalObligation) {
    status = 'Kurang setoran'
  }

  return {
    group_id: params.groupId,
    member_id: params.memberId,
    target_amount: targetAmount,
    total_obligation: totalObligation,
    total_paid: totalPaid,
    shortage,
    overpayment,
    remaining_target: remainingTarget,
    progress_pct: progressPct,
    status,
    member_start_date: memberStart,
  }
}

export interface TargetCalculationRule {
  deposit_amount: number
  frequency: DepositFrequency
  custom_schedule?: CustomSchedule
  effective_from: string
  effective_until?: string | null
}

/**
 * Menghitung total target otomatis berdasarkan tanggal mulai, tanggal selesai,
 * serta aturan nominal & frekuensi setoran yang berlaku pada rentang tersebut.
 */
export function calculateTotalTargetForGroup(
  startDate: string,
  endDate: string | null | undefined,
  rules: TargetCalculationRule[]
): { totalTarget: number; totalPeriods: number } {
  if (!startDate || !endDate || endDate < startDate || rules.length === 0) {
    return { totalTarget: 0, totalPeriods: 0 }
  }

  const sorted = [...rules].sort((a, b) => a.effective_from.localeCompare(b.effective_from))
  let totalTarget = 0
  let totalPeriods = 0

  for (let i = 0; i < sorted.length; i++) {
    const rule = sorted[i]
    const ruleStart = i === 0 && rule.effective_from > startDate ? startDate : rule.effective_from
    if (ruleStart > endDate) continue
    if (rule.effective_until && rule.effective_until < startDate) continue

    const segStart = ruleStart > startDate ? ruleStart : startDate
    const segEnd = rule.effective_until && rule.effective_until < endDate ? rule.effective_until : endDate

    if (segEnd < segStart) continue

    const periods = countDuePeriods(
      rule.frequency,
      rule.custom_schedule,
      rule.effective_from,
      segStart,
      segEnd
    )
    totalPeriods += periods
    totalTarget += periods * Number(rule.deposit_amount || 0)
  }

  return { totalTarget, totalPeriods }
}
