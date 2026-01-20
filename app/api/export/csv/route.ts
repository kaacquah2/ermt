import { NextRequest } from "next/server"
import { requireAuth, apiError } from "@/lib/api-helpers"
import { db } from "@/lib/proxy"
import { exportJobs } from "@/lib/db/schema"
import { eq } from "drizzle-orm"

export async function POST(request: NextRequest) {
  const context = await requireAuth(request)
  if (context instanceof Response) return context

  let jobId: string | null = null

  try {
    const body = await request.json()
    const { data, columns, filename } = body

    if (!data || !Array.isArray(data)) {
      return apiError("Invalid data format", 400)
    }

    if (!columns || !Array.isArray(columns)) {
      return apiError("Invalid columns format", 400)
    }

    // Persist export request in DB (DB-backed exports)
    const [job] = await db
      .insert(exportJobs)
      .values({
        userId: context.userId,
        type: "csv",
        status: "created",
        payload: { data, columns, filename },
      })
      .returning({ id: exportJobs.id })

    if (!job?.id) {
      return apiError("Failed to create export job", 500)
    }
    jobId = job.id

    // Fetch back from DB so generation is DB-sourced
    const [stored] = await db
      .select({ payload: exportJobs.payload })
      .from(exportJobs)
      .where(eq(exportJobs.id, job.id))
      .limit(1)

    const storedPayload = (stored?.payload || {}) as any
    const exportData = storedPayload.data ?? data
    const exportColumns = storedPayload.columns ?? columns
    const exportFilename = storedPayload.filename ?? filename

    // Create CSV headers
    const headers = exportColumns.map((col: any) => col.header || col.accessor)
    const csvHeaders = headers.join(",")

    // Create rows
    const rows = exportData.map((row: any) =>
      exportColumns
        .map((col: any) => {
          let value
          if (typeof col.accessor === "function") {
            value = col.accessor(row)
          } else if (col.render) {
            // For rendered columns, get raw value
            value = row[col.accessor] ?? ""
          } else {
            value = row[col.accessor] ?? ""
          }

          const stringValue = String(value)
          // Escape commas and quotes
          if (stringValue.includes(",") || stringValue.includes('"') || stringValue.includes("\n")) {
            return `"${stringValue.replace(/"/g, '""')}"`
          }
          return stringValue
        })
        .join(",")
    )

    const csvContent = [csvHeaders, ...rows].join("\n")

    await db
      .update(exportJobs)
      .set({
        status: "completed",
        completedAt: new Date(),
      })
      .where(eq(exportJobs.id, job.id))

    return new Response(csvContent, {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": `attachment; filename="${exportFilename || "export"}.csv"`,
      },
    })
  } catch (error) {
    console.error("Error generating CSV:", error)
    if (jobId) {
      try {
        await db
          .update(exportJobs)
          .set({
            status: "failed",
            error: error instanceof Error ? error.message : "Failed to generate CSV",
            completedAt: new Date(),
          })
          .where(eq(exportJobs.id, jobId))
      } catch {
        // ignore
      }
    }
    return apiError("Failed to generate CSV", 500)
  }
}
