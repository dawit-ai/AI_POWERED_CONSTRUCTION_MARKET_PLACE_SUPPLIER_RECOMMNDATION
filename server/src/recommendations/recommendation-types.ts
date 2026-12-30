export type DeliveryRequirement = 'asap' | 'today' | 'scheduled';

export type DeliveryEstimateSource = 'openrouteservice' | 'fallback' | 'stub';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DeliveryEstimatorRequest {
  supplierLocation: Coordinates;
  buyerLocation: Coordinates;
  preparationMinutes: number;
  deliveryRequirement: DeliveryRequirement;
}

export interface DeliveryEstimate {
  preparationMinutes: number;
  travelTimeMinutes: number;
  bufferMinutes: number;
  totalMinutes: number;
  estimatedArrivalAt: Date;
  source: DeliveryEstimateSource;
  isFallback: boolean;
}

export interface DeliveryEstimator {
  estimate(request: DeliveryEstimatorRequest): Promise<DeliveryEstimate>;
}

export interface RecommendationRequest {
  buyerId: string;
  materialId: string;
  quantity: number;
  addressId: string;
  deliveryRequirement: DeliveryRequirement;
  requestedDeliveryDate?: string;
  deliveryWindowStartAt?: Date;
  deliveryWindowEndAt?: Date;
}

export interface RatingBreakdown {
  average: number | null;
  reviewCount: number;
  score: number;
  weightedContribution: number;
  display: string;
}

export interface PriceBreakdown {
  unitPrice: number;
  subtotal: number;
  deliveryFee: number;
  totalCost: number;
  score: number;
  weightedContribution: number;
}

export interface DistanceBreakdown {
  distanceKm: number;
  score: number;
  weightedContribution: number;
}

export interface AvailabilityBreakdown {
  stockQuantity: number;
  requestedQuantity: number;
  coverageRatio: number;
  score: number;
  weightedContribution: number;
}

export interface DeliveryBreakdown {
  preparationMinutes: number;
  travelTimeMinutes: number;
  bufferMinutes: number;
  totalMinutes: number;
  estimatedArrivalAt: Date;
  source: DeliveryEstimateSource;
  isFallback: boolean;
  score: number;
  weightedContribution: number;
}

export interface RecommendationResult {
  offerId: string;
  supplierId: string;
  businessName: string;
  overallScore: number;
  price: PriceBreakdown;
  distance: DistanceBreakdown;
  availability: AvailabilityBreakdown;
  delivery: DeliveryBreakdown;
  rating: RatingBreakdown;
  explanation: string[];
}

export interface RecommendationResponse {
  materialId: string;
  materialName: string;
  eligibleCount: number;
  results: RecommendationResult[];
  notice: string | null;
}
