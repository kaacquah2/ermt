import { NextRequest } from "next/server"
import { db } from "@/lib/proxy"
import { documents } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { requireAuth, apiError, apiSuccess, parseJsonBody } from "@/lib/api-helpers"
import { createAuditLog, getRequestMetadata } from "@/lib/audit"
import { hasPermission } from "@/lib/rbac"

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request)
  if (context instanceof Response) return context

  if (!hasPermission(context.userRole, "verify-document")) {
    return apiError("Forbidden", 403)
  }

  const { id } = await params

  const body = await parseJsonBody<{ status: "verified" | "rejected"; comments?: string }>(request)
  if (!body || !body.status) {
    return apiError("Status is required", 400)
  }

  try {
    const [document] = await db
      .select()
      .from(documents)
      .where(eq(documents.id, id))
      .limit(1)

    if (!document) {
      return apiError("Document not found", 404)
    }

    const [updated] = await db
      .update(documents)
      .set({
        status: body.status === "verified" ? "verified" : "rejected",
        verifiedBy: body.status === "verified" ? context.userId : null,
        verifiedAt: body.status === "verified" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(documents.id, id))
      .returning()

    const metadata = getRequestMetadata(request)
    await createAuditLog({
      userId: context.userId,
      action: body.status === "verified" ? "verify" : "reject",
      entityType: "document",
      entityId: id,
      metadata: {
        ...metadata,
        comments: body.comments,
        previousStatus: document.status,
      },
    })

    return apiSuccess({ message: `Document ${body.status} successfully`, document: updated })
  } catch (error) {
    console.error("Error verifying document:", error)
    return apiError("Failed to verify document", 500)
  }
}
