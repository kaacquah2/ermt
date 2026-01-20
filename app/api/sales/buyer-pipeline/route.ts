import { NextRequest } from 'next/server';
import { db } from '@/lib/proxy';
import { buyers, contracts, messages } from '@/lib/db/schema';
import { sql, eq, desc } from 'drizzle-orm';
import { requireAuth, apiError, apiSuccess } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';

export async function GET(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'view-contracts')) {
    return apiError('Forbidden', 403);
  }

  try {
    // Get all buyers with their pipeline stage
    const buyerPipeline = await db
      .select({
        buyerId: buyers.id,
        buyerName: buyers.name,
        buyerEmail: buyers.email,
        buyerCountry: buyers.country,
        buyerCity: buyers.city,
        kycStatus: buyers.kycStatus,
        status: buyers.status,
        // Total contracts
        totalContracts: sql<number>`(
          SELECT COUNT(*)
          FROM ${contracts}
          WHERE ${contracts.buyerId} = ${buyers.id}
        )`,
        // Active contracts
        activeContracts: sql<number>`(
          SELECT COUNT(*)
          FROM ${contracts}
          WHERE ${contracts.buyerId} = ${buyers.id}
          AND ${contracts.status} IN ('active', 'pending')
        )`,
        // Total value of contracts
        totalValue: sql<number>`COALESCE((
          SELECT SUM(CAST(${contracts.totalValue} AS DECIMAL))
          FROM ${contracts}
          WHERE ${contracts.buyerId} = ${buyers.id}
        ), 0)`,
        // Last contract date
        lastContractDate: sql<string | null>`(
          SELECT MAX(${contracts.createdAt}::text)
          FROM ${contracts}
          WHERE ${contracts.buyerId} = ${buyers.id}
        )`,
        // Last message date
        lastMessageDate: sql<string | null>`(
          SELECT MAX(${messages.createdAt}::text)
          FROM ${messages}
          WHERE ${messages.recipientId} = ${buyers.id}
          OR ${messages.senderId} = ${buyers.id}
        )`,
        // Recent contract status
        recentContractStatus: sql<string | null>`(
          SELECT ${contracts.status}
          FROM ${contracts}
          WHERE ${contracts.buyerId} = ${buyers.id}
          ORDER BY ${contracts.createdAt} DESC
          LIMIT 1
        )`,
      })
      .from(buyers)
      .where(eq(buyers.status, 'active'));

    // Determine pipeline stage for each buyer
    const pipelineData = buyerPipeline.map(b => {
      const totalContracts = Number(b.totalContracts || 0);
      const activeContracts = Number(b.activeContracts || 0);
      const totalValue = Number(b.totalValue || 0);
      const lastContractDate = b.lastContractDate ? new Date(b.lastContractDate) : null;
      const lastMessageDate = b.lastMessageDate ? new Date(b.lastMessageDate) : null;
      const daysSinceLastContact = lastMessageDate 
        ? Math.floor((Date.now() - lastMessageDate.getTime()) / (1000 * 60 * 60 * 24))
        : null;
      const daysSinceLastContract = lastContractDate
        ? Math.floor((Date.now() - lastContractDate.getTime()) / (1000 * 60 * 60 * 24))
        : null;

      // Determine pipeline stage
      let pipelineStage: 'lead' | 'prospect' | 'negotiation' | 'contract' | 'customer' | 'inactive';
      
      if (totalContracts === 0) {
        // No contracts yet
        if (daysSinceLastContact === null || daysSinceLastContact > 90) {
          pipelineStage = 'lead'; // New lead, no recent contact
        } else if (daysSinceLastContact > 30) {
          pipelineStage = 'prospect'; // Some contact but no contract
        } else {
          pipelineStage = 'negotiation'; // Recent contact, likely negotiating
        }
      } else if (activeContracts > 0) {
        pipelineStage = 'contract'; // Has active contracts
      } else if (totalContracts > 0 && daysSinceLastContract && daysSinceLastContract < 180) {
        pipelineStage = 'customer'; // Recent customer
      } else {
        pipelineStage = 'inactive'; // Old customer, no recent activity
      }

      return {
        buyerId: b.buyerId,
        buyerName: b.buyerName,
        buyerEmail: b.buyerEmail,
        buyerCountry: b.buyerCountry,
        buyerCity: b.buyerCity,
        kycStatus: b.kycStatus,
        status: b.status,
        totalContracts,
        activeContracts,
        totalValue,
        lastContractDate: b.lastContractDate,
        lastMessageDate: b.lastMessageDate,
        recentContractStatus: b.recentContractStatus,
        daysSinceLastContact,
        daysSinceLastContract,
        pipelineStage,
      };
    });

    // Sort by pipeline stage priority and last contact
    const stagePriority = { 
      negotiation: 1, 
      contract: 2, 
      prospect: 3, 
      customer: 4, 
      lead: 5, 
      inactive: 6 
    };
    
    pipelineData.sort((a, b) => {
      const priorityDiff = stagePriority[a.pipelineStage] - stagePriority[b.pipelineStage];
      if (priorityDiff !== 0) return priorityDiff;
      
      // Within same stage, sort by last contact (most recent first)
      const aDate = a.lastMessageDate ? new Date(a.lastMessageDate).getTime() : 0;
      const bDate = b.lastMessageDate ? new Date(b.lastMessageDate).getTime() : 0;
      return bDate - aDate;
    });

    // Count by stage
    const stageCounts = {
      lead: pipelineData.filter(b => b.pipelineStage === 'lead').length,
      prospect: pipelineData.filter(b => b.pipelineStage === 'prospect').length,
      negotiation: pipelineData.filter(b => b.pipelineStage === 'negotiation').length,
      contract: pipelineData.filter(b => b.pipelineStage === 'contract').length,
      customer: pipelineData.filter(b => b.pipelineStage === 'customer').length,
      inactive: pipelineData.filter(b => b.pipelineStage === 'inactive').length,
    };

    return apiSuccess({
      buyers: pipelineData,
      summary: {
        total: pipelineData.length,
        ...stageCounts,
      },
    });
  } catch (error) {
    console.error('Error fetching buyer pipeline:', error);
    return apiError('Failed to fetch buyer pipeline', 500);
  }
}
