/**
 * Real Government Portal Provider
 * 
 * Implementation for actual government portal API integration.
 * This is a stub that can be filled in when real API credentials are available.
 */

import type {
  GovernmentProvider,
  PermitApplication,
  PermitApplicationResponse,
  PermitStatusResponse,
} from './government.interface';

export class RealGovernmentProvider implements GovernmentProvider {
  private apiKey: string;
  private apiUrl: string;
  private providerName: string;

  constructor(apiKey: string, apiUrl: string, providerName = 'GovernmentPortal') {
    this.apiKey = apiKey;
    this.apiUrl = apiUrl;
    this.providerName = providerName;
  }

  getProviderName(): string {
    return this.providerName;
  }

  isMockMode(): boolean {
    return false;
  }

  async applyForExportPermit(application: PermitApplication): Promise<PermitApplicationResponse> {
    const response = await fetch(`${this.apiUrl}/permits/export`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        contract_id: application.contractId,
        commodity: application.commodity,
        quantity: application.quantity,
        unit: application.unit,
        origin: application.origin,
        destination: application.destination,
        exporter_name: application.exporterName,
        exporter_id: application.exporterId,
        documents: application.documents,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(`Government portal error: ${errorData.message || response.statusText}`);
    }

    const data = await response.json();
    return {
      permitId: data.permit_id,
      status: data.status,
      applicationNumber: data.application_number,
      estimatedReviewDays: data.estimated_review_days,
    };
  }

  async checkPermitStatus(permitId: string): Promise<PermitStatusResponse> {
    const response = await fetch(`${this.apiUrl}/permits/${permitId}`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Government portal error: ${response.statusText}`);
    }

    const data = await response.json();
    return {
      permitId: data.permit_id,
      status: data.status,
      applicationDate: new Date(data.application_date),
      reviewDate: data.review_date ? new Date(data.review_date) : undefined,
      expiryDate: data.expiry_date ? new Date(data.expiry_date) : undefined,
      rejectionReason: data.rejection_reason,
      permitNumber: data.permit_number,
      documents: data.documents || [],
    };
  }

  async submitPermitDocuments(
    permitId: string,
    documents: Array<{ type: string; documentId: string; url?: string }>
  ): Promise<void> {
    const response = await fetch(`${this.apiUrl}/permits/${permitId}/documents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({ documents }),
    });

    if (!response.ok) {
      throw new Error(`Government portal error: ${response.statusText}`);
    }
  }
}
