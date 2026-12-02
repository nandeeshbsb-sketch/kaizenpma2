export type PrimaryRole =
  | 'company_admin'
  | 'property_agent'
  | 'owner'
  | 'tenant'
  | 'maintenance_provider';

export type Language = 'en' | 'ar';

export type CurrencyCode = 'QAR' | 'AED';

export type Jurisdiction = 'Qatar' | 'Dubai' | 'Abu Dhabi';

export type ListingStatus = 'For Rent' | 'For Sale' | 'Under Construction';

export type PropertyCategory = 'Residential' | 'Commercial' | 'Mixed-Use';

export type VerificationState =
  | 'Draft'
  | 'Submitted'
  | 'Under Review'
  | 'More Information Required'
  | 'Verified'
  | 'Rejected'
  | 'Active';

export type ReservationStatus =
  | 'Request Submitted'
  | 'Awaiting Owner Approval'
  | 'Temporarily Reserved'
  | 'Documents Pending'
  | 'Approved'
  | 'Rejected'
  | 'Reservation Expired'
  | 'Cancelled'
  | 'Converted to Tenancy';

export type InspectionItemStatus =
  | 'Unselected'
  | 'Good Condition'
  | 'No Issue'
  | 'Minor Issue'
  | 'Repair Required'
  | 'Damage/Complaint Observed'
  | 'Existing Damage'
  | 'Not Applicable';

export type WorkOrderStatus =
  | 'Submitted'
  | 'Owner Review'
  | 'Awaiting Quotes'
  | 'Assigned'
  | 'Scheduled'
  | 'In Progress'
  | 'Pending Tenant Confirmation'
  | 'Disputed'
  | 'Owner Closure Pending'
  | 'Closed';

export type HealthStatus = 'Healthy' | 'Warning' | 'Critical' | 'Unknown';

export type IncidentState =
  | 'Detected'
  | 'Investigating'
  | 'Acknowledged'
  | 'In Progress'
  | 'Resolved'
  | 'Closed';

export interface UserAccount {
  id: string;
  name: string;
  nameAr: string;
  email: string;
  phone: string;
  role: PrimaryRole;
  designation: string;
  designationAr: string;
  companyId: string;
  active: boolean;
  mfaEnabled: boolean;
  assignedPropertyIds: string[];
  ownerId?: string;
  tenantId?: string;
  vendorId?: string;
  lastLogin: string;
}

export interface CRMEntitlement {
  userId: string;
  userName: string;
  role: 'property_agent' | 'owner';
  enabled: boolean;
  enabledDate: string | null;
  expiryDate: string | null;
  history: { date: string; action: string; by: string }[];
}

export interface PropertyRecord {
  id: string; // e.g. QAT-PROP-001
  name: string;
  nameAr: string;
  country: 'Qatar' | 'UAE';
  city: 'Doha' | 'Lusail' | 'Al Wakrah' | 'Dubai' | 'Abu Dhabi';
  area: string;
  areaAr: string;
  address: string;
  propertyType: string;
  category: PropertyCategory;
  listingStatus: ListingStatus;
  verificationState: VerificationState;
  currency: CurrencyCode;
  lat: number;
  lng: number;
  floors: number;
  bedroomsRange: string;
  bathroomsRange: string;
  areaSqm: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  occupancyRate: number;
  monthlyRentMin: number;
  monthlyRentMax: number;
  ownerId: string;
  ownerName: string;
  assignedAgentId: string;
  assignedBrokerId: string;
  isInstitutional?: boolean;
  ownerAdminAccessGranted?: boolean;
  amenities: string[];
  images: string[];
  description: string;
  descriptionAr: string;
}

export interface UnitRecord {
  id: string;
  propertyId: string;
  unitNumber: string;
  floor: number;
  bedrooms: number;
  bathrooms: number;
  areaSqm: number;
  monthlyRent: number;
  currency: CurrencyCode;
  status: 'Occupied' | 'Vacant' | 'Reserved' | 'Maintenance';
  tenantId?: string;
  tenantName?: string;
  readiness: {
    cleaning: boolean;
    maintenance: boolean;
    inspection: boolean;
    listingReady: boolean;
  };
  vacantSince?: string;
  advertised?: boolean;
  advertisedAt?: string;
}

export interface BrokerProfile {
  id: string;
  avatarUrl: string;
  name: string;
  nameAr: string;
  designation: string;
  designationAr: string;
  licenceNumber: string;
  licenceStatus: 'Verified (Demo)' | 'Pending Renewal (Demo)' | 'Unverified (Demo)';
  licenceExpiry: string;
  primaryRegion: 'Qatar' | 'UAE';
  secondaryRegions: string[];
  cities: string[];
  locations: string[];
  categories: PropertyCategory[];
  brokerage: string;
  agency: string;
  association: string;
  email: string;
  phone: string;
  experienceYears: number;
  propertiesHandled: number;
  activePortfolioCount: number;
  completedAssignments: number;
  verifiedTransactions: number;
  verifiedSuccessRate: number | null; // null if unverified/insufficient
  successRatePeriod: string;
  ownerRating: number | null;
  tenantRating: number | null;
  reviewCount: number;
  assignedPropertyIds: string[];
  isDemonstrationData: true;
  reviews: {
    id: string;
    reviewerType: 'Owner' | 'Tenant';
    reviewerName: string;
    rating: number;
    comment: string;
    date: string;
    propertyId: string;
    verified: boolean;
  }[];
  recentActivity: {
    id: string;
    action: string;
    propertyId: string;
    date: string;
  }[];
}

export interface LeaseRecord {
  id: string;
  contractRef: string;
  propertyId: string;
  unitId: string;
  unitNumber: string;
  ownerId: string;
  ownerName: string;
  tenantId: string;
  tenantName: string;
  startDate: string;
  endDate: string;
  annualRent: number;
  monthlyRent: number;
  securityDeposit: number;
  agentBrokerageFee?: number;
  currency: CurrencyCode;
  paymentFrequency: 'Monthly' | 'Quarterly';
  status: 'Draft' | 'Pending Signature' | 'Active' | 'Expiring' | 'Expired' | 'Renewed';
  registrationStatus: 'Registered (Demo)' | 'Pending Registration' | 'Not Applicable';
  version: number;
  specialConditions: string;
  workflowStep: number; // 1 to 22
  alertIntervalsDays: number[];
  approvalHistory: { date: string; actor: string; action: string }[];
}

export interface OwnerAgentMandate {
  id: string;
  ownerId: string;
  ownerName: string;
  brokerId: string;
  brokerName: string;
  propertyId: string;
  propertyName: string;
  unitId?: string;
  unitNumber?: string;
  targetMonthlyRent: number;
  currency: CurrencyCode;
  preferredTenantProfile: string;
  notes: string;
  sharedAt: string;
  status: 'Shared — Sourcing Tenant' | 'Tenant Found — Proposed to Owner' | 'Converted to Onboarding';
  proposedTenant?: {
    name: string;
    email: string;
    phone: string;
    proposedAt: string;
    agentNotes: string;
  };
}

export interface PropertyReservation {
  id: string;
  propertyId: string;
  unitId: string;
  unitNumber: string;
  tenantId: string;
  tenantName: string;
  ownerId: string;
  requestedDate: string;
  expiryDate: string;
  proposedMoveIn: string;
  monthlyRent: number;
  currency: CurrencyCode;
  status: ReservationStatus;
  notes: string;
  verifiedByAdminOrOwner?: boolean;
  verifiedAt?: string;
  visitDate?: string;
  visitTime?: string;
  propertyLocked?: boolean;
  lockedAt?: string;
}

export interface OnboardingContactLog {
  id: string;
  date: string;
  by: string;
  channel: 'Phone' | 'Email' | 'Portal Message';
  message: string;
}

export interface TenantOnboardingRecord {
  id: string;
  reservationId?: string;
  tenantId: string;
  tenantName: string;
  tenantEmail?: string;
  tenantPhone?: string;
  propertyId: string;
  unitId: string;
  unitNumber: string;
  ownerId: string;
  monthlyRent: number;
  securityDepositAmount: number;
  agentBrokerageFee: number;
  brokerageFeePaid?: boolean;
  assignedBrokerId?: string;
  assignedAgentName?: string;
  currency: CurrencyCode;
  currentStep: number; // 1..10
  tenancyActivated: boolean;
  requestVerified: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  contactHistory: OnboardingContactLog[];
  visitBooking?: {
    date: string;
    time: string;
    bookedBy: string;
    bookedAt: string;
  };
  propertyLocked: boolean;
  lockedAt?: string;
  lockedBy?: string;
  tenantDocumentsSubmitted: boolean;
  submittedDocuments?: {
    idNumber: string;
    idDocName: string;
    incomeDocName: string;
    submittedAt: string;
  };
  contractSent: boolean;
  contractSentAt?: string;
  contractSentBy?: string;
  contractRef?: string;
  securityDepositPaid: boolean;
  securityDepositRef?: string;
  securityDepositPaidAt?: string;
  contractSigned: boolean;
  signedAt?: string;
  governmentRegistered: boolean;
  govAuthority?: string;
  govRegistrationRef?: string;
  govRegisteredAt?: string;
  registrationCertificateSubmitted: boolean;
  registrationCertificateName?: string;
  certificateSubmittedAt?: string;
  activatedBy?: string;
  activatedAt?: string;
  steps: {
    stepNumber: number;
    label: string;
    labelAr: string;
    completed: boolean;
    completedAt?: string;
    actorNote?: string;
    required: boolean;
    jurisdictionNote?: string;
  }[];
}

export interface LedgerEntry {
  id: string;
  propertyId: string;
  unitId: string;
  unitNumber: string;
  ownerId: string;
  tenantId?: string;
  tenantName?: string;
  periodMonth: string; // YYYY-MM
  date: string;
  dueDate: string;
  type: 'Rent Charge' | 'Rent Payment' | 'Operating Expense' | 'Maintenance Expense' | 'Approved Tenant Charge' | 'Credit' | 'Management Fee';
  description: string;
  amountBilled: number;
  amountPaid: number;
  currency: CurrencyCode;
  status: 'Paid' | 'Pending' | 'Overdue' | 'Approved' | 'Refunded';
  transactionRef: string;
  receiptRef?: string;
}

export interface VendorCompany {
  id: string;
  name: string;
  nameAr: string;
  categories: string[];
  coverageAreas: string[];
  licenceNumber: string;
  licenceExpiry: string;
  insuranceStatus: 'Active (Demo)' | 'Expiring Soon';
  insuranceExpiry: string;
  verified: boolean;
  active: boolean;
  teamCapacity: number;
  operatingHours: string;
  description?: string;
  avgResponseHours: number;
  avgCompletionHours: number;
  slaComplianceRate: number;
  verifiedRating: number;
  disputeCount: number;
  contactEmail: string;
  contactPhone: string;
  technicians: { id: string; name: string; specialty: string }[];
}

export interface VendorQuote {
  id: string;
  workOrderId: string;
  quoteNumber: string;
  vendorId: string;
  vendorName: string;
  labourCost: number;
  materialsCost: number;
  taxAmount: number;
  taxTreatmentNote: string;
  total: number;
  currency: CurrencyCode;
  validUntil: string;
  approvalStatus: 'Pending Owner Review' | 'Approved' | 'Rejected';
}

export interface VendorReviewDispute {
  id: string;
  workOrderId: string;
  vendorId: string;
  propertyId: string;
  reviewerRole: PrimaryRole;
  reviewerName: string;
  rating: number;
  timely: boolean;
  qualitySatisfactory: boolean;
  transparentPricing: boolean;
  comment: string;
  date: string;
  disputeFlag: boolean;
  disputeType?: 'Quality Dispute' | 'Invoice Dispute' | 'Delay Dispute';
  disputeReason?: string;
  resolutionNote?: string;
  resolved: boolean;
}

export interface MaintenanceWorkOrder {
  id: string;
  complaintId: string;
  propertyId: string;
  unitId: string;
  unitNumber: string;
  ownerId: string;
  tenantId: string;
  tenantName: string;
  category:
    | 'Plumbing'
    | 'Electrical'
    | 'HVAC'
    | 'Civil'
    | 'Civil works'
    | 'Painting'
    | 'Carpentry'
    | 'Cleaning'
    | 'Pest control'
    | 'Elevator maintenance'
    | 'Fire safety'
    | 'Appliances'
    | 'Appliance repair'
    | 'General'
    | 'General maintenance'
    | 'Other';
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Urgent';
  priorityConfirmedByOwner: boolean;
  preferredAppointment: string;
  scheduledDate?: string;
  assignedVendorId?: string;
  assignedVendorName?: string;
  assignedTechnicianName?: string;
  status: WorkOrderStatus;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  responseHoursActual?: number;
  resolutionHoursActual?: number;
  externalBlockerReason?: 'None' | 'Owner Approval Delay' | 'Tenant Access Delay' | 'Parts Backorder';
  externalBlockerHours?: number;
  reopenedCount?: number;
  beforeNotes: string;
  afterNotes: string;
  hasBeforeEvidence: boolean;
  hasAfterEvidence: boolean;
  tenantConfirmed: boolean | null;
  disputeReason?: string;
  invoice?: {
    invoiceNumber: string;
    amount: number;
    taxAmount: number;
    taxTreatment: string;
    total: number;
    currency: CurrencyCode;
    issueDate: string;
    dueDate: string;
    status: 'Submitted' | 'Approved' | 'Disputed' | 'Paid';
    receiptRef?: string;
  };
}

export interface InspectionEvidenceItem {
  fileId: string;
  uploader: string;
  uploaderRole: PrimaryRole;
  timestamp: string;
  originalFilename: string;
  fileType: 'IMAGE' | 'PDF';
  description: string;
  version: number;
  isTenantObservation?: boolean;
}

export interface TenantInspectionObservation {
  id: string;
  date: string;
  by: string;
  itemCategory: string;
  observationType: 'Disagreement' | 'Additional Observation' | 'Photo Evidence';
  note: string;
  filename?: string;
  acknowledgedWithDisagreement: boolean;
}

export interface InspectionItem {
  id: string;
  sectionGroup?: 'Structural' | 'Electrical' | 'Plumbing' | 'HVAC' | 'Kitchen' | 'Bathrooms' | 'Other';
  category:
    | 'Walls'
    | 'Floors'
    | 'Ceilings'
    | 'Doors'
    | 'Windows'
    | 'Plumbing'
    | 'Electrical'
    | 'AC'
    | 'Kitchen'
    | 'Bathrooms'
    | 'Appliances'
    | 'Furniture'
    | 'Parking'
    | 'General condition';
  status: InspectionItemStatus;
  severity?: 'Low' | 'Moderate' | 'High' | 'Critical';
  locationDetail?: string;
  comment: string;
  evidenceAdded: boolean;
  evidenceItems?: InspectionEvidenceItem[];
  resolutionStatus?: 'Open' | 'Linked to Maintenance' | 'Resolved';
  linkedWorkOrderId?: string;
}

export interface InspectionReport {
  id: string;
  propertyId: string;
  unitId: string;
  unitNumber: string;
  type:
    | 'Initial'
    | 'Pre-move-in'
    | 'Move-in'
    | 'Periodic'
    | 'Maintenance-related'
    | 'Move-out'
    | 'Final handover';
  date: string;
  inspectorName: string;
  tenantId: string;
  tenantName: string;
  workflowStatus: 'Draft' | 'Submitted' | 'Under Review' | 'Action Required' | 'Resolved' | 'Completed';
  tenantAcknowledged: boolean;
  tenantAcknowledgedAt?: string;
  ownerReviewed: boolean;
  ownerReviewedAt?: string;
  version?: number;
  ownerInternalNotes?: string;
  tenantObservations?: TenantInspectionObservation[];
  items: InspectionItem[];
}

export interface BuildingAsset {
  id: string;
  qrCodeRef: string;
  propertyId: string;
  building: string;
  location: string;
  assetType: 'AC Unit' | 'Elevator' | 'Water Pump' | 'Generator' | 'Fire Safety System' | 'Electrical Panel';
  manufacturer: string;
  model: string;
  installDate: string;
  warrantyExpiry: string;
  lastServiceDate: string;
  nextServiceDate: string;
  serviceProvider: string;
  serviceHistoryCount?: number;
  supportingDocRef?: string;
  failuresLast12Months: number;
  status: 'Operational' | 'Service Due Soon' | 'Overdue Service' | 'Attention Required';
}

export interface PreventiveMaintenanceSchedule {
  id: string;
  propertyId: string;
  assetId?: string;
  systemCategory: 'HVAC' | 'Elevator' | 'Water Pump' | 'Electrical' | 'Plumbing' | 'Fire Safety' | 'General Inspection';
  title: string;
  frequency: 'Daily' | 'Weekly' | 'Monthly' | 'Quarterly' | 'Half-Yearly' | 'Annual' | 'Custom';
  customDays?: number;
  nextDueDate: string;
  lastCompletedDate?: string;
  assignedVendorId?: string;
  assignedVendorName?: string;
  ownerApproved: boolean;
  approvedBy?: string;
  status: 'Scheduled' | 'Overdue' | 'Completed' | 'Awaiting Owner Approval';
  checklistNotes?: string;
}

export interface PredictiveAlertRecord {
  id: string;
  propertyId: string;
  assetId?: string;
  title: string;
  category: string;
  riskLevel: 'Low' | 'Moderate' | 'High' | 'Critical';
  evidence: string;
  pattern: string;
  detectedAt: string;
  recommendedInspection: string;
  suggestedAction: string;
  confidence: 'High' | 'Moderate' | 'Insufficient Data';
  dataLimitations?: string;
  status: 'Active' | 'Acknowledged' | 'Work Order Assigned' | 'Resolved';
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  linkedWorkOrderId?: string;
}

export interface VacancyWorkflowConfig {
  alertIntervalsDays: number[];
  autoRenewalCheck: boolean;
  requirePreRelistingConditionCheck: boolean;
  ownerMustApproveRentChange: boolean;
  ownerMustApproveListingPublish: boolean;
}

export interface ComplianceRecord {
  id: string;
  jurisdiction: Jurisdiction;
  propertyId: string;
  requirement: string;
  applicability: string;
  responsibleUser: string;
  dueDate: string;
  verificationStatus: 'Pending Review' | 'Verified (Demo)' | 'Action Required' | 'Exception Approved';
  referenceNumber: string;
  feeAmount?: number;
  currency: CurrencyCode;
  notes: string;
}

export interface DocumentRecord {
  id: string;
  name: string;
  category:
    | 'Ownership'
    | 'Property registration'
    | 'Property information'
    | 'Tenancy contracts'
    | 'Tenant documents'
    | 'Rental statements'
    | 'Receipts'
    | 'Maintenance invoices'
    | 'Inspection reports'
    | 'Compliance'
    | 'Other';
  documentScope?: 'Owner Document' | 'Tenant Document';
  propertyId: string;
  unitId?: string;
  relatedUser: string;
  uploadDate: string;
  expiryDate?: string;
  status: 'Required' | 'Not Submitted' | 'Submitted' | 'Under Review' | 'More Information Required' | 'Rejected' | 'Approved' | 'Expired';
  version: number;
  fileType: 'PDF' | 'IMAGE' | 'XLSX';
  allowedRoles: PrimaryRole[];
  templateKey: string;
  contractData?: {
    creationMethod: 'template' | 'pdf_upload';
    tenantName: string;
    unitNumber: string;
    startDate: string;
    endDate: string;
    monthlyRent: number;
    securityDeposit: number;
    paymentFrequency: 'Monthly' | 'Quarterly';
    currency: CurrencyCode;
    specialConditions?: string;
    fileName?: string;
    fileSizeKb?: number;
    pdfDataUrl?: string;
  };
}

export interface UtilityRecord {
  id: string;
  propertyId: string;
  unitId?: string;
  scope: 'Building Common Area' | 'Unit Level';
  utilityType: 'Electricity' | 'Water';
  periodMonth: string;
  consumptionUnits: number;
  unitLabel: 'kWh' | 'm³';
  billAmount: number;
  currency: CurrencyCode;
  unusualAlert: boolean;
  source: 'Manual Entry / CSV Import';
}

export interface CRMLead {
  id: string;
  name: string;
  organisation?: string;
  email: string;
  phone: string;
  propertyId: string;
  source: 'Direct Portal' | 'Broker Referral' | 'Corporate Relocation' | 'Website Enquiry';
  stage: 'New Enquiry' | 'Qualified' | 'Viewing Scheduled' | 'Offer Made' | 'Negotiation' | 'Lease Completed';
  assignedAgentId: string;
  nextFollowUp: string;
  proposedBudget: number;
  currency: CurrencyCode;
  notes: string;
}

export interface SoftwareHealthService {
  id: string;
  name: string;
  category: string;
  status: HealthStatus;
  latencyMs: number | null;
  uptimePercent: number;
  note: string;
}

export interface HealthIncident {
  id: string;
  title: string;
  serviceId: string;
  severity: 'Warning' | 'Critical';
  state: IncidentState;
  detectedAt: string;
  assignee: string;
  comments: { author: string; date: string; text: string }[];
}

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  date: string;
  priority: 'Low' | 'Medium' | 'High';
  category: string;
  relatedEntity: string;
  read: boolean;
  targetModule: string;
  roles: PrimaryRole[];
}

export interface TenantFeedback {
  id: string;
  tenantId: string;
  tenantName: string;
  propertyId: string;
  tenancyRef: string;
  issueRef?: string;
  date: string;
  overallRating: number;
  categories: {
    propertyCondition: number;
    cleanliness: number;
    amenities: number;
    maintenanceResponse: number;
    ownerCommunication: number;
  };
  comment: string;
  moderationStatus: 'Verified & Published' | 'Pending Moderation';
}

export interface IntegrationItem {
  id: string;
  name: string;
  category: string;
  status: 'Not Configured' | 'Sandbox Ready' | 'Requires Credentials';
  lastSync: string | null;
  scopes: string[];
  webhookConfigured: boolean;
}

export interface PlatformSubscriptionAccount {
  id: string;
  organisationName: string;
  contactName: string;
  email: string;
  role: PrimaryRole;
  planName: 'Core Operations' | 'Enterprise GCC' | 'Private Deployment';
  billingCycle: 'Monthly' | 'Annual';
  monthlyFee: number;
  revenueGeneratedYtd: number;
  currency: CurrencyCode;
  activeUsersCount: number;
  managedUnitsCount: number;
  status: 'Active' | 'Trial';
  startDate: string;
}

/* ============================================================================
 * AI-POWERED PROPERTY INTELLIGENCE LAYER TYPES
 * ============================================================================ */

export type TravelModeOption = 'DRIVE' | 'WALK' | 'BICYCLE' | 'TRANSIT';

export type SavedLocationCategory =
  | 'My Office'
  | 'Workplace'
  | "Children's School"
  | 'University'
  | 'Preferred Area'
  | 'Current Residence'
  | 'Custom';

export interface SavedLocation {
  id: string;
  tenantId: string;
  category: SavedLocationCategory;
  label: string;
  address: string;
  city: string;
  country: 'Qatar' | 'UAE';
  lat: number;
  lng: number;
  preferredTravelMode: TravelModeOption;
  isPrivate: true;
  createdAt: string;
}

export interface RouteLegEstimate {
  locationId: string;
  locationLabel: string;
  travelMode: TravelModeOption;
  straightLineKm: number;
  roadDistanceKm: number | null;
  travelTimeMinutes: number | null;
  routeStatus: 'Verified Route' | 'Estimated Straight-Line' | 'Unavailable';
  unavailableReason?: string;
}

export interface PropertyLocationMatch {
  propertyId: string;
  matchScore: number;
  matchedCriteria: string[];
  unmetCriteria: string[];
  explanationSummary: string;
  routeEstimates: RouteLegEstimate[];
  primaryDistanceKm: number | null;
  primaryTravelMinutes: number | null;
}

export interface ParsedPropertySearchIntent {
  rawQuery: string;
  bedrooms?: number | null;
  minBudget?: number | null;
  maxBudget?: number | null;
  currency?: CurrencyCode | null;
  country?: 'Qatar' | 'UAE' | null;
  city?: string | null;
  areaKeywords: string[];
  category?: PropertyCategory | null;
  requiredAmenities: string[];
  locationReferences: string[];
  preferredLocationCategory?: SavedLocationCategory | null;
  parserSource: 'gemini-ai' | 'structured-fallback';
}

export interface MaintenanceAIAssessment {
  workOrderId: string;
  generatedAt: string;
  model: string;
  confidence: 'High' | 'Moderate' | 'Insufficient Data';
  issueSummarySimple: string;
  issueSummaryTechnical: string;
  inspectionNeeded: boolean;
  safetyPrecautions: string[];
  possibleCauses: string[];
  diagnosticSteps: string[];
  partsToCheck: string[];
  shortTermActions: string[];
  longTermPreventiveActions: string[];
  suggestedSpecializations: string[];
  recommendedVendorIds: string[];
  estimatedCostNote: string;
  supportingHistoryNote: string;
  dataLimitations: string;
  ownerDecision?: 'Pending Review' | 'Accepted' | 'Rejected' | 'Inspection Requested';
  ownerDecisionReason?: string;
  ownerInstructions?: string;
  technicianConfirmedDiagnosis?: string;
  technicianResolutionSummary?: string;
  diagnosisAccuracyMatch?: 'Matched' | 'Partially Matched' | 'Different Cause';
}

export interface MarketingStrategyPlan {
  id: string;
  title: string;
  jurisdiction: Jurisdiction;
  propertyCategory: PropertyCategory | 'All';
  currency: CurrencyCode;
  budgetAmount: number;
  objective: 'Reduce Vacancy' | 'Attract Corporate Tenants' | 'Commercial Lease-Up' | 'Renewal Retention';
  targetAudience: string;
  channels: string[];
  messagingAngles: string[];
  promotionalPlan: string;
  expectedOutcomeNote: string;
  supportingPortfolioEvidence: string;
  dataLimitations: string;
  status: 'AI Draft' | 'Under Admin Review' | 'Approved for Launch';
  createdAt: string;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
}

export interface MarketingCampaignPerformance {
  id: string;
  strategyId?: string;
  campaignName: string;
  jurisdiction: Jurisdiction;
  propertyCategory: PropertyCategory | 'All';
  currency: CurrencyCode;
  spendAmount: number;
  views: number;
  enquiries: number;
  viewings: number;
  offers: number;
  leasesClosed: number;
  periodLabel: string;
}

export type OwnerActionCategory =
  | 'Increase Rental Revenue'
  | 'Reduce Operating Costs'
  | 'Improve Occupancy'
  | 'Maintain Property Condition';

export type OwnerActionTimeframe =
  | 'Immediate Attention'
  | 'Short-Term Improvements'
  | 'Long-Term Improvements'
  | 'Preventive Actions';

export type OwnerActionStatus =
  | 'Pending Review'
  | 'Accepted'
  | 'Rejected'
  | 'Assigned to Agent'
  | 'Quotation Requested'
  | 'Maintenance Scheduled'
  | 'Completed';

export interface OwnerActionPlanItem {
  id: string;
  ownerId: string;
  propertyId: string;
  category: OwnerActionCategory;
  timeframe: OwnerActionTimeframe;
  title: string;
  rationale: string;
  supportingEvidence: string;
  expectedImpact: string;
  confidence: 'High' | 'Moderate' | 'Insufficient Data';
  status: OwnerActionStatus;
  linkedNote?: string;
  updatedAt: string;
}

export interface AIExplainabilityPayload {
  what: string;
  why: string;
  supportingData: string;
  period: string;
  assumptions: string;
  limitations: string;
  confidence: 'High' | 'Moderate' | 'Insufficient Data';
  governanceNotice: string;
}

export interface AIFeedbackEntry {
  id: string;
  userId: string;
  role: PrimaryRole;
  moduleId: string;
  targetId?: string;
  rating: 'helpful' | 'not_helpful' | 'inaccurate';
  comment: string;
  timestamp: string;
}

export interface AIAuditLogEntry {
  id: string;
  userId: string;
  role: PrimaryRole;
  serviceName: string;
  action: string;
  model: string;
  timestamp: string;
  summary: string;
}


