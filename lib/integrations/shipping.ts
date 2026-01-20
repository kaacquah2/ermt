/**
 * Shipping Integration - Legacy Export
 * 
 * This file maintains backward compatibility by re-exporting
 * from the new service layer. New code should import directly
 * from shipping.service.ts
 */

export {
  getShippingRates,
  createShipment,
  getTrackingInfo,
  getShippingProviderInfo,
  handleShippingWebhook,
} from './shipping/shipping.service';

export type {
  ShippingRate,
  CreateShipmentRequest,
  CreateShipmentResponse,
  TrackingInfo,
} from './shipping/shipping.interface';
