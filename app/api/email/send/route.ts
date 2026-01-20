import { NextRequest } from 'next/server';
import { requireAuth, apiError, apiSuccess, parseJsonBody } from '@/lib/api-helpers';
import { hasPermission } from '@/lib/rbac';
import { getTemplate, renderTemplate } from '@/lib/email-templates';
import { sendEmail } from '@/lib/email';
import { db } from '@/lib/proxy';
import { emailLogs } from '@/lib/db/schema';
import { eq } from 'drizzle-orm';

export async function POST(request: NextRequest) {
  const context = await requireAuth(request);
  if (context instanceof Response) return context;

  if (!hasPermission(context.userRole, 'send-email')) {
    return apiError('Forbidden', 403);
  }

  try {
    const body = await parseJsonBody<{
      templateId?: string;
      to: string;
      variables?: Record<string, any>;
      subject?: string;
      body?: string;
    }>(request);

    if (!body) {
      return apiError('Invalid request body', 400);
    }

    const { templateId, to, variables, subject, body: customBody } = body;

    if (!to) {
      return apiError('Recipient email is required', 400);
    }

    let finalSubject = subject;
    let finalBody = customBody;

    // Use template if provided
    if (templateId) {
      const template = getTemplate(templateId);
      if (!template) {
        return apiError('Template not found', 404);
      }
      const rendered = renderTemplate(template, variables || {});
      finalSubject = rendered.subject;
      finalBody = rendered.body;
    }

    if (!finalSubject || !finalBody) {
      return apiError('Subject and body are required', 400);
    }

    // Record pending email in DB
    const [log] = await db
      .insert(emailLogs)
      .values({
        userId: context.userId,
        to,
        subject: finalSubject,
        body: finalBody,
        templateId: templateId || null,
        variables: variables || null,
        status: 'pending',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
      .returning({ id: emailLogs.id });

    const emailLogId = log?.id;

    // Send email via Gmail SMTP
    const result = await sendEmail({
      to,
      subject: finalSubject,
      html: finalBody,
    });

    if (!result.success) {
      if (emailLogId) {
        await db
          .update(emailLogs)
          .set({
            status: 'failed',
            error: result.error || 'Failed to send email',
            updatedAt: new Date(),
          })
          .where(eq(emailLogs.id, emailLogId));
      }
      return apiError(result.error || 'Failed to send email', 500);
    }

    if (emailLogId) {
      await db
        .update(emailLogs)
        .set({
          status: 'sent',
          messageId: result.messageId || null,
          updatedAt: new Date(),
        })
        .where(eq(emailLogs.id, emailLogId));
    }

    return apiSuccess({ message: 'Email sent successfully', messageId: result.messageId });
  } catch (error) {
    console.error('Error sending email:', error);
    // Best-effort: log failure
    try {
      const message = error instanceof Error ? error.message : 'Failed to send email';
      await db.insert(emailLogs).values({
        userId: context.userId,
        to: '(unknown)',
        subject: '(unknown)',
        body: '(unknown)',
        status: 'failed',
        error: message,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    } catch {
      // ignore
    }
    return apiError('Failed to send email', 500);
  }
}
