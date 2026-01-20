# Integration Architecture Documentation

## 🏗️ Provider Adapter Pattern

This document explains the professional integration architecture used in the Export Trade Platform. This pattern is **industry-standard** and allows the system to work without real API keys while maintaining production-ready code.

---

## 📐 Architecture Overview

### Core Principle

**NEVER call third-party APIs directly from business logic.**

Instead, we use a **Provider Adapter Pattern**:

```
UI → Internal API → Integration Service → Provider (Mock or Real)
```

### Directory Structure

```
lib/integrations/
├── shipping/
│   ├── shipping.interface.ts    # Contract definition
│   ├── shipping.mock.ts          # Mock implementation
│   ├── shipping.provider.ts      # Real API implementation
│   └── shipping.service.ts       # Service layer (switches providers)
│
├── payment/
│   ├── payment.interface.ts
│   ├── payment.mock.ts
│   ├── payment.provider.ts
│   └── payment.service.ts
│
└── government/
    ├── government.interface.ts
    ├── government.mock.ts
    ├── government.provider.ts
    └── government.service.ts
```

---

## 🔑 Key Components

### 1. Interface (Contract)

**File**: `*.interface.ts`

Defines the contract that all providers must implement. This ensures:
- Consistent API across mock and real providers
- Type safety
- Easy swapping of implementations

**Example**:
```typescript
export interface ShippingProvider {
  getRates(...): Promise<ShippingRate[]>;
  createShipment(...): Promise<CreateShipmentResponse>;
  trackShipment(...): Promise<TrackingInfo>;
  getProviderName(): string;
  isMockMode(): boolean;
}
```

### 2. Mock Provider

**File**: `*.mock.ts`

Provides realistic mock responses for development and testing:
- ✅ Works without API keys
- ✅ Simulates realistic responses
- ✅ Allows full system testing
- ✅ Safe for students/demos

**Example**:
```typescript
export class MockShippingProvider implements ShippingProvider {
  async getRates() {
    return [/* realistic mock data */];
  }
  // ...
}
```

### 3. Real Provider

**File**: `*.provider.ts`

Implementation for actual API integration:
- Ready for production use
- Can be filled in when API keys are available
- Follows same interface as mock

**Example**:
```typescript
export class RealShippingProvider implements ShippingProvider {
  async getRates() {
    const response = await fetch(/* real API call */);
    return response.json();
  }
  // ...
}
```

### 4. Service Layer

**File**: `*.service.ts`

**This is the ONLY file business logic should import.**

The service layer:
- Switches between mock and real providers
- Based on environment variables
- Provides singleton instances
- Exports clean API for business logic

**Example**:
```typescript
function getShippingProvider(): ShippingProvider {
  const apiKey = process.env.SHIPPING_API_KEY;
  const integrationMode = process.env.INTEGRATION_MODE || 'auto';

  if (integrationMode === 'MOCK' || !apiKey) {
    return new MockShippingProvider();
  } else {
    return new RealShippingProvider(apiKey, apiUrl);
  }
}

export async function getShippingRates(...) {
  const provider = getShippingProvider();
  return provider.getRates(...);
}
```

---

## 🎯 How It Works

### Environment-Based Switching

The service layer automatically switches providers based on:

1. **`INTEGRATION_MODE` environment variable**:
   - `MOCK` → Always use mock provider
   - `LIVE` → Use real provider (requires API keys)
   - `auto` (default) → Auto-detect based on API keys

2. **API Key Presence**:
   - No API key → Mock provider
   - API key present → Real provider

### Example Flow

```typescript
// In your API route or business logic
import { getShippingRates } from '@/lib/integrations/shipping/shipping.service';

// This automatically uses mock or real provider
const rates = await getShippingRates(origin, destination, weight, value);
```

---

## 🚢 Shipping Integration

### Mock Provider Features

- Realistic rate calculations
- Simulated tracking states
- Realistic transit times
- Multiple service tiers

### Real Provider

- Ready for actual shipping APIs (Maersk, MSC, etc.)
- Standard REST API implementation
- Error handling
- Webhook support

---

## 💳 Payment Gateway Integration

### Important: Payment States, Not Real Money

The mock provider **simulates payment states**, not real money:

```
INITIATED → ESCROW_HELD → RELEASED → REFUNDED
```

### Mock Provider Features

- Escrow simulation
- Payment state transitions
- Refund processing
- Transaction verification

### Real Provider

- Ready for Stripe, PayPal, Square, etc.
- Escrow support
- Webhook handling
- Secure transaction processing

---

## 🏛️ Government Portal Integration

### Mock Provider Features

- Permit application workflow
- Status progression simulation
- Document submission
- Realistic review timelines

### Real Provider

- Ready for government API integration
- Permit application submission
- Status checking
- Document upload

---

## 🎨 UI Integration Mode Indicator

### Component

**File**: `components/integrations/integration-mode-badge.tsx`

Displays whether integrations are in Sandbox or Production mode.

**Usage**:
```tsx
import { IntegrationModeBadge } from '@/components/integrations/integration-mode-badge';

<IntegrationModeBadge mode="Sandbox" providerName="MockShipping" />
```

### API Endpoint

**Endpoint**: `/api/integrations/status`

Returns current integration mode for all services.

**Response**:
```json
{
  "integrations": {
    "shipping": { "name": "MockShipping", "isMockMode": true, "mode": "Sandbox" },
    "payment": { "name": "MockPaymentGateway", "isMockMode": true, "mode": "Sandbox" },
    "government": { "name": "MockGovernmentPortal", "isMockMode": true, "mode": "Sandbox" }
  },
  "overallMode": "Sandbox"
}
```

---

## 📝 Environment Variables

### For Mock Mode (Default)

No API keys needed! System automatically uses mock providers.

### For Production Mode

```env
# Shipping
SHIPPING_API_KEY=your-api-key
SHIPPING_API_URL=https://api.shipping-provider.com

# Payment
PAYMENT_GATEWAY_API_KEY=your-api-key
PAYMENT_GATEWAY_SECRET=your-secret
PAYMENT_GATEWAY_URL=https://api.payment-provider.com

# Government
GOVERNMENT_PORTAL_API_KEY=your-api-key
GOVERNMENT_PORTAL_URL=https://api.gov.example.com

# Force mode (optional)
INTEGRATION_MODE=MOCK  # or LIVE
```

---

## ✅ Benefits of This Architecture

### For Students

1. ✅ **No API keys needed** - System works fully without credentials
2. ✅ **Professional architecture** - Industry-standard pattern
3. ✅ **Production-ready** - Easy to switch to real APIs
4. ✅ **Full functionality** - All features work in mock mode
5. ✅ **Safe for demos** - No risk of real charges/transactions

### For Production

1. ✅ **Easy integration** - Just add API keys
2. ✅ **No code changes** - Business logic stays the same
3. ✅ **Testable** - Can test with mocks in CI/CD
4. ✅ **Maintainable** - Clear separation of concerns
5. ✅ **Scalable** - Easy to add new providers

---

## 🎓 How to Explain This in Your Project Report

### Key Phrase

> "External integrations are implemented using a **provider-adapter pattern** with mock and real implementations. This ensures the system remains production-ready while allowing development without live credentials."

### Architecture Section

```
The system uses a provider adapter pattern for all external integrations:

1. **Interface Layer**: Defines contracts that all providers must implement
2. **Mock Providers**: Provide realistic responses for development/testing
3. **Real Providers**: Implement actual API integrations
4. **Service Layer**: Automatically switches between providers based on configuration

This architecture allows:
- Full system functionality without API keys (for development/demos)
- Seamless transition to production APIs (just add credentials)
- Consistent business logic regardless of provider type
- Easy testing and development
```

---

## 🔄 Migration from Old Code

### Old Way (Direct API Calls)

```typescript
// ❌ Old: Direct API calls in business logic
if (!apiKey) {
  return mockData;
}
const response = await fetch(apiUrl, ...);
```

### New Way (Service Layer)

```typescript
// ✅ New: Use service layer
import { getShippingRates } from '@/lib/integrations/shipping/shipping.service';
const rates = await getShippingRates(...);
```

### Backward Compatibility

Legacy exports are maintained in:
- `lib/integrations/shipping.ts`
- `lib/integrations/payment-gateway.ts`
- `lib/integrations/government-portal.ts`

These re-export from the new service layer, so existing code continues to work.

---

## 🧪 Testing

### Mock Mode Testing

```typescript
// Set environment variable
process.env.INTEGRATION_MODE = 'MOCK';

// All integrations use mock providers
const rates = await getShippingRates(...);
```

### Production Mode Testing

```typescript
// Set API keys
process.env.SHIPPING_API_KEY = 'test-key';
process.env.INTEGRATION_MODE = 'LIVE';

// Uses real provider
const rates = await getShippingRates(...);
```

---

## 📚 Additional Resources

- **Setup Guide**: See `PRODUCTION_API_KEYS_SETUP.md` for API key configuration
- **Quick Reference**: See `API_KEYS_QUICK_REFERENCE.md` for environment variables
- **Integration Setup**: See `INTEGRATIONS_SETUP.md` for service-specific guides

---

## 🎯 Summary

This architecture provides:

1. ✅ **Professional design** - Industry-standard pattern
2. ✅ **Student-friendly** - Works without API keys
3. ✅ **Production-ready** - Easy to enable real APIs
4. ✅ **Maintainable** - Clear separation of concerns
5. ✅ **Testable** - Mock and real providers both testable

**The system is designed to work perfectly without real API keys, while maintaining the architecture needed for production deployment.**

---

**Last Updated**: Current date
**Status**: Production-ready architecture with mock mode support
