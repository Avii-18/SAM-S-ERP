export type PermissionActionKey =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'export'
  | 'manage';

export interface ModuleSeed {
  moduleKey: string;
  name: string;
  category: 'OFFICE MANAGEMENT' | 'SITE MANAGEMENT' | 'CRM' | 'AI TOOLS';
  description: string;
  displayOrder: number;
}

export interface DbUserRow {
  id: string;
  username: string;
  email: string;
  full_name: string;
  password_salt: string;
  password_hash: string;
  role_id: string;
  role_name: string;
  organization: string;
  city: string;
  phone: string;
  emp_code: string;
  designation?: string;
  rera_signatory_id?: string;
  bio?: string;
  status: string;
  account_completed: number;
  is_super_admin: number;
  last_login_at: string | null;
  last_active_at: string | null;
  created_at: string;
  updated_at: string;
}

export type EffectivePermissionsMap = Record<string, Record<PermissionActionKey, boolean>>;

export interface JWTPayload {
  sub: string;
  jti: string;
  username: string;
  roleId: string;
  roleName: string;
  isSuperAdmin: boolean;
  portal: 'erp' | 'super_admin';
  iat: number;
  exp: number;
}

export interface AuthenticatedContext {
  user: DbUserRow;
  sessionId: string;
  portal: 'erp' | 'super_admin';
  isSuperAdmin: boolean;
}

export interface BimStorePayload {
  customProjects: unknown[];
  bimRegistry: Record<string, unknown>;
  updatedAt: string;
}
