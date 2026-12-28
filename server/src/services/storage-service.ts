import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

export const UPLOAD_RULES = {
  business_license: {
    maxBytes: 5 * 1024 * 1024,
    mimeTypes: ['image/jpeg', 'image/png', 'application/pdf'] as const,
  },
  catalog_image: {
    maxBytes: 2 * 1024 * 1024,
    mimeTypes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  },
} as const;

export type UploadKind = keyof typeof UPLOAD_RULES;

export interface StoragePaths {
  privateLicensesDir: string;
  publicCatalogDir: string;
}

export interface UploadValidationResult {
  valid: boolean;
  reason?: string;
}

export function getStoragePaths(baseDir: string = process.cwd()): StoragePaths {
  return {
    privateLicensesDir: resolve(baseDir, 'uploads/private/licenses'),
    publicCatalogDir: resolve(baseDir, 'uploads/public/catalog'),
  };
}

export function ensureStorageDirectories(paths: StoragePaths = getStoragePaths()): void {
  mkdirSync(paths.privateLicensesDir, { recursive: true });
  mkdirSync(paths.publicCatalogDir, { recursive: true });
}

export function validateUpload(
  kind: UploadKind,
  mimeType: string,
  sizeBytes: number,
): UploadValidationResult {
  const rule = UPLOAD_RULES[kind];

  if (!rule.mimeTypes.includes(mimeType as never)) {
    return { valid: false, reason: 'Unsupported file type.' };
  }

  if (sizeBytes <= 0) {
    return { valid: false, reason: 'File must not be empty.' };
  }

  if (sizeBytes > rule.maxBytes) {
    return { valid: false, reason: 'File exceeds the maximum allowed size.' };
  }

  return { valid: true };
}
