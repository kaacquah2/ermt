import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { batchAdjustments, contracts, producers, tasks, users, warehouseBatches } from '@/lib/db/schema';
import { and, desc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createNotificationsForUsers } from '@/lib/notifications';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

type RunnerResult = {
  underDelivery: { flagged: number; tasksCreated: number; notificationsCreated: number };
  shrinkage: { flagged: number; tasksCreated: number; notificationsCreated: number };
};

async function getUserIdsByRole(role: string): Promise<string[]> {
  const rows = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.role, role as any), eq(users.isActive, true)));
  return rows.map((r) => r.id);
}

async function createTaskIfMissing(opts: {
  title: string;
  description: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  entityType: string;
  entityId: string;
  assigneeUserId?: string;
  assigneeRole?: string;
  createdBy: string;
}): Promise<boolean> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const existing = await db
    .select({ id: tasks.id })
    .from(tasks)
    .where(
      and(
        eq(tasks.title, opts.title),
        eq(tasks.entityType, opts.entityType),
        eq(tasks.entityId, opts.entityId),
        inArray(tasks.status, ['open', 'in_progress', 'blocked'] as any),
        gte(tasks.createdAt, since)
      )
    )
    .limit(1);

  if (existing.length > 0) return false;

  await db.insert(tasks).values({
    title: opts.title,
    description: opts.description,
    priority: opts.priority as any,
    status: 'open' as any,
    assigneeUserId: opts.assigneeUserId,
    assigneeRole: opts.assigneeRole as any,
    entityType: opts.entityType,
    entityId: opts.entityId,
    createdBy: opts.createdBy,
    metadata: { alert: true },
    updatedAt: new Date(),
  });

  return true;
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

async function getDeliveredToWarehouse(contractId: string): Promise<number> {
  // Delivered = sum(batches.netWeight) + sum(adjustments.qtyDelta) for batches under contract.
  const [batchesSum] = await db
    .select({
      total: sql<number>`COALESCE(SUM(CAST(${warehouseBatches.netWeight} AS DECIMAL)), 0)`,
    })
    .from(warehouseBatches)
    .where(eq(warehouseBatches.contractId, contractId));

  const [adjustmentsSum] = await db
    .select({
      total: sql<number>`COALESCE(SUM(CAST(${batchAdjustments.qtyDelta} AS DECIMAL)), 0)`,
    })
    .from(batchAdjustments)
    .innerJoin(warehouseBatches, eq(batchAdjustments.batchId, warehouseBatches.id))
    .where(eq(warehouseBatches.contractId, contractId));

  return Number((batchesSum?.total as any) || 0) + Number((adjustmentsSum?.total as any) || 0);
}

async function runUnderDelivery(createdBy: string): Promise<RunnerResult['underDelivery']> {
  const now = new Date();
  const upcoming = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const thresholdPercent = 0.1; // alert when behind expected by >10%

  const activeContracts = await db
    .select({
      id: contracts.id,
      contractNumber: contracts.contractNumber,
      producerId: contracts.producerId,
      quantity: contracts.quantity,
      unit: contracts.unit,
      shipDate: contracts.shipDate,
      activatedAt: contracts.activatedAt,
      status: contracts.status,
    })
    .from(contracts)
    .where(
      and(
        eq(contracts.status, 'active' as any),
        sql`${contracts.activatedAt} IS NOT NULL`,
        sql`${contracts.shipDate} IS NOT NULL`,
        gte(contracts.shipDate, now),
        lt(contracts.shipDate, upcoming)
      )
    );

  let flagged = 0;
  let tasksCreated = 0;
  let notificationsCreated = 0;

  const opsUsers = await getUserIdsByRole('Operations Manager');
  const wmUsers = await getUserIdsByRole('Warehouse Officer');

  for (const c of activeContracts) {
    const activatedAt = c.activatedAt ? new Date(c.activatedAt as any) : null;
    const shipDate = c.shipDate ? new Date(c.shipDate as any) : null;
    if (!activatedAt || !shipDate) continue;

    const denom = shipDate.getTime() - activatedAt.getTime();
    if (denom <= 0) continue;

    const progress = clamp((now.getTime() - activatedAt.getTime()) / denom, 0, 1);
    const contractQty = Number(c.quantity || 0);
    if (contractQty <= 0) continue;

    const expectedByNow = contractQty * progress;
    const actualDelivered = await getDeliveredToWarehouse(c.id);
    const behindThreshold = expectedByNow * (1 - thresholdPercent);

    if (expectedByNow > 0 && actualDelivered < behindThreshold) {
      flagged++;

      // Producer user
      const [producer] = await db.select({ userId: producers.userId }).from(producers).where(eq(producers.id, c.producerId)).limit(1);
      const producerUserId = producer?.userId || undefined;

      const title = `Under-delivery risk: ${c.contractNumber}`;
      const desc = `Expected by now: ${expectedByNow.toFixed(2)} / ${contractQty.toFixed(2)} ${c.unit} (progress ${(progress * 100).toFixed(
        0
      )}%). Delivered to warehouse: ${actualDelivered.toFixed(2)} ${c.unit}. Ship date: ${shipDate.toLocaleDateString()}.`;

      const createdProducerTask = await createTaskIfMissing({
        title,
        description: desc,
        priority: 'high',
        entityType: 'contract',
        entityId: c.id,
        assigneeUserId: producerUserId,
        createdBy,
      });
      const createdOpsTask = await createTaskIfMissing({
        title,
        description: desc,
        priority: 'high',
        entityType: 'contract',
        entityId: c.id,
        assigneeRole: 'Operations Manager',
        createdBy,
      });

      tasksCreated += Number(createdProducerTask) + Number(createdOpsTask);

      const notifyUserIds = [...new Set([...(producerUserId ? [producerUserId] : []), ...opsUsers, ...wmUsers])];
      if (notifyUserIds.length > 0) {
        await createNotificationsForUsers(notifyUserIds, {
          type: 'warning',
          title,
          message: desc,
          link: `/contracts/${c.id}`,
          linkLabel: 'View contract',
          entityType: 'contract',
          entityId: c.id,
          metadata: { expectedByNow, contractQty, actualDelivered, unit: c.unit, progress, thresholdPercent },
        });
        notificationsCreated += notifyUserIds.length;
      }
    }
  }

  return { flagged, tasksCreated, notificationsCreated };
}

async function runShrinkage(createdBy: string): Promise<RunnerResult['shrinkage']> {
  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const rows = await db
    .select({
      adjustmentId: batchAdjustments.id,
      batchId: batchAdjustments.batchId,
      qtyDelta: batchAdjustments.qtyDelta,
      type: batchAdjustments.type,
      createdAt: batchAdjustments.createdAt,
      batchNumber: warehouseBatches.batchNumber,
      batchNetWeight: warehouseBatches.netWeight,
      unit: warehouseBatches.unit,
      contractId: warehouseBatches.contractId,
      warehouseId: warehouseBatches.warehouseId,
    })
    .from(batchAdjustments)
    .innerJoin(warehouseBatches, eq(batchAdjustments.batchId, warehouseBatches.id))
    .where(and(eq(batchAdjustments.type, 'shrinkage' as any), gte(batchAdjustments.createdAt, since)))
    .orderBy(desc(batchAdjustments.createdAt));

  let flagged = 0;
  let tasksCreated = 0;
  let notificationsCreated = 0;

  const wmUsers = await getUserIdsByRole('Warehouse Officer');
  const opsUsers = await getUserIdsByRole('Operations Manager');
  const notifyUserIds = [...new Set([...wmUsers, ...opsUsers])];

  for (const r of rows) {
    const delta = Number(r.qtyDelta || 0);
    const batchWeight = Number(r.batchNetWeight || 0);
    const abs = Math.abs(delta);
    const pct = batchWeight > 0 ? abs / batchWeight : 0;

    // Threshold: >2% or >100kg
    if (delta < 0 && (pct > 0.02 || abs > 100)) {
      flagged++;

      const title = `Shrinkage alert: ${r.batchNumber}`;
      const desc = `Shrinkage of ${abs.toFixed(2)} ${r.unit} (${(pct * 100).toFixed(1)}%) recorded. Review weighbridge/batch reconciliation.`;

      const created = await createTaskIfMissing({
        title,
        description: desc,
        priority: 'high',
        entityType: 'warehouse_batch',
        entityId: r.batchId,
        assigneeRole: 'Warehouse Officer',
        createdBy,
      });
      tasksCreated += Number(created);

      if (notifyUserIds.length > 0) {
        await createNotificationsForUsers(notifyUserIds, {
          type: 'error',
          title,
          message: desc,
          link: `/warehouse/batches`,
          linkLabel: 'Open batches',
          entityType: 'warehouse_batch',
          entityId: r.batchId,
          metadata: { qtyDelta: delta, pct },
        });
        notificationsCreated += notifyUserIds.length;
      }
    }
  }

  return { flagged, tasksCreated, notificationsCreated };
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'run-alerts')) {
    return apiError('Forbidden', 403);
  }

  try {
    const underDelivery = await runUnderDelivery(context.userId);
    const shrinkage = await runShrinkage(context.userId);

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'ALERT_RUNNER_EXECUTED',
      entityType: 'system',
      entityId: 'alerts',
      metadata: { underDelivery, shrinkage },
      ...reqMeta,
    });

    const result: RunnerResult = { underDelivery, shrinkage };
    return apiSuccess(result);
  } catch (error) {
    console.error('Error running alerts:', error);
    return apiError('Failed to run alerts', 500);
  }
}

