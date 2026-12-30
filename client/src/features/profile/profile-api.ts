import { apiFetch, apiRequest, ApiError } from '@/lib/api'

export interface BuyerProfile {
  userId: string
  fullName: string
  phone: string
  createdAt: string
  updatedAt: string
}

export interface SupplierProfile {
  userId: string
  ownerName: string
  businessName: string
  phone: string
  addressDescription: string
  latitude: number
  longitude: number
  tin: string
  licenseNumber: string
  maxDeliveryRadiusKm: number | null
  deliveryFee: number
  freeDeliveryThreshold: number | null
  approvalStatus: 'pending' | 'approved' | 'rejected'
  rejectionReason: string | null
  submittedAt: string
  approvedAt: string | null
  rejectedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface SupplierDocument {
  id: string
  documentType: string
  originalFileName: string
  mimeType: string
  fileSizeBytes: number
  validationStatus: 'pending' | 'valid' | 'invalid'
  rejectionReason: string | null
  uploadedAt: string
}

export interface SupplierProfileResponse {
  profile: SupplierProfile
  currentLicense: SupplierDocument | null
  activeFulfillmentGrant: {
    id: string
    grantedAt: string
    expiresAt: string
    reason: string
  } | null
}

export interface AdminSupplier extends SupplierProfileResponse {
  email: string
  accountStatus: 'pending_verification' | 'active' | 'suspended' | 'deactivated'
}

export interface AdminUser {
  id: string
  email: string
  role: 'buyer' | 'supplier' | 'admin'
  accountStatus: 'pending_verification' | 'active' | 'suspended' | 'deactivated'
  emailVerifiedAt: string | null
  createdAt: string
}

export interface AuditLog {
  id: string
  adminId: string
  action: string
  entityType: string
  entityId: string
  reason: string | null
  metadata: Record<string, unknown>
  createdAt: string
}

export interface UpdateSupplierProfileInput {
  ownerName: string
  businessName: string
  phone: string
  addressDescription: string
  latitude: number
  longitude: number
  tin: string
  licenseNumber: string
  maxDeliveryRadiusKm: number | null
  deliveryFee: number
  freeDeliveryThreshold: number | null
}

export function getBuyerProfile() {
  return apiRequest<{ profile: BuyerProfile }>('/buyers/me')
}

export function updateBuyerProfile(input: { fullName: string; phone: string }) {
  return apiRequest<{ profile: BuyerProfile }>('/buyers/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function getSupplierProfile() {
  return apiRequest<SupplierProfileResponse>('/suppliers/me')
}

export function updateSupplierProfile(input: UpdateSupplierProfileInput) {
  return apiRequest<{ profile: SupplierProfile }>('/suppliers/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function updateSupplierLocation(input: {
  latitude: number
  longitude: number
  maxDeliveryRadiusKm: number | null
}) {
  return apiRequest<{ profile: SupplierProfile }>('/suppliers/me/location', {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function uploadSupplierLicense(file: File) {
  const formData = new FormData()
  formData.append('license', file)
  return apiRequest<{ document: SupplierDocument }>('/suppliers/me/license', {
    method: 'POST',
    body: formData,
  })
}

export function resubmitSupplierProfile() {
  return apiRequest<SupplierProfileResponse>('/suppliers/me/resubmit', { method: 'POST' })
}

export function listSuppliers(status?: 'pending' | 'approved' | 'rejected') {
  const query = status ? `?status=${status}` : ''
  return apiRequest<{ suppliers: AdminSupplier[] }>(`/admin/suppliers${query}`)
}

export function approveSupplier(supplierId: string) {
  return apiRequest<{ supplier: SupplierProfileResponse }>(
    `/admin/suppliers/${supplierId}/approve`,
    { method: 'POST' },
  )
}

export function rejectSupplier(supplierId: string, reason: string) {
  return apiRequest<{ supplier: SupplierProfileResponse }>(
    `/admin/suppliers/${supplierId}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  )
}

export function grantFulfillmentAccess(supplierId: string, reason: string) {
  return apiRequest<{ grant: { id: string; expiresAt: string } }>(
    `/admin/suppliers/${supplierId}/fulfillment-access`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  )
}

export function revokeFulfillmentAccess(supplierId: string, reason: string) {
  return apiRequest<{ success: boolean }>(`/admin/suppliers/${supplierId}/fulfillment-access`, {
    method: 'DELETE',
    body: JSON.stringify({ reason }),
  })
}

export async function fetchSupplierLicense(supplierId: string): Promise<Blob> {
  const response = await apiFetch(`/admin/suppliers/${supplierId}/license`)

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: { message?: string; code?: string }
    } | null
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'LICENSE_FETCH_FAILED',
      payload?.error?.message ?? 'Unable to load the business license.',
    )
  }

  return response.blob()
}

export function listUsers(filters: {
  role?: 'buyer' | 'supplier' | 'admin'
  status?: 'pending_verification' | 'active' | 'suspended' | 'deactivated'
}) {
  const params = new URLSearchParams()
  if (filters.role) params.set('role', filters.role)
  if (filters.status) params.set('status', filters.status)
  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<{ users: AdminUser[] }>(`/admin/users${query}`)
}

export function suspendUser(userId: string, reason: string) {
  return apiRequest<{ user: AdminUser }>(`/admin/users/${userId}/suspend`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function reactivateUser(userId: string, reason: string) {
  return apiRequest<{ user: AdminUser }>(`/admin/users/${userId}/reactivate`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function deactivateUser(userId: string, reason: string) {
  return apiRequest<{ user: AdminUser }>(`/admin/users/${userId}/deactivate`, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  })
}

export function listAuditLogs(page = 1, limit = 50) {
  return apiRequest<{ logs: AuditLog[] }>(`/admin/audit-logs?page=${page}&limit=${limit}`)
}
