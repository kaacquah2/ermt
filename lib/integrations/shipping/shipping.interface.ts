/**
 * Shipping Provider Interface
 * 
 * Defines the contract that all shipping providers must implement.
 * This abstraction allows switching between mock and real providers
 * without changing business logic.
 */

export interface ShippingRate {
  service: string;
  cost: number;
  currency: string;
  estimatedDays: number;
}

export interface TrackingInfo {
  trackingNumber: string;
  status: string;
  currentLocation?: string;
  estimatedArrival?: Date;
  lastUpdate?: Date;
  events: Array<{
    timestamp: Date;
    location: string;
    description: string;
    status: string;
  }>;
}

export interface CreateShipmentRequest {
  origin: string;
  destination: string;
  weight: number;
  dimensions?: {
    length: number;
    width: number;
    height: number;
  };
  commodity: string;
  value: number;
  currency: string;
}

export interface CreateShipmentResponse {
  trackingNumber: string;
  shipmentId: string;
  estimatedArrival: Date;
  cost: number;
  currency: string;
}

/**
 * Shipping Provider Interface
 * 
 * All shipping providers (mock or real) must implement this interface.
 */
export interface ShippingProvider {
  /**
   * Get shipping rates for a route
   */
  getRates(
    origin: string,
    destination: string,
    weight: number,
    value: number
  ): Promise<ShippingRate[]>;

  /**
   * Create a shipment
   */
  createShipment(request: CreateShipmentRequest): Promise<CreateShipmentResponse>;

  /**
   * Get tracking information for a shipment
   */
  trackShipment(trackingNumber: string): Promise<TrackingInfo>;

  /**
   * Get provider name (for logging/display)
   */
  getProviderName(): string;

  /**
   * Check if provider is in mock/sandbox mode
   */
  isMockMode(): boolean;
}
