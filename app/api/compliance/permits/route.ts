import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents, contracts, users } from '@/lib/db/schema';
import { eq, and } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { createDualControlRequest } from '@/lib/dual-control';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-documents') || 
      !hasPermission(context.userRole, 'verify-document')) {
    return apiError('Forbidden', 403);
  }

  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    // Get export permit documents
    const conditions = [eq(documents.type, 'export-permit')];
    
    if (status) {
      conditions.push(eq(documents.status, status));
    }

    const permits = await db
      .select({
        documentId: documents.id,
        documentNumber: documents.number,
        documentTitle: documents.title,
        contractId: documents.contractId,
        contractNumber: contracts.contractNumber,
        commodity: contracts.commodity,
        quantity: contracts.quantity,
        unit: contracts.unit,
        destination: contracts.destination,
        totalValue: contracts.totalValue,
        issueDate: documents.issueDate,
        expiryDate: documents.expiryDate,
        status: documents.status,
        issuedBy: documents.issuedBy,
        uploadedBy: documents.uploadedBy,
        verifiedBy: documents.verifiedBy,
        verifiedAt: documents.verifiedAt,
        createdAt: documents.createdAt,
        metadata: documents.metadata,
      })
      .from(documents)
      .leftJoin(contracts, eq(documents.contractId, contracts.id))
      .where(and(...conditions))
      .orderBy(documents.createdAt);

    // Get permit status from government portal if available
    const permitsWithStatus = await Promise.all(
      permits.map(async (permit) => {
        // Check if permit has government portal reference
        const metadata = permit.metadata as Record<string, any> | null | undefined;
        const permitId = metadata?.permitId || metadata?.governmentPermitId;
        
        if (permitId) {
          try {
            const govResponse = await fetch(
              `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/api/integrations/government/permits/${permitId}`,
              {
                headers: {
                  'Authorization': `Bearer ${request.headers.get('authorization') || ''}`,
                },
              }
            );
            
            if (govResponse.ok) {
              const govStatus = await govResponse.json();
              return {
                ...permit,
                governmentStatus: govStatus.status,
                governmentPermitNumber: govStatus.permitNumber,
                applicationDate: govStatus.applicationDate,
                reviewDate: govStatus.reviewDate,
                expiryDate: govStatus.expiryDate || permit.expiryDate,
                rejectionReason: govStatus.rejectionReason,
              };
            }
          } catch (error) {
            console.error('Error fetching government permit status:', error);
          }
        }

        return permit;
      })
    );

    return apiSuccess({
      permits: permitsWithStatus,
      summary: {
        total: permitsWithStatus.length,
        pending: permitsWithStatus.filter(p => p.status === 'draft' || p.status === 'pending').length,
        verified: permitsWithStatus.filter(p => p.status === 'verified').length,
        rejected: permitsWithStatus.filter(p => p.status === 'rejected').length,
      },
    });
  } catch (error) {
    console.error('Error fetching export permits:', error);
    return apiError('Failed to fetch export permits', 500);
  }
}

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'verify-document')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await request.json();
    const { permitId, action, comments, permitNumber, approverId: requestedApproverId } = body;

    if (!permitId || !action) {
      return apiError('Missing required fields: permitId, action', 400);
    }

    const [permitDoc] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, permitId))
      .limit(1);

    if (!permitDoc) return apiError('Permit not found', 404);

    // Reject can be done immediately by verifier
    if (action === 'reject') {
      const [updated] = await db
        .update(documents)
        .set({
          status: 'rejected',
          verifiedBy: null,
          verifiedAt: null,
          updatedAt: new Date(),
          metadata: {
            ...((permitDoc.metadata as any) || {}),
            verificationComments: comments,
            rejectedBy: context.userId,
            rejectedAt: new Date().toISOString(),
          },
        })
        .where(eq(documents.id, permitId))
        .returning();

      return apiSuccess(updated);
    }

    if (action !== 'approve') {
      return apiError('Invalid action. Use approve or reject.', 400);
    }

    // Approve requires dual control (four-eyes principle)
    let approverId = requestedApproverId as string | undefined;
    if (!approverId) {
      const [defaultApprover] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.isActive, true), eq(users.role, 'Compliance Manager' as any)))
        .limit(1);

      if (defaultApprover?.id) approverId = defaultApprover.id;
    }
    if (!approverId) {
      const [fallbackApprover] = await db
        .select({ id: users.id })
        .from(users)
        .where(and(eq(users.isActive, true), eq(users.role, 'Super Admin' as any)))
        .limit(1);
      if (fallbackApprover?.id) approverId = fallbackApprover.id;
    }

    if (!approverId) {
      return apiError(
        'No approver available. Provide approverId or create an active Compliance Manager / Super Admin.',
        400
      );
    }

    if (approverId === context.userId) {
      return apiError('Initiator and approver must be different users', 400);
    }

    const requestRecord = await createDualControlRequest(
      'approve_permit',
      context.userId,
      approverId,
      permitId,
      'document',
      {
        permitId,
        permitNumber,
        comments,
        documentType: permitDoc.type,
        contractId: permitDoc.contractId,
        shipmentId: permitDoc.shipmentId,
        governmentPermitId: (permitDoc.metadata as any)?.permitId || (permitDoc.metadata as any)?.governmentPermitId,
      }
    );

    const reqMeta = getRequestMetadata(request);
    await createAuditLog({
      userId: context.userId,
      action: 'PERMIT_APPROVAL_REQUESTED',
      entityType: 'document',
      entityId: permitId,
      metadata: {
        dualControlRequestId: requestRecord.id,
        approverId,
        permitNumber,
      },
      ...reqMeta,
    });

    return apiSuccess(
      {
        message: 'Permit approval requested. Awaiting dual-control approval.',
        requestId: requestRecord.id,
        approverId,
      },
      202
    );
  } catch (error) {
    console.error('Error processing permit approval:', error);
    return apiError('Failed to process permit approval', 500);
  }
}
