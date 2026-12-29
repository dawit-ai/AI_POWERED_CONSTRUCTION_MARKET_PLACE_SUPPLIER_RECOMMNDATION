import { apiRequest } from '@/lib/api'
import type { AuthUser } from './auth-context'

export interface SimulatedEmail {
  to: string
  kind: 'verification' | 'password_reset'
  subject: string
  link: string
}

export interface RegistrationResponse {
  user: AuthUser
  simulatedEmail: SimulatedEmail | null
}

export interface AuthSessionResponse {
  user: AuthUser
  accessToken: string
  accessTokenExpiresIn: string
  refreshTokenExpiresAt: string
}

export interface SimulatedEmailResponse {
  message: string
  simulatedEmail: SimulatedEmail | null
}

export interface RegisterBuyerInput {
  email: string
  password: string
  fullName: string
  phone: string
}

export interface RegisterSupplierInput {
  email: string
  password: string
  ownerName: string
  businessName: string
  phone: string
  addressDescription: string
  latitude: number
  longitude: number
  tin: string
  licenseNumber: string
}

export function registerBuyer(input: RegisterBuyerInput) {
  return apiRequest<RegistrationResponse>('/auth/register/buyer', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function registerSupplier(input: RegisterSupplierInput) {
  return apiRequest<RegistrationResponse>('/auth/register/supplier', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function verifyEmail(token: string) {
  return apiRequest<{ user: AuthUser }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  })
}

export function resendVerification(email: string) {
  return apiRequest<SimulatedEmailResponse>('/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function loginRequest(email: string, password: string) {
  return apiRequest<AuthSessionResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function refreshSession() {
  return apiRequest<AuthSessionResponse>('/auth/refresh', { method: 'POST' })
}

export function logoutRequest() {
  return apiRequest<{ success: boolean }>('/auth/logout', { method: 'POST' })
}

export function forgotPassword(email: string) {
  return apiRequest<SimulatedEmailResponse>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  })
}

export function resetPassword(token: string, newPassword: string) {
  return apiRequest<{ success: boolean }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, newPassword }),
  })
}
