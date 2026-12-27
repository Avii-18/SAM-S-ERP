CREATE TABLE "admin_accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"employee_id" text NOT NULL,
	"department" text DEFAULT 'IT & Administration' NOT NULL,
	"designation" text DEFAULT 'System Administrator' NOT NULL,
	"admin_level" text DEFAULT 'Admin' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"created_by_user_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "admin_accounts_user_id_unique" UNIQUE("user_id")
);
--> statement-breakpoint
CREATE TABLE "approval_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"approval_id" text NOT NULL,
	"project_id" text,
	"author_user_id" text,
	"author_name" text NOT NULL,
	"comment" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_history" (
	"id" text PRIMARY KEY NOT NULL,
	"approval_id" text NOT NULL,
	"project_id" text,
	"action" text NOT NULL,
	"from_status" text DEFAULT '' NOT NULL,
	"to_status" text NOT NULL,
	"actor_user_id" text,
	"actor_name" text NOT NULL,
	"actor_role" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"acted_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "approval_workflows" (
	"id" text PRIMARY KEY NOT NULL,
	"workflow_code" text NOT NULL,
	"name" text NOT NULL,
	"approval_type" text NOT NULL,
	"min_amount" double precision DEFAULT 0 NOT NULL,
	"max_amount" double precision DEFAULT 0 NOT NULL,
	"department" text DEFAULT 'Executive & PMO' NOT NULL,
	"steps_json" text DEFAULT '[]' NOT NULL,
	"sla_hours" integer DEFAULT 48 NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "approval_workflows_workflow_code_unique" UNIQUE("workflow_code")
);
--> statement-breakpoint
CREATE TABLE "approvals" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"workflow_id" text,
	"approval_code" text NOT NULL,
	"approval_type" text NOT NULL,
	"title" text NOT NULL,
	"department" text DEFAULT '' NOT NULL,
	"authority" text DEFAULT 'Internal Workflow' NOT NULL,
	"requester" text DEFAULT '' NOT NULL,
	"amount_inr" double precision DEFAULT 0 NOT NULL,
	"stage" text DEFAULT 'Construction' NOT NULL,
	"status" text DEFAULT 'Under Scrutiny' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"submitted_date" text NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "approvals_approval_code_unique" UNIQUE("approval_code")
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"actor_user_id" text,
	"actor_username" text NOT NULL,
	"action" text NOT NULL,
	"module" text NOT NULL,
	"record_id" text,
	"previous_value" text,
	"updated_value" text,
	"result" text DEFAULT 'Success' NOT NULL,
	"ip_address" text DEFAULT 'unknown' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bim_buildings" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"bim_model_id" text,
	"project_building_id" text,
	"building_code" text NOT NULL,
	"name" text NOT NULL,
	"building_type" text DEFAULT 'Residential Tower' NOT NULL,
	"floors_count" integer DEFAULT 10 NOT NULL,
	"basements_count" integer DEFAULT 1 NOT NULL,
	"position_x" double precision DEFAULT 0 NOT NULL,
	"position_z" double precision DEFAULT 0 NOT NULL,
	"width_m" double precision DEFAULT 24 NOT NULL,
	"depth_m" double precision DEFAULT 16 NOT NULL,
	"floor_height_m" double precision DEFAULT 3.2 NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"geometry_json" text DEFAULT '{}' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bim_components" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"bim_model_id" text NOT NULL,
	"bim_building_id" text,
	"bim_floor_id" text,
	"component_guid" text NOT NULL,
	"element_type" text NOT NULL,
	"label" text NOT NULL,
	"material_spec" text DEFAULT '' NOT NULL,
	"wbs_code" text DEFAULT '' NOT NULL,
	"boq_code" text DEFAULT '' NOT NULL,
	"transform_json" text DEFAULT '{}' NOT NULL,
	"dimensions_json" text DEFAULT '{}' NOT NULL,
	"status" text DEFAULT 'In Progress' NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bim_floors" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"bim_building_id" text NOT NULL,
	"building_floor_id" text,
	"floor_code" text NOT NULL,
	"floor_number" integer DEFAULT 1 NOT NULL,
	"label" text NOT NULL,
	"elevation_m" double precision DEFAULT 0 NOT NULL,
	"height_m" double precision DEFAULT 3.2 NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Planned' NOT NULL,
	"geometry_json" text DEFAULT '{}' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "bim_models" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"model_code" text NOT NULL,
	"name" text NOT NULL,
	"discipline" text DEFAULT 'Federated Architectural + Structural' NOT NULL,
	"source_format" text DEFAULT 'THREE_PROCEDURAL' NOT NULL,
	"file_name" text DEFAULT '' NOT NULL,
	"stored_path" text DEFAULT '' NOT NULL,
	"file_size_bytes" integer DEFAULT 0 NOT NULL,
	"current_version" integer DEFAULT 1 NOT NULL,
	"active_status" text DEFAULT 'Active' NOT NULL,
	"total_components" integer DEFAULT 0 NOT NULL,
	"bounding_box_json" text DEFAULT '{}' NOT NULL,
	"scene_config_json" text DEFAULT '{}' NOT NULL,
	"created_by" text DEFAULT 'System' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "bim_models_model_code_unique" UNIQUE("model_code")
);
--> statement-breakpoint
CREATE TABLE "bim_progress_snapshots" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"snapshot_label" text NOT NULL,
	"recorded_at" text NOT NULL,
	"recorded_by" text DEFAULT '' NOT NULL,
	"overall_pct" double precision DEFAULT 0 NOT NULL,
	"planned_pct" double precision DEFAULT 0 NOT NULL,
	"building_states_json" text DEFAULT '{}' NOT NULL,
	"floor_states_json" text DEFAULT '{}' NOT NULL,
	"notes" text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "building_floors" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"building_id" text NOT NULL,
	"floor_code" text NOT NULL,
	"floor_number" integer DEFAULT 1 NOT NULL,
	"label" text NOT NULL,
	"elevation_m" double precision DEFAULT 0 NOT NULL,
	"area_sqm" double precision DEFAULT 0 NOT NULL,
	"slab_status" text DEFAULT 'Planned' NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"structural_status" text DEFAULT 'Planned' NOT NULL,
	"mep_status" text DEFAULT 'Pending' NOT NULL,
	"finishing_status" text DEFAULT 'Pending' NOT NULL,
	"metadata_json" text DEFAULT '{}' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "client_contacts" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"client_id" text,
	"contact_code" text NOT NULL,
	"full_name" text NOT NULL,
	"role_title" text DEFAULT '' NOT NULL,
	"client_or_company" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"is_primary" integer DEFAULT 0 NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "client_contacts_contact_code_unique" UNIQUE("contact_code")
);
--> statement-breakpoint
CREATE TABLE "clients" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"client_code" text NOT NULL,
	"name" text NOT NULL,
	"company_name" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"pan" text DEFAULT '' NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"client_type" text DEFAULT 'Individual Buyer' NOT NULL,
	"residency_type" text DEFAULT 'Resident' NOT NULL,
	"aadhaar4" text DEFAULT '' NOT NULL,
	"gender" text DEFAULT 'Male' NOT NULL,
	"kyc" text DEFAULT 'Verified' NOT NULL,
	"assigned_rm" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "clients_client_code_unique" UNIQUE("client_code")
);
--> statement-breakpoint
CREATE TABLE "communications" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"comm_code" text NOT NULL,
	"client_id" text,
	"lead_id" text,
	"channel" text DEFAULT 'Email' NOT NULL,
	"direction" text DEFAULT 'Outbound' NOT NULL,
	"subject" text NOT NULL,
	"message_body" text DEFAULT '' NOT NULL,
	"recipient" text DEFAULT '' NOT NULL,
	"sent_by" text DEFAULT 'System' NOT NULL,
	"status" text DEFAULT 'Sent' NOT NULL,
	"communicated_at" text NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "communications_comm_code_unique" UNIQUE("comm_code")
);
--> statement-breakpoint
CREATE TABLE "component_progress" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"bim_component_id" text NOT NULL,
	"inspection_status" text DEFAULT 'In Progress' NOT NULL,
	"completion_pct" integer DEFAULT 0 NOT NULL,
	"recorded_by" text DEFAULT 'Site Engineer' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"recorded_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contracts" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"contract_code" text NOT NULL,
	"title" text NOT NULL,
	"contract_type" text DEFAULT 'Agreement for Sale' NOT NULL,
	"client_id" text,
	"party_name" text NOT NULL,
	"unit_number" text DEFAULT '' NOT NULL,
	"contract_value" double precision DEFAULT 0 NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"terms_summary" text DEFAULT '' NOT NULL,
	"document_id" text,
	"signed_at" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "contracts_contract_code_unique" UNIQUE("contract_code")
);
--> statement-breakpoint
CREATE TABLE "daily_progress_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"dpr_code" text NOT NULL,
	"dpr_date" text NOT NULL,
	"shift" text DEFAULT 'Day Shift (08:00-20:00)' NOT NULL,
	"weather" text DEFAULT 'Clear' NOT NULL,
	"masons" integer DEFAULT 0 NOT NULL,
	"bar_benders" integer DEFAULT 0 NOT NULL,
	"carpenters" integer DEFAULT 0 NOT NULL,
	"helpers" integer DEFAULT 0 NOT NULL,
	"mep_techs" integer DEFAULT 0 NOT NULL,
	"activity_summary" text NOT NULL,
	"achieved_qty" text DEFAULT '' NOT NULL,
	"delay_note" text DEFAULT '' NOT NULL,
	"building_id" text DEFAULT '' NOT NULL,
	"building_name" text DEFAULT '' NOT NULL,
	"floor_id" text DEFAULT '' NOT NULL,
	"floor_name" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "daily_progress_reports_dpr_code_unique" UNIQUE("dpr_code")
);
--> statement-breakpoint
CREATE TABLE "departments" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"head_name" text DEFAULT '' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "departments_name_unique" UNIQUE("name"),
	CONSTRAINT "departments_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "employee_records" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"user_id" text,
	"emp_code" text NOT NULL,
	"name" text NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"designation" text NOT NULL,
	"department" text NOT NULL,
	"pan" text DEFAULT '' NOT NULL,
	"aadhaar_masked" text DEFAULT '' NOT NULL,
	"uan" text DEFAULT '' NOT NULL,
	"esic_no" text DEFAULT '' NOT NULL,
	"bocw_reg" text DEFAULT '' NOT NULL,
	"monthly_basic" double precision DEFAULT 0 NOT NULL,
	"monthly_allowances" double precision DEFAULT 0 NOT NULL,
	"overtime_pay" double precision DEFAULT 0 NOT NULL,
	"years_of_service" double precision DEFAULT 0 NOT NULL,
	"joining_date" text NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "employee_records_emp_code_unique" UNIQUE("emp_code")
);
--> statement-breakpoint
CREATE TABLE "employees" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"employee_id" text NOT NULL,
	"full_name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"department" text DEFAULT 'Executive & PMO' NOT NULL,
	"designation" text DEFAULT 'Project Engineer' NOT NULL,
	"assigned_project_id" text,
	"assigned_project_name" text DEFAULT 'All Sites' NOT NULL,
	"assigned_site" text DEFAULT 'Mumbai HQ' NOT NULL,
	"role_id" text NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"joining_date" text NOT NULL,
	"last_login_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "employees_user_id_unique" UNIQUE("user_id"),
	CONSTRAINT "employees_employee_id_unique" UNIQUE("employee_id")
);
--> statement-breakpoint
CREATE TABLE "erp_attendance" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"attendance_key" text NOT NULL,
	"emp_code" text NOT NULL,
	"employee_name" text NOT NULL,
	"department" text DEFAULT '' NOT NULL,
	"attendance_date" text NOT NULL,
	"status" text DEFAULT 'Present' NOT NULL,
	"check_in" text DEFAULT '09:00' NOT NULL,
	"check_out" text DEFAULT '18:00' NOT NULL,
	"shift" text DEFAULT 'Day Shift' NOT NULL,
	"overtime_hours" double precision DEFAULT 0 NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_attendance_attendance_key_unique" UNIQUE("attendance_key")
);
--> statement-breakpoint
CREATE TABLE "erp_boq_items" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"boq_code" text NOT NULL,
	"is_code" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"category" text DEFAULT 'Civil & Structural' NOT NULL,
	"discipline" text DEFAULT 'Civil & Structural' NOT NULL,
	"unit" text NOT NULL,
	"boq_qty" double precision DEFAULT 0 NOT NULL,
	"executed_qty" double precision DEFAULT 0 NOT NULL,
	"rate" double precision DEFAULT 0 NOT NULL,
	"actual_rate" double precision DEFAULT 0 NOT NULL,
	"drawing_ref" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_crm_bookings" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"booking_no" text NOT NULL,
	"booking_date" text NOT NULL,
	"customer" text NOT NULL,
	"co_applicant" text DEFAULT '—' NOT NULL,
	"unit_number" text NOT NULL,
	"av" double precision DEFAULT 0 NOT NULL,
	"paid" double precision DEFAULT 0 NOT NULL,
	"fund" text DEFAULT 'Self-funded' NOT NULL,
	"bank" text DEFAULT '' NOT NULL,
	"loan" double precision DEFAULT 0 NOT NULL,
	"afs" text DEFAULT 'Draft Prepared' NOT NULL,
	"approved" text DEFAULT 'No' NOT NULL,
	"draft_file" text DEFAULT '' NOT NULL,
	"maha_rera_reg_no" text DEFAULT '' NOT NULL,
	"pan_no" text DEFAULT '' NOT NULL,
	"kyc_verified" integer DEFAULT 0 NOT NULL,
	"aadhaar_uploaded" integer DEFAULT 0 NOT NULL,
	"pan_uploaded" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_crm_bookings_booking_no_unique" UNIQUE("booking_no")
);
--> statement-breakpoint
CREATE TABLE "erp_crm_followups" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"followup_code" text NOT NULL,
	"lead_id" text DEFAULT '' NOT NULL,
	"buyer_name" text NOT NULL,
	"channel" text DEFAULT 'Call' NOT NULL,
	"scheduled_date" text NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Scheduled' NOT NULL,
	"title" text DEFAULT '' NOT NULL,
	"lead_name" text DEFAULT '' NOT NULL,
	"done" text DEFAULT 'No' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_crm_followups_followup_code_unique" UNIQUE("followup_code")
);
--> statement-breakpoint
CREATE TABLE "erp_crm_handovers" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"unit_number" text NOT NULL,
	"customer" text NOT NULL,
	"dues" text DEFAULT 'Pending' NOT NULL,
	"oc" text DEFAULT 'Pending' NOT NULL,
	"elec" text DEFAULT 'Pending' NOT NULL,
	"fire" text DEFAULT 'Pending' NOT NULL,
	"status" text DEFAULT 'Not Ready' NOT NULL,
	"key_handover_date" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_crm_loans" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"booking_id" text DEFAULT '' NOT NULL,
	"customer" text NOT NULL,
	"unit_number" text NOT NULL,
	"bank" text NOT NULL,
	"dsa" text DEFAULT '' NOT NULL,
	"sanctioned" double precision DEFAULT 0 NOT NULL,
	"disbursed" double precision DEFAULT 0 NOT NULL,
	"noc" text DEFAULT 'Pending' NOT NULL,
	"tripartite" text DEFAULT 'Pending' NOT NULL,
	"status" text DEFAULT 'Sanctioned' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_crm_opportunities" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"opp_code" text NOT NULL,
	"title" text NOT NULL,
	"client_name" text NOT NULL,
	"unit_type" text DEFAULT '' NOT NULL,
	"expected_value" double precision DEFAULT 0 NOT NULL,
	"probability_pct" double precision DEFAULT 50 NOT NULL,
	"expected_close_date" text DEFAULT '' NOT NULL,
	"stage" text DEFAULT 'Qualification' NOT NULL,
	"owner" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_crm_opportunities_opp_code_unique" UNIQUE("opp_code")
);
--> statement-breakpoint
CREATE TABLE "erp_crm_project_rates" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"name" text NOT NULL,
	"loc" text NOT NULL,
	"ward" text DEFAULT 'MUM' NOT NULL,
	"rera" text DEFAULT '' NOT NULL,
	"rate" double precision DEFAULT 0 NOT NULL,
	"rr" double precision DEFAULT 0 NOT NULL,
	"st_m" double precision DEFAULT 6 NOT NULL,
	"st_f" double precision DEFAULT 5 NOT NULL,
	"slab_pct" double precision DEFAULT 0 NOT NULL,
	"poss_date" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_crm_project_rates_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "erp_crm_statutory_config" (
	"id" text PRIMARY KEY NOT NULL,
	"gst" double precision DEFAULT 5 NOT NULL,
	"gst_c" double precision DEFAULT 12 NOT NULL,
	"mclr" double precision DEFAULT 9 NOT NULL,
	"esc" double precision DEFAULT 70 NOT NULL,
	"reg_cap" double precision DEFAULT 30000 NOT NULL,
	"cp" double precision DEFAULT 2 NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_crm_tickets" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"ticket_no" text NOT NULL,
	"unit_number" text NOT NULL,
	"customer" text NOT NULL,
	"cat" text NOT NULL,
	"desc" text NOT NULL,
	"staff" text DEFAULT '' NOT NULL,
	"reported_date" text NOT NULL,
	"priority" text DEFAULT 'Normal' NOT NULL,
	"status" text DEFAULT 'Open' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_crm_tickets_ticket_no_unique" UNIQUE("ticket_no")
);
--> statement-breakpoint
CREATE TABLE "erp_crm_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"demand_no" text NOT NULL,
	"booking_no" text DEFAULT '' NOT NULL,
	"buyer_name" text NOT NULL,
	"unit_number" text DEFAULT '' NOT NULL,
	"milestone_name" text DEFAULT '' NOT NULL,
	"milestone_pct" double precision DEFAULT 0 NOT NULL,
	"demand_amount" double precision DEFAULT 0 NOT NULL,
	"received_amount" double precision DEFAULT 0 NOT NULL,
	"payment_mode" text DEFAULT 'RTGS' NOT NULL,
	"bank_name" text DEFAULT '' NOT NULL,
	"due_date" text NOT NULL,
	"status" text DEFAULT 'Due' NOT NULL,
	"txn_ref" text DEFAULT '' NOT NULL,
	"proof_file" text DEFAULT '' NOT NULL,
	"project_name" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_crm_transactions_demand_no_unique" UNIQUE("demand_no")
);
--> statement-breakpoint
CREATE TABLE "erp_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"doc_number" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'IFC Drawing' NOT NULL,
	"revision" text DEFAULT 'Rev 00' NOT NULL,
	"issued_by" text DEFAULT '' NOT NULL,
	"issue_date" text NOT NULL,
	"status" text DEFAULT 'Under Authority Review' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_documents_doc_number_unique" UNIQUE("doc_number")
);
--> statement-breakpoint
CREATE TABLE "erp_equipment_maintenance" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"maintenance_code" text NOT NULL,
	"asset_code" text NOT NULL,
	"equipment_name" text NOT NULL,
	"maintenance_type" text DEFAULT 'Preventive' NOT NULL,
	"scheduled_date" text NOT NULL,
	"completed_date" text DEFAULT '' NOT NULL,
	"cost_inr" double precision DEFAULT 0 NOT NULL,
	"technician" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Scheduled' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_equipment_maintenance_maintenance_code_unique" UNIQUE("maintenance_code")
);
--> statement-breakpoint
CREATE TABLE "erp_leave_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"leave_code" text NOT NULL,
	"emp_code" text NOT NULL,
	"employee_name" text NOT NULL,
	"leave_type" text NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text NOT NULL,
	"days_count" double precision DEFAULT 1 NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Pending Approval' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_leave_requests_leave_code_unique" UNIQUE("leave_code")
);
--> statement-breakpoint
CREATE TABLE "erp_mb_entries" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"mb_number" text NOT NULL,
	"boq_code" text NOT NULL,
	"wir_ref" text DEFAULT '' NOT NULL,
	"location_grid" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"nos" double precision DEFAULT 1 NOT NULL,
	"length" double precision DEFAULT 0 NOT NULL,
	"width" double precision DEFAULT 0 NOT NULL,
	"height" double precision DEFAULT 0 NOT NULL,
	"unit" text NOT NULL,
	"recorded_date" text NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_mb_entries_mb_number_unique" UNIQUE("mb_number")
);
--> statement-breakpoint
CREATE TABLE "erp_payroll" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"payroll_code" text NOT NULL,
	"emp_code" text NOT NULL,
	"employee_name" text NOT NULL,
	"department" text DEFAULT '' NOT NULL,
	"pay_period" text NOT NULL,
	"basic_salary" double precision DEFAULT 0 NOT NULL,
	"allowances" double precision DEFAULT 0 NOT NULL,
	"overtime_pay" double precision DEFAULT 0 NOT NULL,
	"deductions" double precision DEFAULT 0 NOT NULL,
	"net_salary" double precision DEFAULT 0 NOT NULL,
	"payment_status" text DEFAULT 'Processed' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_payroll_payroll_code_unique" UNIQUE("payroll_code")
);
--> statement-breakpoint
CREATE TABLE "erp_re_properties" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"property_code" text NOT NULL,
	"property_name" text NOT NULL,
	"property_type" text DEFAULT 'Residential Tower' NOT NULL,
	"city" text NOT NULL,
	"address" text DEFAULT '' NOT NULL,
	"total_floors" integer DEFAULT 1 NOT NULL,
	"total_units" integer DEFAULT 0 NOT NULL,
	"total_area_sqft" double precision DEFAULT 0 NOT NULL,
	"rera_reg_no" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Under Construction' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_re_properties_property_code_unique" UNIQUE("property_code")
);
--> statement-breakpoint
CREATE TABLE "erp_re_sales_rentals" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"record_code" text NOT NULL,
	"record_kind" text NOT NULL,
	"unit_number" text NOT NULL,
	"party_name" text NOT NULL,
	"party_phone" text DEFAULT '' NOT NULL,
	"party_email" text DEFAULT '' NOT NULL,
	"start_date" text NOT NULL,
	"end_date" text DEFAULT '' NOT NULL,
	"contract_amount" double precision DEFAULT 0 NOT NULL,
	"monthly_rent" double precision DEFAULT 0 NOT NULL,
	"deposit_amount" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_re_sales_rentals_record_code_unique" UNIQUE("record_code")
);
--> statement-breakpoint
CREATE TABLE "erp_re_units" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"property_code" text DEFAULT '' NOT NULL,
	"unit_number" text NOT NULL,
	"tower_wing" text DEFAULT 'Tower A' NOT NULL,
	"floor" integer DEFAULT 1 NOT NULL,
	"configuration" text DEFAULT '3 BHK' NOT NULL,
	"carpet_sqft" double precision DEFAULT 0 NOT NULL,
	"base_price" double precision DEFAULT 0 NOT NULL,
	"facing" text DEFAULT 'East' NOT NULL,
	"status" text DEFAULT 'Available' NOT NULL,
	"buyer_name" text DEFAULT '' NOT NULL,
	"project_name" text DEFAULT '' NOT NULL,
	"rate_per_sqft" double precision DEFAULT 0 NOT NULL,
	"parking" text DEFAULT '' NOT NULL,
	"unit_type" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_stock_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"txn_code" text NOT NULL,
	"item_code" text NOT NULL,
	"item_name" text NOT NULL,
	"txn_type" text NOT NULL,
	"qty" double precision DEFAULT 0 NOT NULL,
	"unit" text NOT NULL,
	"source_location" text DEFAULT '' NOT NULL,
	"target_location" text DEFAULT '' NOT NULL,
	"reference_no" text DEFAULT '' NOT NULL,
	"txn_date" text NOT NULL,
	"recorded_by" text DEFAULT '' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_stock_transactions_txn_code_unique" UNIQUE("txn_code")
);
--> statement-breakpoint
CREATE TABLE "erp_subcontractors" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"subcontractor_code" text NOT NULL,
	"company_name" text NOT NULL,
	"trade" text NOT NULL,
	"contact_person" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"pan" text DEFAULT '' NOT NULL,
	"contract_value" double precision DEFAULT 0 NOT NULL,
	"quality_rating" double precision DEFAULT 85 NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_subcontractors_subcontractor_code_unique" UNIQUE("subcontractor_code")
);
--> statement-breakpoint
CREATE TABLE "erp_tenders" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"tender_no" text NOT NULL,
	"package_title" text NOT NULL,
	"issuing_authority" text NOT NULL,
	"estimated_value" double precision DEFAULT 0 NOT NULL,
	"emd_amount" double precision DEFAULT 0 NOT NULL,
	"submission_date" text NOT NULL,
	"status" text DEFAULT 'Submitted' NOT NULL,
	"win_prob_pct" double precision DEFAULT 50 NOT NULL,
	"client_budget" double precision DEFAULT 0 NOT NULL,
	"commercial_lead" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_tenders_tender_no_unique" UNIQUE("tender_no")
);
--> statement-breakpoint
CREATE TABLE "erp_variation_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"vo_number" text NOT NULL,
	"title" text NOT NULL,
	"reason" text DEFAULT '' NOT NULL,
	"amount" double precision DEFAULT 0 NOT NULL,
	"claimed_amount" double precision DEFAULT 0 NOT NULL,
	"impact_days" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Submitted' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_variation_orders_vo_number_unique" UNIQUE("vo_number")
);
--> statement-breakpoint
CREATE TABLE "erp_work_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"wo_number" text NOT NULL,
	"contractor_name" text NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"scope" text NOT NULL,
	"supply_split" text DEFAULT '' NOT NULL,
	"measurement_standard" text DEFAULT 'IS 1200' NOT NULL,
	"retention_pct" double precision DEFAULT 5 NOT NULL,
	"mob_advance_pct" double precision DEFAULT 10 NOT NULL,
	"contract_value" double precision DEFAULT 0 NOT NULL,
	"certified_to_date" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Pending Approval' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "erp_work_orders_wo_number_unique" UNIQUE("wo_number")
);
--> statement-breakpoint
CREATE TABLE "financial_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"txn_code" text NOT NULL,
	"txn_type" text DEFAULT 'EXPENSE' NOT NULL,
	"category" text NOT NULL,
	"party_name" text DEFAULT '' NOT NULL,
	"invoice_id" text,
	"payment_id" text,
	"debit_amount" double precision DEFAULT 0 NOT NULL,
	"credit_amount" double precision DEFAULT 0 NOT NULL,
	"gst_amount" double precision DEFAULT 0 NOT NULL,
	"tds_amount" double precision DEFAULT 0 NOT NULL,
	"account_head" text DEFAULT 'Project Escrow Account' NOT NULL,
	"reference_no" text DEFAULT '' NOT NULL,
	"txn_date" text NOT NULL,
	"status" text DEFAULT 'Posted' NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"created_by" text DEFAULT 'System' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "financial_transactions_txn_code_unique" UNIQUE("txn_code")
);
--> statement-breakpoint
CREATE TABLE "hse_records" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"record_type" text NOT NULL,
	"ref_no" text NOT NULL,
	"title_or_work_type" text NOT NULL,
	"zone" text DEFAULT '' NOT NULL,
	"officer_or_conductor" text DEFAULT '' NOT NULL,
	"record_date" text NOT NULL,
	"score_or_count" double precision DEFAULT 0 NOT NULL,
	"remarks" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "hse_records_ref_no_unique" UNIQUE("ref_no")
);
--> statement-breakpoint
CREATE TABLE "import_job_items" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"row_number" integer NOT NULL,
	"record_key" text DEFAULT '' NOT NULL,
	"action" text NOT NULL,
	"status" text NOT NULL,
	"raw_data_json" text DEFAULT '{}' NOT NULL,
	"mapped_data_json" text DEFAULT '{}' NOT NULL,
	"error_message" text,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "import_jobs" (
	"id" text PRIMARY KEY NOT NULL,
	"entity_key" text NOT NULL,
	"module_key" text NOT NULL,
	"module_name" text NOT NULL,
	"entity_label" text NOT NULL,
	"project_id" text,
	"project_name" text,
	"file_name" text NOT NULL,
	"file_ext" text NOT NULL,
	"file_size_bytes" integer DEFAULT 0 NOT NULL,
	"file_sha256" text DEFAULT '' NOT NULL,
	"stored_file_path" text,
	"duplicate_strategy" text DEFAULT 'INSERT_ONLY' NOT NULL,
	"commit_mode" text DEFAULT 'SKIP_INVALID' NOT NULL,
	"column_mapping_json" text DEFAULT '{}' NOT NULL,
	"total_rows" integer DEFAULT 0 NOT NULL,
	"valid_rows" integer DEFAULT 0 NOT NULL,
	"invalid_rows" integer DEFAULT 0 NOT NULL,
	"duplicate_rows" integer DEFAULT 0 NOT NULL,
	"inserted_rows" integer DEFAULT 0 NOT NULL,
	"updated_rows" integer DEFAULT 0 NOT NULL,
	"skipped_rows" integer DEFAULT 0 NOT NULL,
	"failed_rows" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Processing' NOT NULL,
	"error_summary" text,
	"imported_by_user_id" text,
	"imported_by_username" text NOT NULL,
	"imported_by_name" text NOT NULL,
	"started_at" text NOT NULL,
	"completed_at" text
);
--> statement-breakpoint
CREATE TABLE "import_validation_errors" (
	"id" text PRIMARY KEY NOT NULL,
	"job_id" text NOT NULL,
	"row_number" integer NOT NULL,
	"field_name" text DEFAULT '' NOT NULL,
	"excel_column" text DEFAULT '' NOT NULL,
	"raw_value" text DEFAULT '' NOT NULL,
	"error_code" text DEFAULT 'VALIDATION_ERROR' NOT NULL,
	"error_message" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"vendor_id" text,
	"po_id" text,
	"bill_number" text NOT NULL,
	"invoice_type" text DEFAULT 'RA_BILL' NOT NULL,
	"contractor_name" text DEFAULT '' NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"period_end" text NOT NULL,
	"due_date" text DEFAULT '' NOT NULL,
	"gross_value" double precision DEFAULT 0 NOT NULL,
	"retention_pct" double precision DEFAULT 5 NOT NULL,
	"mob_advance_recovery" double precision DEFAULT 0 NOT NULL,
	"gst_pct" double precision DEFAULT 18 NOT NULL,
	"tds_pct" double precision DEFAULT 2 NOT NULL,
	"utr_number" text DEFAULT '' NOT NULL,
	"bank_name" text DEFAULT '' NOT NULL,
	"approval_step" integer DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'Under QS Verification' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "invoices_bill_number_unique" UNIQUE("bill_number")
);
--> statement-breakpoint
CREATE TABLE "leads" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"lead_code" text NOT NULL,
	"buyer_name" text NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"is_nri" integer DEFAULT 0 NOT NULL,
	"source" text DEFAULT 'Walk-in' NOT NULL,
	"budget_cr" double precision DEFAULT 0 NOT NULL,
	"preferred_unit_type" text DEFAULT '' NOT NULL,
	"stage" text DEFAULT 'New Enquiry' NOT NULL,
	"assigned_rm" text DEFAULT '' NOT NULL,
	"last_contacted" text DEFAULT '' NOT NULL,
	"project_name" text DEFAULT '' NOT NULL,
	"cp_name" text DEFAULT '' NOT NULL,
	"dnd" text DEFAULT 'Consent given' NOT NULL,
	"next_action" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "leads_lead_code_unique" UNIQUE("lead_code")
);
--> statement-breakpoint
CREATE TABLE "login_attempts" (
	"id" text PRIMARY KEY NOT NULL,
	"login_identifier" text NOT NULL,
	"portal" text DEFAULT 'erp' NOT NULL,
	"ip_address" text DEFAULT 'unknown' NOT NULL,
	"success" integer DEFAULT 0 NOT NULL,
	"failure_reason" text,
	"attempted_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "material_consumption" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"material_id" text,
	"consumption_code" text NOT NULL,
	"material_name" text NOT NULL,
	"category" text DEFAULT 'General' NOT NULL,
	"unit" text NOT NULL,
	"wbs_code" text DEFAULT '' NOT NULL,
	"theoretical_qty" double precision DEFAULT 0 NOT NULL,
	"actual_issued_qty" double precision DEFAULT 0 NOT NULL,
	"consumed_qty" double precision DEFAULT 0 NOT NULL,
	"wastage_pct" double precision DEFAULT 0 NOT NULL,
	"log_date" text NOT NULL,
	"qa_status" text DEFAULT 'Accepted' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "material_consumption_consumption_code_unique" UNIQUE("consumption_code")
);
--> statement-breakpoint
CREATE TABLE "materials" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"item_code" text NOT NULL,
	"item_name" text NOT NULL,
	"spec" text DEFAULT '' NOT NULL,
	"category" text DEFAULT 'General' NOT NULL,
	"unit" text NOT NULL,
	"central_yard_qty" double precision DEFAULT 0 NOT NULL,
	"site_a_qty" double precision DEFAULT 0 NOT NULL,
	"site_b_qty" double precision DEFAULT 0 NOT NULL,
	"reorder_threshold" double precision DEFAULT 0 NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "materials_item_code_unique" UNIQUE("item_code")
);
--> statement-breakpoint
CREATE TABLE "model_metadata" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"bim_model_id" text NOT NULL,
	"meta_key" text NOT NULL,
	"meta_category" text DEFAULT 'Geometry' NOT NULL,
	"meta_value_json" text DEFAULT '{}' NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "model_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"bim_model_id" text NOT NULL,
	"version_tag" text NOT NULL,
	"version_number" integer DEFAULT 1 NOT NULL,
	"change_summary" text DEFAULT '' NOT NULL,
	"snapshot_json" text DEFAULT '{}' NOT NULL,
	"source_drawing_id" text,
	"created_by" text DEFAULT 'System' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modules" (
	"id" text PRIMARY KEY NOT NULL,
	"module_key" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"display_order" integer DEFAULT 0 NOT NULL,
	"is_active" integer DEFAULT 1 NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "modules_module_key_unique" UNIQUE("module_key")
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"invoice_id" text,
	"payment_code" text NOT NULL,
	"unit_number" text DEFAULT '' NOT NULL,
	"payer_name" text NOT NULL,
	"payment_for" text DEFAULT 'Installment' NOT NULL,
	"amount" double precision DEFAULT 0 NOT NULL,
	"payment_date" text NOT NULL,
	"payment_mode" text DEFAULT 'RTGS' NOT NULL,
	"reference_no" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Received' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "payments_payment_code_unique" UNIQUE("payment_code")
);
--> statement-breakpoint
CREATE TABLE "permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"action_key" text NOT NULL,
	"label" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	CONSTRAINT "permissions_action_key_unique" UNIQUE("action_key")
);
--> statement-breakpoint
CREATE TABLE "procurement_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"mr_number" text NOT NULL,
	"material_name" text NOT NULL,
	"spec" text DEFAULT '' NOT NULL,
	"main_category" text DEFAULT '' NOT NULL,
	"sub_category" text DEFAULT '' NOT NULL,
	"wbs_code" text DEFAULT '' NOT NULL,
	"target_site" text DEFAULT '' NOT NULL,
	"qty" double precision DEFAULT 0 NOT NULL,
	"unit" text NOT NULL,
	"required_by" text NOT NULL,
	"requested_by" text NOT NULL,
	"priority" text DEFAULT 'Standard' NOT NULL,
	"status" text DEFAULT 'Pending Approval' NOT NULL,
	"building_id" text DEFAULT '' NOT NULL,
	"building_name" text DEFAULT '' NOT NULL,
	"floor_id" text DEFAULT '' NOT NULL,
	"floor_name" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "procurement_requests_mr_number_unique" UNIQUE("mr_number")
);
--> statement-breakpoint
CREATE TABLE "project_budgets" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"budget_code" text NOT NULL,
	"fiscal_year" text DEFAULT 'FY 2026-27' NOT NULL,
	"category" text NOT NULL,
	"wbs_code" text DEFAULT '' NOT NULL,
	"approved_amount" double precision DEFAULT 0 NOT NULL,
	"revised_amount" double precision DEFAULT 0 NOT NULL,
	"committed_amount" double precision DEFAULT 0 NOT NULL,
	"spent_amount" double precision DEFAULT 0 NOT NULL,
	"currency" text DEFAULT 'INR' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"approved_by" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_buildings" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"building_code" text NOT NULL,
	"name" text NOT NULL,
	"building_type" text DEFAULT 'Residential Tower' NOT NULL,
	"floors" integer DEFAULT 10 NOT NULL,
	"basements" integer DEFAULT 1 NOT NULL,
	"apartments_per_floor" integer DEFAULT 4 NOT NULL,
	"position_x" double precision DEFAULT 0 NOT NULL,
	"position_z" double precision DEFAULT 0 NOT NULL,
	"width_m" double precision DEFAULT 24 NOT NULL,
	"depth_m" double precision DEFAULT 16 NOT NULL,
	"floor_height_m" double precision DEFAULT 3.2 NOT NULL,
	"progress_pct" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'In Progress' NOT NULL,
	"metadata_json" text DEFAULT '{}' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_clients" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"client_id" text,
	"client_code" text NOT NULL,
	"client_name" text NOT NULL,
	"contract_role" text DEFAULT 'Developer / Owner' NOT NULL,
	"is_primary" integer DEFAULT 1 NOT NULL,
	"assigned_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_costs" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"cost_code" text NOT NULL,
	"cost_head" text NOT NULL,
	"wbs_code" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"budgeted_cost" double precision DEFAULT 0 NOT NULL,
	"committed_cost" double precision DEFAULT 0 NOT NULL,
	"actual_cost" double precision DEFAULT 0 NOT NULL,
	"period_month" text DEFAULT '' NOT NULL,
	"recorded_date" text NOT NULL,
	"source_module" text DEFAULT 'finance' NOT NULL,
	"source_record_id" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "project_costs_cost_code_unique" UNIQUE("cost_code")
);
--> statement-breakpoint
CREATE TABLE "project_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"doc_code" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'Architectural Drawing' NOT NULL,
	"file_name" text NOT NULL,
	"stored_path" text DEFAULT '' NOT NULL,
	"mime_type" text DEFAULT 'application/octet-stream' NOT NULL,
	"file_size_bytes" integer DEFAULT 0 NOT NULL,
	"revision" text DEFAULT 'Rev 01' NOT NULL,
	"uploaded_by" text DEFAULT 'System' NOT NULL,
	"uploaded_by_user_id" text,
	"notes" text DEFAULT '' NOT NULL,
	"approval_status" text DEFAULT 'Pending Review' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_employees" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"user_id" text,
	"emp_code" text NOT NULL,
	"employee_name" text NOT NULL,
	"role_on_project" text DEFAULT 'Site Engineer' NOT NULL,
	"department" text DEFAULT 'Site Operations' NOT NULL,
	"allocation_pct" double precision DEFAULT 100 NOT NULL,
	"assigned_at" text NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_location_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"project_name" text NOT NULL,
	"user_id" text NOT NULL,
	"username" text NOT NULL,
	"full_name" text NOT NULL,
	"employee_id" text DEFAULT '' NOT NULL,
	"event_type" text NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"accuracy_m" double precision,
	"distance_from_site_m" double precision,
	"inside_geofence" integer DEFAULT 0 NOT NULL,
	"resolved_address" text,
	"notes" text,
	"tracked_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_milestones" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"code" text NOT NULL,
	"title" text NOT NULL,
	"baseline_month" double precision DEFAULT 1 NOT NULL,
	"forecast_month" double precision DEFAULT 1 NOT NULL,
	"status" text DEFAULT 'On-Track' NOT NULL,
	"contract_penalty_note" text DEFAULT '' NOT NULL,
	"phase_id" text DEFAULT '' NOT NULL,
	"target_date" text DEFAULT '' NOT NULL,
	"forecast_date" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_progress_history" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"recorded_date" text NOT NULL,
	"planned_pct" double precision DEFAULT 0 NOT NULL,
	"actual_pct" double precision DEFAULT 0 NOT NULL,
	"earned_value" double precision DEFAULT 0 NOT NULL,
	"actual_cost" double precision DEFAULT 0 NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"recorded_by" text DEFAULT 'PMO Sync' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_schedules" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"wbs_code" text NOT NULL,
	"name" text NOT NULL,
	"start_month" double precision DEFAULT 1 NOT NULL,
	"duration_months" double precision DEFAULT 1 NOT NULL,
	"progress" double precision DEFAULT 0 NOT NULL,
	"weight_pct" double precision DEFAULT 10 NOT NULL,
	"is_critical" integer DEFAULT 0 NOT NULL,
	"owner" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Planned' NOT NULL,
	"start_date" text DEFAULT '' NOT NULL,
	"finish_date" text DEFAULT '' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_types" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"category" text DEFAULT 'Building Construction' NOT NULL,
	"default_control_mode" text DEFAULT 'BENCHMARK' NOT NULL,
	"default_duration_months" integer DEFAULT 24 NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "project_types_code_unique" UNIQUE("code"),
	CONSTRAINT "project_types_name_unique" UNIQUE("name")
);
--> statement-breakpoint
CREATE TABLE "projects" (
	"id" text PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	"city" text NOT NULL,
	"location" text NOT NULL,
	"site_name" text NOT NULL,
	"status" text DEFAULT 'On Track' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"workforce_count" integer DEFAULT 0 NOT NULL,
	"pending_approvals_count" integer DEFAULT 0 NOT NULL,
	"is_custom" integer DEFAULT 0 NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"formatted_address" text,
	"place_id" text,
	"geofence_radius_m" integer DEFAULT 350 NOT NULL,
	"geocoded_at" text,
	"project_type_id" text,
	"type" text DEFAULT '' NOT NULL,
	"configuration" text DEFAULT '' NOT NULL,
	"bua_sqm" double precision DEFAULT 0 NOT NULL,
	"floors" integer DEFAULT 0 NOT NULL,
	"basements" integer DEFAULT 0 NOT NULL,
	"duration_months" integer DEFAULT 0 NOT NULL,
	"current_month" integer DEFAULT 0 NOT NULL,
	"start_date" text DEFAULT '' NOT NULL,
	"target_date" text DEFAULT '' NOT NULL,
	"baseline_budget" double precision DEFAULT 0 NOT NULL,
	"actual_cost" double precision DEFAULT 0 NOT NULL,
	"control_mode" text DEFAULT '' NOT NULL,
	"grade" text DEFAULT '' NOT NULL,
	"work_days_per_week" integer DEFAULT 6 NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"client_name" text DEFAULT '' NOT NULL,
	"client_id" text DEFAULT '' NOT NULL,
	"project_manager" text DEFAULT '' NOT NULL,
	"department" text DEFAULT 'Executive & PMO' NOT NULL,
	"priority" text DEFAULT 'High' NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"site_address" text DEFAULT '' NOT NULL,
	"land_area_sqm" double precision DEFAULT 0 NOT NULL,
	"construction_area_sqm" double precision DEFAULT 0 NOT NULL,
	"num_buildings" integer DEFAULT 1 NOT NULL,
	"num_blocks" integer DEFAULT 1 NOT NULL,
	"num_apartments" integer DEFAULT 0 NOT NULL,
	"num_villas" integer DEFAULT 0 NOT NULL,
	"parking_capacity" integer DEFAULT 0 NOT NULL,
	"landscape_area_sqm" double precision DEFAULT 0 NOT NULL,
	"road_infra_details" text DEFAULT '' NOT NULL,
	"scope" text DEFAULT '' NOT NULL,
	"specifications" text DEFAULT '' NOT NULL,
	"custom_fields_json" text DEFAULT '{}' NOT NULL,
	"assigned_employees_json" text DEFAULT '[]' NOT NULL,
	"is_illustrative" integer DEFAULT 0 NOT NULL,
	"is_township" integer DEFAULT 0 NOT NULL,
	"created_by_user_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "projects_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "purchase_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"vendor_id" text,
	"po_number" text NOT NULL,
	"vendor_name" text NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"material_summary" text NOT NULL,
	"base_amount" double precision DEFAULT 0 NOT NULL,
	"cgst_pct" double precision DEFAULT 9 NOT NULL,
	"sgst_pct" double precision DEFAULT 9 NOT NULL,
	"delivery_date" text NOT NULL,
	"po_date" text DEFAULT '' NOT NULL,
	"qty" double precision DEFAULT 1 NOT NULL,
	"unit" text DEFAULT 'Nos' NOT NULL,
	"unit_rate" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Pending Approval' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "purchase_orders_po_number_unique" UNIQUE("po_number")
);
--> statement-breakpoint
CREATE TABLE "quality_inspections" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"record_type" text NOT NULL,
	"ref_no" text NOT NULL,
	"title_or_material" text NOT NULL,
	"location" text DEFAULT '' NOT NULL,
	"inspector_or_supplier" text DEFAULT '' NOT NULL,
	"inspection_date" text NOT NULL,
	"metric_value" text DEFAULT '' NOT NULL,
	"severity" text DEFAULT 'Minor' NOT NULL,
	"root_cause" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Open' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "quality_inspections_ref_no_unique" UNIQUE("ref_no")
);
--> statement-breakpoint
CREATE TABLE "quotations" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"quote_no" text NOT NULL,
	"buyer_name" text NOT NULL,
	"unit_number" text NOT NULL,
	"base_agreement_value" double precision DEFAULT 0 NOT NULL,
	"stamp_duty_pct" double precision DEFAULT 6 NOT NULL,
	"registration_fee" double precision DEFAULT 30000 NOT NULL,
	"gst_pct" double precision DEFAULT 5 NOT NULL,
	"discount_amount" double precision DEFAULT 0 NOT NULL,
	"valid_until" text NOT NULL,
	"status" text DEFAULT 'Sent' NOT NULL,
	"quote_date" text DEFAULT '' NOT NULL,
	"gender" text DEFAULT 'Male' NOT NULL,
	"floor_rise" double precision DEFAULT 0 NOT NULL,
	"parking" double precision DEFAULT 0 NOT NULL,
	"other_charges" double precision DEFAULT 300000 NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "quotations_quote_no_unique" UNIQUE("quote_no")
);
--> statement-breakpoint
CREATE TABLE "role_permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"role_id" text NOT NULL,
	"module_id" text NOT NULL,
	"permission_id" text NOT NULL,
	"allowed" integer DEFAULT 0 NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "roles" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"slug" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"is_system" integer DEFAULT 0 NOT NULL,
	"is_super_admin" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "roles_name_unique" UNIQUE("name"),
	CONSTRAINT "roles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "site_employees" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"worker_code" text NOT NULL,
	"worker_name" text NOT NULL,
	"trade" text NOT NULL,
	"contractor_name" text DEFAULT '' NOT NULL,
	"shift" text DEFAULT 'Day Shift' NOT NULL,
	"daily_wage" double precision DEFAULT 0 NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"bocw_id" text DEFAULT '' NOT NULL,
	"attendance_status" text DEFAULT 'Active' NOT NULL,
	"work_date" text NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "site_employees_worker_code_unique" UNIQUE("worker_code")
);
--> statement-breakpoint
CREATE TABLE "site_equipment" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"asset_code" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"make_model" text DEFAULT '' NOT NULL,
	"assigned_staff" text DEFAULT '' NOT NULL,
	"daily_rate_inr" double precision DEFAULT 0 NOT NULL,
	"utilization_pct" double precision DEFAULT 0 NOT NULL,
	"next_service_date" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Operational' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "site_equipment_asset_code_unique" UNIQUE("asset_code")
);
--> statement-breakpoint
CREATE TABLE "site_expenses" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"vendor_id" text,
	"expense_code" text NOT NULL,
	"expense_scope" text DEFAULT 'COMPANY' NOT NULL,
	"category" text NOT NULL,
	"vendor_name" text DEFAULT '' NOT NULL,
	"department" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"amount" double precision DEFAULT 0 NOT NULL,
	"gst_amount" double precision DEFAULT 0 NOT NULL,
	"expense_date" text NOT NULL,
	"paid_by" text DEFAULT '' NOT NULL,
	"approval_status" text DEFAULT 'Pending Approval' NOT NULL,
	"payment_status" text DEFAULT 'Unpaid' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "site_expenses_expense_code_unique" UNIQUE("expense_code")
);
--> statement-breakpoint
CREATE TABLE "site_photographs" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"building_id" text,
	"photo_code" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'Site Progress' NOT NULL,
	"zone" text DEFAULT '' NOT NULL,
	"captured_by" text DEFAULT 'Site Engineer' NOT NULL,
	"captured_at" text NOT NULL,
	"file_name" text NOT NULL,
	"stored_path" text DEFAULT '' NOT NULL,
	"mime_type" text DEFAULT 'image/jpeg' NOT NULL,
	"file_size_bytes" integer DEFAULT 0 NOT NULL,
	"latitude" double precision,
	"longitude" double precision,
	"tags_json" text DEFAULT '[]' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" text NOT NULL,
	CONSTRAINT "site_photographs_photo_code_unique" UNIQUE("photo_code")
);
--> statement-breakpoint
CREATE TABLE "task_assignments" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"user_id" text,
	"emp_code" text DEFAULT '' NOT NULL,
	"assignee_name" text NOT NULL,
	"role_in_task" text DEFAULT 'Owner' NOT NULL,
	"assigned_hours" double precision DEFAULT 8 NOT NULL,
	"status" text DEFAULT 'Assigned' NOT NULL,
	"assigned_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_comments" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"author_user_id" text,
	"author_name" text NOT NULL,
	"comment" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_dependencies" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"task_id" text NOT NULL,
	"depends_on_task_id" text NOT NULL,
	"dependency_type" text DEFAULT 'FS' NOT NULL,
	"lag_days" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"task_code" text NOT NULL,
	"project_id" text NOT NULL,
	"building_id" text DEFAULT '' NOT NULL,
	"floor_id" text DEFAULT '' NOT NULL,
	"element_id" text DEFAULT '' NOT NULL,
	"element_label" text DEFAULT '' NOT NULL,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"department" text DEFAULT 'Site Operations' NOT NULL,
	"assigned_employee" text DEFAULT '' NOT NULL,
	"priority" text DEFAULT 'Medium' NOT NULL,
	"start_date" text NOT NULL,
	"due_date" text NOT NULL,
	"status" text DEFAULT 'Pending' NOT NULL,
	"estimated_cost" double precision DEFAULT 0 NOT NULL,
	"actual_cost" double precision DEFAULT 0 NOT NULL,
	"dependencies_json" text DEFAULT '[]' NOT NULL,
	"attachments_json" text DEFAULT '[]' NOT NULL,
	"comments_json" text DEFAULT '[]' NOT NULL,
	"completion_pct" integer DEFAULT 0 NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "uploaded_drawings" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text NOT NULL,
	"drawing_code" text NOT NULL,
	"title" text NOT NULL,
	"discipline" text DEFAULT 'Architectural' NOT NULL,
	"file_format" text DEFAULT 'PDF' NOT NULL,
	"file_name" text NOT NULL,
	"stored_path" text DEFAULT '' NOT NULL,
	"mime_type" text DEFAULT 'application/octet-stream' NOT NULL,
	"file_size_bytes" integer DEFAULT 0 NOT NULL,
	"revision" text DEFAULT 'Rev 01' NOT NULL,
	"analysis_status" text DEFAULT 'Parsed' NOT NULL,
	"parsed_summary_json" text DEFAULT '{}' NOT NULL,
	"uploaded_by" text DEFAULT 'System' NOT NULL,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "uploaded_drawings_drawing_code_unique" UNIQUE("drawing_code")
);
--> statement-breakpoint
CREATE TABLE "user_activity_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"username" text NOT NULL,
	"user_name" text NOT NULL,
	"employee_id" text DEFAULT '' NOT NULL,
	"module_key" text NOT NULL,
	"module_name" text NOT NULL,
	"action_type" text NOT NULL,
	"description" text NOT NULL,
	"project_id" text,
	"project_name" text,
	"site_name" text,
	"record_id" text,
	"ip_address" text DEFAULT 'unknown' NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"module_id" text NOT NULL,
	"permission_id" text NOT NULL,
	"allowed" integer DEFAULT 0 NOT NULL,
	"granted_by_user_id" text,
	"updated_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"portal" text DEFAULT 'erp' NOT NULL,
	"ip_address" text DEFAULT 'unknown' NOT NULL,
	"user_agent" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"login_at" text NOT NULL,
	"last_active_at" text NOT NULL,
	"logout_at" text,
	"expires_at" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"uid" text,
	"username" text NOT NULL,
	"email" text NOT NULL,
	"full_name" text NOT NULL,
	"password_salt" text DEFAULT '' NOT NULL,
	"password_hash" text DEFAULT '' NOT NULL,
	"role_id" text NOT NULL,
	"role_name" text NOT NULL,
	"department_id" text,
	"organization" text DEFAULT 'SAM''S Solution India' NOT NULL,
	"city" text DEFAULT 'Mumbai' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"emp_code" text DEFAULT '' NOT NULL,
	"designation" text DEFAULT '' NOT NULL,
	"rera_signatory_id" text DEFAULT '' NOT NULL,
	"bio" text DEFAULT '' NOT NULL,
	"status" text DEFAULT 'Active' NOT NULL,
	"account_completed" integer DEFAULT 1 NOT NULL,
	"is_super_admin" integer DEFAULT 0 NOT NULL,
	"last_login_at" text,
	"last_active_at" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "users_uid_unique" UNIQUE("uid"),
	CONSTRAINT "users_username_unique" UNIQUE("username"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" text PRIMARY KEY NOT NULL,
	"project_id" text,
	"vendor_code" text NOT NULL,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"gstin" text DEFAULT '' NOT NULL,
	"pan" text DEFAULT '' NOT NULL,
	"city" text DEFAULT '' NOT NULL,
	"trade_license" text DEFAULT '' NOT NULL,
	"msme_udyam" text DEFAULT '' NOT NULL,
	"contact_person" text DEFAULT '' NOT NULL,
	"email" text DEFAULT '' NOT NULL,
	"phone" text DEFAULT '' NOT NULL,
	"quality_score" double precision DEFAULT 90 NOT NULL,
	"on_time_delivery_pct" double precision DEFAULT 90 NOT NULL,
	"active_po_value" double precision DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'Approved Tier-1' NOT NULL,
	"import_job_id" text,
	"created_at" text NOT NULL,
	"updated_at" text NOT NULL,
	CONSTRAINT "vendors_vendor_code_unique" UNIQUE("vendor_code")
);
--> statement-breakpoint
ALTER TABLE "admin_accounts" ADD CONSTRAINT "admin_accounts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin_accounts" ADD CONSTRAINT "admin_accounts_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_comments" ADD CONSTRAINT "approval_comments_approval_id_approvals_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."approvals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_comments" ADD CONSTRAINT "approval_comments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_comments" ADD CONSTRAINT "approval_comments_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_approval_id_approvals_id_fk" FOREIGN KEY ("approval_id") REFERENCES "public"."approvals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approval_history" ADD CONSTRAINT "approval_history_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "approvals" ADD CONSTRAINT "approvals_workflow_id_approval_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "public"."approval_workflows"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_user_id_users_id_fk" FOREIGN KEY ("actor_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_buildings" ADD CONSTRAINT "bim_buildings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_buildings" ADD CONSTRAINT "bim_buildings_bim_model_id_bim_models_id_fk" FOREIGN KEY ("bim_model_id") REFERENCES "public"."bim_models"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_buildings" ADD CONSTRAINT "bim_buildings_project_building_id_project_buildings_id_fk" FOREIGN KEY ("project_building_id") REFERENCES "public"."project_buildings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_components" ADD CONSTRAINT "bim_components_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_components" ADD CONSTRAINT "bim_components_bim_model_id_bim_models_id_fk" FOREIGN KEY ("bim_model_id") REFERENCES "public"."bim_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_components" ADD CONSTRAINT "bim_components_bim_building_id_bim_buildings_id_fk" FOREIGN KEY ("bim_building_id") REFERENCES "public"."bim_buildings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_components" ADD CONSTRAINT "bim_components_bim_floor_id_bim_floors_id_fk" FOREIGN KEY ("bim_floor_id") REFERENCES "public"."bim_floors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_floors" ADD CONSTRAINT "bim_floors_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_floors" ADD CONSTRAINT "bim_floors_bim_building_id_bim_buildings_id_fk" FOREIGN KEY ("bim_building_id") REFERENCES "public"."bim_buildings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_floors" ADD CONSTRAINT "bim_floors_building_floor_id_building_floors_id_fk" FOREIGN KEY ("building_floor_id") REFERENCES "public"."building_floors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_models" ADD CONSTRAINT "bim_models_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bim_progress_snapshots" ADD CONSTRAINT "bim_progress_snapshots_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_floors" ADD CONSTRAINT "building_floors_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "building_floors" ADD CONSTRAINT "building_floors_building_id_project_buildings_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."project_buildings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_contacts" ADD CONSTRAINT "client_contacts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "client_contacts" ADD CONSTRAINT "client_contacts_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clients" ADD CONSTRAINT "clients_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communications" ADD CONSTRAINT "communications_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communications" ADD CONSTRAINT "communications_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "communications" ADD CONSTRAINT "communications_lead_id_leads_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."leads"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "component_progress" ADD CONSTRAINT "component_progress_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "component_progress" ADD CONSTRAINT "component_progress_bim_component_id_bim_components_id_fk" FOREIGN KEY ("bim_component_id") REFERENCES "public"."bim_components"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_document_id_project_documents_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."project_documents"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_progress_reports" ADD CONSTRAINT "daily_progress_reports_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_records" ADD CONSTRAINT "employee_records_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employee_records" ADD CONSTRAINT "employee_records_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "employees" ADD CONSTRAINT "employees_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_attendance" ADD CONSTRAINT "erp_attendance_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_boq_items" ADD CONSTRAINT "erp_boq_items_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_bookings" ADD CONSTRAINT "erp_crm_bookings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_followups" ADD CONSTRAINT "erp_crm_followups_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_handovers" ADD CONSTRAINT "erp_crm_handovers_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_loans" ADD CONSTRAINT "erp_crm_loans_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_opportunities" ADD CONSTRAINT "erp_crm_opportunities_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_project_rates" ADD CONSTRAINT "erp_crm_project_rates_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_tickets" ADD CONSTRAINT "erp_crm_tickets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_crm_transactions" ADD CONSTRAINT "erp_crm_transactions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_documents" ADD CONSTRAINT "erp_documents_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_equipment_maintenance" ADD CONSTRAINT "erp_equipment_maintenance_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_leave_requests" ADD CONSTRAINT "erp_leave_requests_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_mb_entries" ADD CONSTRAINT "erp_mb_entries_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_payroll" ADD CONSTRAINT "erp_payroll_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_re_properties" ADD CONSTRAINT "erp_re_properties_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_re_sales_rentals" ADD CONSTRAINT "erp_re_sales_rentals_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_re_units" ADD CONSTRAINT "erp_re_units_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_stock_transactions" ADD CONSTRAINT "erp_stock_transactions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_subcontractors" ADD CONSTRAINT "erp_subcontractors_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_tenders" ADD CONSTRAINT "erp_tenders_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_variation_orders" ADD CONSTRAINT "erp_variation_orders_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_work_orders" ADD CONSTRAINT "erp_work_orders_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_payment_id_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "hse_records" ADD CONSTRAINT "hse_records_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_job_items" ADD CONSTRAINT "import_job_items_job_id_import_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."import_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_jobs" ADD CONSTRAINT "import_jobs_imported_by_user_id_users_id_fk" FOREIGN KEY ("imported_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "import_validation_errors" ADD CONSTRAINT "import_validation_errors_job_id_import_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."import_jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_po_id_purchase_orders_id_fk" FOREIGN KEY ("po_id") REFERENCES "public"."purchase_orders"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "leads" ADD CONSTRAINT "leads_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_consumption" ADD CONSTRAINT "material_consumption_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "material_consumption" ADD CONSTRAINT "material_consumption_material_id_materials_id_fk" FOREIGN KEY ("material_id") REFERENCES "public"."materials"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materials" ADD CONSTRAINT "materials_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_metadata" ADD CONSTRAINT "model_metadata_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_metadata" ADD CONSTRAINT "model_metadata_bim_model_id_bim_models_id_fk" FOREIGN KEY ("bim_model_id") REFERENCES "public"."bim_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_versions" ADD CONSTRAINT "model_versions_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_versions" ADD CONSTRAINT "model_versions_bim_model_id_bim_models_id_fk" FOREIGN KEY ("bim_model_id") REFERENCES "public"."bim_models"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "model_versions" ADD CONSTRAINT "model_versions_source_drawing_id_uploaded_drawings_id_fk" FOREIGN KEY ("source_drawing_id") REFERENCES "public"."uploaded_drawings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_invoice_id_invoices_id_fk" FOREIGN KEY ("invoice_id") REFERENCES "public"."invoices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "procurement_requests" ADD CONSTRAINT "procurement_requests_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_budgets" ADD CONSTRAINT "project_budgets_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_buildings" ADD CONSTRAINT "project_buildings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_clients" ADD CONSTRAINT "project_clients_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_clients" ADD CONSTRAINT "project_clients_client_id_clients_id_fk" FOREIGN KEY ("client_id") REFERENCES "public"."clients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_costs" ADD CONSTRAINT "project_costs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_documents" ADD CONSTRAINT "project_documents_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_documents" ADD CONSTRAINT "project_documents_uploaded_by_user_id_users_id_fk" FOREIGN KEY ("uploaded_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_employees" ADD CONSTRAINT "project_employees_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_employees" ADD CONSTRAINT "project_employees_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_location_logs" ADD CONSTRAINT "project_location_logs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_location_logs" ADD CONSTRAINT "project_location_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_milestones" ADD CONSTRAINT "project_milestones_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_progress_history" ADD CONSTRAINT "project_progress_history_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_schedules" ADD CONSTRAINT "project_schedules_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_project_type_id_project_types_id_fk" FOREIGN KEY ("project_type_id") REFERENCES "public"."project_types"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchase_orders" ADD CONSTRAINT "purchase_orders_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quality_inspections" ADD CONSTRAINT "quality_inspections_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_employees" ADD CONSTRAINT "site_employees_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_equipment" ADD CONSTRAINT "site_equipment_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_expenses" ADD CONSTRAINT "site_expenses_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_expenses" ADD CONSTRAINT "site_expenses_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_photographs" ADD CONSTRAINT "site_photographs_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "site_photographs" ADD CONSTRAINT "site_photographs_building_id_project_buildings_id_fk" FOREIGN KEY ("building_id") REFERENCES "public"."project_buildings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_assignments" ADD CONSTRAINT "task_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_comments" ADD CONSTRAINT "task_comments_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_dependencies" ADD CONSTRAINT "task_dependencies_depends_on_task_id_tasks_id_fk" FOREIGN KEY ("depends_on_task_id") REFERENCES "public"."tasks"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "uploaded_drawings" ADD CONSTRAINT "uploaded_drawings_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_activity_logs" ADD CONSTRAINT "user_activity_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_module_id_modules_id_fk" FOREIGN KEY ("module_id") REFERENCES "public"."modules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_permission_id_permissions_id_fk" FOREIGN KEY ("permission_id") REFERENCES "public"."permissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_permissions" ADD CONSTRAINT "user_permissions_granted_by_user_id_users_id_fk" FOREIGN KEY ("granted_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_sessions" ADD CONSTRAINT "user_sessions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_role_id_roles_id_fk" FOREIGN KEY ("role_id") REFERENCES "public"."roles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_department_id_departments_id_fk" FOREIGN KEY ("department_id") REFERENCES "public"."departments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_project_id_projects_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."projects"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_approval_comments_app" ON "approval_comments" USING btree ("approval_id");--> statement-breakpoint
CREATE INDEX "idx_approval_hist_app" ON "approval_history" USING btree ("approval_id","acted_at");--> statement-breakpoint
CREATE INDEX "idx_approvals_proj_status" ON "approvals" USING btree ("project_id","status");--> statement-breakpoint
CREATE INDEX "idx_audit_time" ON "audit_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_audit_actor" ON "audit_logs" USING btree ("actor_username","created_at");--> statement-breakpoint
CREATE INDEX "idx_bim_bldgs_proj" ON "bim_buildings" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_bim_component_guid" ON "bim_components" USING btree ("bim_model_id","component_guid");--> statement-breakpoint
CREATE INDEX "idx_bim_comp_proj" ON "bim_components" USING btree ("project_id","bim_model_id");--> statement-breakpoint
CREATE INDEX "idx_bim_floors_bldg" ON "bim_floors" USING btree ("project_id","bim_building_id");--> statement-breakpoint
CREATE INDEX "idx_bim_models_proj" ON "bim_models" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_bim_snap_proj" ON "bim_progress_snapshots" USING btree ("project_id","recorded_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_bldg_floor_code" ON "building_floors" USING btree ("building_id","floor_code");--> statement-breakpoint
CREATE INDEX "idx_bldg_floors_proj" ON "building_floors" USING btree ("project_id","building_id");--> statement-breakpoint
CREATE INDEX "idx_contacts_proj" ON "client_contacts" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_clients_proj" ON "clients" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_comms_proj" ON "communications" USING btree ("project_id","communicated_at");--> statement-breakpoint
CREATE INDEX "idx_comp_progress_comp" ON "component_progress" USING btree ("bim_component_id","recorded_at");--> statement-breakpoint
CREATE INDEX "idx_contracts_proj" ON "contracts" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_dpr_proj_date" ON "daily_progress_reports" USING btree ("project_id","dpr_date");--> statement-breakpoint
CREATE INDEX "idx_emp_records_proj" ON "employee_records" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_employees_dept" ON "employees" USING btree ("department");--> statement-breakpoint
CREATE INDEX "idx_employees_project" ON "employees" USING btree ("assigned_project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_boq_code" ON "erp_boq_items" USING btree ("project_id","boq_code");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_re_unit_proj_num" ON "erp_re_units" USING btree ("project_id","unit_number");--> statement-breakpoint
CREATE INDEX "idx_fin_txn_proj" ON "financial_transactions" USING btree ("project_id","txn_date");--> statement-breakpoint
CREATE INDEX "idx_hse_proj" ON "hse_records" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_import_items_job" ON "import_job_items" USING btree ("job_id","row_number");--> statement-breakpoint
CREATE INDEX "idx_import_jobs_time" ON "import_jobs" USING btree ("started_at");--> statement-breakpoint
CREATE INDEX "idx_import_jobs_entity" ON "import_jobs" USING btree ("entity_key","module_key");--> statement-breakpoint
CREATE INDEX "idx_import_errors_job" ON "import_validation_errors" USING btree ("job_id","row_number");--> statement-breakpoint
CREATE INDEX "idx_invoices_proj" ON "invoices" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_leads_proj" ON "leads" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_login_attempts_time" ON "login_attempts" USING btree ("attempted_at");--> statement-breakpoint
CREATE INDEX "idx_mat_cons_proj" ON "material_consumption" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_materials_proj" ON "materials" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_model_meta_key" ON "model_metadata" USING btree ("bim_model_id","meta_key");--> statement-breakpoint
CREATE INDEX "idx_model_meta_proj" ON "model_metadata" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_model_versions_model" ON "model_versions" USING btree ("bim_model_id","version_number");--> statement-breakpoint
CREATE INDEX "idx_payments_proj" ON "payments" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_proc_req_proj" ON "procurement_requests" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_budget_code" ON "project_budgets" USING btree ("project_id","budget_code");--> statement-breakpoint
CREATE INDEX "idx_proj_budgets_proj" ON "project_budgets" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_building_code" ON "project_buildings" USING btree ("project_id","building_code");--> statement-breakpoint
CREATE INDEX "idx_proj_buildings_proj" ON "project_buildings" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_client_code" ON "project_clients" USING btree ("project_id","client_code");--> statement-breakpoint
CREATE INDEX "idx_proj_clients_proj" ON "project_clients" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_proj_costs_proj" ON "project_costs" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_proj_docs_proj" ON "project_documents" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_emp_code" ON "project_employees" USING btree ("project_id","emp_code");--> statement-breakpoint
CREATE INDEX "idx_proj_emp_proj" ON "project_employees" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_location_logs_project_time" ON "project_location_logs" USING btree ("project_id","tracked_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_milestone_code" ON "project_milestones" USING btree ("project_id","code");--> statement-breakpoint
CREATE INDEX "idx_proj_milestones_proj" ON "project_milestones" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_prog_hist_proj_date" ON "project_progress_history" USING btree ("project_id","recorded_date");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_proj_schedule_wbs" ON "project_schedules" USING btree ("project_id","wbs_code");--> statement-breakpoint
CREATE INDEX "idx_proj_sched_proj" ON "project_schedules" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_projects_city" ON "projects" USING btree ("city");--> statement-breakpoint
CREATE INDEX "idx_projects_status" ON "projects" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_po_proj" ON "purchase_orders" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_qaqc_proj" ON "quality_inspections" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_quotations_proj" ON "quotations" USING btree ("project_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_role_module_perm" ON "role_permissions" USING btree ("role_id","module_id","permission_id");--> statement-breakpoint
CREATE INDEX "idx_role_perms_role" ON "role_permissions" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "idx_site_emp_proj" ON "site_employees" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_site_equip_proj" ON "site_equipment" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_site_expenses_proj" ON "site_expenses" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_site_photos_proj" ON "site_photographs" USING btree ("project_id","captured_at");--> statement-breakpoint
CREATE INDEX "idx_task_assign_task" ON "task_assignments" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "idx_task_comments_task" ON "task_comments" USING btree ("task_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_task_dependency" ON "task_dependencies" USING btree ("task_id","depends_on_task_id");--> statement-breakpoint
CREATE INDEX "idx_task_deps_proj" ON "task_dependencies" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_proj_tasks_proj" ON "tasks" USING btree ("project_id","due_date");--> statement-breakpoint
CREATE INDEX "idx_uploaded_drawings_proj" ON "uploaded_drawings" USING btree ("project_id");--> statement-breakpoint
CREATE INDEX "idx_activity_user_time" ON "user_activity_logs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_activity_module" ON "user_activity_logs" USING btree ("module_key","created_at");--> statement-breakpoint
CREATE INDEX "idx_activity_project" ON "user_activity_logs" USING btree ("project_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_user_module_perm" ON "user_permissions" USING btree ("user_id","module_id","permission_id");--> statement-breakpoint
CREATE INDEX "idx_user_perms_user" ON "user_permissions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_sessions_user_status" ON "user_sessions" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "idx_users_role_id" ON "users" USING btree ("role_id");--> statement-breakpoint
CREATE INDEX "idx_users_status" ON "users" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_users_dept" ON "users" USING btree ("department_id");--> statement-breakpoint
CREATE INDEX "idx_vendors_proj" ON "vendors" USING btree ("project_id");