import { and, asc, desc, eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { buyerAddresses } from '../db/schema/index.js';
import { AppError } from '../utils/app-error.js';

type AddressRow = typeof buyerAddresses.$inferSelect;

export interface CreateAddressInput {
  label: string;
  recipientName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
  isDefault?: boolean;
}

export interface UpdateAddressInput {
  label: string;
  recipientName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
  isDefault?: boolean;
}

export interface AddressView {
  id: string;
  buyerId: string;
  label: string;
  recipientName: string;
  phone: string;
  addressDescription: string;
  latitude: number;
  longitude: number;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

function toAddressView(row: AddressRow): AddressView {
  return {
    ...row,
    latitude: Number(row.latitude),
    longitude: Number(row.longitude),
  };
}

export async function listBuyerAddresses(db: Database, buyerId: string): Promise<AddressView[]> {
  const rows = await db
    .select()
    .from(buyerAddresses)
    .where(eq(buyerAddresses.buyerId, buyerId))
    .orderBy(desc(buyerAddresses.isDefault), desc(buyerAddresses.createdAt));

  return rows.map(toAddressView);
}

export async function createBuyerAddress(
  db: Database,
  buyerId: string,
  input: CreateAddressInput,
): Promise<AddressView> {
  const now = new Date();
  const existing = await db
    .select({ id: buyerAddresses.id })
    .from(buyerAddresses)
    .where(eq(buyerAddresses.buyerId, buyerId));
  const shouldBeDefault = input.isDefault === true || existing.length === 0;

  const [address] = await db.transaction(async (tx) => {
    if (shouldBeDefault) {
      await tx
        .update(buyerAddresses)
        .set({ isDefault: false, updatedAt: now })
        .where(eq(buyerAddresses.buyerId, buyerId));
    }

    return tx
      .insert(buyerAddresses)
      .values({
        buyerId,
        label: input.label.trim(),
        recipientName: input.recipientName.trim(),
        phone: input.phone.trim(),
        addressDescription: input.addressDescription.trim(),
        latitude: String(input.latitude),
        longitude: String(input.longitude),
        isDefault: shouldBeDefault,
      })
      .returning();
  });

  if (!address) {
    throw new AppError(500, 'ADDRESS_CREATE_FAILED', 'Unable to create address.');
  }
  return toAddressView(address);
}

export async function updateBuyerAddress(
  db: Database,
  buyerId: string,
  addressId: string,
  input: UpdateAddressInput,
): Promise<AddressView> {
  const [existing] = await db
    .select()
    .from(buyerAddresses)
    .where(and(eq(buyerAddresses.id, addressId), eq(buyerAddresses.buyerId, buyerId)))
    .limit(1);
  if (!existing) {
    throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  }

  const now = new Date();
  const [address] = await db.transaction(async (tx) => {
    if (input.isDefault === true) {
      await tx
        .update(buyerAddresses)
        .set({ isDefault: false, updatedAt: now })
        .where(eq(buyerAddresses.buyerId, buyerId));
    }

    return tx
      .update(buyerAddresses)
      .set({
        label: input.label.trim(),
        recipientName: input.recipientName.trim(),
        phone: input.phone.trim(),
        addressDescription: input.addressDescription.trim(),
        latitude: String(input.latitude),
        longitude: String(input.longitude),
        ...(input.isDefault !== undefined ? { isDefault: input.isDefault } : {}),
        updatedAt: now,
      })
      .where(eq(buyerAddresses.id, addressId))
      .returning();
  });

  if (!address) {
    throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  }
  return toAddressView(address);
}

export async function setDefaultBuyerAddress(
  db: Database,
  buyerId: string,
  addressId: string,
): Promise<AddressView> {
  const [existing] = await db
    .select()
    .from(buyerAddresses)
    .where(and(eq(buyerAddresses.id, addressId), eq(buyerAddresses.buyerId, buyerId)))
    .limit(1);
  if (!existing) {
    throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  }

  const now = new Date();
  const [address] = await db.transaction(async (tx) => {
    await tx
      .update(buyerAddresses)
      .set({ isDefault: false, updatedAt: now })
      .where(eq(buyerAddresses.buyerId, buyerId));

    return tx
      .update(buyerAddresses)
      .set({ isDefault: true, updatedAt: now })
      .where(eq(buyerAddresses.id, addressId))
      .returning();
  });

  if (!address) {
    throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  }
  return toAddressView(address);
}

export async function deleteBuyerAddress(
  db: Database,
  buyerId: string,
  addressId: string,
): Promise<void> {
  const [existing] = await db
    .select()
    .from(buyerAddresses)
    .where(and(eq(buyerAddresses.id, addressId), eq(buyerAddresses.buyerId, buyerId)))
    .limit(1);
  if (!existing) {
    throw new AppError(404, 'ADDRESS_NOT_FOUND', 'Address not found.');
  }

  await db.transaction(async (tx) => {
    await tx.delete(buyerAddresses).where(eq(buyerAddresses.id, addressId));

    if (existing.isDefault) {
      const [replacement] = await tx
        .select({ id: buyerAddresses.id })
        .from(buyerAddresses)
        .where(eq(buyerAddresses.buyerId, buyerId))
        .orderBy(asc(buyerAddresses.createdAt))
        .limit(1);

      if (replacement) {
        await tx
          .update(buyerAddresses)
          .set({ isDefault: true, updatedAt: new Date() })
          .where(eq(buyerAddresses.id, replacement.id));
      }
    }
  });
}
