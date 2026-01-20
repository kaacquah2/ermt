import { NextRequest } from "next/server"
import { db } from "@/lib/proxy"
import { buyers, users } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { requireAuth, apiError, apiSuccess, parseJsonBody } from "@/lib/api-helpers"
import { createAuditLog, getRequestMetadata } from "@/lib/audit"
import { hasPermission } from "@/lib/rbac"
import { sendKYCStatusEmail } from "@/lib/email"

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request)
  if (context instanceof Response) return context

  if (!hasPermission(context.userRole, "manage-kyc")) {
    return apiError("Forbidden", 403)
  }

  const { id } = await params

  const body = await parseJsonBody<{ kycStatus: "pending" | "approved" | "rejected"; kycNotes?: string }>(request)
  if (!body || !body.kycStatus) {
    return apiError("KYC status is required", 400)
  }

  try {
    const [buyer] = await db
      .select()
      .from(buyers)
      .where(eq(buyers.id, id))
      .limit(1)

    if (!buyer) {
      return apiError("Buyer not found", 404)
    }

    const updateData: {
      kycStatus: string;
      notes?: string | null;
      updatedAt: Date;
    } = {
      kycStatus: body.kycStatus,
      updatedAt: new Date(),
    };
    
    if (body.kycNotes !== undefined) {
      updateData.notes = body.kycNotes || null;
    }

    const [updated] = await db
      .update(buyers)
      .set(updateData)
      .where(eq(buyers.id, id))
      .returning()

    const metadata = getRequestMetadata(request)
    await createAuditLog({
      userId: context.userId,
      action: "update-kyc",
      entityType: "buyer",
      entityId: id,
      metadata: {
        ...metadata,
        kycStatus: body.kycStatus,
        previousKycStatus: buyer.kycStatus,
        kycNotes: body.kycNotes,
      },
    })

    // Send email notification to buyer if they have a user account
    try {
      if (buyer.userId) {
        const [buyerUser] = await db
          .select()
          .from(users)
          .where(eq(users.id, buyer.userId))
          .limit(1);

        if (buyerUser?.email) {
          await sendKYCStatusEmail(
            buyerUser.email,
            buyer.name,
            body.kycStatus,
            body.kycNotes
          );
        }
      }
    } catch (error) {
      // Don't fail the request if email fails
      console.error('Error sending KYC status email:', error);
    }

    return apiSuccess({ message: "KYC status updated successfully", buyer: updated })
  } catch (error) {
    console.error("Error updating KYC status:", error)
    return apiError("Failed to update KYC status", 500)
  }
}
