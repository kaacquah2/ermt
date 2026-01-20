/**
 * Mock Payment Provider
 * 
 * Provides realistic mock responses for development and testing
 * without requiring real API keys. Simulates payment states, not real money.
 */

import type {
  PaymentProvider,
  PaymentRequest,
  PaymentResponse,
  RefundRequest,
  RefundResponse,
} from './payment.interface';

export class MockPaymentProvider implements PaymentProvider {
  private providerName = 'MockPaymentGateway';
  // In-memory store for mock transactions (for demo purposes)
  private transactions: Map<string, PaymentResponse> = new Map();

  getProviderName(): string {
    return this.providerName;
  }

  isMockMode(): boolean {
    return true;
  }

  async processPayment(request: PaymentRequest): Promise<PaymentResponse> {
    console.log(`[${this.providerName}] Mock: Processing payment of ${request.amount} ${request.currency}`);
    
    const transactionId = `MOCK-TXN-${Date.now().toString().slice(-12)}`;
    
    // Simulate escrow hold (realistic payment state)
    const response: PaymentResponse = {
      transactionId,
      status: 'escrow_held', // Payment held in escrow
      amount: request.amount,
      currency: request.currency,
      paymentMethod: request.paymentMethod,
      processedAt: new Date(),
    };

    // Store transaction for later verification/release
    this.transactions.set(transactionId, response);

    return response;
  }

  async verifyPayment(transactionId: string): Promise<PaymentResponse> {
    console.log(`[${this.providerName}] Mock: Verifying payment ${transactionId}`);
    
    const transaction = this.transactions.get(transactionId);
    
    if (!transaction) {
      // Simulate finding transaction in system
      return {
        transactionId,
        status: 'escrow_held',
        amount: 0,
        currency: 'USD',
        paymentMethod: 'bank-transfer',
        processedAt: new Date(),
      };
    }

    return transaction;
  }

  async releasePayment(transactionId: string, reason?: string): Promise<PaymentResponse> {
    console.log(`[${this.providerName}] Mock: Releasing payment ${transactionId}${reason ? ` - ${reason}` : ''}`);
    
    const transaction = this.transactions.get(transactionId);
    
    if (!transaction) {
      throw new Error(`Transaction ${transactionId} not found`);
    }

    // Update status to released
    const updated: PaymentResponse = {
      ...transaction,
      status: 'released',
      processedAt: new Date(),
    };

    this.transactions.set(transactionId, updated);
    return updated;
  }

  async processRefund(request: RefundRequest): Promise<RefundResponse> {
    console.log(`[${this.providerName}] Mock: Processing refund for ${request.transactionId}`);
    
    const refundId = `MOCK-REF-${Date.now().toString().slice(-12)}`;
    
    return {
      refundId,
      status: 'completed',
      amount: request.amount || 0,
      processedAt: new Date(),
    };
  }
}
