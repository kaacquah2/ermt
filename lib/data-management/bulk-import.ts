/**
 * Bulk Import Utility
 * 
 * Handles CSV and Excel file imports for various entities
 */

import * as Papa from 'papaparse';
import * as ExcelJS from 'exceljs';

export interface ImportResult {
  success: boolean;
  totalRows: number;
  imported: number;
  failed: number;
  errors: Array<{
    row: number;
    field?: string;
    message: string;
    data?: any;
  }>;
  warnings?: Array<{
    row: number;
    message: string;
  }>;
}

export interface ImportOptions {
  skipHeader?: boolean;
  validate?: boolean;
  dryRun?: boolean;
  batchSize?: number;
}

/**
 * Parse CSV file
 */
export async function parseCSV(file: File | Buffer, options: ImportOptions = {}): Promise<any[]> {
  return new Promise((resolve, reject) => {
    const text = file instanceof File 
      ? file.text() 
      : Promise.resolve(file.toString('utf-8'));

    text.then((content) => {
      Papa.parse(content, {
        header: !options.skipHeader,
        skipEmptyLines: true,
        complete: (results: Papa.ParseResult<any>) => {
          resolve(results.data as any[]);
        },
        error: (error: Error) => {
          reject(error);
        },
      });
    }).catch(reject);
  });
}

/**
 * Parse Excel file
 */
export async function parseExcel(file: File | Buffer): Promise<any[]> {
  let buffer: Buffer;
  
  if (file instanceof File) {
    const arrayBuffer = await file.arrayBuffer();
    // Convert ArrayBuffer to Node.js Buffer
    buffer = Buffer.from(new Uint8Array(arrayBuffer));
  } else if (Buffer.isBuffer(file)) {
    buffer = file;
  } else {
    buffer = Buffer.from(file);
  }

  const workbook = new ExcelJS.Workbook();
  // exceljs accepts Buffer, ArrayBuffer, or Stream
  // @ts-expect-error - Type mismatch between Node.js Buffer and exceljs Buffer type definition
  await workbook.xlsx.load(buffer);
  
  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    return [];
  }

  const rows: any[] = [];
  const headerRow = worksheet.getRow(1);
  const headers: string[] = [];
  
  headerRow.eachCell((cell, colNumber) => {
    headers[colNumber - 1] = cell.value?.toString() || '';
  });

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return; // Skip header row
    
    const rowData: any = {};
    row.eachCell((cell, colNumber) => {
      const header = headers[colNumber - 1];
      if (header) {
        rowData[header] = cell.value;
      }
    });
    
    // Only add row if it has at least one non-empty value
    if (Object.keys(rowData).length > 0) {
      rows.push(rowData);
    }
  });

  return rows;
}

/**
 * Validate import data against schema
 */
export function validateImportRow(
  row: any,
  schema: Record<string, (value: any) => { valid: boolean; error?: string }>,
  rowNumber: number
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  for (const [field, validator] of Object.entries(schema)) {
    const value = row[field];
    const result = validator(value);
    
    if (!result.valid) {
      errors.push(`Row ${rowNumber}, ${field}: ${result.error || 'Invalid value'}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Normalize field names (handle common variations)
 */
export function normalizeFieldNames(row: any, fieldMapping: Record<string, string>): any {
  const normalized: any = {};
  
  for (const [key, value] of Object.entries(row)) {
    const normalizedKey = fieldMapping[key.toLowerCase()] || key;
    normalized[normalizedKey] = value;
  }
  
  return normalized;
}

/**
 * Detect duplicates in import data
 */
export function detectDuplicates(
  rows: any[],
  uniqueFields: string[],
  existingData?: any[]
): Array<{ row: number; duplicateOf?: number; reason: string }> {
  const duplicates: Array<{ row: number; duplicateOf?: number; reason: string }> = [];
  const seen = new Map<string, number>();

  // Check against existing data
  const existingKeys = new Set<string>();
  if (existingData) {
    for (const item of existingData) {
      const key = uniqueFields.map(field => item[field]?.toString().toLowerCase()).join('|');
      existingKeys.add(key);
    }
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const key = uniqueFields.map(field => row[field]?.toString().toLowerCase()).join('|');

    // Check against existing data
    if (existingKeys.has(key)) {
      duplicates.push({
        row: i + 1,
        reason: `Duplicate of existing record (${uniqueFields.join(', ')})`,
      });
      continue;
    }

    // Check against other rows in import
    if (seen.has(key)) {
      duplicates.push({
        row: i + 1,
        duplicateOf: seen.get(key)! + 1,
        reason: `Duplicate of row ${seen.get(key)! + 1} in import file`,
      });
      continue;
    }

    seen.set(key, i);
  }

  return duplicates;
}

/**
 * Create validation schema for buyers
 */
export function createBuyerValidationSchema() {
  return {
    name: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Name is required' };
      }
      return { valid: true };
    },
    email: (value: any) => {
      if (!value || typeof value !== 'string') {
        return { valid: false, error: 'Email is required' };
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        return { valid: false, error: 'Invalid email format' };
      }
      return { valid: true };
    },
    country: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Country is required' };
      }
      return { valid: true };
    },
  };
}

/**
 * Create validation schema for producers
 */
export function createProducerValidationSchema() {
  return {
    name: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Name is required' };
      }
      return { valid: true };
    },
    email: (value: any) => {
      if (!value || typeof value !== 'string') {
        return { valid: false, error: 'Email is required' };
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(value)) {
        return { valid: false, error: 'Invalid email format' };
      }
      return { valid: true };
    },
    commodity: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Commodity is required' };
      }
      return { valid: true };
    },
  };
}

/**
 * Create validation schema for contracts
 */
export function createContractValidationSchema() {
  return {
    producerId: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Producer ID is required' };
      }
      return { valid: true };
    },
    buyerId: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Buyer ID is required' };
      }
      return { valid: true };
    },
    quantity: (value: any) => {
      if (!value) {
        return { valid: false, error: 'Quantity is required' };
      }
      const num = Number(value);
      if (isNaN(num) || num <= 0) {
        return { valid: false, error: 'Quantity must be a positive number' };
      }
      return { valid: true };
    },
    unitPrice: (value: any) => {
      if (!value) {
        return { valid: false, error: 'Unit price is required' };
      }
      const num = Number(value);
      if (isNaN(num) || num <= 0) {
        return { valid: false, error: 'Unit price must be a positive number' };
      }
      return { valid: true };
    },
    commodity: (value: any) => {
      if (!value || typeof value !== 'string' || value.trim().length === 0) {
        return { valid: false, error: 'Commodity is required' };
      }
      return { valid: true };
    },
  };
}
