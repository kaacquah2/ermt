/**
 * Payment Gateway Integration - Legacy Export
 * 
 * This file maintains backward compatibility by re-exporting
 * from the new service layer. New code should import directly
 * from payment.service.ts
 */

export {
  processPayment,
  verifyPayment,
  releasePayment,
  processRefund,
  getPaymentProviderInfo,
  handlePaymentWebhook,
} from './payment/payment.service';

export type {
  PaymentRequest,
  PaymentResponse,
  PaymentStatus,
  RefundRequest,
  RefundResponse,
} from './payment/payment.interface';
