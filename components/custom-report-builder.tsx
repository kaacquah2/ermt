"use client"

import { useState } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Checkbox } from "@/components/ui/checkbox"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Input } from "@/components/ui/input"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { CalendarIcon, Download, Save, Plus, X } from "lucide-react"
import { format as formatDate } from "date-fns"
import { useToast } from "@/hooks/use-toast"
import { cn } from "@/lib/utils"

interface ReportField {
  id: string
  label: string
  type: "contracts" | "shipments" | "invoices" | "payments" | "buyers" | "producers"
  fields: string[]
}

const availableFields: ReportField[] = [
  {
    id: "contracts",
    label: "Contracts",
    type: "contracts",
    fields: ["contractNumber", "status", "commodity", "quantity", "value", "buyer", "producer", "createdAt"],
  },
  {
    id: "shipments",
    label: "Shipments",
    type: "shipments",
    fields: ["shipmentNumber", "status", "origin", "destination", "quantity", "createdAt"],
  },
  {
    id: "invoices",
    label: "Invoices",
    type: "invoices",
    fields: ["invoiceNumber", "status", "amount", "dueDate", "buyer", "createdAt"],
  },
  {
    id: "payments",
    label: "Payments",
    type: "payments",
    fields: ["amount", "method", "status", "paymentDate", "invoice", "createdAt"],
  },
]

export function CustomReportBuilder() {
  const [selectedTypes, setSelectedTypes] = useState<string[]>([])
  const [selectedFields, setSelectedFields] = useState<Record<string, string[]>>({})
  const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({})
  const [filters, setFilters] = useState<Record<string, any>>({})
  const [reportName, setReportName] = useState("")
  const [format, setFormat] = useState<"csv" | "pdf" | "excel">("csv")
  const { toast } = useToast()

  const handleTypeToggle = (typeId: string) => {
    setSelectedTypes((prev) =>
      prev.includes(typeId) ? prev.filter((id) => id !== typeId) : [...prev, typeId]
    )
    if (!selectedTypes.includes(typeId)) {
      setSelectedFields((prev) => ({
        ...prev,
        [typeId]: availableFields.find((f) => f.id === typeId)?.fields || [],
      }))
    } else {
      setSelectedFields((prev) => {
        const newFields = { ...prev }
        delete newFields[typeId]
        return newFields
      })
    }
  }

  const handleFieldToggle = (typeId: string, field: string) => {
    setSelectedFields((prev) => {
      const currentFields = prev[typeId] || []
      return {
        ...prev,
        [typeId]: currentFields.includes(field)
          ? currentFields.filter((f) => f !== field)
          : [...currentFields, field],
      }
    })
  }

  const handleGenerateReport = async () => {
    if (selectedTypes.length === 0) {
      toast({
        title: "Error",
        description: "Please select at least one data type",
        variant: "destructive",
      })
      return
    }

    try {
      const response = await fetch("/api/export/custom-report", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          types: selectedTypes,
          fields: selectedFields,
          dateRange,
          filters,
          format,
        }),
      })

      if (response.ok) {
        const blob = await response.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = `custom-report-${new Date().toISOString().split("T")[0]}.${format}`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)

        toast({
          title: "Success",
          description: "Report generated successfully",
        })
      } else {
        toast({
          title: "Error",
          description: "Failed to generate report",
          variant: "destructive",
        })
      }
    } catch (error) {
      console.error("Error generating report:", error)
      toast({
        title: "Error",
        description: "Failed to generate report",
        variant: "destructive",
      })
    }
  }

  const handleSaveReport = () => {
    if (!reportName.trim()) {
      toast({
        title: "Error",
        description: "Please enter a report name",
        variant: "destructive",
      })
      return
    }

    // Save report configuration to localStorage or API
    const reportConfig = {
      name: reportName,
      types: selectedTypes,
      fields: selectedFields,
      dateRange,
      filters,
      format,
      createdAt: new Date().toISOString(),
    }

    const savedReports = JSON.parse(localStorage.getItem("savedReports") || "[]")
    savedReports.push(reportConfig)
    localStorage.setItem("savedReports", JSON.stringify(savedReports))

    toast({
      title: "Success",
      description: "Report saved successfully",
    })
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Custom Report Builder</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Report Name */}
          <div>
            <Label htmlFor="report-name">Report Name</Label>
            <Input
              id="report-name"
              value={reportName}
              onChange={(e) => setReportName(e.target.value)}
              placeholder="My Custom Report"
            />
          </div>

          {/* Data Types */}
          <div>
            <Label>Select Data Types</Label>
            <div className="grid grid-cols-2 gap-4 mt-2">
              {availableFields.map((field) => (
                <div key={field.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={field.id}
                    checked={selectedTypes.includes(field.id)}
                    onCheckedChange={() => handleTypeToggle(field.id)}
                  />
                  <Label htmlFor={field.id} className="cursor-pointer">
                    {field.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Field Selection */}
          {selectedTypes.map((typeId) => {
            const fieldConfig = availableFields.find((f) => f.id === typeId)
            if (!fieldConfig) return null

            return (
              <Card key={typeId}>
                <CardHeader>
                  <CardTitle className="text-lg">{fieldConfig.label} Fields</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 gap-3">
                    {fieldConfig.fields.map((field) => (
                      <div key={field} className="flex items-center space-x-2">
                        <Checkbox
                          id={`${typeId}-${field}`}
                          checked={selectedFields[typeId]?.includes(field) || false}
                          onCheckedChange={() => handleFieldToggle(typeId, field)}
                        />
                        <Label htmlFor={`${typeId}-${field}`} className="cursor-pointer capitalize">
                          {field.replace(/([A-Z])/g, " $1").trim()}
                        </Label>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}

          {/* Date Range */}
          <div>
            <Label>Date Range</Label>
            <div className="flex gap-2 mt-2">
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !dateRange.from && "text-slate-500")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange.from ? formatDate(dateRange.from, "PPP") : "From date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dateRange.from}
                    onSelect={(date) => setDateRange((prev) => ({ ...prev, from: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn("w-full justify-start text-left font-normal", !dateRange.to && "text-slate-500")}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {dateRange.to ? formatDate(dateRange.to, "PPP") : "To date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0">
                  <Calendar
                    mode="single"
                    selected={dateRange.to}
                    onSelect={(date) => setDateRange((prev) => ({ ...prev, to: date }))}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          {/* Export Format */}
          <div>
            <Label>Export Format</Label>
            <Select value={format} onValueChange={(value: "csv" | "pdf" | "excel") => setFormat(value)}>
              <SelectTrigger className="mt-2">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="csv">CSV</SelectItem>
                <SelectItem value="pdf">PDF</SelectItem>
                <SelectItem value="excel">Excel</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Actions */}
          <div className="flex gap-2">
            <Button onClick={handleGenerateReport}>
              <Download className="mr-2 h-4 w-4" />
              Generate Report
            </Button>
            <Button variant="outline" onClick={handleSaveReport}>
              <Save className="mr-2 h-4 w-4" />
              Save Report
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
