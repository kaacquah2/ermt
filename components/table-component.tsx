import type React from "react"
interface Column {
  header: string
  accessor: string
  render?: (value: any, row: any) => React.ReactNode
}

interface TableProps {
  columns: Column[]
  data: any[]
  title?: string
}

export function Table({ columns, data, title }: TableProps) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      {title && <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-900">{title}</div>}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {columns.map((col) => (
                <th key={col.accessor} className="px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, idx) => (
              <tr key={idx} className="border-b border-slate-200 hover:bg-slate-50">
                {columns.map((col) => (
                  <td key={col.accessor} className="px-6 py-4 text-sm text-slate-700">
                    {col.render ? col.render(row[col.accessor], row) : row[col.accessor]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
