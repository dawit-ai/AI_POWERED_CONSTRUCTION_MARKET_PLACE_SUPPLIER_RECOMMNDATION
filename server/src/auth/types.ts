export type UserRole = 'buyer' | 'supplier' | 'admin';

export type AccountStatus = 'pending_verification' | 'active' | 'suspended' | 'deactivated';

export type AuthScope = 'normal' | 'fulfillment';

export interface AuthPrincipal {
  userId: string;
  role: UserRole;
  accountStatus: AccountStatus;
  scope: AuthScope;
  supplierApprovalStatus?: 'pending' | 'approved' | 'rejected';
}
