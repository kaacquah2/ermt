export interface EmailTemplate {
  id: string
  name: string
  subject: string
  body: string
  variables: string[]
}

export const emailTemplates: EmailTemplate[] = [
  {
    id: 'contract-pending-approval',
    name: 'Contract Pending Approval',
    subject: 'Contract {{contractNumber}} Pending Your Approval',
    body: `
      <p>Dear {{approverName}},</p>
      <p>A new contract <strong>{{contractNumber}}</strong> is pending your approval.</p>
      <p><strong>Details:</strong></p>
      <ul>
        <li>Commodity: {{commodity}}</li>
        <li>Quantity: {{quantity}} {{unit}}</li>
        <li>Total Value: {{currency}} {{totalValue}}</li>
        <li>Buyer: {{buyerName}}</li>
      </ul>
      <p>Please review and approve at your earliest convenience.</p>
      <p><a href="{{contractUrl}}">View Contract</a></p>
      <p>Best regards,<br>ERMT Platform</p>
    `,
    variables: ['contractNumber', 'approverName', 'commodity', 'quantity', 'unit', 'currency', 'totalValue', 'buyerName', 'contractUrl'],
  },
  {
    id: 'contract-approved',
    name: 'Contract Approved',
    subject: 'Contract {{contractNumber}} Has Been Approved',
    body: `
      <p>Dear {{recipientName}},</p>
      <p>Contract <strong>{{contractNumber}}</strong> has been approved and is now active.</p>
      <p><a href="{{contractUrl}}">View Contract</a></p>
      <p>Best regards,<br>ERMT Platform</p>
    `,
    variables: ['contractNumber', 'recipientName', 'contractUrl'],
  },
  {
    id: 'invoice-sent',
    name: 'Invoice Sent',
    subject: 'Invoice {{invoiceNumber}} - Payment Due',
    body: `
      <p>Dear {{buyerName}},</p>
      <p>Invoice <strong>{{invoiceNumber}}</strong> has been issued.</p>
      <p><strong>Amount:</strong> {{currency}} {{amount}}</p>
      <p><strong>Due Date:</strong> {{dueDate}}</p>
      <p>Please make payment by the due date.</p>
      <p><a href="{{invoiceUrl}}">View Invoice</a></p>
      <p>Best regards,<br>ERMT Platform</p>
    `,
    variables: ['invoiceNumber', 'buyerName', 'currency', 'amount', 'dueDate', 'invoiceUrl'],
  },
  {
    id: 'invoice-overdue',
    name: 'Invoice Overdue',
    subject: 'URGENT: Invoice {{invoiceNumber}} is Overdue',
    body: `
      <p>Dear {{buyerName}},</p>
      <p>This is a reminder that invoice <strong>{{invoiceNumber}}</strong> is now overdue.</p>
      <p><strong>Amount Due:</strong> {{currency}} {{amount}}</p>
      <p><strong>Due Date:</strong> {{dueDate}}</p>
      <p>Please arrange payment immediately.</p>
      <p><a href="{{invoiceUrl}}">View Invoice</a></p>
      <p>Best regards,<br>ERMT Platform</p>
    `,
    variables: ['invoiceNumber', 'buyerName', 'currency', 'amount', 'dueDate', 'invoiceUrl'],
  },
  {
    id: 'shipment-update',
    name: 'Shipment Status Update',
    subject: 'Shipment {{shipmentNumber}} Status Update',
    body: `
      <p>Dear {{recipientName}},</p>
      <p>Shipment <strong>{{shipmentNumber}}</strong> status has been updated to <strong>{{status}}</strong>.</p>
      <p><strong>Current Location:</strong> {{location}}</p>
      <p><strong>Estimated Delivery:</strong> {{estimatedDelivery}}</p>
      <p><a href="{{shipmentUrl}}">Track Shipment</a></p>
      <p>Best regards,<br>ERMT Platform</p>
    `,
    variables: ['shipmentNumber', 'recipientName', 'status', 'location', 'estimatedDelivery', 'shipmentUrl'],
  },
]

export function renderTemplate(template: EmailTemplate, variables: Record<string, string>): { subject: string; body: string } {
  let subject = template.subject
  let body = template.body

  template.variables.forEach((variable) => {
    const value = variables[variable] || ''
    const regex = new RegExp(`{{${variable}}}`, 'g')
    subject = subject.replace(regex, value)
    body = body.replace(regex, value)
  })

  return { subject, body }
}

export function getTemplate(id: string): EmailTemplate | undefined {
  return emailTemplates.find((t) => t.id === id)
}
