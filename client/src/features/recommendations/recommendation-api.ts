import { apiRequest } from '@/lib/api'

export interface RecommendationInput {
  materialId: string
  quantity: number
  addressId: string
  deliveryRequirement: 'asap' | 'today' | 'scheduled'
  requestedDeliveryDate?: string
  deliveryWindowStartAt?: string
  deliveryWindowEndAt?: string
}

export interface RecommendationResult {
  offerId: string
  supplierId: string
  businessName: string
  overallScore: number
  price: {
    unitPrice: number
    subtotal: number
    deliveryFee: number
    totalCost: number
    score: number
    weightedContribution: number
  }
  distance: {
    distanceKm: number
    score: number
    weightedContribution: number
  }
  availability: {
    stockQuantity: number
    requestedQuantity: number
    coverageRatio: number
    score: number
    weightedContribution: number
  }
  delivery: {
    preparationMinutes: number
    travelTimeMinutes: number
    bufferMinutes: number
    totalMinutes: number
    estimatedArrivalAt: string
    source: 'openrouteservice' | 'fallback' | 'stub'
    isFallback: boolean
    score: number
    weightedContribution: number
  }
  rating: {
    average: number | null
    reviewCount: number
    score: number
    weightedContribution: number
    display: string
  }
  explanation: string[]
}

export interface RecommendationResponse {
  materialId: string
  materialName: string
  eligibleCount: number
  results: RecommendationResult[]
  notice: string | null
}

export function getRecommendations(input: RecommendationInput) {
  return apiRequest<RecommendationResponse>('/recommendations', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
