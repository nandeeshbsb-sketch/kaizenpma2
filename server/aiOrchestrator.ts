import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  AIAuditLogEntry,
  AIExplainabilityPayload,
  AIFeedbackEntry,
  PrimaryRole,
  TravelModeOption,
} from '../src/types/pma';

export const ALLOWED_ROLES = new Set<PrimaryRole>([
  'company_admin',
  'property_agent',
  'owner',
  'tenant',
  'maintenance_provider',
]);

export function getConfiguredAiModel(): string {
  return process.env.AI_MODEL_NAME?.trim() || 'gemini-4-hydrogen';
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getGoogleMapsServerKey(): string | null {
  const raw = (process.env.GOOGLE_MAPS_API_KEY || process.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (!raw || raw === 'MY_GOOGLE_MAPS_API_KEY') return null;
  return raw;
}

/* ============================================================================
 * 1. AI Audit & Feedback Service (Bounded Server Store)
 * ============================================================================ */
const auditLogs: AIAuditLogEntry[] = [];
const feedbackEntries: AIFeedbackEntry[] = [];

export function logAiAudit(entry: Omit<AIAuditLogEntry, 'id' | 'timestamp'>): AIAuditLogEntry {
  const record: AIAuditLogEntry = {
    ...entry,
    id: `AIAUD-${Date.now().toString().slice(-6)}-${Math.random().toString(36).slice(2, 5)}`,
    timestamp: new Date().toISOString(),
  };
  auditLogs.unshift(record);
  if (auditLogs.length > 300) auditLogs.pop();
  return record;
}

export function recordAiFeedback(entry: Omit<AIFeedbackEntry, 'id' | 'timestamp'>): AIFeedbackEntry {
  const record: AIFeedbackEntry = {
    ...entry,
    id: `AIFBK-${Date.now().toString().slice(-6)}`,
    timestamp: new Date().toISOString(),
  };
  feedbackEntries.unshift(record);
  if (feedbackEntries.length > 300) feedbackEntries.pop();
  logAiAudit({
    userId: entry.userId,
    role: entry.role,
    serviceName: 'AIFeedbackService',
    action: `Feedback submitted (${entry.rating})`,
    model: getConfiguredAiModel(),
    summary: `Module: ${entry.moduleId}${entry.targetId ? ` · Target: ${entry.targetId}` : ''}`,
  });
  return record;
}

export function getRecentAiAuditLogs(role: PrimaryRole, userId?: string): AIAuditLogEntry[] {
  if (role === 'company_admin') return auditLogs.slice(0, 60);
  return auditLogs.filter((l) => l.role === role && (!userId || l.userId === userId)).slice(0, 30);
}

/* ============================================================================
 * 2. AI Request Classifier & Role/Permission Validator
 * ============================================================================ */
export function validateRoleAndScope(
  roleInput: unknown,
  allowedRoles: PrimaryRole[]
): { ok: true; role: PrimaryRole } | { ok: false; error: string } {
  if (typeof roleInput !== 'string' || !ALLOWED_ROLES.has(roleInput as PrimaryRole)) {
    return { ok: false, error: 'Invalid or unauthenticated primary role supplied.' };
  }
  const role = roleInput as PrimaryRole;
  if (!allowedRoles.includes(role)) {
    return { ok: false, error: `Role "${role}" is not authorised for this AI intelligence service.` };
  }
  return { ok: true, role };
}

export function classifyAiRequest(query: string): string {
  const q = query.toLowerCase();
  if (/vacanc|empty|rent out|lease-up|listing/.test(q)) return 'Vacancy & Leasing Intelligence';
  if (/maint|ac |hvac|plumb|leak|electr|vendor|technician|repair/.test(q)) return 'Maintenance & Vendor Intelligence';
  if (/noi|profit|revenue|expense|budget|qar|aed|yield|collection/.test(q)) return 'Financial & Profitability Intelligence';
  if (/market|campaign|dubai|qatar|doha|abu dhabi|jurisdiction/.test(q)) return 'Jurisdiction & Marketing Intelligence';
  if (/bhk|bedroom|office|school|commute|distance|near/.test(q)) return 'Property Search Intelligence';
  return 'General Operational Guidance';
}

/* ============================================================================
 * 3. AI Response & Explainability Builder
 * ============================================================================ */
export function buildExplainabilityResponse(
  partial: Partial<AIExplainabilityPayload>
): AIExplainabilityPayload {
  return {
    what: partial.what ?? 'Operational intelligence synthesis based on permitted Kaizen records.',
    why: partial.why ?? 'Identifies actionable items to protect NOI, occupancy, and asset reliability.',
    supportingData: partial.supportingData ?? 'Verified Kaizen property, unit, lease, ledger, and maintenance registers.',
    period: partial.period ?? 'FY 2026 operational window',
    assumptions: partial.assumptions ?? 'Derived strictly from recorded ledger and register entries without external estimates.',
    limitations:
      partial.limitations ??
      'AI insights require human decision approval and do not substitute for legal or certified engineering review.',
    confidence: partial.confidence ?? 'Moderate',
    governanceNotice:
      partial.governanceNotice ??
      'Human approval required: AI cannot sign contracts, approve payments, change rent, or override owner vendor selection.',
  };
}

/* ============================================================================
 * 4. Property Search Intelligence Service (NL Intent Parser)
 * ============================================================================ */
export async function parsePropertySearchIntentServer(input: {
  rawQuery: string;
  userId: string;
  role: PrimaryRole;
}) {
  const q = input.rawQuery.trim().slice(0, 600);
  // Deterministic fallback extraction (works offline or if Gemini key unavailable)
  const fallback = extractSearchIntentDeterministic(q);

  const ai = createGeminiClient();
  if (!ai) {
    logAiAudit({
      userId: input.userId,
      role: input.role,
      serviceName: 'PropertySearchIntelligenceService',
      action: 'Parsed NL search using deterministic grammar parser',
      model: 'deterministic-parser',
      summary: q,
    });
    return fallback;
  }

  try {
    const model = getConfiguredAiModel();
    const response = await ai.models.generateContent({
      model,
      contents: `Parse this tenant real-estate search request in Qatar/UAE into structured JSON search filters.
User Query: "${q}"
Rules:
- Map 1BHK/1BR -> bedrooms: 1, 2BHK/2BR -> bedrooms: 2, 3BHK -> 3, 4BHK -> 4, Studio -> 0.
- Only extract explicit numbers for maxBudget/minBudget. Currency is QAR or AED if mentioned.
- Recognise amenities like Pool, Gym, Parking, Balcony, Garden, Security, Elevator, Reception, Furnished.
- Extract locationReferences such as "office", "workplace", "school", "university", or place names like "West Bay", "Lusail", "DIFC", "Dubai Marina", "The Pearl", "Msheireb".`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bedrooms: { type: Type.INTEGER, nullable: true },
            minBudget: { type: Type.NUMBER, nullable: true },
            maxBudget: { type: Type.NUMBER, nullable: true },
            currency: { type: Type.STRING, nullable: true },
            country: { type: Type.STRING, nullable: true },
            city: { type: Type.STRING, nullable: true },
            category: { type: Type.STRING, nullable: true },
            areaKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
            requiredAmenities: { type: Type.ARRAY, items: { type: Type.STRING } },
            locationReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
    logAiAudit({
      userId: input.userId,
      role: input.role,
      serviceName: 'PropertySearchIntelligenceService',
      action: 'Parsed NL search via Gemini',
      model,
      summary: q,
    });

    return {
      rawQuery: q,
      bedrooms: typeof parsed.bedrooms === 'number' ? parsed.bedrooms : fallback.bedrooms,
      minBudget: typeof parsed.minBudget === 'number' ? parsed.minBudget : fallback.minBudget,
      maxBudget: typeof parsed.maxBudget === 'number' ? parsed.maxBudget : fallback.maxBudget,
      currency:
        parsed.currency === 'QAR' || parsed.currency === 'AED' ? parsed.currency : fallback.currency,
      country:
        parsed.country === 'Qatar' || parsed.country === 'UAE' ? parsed.country : fallback.country,
      city: typeof parsed.city === 'string' && parsed.city ? parsed.city : fallback.city,
      category:
        parsed.category === 'Residential' ||
        parsed.category === 'Commercial' ||
        parsed.category === 'Mixed-Use'
          ? parsed.category
          : fallback.category,
      areaKeywords: Array.isArray(parsed.areaKeywords)
        ? (parsed.areaKeywords as string[]).filter(Boolean)
        : fallback.areaKeywords,
      requiredAmenities: Array.isArray(parsed.requiredAmenities)
        ? (parsed.requiredAmenities as string[]).filter(Boolean)
        : fallback.requiredAmenities,
      locationReferences: Array.isArray(parsed.locationReferences)
        ? (parsed.locationReferences as string[]).filter(Boolean)
        : fallback.locationReferences,
      preferredLocationCategory: fallback.preferredLocationCategory,
      parserSource: 'gemini-ai' as const,
    };
  } catch (err) {
    console.warn('Gemini NL search parse fallback used:', err instanceof Error ? err.message : err);
    return fallback;
  }
}

function extractSearchIntentDeterministic(q: string) {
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
    category: lower.includes('commercial') || lower.includes('office') ? ('Commercial' as const) : null,
    areaKeywords,
    requiredAmenities,
    locationReferences,
    preferredLocationCategory: locationReferences.includes('office')
      ? ('My Office' as const)
      : locationReferences.includes('school')
      ? ("Children's School" as const)
      : null,
    parserSource: 'structured-fallback' as const,
  };
}

/* ============================================================================
 * 5. Google Maps Platform Geocoding & Routes Proxy Services (Server-Side)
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

export async function geocodeAddressGoogle(address: string, regionCode?: string) {
  const apiKey = getGoogleMapsServerKey();
  if (!apiKey) {
    return {
      status: 'UNAVAILABLE' as const,
      reason: 'Google Maps API key not configured for server geocoding.',
      results: [],
    };
  }
  const encoded = encodeURIComponent(address.trim());
  const url = `https://geocode.googleapis.com/v4/geocode/address/${encoded}${
    regionCode ? `?regionCode=${encodeURIComponent(regionCode)}` : ''
  }`;

  const resp = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'results.placeId,results.location,results.formattedAddress,results.granularity',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    },
  });

  if (!resp.ok) {
    let errorStatus = '';
    try {
      const errJson = (await resp.json()) as { error?: { status?: string } };
      errorStatus = errJson.error?.status ?? '';
    } catch {
      errorStatus = '';
    }
    const quotaExceeded =
      resp.status === 429 ||
      errorStatus === 'RESOURCE_EXHAUSTED' ||
      errorStatus === 'OVER_QUERY_LIMIT';
    return {
      status: 'ERROR' as const,
      httpStatus: resp.status,
      quotaExceeded,
      reason: quotaExceeded
        ? 'Google Maps Platform Geocoding quota reached.'
        : `Geocoding API HTTP ${resp.status}`,
      results: [],
    };
  }

  const json = (await resp.json()) as {
    results?: Array<{
      placeId?: string;
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
      granularity?: string;
    }>;
  };
  return {
    status: 'OK' as const,
    results: (json.results ?? [])
      .filter((r) => r.location)
      .map((r) => ({
        placeId: r.placeId ?? '',
        formattedAddress: r.formattedAddress ?? address,
        lat: r.location!.latitude,
        lng: r.location!.longitude,
        granularity: r.granularity ?? 'APPROXIMATE',
      })),
  };
}

export async function computeRoutesMatrixGoogle(input: {
  origin: { lat: number; lng: number };
  destinations: Array<{ id: string; lat: number; lng: number }>;
  travelMode: TravelModeOption;
}) {
  const apiKey = getGoogleMapsServerKey();
  const dests = input.destinations.slice(0, 25);

  const straightLineMap = dests.map((d) => ({
    id: d.id,
    straightLineKm: haversineKm(input.origin.lat, input.origin.lng, d.lat, d.lng),
  }));

  if (!apiKey || dests.length === 0) {
    return {
      source: 'straight_line_only' as const,
      unavailableReason: apiKey
        ? 'No destinations provided'
        : 'Server Google Maps API key unavailable for live road routing; straight-line Haversine distance shown separately.',
      items: straightLineMap.map((s) => ({
        destinationId: s.id,
        straightLineKm: s.straightLineKm,
        roadDistanceKm: null as number | null,
        travelTimeMinutes: null as number | null,
        routeStatus: 'Unavailable' as const,
      })),
    };
  }

  try {
    const body = {
      origins: [
        {
          waypoint: {
            location: {
              latLng: { latitude: input.origin.lat, longitude: input.origin.lng },
            },
          },
        },
      ],
      destinations: dests.map((d) => ({
        waypoint: {
          location: {
            latLng: { latitude: d.lat, longitude: d.lng },
          },
        },
      })),
      travelMode: input.travelMode,
      ...(input.travelMode === 'DRIVE' ? { routingPreference: 'TRAFFIC_AWARE' } : {}),
    };

    const resp = await fetch('https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'originIndex,destinationIndex,duration,distanceMeters,status,condition',
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      let errorStatus = '';
      try {
        const errJson = (await resp.json()) as { error?: { status?: string } };
        errorStatus = errJson.error?.status ?? '';
      } catch {
        errorStatus = '';
      }
      const quotaExceeded =
        resp.status === 429 ||
        errorStatus === 'RESOURCE_EXHAUSTED' ||
        errorStatus === 'OVER_QUERY_LIMIT';
      return {
        source: 'routes_api_unavailable' as const,
        quotaExceeded,
        unavailableReason: quotaExceeded
          ? 'Google Maps Platform Routes API quota reached; displaying straight-line distance only.'
          : `Routes API returned status ${resp.status}; displaying straight-line distance only.`,
        items: straightLineMap.map((s) => ({
          destinationId: s.id,
          straightLineKm: s.straightLineKm,
          roadDistanceKm: null,
          travelTimeMinutes: null,
          routeStatus: 'Unavailable' as const,
        })),
      };
    }

    const matrixRows = (await resp.json()) as Array<{
      originIndex?: number;
      destinationIndex?: number;
      distanceMeters?: number;
      duration?: string;
      condition?: string;
    }>;

    const byDestIdx = new Map<number, { distanceMeters?: number; duration?: string; condition?: string }>();
    for (const row of matrixRows) {
      if (typeof row.destinationIndex === 'number') {
        byDestIdx.set(row.destinationIndex, row);
      }
    }

    const items = dests.map((d, idx) => {
      const slKm = straightLineMap[idx].straightLineKm;
      const row = byDestIdx.get(idx);
      if (!row || row.condition !== 'ROUTE_EXISTS' || typeof row.distanceMeters !== 'number') {
        return {
          destinationId: d.id,
          straightLineKm: slKm,
          roadDistanceKm: null,
          travelTimeMinutes: null,
          routeStatus: 'Unavailable' as const,
        };
      }
      const secs = row.duration ? Number(String(row.duration).replace('s', '')) : NaN;
      return {
        destinationId: d.id,
        straightLineKm: slKm,
        roadDistanceKm: Number((row.distanceMeters / 1000).toFixed(2)),
        travelTimeMinutes: Number.isFinite(secs) ? Math.max(1, Math.round(secs / 60)) : null,
        routeStatus: 'Verified Route' as const,
      };
    });

    return {
      source: 'google_routes_api' as const,
      unavailableReason: undefined,
      items,
    };
  } catch (err) {
    return {
      source: 'routes_api_error' as const,
      unavailableReason: err instanceof Error ? err.message : 'Network error contacting Routes API',
      items: straightLineMap.map((s) => ({
        destinationId: s.id,
        straightLineKm: s.straightLineKm,
        roadDistanceKm: null,
        travelTimeMinutes: null,
        routeStatus: 'Unavailable' as const,
      })),
    };
  }
}

/* ============================================================================
 * 6. Maintenance Diagnosis Assistance & Marketing Strategy Services (Gemini)
 * ============================================================================ */
export async function generateMaintenanceDiagnosisServer(input: {
  workOrder: {
    id: string;
    propertyId: string;
    unitNumber: string;
    category: string;
    priority: string;
    description: string;
    beforeNotes: string;
  };
  historyCount: number;
  vendorNames: string[];
  userId: string;
  role: PrimaryRole;
}) {
  const ai = createGeminiClient();
  const model = getConfiguredAiModel();

  const deterministicFallback = {
    source: 'deterministic' as const,
    model: 'deterministic-rules',
    possibleCauses: [
      `Primary component wear or calibration drift in ${input.workOrder.category} assembly`,
      input.historyCount > 0
        ? `Recurring pattern detected (${input.historyCount} prior work order(s) on this property/unit)`
        : 'Isolated wear or installation seal fatigue',
    ],
    safetyPrecautions: [
      `Ensure qualified licensed technician (${input.workOrder.category}) isolates local supply before inspection.`,
      'Residents must not attempt invasive disassembly of pressurized, electrical, or HVAC components.',
    ],
    diagnosticSteps: [
      'Inspect affected assembly on-site with calibrated gauges/multimeter.',
      'Cross-check asset register warranty status and prior intervention notes.',
    ],
    partsToCheck: ['Primary control valve / seal / connector', 'Upstream isolator & protective cover'],
    issueSummarySimple: `Reported ${input.workOrder.category} issue in Unit ${input.workOrder.unitNumber}: "${input.workOrder.description}". An on-site technician inspection is recommended.`,
    issueSummaryTechnical: `${input.workOrder.category} (${input.workOrder.priority}) fault reported at ${input.workOrder.propertyId} Unit ${input.workOrder.unitNumber}. Field note: ${input.workOrder.beforeNotes || 'None'}.`,
  };

  if (!ai) {
    return deterministicFallback;
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Provide structured diagnostic guidance for a property maintenance ticket.
Category: ${input.workOrder.category}
Priority: ${input.workOrder.priority}
Unit: ${input.workOrder.propertyId} / ${input.workOrder.unitNumber}
Issue Description: ${input.workOrder.description}
Before Notes: ${input.workOrder.beforeNotes}
Prior work orders on record: ${input.historyCount}
Available verified vendor trades: ${input.vendorNames.join(', ')}

Governance rules:
- Never instruct tenants to perform unsafe electrical/plumbing/HVAC DIY work.
- Separate possible causes from confirmed findings (only an on-site technician can confirm).
- Do not invent repair prices.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            issueSummarySimple: { type: Type.STRING },
            issueSummaryTechnical: { type: Type.STRING },
            possibleCauses: { type: Type.ARRAY, items: { type: Type.STRING } },
            safetyPrecautions: { type: Type.ARRAY, items: { type: Type.STRING } },
            diagnosticSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
            partsToCheck: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    logAiAudit({
      userId: input.userId,
      role: input.role,
      serviceName: 'MaintenanceDiagnosisAssistanceService',
      action: `Generated diagnostic summary for ${input.workOrder.id}`,
      model,
      summary: input.workOrder.category,
    });

    const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
    return {
      source: 'gemini-ai' as const,
      model,
      issueSummarySimple:
        typeof parsed.issueSummarySimple === 'string'
          ? parsed.issueSummarySimple
          : deterministicFallback.issueSummarySimple,
      issueSummaryTechnical:
        typeof parsed.issueSummaryTechnical === 'string'
          ? parsed.issueSummaryTechnical
          : deterministicFallback.issueSummaryTechnical,
      possibleCauses: Array.isArray(parsed.possibleCauses)
        ? (parsed.possibleCauses as string[])
        : deterministicFallback.possibleCauses,
      safetyPrecautions: Array.isArray(parsed.safetyPrecautions)
        ? (parsed.safetyPrecautions as string[])
        : deterministicFallback.safetyPrecautions,
      diagnosticSteps: Array.isArray(parsed.diagnosticSteps)
        ? (parsed.diagnosticSteps as string[])
        : deterministicFallback.diagnosticSteps,
      partsToCheck: Array.isArray(parsed.partsToCheck)
        ? (parsed.partsToCheck as string[])
        : deterministicFallback.partsToCheck,
    };
  } catch (err) {
    console.warn('Gemini maintenance assessment fallback used:', err instanceof Error ? err.message : err);
    return deterministicFallback;
  }
}

export async function generateMarketingStrategyServer(input: {
  jurisdiction: string;
  propertyCategory: string;
  currency: string;
  budgetAmount: number;
  objective: string;
  portfolioEvidence: string;
  userId: string;
  role: PrimaryRole;
}) {
  const ai = createGeminiClient();
  const model = getConfiguredAiModel();

  const deterministicFallback = {
    source: 'deterministic' as const,
    title: `${input.jurisdiction} ${input.propertyCategory} ${input.objective} Strategy Draft`,
    targetAudience:
      input.propertyCategory === 'Commercial'
        ? `Regional corporate offices & institutional tenants in ${input.jurisdiction}`
        : `Relocating professionals & families seeking turnkey units in ${input.jurisdiction}`,
    channels: ['Licensed Kaizen Property Agents', 'Corporate Relocation Partners', 'Targeted Digital Listings'],
    messagingAngles: [
      `Verified Condition Passport & transparent ${input.currency} lease terms`,
      `Commute-matched living in ${input.jurisdiction} prime districts`,
    ],
    promotionalPlan: `Allocate ${input.currency} ${input.budgetAmount.toLocaleString()} across high-intent agent referrals, corporate HR outreach, and verified vacant unit spotlight packs. Requires Admin/Owner approval before campaign spend.`,
    expectedOutcomeNote: 'Measure weekly enquiries, viewings, offers, and lease conversion in Marketing Feedback Tracker.',
  };

  if (!ai) {
    return deterministicFallback;
  }

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `Generate a structured GCC real-estate marketing campaign draft for Company Admin review.
Jurisdiction: ${input.jurisdiction}
Property Category: ${input.propertyCategory}
Budget: ${input.currency} ${input.budgetAmount}
Objective: ${input.objective}
Verified Portfolio Evidence: ${input.portfolioEvidence}
Never fabricate past campaign ROI numbers. Explicitly require Admin/Owner approval before launch.`,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            targetAudience: { type: Type.STRING },
            channels: { type: Type.ARRAY, items: { type: Type.STRING } },
            messagingAngles: { type: Type.ARRAY, items: { type: Type.STRING } },
            promotionalPlan: { type: Type.STRING },
            expectedOutcomeNote: { type: Type.STRING },
          },
        },
      },
    });

    logAiAudit({
      userId: input.userId,
      role: input.role,
      serviceName: 'MarketingIntelligenceService',
      action: `Generated AI Marketing Strategy draft (${input.jurisdiction} / ${input.propertyCategory})`,
      model,
      summary: input.objective,
    });

    const parsed = JSON.parse(response.text || '{}') as Record<string, unknown>;
    return {
      source: 'gemini-ai' as const,
      title:
        typeof parsed.title === 'string'
          ? parsed.title
          : deterministicFallback.title,
      targetAudience:
        typeof parsed.targetAudience === 'string'
          ? parsed.targetAudience
          : deterministicFallback.targetAudience,
      channels: Array.isArray(parsed.channels) ? (parsed.channels as string[]) : deterministicFallback.channels,
      messagingAngles: Array.isArray(parsed.messagingAngles)
        ? (parsed.messagingAngles as string[])
        : deterministicFallback.messagingAngles,
      promotionalPlan:
        typeof parsed.promotionalPlan === 'string' ? parsed.promotionalPlan : deterministicFallback.promotionalPlan,
      expectedOutcomeNote:
        typeof parsed.expectedOutcomeNote === 'string'
          ? parsed.expectedOutcomeNote
          : deterministicFallback.expectedOutcomeNote,
    };
  } catch (err) {
    console.warn('Gemini marketing strategy fallback used:', err instanceof Error ? err.message : err);
    return deterministicFallback;
  }
}

/* ============================================================================
 * 7. Role-Scoped Deterministic Chat Synthesizer (Zero-Failure Orchestration)
 * ============================================================================ */
export function generateDeterministicChatReply(input: {
  query: string;
  language: 'en' | 'ar';
  role: PrimaryRole;
  moduleId: string;
  intentCategory: string;
  contextSummary: string;
}): string {
  let ctx: Record<string, unknown> = {};
  try {
    ctx = JSON.parse(input.contextSummary) as Record<string, unknown>;
  } catch {
    ctx = {};
  }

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
      return `ملخص مدير الشركة (${input.intentCategory}):
• محفظة قطر (QAR): ${qatar.length} عقاراً، إجمالي الوحدات الشاغرة: ${totalVacantQat} وحدة.
• محفظة الإمارات (AED): ${uae.length} عقاراً، إجمالي الوحدات الشاغرة: ${totalVacantUae} وحدة.
• الموردون المعتمدون: ${vendors.length} مقاولاً موثقاً.
• التوصية: راجع وحدة ذكاء الأعمال (AI Business Intelligence) لمقارنة صافي الدخل التشغيلي بالعملة الأصلية لكل سوق قبل إطلاق أي حملة تسويقية.

${govNotice}`;
    }

    const vendorLine = vendors
      .slice(0, 3)
      .map((v) => `${String(v.name)} (SLA ${String(v.sla)}%, Rating ${String(v.rating)}/5, Disputes ${String(v.disputes)})`)
      .join('; ');

    return `Company Administrator Brief (${input.intentCategory} · Active Module: ${input.moduleId}):
• Qatar Portfolio (QAR): ${qatar.length} properties tracked · ${totalVacantQat} vacant unit(s) across ${qatar.map((p) => String(p.id)).join(', ') || 'authorised register'}.
• UAE Portfolio (AED): ${uae.length} properties tracked · ${totalVacantUae} vacant unit(s) across ${uae.map((p) => String(p.id)).join(', ') || 'authorised register'}.
• Verified Vendor Compliance: ${vendorLine || `${vendors.length} verified active vendor(s)`}.
• Recommended Next Step: Review AI Business Intelligence for QAR vs AED net operating income separation and AI Marketing Strategy to review drafts prior to admin approval.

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
      return `ملخص أداء المالك (${input.intentCategory}):
• العقارات المملوكة (${owned.length}): ${owned.map((p) => `${String(p.name)} (${String(p.occupancyRate)}% إشغال)`).join(' · ')}.
• الإيرادات المحصلة: ${qarCol.toLocaleString()} QAR و ${aedCol.toLocaleString()} AED (مفصولة حسب العملة).
• الصيانة والتنبيهات: ${openWOs.length} أمر عمل مفتوح و ${alerts.length} تنبيه تنبؤي نشط تتطلب مراجعتك.

${govNotice}`;
    }

    return `Owner Portfolio Summary (${input.intentCategory} · Scoped strictly to ${String(ctx.ownerId ?? 'your properties')}):
• Owned Properties (${owned.length}): ${owned.map((p) => `${String(p.id)} ${String(p.name)} (${String(p.occupancyRate)}% occ, ${String(p.vacantUnits)} vacant)`).join(' · ')}.
• Collected Rent Totals: QAR ${qarCol.toLocaleString()} (Qatar) | AED ${aedCol.toLocaleString()} (UAE).
• Action Queue: ${openWOs.length} open work order(s) (${openWOs.slice(0, 3).map((w) => `${String(w.id)} ${String(w.category)}`).join(', ') || 'none'}) and ${alerts.length} active predictive alert(s).
• Next Step: Open "AI Property Advisor" to inspect 5-pillar performance deltas and delegate prioritized action items.

${govNotice}`;
  }

  if (input.role === 'property_agent') {
    const props = Array.isArray(ctx.assignedProperties) ? (ctx.assignedProperties as Array<Record<string, unknown>>) : [];
    const vacant = Array.isArray(ctx.vacantUnits) ? (ctx.vacantUnits as Array<Record<string, unknown>>) : [];
    const expiring = Array.isArray(ctx.expiringLeases) ? (ctx.expiringLeases as Array<Record<string, unknown>>) : [];

    if (isAr) {
      return `ملخص وكيل العقارات (${input.intentCategory}):
• العقارات المسندة: ${props.length} عقاراً.
• الوحدات الشاغرة الجاهزة للتسويق: ${vacant.length} وحدة.
• العقود القريبة من الانتهاء: ${expiring.length} عقداً تحتاج متابعة تجديد.
• تقييد الصلاحيات: تقارير جواز حالة العقار مقيدة عن دور وكيل العقارات.

${govNotice}`;
    }

    return `Property Agent Operational Summary (${input.intentCategory}):
• Assigned Properties (${props.length}): ${props.map((p) => `${String(p.id)} ${String(p.name)}`).join(', ') || 'None'}.
• Vacant Units Available to Market (${vacant.length}): ${vacant.slice(0, 5).map((u) => `Unit ${String(u.unitNumber)} (${String(u.bedrooms)}BR · ${String(u.currency)} ${Number(u.rent ?? 0).toLocaleString()}/mo)`).join(' · ') || 'No vacant units'}.
• Expiring Leases (${expiring.length}): ${expiring.map((l) => `${String(l.contractRef)} Unit ${String(l.unit)} (ends ${String(l.endDate)})`).join(', ') || 'None urgent'}.
• Scope Note: Condition Passport inspections remain restricted for Property Agents.

${govNotice}`;
  }

  if (input.role === 'maintenance_provider') {
    const jobs = Array.isArray(ctx.assignedWorkOrders) ? (ctx.assignedWorkOrders as Array<Record<string, unknown>>) : [];
    if (isAr) {
      return `ملخص مزود الصيانة (${input.intentCategory}):
• أوامر العمل المسندة لك (${jobs.length}): ${jobs.map((j) => `${String(j.id)} (${String(j.category)} - وحدة ${String(j.unitNumber)} - ${String(j.status)})`).join(' · ') || 'لا توجد مهام نشطة'}.
• التذكير الفني: أكمل التشخيص الميداني وصور ما بعد العمل قبل رفع الفاتورة لاعتماد المالك.

${govNotice}`;
    }

    return `Maintenance Provider Dispatch Summary (${input.intentCategory} · Vendor ${String(ctx.vendorId ?? '')}):
• Assigned Work Orders (${jobs.length}): ${jobs.map((j) => `${String(j.id)} ${String(j.category)} Unit ${String(j.unitNumber)} [${String(j.status)}, Invoice: ${String(j.invoiceStatus)}]`).join(' · ') || 'No active dispatches'}.
• Next Step: Open "AI Technical Assistant" or click any ticket to log confirmed root cause, safety checks, and before/after completion notes (Owners retain sole invoice & closure approval).

${govNotice}`;
  }

  // tenant
  const myLeases = Array.isArray(ctx.myActiveLeases) ? (ctx.myActiveLeases as Array<Record<string, unknown>>) : [];
  const myTickets = Array.isArray(ctx.myMaintenanceTickets) ? (ctx.myMaintenanceTickets as Array<Record<string, unknown>>) : [];
  const myLocs = Array.isArray(ctx.myPrivateSavedLocations) ? (ctx.myPrivateSavedLocations as Array<Record<string, unknown>>) : [];
  const catalog = Array.isArray(ctx.vacantDiscoveryCatalog) ? (ctx.vacantDiscoveryCatalog as Array<Record<string, unknown>>) : [];

  if (isAr) {
    return `ملخص المستأجر (${input.intentCategory}):
• عقودك النشطة: ${myLeases.map((l) => `${String(l.contractRef)} (وحدة ${String(l.unitNumber)}، ينتهي ${String(l.endDate)})`).join(' · ') || 'لا يوجد'}.
• طلبات الصيانة الخاصة بك: ${myTickets.length} طلبات نشطة/مسجلة.
• مواقعك المحفوظة الخاصة: ${myLocs.length} موقع (سرية تماماً لحسابك فقط).
• العقارات المتاحة للاكتشاف: ${catalog.length} عقاراً بوحدات شاغرة.

${govNotice}`;
  }

  return `Tenant Workspace Summary (${input.intentCategory}):
• Active Lease(s): ${myLeases.map((l) => `${String(l.contractRef)} Unit ${String(l.unitNumber)} (${String(l.currency)} ${Number(l.monthlyRent ?? 0).toLocaleString()}/mo, expires ${String(l.endDate)})`).join(' · ') || 'None active'}.
• Maintenance Tickets (${myTickets.length}): ${myTickets.map((t) => `${String(t.id)} ${String(t.category)} [${String(t.status)}]`).join(' · ') || 'No open complaints'}.
• Private Saved Locations (${myLocs.length}): ${myLocs.map((loc) => `${String(loc.label)} (${String(loc.mode)})`).join(', ') || 'Add your workplace or school inside Property Discovery (strictly private to your account)'}.
• Available Discovery Listings: ${catalog.length} property/properties currently have vacant units ready to explore.

${govNotice}`;
}

