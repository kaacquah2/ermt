import { NextRequest } from "next/server"
import { db } from "@/lib/proxy"
import { invoices, contracts, buyers, payments } from "@/lib/db/schema"
import { eq } from "drizzle-orm"
import { requireAuth, apiError } from "@/lib/api-helpers"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await requireAuth(request)
  if (context instanceof Response) return context

  const { id } = await params

  try {
    const [invoice] = await db
      .select({
        invoice: invoices,
        contract: contracts,
        buyer: buyers,
      })
      .from(invoices)
      .leftJoin(contracts, eq(invoices.contractId, contracts.id))
      .leftJoin(buyers, eq(contracts.buyerId, buyers.id))
      .where(eq(invoices.id, id))
      .limit(1)

    if (!invoice) {
      return apiError("Invoice not found", 404)
    }

    // Get payments for this invoice
    const invoicePayments = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, id))

    const paidAmount = invoicePayments.reduce((sum, p) => sum + Number(p.amount), 0)
    const outstandingAmount = Number(invoice.invoice.amount) - paidAmount

    const html = generateInvoicePDFHTML(invoice.invoice, invoice.contract, invoice.buyer, invoicePayments, paidAmount, outstandingAmount)

    return new Response(html, {
      headers: {
        "Content-Type": "text/html",
      },
    })
  } catch (error) {
    console.error("Error generating invoice PDF:", error)
    return apiError("Failed to generate PDF", 500)
  }
}

function generateInvoicePDFHTML(invoice: any, contract: any, buyer: any, payments: any[], paidAmount: number, outstandingAmount: number) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Invoice ${invoice.invoiceNumber}</title>
  <style>
    body {
      font-family: Arial, sans-serif;
      margin: 40px;
      color: #333;
    }
    .header {
      border-bottom: 3px solid #000;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .header h1 {
      margin: 0;
      font-size: 24px;
    }
    .section {
      margin-bottom: 30px;
    }
    .section-title {
      font-size: 18px;
      font-weight: bold;
      margin-bottom: 15px;
      border-bottom: 1px solid #ccc;
      padding-bottom: 5px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 20px;
      margin-bottom: 20px;
    }
    .info-item {
      margin-bottom: 10px;
    }
    .info-label {
      font-weight: bold;
      color: #666;
      font-size: 12px;
      text-transform: uppercase;
    }
    .info-value {
      font-size: 14px;
      margin-top: 5px;
    }
    .amount-box {
      background: #f5f5f5;
      padding: 15px;
      border: 1px solid #ddd;
      margin-top: 20px;
    }
    .amount-row {
      display: flex;
      justify-content: space-between;
      padding: 5px 0;
    }
    .amount-total {
      font-size: 18px;
      font-weight: bold;
      border-top: 2px solid #000;
      padding-top: 10px;
      margin-top: 10px;
    }
    .footer {
      margin-top: 50px;
      padding-top: 20px;
      border-top: 1px solid #ccc;
      font-size: 12px;
      color: #666;
    }
    @media print {
      body { margin: 20px; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>INVOICE</h1>
    <p>Invoice Number: ${invoice.invoiceNumber}</p>
  </div>

  <div class="section">
    <div class="section-title">Invoice Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Status</div>
        <div class="info-value">${invoice.status.toUpperCase()}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Currency</div>
        <div class="info-value">${invoice.currency}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Issue Date</div>
        <div class="info-value">${new Date(invoice.issueDate).toLocaleDateString()}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Due Date</div>
        <div class="info-value">${new Date(invoice.dueDate).toLocaleDateString()}</div>
      </div>
      ${contract ? `
      <div class="info-item">
        <div class="info-label">Contract</div>
        <div class="info-value">${contract.contractNumber || "N/A"}</div>
      </div>
      ` : ""}
    </div>
  </div>

  ${buyer ? `
  <div class="section">
    <div class="section-title">Bill To</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Name</div>
        <div class="info-value">${buyer.name || "N/A"}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Country</div>
        <div class="info-value">${buyer.country || "N/A"}</div>
      </div>
      ${buyer.city ? `
      <div class="info-item">
        <div class="info-label">City</div>
        <div class="info-value">${buyer.city}</div>
      </div>
      ` : ""}
    </div>
  </div>
  ` : ""}

  <div class="section">
    <div class="section-title">Payment Summary</div>
    <div class="amount-box">
      <div class="amount-row">
        <span>Invoice Amount:</span>
        <span>${invoice.currency} ${Number(invoice.amount).toLocaleString()}</span>
      </div>
      <div class="amount-row">
        <span>Paid Amount:</span>
        <span>${invoice.currency} ${paidAmount.toLocaleString()}</span>
      </div>
      <div class="amount-row amount-total">
        <span>Outstanding:</span>
        <span>${invoice.currency} ${outstandingAmount.toLocaleString()}</span>
      </div>
    </div>
  </div>

  ${payments.length > 0 ? `
  <div class="section">
    <div class="section-title">Payment History</div>
    <table style="width: 100%; border-collapse: collapse;">
      <thead>
        <tr style="border-bottom: 1px solid #ccc;">
          <th style="text-align: left; padding: 10px;">Date</th>
          <th style="text-align: left; padding: 10px;">Method</th>
          <th style="text-align: right; padding: 10px;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${payments.map((p: any) => `
        <tr style="border-bottom: 1px solid #eee;">
          <td style="padding: 10px;">${new Date(p.paymentDate || p.createdAt).toLocaleDateString()}</td>
          <td style="padding: 10px;">${p.paymentMethod || "N/A"}</td>
          <td style="text-align: right; padding: 10px;">${p.currency} ${Number(p.amount).toLocaleString()}</td>
        </tr>
        `).join("")}
      </tbody>
    </table>
  </div>
  ` : ""}

  ${invoice.notes ? `
  <div class="section">
    <div class="section-title">Notes</div>
    <p>${invoice.notes}</p>
  </div>
  ` : ""}

  <div class="footer">
    <p>Generated on ${new Date().toLocaleString()}</p>
    <p>Invoice ID: ${invoice.id}</p>
  </div>

  <script>
    window.onload = function() {
      window.print();
    };
  </script>
</body>
</html>
  `
}
