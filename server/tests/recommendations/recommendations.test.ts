import type { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { JwtService } from '../../src/auth/jwt-service.js';
import type { Database } from '../../src/db/client.js';
import {
  buyerAddresses,
  categories,
  disputes,
  materials,
  orders,
  reviews,
  supplierOffers,
  supplierProfiles,
  users,
} from '../../src/db/schema/index.js';
import { createTestDatabase } from '../helpers/test-db.js';
import { createStubDeliveryEstimator } from '../../src/recommendations/delivery-estimator.js';
import { RecommendationService } from '../../src/recommendations/recommendation-service.js';

async function createSupplier(
  db: Database,
  suffix: string,
  options: {
    approvalStatus?: 'pending' | 'approved';
    accountStatus?: 'active' | 'suspended';
    latitude: number;
    longitude: number;
    radius: number | null;
    deliveryFee: number;
    freeThreshold: number | null;
    price: number;
    stock: number;
    prep: number;
  },
) {
  const [user] = await db
    .insert(users)
    .values({
      email: `supplier-${suffix}@example.com`,
      passwordHash: 'hash',
      role: 'supplier',
      accountStatus: options.accountStatus ?? 'active',
      emailVerifiedAt: new Date(),
    })
    .returning();

  await db.insert(supplierProfiles).values({
    userId: user!.id,
    ownerName: `Owner ${suffix}`,
    businessName: `Business ${suffix}`,
    phone: '0912000000',
    addressDescription: 'Addis Ababa supply yard',
    latitude: String(options.latitude),
    longitude: String(options.longitude),
    tin: `TIN-${suffix}`,
    licenseNumber: `LIC-${suffix}`,
    approvalStatus: options.approvalStatus ?? 'approved',
    approvedAt: (options.approvalStatus ?? 'approved') === 'approved' ? new Date() : null,
    maxDeliveryRadiusKm: options.radius === null ? null : String(options.radius),
    deliveryFee: String(options.deliveryFee),
    freeDeliveryThreshold: options.freeThreshold === null ? null : String(options.freeThreshold),
  });

  const [offer] = await db
    .insert(supplierOffers)
    .values({
      supplierId: user!.id,
      materialId,
      unitPrice: String(options.price),
      stockQuantity: String(options.stock),
      preparationMinutes: options.prep,
      isActive: true,
    })
    .returning();

  return { userId: user!.id, offerId: offer!.id };
}

let materialId: string;

describe('Phase 8 recommendation engine', () => {
  let client: PGlite;
  let db: Database;
  let buyerId: string;
  let addressId: string;
  let supplierA: string;
  let supplierB: string;
  let supplierC: string;

  beforeAll(async () => {
    const testDatabase = await createTestDatabase();
    client = testDatabase.client;
    db = testDatabase.db;

    const [category] = await db
      .insert(categories)
      .values({ name: 'Cement', slug: 'cement' })
      .returning();
    const [material] = await db
      .insert(materials)
      .values({ categoryId: category!.id, name: 'OPC 42.5 Cement', unit: 'bag' })
      .returning();
    materialId = material!.id;

    const [buyer] = await db
      .insert(users)
      .values({
        email: 'buyer-phase8@example.com',
        passwordHash: 'hash',
        role: 'buyer',
        accountStatus: 'active',
        emailVerifiedAt: new Date(),
      })
      .returning();
    buyerId = buyer!.id;

    const [address] = await db
      .insert(buyerAddresses)
      .values({
        buyerId,
        label: 'Site',
        recipientName: 'Buyer',
        phone: '0911000000',
        addressDescription: 'Site address',
        latitude: '0',
        longitude: '0',
        isDefault: true,
      })
      .returning();
    addressId = address!.id;

    supplierA = (
      await createSupplier(db, 'A', {
        latitude: 0,
        longitude: 0.1,
        radius: 50,
        deliveryFee: 100,
        freeThreshold: 20000,
        price: 600,
        stock: 100,
        prep: 60,
      })
    ).userId;
    supplierB = (
      await createSupplier(db, 'B', {
        latitude: 0,
        longitude: 0.2,
        radius: null,
        deliveryFee: 0,
        freeThreshold: null,
        price: 650,
        stock: 100,
        prep: 30,
      })
    ).userId;
    supplierC = (
      await createSupplier(db, 'C', {
        latitude: 0,
        longitude: 0.1,
        radius: 50,
        deliveryFee: 0,
        freeThreshold: null,
        price: 550,
        stock: 20,
        prep: 100,
      })
    ).userId;

    // Excluded suppliers: insufficient stock, outside radius, pending approval, suspended account.
    await createSupplier(db, 'Stock', {
      latitude: 0,
      longitude: 0.1,
      radius: 50,
      deliveryFee: 0,
      freeThreshold: null,
      price: 300,
      stock: 10,
      prep: 30,
    });
    await createSupplier(db, 'Radius', {
      latitude: 0,
      longitude: 1,
      radius: 1,
      deliveryFee: 0,
      freeThreshold: null,
      price: 300,
      stock: 100,
      prep: 30,
    });
    await createSupplier(db, 'Pending', {
      approvalStatus: 'pending',
      latitude: 0,
      longitude: 0.1,
      radius: 50,
      deliveryFee: 0,
      freeThreshold: null,
      price: 300,
      stock: 100,
      prep: 30,
    });
    await createSupplier(db, 'Suspended', {
      accountStatus: 'suspended',
      latitude: 0,
      longitude: 0.1,
      radius: 50,
      deliveryFee: 0,
      freeThreshold: null,
      price: 300,
      stock: 100,
      prep: 30,
    });

    // Reviews for supplier A: two valid, one hidden, one permanently excluded, one open dispute.
    const reviewCases = [
      { rating: 4, hidden: false, excluded: false, openDispute: false },
      { rating: 5, hidden: false, excluded: false, openDispute: false },
      { rating: 1, hidden: true, excluded: false, openDispute: false },
      { rating: 2, hidden: false, excluded: true, openDispute: false },
      { rating: 1, hidden: false, excluded: false, openDispute: true },
    ];

    for (let index = 0; index < reviewCases.length; index += 1) {
      const reviewCase = reviewCases[index]!;
      const [order] = await db
        .insert(orders)
        .values({
          orderNumber: `P8-${index}`,
          buyerId,
          supplierId: supplierA,
          status: 'delivered',
          deliveryRequirement: 'asap',
          deliveryRecipientName: 'Buyer',
          deliveryPhone: '0911000000',
          deliveryAddressDescription: 'Site address',
          deliveryLatitude: '0',
          deliveryLongitude: '0',
          subtotal: '100',
          deliveryFee: '0',
          total: '100',
          responseDeadline: new Date(),
          deliveredAt: new Date(),
        })
        .returning();

      await db.insert(reviews).values({
        orderId: order!.id,
        buyerId,
        supplierId: supplierA,
        rating: reviewCase.rating,
        isHidden: reviewCase.hidden,
        permanentlyExcluded: reviewCase.excluded,
      });

      if (reviewCase.openDispute) {
        await db.insert(disputes).values({
          orderId: order!.id,
          buyerId,
          reason: 'Open dispute',
          status: 'open',
        });
      }
    }
  });

  afterAll(async () => {
    await client.close();
  });

  function createService(now?: Date) {
    return new RecommendationService({
      db,
      deliveryEstimator: createStubDeliveryEstimator({
        travelTimeMinutes: 30,
        ...(now ? { now: () => now } : {}),
      }),
      ...(now ? { now: () => now } : {}),
    });
  }

  it('filters eligibility, applies exact weights and formulas, and explains results', async () => {
    const service = createService(new Date('2026-12-30T08:00:00.000Z'));
    const response = await service.recommend({
      buyerId,
      materialId,
      quantity: 20,
      addressId,
      deliveryRequirement: 'asap',
    });

    expect(response.eligibleCount).toBe(3);
    expect(response.results.map((result) => result.supplierId)).toEqual([
      supplierA,
      supplierC,
      supplierB,
    ]);

    const first = response.results[0]!;
    expect(first.supplierId).toBe(supplierA);
    expect(first.price.totalCost).toBe(12100);
    expect(first.price.score).toBeCloseTo(45, 1);
    expect(first.availability.score).toBe(100);
    expect(first.rating.average).toBe(4.5);
    expect(first.rating.reviewCount).toBe(2);
    expect(first.rating.score).toBe(90);
    expect(first.delivery.totalMinutes).toBe(120);
    expect(first.delivery.score).toBeCloseTo(57.14, 1);
    expect(first.overallScore).toBeCloseTo(75.57, 1);

    const third = response.results[2]!;
    expect(third.supplierId).toBe(supplierB);
    expect(third.price.score).toBe(0);
    expect(third.distance.score).toBe(0);
    expect(third.delivery.score).toBe(100);
    expect(third.rating.average).toBeNull();
    expect(third.rating.score).toBe(50);
    expect(third.rating.display).toBe('No ratings yet');
    expect(third.explanation.join(' ')).toContain('No ratings yet');

    const exactStock = response.results.find((result) => result.supplierId === supplierC)!;
    expect(exactStock.availability.score).toBe(50);
    expect(exactStock.distance.score).toBe(100);
    expect(exactStock.price.score).toBe(100);
    expect(exactStock.overallScore).toBeCloseTo(67.5, 1);
  });

  it('returns no eligible suppliers after the same-day cutoff', async () => {
    const service = createService(new Date('2026-12-30T16:00:00.000Z'));
    const response = await service.recommend({
      buyerId,
      materialId,
      quantity: 20,
      addressId,
      deliveryRequirement: 'today',
    });

    expect(response.eligibleCount).toBe(0);
    expect(response.notice).toContain('Same-day delivery is unavailable');
  });

  it('keeps the public recommendation endpoint disabled until Phase 9', async () => {
    const jwtService = new JwtService('a'.repeat(32), 'b'.repeat(32));
    const app = createApp(
      { apiPrefix: '/api/v1', clientOrigin: 'http://localhost:5173', logRequests: false },
      { db, jwtService },
    );
    const token = jwtService.signAccessToken({
      userId: buyerId,
      role: 'buyer',
      accountStatus: 'active',
      scope: 'normal',
    });

    const response = await request(app)
      .post('/api/v1/recommendations')
      .set('Authorization', `Bearer ${token}`)
      .send({ materialId, quantity: 20, addressId, deliveryRequirement: 'asap' });

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('RECOMMENDATIONS_DISABLED');
  });
});
