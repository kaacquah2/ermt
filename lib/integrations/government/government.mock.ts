/**
 * Mock Government Portal Provider
 * 
 * Provides realistic mock responses for development and testing
 * without requiring real API keys. Simulates government permit workflow.
 */

import type {
  GovernmentProvider,
  PermitApplication,
  PermitApplicationResponse,
  PermitStatusResponse,
} from './government.interface';

export class MockGovernmentProvider implements GovernmentProvider {
  private providerName = 'MockGovernmentPortal';
  // In-memory store for mock permits (for demo purposes)
  private permits: Map<string, PermitStatusResponse> = new Map();

  getProviderName(): string {
    return this.providerName;
  }

  isMockMode(): boolean {
    return true;
  }

  async applyForExportPermit(application: PermitApplication): Promise<PermitApplicationResponse> {
    console.log(`[${this.providerName}] Mock: Applying for export permit - ${application.commodity}`);
    
    const permitId = `GH-PERMIT-${Date.now()}`;
    const applicationNumber = `APP-${Date.now().toString().slice(-8)}`;
    
    // Store permit with initial status
    const permitStatus: PermitStatusResponse = {
      permitId,
      status: 'pending',
      applicationDate: new Date(),
      documents: application.documents.map(doc => ({
        type: doc.type,
        status: 'submitted' as const,
      })),
    };
    
    this.permits.set(permitId, permitStatus);

    return {
      permitId,
      status: 'pending',
      applicationNumber,
      estimatedReviewDays: 14, // Typical government review period
    };
  }

  async checkPermitStatus(permitId: string): Promise<PermitStatusResponse> {
    console.log(`[${this.providerName}] Mock: Checking permit status ${permitId}`);
    
    const permit = this.permits.get(permitId);
    
    if (!permit) {
      // Simulate finding permit in system (for demo)
      return {
        permitId,
        status: 'under-review',
        applicationDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        reviewDate: new Date(),
        documents: [
          {
            type: 'export-permit',
            status: 'submitted',
          },
          {
            type: 'certificate-of-origin',
            status: 'verified',
          },
        ],
      };
    }

    // Simulate status progression over time
    const daysSinceApplication = Math.floor(
      (Date.now() - permit.applicationDate.getTime()) / (24 * 60 * 60 * 1000)
    );

    if (daysSinceApplication < 3) {
      permit.status = 'pending';
    } else if (daysSinceApplication < 10) {
      permit.status = 'under-review';
      permit.reviewDate = new Date();
    } else {
      // After 10 days, randomly approve or reject for demo
      permit.status = Math.random() > 0.2 ? 'approved' : 'rejected';
      permit.reviewDate = new Date();
      
      if (permit.status === 'approved') {
        permit.permitNumber = `GH-EXP-${Date.now().toString().slice(-6)}`;
        permit.expiryDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000); // 1 year
      } else {
        permit.rejectionReason = 'Incomplete documentation or compliance issues';
      }
    }

    this.permits.set(permitId, permit);
    return permit;
  }

  async submitPermitDocuments(
    permitId: string,
    documents: Array<{ type: string; documentId: string; url?: string }>
  ): Promise<void> {
    console.log(`[${this.providerName}] Mock: Submitting documents for permit ${permitId}`);
    
    const permit = this.permits.get(permitId);
    if (permit) {
      // Update document status
      documents.forEach(doc => {
        const existingDoc = permit.documents.find(d => d.type === doc.type);
        if (existingDoc) {
          existingDoc.status = 'submitted';
        } else {
          permit.documents.push({
            type: doc.type,
            status: 'submitted',
          });
        }
      });
      
      this.permits.set(permitId, permit);
    }
  }
}
