export interface WorkflowRule {
  id: string
  name: string
  trigger: {
    type: 'status-change' | 'date' | 'event'
    entity: 'contract' | 'invoice' | 'shipment' | 'payment'
    condition?: any
  }
  actions: Array<{
    type: 'send-email' | 'create-reminder' | 'update-status' | 'create-task' | 'notify-user'
    config: any
  }>
  enabled: boolean
}

export const defaultWorkflows: WorkflowRule[] = [
  {
    id: 'contract-pending-approval-notification',
    name: 'Notify Approvers on Contract Pending',
    trigger: {
      type: 'status-change',
      entity: 'contract',
      condition: { status: 'pending' },
    },
    actions: [
      {
        type: 'notify-user',
        config: { role: 'Compliance Officer' },
      },
      {
        type: 'send-email',
        config: { templateId: 'contract-pending-approval' },
      },
    ],
    enabled: true,
  },
  {
    id: 'invoice-overdue-reminder',
    name: 'Remind on Overdue Invoices',
    trigger: {
      type: 'date',
      entity: 'invoice',
      condition: { field: 'dueDate', operator: 'past' },
    },
    actions: [
      {
        type: 'send-email',
        config: { templateId: 'invoice-overdue' },
      },
      {
        type: 'create-reminder',
        config: { days: 7 },
      },
    ],
    enabled: true,
  },
  {
    id: 'shipment-status-update',
    name: 'Notify on Shipment Status Change',
    trigger: {
      type: 'status-change',
      entity: 'shipment',
    },
    actions: [
      {
        type: 'send-email',
        config: { templateId: 'shipment-update' },
      },
      {
        type: 'notify-user',
        config: { role: 'Logistics Officer' },
      },
    ],
    enabled: true,
  },
]

export async function executeWorkflow(workflow: WorkflowRule, context: any): Promise<void> {
  if (!workflow.enabled) return

  // Check if trigger condition is met
  const triggerMet = checkTrigger(workflow.trigger, context)
  if (!triggerMet) return

  // Execute all actions
  for (const action of workflow.actions) {
    await executeAction(action, context)
  }
}

function checkTrigger(trigger: WorkflowRule['trigger'], context: any): boolean {
  switch (trigger.type) {
    case 'status-change':
      return context.status === trigger.condition?.status
    case 'date':
      // Check if date condition is met
      if (trigger.condition?.operator === 'past') {
        const date = new Date(context[trigger.condition.field])
        return date < new Date()
      }
      return false
    default:
      return false
  }
}

async function executeAction(action: WorkflowRule['actions'][0], context: any): Promise<void> {
  switch (action.type) {
    case 'send-email':
      // Call email API
      await fetch('/api/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          templateId: action.config.templateId,
          to: context.recipientEmail,
          variables: context,
        }),
      })
      break
    case 'create-reminder':
      // Create reminder
      await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityType: context.entityType,
          entityId: context.entityId,
          dueDate: new Date(Date.now() + action.config.days * 24 * 60 * 60 * 1000),
          message: action.config.message || 'Reminder',
        }),
      })
      break
    case 'notify-user':
      // Create notification
      // This would typically be done via WebSocket or SSE
      break
    default:
      console.warn('Unknown action type:', action.type)
  }
}
