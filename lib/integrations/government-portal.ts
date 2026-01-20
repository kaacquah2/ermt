/**
 * Government Portal Integration - Legacy Export
 * 
 * This file maintains backward compatibility by re-exporting
 * from the new service layer. New code should import directly
 * from government.service.ts
 */

export {
  applyForExportPermit,
  checkPermitStatus,
  submitPermitDocuments,
  getGovernmentProviderInfo,
  handlePermitWebhook,
} from './government/government.service';

export type {
  PermitApplication,
  PermitApplicationResponse,
  PermitStatusResponse,
  PermitStatus,
} from './government/government.interface';
