import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { invoices, contracts, buyers, producers } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { createAuditLog, getRequestMetadata, trackChanges } from '@/lib/audit';
import { hasPermission } from '@/lib/rbac';
import type { NewInvoice } from '@/lib/db/schema';
import { createId } from '@paralleldrive/cuid2';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-invoices')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const contractId = searchParams.get('contractId');
    const buyerId = searchParams.get('buyerId');
    const status = searchParams.get('status');

    let conditions = [];
    
    // Role-based data filtering
    // Buyers only see their own invoices
    if (context.userRole === 'Foreign Buyer') {
      const [buyer] = await db
        .select()
        .from(buyers)
        .where(eq(buyers.userId, context.userId))
        .limit(1);
      
      if (buyer) {
        conditions.push(eq(invoices.buyerId, buyer.id));
      } else {
        // Buyer user but no buyer record - return empty
        return apiSuccess([]);
      }
    }
    
    // Producers see invoices for their contracts
    if (context.userRole === 'Producer (Local Supplier)') {
      const [producer] = await db
        .select()
        .from(producers)
        .where(eq(producers.userId, context.userId))
        .limit(1);
      
      if (producer) {
        // Get contracts for this producer, then filter invoices by those contracts
        const producerContracts = await db
          .select({ id: contracts.id })
          .from(contracts)
          .where(eq(contracts.producerId, producer.id));
        
        if (producerContracts.length > 0) {
          const contractIds = producerContracts.map(c => c.id);
          conditions.push(eq(invoices.contractId, contractIds[0])); // Simplified - would need IN operator for multiple
          // For now, if producer has contracts, we'll filter in memory or use a join
        } else {
          return apiSuccess([]);
        }
      } else {
        return apiSuccess([]);
      }
    }
    
    // Additional filters from query params
    if (contractId) {
      conditions.push(eq(invoices.contractId, contractId));
    }
    if (buyerId && context.userRole !== 'Foreign Buyer') {
      // Only apply buyerId filter if not already filtered by role
      conditions.push(eq(invoices.buyerId, buyerId));
    }
    if (status) {
      conditions.push(eq(invoices.status, status as any));
    }

    // For producers, we need to handle the contract filtering differently
    let allInvoices: typeof invoices.$inferSelect[];
    if (context.userRole === 'Producer (Local Supplier)') {
      const [producer] = await db
        .select()
        .from(producers)
        .where(eq(producers.userId, context.userId))
        .limit(1);
      
      if (producer) {
        const producerContracts = await db
          .select({ id: contracts.id })
          .from(contracts)
          .where(eq(contracts.producerId, producer.id));
        
        const contractIds = producerContracts.map(c => c.id);
        
        // Get invoices for producer's contracts
        const invoiceList = await db.select().from(invoices);
        allInvoices = invoiceList.filter(inv => contractIds.includes(inv.contractId));
        
        // Apply additional filters
        if (status) {
          allInvoices = allInvoices.filter(inv => inv.status === status);
        }
      } else {
        allInvoices = [];
      }
    } else {
      allInvoices = conditions.length > 0
        ? await db.select().from(invoices).where(and(...conditions))
        : await db.select().from(invoices);
    }

    return apiSuccess(allInvoices);
  } catch (error) {
    console.error('Error fetching invoices:', error);
    return apiError('Failed to fetch invoices', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-invoice')) {
    return apiError('Forbidden', 403);
  }

  const body = await parseJsonBody<Omit<NewInvoice, 'invoiceNumber'>>(request);
  if (!body) {
    return apiError('Invalid request body', 400);
  }

  // Validate required fields
  if (!body.contractId || !body.buyerId || !body.amount || !body.dueDate) {
    return apiError('Missing required fields: contractId, buyerId, amount, dueDate', 400);
  }

  // Verify contract and buyer exist
  const [contract] = await db
    .select()
    .from(contracts)
    .where(eq(contracts.id, body.contractId))
    .limit(1);

  if (!contract) {
    return apiError('Contract not found', 404);
  }

  const [buyer] = await db
    .select()
    .from(buyers)
    .where(eq(buyers.id, body.buyerId))
    .limit(1);

  if (!buyer) {
    return apiError('Buyer not found', 404);
  }

  try {
    // Generate invoice number
    const invoiceNumber = `INV-${new Date().getFullYear()}-${createId().slice(0, 6).toUpperCase()}`;

    const [newInvoice] = await db
      .insert(invoices)
      .values({
        ...body,
        invoiceNumber,
        createdBy: context.userId,
      })
      .returning();

    const metadata = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'create',
      entityType: 'invoice',
      entityId: newInvoice.id,
      ...metadata,
    });

    return apiSuccess(newInvoice, 201);
  } catch (error) {
    console.error('Error creating invoice:', error);
    return apiError('Failed to create invoice', 500);
  }
}
