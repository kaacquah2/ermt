import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { parseCSV, parseExcel, validateImportRow, normalizeFieldNames, detectDuplicates } from '@/lib/data-management/bulk-import';
import { createBuyerValidationSchema, createProducerValidationSchema, createContractValidationSchema } from '@/lib/data-management/bulk-import';
import { db } from '@/lib/proxy';
import { buyers, producers, contracts } from '@/lib/db/schema';
import { createId } from '@paralleldrive/cuid2';
import { createAuditLog, getRequestMetadata } from '@/lib/audit';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'create-contract') && !hasPermission(context.userRole, 'create-buyer')) {
    return apiError('Forbidden', 403);
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;
    const entityType = formData.get('entityType') as string; // 'buyer', 'producer', 'contract'
    const skipHeader = formData.get('skipHeader') === 'true';
    const dryRun = formData.get('dryRun') === 'true';

    if (!file || !entityType) {
      return apiError('File and entityType are required', 400);
    }

    // Parse file based on extension
    const fileName = file.name.toLowerCase();
    let rows: any[];

    if (fileName.endsWith('.csv')) {
      rows = await parseCSV(file, { skipHeader });
    } else if (fileName.endsWith('.xlsx') || fileName.endsWith('.xls')) {
      rows = await parseExcel(file);
    } else {
      return apiError('Unsupported file format. Please upload CSV or Excel file.', 400);
    }

    if (rows.length === 0) {
      return apiError('File is empty or could not be parsed', 400);
    }

    // Get validation schema
    let validationSchema: Record<string, (value: any) => { valid: boolean; error?: string }>;
    let fieldMapping: Record<string, string>;
    let uniqueFields: string[];

    switch (entityType) {
      case 'buyer':
        validationSchema = createBuyerValidationSchema();
        fieldMapping = {
          'name': 'name',
          'email': 'email',
          'phone': 'phone',
          'country': 'country',
          'city': 'city',
          'address': 'address',
        };
        uniqueFields = ['email'];
        break;
      case 'producer':
        validationSchema = createProducerValidationSchema();
        fieldMapping = {
          'name': 'name',
          'email': 'email',
          'phone': 'phone',
          'location': 'location',
          'city': 'city',
          'country': 'country',
          'commodity': 'commodity',
        };
        uniqueFields = ['email'];
        break;
      case 'contract':
        validationSchema = createContractValidationSchema();
        fieldMapping = {
          'producer_id': 'producerId',
          'buyer_id': 'buyerId',
          'quantity': 'quantity',
          'unit': 'unit',
          'commodity': 'commodity',
          'unit_price': 'unitPrice',
          'currency': 'currency',
          'destination': 'destination',
        };
        uniqueFields = ['producerId', 'buyerId', 'commodity'];
        break;
      default:
        return apiError('Invalid entity type', 400);
    }

    // Normalize field names
    const normalizedRows = rows.map(row => normalizeFieldNames(row, fieldMapping));

    // Check for duplicates in import file
    const duplicateCheck = detectDuplicates(normalizedRows, uniqueFields);
    if (duplicateCheck.length > 0 && !dryRun) {
      return apiError(
        `Found ${duplicateCheck.length} duplicate(s) in import file. Please remove duplicates before importing.`,
        400
      );
    }

    // Check for duplicates against existing data
    let existingData: any[] = [];
    if (entityType === 'buyer') {
      existingData = await db.select().from(buyers);
    } else if (entityType === 'producer') {
      existingData = await db.select().from(producers);
    }

    const existingDuplicates = detectDuplicates(normalizedRows, uniqueFields, existingData);
    if (existingDuplicates.length > 0) {
      return apiError(
        `Found ${existingDuplicates.length} record(s) that already exist in the database.`,
        400
      );
    }

    // Validate and import
    const errors: Array<{ row: number; field?: string; message: string }> = [];
    const imported: any[] = [];

    for (let i = 0; i < normalizedRows.length; i++) {
      const row = normalizedRows[i];
      const validation = validateImportRow(row, validationSchema, i + 1);

      if (!validation.valid) {
        errors.push(...validation.errors.map(err => ({
          row: i + 1,
          message: err,
        })));
        continue;
      }

      if (!dryRun) {
        try {
          let newRecord;
          
          if (entityType === 'buyer') {
            const [record] = await db.insert(buyers).values({
              name: row.name,
              email: row.email,
              phone: row.phone || null,
              country: row.country,
              city: row.city || null,
              address: row.address || null,
              status: row.status || 'active',
            }).returning();
            newRecord = record;
          } else if (entityType === 'producer') {
            const [record] = await db.insert(producers).values({
              name: row.name,
              email: row.email,
              phone: row.phone || null,
              location: row.location || null,
              city: row.city || null,
              country: row.country || 'Ghana',
              commodity: row.commodity,
              status: row.status || 'active',
            }).returning();
            newRecord = record;
          }

          if (newRecord) {
            imported.push(newRecord);
            
            // Create audit log
            await createAuditLog({
              userId: context.userId,
              action: 'import',
              entityType: entityType as any,
              entityId: newRecord.id,
              metadata: {
                ...getRequestMetadata(request),
                importSource: 'bulk-import',
                rowNumber: i + 1,
              },
            });
          }
        } catch (error) {
          errors.push({
            row: i + 1,
            message: error instanceof Error ? error.message : 'Failed to import row',
          });
        }
      } else {
        imported.push(row); // For dry run, just add to imported count
      }
    }

    return apiSuccess({
      success: errors.length === 0,
      totalRows: rows.length,
      imported: imported.length,
      failed: errors.length,
      errors,
      dryRun,
    });
  } catch (error) {
    console.error('Error importing data:', error);
    return apiError(
      error instanceof Error ? error.message : 'Failed to import data',
      500
    );
  }
}
