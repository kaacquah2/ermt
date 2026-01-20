import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents, contracts } from '@/lib/db/schema';
import { sql, eq } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { checkPermitStatus } from '@/lib/integrations/government/government.service';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  // Permit regulator views are handled by Compliance (plus Super Admin).
  if (
    context.userRole !== 'Compliance Officer' &&
    context.userRole !== 'Compliance Manager' &&
    context.userRole !== 'Super Admin'
  ) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get all export permit documents
    const permitDocuments = await db
      .select({
        documentId: documents.id,
        contractId: documents.contractId,
        contractNumber: contracts.contractNumber,
        commodity: contracts.commodity,
        quantity: contracts.quantity,
        unit: contracts.unit,
        destination: contracts.destination,
        origin: contracts.origin,
        totalValue: contracts.totalValue,
        metadata: documents.metadata,
      })
      .from(documents)
      .leftJoin(contracts, eq(documents.contractId, contracts.id))
      .where(eq(documents.type, 'export-permit'));

    // Fetch government portal status for each permit
    const permitsWithStatus = await Promise.all(
      permitDocuments.map(async (doc) => {
        const metadata = doc.metadata as Record<string, any> | null | undefined;
        const permitId = metadata?.permitId || metadata?.governmentPermitId;
        
        if (permitId) {
          try {
            const govStatus = await checkPermitStatus(permitId as string);
            return {
              permitId,
              applicationNumber: metadata?.applicationNumber || `APP-${doc.documentId.slice(0, 8)}`,
              contractId: doc.contractId,
              contractNumber: doc.contractNumber,
              commodity: doc.commodity,
              quantity: Number(doc.quantity || 0),
              unit: doc.unit,
              origin: doc.origin || 'Ghana',
              destination: doc.destination,
              exporterName: metadata?.exporterName || 'Unknown',
              status: govStatus.status,
              applicationDate: govStatus.applicationDate.toISOString(),
              reviewDate: govStatus.reviewDate?.toISOString(),
              expiryDate: govStatus.expiryDate?.toISOString(),
              permitNumber: govStatus.permitNumber,
              rejectionReason: govStatus.rejectionReason,
              documents: govStatus.documents || [],
            };
          } catch (error) {
            console.error('Error fetching government permit status:', error);
            // Return basic info if government portal fails
            return {
              permitId: permitId,
              applicationNumber: metadata?.applicationNumber || `APP-${doc.documentId.slice(0, 8)}`,
              contractId: doc.contractId,
              contractNumber: doc.contractNumber,
              commodity: doc.commodity,
              quantity: Number(doc.quantity || 0),
              unit: doc.unit,
              origin: doc.origin || 'Ghana',
              destination: doc.destination,
              exporterName: metadata?.exporterName || 'Unknown',
              status: 'unknown',
              applicationDate: new Date().toISOString(),
              documents: [],
            };
          }
        }

        // If no government permit ID, return basic document info
        const docMetadata = doc.metadata as Record<string, any> | null | undefined;
        return {
          permitId: doc.documentId,
          applicationNumber: docMetadata?.applicationNumber || `APP-${doc.documentId.slice(0, 8)}`,
          contractId: doc.contractId,
          contractNumber: doc.contractNumber,
          commodity: doc.commodity,
          quantity: Number(doc.quantity || 0),
          unit: doc.unit,
          origin: doc.origin || 'Ghana',
          destination: doc.destination,
          exporterName: docMetadata?.exporterName || 'Unknown',
          status: 'pending',
          applicationDate: new Date().toISOString(),
          documents: [],
        };
      })
    );

    // Sort by application date (newest first)
    permitsWithStatus.sort((a, b) => 
      new Date(b.applicationDate).getTime() - new Date(a.applicationDate).getTime()
    );

    return apiSuccess({
      permits: permitsWithStatus,
      summary: {
        total: permitsWithStatus.length,
        pending: permitsWithStatus.filter(p => p.status === 'pending' || p.status === 'under-review').length,
        approved: permitsWithStatus.filter(p => p.status === 'approved').length,
        rejected: permitsWithStatus.filter(p => p.status === 'rejected').length,
      },
    });
  } catch (error) {
    console.error('Error fetching regulator permits:', error);
    return apiError('Failed to fetch permits', 500);
  }
}
