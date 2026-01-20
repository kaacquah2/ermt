import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { db } from '@/lib/proxy';
import { contracts, shipments, invoices, payments, buyers, producers } from '@/lib/db/schema';
import { and, gte, lte, eq, sql } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-reports')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await request.json();
    const { types, fields, dateRange, filters, format } = body;

    if (!types || types.length === 0) {
      return apiError('No data types selected', 400);
    }

    const results: Record<string, any[]> = {};

    // Build date filter
    const dateConditions: any[] = [];
    if (dateRange?.from) {
      dateConditions.push(gte(sql`created_at`, dateRange.from));
    }
    if (dateRange?.to) {
      dateConditions.push(lte(sql`created_at`, dateRange.to));
    }

    // Fetch data for each selected type
    for (const type of types) {
      const selectedFields = fields[type] || [];
      
      if (type === 'contracts') {
        const data = dateConditions.length > 0
          ? await db.select().from(contracts).where(and(...dateConditions))
          : await db.select().from(contracts);
        results.contracts = data.map((item: any) => {
          const filtered: any = {};
          selectedFields.forEach((field: string) => {
            if (item[field] !== undefined) {
              filtered[field] = item[field];
            }
          });
          return filtered;
        });
      } else if (type === 'shipments') {
        const data = dateConditions.length > 0
          ? await db.select().from(shipments).where(and(...dateConditions))
          : await db.select().from(shipments);
        results.shipments = data.map((item: any) => {
          const filtered: any = {};
          selectedFields.forEach((field: string) => {
            if (item[field] !== undefined) {
              filtered[field] = item[field];
            }
          });
          return filtered;
        });
      } else if (type === 'invoices') {
        const data = dateConditions.length > 0
          ? await db.select().from(invoices).where(and(...dateConditions))
          : await db.select().from(invoices);
        results.invoices = data.map((item: any) => {
          const filtered: any = {};
          selectedFields.forEach((field: string) => {
            if (item[field] !== undefined) {
              filtered[field] = item[field];
            }
          });
          return filtered;
        });
      } else if (type === 'payments') {
        const data = dateConditions.length > 0
          ? await db.select().from(payments).where(and(...dateConditions))
          : await db.select().from(payments);
        results.payments = data.map((item: any) => {
          const filtered: any = {};
          selectedFields.forEach((field: string) => {
            if (item[field] !== undefined) {
              filtered[field] = item[field];
            }
          });
          return filtered;
        });
      }
    }

    // Convert to CSV format (simplified)
    if (format === 'csv') {
      const csvRows: string[] = [];
      
      for (const [type, data] of Object.entries(results)) {
        if (data.length === 0) continue;
        
        csvRows.push(`\n=== ${type.toUpperCase()} ===\n`);
        const headers = Object.keys(data[0]);
        csvRows.push(headers.join(','));
        
        data.forEach((row) => {
          const values = headers.map((header) => {
            const value = row[header];
            if (value === null || value === undefined) return '';
            if (typeof value === 'object') return JSON.stringify(value);
            return String(value).replace(/,/g, ';');
          });
          csvRows.push(values.join(','));
        });
      }

      return new Response(csvRows.join('\n'), {
        headers: {
          'Content-Type': 'text/csv',
          'Content-Disposition': `attachment; filename="custom-report-${new Date().toISOString().split('T')[0]}.csv"`,
        },
      });
    }

    return apiError('Unsupported format', 400);
  } catch (error) {
    console.error('Error generating custom report:', error);
    return apiError('Failed to generate report', 500);
  }
}
