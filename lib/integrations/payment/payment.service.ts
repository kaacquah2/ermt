/**
 * Payment Service
 * 
 * Service layer that switches between mock and real providers
 * based on environment configuration. This is the ONLY file
 * that business logic should import.
 */

import type { PaymentProvider } from './payment.interface';
import { MockPaymentProvider } from './payment.mock';
import { RealPaymentProvider } from './payment.provider';

// Singleton instance
let paymentProvider: PaymentProvider | null = null;

/**
 * Get the configured payment provider
 * 
 * This function implements the provider adapter pattern:
 * - If API keys are configured → use RealPaymentProvider
 * - Otherwise → use MockPaymentProvider
 */
function getPaymentProvider(): PaymentProvider {
  if (paymentProvider) {
    return paymentProvider;
  }

  const apiKey = process.env.PAYMENT_GATEWAY_API_KEY;
  const apiSecret = process.env.PAYMENT_GATEWAY_SECRET;
  const apiUrl = process.env.PAYMENT_GATEWAY_URL || 'https://api.payment.example.com';
  const integrationMode = process.env.INTEGRATION_MODE || 'auto';

  // Force mock mode if INTEGRATION_MODE=MOCK or no credentials
  if (integrationMode === 'MOCK' || !apiKey || !apiSecret) {
    paymentProvider = new MockPaymentProvider();
    console.log('[Payment Service] Using MockPaymentProvider (sandbox mode)');
  } else {
    paymentProvider = new RealPaymentProvider(apiKey, apiSecret, apiUrl);
    console.log('[Payment Service] Using RealPaymentProvider (production mode)');
  }

  return paymentProvider;
}

/**
 * Process a payment (initiate escrow)
 */
export async function processPayment(request: {
  amount: number;
  currency: string;
  invoiceId: string;
  buyerId: string;
  paymentMethod: 'bank-transfer' | 'credit-card' | 'wire-transfer';
  metadata?: Record<string, any>;
}) {
  const provider = getPaymentProvider();
  return provider.processPayment(request);
}

/**
 * Verify a payment transaction
 */
export async function verifyPayment(transactionId: string) {
  const provider = getPaymentProvider();
  return provider.verifyPayment(transactionId);
}

/**
 * Release payment from escrow
 */
export async function releasePayment(transactionId: string, reason?: string) {
  const provider = getPaymentProvider();
  return provider.releasePayment(transactionId, reason);
}

/**
 * Process a refund
 */
export async function processRefund(request: {
  transactionId: string;
  amount?: number;
  reason?: string;
}) {
  const provider = getPaymentProvider();
  return provider.processRefund(request);
}

/**
 * Get current provider information (for UI display)
 */
export function getPaymentProviderInfo() {
  const provider = getPaymentProvider();
  return {
    name: provider.getProviderName(),
    isMockMode: provider.isMockMode(),
    mode: provider.isMockMode() ? 'Sandbox' : 'Production',
  };
}

/**
 * Handle payment webhook
 */
export async function handlePaymentWebhook(payload: any, signature: string): Promise<void> {
  console.log('[Payment Service] Webhook received:', payload);
  // Implementation would verify signature and update database
}
