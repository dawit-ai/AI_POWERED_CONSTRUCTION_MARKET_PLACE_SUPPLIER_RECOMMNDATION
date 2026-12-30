import { apiRequest } from '@/lib/api'

export interface Address {
  id: string
  buyerId: string
  label: string
  recipientName: string
  phone: string
  addressDescription: string
  latitude: number
  longitude: number
  isDefault: boolean
  createdAt: string
  updatedAt: string
}

export interface AddressInput {
  label: string
  recipientName: string
  phone: string
  addressDescription: string
  latitude: number
  longitude: number
  isDefault?: boolean
}

export function listAddresses() {
  return apiRequest<{ addresses: Address[] }>('/buyers/me/addresses')
}

export function createAddress(input: AddressInput) {
  return apiRequest<{ address: Address }>('/buyers/me/addresses', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export function updateAddress(addressId: string, input: AddressInput) {
  return apiRequest<{ address: Address }>(`/buyers/me/addresses/${addressId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export function deleteAddress(addressId: string) {
  return apiRequest<{ success: boolean }>(`/buyers/me/addresses/${addressId}`, {
    method: 'DELETE',
  })
}

export function setDefaultAddress(addressId: string) {
  return apiRequest<{ address: Address }>(`/buyers/me/addresses/${addressId}/default`, {
    method: 'POST',
  })
}
