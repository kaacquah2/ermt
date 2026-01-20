/**
 * Enhanced Data Validation Rules
 * 
 * Centralized validation rules for all entities
 */

import * as z from 'zod';

/**
 * Enhanced buyer validation schema
 */
export const buyerValidationSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(200, 'Name must be less than 200 characters')
    .trim(),
  email: z.string()
    .email('Invalid email address')
    .max(255, 'Email must be less than 255 characters')
    .toLowerCase()
    .trim(),
  phone: z.string()
    .regex(/^[\d\s\-\+\(\)]+$/, 'Invalid phone number format')
    .max(50, 'Phone number must be less than 50 characters')
    .optional()
    .or(z.literal('')),
  country: z.string()
    .min(1, 'Country is required')
    .max(100, 'Country must be less than 100 characters')
    .trim(),
  city: z.string()
    .max(100, 'City must be less than 100 characters')
    .optional()
    .or(z.literal('')),
  address: z.string()
    .max(500, 'Address must be less than 500 characters')
    .optional()
    .or(z.literal('')),
  paymentTerms: z.string()
    .max(200, 'Payment terms must be less than 200 characters')
    .optional()
    .or(z.literal('')),
  creditLimit: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Credit limit must be a valid number')
    .optional()
    .or(z.literal('')),
  status: z.enum(['active', 'inactive', 'suspended']).default('active'),
  notes: z.string()
    .max(2000, 'Notes must be less than 2000 characters')
    .optional()
    .or(z.literal('')),
});

/**
 * Enhanced producer validation schema
 */
export const producerValidationSchema = z.object({
  name: z.string()
    .min(1, 'Name is required')
    .max(200, 'Name must be less than 200 characters')
    .trim(),
  email: z.string()
    .email('Invalid email address')
    .max(255, 'Email must be less than 255 characters')
    .toLowerCase()
    .trim(),
  phone: z.string()
    .regex(/^[\d\s\-\+\(\)]+$/, 'Invalid phone number format')
    .max(50, 'Phone number must be less than 50 characters')
    .optional()
    .or(z.literal('')),
  location: z.string()
    .max(200, 'Location must be less than 200 characters')
    .optional()
    .or(z.literal('')),
  city: z.string()
    .max(100, 'City must be less than 100 characters')
    .optional()
    .or(z.literal('')),
  country: z.string()
    .max(100, 'Country must be less than 100 characters')
    .default('Ghana')
    .transform(val => val.trim()),
  commodity: z.string()
    .min(1, 'Commodity is required')
    .max(100, 'Commodity must be less than 100 characters')
    .trim(),
  capacity: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Capacity must be a valid number')
    .optional()
    .or(z.literal('')),
  status: z.enum(['active', 'inactive', 'suspended']).default('active'),
  notes: z.string()
    .max(2000, 'Notes must be less than 2000 characters')
    .optional()
    .or(z.literal('')),
});

/**
 * Enhanced contract validation schema
 */
export const contractValidationSchema = z.object({
  producerId: z.string()
    .min(1, 'Producer is required')
    .uuid('Invalid producer ID format'),
  buyerId: z.string()
    .min(1, 'Buyer is required')
    .uuid('Invalid buyer ID format'),
  quantity: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Quantity must be a valid positive number')
    .refine((val) => Number(val) > 0, 'Quantity must be greater than 0'),
  unit: z.string()
    .min(1, 'Unit is required')
    .max(50, 'Unit must be less than 50 characters')
    .trim(),
  commodity: z.string()
    .min(1, 'Commodity is required')
    .max(100, 'Commodity must be less than 100 characters')
    .trim(),
  unitPrice: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Unit price must be a valid positive number')
    .refine((val) => Number(val) > 0, 'Unit price must be greater than 0'),
  currency: z.enum(['USD', 'EUR', 'GBP', 'GHS', 'XOF']).default('USD'),
  destination: z.string()
    .min(1, 'Destination is required')
    .max(200, 'Destination must be less than 200 characters')
    .trim(),
  origin: z.string()
    .max(200, 'Origin must be less than 200 characters')
    .default('Ghana')
    .transform(val => val.trim()),
  shipDate: z.string()
    .datetime('Invalid date format')
    .optional()
    .or(z.literal('')),
  deliveryDate: z.string()
    .datetime('Invalid date format')
    .optional()
    .or(z.literal('')),
  paymentTerms: z.string()
    .max(200, 'Payment terms must be less than 200 characters')
    .optional()
    .or(z.literal('')),
  incoterms: z.string()
    .max(50, 'Incoterms must be less than 50 characters')
    .optional()
    .or(z.literal('')),
  notes: z.string()
    .max(2000, 'Notes must be less than 2000 characters')
    .optional()
    .or(z.literal('')),
}).refine(
  (data) => {
    if (data.deliveryDate && data.shipDate && typeof data.deliveryDate === 'string' && typeof data.shipDate === 'string') {
      return new Date(data.deliveryDate) >= new Date(data.shipDate);
    }
    return true;
  },
  {
    message: 'Delivery date must be after ship date',
    path: ['deliveryDate'],
  }
);

/**
 * Enhanced invoice validation schema
 */
export const invoiceValidationSchema = z.object({
  contractId: z.string()
    .min(1, 'Contract is required')
    .uuid('Invalid contract ID format'),
  buyerId: z.string()
    .min(1, 'Buyer is required')
    .uuid('Invalid buyer ID format'),
  amount: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Amount must be a valid positive number')
    .refine((val) => Number(val) > 0, 'Amount must be greater than 0'),
  currency: z.enum(['USD', 'EUR', 'GBP', 'GHS', 'XOF']).default('USD'),
  dueDate: z.string()
    .datetime('Invalid date format'),
  issueDate: z.string()
    .datetime('Invalid date format')
    .optional(),
  paymentMethod: z.enum(['bank-transfer', 'credit-card', 'wire-transfer', 'cash'])
    .optional(),
  notes: z.string()
    .max(2000, 'Notes must be less than 2000 characters')
    .optional()
    .or(z.literal('')),
});

/**
 * Enhanced shipment validation schema
 */
export const shipmentValidationSchema = z.object({
  contractId: z.string()
    .min(1, 'Contract is required')
    .uuid('Invalid contract ID format'),
  quantity: z.string()
    .regex(/^\d+(\.\d{1,2})?$/, 'Quantity must be a valid positive number')
    .refine((val) => Number(val) > 0, 'Quantity must be greater than 0'),
  commodity: z.string()
    .min(1, 'Commodity is required')
    .max(100, 'Commodity must be less than 100 characters')
    .trim(),
  origin: z.string()
    .min(1, 'Origin is required')
    .max(200, 'Origin must be less than 200 characters')
    .trim(),
  destination: z.string()
    .min(1, 'Destination is required')
    .max(200, 'Destination must be less than 200 characters')
    .trim(),
  departureDate: z.string()
    .datetime('Invalid date format')
    .optional()
    .or(z.literal('')),
  estimatedArrival: z.string()
    .datetime('Invalid date format')
    .optional()
    .or(z.literal('')),
  vessel: z.string()
    .max(200, 'Vessel name must be less than 200 characters')
    .optional()
    .or(z.literal('')),
  status: z.enum(['pending', 'loaded', 'in-transit', 'customs-clearance', 'delivered', 'delayed'])
    .default('pending'),
});

/**
 * Validate data against schema
 */
export function validateData<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { valid: boolean; data?: T; errors?: z.ZodError } {
  try {
    const validated = schema.parse(data);
    return { valid: true, data: validated };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { valid: false, errors: error };
    }
    throw error;
  }
}

/**
 * Get validation errors as user-friendly messages
 */
export function getValidationErrors(error: z.ZodError): string[] {
  return error.errors.map((err) => {
    const path = err.path.join('.');
    return `${path}: ${err.message}`;
  });
}
