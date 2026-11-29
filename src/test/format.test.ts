import { describe, expect, it } from 'vitest'
import { formatIDR, isValidWhatsAppNumber, normalizeWhatsAppNumber } from '../utils/format'

describe('Format & Validasi Indonesia', () => {
  it('memformat mata uang Rupiah (IDR) dengan benar', () => {
    expect(formatIDR(150000).replace(/\s/g, '')).toBe('Rp150.000')
    expect(formatIDR(0).replace(/\s/g, '')).toBe('Rp0')
  })

  it('memvalidasi dan menormalisasi nomor WhatsApp Indonesia', () => {
    expect(isValidWhatsAppNumber('081234567890')).toBe(true)
    expect(isValidWhatsAppNumber('6281234567890')).toBe(true)
    expect(isValidWhatsAppNumber('123')).toBe(false)
    expect(normalizeWhatsAppNumber('081234567890')).toBe('6281234567890')
  })
})
