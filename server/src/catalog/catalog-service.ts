import { and, asc, desc, eq, ilike } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import {
  categories,
  materialProposals,
  materials,
  supplierOffers,
  supplierProfiles,
  users,
} from '../db/schema/index.js';
import {
  savePublicCatalogImage,
  type StoragePaths,
} from '../services/storage-service.js';
import { recordAdminAudit } from '../services/audit-service.js';
import { AppError } from '../utils/app-error.js';

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
  return slug || 'category';
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}

export interface CreateCategoryInput {
  name: string;
  description?: string | null;
}

export interface UpdateCategoryInput {
  name?: string;
  description?: string | null;
}

export interface CreateMaterialInput {
  categoryId: string;
  name: string;
  description?: string | null;
  unit: string;
  brand?: string | null;
  grade?: string | null;
}

export interface UpdateMaterialInput {
  categoryId?: string;
  name?: string;
  description?: string | null;
  unit?: string;
  brand?: string | null;
  grade?: string | null;
}

export interface CreateProposalInput {
  categoryId: string;
  proposedName: string;
  description?: string | null;
  unit: string;
  brand?: string | null;
  grade?: string | null;
}

export interface CreateOfferInput {
  materialId: string;
  unitPrice: number;
  stockQuantity: number;
  preparationMinutes: number;
}

export interface UpdateOfferInput {
  unitPrice?: number;
  stockQuantity?: number;
  preparationMinutes?: number;
}

export async function listCategories(db: Database) {
  return db.select().from(categories).orderBy(asc(categories.name));
}

export async function createCategory(db: Database, adminId: string, input: CreateCategoryInput) {
  try {
    const [category] = await db
      .insert(categories)
      .values({
        name: input.name.trim(),
        slug: slugify(input.name),
        description: input.description?.trim() || null,
      })
      .returning();

    if (!category) {
      throw new AppError(500, 'CATEGORY_CREATE_FAILED', 'Unable to create category.');
    }

    await recordAdminAudit(db, {
      adminId,
      action: 'category.created',
      entityType: 'category',
      entityId: category.id,
      reason: 'Category created.',
    });
    return category;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(409, 'CATEGORY_EXISTS', 'A category with this name already exists.');
    }
    throw error;
  }
}

export async function updateCategory(
  db: Database,
  adminId: string,
  categoryId: string,
  input: UpdateCategoryInput,
) {
  const [category] = await db
    .update(categories)
    .set({
      ...(input.name !== undefined ? { name: input.name.trim(), slug: slugify(input.name) } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(categories.id, categoryId))
    .returning();

  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'category.updated',
    entityType: 'category',
    entityId: categoryId,
    reason: 'Category updated.',
  });
  return category;
}

export async function listMaterials(
  db: Database,
  options: { includeArchived?: boolean; search?: string; categoryId?: string } = {},
) {
  const conditions = [];
  if (!options.includeArchived) {
    conditions.push(eq(materials.isArchived, false));
  }
  if (options.categoryId) {
    conditions.push(eq(materials.categoryId, options.categoryId));
  }
  if (options.search?.trim()) {
    conditions.push(ilike(materials.name, `%${options.search.trim()}%`));
  }

  const rows = await db
    .select({
      id: materials.id,
      categoryId: materials.categoryId,
      categoryName: categories.name,
      name: materials.name,
      description: materials.description,
      unit: materials.unit,
      brand: materials.brand,
      grade: materials.grade,
      imagePath: materials.imagePath,
      isArchived: materials.isArchived,
      archivedAt: materials.archivedAt,
      createdAt: materials.createdAt,
      updatedAt: materials.updatedAt,
    })
    .from(materials)
    .leftJoin(categories, eq(materials.categoryId, categories.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(asc(materials.name));

  return rows.map((row) => ({
    ...row,
    imageUrl: row.imagePath ? `/api/v1/catalog/materials/${row.id}/image` : null,
  }));
}

export async function createMaterial(db: Database, adminId: string, input: CreateMaterialInput) {
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, input.categoryId))
    .limit(1);
  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }

  const [material] = await db
    .insert(materials)
    .values({
      categoryId: input.categoryId,
      name: input.name.trim(),
      description: input.description?.trim() || null,
      unit: input.unit.trim(),
      brand: input.brand?.trim() || null,
      grade: input.grade?.trim() || null,
    })
    .returning();

  if (!material) {
    throw new AppError(500, 'MATERIAL_CREATE_FAILED', 'Unable to create material.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'material.created',
    entityType: 'material',
    entityId: material.id,
    reason: 'Material created.',
  });
  return material;
}

export async function updateMaterial(
  db: Database,
  adminId: string,
  materialId: string,
  input: UpdateMaterialInput,
) {
  if (input.categoryId) {
    const [category] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, input.categoryId))
      .limit(1);
    if (!category) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
    }
  }

  const [material] = await db
    .update(materials)
    .set({
      ...(input.categoryId ? { categoryId: input.categoryId } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.unit !== undefined ? { unit: input.unit.trim() } : {}),
      ...(input.brand !== undefined ? { brand: input.brand?.trim() || null } : {}),
      ...(input.grade !== undefined ? { grade: input.grade?.trim() || null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(materials.id, materialId))
    .returning();

  if (!material) {
    throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material not found.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'material.updated',
    entityType: 'material',
    entityId: materialId,
    reason: 'Material updated.',
  });
  return material;
}

export async function archiveMaterial(db: Database, adminId: string, materialId: string) {
  const now = new Date();
  const [material] = await db.transaction(async (tx) => {
    const [updated] = await tx
      .update(materials)
      .set({ isArchived: true, archivedAt: now, updatedAt: now })
      .where(eq(materials.id, materialId))
      .returning();

    await tx
      .update(supplierOffers)
      .set({
        isActive: false,
        deactivatedAt: now,
        deactivationReason: 'material_archived',
        updatedAt: now,
      })
      .where(and(eq(supplierOffers.materialId, materialId), eq(supplierOffers.isActive, true)));

    return [updated];
  });

  if (!material) {
    throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material not found.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'material.archived',
    entityType: 'material',
    entityId: materialId,
    reason: 'Material archived and active offers deactivated.',
  });
  return material;
}

export async function restoreMaterial(db: Database, adminId: string, materialId: string) {
  const [material] = await db
    .update(materials)
    .set({ isArchived: false, archivedAt: null, updatedAt: new Date() })
    .where(eq(materials.id, materialId))
    .returning();

  if (!material) {
    throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material not found.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'material.restored',
    entityType: 'material',
    entityId: materialId,
    reason: 'Material restored. Existing offers remain inactive until reactivated.',
  });
  return material;
}

export async function uploadMaterialImage(
  db: Database,
  storagePaths: StoragePaths,
  adminId: string,
  materialId: string,
  file: { buffer: Buffer; mimeType: string },
) {
  const [material] = await db
    .select({ id: materials.id })
    .from(materials)
    .where(eq(materials.id, materialId))
    .limit(1);
  if (!material) {
    throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material not found.');
  }

  const stored = savePublicCatalogImage(storagePaths, file);
  const [updated] = await db
    .update(materials)
    .set({ imagePath: stored.storedPath, updatedAt: new Date() })
    .where(eq(materials.id, materialId))
    .returning();

  await recordAdminAudit(db, {
    adminId,
    action: 'material.image_uploaded',
    entityType: 'material',
    entityId: materialId,
    reason: 'Catalog material image uploaded.',
  });
  return updated;
}

export async function getMaterialImage(db: Database, materialId: string) {
  const [material] = await db
    .select({ imagePath: materials.imagePath, isArchived: materials.isArchived })
    .from(materials)
    .where(eq(materials.id, materialId))
    .limit(1);
  if (!material || !material.imagePath) {
    throw new AppError(404, 'IMAGE_NOT_FOUND', 'Material image not found.');
  }
  return material;
}

export async function listProposals(
  db: Database,
  status?: 'pending' | 'approved' | 'rejected',
) {
  const rows = await db
    .select({
      id: materialProposals.id,
      supplierId: materialProposals.supplierId,
      supplierBusinessName: supplierProfiles.businessName,
      supplierEmail: users.email,
      categoryId: materialProposals.categoryId,
      categoryName: categories.name,
      proposedName: materialProposals.proposedName,
      description: materialProposals.description,
      unit: materialProposals.unit,
      brand: materialProposals.brand,
      grade: materialProposals.grade,
      status: materialProposals.status,
      rejectionReason: materialProposals.rejectionReason,
      createdMaterialId: materialProposals.createdMaterialId,
      reviewedAt: materialProposals.reviewedAt,
      createdAt: materialProposals.createdAt,
    })
    .from(materialProposals)
    .leftJoin(supplierProfiles, eq(materialProposals.supplierId, supplierProfiles.userId))
    .leftJoin(users, eq(materialProposals.supplierId, users.id))
    .leftJoin(categories, eq(materialProposals.categoryId, categories.id))
    .where(status ? eq(materialProposals.status, status) : undefined)
    .orderBy(desc(materialProposals.createdAt));

  return rows;
}

export async function listSupplierProposals(db: Database, supplierId: string) {
  return db
    .select()
    .from(materialProposals)
    .where(eq(materialProposals.supplierId, supplierId))
    .orderBy(desc(materialProposals.createdAt));
}

export async function createProposal(
  db: Database,
  supplierId: string,
  input: CreateProposalInput,
) {
  const [category] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.id, input.categoryId))
    .limit(1);
  if (!category) {
    throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
  }

  const [proposal] = await db
    .insert(materialProposals)
    .values({
      supplierId,
      categoryId: input.categoryId,
      proposedName: input.proposedName.trim(),
      description: input.description?.trim() || null,
      unit: input.unit.trim(),
      brand: input.brand?.trim() || null,
      grade: input.grade?.trim() || null,
    })
    .returning();

  if (!proposal) {
    throw new AppError(500, 'PROPOSAL_CREATE_FAILED', 'Unable to create material proposal.');
  }
  return proposal;
}

export async function approveProposal(db: Database, adminId: string, proposalId: string) {
  const [proposal] = await db
    .select()
    .from(materialProposals)
    .where(eq(materialProposals.id, proposalId))
    .limit(1);
  if (!proposal) {
    throw new AppError(404, 'PROPOSAL_NOT_FOUND', 'Material proposal not found.');
  }
  if (proposal.status !== 'pending') {
    throw new AppError(409, 'PROPOSAL_ALREADY_REVIEWED', 'This proposal has already been reviewed.');
  }
  if (!proposal.categoryId) {
    throw new AppError(409, 'CATEGORY_REQUIRED', 'A category is required before approval.');
  }

  const now = new Date();
  const material = await db.transaction(async (tx) => {
    const [created] = await tx
      .insert(materials)
      .values({
        categoryId: proposal.categoryId!,
        name: proposal.proposedName,
        description: proposal.description,
        unit: proposal.unit,
        brand: proposal.brand,
        grade: proposal.grade,
      })
      .returning();

    await tx
      .update(materialProposals)
      .set({
        status: 'approved',
        reviewedByUserId: adminId,
        reviewedAt: now,
        createdMaterialId: created?.id,
        rejectionReason: null,
        updatedAt: now,
      })
      .where(eq(materialProposals.id, proposalId));

    return created;
  });

  if (!material) {
    throw new AppError(500, 'MATERIAL_CREATE_FAILED', 'Unable to create material from proposal.');
  }

  await recordAdminAudit(db, {
    adminId,
    action: 'material_proposal.approved',
    entityType: 'material_proposal',
    entityId: proposalId,
    reason: 'Supplier material proposal approved.',
  });
  return material;
}

export async function rejectProposal(
  db: Database,
  adminId: string,
  proposalId: string,
  reason: string,
) {
  const [proposal] = await db
    .select()
    .from(materialProposals)
    .where(eq(materialProposals.id, proposalId))
    .limit(1);
  if (!proposal) {
    throw new AppError(404, 'PROPOSAL_NOT_FOUND', 'Material proposal not found.');
  }
  if (proposal.status !== 'pending') {
    throw new AppError(409, 'PROPOSAL_ALREADY_REVIEWED', 'This proposal has already been reviewed.');
  }

  const [updated] = await db
    .update(materialProposals)
    .set({
      status: 'rejected',
      reviewedByUserId: adminId,
      reviewedAt: new Date(),
      rejectionReason: reason.trim(),
      updatedAt: new Date(),
    })
    .where(eq(materialProposals.id, proposalId))
    .returning();

  await recordAdminAudit(db, {
    adminId,
    action: 'material_proposal.rejected',
    entityType: 'material_proposal',
    entityId: proposalId,
    reason: reason.trim(),
  });
  return updated;
}

export async function listSupplierOffers(db: Database, supplierId: string) {
  const rows = await db
    .select({
      id: supplierOffers.id,
      supplierId: supplierOffers.supplierId,
      materialId: supplierOffers.materialId,
      materialName: materials.name,
      materialUnit: materials.unit,
      categoryName: categories.name,
      unitPrice: supplierOffers.unitPrice,
      stockQuantity: supplierOffers.stockQuantity,
      preparationMinutes: supplierOffers.preparationMinutes,
      isActive: supplierOffers.isActive,
      deactivatedAt: supplierOffers.deactivatedAt,
      deactivationReason: supplierOffers.deactivationReason,
      createdAt: supplierOffers.createdAt,
      updatedAt: supplierOffers.updatedAt,
    })
    .from(supplierOffers)
    .leftJoin(materials, eq(supplierOffers.materialId, materials.id))
    .leftJoin(categories, eq(materials.categoryId, categories.id))
    .where(eq(supplierOffers.supplierId, supplierId))
    .orderBy(desc(supplierOffers.updatedAt));

  return rows.map((row) => ({
    ...row,
    unitPrice: Number(row.unitPrice),
    stockQuantity: Number(row.stockQuantity),
  }));
}

export async function createOffer(db: Database, supplierId: string, input: CreateOfferInput) {
  const [material] = await db
    .select({ id: materials.id, isArchived: materials.isArchived })
    .from(materials)
    .where(eq(materials.id, input.materialId))
    .limit(1);
  if (!material) {
    throw new AppError(404, 'MATERIAL_NOT_FOUND', 'Material not found.');
  }
  if (material.isArchived) {
    throw new AppError(409, 'MATERIAL_ARCHIVED', 'Archived materials cannot receive new offers.');
  }

  const [existing] = await db
    .select({ id: supplierOffers.id })
    .from(supplierOffers)
    .where(
      and(
        eq(supplierOffers.supplierId, supplierId),
        eq(supplierOffers.materialId, input.materialId),
        eq(supplierOffers.isActive, true),
      ),
    )
    .limit(1);
  if (existing) {
    throw new AppError(
      409,
      'ACTIVE_OFFER_EXISTS',
      'You already have an active offer for this material.',
    );
  }

  try {
    const [offer] = await db
      .insert(supplierOffers)
      .values({
        supplierId,
        materialId: input.materialId,
        unitPrice: String(input.unitPrice),
        stockQuantity: String(input.stockQuantity),
        preparationMinutes: input.preparationMinutes,
      })
      .returning();
    if (!offer) {
      throw new AppError(500, 'OFFER_CREATE_FAILED', 'Unable to create offer.');
    }
    return offer;
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(
        409,
        'ACTIVE_OFFER_EXISTS',
        'You already have an active offer for this material.',
      );
    }
    throw error;
  }
}

export async function updateOffer(
  db: Database,
  supplierId: string,
  offerId: string,
  input: UpdateOfferInput,
) {
  const [offer] = await db
    .update(supplierOffers)
    .set({
      ...(input.unitPrice !== undefined ? { unitPrice: String(input.unitPrice) } : {}),
      ...(input.stockQuantity !== undefined
        ? { stockQuantity: String(input.stockQuantity) }
        : {}),
      ...(input.preparationMinutes !== undefined
        ? { preparationMinutes: input.preparationMinutes }
        : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(supplierOffers.id, offerId), eq(supplierOffers.supplierId, supplierId)))
    .returning();

  if (!offer) {
    throw new AppError(404, 'OFFER_NOT_FOUND', 'Offer not found.');
  }
  return offer;
}

export async function deactivateOffer(
  db: Database,
  supplierId: string,
  offerId: string,
  reason?: string,
) {
  const [offer] = await db
    .update(supplierOffers)
    .set({
      isActive: false,
      deactivatedAt: new Date(),
      deactivationReason: reason?.trim() || 'supplier_deactivated',
      updatedAt: new Date(),
    })
    .where(and(eq(supplierOffers.id, offerId), eq(supplierOffers.supplierId, supplierId)))
    .returning();

  if (!offer) {
    throw new AppError(404, 'OFFER_NOT_FOUND', 'Offer not found.');
  }
  return offer;
}

export async function activateOffer(db: Database, supplierId: string, offerId: string) {
  const [offer] = await db
    .select()
    .from(supplierOffers)
    .where(and(eq(supplierOffers.id, offerId), eq(supplierOffers.supplierId, supplierId)))
    .limit(1);
  if (!offer) {
    throw new AppError(404, 'OFFER_NOT_FOUND', 'Offer not found.');
  }
  if (offer.isActive) {
    throw new AppError(409, 'OFFER_ALREADY_ACTIVE', 'This offer is already active.');
  }

  const [material] = await db
    .select({ isArchived: materials.isArchived })
    .from(materials)
    .where(eq(materials.id, offer.materialId))
    .limit(1);
  if (!material || material.isArchived) {
    throw new AppError(409, 'MATERIAL_ARCHIVED', 'Archived materials cannot be activated.');
  }

  const [other] = await db
    .select({ id: supplierOffers.id })
    .from(supplierOffers)
    .where(
      and(
        eq(supplierOffers.supplierId, supplierId),
        eq(supplierOffers.materialId, offer.materialId),
        eq(supplierOffers.isActive, true),
      ),
    )
    .limit(1);
  if (other) {
    throw new AppError(
      409,
      'ACTIVE_OFFER_EXISTS',
      'You already have an active offer for this material.',
    );
  }

  const [updated] = await db
    .update(supplierOffers)
    .set({
      isActive: true,
      deactivatedAt: null,
      deactivationReason: null,
      updatedAt: new Date(),
    })
    .where(eq(supplierOffers.id, offerId))
    .returning();
  return updated;
}

export async function listPublicOffers(db: Database, materialId: string) {
  const rows = await db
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
    })
    .from(supplierOffers)
    .innerJoin(materials, eq(supplierOffers.materialId, materials.id))
    .innerJoin(supplierProfiles, eq(supplierOffers.supplierId, supplierProfiles.userId))
    .innerJoin(users, eq(supplierOffers.supplierId, users.id))
    .where(
      and(
        eq(supplierOffers.materialId, materialId),
        eq(supplierOffers.isActive, true),
        eq(materials.isArchived, false),
        eq(supplierProfiles.approvalStatus, 'approved'),
        eq(users.accountStatus, 'active'),
      ),
    )
    .orderBy(asc(supplierOffers.unitPrice));

  return rows.map((row) => ({
    ...row,
    unitPrice: Number(row.unitPrice),
    stockQuantity: Number(row.stockQuantity),
    deliveryFee: Number(row.deliveryFee),
    freeDeliveryThreshold:
      row.freeDeliveryThreshold === null ? null : Number(row.freeDeliveryThreshold),
    maxDeliveryRadiusKm:
      row.maxDeliveryRadiusKm === null ? null : Number(row.maxDeliveryRadiusKm),
  }));
}
