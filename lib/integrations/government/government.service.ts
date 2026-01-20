/**
 * Government Portal Service
 * 
 * Service layer that switches between mock and real providers
 * based on environment configuration. This is the ONLY file
 * that business logic should import.
 */

import type { GovernmentProvider } from './government.interface';
import { MockGovernmentProvider } from './government.mock';
import { RealGovernmentProvider } from './government.provider';

// Singleton instance
let governmentProvider: GovernmentProvider | null = null;

/**
 * Get the configured government portal provider
 * 
 * This function implements the provider adapter pattern:
 * - If API key is configured → use RealGovernmentProvider
 * - Otherwise → use MockGovernmentProvider
 */
function getGovernmentProvider(): GovernmentProvider {
  if (governmentProvider) {
    return governmentProvider;
  }

  const apiKey = process.env.GOVERNMENT_PORTAL_API_KEY;
  const apiUrl = process.env.GOVERNMENT_PORTAL_URL || 'https://api.gov.example.com';
  const integrationMode = process.env.INTEGRATION_MODE || 'auto';

  // Force mock mode if INTEGRATION_MODE=MOCK or no credentials
  if (integrationMode === 'MOCK' || !apiKey) {
    governmentProvider = new MockGovernmentProvider();
    console.log('[Government Service] Using MockGovernmentProvider (sandbox mode)');
  } else {
    governmentProvider = new RealGovernmentProvider(apiKey, apiUrl);
    console.log('[Government Service] Using RealGovernmentProvider (production mode)');
  }

  return governmentProvider;
}

/**
 * Apply for an export permit
 */
export async function applyForExportPermit(application: {
  contractId: string;
  commodity: string;
  quantity: number;
  unit: string;
  origin: string;
  destination: string;
  exporterName: string;
  exporterId: string;
  documents: Array<{ type: string; documentId: string; url?: string }>;
}) {
  const provider = getGovernmentProvider();
  return provider.applyForExportPermit(application);
}

/**
 * Check permit status
 */
export async function checkPermitStatus(permitId: string) {
  const provider = getGovernmentProvider();
  return provider.checkPermitStatus(permitId);
}

/**
 * Submit additional documents for a permit
 */
export async function submitPermitDocuments(
  permitId: string,
  documents: Array<{ type: string; documentId: string; url?: string }>
) {
  const provider = getGovernmentProvider();
  return provider.submitPermitDocuments(permitId, documents);
}

/**
 * Get current provider information (for UI display)
 */
export function getGovernmentProviderInfo() {
  const provider = getGovernmentProvider();
  return {
    name: provider.getProviderName(),
    isMockMode: provider.isMockMode(),
    mode: provider.isMockMode() ? 'Sandbox' : 'Production',
  };
}

/**
 * Handle permit status webhook
 */
export async function handlePermitWebhook(payload: any): Promise<void> {
  console.log('[Government Service] Webhook received:', payload);
  // Implementation would update database with new permit status
}
