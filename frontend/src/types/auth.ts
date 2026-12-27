export type AuthPageView = 'login' | 'signup' | 'create-account' | 'forgot-password';

export interface AuthUser {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  designation?: string;
  canonicalRole?: string;
  roleId?: string;
  organization: string;
  city: string;
  phone: string;
  empCode: string;
  reraSignatoryId?: string;
  bio?: string;
  status?: string;
  isSuperAdmin?: boolean;
  redirectTo?: string;
  accountCompleted: boolean;
  lastLoginAt?: string | null;
  lastActiveAt?: string | null;
  createdAt: string;
}

export interface PendingSignupDraft {
  userId?: string;
  email: string;
  username: string;
  phone: string;
  password: string;
}
