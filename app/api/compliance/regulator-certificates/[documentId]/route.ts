import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { createAuditLog } from '@/lib/audit';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ documentId: string }> }
) {
  const { documentId } = await params;
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Certificate approvals are handled by Compliance (plus Super Admin).
  if (
    context.userRole !== 'Compliance Officer' &&
    context.userRole !== 'Compliance Manager' &&
    context.userRole !== 'Super Admin'
  ) {
    return apiError('Forbidden: Only Compliance can approve certificates', 403);
  }

  try {
    const body = await request.json();
    const { action, comments } = body;

    if (!action || (action !== 'approve' && action !== 'reject')) {
      return apiError('Invalid action. Must be "approve" or "reject"', 400);
    }

    if (action === 'reject' && !comments?.trim()) {
      return apiError('Rejection reason is required', 400);
    }

    // Get the certificate document
    const [certificate] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, documentId))
      .limit(1);

    if (!certificate) {
      return apiError('Certificate not found', 404);
    }

    // Check if it's a certificate type
    const certificateTypes = [
      'certificate-of-origin',
      'quality-certificate',
      'safety-certificate',
    ];

    if (!certificateTypes.includes(certificate.type)) {
      return apiError('Document is not a certificate type', 400);
    }

    // Update certificate status
    const updateData: any = {
      verifiedBy: context.userId,
      verifiedAt: new Date(),
      updatedAt: new Date(),
    };

    if (action === 'approve') {
      updateData.status = 'verified';
    } else if (action === 'reject') {
      updateData.status = 'rejected';
    }

    if (comments) {
      updateData.metadata = {
        ...(certificate.metadata || {}),
        regulatorComments: comments,
        regulatorApprovedAt: new Date().toISOString(),
        regulatorId: context.userId,
      };
    }

    const [updated] = await db
      .update(documents)
      .set(updateData)
      .where(eq(documents.id, documentId))
      .returning();

    if (!updated) {
      return apiError('Failed to update certificate', 500);
    }

    // Create audit log
    await createAuditLog({
      userId: context.userId,
      action: action === 'approve' ? 'certificate_approved' : 'certificate_rejected',
      entityType: 'document',
      entityId: documentId,
      metadata: {
        certificateType: certificate.type,
        contractId: certificate.contractId,
        comments,
        regulatorRole: context.userRole,
      },
    });

    return apiSuccess({
      certificate: updated,
      message: `Certificate ${action === 'approve' ? 'approved' : 'rejected'} successfully`,
    });
  } catch (error) {
    console.error('Error processing certificate approval:', error);
    return apiError('Failed to process certificate approval', 500);
  }
}
