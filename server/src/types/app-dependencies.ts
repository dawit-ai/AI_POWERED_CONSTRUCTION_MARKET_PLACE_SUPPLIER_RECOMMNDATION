import type { AuthService } from '../auth/auth-service.js';
import type { JwtService } from '../auth/jwt-service.js';
import type { Database } from '../db/client.js';
import type { RecommendationService } from '../recommendations/recommendation-service.js';
import type { StoragePaths } from '../services/storage-service.js';

export interface AppDependencies {
  db?: Database;
  jwtService?: JwtService;
  authService?: AuthService;
  secureCookies?: boolean;
  storagePaths?: StoragePaths;
  recommendationService?: RecommendationService;
}
