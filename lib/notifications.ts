/**
 * Notification Service
 * 
 * Handles creation and management of notifications in the database
 */

import { db } from '@/lib/proxy';
import { notifications } from '@/lib/db/schema';
import type { NewNotification } from '@/lib/db/schema';

export interface CreateNotificationParams {
  userId: string;
  type: 'info' | 'warning' | 'error' | 'success';
  title: string;
  message: string;
  link?: string;
  linkLabel?: string;
  entityType?: string;
  entityId?: string;
  metadata?: Record<string, any>;
}

/**
 * Create a notification in the database
 */
export async function createNotification(params: CreateNotificationParams) {
  try {
    const [notification] = await db
      .insert(notifications)
      .values({
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link,
        linkLabel: params.linkLabel,
        entityType: params.entityType,
        entityId: params.entityId,
        metadata: params.metadata,
        isRead: false,
      })
      .returning();

    return notification;
  } catch (error) {
    console.error('Error creating notification:', error);
    throw error;
  }
}

/**
 * Create notifications for multiple users
 */
export async function createNotificationsForUsers(
  userIds: string[],
  params: Omit<CreateNotificationParams, 'userId'>
) {
  try {
    const notificationValues = userIds.map((userId) => ({
      userId,
      type: params.type,
      title: params.title,
      message: params.message,
      link: params.link,
      linkLabel: params.linkLabel,
      entityType: params.entityType,
      entityId: params.entityId,
      metadata: params.metadata,
      isRead: false,
    }));

    const created = await db
      .insert(notifications)
      .values(notificationValues)
      .returning();

    return created;
  } catch (error) {
    console.error('Error creating notifications for users:', error);
    throw error;
  }
}

/**
 * Generate notifications based on contract status changes
 */
export async function notifyContractStatusChange(
  contractId: string,
  contractNumber: string,
  status: string,
  userIds: string[]
) {
  const statusMessages: Record<string, { type: 'info' | 'warning' | 'error' | 'success'; title: string; message: string }> = {
    'pending': {
      type: 'warning',
      title: 'Contract Pending Approval',
      message: `Contract ${contractNumber} is pending approval`,
    },
    'active': {
      type: 'success',
      title: 'Contract Activated',
      message: `Contract ${contractNumber} has been activated`,
    },
    'shipped': {
      type: 'info',
      title: 'Contract Shipped',
      message: `Contract ${contractNumber} has been shipped`,
    },
    'completed': {
      type: 'success',
      title: 'Contract Completed',
      message: `Contract ${contractNumber} has been completed`,
    },
    'cancelled': {
      type: 'error',
      title: 'Contract Cancelled',
      message: `Contract ${contractNumber} has been cancelled`,
    },
  };

  const statusInfo = statusMessages[status];
  if (!statusInfo) return;

  await createNotificationsForUsers(userIds, {
    type: statusInfo.type,
    title: statusInfo.title,
    message: statusInfo.message,
    link: `/contracts/${contractId}`,
    linkLabel: 'View Contract',
    entityType: 'contract',
    entityId: contractId,
  });
}

/**
 * Generate notifications for overdue invoices
 */
export async function notifyOverdueInvoices(
  invoiceId: string,
  invoiceNumber: string,
  userId: string
) {
  await createNotification({
    userId,
    type: 'error',
    title: 'Overdue Invoice',
    message: `Invoice ${invoiceNumber} is overdue`,
    link: `/finance/invoices/${invoiceId}`,
    linkLabel: 'View Invoice',
    entityType: 'invoice',
    entityId: invoiceId,
  });
}

/**
 * Generate notifications for new messages
 */
export async function notifyNewMessage(
  messageId: string,
  recipientId: string,
  senderName: string
) {
  await createNotification({
    userId: recipientId,
    type: 'info',
    title: 'New Message',
    message: `You have a new message from ${senderName}`,
    link: `/messages/${messageId}`,
    linkLabel: 'View Message',
    entityType: 'message',
    entityId: messageId,
  });
}

/**
 * Generate notifications for shipment status changes
 */
export async function notifyShipmentStatusChange(
  shipmentId: string,
  shipmentNumber: string,
  status: string,
  userIds: string[]
) {
  const statusMessages: Record<string, { type: 'info' | 'warning' | 'error' | 'success'; title: string; message: string }> = {
    'loaded': {
      type: 'info',
      title: 'Shipment Loaded',
      message: `Shipment ${shipmentNumber} has been loaded`,
    },
    'in-transit': {
      type: 'info',
      title: 'Shipment In Transit',
      message: `Shipment ${shipmentNumber} is now in transit`,
    },
    'customs-clearance': {
      type: 'warning',
      title: 'Shipment in Customs',
      message: `Shipment ${shipmentNumber} is in customs clearance`,
    },
    'delivered': {
      type: 'success',
      title: 'Shipment Delivered',
      message: `Shipment ${shipmentNumber} has been delivered`,
    },
    'delayed': {
      type: 'error',
      title: 'Shipment Delayed',
      message: `Shipment ${shipmentNumber} has been delayed`,
    },
  };

  const statusInfo = statusMessages[status];
  if (!statusInfo) return;

  await createNotificationsForUsers(userIds, {
    type: statusInfo.type,
    title: statusInfo.title,
    message: statusInfo.message,
    link: `/shipments/${shipmentId}`,
    linkLabel: 'View Shipment',
    entityType: 'shipment',
    entityId: shipmentId,
  });
}
