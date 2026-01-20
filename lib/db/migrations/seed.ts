import { db } from '../seed-db';
import {
  accounts,
  auditLogs,
  batchAdjustments,
  buyers,
  companies,
  contractApprovals,
  contracts,
  customsDeclarations,
  devices,
  documents,
  dualControlRequests,
  exportCaseSteps,
  exportCases,
  invoices,
  messages,
  notifications,
  otpCodes,
  passwordHistory,
  payments,
  producerInventory,
  producerProductionLogs,
  producers,
  reminders,
  sessions,
  sessionElevations,
  shipmentBatches,
  shipments,
  systemSettings,
  tasks,
  userRequests,
  users,
  verificationTokens,
  warehouseBatches,
  warehouseIntakes,
  warehouses,
  weighbridgeRecords,
} from '../schema';
import bcrypt from 'bcryptjs';
import { sql, eq, inArray } from 'drizzle-orm';

type QueryResultLike<T> = { rows: T[] };

function asRows<T>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  if (result && typeof result === 'object' && 'rows' in result) {
    const rows = (result as QueryResultLike<T>).rows;
    if (Array.isArray(rows)) return rows;
  }
  return [];
}

type CompanyRow = typeof companies.$inferSelect;
type UserRow = typeof users.$inferSelect;
type ProducerRow = typeof producers.$inferSelect;
type BuyerRow = typeof buyers.$inferSelect;
type ContractRow = typeof contracts.$inferSelect;
type ShipmentRow = typeof shipments.$inferSelect;
type WarehouseRow = typeof warehouses.$inferSelect;
type WarehouseIntakeRow = typeof warehouseIntakes.$inferSelect;
type WarehouseBatchRow = typeof warehouseBatches.$inferSelect;
type ExportCaseRow = typeof exportCases.$inferSelect;
type InvoiceRow = typeof invoices.$inferSelect;
type DeviceRow = typeof devices.$inferSelect;

type SeedOptions = {
  /**
   * If true, deletes all existing rows (dev only) before seeding.
   * Set via env: SEED_RESET=1
   */
  reset: boolean;
};

function envBool(name: string): boolean {
  const v = (process.env[name] || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes' || v === 'y' || v === 'on';
}

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function isoDateOnly(d: Date) {
  return d.toISOString().slice(0, 10);
}

function money(n: number) {
  return n.toFixed(2);
}

function qty(n: number) {
  return n.toFixed(2);
}

async function resetDatabase() {
  // Delete in FK-safe order
  await db.delete(sessionElevations);
  await db.delete(otpCodes);
  await db.delete(sessions);
  await db.delete(devices);

  await db.delete(verificationTokens);
  await db.delete(accounts);
  await db.delete(passwordHistory);

  await db.delete(userRequests);
  await db.delete(dualControlRequests);
  await db.delete(tasks);
  await db.delete(reminders);
  await db.delete(notifications);
  await db.delete(auditLogs);

  await db.delete(messages);
  await db.delete(documents);

  await db.delete(payments);
  await db.delete(invoices);

  await db.delete(customsDeclarations);
  await db.delete(exportCaseSteps);
  await db.delete(exportCases);

  await db.delete(shipmentBatches);
  await db.delete(batchAdjustments);
  await db.delete(warehouseBatches);
  await db.delete(weighbridgeRecords);
  await db.delete(warehouseIntakes);
  await db.delete(warehouses);

  await db.delete(shipments);
  await db.delete(contractApprovals);
  await db.delete(producerProductionLogs);
  await db.delete(producerInventory);
  await db.delete(contracts);

  await db.delete(buyers);
  await db.delete(producers);

  await db.delete(systemSettings);
  await db.delete(companies);
  await db.delete(users);
}

async function assertSafeToSeed(options: SeedOptions) {
  // Avoid accidental production data destruction.
  if (process.env.NODE_ENV === 'production' && options.reset) {
    throw new Error('Refusing to run destructive seed in production. Unset SEED_RESET.');
  }

  const existing = await db.select({ c: sql<number>`count(*)` }).from(users);
  const count = Number((existing[0]?.c as any) || 0);
  if (count > 0 && !options.reset) {
    throw new Error(
      `Database already has ${count} users. Re-run with SEED_RESET=1 if you want to wipe and reseed.`
    );
  }
}

export async function seedDatabase() {
  const options: SeedOptions = {
    reset: envBool('SEED_RESET'),
  };

  try {
    await assertSafeToSeed(options);

    if (options.reset) {
      console.log('SEED_RESET enabled: wiping existing data...');
      await resetDatabase();
    }

    // Password used across demo accounts (meets typical policies).
    const DEMO_PASSWORD = process.env.SEED_PASSWORD?.trim() || 'DemoPass!2026';
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12);

    const now = new Date();

    // --- Core org/company setup ---
    const exporterCompany = asRows<CompanyRow>(
      await db
        .insert(companies)
        .values({
          name: 'Gold Coast Exporters Ltd',
          registrationNumber: 'RC-992341-26',
          taxId: 'GRA-TIN-001-992341',
          address: '27 Liberation Road, Airport Residential Area',
          city: 'Accra',
          country: 'Ghana',
          phone: '+233 30 221 8890',
          email: 'info@goldcoastexporters.example',
          website: 'https://goldcoastexporters.example',
          status: 'active',
          notes: 'Seeded exporter entity for demos.',
        })
        .returning()
    )[0]!;

    const secondaryCompany = asRows<CompanyRow>(
      await db
        .insert(companies)
        .values({
          name: 'Volta Commodities Trading Co.',
          registrationNumber: 'RC-771120-25',
          taxId: 'GRA-TIN-002-771120',
          address: '15 Independence Avenue',
          city: 'Tema',
          country: 'Ghana',
          phone: '+233 30 330 1120',
          email: 'ops@voltacommodities.example',
          website: 'https://voltacommodities.example',
          status: 'active',
          notes: 'Secondary seeded company.',
        })
        .returning()
    )[0]!;

    // --- Users (role-based demo accounts) ---
    // Note: device verification is enforced; first login may require OTP unless you trust your device.
    const userRows = asRows<UserRow>(
      await db
        .insert(users)
        .values([
        {
          email: 'superadmin@demo.ermt.local',
          name: 'Ada Mensah',
          password: passwordHash,
          role: 'Super Admin',
          department: 'administration',
          securityLevel: 'CRITICAL',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          address: 'ERMT HQ, Ridge, Accra',
          phone: '+233 24 000 0001',
          approvalLimit: null,
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'sysadmin@demo.ermt.local',
          name: 'Daniel Osei',
          password: passwordHash,
          role: 'System Admin',
          department: 'it',
          securityLevel: 'HIGH',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0010',
          approvalLimit: money(0),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'hr.manager@demo.ermt.local',
          name: 'Esi Tetteh',
          password: passwordHash,
          role: 'HR Manager',
          department: 'hr',
          securityLevel: 'MEDIUM',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0002',
          approvalLimit: money(0),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'hr.officer@demo.ermt.local',
          name: 'Michael Mensimah',
          password: passwordHash,
          role: 'HR Officer',
          department: 'hr',
          securityLevel: 'MEDIUM',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0011',
          approvalLimit: money(0),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'operations.manager@demo.ermt.local',
          name: 'Nadia Owusu',
          password: passwordHash,
          role: 'Operations Manager',
          department: 'operations',
          securityLevel: 'MEDIUM',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0003',
          approvalLimit: money(1_000_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'operations.officer@demo.ermt.local',
          name: 'Yaw Asare',
          password: passwordHash,
          role: 'Operations Officer',
          department: 'operations',
          securityLevel: 'MEDIUM',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0007',
          approvalLimit: money(250_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'logistics@demo.ermt.local',
          name: 'Kojo Antwi',
          password: passwordHash,
          role: 'Logistics Officer',
          department: 'logistics',
          securityLevel: 'MEDIUM',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Tema',
          phone: '+233 24 000 0004',
          approvalLimit: money(100_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'warehouse.officer@demo.ermt.local',
          name: 'Ibrahim Sule',
          password: passwordHash,
          role: 'Warehouse Officer',
          department: 'warehouse',
          securityLevel: 'MEDIUM',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Tema',
          phone: '+233 24 000 0006',
          approvalLimit: money(0),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(120),
        },
        {
          email: 'finance@demo.ermt.local',
          name: 'Patricia Amankwah',
          password: passwordHash,
          role: 'Finance Officer',
          department: 'finance',
          securityLevel: 'HIGH',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0008',
          approvalLimit: money(500_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(90),
        },
        {
          email: 'finance.manager@demo.ermt.local',
          name: 'Ama Nyarko',
          password: passwordHash,
          role: 'Finance Manager',
          department: 'finance',
          securityLevel: 'HIGH',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0005',
          approvalLimit: money(1_500_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(90),
        },
        {
          email: 'compliance@demo.ermt.local',
          name: 'Josephine Addo',
          password: passwordHash,
          role: 'Compliance Officer',
          department: 'compliance',
          securityLevel: 'HIGH',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0009',
          approvalLimit: money(500_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(90),
        },
        {
          email: 'compliance.manager@demo.ermt.local',
          name: 'Kwame Boateng',
          password: passwordHash,
          role: 'Compliance Manager',
          department: 'compliance',
          securityLevel: 'HIGH',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0012',
          approvalLimit: money(1_000_000),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(90),
        },
        {
          email: 'auditor@demo.ermt.local',
          name: 'Audit & Assurance (Demo)',
          password: passwordHash,
          role: 'Auditor (Read-only)',
          department: 'audit',
          securityLevel: 'HIGH',
          mustChangePassword: false,
          status: 'active',
          country: 'Ghana',
          city: 'Accra',
          phone: '+233 24 000 0013',
          approvalLimit: money(0),
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(180),
        },
      ])
        .returning()
    );

    const byEmail = new Map(userRows.map((u) => [u.email, u]));

    // Manager chain (demo-only)
    const opsManager = byEmail.get('operations.manager@demo.ermt.local')!;
    const superAdmin = byEmail.get('superadmin@demo.ermt.local')!;
    // Optional executive role was removed from canonical roles; keep demo flows by aliasing.
    const ceo = superAdmin;
    await db
      .update(users)
      .set({ managerId: opsManager.id, updatedAt: now })
      .where(
        inArray(users.email, [
          'logistics@demo.ermt.local',
          'warehouse.officer@demo.ermt.local',
          'finance@demo.ermt.local',
          'compliance@demo.ermt.local',
        ])
      );
    await db
      .update(users)
      .set({ managerId: superAdmin.id, updatedAt: now })
      .where(eq(users.email, 'sysadmin@demo.ermt.local'));

    // --- Producers & buyers + user accounts ---
    const producerUsers = asRows<UserRow>(
      await db
        .insert(users)
        .values([
        {
          email: 'producer.kumasi@demo.ermt.local',
          name: 'Kumasi Cocoa Cooperative',
          password: passwordHash,
          role: 'Producer (Local Supplier)',
          status: 'active',
          mustChangePassword: false,
          securityLevel: 'LOW',
          country: 'Ghana',
          city: 'Kumasi',
          phone: '+233 32 000 1001',
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(365),
        },
        {
          email: 'producer.takoradi@demo.ermt.local',
          name: 'Takoradi Shea Processors',
          password: passwordHash,
          role: 'Producer (Local Supplier)',
          status: 'active',
          mustChangePassword: false,
          securityLevel: 'LOW',
          country: 'Ghana',
          city: 'Takoradi',
          phone: '+233 31 000 1002',
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(365),
        },
        {
          email: 'producer.sunyani@demo.ermt.local',
          name: 'Brong Ahafo Timberworks',
          password: passwordHash,
          role: 'Producer (Local Supplier)',
          status: 'active',
          mustChangePassword: false,
          securityLevel: 'LOW',
          country: 'Ghana',
          city: 'Sunyani',
          phone: '+233 35 000 1003',
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(365),
        },
      ])
        .returning()
    );

    const buyerUsers = asRows<UserRow>(
      await db
        .insert(users)
        .values([
        {
          email: 'buyer.hamburg@demo.ermt.local',
          name: 'Hanseatic Foods GmbH',
          password: passwordHash,
          role: 'Foreign Buyer',
          status: 'active',
          mustChangePassword: false,
          securityLevel: 'LOW',
          country: 'Germany',
          city: 'Hamburg',
          phone: '+49 40 555 0101',
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(365),
        },
        {
          email: 'buyer.dubai@demo.ermt.local',
          name: 'Gulf Commodities FZ-LLC',
          password: passwordHash,
          role: 'Foreign Buyer',
          status: 'active',
          mustChangePassword: false,
          securityLevel: 'LOW',
          country: 'United Arab Emirates',
          city: 'Dubai',
          phone: '+971 4 555 0202',
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(365),
        },
        {
          email: 'buyer.rotterdam@demo.ermt.local',
          name: 'Delta Ports Trading BV',
          password: passwordHash,
          role: 'Foreign Buyer',
          status: 'active',
          mustChangePassword: false,
          securityLevel: 'LOW',
          country: 'Netherlands',
          city: 'Rotterdam',
          phone: '+31 10 555 0303',
          isActive: true,
          passwordState: 'SET',
          passwordChangedAt: now,
          passwordExpiresAt: daysFromNow(365),
        },
      ])
        .returning()
    );

    const [p1, p2, p3] = producerUsers;
    const [b1, b2, b3] = buyerUsers;

    const producerRows = asRows<ProducerRow>(
      await db
        .insert(producers)
        .values([
        {
          userId: p1.id,
          name: 'Kumasi Cocoa Cooperative',
          contactName: 'Kofi Appiah',
          email: p1.email,
          phone: p1.phone,
          location: 'Ashanti Region',
          city: 'Kumasi',
          country: 'Ghana',
          commodity: 'Cocoa Beans',
          capacity: qty(800_000),
          certifications: ['Fairtrade', 'Rainforest Alliance'] as any,
          rating: money(4.6) as any,
          totalShipments: 34,
          kycStatus: 'approved',
          bankDetails: {
            accountName: 'Kumasi Cocoa Cooperative',
            accountNumber: '0240001234567',
            bankName: 'GCB Bank',
            swiftCode: 'GHCBGHAC',
          } as any,
          status: 'active',
        },
        {
          userId: p2.id,
          name: 'Takoradi Shea Processors',
          contactName: 'Abena Sarpong',
          email: p2.email,
          phone: p2.phone,
          location: 'Western Region',
          city: 'Takoradi',
          country: 'Ghana',
          commodity: 'Shea Nuts',
          capacity: qty(250_000),
          certifications: ['ISO 22000'] as any,
          rating: money(4.2) as any,
          totalShipments: 12,
          kycStatus: 'approved',
          bankDetails: {
            accountName: 'Takoradi Shea Processors',
            accountNumber: '0240007654321',
            bankName: 'Ecobank Ghana',
            swiftCode: 'ECOCGHAC',
          } as any,
          status: 'active',
        },
        {
          userId: p3.id,
          name: 'Brong Ahafo Timberworks',
          contactName: 'Ibrahim Yakubu',
          email: p3.email,
          phone: p3.phone,
          location: 'Bono Region',
          city: 'Sunyani',
          country: 'Ghana',
          commodity: 'Sawn Timber',
          capacity: qty(90_000),
          certifications: ['FSC'] as any,
          rating: money(4.0) as any,
          totalShipments: 8,
          kycStatus: 'pending',
          status: 'active',
          notes: 'Pending KYC for demo workflows.',
        },
      ])
        .returning()
    );

    const buyerRows = asRows<BuyerRow>(
      await db
        .insert(buyers)
        .values([
        {
          userId: b1.id,
          name: 'Hanseatic Foods GmbH',
          contactName: 'Lena Fischer',
          email: b1.email,
          phone: b1.phone,
          country: 'Germany',
          city: 'Hamburg',
          address: '12 Hafenstraße, 20457 Hamburg',
          rating: money(4.5) as any,
          totalOrders: 18,
          totalSpent: money(2_450_000),
          paymentTerms: 'Net 30, escrow-supported',
          creditLimit: money(750_000),
          status: 'active',
          kycStatus: 'approved',
        },
        {
          userId: b2.id,
          name: 'Gulf Commodities FZ-LLC',
          contactName: 'Omar Al‑Nuaimi',
          email: b2.email,
          phone: b2.phone,
          country: 'United Arab Emirates',
          city: 'Dubai',
          address: 'JLT, Dubai, UAE',
          rating: money(4.1) as any,
          totalOrders: 9,
          totalSpent: money(1_120_000),
          paymentTerms: 'Escrow 30/70 on milestones',
          creditLimit: money(500_000),
          status: 'active',
          kycStatus: 'approved',
        },
        {
          userId: b3.id,
          name: 'Delta Ports Trading BV',
          contactName: 'Jan de Vries',
          email: b3.email,
          phone: b3.phone,
          country: 'Netherlands',
          city: 'Rotterdam',
          address: 'Waalhaven 5, 3088 GH Rotterdam',
          rating: money(3.9) as any,
          totalOrders: 5,
          totalSpent: money(540_000),
          paymentTerms: 'Net 45',
          creditLimit: money(250_000),
          status: 'active',
          kycStatus: 'pending',
          notes: 'KYC pending for demo KYC workflow.',
        },
      ])
        .returning()
    );

    const [producer1, producer2, producer3] = producerRows;
    const [buyer1, buyer2, buyer3] = buyerRows;

    // --- Seed system settings (admin/settings pages rely on these existing) ---
    await db.insert(systemSettings).values([
      {
        key: 'shipping_api',
        category: 'shipping-api',
        description: 'Shipping provider configuration (demo defaults)',
        value: {
          mode: 'mock',
          provider: 'demo-shipping',
          baseUrl: process.env.SHIPPING_API_URL || 'https://api.shipping-provider.com',
        } as any,
        updatedBy: superAdmin.id,
      },
      {
        key: 'payment_gateway',
        category: 'payment-gateway',
        description: 'Payment gateway configuration (demo defaults)',
        value: {
          mode: 'mock',
          provider: 'demo-bank',
          baseUrl: process.env.PAYMENT_GATEWAY_URL || 'https://api.payment-provider.com',
        } as any,
        updatedBy: superAdmin.id,
      },
      {
        key: 'approval_limits',
        category: 'approval-limits',
        description: 'Approval limits used by dual-control and approvals',
        value: {
          ceo: null,
          operationsManager: 1_000_000,
          financeOfficer: 500_000,
          complianceOfficer: 500_000,
        } as any,
        updatedBy: superAdmin.id,
      },
      {
        key: 'password_policy',
        category: 'security',
        description: 'Password policy configuration (seeded)',
        value: {
          minLength: 12,
          requireUppercase: true,
          requireLowercase: true,
          requireNumber: true,
          requireSpecialChar: true,
          maxHistoryReuse: 8,
          passwordExpiryDays: 180,
          roleOverrides: {
            'Super Admin': { passwordExpiryDays: 90 },
            'System Admin': { passwordExpiryDays: 90 },
            'Finance Officer': { passwordExpiryDays: 90 },
            'Finance Manager': { passwordExpiryDays: 90 },
            'Compliance Officer': { passwordExpiryDays: 90 },
            'Compliance Manager': { passwordExpiryDays: 90 },
          },
        } as any,
        updatedBy: superAdmin.id,
      },
    ]);

    // --- Inventory for marketplace / buyer commodities ---
    await db.insert(producerInventory).values([
        {
          producerId: producer1.id,
          commodity: 'Cocoa Beans',
          quantity: qty(120_000),
          unit: 'kg',
          qualityGrade: 'Grade 1',
          location: 'Kumasi collection center',
          harvestDate: daysFromNow(-30),
          expiryDate: daysFromNow(180),
          status: 'available',
          notes: 'Dry fermented cocoa beans, moisture < 7.5%.',
        },
        {
          producerId: producer2.id,
          commodity: 'Shea Nuts',
          quantity: qty(35_000),
          unit: 'kg',
          qualityGrade: 'A',
          location: 'Takoradi processing yard',
          harvestDate: daysFromNow(-20),
          expiryDate: daysFromNow(120),
          status: 'available',
          notes: 'Hand-sorted, low FFA.',
        },
        {
          producerId: producer3.id,
          commodity: 'Sawn Timber',
          quantity: qty(300),
          unit: 'm3',
          qualityGrade: 'Export',
          location: 'Sunyani sawmill',
          harvestDate: daysFromNow(-45),
          expiryDate: daysFromNow(365),
          status: 'available',
          notes: 'FSC chain-of-custody available upon request.',
        },
      ]);

    // --- Contracts across statuses (powers dashboards, reports, approvals) ---
    const createdBy = byEmail.get('operations.officer@demo.ermt.local')!.id;

    const contractDefs = [
      // Large pending contract (CEO analytics, high-value pending)
      {
        contractNumber: 'CT-2026-0001',
        producerId: producer1.id,
        buyerId: buyer1.id,
        quantity: qty(500_000),
        unit: 'kg',
        commodity: 'Cocoa Beans',
        unitPrice: money(2.60),
        currency: 'USD',
        totalValue: money(1_300_000),
        destination: 'Germany',
        origin: 'Ghana',
        shipDate: daysFromNow(21),
        deliveryDate: daysFromNow(60),
        status: 'pending' as const,
        paymentTerms: 'Escrow 30/70 on milestones',
        incoterms: 'FOB Tema',
        createdBy,
        notes: 'High-value contract awaiting approvals.',
      },
      // Active contract with upcoming ship date (under-delivery risk logic uses this)
      {
        contractNumber: 'CT-2026-0002',
        producerId: producer2.id,
        buyerId: buyer2.id,
        quantity: qty(10_000),
        unit: 'kg',
        commodity: 'Shea Nuts',
        unitPrice: money(3.10),
        currency: 'USD',
        totalValue: money(31_000),
        destination: 'United Arab Emirates',
        origin: 'Ghana',
        shipDate: daysFromNow(7),
        deliveryDate: daysFromNow(25),
        status: 'active' as const,
        activatedAt: daysFromNow(-10),
        paymentTerms: 'Escrow 30/70 on milestones',
        incoterms: 'FOB Tema',
        createdBy,
        notes: 'Active contract used for under-delivery and warehouse flows.',
      },
      // Completed contract
      {
        contractNumber: 'CT-2025-0198',
        producerId: producer1.id,
        buyerId: buyer3.id,
        quantity: qty(80_000),
        unit: 'kg',
        commodity: 'Cocoa Beans',
        unitPrice: money(2.45),
        currency: 'USD',
        totalValue: money(196_000),
        destination: 'Netherlands',
        origin: 'Ghana',
        shipDate: daysFromNow(-55),
        deliveryDate: daysFromNow(-25),
        status: 'completed' as const,
        activatedAt: daysFromNow(-70),
        paymentTerms: 'Net 45',
        incoterms: 'CIF Rotterdam',
        createdBy,
        notes: 'Completed historical contract for reports and analytics.',
      },
      // Draft contract
      {
        contractNumber: 'CT-2026-0003',
        producerId: producer3.id,
        buyerId: buyer2.id,
        quantity: qty(120),
        unit: 'm3',
        commodity: 'Sawn Timber',
        unitPrice: money(780),
        currency: 'USD',
        totalValue: money(93_600),
        destination: 'United Arab Emirates',
        origin: 'Ghana',
        shipDate: daysFromNow(45),
        deliveryDate: daysFromNow(75),
        status: 'draft' as const,
        paymentTerms: 'Net 30',
        incoterms: 'FOB Tema',
        createdBy,
        notes: 'Draft contract for contract builder UI.',
      },
      // Cancelled contract
      {
        contractNumber: 'CT-2025-0204',
        producerId: producer2.id,
        buyerId: buyer1.id,
        quantity: qty(6_000),
        unit: 'kg',
        commodity: 'Shea Nuts',
        unitPrice: money(3.00),
        currency: 'USD',
        totalValue: money(18_000),
        destination: 'Germany',
        origin: 'Ghana',
        shipDate: daysFromNow(-10),
        deliveryDate: daysFromNow(10),
        status: 'cancelled' as const,
        paymentTerms: 'Escrow',
        incoterms: 'FOB Tema',
        createdBy,
        notes: 'Cancelled due to quality dispute (demo).',
      },
    ] as const;

    const contractRows = asRows<ContractRow>(
      await db.insert(contracts).values(contractDefs as any).returning()
    );
    const contractByNumber = new Map(contractRows.map((c) => [c.contractNumber, c]));
    const cPending = contractByNumber.get('CT-2026-0001')!;
    const cActive = contractByNumber.get('CT-2026-0002')!;
    const cCompleted = contractByNumber.get('CT-2025-0198')!;

    // Approvals for pending contract
    const opsApprover = byEmail.get('operations.manager@demo.ermt.local')!.id;
    const finApprover = byEmail.get('finance.manager@demo.ermt.local')!.id;
    const compApprover = byEmail.get('compliance.manager@demo.ermt.local')!.id;

    await db.insert(contractApprovals).values([
      {
        contractId: cPending.id,
        department: 'operations',
        approverId: opsApprover,
        status: 'pending',
        comments: 'Pending operational readiness checks.',
      },
      {
        contractId: cPending.id,
        department: 'finance',
        approverId: finApprover,
        status: 'pending',
        comments: 'Pending escrow and FX confirmation.',
      },
      {
        contractId: cPending.id,
        department: 'compliance',
        approverId: compApprover,
        status: 'pending',
        comments: 'Pending document checklist verification.',
      },
    ]);

    // --- Shipments ---
    const shippingCompanyUserId = byEmail.get('logistics@demo.ermt.local')!.id;

    const shipmentRows = asRows<ShipmentRow>(
      await db
        .insert(shipments)
        .values([
        {
          shipmentNumber: 'SHP-2026-0001',
          contractId: cPending.id,
          vessel: 'MV Atlantic Dawn',
          containerNumbers: ['MSKU1234567', 'MSKU7654321'] as any,
          quantity: cPending.quantity,
          commodity: cPending.commodity,
          origin: 'Tema Port, Ghana',
          destination: 'Hamburg Port, Germany',
          departureDate: daysFromNow(14),
          estimatedArrival: daysFromNow(35),
          status: 'pending',
          currentLocation: 'Tema Port (staging)',
          shippingCompanyId: shippingCompanyUserId,
          trackingUrl: 'https://tracking.example/shipments/SHP-2026-0001',
        },
        {
          shipmentNumber: 'SHP-2026-0002',
          contractId: cActive.id,
          vessel: 'MV Coral Sea',
          containerNumbers: ['TCLU3333333'] as any,
          quantity: cActive.quantity,
          commodity: cActive.commodity,
          origin: 'Tema Port, Ghana',
          destination: 'Jebel Ali Port, UAE',
          departureDate: daysFromNow(-2),
          estimatedArrival: daysFromNow(16),
          status: 'in-transit',
          currentLocation: 'Gulf of Guinea',
          temperature: money(18.5),
          humidity: money(55.0),
          shippingCompanyId: shippingCompanyUserId,
          trackingUrl: 'https://tracking.example/shipments/SHP-2026-0002',
        },
        {
          shipmentNumber: 'SHP-2025-0109',
          contractId: cCompleted.id,
          vessel: 'MV North Star',
          containerNumbers: ['SEGU8888888'] as any,
          quantity: cCompleted.quantity,
          commodity: cCompleted.commodity,
          origin: 'Tema Port, Ghana',
          destination: 'Rotterdam Port, Netherlands',
          departureDate: daysFromNow(-50),
          estimatedArrival: daysFromNow(-28),
          actualArrival: daysFromNow(-26),
          status: 'delayed',
          currentLocation: 'Rotterdam (awaiting berth)',
          shippingCompanyId: shippingCompanyUserId,
          trackingUrl: 'https://tracking.example/shipments/SHP-2025-0109',
          lastUpdate: daysFromNow(-1),
        },
      ])
        .returning()
    );

    const shPending = shipmentRows.find((s) => s.shipmentNumber === 'SHP-2026-0001')!;
    const shActive = shipmentRows.find((s) => s.shipmentNumber === 'SHP-2026-0002')!;
    const shDelayed = shipmentRows.find((s) => s.shipmentNumber === 'SHP-2025-0109')!;

    // --- Warehouse flow (intakes → weighbridge → batches → shipment allocation + shrinkage) ---
    const wh1 = asRows<WarehouseRow>(
      await db
        .insert(warehouses)
        .values({
          name: 'Tema Export Warehouse A',
          location: 'Tema Industrial Area',
          city: 'Tema',
          country: 'Ghana',
          notes: 'Primary warehouse for export staging (seed).',
        })
        .returning()
    )[0]!;

    const receivedBy = byEmail.get('warehouse.officer@demo.ermt.local')!.id;
    const weighedBy = byEmail.get('warehouse.officer@demo.ermt.local')!.id;
    const allocatedBy = byEmail.get('warehouse.officer@demo.ermt.local')!.id;

    const intake1 = asRows<WarehouseIntakeRow>(
      await db
        .insert(warehouseIntakes)
        .values({
          intakeNumber: 'INT-2026-0001',
          warehouseId: wh1.id,
          producerId: producer2.id,
          contractId: cActive.id,
          commodity: cActive.commodity,
          receivedAt: daysFromNow(-6),
          receivedBy,
          status: 'weighed',
          notes: 'Received shea nuts for CT-2026-0002.',
          metadata: { vehiclePlate: 'GR-4321-26' } as any,
        })
        .returning()
    )[0]!;

    await db.insert(weighbridgeRecords).values({
      intakeId: intake1.id,
      ticketNumber: 'WB-2026-1001',
      vehiclePlate: 'GR-4321-26',
      grossWeight: qty(12_850),
      tareWeight: qty(2_850),
      netWeight: qty(10_000),
      unit: 'kg',
      weighedAt: daysFromNow(-6),
      recordedBy: weighedBy,
      metadata: { scale: 'WB-01', operator: 'Yaw Asare' } as any,
    });

    // Create batches totaling less than expectedByNow for under-delivery risk demo
    const batchRows = asRows<WarehouseBatchRow>(
      await db
        .insert(warehouseBatches)
        .values([
        {
          batchNumber: 'BATCH-2026-0001',
          intakeId: intake1.id,
          warehouseId: wh1.id,
          contractId: cActive.id,
          commodity: cActive.commodity,
          netWeight: qty(1_200),
          unit: 'kg',
          qrPayload: 'ermt://batch/BATCH-2026-0001',
          status: 'available',
          notes: 'First split batch (seed).',
        },
        {
          batchNumber: 'BATCH-2026-0002',
          intakeId: intake1.id,
          warehouseId: wh1.id,
          contractId: cActive.id,
          commodity: cActive.commodity,
          netWeight: qty(950),
          unit: 'kg',
          qrPayload: 'ermt://batch/BATCH-2026-0002',
          status: 'available',
          notes: 'Second split batch (seed).',
        },
      ])
        .returning()
    );
    const [batch1, batch2] = batchRows;

    // Link one batch to an in-transit shipment
    await db.insert(shipmentBatches).values({
      shipmentId: shActive.id,
      batchId: batch1.id,
      allocatedQty: qty(1_200),
      unit: 'kg',
      allocatedBy,
      allocatedAt: daysFromNow(-2),
      metadata: { container: (shActive.containerNumbers as any)?.[0] } as any,
    });

    // Shrinkage adjustment anomaly (>100kg within 7 days)
    await db.insert(batchAdjustments).values({
      batchId: batch2.id,
      type: 'shrinkage',
      qtyDelta: qty(-150),
      unit: 'kg',
      reason: 'Moisture loss and handling shrinkage (demo anomaly).',
      createdBy: allocatedBy,
      createdAt: daysFromNow(-3),
      metadata: { inspector: 'Ama Nyarko', method: 'reweigh' } as any,
    });

    // --- Export case workflow (export cases + steps + customs declaration) ---
    const exportCase = asRows<ExportCaseRow>(
      await db
        .insert(exportCases)
        .values({
          caseNumber: 'EXP-2026-0001',
          contractId: cPending.id,
          shipmentId: shPending.id,
          exporterCompanyId: exporterCompany.id,
          status: 'in_progress',
          createdBy: opsApprover,
          notes: 'Export case seeded for end-to-end workflow.',
          metadata: { corridor: 'Tema → Hamburg', regime: 'export' } as any,
        })
        .returning()
    )[0]!;

    await db.insert(exportCaseSteps).values([
      {
        exportCaseId: exportCase.id,
        step: 'registration_verification',
        status: 'completed',
        completedBy: compApprover,
        completedAt: daysFromNow(-2),
        notes: 'Exporter registration verified.',
      },
      {
        exportCaseId: exportCase.id,
        step: 'contract_validation',
        status: 'pending',
        notes: 'Awaiting approvals and contract activation.',
      },
      {
        exportCaseId: exportCase.id,
        step: 'permits_certificates_checklist',
        status: 'pending',
        notes: 'Checklist seeded with docs below.',
      },
    ]);

    await db.insert(customsDeclarations).values({
      exportCaseId: exportCase.id,
      declarationNumber: 'CUS-ICUMS-2026-0001',
      status: 'draft',
      hsCode: '1801.00',
      goodsDescription: 'Fermented cocoa beans (bulk), Grade 1',
      quantity: qty(500_000),
      unit: 'kg',
      currency: 'USD',
      fobValue: money(1_300_000),
      incoterms: 'FOB Tema',
      originCountry: 'Ghana',
      destinationCountry: 'Germany',
      portOfLoading: 'Tema',
      portOfDischarge: 'Hamburg',
      exporterName: exporterCompany.name,
      exporterTin: exporterCompany.taxId || 'GRA-TIN-001-992341',
      buyerName: buyer1.name,
      buyerCountry: buyer1.country,
      dutiesAndLevies: { exportLevy: 0, processingFee: 250 } as any,
      payload: { channel: 'green', reference: 'seed-demo' } as any,
      createdBy: opsApprover,
    });

    // A second export case for regulator/export-cases pages (historical/released)
    const exportCase2 = asRows<ExportCaseRow>(
      await db
        .insert(exportCases)
        .values({
          caseNumber: 'EXP-2025-0088',
          contractId: cCompleted.id,
          shipmentId: shDelayed.id,
          exporterCompanyId: secondaryCompany.id,
          status: 'released',
          createdBy: opsApprover,
          notes: 'Released historical export case (seed).',
          metadata: { corridor: 'Tema → Rotterdam', regime: 'export' } as any,
        })
        .returning()
    )[0]!;

    await db.insert(exportCaseSteps).values([
      {
        exportCaseId: exportCase2.id,
        step: 'registration_verification',
        status: 'completed',
        completedBy: compApprover,
        completedAt: daysFromNow(-40),
      },
      {
        exportCaseId: exportCase2.id,
        step: 'contract_validation',
        status: 'completed',
        completedBy: compApprover,
        completedAt: daysFromNow(-38),
      },
      {
        exportCaseId: exportCase2.id,
        step: 'permits_certificates_checklist',
        status: 'completed',
        completedBy: compApprover,
        completedAt: daysFromNow(-36),
      },
      {
        exportCaseId: exportCase2.id,
        step: 'customs_declaration',
        status: 'completed',
        completedBy: compApprover,
        completedAt: daysFromNow(-35),
      },
      {
        exportCaseId: exportCase2.id,
        step: 'port_shipping_clearance',
        status: 'completed',
        completedBy: byEmail.get('logistics@demo.ermt.local')!.id,
        completedAt: daysFromNow(-33),
      },
      {
        exportCaseId: exportCase2.id,
        step: 'final_export_release_gate',
        status: 'completed',
        completedBy: byEmail.get('compliance.manager@demo.ermt.local')!.id,
        completedAt: daysFromNow(-32),
      },
    ]);

    await db.insert(customsDeclarations).values({
      exportCaseId: exportCase2.id,
      declarationNumber: 'CUS-ICUMS-2025-0088',
      status: 'approved',
      hsCode: '1801.00',
      goodsDescription: 'Fermented cocoa beans (bulk), Grade 1',
      quantity: cCompleted.quantity,
      unit: cCompleted.unit,
      currency: cCompleted.currency,
      fobValue: cCompleted.totalValue,
      incoterms: cCompleted.incoterms || 'CIF Rotterdam',
      originCountry: 'Ghana',
      destinationCountry: 'Netherlands',
      portOfLoading: 'Tema',
      portOfDischarge: 'Rotterdam',
      exporterName: secondaryCompany.name,
      exporterTin: secondaryCompany.taxId || 'GRA-TIN-002-771120',
      buyerName: buyer3.name,
      buyerCountry: buyer3.country,
      dutiesAndLevies: { exportLevy: 0, processingFee: 250 } as any,
      payload: { channel: 'green', reference: 'seed-historical' } as any,
      submittedAt: daysFromNow(-36),
      approvedAt: daysFromNow(-35),
      createdBy: opsApprover,
    });

    // --- Invoices + payments (finance/bank dashboards, overdue alerts) ---
    const invoiceCreator = byEmail.get('finance@demo.ermt.local')!.id;
    const bankProcessor = byEmail.get('finance.manager@demo.ermt.local')!.id;

    const invoiceRows = asRows<InvoiceRow>(
      await db
        .insert(invoices)
        .values([
        {
          invoiceNumber: 'INV-2026-0001',
          contractId: cPending.id,
          buyerId: buyer1.id,
          amount: money(390_000), // 30% escrow
          currency: 'USD',
          issueDate: daysFromNow(-1),
          dueDate: daysFromNow(10),
          status: 'sent',
          paidAmount: money(0),
          createdBy: invoiceCreator,
          notes: 'Escrow deposit (30%)',
        },
        {
          invoiceNumber: 'INV-2026-0002',
          contractId: cActive.id,
          buyerId: buyer2.id,
          amount: money(31_000),
          currency: 'USD',
          issueDate: daysFromNow(-20),
          dueDate: daysFromNow(-5),
          status: 'overdue',
          paidAmount: money(5_000),
          createdBy: invoiceCreator,
          notes: 'Overdue invoice for demo alerts and collections.',
        },
        {
          invoiceNumber: 'INV-2025-0450',
          contractId: cCompleted.id,
          buyerId: buyer3.id,
          amount: money(196_000),
          currency: 'USD',
          issueDate: daysFromNow(-60),
          dueDate: daysFromNow(-20),
          status: 'paid',
          paidAmount: money(196_000),
          paymentDate: daysFromNow(-18),
          paymentMethod: 'bank-transfer',
          createdBy: invoiceCreator,
          notes: 'Paid invoice for historical reports.',
        },
      ])
        .returning()
    );

    const inv1 = invoiceRows.find((i) => i.invoiceNumber === 'INV-2026-0001')!;
    const inv2 = invoiceRows.find((i) => i.invoiceNumber === 'INV-2026-0002')!;

    await db.insert(payments).values([
      {
        invoiceId: inv1.id,
        paymentNumber: 'PAY-2026-0001',
        amount: money(390_000),
        currency: 'USD',
        status: 'pending',
        paymentMethod: 'escrow',
        transactionId: 'TRX-DEMO-ESCROW-0001',
        processedBy: bankProcessor,
        bankReference: 'ECO-ESC-2026-0001',
        notes: 'Awaiting buyer escrow confirmation.',
        metadata: { milestone: 'deposit_30' } as any,
      },
      {
        invoiceId: inv2.id,
        paymentNumber: 'PAY-2026-0002',
        amount: money(5_000),
        currency: 'USD',
        status: 'confirmed',
        paymentMethod: 'bank-transfer',
        transactionId: 'TRX-DEMO-0002',
        paymentDate: daysFromNow(-12),
        processedBy: bankProcessor,
        bankReference: 'ECO-TRF-2026-0002',
        notes: 'Partial payment received.',
        metadata: { partial: true } as any,
      },
    ]);

    // --- Documents (compliance, downloads, verification queues) ---
    const uploaderOps = byEmail.get('operations.officer@demo.ermt.local')!.id;
    const uploaderLogistics = byEmail.get('logistics@demo.ermt.local')!.id;

    await db.insert(documents).values([
      {
        contractId: cPending.id,
        type: 'export-permit',
        number: 'PERMIT-2026-EX-0001',
        title: 'Export Permit (Cocoa)',
        status: 'pending',
        issuedBy: 'Ghana Export Promotion Authority',
        issueDate: daysFromNow(-4),
        expiryDate: daysFromNow(180),
        uploadedBy: uploaderOps,
        metadata: { permitType: 'cocoa', authority: 'GEPA' } as any,
        fileName: 'export-permit.pdf',
        mimeType: 'application/pdf',
        fileSize: 1024,
        fileData: Buffer.from('%PDF-1.4\n% ERMT seed demo permit\n', 'utf8'),
      },
      {
        contractId: cPending.id,
        type: 'certificate-of-origin',
        number: 'COO-2026-0001',
        title: 'Certificate of Origin',
        status: 'draft',
        issuedBy: 'Ghana Chamber of Commerce',
        issueDate: daysFromNow(-2),
        expiryDate: daysFromNow(365),
        uploadedBy: uploaderOps,
        metadata: { origin: 'Ghana' } as any,
        fileName: 'certificate-of-origin.pdf',
        mimeType: 'application/pdf',
        fileSize: 980,
        fileData: Buffer.from('%PDF-1.4\n% ERMT seed demo COO\n', 'utf8'),
      },
      {
        shipmentId: shActive.id,
        type: 'bill-of-lading',
        number: 'BOL-2026-0002',
        title: 'Bill of Lading',
        status: 'verified',
        issuedBy: 'Maersk (Demo)',
        issueDate: daysFromNow(-1),
        uploadedBy: uploaderLogistics,
        verifiedBy: compApprover,
        verifiedAt: daysFromNow(-1),
        metadata: { vessel: shActive.vessel, containers: shActive.containerNumbers } as any,
        fileName: 'bill-of-lading.pdf',
        mimeType: 'application/pdf',
        fileSize: 1200,
        fileData: Buffer.from('%PDF-1.4\n% ERMT seed demo BOL\n', 'utf8'),
      },
      {
        contractId: cActive.id,
        type: 'quality-certificate',
        number: 'QC-2026-0003',
        title: 'Quality Certificate (Shea)',
        status: 'pending',
        issuedBy: 'Ghana Standards Authority',
        issueDate: daysFromNow(-8),
        expiryDate: daysFromNow(90),
        uploadedBy: uploaderOps,
        metadata: { moisture: '6.2%', grade: 'A' } as any,
        fileName: 'quality-certificate.pdf',
        mimeType: 'application/pdf',
        fileSize: 1100,
        fileData: Buffer.from('%PDF-1.4\n% ERMT seed demo QC\n', 'utf8'),
      },
      {
        contractId: cActive.id,
        type: 'weighbridge-ticket',
        number: 'WB-2026-1001',
        title: 'Weighbridge Ticket',
        status: 'verified',
        issuedBy: 'Tema Export Warehouse A',
        issueDate: daysFromNow(-6),
        uploadedBy: weighedBy,
        verifiedBy: compApprover,
        verifiedAt: daysFromNow(-5),
        metadata: { intakeNumber: intake1.intakeNumber, netWeight: '10000kg' } as any,
        fileName: 'weighbridge-ticket.pdf',
        mimeType: 'application/pdf',
        fileSize: 900,
        fileData: Buffer.from('%PDF-1.4\n% ERMT seed demo weighbridge\n', 'utf8'),
      },
    ]);

    // --- Messages (buyer/producers comms) ---
    await db.insert(messages).values([
      {
        contractId: cPending.id,
        senderId: b1.id,
        recipientId: opsApprover,
        subject: 'Shipment booking confirmation',
        body: 'Please confirm container booking and provide the final packing list. We need updated ETA for Hamburg.',
        isRead: false,
      },
      {
        contractId: cActive.id,
        shipmentId: shActive.id,
        senderId: opsApprover,
        recipientId: b2.id,
        subject: 'Milestone reminder: escrow release',
        body: 'Warehouse intake completed. Please proceed with milestone confirmation for partial release.',
        isRead: true,
        readAt: daysFromNow(-1),
      },
      {
        senderId: p2.id,
        recipientId: opsApprover,
        subject: 'Production schedule update',
        body: 'Batch processing is on track. Next truck dispatch planned for Friday morning.',
        isRead: false,
      },
    ]);

    // --- Production logs (producer portal) ---
    await db.insert(producerProductionLogs).values([
      {
        producerId: producer2.id,
        contractId: cActive.id,
        logDate: isoDateOnly(daysFromNow(-7)) as any,
        quantity: qty(1_250),
        unit: 'kg',
        notes: 'Kernel sorting and drying completed.',
        createdBy: p2.id,
      },
      {
        producerId: producer1.id,
        contractId: cPending.id,
        logDate: isoDateOnly(daysFromNow(-5)) as any,
        quantity: qty(2_500),
        unit: 'kg',
        notes: 'Fermentation batch completed, moisture check passed.',
        createdBy: p1.id,
      },
    ]);

    // --- Tasks, reminders, notifications (today workspace) ---
    await db.insert(tasks).values([
      {
        title: 'Review export permit checklist',
        description: 'Verify all mandatory documents for EXP-2026-0001.',
        status: 'open',
        priority: 'high',
        dueAt: daysFromNow(1),
        assigneeRole: 'Compliance Officer',
        createdBy: opsApprover,
        entityType: 'export_case',
        entityId: exportCase.id,
      },
      {
        title: 'Confirm escrow deposit receipt',
        description: 'Validate buyer escrow deposit for INV-2026-0001.',
        status: 'open',
        priority: 'critical',
        dueAt: daysFromNow(2),
        assigneeRole: 'Finance Manager',
        createdBy: invoiceCreator,
        entityType: 'invoice',
        entityId: inv1.id,
      },
      {
        title: 'Resolve overdue invoice',
        description: 'Follow up on overdue invoice INV-2026-0002 and propose payment plan.',
        status: 'in_progress',
        priority: 'high',
        dueAt: daysFromNow(-1),
        assigneeRole: 'Finance Officer',
        createdBy: invoiceCreator,
        entityType: 'invoice',
        entityId: inv2.id,
      },
      {
        title: 'Update delayed shipment status',
        description: 'Investigate berth delay and update ETA for SHP-2025-0109.',
        status: 'open',
        priority: 'medium',
        dueAt: daysFromNow(0),
        assigneeRole: 'Logistics Officer',
        createdBy: opsApprover,
        entityType: 'shipment',
        entityId: shDelayed.id,
      },
    ]);

    await db.insert(reminders).values([
      {
        userId: ceo.id,
        entityType: 'contract',
        entityId: cPending.id,
        dueDate: daysFromNow(1),
        message: 'High-value contract CT-2026-0001 pending approvals.',
        priority: 'high',
      },
      {
        userId: invoiceCreator,
        entityType: 'invoice',
        entityId: inv2.id,
        dueDate: daysFromNow(0),
        message: 'Overdue invoice requires follow-up.',
        priority: 'high',
      },
    ]);

    await db.insert(notifications).values([
      {
        userId: compApprover,
        type: 'warning',
        title: 'Documents awaiting verification',
        message: '2 documents are pending verification for export cases.',
        link: '/compliance/documents',
        linkLabel: 'Review',
        entityType: 'export_case',
        entityId: exportCase.id,
        isRead: false,
      },
      {
        userId: ceo.id,
        type: 'info',
        title: 'High-value contract pending',
        message: 'CT-2026-0001 exceeds $500k and is pending approvals.',
        link: `/contracts/${cPending.id}`,
        linkLabel: 'Open contract',
        entityType: 'contract',
        entityId: cPending.id,
        isRead: false,
      },
      {
        userId: opsApprover,
        type: 'success',
        title: 'Warehouse intake recorded',
        message: 'INT-2026-0001 weighed and batched successfully.',
        link: `/warehouse/intakes/${intake1.id}`,
        linkLabel: 'View intake',
        entityType: 'warehouse_intake',
        entityId: intake1.id,
        isRead: true,
        readAt: daysFromNow(-1),
      },
    ]);

    // --- Audit logs (admin/audit-logs, regulator audit view) ---
    await db.insert(auditLogs).values([
      {
        userId: opsApprover,
        action: 'CONTRACT_CREATED',
        entityType: 'contract',
        entityId: cPending.id,
        changes: { status: { old: null, new: 'pending' } } as any,
        metadata: { contractNumber: cPending.contractNumber } as any,
      },
      {
        userId: compApprover,
        action: 'DOCUMENT_VERIFIED',
        entityType: 'document',
        entityId: 'seed',
        metadata: { note: 'Seeded document verification activity.' } as any,
      },
      {
        userId: invoiceCreator,
        action: 'INVOICE_OVERDUE',
        entityType: 'invoice',
        entityId: inv2.id,
        metadata: { invoiceNumber: inv2.invoiceNumber } as any,
      },
    ]);

    // --- Dual control requests (four-eyes) ---
    await db.insert(dualControlRequests).values([
      {
        action: 'approve_contract_high_value',
        initiatorId: opsApprover,
        approverId: ceo.id,
        entityId: cPending.id,
        entityType: 'contract',
        status: 'pending',
        metadata: { contractNumber: cPending.contractNumber, totalValue: cPending.totalValue } as any,
        expiresAt: daysFromNow(2),
      },
      {
        action: 'release_payment',
        initiatorId: invoiceCreator,
        approverId: ceo.id,
        entityId: inv1.id,
        entityType: 'invoice',
        status: 'pending',
        metadata: { invoiceNumber: inv1.invoiceNumber, amount: inv1.amount } as any,
        expiresAt: daysFromNow(2),
      },
    ]);

    // --- User requests (onboarding workflow) ---
    await db.insert(userRequests).values([
      {
        requestNumber: 'UR-2026-0001',
        fullName: 'Esi Tetteh',
        staffId: 'ERM-FT-1021',
        email: 'esi.tetteh@ermt.local',
        department: 'operations',
        jobTitle: 'Sales Analyst',
        employmentType: 'permanent',
        startDate: daysFromNow(14),
        phone: '+233 24 111 2200',
        status: 'pending_approval',
        initiatedBy: superAdmin.id,
        managerId: opsManager.id,
        requiresComplianceReview: false,
        requestedRole: 'Operations Manager',
        approvalLimit: money(250_000),
        metadata: { note: 'Seeded onboarding request.' } as any,
      },
      {
        requestNumber: 'UR-2026-0002',
        fullName: 'Michael Mensimah',
        staffId: 'ERM-IT-0902',
        email: 'michael.mensimah@ermt.local',
        department: 'it',
        jobTitle: 'Security Engineer',
        employmentType: 'contract',
        startDate: daysFromNow(-3),
        phone: '+233 24 111 3300',
        status: 'approved_by_manager',
        initiatedBy: superAdmin.id,
        managerId: superAdmin.id,
        managerApprovedAt: daysFromNow(-2),
        managerComments: 'Approved for provisioning.',
        requiresComplianceReview: true,
        requestedRole: 'System Admin',
        approvalLimit: money(0),
        metadata: { clearance: 'required' } as any,
      },
    ]);

    // --- Seed "enterprise sessions" + devices for session pages (not tied to NextAuth JWT) ---
    // These allow /api/sessions and /admin/security/sessions to show realistic data.
    const seedSessions = async (userEmail: string, roleAtLogin: any, deviceName: string) => {
      const u = byEmail.get(userEmail) || producerUsers.find((x) => x.email === userEmail) || buyerUsers.find((x) => x.email === userEmail);
      if (!u) return;
      const device = asRows<DeviceRow>(
        await db
          .insert(devices)
          .values({
            userId: u.id,
            deviceName,
            deviceFingerprint: `seed-${u.id}-${deviceName}`.slice(0, 64),
            os: 'Windows',
            browser: 'Edge',
            trusted: true,
            firstSeen: daysFromNow(-15),
            lastSeen: daysFromNow(-1),
          })
          .returning()
      )[0];
      if (!device) return;
      await db.insert(sessions).values({
        sessionToken: `seed-session-${u.id}-${Date.now()}`,
        userId: u.id,
        roleAtLogin,
        deviceId: device.id,
        ipAddress: '127.0.0.1',
        location: 'Local Dev',
        userAgent: 'Seed Script',
        createdAt: daysFromNow(-15),
        lastActivityAt: daysFromNow(-1),
        expires: daysFromNow(3),
      });
    };

    await seedSessions('superadmin@demo.ermt.local', 'Super Admin', 'Windows - Edge');
    await seedSessions('sysadmin@demo.ermt.local', 'System Admin', 'Windows - Edge');
    await seedSessions('operations.manager@demo.ermt.local', 'Operations Manager', 'Windows - Chrome');
    await seedSessions('finance@demo.ermt.local', 'Finance Officer', 'Windows - Edge');
    await seedSessions('compliance@demo.ermt.local', 'Compliance Officer', 'Windows - Edge');
    await seedSessions('buyer.hamburg@demo.ermt.local', 'Foreign Buyer', 'macOS - Safari');
    await seedSessions('producer.kumasi@demo.ermt.local', 'Producer (Local Supplier)', 'Android - Chrome');

    // --- Seed password history for a couple of users (security pages/tests) ---
    await db.insert(passwordHistory).values([
      { userId: superAdmin.id, passwordHash },
      { userId: ceo.id, passwordHash },
    ]);

    console.log('Database seeded successfully.');
    console.log('');
    console.log('Demo credentials (all roles):');
    console.table(
      [
        ['Super Admin', 'superadmin@demo.ermt.local', DEMO_PASSWORD],
        ['System Admin', 'sysadmin@demo.ermt.local', DEMO_PASSWORD],
        ['HR Manager', 'hr.manager@demo.ermt.local', DEMO_PASSWORD],
        ['HR Officer', 'hr.officer@demo.ermt.local', DEMO_PASSWORD],
        ['Operations Manager', 'operations.manager@demo.ermt.local', DEMO_PASSWORD],
        ['Operations Officer', 'operations.officer@demo.ermt.local', DEMO_PASSWORD],
        ['Logistics Officer', 'logistics@demo.ermt.local', DEMO_PASSWORD],
        ['Warehouse Officer', 'warehouse.officer@demo.ermt.local', DEMO_PASSWORD],
        ['Finance Manager', 'finance.manager@demo.ermt.local', DEMO_PASSWORD],
        ['Finance Officer', 'finance@demo.ermt.local', DEMO_PASSWORD],
        ['Compliance Manager', 'compliance.manager@demo.ermt.local', DEMO_PASSWORD],
        ['Compliance Officer', 'compliance@demo.ermt.local', DEMO_PASSWORD],
        ['Auditor (Read-only)', 'auditor@demo.ermt.local', DEMO_PASSWORD],
        ['Producer (Local Supplier)', 'producer.kumasi@demo.ermt.local', DEMO_PASSWORD],
        ['Producer (Local Supplier)', 'producer.takoradi@demo.ermt.local', DEMO_PASSWORD],
        ['Producer (Local Supplier)', 'producer.sunyani@demo.ermt.local', DEMO_PASSWORD],
        ['Foreign Buyer', 'buyer.hamburg@demo.ermt.local', DEMO_PASSWORD],
        ['Foreign Buyer', 'buyer.dubai@demo.ermt.local', DEMO_PASSWORD],
        ['Foreign Buyer', 'buyer.rotterdam@demo.ermt.local', DEMO_PASSWORD],
      ].map(([role, email, password]) => ({ role, email, password }))
    );
    console.log('');
    console.log(
      'Note: On first login you may be redirected to device verification. In development without Gmail credentials, the OTP email is logged to the server console.'
    );
  } catch (error) {
    console.error('Error seeding database:', error);
    throw error;
  }
}
