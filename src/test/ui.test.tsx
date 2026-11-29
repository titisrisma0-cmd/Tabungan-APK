import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { ToastProvider } from '../context/ToastContext'
import { AuthProvider } from '../context/AuthContext'
import { LoginPage } from '../pages/auth/LoginPage'
import { StatusBadge } from '../components/common/StatusBadge'

describe('UI Components & Auth Pages', () => {
  it('menampilkan halaman Login dengan ilustrasi dan tombol OAuth', () => {
    render(
      <MemoryRouter>
        <ToastProvider>
          <AuthProvider>
            <LoginPage />
          </AuthProvider>
        </ToastProvider>
      </MemoryRouter>
    )
    expect(screen.getByText('Tabungan-APK')).toBeInTheDocument()
    expect(screen.getByText('Save Together, Travel Together.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Masuk dengan Google/i })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Facebook' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Apple' })).not.toBeInTheDocument()
  })

  it('merender StatusBadge dengan label Bahasa Indonesia', () => {
    render(<StatusBadge status="completed" />)
    expect(screen.getByText('Berhasil')).toBeInTheDocument()
  })
})
