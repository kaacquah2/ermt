/**
 * Shipping Service
 * 
 * Service layer that switches between mock and real providers
 * based on environment configuration. This is the ONLY file
 * that business logic should import.
 */

import type { ShippingProvider } from './shipping.interface';
import { MockShippingProvider } from './shipping.mock';
import { RealShippingProvider } from './shipping.provider';

// Singleton instance
let shippingProvider: ShippingProvider | null = null;

/**
 * Get the configured shipping provider
 * 
 * This function implements the provider adapter pattern:
 * - If API key is configured → use RealShippingProvider
 * - Otherwise → use MockShippingProvider
 * 
 * This allows the system to work without real API keys while
 * maintaining production-ready architecture.
 */
function getShippingProvider(): ShippingProvider {
  if (shippingProvider) {
    return shippingProvider;
  }

  const apiKey = process.env.SHIPPING_API_KEY;
  const apiUrl = process.env.SHIPPING_API_URL || 'https://api.shipping.example.com';
  const integrationMode = process.env.INTEGRATION_MODE || 'auto';

  // Force mock mode if INTEGRATION_MODE=MOCK
  if (integrationMode === 'MOCK' || !apiKey) {
    shippingProvider = new MockShippingProvider();
    console.log('[Shipping Service] Using MockShippingProvider (sandbox mode)');
  } else {
    shippingProvider = new RealShippingProvider(apiKey, apiUrl);
    console.log('[Shipping Service] Using RealShippingProvider (production mode)');
  }

  return shippingProvider;
}

/**
 * Get shipping rates
 */
export async function getShippingRates(
  origin: string,
  destination: string,
  weight: number,
  value: number
) {
  const provider = getShippingProvider();
  return provider.getRates(origin, destination, weight, value);
}

/**
 * Create a shipment
 */
export async function createShipment(request: {
  origin: string;
  destination: string;
  weight: number;
  dimensions?: { length: number; width: number; height: number };
  commodity: string;
  value: number;
  currency: string;
}) {
  const provider = getShippingProvider();
  return provider.createShipment(request);
}

/**
 * Track a shipment
 */
export async function getTrackingInfo(trackingNumber: string) {
  const provider = getShippingProvider();
  return provider.trackShipment(trackingNumber);
}

/**
 * Get current provider information (for UI display)
 */
export function getShippingProviderInfo() {
  const provider = getShippingProvider();
  return {
    name: provider.getProviderName(),
    isMockMode: provider.isMockMode(),
    mode: provider.isMockMode() ? 'Sandbox' : 'Production',
  };
}

/**
 * Handle shipping webhook
 */
export async function handleShippingWebhook(payload: any): Promise<void> {
  console.log('[Shipping Service] Webhook received:', payload);
  // Implementation would update database with new status
}
