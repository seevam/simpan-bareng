'use client'

import { idID } from '@clerk/localizations/id-ID'
import { ClerkProvider } from '@clerk/nextjs'
import type { Locale } from '@/i18n/config'

/** Clerk shows English for what its Indonesian translation leaves out. These are the texts a driver can meet. */
const indonesian = {
  ...idID,
  formFieldInputPlaceholder__emailAddress: 'Masukkan alamat emailmu',
  formFieldInputPlaceholder__firstName: 'Nama depan',
  formFieldInputPlaceholder__lastName: 'Nama belakang',
  formFieldInput__emailAddress_format: 'Contoh: nama@example.com',
  signIn: { ...idID.signIn, start: { ...idID.signIn?.start, titleCombined: 'Lanjutkan ke {{applicationName}}' } },
  unstable__errors: {
    ...idID.unstable__errors,
    action_blocked: 'Belum berhasil. Coba lagi nanti.',
    external_account_not_found: 'Akun tidak ditemukan. Daftar dulu, atau masuk dengan akun lain.',
    oauth_access_denied: 'Kamu belum mengizinkan akses ke akunmu.',
    protect_check_execution_failed: 'Verifikasi belum selesai. Coba lagi.',
    protect_check_invalid_script: 'Verifikasi tidak bisa dimuat. Coba lagi nanti.',
    protect_check_invalid_sdk_url: 'Verifikasi tidak bisa dimulai. Coba lagi nanti.',
    protect_check_required: 'Perlu verifikasi tambahan. Coba lagi, atau masuk dengan cara lain.',
    protect_check_script_load_failed: 'Verifikasi tidak bisa dimuat. Periksa koneksi, lalu coba lagi.',
    protect_check_timed_out: 'Waktu verifikasi habis. Coba lagi.',
    protect_check_unsupported_environment: 'Verifikasi tidak bisa berjalan di sini. Buka lewat browser biasa.',
    signup_rate_limit_exceeded: 'Terlalu banyak percobaan. Coba lagi sebentar.',
    something_went_wrong: 'Ada gangguan. Coba lagi.',
    ticket_expired_code: 'Tautan ini sudah kedaluwarsa. Mulai lagi dari awal.',
    ticket_invalid_code: 'Tautan ini tidak berlaku atau sudah dipakai. Mulai lagi dari awal.',
    too_many_requests: 'Terlalu banyak percobaan. Coba lagi sebentar.',
  },
}

/**
 * A client component so Clerk's Indonesian texts are downloaded once as a script. Passed from
 * the server layout they would be sent again with every page and every refresh.
 */
export function AuthProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return (
    <ClerkProvider
      // Clerk is in English by default.
      localization={locale === 'id' ? indonesian : undefined}
      appearance={{
        variables: { colorPrimary: '#0f3d2e', borderRadius: '0.75rem', fontFamily: 'var(--font-jakarta), sans-serif' },
      }}
      afterSignOutUrl="/"
    >
      {children}
    </ClerkProvider>
  )
}
