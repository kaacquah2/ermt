"use client"

import { useState, useMemo, useEffect } from "react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Calendar } from "@/components/ui/calendar"
import {
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  X,
  Download,
  MoreVertical,
  Columns,
  Filter,
  Save,
  Trash2,
} from "lucide-react"
import { format } from "date-fns"
import { storage, STORAGE_KEYS } from "@/lib/storage"

interface Column<T> {
  header: string
  accessor: keyof T | string
  render?: (value: any, row: T) => React.ReactNode
  sortable?: boolean
  filterable?: boolean
  filterType?: "text" | "select" | "date" | "dateRange"
  filterOptions?: Array<{ label: string; value: string }>
  hideable?: boolean
  defaultVisible?: boolean
}

interface RowAction<T> {
  label: string
  icon?: React.ReactNode
  onClick: (row: T) => void
  variant?: "default" | "destructive"
}

interface BulkAction<T> {
  label: string
  icon?: React.ReactNode
  onClick: (selectedRows: T[]) => void
  variant?: "default" | "destructive"
}

interface FilterPreset {
  id: string
  name: string
  filters: Record<string, any>
  searchTerm?: string
}

const EMPTY_FILTER_PRESETS: FilterPreset[] = []

function setsEqual<T>(a: Set<T>, b: Set<T>) {
  if (a === b) return true
  if (a.size !== b.size) return false
  for (const v of a) if (!b.has(v)) return false
  return true
}

function filterPresetsEqual(a: FilterPreset[], b: FilterPreset[]) {
  if (a === b) return true
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    const ap = a[i]
    const bp = b[i]
    if (ap.id !== bp.id) return false
    if (ap.name !== bp.name) return false
  }
  return true
}

function mergePresetsById(presets: FilterPreset[]) {
  const map = new Map<string, FilterPreset>()
  for (const p of presets) map.set(p.id, p)
  return Array.from(map.values())
}

interface EnhancedTableProps<T> {
  columns: Column<T>[]
  data: T[]
  title?: string
  searchable?: boolean
  searchPlaceholder?: string
  filterable?: boolean
  pagination?: boolean
  pageSize?: number
  sortable?: boolean
  emptyMessage?: string
  onRowClick?: (row: T) => void
  exportable?: boolean
  exportFilename?: string
  selectable?: boolean
  rowActions?: (row: T) => RowAction<T>[]
  bulkActions?: BulkAction<T>[]
  getRowId?: (row: T) => string | number
  enableColumnVisibility?: boolean
  enableFilterPresets?: boolean
  filterPresets?: FilterPreset[]
  onSaveFilterPreset?: (preset: Omit<FilterPreset, "id">) => void
  onDeleteFilterPreset?: (presetId: string) => void
}

type SortDirection = "asc" | "desc" | null

export function EnhancedTable<T extends Record<string, any>>({
  columns,
  data,
  title,
  searchable = true,
  searchPlaceholder = "Search...",
  filterable = true,
  pagination = true,
  pageSize = 10,
  sortable = true,
  emptyMessage = "No data available",
  onRowClick,
  exportable = true,
  exportFilename = "export",
  selectable = false,
  rowActions,
  bulkActions,
  getRowId = (row) => (row as any).id || JSON.stringify(row),
  enableColumnVisibility = true,
  enableFilterPresets = true,
  filterPresets = EMPTY_FILTER_PRESETS,
  onSaveFilterPreset,
  onDeleteFilterPreset,
}: EnhancedTableProps<T>) {
  // Generate a unique key for this table based on title or first column
  const tableKey = String(title ?? columns[0]?.accessor ?? "table")
  const storageKey = `${tableKey}-columns`
  const filterStorageKey = `${tableKey}-filters`

  const columnsSignature = useMemo(() => {
    return columns
      .map((c) => `${String(c.accessor)}:${c.defaultVisible !== false ? 1 : 0}`)
      .join("|")
  }, [columns])

  const [searchTerm, setSearchTerm] = useState("")
  const [currentPage, setCurrentPage] = useState(1)
  const [sortColumn, setSortColumn] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<SortDirection>(null)
  const [filters, setFilters] = useState<Record<string, any>>({})
  const [selectedRows, setSelectedRows] = useState<Set<string | number>>(new Set())
  const [visibleColumns, setVisibleColumns] = useState<Set<string>>(
    new Set(columns.filter((col) => col.defaultVisible !== false).map((col) => col.accessor as string))
  )
  const [dateRangeFilters, setDateRangeFilters] = useState<Record<string, { from?: Date; to?: Date }>>({})
  const [savedFilterPresets, setSavedFilterPresets] = useState<FilterPreset[]>(filterPresets)

  // Initialize visible columns from storage
  useEffect(() => {
    if (enableColumnVisibility) {
      const savedColumns = storage.get<string[]>(`${STORAGE_KEYS.TABLE_COLUMNS}-${storageKey}`)
      const allAccessors = new Set(columns.map((c) => String(c.accessor)))
      const defaultVisible = new Set(
        columns.filter((col) => col.defaultVisible !== false).map((col) => String(col.accessor))
      )

      let next = new Set<string>()
      if (savedColumns && savedColumns.length > 0) {
        for (const c of savedColumns) {
          if (allAccessors.has(c)) next.add(c)
        }
        // If new columns were added later, include those that are defaultVisible.
        for (const c of defaultVisible) next.add(c)
        if (next.size === 0) next = defaultVisible
      } else {
        next = defaultVisible
      }

      setVisibleColumns((prev) => (setsEqual(prev, next) ? prev : next))
    }
  }, [columnsSignature, enableColumnVisibility, storageKey])

  // Load saved filter presets from storage
  useEffect(() => {
    if (enableFilterPresets) {
      const saved = storage.get<FilterPreset[]>(`${STORAGE_KEYS.SAVED_FILTERS}-${filterStorageKey}`, [])
      const combined =
        saved && saved.length > 0 ? mergePresetsById([...filterPresets, ...saved]) : filterPresets

      setSavedFilterPresets((prev) => (filterPresetsEqual(prev, combined) ? prev : combined))
    }
  }, [filterPresets, enableFilterPresets, filterStorageKey])

  // Save visible columns to storage when they change
  useEffect(() => {
    if (enableColumnVisibility && visibleColumns.size > 0) {
      storage.set(`${STORAGE_KEYS.TABLE_COLUMNS}-${storageKey}`, Array.from(visibleColumns))
    }
  }, [visibleColumns, enableColumnVisibility, storageKey])

  const visibleColumnsList = useMemo(() => {
    return columns.filter((col) => visibleColumns.has(col.accessor as string))
  }, [columns, visibleColumns])

  // Filter data
  const filteredData = useMemo(() => {
    let result = [...data]

    // Apply search
    if (searchTerm) {
      result = result.filter((row) =>
        visibleColumnsList.some((col) => {
          const value = row[col.accessor]
          return value?.toString().toLowerCase().includes(searchTerm.toLowerCase())
        })
      )
    }

    // Apply column filters
    Object.entries(filters).forEach(([key, value]) => {
      if (value && value !== "") {
        result = result.filter((row) => {
          const rowValue = row[key]
          if (rowValue === null || rowValue === undefined) return false
          return rowValue?.toString().toLowerCase().includes(value.toLowerCase())
        })
      }
    })

    // Apply date range filters
    Object.entries(dateRangeFilters).forEach(([key, range]) => {
      if (range.from || range.to) {
        result = result.filter((row) => {
          const rowValue = row[key]
          if (!rowValue) return false
          const rowDate = new Date(rowValue)
          if (range.from && rowDate < range.from) return false
          if (range.to) {
            const toDate = new Date(range.to)
            toDate.setHours(23, 59, 59, 999)
            if (rowDate > toDate) return false
          }
          return true
        })
      }
    })

    return result
  }, [data, searchTerm, filters, dateRangeFilters, visibleColumnsList])

  // Sort data
  const sortedData = useMemo(() => {
    if (!sortColumn || !sortDirection) return filteredData

    return [...filteredData].sort((a, b) => {
      const aValue = a[sortColumn]
      const bValue = b[sortColumn]

      if (aValue === null || aValue === undefined) return 1
      if (bValue === null || bValue === undefined) return -1

      if (typeof aValue === "number" && typeof bValue === "number") {
        return sortDirection === "asc" ? aValue - bValue : bValue - aValue
      }

      const aStr = aValue.toString().toLowerCase()
      const bStr = bValue.toString().toLowerCase()

      if (sortDirection === "asc") {
        return aStr.localeCompare(bStr)
      } else {
        return bStr.localeCompare(aStr)
      }
    })
  }, [filteredData, sortColumn, sortDirection])

  // Paginate data
  const paginatedData = useMemo(() => {
    if (!pagination) return sortedData
    const startIndex = (currentPage - 1) * pageSize
    return sortedData.slice(startIndex, startIndex + pageSize)
  }, [sortedData, currentPage, pageSize, pagination])

  const totalPages = Math.ceil(sortedData.length / pageSize)

  const handleSort = (columnKey: string) => {
    if (!sortable) return

    if (sortColumn === columnKey) {
      if (sortDirection === "asc") {
        setSortDirection("desc")
      } else if (sortDirection === "desc") {
        setSortColumn(null)
        setSortDirection(null)
      } else {
        setSortDirection("asc")
      }
    } else {
      setSortColumn(columnKey)
      setSortDirection("asc")
    }
  }

  const clearFilters = () => {
    setSearchTerm("")
    setFilters({})
    setDateRangeFilters({})
    setCurrentPage(1)
  }

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allIds = new Set(paginatedData.map((row) => getRowId(row)))
      setSelectedRows(allIds)
    } else {
      setSelectedRows(new Set())
    }
  }

  const handleSelectRow = (rowId: string | number, checked: boolean) => {
    const newSelected = new Set(selectedRows)
    if (checked) {
      newSelected.add(rowId)
    } else {
      newSelected.delete(rowId)
    }
    setSelectedRows(newSelected)
  }

  const selectedRowsData = useMemo(() => {
    return sortedData.filter((row) => selectedRows.has(getRowId(row)))
  }, [sortedData, selectedRows, getRowId])

  const allSelected = paginatedData.length > 0 && paginatedData.every((row) => selectedRows.has(getRowId(row)))
  const someSelected = paginatedData.some((row) => selectedRows.has(getRowId(row)))

  const handleExportCSV = () => {
    const exportData = sortedData.map((row) => {
      const exportRow: any = {}
      visibleColumnsList.forEach((col) => {
        const value = row[col.accessor]
        if (col.render) {
          const rendered = col.render(value, row)
          exportRow[col.header] =
            typeof rendered === "string"
              ? rendered
              : typeof rendered === "object" && rendered !== null
              ? JSON.stringify(rendered)
              : String(value ?? "")
        } else {
          exportRow[col.header] = value ?? ""
        }
      })
      return exportRow
    })

    const headers = visibleColumnsList.map((col) => col.header)
    const csvHeaders = headers.join(",")
    const rows = exportData.map((row) =>
      headers
        .map((header) => {
          const value = String(row[header] ?? "")
          if (value.includes(",") || value.includes('"') || value.includes("\n")) {
            return `"${value.replace(/"/g, '""')}"`
          }
          return value
        })
        .join(",")
    )

    const csvContent = [csvHeaders, ...rows].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    const url = URL.createObjectURL(blob)
    link.setAttribute("href", url)
    link.setAttribute("download", `${exportFilename}.csv`)
    link.style.visibility = "hidden"
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const applyFilterPreset = (preset: FilterPreset) => {
    setFilters(preset.filters)
    if (preset.searchTerm) {
      setSearchTerm(preset.searchTerm)
    }
    setCurrentPage(1)
  }

  const saveCurrentFiltersAsPreset = () => {
    const presetName = prompt("Enter a name for this filter preset:")
    if (presetName) {
      const newPreset: FilterPreset = {
        id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        name: presetName,
        filters,
        searchTerm: searchTerm || undefined,
      }
      
      // Save to storage
      const updated = [...savedFilterPresets, newPreset]
      setSavedFilterPresets(updated)
      storage.set(`${STORAGE_KEYS.SAVED_FILTERS}-${filterStorageKey}`, updated)
      
      // Call callback if provided
      if (onSaveFilterPreset) {
        onSaveFilterPreset({
          name: presetName,
          filters,
          searchTerm: searchTerm || undefined,
        })
      }
    }
  }

  const handleDeleteFilterPreset = (presetId: string) => {
    const updated = savedFilterPresets.filter(p => p.id !== presetId)
    setSavedFilterPresets(updated)
    storage.set(`${STORAGE_KEYS.SAVED_FILTERS}-${filterStorageKey}`, updated)
    
    if (onDeleteFilterPreset) {
      onDeleteFilterPreset(presetId)
    }
  }

  const getSortIcon = (columnKey: string) => {
    if (sortColumn !== columnKey) {
      return <ArrowUpDown className="ml-1 h-3 w-3 opacity-50" />
    }
    if (sortDirection === "asc") {
      return <ArrowUp className="ml-1 h-3 w-3" />
    }
    return <ArrowDown className="ml-1 h-3 w-3" />
  }

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden">
      {/* Header */}
      {(title || searchable || filterable) && (
        <div className="px-6 py-4 border-b border-slate-200 space-y-4">
          {title && <h3 className="font-semibold text-slate-900">{title}</h3>}
          
          {/* Search and Filters */}
          <div className="flex flex-wrap gap-4">
            {searchable && (
              <div className="flex-1 min-w-[200px]">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <Input
                    placeholder={searchPlaceholder}
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value)
                      setCurrentPage(1)
                    }}
                    className="pl-9"
                  />
                </div>
              </div>
            )}

            {filterable &&
              columns
                .filter((col) => col.filterable)
                .map((col) => {
                  if (col.filterType === "select" && col.filterOptions) {
                    return (
                      <Select
                        key={col.accessor as string}
                        value={filters[col.accessor as string] || ""}
                        onValueChange={(value) => {
                          setFilters((prev) => ({
                            ...prev,
                            [col.accessor as string]: value,
                          }))
                          setCurrentPage(1)
                        }}
                      >
                        <SelectTrigger className="w-[180px]">
                          <SelectValue placeholder={`Filter ${col.header}`} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="">All</SelectItem>
                          {col.filterOptions.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )
                  }
                  if (col.filterType === "dateRange") {
                    const range = dateRangeFilters[col.accessor as string] || {}
                    return (
                      <Popover key={col.accessor as string}>
                        <PopoverTrigger asChild>
                          <Button variant="outline" className="w-[280px] justify-start text-left font-normal">
                            <Filter className="mr-2 h-4 w-4" />
                            {range.from ? (
                              range.to ? (
                                <>
                                  {format(range.from, "LLL dd, y")} - {format(range.to, "LLL dd, y")}
                                </>
                              ) : (
                                format(range.from, "LLL dd, y")
                              )
                            ) : (
                              <span>Filter {col.header}</span>
                            )}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0" align="start">
                          <Calendar
                            initialFocus
                            mode="range"
                            defaultMonth={range.from}
                            selected={{ from: range.from, to: range.to }}
                            onSelect={(range) => {
                              setDateRangeFilters((prev) => ({
                                ...prev,
                                [col.accessor as string]: range || {},
                              }))
                              setCurrentPage(1)
                            }}
                            numberOfMonths={2}
                          />
                        </PopoverContent>
                      </Popover>
                    )
                  }
                  return null
                })}

            {/* Filter Presets */}
            {enableFilterPresets && savedFilterPresets.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" className="min-h-[44px] min-w-[44px] touch-manipulation">
                    <Filter className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Presets</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuLabel>Saved Filters</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {savedFilterPresets.map((preset) => (
                    <DropdownMenuItem
                      key={preset.id}
                      onClick={(e) => {
                        e.stopPropagation()
                        applyFilterPreset(preset)
                      }}
                      className="flex items-center justify-between"
                    >
                      <span>{preset.name}</span>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0 hover:bg-destructive/10 hover:text-destructive"
                        onClick={(e) => {
                          e.stopPropagation()
                          handleDeleteFilterPreset(preset.id)
                        }}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </DropdownMenuItem>
                  ))}
                  {onSaveFilterPreset && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={saveCurrentFiltersAsPreset}>
                        <Save className="h-4 w-4 mr-2" />
                        Save Current Filters
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            
            {/* Save Filter Preset Button (if no presets exist yet) */}
            {enableFilterPresets && savedFilterPresets.length === 0 && onSaveFilterPreset && (
              <Button
                variant="outline"
                size="sm"
                onClick={saveCurrentFiltersAsPreset}
                className="min-h-[44px] min-w-[44px] touch-manipulation"
              >
                <Save className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Save Filters</span>
              </Button>
            )}

            {(searchTerm || Object.values(filters).some((v) => v) || Object.keys(dateRangeFilters).length > 0) && (
              <Button 
                variant="outline" 
                size="sm" 
                onClick={clearFilters}
                className="min-h-[44px] min-w-[44px] touch-manipulation"
              >
                <X className="h-4 w-4 mr-1" />
                <span className="hidden sm:inline">Clear</span>
              </Button>
            )}

            {enableColumnVisibility && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm"
                    className="min-h-[44px] min-w-[44px] touch-manipulation"
                  >
                    <Columns className="h-4 w-4 sm:mr-2" />
                    <span className="hidden sm:inline">Columns</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuLabel>Toggle Columns</DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  {columns
                    .filter((col) => col.hideable !== false)
                    .map((col) => (
                      <DropdownMenuCheckboxItem
                        key={col.accessor as string}
                        checked={visibleColumns.has(col.accessor as string)}
                        onCheckedChange={(checked) => {
                          const newVisible = new Set(visibleColumns)
                          if (checked) {
                            newVisible.add(col.accessor as string)
                          } else {
                            newVisible.delete(col.accessor as string)
                          }
                          setVisibleColumns(newVisible)
                        }}
                      >
                        {col.header}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {exportable && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportCSV}
                className="min-h-[44px] min-w-[44px] touch-manipulation"
              >
                <Download className="h-4 w-4 sm:mr-1" />
                <span className="hidden sm:inline">Export CSV</span>
              </Button>
            )}
          </div>

          {/* Bulk Actions */}
          {selectable && selectedRows.size > 0 && bulkActions && bulkActions.length > 0 && (
            <div className="flex items-center gap-2 pt-2 border-t">
              <span className="text-sm text-slate-600">
                {selectedRows.size} selected
              </span>
              {bulkActions.map((action, idx) => (
                <Button
                  key={idx}
                  variant={action.variant === "destructive" ? "destructive" : "outline"}
                  size="sm"
                  onClick={() => action.onClick(selectedRowsData)}
                  className="min-h-[44px] min-w-[44px] touch-manipulation"
                >
                  {action.icon && <span className="sm:mr-1">{action.icon}</span>}
                  <span className="hidden sm:inline">{action.label}</span>
                </Button>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedRows(new Set())}
                className="min-h-[44px] min-w-[44px] touch-manipulation"
              >
                <span className="hidden sm:inline">Clear Selection</span>
                <span className="sm:hidden">Clear</span>
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Table */}
      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <div className="inline-block min-w-full align-middle">
          <div className="overflow-hidden">
            <table className="w-full min-w-[640px]">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
              {selectable && (
                <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 w-12">
                  <Checkbox
                    checked={allSelected}
                    onCheckedChange={handleSelectAll}
                    aria-label="Select all"
                  />
                </th>
              )}
              {visibleColumnsList.map((col) => (
                <th
                  key={col.accessor as string}
                  className={`px-6 py-3 text-left text-xs font-semibold text-slate-700 uppercase ${
                    col.sortable !== false && sortable ? "cursor-pointer hover:bg-slate-100" : ""
                  }`}
                  onClick={() => col.sortable !== false && sortable && handleSort(col.accessor as string)}
                >
                  <div className="flex items-center">
                    {col.header}
                    {col.sortable !== false && sortable && getSortIcon(col.accessor as string)}
                  </div>
                </th>
              ))}
              {rowActions && <th className="px-6 py-3 text-left text-xs font-semibold text-slate-700 w-12"></th>}
            </tr>
          </thead>
          <tbody>
            {paginatedData.length === 0 ? (
              <tr>
                <td colSpan={visibleColumnsList.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0)} className="px-6 py-12">
                  <div className="text-center text-slate-500 dark:text-slate-400">
                    {emptyMessage}
                  </div>
                </td>
              </tr>
            ) : (
              paginatedData.map((row, idx) => {
                const rowId = getRowId(row)
                const isSelected = selectedRows.has(rowId)
                const actions = rowActions ? rowActions(row) : []
                return (
                  <tr
                    key={idx}
                    className={`border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors ${
                      onRowClick ? "cursor-pointer" : ""
                    } ${isSelected ? "bg-slate-100 dark:bg-slate-800" : ""}`}
                    onClick={(e) => {
                      if (!(e.target as HTMLElement).closest("button") && !(e.target as HTMLElement).closest("input")) {
                        onRowClick?.(row)
                      }
                    }}
                    role={onRowClick ? "button" : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (onRowClick && (e.key === "Enter" || e.key === " ")) {
                        e.preventDefault()
                        onRowClick(row)
                      }
                    }}
                  >
                    {selectable && (
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSelected}
                          onCheckedChange={(checked) => handleSelectRow(rowId, checked as boolean)}
                          aria-label="Select row"
                        />
                      </td>
                    )}
                    {visibleColumnsList.map((col) => (
                      <td key={col.accessor as string} className="px-6 py-4 text-sm text-slate-700">
                        {col.render
                          ? col.render(row[col.accessor], row)
                          : row[col.accessor]?.toString() || "-"}
                      </td>
                    ))}
                    {rowActions && actions.length > 0 && (
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="min-h-[44px] min-w-[44px] p-0 touch-manipulation"
                            >
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {actions.map((action, actionIdx) => (
                              <DropdownMenuItem
                                key={actionIdx}
                                onClick={() => action.onClick(row)}
                                variant={action.variant}
                                className="min-h-[44px] touch-manipulation"
                              >
                                {action.icon && <span className="mr-2">{action.icon}</span>}
                                {action.label}
                              </DropdownMenuItem>
                            ))}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    )}
                  </tr>
                )
              })
            )}
          </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Pagination */}
      {pagination && totalPages > 1 && (
        <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-between">
          <div className="text-sm text-slate-600">
            Showing {(currentPage - 1) * pageSize + 1} to{" "}
            {Math.min(currentPage * pageSize, sortedData.length)} of {sortedData.length} results
            {selectable && selectedRows.size > 0 && (
              <span className="ml-2">({selectedRows.size} selected)</span>
            )}
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum: number
                if (totalPages <= 5) {
                  pageNum = i + 1
                } else if (currentPage <= 3) {
                  pageNum = i + 1
                } else if (currentPage >= totalPages - 2) {
                  pageNum = totalPages - 4 + i
                } else {
                  pageNum = currentPage - 2 + i
                }

                return (
                  <Button
                    key={pageNum}
                    variant={currentPage === pageNum ? "default" : "outline"}
                    size="sm"
                    onClick={() => setCurrentPage(pageNum)}
                    className="min-w-[40px]"
                  >
                    {pageNum}
                  </Button>
                )
              })}
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Results count when not paginated */}
      {!pagination && sortedData.length > 0 && (
        <div className="px-6 py-4 border-t border-slate-200 text-sm text-slate-600">
          Showing {sortedData.length} result{sortedData.length !== 1 ? "s" : ""}
        </div>
      )}
    </div>
  )
}
