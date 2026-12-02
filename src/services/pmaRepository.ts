import type {
  CurrencyCode,
  LedgerEntry,
  PrimaryRole,
  PropertyRecord,
  UserAccount,
} from '../types/pma';

/**
 * API-ready Repository Layer designed for future migration to:
 * Python FastAPI + PostgreSQL/PostGIS + Redis + Private Object Storage.
 * Enforces RBAC & ownership boundaries on client-visible queries while clearly
 * documenting that production enforcement must occur server-side.
 */

export function filterPropertiesByRole(
  properties: PropertyRecord[],
  user: UserAccount
): PropertyRecord[] {
  switch (user.role) {
    case 'company_admin':
      return properties.filter(
        (p) => (p.category === 'Commercial' || Boolean(p.isInstitutional)) && Boolean(p.ownerAdminAccessGranted)
      );
    case 'property_agent':
      return properties.filter((p) => user.assignedPropertyIds.includes(p.id));
    case 'owner':
      return properties.filter((p) => p.ownerId === user.ownerId);
    case 'tenant':
      return properties.filter((p) => user.assignedPropertyIds.includes(p.id));
    case 'maintenance_provider':
      // Maintenance providers must not browse all properties; only properties tied to assigned work orders
      return properties.filter((p) => user.assignedPropertyIds.includes(p.id));
    default:
      return [];
  }
}

export interface CurrencyFinancialSummary {
  currency: CurrencyCode;
  rentBilled: number;
  rentCollected: number;
  outstandingRent: number;
  operatingExpenses: number;
  maintenanceExpenses: number;
  netOperatingIncome: number;
  collectionRatePercent: number;
  expenseRatioPercent: number;
}

/**
 * Computes strictly separated financial totals per currency (never mixes QAR and AED).
 * Strictly separates Rent Billed from Rent Collected and Outstanding Rent.
 */
export function computeFinancialSummaryByCurrency(
  ledger: LedgerEntry[],
  currency: CurrencyCode,
  propertyIdFilter?: string
): CurrencyFinancialSummary {
  const scoped = ledger.filter(
    (e) =>
      e.currency === currency &&
      (!propertyIdFilter || e.propertyId === propertyIdFilter)
  );

  let rentBilled = 0;
  let rentCollected = 0;
  let operatingExpenses = 0;
  let maintenanceExpenses = 0;

  for (const entry of scoped) {
    if (entry.type === 'Rent Payment' || entry.type === 'Rent Charge') {
      rentBilled += entry.amountBilled;
      rentCollected += entry.amountPaid;
    } else if (entry.type === 'Operating Expense' || entry.type === 'Management Fee') {
      operatingExpenses += entry.amountPaid;
    } else if (entry.type === 'Maintenance Expense') {
      maintenanceExpenses += entry.amountPaid;
    }
  }

  const outstandingRent = Math.max(0, rentBilled - rentCollected);
  const netOperatingIncome = rentCollected - operatingExpenses - maintenanceExpenses;
  const collectionRatePercent = rentBilled > 0 ? (rentCollected / rentBilled) * 100 : 0;
  const expenseRatioPercent =
    rentCollected > 0 ? ((operatingExpenses + maintenanceExpenses) / rentCollected) * 100 : 0;

  return {
    currency,
    rentBilled,
    rentCollected,
    outstandingRent,
    operatingExpenses,
    maintenanceExpenses,
    netOperatingIncome,
    collectionRatePercent,
    expenseRatioPercent,
  };
}

export interface MonthlyStatementRow {
  periodMonth: string;
  openingBalance: number;
  rentCharge: number;
  approvedCharges: number;
  paymentReceived: number;
  credits: number;
  closingBalance: number;
  dueDate: string;
  paymentDate: string;
  status: string;
  transactionRef: string;
  receiptRef: string;
}

/**
 * Generates reconciled monthly & yearly tenant statements strictly from ledger rows.
 */
export function buildTenantLedgerStatement(
  ledger: LedgerEntry[],
  tenantId: string,
  yearPrefix = '2026'
): {
  rows: MonthlyStatementRow[];
  annualBilled: number;
  annualPaid: number;
  annualCharges: number;
  annualCredits: number;
  annualClosing: number;
  currency: CurrencyCode;
} {
  const tenantEntries = ledger
    .filter((e) => e.tenantId === tenantId && e.periodMonth.startsWith(yearPrefix))
    .sort((a, b) => a.periodMonth.localeCompare(b.periodMonth));

  const currency: CurrencyCode = tenantEntries[0]?.currency ?? 'QAR';
  let runningBalance = 0;
  let annualBilled = 0;
  let annualPaid = 0;
  let annualCharges = 0;
  let annualCredits = 0;

  const rows: MonthlyStatementRow[] = tenantEntries.map((entry) => {
    const openingBalance = runningBalance;
    const rentCharge = entry.type === 'Rent Payment' || entry.type === 'Rent Charge' ? entry.amountBilled : 0;
    const approvedCharges = entry.type === 'Approved Tenant Charge' ? entry.amountBilled : 0;
    const credits = entry.type === 'Credit' ? entry.amountPaid : 0;
    const paymentReceived = entry.type === 'Rent Payment' ? entry.amountPaid : 0;
    const closingBalance = openingBalance + rentCharge + approvedCharges - paymentReceived - credits;

    runningBalance = closingBalance;
    annualBilled += rentCharge;
    annualPaid += paymentReceived;
    annualCharges += approvedCharges;
    annualCredits += credits;

    return {
      periodMonth: entry.periodMonth,
      openingBalance,
      rentCharge,
      approvedCharges,
      paymentReceived,
      credits,
      closingBalance,
      dueDate: entry.dueDate,
      paymentDate: entry.date,
      status: entry.status,
      transactionRef: entry.transactionRef,
      receiptRef: entry.receiptRef ?? '—',
    };
  });

  return {
    rows,
    annualBilled,
    annualPaid,
    annualCharges,
    annualCredits,
    annualClosing: runningBalance,
    currency,
  };
}

export function canAccessModule(
  role: PrimaryRole,
  moduleId: string,
  crmEnabledForUser: boolean
): boolean {
  if (moduleId === 'crm') {
    return crmEnabledForUser && (role === 'property_agent' || role === 'owner');
  }
  const roleModules: Record<PrimaryRole, string[]> = {
    company_admin: [
      'dashboard',
      'propertyExplorer',
      'properties',
      'leasing',
      'maintenance',
      'inspections',
      'financials',
      'documents',
      'buildingHealth',
      'vacancyEngine',
      'compliance',
      'aiBusinessIntel',
      'aiMarketing',
      'crmEntitlements',
      'companySettings',
      'softwareHealth',
      'notifications',
    ],
    property_agent: [
      'dashboard',
      'propertyExplorer',
      'brokerDirectory',
      'properties',
      'leasing',
      'maintenance',
      'financials',
      'documents',
      'buildingHealth',
      'vacancyEngine',
      'compliance',
      'crm',
      'notifications',
    ],
    owner: [
      'dashboard',
      'properties',
      'aiOwnerAdvisor',
      'propertyAgents',
      'leasing',
      'maintenance',
      'inspections',
      'financials',
      'statements',
      'documents',
      'buildingHealth',
      'vacancyEngine',
      'compliance',
      'crm',
      'notifications',
    ],
    tenant: [
      'dashboard',
      'discovery',
      'propertyAgents',
      'wishlist',
      'leasing',
      'statements',
      'documents',
      'maintenance',
      'inspections',
      'feedback',
      'notifications',
    ],
    maintenance_provider: [
      'dashboard',
      'workOrders',
      'aiTechAssistant',
      'schedule',
      'invoices',
      'documents',
      'notifications',
    ],
  };

  return roleModules[role]?.includes(moduleId) ?? false;
}
