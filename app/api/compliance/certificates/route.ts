import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { documents, contracts, producers } from '@/lib/db/schema';
import { sql, eq, and, or, inArray } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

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
    const type = searchParams.get('type');

    // Get certificate documents (quality, safety, origin, etc.)
    const certificateTypes = [
      'certificate-of-origin',
      'quality-certificate',
      'safety-certificate',
    ] as const;

    const conditions = [inArray(documents.type, certificateTypes as any)];
    
    if (status) {
      conditions.push(eq(documents.status, status));
    }

    if (type) {
      conditions.push(eq(documents.type, type as any));
    }

    const certificates = await db
      .select({
        documentId: documents.id,
        documentNumber: documents.number,
        documentTitle: documents.title,
        documentType: documents.type,
        contractId: documents.contractId,
        contractNumber: contracts.contractNumber,
        commodity: contracts.commodity,
        producerId: contracts.producerId,
        producerName: producers.name,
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
      .leftJoin(producers, eq(contracts.producerId, producers.id))
      .where(and(...conditions))
      .orderBy(documents.createdAt);

    // Group by type and calculate statistics
    const certificatesByType = certificates.reduce((acc, cert) => {
      const type = cert.documentType as string;
      if (!acc[type]) {
        acc[type] = {
          type,
          total: 0,
          pending: 0,
          verified: 0,
          rejected: 0,
          expired: 0,
        };
      }
      acc[type].total++;
      if (cert.status === 'verified') acc[type].verified++;
      else if (cert.status === 'rejected') acc[type].rejected++;
      else if (cert.status === 'draft' || cert.status === 'pending') acc[type].pending++;
      
      if (cert.expiryDate && cert.expiryDate instanceof Date && new Date(cert.expiryDate) < new Date()) {
        acc[type].expired++;
      } else if (cert.expiryDate && typeof cert.expiryDate === 'string' && new Date(cert.expiryDate) < new Date()) {
        acc[type].expired++;
      }
      return acc;
    }, {} as Record<string, any>);

    return apiSuccess({
      certificates,
      summary: {
        total: certificates.length,
        pending: certificates.filter(c => c.status === 'draft' || c.status === 'pending').length,
        verified: certificates.filter(c => c.status === 'verified').length,
        rejected: certificates.filter(c => c.status === 'rejected').length,
        expired: certificates.filter(c => {
          if (!c.expiryDate) return false;
          if (c.expiryDate instanceof Date) return c.expiryDate < new Date();
          if (typeof c.expiryDate === 'string') return new Date(c.expiryDate) < new Date();
          return false;
        }).length,
        byType: certificatesByType,
      },
    });
  } catch (error) {
    console.error('Error fetching certificates:', error);
    return apiError('Failed to fetch certificates', 500);
  }
}
