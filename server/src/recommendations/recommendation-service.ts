import { and, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import {
  buyerAddresses,
  disputes,
  materials,
  reviews,
  supplierOffers,
  supplierProfiles,
  users,
} from '../db/schema/index.js';
import { AppError } from '../utils/app-error.js';
import { haversineDistanceKm } from '../utils/haversine.js';
import type {
  DeliveryBreakdown,
  DeliveryEstimator,
  RecommendationRequest,
  RecommendationResponse,
  RecommendationResult,
  RatingBreakdown,
} from './recommendation-types.js';

const WEIGHTS = {
  price: 0.3,
  distance: 0.2,
  availability: 0.2,
  delivery: 0.15,
  rating: 0.15,
} as const;

const ETHIOPIA_OFFSET_MS = 3 * 60 * 60 * 1000;

interface RecommendationServiceOptions {
  db: Database;
  deliveryEstimator: DeliveryEstimator;
  now?: () => Date;
}

interface RawEligible {
  offerId: string;
  supplierId: string;
  businessName: string;
  unitPrice: number;
  stockQuantity: number;
  preparationMinutes: number;
  deliveryFee: number;
  freeDeliveryThreshold: number | null;
  maxDeliveryRadiusKm: number | null;
  supplierLatitude: number;
  supplierLongitude: number;
  buyerLatitude: number;
  buyerLongitude: number;
  distanceKm: number;
  subtotal: number;
  totalCost: number;
  delivery: DeliveryBreakdown;
  rating: RatingBreakdown;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function findMinMax(values: number[]): { min: number; max: number } {
  return { min: Math.min(...values), max: Math.max(...values) };
}

function normalizeLower(value: number, min: number, max: number): number {
  if (max === min) {
    return 100;
  }
  return ((max - value) / (max - min)) * 100;
}

function availabilityScore(coverageRatio: number): number {
  return Math.min(100, 50 + (coverageRatio - 1) * 50);
}

function getTodayCutoffUtc(now: Date): Date {
  const ethiopiaNow = new Date(now.getTime() + ETHIOPIA_OFFSET_MS);
  const cutoffUtc = Date.UTC(
    ethiopiaNow.getUTCFullYear(),
    ethiopiaNow.getUTCMonth(),
    ethiopiaNow.getUTCDate(),
    18,
    0,
    0,
  );
  return new Date(cutoffUtc - ETHIOPIA_OFFSET_MS);
}

export class RecommendationService {
  private readonly db: Database;
  private readonly deliveryEstimator: DeliveryEstimator;
  private readonly now: () => Date;

  constructor(options: RecommendationServiceOptions) {
    this.db = options.db;
    this.deliveryEstimator = options.deliveryEstimator;
    this.now = options.now ?? (() => new Date());
  }

  async recommend(request: RecommendationRequest): Promise<RecommendationResponse> {
    const [material] = await this.db
      .select({ id: materials.id, name: materials.name, isArchived: materials.isArchived })
      .from(materials)
      .where(eq(materials.id, request.materialId))
      .limit(1);

    if (!material || material.isArchived) {
      throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material not found.');
    }

    const [address] = await this.db
      .select()
      .from(buyerAddresses)
      .where(
        and(
          eq(buyerAddresses.id, request.addressId),
          eq(buyerAddresses.buyerId, request.buyerId),
        ),
      )
      .limit(1);

    if (!address) {
      throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Delivery address not found.');
    }

    const now = this.now();
    let deadline: Date | null = null;
    let notice: string | null = null;

    if (request.deliveryRequirement === 'today') {
      deadline = getTodayCutoffUtc(now);
      if (now >= deadline) {
        notice = 'Same-day delivery is unavailable after 18:00 Ethiopia time.';
      }
    } else if (request.deliveryRequirement === 'scheduled') {
      if (!request.deliveryWindowEndAt) {
        throw new AppError(
          422,
          'DELIVERY_WINDOW_REQUIRED',
          'A requested delivery window end is required for scheduled delivery.',
        );
      }
      deadline = request.deliveryWindowEndAt;
    }

    const offers = await this.db
      .select({
        offerId: supplierOffers.id,
        supplierId: supplierOffers.supplierId,
        businessName: supplierProfiles.businessName,
        unitPrice: supplierOffers.unitPrice,
        stockQuantity: supplierOffers.stockQuantity,
        preparationMinutes: supplierOffers.preparationMinutes,
        deliveryFee: supplierProfiles.deliveryFee,
        freeDeliveryThreshold: supplierProfiles.freeDeliveryThreshold,
        maxDeliveryRadiusKm: supplierProfiles.maxDeliveryRadiusKm,
        supplierLatitude: supplierProfiles.latitude,
        supplierLongitude: supplierProfiles.longitude,
      })
      .from(supplierOffers)
      .innerJoin(users, eq(supplierOffers.supplierId, users.id))
      .innerJoin(supplierProfiles, eq(supplierOffers.supplierId, supplierProfiles.userId))
      .where(
        and(
          eq(supplierOffers.materialId, request.materialId),
          eq(supplierOffers.isActive, true),
          eq(users.accountStatus, 'active'),
          eq(supplierProfiles.approvalStatus, 'approved'),
        ),
      );

    const eligible: RawEligible[] = [];
    const buyerLocation = {
      latitude: Number(address.latitude),
      longitude: Number(address.longitude),
    };

    for (const offer of offers) {
      const stockQuantity = Number(offer.stockQuantity);
      if (stockQuantity < request.quantity) {
        continue;
      }

      const supplierLocation = {
        latitude: Number(offer.supplierLatitude),
        longitude: Number(offer.supplierLongitude),
      };
      const distanceKm = haversineDistanceKm(supplierLocation, buyerLocation);
      const radius = offer.maxDeliveryRadiusKm === null ? null : Number(offer.maxDeliveryRadiusKm);
      if (radius !== null && distanceKm > radius) {
        continue;
      }

      const deliveryEstimate = await this.deliveryEstimator.estimate({
        supplierLocation,
        buyerLocation,
        preparationMinutes: offer.preparationMinutes,
        deliveryRequirement: request.deliveryRequirement,
      });

      if (deadline && deliveryEstimate.estimatedArrivalAt > deadline) {
        continue;
      }

      const unitPrice = Number(offer.unitPrice);
      const subtotal = unitPrice * request.quantity;
      const deliveryFee =
        offer.freeDeliveryThreshold !== null &&
        subtotal >= Number(offer.freeDeliveryThreshold)
          ? 0
          : Number(offer.deliveryFee);

      const rating = await this.getRating(offer.supplierId);

      eligible.push({
        offerId: offer.offerId,
        supplierId: offer.supplierId,
        businessName: offer.businessName,
        unitPrice,
        stockQuantity,
        preparationMinutes: offer.preparationMinutes,
        deliveryFee,
        freeDeliveryThreshold:
          offer.freeDeliveryThreshold === null ? null : Number(offer.freeDeliveryThreshold),
        maxDeliveryRadiusKm: radius,
        supplierLatitude: supplierLocation.latitude,
        supplierLongitude: supplierLocation.longitude,
        buyerLatitude: buyerLocation.latitude,
        buyerLongitude: buyerLocation.longitude,
        distanceKm,
        subtotal,
        totalCost: subtotal + deliveryFee,
        delivery: {
          preparationMinutes: deliveryEstimate.preparationMinutes,
          travelTimeMinutes: deliveryEstimate.travelTimeMinutes,
          bufferMinutes: deliveryEstimate.bufferMinutes,
          totalMinutes: deliveryEstimate.totalMinutes,
          estimatedArrivalAt: deliveryEstimate.estimatedArrivalAt,
          source: deliveryEstimate.source,
          isFallback: deliveryEstimate.isFallback,
          score: 0,
          weightedContribution: 0,
        },
        rating,
      });
    }

    if (eligible.length === 0) {
      return {
        materialId: material.id,
        materialName: material.name,
        eligibleCount: 0,
        results: [],
        notice,
      };
    }

    const priceStats = findMinMax(eligible.map((item) => item.totalCost));
    const distanceStats = findMinMax(eligible.map((item) => item.distanceKm));
    const deliveryStats = findMinMax(eligible.map((item) => item.delivery.totalMinutes));

    const results: RecommendationResult[] = eligible.map((item) => {
      const priceScore = normalizeLower(item.totalCost, priceStats.min, priceStats.max);
      const distanceScore = normalizeLower(item.distanceKm, distanceStats.min, distanceStats.max);
      const deliveryScore = normalizeLower(
        item.delivery.totalMinutes,
        deliveryStats.min,
        deliveryStats.max,
      );
      const coverageRatio = item.stockQuantity / request.quantity;
      const availability = availabilityScore(coverageRatio);
      const ratingScore = item.rating.score;

      const priceContribution = priceScore * WEIGHTS.price;
      const distanceContribution = distanceScore * WEIGHTS.distance;
      const availabilityContribution = availability * WEIGHTS.availability;
      const deliveryContribution = deliveryScore * WEIGHTS.delivery;
      const ratingContribution = ratingScore * WEIGHTS.rating;
      const overallScore = round2(
        priceContribution +
          distanceContribution +
          availabilityContribution +
          deliveryContribution +
          ratingContribution,
      );

      const delivery: DeliveryBreakdown = {
        ...item.delivery,
        score: round2(deliveryScore),
        weightedContribution: round2(deliveryContribution),
      };

      return {
        offerId: item.offerId,
        supplierId: item.supplierId,
        businessName: item.businessName,
        overallScore,
        price: {
          unitPrice: item.unitPrice,
          subtotal: round2(item.subtotal),
          deliveryFee: round2(item.deliveryFee),
          totalCost: round2(item.totalCost),
          score: round2(priceScore),
          weightedContribution: round2(priceContribution),
        },
        distance: {
          distanceKm: round2(item.distanceKm),
          score: round2(distanceScore),
          weightedContribution: round2(distanceContribution),
        },
        availability: {
          stockQuantity: item.stockQuantity,
          requestedQuantity: request.quantity,
          coverageRatio: round2(coverageRatio),
          score: round2(availability),
          weightedContribution: round2(availabilityContribution),
        },
        delivery,
        rating: {
          ...item.rating,
          weightedContribution: round2(ratingContribution),
        },
        explanation: [
          `Price: total estimated cost is ${round2(item.totalCost).toFixed(2)} (score ${round2(priceScore).toFixed(2)}, weight 30%).`,
          `Distance: ${round2(item.distanceKm).toFixed(2)} km straight-line (score ${round2(distanceScore).toFixed(2)}, weight 20%).`,
          `Availability: ${coverageRatio.toFixed(2)}x requested quantity (score ${round2(availability).toFixed(2)}, weight 20%).`,
          `Delivery time: ${item.delivery.totalMinutes} minutes including a ${item.delivery.bufferMinutes}-minute buffer (score ${round2(deliveryScore).toFixed(2)}, weight 15%).`,
          item.rating.average === null
            ? 'Supplier rating: No ratings yet; a neutral score of 50 is used for ranking only.'
            : `Supplier rating: ${item.rating.average.toFixed(2)} from ${item.rating.reviewCount} reviews (score ${item.rating.score.toFixed(2)}, weight 15%).`,
        ],
      };
    });

    results.sort((a, b) => b.overallScore - a.overallScore || a.price.totalCost - b.price.totalCost);

    return {
      materialId: material.id,
      materialName: material.name,
      eligibleCount: results.length,
      results,
      notice,
    };
  }

  private async getRating(supplierId: string): Promise<RatingBreakdown> {
    const rows = await this.db
      .select({
        rating: reviews.rating,
        isHidden: reviews.isHidden,
        permanentlyExcluded: reviews.permanentlyExcluded,
        disputeStatus: disputes.status,
      })
      .from(reviews)
      .leftJoin(disputes, eq(reviews.orderId, disputes.orderId))
      .where(eq(reviews.supplierId, supplierId));

    const included = rows.filter(
      (row) =>
        !row.isHidden &&
        !row.permanentlyExcluded &&
        row.disputeStatus !== 'open',
    );

    if (included.length === 0) {
      return {
        average: null,
        reviewCount: 0,
        score: 50,
        weightedContribution: 0,
        display: 'No ratings yet',
      };
    }

    const average =
      included.reduce((total, row) => total + row.rating, 0) / included.length;
    const score = (average / 5) * 100;

    return {
      average: round2(average),
      reviewCount: included.length,
      score: round2(score),
      weightedContribution: 0,
      display: average.toFixed(1),
    };
  }
}
