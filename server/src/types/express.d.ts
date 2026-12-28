import type { AuthPrincipal } from '../auth/types.js';
import type { ValidatedRequest } from '../middleware/validate.js';

declare global {
  namespace Express {
    interface Locals {
      requestId?: string;
      auth?: AuthPrincipal;
      validated?: ValidatedRequest;
    }
  }
}

export {};
