/**
 * Mock Shipping Provider
 * 
 * Provides realistic mock responses for development and testing
 * without requiring real API keys.
 */

import type {
  ShippingProvider,
  ShippingRate,
  CreateShipmentRequest,
  CreateShipmentResponse,
  TrackingInfo,
} from './shipping.interface';

export class MockShippingProvider implements ShippingProvider {
  private providerName = 'MockShipping';

  getProviderName(): string {
    return this.providerName;
  }

  isMockMode(): boolean {
    return true;
  }

  async getRates(
    origin: string,
    destination: string,
    weight: number,
    value: number
  ): Promise<ShippingRate[]> {
    console.log(`[${this.providerName}] Mock: Getting rates from ${origin} to ${destination}`);
    
    // Simulate realistic rate calculation
    const baseRate = weight * 2.5;
    const valueSurcharge = value * 0.001; // 0.1% insurance surcharge
    
    return [
      {
        service: 'Standard',
        cost: baseRate + valueSurcharge,
        currency: 'USD',
        estimatedDays: 30,
      },
      {
        service: 'Express',
        cost: (baseRate * 1.6) + valueSurcharge,
        currency: 'USD',
        estimatedDays: 15,
      },
      {
        service: 'Premium',
        cost: (baseRate * 2.4) + valueSurcharge,
        currency: 'USD',
        estimatedDays: 7,
      },
    ];
  }

  async createShipment(request: CreateShipmentRequest): Promise<CreateShipmentResponse> {
    console.log(`[${this.providerName}] Mock: Creating shipment from ${request.origin} to ${request.destination}`);
    
    const trackingNumber = `MOCK-TRK-${Date.now().toString().slice(-10)}`;
    const shipmentId = `MOCK-SHP-${Date.now()}`;
    const estimatedDays = 30;
    
    return {
      trackingNumber,
      shipmentId,
      estimatedArrival: new Date(Date.now() + estimatedDays * 24 * 60 * 60 * 1000),
      cost: request.weight * 2.5,
      currency: request.currency || 'USD',
    };
  }

  async trackShipment(trackingNumber: string): Promise<TrackingInfo> {
    console.log(`[${this.providerName}] Mock: Tracking shipment ${trackingNumber}`);
    
    // Simulate realistic tracking states
    const daysAgo = Math.floor(Math.random() * 10) + 1;
    const statuses = ['booked', 'in-transit', 'at-port', 'delivered'];
    const currentStatus = statuses[Math.floor(Math.random() * statuses.length)];
    
    const locations = [
      'Tema Port, Ghana',
      'Atlantic Ocean',
      'Rotterdam Port, Netherlands',
      'Destination Port',
    ];
    
    return {
      trackingNumber,
      status: currentStatus,
      currentLocation: locations[Math.floor(Math.random() * locations.length)],
      estimatedArrival: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      lastUpdate: new Date(),
      events: [
        {
          timestamp: new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000),
          location: 'Tema Port, Ghana',
          description: 'Shipment loaded onto vessel',
          status: 'loaded',
        },
        {
          timestamp: new Date(Date.now() - (daysAgo - 2) * 24 * 60 * 60 * 1000),
          location: 'Atlantic Ocean',
          description: 'In transit',
          status: 'in-transit',
        },
      ],
    };
  }
}
