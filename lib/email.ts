/**
 * Email notification utility using Gmail SMTP
 * 
 * This module provides functions for sending email notifications via Gmail.
 * 
 * Environment variables required:
 * - GMAIL_USER: Gmail email address
 * - GMAIL_APP_PASSWORD: Gmail App Password (not regular password)
 * 
 * To generate Gmail App Password:
 * 1. Enable 2-Step Verification on your Google Account
 * 2. Go to Google Account > Security > App passwords
 * 3. Generate a new app password for "Mail"
 * 4. Use that password in GMAIL_APP_PASSWORD
 */

import nodemailer from 'nodemailer';

interface EmailOptions {
  to: string | string[]
  subject: string
  html?: string
  text?: string
  from?: string
  cc?: string | string[]
  bcc?: string | string[]
  attachments?: Array<{
    filename: string
    content: string | Buffer
    contentType?: string
  }>
}

interface EmailResult {
  success: boolean
  messageId?: string
  error?: string
}

// Create reusable transporter
let transporter: nodemailer.Transporter | null = null;

function getTransporter(): nodemailer.Transporter {
  if (transporter) {
    return transporter;
  }

  const gmailUser = process.env.GMAIL_USER;
  const gmailPassword = process.env.GMAIL_APP_PASSWORD;

  if (!gmailUser || !gmailPassword) {
    throw new Error('Gmail credentials not configured. Please set GMAIL_USER and GMAIL_APP_PASSWORD environment variables.');
  }

  transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: gmailUser,
      pass: gmailPassword,
    },
  });

  return transporter;
}

/**
 * Send an email notification via Gmail
 * 
 * @param options Email options
 * @returns Promise with email result
 */
export async function sendEmail(options: EmailOptions): Promise<EmailResult> {
  try {
    // In development without credentials, log to console
    if (process.env.NODE_ENV === "development" && (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD)) {
      console.log("📧 Email Notification (Development Mode):", {
        to: options.to,
        subject: options.subject,
        preview: options.text?.substring(0, 100) || options.html?.substring(0, 100),
      });
      return {
        success: true,
        messageId: `dev-${Date.now()}`,
      };
    }

    const mailTransporter = getTransporter();
    
    // Convert to/cc/bcc arrays to comma-separated strings if needed
    const toAddresses = Array.isArray(options.to) ? options.to.join(', ') : options.to;
    const ccAddresses = options.cc ? (Array.isArray(options.cc) ? options.cc.join(', ') : options.cc) : undefined;
    const bccAddresses = options.bcc ? (Array.isArray(options.bcc) ? options.bcc.join(', ') : options.bcc) : undefined;

    const mailOptions: nodemailer.SendMailOptions = {
      from: options.from || process.env.GMAIL_USER || 'noreply@exportco.com',
      to: toAddresses,
      subject: options.subject,
      text: options.text,
      html: options.html,
      cc: ccAddresses,
      bcc: bccAddresses,
      attachments: options.attachments?.map(att => ({
        filename: att.filename,
        content: att.content,
        contentType: att.contentType,
      })),
    };

    const result = await mailTransporter.sendMail(mailOptions);
    
    return {
      success: true,
      messageId: result.messageId,
    };
  } catch (error) {
    console.error("Error sending email:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown error",
    };
  }
}

/**
 * Send a contract approval notification
 */
export async function sendContractApprovalEmail(
  contractNumber: string,
  approverEmail: string,
  status: "approved" | "rejected",
  comments?: string
): Promise<EmailResult> {
  const subject = `Contract ${contractNumber} ${status === "approved" ? "Approved" : "Rejected"}`
  const text = `Contract ${contractNumber} has been ${status}${comments ? `\n\nComments: ${comments}` : ""}`
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Contract ${status === "approved" ? "Approved" : "Rejected"}</h2>
      <p>Contract <strong>${contractNumber}</strong> has been ${status}.</p>
      ${comments ? `<p><strong>Comments:</strong> ${comments}</p>` : ""}
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/contracts/${contractNumber}">View Contract</a></p>
    </div>
  `

  return sendEmail({
    to: approverEmail,
    subject,
    text,
    html,
  })
}

/**
 * Send a shipment status update notification
 */
export async function sendShipmentUpdateEmail(
  shipmentNumber: string,
  recipientEmail: string,
  status: string,
  currentLocation?: string
): Promise<EmailResult> {
  const subject = `Shipment ${shipmentNumber} Status Update`
  const text = `Your shipment ${shipmentNumber} status has been updated to: ${status}${currentLocation ? `\n\nCurrent Location: ${currentLocation}` : ""}`
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Shipment Status Update</h2>
      <p>Your shipment <strong>${shipmentNumber}</strong> status has been updated.</p>
      <p><strong>Status:</strong> ${status}</p>
      ${currentLocation ? `<p><strong>Current Location:</strong> ${currentLocation}</p>` : ""}
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/logistics/tracking">Track Shipment</a></p>
    </div>
  `

  return sendEmail({
    to: recipientEmail,
    subject,
    text,
    html,
  })
}

/**
 * Send an invoice notification
 */
export async function sendInvoiceEmail(
  invoiceNumber: string,
  buyerEmail: string,
  amount: string,
  currency: string,
  dueDate: string
): Promise<EmailResult> {
  const subject = `Invoice ${invoiceNumber} - Payment Due`
  const text = `Invoice ${invoiceNumber} for ${currency} ${amount} is due on ${dueDate}.`
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>Invoice ${invoiceNumber}</h2>
      <p>You have a new invoice.</p>
      <p><strong>Amount:</strong> ${currency} ${amount}</p>
      <p><strong>Due Date:</strong> ${dueDate}</p>
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/finance/invoices/${invoiceNumber}">View Invoice</a></p>
    </div>
  `

  return sendEmail({
    to: buyerEmail,
    subject,
    text,
    html,
  })
}

/**
 * Send a KYC status update notification
 */
export async function sendKYCStatusEmail(
  buyerEmail: string,
  buyerName: string,
  status: "approved" | "rejected" | "pending",
  notes?: string
): Promise<EmailResult> {
  const subject = `KYC Verification ${status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending"}`
  const text = `Your KYC verification status for ${buyerName} has been updated to: ${status}${notes ? `\n\nNotes: ${notes}` : ""}`
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>KYC Verification ${status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending"}</h2>
      <p>Your KYC verification status for <strong>${buyerName}</strong> has been updated.</p>
      <p><strong>Status:</strong> ${status}</p>
      ${notes ? `<p><strong>Notes:</strong> ${notes}</p>` : ""}
      <p><a href="${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/buyers">View Profile</a></p>
    </div>
  `

  return sendEmail({
    to: buyerEmail,
    subject,
    text,
    html,
  })
}
