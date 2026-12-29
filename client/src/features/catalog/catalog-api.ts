import { apiRequest } from '@/lib/api'

export interface Category {
  id: string
  name: string
  slug: string
  description: string | null
}

export interface Material {
  id: string
  categoryId: string
  categoryName: string | null
  name: string
  description: string | null
  unit: string
  brand: string | null
  grade: string | null
  imageUrl: string | null
  isArchived: boolean
  archivedAt: string | null
}

export interface SupplierOffer {
  id: string
  supplierId: string
  materialId: string
  materialName: string | null
  materialUnit: string | null
  categoryName: string | null
  unitPrice: number
  stockQuantity: number
  preparationMinutes: number
  isActive: boolean
  deactivatedAt: string | null
  deactivationReason: string | null
  createdAt: string
  updatedAt: string
}

export interface PublicOffer {
  offerId: string
  supplierId: string
  businessName: string
  unitPrice: number
  stockQuantity: number
  preparationMinutes: number
  deliveryFee: number
  freeDeliveryThreshold: number | null
  maxDeliveryRadiusKm: number | null
}

export interface MaterialProposal {
  id: string
  supplierId: string
  supplierBusinessName?: string | null
  supplierEmail?: string
  categoryId: string
  categoryName?: string | null
  proposedName: string
  description: string | null
  unit: string
  brand: string | null
  grade: string | null
  status: 'pending' | 'approved' | 'rejected'
  rejectionReason: string | null
  createdMaterialId: string | null
  reviewedAt: string | null
  createdAt: string
}

export function listPublicCategories() {
  return apiRequest<{ categories: Category[] }>('/catalog/categories')
}

export function listPublicMaterials(filters: { search?: string; categoryId?: string } = {}) {
  const params = new URLSearchParams()
  if (filters.search) params.set('search', filters.search)
  if (filters.categoryId) params.set('categoryId', filters.categoryId)
  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<{ materials: Material[] }>(`/catalog/materials${query}`)
}

export function listPublicOffers(materialId: string) {
  return apiRequest<{ offers: PublicOffer[] }>(`/catalog/materials/${materialId}/offers`)
}

export function listAdminCategories() {
  return apiRequest<{ categories: Category[] }>('/admin/catalog/categories')
}

export function createCategory(input: { name: string; description?: string }) {
  return apiRequest<{ category: Category }>('/admin/catalog/categories', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function listAdminMaterials(filters: { search?: string; categoryId?: string } = {}) {
  const params = new URLSearchParams()
  if (filters.search) params.set('search', filters.search)
  if (filters.categoryId) params.set('categoryId', filters.categoryId)
  const query = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<{ materials: Material[] }>(`/admin/catalog/materials${query}`)
}

export function createMaterial(input: {
  categoryId: string
  name: string
  description?: string
  unit: string
  brand?: string
  grade?: string
}) {
  return apiRequest<{ material: Material }>('/admin/catalog/materials', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function archiveMaterial(materialId: string) {
  return apiRequest<{ material: Material }>(`/admin/catalog/materials/${materialId}/archive`, {
    method: 'POST',
  })
}

export function restoreMaterial(materialId: string) {
  return apiRequest<{ material: Material }>(`/admin/catalog/materials/${materialId}/restore`, {
    method: 'POST',
  })
}

export function uploadMaterialImage(materialId: string, file: File) {
  const formData = new FormData()
  formData.append('image', file)
  return apiRequest<{ material: Material }>(`/admin/catalog/materials/${materialId}/image`, {
    method: 'POST',
    body: formData,
  })
}

export function listAdminProposals(status?: 'pending' | 'approved' | 'rejected') {
  const query = status ? `?status=${status}` : ''
  return apiRequest<{ proposals: MaterialProposal[] }>(`/admin/catalog/proposals${query}`)
}

export function approveProposal(proposalId: string) {
  return apiRequest<{ material: Material }>(`/admin/catalog/proposals/${proposalId}/approve`, {
    method: 'POST',
  })
}

export function rejectProposal(proposalId: string, reason: string) {
  return apiRequest<{ proposal: MaterialProposal }>(
    `/admin/catalog/proposals/${proposalId}/reject`,
    { method: 'POST', body: JSON.stringify({ reason }) },
  )
}

export function listSupplierOffers() {
  return apiRequest<{ offers: SupplierOffer[] }>('/suppliers/me/offers')
}

export function createOffer(input: {
  materialId: string
  unitPrice: number
  stockQuantity: number
  preparationMinutes: number
}) {
  return apiRequest<{ offer: SupplierOffer }>('/suppliers/me/offers', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateOffer(
  offerId: string,
  input: { unitPrice?: number; stockQuantity?: number; preparationMinutes?: number },
) {
  return apiRequest<{ offer: SupplierOffer }>(`/suppliers/me/offers/${offerId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function activateOffer(offerId: string) {
  return apiRequest<{ offer: SupplierOffer }>(`/suppliers/me/offers/${offerId}/activate`, {
    method: 'POST',
  })
}

export function deactivateOffer(offerId: string) {
  return apiRequest<{ offer: SupplierOffer }>(`/suppliers/me/offers/${offerId}/deactivate`, {
    method: 'POST',
  })
}

export function listSupplierProposals() {
  return apiRequest<{ proposals: MaterialProposal[] }>('/suppliers/me/material-proposals')
}

export function createProposal(input: {
  categoryId: string
  proposedName: string
  description?: string
  unit: string
  brand?: string
  grade?: string
}) {
  return apiRequest<{ proposal: MaterialProposal }>('/suppliers/me/material-proposals', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
