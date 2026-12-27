import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  text,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ============================================================================
// A. USER MANAGEMENT, RBAC & AUDIT LOGGING
// ============================================================================

export const roles = pgTable('roles', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
  isSystem: integer('is_system').notNull().default(0),
  isSuperAdmin: integer('is_super_admin').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const departments = pgTable('departments', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  code: text('code').notNull().unique(),
  headName: text('head_name').notNull().default(''),
  description: text('description').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const modules = pgTable('modules', {
  id: text('id').primaryKey(),
  moduleKey: text('module_key').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').notNull(),
  description: text('description').notNull().default(''),
  displayOrder: integer('display_order').notNull().default(0),
  isActive: integer('is_active').notNull().default(1),
  createdAt: text('created_at').notNull(),
});

export const permissions = pgTable('permissions', {
  id: text('id').primaryKey(),
  actionKey: text('action_key').notNull().unique(),
  label: text('label').notNull(),
  description: text('description').notNull().default(''),
});

export const rolePermissions = pgTable(
  'role_permissions',
  {
    id: text('id').primaryKey(),
    roleId: text('role_id')
      .notNull()
      .references(() => roles.id, { onDelete: 'cascade' }),
    moduleId: text('module_id')
      .notNull()
      .references(() => modules.id, { onDelete: 'cascade' }),
    permissionId: text('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
    allowed: integer('allowed').notNull().default(0),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_role_module_perm').on(t.roleId, t.moduleId, t.permissionId),
    index('idx_role_perms_role').on(t.roleId),
  ]
);

export const users = pgTable(
  'users',
  {
    id: text('id').primaryKey(),
    uid: text('uid').unique(),
    username: text('username').notNull().unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    passwordSalt: text('password_salt').notNull().default(''),
    passwordHash: text('password_hash').notNull().default(''),
    roleId: text('role_id')
      .notNull()
      .references(() => roles.id),
    roleName: text('role_name').notNull(),
    departmentId: text('department_id').references(() => departments.id, { onDelete: 'set null' }),
    organization: text('organization').notNull().default("SAM'S Solution India"),
    city: text('city').notNull().default('Mumbai'),
    phone: text('phone').notNull().default(''),
    empCode: text('emp_code').notNull().default(''),
    designation: text('designation').notNull().default(''),
    reraSignatoryId: text('rera_signatory_id').notNull().default(''),
    bio: text('bio').notNull().default(''),
    status: text('status').notNull().default('Active'),
    accountCompleted: integer('account_completed').notNull().default(1),
    isSuperAdmin: integer('is_super_admin').notNull().default(0),
    lastLoginAt: text('last_login_at'),
    lastActiveAt: text('last_active_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_users_role_id').on(t.roleId),
    index('idx_users_status').on(t.status),
    index('idx_users_dept').on(t.departmentId),
  ]
);

export const userSessions = pgTable(
  'user_sessions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    portal: text('portal').notNull().default('erp'),
    ipAddress: text('ip_address').notNull().default('unknown'),
    userAgent: text('user_agent').notNull().default(''),
    status: text('status').notNull().default('Active'),
    loginAt: text('login_at').notNull(),
    lastActiveAt: text('last_active_at').notNull(),
    logoutAt: text('logout_at'),
    expiresAt: text('expires_at').notNull(),
  },
  (t) => [index('idx_sessions_user_status').on(t.userId, t.status)]
);

export const employees = pgTable(
  'employees',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    employeeId: text('employee_id').notNull().unique(),
    fullName: text('full_name').notNull(),
    email: text('email').notNull(),
    phone: text('phone').notNull().default(''),
    department: text('department').notNull().default('Executive & PMO'),
    designation: text('designation').notNull().default('Project Engineer'),
    assignedProjectId: text('assigned_project_id'),
    assignedProjectName: text('assigned_project_name').notNull().default('All Sites'),
    assignedSite: text('assigned_site').notNull().default('Mumbai HQ'),
    roleId: text('role_id')
      .notNull()
      .references(() => roles.id),
    status: text('status').notNull().default('Active'),
    joiningDate: text('joining_date').notNull(),
    lastLoginAt: text('last_login_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_employees_dept').on(t.department),
    index('idx_employees_project').on(t.assignedProjectId),
  ]
);

export const adminAccounts = pgTable('admin_accounts', {
  id: text('id').primaryKey(),
  userId: text('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  employeeId: text('employee_id').notNull(),
  department: text('department').notNull().default('IT & Administration'),
  designation: text('designation').notNull().default('System Administrator'),
  adminLevel: text('admin_level').notNull().default('Admin'),
  status: text('status').notNull().default('Active'),
  createdByUserId: text('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const userPermissions = pgTable(
  'user_permissions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    moduleId: text('module_id')
      .notNull()
      .references(() => modules.id, { onDelete: 'cascade' }),
    permissionId: text('permission_id')
      .notNull()
      .references(() => permissions.id, { onDelete: 'cascade' }),
    allowed: integer('allowed').notNull().default(0),
    grantedByUserId: text('granted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_user_module_perm').on(t.userId, t.moduleId, t.permissionId),
    index('idx_user_perms_user').on(t.userId),
  ]
);

export const loginAttempts = pgTable(
  'login_attempts',
  {
    id: text('id').primaryKey(),
    loginIdentifier: text('login_identifier').notNull(),
    portal: text('portal').notNull().default('erp'),
    ipAddress: text('ip_address').notNull().default('unknown'),
    success: integer('success').notNull().default(0),
    failureReason: text('failure_reason'),
    attemptedAt: text('attempted_at').notNull(),
  },
  (t) => [index('idx_login_attempts_time').on(t.attemptedAt)]
);

export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    tokenHash: text('token_hash').notNull(),
    channel: text('channel').notNull().default('EMAIL_OTP'),
    status: text('status').notNull().default('Pending'),
    attempts: integer('attempts').notNull().default(0),
    requestedIp: text('requested_ip').notNull().default('unknown'),
    expiresAt: text('expires_at').notNull(),
    usedAt: text('used_at'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_pwd_reset_user_status').on(t.userId, t.status),
    index('idx_pwd_reset_email_time').on(t.email, t.createdAt),
  ]
);

export const userActivityLogs = pgTable(
  'user_activity_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    username: text('username').notNull(),
    userName: text('user_name').notNull(),
    employeeId: text('employee_id').notNull().default(''),
    moduleKey: text('module_key').notNull(),
    moduleName: text('module_name').notNull(),
    actionType: text('action_type').notNull(),
    description: text('description').notNull(),
    projectId: text('project_id'),
    projectName: text('project_name'),
    siteName: text('site_name'),
    recordId: text('record_id'),
    ipAddress: text('ip_address').notNull().default('unknown'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_activity_user_time').on(t.userId, t.createdAt),
    index('idx_activity_module').on(t.moduleKey, t.createdAt),
    index('idx_activity_project').on(t.projectId, t.createdAt),
  ]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: text('id').primaryKey(),
    actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorUsername: text('actor_username').notNull(),
    action: text('action').notNull(),
    module: text('module').notNull(),
    recordId: text('record_id'),
    previousValue: text('previous_value'),
    updatedValue: text('updated_value'),
    result: text('result').notNull().default('Success'),
    ipAddress: text('ip_address').notNull().default('unknown'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_audit_time').on(t.createdAt),
    index('idx_audit_actor').on(t.actorUsername, t.createdAt),
  ]
);

// ============================================================================
// B. CENTRALIZED PROJECT MANAGEMENT
// ============================================================================

export const projectTypes = pgTable('project_types', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull().unique(),
  category: text('category').notNull().default('Building Construction'),
  defaultControlMode: text('default_control_mode').notNull().default('BENCHMARK'),
  defaultDurationMonths: integer('default_duration_months').notNull().default(24),
  description: text('description').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const projects = pgTable(
  'projects',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull().unique(),
    name: text('name').notNull(),
    city: text('city').notNull(),
    location: text('location').notNull(),
    siteName: text('site_name').notNull(),
    status: text('status').notNull().default('On Track'),
    progress: integer('progress').notNull().default(0),
    workforceCount: integer('workforce_count').notNull().default(0),
    pendingApprovalsCount: integer('pending_approvals_count').notNull().default(0),
    isCustom: integer('is_custom').notNull().default(0),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    formattedAddress: text('formatted_address'),
    placeId: text('place_id'),
    geofenceRadiusM: integer('geofence_radius_m').notNull().default(350),
    geocodedAt: text('geocoded_at'),
    projectTypeId: text('project_type_id').references(() => projectTypes.id, { onDelete: 'set null' }),
    type: text('type').notNull().default(''),
    configuration: text('configuration').notNull().default(''),
    buaSqm: doublePrecision('bua_sqm').notNull().default(0),
    floors: integer('floors').notNull().default(0),
    basements: integer('basements').notNull().default(0),
    durationMonths: integer('duration_months').notNull().default(0),
    currentMonth: integer('current_month').notNull().default(0),
    startDate: text('start_date').notNull().default(''),
    targetDate: text('target_date').notNull().default(''),
    baselineBudget: doublePrecision('baseline_budget').notNull().default(0),
    actualCost: doublePrecision('actual_cost').notNull().default(0),
    controlMode: text('control_mode').notNull().default(''),
    grade: text('grade').notNull().default(''),
    workDaysPerWeek: integer('work_days_per_week').notNull().default(6),
    category: text('category').notNull().default(''),
    clientName: text('client_name').notNull().default(''),
    clientId: text('client_id').notNull().default(''),
    projectManager: text('project_manager').notNull().default(''),
    department: text('department').notNull().default('Executive & PMO'),
    priority: text('priority').notNull().default('High'),
    description: text('description').notNull().default(''),
    siteAddress: text('site_address').notNull().default(''),
    landAreaSqm: doublePrecision('land_area_sqm').notNull().default(0),
    constructionAreaSqm: doublePrecision('construction_area_sqm').notNull().default(0),
    numBuildings: integer('num_buildings').notNull().default(1),
    numBlocks: integer('num_blocks').notNull().default(1),
    numApartments: integer('num_apartments').notNull().default(0),
    numVillas: integer('num_villas').notNull().default(0),
    parkingCapacity: integer('parking_capacity').notNull().default(0),
    landscapeAreaSqm: doublePrecision('landscape_area_sqm').notNull().default(0),
    roadInfraDetails: text('road_infra_details').notNull().default(''),
    scope: text('scope').notNull().default(''),
    specifications: text('specifications').notNull().default(''),
    customFieldsJson: text('custom_fields_json').notNull().default('{}'),
    assignedEmployeesJson: text('assigned_employees_json').notNull().default('[]'),
    isIllustrative: integer('is_illustrative').notNull().default(0),
    isTownship: integer('is_township').notNull().default(0),
    createdByUserId: text('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    index('idx_projects_city').on(t.city),
    index('idx_projects_status').on(t.status),
  ]
);

export const projectEmployees = pgTable(
  'project_employees',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    empCode: text('emp_code').notNull(),
    employeeName: text('employee_name').notNull(),
    roleOnProject: text('role_on_project').notNull().default('Site Engineer'),
    department: text('department').notNull().default('Site Operations'),
    allocationPct: doublePrecision('allocation_pct').notNull().default(100),
    assignedAt: text('assigned_at').notNull(),
    status: text('status').notNull().default('Active'),
  },
  (t) => [
    uniqueIndex('uq_proj_emp_code').on(t.projectId, t.empCode),
    index('idx_proj_emp_proj').on(t.projectId),
  ]
);

export const projectBuildings = pgTable(
  'project_buildings',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    buildingCode: text('building_code').notNull(),
    name: text('name').notNull(),
    buildingType: text('building_type').notNull().default('Residential Tower'),
    floors: integer('floors').notNull().default(10),
    basements: integer('basements').notNull().default(1),
    apartmentsPerFloor: integer('apartments_per_floor').notNull().default(4),
    positionX: doublePrecision('position_x').notNull().default(0),
    positionZ: doublePrecision('position_z').notNull().default(0),
    widthM: doublePrecision('width_m').notNull().default(24),
    depthM: doublePrecision('depth_m').notNull().default(16),
    floorHeightM: doublePrecision('floor_height_m').notNull().default(3.2),
    progressPct: integer('progress_pct').notNull().default(0),
    status: text('status').notNull().default('In Progress'),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_proj_building_code').on(t.projectId, t.buildingCode),
    index('idx_proj_buildings_proj').on(t.projectId),
  ]
);

export const buildingFloors = pgTable(
  'building_floors',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    buildingId: text('building_id')
      .notNull()
      .references(() => projectBuildings.id, { onDelete: 'cascade' }),
    floorCode: text('floor_code').notNull(),
    floorNumber: integer('floor_number').notNull().default(1),
    label: text('label').notNull(),
    elevationM: doublePrecision('elevation_m').notNull().default(0),
    areaSqm: doublePrecision('area_sqm').notNull().default(0),
    slabStatus: text('slab_status').notNull().default('Planned'),
    progressPct: integer('progress_pct').notNull().default(0),
    structuralStatus: text('structural_status').notNull().default('Planned'),
    mepStatus: text('mep_status').notNull().default('Pending'),
    finishingStatus: text('finishing_status').notNull().default('Pending'),
    metadataJson: text('metadata_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_bldg_floor_code').on(t.buildingId, t.floorCode),
    index('idx_bldg_floors_proj').on(t.projectId, t.buildingId),
  ]
);

export const projectDocuments = pgTable(
  'project_documents',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    docCode: text('doc_code').notNull(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Architectural Drawing'),
    fileName: text('file_name').notNull(),
    storedPath: text('stored_path').notNull().default(''),
    mimeType: text('mime_type').notNull().default('application/octet-stream'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    revision: text('revision').notNull().default('Rev 01'),
    uploadedBy: text('uploaded_by').notNull().default('System'),
    uploadedByUserId: text('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
    notes: text('notes').notNull().default(''),
    approvalStatus: text('approval_status').notNull().default('Pending Review'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_proj_docs_proj').on(t.projectId, t.createdAt)]
);

export const projectBudgets = pgTable(
  'project_budgets',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    budgetCode: text('budget_code').notNull(),
    fiscalYear: text('fiscal_year').notNull().default('FY 2026-27'),
    category: text('category').notNull(),
    wbsCode: text('wbs_code').notNull().default(''),
    approvedAmount: doublePrecision('approved_amount').notNull().default(0),
    revisedAmount: doublePrecision('revised_amount').notNull().default(0),
    committedAmount: doublePrecision('committed_amount').notNull().default(0),
    spentAmount: doublePrecision('spent_amount').notNull().default(0),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('Active'),
    notes: text('notes').notNull().default(''),
    approvedBy: text('approved_by').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_proj_budget_code').on(t.projectId, t.budgetCode),
    index('idx_proj_budgets_proj').on(t.projectId),
  ]
);

export const projectMilestones = pgTable(
  'project_milestones',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    title: text('title').notNull(),
    baselineMonth: doublePrecision('baseline_month').notNull().default(1),
    forecastMonth: doublePrecision('forecast_month').notNull().default(1),
    status: text('status').notNull().default('On-Track'),
    contractPenaltyNote: text('contract_penalty_note').notNull().default(''),
    phaseId: text('phase_id').notNull().default(''),
    targetDate: text('target_date').notNull().default(''),
    forecastDate: text('forecast_date').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_proj_milestone_code').on(t.projectId, t.code),
    index('idx_proj_milestones_proj').on(t.projectId),
  ]
);

export const projectLocationLogs = pgTable(
  'project_location_logs',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    projectName: text('project_name').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    username: text('username').notNull(),
    fullName: text('full_name').notNull(),
    employeeId: text('employee_id').notNull().default(''),
    eventType: text('event_type').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    accuracyM: doublePrecision('accuracy_m'),
    distanceFromSiteM: doublePrecision('distance_from_site_m'),
    insideGeofence: integer('inside_geofence').notNull().default(0),
    resolvedAddress: text('resolved_address'),
    notes: text('notes'),
    trackedAt: text('tracked_at').notNull(),
  },
  (t) => [index('idx_location_logs_project_time').on(t.projectId, t.trackedAt)]
);

// ============================================================================
// F. CRM & REAL ESTATE (Declared before project_clients / contracts / communications)
// ============================================================================

export const clients = pgTable(
  'clients',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    clientCode: text('client_code').notNull().unique(),
    name: text('name').notNull(),
    companyName: text('company_name').notNull().default(''),
    email: text('email').notNull().default(''),
    phone: text('phone').notNull().default(''),
    pan: text('pan').notNull().default(''),
    gstin: text('gstin').notNull().default(''),
    city: text('city').notNull().default(''),
    clientType: text('client_type').notNull().default('Individual Buyer'),
    residencyType: text('residency_type').notNull().default('Resident'),
    aadhaar4: text('aadhaar4').notNull().default(''),
    gender: text('gender').notNull().default('Male'),
    kyc: text('kyc').notNull().default('Verified'),
    assignedRm: text('assigned_rm').notNull().default(''),
    status: text('status').notNull().default('Active'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_clients_proj').on(t.projectId)]
);

export const projectClients = pgTable(
  'project_clients',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'set null' }),
    clientCode: text('client_code').notNull(),
    clientName: text('client_name').notNull(),
    contractRole: text('contract_role').notNull().default('Developer / Owner'),
    isPrimary: integer('is_primary').notNull().default(1),
    assignedAt: text('assigned_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_proj_client_code').on(t.projectId, t.clientCode),
    index('idx_proj_clients_proj').on(t.projectId),
  ]
);

export const leads = pgTable(
  'leads',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    leadCode: text('lead_code').notNull().unique(),
    buyerName: text('buyer_name').notNull(),
    phone: text('phone').notNull().default(''),
    email: text('email').notNull().default(''),
    isNri: integer('is_nri').notNull().default(0),
    source: text('source').notNull().default('Walk-in'),
    budgetCr: doublePrecision('budget_cr').notNull().default(0),
    preferredUnitType: text('preferred_unit_type').notNull().default(''),
    stage: text('stage').notNull().default('New Enquiry'),
    assignedRm: text('assigned_rm').notNull().default(''),
    lastContacted: text('last_contacted').notNull().default(''),
    projectName: text('project_name').notNull().default(''),
    cpName: text('cp_name').notNull().default(''),
    dnd: text('dnd').notNull().default('Consent given'),
    nextAction: text('next_action').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_leads_proj').on(t.projectId)]
);

export const clientContacts = pgTable(
  'client_contacts',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'set null' }),
    contactCode: text('contact_code').notNull().unique(),
    fullName: text('full_name').notNull(),
    roleTitle: text('role_title').notNull().default(''),
    clientOrCompany: text('client_or_company').notNull().default(''),
    email: text('email').notNull().default(''),
    phone: text('phone').notNull().default(''),
    city: text('city').notNull().default(''),
    isPrimary: integer('is_primary').notNull().default(0),
    notes: text('notes').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_contacts_proj').on(t.projectId)]
);

export const quotations = pgTable(
  'quotations',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    quoteNo: text('quote_no').notNull().unique(),
    buyerName: text('buyer_name').notNull(),
    unitNumber: text('unit_number').notNull(),
    baseAgreementValue: doublePrecision('base_agreement_value').notNull().default(0),
    stampDutyPct: doublePrecision('stamp_duty_pct').notNull().default(6),
    registrationFee: doublePrecision('registration_fee').notNull().default(30000),
    gstPct: doublePrecision('gst_pct').notNull().default(5),
    discountAmount: doublePrecision('discount_amount').notNull().default(0),
    validUntil: text('valid_until').notNull(),
    status: text('status').notNull().default('Sent'),
    quoteDate: text('quote_date').notNull().default(''),
    gender: text('gender').notNull().default('Male'),
    floorRise: doublePrecision('floor_rise').notNull().default(0),
    parking: doublePrecision('parking').notNull().default(0),
    otherCharges: doublePrecision('other_charges').notNull().default(300000),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_quotations_proj').on(t.projectId)]
);

export const contracts = pgTable(
  'contracts',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    contractCode: text('contract_code').notNull().unique(),
    title: text('title').notNull(),
    contractType: text('contract_type').notNull().default('Agreement for Sale'),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'set null' }),
    partyName: text('party_name').notNull(),
    unitNumber: text('unit_number').notNull().default(''),
    contractValue: doublePrecision('contract_value').notNull().default(0),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull().default(''),
    status: text('status').notNull().default('Active'),
    termsSummary: text('terms_summary').notNull().default(''),
    documentId: text('document_id').references(() => projectDocuments.id, { onDelete: 'set null' }),
    signedAt: text('signed_at').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_contracts_proj').on(t.projectId)]
);

export const communications = pgTable(
  'communications',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    commCode: text('comm_code').notNull().unique(),
    clientId: text('client_id').references(() => clients.id, { onDelete: 'set null' }),
    leadId: text('lead_id').references(() => leads.id, { onDelete: 'set null' }),
    channel: text('channel').notNull().default('Email'),
    direction: text('direction').notNull().default('Outbound'),
    subject: text('subject').notNull(),
    messageBody: text('message_body').notNull().default(''),
    recipient: text('recipient').notNull().default(''),
    sentBy: text('sent_by').notNull().default('System'),
    status: text('status').notNull().default('Sent'),
    communicatedAt: text('communicated_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_comms_proj').on(t.projectId, t.communicatedAt)]
);

// ============================================================================
// D. OFFICE MANAGEMENT CANONICAL TABLES (Vendors, HR, Procurement, Invoices, Payments)
// ============================================================================

export const vendors = pgTable(
  'vendors',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    vendorCode: text('vendor_code').notNull().unique(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    gstin: text('gstin').notNull().default(''),
    pan: text('pan').notNull().default(''),
    city: text('city').notNull().default(''),
    tradeLicense: text('trade_license').notNull().default(''),
    msmeUdyam: text('msme_udyam').notNull().default(''),
    contactPerson: text('contact_person').notNull().default(''),
    email: text('email').notNull().default(''),
    phone: text('phone').notNull().default(''),
    qualityScore: doublePrecision('quality_score').notNull().default(90),
    onTimeDeliveryPct: doublePrecision('on_time_delivery_pct').notNull().default(90),
    activePoValue: doublePrecision('active_po_value').notNull().default(0),
    status: text('status').notNull().default('Approved Tier-1'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_vendors_proj').on(t.projectId)]
);

export const employeeRecords = pgTable(
  'employee_records',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    empCode: text('emp_code').notNull().unique(),
    name: text('name').notNull(),
    email: text('email').notNull().default(''),
    phone: text('phone').notNull().default(''),
    designation: text('designation').notNull(),
    department: text('department').notNull(),
    pan: text('pan').notNull().default(''),
    aadhaarMasked: text('aadhaar_masked').notNull().default(''),
    uan: text('uan').notNull().default(''),
    esicNo: text('esic_no').notNull().default(''),
    bocwReg: text('bocw_reg').notNull().default(''),
    monthlyBasic: doublePrecision('monthly_basic').notNull().default(0),
    monthlyAllowances: doublePrecision('monthly_allowances').notNull().default(0),
    overtimePay: doublePrecision('overtime_pay').notNull().default(0),
    yearsOfService: doublePrecision('years_of_service').notNull().default(0),
    joiningDate: text('joining_date').notNull(),
    status: text('status').notNull().default('Active'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_emp_records_proj').on(t.projectId)]
);

export const procurementRequests = pgTable(
  'procurement_requests',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    mrNumber: text('mr_number').notNull().unique(),
    materialName: text('material_name').notNull(),
    spec: text('spec').notNull().default(''),
    mainCategory: text('main_category').notNull().default(''),
    subCategory: text('sub_category').notNull().default(''),
    wbsCode: text('wbs_code').notNull().default(''),
    targetSite: text('target_site').notNull().default(''),
    qty: doublePrecision('qty').notNull().default(0),
    unit: text('unit').notNull(),
    requiredBy: text('required_by').notNull(),
    requestedBy: text('requested_by').notNull(),
    priority: text('priority').notNull().default('Standard'),
    status: text('status').notNull().default('Pending Approval'),
    buildingId: text('building_id').notNull().default(''),
    buildingName: text('building_name').notNull().default(''),
    floorId: text('floor_id').notNull().default(''),
    floorName: text('floor_name').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_proc_req_proj').on(t.projectId)]
);

export const purchaseOrders = pgTable(
  'purchase_orders',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    vendorId: text('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
    poNumber: text('po_number').notNull().unique(),
    vendorName: text('vendor_name').notNull(),
    gstin: text('gstin').notNull().default(''),
    materialSummary: text('material_summary').notNull(),
    baseAmount: doublePrecision('base_amount').notNull().default(0),
    cgstPct: doublePrecision('cgst_pct').notNull().default(9),
    sgstPct: doublePrecision('sgst_pct').notNull().default(9),
    deliveryDate: text('delivery_date').notNull(),
    poDate: text('po_date').notNull().default(''),
    qty: doublePrecision('qty').notNull().default(1),
    unit: text('unit').notNull().default('Nos'),
    unitRate: doublePrecision('unit_rate').notNull().default(0),
    status: text('status').notNull().default('Pending Approval'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_po_proj').on(t.projectId)]
);

export const invoices = pgTable(
  'invoices',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    vendorId: text('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
    poId: text('po_id').references(() => purchaseOrders.id, { onDelete: 'set null' }),
    billNumber: text('bill_number').notNull().unique(),
    invoiceType: text('invoice_type').notNull().default('RA_BILL'),
    contractorName: text('contractor_name').notNull().default(''),
    gstin: text('gstin').notNull().default(''),
    periodEnd: text('period_end').notNull(),
    dueDate: text('due_date').notNull().default(''),
    grossValue: doublePrecision('gross_value').notNull().default(0),
    retentionPct: doublePrecision('retention_pct').notNull().default(5),
    mobAdvanceRecovery: doublePrecision('mob_advance_recovery').notNull().default(0),
    gstPct: doublePrecision('gst_pct').notNull().default(18),
    tdsPct: doublePrecision('tds_pct').notNull().default(2),
    utrNumber: text('utr_number').notNull().default(''),
    bankName: text('bank_name').notNull().default(''),
    approvalStep: integer('approval_step').notNull().default(1),
    status: text('status').notNull().default('Under QS Verification'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_invoices_proj').on(t.projectId)]
);

export const payments = pgTable(
  'payments',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    invoiceId: text('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    paymentCode: text('payment_code').notNull().unique(),
    unitNumber: text('unit_number').notNull().default(''),
    payerName: text('payer_name').notNull(),
    paymentFor: text('payment_for').notNull().default('Installment'),
    amount: doublePrecision('amount').notNull().default(0),
    paymentDate: text('payment_date').notNull(),
    paymentMode: text('payment_mode').notNull().default('RTGS'),
    referenceNo: text('reference_no').notNull().default(''),
    status: text('status').notNull().default('Received'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_payments_proj').on(t.projectId)]
);

export const financialTransactions = pgTable(
  'financial_transactions',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    txnCode: text('txn_code').notNull().unique(),
    txnType: text('txn_type').notNull().default('EXPENSE'),
    category: text('category').notNull(),
    partyName: text('party_name').notNull().default(''),
    invoiceId: text('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    paymentId: text('payment_id').references(() => payments.id, { onDelete: 'set null' }),
    debitAmount: doublePrecision('debit_amount').notNull().default(0),
    creditAmount: doublePrecision('credit_amount').notNull().default(0),
    gstAmount: doublePrecision('gst_amount').notNull().default(0),
    tdsAmount: doublePrecision('tds_amount').notNull().default(0),
    accountHead: text('account_head').notNull().default('Project Escrow Account'),
    referenceNo: text('reference_no').notNull().default(''),
    txnDate: text('txn_date').notNull(),
    status: text('status').notNull().default('Posted'),
    remarks: text('remarks').notNull().default(''),
    createdBy: text('created_by').notNull().default('System'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_fin_txn_proj').on(t.projectId, t.txnDate)]
);

export const projectCosts = pgTable(
  'project_costs',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    costCode: text('cost_code').notNull().unique(),
    costHead: text('cost_head').notNull(),
    wbsCode: text('wbs_code').notNull().default(''),
    description: text('description').notNull(),
    budgetedCost: doublePrecision('budgeted_cost').notNull().default(0),
    committedCost: doublePrecision('committed_cost').notNull().default(0),
    actualCost: doublePrecision('actual_cost').notNull().default(0),
    periodMonth: text('period_month').notNull().default(''),
    recordedDate: text('recorded_date').notNull(),
    sourceModule: text('source_module').notNull().default('finance'),
    sourceRecordId: text('source_record_id').notNull().default(''),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_proj_costs_proj').on(t.projectId)]
);

// ============================================================================
// C. SITE MANAGEMENT CANONICAL TABLES
// ============================================================================

export const dailyProgressReports = pgTable(
  'daily_progress_reports',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    dprCode: text('dpr_code').notNull().unique(),
    dprDate: text('dpr_date').notNull(),
    shift: text('shift').notNull().default('Day Shift (08:00-20:00)'),
    weather: text('weather').notNull().default('Clear'),
    masons: integer('masons').notNull().default(0),
    barBenders: integer('bar_benders').notNull().default(0),
    carpenters: integer('carpenters').notNull().default(0),
    helpers: integer('helpers').notNull().default(0),
    mepTechs: integer('mep_techs').notNull().default(0),
    activitySummary: text('activity_summary').notNull(),
    achievedQty: text('achieved_qty').notNull().default(''),
    delayNote: text('delay_note').notNull().default(''),
    buildingId: text('building_id').notNull().default(''),
    buildingName: text('building_name').notNull().default(''),
    floorId: text('floor_id').notNull().default(''),
    floorName: text('floor_name').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_dpr_proj_date').on(t.projectId, t.dprDate)]
);

export const siteExpenses = pgTable(
  'site_expenses',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    vendorId: text('vendor_id').references(() => vendors.id, { onDelete: 'set null' }),
    expenseCode: text('expense_code').notNull().unique(),
    expenseScope: text('expense_scope').notNull().default('COMPANY'),
    category: text('category').notNull(),
    vendorName: text('vendor_name').notNull().default(''),
    department: text('department').notNull().default(''),
    description: text('description').notNull(),
    amount: doublePrecision('amount').notNull().default(0),
    gstAmount: doublePrecision('gst_amount').notNull().default(0),
    expenseDate: text('expense_date').notNull(),
    paidBy: text('paid_by').notNull().default(''),
    approvalStatus: text('approval_status').notNull().default('Pending Approval'),
    paymentStatus: text('payment_status').notNull().default('Unpaid'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_site_expenses_proj').on(t.projectId)]
);

export const siteEmployees = pgTable(
  'site_employees',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    workerCode: text('worker_code').notNull().unique(),
    workerName: text('worker_name').notNull(),
    trade: text('trade').notNull(),
    contractorName: text('contractor_name').notNull().default(''),
    shift: text('shift').notNull().default('Day Shift'),
    dailyWage: doublePrecision('daily_wage').notNull().default(0),
    phone: text('phone').notNull().default(''),
    bocwId: text('bocw_id').notNull().default(''),
    attendanceStatus: text('attendance_status').notNull().default('Active'),
    workDate: text('work_date').notNull(),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_site_emp_proj').on(t.projectId)]
);

export const siteEquipment = pgTable(
  'site_equipment',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    assetCode: text('asset_code').notNull().unique(),
    name: text('name').notNull(),
    category: text('category').notNull(),
    makeModel: text('make_model').notNull().default(''),
    assignedStaff: text('assigned_staff').notNull().default(''),
    dailyRateInr: doublePrecision('daily_rate_inr').notNull().default(0),
    utilizationPct: doublePrecision('utilization_pct').notNull().default(0),
    nextServiceDate: text('next_service_date').notNull().default(''),
    status: text('status').notNull().default('Operational'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_site_equip_proj').on(t.projectId)]
);

export const materials = pgTable(
  'materials',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    itemCode: text('item_code').notNull().unique(),
    itemName: text('item_name').notNull(),
    spec: text('spec').notNull().default(''),
    category: text('category').notNull().default('General'),
    unit: text('unit').notNull(),
    centralYardQty: doublePrecision('central_yard_qty').notNull().default(0),
    siteAQty: doublePrecision('site_a_qty').notNull().default(0),
    siteBQty: doublePrecision('site_b_qty').notNull().default(0),
    reorderThreshold: doublePrecision('reorder_threshold').notNull().default(0),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_materials_proj').on(t.projectId)]
);

export const materialConsumption = pgTable(
  'material_consumption',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    materialId: text('material_id').references(() => materials.id, { onDelete: 'set null' }),
    consumptionCode: text('consumption_code').notNull().unique(),
    materialName: text('material_name').notNull(),
    category: text('category').notNull().default('General'),
    unit: text('unit').notNull(),
    wbsCode: text('wbs_code').notNull().default(''),
    theoreticalQty: doublePrecision('theoretical_qty').notNull().default(0),
    actualIssuedQty: doublePrecision('actual_issued_qty').notNull().default(0),
    consumedQty: doublePrecision('consumed_qty').notNull().default(0),
    wastagePct: doublePrecision('wastage_pct').notNull().default(0),
    logDate: text('log_date').notNull(),
    qaStatus: text('qa_status').notNull().default('Accepted'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_mat_cons_proj').on(t.projectId)]
);

export const qualityInspections = pgTable(
  'quality_inspections',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    recordType: text('record_type').notNull(),
    refNo: text('ref_no').notNull().unique(),
    titleOrMaterial: text('title_or_material').notNull(),
    location: text('location').notNull().default(''),
    inspectorOrSupplier: text('inspector_or_supplier').notNull().default(''),
    inspectionDate: text('inspection_date').notNull(),
    metricValue: text('metric_value').notNull().default(''),
    severity: text('severity').notNull().default('Minor'),
    rootCause: text('root_cause').notNull().default(''),
    status: text('status').notNull().default('Open'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_qaqc_proj').on(t.projectId)]
);

export const hseRecords = pgTable(
  'hse_records',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    recordType: text('record_type').notNull(),
    refNo: text('ref_no').notNull().unique(),
    titleOrWorkType: text('title_or_work_type').notNull(),
    zone: text('zone').notNull().default(''),
    officerOrConductor: text('officer_or_conductor').notNull().default(''),
    recordDate: text('record_date').notNull(),
    scoreOrCount: doublePrecision('score_or_count').notNull().default(0),
    remarks: text('remarks').notNull().default(''),
    status: text('status').notNull().default('Active'),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_hse_proj').on(t.projectId)]
);

export const sitePhotographs = pgTable(
  'site_photographs',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    buildingId: text('building_id').references(() => projectBuildings.id, { onDelete: 'set null' }),
    photoCode: text('photo_code').notNull().unique(),
    title: text('title').notNull(),
    category: text('category').notNull().default('Site Progress'),
    zone: text('zone').notNull().default(''),
    capturedBy: text('captured_by').notNull().default('Site Engineer'),
    capturedAt: text('captured_at').notNull(),
    fileName: text('file_name').notNull(),
    storedPath: text('stored_path').notNull().default(''),
    mimeType: text('mime_type').notNull().default('image/jpeg'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    tagsJson: text('tags_json').notNull().default('[]'),
    notes: text('notes').notNull().default(''),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_site_photos_proj').on(t.projectId, t.capturedAt)]
);

// ============================================================================
// E. APPROVAL MANAGEMENT
// ============================================================================

export const approvalWorkflows = pgTable('approval_workflows', {
  id: text('id').primaryKey(),
  workflowCode: text('workflow_code').notNull().unique(),
  name: text('name').notNull(),
  approvalType: text('approval_type').notNull(),
  minAmount: doublePrecision('min_amount').notNull().default(0),
  maxAmount: doublePrecision('max_amount').notNull().default(0),
  department: text('department').notNull().default('Executive & PMO'),
  stepsJson: text('steps_json').notNull().default('[]'),
  slaHours: integer('sla_hours').notNull().default(48),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const approvals = pgTable(
  'approvals',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    workflowId: text('workflow_id').references(() => approvalWorkflows.id, { onDelete: 'set null' }),
    approvalCode: text('approval_code').notNull().unique(),
    approvalType: text('approval_type').notNull(),
    title: text('title').notNull(),
    department: text('department').notNull().default(''),
    authority: text('authority').notNull().default('Internal Workflow'),
    requester: text('requester').notNull().default(''),
    amountInr: doublePrecision('amount_inr').notNull().default(0),
    stage: text('stage').notNull().default('Construction'),
    status: text('status').notNull().default('Under Scrutiny'),
    remarks: text('remarks').notNull().default(''),
    submittedDate: text('submitted_date').notNull(),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_approvals_proj_status').on(t.projectId, t.status)]
);

export const approvalHistory = pgTable(
  'approval_history',
  {
    id: text('id').primaryKey(),
    approvalId: text('approval_id')
      .notNull()
      .references(() => approvals.id, { onDelete: 'cascade' }),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    fromStatus: text('from_status').notNull().default(''),
    toStatus: text('to_status').notNull(),
    actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    actorName: text('actor_name').notNull(),
    actorRole: text('actor_role').notNull().default(''),
    notes: text('notes').notNull().default(''),
    actedAt: text('acted_at').notNull(),
  },
  (t) => [index('idx_approval_hist_app').on(t.approvalId, t.actedAt)]
);

export const approvalComments = pgTable(
  'approval_comments',
  {
    id: text('id').primaryKey(),
    approvalId: text('approval_id')
      .notNull()
      .references(() => approvals.id, { onDelete: 'cascade' }),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    authorUserId: text('author_user_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    comment: text('comment').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_approval_comments_app').on(t.approvalId)]
);

// ============================================================================
// G. BIM AND 3D PROJECT MANAGEMENT
// ============================================================================

export const bimModels = pgTable(
  'bim_models',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    modelCode: text('model_code').notNull().unique(),
    name: text('name').notNull(),
    discipline: text('discipline').notNull().default('Federated Architectural + Structural'),
    sourceFormat: text('source_format').notNull().default('THREE_PROCEDURAL'),
    fileName: text('file_name').notNull().default(''),
    storedPath: text('stored_path').notNull().default(''),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    currentVersion: integer('current_version').notNull().default(1),
    activeStatus: text('active_status').notNull().default('Active'),
    totalComponents: integer('total_components').notNull().default(0),
    boundingBoxJson: text('bounding_box_json').notNull().default('{}'),
    sceneConfigJson: text('scene_config_json').notNull().default('{}'),
    createdBy: text('created_by').notNull().default('System'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_bim_models_proj').on(t.projectId)]
);

export const bimBuildings = pgTable(
  'bim_buildings',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    bimModelId: text('bim_model_id').references(() => bimModels.id, { onDelete: 'set null' }),
    projectBuildingId: text('project_building_id').references(() => projectBuildings.id, {
      onDelete: 'set null',
    }),
    buildingCode: text('building_code').notNull(),
    name: text('name').notNull(),
    buildingType: text('building_type').notNull().default('Residential Tower'),
    floorsCount: integer('floors_count').notNull().default(10),
    basementsCount: integer('basements_count').notNull().default(1),
    positionX: doublePrecision('position_x').notNull().default(0),
    positionZ: doublePrecision('position_z').notNull().default(0),
    widthM: doublePrecision('width_m').notNull().default(24),
    depthM: doublePrecision('depth_m').notNull().default(16),
    floorHeightM: doublePrecision('floor_height_m').notNull().default(3.2),
    progressPct: integer('progress_pct').notNull().default(0),
    geometryJson: text('geometry_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_bim_bldgs_proj').on(t.projectId)]
);

export const bimFloors = pgTable(
  'bim_floors',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    bimBuildingId: text('bim_building_id')
      .notNull()
      .references(() => bimBuildings.id, { onDelete: 'cascade' }),
    buildingFloorId: text('building_floor_id').references(() => buildingFloors.id, {
      onDelete: 'set null',
    }),
    floorCode: text('floor_code').notNull(),
    floorNumber: integer('floor_number').notNull().default(1),
    label: text('label').notNull(),
    elevationM: doublePrecision('elevation_m').notNull().default(0),
    heightM: doublePrecision('height_m').notNull().default(3.2),
    progressPct: integer('progress_pct').notNull().default(0),
    status: text('status').notNull().default('Planned'),
    geometryJson: text('geometry_json').notNull().default('{}'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_bim_floors_bldg').on(t.projectId, t.bimBuildingId)]
);

export const bimComponents = pgTable(
  'bim_components',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    bimModelId: text('bim_model_id')
      .notNull()
      .references(() => bimModels.id, { onDelete: 'cascade' }),
    bimBuildingId: text('bim_building_id').references(() => bimBuildings.id, {
      onDelete: 'set null',
    }),
    bimFloorId: text('bim_floor_id').references(() => bimFloors.id, { onDelete: 'set null' }),
    componentGuid: text('component_guid').notNull(),
    elementType: text('element_type').notNull(),
    label: text('label').notNull(),
    materialSpec: text('material_spec').notNull().default(''),
    wbsCode: text('wbs_code').notNull().default(''),
    boqCode: text('boq_code').notNull().default(''),
    transformJson: text('transform_json').notNull().default('{}'),
    dimensionsJson: text('dimensions_json').notNull().default('{}'),
    status: text('status').notNull().default('In Progress'),
    progressPct: integer('progress_pct').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_bim_component_guid').on(t.bimModelId, t.componentGuid),
    index('idx_bim_comp_proj').on(t.projectId, t.bimModelId),
  ]
);

export const uploadedDrawings = pgTable(
  'uploaded_drawings',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    drawingCode: text('drawing_code').notNull().unique(),
    title: text('title').notNull(),
    discipline: text('discipline').notNull().default('Architectural'),
    fileFormat: text('file_format').notNull().default('PDF'),
    fileName: text('file_name').notNull(),
    storedPath: text('stored_path').notNull().default(''),
    mimeType: text('mime_type').notNull().default('application/octet-stream'),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    revision: text('revision').notNull().default('Rev 01'),
    analysisStatus: text('analysis_status').notNull().default('Parsed'),
    parsedSummaryJson: text('parsed_summary_json').notNull().default('{}'),
    uploadedBy: text('uploaded_by').notNull().default('System'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_uploaded_drawings_proj').on(t.projectId)]
);

export const modelVersions = pgTable(
  'model_versions',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    bimModelId: text('bim_model_id')
      .notNull()
      .references(() => bimModels.id, { onDelete: 'cascade' }),
    versionTag: text('version_tag').notNull(),
    versionNumber: integer('version_number').notNull().default(1),
    changeSummary: text('change_summary').notNull().default(''),
    snapshotJson: text('snapshot_json').notNull().default('{}'),
    sourceDrawingId: text('source_drawing_id').references(() => uploadedDrawings.id, {
      onDelete: 'set null',
    }),
    createdBy: text('created_by').notNull().default('System'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_model_versions_model').on(t.bimModelId, t.versionNumber)]
);

export const componentProgress = pgTable(
  'component_progress',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    bimComponentId: text('bim_component_id')
      .notNull()
      .references(() => bimComponents.id, { onDelete: 'cascade' }),
    inspectionStatus: text('inspection_status').notNull().default('In Progress'),
    completionPct: integer('completion_pct').notNull().default(0),
    recordedBy: text('recorded_by').notNull().default('Site Engineer'),
    notes: text('notes').notNull().default(''),
    recordedAt: text('recorded_at').notNull(),
  },
  (t) => [index('idx_comp_progress_comp').on(t.bimComponentId, t.recordedAt)]
);

export const modelMetadata = pgTable(
  'model_metadata',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    bimModelId: text('bim_model_id')
      .notNull()
      .references(() => bimModels.id, { onDelete: 'cascade' }),
    metaKey: text('meta_key').notNull(),
    metaCategory: text('meta_category').notNull().default('Geometry'),
    metaValueJson: text('meta_value_json').notNull().default('{}'),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_model_meta_key').on(t.bimModelId, t.metaKey),
    index('idx_model_meta_proj').on(t.projectId),
  ]
);

export const bimProgressSnapshots = pgTable(
  'bim_progress_snapshots',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    snapshotLabel: text('snapshot_label').notNull(),
    recordedAt: text('recorded_at').notNull(),
    recordedBy: text('recorded_by').notNull().default(''),
    overallPct: doublePrecision('overall_pct').notNull().default(0),
    plannedPct: doublePrecision('planned_pct').notNull().default(0),
    buildingStatesJson: text('building_states_json').notNull().default('{}'),
    floorStatesJson: text('floor_states_json').notNull().default('{}'),
    notes: text('notes').notNull().default(''),
  },
  (t) => [index('idx_bim_snap_proj').on(t.projectId, t.recordedAt)]
);

// ============================================================================
// H. TASK AND SCHEDULING
// ============================================================================

export const tasks = pgTable(
  'tasks',
  {
    id: text('id').primaryKey(),
    taskCode: text('task_code').notNull(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    buildingId: text('building_id').notNull().default(''),
    floorId: text('floor_id').notNull().default(''),
    elementId: text('element_id').notNull().default(''),
    elementLabel: text('element_label').notNull().default(''),
    title: text('title').notNull(),
    description: text('description').notNull().default(''),
    department: text('department').notNull().default('Site Operations'),
    assignedEmployee: text('assigned_employee').notNull().default(''),
    priority: text('priority').notNull().default('Medium'),
    startDate: text('start_date').notNull(),
    dueDate: text('due_date').notNull(),
    status: text('status').notNull().default('Pending'),
    estimatedCost: doublePrecision('estimated_cost').notNull().default(0),
    actualCost: doublePrecision('actual_cost').notNull().default(0),
    dependenciesJson: text('dependencies_json').notNull().default('[]'),
    attachmentsJson: text('attachments_json').notNull().default('[]'),
    commentsJson: text('comments_json').notNull().default('[]'),
    completionPct: integer('completion_pct').notNull().default(0),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [index('idx_proj_tasks_proj').on(t.projectId, t.dueDate)]
);

export const taskAssignments = pgTable(
  'task_assignments',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
    empCode: text('emp_code').notNull().default(''),
    assigneeName: text('assignee_name').notNull(),
    roleInTask: text('role_in_task').notNull().default('Owner'),
    assignedHours: doublePrecision('assigned_hours').notNull().default(8),
    status: text('status').notNull().default('Assigned'),
    assignedAt: text('assigned_at').notNull(),
  },
  (t) => [index('idx_task_assign_task').on(t.taskId)]
);

export const taskDependencies = pgTable(
  'task_dependencies',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    dependsOnTaskId: text('depends_on_task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    dependencyType: text('dependency_type').notNull().default('FS'),
    lagDays: integer('lag_days').notNull().default(0),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_task_dependency').on(t.taskId, t.dependsOnTaskId),
    index('idx_task_deps_proj').on(t.projectId),
  ]
);

export const projectSchedules = pgTable(
  'project_schedules',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    wbsCode: text('wbs_code').notNull(),
    name: text('name').notNull(),
    startMonth: doublePrecision('start_month').notNull().default(1),
    durationMonths: doublePrecision('duration_months').notNull().default(1),
    progress: doublePrecision('progress').notNull().default(0),
    weightPct: doublePrecision('weight_pct').notNull().default(10),
    isCritical: integer('is_critical').notNull().default(0),
    owner: text('owner').notNull().default(''),
    status: text('status').notNull().default('Planned'),
    startDate: text('start_date').notNull().default(''),
    finishDate: text('finish_date').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [
    uniqueIndex('uq_proj_schedule_wbs').on(t.projectId, t.wbsCode),
    index('idx_proj_sched_proj').on(t.projectId),
  ]
);

export const taskComments = pgTable(
  'task_comments',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    taskId: text('task_id')
      .notNull()
      .references(() => tasks.id, { onDelete: 'cascade' }),
    authorUserId: text('author_user_id').references(() => users.id, { onDelete: 'set null' }),
    authorName: text('author_name').notNull(),
    comment: text('comment').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_task_comments_task').on(t.taskId, t.createdAt)]
);

export const projectProgressHistory = pgTable(
  'project_progress_history',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    recordedDate: text('recorded_date').notNull(),
    plannedPct: doublePrecision('planned_pct').notNull().default(0),
    actualPct: doublePrecision('actual_pct').notNull().default(0),
    earnedValue: doublePrecision('earned_value').notNull().default(0),
    actualCost: doublePrecision('actual_cost').notNull().default(0),
    notes: text('notes').notNull().default(''),
    recordedBy: text('recorded_by').notNull().default('PMO Sync'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_prog_hist_proj_date').on(t.projectId, t.recordedDate)]
);

// ============================================================================
// SUPPORTING ENTERPRISE IMPORT & ERP OPERATIONAL TABLES
// ============================================================================

export const importJobs = pgTable(
  'import_jobs',
  {
    id: text('id').primaryKey(),
    entityKey: text('entity_key').notNull(),
    moduleKey: text('module_key').notNull(),
    moduleName: text('module_name').notNull(),
    entityLabel: text('entity_label').notNull(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    projectName: text('project_name'),
    fileName: text('file_name').notNull(),
    fileExt: text('file_ext').notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    fileSha256: text('file_sha256').notNull().default(''),
    storedFilePath: text('stored_file_path'),
    duplicateStrategy: text('duplicate_strategy').notNull().default('INSERT_ONLY'),
    commitMode: text('commit_mode').notNull().default('SKIP_INVALID'),
    columnMappingJson: text('column_mapping_json').notNull().default('{}'),
    totalRows: integer('total_rows').notNull().default(0),
    validRows: integer('valid_rows').notNull().default(0),
    invalidRows: integer('invalid_rows').notNull().default(0),
    duplicateRows: integer('duplicate_rows').notNull().default(0),
    insertedRows: integer('inserted_rows').notNull().default(0),
    updatedRows: integer('updated_rows').notNull().default(0),
    skippedRows: integer('skipped_rows').notNull().default(0),
    failedRows: integer('failed_rows').notNull().default(0),
    status: text('status').notNull().default('Processing'),
    errorSummary: text('error_summary'),
    importedByUserId: text('imported_by_user_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    importedByUsername: text('imported_by_username').notNull(),
    importedByName: text('imported_by_name').notNull(),
    startedAt: text('started_at').notNull(),
    completedAt: text('completed_at'),
  },
  (t) => [
    index('idx_import_jobs_time').on(t.startedAt),
    index('idx_import_jobs_entity').on(t.entityKey, t.moduleKey),
  ]
);

export const importJobItems = pgTable(
  'import_job_items',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => importJobs.id, { onDelete: 'cascade' }),
    rowNumber: integer('row_number').notNull(),
    recordKey: text('record_key').notNull().default(''),
    action: text('action').notNull(),
    status: text('status').notNull(),
    rawDataJson: text('raw_data_json').notNull().default('{}'),
    mappedDataJson: text('mapped_data_json').notNull().default('{}'),
    errorMessage: text('error_message'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_import_items_job').on(t.jobId, t.rowNumber)]
);

export const importValidationErrors = pgTable(
  'import_validation_errors',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => importJobs.id, { onDelete: 'cascade' }),
    rowNumber: integer('row_number').notNull(),
    fieldName: text('field_name').notNull().default(''),
    excelColumn: text('excel_column').notNull().default(''),
    rawValue: text('raw_value').notNull().default(''),
    errorCode: text('error_code').notNull().default('VALIDATION_ERROR'),
    errorMessage: text('error_message').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_import_errors_job').on(t.jobId, t.rowNumber)]
);

export const erpAttendance = pgTable('erp_attendance', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  attendanceKey: text('attendance_key').notNull().unique(),
  empCode: text('emp_code').notNull(),
  employeeName: text('employee_name').notNull(),
  department: text('department').notNull().default(''),
  attendanceDate: text('attendance_date').notNull(),
  status: text('status').notNull().default('Present'),
  checkIn: text('check_in').notNull().default('09:00'),
  checkOut: text('check_out').notNull().default('18:00'),
  shift: text('shift').notNull().default('Day Shift'),
  overtimeHours: doublePrecision('overtime_hours').notNull().default(0),
  remarks: text('remarks').notNull().default(''),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpPayroll = pgTable('erp_payroll', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  payrollCode: text('payroll_code').notNull().unique(),
  empCode: text('emp_code').notNull(),
  employeeName: text('employee_name').notNull(),
  department: text('department').notNull().default(''),
  payPeriod: text('pay_period').notNull(),
  basicSalary: doublePrecision('basic_salary').notNull().default(0),
  allowances: doublePrecision('allowances').notNull().default(0),
  overtimePay: doublePrecision('overtime_pay').notNull().default(0),
  deductions: doublePrecision('deductions').notNull().default(0),
  netSalary: doublePrecision('net_salary').notNull().default(0),
  paymentStatus: text('payment_status').notNull().default('Processed'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpLeaveRequests = pgTable('erp_leave_requests', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  leaveCode: text('leave_code').notNull().unique(),
  empCode: text('emp_code').notNull(),
  employeeName: text('employee_name').notNull(),
  leaveType: text('leave_type').notNull(),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull(),
  daysCount: doublePrecision('days_count').notNull().default(1),
  reason: text('reason').notNull().default(''),
  status: text('status').notNull().default('Pending Approval'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpBoqItems = pgTable(
  'erp_boq_items',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    boqCode: text('boq_code').notNull(),
    isCode: text('is_code').notNull().default(''),
    description: text('description').notNull(),
    category: text('category').notNull().default('Civil & Structural'),
    discipline: text('discipline').notNull().default('Civil & Structural'),
    unit: text('unit').notNull(),
    boqQty: doublePrecision('boq_qty').notNull().default(0),
    executedQty: doublePrecision('executed_qty').notNull().default(0),
    rate: doublePrecision('rate').notNull().default(0),
    actualRate: doublePrecision('actual_rate').notNull().default(0),
    drawingRef: text('drawing_ref').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('uq_proj_boq_code').on(t.projectId, t.boqCode)]
);

export const erpTenders = pgTable('erp_tenders', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  tenderNo: text('tender_no').notNull().unique(),
  packageTitle: text('package_title').notNull(),
  issuingAuthority: text('issuing_authority').notNull(),
  estimatedValue: doublePrecision('estimated_value').notNull().default(0),
  emdAmount: doublePrecision('emd_amount').notNull().default(0),
  submissionDate: text('submission_date').notNull(),
  status: text('status').notNull().default('Submitted'),
  winProbPct: doublePrecision('win_prob_pct').notNull().default(50),
  clientBudget: doublePrecision('client_budget').notNull().default(0),
  commercialLead: text('commercial_lead').notNull().default(''),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpVariationOrders = pgTable('erp_variation_orders', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  voNumber: text('vo_number').notNull().unique(),
  title: text('title').notNull(),
  reason: text('reason').notNull().default(''),
  amount: doublePrecision('amount').notNull().default(0),
  claimedAmount: doublePrecision('claimed_amount').notNull().default(0),
  impactDays: integer('impact_days').notNull().default(0),
  status: text('status').notNull().default('Submitted'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpMbEntries = pgTable('erp_mb_entries', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  mbNumber: text('mb_number').notNull().unique(),
  boqCode: text('boq_code').notNull(),
  wirRef: text('wir_ref').notNull().default(''),
  locationGrid: text('location_grid').notNull().default(''),
  description: text('description').notNull(),
  nos: doublePrecision('nos').notNull().default(1),
  length: doublePrecision('length').notNull().default(0),
  width: doublePrecision('width').notNull().default(0),
  height: doublePrecision('height').notNull().default(0),
  unit: text('unit').notNull(),
  recordedDate: text('recorded_date').notNull(),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpStockTransactions = pgTable('erp_stock_transactions', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  txnCode: text('txn_code').notNull().unique(),
  itemCode: text('item_code').notNull(),
  itemName: text('item_name').notNull(),
  txnType: text('txn_type').notNull(),
  qty: doublePrecision('qty').notNull().default(0),
  unit: text('unit').notNull(),
  sourceLocation: text('source_location').notNull().default(''),
  targetLocation: text('target_location').notNull().default(''),
  referenceNo: text('reference_no').notNull().default(''),
  txnDate: text('txn_date').notNull(),
  recordedBy: text('recorded_by').notNull().default(''),
  remarks: text('remarks').notNull().default(''),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpWorkOrders = pgTable('erp_work_orders', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  woNumber: text('wo_number').notNull().unique(),
  contractorName: text('contractor_name').notNull(),
  gstin: text('gstin').notNull().default(''),
  scope: text('scope').notNull(),
  supplySplit: text('supply_split').notNull().default(''),
  measurementStandard: text('measurement_standard').notNull().default('IS 1200'),
  retentionPct: doublePrecision('retention_pct').notNull().default(5),
  mobAdvancePct: doublePrecision('mob_advance_pct').notNull().default(10),
  contractValue: doublePrecision('contract_value').notNull().default(0),
  certifiedToDate: doublePrecision('certified_to_date').notNull().default(0),
  status: text('status').notNull().default('Pending Approval'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpSubcontractors = pgTable('erp_subcontractors', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  subcontractorCode: text('subcontractor_code').notNull().unique(),
  companyName: text('company_name').notNull(),
  trade: text('trade').notNull(),
  contactPerson: text('contact_person').notNull().default(''),
  email: text('email').notNull().default(''),
  phone: text('phone').notNull().default(''),
  gstin: text('gstin').notNull().default(''),
  pan: text('pan').notNull().default(''),
  contractValue: doublePrecision('contract_value').notNull().default(0),
  qualityRating: doublePrecision('quality_rating').notNull().default(85),
  status: text('status').notNull().default('Active'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpEquipmentMaintenance = pgTable('erp_equipment_maintenance', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  maintenanceCode: text('maintenance_code').notNull().unique(),
  assetCode: text('asset_code').notNull(),
  equipmentName: text('equipment_name').notNull(),
  maintenanceType: text('maintenance_type').notNull().default('Preventive'),
  scheduledDate: text('scheduled_date').notNull(),
  completedDate: text('completed_date').notNull().default(''),
  costInr: doublePrecision('cost_inr').notNull().default(0),
  technician: text('technician').notNull().default(''),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('Scheduled'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpDocuments = pgTable('erp_documents', {
  id: text('id').primaryKey(),
  projectId: text('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  docNumber: text('doc_number').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull().default('IFC Drawing'),
  revision: text('revision').notNull().default('Rev 00'),
  issuedBy: text('issued_by').notNull().default(''),
  issueDate: text('issue_date').notNull(),
  status: text('status').notNull().default('Under Authority Review'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmFollowups = pgTable('erp_crm_followups', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  followupCode: text('followup_code').notNull().unique(),
  leadId: text('lead_id').notNull().default(''),
  buyerName: text('buyer_name').notNull(),
  channel: text('channel').notNull().default('Call'),
  scheduledDate: text('scheduled_date').notNull(),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('Scheduled'),
  title: text('title').notNull().default(''),
  leadName: text('lead_name').notNull().default(''),
  done: text('done').notNull().default('No'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmOpportunities = pgTable('erp_crm_opportunities', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  oppCode: text('opp_code').notNull().unique(),
  title: text('title').notNull(),
  clientName: text('client_name').notNull(),
  unitType: text('unit_type').notNull().default(''),
  expectedValue: doublePrecision('expected_value').notNull().default(0),
  probabilityPct: doublePrecision('probability_pct').notNull().default(50),
  expectedCloseDate: text('expected_close_date').notNull().default(''),
  stage: text('stage').notNull().default('Qualification'),
  owner: text('owner').notNull().default(''),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmTransactions = pgTable('erp_crm_transactions', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  demandNo: text('demand_no').notNull().unique(),
  bookingNo: text('booking_no').notNull().default(''),
  buyerName: text('buyer_name').notNull(),
  unitNumber: text('unit_number').notNull().default(''),
  milestoneName: text('milestone_name').notNull().default(''),
  milestonePct: doublePrecision('milestone_pct').notNull().default(0),
  demandAmount: doublePrecision('demand_amount').notNull().default(0),
  receivedAmount: doublePrecision('received_amount').notNull().default(0),
  paymentMode: text('payment_mode').notNull().default('RTGS'),
  bankName: text('bank_name').notNull().default(''),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('Due'),
  txnRef: text('txn_ref').notNull().default(''),
  proofFile: text('proof_file').notNull().default(''),
  projectName: text('project_name').notNull().default(''),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpReProperties = pgTable('erp_re_properties', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  propertyCode: text('property_code').notNull().unique(),
  propertyName: text('property_name').notNull(),
  propertyType: text('property_type').notNull().default('Residential Tower'),
  city: text('city').notNull(),
  address: text('address').notNull().default(''),
  totalFloors: integer('total_floors').notNull().default(1),
  totalUnits: integer('total_units').notNull().default(0),
  totalAreaSqft: doublePrecision('total_area_sqft').notNull().default(0),
  reraRegNo: text('rera_reg_no').notNull().default(''),
  status: text('status').notNull().default('Under Construction'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpReUnits = pgTable(
  'erp_re_units',
  {
    id: text('id').primaryKey(),
    projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
    propertyCode: text('property_code').notNull().default(''),
    unitNumber: text('unit_number').notNull(),
    towerWing: text('tower_wing').notNull().default('Tower A'),
    floor: integer('floor').notNull().default(1),
    configuration: text('configuration').notNull().default('3 BHK'),
    carpetSqft: doublePrecision('carpet_sqft').notNull().default(0),
    basePrice: doublePrecision('base_price').notNull().default(0),
    facing: text('facing').notNull().default('East'),
    status: text('status').notNull().default('Available'),
    buyerName: text('buyer_name').notNull().default(''),
    projectName: text('project_name').notNull().default(''),
    ratePerSqft: doublePrecision('rate_per_sqft').notNull().default(0),
    parking: text('parking').notNull().default(''),
    unitType: text('unit_type').notNull().default(''),
    importJobId: text('import_job_id'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
  },
  (t) => [uniqueIndex('uq_re_unit_proj_num').on(t.projectId, t.unitNumber)]
);

export const erpReSalesRentals = pgTable('erp_re_sales_rentals', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  recordCode: text('record_code').notNull().unique(),
  recordKind: text('record_kind').notNull(),
  unitNumber: text('unit_number').notNull(),
  partyName: text('party_name').notNull(),
  partyPhone: text('party_phone').notNull().default(''),
  partyEmail: text('party_email').notNull().default(''),
  startDate: text('start_date').notNull(),
  endDate: text('end_date').notNull().default(''),
  contractAmount: doublePrecision('contract_amount').notNull().default(0),
  monthlyRent: doublePrecision('monthly_rent').notNull().default(0),
  depositAmount: doublePrecision('deposit_amount').notNull().default(0),
  status: text('status').notNull().default('Active'),
  importJobId: text('import_job_id'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmStatutoryConfig = pgTable('erp_crm_statutory_config', {
  id: text('id').primaryKey(),
  gst: doublePrecision('gst').notNull().default(5),
  gstC: doublePrecision('gst_c').notNull().default(12),
  mclr: doublePrecision('mclr').notNull().default(9.0),
  esc: doublePrecision('esc').notNull().default(70),
  regCap: doublePrecision('reg_cap').notNull().default(30000),
  cp: doublePrecision('cp').notNull().default(2.0),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmProjectRates = pgTable('erp_crm_project_rates', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  name: text('name').notNull().unique(),
  loc: text('loc').notNull(),
  ward: text('ward').notNull().default('MUM'),
  rera: text('rera').notNull().default(''),
  rate: doublePrecision('rate').notNull().default(0),
  rr: doublePrecision('rr').notNull().default(0),
  stM: doublePrecision('st_m').notNull().default(6),
  stF: doublePrecision('st_f').notNull().default(5),
  slabPct: doublePrecision('slab_pct').notNull().default(0),
  possDate: text('poss_date').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmBookings = pgTable('erp_crm_bookings', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  bookingNo: text('booking_no').notNull().unique(),
  bookingDate: text('booking_date').notNull(),
  customer: text('customer').notNull(),
  coApplicant: text('co_applicant').notNull().default('—'),
  unitNumber: text('unit_number').notNull(),
  av: doublePrecision('av').notNull().default(0),
  paid: doublePrecision('paid').notNull().default(0),
  fund: text('fund').notNull().default('Self-funded'),
  bank: text('bank').notNull().default(''),
  loan: doublePrecision('loan').notNull().default(0),
  afs: text('afs').notNull().default('Draft Prepared'),
  approved: text('approved').notNull().default('No'),
  draftFile: text('draft_file').notNull().default(''),
  mahaReraRegNo: text('maha_rera_reg_no').notNull().default(''),
  panNo: text('pan_no').notNull().default(''),
  kycVerified: integer('kyc_verified').notNull().default(0),
  aadhaarUploaded: integer('aadhaar_uploaded').notNull().default(0),
  panUploaded: integer('pan_uploaded').notNull().default(0),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmLoans = pgTable('erp_crm_loans', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  bookingId: text('booking_id').notNull().default(''),
  customer: text('customer').notNull(),
  unitNumber: text('unit_number').notNull(),
  bank: text('bank').notNull(),
  dsa: text('dsa').notNull().default(''),
  sanctioned: doublePrecision('sanctioned').notNull().default(0),
  disbursed: doublePrecision('disbursed').notNull().default(0),
  noc: text('noc').notNull().default('Pending'),
  tripartite: text('tripartite').notNull().default('Pending'),
  status: text('status').notNull().default('Sanctioned'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmHandovers = pgTable('erp_crm_handovers', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  unitNumber: text('unit_number').notNull(),
  customer: text('customer').notNull(),
  dues: text('dues').notNull().default('Pending'),
  oc: text('oc').notNull().default('Pending'),
  elec: text('elec').notNull().default('Pending'),
  fire: text('fire').notNull().default('Pending'),
  status: text('status').notNull().default('Not Ready'),
  keyHandoverDate: text('key_handover_date').notNull().default(''),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

export const erpCrmTickets = pgTable('erp_crm_tickets', {
  id: text('id').primaryKey(),
  projectId: text('project_id').references(() => projects.id, { onDelete: 'set null' }),
  ticketNo: text('ticket_no').notNull().unique(),
  unitNumber: text('unit_number').notNull(),
  customer: text('customer').notNull(),
  cat: text('cat').notNull(),
  desc: text('desc').notNull(),
  staff: text('staff').notNull().default(''),
  reportedDate: text('reported_date').notNull(),
  priority: text('priority').notNull().default('Normal'),
  status: text('status').notNull().default('Open'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
});

// ============================================================================
// DRIZZLE RELATIONS
// ============================================================================

export const rolesRelations = relations(roles, ({ many }) => ({
  users: many(users),
  rolePermissions: many(rolePermissions),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
  department: one(departments, { fields: [users.departmentId], references: [departments.id] }),
  sessions: many(userSessions),
  employeeProfile: one(employees),
  adminAccount: one(adminAccounts),
}));

export const userSessionsRelations = relations(userSessions, ({ one }) => ({
  user: one(users, { fields: [userSessions.userId], references: [users.id] }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  projectType: one(projectTypes, { fields: [projects.projectTypeId], references: [projectTypes.id] }),
  buildings: many(projectBuildings),
  floors: many(buildingFloors),
  documents: many(projectDocuments),
  budgets: many(projectBudgets),
  milestones: many(projectMilestones),
  tasks: many(tasks),
  schedules: many(projectSchedules),
  bimModels: many(bimModels),
  approvals: many(approvals),
}));

export const projectBuildingsRelations = relations(projectBuildings, ({ one, many }) => ({
  project: one(projects, { fields: [projectBuildings.projectId], references: [projects.id] }),
  floors: many(buildingFloors),
}));

export const buildingFloorsRelations = relations(buildingFloors, ({ one }) => ({
  project: one(projects, { fields: [buildingFloors.projectId], references: [projects.id] }),
  building: one(projectBuildings, { fields: [buildingFloors.buildingId], references: [projectBuildings.id] }),
}));

export const approvalsRelations = relations(approvals, ({ one, many }) => ({
  project: one(projects, { fields: [approvals.projectId], references: [projects.id] }),
  workflow: one(approvalWorkflows, { fields: [approvals.workflowId], references: [approvalWorkflows.id] }),
  history: many(approvalHistory),
  comments: many(approvalComments),
}));

export const tasksRelations = relations(tasks, ({ one, many }) => ({
  project: one(projects, { fields: [tasks.projectId], references: [projects.id] }),
  assignments: many(taskAssignments),
  comments: many(taskComments),
}));

export const bimModelsRelations = relations(bimModels, ({ one, many }) => ({
  project: one(projects, { fields: [bimModels.projectId], references: [projects.id] }),
  components: many(bimComponents),
  versions: many(modelVersions),
  metadata: many(modelMetadata),
}));
