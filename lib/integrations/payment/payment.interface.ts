/**
 * Payment Provider Interface
 * 
 * Defines the contract that all payment providers must implement.
 * This abstraction allows switching between mock and real providers
 * without changing business logic.
 */

export type PaymentStatus = 'pending' | 'processing' | 'escrow_held' | 'released' | 'completed' | 'failed' | 'refunded';

export interface PaymentRequest {
  amount: number;
  currency: string;
  invoiceId: string;
  buyerId: string;
  paymentMethod: 'bank-transfer' | 'credit-card' | 'wire-transfer';
  metadata?: Record<string, any>;
}

export interface PaymentResponse {
  transactionId: string;
  status: PaymentStatus;
  amount: number;
  currency: string;
  paymentMethod: string;
  processedAt?: Date;
  failureReason?: string;
}

export interface RefundRequest {
  transactionId: string;
  amount?: number; // Partial refund if specified, full refund if not
  reason?: string;
}

export interface RefundResponse {
  refundId: string;
  status: 'pending' | 'completed' | 'failed';
  amount: number;
  processedAt?: Date;
}

/**
 * Payment Provider Interface
 * 
 * All payment providers (mock or real) must implement this interface.
 */
export interface PaymentProvider {
  /**
   * Process a payment (initiate escrow)
   */
  processPayment(request: PaymentRequest): Promise<PaymentResponse>;

  /**
   * Verify a payment transaction
   */
  verifyPayment(transactionId: string): Promise<PaymentResponse>;

  /**
   * Release payment from escrow
   */
  releasePayment(transactionId: string, reason?: string): Promise<PaymentResponse>;

  /**
   * Process a refund
   */
  processRefund(request: RefundRequest): Promise<RefundResponse>;

  /**
   * Get provider name (for logging/display)
   */
  getProviderName(): string;

  /**
   * Check if provider is in mock/sandbox mode
   */
  isMockMode(): boolean;
}
