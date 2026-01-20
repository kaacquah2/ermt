"use client"

import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/hooks/use-toast"
import { Calendar } from "@/components/ui/calendar"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { CalendarIcon, CheckCircle2 } from "lucide-react"
import { format } from "date-fns"
import { cn } from "@/lib/utils"

interface DeliveryConfirmationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  shipmentId: string
  shipmentNumber: string
  onConfirm: () => void
}

export function DeliveryConfirmationDialog({
  open,
  onOpenChange,
  shipmentId,
  shipmentNumber,
  onConfirm,
}: DeliveryConfirmationDialogProps) {
  const [deliveryDate, setDeliveryDate] = useState<Date | undefined>(new Date())
  const [deliveryTime, setDeliveryTime] = useState(
    new Date().toTimeString().slice(0, 5)
  )
  const [recipientName, setRecipientName] = useState("")
  const [recipientSignature, setRecipientSignature] = useState("")
  const [notes, setNotes] = useState("")
  const [loading, setLoading] = useState(false)
  const { toast } = useToast()

  const handleConfirm = async () => {
    if (!deliveryDate) {
      toast({
        title: "Validation Error",
        description: "Please select a delivery date",
        variant: "destructive",
      })
      return
    }

    if (!recipientName.trim()) {
      toast({
        title: "Validation Error",
        description: "Please enter recipient name",
        variant: "destructive",
      })
      return
    }

    setLoading(true)
    try {
      // Combine date and time
      const [hours, minutes] = deliveryTime.split(":").map(Number)
      const deliveryDateTime = new Date(deliveryDate)
      deliveryDateTime.setHours(hours, minutes, 0, 0)

      // Update shipment with delivery confirmation
      const response = await fetch(`/api/shipments/${shipmentId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "delivered",
          actualArrival: deliveryDateTime.toISOString(),
        }),
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Failed to confirm delivery")
      }

      // Create delivery confirmation document/note
      const confirmationNote = `Delivery Confirmed
Shipment: ${shipmentNumber}
Delivery Date: ${format(deliveryDateTime, "PPP 'at' p")}
Recipient: ${recipientName}
${recipientSignature ? `Signature: ${recipientSignature}` : ""}
${notes ? `Notes: ${notes}` : ""}
Confirmed by: Logistics Officer
Confirmed at: ${new Date().toISOString()}`

      // Optionally create a document for this confirmation
      // For now, we'll just log it or could store it in a notes field
      console.log("Delivery Confirmation:", confirmationNote)

      toast({
        title: "Success",
        description: "Delivery confirmed successfully",
      })

      onConfirm()
      onOpenChange(false)

      // Reset form
      setDeliveryDate(new Date())
      setDeliveryTime(new Date().toTimeString().slice(0, 5))
      setRecipientName("")
      setRecipientSignature("")
      setNotes("")
    } catch (error) {
      console.error("Error confirming delivery:", error)
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to confirm delivery",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            Confirm Delivery
          </DialogTitle>
          <DialogDescription>
            Confirm that shipment {shipmentNumber} has been delivered. This will update the shipment status to "delivered".
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Delivery Date */}
          <div className="space-y-2">
            <Label className="text-sm font-medium">Delivery Date *</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal",
                    !deliveryDate && "text-slate-500"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {deliveryDate ? (
                    format(deliveryDate, "PPP")
                  ) : (
                    <span>Pick a date</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={deliveryDate}
                  onSelect={setDeliveryDate}
                  disabled={(date) => date > new Date()}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>

          {/* Delivery Time */}
          <div className="space-y-2">
            <Label htmlFor="delivery-time" className="text-sm font-medium">
              Delivery Time *
            </Label>
            <Input
              id="delivery-time"
              type="time"
              value={deliveryTime}
              onChange={(e) => setDeliveryTime(e.target.value)}
            />
          </div>

          {/* Recipient Name */}
          <div className="space-y-2">
            <Label htmlFor="recipient-name" className="text-sm font-medium">
              Recipient Name *
            </Label>
            <Input
              id="recipient-name"
              placeholder="Enter recipient name"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
            />
          </div>

          {/* Recipient Signature */}
          <div className="space-y-2">
            <Label htmlFor="recipient-signature" className="text-sm font-medium">
              Recipient Signature
            </Label>
            <Input
              id="recipient-signature"
              placeholder="Enter recipient signature or initials"
              value={recipientSignature}
              onChange={(e) => setRecipientSignature(e.target.value)}
            />
            <p className="text-xs text-slate-500">
              Optional: Enter signature or initials for delivery confirmation
            </p>
          </div>

          {/* Notes */}
          <div className="space-y-2">
            <Label htmlFor="notes" className="text-sm font-medium">
              Delivery Notes
            </Label>
            <Textarea
              id="notes"
              placeholder="Enter any additional notes about the delivery..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={4}
            />
          </div>

          {/* Warning */}
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-md">
            <p className="text-sm text-yellow-800">
              <strong>Note:</strong> Confirming delivery will permanently update the shipment status to "delivered" and set the actual arrival date. This action cannot be easily undone.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
          >
            Cancel
          </Button>
          <Button onClick={handleConfirm} disabled={loading || !deliveryDate || !recipientName.trim()}>
            {loading ? "Confirming..." : "Confirm Delivery"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
