export type ChecklistItem = {
  id: string;
  label: string;
  documentTypes: string[]; // document_type enum values
  required: boolean;
};

export function getChecklistForCommodity(commodity: string): ChecklistItem[] {
  const c = (commodity || '').toLowerCase();

  const common: ChecklistItem[] = [
    {
      id: 'export-permit',
      label: 'Export Permit',
      documentTypes: ['export-permit'],
      required: true,
    },
    {
      id: 'certificate-of-origin',
      label: 'Certificate of Origin',
      documentTypes: ['certificate-of-origin'],
      required: true,
    },
    {
      id: 'commercial-invoice',
      label: 'Commercial Invoice',
      // Must match `document_type` enum values (see `lib/db/schema.ts`)
      documentTypes: ['commercial-invoice', 'other'],
      required: true,
    },
    {
      id: 'packing-list',
      label: 'Packing List',
      documentTypes: ['packing-list'],
      required: true,
    },
    {
      id: 'insurance',
      label: 'Insurance Certificate',
      documentTypes: ['insurance-certificate'],
      required: false,
    },
    {
      id: 'bill-of-lading',
      label: 'Bill of Lading (Draft/Final)',
      documentTypes: ['bill-of-lading'],
      required: false,
    },
    {
      id: 'customs-declaration',
      label: 'Customs Declaration',
      documentTypes: ['customs-declaration'],
      required: true,
    },
  ];

  if (c.includes('cocoa') || c.includes('cashew') || c.includes('shea') || c.includes('maize') || c.includes('grain')) {
    return [
      ...common,
      {
        id: 'phytosanitary',
        label: 'Phytosanitary Certificate',
        documentTypes: ['phytosanitary-certificate', 'quality-certificate', 'other'],
        required: true,
      },
      {
        id: 'quality',
        label: 'Quality Assurance Certificate',
        documentTypes: ['quality-certificate'],
        required: true,
      },
    ];
  }

  if (c.includes('gold') || c.includes('bauxite') || c.includes('manganese') || c.includes('mineral')) {
    return [
      ...common,
      {
        id: 'minerals-permit',
        label: 'Minerals Export Permit',
        documentTypes: ['minerals-export-permit', 'export-permit', 'other'],
        required: true,
      },
      {
        id: 'assay',
        label: 'Assay / Quality Certificate',
        documentTypes: ['quality-certificate', 'other'],
        required: true,
      },
    ];
  }

  if (c.includes('timber') || c.includes('wood')) {
    return [
      ...common,
      {
        id: 'timber-permit',
        label: 'Timber Export Permit',
        documentTypes: ['timber-export-permit', 'export-permit', 'other'],
        required: true,
      },
      {
        id: 'safety',
        label: 'Safety / Compliance Certificate',
        documentTypes: ['safety-certificate', 'other'],
        required: false,
      },
    ];
  }

  // Default: treat as general commodity
  return [
    ...common,
    {
      id: 'quality',
      label: 'Quality Certificate',
      documentTypes: ['quality-certificate'],
      required: false,
    },
  ];
}

