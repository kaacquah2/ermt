/**
 * Government Portal Provider Interface
 * 
 * Defines the contract that all government portal providers must implement.
 * This abstraction allows switching between mock and real providers
 * without changing business logic.
 */

export type PermitStatus = 'pending' | 'under-review' | 'approved' | 'rejected' | 'expired';

export interface PermitApplication {
  contractId: string;
  commodity: string;
  quantity: number;
  unit: string;
  origin: string;
  destination: string;
  exporterName: string;
  exporterId: string;
  documents: Array<{
    type: string;
    documentId: string;
    url?: string;
  }>;
}

export interface PermitStatusResponse {
  permitId: string;
  status: PermitStatus;
  applicationDate: Date;
  reviewDate?: Date;
  expiryDate?: Date;
  rejectionReason?: string;
  permitNumber?: string;
  documents: Array<{
    type: string;
    status: 'required' | 'submitted' | 'verified' | 'rejected';
    notes?: string;
  }>;
}

export interface PermitApplicationResponse {
  permitId: string;
  status: string;
  applicationNumber: string;
  estimatedReviewDays: number;
}

/**
 * Government Portal Provider Interface
 * 
 * All government portal providers (mock or real) must implement this interface.
 */
export interface GovernmentProvider {
  /**
   * Apply for an export permit
   */
  applyForExportPermit(application: PermitApplication): Promise<PermitApplicationResponse>;

  /**
   * Check permit status
   */
  checkPermitStatus(permitId: string): Promise<PermitStatusResponse>;

  /**
   * Submit additional documents for a permit
   */
  submitPermitDocuments(
    permitId: string,
    documents: Array<{ type: string; documentId: string; url?: string }>
  ): Promise<void>;

  /**
   * Get provider name (for logging/display)
   */
  getProviderName(): string;

  /**
   * Check if provider is in mock/sandbox mode
   */
  isMockMode(): boolean;
}
