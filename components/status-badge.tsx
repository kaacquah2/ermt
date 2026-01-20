interface StatusBadgeProps {
  status: string
  variant?: "default" | "success" | "warning" | "danger" | "info"
  className?: string
}

export function StatusBadge({ status, variant = "default", className = "" }: StatusBadgeProps) {
  const variants = {
    default: "bg-slate-100 text-slate-800",
    success: "bg-green-100 text-green-800",
    warning: "bg-amber-100 text-amber-800",
    danger: "bg-red-100 text-red-800",
    info: "bg-blue-100 text-blue-800",
  }

  const statusColors: Record<string, "default" | "success" | "warning" | "danger" | "info"> = {
    active: "success",
    pending: "warning",
    "pending_approval": "warning",
    shipped: "info",
    delivered: "success",
    "in-transit": "info",
    "customs-clearance": "warning",
    paid: "success",
    "partially-paid": "warning",
    completed: "success",
    cancelled: "danger",
    approved: "success",
    "approved_by_manager": "info",
    rejected: "danger",
    "security_cleared": "success",
    provisioned: "info",
    "requires-changes": "warning",
  }

  const variantClass = variants[statusColors[status] || variant]

  return (
    <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${variantClass} ${className}`}>
      {status.replace("-", " ").charAt(0).toUpperCase() + status.replace("-", " ").slice(1)}
    </span>
  )
}
