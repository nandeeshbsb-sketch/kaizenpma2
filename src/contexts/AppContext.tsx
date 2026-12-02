import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  INITIAL_ASSETS,
  INITIAL_BROKERS,
  INITIAL_COMPLIANCE,
  INITIAL_CRM_ENTITLEMENTS,
  INITIAL_DOCUMENTS,
  INITIAL_FEEDBACK,
  INITIAL_HEALTH_SERVICES,
  INITIAL_INCIDENTS,
  INITIAL_INSPECTIONS,
  INITIAL_INTEGRATIONS,
  INITIAL_LEADS,
  INITIAL_LEASES,
  INITIAL_LEDGER,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROPERTIES,
  INITIAL_QUOTES,
  INITIAL_RESERVATIONS,
  INITIAL_SUBSCRIPTIONS,
  INITIAL_UNITS,
  INITIAL_USERS,
  INITIAL_UTILITIES,
  INITIAL_VENDORS,
  INITIAL_WORK_ORDERS,
  INITIAL_ONBOARDING,
  INITIAL_AGENT_MANDATES,
  INITIAL_VENDOR_REVIEWS,
  INITIAL_PM_SCHEDULES,
  INITIAL_PREDICTIVE_ALERTS,
  INITIAL_VACANCY_WORKFLOW_CONFIG,
  INITIAL_SAVED_LOCATIONS,
  INITIAL_MAINTENANCE_ASSESSMENTS,
  INITIAL_MARKETING_STRATEGIES,
  INITIAL_MARKETING_CAMPAIGNS,
  INITIAL_OWNER_ACTION_PLANS,
} from '../data/mockDatabase';
import { TRANSLATIONS } from '../i18n/translations';
import { canAccessModule } from '../services/pmaRepository';
import type {
  AIAuditLogEntry,
  AIFeedbackEntry,
  BrokerProfile,
  BuildingAsset,
  ComplianceRecord,
  CRMEntitlement,
  CRMLead,
  DocumentRecord,
  HealthIncident,
  IncidentState,
  InspectionItemStatus,
  InspectionReport,
  IntegrationItem,
  Language,
  LeaseRecord,
  LedgerEntry,
  MaintenanceAIAssessment,
  MaintenanceWorkOrder,
  MarketingCampaignPerformance,
  MarketingStrategyPlan,
  NotificationItem,
  OnboardingContactLog,
  OwnerActionPlanItem,
  OwnerActionStatus,
  OwnerAgentMandate,
  PlatformSubscriptionAccount,
  PredictiveAlertRecord,
  PreventiveMaintenanceSchedule,
  PrimaryRole,
  PropertyRecord,
  PropertyReservation,
  SavedLocation,
  SoftwareHealthService,
  TenantFeedback,
  TenantInspectionObservation,
  TenantOnboardingRecord,
  UnitRecord,
  UserAccount,
  UtilityRecord,
  VacancyWorkflowConfig,
  VendorCompany,
  VendorQuote,
  VendorReviewDispute,
} from '../types/pma';

export type AppViewMode = 'landing' | 'auth' | 'contact' | 'workspace';

export interface ToastMessage {
  id: string;
  type: 'success' | 'warning' | 'error' | 'info';
  text: string;
}

interface AppContextValue {
  viewMode: AppViewMode;
  setViewMode: (m: AppViewMode) => void;
  contactInterest: string;
  openContactPage: (interest?: string) => void;
  language: Language;
  setLanguage: (lang: Language) => void;
  isRtl: boolean;
  t: (key: string) => string;

  // Auth & Role
  currentUser: UserAccount;
  users: UserAccount[];
  switchDemoRole: (role: PrimaryRole) => void;
  signInWithEmail: (email: string, roleHint?: PrimaryRole) => boolean;
  signOut: () => void;

  // Navigation
  activeModule: string;
  navigateTo: (moduleId: string) => void;
  selectedPropertyId: string | null;
  setSelectedPropertyId: (id: string | null) => void;
  selectedBrokerId: string | null;
  setSelectedBrokerId: (id: string | null) => void;
  openPropertyDetailModal: string | null;
  setOpenPropertyDetailModal: (id: string | null) => void;

  // CRM Entitlement
  crmEntitlements: CRMEntitlement[];
  isCrmEnabledForCurrentUser: boolean;
  toggleCrmEntitlement: (userId: string) => void;

  // Domain Data
  properties: PropertyRecord[];
  units: UnitRecord[];
  brokers: BrokerProfile[];
  leases: LeaseRecord[];
  reservations: PropertyReservation[];
  onboardingRecords: TenantOnboardingRecord[];
  ledger: LedgerEntry[];
  vendors: VendorCompany[];
  workOrders: MaintenanceWorkOrder[];
  quotes: VendorQuote[];
  inspections: InspectionReport[];
  assets: BuildingAsset[];
  complianceRecords: ComplianceRecord[];
  documents: DocumentRecord[];
  utilities: UtilityRecord[];
  leads: CRMLead[];
  healthServices: SoftwareHealthService[];
  incidents: HealthIncident[];
  notifications: NotificationItem[];
  feedbackList: TenantFeedback[];
  integrations: IntegrationItem[];
  subscriptions: PlatformSubscriptionAccount[];
  wishlistPropertyIds: string[];
  wishlistUnitIds: string[];
  agentMandates: OwnerAgentMandate[];
  vendorReviews: VendorReviewDispute[];
  pmSchedules: PreventiveMaintenanceSchedule[];
  predictiveAlerts: PredictiveAlertRecord[];
  vacancyConfig: VacancyWorkflowConfig;

  // Actions
  addToast: (type: ToastMessage['type'], text: string) => void;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;

  toggleWishlist: (propertyId: string) => void;
  toggleUnitWishlist: (unitId: string, propertyId: string) => void;
  contactAgentForUnit: (brokerId: string, propertyId: string, unitId: string, note?: string) => void;
  ownerSharePropertyWithAgent: (input: {
    brokerId: string;
    propertyId: string;
    unitId?: string;
    targetMonthlyRent: number;
    preferredTenantProfile: string;
    notes: string;
  }) => void;
  agentProposeTenantForMandate: (input: {
    mandateId: string;
    tenantName: string;
    tenantEmail: string;
    tenantPhone: string;
    agentNotes: string;
  }) => void;
  toggleOwnerAdminAccess: (propertyId: string) => void;
  createReservation: (propertyId: string, unitId: string, proposedMoveIn: string, notes: string) => void;
  updateReservationStatus: (resId: string, status: PropertyReservation['status']) => void;
  verifyTenantRequest: (onboardingId: string) => void;
  logTenantContact: (
    onboardingId: string,
    channel: OnboardingContactLog['channel'],
    message: string
  ) => void;
  bookPropertyVisit: (onboardingId: string, date: string, time: string) => void;
  lockPropertyByTenant: (onboardingId: string) => void;
  submitTenantOnboardingDocs: (
    onboardingId: string,
    idNumber: string,
    idDocName: string,
    incomeDocName: string
  ) => void;
  sendTenancyContractToTenant: (onboardingId: string) => void;
  recordSecurityDeposit: (onboardingId: string, paymentRef: string) => void;
  signTenancyContract: (onboardingId: string) => void;
  submitGovernmentRegistration: (
    onboardingId: string,
    authority: string,
    registrationRef: string
  ) => void;
  submitRegistrationCertificate: (onboardingId: string, certificateName: string) => void;
  activateTenantLease: (onboardingId: string) => void;
  createMaintenanceComplaint: (input: {
    propertyId: string;
    unitId: string;
    category: MaintenanceWorkOrder['category'];
    description: string;
    priority: MaintenanceWorkOrder['priority'];
    preferredAppointment: string;
  }) => void;
  approveQuoteAndAssignVendor: (quoteId: string) => void;
  assignVerifiedVendorDirect: (workOrderId: string, vendorId: string) => void;
  addVerifiedVendor: (input: {
    name: string;
    nameAr?: string;
    categories: string[];
    coverageAreas: string[];
    licenceNumber: string;
    licenceExpiry?: string;
    insuranceExpiry?: string;
    teamCapacity?: number;
    operatingHours?: string;
    description?: string;
    contactEmail: string;
    contactPhone: string;
    technicianName: string;
    technicianSpecialty: string;
  }) => void;
  verifyExistingVendor: (vendorId: string) => void;
  updateWorkOrderByProvider: (
    workOrderId: string,
    patch: Partial<MaintenanceWorkOrder>
  ) => void;
  tenantConfirmOrDisputeWork: (workOrderId: string, confirmed: boolean, disputeReason?: string) => void;
  ownerCloseOrReopenWork: (workOrderId: string, close: boolean) => void;
  ownerConfirmWorkOrderPriority: (workOrderId: string, priority: MaintenanceWorkOrder['priority']) => void;
  ownerApproveInvoice: (workOrderId: string) => void;
  submitWorkOrderInvoice: (workOrderId: string, amount: number) => void;
  updateInspectionItem: (
    reportId: string,
    itemId: string,
    status: InspectionItemStatus,
    comment: string,
    evidenceAdded: boolean
  ) => void;
  submitInspectionReport: (reportId: string) => void;
  createInspectionReport: (input: {
    propertyId: string;
    unitId: string;
    type: InspectionReport['type'];
    inspectorName: string;
  }) => void;
  acknowledgeInspectionByTenant: (reportId: string) => void;
  reviewInspectionByOwner: (reportId: string) => void;
  registerNewProperty: (prop: Omit<PropertyRecord, 'id' | 'occupiedUnits' | 'vacantUnits' | 'occupancyRate'>) => void;
  updateUnitReadiness: (unitId: string, field: keyof UnitRecord['readiness']) => void;
  advertiseReadyUnit: (unitId: string) => void;
  updateIncidentState: (incidentId: string, nextState: IncidentState, comment?: string) => void;
  addLead: (lead: Omit<CRMLead, 'id'>) => void;
  updateLeadStage: (leadId: string, stage: CRMLead['stage']) => void;
  markNotificationRead: (id: string) => void;
  submitTenantFeedback: (fb: Omit<TenantFeedback, 'id' | 'date' | 'moderationStatus'>) => void;
  inviteUser: (input: { name: string; email: string; role: PrimaryRole; propertyIds: string[] }) => void;
  toggleUserActive: (userId: string) => void;
  addDocumentRecord: (doc: Omit<DocumentRecord, 'id' | 'uploadDate' | 'version'>) => void;
  createTenancyContractByOwner: (input: {
    creationMethod: 'template' | 'pdf_upload';
    propertyId: string;
    unitId: string;
    tenantName: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    securityDeposit: number;
    paymentFrequency: 'Monthly' | 'Quarterly';
    specialConditions?: string;
    fileName?: string;
    fileSizeKb?: number;
    pdfDataUrl?: string;
  }) => void;
  updateLeaseRenewal: (leaseId: string) => void;
  addPmSchedule: (input: Omit<PreventiveMaintenanceSchedule, 'id' | 'ownerApproved' | 'status'>) => void;
  approvePmSchedule: (scheduleId: string) => void;
  completePmSchedule: (scheduleId: string) => void;
  acknowledgePredictiveAlert: (alertId: string) => void;
  resolvePredictiveAlert: (alertId: string) => void;
  assignWorkOrderFromAlert: (alertId: string, vendorId?: string) => void;
  submitVendorReviewOrDispute: (input: Omit<VendorReviewDispute, 'id' | 'date' | 'resolved'>) => void;
  resolveVendorDispute: (reviewId: string, resolutionNote: string) => void;
  updateVacancyWorkflowConfig: (patch: Partial<VacancyWorkflowConfig>) => void;
  addTenantInspectionObservation: (
    reportId: string,
    obs: Omit<TenantInspectionObservation, 'id' | 'date' | 'by'>
  ) => void;
  updateOwnerInternalNotes: (reportId: string, notes: string) => void;
  linkInspectionItemToWorkOrder: (reportId: string, itemId: string) => void;

  // AI Intelligence Layer State & Actions
  aiDrawerOpen: boolean;
  setAiDrawerOpen: (open: boolean) => void;
  savedLocations: SavedLocation[];
  addSavedLocation: (loc: Omit<SavedLocation, 'id' | 'tenantId' | 'isPrivate' | 'createdAt'>) => void;
  updateSavedLocation: (id: string, patch: Partial<SavedLocation>) => void;
  deleteSavedLocation: (id: string) => void;
  maintenanceAssessments: MaintenanceAIAssessment[];
  upsertMaintenanceAssessment: (assessment: MaintenanceAIAssessment) => void;
  saveOwnerTicketDecision: (
    workOrderId: string,
    decision: NonNullable<MaintenanceAIAssessment['ownerDecision']>,
    reason?: string,
    instructions?: string
  ) => void;
  saveTechnicianDiagnosisAndCompare: (
    workOrderId: string,
    confirmedDiagnosis: string,
    resolutionSummary: string,
    accuracyMatch: NonNullable<MaintenanceAIAssessment['diagnosisAccuracyMatch']>
  ) => void;
  marketingStrategies: MarketingStrategyPlan[];
  addMarketingStrategy: (plan: Omit<MarketingStrategyPlan, 'id' | 'createdAt' | 'status'>) => void;
  updateMarketingStrategy: (id: string, patch: Partial<MarketingStrategyPlan>) => void;
  approveMarketingStrategy: (id: string) => void;
  marketingCampaigns: MarketingCampaignPerformance[];
  addMarketingCampaign: (camp: Omit<MarketingCampaignPerformance, 'id'>) => void;
  ownerActionPlans: OwnerActionPlanItem[];
  updateOwnerActionPlanStatus: (id: string, status: OwnerActionStatus, note?: string) => void;
  aiFeedbackList: AIFeedbackEntry[];
  submitAiFeedback: (input: {
    moduleId: string;
    targetId?: string;
    rating: AIFeedbackEntry['rating'];
    comment: string;
  }) => void;
  aiAuditLogs: AIAuditLogEntry[];
  addAiAuditLog: (log: Omit<AIAuditLogEntry, 'id' | 'timestamp'>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [viewMode, setViewMode] = useState<AppViewMode>('landing');
  const [contactInterest, setContactInterest] = useState<string>('Enterprise Demo');
  const [language, setLanguageState] = useState<Language>('en');
  const [users, setUsers] = useState<UserAccount[]>(INITIAL_USERS);
  const [currentUserId, setCurrentUserId] = useState<string>(INITIAL_USERS[0].id);
  const [activeModule, setActiveModule] = useState<string>('dashboard');

  const openContactPage = (interest?: string) => {
    if (interest) setContactInterest(interest);
    setViewMode('contact');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>('QAT-PROP-001');
  const [selectedBrokerId, setSelectedBrokerId] = useState<string | null>(null);
  const [openPropertyDetailModal, setOpenPropertyDetailModal] = useState<string | null>(null);

  const [crmEntitlements, setCrmEntitlements] = useState<CRMEntitlement[]>(INITIAL_CRM_ENTITLEMENTS);
  const [properties, setProperties] = useState<PropertyRecord[]>(INITIAL_PROPERTIES);
  const [units, setUnits] = useState<UnitRecord[]>(INITIAL_UNITS);
  const [brokers] = useState<BrokerProfile[]>(INITIAL_BROKERS);
  const [leases, setLeases] = useState<LeaseRecord[]>(INITIAL_LEASES);
  const [reservations, setReservations] = useState<PropertyReservation[]>(INITIAL_RESERVATIONS);
  const [onboardingRecords, setOnboardingRecords] = useState<TenantOnboardingRecord[]>(INITIAL_ONBOARDING);
  const [ledger, setLedger] = useState<LedgerEntry[]>(INITIAL_LEDGER);
  const [vendors, setVendors] = useState<VendorCompany[]>(INITIAL_VENDORS);
  const [workOrders, setWorkOrders] = useState<MaintenanceWorkOrder[]>(INITIAL_WORK_ORDERS);
  const [quotes, setQuotes] = useState<VendorQuote[]>(INITIAL_QUOTES);
  const [inspections, setInspections] = useState<InspectionReport[]>(INITIAL_INSPECTIONS);
  const [assets] = useState<BuildingAsset[]>(INITIAL_ASSETS);
  const [complianceRecords] = useState<ComplianceRecord[]>(INITIAL_COMPLIANCE);
  const [documents, setDocuments] = useState<DocumentRecord[]>(INITIAL_DOCUMENTS);
  const [utilities] = useState<UtilityRecord[]>(INITIAL_UTILITIES);
  const [leads, setLeads] = useState<CRMLead[]>(INITIAL_LEADS);
  const [healthServices] = useState<SoftwareHealthService[]>(INITIAL_HEALTH_SERVICES);
  const [incidents, setIncidents] = useState<HealthIncident[]>(INITIAL_INCIDENTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [feedbackList, setFeedbackList] = useState<TenantFeedback[]>(INITIAL_FEEDBACK);
  const [integrations] = useState<IntegrationItem[]>(INITIAL_INTEGRATIONS);
  const [subscriptions] = useState<PlatformSubscriptionAccount[]>(INITIAL_SUBSCRIPTIONS);
  const [wishlistPropertyIds, setWishlistPropertyIds] = useState<string[]>(['QAT-PROP-001', 'UAE-PROP-001']);
  const [wishlistUnitIds, setWishlistUnitIds] = useState<string[]>(['UNIT-WB-0904']);
  const [agentMandates, setAgentMandates] = useState<OwnerAgentMandate[]>(INITIAL_AGENT_MANDATES);
  const [vendorReviews, setVendorReviews] = useState<VendorReviewDispute[]>(INITIAL_VENDOR_REVIEWS);
  const [pmSchedules, setPmSchedules] = useState<PreventiveMaintenanceSchedule[]>(INITIAL_PM_SCHEDULES);
  const [predictiveAlerts, setPredictiveAlerts] = useState<PredictiveAlertRecord[]>(INITIAL_PREDICTIVE_ALERTS);
  const [vacancyConfig, setVacancyConfig] = useState<VacancyWorkflowConfig>(INITIAL_VACANCY_WORKFLOW_CONFIG);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [rawSavedLocations, setRawSavedLocations] = useState<SavedLocation[]>(INITIAL_SAVED_LOCATIONS);
  const [maintenanceAssessments, setMaintenanceAssessments] = useState<MaintenanceAIAssessment[]>(
    INITIAL_MAINTENANCE_ASSESSMENTS
  );
  const [marketingStrategies, setMarketingStrategies] = useState<MarketingStrategyPlan[]>(
    INITIAL_MARKETING_STRATEGIES
  );
  const [marketingCampaigns, setMarketingCampaigns] = useState<MarketingCampaignPerformance[]>(
    INITIAL_MARKETING_CAMPAIGNS
  );
  const [ownerActionPlans, setOwnerActionPlans] = useState<OwnerActionPlanItem[]>(INITIAL_OWNER_ACTION_PLANS);
  const [aiFeedbackList, setAiFeedbackList] = useState<AIFeedbackEntry[]>([]);
  const [aiAuditLogs, setAiAuditLogs] = useState<AIAuditLogEntry[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const isRtl = language === 'ar';

  useEffect(() => {
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [isRtl, language]);

  const setLanguage = (lang: Language) => setLanguageState(lang);

  const t = (key: string): string => TRANSLATIONS[language][key] ?? key;

  const currentUser = useMemo(
    () => users.find((u) => u.id === currentUserId) ?? users[0],
    [users, currentUserId]
  );

  // Strict privacy isolation: Tenant's private Saved Locations are ONLY visible to that Tenant
  const savedLocations = useMemo(() => {
    if (currentUser.role !== 'tenant') return [];
    const activeTenantId = currentUser.tenantId ?? 'TEN-001';
    return rawSavedLocations.filter((l) => l.tenantId === activeTenantId);
  }, [currentUser.role, currentUser.tenantId, rawSavedLocations]);

  const isCrmEnabledForCurrentUser = useMemo(() => {
    const ent = crmEntitlements.find((e) => e.userId === currentUser.id);
    return Boolean(ent?.enabled);
  }, [crmEntitlements, currentUser]);

  const addToast = (type: ToastMessage['type'], text: string) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4200);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  };

  const navigateTo = (moduleId: string) => {
    if (!canAccessModule(currentUser.role, moduleId, isCrmEnabledForCurrentUser)) {
      addToast('error', language === 'ar' ? 'غير مصرح بالوصول لهذه الوحدة' : 'Access restricted for your active role.');
      return;
    }
    setActiveModule(moduleId);
  };

  const resolveDefaultPropertyForUser = (target: UserAccount): string | null => {
    if (target.role === 'owner') {
      return properties.find((p) => p.ownerId === target.ownerId)?.id ?? null;
    }
    if (target.role === 'property_agent') {
      return (
        properties.find((p) => target.assignedPropertyIds.includes(p.id))?.id ??
        target.assignedPropertyIds[0] ??
        null
      );
    }
    if (target.role === 'tenant') {
      return (
        leases.find((l) => l.tenantId === target.tenantId)?.propertyId ??
        properties[0]?.id ??
        null
      );
    }
    if (target.role === 'maintenance_provider') {
      return (
        workOrders.find((w) => w.assignedVendorId === target.vendorId)?.propertyId ??
        properties[0]?.id ??
        null
      );
    }
    return (
      properties.find(
        (p) => (p.category === 'Commercial' || Boolean(p.isInstitutional)) && Boolean(p.ownerAdminAccessGranted)
      )?.id ??
      properties[0]?.id ??
      null
    );
  };

  const switchDemoRole = (role: PrimaryRole) => {
    const target = users.find((u) => u.role === role);
    if (!target) return;
    setCurrentUserId(target.id);
    setActiveModule('dashboard');
    setSelectedPropertyId(resolveDefaultPropertyForUser(target));
    setSelectedBrokerId(null);
    setViewMode('workspace');
    addToast('info', `${language === 'ar' ? 'تم التبديل إلى' : 'Switched workspace to'}: ${target.name}`);
  };

  const signInWithEmail = (email: string, roleHint?: PrimaryRole): boolean => {
    const found =
      users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase()) ??
      (roleHint ? users.find((u) => u.role === roleHint) : undefined);
    if (!found) return false;
    setCurrentUserId(found.id);
    setActiveModule('dashboard');
    setSelectedPropertyId(resolveDefaultPropertyForUser(found));
    setSelectedBrokerId(null);
    setViewMode('workspace');
    addToast('success', language === 'ar' ? 'تم تسجيل الدخول بنجاح' : `Signed in as ${found.name}`);
    return true;
  };

  const signOut = () => {
    setViewMode('landing');
    setActiveModule('dashboard');
  };

  const toggleCrmEntitlement = (userId: string) => {
    setCrmEntitlements((prev) =>
      prev.map((item) => {
        if (item.userId !== userId) return item;
        const nextEnabled = !item.enabled;
        const today = new Date().toISOString().slice(0, 10);
        return {
          ...item,
          enabled: nextEnabled,
          enabledDate: nextEnabled ? today : item.enabledDate,
          expiryDate: nextEnabled ? '2027-11-26' : null,
          history: [
            {
              date: today,
              action: nextEnabled ? 'CRM Module Enabled' : 'CRM Module Disabled',
              by: currentUser.name,
            },
            ...item.history,
          ],
        };
      })
    );
    addToast('success', language === 'ar' ? 'تم تحديث صلاحية CRM' : 'CRM entitlement updated.');
  };

  const toggleWishlist = (propertyId: string) => {
    setWishlistPropertyIds((prev) => {
      const exists = prev.includes(propertyId);
      addToast(
        'info',
        exists
          ? language === 'ar' ? 'تمت الإزالة من المفضلة' : 'Removed from wishlist'
          : language === 'ar' ? 'تمت الإضافة إلى المفضلة' : 'Saved to wishlist'
      );
      return exists ? prev.filter((id) => id !== propertyId) : [...prev, propertyId];
    });
  };

  const toggleUnitWishlist = (unitId: string, propertyId: string) => {
    setWishlistUnitIds((prev) => {
      const exists = prev.includes(unitId);
      if (!exists) {
        setWishlistPropertyIds((pPrev) => (pPrev.includes(propertyId) ? pPrev : [...pPrev, propertyId]));
      }
      addToast(
        'info',
        exists
          ? language === 'ar' ? 'تمت إزالة الوحدة من المفضلة' : 'Removed unit from wishlist'
          : language === 'ar' ? 'تم حفظ الوحدة في المفضلة' : 'Unit saved to wishlist'
      );
      return exists ? prev.filter((id) => id !== unitId) : [...prev, unitId];
    });
  };

  const contactAgentForUnit = (brokerId: string, propertyId: string, unitId: string, note?: string) => {
    const broker = brokers.find((b) => b.id === brokerId);
    const prop = properties.find((p) => p.id === propertyId);
    const unit = units.find((u) => u.id === unitId);
    if (!broker || !prop || !unit) return;

    const alreadySaved = wishlistUnitIds.includes(unit.id);
    if (!alreadySaved) {
      setWishlistUnitIds((prev) => [...prev, unit.id]);
    }
    setWishlistPropertyIds((prev) => (prev.includes(prop.id) ? prev : [...prev, prop.id]));

    const today = new Date().toISOString().slice(0, 10);
    setLeads((prev) => [
      {
        id: `LED-${Date.now().toString().slice(-4)}`,
        name: currentUser.name,
        email: currentUser.email,
        phone: currentUser.phone,
        propertyId: prop.id,
        source: 'Direct Portal',
        stage: 'New Enquiry',
        assignedAgentId: broker.id,
        nextFollowUp: today,
        proposedBudget: unit.monthlyRent,
        currency: unit.currency,
        notes: note?.trim() || `Tenant contacted ${broker.name} regarding Unit ${unit.unitNumber} (${prop.name}).`,
      },
      ...prev,
    ]);

    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        title: `Tenant Enquiry for Unit ${unit.unitNumber} — ${broker.name}`,
        description: `${currentUser.name} contacted agent ${broker.name} about Unit ${unit.unitNumber} at ${prop.name}.`,
        date: today,
        priority: 'Medium',
        category: 'Property Agent Enquiry',
        relatedEntity: unit.unitNumber,
        read: false,
        targetModule: 'crm',
        roles: ['property_agent'],
      },
      ...prev,
    ]);

    addToast(
      'success',
      alreadySaved
        ? `Contact request sent to ${broker.name} for Unit ${unit.unitNumber} (already in wishlist).`
        : `Contact sent to ${broker.name}. Unit ${unit.unitNumber} was automatically saved to your wishlist!`
    );
  };

  const ownerSharePropertyWithAgent: AppContextValue['ownerSharePropertyWithAgent'] = (input) => {
    const broker = brokers.find((b) => b.id === input.brokerId);
    const prop = properties.find((p) => p.id === input.propertyId);
    const unit = input.unitId ? units.find((u) => u.id === input.unitId) : undefined;
    if (!broker || !prop) return;
    const today = new Date().toISOString().slice(0, 10);

    const mandate: OwnerAgentMandate = {
      id: `MND-${Date.now().toString().slice(-4)}`,
      ownerId: prop.ownerId,
      ownerName: prop.ownerName,
      brokerId: broker.id,
      brokerName: broker.name,
      propertyId: prop.id,
      propertyName: prop.name,
      unitId: unit?.id,
      unitNumber: unit?.unitNumber,
      targetMonthlyRent: input.targetMonthlyRent,
      currency: prop.currency,
      preferredTenantProfile: input.preferredTenantProfile,
      notes: input.notes,
      sharedAt: today,
      status: 'Shared — Sourcing Tenant',
    };
    setAgentMandates((prev) => [mandate, ...prev]);
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        title: `Owner Mandate Shared — ${prop.name}${unit ? ` (${unit.unitNumber})` : ''}`,
        description: `${currentUser.name} shared property details with ${broker.name} to source a qualified tenant.`,
        date: today,
        priority: 'High',
        category: 'Tenant Finder Mandate',
        relatedEntity: prop.id,
        read: false,
        targetModule: 'brokerDirectory',
        roles: ['property_agent'],
      },
      ...prev,
    ]);
    addToast('success', `Shared ${prop.name} details with ${broker.name} to find a tenant.`);
  };

  const agentProposeTenantForMandate: AppContextValue['agentProposeTenantForMandate'] = (input) => {
    const target = agentMandates.find((m) => m.id === input.mandateId);
    if (!target) return;
    const today = new Date().toISOString().slice(0, 10);

    setAgentMandates((prev) =>
      prev.map((m) =>
        m.id === input.mandateId
          ? {
              ...m,
              status: 'Tenant Found — Proposed to Owner',
              proposedTenant: {
                name: input.tenantName.trim(),
                email: input.tenantEmail.trim(),
                phone: input.tenantPhone.trim(),
                proposedAt: today,
                agentNotes: input.agentNotes.trim(),
              },
            }
          : m
      )
    );

    setLeads((prev) => [
      {
        id: `LED-${Date.now().toString().slice(-4)}`,
        name: input.tenantName.trim(),
        email: input.tenantEmail.trim(),
        phone: input.tenantPhone.trim(),
        propertyId: target.propertyId,
        source: 'Broker Referral',
        stage: 'Qualified',
        assignedAgentId: target.brokerId,
        nextFollowUp: today,
        proposedBudget: target.targetMonthlyRent,
        currency: target.currency,
        notes: `Matched for owner mandate ${target.id}: ${input.agentNotes.trim()}`,
      },
      ...prev,
    ]);

    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        title: `Tenant Found by Agent — ${target.propertyName}`,
        description: `${target.brokerName} proposed tenant ${input.tenantName.trim()} for ${target.propertyName}${target.unitNumber ? ` (${target.unitNumber})` : ''}.`,
        date: today,
        priority: 'High',
        category: 'Tenant Finder Mandate',
        relatedEntity: target.propertyId,
        read: false,
        targetModule: 'propertyAgents',
        roles: ['owner'],
      },
      ...prev,
    ]);
    addToast('success', `Proposed tenant ${input.tenantName.trim()} to ${target.ownerName}.`);
  };

  const toggleOwnerAdminAccess = (propertyId: string) => {
    setProperties((prev) =>
      prev.map((p) => {
        if (p.id !== propertyId) return p;
        const nextGranted = !p.ownerAdminAccessGranted;
        addToast(
          'success',
          nextGranted
            ? `Granted Company Admin management access for ${p.name}.`
            : `Revoked Company Admin management access for ${p.name}.`
        );
        return { ...p, ownerAdminAccessGranted: nextGranted };
      })
    );
  };

  const createReservation = (
    propertyId: string,
    unitId: string,
    proposedMoveIn: string,
    notes: string
  ) => {
    const conflict = reservations.some(
      (r) =>
        r.unitId === unitId &&
        ['Request Submitted', 'Awaiting Owner Approval', 'Temporarily Reserved', 'Documents Pending', 'Approved'].includes(r.status)
    );
    if (conflict) {
      addToast('warning', 'This unit already has an active reservation hold.');
      return;
    }
    const unit = units.find((u) => u.id === unitId);
    const prop = properties.find((p) => p.id === propertyId);
    if (!unit || !prop) return;

    const resId = `RES-2026-${Math.floor(100 + Math.random() * 899)}`;
    const newRes: PropertyReservation = {
      id: resId,
      propertyId,
      unitId,
      unitNumber: unit.unitNumber,
      tenantId: currentUser.tenantId ?? 'TEN-001',
      tenantName: currentUser.name,
      ownerId: prop.ownerId,
      requestedDate: new Date().toISOString().slice(0, 10),
      expiryDate: '2026-12-08',
      proposedMoveIn,
      monthlyRent: unit.monthlyRent,
      currency: unit.currency,
      status: 'Request Submitted',
      notes,
      verifiedByAdminOrOwner: false,
      propertyLocked: false,
    };
    setReservations((prev) => [newRes, ...prev]);

    const assignedBroker = brokers.find((b) => b.id === prop.assignedBrokerId);
    const agentBrokerageFee = Math.round(unit.monthlyRent * 0.5);

    const newOnb: TenantOnboardingRecord = {
      id: `ONB-${Date.now().toString().slice(-4)}`,
      reservationId: resId,
      tenantId: currentUser.tenantId ?? 'TEN-001',
      tenantName: currentUser.name,
      tenantEmail: currentUser.email,
      tenantPhone: currentUser.phone,
      propertyId,
      unitId,
      unitNumber: unit.unitNumber,
      ownerId: prop.ownerId,
      monthlyRent: unit.monthlyRent,
      securityDepositAmount: unit.monthlyRent,
      agentBrokerageFee,
      brokerageFeePaid: false,
      assignedBrokerId: assignedBroker?.id,
      assignedAgentName: assignedBroker?.name,
      currency: unit.currency,
      currentStep: 1,
      tenancyActivated: false,
      requestVerified: false,
      contactHistory: [],
      propertyLocked: false,
      tenantDocumentsSubmitted: false,
      contractSent: false,
      securityDepositPaid: false,
      contractSigned: false,
      governmentRegistered: false,
      registrationCertificateSubmitted: false,
      steps: [
        { stepNumber: 1, label: 'Tenant Request Verified', labelAr: 'التحقق من طلب المستأجر', completed: false, required: true },
        { stepNumber: 2, label: 'Property Visit Booked', labelAr: 'حجز موعد معاينة العقار', completed: false, required: true },
        { stepNumber: 3, label: 'Property Locked by Tenant', labelAr: 'قفل العقار من قبل المستأجر', completed: false, required: true },
        { stepNumber: 4, label: 'Tenant Documents Submitted', labelAr: 'تقديم مستندات المستأجر', completed: false, required: true, jurisdictionNote: `${prop.country} ID / Passport & Income Proof` },
        { stepNumber: 5, label: 'Tenancy Contract Sent', labelAr: 'إرسال عقد الإيجار للمستأجر', completed: false, required: true },
        { stepNumber: 6, label: 'Security Deposit & Agent Brokerage Fee Paid', labelAr: 'سداد مبلغ التأمين ورسوم وساطة الوكيل', completed: false, required: true },
        { stepNumber: 7, label: 'Contract Signed', labelAr: 'توقيع عقد الإيجار', completed: false, required: true },
        { stepNumber: 8, label: 'Government Registration Submitted', labelAr: 'التسجيل الحكومي للعقد', completed: false, required: true, jurisdictionNote: prop.country === 'Qatar' ? 'Baladiya Municipal Lease Registry' : 'RERA Ejari / Tawtheeq' },
        { stepNumber: 9, label: 'Registration Certificate Submitted', labelAr: 'تقديم شهادة التسجيل', completed: false, required: true },
        { stepNumber: 10, label: 'Tenancy Activated', labelAr: 'تفعيل عقد الإيجار', completed: false, required: true },
      ],
    };
    setOnboardingRecords((prev) => [newOnb, ...prev]);
    addToast('success', 'Reservation & automated onboarding workflow started. Tenancy remains inactive until final activation.');
  };

  const updateReservationStatus = (resId: string, status: PropertyReservation['status']) => {
    setReservations((prev) => prev.map((r) => (r.id === resId ? { ...r, status } : r)));
    addToast('success', `Reservation ${resId} updated to ${status}.`);
  };

  const applyOnboardingStep = (
    rec: TenantOnboardingRecord,
    stepNumber: number,
    actorNote: string,
    patch: Partial<TenantOnboardingRecord>
  ): TenantOnboardingRecord => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const steps = rec.steps.map((s) =>
      s.stepNumber === stepNumber
        ? { ...s, completed: true, completedAt: now, actorNote }
        : s
    );
    const nextIncomplete = steps.find((s) => !s.completed)?.stepNumber ?? 10;
    return {
      ...rec,
      ...patch,
      steps,
      currentStep: nextIncomplete,
    };
  };

  const verifyTenantRequest = (onboardingId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let linkedResId: string | undefined;
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        linkedResId = rec.reservationId;
        return applyOnboardingStep(rec, 1, `Verified by ${currentUser.name}`, {
          requestVerified: true,
          verifiedBy: currentUser.name,
          verifiedAt: now,
        });
      })
    );
    if (linkedResId) {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === linkedResId
            ? { ...r, verifiedByAdminOrOwner: true, verifiedAt: now, status: r.status === 'Request Submitted' ? 'Awaiting Owner Approval' : r.status }
            : r
        )
      );
    }
    addToast('success', 'Tenant request verified. Checklist updated automatically.');
  };

  const logTenantContact = (
    onboardingId: string,
    channel: OnboardingContactLog['channel'],
    message: string
  ) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const entry: OnboardingContactLog = {
      id: `CNT-${Date.now().toString().slice(-4)}`,
      date: now,
      by: currentUser.name,
      channel,
      message,
    };
    setOnboardingRecords((prev) =>
      prev.map((rec) =>
        rec.id === onboardingId
          ? { ...rec, contactHistory: [entry, ...rec.contactHistory] }
          : rec
      )
    );
    addToast('success', `Contact logged via ${channel}.`);
  };

  const bookPropertyVisit = (onboardingId: string, date: string, time: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let linkedResId: string | undefined;
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        linkedResId = rec.reservationId;
        return applyOnboardingStep(rec, 2, `${date} at ${time}`, {
          visitBooking: { date, time, bookedBy: currentUser.name, bookedAt: now },
        });
      })
    );
    if (linkedResId) {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === linkedResId ? { ...r, visitDate: date, visitTime: time } : r
        )
      );
    }
    addToast('success', `Property visit booked for ${date} at ${time}. Checklist updated automatically.`);
  };

  const lockPropertyByTenant = (onboardingId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let targetUnitId: string | undefined;
    let targetResId: string | undefined;
    let targetUnitNumber = '';
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        targetUnitId = rec.unitId;
        targetResId = rec.reservationId;
        targetUnitNumber = rec.unitNumber;
        return applyOnboardingStep(rec, 3, `Locked by ${currentUser.name}`, {
          propertyLocked: true,
          lockedBy: currentUser.name,
          lockedAt: now,
        });
      })
    );
    if (targetUnitId) {
      setUnits((prev) =>
        prev.map((u) => (u.id === targetUnitId ? { ...u, status: 'Reserved' } : u))
      );
    }
    if (targetResId) {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === targetResId
            ? { ...r, propertyLocked: true, lockedAt: now, status: 'Temporarily Reserved' }
            : r
        )
      );
    }
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        title: `Property Locked by Tenant — Unit ${targetUnitNumber}`,
        description: `${currentUser.name} locked Unit ${targetUnitNumber}. Admin and Owner can now view Property Locked status and await document submission.`,
        date: now.slice(0, 10),
        priority: 'High',
        category: 'Leasing & Locking',
        relatedEntity: targetUnitNumber,
        read: false,
        targetModule: 'leasing',
        roles: ['company_admin', 'owner', 'property_agent'],
      },
      ...prev,
    ]);
    addToast('success', 'Property locked from tenant side. Owner & Company Admin notified.');
  };

  const submitTenantOnboardingDocs = (
    onboardingId: string,
    idNumber: string,
    idDocName: string,
    incomeDocName: string
  ) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let targetPropId = 'QAT-PROP-001';
    let targetUnitId = '';
    let targetTenantName = currentUser.name;
    let targetResId: string | undefined;
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        targetPropId = rec.propertyId;
        targetUnitId = rec.unitId;
        targetTenantName = rec.tenantName;
        targetResId = rec.reservationId;
        return applyOnboardingStep(rec, 4, `${idDocName} + ${incomeDocName}`, {
          tenantDocumentsSubmitted: true,
          submittedDocuments: {
            idNumber,
            idDocName,
            incomeDocName,
            submittedAt: now,
          },
        });
      })
    );
    if (targetResId) {
      setReservations((prev) =>
        prev.map((r) => (r.id === targetResId ? { ...r, status: 'Documents Pending' } : r))
      );
    }
    addDocumentRecord({
      name: `Tenant Verification Pack — ${idDocName} (${idNumber})`,
      category: 'Tenant documents',
      propertyId: targetPropId,
      unitId: targetUnitId,
      relatedUser: targetTenantName,
      status: 'Submitted',
      fileType: 'PDF',
      allowedRoles: ['company_admin', 'owner', 'property_agent', 'tenant'],
      templateKey: 'tenant_id_pack',
    });
    addToast('success', 'Tenant documents submitted to vault. Checklist updated automatically.');
  };

  const sendTenancyContractToTenant = (onboardingId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let targetPropId = 'QAT-PROP-001';
    let targetUnitId = '';
    let targetUnitNum = '';
    let targetTenantName = '';
    let targetResId: string | undefined;
    const contractRef = `CNT-2026-${Math.floor(1000 + Math.random() * 8999)}`;
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        targetPropId = rec.propertyId;
        targetUnitId = rec.unitId;
        targetUnitNum = rec.unitNumber;
        targetTenantName = rec.tenantName;
        targetResId = rec.reservationId;
        return applyOnboardingStep(rec, 5, `${contractRef} sent by ${currentUser.name}`, {
          contractSent: true,
          contractSentAt: now,
          contractSentBy: currentUser.name,
          contractRef,
        });
      })
    );
    if (targetResId) {
      setReservations((prev) =>
        prev.map((r) => (r.id === targetResId ? { ...r, status: 'Approved' } : r))
      );
    }
    addDocumentRecord({
      name: `Tenancy Contract Agreement (${contractRef}) — ${targetUnitNum}`,
      category: 'Tenancy contracts',
      propertyId: targetPropId,
      unitId: targetUnitId,
      relatedUser: targetTenantName,
      status: 'Under Review',
      fileType: 'PDF',
      allowedRoles: ['company_admin', 'owner', 'property_agent', 'tenant'],
      templateKey: 'tenancy_agreement',
    });
    addToast('success', `Tenancy contract ${contractRef} sent to tenant.`);
  };

  const recordSecurityDeposit = (onboardingId: string, paymentRef: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        const totalDue = rec.securityDepositAmount + rec.agentBrokerageFee;
        return applyOnboardingStep(
          rec,
          6,
          `Ref ${paymentRef} · Deposit ${rec.currency} ${rec.securityDepositAmount.toLocaleString()} + Agent Fee ${rec.currency} ${rec.agentBrokerageFee.toLocaleString()} (Total ${rec.currency} ${totalDue.toLocaleString()})`,
          {
            securityDepositPaid: true,
            brokerageFeePaid: true,
            securityDepositRef: paymentRef,
            securityDepositPaidAt: now,
          }
        );
      })
    );
    addToast('success', `Security deposit & agent brokerage fee (${paymentRef}) recorded. Checklist updated automatically.`);
  };

  const signTenancyContract = (onboardingId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        return applyOnboardingStep(rec, 7, `Signed by ${currentUser.name}`, {
          contractSigned: true,
          signedAt: now,
        });
      })
    );
    addToast('success', 'Tenancy contract signed. Ready for government registration.');
  };

  const submitGovernmentRegistration = (
    onboardingId: string,
    authority: string,
    registrationRef: string
  ) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        return applyOnboardingStep(rec, 8, `${authority} · ${registrationRef}`, {
          governmentRegistered: true,
          govAuthority: authority,
          govRegistrationRef: registrationRef,
          govRegisteredAt: now,
        });
      })
    );
    addToast('success', `Government registration submitted (${authority}: ${registrationRef}).`);
  };

  const submitRegistrationCertificate = (onboardingId: string, certificateName: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    let targetPropId = 'QAT-PROP-001';
    let targetUnitId = '';
    let targetTenantName = currentUser.name;
    setOnboardingRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== onboardingId) return rec;
        targetPropId = rec.propertyId;
        targetUnitId = rec.unitId;
        targetTenantName = rec.tenantName;
        return applyOnboardingStep(rec, 9, certificateName, {
          registrationCertificateSubmitted: true,
          registrationCertificateName: certificateName,
          certificateSubmittedAt: now,
        });
      })
    );
    addDocumentRecord({
      name: `Government Tenancy Registration Certificate — ${certificateName}`,
      category: 'Property registration',
      propertyId: targetPropId,
      unitId: targetUnitId,
      relatedUser: targetTenantName,
      status: 'Approved',
      fileType: 'PDF',
      allowedRoles: ['company_admin', 'owner', 'property_agent', 'tenant'],
      templateKey: 'gov_registration_cert',
    });
    addToast('success', 'Registration certificate submitted. Ready for Company Admin / Owner tenancy activation.');
  };

  const activateTenantLease = (onboardingId: string) => {
    const target = onboardingRecords.find((r) => r.id === onboardingId);
    if (!target) return;
    if (!target.contractSigned || !target.securityDepositPaid || !target.registrationCertificateSubmitted) {
      addToast('warning', 'Complete security deposit, contract signing, and registration certificate submission before activating tenancy.');
      return;
    }
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const prop = properties.find((p) => p.id === target.propertyId);

    setOnboardingRecords((prev) =>
      prev.map((rec) =>
        rec.id === onboardingId
          ? applyOnboardingStep(rec, 10, `Activated by ${currentUser.name}`, {
              tenancyActivated: true,
              activatedBy: currentUser.name,
              activatedAt: now,
            })
          : rec
      )
    );

    if (target.reservationId) {
      setReservations((prev) =>
        prev.map((r) =>
          r.id === target.reservationId ? { ...r, status: 'Converted to Tenancy' } : r
        )
      );
    }

    setUnits((prev) =>
      prev.map((u) =>
        u.id === target.unitId
          ? {
              ...u,
              status: 'Occupied',
              tenantId: target.tenantId,
              tenantName: target.tenantName,
              advertised: false,
            }
          : u
      )
    );

    setProperties((prev) =>
      prev.map((p) => {
        if (p.id !== target.propertyId) return p;
        const nextOccupied = Math.min(p.totalUnits, p.occupiedUnits + 1);
        const nextVacant = Math.max(0, p.totalUnits - nextOccupied);
        return {
          ...p,
          occupiedUnits: nextOccupied,
          vacantUnits: nextVacant,
          occupancyRate: Number(((nextOccupied / Math.max(1, p.totalUnits)) * 100).toFixed(2)),
        };
      })
    );

    const newLease: LeaseRecord = {
      id: `LSE-2026-${Math.floor(100 + Math.random() * 899)}`,
      contractRef: target.contractRef ?? `CNT-${target.id}`,
      propertyId: target.propertyId,
      unitId: target.unitId,
      unitNumber: target.unitNumber,
      ownerId: target.ownerId,
      ownerName: prop?.ownerName ?? 'Portfolio Owner',
      tenantId: target.tenantId,
      tenantName: target.tenantName,
      startDate: now.slice(0, 10),
      endDate: '2027-12-31',
      annualRent: target.monthlyRent * 12,
      monthlyRent: target.monthlyRent,
      securityDeposit: target.securityDepositAmount,
      agentBrokerageFee: target.agentBrokerageFee,
      currency: target.currency,
      paymentFrequency: 'Monthly',
      status: 'Active',
      registrationStatus: 'Registered (Demo)',
      version: 1,
      specialConditions: `Activated after ${target.govAuthority ?? 'Municipal'} registration (${target.govRegistrationRef ?? 'Verified'}).`,
      workflowStep: 22,
      alertIntervalsDays: [60, 30, 15, 7],
      approvalHistory: [
        { date: now.slice(0, 10), actor: target.tenantName, action: 'Signed Contract & Submitted Registration Certificate' },
        { date: now.slice(0, 10), actor: currentUser.name, action: 'Tenancy Activated' },
      ],
    };
    setLeases((prev) => [newLease, ...prev]);
    addToast('success', `Tenancy activated for ${target.tenantName} — Unit ${target.unitNumber}.`);
  };

  const createMaintenanceComplaint: AppContextValue['createMaintenanceComplaint'] = (input) => {
    const prop = properties.find((p) => p.id === input.propertyId);
    const unit = units.find((u) => u.id === input.unitId);
    if (!prop || !unit) return;
    const newWo: MaintenanceWorkOrder = {
      id: `WO-2026-${Math.floor(200 + Math.random() * 799)}`,
      complaintId: `CMP-2026-${Math.floor(400 + Math.random() * 599)}`,
      propertyId: prop.id,
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      ownerId: prop.ownerId,
      tenantId: currentUser.tenantId ?? 'TEN-001',
      tenantName: currentUser.name,
      category: input.category,
      description: input.description,
      priority: input.priority,
      priorityConfirmedByOwner: false,
      preferredAppointment: input.preferredAppointment,
      status: 'Owner Review',
      createdAt: new Date().toISOString().slice(0, 10),
      beforeNotes: 'Reported via Tenant Portal; awaiting owner review & provider selection.',
      afterNotes: '',
      hasBeforeEvidence: true,
      hasAfterEvidence: false,
      tenantConfirmed: null,
    };
    setWorkOrders((prev) => [newWo, ...prev]);
    addToast('success', `Complaint ${newWo.complaintId} submitted for Owner review.`);
  };

  const approveQuoteAndAssignVendor = (quoteId: string) => {
    const quote = quotes.find((q) => q.id === quoteId);
    if (!quote) return;
    const vendor = vendors.find((v) => v.id === quote.vendorId);
    if (!vendor || !vendor.verified || !vendor.active) {
      addToast('error', 'Only verified active vendors can be assigned to jobs.');
      return;
    }
    setQuotes((prev) =>
      prev.map((q) =>
        q.workOrderId === quote.workOrderId
          ? { ...q, approvalStatus: q.id === quoteId ? 'Approved' : 'Rejected' }
          : q
      )
    );
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === quote.workOrderId
          ? {
              ...wo,
              assignedVendorId: vendor.id,
              assignedVendorName: vendor.name,
              assignedTechnicianName: vendor.technicians[0]?.name ?? 'Assigned Specialist',
              priorityConfirmedByOwner: true,
              status: 'Assigned',
            }
          : wo
      )
    );
    addToast('success', `Approved ${quote.quoteNumber} and assigned ${vendor.name}.`);
  };

  const assignVerifiedVendorDirect = (workOrderId: string, vendorId: string) => {
    const vendor = vendors.find((v) => v.id === vendorId);
    if (!vendor || !vendor.verified || !vendor.active) {
      addToast('error', 'Only verified active vendors can be assigned.');
      return;
    }
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === workOrderId
          ? {
              ...wo,
              assignedVendorId: vendor.id,
              assignedVendorName: vendor.name,
              assignedTechnicianName: vendor.technicians[0]?.name ?? 'Assigned Technician',
              priorityConfirmedByOwner: true,
              status: 'Assigned',
            }
          : wo
      )
    );
    addToast('success', `Assigned ${vendor.name} to ${workOrderId}.`);
  };

  const addVerifiedVendor: AppContextValue['addVerifiedVendor'] = (input) => {
    const newVendor: VendorCompany = {
      id: `VND-${String(vendors.length + 1).padStart(3, '0')}`,
      name: input.name.trim(),
      nameAr: (input.nameAr?.trim() || input.name.trim()),
      categories: input.categories.length > 0 ? input.categories : ['General maintenance'],
      coverageAreas: input.coverageAreas.length > 0 ? input.coverageAreas : ['Doha', 'Dubai'],
      licenceNumber: input.licenceNumber.trim() || `CR-${Date.now().toString().slice(-5)}`,
      licenceExpiry: input.licenceExpiry?.trim() || '2027-12-31',
      insuranceStatus: 'Active (Demo)',
      insuranceExpiry: input.insuranceExpiry?.trim() || '2027-12-31',
      verified: true,
      active: true,
      teamCapacity: input.teamCapacity && input.teamCapacity > 0 ? input.teamCapacity : 8,
      operatingHours: input.operatingHours?.trim() || '08:00–18:00 (24/7 Emergency)',
      description: input.description?.trim() || 'Verified facility & building maintenance contractor registered by Company Administrator.',
      avgResponseHours: 2.0,
      avgCompletionHours: 12.0,
      slaComplianceRate: 97,
      verifiedRating: 4.9,
      disputeCount: 0,
      contactEmail: input.contactEmail.trim(),
      contactPhone: input.contactPhone.trim(),
      technicians: [
        {
          id: `TEC-${Date.now().toString().slice(-4)}`,
          name: input.technicianName.trim() || 'Assigned Lead Technician',
          specialty: input.technicianSpecialty.trim() || (input.categories[0] ?? 'General MEP'),
        },
      ],
    };
    setVendors((prev) => [newVendor, ...prev]);
    addToast('success', `Added verified vendor: ${newVendor.name}.`);
  };

  const verifyExistingVendor = (vendorId: string) => {
    setVendors((prev) =>
      prev.map((v) =>
        v.id === vendorId ? { ...v, verified: true, active: true } : v
      )
    );
    addToast('success', 'Vendor verified and activated for dispatch.');
  };

  const updateWorkOrderByProvider = (workOrderId: string, patch: Partial<MaintenanceWorkOrder>) => {
    setWorkOrders((prev) =>
      prev.map((wo) => (wo.id === workOrderId ? { ...wo, ...patch } : wo))
    );
    addToast('success', `Work order ${workOrderId} updated.`);
  };

  const tenantConfirmOrDisputeWork = (
    workOrderId: string,
    confirmed: boolean,
    disputeReason?: string
  ) => {
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === workOrderId
          ? {
              ...wo,
              tenantConfirmed: confirmed,
              disputeReason: confirmed ? undefined : disputeReason,
              status: confirmed ? 'Owner Closure Pending' : 'Disputed',
            }
          : wo
      )
    );
    addToast(
      confirmed ? 'success' : 'warning',
      confirmed
        ? `Completion confirmed for ${workOrderId}. Sent to Owner for final closure.`
        : `Dispute logged for ${workOrderId}. Owner notified.`
    );
  };

  const ownerCloseOrReopenWork = (workOrderId: string, close: boolean) => {
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === workOrderId
          ? { ...wo, status: close ? 'Closed' : 'In Progress' }
          : wo
      )
    );
    addToast('info', close ? `Work order ${workOrderId} closed by Owner.` : `Work order ${workOrderId} reopened.`);
  };

  const ownerApproveInvoice = (workOrderId: string) => {
    const target = workOrders.find((w) => w.id === workOrderId);
    if (!target || !target.invoice) return;
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === workOrderId && wo.invoice
          ? { ...wo, invoice: { ...wo.invoice, status: 'Approved' } }
          : wo
      )
    );
    // Record approved maintenance expense in ledger for reconciliation
    const newLedger: LedgerEntry = {
      id: `LDG-MNT-${Date.now()}`,
      propertyId: target.propertyId,
      unitId: target.unitId,
      unitNumber: target.unitNumber,
      ownerId: target.ownerId,
      periodMonth: '2026-11',
      date: new Date().toISOString().slice(0, 10),
      dueDate: target.invoice.dueDate,
      type: 'Maintenance Expense',
      description: `Approved Vendor Invoice ${target.invoice.invoiceNumber} (${target.id})`,
      amountBilled: target.invoice.total,
      amountPaid: target.invoice.total,
      currency: target.invoice.currency,
      status: 'Approved',
      transactionRef: target.invoice.invoiceNumber,
    };
    setLedger((prev) => [...prev, newLedger]);
    addToast('success', `Invoice ${target.invoice.invoiceNumber} approved and posted to property ledger.`);
  };

  const ownerConfirmWorkOrderPriority = (
    workOrderId: string,
    priority: MaintenanceWorkOrder['priority']
  ) => {
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === workOrderId ? { ...wo, priority, priorityConfirmedByOwner: true } : wo
      )
    );
    addToast('success', `Priority (${priority}) confirmed by Owner for ${workOrderId}.`);
  };

  const submitWorkOrderInvoice = (workOrderId: string, amount: number) => {
    const target = workOrders.find((w) => w.id === workOrderId);
    const prop = properties.find((p) => p.id === target?.propertyId);
    if (!target || !prop) return;
    const isUae = prop.country === 'UAE';
    const taxAmount = isUae ? Math.round(amount * 0.05) : 0;
    const today = new Date().toISOString().slice(0, 10);
    const due = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10);
    setWorkOrders((prev) =>
      prev.map((wo) =>
        wo.id === workOrderId
          ? {
              ...wo,
              invoice: {
                invoiceNumber: `INV-${prop.country === 'UAE' ? 'UAE' : 'QAT'}-${Date.now().toString().slice(-4)}`,
                amount,
                taxAmount,
                taxTreatment: isUae
                  ? 'UAE jurisdiction — 5% VAT configured (demonstration)'
                  : 'Qatar jurisdiction — 0% standard VAT configured (demonstration)',
                total: amount + taxAmount,
                currency: prop.currency,
                issueDate: today,
                dueDate: due,
                status: 'Submitted',
              },
            }
          : wo
      )
    );
    addToast('success', `Invoice submitted for ${workOrderId} awaiting Owner approval.`);
  };

  const updateInspectionItem = (
    reportId: string,
    itemId: string,
    status: InspectionItemStatus,
    comment: string,
    evidenceAdded: boolean
  ) => {
    if ((status === 'Repair Required' || status === 'Damage/Complaint Observed') && (!comment.trim() || !evidenceAdded)) {
      addToast('error', 'Repair or damage items require both description comments and photographic evidence.');
      return;
    }
    setInspections((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? {
              ...rep,
              items: rep.items.map((it) =>
                it.id === itemId ? { ...it, status, comment, evidenceAdded } : it
              ),
            }
          : rep
      )
    );
    addToast('success', 'Inspection checklist item saved.');
  };

  const submitInspectionReport = (reportId: string) => {
    setInspections((prev) =>
      prev.map((rep) => (rep.id === reportId ? { ...rep, workflowStatus: 'Submitted' } : rep))
    );
    addToast('success', `Inspection report ${reportId} submitted for review.`);
  };

  const createInspectionReport: AppContextValue['createInspectionReport'] = ({
    propertyId,
    unitId,
    type,
    inspectorName,
  }) => {
    const unit = units.find((u) => u.id === unitId);
    if (!unit) return;
    const allSections: InspectionReport['items'][number]['category'][] = [
      'Walls',
      'Floors',
      'Ceilings',
      'Doors',
      'Windows',
      'Plumbing',
      'Electrical',
      'AC',
      'Kitchen',
      'Bathrooms',
      'Appliances',
      'Furniture',
      'Parking',
      'General condition',
    ];
    const newId = `INSP-2026-${Math.floor(100 + Math.random() * 899)}`;
    const report: InspectionReport = {
      id: newId,
      propertyId,
      unitId,
      unitNumber: unit.unitNumber,
      type,
      date: new Date().toISOString().slice(0, 10),
      inspectorName: inspectorName.trim() || currentUser.name,
      tenantId: unit.tenantId ?? 'TEN-001',
      tenantName: unit.tenantName ?? 'Tariq Al-Mansoori (Demo)',
      workflowStatus: 'Draft',
      tenantAcknowledged: false,
      ownerReviewed: false,
      items: allSections.map((cat, idx) => ({
        id: `${newId}-${idx + 1}`,
        category: cat,
        status: 'Unselected',
        comment: '',
        evidenceAdded: false,
      })),
    };
    setInspections((prev) => [report, ...prev]);
    addToast('success', `Created ${type} Condition Passport ${newId} with all 14 standard sections.`);
  };

  const acknowledgeInspectionByTenant = (reportId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setInspections((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? {
              ...rep,
              tenantAcknowledged: true,
              tenantAcknowledgedAt: now,
              workflowStatus: rep.ownerReviewed ? 'Completed' : 'Under Review',
            }
          : rep
      )
    );
    addToast('success', `Condition Report ${reportId} acknowledged by tenant.`);
  };

  const reviewInspectionByOwner = (reportId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setInspections((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? {
              ...rep,
              ownerReviewed: true,
              ownerReviewedAt: now,
              workflowStatus: rep.tenantAcknowledged ? 'Completed' : 'Under Review',
            }
          : rep
      )
    );
    addToast('success', `Condition Report ${reportId} reviewed & signed off by Owner.`);
  };

  const addTenantInspectionObservation: AppContextValue['addTenantInspectionObservation'] = (reportId, obs) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const entry: TenantInspectionObservation = {
      ...obs,
      id: `TOBS-${Date.now().toString().slice(-4)}`,
      date: now,
      by: currentUser.name,
    };
    setInspections((prev) =>
      prev.map((rep) =>
        rep.id === reportId
          ? {
              ...rep,
              tenantAcknowledged: obs.acknowledgedWithDisagreement ? true : rep.tenantAcknowledged,
              tenantAcknowledgedAt: obs.acknowledgedWithDisagreement ? now : rep.tenantAcknowledgedAt,
              tenantObservations: [entry, ...(rep.tenantObservations ?? [])],
            }
          : rep
      )
    );
    addToast('success', `Recorded separate tenant observation for ${reportId} without altering signed original checklist.`);
  };

  const updateOwnerInternalNotes = (reportId: string, notes: string) => {
    setInspections((prev) =>
      prev.map((rep) => (rep.id === reportId ? { ...rep, ownerInternalNotes: notes } : rep))
    );
    addToast('success', 'Owner internal inspection notes saved (hidden from tenant).');
  };

  const linkInspectionItemToWorkOrder = (reportId: string, itemId: string) => {
    const rep = inspections.find((r) => r.id === reportId);
    const item = rep?.items.find((i) => i.id === itemId);
    const prop = properties.find((p) => p.id === rep?.propertyId);
    if (!rep || !item || !prop) return;

    const woId = `WO-2026-${Math.floor(200 + Math.random() * 799)}`;
    const mappedCat: MaintenanceWorkOrder['category'] =
      item.category === 'AC'
        ? 'HVAC'
        : item.category === 'Plumbing' || item.category === 'Bathrooms'
        ? 'Plumbing'
        : item.category === 'Electrical'
        ? 'Electrical'
        : item.category === 'Appliances'
        ? 'Appliance repair'
        : 'General maintenance';

    const newWo: MaintenanceWorkOrder = {
      id: woId,
      complaintId: `INSP-${rep.id}`,
      propertyId: rep.propertyId,
      unitId: rep.unitId,
      unitNumber: rep.unitNumber,
      ownerId: prop.ownerId,
      tenantId: rep.tenantId,
      tenantName: rep.tenantName,
      category: mappedCat,
      description: `Condition Report ${rep.id} (${item.category}${item.locationDetail ? ` — ${item.locationDetail}` : ''}): ${item.comment || 'Defect flagged during inspection'}`,
      priority: item.severity === 'Critical' ? 'Urgent' : item.severity === 'High' ? 'High' : 'Medium',
      priorityConfirmedByOwner: currentUser.role === 'owner',
      preferredAppointment: '2026-11-30 10:00',
      status: 'Owner Review',
      createdAt: new Date().toISOString().slice(0, 10),
      beforeNotes: item.comment || 'Flagged in Digital Property Condition Report.',
      afterNotes: '',
      hasBeforeEvidence: item.evidenceAdded,
      hasAfterEvidence: false,
      tenantConfirmed: null,
    };
    setWorkOrders((prev) => [newWo, ...prev]);
    setInspections((prev) =>
      prev.map((r) =>
        r.id === reportId
          ? {
              ...r,
              items: r.items.map((it) =>
                it.id === itemId
                  ? { ...it, linkedWorkOrderId: woId, resolutionStatus: 'Linked to Maintenance' }
                  : it
              ),
            }
          : r
      )
    );
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        title: `Maintenance Ticket Created from Condition Report — ${woId}`,
        description: `${item.category} defect on Unit ${rep.unitNumber} (${rep.id}) linked to Maintenance Queue.`,
        date: new Date().toISOString().slice(0, 10),
        priority: 'High',
        category: 'Condition & Maintenance',
        relatedEntity: woId,
        read: false,
        targetModule: 'maintenance',
        roles: ['company_admin', 'owner', 'tenant'],
      },
      ...prev,
    ]);
    addToast('success', `Created & linked maintenance ticket ${woId} to Condition Report item.`);
  };

  const registerNewProperty: AppContextValue['registerNewProperty'] = (prop) => {
    const prefix = prop.country === 'Qatar' ? 'QAT' : 'UAE';
    const nextNum = String(properties.filter((p) => p.country === prop.country).length + 1).padStart(3, '0');
    const newProp: PropertyRecord = {
      ...prop,
      id: `${prefix}-PROP-${nextNum}`,
      occupiedUnits: 0,
      vacantUnits: prop.totalUnits,
      occupancyRate: 0,
    };
    setProperties((prev) => [newProp, ...prev]);
    addToast('success', `Property ${newProp.id} (${newProp.name}) submitted for authority verification.`);
  };

  const updateUnitReadiness = (unitId: string, field: keyof UnitRecord['readiness']) => {
    setUnits((prev) =>
      prev.map((u) => {
        if (u.id !== unitId) return u;
        const nextReadiness = { ...u.readiness, [field]: !u.readiness[field] };
        const stillReady =
          nextReadiness.cleaning &&
          nextReadiness.maintenance &&
          nextReadiness.inspection &&
          nextReadiness.listingReady;
        return {
          ...u,
          readiness: nextReadiness,
          advertised: stillReady ? u.advertised : false,
        };
      })
    );
  };

  const advertiseReadyUnit = (unitId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    const target = units.find((u) => u.id === unitId);
    if (!target) return;
    const allComplete =
      target.readiness.cleaning &&
      target.readiness.maintenance &&
      target.readiness.inspection &&
      target.readiness.listingReady;
    if (!allComplete) {
      addToast('warning', 'Complete all readiness checklist items before advertising.');
      return;
    }
    setUnits((prev) =>
      prev.map((u) =>
        u.id === unitId ? { ...u, advertised: true, advertisedAt: today } : u
      )
    );
    setNotifications((prev) => [
      {
        id: `NTF-${Date.now().toString().slice(-4)}`,
        title: `Property Ready & Advertised — Unit ${target.unitNumber}`,
        description: `Turnaround checklist completed for Unit ${target.unitNumber} (${target.propertyId}). Listing published to tenant discovery.`,
        date: today,
        priority: 'Medium',
        category: 'Vacancy Reduction',
        relatedEntity: target.unitNumber,
        read: false,
        targetModule: 'vacancyEngine',
        roles: ['company_admin', 'property_agent', 'owner'],
      },
      ...prev,
    ]);
    addToast('success', `Unit ${target.unitNumber} marked Property Ready & now Advertised!`);
  };

  const updateIncidentState = (incidentId: string, nextState: IncidentState, comment?: string) => {
    setIncidents((prev) =>
      prev.map((inc) =>
        inc.id === incidentId
          ? {
              ...inc,
              state: nextState,
              comments: comment?.trim()
                ? [
                    ...inc.comments,
                    { author: currentUser.name, date: new Date().toISOString().slice(0, 16).replace('T', ' '), text: comment.trim() },
                  ]
                : inc.comments,
            }
          : inc
      )
    );
    addToast('success', `Incident ${incidentId} moved to ${nextState}.`);
  };

  const addLead = (lead: Omit<CRMLead, 'id'>) => {
    const newLead: CRMLead = { ...lead, id: `LED-${Date.now().toString().slice(-4)}` };
    setLeads((prev) => [newLead, ...prev]);
    addToast('success', `Lead ${newLead.name} added to CRM pipeline.`);
  };

  const updateLeadStage = (leadId: string, stage: CRMLead['stage']) => {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, stage } : l)));
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const submitTenantFeedback = (fb: Omit<TenantFeedback, 'id' | 'date' | 'moderationStatus'>) => {
    const item: TenantFeedback = {
      ...fb,
      id: `FBK-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      moderationStatus: 'Pending Moderation',
    };
    setFeedbackList((prev) => [item, ...prev]);
    addToast('success', 'Verified tenancy feedback submitted for moderation.');
  };

  const inviteUser: AppContextValue['inviteUser'] = ({ name, email, role, propertyIds }) => {
    const newUser: UserAccount = {
      id: `USR-${Date.now().toString().slice(-4)}`,
      name: `${name} (Demo)`,
      nameAr: `${name} (تجريبي)`,
      email,
      phone: '+974 5500 0000',
      role,
      designation: role.replace('_', ' '),
      designationAr: role,
      companyId: 'COMP-GCC-01',
      active: true,
      mfaEnabled: false,
      assignedPropertyIds: propertyIds,
      lastLogin: 'Pending Activation',
    };
    setUsers((prev) => [newUser, ...prev]);
    addToast('success', `Invitation prepared for ${email} (${role}).`);
  };

  const toggleUserActive = (userId: string) => {
    setUsers((prev) =>
      prev.map((u) => (u.id === userId ? { ...u, active: !u.active } : u))
    );
  };

  const addDocumentRecord: AppContextValue['addDocumentRecord'] = (doc) => {
    const newDoc: DocumentRecord = {
      ...doc,
      id: `DOC-${String(documents.length + 1).padStart(3, '0')}`,
      uploadDate: new Date().toISOString().slice(0, 10),
      version: 1,
    };
    setDocuments((prev) => [newDoc, ...prev]);
    addToast('success', `Document "${newDoc.name}" uploaded to property vault.`);
  };

  const createTenancyContractByOwner: AppContextValue['createTenancyContractByOwner'] = (input) => {
    const prop = properties.find((p) => p.id === input.propertyId);
    const unit = units.find((u) => u.id === input.unitId);
    if (!prop || !unit) return;

    const today = new Date().toISOString().slice(0, 10);
    const contractRef = `${prop.country === 'Qatar' ? 'QAT' : 'UAE'}-CNT-${Date.now().toString().slice(-4)}`;
    const methodLabel = input.creationMethod === 'template' ? 'Template PDF' : 'Uploaded Contract PDF';

    const newDoc: DocumentRecord = {
      id: `DOC-${String(documents.length + 1).padStart(3, '0')}`,
      name: `Tenancy Contract (${contractRef}) — Unit ${unit.unitNumber} · ${methodLabel}`,
      category: 'Tenancy contracts',
      documentScope: 'Owner Document',
      propertyId: prop.id,
      unitId: unit.id,
      relatedUser: input.tenantName.trim() || unit.tenantName || 'Prospective Tenant',
      uploadDate: today,
      expiryDate: input.endDate,
      status: input.creationMethod === 'template' ? 'Under Review' : 'Approved',
      version: 1,
      fileType: 'PDF',
      allowedRoles: ['company_admin', 'property_agent', 'owner', 'tenant'],
      templateKey: 'tenancy_agreement',
      contractData: {
        creationMethod: input.creationMethod,
        tenantName: input.tenantName.trim() || unit.tenantName || 'Prospective Tenant',
        unitNumber: unit.unitNumber,
        startDate: input.startDate,
        endDate: input.endDate,
        monthlyRent: input.monthlyRent,
        securityDeposit: input.securityDeposit,
        paymentFrequency: input.paymentFrequency,
        currency: prop.currency,
        specialConditions: input.specialConditions,
        fileName: input.fileName,
        fileSizeKb: input.fileSizeKb,
        pdfDataUrl: input.pdfDataUrl,
      },
    };
    setDocuments((prev) => [newDoc, ...prev]);

    const newLease: LeaseRecord = {
      id: `LSE-2026-${Math.floor(200 + Math.random() * 799)}`,
      contractRef,
      propertyId: prop.id,
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      ownerId: prop.ownerId,
      ownerName: prop.ownerName,
      tenantId: unit.tenantId ?? 'TEN-001',
      tenantName: input.tenantName.trim() || unit.tenantName || 'Prospective Tenant',
      startDate: input.startDate,
      endDate: input.endDate,
      annualRent: input.monthlyRent * 12,
      monthlyRent: input.monthlyRent,
      securityDeposit: input.securityDeposit,
      currency: prop.currency,
      paymentFrequency: input.paymentFrequency,
      status: input.creationMethod === 'template' ? 'Pending Signature' : 'Draft',
      registrationStatus: prop.country === 'Qatar' ? 'Pending Registration' : 'Pending Registration',
      version: 1,
      specialConditions:
        input.specialConditions?.trim() ||
        (input.creationMethod === 'template'
          ? `Created using Kaizen ${prop.country} Tenancy Contract Template.`
          : `Uploaded owner PDF contract: ${input.fileName ?? 'tenancy_contract.pdf'}`),
      workflowStep: 14,
      alertIntervalsDays: [60, 30, 15, 7],
      approvalHistory: [
        {
          date: today,
          actor: currentUser.name,
          action:
            input.creationMethod === 'template'
              ? `Created Tenancy Contract via Template (${contractRef})`
              : `Uploaded Tenancy Contract PDF (${input.fileName ?? contractRef})`,
        },
      ],
    };
    setLeases((prev) => [newLease, ...prev]);

    addToast(
      'success',
      `Tenancy contract ${contractRef} (${methodLabel}) created for ${prop.name} · Unit ${unit.unitNumber}.`
    );
  };

  const updateLeaseRenewal = (leaseId: string) => {
    setLeases((prev) =>
      prev.map((l) =>
        l.id === leaseId
          ? {
              ...l,
              version: l.version + 1,
              approvalHistory: [
                ...l.approvalHistory,
                {
                  date: new Date().toISOString().slice(0, 10),
                  actor: currentUser.name,
                  action: `Renewal Draft v${l.version + 1} Prepared (Awaiting Signatures)`,
                },
              ],
            }
          : l
      )
    );
    addToast('info', 'Renewal draft version created. Lease remains non-renewed until all approvals complete.');
  };

  const addPmSchedule: AppContextValue['addPmSchedule'] = (input) => {
    const newSch: PreventiveMaintenanceSchedule = {
      ...input,
      id: `PM-2026-${String(pmSchedules.length + 1).padStart(2, '0')}`,
      ownerApproved: currentUser.role === 'owner',
      approvedBy: currentUser.role === 'owner' ? currentUser.name : undefined,
      status: currentUser.role === 'owner' ? 'Scheduled' : 'Awaiting Owner Approval',
    };
    setPmSchedules((prev) => [newSch, ...prev]);
    addToast('success', `Preventive schedule ${newSch.id} created (${newSch.status}).`);
  };

  const approvePmSchedule = (scheduleId: string) => {
    setPmSchedules((prev) =>
      prev.map((s) =>
        s.id === scheduleId
          ? { ...s, ownerApproved: true, approvedBy: currentUser.name, status: 'Scheduled' }
          : s
      )
    );
    addToast('success', `Preventive schedule ${scheduleId} approved by Owner.`);
  };

  const completePmSchedule = (scheduleId: string) => {
    const today = new Date().toISOString().slice(0, 10);
    setPmSchedules((prev) =>
      prev.map((s) =>
        s.id === scheduleId ? { ...s, lastCompletedDate: today, status: 'Completed' } : s
      )
    );
    addToast('success', `Preventive maintenance cycle ${scheduleId} marked Completed.`);
  };

  const acknowledgePredictiveAlert = (alertId: string) => {
    const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
    setPredictiveAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId
          ? { ...a, status: 'Acknowledged', acknowledgedBy: currentUser.name, acknowledgedAt: now }
          : a
      )
    );
    addToast('info', `Predictive alert ${alertId} acknowledged.`);
  };

  const resolvePredictiveAlert = (alertId: string) => {
    setPredictiveAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, status: 'Resolved' } : a))
    );
    addToast('success', `Predictive alert ${alertId} marked Resolved.`);
  };

  const assignWorkOrderFromAlert = (alertId: string, vendorId?: string) => {
    const alert = predictiveAlerts.find((a) => a.id === alertId);
    const prop = properties.find((p) => p.id === alert?.propertyId);
    if (!alert || !prop) return;
    const vendor = vendorId ? vendors.find((v) => v.id === vendorId && v.verified) : undefined;
    const woId = `WO-2026-${Math.floor(200 + Math.random() * 799)}`;
    const newWo: MaintenanceWorkOrder = {
      id: woId,
      complaintId: `PRED-${alert.id}`,
      propertyId: prop.id,
      unitId: 'COMMON',
      unitNumber: 'Building Common',
      ownerId: prop.ownerId,
      tenantId: 'OPS',
      tenantName: 'Predictive Building Health',
      category: 'HVAC',
      description: `[Predictive Alert ${alert.id}] ${alert.title} — ${alert.recommendedInspection}`,
      priority: alert.riskLevel === 'Critical' ? 'Urgent' : alert.riskLevel === 'High' ? 'High' : 'Medium',
      priorityConfirmedByOwner: currentUser.role === 'owner',
      preferredAppointment: '2026-11-30 09:00',
      assignedVendorId: vendor?.id,
      assignedVendorName: vendor?.name,
      assignedTechnicianName: vendor?.technicians[0]?.name,
      status: vendor ? 'Assigned' : 'Owner Review',
      createdAt: new Date().toISOString().slice(0, 10),
      beforeNotes: alert.evidence,
      afterNotes: '',
      hasBeforeEvidence: true,
      hasAfterEvidence: false,
      tenantConfirmed: null,
    };
    setWorkOrders((prev) => [newWo, ...prev]);
    setPredictiveAlerts((prev) =>
      prev.map((a) =>
        a.id === alertId ? { ...a, status: 'Work Order Assigned', linkedWorkOrderId: woId } : a
      )
    );
    addToast('success', `Created predictive work order ${woId} from alert ${alertId}.`);
  };

  const submitVendorReviewOrDispute: AppContextValue['submitVendorReviewOrDispute'] = (input) => {
    const item: VendorReviewDispute = {
      ...input,
      id: `VREV-${Date.now().toString().slice(-4)}`,
      date: new Date().toISOString().slice(0, 10),
      resolved: !input.disputeFlag,
    };
    setVendorReviews((prev) => [item, ...prev]);
    if (input.disputeFlag) {
      setVendors((prev) =>
        prev.map((v) => (v.id === input.vendorId ? { ...v, disputeCount: v.disputeCount + 1 } : v))
      );
    }
    addToast('success', input.disputeFlag ? 'Verified work-order dispute logged in vendor audit trail.' : 'Verified vendor review recorded.');
  };

  const resolveVendorDispute = (reviewId: string, resolutionNote: string) => {
    setVendorReviews((prev) =>
      prev.map((r) => (r.id === reviewId ? { ...r, resolved: true, resolutionNote } : r))
    );
    addToast('success', 'Vendor dispute marked resolved with audit resolution note.');
  };

  const updateVacancyWorkflowConfig = (patch: Partial<VacancyWorkflowConfig>) => {
    setVacancyConfig((prev) => ({ ...prev, ...patch }));
    addToast('success', 'Vacancy workflow automation thresholds saved.');
  };

  /* ---------------- AI Intelligence Actions ---------------- */
  const addSavedLocation: AppContextValue['addSavedLocation'] = (loc) => {
    if (currentUser.role !== 'tenant') return;
    const newLoc: SavedLocation = {
      ...loc,
      id: `LOC-TEN-${Date.now().toString().slice(-4)}`,
      tenantId: currentUser.tenantId ?? 'TEN-001',
      isPrivate: true,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setRawSavedLocations((prev) => [newLoc, ...prev]);
    addToast('success', `Saved private location "${newLoc.label}".`);
  };

  const updateSavedLocation: AppContextValue['updateSavedLocation'] = (id, patch) => {
    if (currentUser.role !== 'tenant') return;
    const activeTenantId = currentUser.tenantId ?? 'TEN-001';
    setRawSavedLocations((prev) =>
      prev.map((l) => (l.id === id && l.tenantId === activeTenantId ? { ...l, ...patch } : l))
    );
    addToast('success', 'Updated private saved location.');
  };

  const deleteSavedLocation = (id: string) => {
    if (currentUser.role !== 'tenant') return;
    const activeTenantId = currentUser.tenantId ?? 'TEN-001';
    setRawSavedLocations((prev) => prev.filter((l) => !(l.id === id && l.tenantId === activeTenantId)));
    addToast('info', 'Removed private saved location.');
  };

  const upsertMaintenanceAssessment = (assessment: MaintenanceAIAssessment) => {
    setMaintenanceAssessments((prev) => {
      const exists = prev.some((a) => a.workOrderId === assessment.workOrderId);
      return exists
        ? prev.map((a) => (a.workOrderId === assessment.workOrderId ? { ...a, ...assessment } : a))
        : [assessment, ...prev];
    });
  };

  const saveOwnerTicketDecision: AppContextValue['saveOwnerTicketDecision'] = (
    workOrderId,
    decision,
    reason,
    instructions
  ) => {
    setMaintenanceAssessments((prev) =>
      prev.map((a) =>
        a.workOrderId === workOrderId
          ? {
              ...a,
              ownerDecision: decision,
              ownerDecisionReason: reason ?? a.ownerDecisionReason,
              ownerInstructions: instructions ?? a.ownerInstructions,
            }
          : a
      )
    );
    addToast('success', `Owner AI triage decision recorded (${decision}) for ${workOrderId}.`);
  };

  const saveTechnicianDiagnosisAndCompare: AppContextValue['saveTechnicianDiagnosisAndCompare'] = (
    workOrderId,
    confirmedDiagnosis,
    resolutionSummary,
    accuracyMatch
  ) => {
    setMaintenanceAssessments((prev) =>
      prev.map((a) =>
        a.workOrderId === workOrderId
          ? {
              ...a,
              technicianConfirmedDiagnosis: confirmedDiagnosis,
              technicianResolutionSummary: resolutionSummary,
              diagnosisAccuracyMatch: accuracyMatch,
            }
          : a
      )
    );
    addToast('success', `Technician confirmed diagnosis & AI accuracy comparison (${accuracyMatch}) saved.`);
  };

  const addMarketingStrategy: AppContextValue['addMarketingStrategy'] = (plan) => {
    const newPlan: MarketingStrategyPlan = {
      ...plan,
      id: `MKT-STRAT-${Date.now().toString().slice(-4)}`,
      status: 'AI Draft',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setMarketingStrategies((prev) => [newPlan, ...prev]);
    addToast('success', `AI marketing draft "${newPlan.title}" saved for Admin review.`);
  };

  const updateMarketingStrategy: AppContextValue['updateMarketingStrategy'] = (id, patch) => {
    setMarketingStrategies((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, ...patch, status: s.status === 'AI Draft' ? 'Under Admin Review' : s.status }
          : s
      )
    );
    addToast('success', 'Marketing strategy draft updated.');
  };

  const approveMarketingStrategy = (id: string) => {
    if (currentUser.role !== 'company_admin') return;
    const today = new Date().toISOString().slice(0, 10);
    setMarketingStrategies((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, status: 'Approved for Launch', approvedBy: currentUser.name, approvedAt: today }
          : s
      )
    );
    addToast('success', `Marketing strategy ${id} approved for launch by Company Administrator.`);
  };

  const addMarketingCampaign: AppContextValue['addMarketingCampaign'] = (camp) => {
    const record: MarketingCampaignPerformance = {
      ...camp,
      id: `CMP-MKT-${Date.now().toString().slice(-4)}`,
    };
    setMarketingCampaigns((prev) => [record, ...prev]);
    addToast('success', `Campaign performance record "${record.campaignName}" logged.`);
  };

  const updateOwnerActionPlanStatus: AppContextValue['updateOwnerActionPlanStatus'] = (id, status, note) => {
    const today = new Date().toISOString().slice(0, 10);
    setOwnerActionPlans((prev) =>
      prev.map((item) =>
        item.id === id
          ? { ...item, status, linkedNote: note ?? item.linkedNote, updatedAt: today }
          : item
      )
    );
    addToast('success', `Owner action item updated to "${status}".`);
  };

  const submitAiFeedback: AppContextValue['submitAiFeedback'] = (input) => {
    const entry: AIFeedbackEntry = {
      id: `AIFBK-${Date.now().toString().slice(-5)}`,
      userId: currentUser.id,
      role: currentUser.role,
      moduleId: input.moduleId,
      targetId: input.targetId,
      rating: input.rating,
      comment: input.comment,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setAiFeedbackList((prev) => [entry, ...prev]);
    void fetch('/api/v1/ai/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: currentUser.id,
        role: currentUser.role,
        moduleId: input.moduleId,
        targetId: input.targetId,
        rating: input.rating,
        comment: input.comment,
      }),
    }).catch(() => undefined);
    addToast('info', 'Thank you — AI feedback logged to quality audit trail.');
  };

  const addAiAuditLog: AppContextValue['addAiAuditLog'] = (log) => {
    const item: AIAuditLogEntry = {
      ...log,
      id: `AIAUD-${Date.now().toString().slice(-5)}`,
      timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
    };
    setAiAuditLogs((prev) => [item, ...prev].slice(0, 100));
  };

  return (
    <AppContext.Provider
      value={{
        viewMode,
        setViewMode,
        contactInterest,
        openContactPage,
        language,
        setLanguage,
        isRtl,
        t,
        currentUser,
        users,
        switchDemoRole,
        signInWithEmail,
        signOut,
        activeModule,
        navigateTo,
        selectedPropertyId,
        setSelectedPropertyId,
        selectedBrokerId,
        setSelectedBrokerId,
        openPropertyDetailModal,
        setOpenPropertyDetailModal,
        crmEntitlements,
        isCrmEnabledForCurrentUser,
        toggleCrmEntitlement,
        properties,
        units,
        brokers,
        leases,
        reservations,
        onboardingRecords,
        ledger,
        vendors,
        workOrders,
        quotes,
        inspections,
        assets,
        complianceRecords,
        documents,
        utilities,
        leads,
        healthServices,
        incidents,
        notifications,
        feedbackList,
        integrations,
        subscriptions,
        wishlistPropertyIds,
        wishlistUnitIds,
        agentMandates,
        vendorReviews,
        pmSchedules,
        predictiveAlerts,
        vacancyConfig,
        addToast,
        toasts,
        dismissToast,
        toggleWishlist,
        toggleUnitWishlist,
        contactAgentForUnit,
        ownerSharePropertyWithAgent,
        agentProposeTenantForMandate,
        toggleOwnerAdminAccess,
        createReservation,
        updateReservationStatus,
        verifyTenantRequest,
        logTenantContact,
        bookPropertyVisit,
        lockPropertyByTenant,
        submitTenantOnboardingDocs,
        sendTenancyContractToTenant,
        recordSecurityDeposit,
        signTenancyContract,
        submitGovernmentRegistration,
        submitRegistrationCertificate,
        activateTenantLease,
        createMaintenanceComplaint,
        approveQuoteAndAssignVendor,
        assignVerifiedVendorDirect,
        addVerifiedVendor,
        verifyExistingVendor,
        updateWorkOrderByProvider,
        tenantConfirmOrDisputeWork,
        ownerCloseOrReopenWork,
        ownerConfirmWorkOrderPriority,
        ownerApproveInvoice,
        submitWorkOrderInvoice,
        updateInspectionItem,
        submitInspectionReport,
        createInspectionReport,
        acknowledgeInspectionByTenant,
        reviewInspectionByOwner,
        registerNewProperty,
        updateUnitReadiness,
        advertiseReadyUnit,
        updateIncidentState,
        addLead,
        updateLeadStage,
        markNotificationRead,
        submitTenantFeedback,
        inviteUser,
        toggleUserActive,
        addDocumentRecord,
        createTenancyContractByOwner,
        updateLeaseRenewal,
        addPmSchedule,
        approvePmSchedule,
        completePmSchedule,
        acknowledgePredictiveAlert,
        resolvePredictiveAlert,
        assignWorkOrderFromAlert,
        submitVendorReviewOrDispute,
        resolveVendorDispute,
        updateVacancyWorkflowConfig,
        addTenantInspectionObservation,
        updateOwnerInternalNotes,
        linkInspectionItemToWorkOrder,
        aiDrawerOpen,
        setAiDrawerOpen,
        savedLocations,
        addSavedLocation,
        updateSavedLocation,
        deleteSavedLocation,
        maintenanceAssessments,
        upsertMaintenanceAssessment,
        saveOwnerTicketDecision,
        saveTechnicianDiagnosisAndCompare,
        marketingStrategies,
        addMarketingStrategy,
        updateMarketingStrategy,
        approveMarketingStrategy,
        marketingCampaigns,
        addMarketingCampaign,
        ownerActionPlans,
        updateOwnerActionPlanStatus,
        aiFeedbackList,
        submitAiFeedback,
        aiAuditLogs,
        addAiAuditLog,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
