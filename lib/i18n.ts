export type Language = 'en' | 'es' | 'fr' | 'ar'

export const translations: Record<Language, Record<string, string>> = {
  en: {
    'common.save': 'Save',
    'common.cancel': 'Cancel',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.view': 'View',
    'common.search': 'Search',
    'common.filter': 'Filter',
    'common.export': 'Export',
    'common.print': 'Print',
    'common.refresh': 'Refresh',
    'common.loading': 'Loading...',
    'common.error': 'Error',
    'common.success': 'Success',
    'contracts.title': 'Contracts',
    'contracts.new': 'New Contract',
    'contracts.status': 'Status',
    'contracts.contractNumber': 'Contract Number',
    'shipments.title': 'Shipments',
    'shipments.new': 'New Shipment',
    'invoices.title': 'Invoices',
    'invoices.new': 'New Invoice',
    'dashboard.title': 'Dashboard',
    'notifications.title': 'Notifications',
    'messages.title': 'Messages',
  },
  es: {
    'common.save': 'Guardar',
    'common.cancel': 'Cancelar',
    'common.delete': 'Eliminar',
    'common.edit': 'Editar',
    'common.view': 'Ver',
    'common.search': 'Buscar',
    'common.filter': 'Filtrar',
    'common.export': 'Exportar',
    'common.print': 'Imprimir',
    'common.refresh': 'Actualizar',
    'common.loading': 'Cargando...',
    'common.error': 'Error',
    'common.success': 'Éxito',
    'contracts.title': 'Contratos',
    'contracts.new': 'Nuevo Contrato',
    'contracts.status': 'Estado',
    'contracts.contractNumber': 'Número de Contrato',
    'shipments.title': 'Envíos',
    'shipments.new': 'Nuevo Envío',
    'invoices.title': 'Facturas',
    'invoices.new': 'Nueva Factura',
    'dashboard.title': 'Panel',
    'notifications.title': 'Notificaciones',
    'messages.title': 'Mensajes',
  },
  fr: {
    'common.save': 'Enregistrer',
    'common.cancel': 'Annuler',
    'common.delete': 'Supprimer',
    'common.edit': 'Modifier',
    'common.view': 'Voir',
    'common.search': 'Rechercher',
    'common.filter': 'Filtrer',
    'common.export': 'Exporter',
    'common.print': 'Imprimer',
    'common.refresh': 'Actualiser',
    'common.loading': 'Chargement...',
    'common.error': 'Erreur',
    'common.success': 'Succès',
    'contracts.title': 'Contrats',
    'contracts.new': 'Nouveau Contrat',
    'contracts.status': 'Statut',
    'contracts.contractNumber': 'Numéro de Contrat',
    'shipments.title': 'Expéditions',
    'shipments.new': 'Nouvelle Expédition',
    'invoices.title': 'Factures',
    'invoices.new': 'Nouvelle Facture',
    'dashboard.title': 'Tableau de bord',
    'notifications.title': 'Notifications',
    'messages.title': 'Messages',
  },
  ar: {
    'common.save': 'حفظ',
    'common.cancel': 'إلغاء',
    'common.delete': 'حذف',
    'common.edit': 'تعديل',
    'common.view': 'عرض',
    'common.search': 'بحث',
    'common.filter': 'تصفية',
    'common.export': 'تصدير',
    'common.print': 'طباعة',
    'common.refresh': 'تحديث',
    'common.loading': 'جاري التحميل...',
    'common.error': 'خطأ',
    'common.success': 'نجاح',
    'contracts.title': 'العقود',
    'contracts.new': 'عقد جديد',
    'contracts.status': 'الحالة',
    'contracts.contractNumber': 'رقم العقد',
    'shipments.title': 'الشحنات',
    'shipments.new': 'شحنة جديدة',
    'invoices.title': 'الفواتير',
    'invoices.new': 'فاتورة جديدة',
    'dashboard.title': 'لوحة التحكم',
    'notifications.title': 'الإشعارات',
    'messages.title': 'الرسائل',
  },
}

let currentLanguage: Language = 'en'

export function setLanguage(lang: Language) {
  currentLanguage = lang
  if (typeof window !== 'undefined') {
    localStorage.setItem('language', lang)
    document.documentElement.setAttribute('lang', lang)
    if (lang === 'ar') {
      document.documentElement.setAttribute('dir', 'rtl')
    } else {
      document.documentElement.setAttribute('dir', 'ltr')
    }
  }
}

export function getLanguage(): Language {
  if (typeof window !== 'undefined') {
    const saved = localStorage.getItem('language') as Language
    if (saved && translations[saved]) {
      return saved
    }
  }
  return currentLanguage
}

export function t(key: string, params?: Record<string, string | number>): string {
  const lang = getLanguage()
  let translation = translations[lang][key] || translations.en[key] || key

  if (params) {
    Object.entries(params).forEach(([paramKey, value]) => {
      translation = translation.replace(`{{${paramKey}}}`, String(value))
    })
  }

  return translation
}

// Initialize language on load
if (typeof window !== 'undefined') {
  const savedLang = localStorage.getItem('language') as Language
  if (savedLang && translations[savedLang]) {
    setLanguage(savedLang)
  }
}
