import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { auditLogs, contractApprovals, contracts, documents, invoices, reminders, shipments, tasks } from '@/lib/db/schema';
import { and, desc, eq, gte, inArray, isNull, lt, or } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

function getApprovalDepartmentsForRole(role: string): string[] {
  // Contract approvals use: operations | finance | compliance
  if (role === 'Super Admin') return ['operations', 'finance', 'compliance'];
  if (role === 'Operations Manager' || role === 'Operations Officer') return ['operations'];
  if (role === 'Finance Manager' || role === 'Finance Officer') return ['finance'];
  if (role === 'Compliance Manager' || role === 'Compliance Officer') return ['compliance'];
  return [];
}

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-dashboard')) {
    return apiError('Forbidden', 403);
  }

  try {
    const now = new Date();
    const startOfDay = new Date(now);
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date(now);
    endOfDay.setHours(23, 59, 59, 999);

    // Daily task queue: assigned-to-user OR role-queue
    const openTaskItems = await db
      .select()
      .from(tasks)
      .where(
        and(
          inArray(tasks.status, ['open', 'in_progress', 'blocked'] as any),
          or(
            eq(tasks.assigneeUserId, context.userId),
            and(isNull(tasks.assigneeUserId), eq(tasks.assigneeRole, context.userRole as any))
          )
        )
      )
      .orderBy(desc(tasks.priority), desc(tasks.updatedAt));

    const overdueTasks = openTaskItems.filter((t) => t.dueAt && new Date(t.dueAt) < now);
    const dueTodayTasks = openTaskItems.filter(
      (t) => t.dueAt && new Date(t.dueAt) >= startOfDay && new Date(t.dueAt) <= endOfDay
    );

    // Pending approvals (department-based)
    const approvalDepartments = getApprovalDepartmentsForRole(context.userRole);
    const pendingApprovals =
      approvalDepartments.length === 0
        ? []
        : await db
            .select({
              approvalId: contractApprovals.id,
              contractId: contracts.id,
              contractNumber: contracts.contractNumber,
              department: contractApprovals.department,
              status: contractApprovals.status,
              createdAt: contractApprovals.createdAt,
              totalValue: contracts.totalValue,
              commodity: contracts.commodity,
              destination: contracts.destination,
            })
            .from(contractApprovals)
            .innerJoin(contracts, eq(contractApprovals.contractId, contracts.id))
            .where(
              and(
                eq(contractApprovals.status, 'pending'),
                inArray(contractApprovals.department, approvalDepartments as any)
              )
            )
            .orderBy(desc(contractApprovals.createdAt));

    // Alerts
    const delayedShipments = await db
      .select({
        id: shipments.id,
        shipmentNumber: shipments.shipmentNumber,
        status: shipments.status,
        destination: shipments.destination,
        updatedAt: shipments.updatedAt,
      })
      .from(shipments)
      .where(eq(shipments.status, 'delayed'))
      .orderBy(desc(shipments.updatedAt));

    const overdueInvoices = await db
      .select({
        id: invoices.id,
        invoiceNumber: invoices.invoiceNumber,
        status: invoices.status,
        dueDate: invoices.dueDate,
        amount: invoices.amount,
        currency: invoices.currency,
      })
      .from(invoices)
      .where(
        and(
          lt(invoices.dueDate, now),
          inArray(invoices.status, ['sent', 'partially-paid', 'pending', 'overdue'] as any)
        )
      )
      .orderBy(desc(invoices.dueDate));

    const dueReminders = await db
      .select()
      .from(reminders)
      .where(
        and(
          eq(reminders.userId, context.userId),
          eq(reminders.isCompleted, false),
          lt(reminders.dueDate, endOfDay)
        )
      )
      .orderBy(desc(reminders.dueDate));

    // Compliance-specific alerts: docs awaiting verification
    const docsNeedingVerification =
      context.userRole === 'Compliance Officer' || context.userRole === 'Compliance Manager'
        ? await db
            .select({
              id: documents.id,
              type: documents.type,
              title: documents.title,
              status: documents.status,
              createdAt: documents.createdAt,
              contractId: documents.contractId,
              shipmentId: documents.shipmentId,
            })
            .from(documents)
            .where(inArray(documents.status, ['draft', 'pending'] as any))
            .orderBy(desc(documents.createdAt))
        : [];

    // Activity log (role-scoped)
    const activity =
      hasPermission(context.userRole, 'view-audit-logs')
        ? await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(25)
        : await db
            .select()
            .from(auditLogs)
            .where(eq(auditLogs.userId, context.userId))
            .orderBy(desc(auditLogs.createdAt))
            .limit(25);

    // Minimal KPI pack (role-aware, expandable)
    const kpis = {
      tasksOpen: openTaskItems.length,
      tasksOverdue: overdueTasks.length,
      approvalsPending: pendingApprovals.length,
      shipmentsDelayed: delayedShipments.length,
      invoicesOverdue: overdueInvoices.length,
      remindersDue: dueReminders.length,
      docsNeedVerification: docsNeedingVerification.length,
    };

    return apiSuccess({
      date: now.toISOString(),
      taskQueue: {
        open: openTaskItems,
        counts: {
          open: openTaskItems.length,
          overdue: overdueTasks.length,
          dueToday: dueTodayTasks.length,
        },
      },
      approvals: {
        pending: pendingApprovals,
        counts: {
          pending: pendingApprovals.length,
        },
      },
      alerts: {
        shipmentsDelayed: delayedShipments,
        invoicesOverdue: overdueInvoices,
        remindersDue: dueReminders,
        docsNeedVerification: docsNeedingVerification,
      },
      kpis,
      activity,
    });
  } catch (error) {
    console.error('Error building today workspace:', error);
    return apiError('Failed to load today workspace', 500);
  }
}

