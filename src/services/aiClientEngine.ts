import type {
  BuildingAsset,
  CurrencyCode,
  InspectionReport,
  LeaseRecord,
  LedgerEntry,
  MaintenanceAIAssessment,
  MaintenanceWorkOrder,
  ParsedPropertySearchIntent,
  PredictiveAlertRecord,
  PrimaryRole,
  PropertyLocationMatch,
  PropertyRecord,
  RouteLegEstimate,
  SavedLocation,
  UnitRecord,
  UserAccount,
  UtilityRecord,
  VendorCompany,
  VendorQuote,
} from '../types/pma';
import { computePropertyProfitabilityList } from './intelligenceEngine';

/* ============================================================================
 * 1. Geographic & Property Search Intelligence Helpers
 * ============================================================================ */

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export type PropertySearchSortMode =
  | 'best_match'
  | 'closest_workplace'
  | 'closest_school'
  | 'shortest_travel'
  | 'lowest_rent'
  | 'most_amenities';

export interface RouteMatrixItemInput {
  destinationId: string;
  straightLineKm: number;
  roadDistanceKm: number | null;
  travelTimeMinutes: number | null;
  routeStatus: 'Verified Route' | 'Estimated Straight-Line' | 'Unavailable';
  unavailableReason?: string;
}

export function computePropertyMatchesWithLocations(input: {
  properties: PropertyRecord[];
  units: UnitRecord[];
  savedLocations: SavedLocation[];
  tenantId: string;
  intent: ParsedPropertySearchIntent | null;
  activeLocationId: string | null;
  routeMatrixByLoc: Record<string, Record<string, RouteMatrixItemInput>>;
  sortMode: PropertySearchSortMode;
}): PropertyLocationMatch[] {
  // Privacy guard: strictly restrict to the active tenant's own private saved locations
  const tenantLocations = input.savedLocations.filter((l) => l.tenantId === input.tenantId);

  const workplaceLoc =
    tenantLocations.find((l) => l.category === 'My Office' || l.category === 'Workplace') ??
    tenantLocations[0] ??
    null;
  const schoolLoc =
    tenantLocations.find((l) => l.category === "Children's School" || l.category === 'University') ??
    null;
  const primaryLoc =
    tenantLocations.find((l) => l.id === input.activeLocationId) ?? workplaceLoc ?? tenantLocations[0] ?? null;

  const matches: PropertyLocationMatch[] = input.properties.map((prop) => {
    const propUnits = input.units.filter((u) => u.propertyId === prop.id && u.status === 'Vacant');
    const allPropUnits = input.units.filter((u) => u.propertyId === prop.id);
    const matchedCriteria: string[] = [];
    const unmetCriteria: string[] = [];
    let score = 55;

    // 1. Intent matching (deterministic over verified catalog fields)
    const intent = input.intent;
    if (intent) {
      if (intent.country) {
        if (prop.country === intent.country) {
          score += 12;
          matchedCriteria.push(`Country: ${prop.country}`);
        } else {
          score -= 22;
          unmetCriteria.push(`Outside requested ${intent.country}`);
        }
      }
      if (intent.city) {
        if (prop.city.toLowerCase().includes(intent.city.toLowerCase())) {
          score += 10;
          matchedCriteria.push(`City: ${prop.city}`);
        } else {
          score -= 14;
          unmetCriteria.push(`City differs from ${intent.city}`);
        }
      }
      if (intent.currency) {
        if (prop.currency === intent.currency) {
          score += 6;
        } else {
          score -= 10;
          unmetCriteria.push(`Priced in ${prop.currency} (not ${intent.currency})`);
        }
      }
      if (intent.category) {
        if (prop.category === intent.category || prop.category === 'Mixed-Use') {
          score += 8;
          matchedCriteria.push(`Category: ${prop.category}`);
        } else {
          score -= 10;
          unmetCriteria.push(`Category is ${prop.category}`);
        }
      }
      if (intent.areaKeywords.length > 0) {
        const hay = `${prop.name} ${prop.area} ${prop.city} ${prop.address}`.toLowerCase();
        const hitArea = intent.areaKeywords.find((kw) => hay.includes(kw.toLowerCase()));
        if (hitArea) {
          score += 14;
          matchedCriteria.push(`Area match: ${prop.area}`);
        } else {
          score -= 8;
          unmetCriteria.push(`Outside ${intent.areaKeywords.join(' / ')}`);
        }
      }
      if (typeof intent.bedrooms === 'number') {
        const hasBedroom =
          allPropUnits.some((u) => u.bedrooms === intent.bedrooms) ||
          prop.bedroomsRange.includes(`${intent.bedrooms}`);
        const hasVacantBedroom = propUnits.some((u) => u.bedrooms === intent.bedrooms);
        if (hasVacantBedroom) {
          score += 16;
          matchedCriteria.push(`Vacant ${intent.bedrooms}BHK unit ready`);
        } else if (hasBedroom) {
          score += 6;
          matchedCriteria.push(`Has ${intent.bedrooms}BHK layout`);
        } else {
          score -= 18;
          unmetCriteria.push(`No ${intent.bedrooms}BHK layout`);
        }
      }
      if (typeof intent.maxBudget === 'number' && intent.maxBudget > 0) {
        const minAsking = propUnits.length > 0
          ? Math.min(...propUnits.map((u) => u.monthlyRent))
          : prop.monthlyRentMin;
        if (minAsking <= intent.maxBudget) {
          score += 14;
          matchedCriteria.push(`Within ${prop.currency} ${intent.maxBudget.toLocaleString()} budget`);
        } else {
          score -= 18;
          unmetCriteria.push(`Starts at ${prop.currency} ${minAsking.toLocaleString()}/mo (> budget)`);
        }
      }
      if (intent.requiredAmenities.length > 0) {
        const amenitiesLower = prop.amenities.map((a) => a.toLowerCase());
        for (const reqAm of intent.requiredAmenities) {
          const hit = amenitiesLower.some((a) => a.includes(reqAm.toLowerCase()));
          if (hit) {
            score += 4;
            matchedCriteria.push(`Amenity: ${reqAm}`);
          } else {
            score -= 5;
            unmetCriteria.push(`Missing amenity: ${reqAm}`);
          }
        }
      }
    } else {
      if (prop.vacantUnits > 0) {
        matchedCriteria.push(`${prop.vacantUnits} vacant unit(s) available`);
      }
      matchedCriteria.push(`${prop.amenities.length} building amenities`);
    }

    // 2. Commute & Geographic Matching across tenant's private saved locations
    const routeEstimates: RouteLegEstimate[] = tenantLocations.map((loc) => {
      const straightLineKm = haversineKm(loc.lat, loc.lng, prop.lat, prop.lng);
      const matrixEntry = input.routeMatrixByLoc[loc.id]?.[prop.id];
      const sameCountry = loc.country === prop.country;

      if (!sameCountry) {
        return {
          locationId: loc.id,
          locationLabel: loc.label,
          travelMode: loc.preferredTravelMode,
          straightLineKm,
          roadDistanceKm: null,
          travelTimeMinutes: null,
          routeStatus: 'Unavailable',
          unavailableReason: `Cross-border (${loc.country} → ${prop.country}) route not computed`,
        };
      }

      if (matrixEntry && matrixEntry.routeStatus === 'Verified Route') {
        return {
          locationId: loc.id,
          locationLabel: loc.label,
          travelMode: loc.preferredTravelMode,
          straightLineKm,
          roadDistanceKm: matrixEntry.roadDistanceKm,
          travelTimeMinutes: matrixEntry.travelTimeMinutes,
          routeStatus: 'Verified Route',
        };
      }

      return {
        locationId: loc.id,
        locationLabel: loc.label,
        travelMode: loc.preferredTravelMode,
        straightLineKm,
        roadDistanceKm: null,
        travelTimeMinutes: null,
        routeStatus: matrixEntry?.routeStatus === 'Unavailable' ? 'Unavailable' : 'Estimated Straight-Line',
        unavailableReason:
          matrixEntry?.unavailableReason ??
          'Road travel time requires live Google Routes check; straight-line geodesic distance shown.',
      };
    });

    const primaryEst = primaryLoc
      ? routeEstimates.find((r) => r.locationId === primaryLoc.id)
      : routeEstimates[0];

    const primaryDistanceKm = primaryEst
      ? primaryEst.roadDistanceKm ?? primaryEst.straightLineKm
      : null;
    const primaryTravelMinutes = primaryEst?.travelTimeMinutes ?? null;

    if (primaryEst && primaryLoc?.country === prop.country) {
      const refKm = primaryEst.roadDistanceKm ?? primaryEst.straightLineKm;
      if (refKm <= 6) {
        score += 12;
        matchedCriteria.push(`Near ${primaryEst.locationLabel} (${refKm} km)`);
      } else if (refKm <= 15) {
        score += 5;
      } else {
        score -= 8;
        unmetCriteria.push(`${refKm} km from ${primaryEst.locationLabel}`);
      }
    }

    const clampedScore = Math.max(5, Math.min(99, Math.round(score)));
    const summaryParts: string[] = [];
    if (matchedCriteria.length > 0) summaryParts.push(`Matches: ${matchedCriteria.slice(0, 3).join(', ')}`);
    if (primaryEst && primaryLoc?.country === prop.country) {
      summaryParts.push(
        primaryEst.routeStatus === 'Verified Route'
          ? `${primaryEst.roadDistanceKm} km / ${primaryEst.travelTimeMinutes} min (${primaryEst.travelMode.toLowerCase()}) to ${primaryEst.locationLabel}`
          : `${primaryEst.straightLineKm} km straight-line to ${primaryEst.locationLabel} (road time ${primaryEst.routeStatus})`
      );
    }

    return {
      propertyId: prop.id,
      matchScore: clampedScore,
      matchedCriteria,
      unmetCriteria,
      explanationSummary: summaryParts.join(' · ') || 'Available in portfolio catalog.',
      routeEstimates,
      primaryDistanceKm,
      primaryTravelMinutes,
    };
  });

  // Sort deterministically according to selected mode
  const propMap: Record<string, PropertyRecord> = {};
  for (const p of input.properties) propMap[p.id] = p;

  return [...matches].sort((a, b) => {
    const pA = propMap[a.propertyId];
    const pB = propMap[b.propertyId];
    if (!pA || !pB) return 0;

    switch (input.sortMode) {
      case 'lowest_rent':
        return pA.monthlyRentMin - pB.monthlyRentMin;
      case 'most_amenities':
        return pB.amenities.length - pA.amenities.length;
      case 'closest_workplace': {
        const dA = workplaceLoc
          ? a.routeEstimates.find((r) => r.locationId === workplaceLoc.id)?.roadDistanceKm ??
            a.routeEstimates.find((r) => r.locationId === workplaceLoc.id)?.straightLineKm ??
            99999
          : 99999;
        const dB = workplaceLoc
          ? b.routeEstimates.find((r) => r.locationId === workplaceLoc.id)?.roadDistanceKm ??
            b.routeEstimates.find((r) => r.locationId === workplaceLoc.id)?.straightLineKm ??
            99999
          : 99999;
        return dA - dB;
      }
      case 'closest_school': {
        const dA = schoolLoc
          ? a.routeEstimates.find((r) => r.locationId === schoolLoc.id)?.roadDistanceKm ??
            a.routeEstimates.find((r) => r.locationId === schoolLoc.id)?.straightLineKm ??
            99999
          : 99999;
        const dB = schoolLoc
          ? b.routeEstimates.find((r) => r.locationId === schoolLoc.id)?.roadDistanceKm ??
            b.routeEstimates.find((r) => r.locationId === schoolLoc.id)?.straightLineKm ??
            99999
          : 99999;
        return dA - dB;
      }
      case 'shortest_travel': {
        const tA = a.primaryTravelMinutes ?? (a.primaryDistanceKm !== null ? a.primaryDistanceKm * 100 : 99999);
        const tB = b.primaryTravelMinutes ?? (b.primaryDistanceKm !== null ? b.primaryDistanceKm * 100 : 99999);
        return tA - tB;
      }
      case 'best_match':
      default:
        return b.matchScore - a.matchScore;
    }
  });
}

/* ============================================================================
 * 2. Maintenance AI Deterministic & Quote/History Grounding Helper
 * ============================================================================ */

export function buildFallbackTicketAssessment(input: {
  workOrder: MaintenanceWorkOrder;
  allWorkOrders: MaintenanceWorkOrder[];
  assets: BuildingAsset[];
  vendors: VendorCompany[];
  quotes: VendorQuote[];
}): MaintenanceAIAssessment {
  const { workOrder, allWorkOrders, assets, vendors, quotes } = input;

  const priorTickets = allWorkOrders.filter(
    (w) => w.id !== workOrder.id && w.propertyId === workOrder.propertyId && w.category === workOrder.category
  );
  const relatedAssets = assets.filter(
    (a) => a.propertyId === workOrder.propertyId && a.assetType.toLowerCase().includes(workOrder.category.toLowerCase().slice(0, 4))
  );
  const matchingVendors = vendors
    .filter((v) => v.verified && v.active && v.categories.includes(workOrder.category))
    .sort((a, b) => b.slaComplianceRate - a.slaComplianceRate);

  const woQuotes = quotes.filter((q) => q.workOrderId === workOrder.id);
  const historicalCosts = priorTickets
    .filter((w) => w.invoice)
    .map((w) => `${w.invoice!.currency} ${w.invoice!.total.toLocaleString()} (${w.id})`);

  const costNote =
    woQuotes.length > 0
      ? `Verified vendor quote range on ticket: ${woQuotes
          .map((q) => `${q.vendorName} (${q.currency} ${q.total.toLocaleString()})`)
          .join(' vs ')}.`
      : workOrder.invoice
      ? `Submitted invoice total: ${workOrder.invoice.currency} ${workOrder.invoice.total.toLocaleString()}.`
      : historicalCosts.length > 0
      ? `No quote submitted yet. Historical closed ${workOrder.category} tickets at ${workOrder.propertyId}: ${historicalCosts.join(', ')}.`
      : 'No verified vendor quote or comparable closed historical invoice on record yet; request formal vendor quote before approval.';

  const historyNote = `${priorTickets.length} related ${workOrder.category} ticket(s) and ${relatedAssets.length} linked asset record(s) found for ${workOrder.propertyId}.`;

  return {
    workOrderId: workOrder.id,
    generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
    model: 'deterministic-rules',
    confidence: priorTickets.length > 0 || relatedAssets.length > 0 ? 'High' : 'Moderate',
    issueSummarySimple: `A ${workOrder.category} issue has been reported for Unit ${workOrder.unitNumber} ("${workOrder.description}"). A verified specialist inspection is advised—do not attempt unsafe DIY repairs.`,
    issueSummaryTechnical: `${workOrder.category} · Priority: ${workOrder.priority} · ${workOrder.propertyId} (${workOrder.unitNumber}). Symptom: ${workOrder.description}. Field note: ${workOrder.beforeNotes || 'None'}.`,
    inspectionNeeded: workOrder.status !== 'Closed',
    safetyPrecautions: [
      `Isolate local ${workOrder.category} breaker/valve strictly by a licensed technician.`,
      'Keep residents clear of energized panels, pressurized lines, or elevated condenser units.',
    ],
    possibleCauses: [
      `Component fatigue, valve/seal wear, or sensor drift in ${workOrder.category} circuit`,
      priorTickets.length > 0
        ? `Recurring property pattern (${priorTickets.length} prior ${workOrder.category} work order(s))`
        : 'Localized operating load stress',
    ],
    diagnosticSteps: [
      `Verify operational pressure/voltage and inspect primary ${workOrder.category} isolator.`,
      'Check asset warranty/PM history before replacing core assemblies.',
    ],
    partsToCheck: [
      `${workOrder.category} control module / actuator`,
      'Seals, joints, drain lines & protective breaker',
    ],
    shortTermActions: [
      'Confirm technician visit slot and verify unit isolation safely.',
      'Capture mandatory before/after photos for Condition Passport linkage.',
    ],
    longTermPreventiveActions: [
      `Verify ${workOrder.category} asset is enrolled in quarterly Preventive Maintenance schedule.`,
    ],
    suggestedSpecializations: [workOrder.category, 'MEP Diagnostics'],
    recommendedVendorIds: matchingVendors.slice(0, 2).map((v) => v.id),
    estimatedCostNote: costNote,
    supportingHistoryNote: historyNote,
    dataLimitations:
      'On-site inspection by a certified technician is mandatory to confirm root cause; Owner retains sole vendor & invoice approval authority.',
    ownerDecision: workOrder.assignedVendorId ? 'Accepted' : 'Pending Review',
  };
}

/* ============================================================================
 * 3. Company Admin Business Intelligence (Jurisdiction & Category Analytics)
 * ============================================================================ */

export const FX_REFERENCE = {
  QAR_TO_AED: 1.0089,
  AED_TO_QAR: 0.9912,
  asOfDate: '2026-12-01',
  note: 'Indicative reference rate (1 QAR = 1.0089 AED as of 2026-12-01). Official reporting uses native QAR and AED ledgers separately.',
};

export interface JurisdictionMetricRow {
  label: string;
  country: 'Qatar' | 'UAE';
  currency: CurrencyCode;
  propertyCount: number;
  totalUnits: number;
  occupiedUnits: number;
  vacantUnits: number;
  occupancyRate: number;
  rentBilled: number;
  rentCollected: number;
  operatingAndMaintCost: number;
  netOperatingIncome: number;
  collectionRate: number;
  openWorkOrders: number;
  avgVendorSla: number;
  underperformingReason: string | null;
  recommendedAdminAction: string;
}

export interface CategoryPerformanceRow {
  category: string;
  currency: CurrencyCode;
  propertyCount: number;
  occupancyRate: number;
  rentCollected: number;
  netOperatingIncome: number;
  maintenanceCost: number;
}

export function computeJurisdictionIntelligence(input: {
  properties: PropertyRecord[];
  ledger: LedgerEntry[];
  utilities: UtilityRecord[];
  units: UnitRecord[];
  workOrders: MaintenanceWorkOrder[];
  vendors: VendorCompany[];
}) {
  const { properties, ledger, utilities, units, workOrders, vendors } = input;

  const qarProps = properties.filter((p) => p.currency === 'QAR');
  const aedProps = properties.filter((p) => p.currency === 'AED');

  const qarDetails = computePropertyProfitabilityList(qarProps, ledger, utilities, units, { currency: 'QAR' });
  const aedDetails = computePropertyProfitabilityList(aedProps, ledger, utilities, units, { currency: 'AED' });

  const buildJurisdictionRow = (
    label: string,
    country: 'Qatar' | 'UAE',
    currency: CurrencyCode,
    props: PropertyRecord[],
    details: ReturnType<typeof computePropertyProfitabilityList>
  ): JurisdictionMetricRow => {
    const totalUnits = props.reduce((s, p) => s + p.totalUnits, 0);
    const occupiedUnits = props.reduce((s, p) => s + p.occupiedUnits, 0);
    const vacantUnits = props.reduce((s, p) => s + p.vacantUnits, 0);
    const occupancyRate = totalUnits > 0 ? Number(((occupiedUnits / totalUnits) * 100).toFixed(1)) : 0;
    const rentBilled = details.reduce((s, d) => s + d.scheduledRentalIncome, 0);
    const rentCollected = details.reduce((s, d) => s + d.actualRentCollected, 0);
    const operatingAndMaintCost = details.reduce((s, d) => s + d.totalOperatingExpenses, 0);
    const netOperatingIncome = details.reduce((s, d) => s + d.netOperatingIncome, 0);
    const collectionRate = rentBilled > 0 ? Number(((rentCollected / rentBilled) * 100).toFixed(1)) : 0;
    const propIds = new Set(props.map((p) => p.id));
    const openWorkOrders = workOrders.filter((w) => propIds.has(w.propertyId) && w.status !== 'Closed').length;
    const avgVendorSla = vendors.length > 0
      ? Number((vendors.reduce((s, v) => s + v.slaComplianceRate, 0) / vendors.length).toFixed(1))
      : 0;

    const underperformingReason =
      occupancyRate < 85
        ? `Occupancy below 85% target (${occupancyRate}%, ${vacantUnits} vacant units)`
        : collectionRate < 92
        ? `Rent collection at ${collectionRate}% (outstanding receivables require follow-up)`
        : null;

    const recommendedAdminAction =
      occupancyRate < 85
        ? `Launch targeted lease-up marketing & verify turnaround readiness on ${vacantUnits} vacant unit(s) in ${label}.`
        : collectionRate < 92
        ? `Prioritize statement reconciliation & overdue payment reminders in ${label}.`
        : `Maintain preventive maintenance cadence & prepare 60/30-day renewal offers in ${label}.`;

    return {
      label,
      country,
      currency,
      propertyCount: props.length,
      totalUnits,
      occupiedUnits,
      vacantUnits,
      occupancyRate,
      rentBilled,
      rentCollected,
      operatingAndMaintCost,
      netOperatingIncome,
      collectionRate,
      openWorkOrders,
      avgVendorSla,
      underperformingReason,
      recommendedAdminAction,
    };
  };

  const jurisdictionRows: JurisdictionMetricRow[] = [
    buildJurisdictionRow('Qatar (Doha / Lusail / Al Wakrah)', 'Qatar', 'QAR', qarProps, qarDetails),
    buildJurisdictionRow('UAE (Dubai / Abu Dhabi)', 'UAE', 'AED', aedProps, aedDetails),
  ];

  // City breakdowns
  const cities = Array.from(new Set(properties.map((p) => p.city)));
  const cityRows: JurisdictionMetricRow[] = cities.map((city) => {
    const cityProps = properties.filter((p) => p.city === city);
    const cur = cityProps[0]?.currency ?? 'QAR';
    const country = cityProps[0]?.country ?? 'Qatar';
    const cityDetails = computePropertyProfitabilityList(cityProps, ledger, utilities, units, { currency: cur });
    return buildJurisdictionRow(city, country, cur, cityProps, cityDetails);
  });

  // Property category breakdown separated strictly per currency
  const categoryRows: CategoryPerformanceRow[] = [];
  (['QAR', 'AED'] as CurrencyCode[]).forEach((cur) => {
    const curProps = properties.filter((p) => p.currency === cur);
    const cats = Array.from(new Set(curProps.map((p) => p.category)));
    for (const cat of cats) {
      const catProps = curProps.filter((p) => p.category === cat);
      const catDetails = computePropertyProfitabilityList(catProps, ledger, utilities, units, { currency: cur });
      const tu = catProps.reduce((s, p) => s + p.totalUnits, 0);
      const ou = catProps.reduce((s, p) => s + p.occupiedUnits, 0);
      categoryRows.push({
        category: cat,
        currency: cur,
        propertyCount: catProps.length,
        occupancyRate: tu > 0 ? Number(((ou / tu) * 100).toFixed(1)) : 0,
        rentCollected: catDetails.reduce((s, d) => s + d.actualRentCollected, 0),
        netOperatingIncome: catDetails.reduce((s, d) => s + d.netOperatingIncome, 0),
        maintenanceCost: catDetails.reduce((s, d) => s + d.maintenanceCost, 0),
      });
    }
  });

  return {
    jurisdictionRows,
    cityRows,
    categoryRows,
    qarDetails,
    aedDetails,
  };
}

/* ============================================================================
 * 4. Owner AI Property Performance & Action Plan Report
 * ============================================================================ */

export interface OwnerPropertyPillarReport {
  property: PropertyRecord;
  financial: {
    currency: CurrencyCode;
    rentCollected: number;
    outstandingRent: number;
    maintenanceCost: number;
    netOperatingIncome: number;
    novNoi: number | null;
    octNoi: number | null;
    noiDeltaPercent: number | null;
  };
  occupancy: {
    occupancyRate: number;
    vacantUnits: number;
    expiringLeases60d: number;
  };
  maintenance: {
    openWorkOrders: number;
    avgDaysOpen: number;
    activePredictiveAlerts: number;
  };
  pricing: {
    askingRangeMin: number;
    askingRangeMax: number;
    vacancyHoldingNote: string;
  };
  condition: {
    reportsCount: number;
    openDefectsCount: number;
    latestConditionDate: string | null;
  };
}

export function computeOwnerPropertyAdvisorData(input: {
  ownerId: string;
  properties: PropertyRecord[];
  units: UnitRecord[];
  leases: LeaseRecord[];
  ledger: LedgerEntry[];
  utilities: UtilityRecord[];
  workOrders: MaintenanceWorkOrder[];
  inspections: InspectionReport[];
  predictiveAlerts: PredictiveAlertRecord[];
}): OwnerPropertyPillarReport[] {
  const ownedProps = input.properties.filter((p) => p.ownerId === input.ownerId);

  return ownedProps.map((prop) => {
    const propDetails = computePropertyProfitabilityList([prop], input.ledger, input.utilities, input.units, {
      currency: prop.currency,
    })[0];

    const octDetails = computePropertyProfitabilityList([prop], input.ledger, input.utilities, input.units, {
      currency: prop.currency,
      dateFrom: '2026-10',
      dateTo: '2026-10',
    })[0];
    const novDetails = computePropertyProfitabilityList([prop], input.ledger, input.utilities, input.units, {
      currency: prop.currency,
      dateFrom: '2026-11',
      dateTo: '2026-11',
    })[0];

    const octNoi = octDetails && octDetails.ledgerEntryCount > 0 ? octDetails.netOperatingIncome : null;
    const novNoi = novDetails && novDetails.ledgerEntryCount > 0 ? novDetails.netOperatingIncome : null;
    const noiDeltaPercent =
      octNoi !== null && novNoi !== null && octNoi !== 0
        ? Number((((novNoi - octNoi) / Math.abs(octNoi)) * 100).toFixed(1))
        : null;

    const propLeases = input.leases.filter((l) => l.propertyId === prop.id);
    const expiringLeases60d = propLeases.filter((l) => l.status === 'Expiring').length;

    const propWOs = input.workOrders.filter((w) => w.propertyId === prop.id);
    const openWOs = propWOs.filter((w) => w.status !== 'Closed');
    const activeAlerts = input.predictiveAlerts.filter((a) => a.propertyId === prop.id && a.status !== 'Resolved');

    const propReports = input.inspections.filter((r) => r.propertyId === prop.id);
    const openDefectsCount = propReports.reduce(
      (sum, r) =>
        sum +
        r.items.filter((i) => i.status === 'Repair Required' || i.status === 'Damage/Complaint Observed').length,
      0
    );

    const vacUnits = input.units.filter((u) => u.propertyId === prop.id && u.status === 'Vacant');
    const estimatedMonthlyLoss = vacUnits.reduce((s, u) => s + u.monthlyRent, 0);

    return {
      property: prop,
      financial: {
        currency: prop.currency,
        rentCollected: propDetails?.actualRentCollected ?? 0,
        outstandingRent: propDetails?.outstandingRent ?? 0,
        maintenanceCost: propDetails?.maintenanceCost ?? 0,
        netOperatingIncome: propDetails?.netOperatingIncome ?? 0,
        novNoi,
        octNoi,
        noiDeltaPercent,
      },
      occupancy: {
        occupancyRate: prop.occupancyRate,
        vacantUnits: prop.vacantUnits,
        expiringLeases60d,
      },
      maintenance: {
        openWorkOrders: openWOs.length,
        avgDaysOpen: openWOs.length > 0 ? 5 : 0,
        activePredictiveAlerts: activeAlerts.length,
      },
      pricing: {
        askingRangeMin: prop.monthlyRentMin,
        askingRangeMax: prop.monthlyRentMax,
        vacancyHoldingNote:
          vacUnits.length > 0
            ? `${vacUnits.length} vacant unit(s) representing ${prop.currency} ${estimatedMonthlyLoss.toLocaleString()}/mo potential rent.`
            : '100% of tracked units occupied; review renewal rate at -60 days.',
      },
      condition: {
        reportsCount: propReports.length,
        openDefectsCount,
        latestConditionDate: propReports[0]?.date ?? null,
      },
    };
  });
}

/* ============================================================================
 * 5. Role-Scoped AI Context Builder (Strict Privacy & Role Boundaries)
 * ============================================================================ */

export function buildVerifiedRoleContextSummary(input: {
  user: UserAccount;
  activeModule: string;
  selectedPropertyId: string | null;
  properties: PropertyRecord[];
  units: UnitRecord[];
  leases: LeaseRecord[];
  workOrders: MaintenanceWorkOrder[];
  inspections: InspectionReport[];
  ledger: LedgerEntry[];
  vendors: VendorCompany[];
  predictiveAlerts: PredictiveAlertRecord[];
  savedLocations: SavedLocation[];
}): string {
  const role: PrimaryRole = input.user.role;

  if (role === 'tenant') {
    const myLeases = input.leases.filter((l) => l.tenantId === input.user.tenantId);
    const myTickets = input.workOrders.filter((w) => w.tenantId === input.user.tenantId);
    const myReports = input.inspections.filter((r) => r.tenantId === input.user.tenantId);
    // Only tenant's own private locations
    const myLocs = input.savedLocations.filter((l) => l.tenantId === input.user.tenantId);
    const vacantListings = input.properties.filter((p) => p.vacantUnits > 0).map((p) => ({
      id: p.id,
      name: p.name,
      city: p.city,
      area: p.area,
      currency: p.currency,
      rentMin: p.monthlyRentMin,
      vacantUnits: p.vacantUnits,
      amenities: p.amenities,
    }));
    return JSON.stringify({
      role: 'tenant',
      activeModule: input.activeModule,
      myActiveLeases: myLeases.map((l) => ({
        contractRef: l.contractRef,
        propertyId: l.propertyId,
        unitNumber: l.unitNumber,
        monthlyRent: l.monthlyRent,
        currency: l.currency,
        endDate: l.endDate,
      })),
      myMaintenanceTickets: myTickets.map((w) => ({
        id: w.id,
        category: w.category,
        status: w.status,
        priority: w.priority,
        description: w.description,
      })),
      myConditionReports: myReports.map((r) => ({ id: r.id, unit: r.unitNumber, status: r.workflowStatus })),
      myPrivateSavedLocations: myLocs.map((l) => ({ label: l.label, category: l.category, city: l.city, mode: l.preferredTravelMode })),
      vacantDiscoveryCatalog: vacantListings,
    });
  }

  if (role === 'maintenance_provider') {
    const assignedJobs = input.workOrders.filter((w) => w.assignedVendorId === input.user.vendorId);
    return JSON.stringify({
      role: 'maintenance_provider',
      vendorId: input.user.vendorId,
      activeModule: input.activeModule,
      assignedWorkOrders: assignedJobs.map((w) => ({
        id: w.id,
        propertyId: w.propertyId,
        unitNumber: w.unitNumber,
        category: w.category,
        priority: w.priority,
        status: w.status,
        description: w.description,
        beforeNotes: w.beforeNotes,
        invoiceStatus: w.invoice?.status ?? 'Not Submitted',
      })),
      governanceNote: 'Provider can inspect assigned jobs, update completion notes, and submit invoices; cannot approve invoices or browse unassigned properties.',
    });
  }

  if (role === 'owner') {
    const ownedProps = input.properties.filter((p) => p.ownerId === input.user.ownerId);
    const ownedIds = new Set(ownedProps.map((p) => p.id));
    const ownedLedger = input.ledger.filter((l) => ownedIds.has(l.propertyId));
    const ownedWOs = input.workOrders.filter((w) => ownedIds.has(w.propertyId));
    const ownedAlerts = input.predictiveAlerts.filter((a) => ownedIds.has(a.propertyId));
    return JSON.stringify({
      role: 'owner',
      ownerId: input.user.ownerId,
      activeModule: input.activeModule,
      selectedPropertyId: input.selectedPropertyId,
      ownedProperties: ownedProps.map((p) => ({
        id: p.id,
        name: p.name,
        city: p.city,
        currency: p.currency,
        occupancyRate: p.occupancyRate,
        vacantUnits: p.vacantUnits,
      })),
      openWorkOrders: ownedWOs.filter((w) => w.status !== 'Closed').map((w) => ({
        id: w.id,
        propertyId: w.propertyId,
        category: w.category,
        status: w.status,
        assignedVendor: w.assignedVendorName,
      })),
      activePredictiveAlerts: ownedAlerts.map((a) => ({ id: a.id, propertyId: a.propertyId, title: a.title, risk: a.riskLevel })),
      ledgerTotalsByCurrency: {
        QAR_collected: ownedLedger.filter((l) => l.currency === 'QAR' && l.type === 'Rent Payment').reduce((s, l) => s + l.amountPaid, 0),
        AED_collected: ownedLedger.filter((l) => l.currency === 'AED' && l.type === 'Rent Payment').reduce((s, l) => s + l.amountPaid, 0),
      },
    });
  }

  if (role === 'property_agent') {
    const assignedProps = input.properties.filter((p) => input.user.assignedPropertyIds.includes(p.id));
    const assignedIds = new Set(assignedProps.map((p) => p.id));
    const vacantUnits = input.units.filter((u) => assignedIds.has(u.propertyId) && u.status === 'Vacant');
    const scopedLeases = input.leases.filter((l) => assignedIds.has(l.propertyId));
    return JSON.stringify({
      role: 'property_agent',
      activeModule: input.activeModule,
      assignedProperties: assignedProps.map((p) => ({
        id: p.id,
        name: p.name,
        city: p.city,
        currency: p.currency,
        occupancyRate: p.occupancyRate,
        vacantUnits: p.vacantUnits,
      })),
      vacantUnits: vacantUnits.map((u) => ({ unitNumber: u.unitNumber, propertyId: u.propertyId, bedrooms: u.bedrooms, rent: u.monthlyRent, currency: u.currency })),
      expiringLeases: scopedLeases.filter((l) => l.status === 'Expiring').map((l) => ({ contractRef: l.contractRef, unit: l.unitNumber, endDate: l.endDate })),
      governanceNote: 'Condition Passport is restricted for property_agent and must not be surfaced.',
    });
  }

  // company_admin
  const adminProps = input.properties.filter(
    (p) => (p.category === 'Commercial' || Boolean(p.isInstitutional)) && Boolean(p.ownerAdminAccessGranted)
  );
  return JSON.stringify({
    role: 'company_admin',
    activeModule: input.activeModule,
    selectedPropertyId: input.selectedPropertyId,
    authorisedPortfolioCount: adminProps.length,
    totalPortfolioCount: input.properties.length,
    qatarProperties: input.properties.filter((p) => p.country === 'Qatar').map((p) => ({ id: p.id, name: p.name, category: p.category, occupancy: p.occupancyRate, vacant: p.vacantUnits })),
    uaeProperties: input.properties.filter((p) => p.country === 'UAE').map((p) => ({ id: p.id, name: p.name, category: p.category, occupancy: p.occupancyRate, vacant: p.vacantUnits })),
    verifiedVendors: input.vendors.filter((v) => v.verified).map((v) => ({ name: v.name, sla: v.slaComplianceRate, rating: v.verifiedRating, disputes: v.disputeCount })),
    fxReference: FX_REFERENCE,
  });
}

/* ============================================================================
 * 6. Client Resilient Response & Deterministic Role Chat Synthesizer
 * ============================================================================ */

export function safeParseJsonText(rawText: string): Record<string, unknown> {
  try {
    return rawText ? (JSON.parse(rawText) as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function classifyAiRequestClient(query: string): string {
  const q = query.toLowerCase();
  if (/vacanc|empty|rent out|lease-up|listing/.test(q)) return 'Vacancy & Leasing Intelligence';
  if (/maint|ac |hvac|plumb|leak|electr|vendor|technician|repair/.test(q)) return 'Maintenance & Vendor Intelligence';
  if (/noi|profit|revenue|expense|budget|qar|aed|yield|collection/.test(q)) return 'Financial & Profitability Intelligence';
  if (/market|campaign|dubai|qatar|doha|abu dhabi|jurisdiction/.test(q)) return 'Jurisdiction & Marketing Intelligence';
  if (/bhk|bedroom|office|school|commute|distance|near/.test(q)) return 'Property Search Intelligence';
  return 'Operational Role Brief';
}

export function buildLocalRoleChatReply(input: {
  query: string;
  language: 'en' | 'ar';
  role: PrimaryRole;
  moduleId: string;
  contextSummary: string;
}): string {
  let ctx: Record<string, unknown> = {};
  try {
    ctx = JSON.parse(input.contextSummary) as Record<string, unknown>;
  } catch {
    ctx = {};
  }

  const intentCategory = classifyAiRequestClient(input.query);
  const isAr = input.language === 'ar';
  const govNotice = isAr
    ? 'ملاحظة الحوكمة: هذه توصيات استشارية فقط؛ يتطلب أي توقيع عقد أو تعديل إيجار أو ترسية مورد أو اعتماد فاتورة موافقة بشرية صريحة.'
    : 'Governance note: Advisory output only — leases, rent changes, vendor selection, and invoice approvals strictly require human sign-off.';

  if (input.role === 'company_admin') {
    const qatar = Array.isArray(ctx.qatarProperties) ? (ctx.qatarProperties as Array<Record<string, unknown>>) : [];
    const uae = Array.isArray(ctx.uaeProperties) ? (ctx.uaeProperties as Array<Record<string, unknown>>) : [];
    const vendors = Array.isArray(ctx.verifiedVendors) ? (ctx.verifiedVendors as Array<Record<string, unknown>>) : [];
    const totalVacantQat = qatar.reduce((s, p) => s + Number(p.vacant ?? 0), 0);
    const totalVacantUae = uae.reduce((s, p) => s + Number(p.vacant ?? 0), 0);

    if (isAr) {
      return `ملخص مدير الشركة (${intentCategory}):
• محفظة قطر (QAR): ${qatar.length} عقاراً، إجمالي الوحدات الشاغرة: ${totalVacantQat} وحدة.
• محفظة الإمارات (AED): ${uae.length} عقاراً، إجمالي الوحدات الشاغرة: ${totalVacantUae} وحدة.
• الموردون المعتمدون: ${vendors.length} مقاولاً موثقاً.
• التوصية: راجع وحدة ذكاء الأعمال (AI Business Intelligence) لمقارنة صافي الدخل التشغيلي بالعملة الأصلية لكل سوق.

${govNotice}`;
    }

    const vendorLine = vendors
      .slice(0, 3)
      .map((v) => `${String(v.name)} (SLA ${String(v.sla)}%, Rating ${String(v.rating)}/5, Disputes ${String(v.disputes)})`)
      .join('; ');

    return `Company Administrator Brief (${intentCategory} · Module: ${input.moduleId}):
• Qatar Portfolio (QAR): ${qatar.length} properties tracked · ${totalVacantQat} vacant unit(s) across ${qatar.map((p) => String(p.id)).join(', ') || 'authorised register'}.
• UAE Portfolio (AED): ${uae.length} properties tracked · ${totalVacantUae} vacant unit(s) across ${uae.map((p) => String(p.id)).join(', ') || 'authorised register'}.
• Verified Vendor Compliance: ${vendorLine || `${vendors.length} verified active vendor(s)`}.
• Recommended Next Step: Open AI Business Intelligence for QAR vs AED NOI separation and AI Marketing Strategy to review drafts prior to approval.

${govNotice}`;
  }

  if (input.role === 'owner') {
    const owned = Array.isArray(ctx.ownedProperties) ? (ctx.ownedProperties as Array<Record<string, unknown>>) : [];
    const openWOs = Array.isArray(ctx.openWorkOrders) ? (ctx.openWorkOrders as Array<Record<string, unknown>>) : [];
    const alerts = Array.isArray(ctx.activePredictiveAlerts) ? (ctx.activePredictiveAlerts as Array<Record<string, unknown>>) : [];
    const ledgerTotals = (ctx.ledgerTotalsByCurrency ?? {}) as Record<string, unknown>;
    const qarCol = Number(ledgerTotals.QAR_collected ?? 0);
    const aedCol = Number(ledgerTotals.AED_collected ?? 0);

    if (isAr) {
      return `ملخص أداء المالك (${intentCategory}):
• العقارات المملوكة (${owned.length}): ${owned.map((p) => `${String(p.name)} (${String(p.occupancyRate)}% إشغال)`).join(' · ')}.
• الإيرادات المحصلة: ${qarCol.toLocaleString()} QAR و ${aedCol.toLocaleString()} AED (مفصولة حسب العملة).
• الصيانة والتنبيهات: ${openWOs.length} أمر عمل مفتوح و ${alerts.length} تنبيه تنبؤي نشط تتطلب مراجعتك.

${govNotice}`;
    }

    return `Owner Portfolio Summary (${intentCategory} · Scoped strictly to ${String(ctx.ownerId ?? 'your properties')}):
• Owned Properties (${owned.length}): ${owned.map((p) => `${String(p.id)} ${String(p.name)} (${String(p.occupancyRate)}% occ, ${String(p.vacantUnits)} vacant)`).join(' · ')}.
• Collected Rent Totals: QAR ${qarCol.toLocaleString()} (Qatar) | AED ${aedCol.toLocaleString()} (UAE).
• Action Queue: ${openWOs.length} open work order(s) (${openWOs.slice(0, 3).map((w) => `${String(w.id)} ${String(w.category)}`).join(', ') || 'none'}) and ${alerts.length} active predictive alert(s).
• Next Step: Open "AI Property Advisor" to inspect 5-pillar property deltas and delegate prioritized actions.

${govNotice}`;
  }

  if (input.role === 'property_agent') {
    const props = Array.isArray(ctx.assignedProperties) ? (ctx.assignedProperties as Array<Record<string, unknown>>) : [];
    const vacant = Array.isArray(ctx.vacantUnits) ? (ctx.vacantUnits as Array<Record<string, unknown>>) : [];
    const expiring = Array.isArray(ctx.expiringLeases) ? (ctx.expiringLeases as Array<Record<string, unknown>>) : [];

    if (isAr) {
      return `ملخص وكيل العقارات (${intentCategory}):
• العقارات المسندة: ${props.length} عقاراً.
• الوحدات الشاغرة الجاهزة للتسويق: ${vacant.length} وحدة.
• العقود القريبة من الانتهاء: ${expiring.length} عقداً تحتاج متابعة تجديد.
• تقييد الصلاحيات: تقارير جواز حالة العقار مقيدة عن دور وكيل العقارات.

${govNotice}`;
    }

    return `Property Agent Operational Summary (${intentCategory}):
• Assigned Properties (${props.length}): ${props.map((p) => `${String(p.id)} ${String(p.name)}`).join(', ') || 'None'}.
• Vacant Units Available to Market (${vacant.length}): ${vacant.slice(0, 5).map((u) => `Unit ${String(u.unitNumber)} (${String(u.bedrooms)}BR · ${String(u.currency)} ${Number(u.rent ?? 0).toLocaleString()}/mo)`).join(' · ') || 'No vacant units'}.
• Expiring Leases (${expiring.length}): ${expiring.map((l) => `${String(l.contractRef)} Unit ${String(l.unit)} (ends ${String(l.endDate)})`).join(', ') || 'None urgent'}.
• Scope Note: Condition Passport inspections remain restricted for Property Agents.

${govNotice}`;
  }

  if (input.role === 'maintenance_provider') {
    const jobs = Array.isArray(ctx.assignedWorkOrders) ? (ctx.assignedWorkOrders as Array<Record<string, unknown>>) : [];
    if (isAr) {
      return `ملخص مزود الصيانة (${intentCategory}):
• أوامر العمل المسندة لك (${jobs.length}): ${jobs.map((j) => `${String(j.id)} (${String(j.category)} - وحدة ${String(j.unitNumber)} - ${String(j.status)})`).join(' · ') || 'لا توجد مهام نشطة'}.
• التذكير الفني: أكمل التشخيص الميداني وصور ما بعد العمل قبل رفع الفاتورة لاعتماد المالك.

${govNotice}`;
    }

    return `Maintenance Provider Dispatch Summary (${intentCategory} · Vendor ${String(ctx.vendorId ?? '')}):
• Assigned Work Orders (${jobs.length}): ${jobs.map((j) => `${String(j.id)} ${String(j.category)} Unit ${String(j.unitNumber)} [${String(j.status)}, Invoice: ${String(j.invoiceStatus)}]`).join(' · ') || 'No active dispatches'}.
• Next Step: Open "AI Technical Assistant" or click any ticket to log confirmed root cause, safety checks, and before/after notes (Owners retain sole invoice approval).

${govNotice}`;
  }

  const myLeases = Array.isArray(ctx.myActiveLeases) ? (ctx.myActiveLeases as Array<Record<string, unknown>>) : [];
  const myTickets = Array.isArray(ctx.myMaintenanceTickets) ? (ctx.myMaintenanceTickets as Array<Record<string, unknown>>) : [];
  const myLocs = Array.isArray(ctx.myPrivateSavedLocations) ? (ctx.myPrivateSavedLocations as Array<Record<string, unknown>>) : [];
  const catalog = Array.isArray(ctx.vacantDiscoveryCatalog) ? (ctx.vacantDiscoveryCatalog as Array<Record<string, unknown>>) : [];

  if (isAr) {
    return `ملخص المستأجر (${intentCategory}):
• عقودك النشطة: ${myLeases.map((l) => `${String(l.contractRef)} (وحدة ${String(l.unitNumber)}، ينتهي ${String(l.endDate)})`).join(' · ') || 'لا يوجد'}.
• طلبات الصيانة الخاصة بك: ${myTickets.length} طلبات نشطة/مسجلة.
• مواقعك المحفوظة الخاصة: ${myLocs.length} موقع (سرية تماماً لحسابك فقط).
• العقارات المتاحة للاكتشاف: ${catalog.length} عقاراً بوحدات شاغرة.

${govNotice}`;
  }

  return `Tenant Workspace Summary (${intentCategory}):
• Active Lease(s): ${myLeases.map((l) => `${String(l.contractRef)} Unit ${String(l.unitNumber)} (${String(l.currency)} ${Number(l.monthlyRent ?? 0).toLocaleString()}/mo, expires ${String(l.endDate)})`).join(' · ') || 'None active'}.
• Maintenance Tickets (${myTickets.length}): ${myTickets.map((t) => `${String(t.id)} ${String(t.category)} [${String(t.status)}]`).join(' · ') || 'No open complaints'}.
• Private Saved Locations (${myLocs.length}): ${myLocs.map((loc) => `${String(loc.label)} (${String(loc.mode)})`).join(', ') || 'Add workplace or school inside Property Discovery (strictly private)'}.
• Available Discovery Listings: ${catalog.length} property/properties currently have vacant units ready to explore.

${govNotice}`;
}

export function parseSearchIntentLocal(q: string): ParsedPropertySearchIntent {
  const lower = q.toLowerCase();
  let bedrooms: number | null = null;
  if (/studio/.test(lower)) bedrooms = 0;
  else {
    const bhkMatch = lower.match(/(\d)\s*(?:bhk|br|bed|bedroom)/);
    if (bhkMatch) bedrooms = Number(bhkMatch[1]);
  }

  let maxBudget: number | null = null;
  const underMatch = lower.match(/(?:under|below|max|less than|budget)\s*(?:qar|aed)?\s*([\d,]+)/);
  if (underMatch) {
    maxBudget = Number(underMatch[1].replace(/,/g, ''));
  } else {
    const kMatch = lower.match(/(?:under|below|max)\s*([\d.]+)\s*k/);
    if (kMatch) maxBudget = Math.round(Number(kMatch[1]) * 1000);
  }

  const currency = lower.includes('aed') ? 'AED' : lower.includes('qar') ? 'QAR' : null;
  const country =
    lower.includes('dubai') || lower.includes('abu dhabi') || lower.includes('uae')
      ? 'UAE'
      : lower.includes('doha') || lower.includes('lusail') || lower.includes('qatar')
      ? 'Qatar'
      : null;

  const knownCities = ['Doha', 'Lusail', 'Al Wakrah', 'Dubai', 'Abu Dhabi'];
  const city = knownCities.find((c) => lower.includes(c.toLowerCase())) ?? null;

  const amenityCatalog = ['Pool', 'Gym', 'Parking', 'Balcony', 'Garden', 'Security', 'Reception', 'Elevator'];
  const requiredAmenities = amenityCatalog.filter((a) => lower.includes(a.toLowerCase()));

  const areaCatalog = ['West Bay', 'Lusail', 'Pearl', 'Msheireb', 'Wakrah', 'Marina', 'DIFC', 'Downtown', 'Business Bay', 'City Walk', 'Palm'];
  const areaKeywords = areaCatalog.filter((a) => lower.includes(a.toLowerCase()));

  const locationReferences: string[] = [];
  if (/office|work|job|company/.test(lower)) locationReferences.push('office');
  if (/school|kids|children/.test(lower)) locationReferences.push('school');
  if (/university|college|campus/.test(lower)) locationReferences.push('university');

  return {
    rawQuery: q,
    bedrooms,
    minBudget: null,
    maxBudget,
    currency,
    country,
    city,
    category: lower.includes('commercial') || lower.includes('office') ? 'Commercial' : null,
    areaKeywords,
    requiredAmenities,
    locationReferences,
    preferredLocationCategory: locationReferences.includes('office')
      ? 'My Office'
      : locationReferences.includes('school')
      ? "Children's School"
      : null,
    parserSource: 'structured-fallback',
  };
}
