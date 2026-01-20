/**
 * Duplicate Detection Utility
 * 
 * Detects duplicate records across various entities
 */

import { db } from '@/lib/proxy';
import { buyers, producers, contracts, invoices, shipments } from '@/lib/db/schema';
import { eq, and, or, ilike } from 'drizzle-orm';

export interface DuplicateMatch {
  entityId: string;
  entityType: string;
  confidence: number; // 0-1, where 1 is exact match
  matchingFields: string[];
  differences: Record<string, { value1: any; value2: any }>;
}

export interface DuplicateDetectionResult {
  duplicates: DuplicateMatch[];
  totalChecked: number;
  exactMatches: number;
  potentialMatches: number;
}

/**
 * Detect duplicate buyers
 */
export async function detectDuplicateBuyers(
  email?: string,
  name?: string,
  phone?: string
): Promise<DuplicateMatch[]> {
  const matches: DuplicateMatch[] = [];
  
  let query = db.select().from(buyers);
  const conditions = [];

  if (email) {
    conditions.push(ilike(buyers.email, `%${email}%`));
  }
  if (name) {
    conditions.push(ilike(buyers.name, `%${name}%`));
  }
  if (phone) {
    conditions.push(ilike(buyers.phone || '', `%${phone}%`));
  }

  if (conditions.length > 0) {
    query = query.where(or(...conditions)) as any;
  } else {
    // If no criteria, check all buyers for duplicates
    const allBuyers = await db.select().from(buyers);
    return findDuplicatesInArray(allBuyers, ['email', 'name', 'phone'], 'buyer');
  }

  const results = await query;
  
  // Compare results for duplicates
  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const match = compareRecords(results[i], results[j], ['email', 'name', 'phone', 'country']);
      if (match.confidence > 0.5) {
        matches.push({
          ...match,
          entityId: results[i].id,
          entityType: 'buyer',
        });
      }
    }
  }

  return matches;
}

/**
 * Detect duplicate producers
 */
export async function detectDuplicateProducers(
  email?: string,
  name?: string,
  phone?: string
): Promise<DuplicateMatch[]> {
  const matches: DuplicateMatch[] = [];
  
  let query = db.select().from(producers);
  const conditions = [];

  if (email) {
    conditions.push(ilike(producers.email, `%${email}%`));
  }
  if (name) {
    conditions.push(ilike(producers.name, `%${name}%`));
  }
  if (phone) {
    conditions.push(ilike(producers.phone || '', `%${phone}%`));
  }

  if (conditions.length > 0) {
    query = query.where(or(...conditions)) as any;
  } else {
    const allProducers = await db.select().from(producers);
    return findDuplicatesInArray(allProducers, ['email', 'name', 'phone'], 'producer');
  }

  const results = await query;
  
  for (let i = 0; i < results.length; i++) {
    for (let j = i + 1; j < results.length; j++) {
      const match = compareRecords(results[i], results[j], ['email', 'name', 'phone', 'location']);
      if (match.confidence > 0.5) {
        matches.push({
          ...match,
          entityId: results[i].id,
          entityType: 'producer',
        });
      }
    }
  }

  return matches;
}

/**
 * Compare two records and calculate similarity
 */
function compareRecords(
  record1: any,
  record2: any,
  fields: string[]
): Omit<DuplicateMatch, 'entityId' | 'entityType'> {
  let matches = 0;
  let totalFields = 0;
  const matchingFields: string[] = [];
  const differences: Record<string, { value1: any; value2: any }> = {};

  for (const field of fields) {
    const val1 = record1[field]?.toString().toLowerCase().trim() || '';
    const val2 = record2[field]?.toString().toLowerCase().trim() || '';
    
    totalFields++;
    
    if (val1 && val2) {
      if (val1 === val2) {
        matches++;
        matchingFields.push(field);
      } else {
        // Check for partial match (fuzzy)
        const similarity = calculateSimilarity(val1, val2);
        if (similarity > 0.8) {
          matches += similarity;
          matchingFields.push(field);
        } else {
          differences[field] = { value1: record1[field], value2: record2[field] };
        }
      }
    } else if (val1 || val2) {
      differences[field] = { value1: record1[field], value2: record2[field] };
    }
  }

  const confidence = totalFields > 0 ? matches / totalFields : 0;

  return {
    confidence,
    matchingFields,
    differences,
  };
}

/**
 * Calculate string similarity (simple Levenshtein-based)
 */
function calculateSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  
  if (longer.length === 0) return 1.0;
  
  const distance = levenshteinDistance(longer, shorter);
  return (longer.length - distance) / longer.length;
}

/**
 * Calculate Levenshtein distance
 */
function levenshteinDistance(str1: string, str2: string): number {
  const matrix: number[][] = [];
  
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[str2.length][str1.length];
}

/**
 * Find duplicates in an array of records
 */
function findDuplicatesInArray(
  records: any[],
  uniqueFields: string[],
  entityType: string
): DuplicateMatch[] {
  const matches: DuplicateMatch[] = [];
  const seen = new Map<string, number>();

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    const key = uniqueFields
      .map(field => record[field]?.toString().toLowerCase().trim() || '')
      .join('|');

    if (seen.has(key)) {
      const firstIndex = seen.get(key)!;
      const match = compareRecords(records[firstIndex], record, uniqueFields);
      
      matches.push({
        entityId: record.id,
        entityType,
        confidence: match.confidence,
        matchingFields: match.matchingFields,
        differences: match.differences,
      });
    } else {
      seen.set(key, i);
    }
  }

  return matches;
}

/**
 * Check if a new record would be a duplicate
 */
export async function checkForDuplicate(
  entityType: 'buyer' | 'producer' | 'contract' | 'invoice' | 'shipment',
  data: Record<string, any>
): Promise<DuplicateMatch | null> {
  let matches: DuplicateMatch[] = [];

  switch (entityType) {
    case 'buyer':
      matches = await detectDuplicateBuyers(data.email, data.name, data.phone);
      break;
    case 'producer':
      matches = await detectDuplicateProducers(data.email, data.name, data.phone);
      break;
    default:
      return null;
  }

  // Return the highest confidence match
  if (matches.length > 0) {
    return matches.reduce((prev, current) => 
      current.confidence > prev.confidence ? current : prev
    );
  }

  return null;
}
