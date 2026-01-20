import { pgTable, text, timestamp, boolean, integer, decimal, jsonb, pgEnum, customType, date } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { createId } from '@paralleldrive/cuid2';
import { relations } from 'drizzle-orm';

// Enums
export const userRoleEnum = pgEnum('user_role', [
  // Canonical enterprise roles (must match requirements EXACTLY)
  'Super Admin',
  'System Admin',
  'HR Officer',
  'HR Manager',
  'Operations Officer',
  'Operations Manager',
  'Finance Officer',
  'Finance Manager',
  'Compliance Officer',
  'Compliance Manager',
  'Logistics Officer',
  'Warehouse Officer',
  'Producer (Local Supplier)',
  'Foreign Buyer',
  'Auditor (Read-only)',
]);

export const departmentEnum = pgEnum('department', [
  // Organizational departments (enterprise)
  'administration',
  'hr',
  'operations',
  'finance',
  'compliance',
  'logistics',
  'warehouse',
  'it',
  'audit',
]);

export const securityLevelEnum = pgEnum('security_level', [
  'LOW',
  'MEDIUM',
  'HIGH',
  'CRITICAL',
]);

export const userStatusEnum = pgEnum('user_status', [
  'active',
  'inactive',
  'suspended',
  'pending',
]);

export const contractStatusEnum = pgEnum('contract_status', [
  'draft',
  'pending',
  'active',
  'shipped',
  'completed',
  'cancelled'
]);

export const shipmentStatusEnum = pgEnum('shipment_status', [
  'pending',
  'loaded',
  'in-transit',
  'customs-clearance',
  'delivered',
  'delayed'
]);

export const invoiceStatusEnum = pgEnum('invoice_status', [
  'draft',
  'pending',
  'sent',
  'partially-paid',
  'paid',
  'overdue',
  'cancelled'
]);

export const paymentStatusEnum = pgEnum('payment_status', [
  'pending',
  'processing',
  'confirmed',
  'completed',
  'failed',
  'refunded'
]);

export const approvalStatusEnum = pgEnum('approval_status', [
  'pending',
  'approved',
  'rejected',
  'requires-changes'
]);

export const userRequestStatusEnum = pgEnum('user_request_status', [
  'pending_approval',
  'approved_by_manager',
  'security_cleared',
  'rejected',
  'provisioned',
  'active',
  'cancelled'
]);

export const documentTypeEnum = pgEnum('document_type', [
  'bill-of-lading',
  'certificate-of-origin',
  'export-permit',
  'quality-certificate',
  'safety-certificate',
  'customs-declaration',
  'insurance-certificate',
  'production-evidence',
  'weighbridge-ticket',
  'warehouse-intake-photo',
  'packing-list',
  'commercial-invoice',
  'phytosanitary-certificate',
  'minerals-export-permit',
  'timber-export-permit',
  'other'
]);

export const warehouseIntakeStatusEnum = pgEnum('warehouse_intake_status', [
  'pending',
  'weighed',
  'batched',
  'closed',
  'cancelled',
]);

export const warehouseBatchStatusEnum = pgEnum('warehouse_batch_status', [
  'available',
  'allocated',
  'shipped',
  'void',
]);

export const batchAdjustmentTypeEnum = pgEnum('batch_adjustment_type', [
  'shrinkage',
  'damage',
  'reweigh',
  'correction',
  'other',
]);

export const exportCaseStatusEnum = pgEnum('export_case_status', [
  'open',
  'in_progress',
  'blocked',
  'ready_for_release',
  'released',
  'cancelled',
]);

export const exportCaseStepEnum = pgEnum('export_case_step', [
  'registration_verification',
  'contract_validation',
  'permits_certificates_checklist',
  'customs_declaration',
  'port_shipping_clearance',
  'final_export_release_gate',
]);

export const exportCaseStepStatusEnum = pgEnum('export_case_step_status', [
  'pending',
  'completed',
  'rejected',
  'requires_changes',
]);

export const customsDeclarationStatusEnum = pgEnum('customs_declaration_status', [
  'draft',
  'submitted',
  'approved',
  'rejected',
]);

export const passwordStateEnum = pgEnum('password_state', [
  'SET',
  'RESET_REQUIRED',
  'EXPIRED',
  'FIRST_LOGIN'
]);

// Tasks (daily work queue)
export const taskStatusEnum = pgEnum('task_status', [
  'open',
  'in_progress',
  'blocked',
  'done',
  'cancelled',
]);

export const taskPriorityEnum = pgEnum('task_priority', [
  'low',
  'medium',
  'high',
  'critical',
]);

// Dual control (four-eyes) system
export const dualControlActionEnum = pgEnum('dual_control_action', [
  'release_payment',
  'approve_contract_high_value',
  'approve_permit',
  'modify_approval_limits',
  'export_sensitive_data',
]);

export const dualControlStatusEnum = pgEnum('dual_control_status', [
  'pending',
  'approved',
  'rejected',
  'expired',
]);

// Custom type for bytea (binary data)
const bytea = customType<{ data: Buffer; driverParam: Buffer }>({
  dataType() {
    return 'bytea';
  },
  toDriver(value: Buffer): Buffer {
    return value;
  },
  fromDriver(value: unknown): Buffer {
    if (Buffer.isBuffer(value)) {
      return value;
    }
    if (value instanceof Uint8Array) {
      return Buffer.from(value);
    }
    if (typeof value === 'string') {
      return Buffer.from(value, 'base64');
    }
    return Buffer.from(value as ArrayBuffer);
  },
});

// Users table - Enhanced with organizational structure
// @ts-expect-error - self-referential managerId causes circular type inference
export const users = pgTable('users', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  email: text('email').notNull().unique(),
  name: text('name'),
  password: text('password').notNull(),
  emailVerified: timestamp('email_verified'),
  image: text('image'),
  role: userRoleEnum('role').default('Producer (Local Supplier)').notNull(),
  department: departmentEnum('department'),
  securityLevel: securityLevelEnum('security_level').default('LOW').notNull(),
  mustChangePassword: boolean('must_change_password').default(true).notNull(),
  status: userStatusEnum('status').default('active').notNull(),
  phone: text('phone'),
  address: text('address'),
  country: text('country'),
  city: text('city'),
  approvalLimit: decimal('approval_limit', { precision: 15, scale: 2 }),
  // @ts-expect-error - self-referential FK causes circular type inference in TS
  managerId: text('manager_id').references(() => users.id, { onDelete: 'set null' }),
  isActive: boolean('is_active').default(true).notNull(),
  lastLogin: timestamp('last_login'),
  // Password reset and security fields
  passwordState: passwordStateEnum('password_state').default('FIRST_LOGIN').notNull(),
  passwordResetRequestedAt: timestamp('password_reset_requested_at'),
  failedLoginAttempts: integer('failed_login_attempts').default(0).notNull(),
  accountLockedUntil: timestamp('account_locked_until'),
  passwordChangedAt: timestamp('password_changed_at'),
  passwordExpiresAt: timestamp('password_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Accounts table
export const accounts = pgTable('accounts', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(),
  provider: text('provider').notNull(),
  providerAccountId: text('provider_account_id').notNull(),
  refresh_token: text('refresh_token'),
  access_token: text('access_token'),
  expires_at: timestamp('expires_at'),
  token_type: text('token_type'),
  scope: text('scope'),
  id_token: text('id_token'),
  session_state: text('session_state'),
});

// Sessions table - Enhanced with enterprise session management
export const sessions = pgTable('sessions', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  sessionToken: text('session_token').notNull().unique(),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  roleAtLogin: userRoleEnum('role_at_login').notNull(), // Role when session was created
  deviceId: text('device_id').references(() => devices.id, { onDelete: 'set null' }),
  ipAddress: text('ip_address'),
  location: text('location'), // Approximate location (city, country)
  userAgent: text('user_agent'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  lastActivityAt: timestamp('last_activity_at').defaultNow().notNull(),
  expires: timestamp('expires').notNull(),
  revokedAt: timestamp('revoked_at'), // When session was manually revoked
});

// Devices table - Device fingerprinting and tracking
export const devices = pgTable('devices', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  deviceName: text('device_name').notNull(), // Auto-generated or user-set
  deviceFingerprint: text('device_fingerprint').notNull(), // Browser fingerprint hash
  os: text('os'), // Operating system
  browser: text('browser'), // Browser name and version
  location: text('location'), // Approximate location
  trusted: boolean('trusted').default(false).notNull(),
  firstSeen: timestamp('first_seen').defaultNow().notNull(),
  lastSeen: timestamp('last_seen').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// OTP codes table - For device verification and step-up authentication
export const otpCodes = pgTable('otp_codes', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  code: text('code').notNull(), // Hashed OTP code
  purpose: text('purpose').notNull(), // 'device_verification', 'step_up_auth', 'action_approval'
  actionId: text('action_id'), // Optional: link to specific action requiring OTP
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Session elevations table - Temporary elevated permissions
export const sessionElevations = pgTable('session_elevations', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  sessionId: text('session_id')
    .notNull()
    .references(() => sessions.id, { onDelete: 'cascade' }),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  elevatedRole: userRoleEnum('elevated_role'), // Temporary role elevation
  reason: text('reason'), // Why elevation was granted
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Verification tokens table
export const verificationTokens = pgTable('verification_tokens', {
  identifier: text('identifier').notNull(),
  token: text('token').notNull(),
  expires: timestamp('expires').notNull(),
});

// Producers/Suppliers table
export const producers = pgTable('producers', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  contactName: text('contact_name'),
  email: text('email').notNull(),
  phone: text('phone'),
  location: text('location'),
  city: text('city'),
  country: text('country').default('Ghana'),
  commodity: text('commodity').notNull(),
  capacity: decimal('capacity', { precision: 10, scale: 2 }),
  certifications: jsonb('certifications').$type<string[]>(),
  rating: decimal('rating', { precision: 3, scale: 2 }).default('0.00'),
  totalShipments: integer('total_shipments').default(0),
  kycStatus: text('kyc_status').default('pending'),
  kycDocuments: jsonb('kyc_documents').$type<Record<string, string>>(),
  bankDetails: jsonb('bank_details').$type<{
    accountName?: string;
    accountNumber?: string;
    bankName?: string;
    swiftCode?: string;
  }>(),
  status: text('status').default('active'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Foreign Buyers table
export const buyers = pgTable('buyers', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  name: text('name').notNull(),
  contactName: text('contact_name'),
  email: text('email').notNull(),
  phone: text('phone'),
  country: text('country').notNull(),
  city: text('city'),
  address: text('address'),
  rating: decimal('rating', { precision: 3, scale: 2 }).default('0.00'),
  totalOrders: integer('total_orders').default(0),
  totalSpent: decimal('total_spent', { precision: 15, scale: 2 }).default('0.00'),
  paymentTerms: text('payment_terms'),
  creditLimit: decimal('credit_limit', { precision: 15, scale: 2 }),
  status: text('status').default('active'),
  kycStatus: text('kyc_status').default('pending'),
  kycDocuments: jsonb('kyc_documents').$type<Record<string, string>>(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Export Contracts table
// @ts-ignore - self-referential parentContractId causes circular type inference (TS limitation)
export const contracts = pgTable('contracts', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  contractNumber: text('contract_number').notNull().unique(),
  producerId: text('producer_id')
    .notNull()
    .references(() => producers.id, { onDelete: 'restrict' }),
  buyerId: text('buyer_id')
    .notNull()
    .references(() => buyers.id, { onDelete: 'restrict' }),
  quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
  unit: text('unit').notNull(),
  commodity: text('commodity').notNull(),
  unitPrice: decimal('unit_price', { precision: 15, scale: 2 }).notNull(),
  currency: text('currency').default('USD').notNull(),
  totalValue: decimal('total_value', { precision: 15, scale: 2 }).notNull(),
  destination: text('destination').notNull(),
  origin: text('origin').default('Ghana'),
  shipDate: timestamp('ship_date'),
  deliveryDate: timestamp('delivery_date'),
  status: contractStatusEnum('status').default('draft').notNull(),
  activatedAt: timestamp('activated_at'),
  paymentTerms: text('payment_terms'),
  incoterms: text('incoterms'),
  contractDocument: text('contract_document'),
  version: integer('version').default(1),
  // @ts-ignore - self-referential FK causes circular type inference in TS
  parentContractId: text('parent_contract_id').references(() => contracts.id, { onDelete: 'set null' }),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Contract Approvals table
export const contractApprovals = pgTable('contract_approvals', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  contractId: text('contract_id')
    .notNull()
    .references(() => contracts.id, { onDelete: 'cascade' }),
  department: text('department').notNull(),
  approverId: text('approver_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  status: approvalStatusEnum('status').default('pending').notNull(),
  comments: text('comments'),
  approvedAt: timestamp('approved_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Shipments/Logistics table
export const shipments = pgTable('shipments', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  shipmentNumber: text('shipment_number').notNull().unique(),
  contractId: text('contract_id')
    .notNull()
    .references(() => contracts.id, { onDelete: 'restrict' }),
  vessel: text('vessel'),
  containerNumbers: jsonb('container_numbers').$type<string[]>(),
  quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
  commodity: text('commodity').notNull(),
  origin: text('origin').notNull(),
  destination: text('destination').notNull(),
  departureDate: timestamp('departure_date'),
  estimatedArrival: timestamp('estimated_arrival'),
  actualArrival: timestamp('actual_arrival'),
  status: shipmentStatusEnum('status').default('pending').notNull(),
  currentLocation: text('current_location'),
  temperature: decimal('temperature', { precision: 5, scale: 2 }),
  humidity: decimal('humidity', { precision: 5, scale: 2 }),
  shippingCompanyId: text('shipping_company_id').references(() => users.id, { onDelete: 'set null' }),
  trackingUrl: text('tracking_url'),
  lastUpdate: timestamp('last_update').defaultNow(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Invoices table
export const invoices = pgTable('invoices', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  invoiceNumber: text('invoice_number').notNull().unique(),
  contractId: text('contract_id')
    .notNull()
    .references(() => contracts.id, { onDelete: 'restrict' }),
  buyerId: text('buyer_id')
    .notNull()
    .references(() => buyers.id, { onDelete: 'restrict' }),
  amount: decimal('amount', { precision: 15, scale: 2 }).notNull(),
  currency: text('currency').default('USD').notNull(),
  issueDate: timestamp('issue_date').defaultNow().notNull(),
  dueDate: timestamp('due_date').notNull(),
  status: invoiceStatusEnum('status').default('draft').notNull(),
  paymentDate: timestamp('payment_date'),
  paymentMethod: text('payment_method'),
  paidAmount: decimal('paid_amount', { precision: 15, scale: 2 }).default('0.00'),
  exchangeRate: decimal('exchange_rate', { precision: 10, scale: 4 }),
  invoiceDocument: text('invoice_document'),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Payments table
export const payments = pgTable('payments', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  invoiceId: text('invoice_id')
    .notNull()
    .references(() => invoices.id, { onDelete: 'restrict' }),
  paymentNumber: text('payment_number').notNull().unique(),
  amount: decimal('amount', { precision: 15, scale: 2 }).notNull(),
  currency: text('currency').default('USD').notNull(),
  status: paymentStatusEnum('status').default('pending').notNull(),
  paymentMethod: text('payment_method').notNull(),
  transactionId: text('transaction_id'),
  paymentDate: timestamp('payment_date'),
  processedBy: text('processed_by').references(() => users.id, { onDelete: 'set null' }),
  bankReference: text('bank_reference'),
  notes: text('notes'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Compliance Documents table
export const documents = pgTable('documents', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  contractId: text('contract_id').references(() => contracts.id, { onDelete: 'cascade' }),
  shipmentId: text('shipment_id').references(() => shipments.id, { onDelete: 'cascade' }),
  type: documentTypeEnum('type').notNull(),
  number: text('number'),
  title: text('title'),
  documentUrl: text('document_url'), // Optional - for external URLs
  fileData: bytea('file_data'), // Binary file data stored in database
  fileName: text('file_name'), // Original file name
  fileSize: integer('file_size'), // File size in bytes
  mimeType: text('mime_type'), // MIME type (e.g., 'application/pdf', 'image/png')
  issueDate: timestamp('issue_date'),
  expiryDate: timestamp('expiry_date'),
  status: text('status').default('draft'),
  issuedBy: text('issued_by'),
  uploadedBy: text('uploaded_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  verifiedBy: text('verified_by').references(() => users.id, { onDelete: 'set null' }),
  verifiedAt: timestamp('verified_at'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Messages/Communication table
export const messages = pgTable('messages', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  contractId: text('contract_id').references(() => contracts.id, { onDelete: 'cascade' }),
  shipmentId: text('shipment_id').references(() => shipments.id, { onDelete: 'cascade' }),
  senderId: text('sender_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  recipientId: text('recipient_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  subject: text('subject'),
  body: text('body').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  readAt: timestamp('read_at'),
  attachments: jsonb('attachments').$type<Array<{ name: string; url: string }>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Audit Logs table
export const auditLogs = pgTable('audit_logs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id').notNull(),
  changes: jsonb('changes').$type<Record<string, { old: any; new: any }>>(),
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Producer Inventory table
export const producerInventory = pgTable('producer_inventory', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  producerId: text('producer_id')
    .notNull()
    .references(() => producers.id, { onDelete: 'cascade' }),
  commodity: text('commodity').notNull(),
  quantity: decimal('quantity', { precision: 10, scale: 2 }).notNull(),
  unit: text('unit').notNull(),
  qualityGrade: text('quality_grade'),
  location: text('location'),
  harvestDate: timestamp('harvest_date'),
  expiryDate: timestamp('expiry_date'),
  status: text('status').default('available'),
  reservedForContractId: text('reserved_for_contract_id').references(() => contracts.id, { onDelete: 'set null' }),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Producer Daily Production Logs
export const producerProductionLogs = pgTable('producer_production_logs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  producerId: text('producer_id')
    .notNull()
    .references(() => producers.id, { onDelete: 'cascade' }),
  contractId: text('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
  logDate: date('log_date').notNull(),
  quantity: decimal('quantity', { precision: 12, scale: 2 }).notNull(),
  unit: text('unit').notNull(),
  notes: text('notes'),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Warehouses
export const warehouses = pgTable('warehouses', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  name: text('name').notNull(),
  location: text('location'),
  city: text('city'),
  country: text('country').default('Ghana'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Warehouse intake records (receiving)
export const warehouseIntakes = pgTable('warehouse_intakes', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  intakeNumber: text('intake_number').notNull().unique(),
  warehouseId: text('warehouse_id')
    .notNull()
    .references(() => warehouses.id, { onDelete: 'restrict' }),
  producerId: text('producer_id')
    .notNull()
    .references(() => producers.id, { onDelete: 'restrict' }),
  contractId: text('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
  commodity: text('commodity').notNull(),
  receivedAt: timestamp('received_at').defaultNow().notNull(),
  receivedBy: text('received_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  status: warehouseIntakeStatusEnum('status').default('pending').notNull(),
  notes: text('notes'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Weighbridge records per intake
export const weighbridgeRecords = pgTable('weighbridge_records', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  intakeId: text('intake_id')
    .notNull()
    .references(() => warehouseIntakes.id, { onDelete: 'cascade' }),
  ticketNumber: text('ticket_number'),
  vehiclePlate: text('vehicle_plate'),
  grossWeight: decimal('gross_weight', { precision: 12, scale: 2 }),
  tareWeight: decimal('tare_weight', { precision: 12, scale: 2 }),
  netWeight: decimal('net_weight', { precision: 12, scale: 2 }).notNull(),
  unit: text('unit').default('kg').notNull(),
  weighedAt: timestamp('weighed_at').defaultNow().notNull(),
  recordedBy: text('recorded_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Warehouse batches (QR traceable)
export const warehouseBatches = pgTable('warehouse_batches', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  batchNumber: text('batch_number').notNull().unique(),
  intakeId: text('intake_id')
    .notNull()
    .references(() => warehouseIntakes.id, { onDelete: 'cascade' }),
  warehouseId: text('warehouse_id')
    .notNull()
    .references(() => warehouses.id, { onDelete: 'restrict' }),
  contractId: text('contract_id').references(() => contracts.id, { onDelete: 'set null' }),
  commodity: text('commodity').notNull(),
  netWeight: decimal('net_weight', { precision: 12, scale: 2 }).notNull(),
  unit: text('unit').default('kg').notNull(),
  qrPayload: text('qr_payload').notNull().unique(),
  status: warehouseBatchStatusEnum('status').default('available').notNull(),
  notes: text('notes'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Link batches to shipments (allocation)
export const shipmentBatches = pgTable('shipment_batches', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  shipmentId: text('shipment_id')
    .notNull()
    .references(() => shipments.id, { onDelete: 'cascade' }),
  batchId: text('batch_id')
    .notNull()
    .references(() => warehouseBatches.id, { onDelete: 'restrict' }),
  allocatedQty: decimal('allocated_qty', { precision: 12, scale: 2 }).notNull(),
  unit: text('unit').default('kg').notNull(),
  allocatedBy: text('allocated_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  allocatedAt: timestamp('allocated_at').defaultNow().notNull(),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
});

// Batch adjustments (shrinkage, corrections, etc.)
export const batchAdjustments = pgTable('batch_adjustments', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  batchId: text('batch_id')
    .notNull()
    .references(() => warehouseBatches.id, { onDelete: 'cascade' }),
  type: batchAdjustmentTypeEnum('type').notNull(),
  qtyDelta: decimal('qty_delta', { precision: 12, scale: 2 }).notNull(), // negative for shrinkage
  unit: text('unit').default('kg').notNull(),
  reason: text('reason'),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
});

// Export cases (Ghana workflow)
export const exportCases = pgTable('export_cases', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  caseNumber: text('case_number').notNull().unique(),
  contractId: text('contract_id')
    .notNull()
    .references(() => contracts.id, { onDelete: 'restrict' }),
  shipmentId: text('shipment_id').references(() => shipments.id, { onDelete: 'set null' }),
  exporterCompanyId: text('exporter_company_id')
    .notNull()
    .references(() => companies.id, { onDelete: 'restrict' }),
  status: exportCaseStatusEnum('status').default('open').notNull(),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  notes: text('notes'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const exportCaseSteps = pgTable('export_case_steps', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  exportCaseId: text('export_case_id')
    .notNull()
    .references(() => exportCases.id, { onDelete: 'cascade' }),
  step: exportCaseStepEnum('step').notNull(),
  status: exportCaseStepStatusEnum('status').default('pending').notNull(),
  completedBy: text('completed_by').references(() => users.id, { onDelete: 'set null' }),
  completedAt: timestamp('completed_at'),
  notes: text('notes'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Customs Declarations (ICUMS-style) - one per export case (version via metadata if needed)
export const customsDeclarations = pgTable('customs_declarations', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  exportCaseId: text('export_case_id')
    .notNull()
    .references(() => exportCases.id, { onDelete: 'cascade' }),
  declarationNumber: text('declaration_number').notNull().unique(),
  status: customsDeclarationStatusEnum('status').default('draft').notNull(),
  // Core trade fields
  hsCode: text('hs_code'),
  goodsDescription: text('goods_description'),
  quantity: decimal('quantity', { precision: 12, scale: 2 }),
  unit: text('unit'),
  currency: text('currency').default('USD'),
  fobValue: decimal('fob_value', { precision: 15, scale: 2 }),
  incoterms: text('incoterms'),
  originCountry: text('origin_country').default('Ghana'),
  destinationCountry: text('destination_country'),
  portOfLoading: text('port_of_loading'),
  portOfDischarge: text('port_of_discharge'),
  exporterName: text('exporter_name'),
  exporterTin: text('exporter_tin'),
  buyerName: text('buyer_name'),
  buyerCountry: text('buyer_country'),
  // Duties/levies breakdown, audit payload, ICUMS submission data
  dutiesAndLevies: jsonb('duties_and_levies').$type<Record<string, any>>(),
  payload: jsonb('payload').$type<Record<string, any>>(),
  submittedAt: timestamp('submitted_at'),
  approvedAt: timestamp('approved_at'),
  rejectedAt: timestamp('rejected_at'),
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Companies table
export const companies = pgTable('companies', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  name: text('name').notNull(),
  registrationNumber: text('registration_number').unique(),
  taxId: text('tax_id'),
  address: text('address'),
  city: text('city'),
  country: text('country').default('Ghana'),
  phone: text('phone'),
  email: text('email'),
  website: text('website'),
  status: text('status').default('active').notNull(),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// System Settings table
export const systemSettings = pgTable('system_settings', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  key: text('key').notNull().unique(),
  value: jsonb('value').$type<any>(),
  category: text('category').notNull(), // 'payment-gateway', 'shipping-api', 'approval-limits', 'general'
  description: text('description'),
  updatedBy: text('updated_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Export schedules (DB-backed replacement for in-memory scheduled exports)
export const exportSchedules = pgTable('export_schedules', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  reportConfig: jsonb('report_config').$type<any>().notNull(),
  schedule: jsonb('schedule').$type<any>().notNull(), // { frequency, time, dayOfWeek?, ... }
  format: text('format').default('csv').notNull(),
  email: text('email').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  lastRun: timestamp('last_run'),
  nextRun: timestamp('next_run'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Export jobs (DB-backed tracking for export actions like CSV)
export const exportJobs = pgTable('export_jobs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  type: text('type').notNull(), // 'csv', 'pdf', etc.
  status: text('status').default('created').notNull(), // 'created' | 'completed' | 'failed'
  payload: jsonb('payload').$type<any>(),
  error: text('error'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  completedAt: timestamp('completed_at'),
});

// Email send logs (DB-backed record of outbound emails)
export const emailLogs = pgTable('email_logs', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }),
  to: text('to').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  templateId: text('template_id'),
  variables: jsonb('variables').$type<Record<string, any>>(),
  status: text('status').default('pending').notNull(), // 'pending' | 'sent' | 'failed'
  messageId: text('message_id'),
  error: text('error'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Notifications table
export const notifications = pgTable('notifications', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'info', 'warning', 'error', 'success'
  title: text('title').notNull(),
  message: text('message').notNull(),
  link: text('link'),
  linkLabel: text('link_label'),
  entityType: text('entity_type'), // 'contract', 'shipment', 'invoice', 'message', etc.
  entityId: text('entity_id'),
  isRead: boolean('is_read').default(false).notNull(),
  readAt: timestamp('read_at'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Reminders table
export const reminders = pgTable('reminders', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  entityType: text('entity_type').notNull(), // 'contract', 'invoice', 'shipment', etc.
  entityId: text('entity_id').notNull(),
  dueDate: timestamp('due_date').notNull(),
  message: text('message').notNull(),
  priority: text('priority').default('medium').notNull(), // 'low', 'medium', 'high'
  isCompleted: boolean('is_completed').default(false).notNull(),
  completedAt: timestamp('completed_at'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Tasks table - System as workplace (daily queue, approvals, alerts)
export const tasks = pgTable('tasks', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  title: text('title').notNull(),
  description: text('description'),
  status: taskStatusEnum('status').default('open').notNull(),
  priority: taskPriorityEnum('priority').default('medium').notNull(),
  dueAt: timestamp('due_at'),
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),
  // Who should do it (one of user/role/department can be set)
  assigneeUserId: text('assignee_user_id').references(() => users.id, { onDelete: 'set null' }),
  assigneeRole: userRoleEnum('assignee_role'),
  assigneeDepartment: departmentEnum('assignee_department'),
  // Who created it
  createdBy: text('created_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  // Link to entity driving the work (contract/shipment/invoice/document/etc.)
  entityType: text('entity_type'),
  entityId: text('entity_id'),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Dual control requests table - DB-backed (replaces in-memory)
export const dualControlRequests = pgTable('dual_control_requests', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  action: dualControlActionEnum('action').notNull(),
  initiatorId: text('initiator_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  approverId: text('approver_id')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  entityId: text('entity_id').notNull(),
  entityType: text('entity_type').notNull(),
  status: dualControlStatusEnum('status').default('pending').notNull(),
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  approvedAt: timestamp('approved_at'),
  rejectedAt: timestamp('rejected_at'),
  expiresAt: timestamp('expires_at').notNull(),
});

// User Requests table - Enterprise onboarding workflow
export const userRequests = pgTable('user_requests', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  requestNumber: text('request_number').notNull().unique(),
  // Staff information
  fullName: text('full_name').notNull(),
  staffId: text('staff_id'),
  email: text('email').notNull(),
  department: departmentEnum('department'),
  jobTitle: text('job_title').notNull(),
  employmentType: text('employment_type'), // 'permanent', 'contract'
  startDate: timestamp('start_date'),
  phone: text('phone'),
  // Workflow tracking
  status: userRequestStatusEnum('status').default('pending_approval').notNull(),
  // Request initiator
  initiatedBy: text('initiated_by')
    .notNull()
    .references(() => users.id, { onDelete: 'restrict' }),
  initiatedAt: timestamp('initiated_at').defaultNow().notNull(),
  // Manager approval
  managerId: text('manager_id').references(() => users.id, { onDelete: 'set null' }),
  managerApprovedAt: timestamp('manager_approved_at'),
  managerComments: text('manager_comments'),
  // Compliance review
  complianceReviewedBy: text('compliance_reviewed_by').references(() => users.id, { onDelete: 'set null' }),
  complianceReviewedAt: timestamp('compliance_reviewed_at'),
  complianceComments: text('compliance_comments'),
  requiresComplianceReview: boolean('requires_compliance_review').default(false).notNull(),
  // IT provisioning
  provisionedBy: text('provisioned_by').references(() => users.id, { onDelete: 'set null' }),
  provisionedAt: timestamp('provisioned_at'),
  userId: text('user_id').references(() => users.id, { onDelete: 'set null' }), // Link to created user
  activationToken: text('activation_token'),
  activationTokenExpires: timestamp('activation_token_expires'),
  // Role and permissions
  requestedRole: userRoleEnum('requested_role').notNull(),
  approvalLimit: decimal('approval_limit', { precision: 15, scale: 2 }),
  // Rejection
  rejectedBy: text('rejected_by').references(() => users.id, { onDelete: 'set null' }),
  rejectedAt: timestamp('rejected_at'),
  rejectionReason: text('rejection_reason'),
  // Metadata
  metadata: jsonb('metadata').$type<Record<string, any>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Password History table - Stores last N passwords to prevent reuse
export const passwordHistory = pgTable('password_history', {
  id: text('id')
    .primaryKey()
    .$defaultFn(() => createId()),
  userId: text('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  passwordHash: text('password_hash').notNull(), // Hashed password
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Export types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Producer = typeof producers.$inferSelect;
export type NewProducer = typeof producers.$inferInsert;
export type Buyer = typeof buyers.$inferSelect;
export type NewBuyer = typeof buyers.$inferInsert;
export type Contract = typeof contracts.$inferSelect;
export type NewContract = typeof contracts.$inferInsert;
export type Shipment = typeof shipments.$inferSelect;
export type NewShipment = typeof shipments.$inferInsert;
export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;
export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;
export type Document = typeof documents.$inferSelect;
export type NewDocument = typeof documents.$inferInsert;
export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
export type AuditLog = typeof auditLogs.$inferSelect;
export type NewAuditLog = typeof auditLogs.$inferInsert;
export type ProducerInventory = typeof producerInventory.$inferSelect;
export type NewProducerInventory = typeof producerInventory.$inferInsert;
export type ProducerProductionLog = typeof producerProductionLogs.$inferSelect;
export type NewProducerProductionLog = typeof producerProductionLogs.$inferInsert;
export type Warehouse = typeof warehouses.$inferSelect;
export type NewWarehouse = typeof warehouses.$inferInsert;
export type WarehouseIntake = typeof warehouseIntakes.$inferSelect;
export type NewWarehouseIntake = typeof warehouseIntakes.$inferInsert;
export type WeighbridgeRecord = typeof weighbridgeRecords.$inferSelect;
export type NewWeighbridgeRecord = typeof weighbridgeRecords.$inferInsert;
export type WarehouseBatch = typeof warehouseBatches.$inferSelect;
export type NewWarehouseBatch = typeof warehouseBatches.$inferInsert;
export type ShipmentBatch = typeof shipmentBatches.$inferSelect;
export type NewShipmentBatch = typeof shipmentBatches.$inferInsert;
export type BatchAdjustment = typeof batchAdjustments.$inferSelect;
export type NewBatchAdjustment = typeof batchAdjustments.$inferInsert;
export type ExportCase = typeof exportCases.$inferSelect;
export type NewExportCase = typeof exportCases.$inferInsert;
export type ExportCaseStep = typeof exportCaseSteps.$inferSelect;
export type NewExportCaseStep = typeof exportCaseSteps.$inferInsert;
export type CustomsDeclaration = typeof customsDeclarations.$inferSelect;
export type NewCustomsDeclaration = typeof customsDeclarations.$inferInsert;
export type ContractApproval = typeof contractApprovals.$inferSelect;
export type NewContractApproval = typeof contractApprovals.$inferInsert;
export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
export type SystemSetting = typeof systemSettings.$inferSelect;
export type NewSystemSetting = typeof systemSettings.$inferInsert;
export type ExportSchedule = typeof exportSchedules.$inferSelect;
export type NewExportSchedule = typeof exportSchedules.$inferInsert;
export type ExportJob = typeof exportJobs.$inferSelect;
export type NewExportJob = typeof exportJobs.$inferInsert;
export type EmailLog = typeof emailLogs.$inferSelect;
export type NewEmailLog = typeof emailLogs.$inferInsert;
export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;
export type Reminder = typeof reminders.$inferSelect;
export type NewReminder = typeof reminders.$inferInsert;
export type Task = typeof tasks.$inferSelect;
export type NewTask = typeof tasks.$inferInsert;
export type DualControlRequest = typeof dualControlRequests.$inferSelect;
export type NewDualControlRequest = typeof dualControlRequests.$inferInsert;
export type UserRequest = typeof userRequests.$inferSelect;
export type NewUserRequest = typeof userRequests.$inferInsert;
export type PasswordHistory = typeof passwordHistory.$inferSelect;
export type NewPasswordHistory = typeof passwordHistory.$inferInsert;
export type Device = typeof devices.$inferSelect;
export type NewDevice = typeof devices.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type NewSession = typeof sessions.$inferInsert;
export type OtpCode = typeof otpCodes.$inferSelect;
export type NewOtpCode = typeof otpCodes.$inferInsert;
export type SessionElevation = typeof sessionElevations.$inferSelect;
export type NewSessionElevation = typeof sessionElevations.$inferInsert;

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  manager: one(users, {
    fields: [users.managerId],
    references: [users.id],
    relationName: 'manager',
  }),
  subordinates: many(users, { relationName: 'manager' }),
  createdContracts: many(contracts, { relationName: 'createdBy' }),
  createdTasks: many(tasks, { relationName: 'taskCreator' }),
  assignedTasks: many(tasks, { relationName: 'taskAssignee' }),
  sentMessages: many(messages, { relationName: 'sender' }),
  receivedMessages: many(messages, { relationName: 'recipient' }),
  auditLogs: many(auditLogs),
  exportSchedules: many(exportSchedules),
  exportJobs: many(exportJobs),
  emailLogs: many(emailLogs),
  initiatedUserRequests: many(userRequests, { relationName: 'initiator' }),
  managedUserRequests: many(userRequests, { relationName: 'manager' }),
  complianceReviewedRequests: many(userRequests, { relationName: 'complianceReviewer' }),
  provisionedUserRequests: many(userRequests, { relationName: 'provisioner' }),
  rejectedUserRequests: many(userRequests, { relationName: 'rejector' }),
  passwordHistory: many(passwordHistory),
  devices: many(devices),
  sessions: many(sessions),
  otpCodes: many(otpCodes),
  sessionElevations: many(sessionElevations),
}));

export const devicesRelations = relations(devices, ({ one, many }) => ({
  user: one(users, {
    fields: [devices.userId],
    references: [users.id],
  }),
  sessions: many(sessions),
}));

export const sessionsRelations = relations(sessions, ({ one, many }) => ({
  user: one(users, {
    fields: [sessions.userId],
    references: [users.id],
  }),
  device: one(devices, {
    fields: [sessions.deviceId],
    references: [devices.id],
  }),
  elevations: many(sessionElevations),
}));

export const otpCodesRelations = relations(otpCodes, ({ one }) => ({
  user: one(users, {
    fields: [otpCodes.userId],
    references: [users.id],
  }),
}));

export const sessionElevationsRelations = relations(sessionElevations, ({ one }) => ({
  session: one(sessions, {
    fields: [sessionElevations.sessionId],
    references: [sessions.id],
  }),
  user: one(users, {
    fields: [sessionElevations.userId],
    references: [users.id],
  }),
}));

export const passwordHistoryRelations = relations(passwordHistory, ({ one }) => ({
  user: one(users, {
    fields: [passwordHistory.userId],
    references: [users.id],
  }),
}));

export const producersRelations = relations(producers, ({ one, many }) => ({
  user: one(users, {
    fields: [producers.userId],
    references: [users.id],
  }),
  contracts: many(contracts),
  inventory: many(producerInventory),
}));

export const buyersRelations = relations(buyers, ({ one, many }) => ({
  user: one(users, {
    fields: [buyers.userId],
    references: [users.id],
  }),
  contracts: many(contracts),
  invoices: many(invoices),
}));

export const contractsRelations = relations(contracts, ({ one, many }) => ({
  producer: one(producers, {
    fields: [contracts.producerId],
    references: [producers.id],
  }),
  buyer: one(buyers, {
    fields: [contracts.buyerId],
    references: [buyers.id],
  }),
  creator: one(users, {
    fields: [contracts.createdBy],
    references: [users.id],
    relationName: 'createdBy',
  }),
  parentContract: one(contracts, {
    fields: [contracts.parentContractId],
    references: [contracts.id],
    relationName: 'parent',
  }),
  amendments: many(contracts, { relationName: 'parent' }),
  approvals: many(contractApprovals),
  shipments: many(shipments),
  invoices: many(invoices),
  documents: many(documents),
  messages: many(messages),
}));

export const contractApprovalsRelations = relations(contractApprovals, ({ one }) => ({
  contract: one(contracts, {
    fields: [contractApprovals.contractId],
    references: [contracts.id],
  }),
  approver: one(users, {
    fields: [contractApprovals.approverId],
    references: [users.id],
  }),
}));

export const shipmentsRelations = relations(shipments, ({ one, many }) => ({
  contract: one(contracts, {
    fields: [shipments.contractId],
    references: [contracts.id],
  }),
  shippingCompany: one(users, {
    fields: [shipments.shippingCompanyId],
    references: [users.id],
  }),
  documents: many(documents),
  messages: many(messages),
}));

export const invoicesRelations = relations(invoices, ({ one, many }) => ({
  contract: one(contracts, {
    fields: [invoices.contractId],
    references: [contracts.id],
  }),
  buyer: one(buyers, {
    fields: [invoices.buyerId],
    references: [buyers.id],
  }),
  creator: one(users, {
    fields: [invoices.createdBy],
    references: [users.id],
  }),
  payments: many(payments),
}));

export const paymentsRelations = relations(payments, ({ one }) => ({
  invoice: one(invoices, {
    fields: [payments.invoiceId],
    references: [invoices.id],
  }),
  processor: one(users, {
    fields: [payments.processedBy],
    references: [users.id],
  }),
}));

export const documentsRelations = relations(documents, ({ one }) => ({
  contract: one(contracts, {
    fields: [documents.contractId],
    references: [contracts.id],
  }),
  shipment: one(shipments, {
    fields: [documents.shipmentId],
    references: [shipments.id],
  }),
  uploader: one(users, {
    fields: [documents.uploadedBy],
    references: [users.id],
    relationName: 'uploadedBy',
  }),
  verifier: one(users, {
    fields: [documents.verifiedBy],
    references: [users.id],
    relationName: 'verifiedBy',
  }),
}));

export const messagesRelations = relations(messages, ({ one }) => ({
  contract: one(contracts, {
    fields: [messages.contractId],
    references: [contracts.id],
  }),
  shipment: one(shipments, {
    fields: [messages.shipmentId],
    references: [shipments.id],
  }),
  sender: one(users, {
    fields: [messages.senderId],
    references: [users.id],
    relationName: 'sender',
  }),
  recipient: one(users, {
    fields: [messages.recipientId],
    references: [users.id],
    relationName: 'recipient',
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));

export const producerInventoryRelations = relations(producerInventory, ({ one }) => ({
  producer: one(producers, {
    fields: [producerInventory.producerId],
    references: [producers.id],
  }),
  reservedForContract: one(contracts, {
    fields: [producerInventory.reservedForContractId],
    references: [contracts.id],
  }),
}));

export const producerProductionLogsRelations = relations(producerProductionLogs, ({ one }) => ({
  producer: one(producers, {
    fields: [producerProductionLogs.producerId],
    references: [producers.id],
  }),
  contract: one(contracts, {
    fields: [producerProductionLogs.contractId],
    references: [contracts.id],
  }),
  creator: one(users, {
    fields: [producerProductionLogs.createdBy],
    references: [users.id],
  }),
}));

export const warehousesRelations = relations(warehouses, ({ many }) => ({
  intakes: many(warehouseIntakes),
  batches: many(warehouseBatches),
}));

export const warehouseIntakesRelations = relations(warehouseIntakes, ({ one, many }) => ({
  warehouse: one(warehouses, {
    fields: [warehouseIntakes.warehouseId],
    references: [warehouses.id],
  }),
  producer: one(producers, {
    fields: [warehouseIntakes.producerId],
    references: [producers.id],
  }),
  contract: one(contracts, {
    fields: [warehouseIntakes.contractId],
    references: [contracts.id],
  }),
  receiver: one(users, {
    fields: [warehouseIntakes.receivedBy],
    references: [users.id],
  }),
  weighbridgeRecords: many(weighbridgeRecords),
  batches: many(warehouseBatches),
}));

export const weighbridgeRecordsRelations = relations(weighbridgeRecords, ({ one }) => ({
  intake: one(warehouseIntakes, {
    fields: [weighbridgeRecords.intakeId],
    references: [warehouseIntakes.id],
  }),
  recorder: one(users, {
    fields: [weighbridgeRecords.recordedBy],
    references: [users.id],
  }),
}));

export const warehouseBatchesRelations = relations(warehouseBatches, ({ one, many }) => ({
  intake: one(warehouseIntakes, {
    fields: [warehouseBatches.intakeId],
    references: [warehouseIntakes.id],
  }),
  warehouse: one(warehouses, {
    fields: [warehouseBatches.warehouseId],
    references: [warehouses.id],
  }),
  contract: one(contracts, {
    fields: [warehouseBatches.contractId],
    references: [contracts.id],
  }),
  shipmentLinks: many(shipmentBatches),
  adjustments: many(batchAdjustments),
}));

export const shipmentBatchesRelations = relations(shipmentBatches, ({ one }) => ({
  shipment: one(shipments, {
    fields: [shipmentBatches.shipmentId],
    references: [shipments.id],
  }),
  batch: one(warehouseBatches, {
    fields: [shipmentBatches.batchId],
    references: [warehouseBatches.id],
  }),
  allocator: one(users, {
    fields: [shipmentBatches.allocatedBy],
    references: [users.id],
  }),
}));

export const batchAdjustmentsRelations = relations(batchAdjustments, ({ one }) => ({
  batch: one(warehouseBatches, {
    fields: [batchAdjustments.batchId],
    references: [warehouseBatches.id],
  }),
  creator: one(users, {
    fields: [batchAdjustments.createdBy],
    references: [users.id],
  }),
}));

export const exportCasesRelations = relations(exportCases, ({ one, many }) => ({
  contract: one(contracts, {
    fields: [exportCases.contractId],
    references: [contracts.id],
  }),
  shipment: one(shipments, {
    fields: [exportCases.shipmentId],
    references: [shipments.id],
  }),
  exporterCompany: one(companies, {
    fields: [exportCases.exporterCompanyId],
    references: [companies.id],
  }),
  creator: one(users, {
    fields: [exportCases.createdBy],
    references: [users.id],
  }),
  steps: many(exportCaseSteps),
}));

export const exportCaseStepsRelations = relations(exportCaseSteps, ({ one }) => ({
  exportCase: one(exportCases, {
    fields: [exportCaseSteps.exportCaseId],
    references: [exportCases.id],
  }),
  completer: one(users, {
    fields: [exportCaseSteps.completedBy],
    references: [users.id],
  }),
}));

export const customsDeclarationsRelations = relations(customsDeclarations, ({ one }) => ({
  exportCase: one(exportCases, {
    fields: [customsDeclarations.exportCaseId],
    references: [exportCases.id],
  }),
  creator: one(users, {
    fields: [customsDeclarations.createdBy],
    references: [users.id],
  }),
}));

export const systemSettingsRelations = relations(systemSettings, ({ one }) => ({
  updater: one(users, {
    fields: [systemSettings.updatedBy],
    references: [users.id],
  }),
}));

export const exportSchedulesRelations = relations(exportSchedules, ({ one }) => ({
  user: one(users, {
    fields: [exportSchedules.userId],
    references: [users.id],
  }),
}));

export const exportJobsRelations = relations(exportJobs, ({ one }) => ({
  user: one(users, {
    fields: [exportJobs.userId],
    references: [users.id],
  }),
}));

export const emailLogsRelations = relations(emailLogs, ({ one }) => ({
  user: one(users, {
    fields: [emailLogs.userId],
    references: [users.id],
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
}));

export const remindersRelations = relations(reminders, ({ one }) => ({
  user: one(users, {
    fields: [reminders.userId],
    references: [users.id],
  }),
}));

export const tasksRelations = relations(tasks, ({ one }) => ({
  creator: one(users, {
    fields: [tasks.createdBy],
    references: [users.id],
    relationName: 'taskCreator',
  }),
  assignee: one(users, {
    fields: [tasks.assigneeUserId],
    references: [users.id],
    relationName: 'taskAssignee',
  }),
}));

export const dualControlRequestsRelations = relations(dualControlRequests, ({ one }) => ({
  initiator: one(users, {
    fields: [dualControlRequests.initiatorId],
    references: [users.id],
    relationName: 'dualControlInitiator',
  }),
  approver: one(users, {
    fields: [dualControlRequests.approverId],
    references: [users.id],
    relationName: 'dualControlApprover',
  }),
}));

export const userRequestsRelations = relations(userRequests, ({ one }) => ({
  initiator: one(users, {
    fields: [userRequests.initiatedBy],
    references: [users.id],
    relationName: 'initiator',
  }),
  manager: one(users, {
    fields: [userRequests.managerId],
    references: [users.id],
    relationName: 'manager',
  }),
  complianceReviewer: one(users, {
    fields: [userRequests.complianceReviewedBy],
    references: [users.id],
    relationName: 'complianceReviewer',
  }),
  provisioner: one(users, {
    fields: [userRequests.provisionedBy],
    references: [users.id],
    relationName: 'provisioner',
  }),
  user: one(users, {
    fields: [userRequests.userId],
    references: [users.id],
    relationName: 'createdUser',
  }),
  rejector: one(users, {
    fields: [userRequests.rejectedBy],
    references: [users.id],
    relationName: 'rejector',
  }),
}));
