/**
 * Export utilities for CSV, Excel, and PDF generation
 */

export function exportToCSV<T extends Record<string, any>>(
  data: T[],
  columns: Array<{ header: string; accessor: string | ((row: T) => any) }>,
  filename: string = "export"
) {
  // Create headers
  const headers = columns.map((col) => col.header)
  const csvHeaders = headers.join(",")

  // Create rows
  const rows = data.map((row) =>
    columns
      .map((col) => {
        const value =
          typeof col.accessor === "function"
            ? col.accessor(row)
            : row[col.accessor]
        // Escape commas and quotes
        const stringValue = String(value ?? "")
        if (stringValue.includes(",") || stringValue.includes('"')) {
          return `"${stringValue.replace(/"/g, '""')}"`
        }
        return stringValue
      })
      .join(",")
  )

  const csvContent = [csvHeaders, ...rows].join("\n")
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  link.setAttribute("href", url)
  link.setAttribute("download", `${filename}.csv`)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}

export function exportToJSON<T>(data: T[], filename: string = "export") {
  const jsonContent = JSON.stringify(data, null, 2)
  const blob = new Blob([jsonContent], { type: "application/json" })
  const link = document.createElement("a")
  const url = URL.createObjectURL(blob)
  link.setAttribute("href", url)
  link.setAttribute("download", `${filename}.json`)
  link.style.visibility = "hidden"
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
}
