import { describe, expect, it } from 'vitest'
import { calculateMemberSavingsLocal, countDuePeriods } from '../utils/calculations'
import type { SavingsSetting } from '../types/database'

const makeRule = (overrides: Partial<SavingsSetting>): SavingsSetting => ({
  id: 'r1',
  group_id: 'g1',
  deposit_amount: 5000,
  frequency: 'daily',
  custom_schedule: {},
  effective_from: '2026-01-01',
  effective_until: null,
  created_by: null,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
})

describe('Sistem Perhitungan Otomatis Tabungan-APK', () => {
  it('menghitung setoran harian dengan perubahan nominal efektif (Rp5.000 lalu Rp10.000)', () => {
    const rules: SavingsSetting[] = [
      makeRule({
        id: 'r1',
        deposit_amount: 5000,
        frequency: 'daily',
        effective_from: '2026-01-01',
        effective_until: '2026-01-10',
      }),
      makeRule({
        id: 'r2',
        deposit_amount: 10000,
        frequency: 'daily',
        effective_from: '2026-01-11',
        effective_until: null,
      }),
    ]

    // 10 hari x 5.000 = 50.000, 5 hari (11..15) x 10.000 = 50.000 -> Total 100.000
    const summary = calculateMemberSavingsLocal({
      groupId: 'g1',
      memberId: 'm1',
      targetAmount: 300000,
      groupStartDate: '2026-01-01',
      groupEndDate: null,
      memberJoinedDate: '2026-01-01',
      asOfDate: '2026-01-15',
      rules,
      completedPaymentsTotal: 80000,
    })

    expect(summary.total_obligation).toBe(100000)
    expect(summary.total_paid).toBe(80000)
    expect(summary.shortage).toBe(20000)
    expect(summary.overpayment).toBe(0)
    expect(summary.remaining_target).toBe(220000)
    expect(summary.status).toBe('Kurang setoran')
  })

  it('menghitung kelebihan pembayaran secara terpisah saat bayar lebih dari kewajiban', () => {
    const rules = [makeRule({ deposit_amount: 10000, frequency: 'daily' })]
    const summary = calculateMemberSavingsLocal({
      groupId: 'g1',
      memberId: 'm1',
      targetAmount: 300000,
      groupStartDate: '2026-01-01',
      groupEndDate: null,
      memberJoinedDate: '2026-01-01',
      asOfDate: '2026-01-05', // 5 hari = 50.000
      rules,
      completedPaymentsTotal: 120000,
    })

    expect(summary.total_obligation).toBe(50000)
    expect(summary.shortage).toBe(0)
    expect(summary.overpayment).toBe(70000)
    expect(summary.status).toBe('Sesuai jadwal')
  })

  it('menampilkan status Target tercapai saat total pembayaran >= target', () => {
    const rules = [makeRule({ deposit_amount: 50000, frequency: 'weekly' })]
    const summary = calculateMemberSavingsLocal({
      groupId: 'g1',
      memberId: 'm1',
      targetAmount: 500000,
      groupStartDate: '2026-01-01',
      groupEndDate: null,
      memberJoinedDate: '2026-01-01',
      asOfDate: '2026-01-20',
      rules,
      completedPaymentsTotal: 500000,
    })

    expect(summary.progress_pct).toBe(100)
    expect(summary.remaining_target).toBe(0)
    expect(summary.status).toBe('Target tercapai')
  })

  it('menghitung kewajiban mulai dari tanggal bergabung anggota jika bergabung lebih lambat', () => {
    const rules = [makeRule({ deposit_amount: 10000, frequency: 'daily' })]
    const summary = calculateMemberSavingsLocal({
      groupId: 'g1',
      memberId: 'm2',
      targetAmount: 300000,
      groupStartDate: '2026-01-01',
      groupEndDate: null,
      memberJoinedDate: '2026-01-10',
      asOfDate: '2026-01-12', // 10, 11, 12 = 3 hari
      rules,
      completedPaymentsTotal: 0,
    })

    expect(summary.total_obligation).toBe(30000)
    expect(summary.status).toBe('Belum membayar')
  })

  it('menghitung periode bulanan dan jadwal custom interval hari dengan akurat', () => {
    expect(countDuePeriods('monthly', { due_day: 10 }, '2026-01-01', '2026-01-01', '2026-03-15')).toBe(3)
    expect(countDuePeriods('custom', { interval_days: 3 }, '2026-01-01', '2026-01-01', '2026-01-10')).toBe(4) // 1, 4, 7, 10
  })
})
