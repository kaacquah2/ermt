"use client"

import { useState, useEffect } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/hooks/use-toast"
import { useRouter } from "next/navigation"
import { Unlock, DollarSign, CheckCircle2, Clock } from "lucide-react"
import { StatusBadge } from "@/components/status-badge"

interface FundRelease {
  paymentId: string
  paymentNumber: string
  invoiceId: string
  invoiceNumber: string
  contractId: string
  contractNumber: string
  commodity: string
  amount: string
  currency: string
  status: string
  transactionId: string | null
  bankReference: string | null
  notes: string | null
  createdAt: string
  metadata?: {
    milestones?: Array<{
      milestone: string
      amount: number
      reference: string
      releasedAt: string
      notes?: string
    }>
    totalReleased?: number
  }
}

interface MilestoneFundReleaseProps {
  releases: FundRelease[]
  summary: {
    total: number
    readyForRelease: number
    processing: number
    totalAmount: number
  }
}

const MILESTONE_OPTIONS = [
  { value: 'contract-signed', label: 'Contract Signed' },
  { value: 'shipment-dispatched', label: 'Shipment Dispatched' },
  { value: 'shipment-in-transit', label: 'Shipment In Transit' },
  { value: 'shipment-arrived', label: 'Shipment Arrived' },
  { value: 'delivery-complete', label: 'Delivery Complete' },
  { value: 'quality-verified', label: 'Quality Verified' },
  { value: 'partial-release', label: 'Partial Release' },
]

export function MilestoneFundRelease({ releases, summary }: MilestoneFundReleaseProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [releaseDialogOpen, setReleaseDialogOpen] = useState(false)
  const [selectedRelease, setSelectedRelease] = useState<FundRelease | null>(null)
  const [releaseData, setReleaseData] = useState({
    milestone: "",
    releaseAmount: "",
    releaseReference: "",
    notes: "",
  })
  const [loading, setLoading] = useState(false)

  const openReleaseDialog = (release: FundRelease) => {
    setSelectedRelease(release)
    const totalAmount = Number(release.amount || 0)
    const released = release.metadata?.totalReleased || 0
    const remaining = totalAmount - released
    
    setReleaseData({
      milestone: "",
      releaseAmount: remaining.toString(),
      releaseReference: "",
      notes: "",
    })
    setReleaseDialogOpen(true)
  }

  const handleRelease = async () => {
    if (!selectedRelease) return

    if (!releaseData.milestone || !releaseData.releaseReference) {
      toast({
        title: "Error",
        description: "Milestone and Release Reference are required",
        variant: "destructive",
      })
      return
    }

    const releaseAmount = Number(releaseData.releaseAmount)
    if (isNaN(releaseAmount) || releaseAmount <= 0) {
      toast({
        title: "Error",
        description: "Please enter a valid release amount",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      const response = await fetch("/api/bank/fund-releases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paymentId: selectedRelease.paymentId,
          milestone: releaseData.milestone,
          releaseAmount: releaseAmount,
          releaseReference: releaseData.releaseReference,
          notes: releaseData.notes || undefined,
        }),
      })

      if (response.ok) {
        toast({
          title: "Success",
          description: "Funds released successfully",
        })
        setReleaseDialogOpen(false)
        window.location.reload()
      } else {
        const error = await response.json()
        throw new Error(error.error || "Failed to release funds")
      }
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message || "Failed to release funds",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const readyForRelease = releases.filter(r => r.status === 'confirmed')

  const getRemainingAmount = (release: FundRelease) => {
    const total = Number(release.amount || 0)
    const released = release.metadata?.totalReleased || 0
    return total - released
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Unlock className="h-5 w-5" />
            Milestone-Based Fund Release
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Summary */}
          <div className="grid grid-cols-3 gap-4 mb-6">
            <div className="p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm text-blue-600 dark:text-blue-400 mb-1">Ready for Release</p>
              <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{summary.readyForRelease}</p>
            </div>
            <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-sm text-amber-600 dark:text-amber-400 mb-1">Processing</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-300">{summary.processing}</p>
            </div>
            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-lg border">
              <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">Total</p>
              <p className="text-2xl font-bold">{summary.total}</p>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                ${summary.totalAmount.toLocaleString()}
              </p>
            </div>
          </div>

          {/* Releases Table */}
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Payment #</TableHead>
                <TableHead>Contract</TableHead>
                <TableHead>Total Amount</TableHead>
                <TableHead>Released</TableHead>
                <TableHead>Remaining</TableHead>
                <TableHead>Milestones</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {readyForRelease.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="text-center py-8 text-slate-500">
                    No payments ready for fund release
                  </TableCell>
                </TableRow>
              ) : (
                readyForRelease.map((release) => {
                  const remaining = getRemainingAmount(release)
                  const milestones = release.metadata?.milestones || []
                  
                  return (
                    <TableRow key={release.paymentId} className="hover:bg-slate-50 dark:hover:bg-slate-800">
                      <TableCell className="font-medium">{release.paymentNumber}</TableCell>
                      <TableCell>
                        <Button
                          variant="link"
                          className="p-0 h-auto"
                          onClick={() => router.push(`/contracts/${release.contractId}`)}
                        >
                          {release.contractNumber}
                        </Button>
                      </TableCell>
                      <TableCell>
                        {release.currency} {Number(release.amount).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell>
                        {release.currency} {(release.metadata?.totalReleased || 0).toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </TableCell>
                      <TableCell>
                        <span className={remaining > 0 ? 'font-semibold' : 'text-green-600'}>
                          {release.currency} {remaining.toLocaleString(undefined, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {milestones.map((m, idx) => (
                            <Badge key={idx} variant="outline" className="text-xs">
                              {MILESTONE_OPTIONS.find(o => o.value === m.milestone)?.label || m.milestone}
                            </Badge>
                          ))}
                          {milestones.length === 0 && (
                            <span className="text-slate-400 text-sm">None</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={release.status} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => openReleaseDialog(release)}
                          disabled={remaining <= 0}
                        >
                          <Unlock className="h-4 w-4 mr-1" />
                          Release Funds
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Release Dialog */}
      <Dialog open={releaseDialogOpen} onOpenChange={setReleaseDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Release Funds</DialogTitle>
            <DialogDescription>
              {selectedRelease && (
                <>Payment: {selectedRelease.paymentNumber} • {selectedRelease.commodity}</>
              )}
            </DialogDescription>
          </DialogHeader>
          {selectedRelease && (
            <div className="space-y-4">
              <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-md">
                <h4 className="font-semibold mb-2">Payment Details</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Total Amount:</span>
                    <span className="ml-2 font-medium">
                      {selectedRelease.currency} {Number(selectedRelease.amount).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-600 dark:text-slate-400">Already Released:</span>
                    <span className="ml-2 font-medium">
                      {selectedRelease.currency} {(selectedRelease.metadata?.totalReleased || 0).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-slate-600 dark:text-slate-400">Remaining:</span>
                    <span className="ml-2 font-medium text-green-600">
                      {selectedRelease.currency} {getRemainingAmount(selectedRelease).toLocaleString(undefined, {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <Label htmlFor="milestone">Milestone *</Label>
                <Select
                  value={releaseData.milestone}
                  onValueChange={(value) => setReleaseData({ ...releaseData, milestone: value })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Select milestone" />
                  </SelectTrigger>
                  <SelectContent>
                    {MILESTONE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <Label htmlFor="releaseAmount">Release Amount *</Label>
                <Input
                  id="releaseAmount"
                  type="number"
                  step="0.01"
                  value={releaseData.releaseAmount}
                  onChange={(e) => setReleaseData({ ...releaseData, releaseAmount: e.target.value })}
                  placeholder="Enter amount to release"
                  className="mt-1"
                  max={getRemainingAmount(selectedRelease)}
                  required
                />
                <p className="text-sm text-slate-500 mt-1">
                  Maximum: {selectedRelease.currency} {getRemainingAmount(selectedRelease).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </p>
              </div>

              <div>
                <Label htmlFor="releaseReference">Release Reference *</Label>
                <Input
                  id="releaseReference"
                  value={releaseData.releaseReference}
                  onChange={(e) => setReleaseData({ ...releaseData, releaseReference: e.target.value })}
                  placeholder="Enter bank reference for this release"
                  className="mt-1"
                  required
                />
                <p className="text-sm text-slate-500 mt-1">
                  Your internal reference for this fund release transaction
                </p>
              </div>

              <div>
                <Label htmlFor="releaseNotes">Notes</Label>
                <Textarea
                  id="releaseNotes"
                  value={releaseData.notes}
                  onChange={(e) => setReleaseData({ ...releaseData, notes: e.target.value })}
                  placeholder="Add any notes about this release..."
                  className="mt-1"
                  rows={3}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReleaseDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleRelease}
              disabled={loading || !releaseData.milestone || !releaseData.releaseReference || !releaseData.releaseAmount}
            >
              {loading ? "Releasing..." : "Release Funds"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
