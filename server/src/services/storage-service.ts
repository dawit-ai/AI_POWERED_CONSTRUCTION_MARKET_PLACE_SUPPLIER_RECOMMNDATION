import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';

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

export interface StoredFile {
  storedPath: string;
  fileSizeBytes: number;
}

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
  'image/webp': 'webp',
};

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

export function savePrivateLicense(
  paths: StoragePaths,
  file: { buffer: Buffer; mimeType: string },
): StoredFile {
  ensureStorageDirectories(paths);
  const extension = MIME_EXTENSIONS[file.mimeType] ?? 'bin';
  const storedPath = `${randomUUID()}.${extension}`;
  writeFileSync(resolve(paths.privateLicensesDir, storedPath), file.buffer);
  return { storedPath, fileSizeBytes: file.buffer.length };
}

export function savePublicCatalogImage(
  paths: StoragePaths,
  file: { buffer: Buffer; mimeType: string },
): StoredFile {
  ensureStorageDirectories(paths);
  const extension = MIME_EXTENSIONS[file.mimeType] ?? 'bin';
  const storedPath = `${randomUUID()}.${extension}`;
  writeFileSync(resolve(paths.publicCatalogDir, storedPath), file.buffer);
  return { storedPath, fileSizeBytes: file.buffer.length };
}

export function resolvePrivateLicensePath(paths: StoragePaths, storedPath: string): string {
  const target = resolve(paths.privateLicensesDir, storedPath);
  const relativePath = relative(paths.privateLicensesDir, target);

  if (relativePath.startsWith('..') || relativePath === '') {
    throw new Error('Invalid private document path.');
  }

  return target;
}

export function resolvePublicCatalogPath(paths: StoragePaths, storedPath: string): string {
  const target = resolve(paths.publicCatalogDir, storedPath);
  const relativePath = relative(paths.publicCatalogDir, target);

  if (relativePath.startsWith('..') || relativePath === '') {
    throw new Error('Invalid public catalog path.');
  }

  return target;
}
