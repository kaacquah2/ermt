"use client"

import { CustomReportBuilder } from "@/components/custom-report-builder"
import { Breadcrumb } from "@/components/breadcrumb"

export default function CustomReportPage() {
  return (
    <div className="space-y-6">
      <Breadcrumb
        items={[
          { label: "Reports", href: "/reports" },
          { label: "Custom Report Builder" },
        ]}
      />
      <div>
        <h1 className="text-3xl font-bold text-slate-900">Custom Report Builder</h1>
        <p className="text-slate-600 mt-1">Create custom reports with your selected data and filters</p>
      </div>
      <CustomReportBuilder />
    </div>
  )
}
