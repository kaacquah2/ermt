import { NextRequest } from "next/server"
import { db } from "@/lib/proxy"
import { contracts, producers, buyers } from "@/lib/db/schema"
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
    const [contract] = await db
      .select({
        contract: contracts,
        producer: producers,
        buyer: buyers,
      })
      .from(contracts)
      .leftJoin(producers, eq(contracts.producerId, producers.id))
      .leftJoin(buyers, eq(contracts.buyerId, buyers.id))
      .where(eq(contracts.id, id))
      .limit(1)

    if (!contract) {
      return apiError("Contract not found", 404)
    }

    // Generate HTML for PDF
    const html = generateContractPDFHTML(contract.contract, contract.producer, contract.buyer)

    return new Response(html, {
      headers: {
        "Content-Type": "text/html",
      },
    })
  } catch (error) {
    console.error("Error generating contract PDF:", error)
    return apiError("Failed to generate PDF", 500)
  }
}

function generateContractPDFHTML(contract: any, producer: any, buyer: any) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Contract ${contract.contractNumber}</title>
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
    <h1>EXPORT CONTRACT</h1>
    <p>Contract Number: ${contract.contractNumber}</p>
  </div>

  <div class="section">
    <div class="section-title">Contract Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Status</div>
        <div class="info-value">${contract.status.toUpperCase()}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Currency</div>
        <div class="info-value">${contract.currency}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Commodity</div>
        <div class="info-value">${contract.commodity}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Quantity</div>
        <div class="info-value">${contract.quantity} ${contract.unit}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Unit Price</div>
        <div class="info-value">${contract.currency} ${Number(contract.unitPrice).toLocaleString()}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Total Value</div>
        <div class="info-value"><strong>${contract.currency} ${Number(contract.totalValue).toLocaleString()}</strong></div>
      </div>
      ${contract.shipDate ? `
      <div class="info-item">
        <div class="info-label">Ship Date</div>
        <div class="info-value">${new Date(contract.shipDate).toLocaleDateString()}</div>
      </div>
      ` : ""}
      ${contract.deliveryDate ? `
      <div class="info-item">
        <div class="info-label">Delivery Date</div>
        <div class="info-value">${new Date(contract.deliveryDate).toLocaleDateString()}</div>
      </div>
      ` : ""}
      <div class="info-item">
        <div class="info-label">Origin</div>
        <div class="info-value">${contract.origin}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Destination</div>
        <div class="info-value">${contract.destination}</div>
      </div>
      ${contract.paymentTerms ? `
      <div class="info-item">
        <div class="info-label">Payment Terms</div>
        <div class="info-value">${contract.paymentTerms}</div>
      </div>
      ` : ""}
      ${contract.incoterms ? `
      <div class="info-item">
        <div class="info-label">Incoterms</div>
        <div class="info-value">${contract.incoterms}</div>
      </div>
      ` : ""}
    </div>
  </div>

  ${producer ? `
  <div class="section">
    <div class="section-title">Producer Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Name</div>
        <div class="info-value">${producer.name || "N/A"}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Location</div>
        <div class="info-value">${producer.location || "N/A"}</div>
      </div>
    </div>
  </div>
  ` : ""}

  ${buyer ? `
  <div class="section">
    <div class="section-title">Buyer Information</div>
    <div class="info-grid">
      <div class="info-item">
        <div class="info-label">Name</div>
        <div class="info-value">${buyer.name || "N/A"}</div>
      </div>
      <div class="info-item">
        <div class="info-label">Country</div>
        <div class="info-value">${buyer.country || "N/A"}</div>
      </div>
    </div>
  </div>
  ` : ""}

  ${contract.notes ? `
  <div class="section">
    <div class="section-title">Notes</div>
    <p>${contract.notes}</p>
  </div>
  ` : ""}

  <div class="footer">
    <p>Generated on ${new Date().toLocaleString()}</p>
    <p>Contract ID: ${contract.id}</p>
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
