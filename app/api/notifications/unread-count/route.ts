import { NextRequest } from "next/server"
import { requireAuth, apiError, apiSuccess } from "@/lib/api-helpers"
import { hasPermission } from "@/lib/rbac"
import { db } from "@/lib/proxy"
import { notifications } from "@/lib/db/schema"
import { and, eq, sql } from "drizzle-orm"

export async function GET(request: NextRequest) {
  const context = await requireAuth(request)
  if (context instanceof Response) return context

  if (!hasPermission(context.userRole, "view-notifications")) {
    return apiError("Forbidden", 403)
  }

  try {
    const [row] = await db
      .select({ count: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, context.userId), eq(notifications.isRead, false)))

    return apiSuccess({ count: Number(row?.count || 0) })
  } catch (error) {
    console.error("Error fetching unread notification count:", error)
    return apiError("Failed to fetch unread notification count", 500)
  }
}

