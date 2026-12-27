import { ERP_MODULES_SEED } from '../../config/constants.ts';

export const CRM_MODULE_KEYS = ['crm_clients', 'crm_leads', 'crm_communication', 'crm_followups'] as const;

export const CRM_MODULES_METADATA = ERP_MODULES_SEED.filter((m) => m.category === 'CRM');

export const CRM_MYSQL_SCHEMA_TABLES = [
  'crm_leads',
  'crm_clients',
  'tower_units',
  'unit_bookings',
  'customer_communications',
  'crm_followups',
] as const;
