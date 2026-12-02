import type {
  BuildingAsset,
  CRMLead,
  CurrencyCode,
  InspectionReport,
  LeaseRecord,
  LedgerEntry,
  MaintenanceWorkOrder,
  PredictiveAlertRecord,
  PreventiveMaintenanceSchedule,
  PropertyRecord,
  PropertyReservation,
  UnitRecord,
  UtilityRecord,
  VacancyWorkflowConfig,
  VendorCompany,
  VendorReviewDispute,
} from '../types/pma';

/* ============================================================================
 * USP 1: PROPERTY PROFITABILITY INTELLIGENCE ENGINE (Ledger-Derived, Deterministic)
 * ============================================================================ */

export interface ProfitabilityFilterInput {
  currency: CurrencyCode;
  country?: 'All' | 'Qatar' | 'UAE';
  city?: string;
  area?: string;
  propertyId?: string;
  unitNumber?: string;
  ownerId?: string;
  category?: string;
  occupancyStatus?: 'All' | 'High (85%+)' | 'Has Vacancy';
  dateFrom?: string; // YYYY-MM
  dateTo?: string; // YYYY-MM
}

export interface PropertyProfitabilityDetail {
  property: PropertyRecord;
  scheduledRentalIncome: number;
  actualRentCollected: number;
  outstandingRent: number;
  otherApprovedIncome: number;
  maintenanceCost: number;
  managementFees: number;
  utilityExpenses: number;
  otherOperatingExpenses: number;
  totalOperatingExpenses: number;
  netOperatingIncome: number;
  occupancyRate: number;
  estimatedVacancyLossMonthly: number;
  revenuePerOccupiedUnit: number;
  expensePerUnit: number;
  operatingExpenseRatio: number;
  collectionRatePercent: number;
  ledgerEntryCount: number;
  dataCompleteness: 'Complete' | 'Partial' | 'Insufficient Data';
}

export interface TrendDataPoint {
  period: string;
  scheduledIncome: number;
  collectedRevenue: number;
  operatingExpenses: number;
  maintenanceCost: number;
  totalExpenses: number;
  netOperatingIncome: number;
}

export interface ExplainableProfitabilityInsight {
  id: string;
  whatChanged: string;
  propertyId: string;
  propertyName: string;
  period: string;
  supportingData: string;
  calculationMethod: string;
  suggestedAction: string;
  confidence: 'High' | 'Moderate' | 'Insufficient Data';
  severity: 'info' | 'warning' | 'positive';
}

export function computePropertyProfitabilityList(
  properties: PropertyRecord[],
  ledger: LedgerEntry[],
  utilities: UtilityRecord[],
  units: UnitRecord[],
  filters: ProfitabilityFilterInput
): PropertyProfitabilityDetail[] {
  const filteredProps = properties.filter((p) => {
    if (p.currency !== filters.currency) return false;
    if (filters.country && filters.country !== 'All' && p.country !== filters.country) return false;
    if (filters.city && filters.city !== 'All' && p.city !== filters.city) return false;
    if (filters.area && filters.area !== 'All' && p.area !== filters.area) return false;
    if (filters.propertyId && filters.propertyId !== 'All' && p.id !== filters.propertyId) return false;
    if (filters.ownerId && filters.ownerId !== 'All' && p.ownerId !== filters.ownerId) return false;
    if (filters.category && filters.category !== 'All' && p.category !== filters.category) return false;
    if (filters.occupancyStatus === 'High (85%+)' && p.occupancyRate < 85) return false;
    if (filters.occupancyStatus === 'Has Vacancy' && p.vacantUnits <= 0) return false;
    return true;
  });

  return filteredProps.map((prop) => {
    const propLedger = ledger.filter((e) => {
      if (e.propertyId !== prop.id || e.currency !== filters.currency) return false;
      if (filters.unitNumber && filters.unitNumber !== 'All' && e.unitNumber !== filters.unitNumber) return false;
      if (filters.dateFrom && e.periodMonth < filters.dateFrom) return false;
      if (filters.dateTo && e.periodMonth > filters.dateTo) return false;
      return true;
    });

    let scheduledRentalIncome = 0;
    let actualRentCollected = 0;
    let otherApprovedIncome = 0;
    let maintenanceCost = 0;
    let managementFees = 0;
    let otherOperatingExpenses = 0;

    for (const entry of propLedger) {
      if (entry.type === 'Rent Payment' || entry.type === 'Rent Charge') {
        scheduledRentalIncome += entry.amountBilled;
        actualRentCollected += entry.amountPaid;
      } else if (entry.type === 'Approved Tenant Charge') {
        otherApprovedIncome += entry.amountPaid;
      } else if (entry.type === 'Maintenance Expense') {
        maintenanceCost += entry.amountPaid;
      } else if (entry.type === 'Management Fee') {
        managementFees += entry.amountPaid;
      } else if (entry.type === 'Operating Expense') {
        otherOperatingExpenses += entry.amountPaid;
      }
    }

    const utilityExpenses = utilities
      .filter((u) => u.propertyId === prop.id && u.currency === filters.currency)
      .filter((u) => (!filters.dateFrom || u.periodMonth >= filters.dateFrom) && (!filters.dateTo || u.periodMonth <= filters.dateTo))
      .reduce((sum, u) => sum + u.billAmount, 0);

    const totalOperatingExpenses = maintenanceCost + managementFees + otherOperatingExpenses + utilityExpenses;
    const totalCashIn = actualRentCollected + otherApprovedIncome;
    const outstandingRent = Math.max(0, scheduledRentalIncome - actualRentCollected);
    const netOperatingIncome = totalCashIn - totalOperatingExpenses;

    const trackedVacantUnits = units.filter((u) => u.propertyId === prop.id && u.status === 'Vacant');
    const trackedVacantSum = trackedVacantUnits.reduce((s, u) => s + u.monthlyRent, 0);
    const remainingUntrackedVacant = Math.max(0, prop.vacantUnits - trackedVacantUnits.length);
    const estimatedVacancyLossMonthly = trackedVacantSum + remainingUntrackedVacant * prop.monthlyRentMin;

    const revenuePerOccupiedUnit = prop.occupiedUnits > 0 ? totalCashIn / prop.occupiedUnits : 0;
    const expensePerUnit = prop.totalUnits > 0 ? totalOperatingExpenses / prop.totalUnits : 0;
    const operatingExpenseRatio = totalCashIn > 0 ? (totalOperatingExpenses / totalCashIn) * 100 : 0;
    const collectionRatePercent = scheduledRentalIncome > 0 ? (actualRentCollected / scheduledRentalIncome) * 100 : 0;

    const dataCompleteness: PropertyProfitabilityDetail['dataCompleteness'] =
      propLedger.length === 0 ? 'Insufficient Data' : propLedger.length >= 3 ? 'Complete' : 'Partial';

    return {
      property: prop,
      scheduledRentalIncome,
      actualRentCollected,
      outstandingRent,
      otherApprovedIncome,
      maintenanceCost,
      managementFees,
      utilityExpenses,
      otherOperatingExpenses,
      totalOperatingExpenses,
      netOperatingIncome,
      occupancyRate: prop.occupancyRate,
      estimatedVacancyLossMonthly,
      revenuePerOccupiedUnit,
      expensePerUnit,
      operatingExpenseRatio,
      collectionRatePercent,
      ledgerEntryCount: propLedger.length,
      dataCompleteness,
    };
  });
}

export function buildProfitabilityTrendSeries(
  ledger: LedgerEntry[],
  utilities: UtilityRecord[],
  allowedPropertyIds: string[],
  currency: CurrencyCode,
  granularity: 'monthly' | 'quarterly' | 'yearly',
  dateFrom?: string,
  dateTo?: string
): TrendDataPoint[] {
  const allowedSet = new Set(allowedPropertyIds);
  const buckets = new Map<string, TrendDataPoint>();

  const toKey = (periodMonth: string) => {
    const [yr, mo] = periodMonth.split('-');
    if (granularity === 'yearly') return yr;
    if (granularity === 'quarterly') {
      const q = Math.ceil(Number(mo || '1') / 3);
      return `${yr}-Q${q}`;
    }
    return periodMonth;
  };

  const ensureBucket = (period: string) => {
    if (!buckets.has(period)) {
      buckets.set(period, {
        period,
        scheduledIncome: 0,
        collectedRevenue: 0,
        operatingExpenses: 0,
        maintenanceCost: 0,
        totalExpenses: 0,
        netOperatingIncome: 0,
      });
    }
    return buckets.get(period)!;
  };

  for (const e of ledger) {
    if (e.currency !== currency || !allowedSet.has(e.propertyId)) continue;
    if (dateFrom && e.periodMonth < dateFrom) continue;
    if (dateTo && e.periodMonth > dateTo) continue;
    const b = ensureBucket(toKey(e.periodMonth));
    if (e.type === 'Rent Payment' || e.type === 'Rent Charge') {
      b.scheduledIncome += e.amountBilled;
      b.collectedRevenue += e.amountPaid;
    } else if (e.type === 'Approved Tenant Charge') {
      b.collectedRevenue += e.amountPaid;
    } else if (e.type === 'Maintenance Expense') {
      b.maintenanceCost += e.amountPaid;
      b.totalExpenses += e.amountPaid;
    } else if (e.type === 'Operating Expense' || e.type === 'Management Fee') {
      b.operatingExpenses += e.amountPaid;
      b.totalExpenses += e.amountPaid;
    }
  }

  for (const u of utilities) {
    if (u.currency !== currency || !allowedSet.has(u.propertyId)) continue;
    if (dateFrom && u.periodMonth < dateFrom) continue;
    if (dateTo && u.periodMonth > dateTo) continue;
    const b = ensureBucket(toKey(u.periodMonth));
    b.operatingExpenses += u.billAmount;
    b.totalExpenses += u.billAmount;
  }

  return Array.from(buckets.values())
    .map((pt) => ({
      ...pt,
      netOperatingIncome: pt.collectedRevenue - pt.totalExpenses,
    }))
    .sort((a, b) => a.period.localeCompare(b.period));
}

export function generateProfitabilityInsights(
  details: PropertyProfitabilityDetail[],
  utilities: UtilityRecord[],
  currency: CurrencyCode
): ExplainableProfitabilityInsight[] {
  const insights: ExplainableProfitabilityInsight[] = [];

  for (const d of details) {
    if (d.dataCompleteness === 'Insufficient Data') {
      insights.push({
        id: `INS-${d.property.id}-NODATA`,
        whatChanged: 'Insufficient Historical Ledger Data',
        propertyId: d.property.id,
        propertyName: d.property.name,
        period: 'FY 2026',
        supportingData: `0 ledger entries recorded in ${currency} for ${d.property.name}.`,
        calculationMethod: 'Direct count of reconciled Rent, Maintenance, and Operating ledger records.',
        suggestedAction: 'Import monthly rent rolls and verified vendor invoices to unlock automated profitability trends.',
        confidence: 'Insufficient Data',
        severity: 'info',
      });
      continue;
    }

    if (d.outstandingRent > 0) {
      insights.push({
        id: `INS-${d.property.id}-OUT`,
        whatChanged: `Uncollected Rent Reducing Realised NOI (${((d.outstandingRent / Math.max(1, d.scheduledRentalIncome)) * 100).toFixed(1)}% outstanding)`,
        propertyId: d.property.id,
        propertyName: d.property.name,
        period: 'FY 2026',
        supportingData: `Scheduled ${currency} ${d.scheduledRentalIncome.toLocaleString()} vs Collected ${currency} ${d.actualRentCollected.toLocaleString()} (${currency} ${d.outstandingRent.toLocaleString()} pending).`,
        calculationMethod: 'Outstanding Rent = Scheduled Lease Billing − Actual Cash Collected.',
        suggestedAction: 'Issue overdue rent statement reminder and verify payment clearing status in Ledger.',
        confidence: 'High',
        severity: 'warning',
      });
    }

    if (d.estimatedVacancyLossMonthly > 0) {
      insights.push({
        id: `INS-${d.property.id}-VAC`,
        whatChanged: `Vacancy Revenue Drag (${d.property.vacantUnits} vacant units)`,
        propertyId: d.property.id,
        propertyName: d.property.name,
        period: 'Monthly Run-Rate',
        supportingData: `${d.property.vacantUnits} vacant units represent ${currency} ${d.estimatedVacancyLossMonthly.toLocaleString()}/month in unrealised asking rent.`,
        calculationMethod: 'Sum of monthly asking rents across vacant unit registers (plus minimum asking rate for bulk vacant units).',
        suggestedAction: 'Review unit readiness & conversion funnel inside Rental Vacancy Reduction Engine.',
        confidence: 'High',
        severity: 'warning',
      });
    }

    const abnormalUtil = utilities.find((u) => u.propertyId === d.property.id && u.unusualAlert);
    if (abnormalUtil) {
      insights.push({
        id: `INS-${d.property.id}-UTL`,
        whatChanged: `Utility Variance Spike on ${abnormalUtil.utilityType} (${abnormalUtil.periodMonth})`,
        propertyId: d.property.id,
        propertyName: d.property.name,
        period: abnormalUtil.periodMonth,
        supportingData: `Recorded consumption ${abnormalUtil.consumptionUnits.toLocaleString()} ${abnormalUtil.unitLabel} (${currency} ${abnormalUtil.billAmount.toLocaleString()}) flagged for variance above prior month.`,
        calculationMethod: 'Month-over-month comparison of utility bill imports.',
        suggestedAction: 'Cross-check Chiller / AHU preventive maintenance schedule on roof plant equipment.',
        confidence: 'Moderate',
        severity: 'warning',
      });
    }

    if (d.operatingExpenseRatio > 0 && d.operatingExpenseRatio <= 18 && d.outstandingRent === 0) {
      insights.push({
        id: `INS-${d.property.id}-TOP`,
        whatChanged: `Top Performing Asset — Strong Margin (${(100 - d.operatingExpenseRatio).toFixed(1)}% net margin)`,
        propertyId: d.property.id,
        propertyName: d.property.name,
        period: 'FY 2026',
        supportingData: `NOI ${currency} ${d.netOperatingIncome.toLocaleString()} with 100% rent collection and ${d.operatingExpenseRatio.toFixed(1)}% operating expense ratio.`,
        calculationMethod: '(Collected Rent − Operating & Maintenance Expenses) / Collected Rent.',
        suggestedAction: 'Maintain current preventive service cadence to preserve high retention.',
        confidence: d.dataCompleteness === 'Complete' ? 'High' : 'Moderate',
        severity: 'positive',
      });
    }
  }

  return insights;
}

/* ============================================================================
 * USP 2: PREDICTIVE PROPERTY MAINTENANCE & BUILDING HEALTH ENGINE
 * ============================================================================ */

export type BuildingHealthState = 'Healthy' | 'Attention Required' | 'Critical' | 'Unknown';

export interface BuildingHealthAssessment {
  propertyId: string;
  score: number | null; // null strictly indicates Unknown / Insufficient Data
  status: BuildingHealthState;
  dataCompleteness: 'Complete' | 'Partial' | 'Insufficient Data';
  openIssuesCount: number;
  criticalIssuesCount: number;
  overduePmCount: number;
  preventiveCompletionRate: number | null;
  recurringIncidentCategories: string[];
  unresolvedConditionDefects: number;
  factorsSummary: string[];
  systemIndicators: {
    system: 'Structural' | 'Electrical' | 'Plumbing' | 'HVAC' | 'Lift/Common' | 'Fire & Safety';
    state: BuildingHealthState;
    note: string;
  }[];
}

export function computePropertyBuildingHealth(
  propertyId: string,
  assets: BuildingAsset[],
  workOrders: MaintenanceWorkOrder[],
  pmSchedules: PreventiveMaintenanceSchedule[],
  inspections: InspectionReport[]
): BuildingHealthAssessment {
  const propAssets = assets.filter((a) => a.propertyId === propertyId);
  const propWos = workOrders.filter((w) => w.propertyId === propertyId);
  const propPms = pmSchedules.filter((s) => s.propertyId === propertyId);
  const propInspections = inspections.filter((i) => i.propertyId === propertyId);

  const totalSignals = propAssets.length + propWos.length + propPms.length + propInspections.length;

  // Critical Rule: Zero data MUST yield Unknown / Insufficient Data, NEVER Healthy!
  if (totalSignals === 0) {
    return {
      propertyId,
      score: null,
      status: 'Unknown',
      dataCompleteness: 'Insufficient Data',
      openIssuesCount: 0,
      criticalIssuesCount: 0,
      overduePmCount: 0,
      preventiveCompletionRate: null,
      recurringIncidentCategories: [],
      unresolvedConditionDefects: 0,
      factorsSummary: [
        'Insufficient operational data: no registered assets, maintenance work orders, preventive schedules, or condition reports logged yet.',
      ],
      systemIndicators: (
        ['Structural', 'Electrical', 'Plumbing', 'HVAC', 'Lift/Common', 'Fire & Safety'] as const
      ).map((system) => ({
        system,
        state: 'Unknown',
        note: 'No inspection or asset telemetry logged',
      })),
    };
  }

  const openWos = propWos.filter((w) => w.status !== 'Closed');
  const criticalWos = openWos.filter((w) => w.priority === 'Urgent' || w.priority === 'High');
  const overduePms = propPms.filter((s) => s.status === 'Overdue');
  const overdueAssets = propAssets.filter((a) => a.status === 'Overdue Service');
  const totalFailures12m = propAssets.reduce((s, a) => s + a.failuresLast12Months, 0);

  // Detect recurring categories (2+ work orders in same category)
  const catCounts = new Map<string, number>();
  for (const w of propWos) {
    catCounts.set(w.category, (catCounts.get(w.category) ?? 0) + 1);
  }
  const recurringIncidentCategories = Array.from(catCounts.entries())
    .filter(([, count]) => count >= 2)
    .map(([cat]) => cat);

  // Unresolved Condition Report defects
  let unresolvedConditionDefects = 0;
  for (const rep of propInspections) {
    for (const it of rep.items) {
      if (
        (it.status === 'Repair Required' ||
          it.status === 'Damage/Complaint Observed' ||
          it.status === 'Existing Damage') &&
        it.resolutionStatus !== 'Resolved'
      ) {
        unresolvedConditionDefects++;
      }
    }
  }

  let score = 100;
  score -= criticalWos.length * 14;
  score -= Math.max(0, openWos.length - criticalWos.length) * 6;
  score -= overduePms.length * 12;
  score -= overdueAssets.length * 10;
  score -= totalFailures12m * 5;
  score -= recurringIncidentCategories.length * 8;
  score -= unresolvedConditionDefects * 4;
  score = Math.max(15, Math.min(100, Math.round(score)));

  const status: BuildingHealthState =
    score >= 80 ? 'Healthy' : score >= 55 ? 'Attention Required' : 'Critical';

  const completedOrScheduled = propPms.filter((s) => s.status === 'Completed' || s.status === 'Scheduled').length;
  const preventiveCompletionRate =
    propPms.length > 0 ? Math.round((completedOrScheduled / propPms.length) * 100) : null;

  const factorsSummary: string[] = [];
  if (criticalWos.length > 0) factorsSummary.push(`${criticalWos.length} high/urgent open work order(s)`);
  if (overduePms.length > 0 || overdueAssets.length > 0)
    factorsSummary.push(`${overduePms.length + overdueAssets.length} overdue preventive maintenance/asset check(s)`);
  if (recurringIncidentCategories.length > 0)
    factorsSummary.push(`Recurring incident category: ${recurringIncidentCategories.join(', ')}`);
  if (unresolvedConditionDefects > 0)
    factorsSummary.push(`${unresolvedConditionDefects} unresolved Condition Report finding(s)`);
  if (factorsSummary.length === 0)
    factorsSummary.push('All logged assets and schedules within operational parameters');

  const evaluateSystem = (
    system: 'Structural' | 'Electrical' | 'Plumbing' | 'HVAC' | 'Lift/Common' | 'Fire & Safety'
  ): { system: typeof system; state: BuildingHealthState; note: string } => {
    const matchingWos = openWos.filter((w) => {
      if (system === 'Structural') return ['Civil', 'Civil works', 'Painting', 'Carpentry'].includes(w.category);
      if (system === 'Electrical') return w.category === 'Electrical';
      if (system === 'Plumbing') return w.category === 'Plumbing';
      if (system === 'HVAC') return w.category === 'HVAC';
      if (system === 'Lift/Common') return ['Elevator maintenance', 'Cleaning', 'General maintenance'].includes(w.category);
      if (system === 'Fire & Safety') return w.category === 'Fire safety';
      return false;
    });

    const matchingAssets = propAssets.filter((a) => {
      if (system === 'HVAC') return a.assetType === 'AC Unit';
      if (system === 'Lift/Common') return a.assetType === 'Elevator';
      if (system === 'Fire & Safety') return a.assetType === 'Fire Safety System';
      if (system === 'Electrical') return a.assetType === 'Electrical Panel' || a.assetType === 'Generator';
      if (system === 'Plumbing') return a.assetType === 'Water Pump';
      return false;
    });

    const matchingPms = propPms.filter((p) => {
      if (system === 'HVAC') return p.systemCategory === 'HVAC';
      if (system === 'Lift/Common') return p.systemCategory === 'Elevator' || p.systemCategory === 'General Inspection';
      if (system === 'Fire & Safety') return p.systemCategory === 'Fire Safety';
      if (system === 'Electrical') return p.systemCategory === 'Electrical';
      if (system === 'Plumbing') return p.systemCategory === 'Plumbing' || p.systemCategory === 'Water Pump';
      return false;
    });

    if (matchingWos.some((w) => w.priority === 'Urgent') || matchingPms.some((p) => p.status === 'Overdue') || matchingAssets.some((a) => a.status === 'Overdue Service')) {
      return {
        system,
        state: 'Critical',
        note: `${matchingWos.length} open WO · ${matchingAssets.filter((a) => a.status === 'Overdue Service').length} overdue asset`,
      };
    }
    if (matchingWos.length > 0 || matchingAssets.some((a) => a.status === 'Service Due Soon')) {
      return {
        system,
        state: 'Attention Required',
        note: `${matchingWos.length} open ticket(s) / upcoming service due`,
      };
    }
    if (matchingAssets.length === 0 && matchingPms.length === 0 && propInspections.length === 0) {
      return {
        system,
        state: 'Unknown',
        note: 'No system records logged',
      };
    }
    return {
      system,
      state: 'Healthy',
      note: 'Verified within schedule',
    };
  };

  return {
    propertyId,
    score,
    status,
    dataCompleteness: totalSignals >= 4 ? 'Complete' : 'Partial',
    openIssuesCount: openWos.length,
    criticalIssuesCount: criticalWos.length,
    overduePmCount: overduePms.length,
    preventiveCompletionRate,
    recurringIncidentCategories,
    unresolvedConditionDefects,
    factorsSummary,
    systemIndicators: (
      ['Structural', 'Electrical', 'Plumbing', 'HVAC', 'Lift/Common', 'Fire & Safety'] as const
    ).map(evaluateSystem),
  };
}

/* ============================================================================
 * USP 3: VENDOR MARKETPLACE WITH PERFORMANCE ACCOUNTABILITY ENGINE
 * ============================================================================ */

export interface VendorAccountabilitySnapshot {
  vendor: VendorCompany;
  totalAssignedJobs: number;
  completedJobs: number;
  openJobs: number;
  reopenedJobs: number;
  reopenedRatePercent: number | null;
  verifiedDisputeCount: number;
  avgResponseHoursNet: number | null; // Excludes external owner/tenant/parts blockers
  avgCompletionHoursNet: number | null;
  onTimeSlaRatePercent: number | null;
  verifiedReviewAverage: number | null;
  verifiedReviewCount: number;
  externalExcludedHoursTotal: number;
  reportingPeriod: string;
  hasSufficientJobHistory: boolean;
}

export function computeVendorAccountability(
  vendor: VendorCompany,
  workOrders: MaintenanceWorkOrder[],
  reviews: VendorReviewDispute[]
): VendorAccountabilitySnapshot {
  const vendorJobs = workOrders.filter((w) => w.assignedVendorId === vendor.id);
  const completedJobsList = vendorJobs.filter(
    (w) => w.status === 'Closed' || w.status === 'Pending Tenant Confirmation' || w.status === 'Owner Closure Pending'
  );
  const openJobs = vendorJobs.filter((w) => w.status !== 'Closed').length;
  const reopenedJobs = vendorJobs.filter((w) => (w.reopenedCount ?? 0) > 0).length;

  const responseSamples = vendorJobs
    .map((w) => w.responseHoursActual)
    .filter((v): v is number => typeof v === 'number');

  const completionSamples = completedJobsList
    .map((w) => w.resolutionHoursActual)
    .filter((v): v is number => typeof v === 'number');

  const externalExcludedHoursTotal = vendorJobs.reduce(
    (sum, w) => sum + (w.externalBlockerHours ?? 0),
    0
  );

  // Exclude vendor penalties for documented external blockers when calculating On-Time SLA
  const onTimeJobs = completedJobsList.filter((w) => {
    const netHrs = Math.max(1, (w.resolutionHoursActual ?? 18) - (w.externalBlockerHours ?? 0));
    return netHrs <= 24;
  }).length;

  const vendorReviews = reviews.filter((r) => r.vendorId === vendor.id);
  const verifiedDisputeCount = vendorReviews.filter((r) => r.disputeFlag).length;
  const verifiedReviewAverage =
    vendorReviews.length > 0
      ? Number((vendorReviews.reduce((s, r) => s + r.rating, 0) / vendorReviews.length).toFixed(2))
      : null;

  return {
    vendor,
    totalAssignedJobs: vendorJobs.length,
    completedJobs: completedJobsList.length,
    openJobs,
    reopenedJobs,
    reopenedRatePercent:
      completedJobsList.length > 0
        ? Number(((reopenedJobs / completedJobsList.length) * 100).toFixed(1))
        : null,
    verifiedDisputeCount,
    avgResponseHoursNet:
      responseSamples.length > 0
        ? Number((responseSamples.reduce((a, b) => a + b, 0) / responseSamples.length).toFixed(1))
        : null,
    avgCompletionHoursNet:
      completionSamples.length > 0
        ? Number((completionSamples.reduce((a, b) => a + b, 0) / completionSamples.length).toFixed(1))
        : null,
    onTimeSlaRatePercent:
      completedJobsList.length > 0
        ? Math.round((onTimeJobs / completedJobsList.length) * 100)
        : null,
    verifiedReviewAverage,
    verifiedReviewCount: vendorReviews.length,
    externalExcludedHoursTotal,
    reportingPeriod: 'FY 2026 (Linked Work Orders Only)',
    hasSufficientJobHistory: vendorJobs.length > 0,
  };
}

/* ============================================================================
 * USP 4: RENTAL VACANCY REDUCTION ENGINE
 * ============================================================================ */

export type VacancyRiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';

export interface VacancyRiskItem {
  id: string;
  unitId?: string;
  propertyId: string;
  propertyName: string;
  unitNumber: string;
  currency: CurrencyCode;
  riskLevel: VacancyRiskLevel;
  category: 'Extended Vacancy' | 'Lease Expiring' | 'Overpricing Risk' | 'Condition Hold' | 'Low Demand Funnel';
  reason: string;
  supportingData: string;
  recommendedAction: string;
}

export interface RentalPricingComparison {
  propertyId: string;
  propertyName: string;
  unitId: string;
  unitNumber: string;
  currency: CurrencyCode;
  currentAskingRent: number;
  actualAchievedAvg: number | null;
  internalComparableMin: number;
  internalComparableMax: number;
  varianceVsInternalAvgPercent: number | null;
  pricingSignal: 'Competitive' | 'Slightly Above Internal Comps' | 'Insufficient Achieved Lease Data';
}

export interface VacancyIntelligenceSummary {
  totalVacantTracked: number;
  avgVacancyDays: number | null;
  vacantOver30Days: number;
  potentialMonthlyLossByCurrency: Record<CurrencyCode, number>;
  expiringLeasesCount: number;
  funnel: {
    activeListings: number;
    enquiries: number;
    viewings: number;
    offers: number;
    leasesClosed: number;
    enquiryToViewingRate: number;
  };
  riskAlerts: VacancyRiskItem[];
  pricingComparisons: RentalPricingComparison[];
  preRelistingBlockersByUnit: Record<string, { blocked: boolean; defectCount: number; reportId?: string; summary: string }>;
}

export function computeVacancyIntelligence(
  properties: PropertyRecord[],
  units: UnitRecord[],
  leases: LeaseRecord[],
  leads: CRMLead[],
  reservations: PropertyReservation[],
  inspections: InspectionReport[],
  config: VacancyWorkflowConfig,
  permittedPropertyIds: string[]
): VacancyIntelligenceSummary {
  const allowedSet = new Set(permittedPropertyIds);
  const refDate = new Date('2026-11-26').getTime();

  const vacantUnits = units.filter((u) => u.status === 'Vacant' && allowedSet.has(u.propertyId));
  const scopedLeases = leases.filter((l) => allowedSet.has(l.propertyId));
  const scopedLeads = leads.filter((l) => allowedSet.has(l.propertyId));

  const dayCounts = vacantUnits
    .filter((u) => Boolean(u.vacantSince))
    .map((u) => Math.max(1, Math.round((refDate - new Date(u.vacantSince!).getTime()) / 86400000)));

  const avgVacancyDays =
    dayCounts.length > 0 ? Math.round(dayCounts.reduce((a, b) => a + b, 0) / dayCounts.length) : null;
  const vacantOver30Days = dayCounts.filter((d) => d > 30).length;

  const potentialMonthlyLossByCurrency: Record<CurrencyCode, number> = { QAR: 0, AED: 0 };
  for (const u of vacantUnits) {
    potentialMonthlyLossByCurrency[u.currency] += u.monthlyRent;
  }

  const maxAlertThreshold = Math.max(...config.alertIntervalsDays, 60);
  const expiringLeases = scopedLeases.filter((l) => {
    const daysToExpiry = Math.round((new Date(l.endDate).getTime() - refDate) / 86400000);
    return l.status === 'Expiring' || (daysToExpiry >= 0 && daysToExpiry <= maxAlertThreshold);
  });

  const activeListings = vacantUnits.filter((u) => u.advertised).length;
  const enquiries = scopedLeads.length + reservations.filter((r) => allowedSet.has(r.propertyId)).length;
  const viewings = scopedLeads.filter((l) =>
    ['Viewing Scheduled', 'Offer Made', 'Negotiation', 'Lease Completed'].includes(l.stage)
  ).length;
  const offers = scopedLeads.filter((l) =>
    ['Offer Made', 'Negotiation', 'Lease Completed'].includes(l.stage)
  ).length;
  const leasesClosed = scopedLeases.filter((l) => l.status === 'Active' || l.status === 'Renewed').length;
  const enquiryToViewingRate = enquiries > 0 ? Number(((viewings / enquiries) * 100).toFixed(1)) : 0;

  const preRelistingBlockersByUnit: VacancyIntelligenceSummary['preRelistingBlockersByUnit'] = {};
  const riskAlerts: VacancyRiskItem[] = [];
  const pricingComparisons: RentalPricingComparison[] = [];

  for (const unit of vacantUnits) {
    const prop = properties.find((p) => p.id === unit.propertyId);
    if (!prop) continue;

    // Pre-relisting inspection condition check
    const unitReports = inspections
      .filter((i) => i.unitId === unit.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const latestReport = unitReports[0];
    const unresolvedDefects = latestReport
      ? latestReport.items.filter(
          (it) =>
            (it.status === 'Repair Required' ||
              it.status === 'Damage/Complaint Observed' ||
              it.status === 'Existing Damage') &&
            it.resolutionStatus !== 'Resolved'
        )
      : [];

    if (config.requirePreRelistingConditionCheck && unresolvedDefects.length > 0) {
      preRelistingBlockersByUnit[unit.id] = {
        blocked: true,
        defectCount: unresolvedDefects.length,
        reportId: latestReport.id,
        summary: `${unresolvedDefects.length} unresolved defect(s) in ${latestReport.type} report ${latestReport.id} (${unresolvedDefects.map((d) => d.category).join(', ')})`,
      };
      riskAlerts.push({
        id: `VRISK-COND-${unit.id}`,
        unitId: unit.id,
        propertyId: prop.id,
        propertyName: prop.name,
        unitNumber: unit.unitNumber,
        currency: unit.currency,
        riskLevel: 'High',
        category: 'Condition Hold',
        reason: 'Pre-Relisting Condition Defects Pending Closure',
        supportingData: `${latestReport.id} flagged ${unresolvedDefects.length} open repair item(s): ${unresolvedDefects.map((d) => d.category).join(', ')}.`,
        recommendedAction: 'Link condition report defects to maintenance & mark resolved before publishing.',
      });
    } else {
      preRelistingBlockersByUnit[unit.id] = {
        blocked: false,
        defectCount: 0,
        reportId: latestReport?.id,
        summary: latestReport
          ? `Cleared via ${latestReport.type} report ${latestReport.id}`
          : 'No unresolved defects logged (recommend Pre-move-in inspection)',
      };
    }

    const daysVacant = unit.vacantSince
      ? Math.max(1, Math.round((refDate - new Date(unit.vacantSince).getTime()) / 86400000))
      : 0;
    if (daysVacant >= 45) {
      riskAlerts.push({
        id: `VRISK-DUR-${unit.id}`,
        unitId: unit.id,
        propertyId: prop.id,
        propertyName: prop.name,
        unitNumber: unit.unitNumber,
        currency: unit.currency,
        riskLevel: daysVacant >= 60 ? 'Critical' : 'High',
        category: 'Extended Vacancy',
        reason: `Vacant Beyond ${daysVacant >= 60 ? '60' : '45'}-Day Target Threshold`,
        supportingData: `Vacant since ${unit.vacantSince} (${daysVacant} days) at asking ${unit.currency} ${unit.monthlyRent.toLocaleString()}/mo.`,
        recommendedAction: 'Review rental pricing vs actual achieved leases and trigger multi-broker mandate.',
      });
    }

    // Internal Portfolio Rental Pricing Intelligence
    const achievedSameGroup = leases.filter((l) => {
      const lp = properties.find((x) => x.id === l.propertyId);
      return lp && lp.city === prop.city && lp.currency === prop.currency;
    });
    const actualAchievedAvg =
      achievedSameGroup.length > 0
        ? Math.round(achievedSameGroup.reduce((s, l) => s + l.monthlyRent, 0) / achievedSameGroup.length)
        : null;

    const peerUnits = units.filter((u) => {
      const up = properties.find((x) => x.id === u.propertyId);
      return up && up.city === prop.city && u.currency === unit.currency && u.bedrooms === unit.bedrooms;
    });
    const internalComparableMin =
      peerUnits.length > 0 ? Math.min(...peerUnits.map((u) => u.monthlyRent)) : prop.monthlyRentMin;
    const internalComparableMax =
      peerUnits.length > 0 ? Math.max(...peerUnits.map((u) => u.monthlyRent)) : prop.monthlyRentMax;

    const varianceVsInternalAvgPercent =
      actualAchievedAvg && actualAchievedAvg > 0
        ? Number((((unit.monthlyRent - actualAchievedAvg) / actualAchievedAvg) * 100).toFixed(1))
        : null;

    const pricingSignal: RentalPricingComparison['pricingSignal'] =
      varianceVsInternalAvgPercent === null
        ? 'Insufficient Achieved Lease Data'
        : varianceVsInternalAvgPercent > 15
        ? 'Slightly Above Internal Comps'
        : 'Competitive';

    pricingComparisons.push({
      propertyId: prop.id,
      propertyName: prop.name,
      unitId: unit.id,
      unitNumber: unit.unitNumber,
      currency: unit.currency,
      currentAskingRent: unit.monthlyRent,
      actualAchievedAvg,
      internalComparableMin,
      internalComparableMax,
      varianceVsInternalAvgPercent,
      pricingSignal,
    });
  }

  for (const lease of expiringLeases) {
    const prop = properties.find((p) => p.id === lease.propertyId);
    const daysLeft = Math.round((new Date(lease.endDate).getTime() - refDate) / 86400000);
    if (!prop) continue;
    riskAlerts.push({
      id: `VRISK-EXP-${lease.id}`,
      unitId: lease.unitId,
      propertyId: prop.id,
      propertyName: prop.name,
      unitNumber: lease.unitNumber,
      currency: lease.currency,
      riskLevel: daysLeft <= 30 ? 'High' : 'Moderate',
      category: 'Lease Expiring',
      reason: `Active Lease Approaching Expiry (${Math.max(0, daysLeft)} days remaining)`,
      supportingData: `Contract ${lease.contractRef} (${lease.tenantName}) expires ${lease.endDate} at ${lease.currency} ${lease.monthlyRent.toLocaleString()}/mo.`,
      recommendedAction: 'Send renewal check to tenant or prepare owner decision for advance marketing.',
    });
  }

  return {
    totalVacantTracked: vacantUnits.length,
    avgVacancyDays,
    vacantOver30Days,
    potentialMonthlyLossByCurrency,
    expiringLeasesCount: expiringLeases.length,
    funnel: {
      activeListings,
      enquiries,
      viewings,
      offers,
      leasesClosed,
      enquiryToViewingRate,
    },
    riskAlerts,
    pricingComparisons,
    preRelistingBlockersByUnit,
  };
}
