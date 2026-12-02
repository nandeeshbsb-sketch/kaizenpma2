/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Briefcase,
  Building2,
  CheckCircle2,
  Compass,
  GraduationCap,
  Heart,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  Route as RouteIcon,
  Search,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  computePropertyMatchesWithLocations,
  parseSearchIntentLocal,
  safeParseJsonText,
  type PropertySearchSortMode,
  type RouteMatrixItemInput,
} from '../../services/aiClientEngine';
import { StatusText } from '../ui/Primitives';
import { AIExplainabilityBlock, AIFeedbackBar } from './ContextualAIAssistant';
import type {
  AIExplainabilityPayload,
  ParsedPropertySearchIntent,
  PropertyRecord,
  SavedLocation,
  SavedLocationCategory,
  TravelModeOption,
} from '../../types/pma';

const GOOGLE_MAPS_API_KEY =
  (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';

const QUICK_NL_QUERIES = [
  "2BHK near my office and children's school with parking and gym under QAR 12,000",
  '3BHK apartment in Lusail or West Bay with pool and security',
  '1BHK or 2BHK in Dubai Marina near business hubs with gym',
  'Commercial office suite in DIFC or Msheireb with reception and parking',
];

const CURATED_GCC_LANDMARKS: Array<{
  label: string;
  category: SavedLocationCategory;
  address: string;
  city: string;
  country: 'Qatar' | 'UAE';
  lat: number;
  lng: number;
}> = [
  {
    label: 'QFC Tower 1 — West Bay',
    category: 'My Office',
    address: 'Qatar Financial Centre, Diplomatic Area, West Bay, Doha',
    city: 'Doha',
    country: 'Qatar',
    lat: 25.3186,
    lng: 51.5293,
  },
  {
    label: 'Education City Campus',
    category: 'University',
    address: 'Al Luqta St, Education City, Doha',
    city: 'Doha',
    country: 'Qatar',
    lat: 25.3168,
    lng: 51.4388,
  },
  {
    label: 'DIFC Gate Village',
    category: 'My Office',
    address: 'Gate Village, DIFC, Dubai, UAE',
    city: 'Dubai',
    country: 'UAE',
    lat: 25.2116,
    lng: 55.2809,
  },
];

function toSdkTravelMode(mode: TravelModeOption): 'DRIVING' | 'WALKING' | 'BICYCLING' | 'TRANSIT' {
  switch (mode) {
    case 'WALK':
      return 'WALKING';
    case 'BICYCLE':
      return 'BICYCLING';
    case 'TRANSIT':
      return 'TRANSIT';
    case 'DRIVE':
    default:
      return 'DRIVING';
  }
}

/* ---------------- Google Map + Interactive Route Polyline Subcomponent ---------------- */

const TenantDiscoveryMapCanvas: React.FC<{
  properties: PropertyRecord[];
  savedLocations: SavedLocation[];
  selectedProperty: PropertyRecord | null;
  activeLocation: SavedLocation | null;
  onSelectProperty: (id: string) => void;
  onRouteComputed?: (info: { distanceKm: number; durationMin: number } | null) => void;
}> = ({
  properties,
  savedLocations,
  selectedProperty,
  activeLocation,
  onSelectProperty,
  onRouteComputed,
}) => {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');

  const center = useMemo(() => {
    if (selectedProperty) return { lat: selectedProperty.lat, lng: selectedProperty.lng };
    if (activeLocation) return { lat: activeLocation.lat, lng: activeLocation.lng };
    return { lat: 25.305, lng: 51.52 };
  }, [selectedProperty, activeLocation]);

  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center]);

  useEffect(() => {
    if (!map || !routesLib || !activeLocation || !selectedProperty) {
      onRouteComputed?.(null);
      return;
    }
    if (activeLocation.country !== selectedProperty.country) {
      onRouteComputed?.(null);
      return;
    }

    let cancelled = false;
    let activePolylines: google.maps.Polyline[] = [];

    const runRoute = async () => {
      try {
        const RouteClass = (routesLib as unknown as {
          Route?: {
            computeRoutes: (req: Record<string, unknown>) => Promise<{
              routes?: Array<{
                distanceMeters?: number;
                durationMillis?: number;
                viewport?: google.maps.LatLngBounds;
                createPolylines: (opts?: Record<string, unknown>) => google.maps.Polyline[];
              }>;
            }>;
          };
        }).Route;

        if (!RouteClass?.computeRoutes) return;

        const { routes } = await RouteClass.computeRoutes({
          origin: { lat: activeLocation.lat, lng: activeLocation.lng },
          destination: { lat: selectedProperty.lat, lng: selectedProperty.lng },
          travelMode: toSdkTravelMode(activeLocation.preferredTravelMode),
          fields: ['path', 'distanceMeters', 'durationMillis', 'viewport'],
        });

        if (cancelled) return;
        const primary = routes?.[0];
        if (!primary) {
          onRouteComputed?.(null);
          return;
        }

        const polylines = primary.createPolylines({
          strokeColor: '#142B49',
          strokeWeight: 5,
          strokeOpacity: 0.85,
        });
        polylines.forEach((pl) => pl.setMap(map));
        activePolylines = polylines;

        if (primary.viewport) {
          map.fitBounds(primary.viewport, 60);
        }

        if (typeof primary.distanceMeters === 'number' && typeof primary.durationMillis === 'number') {
          onRouteComputed?.({
            distanceKm: Number((primary.distanceMeters / 1000).toFixed(2)),
            durationMin: Math.max(1, Math.round(primary.durationMillis / 60000)),
          });
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err ?? '');
        const code = (err as { code?: string; status?: string } | null)?.code ?? (err as { status?: string } | null)?.status ?? '';
        if (
          /RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT|QuotaExceeded|OverQuota|429/i.test(`${msg} ${code}`)
        ) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (!cancelled) onRouteComputed?.(null);
      }
    };

    void runRoute();

    return () => {
      cancelled = true;
      activePolylines.forEach((pl) => pl.setMap(null));
    };
  }, [map, routesLib, activeLocation, selectedProperty, onRouteComputed]);

  return (
    <GoogleMap
      defaultCenter={center}
      defaultZoom={11}
      mapId="DEMO_MAP_ID"
      gestureHandling="greedy"
      disableDefaultUI={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      style={{ width: '100%', height: '100%' }}
      className="w-full h-full"
    >
      {/* Private Saved Reference Pins (Distinct Gold/Navy Markers) */}
      {savedLocations.map((loc) => {
        const isActive = activeLocation?.id === loc.id;
        return (
          <AdvancedMarker
            key={loc.id}
            position={{ lat: loc.lat, lng: loc.lng }}
            title={`${loc.label} (Private Reference)`}
            zIndex={isActive ? 90 : 70}
          >
            <div
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold shadow-md border flex items-center gap-1 whitespace-nowrap ${
                isActive
                  ? 'bg-[#C5A46D] text-[#142B49] border-[#142B49]'
                  : 'bg-white text-[#142B49] border-[#C5A46D]'
              }`}
            >
              {loc.category.includes('School') || loc.category === 'University' ? (
                <GraduationCap className="w-3 h-3" />
              ) : (
                <Briefcase className="w-3 h-3" />
              )}
              <span>{loc.label.split('—')[0].trim()}</span>
            </div>
          </AdvancedMarker>
        );
      })}

      {/* Property Pins */}
      {properties.map((prop) => {
        const isSelected = selectedProperty?.id === prop.id;
        return (
          <AdvancedMarker
            key={prop.id}
            position={{ lat: prop.lat, lng: prop.lng }}
            title={prop.name}
            onClick={() => onSelectProperty(prop.id)}
            zIndex={isSelected ? 100 : 50}
          >
            <div
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shadow-md border cursor-pointer transition-transform ${
                isSelected
                  ? 'bg-[#142B49] text-white border-[#C5A46D] scale-105'
                  : 'bg-white text-[#17283F] border-[#E5EAF0] hover:border-[#142B49]'
              }`}
            >
              {prop.currency} {prop.monthlyRentMin.toLocaleString()}
            </div>
          </AdvancedMarker>
        );
      })}
    </GoogleMap>
  );
};

/* ---------------- Main Tenant AI Property Discovery Component ---------------- */

export const TenantAIDiscovery: React.FC<{
  onProceedToHold: (unitId: string) => void;
}> = ({ onProceedToHold }) => {
  const {
    currentUser,
    properties,
    units,
    brokers,
    savedLocations,
    addSavedLocation,
    deleteSavedLocation,
    wishlistPropertyIds,
    wishlistUnitIds,
    toggleWishlist,
    contactAgentForUnit,
    setOpenPropertyDetailModal,
    addAiAuditLog,
    addToast,
    language,
  } = useApp();

  const [nlQuery, setNlQuery] = useState('');
  const [searchingAi, setSearchingAi] = useState(false);
  const [parsedIntent, setParsedIntent] = useState<ParsedPropertySearchIntent | null>(null);
  const [aiExplainability, setAiExplainability] = useState<AIExplainabilityPayload | null>(null);
  const [sortMode, setSortMode] = useState<PropertySearchSortMode>('best_match');
  const [currencyFilter, setCurrencyFilter] = useState<'All' | 'QAR' | 'AED'>('All');
  const [activeLocationId, setActiveLocationId] = useState<string | null>(savedLocations[0]?.id ?? null);
  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(properties[0]?.id ?? null);
  const [mobilePanel, setMobilePanel] = useState<'list' | 'map'>('list');

  // Route Matrix cache keyed by savedLocationId -> propertyId -> route estimate
  const [routeMatrixByLoc, setRouteMatrixByLoc] = useState<
    Record<string, Record<string, RouteMatrixItemInput>>
  >({});
  const [routeFetching, setRouteFetching] = useState(false);
  const [routeNotice, setRouteNotice] = useState<string | null>(null);
  const [activePolyRouteInfo, setActivePolyRouteInfo] = useState<{
    distanceKm: number;
    durationMin: number;
  } | null>(null);

  // Add Private Saved Location form state
  const [showAddLoc, setShowAddLoc] = useState(false);
  const [geocodingBusy, setGeocodingBusy] = useState(false);
  const [locForm, setLocForm] = useState({
    category: 'My Office' as SavedLocationCategory,
    label: '',
    address: '',
    city: 'Doha',
    country: 'Qatar' as 'Qatar' | 'UAE',
    lat: 25.3186,
    lng: 51.5293,
    preferredTravelMode: 'DRIVE' as TravelModeOption,
  });

  useEffect(() => {
    setNlQuery('');
    setParsedIntent(null);
    setAiExplainability(null);
    setRouteMatrixByLoc({});
    setRouteNotice(null);
    setActivePolyRouteInfo(null);
    setActiveLocationId(savedLocations[0]?.id ?? null);
  }, [currentUser.id, currentUser.tenantId]);

  useEffect(() => {
    if (savedLocations.length > 0 && !savedLocations.some((l) => l.id === activeLocationId)) {
      setActiveLocationId(savedLocations[0].id);
    }
  }, [savedLocations, activeLocationId]);

  const activeLocation = useMemo(
    () => savedLocations.find((l) => l.id === activeLocationId) ?? savedLocations[0] ?? null,
    [savedLocations, activeLocationId]
  );

  // Run NL property query against backend AI parser with structured local fallback
  const handleRunAiSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? nlQuery).trim();
    if (!q) {
      setParsedIntent(null);
      setAiExplainability(null);
      return;
    }
    setNlQuery(q);
    setSearchingAi(true);
    try {
      const resp = await fetch('/api/v1/ai/property-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: q,
          role: currentUser.role,
          userId: currentUser.id,
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);
      if (resp.ok && data.intent) {
        const parsed = data.intent as ParsedPropertySearchIntent;
        setParsedIntent(parsed);
        setAiExplainability((data.explainability as AIExplainabilityPayload | undefined) ?? null);
        addAiAuditLog({
          userId: currentUser.id,
          role: currentUser.role,
          serviceName: 'PropertySearchIntelligenceService',
          action: 'Natural-language search parsed',
          model: parsed.parserSource ?? 'ai-parser',
          summary: q.slice(0, 100),
        });
      } else {
        setParsedIntent(parseSearchIntentLocal(q));
      }
    } catch {
      setParsedIntent(parseSearchIntentLocal(q));
      addToast('info', 'Matched properties using verified structured search parser.');
    } finally {
      setSearchingAi(false);
    }
  };

  // Fetch real Google Routes Matrix from server-side proxy for active Saved Location
  const computeRoutesForLocation = useCallback(
    async (loc: SavedLocation) => {
      const sameCountryProps = properties.filter((p) => p.country === loc.country);
      if (sameCountryProps.length === 0) return;
      setRouteFetching(true);
      try {
        const resp = await fetch('/api/v1/locations/routes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            origin: { lat: loc.lat, lng: loc.lng },
            destinations: sameCountryProps.map((p) => ({ id: p.id, lat: p.lat, lng: p.lng })),
            travelMode: loc.preferredTravelMode,
          }),
        });
        const data = await resp.json();
        if (resp.status === 429 || data.quotaExceeded === true || data.error?.status === 'RESOURCE_EXHAUSTED') {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        if (Array.isArray(data.items)) {
          const mapForLoc: Record<string, RouteMatrixItemInput> = {};
          for (const item of data.items as RouteMatrixItemInput[]) {
            mapForLoc[item.destinationId] = item;
          }
          setRouteMatrixByLoc((prev) => ({ ...prev, [loc.id]: mapForLoc }));
          setRouteNotice(
            resp.ok && data.source === 'google_routes_api'
              ? `Verified road distances & commute times active (${loc.preferredTravelMode}) from ${loc.label}.`
              : data.unavailableReason ?? 'Road travel times unavailable; showing exact geodesic distance.'
          );
        }
      } catch {
        setRouteNotice('Unable to reach route calculation service; showing straight-line geodesic distance.');
      } finally {
        setRouteFetching(false);
      }
    },
    [properties]
  );

  useEffect(() => {
    if (activeLocation && !routeMatrixByLoc[activeLocation.id]) {
      void computeRoutesForLocation(activeLocation);
    }
  }, [activeLocation, routeMatrixByLoc, computeRoutesForLocation]);

  // Geocode an entered address via server-side Geocoding v4 proxy
  const handleGeocodeAddress = async () => {
    if (locForm.address.trim().length < 3) {
      addToast('warning', 'Enter an address or landmark before geocoding.');
      return;
    }
    setGeocodingBusy(true);
    try {
      const resp = await fetch('/api/v1/locations/geocode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          address: locForm.address.trim(),
          regionCode: locForm.country === 'Qatar' ? 'QA' : 'AE',
        }),
      });
      const data = await resp.json();
      if (resp.status === 429 || data.quotaExceeded === true || data.error?.status === 'RESOURCE_EXHAUSTED') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (resp.ok && data.status === 'OK' && Array.isArray(data.results) && data.results.length > 0) {
        const best = data.results[0];
        setLocForm((prev) => ({
          ...prev,
          address: best.formattedAddress || prev.address,
          lat: best.lat,
          lng: best.lng,
        }));
        addToast('success', `Address verified via Geocoding API (${best.lat.toFixed(4)}, ${best.lng.toFixed(4)}).`);
      } else {
        addToast('warning', data.reason || 'Geocoding unavailable — select a GCC landmark preset or enter coordinates.');
      }
    } catch {
      addToast('error', 'Failed to reach server geocoding endpoint.');
    } finally {
      setGeocodingBusy(false);
    }
  };

  // Explicit opt-in device location handler (only called on button click)
  const handleUseCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      addToast('warning', 'Browser geolocation is not supported on this device.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        const guessedCountry: 'Qatar' | 'UAE' = longitude > 53 ? 'UAE' : 'Qatar';
        addSavedLocation({
          category: 'Current Residence',
          label: 'My Current Device Location',
          address: `Device Coordinates (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`,
          city: guessedCountry === 'UAE' ? 'Dubai' : 'Doha',
          country: guessedCountry,
          lat: Number(latitude.toFixed(5)),
          lng: Number(longitude.toFixed(5)),
          preferredTravelMode: 'DRIVE',
        });
      },
      () => {
        addToast('warning', 'Device location permission denied or unavailable. Enter an address manually.');
      }
    );
  };

  const filteredProps = useMemo(
    () => properties.filter((p) => (currencyFilter === 'All' ? true : p.currency === currencyFilter)),
    [properties, currencyFilter]
  );

  const rankedMatches = useMemo(
    () =>
      computePropertyMatchesWithLocations({
        properties: filteredProps,
        units,
        savedLocations,
        tenantId: currentUser.tenantId ?? 'TEN-001',
        intent: parsedIntent,
        activeLocationId: activeLocation?.id ?? null,
        routeMatrixByLoc,
        sortMode,
      }),
    [filteredProps, units, savedLocations, currentUser.tenantId, parsedIntent, activeLocation, routeMatrixByLoc, sortMode]
  );

  const selectedProperty = useMemo(
    () => filteredProps.find((p) => p.id === selectedPropertyId) ?? filteredProps[0] ?? null,
    [filteredProps, selectedPropertyId]
  );

  return (
    <div className="space-y-5">
      {/* 1. AI Natural-Language Property Discovery Bar */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C5A46D]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Natural-Language & Commute-Aware Discovery</span>
            </div>
            <h3 className="text-base font-display font-bold text-[#17283F] mt-0.5">
              Describe what you are looking for in plain language
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value as 'All' | 'QAR' | 'AED')}
              aria-label="Filter market currency"
              className="px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl font-medium"
            >
              <option value="All">All GCC Markets</option>
              <option value="QAR">Qatar (QAR)</option>
              <option value="AED">UAE (AED)</option>
            </select>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as PropertySearchSortMode)}
              aria-label="Sort property discovery results"
              className="px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl font-semibold text-[#142B49]"
            >
              <option value="best_match">Sort: Best AI Match</option>
              <option value="closest_workplace">Sort: Closest to Workplace</option>
              <option value="closest_school">Sort: Closest to School</option>
              <option value="shortest_travel">Sort: Shortest Travel Time</option>
              <option value="lowest_rent">Sort: Lowest Rent</option>
              <option value="most_amenities">Sort: Most Amenities</option>
            </select>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleRunAiSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#68778B] absolute top-3 start-3.5" />
            <input
              type="text"
              value={nlQuery}
              onChange={(e) => setNlQuery(e.target.value)}
              placeholder='Try: "2BHK near my office and children’s school with parking and gym under QAR 12,000"'
              className="w-full ps-10 pe-4 py-2.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
            />
          </div>
          <button
            type="submit"
            disabled={searchingAi}
            className="px-5 py-2.5 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] disabled:opacity-50 inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>{searchingAi ? 'Matching...' : 'Find Matching Homes'}</span>
          </button>
          {parsedIntent && (
            <button
              type="button"
              onClick={() => {
                setNlQuery('');
                setParsedIntent(null);
                setAiExplainability(null);
              }}
              className="px-3.5 py-2.5 text-xs font-semibold border border-[#E5EAF0] text-[#68778B] hover:text-[#17283F] rounded-xl whitespace-nowrap shrink-0"
            >
              Reset
            </button>
          )}
        </form>

        <div className="flex flex-wrap gap-1.5">
          {QUICK_NL_QUERIES.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => void handleRunAiSearch(preset)}
              className="px-2.5 py-1 text-[11px] bg-[#F5F6F8] hover:bg-[#E5EAF0] text-[#142B49] rounded-lg border border-[#E5EAF0] text-start transition-colors"
            >
              {preset}
            </button>
          ))}
        </div>

        {/* Parsed Criteria Breakdown + Explainability */}
        {parsedIntent && (
          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#17283F]">
                Interpreted Search Criteria ({parsedIntent.parserSource === 'gemini-ai' ? 'Gemini AI' : 'Structured Engine'}):
              </span>
              <span className="font-mono-data text-[11px] text-[#68778B]">
                {rankedMatches.length} portfolio matches evaluated
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {typeof parsedIntent.bedrooms === 'number' && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF0] font-semibold text-[#142B49]">
                  {parsedIntent.bedrooms === 0 ? 'Studio' : `${parsedIntent.bedrooms} BHK`}
                </span>
              )}
              {typeof parsedIntent.maxBudget === 'number' && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF0] font-semibold text-[#142B49]">
                  Max {parsedIntent.currency ?? ''} {parsedIntent.maxBudget.toLocaleString()}
                </span>
              )}
              {parsedIntent.country && (
                <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF0] font-semibold text-[#142B49]">
                  {parsedIntent.country}
                </span>
              )}
              {parsedIntent.areaKeywords.map((kw) => (
                <span key={kw} className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF0] text-[#17283F]">
                  Area: {kw}
                </span>
              ))}
              {parsedIntent.requiredAmenities.map((am) => (
                <span key={am} className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF0] text-[#21966A]">
                  + {am}
                </span>
              ))}
            </div>
            {aiExplainability && <AIExplainabilityBlock explainability={aiExplainability} />}
          </div>
        )}
      </div>

      {/* 2. Tenant Private Saved Locations Manager (Strict Account Privacy) */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#21966A]" />
              <h3 className="text-sm font-display font-bold text-[#17283F]">
                My Private Reference Locations ({savedLocations.length})
              </h3>
            </div>
            <p className="text-[11px] text-[#68778B] mt-0.5">
              Strictly private to your tenant account — never exposed to Owners, Property Agents, or Vendors.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              className="px-3 py-1.5 text-xs font-semibold bg-[#F5F6F8] border border-[#E5EAF0] hover:border-[#142B49] text-[#142B49] rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <LocateFixed className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>Use Current Location</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAddLoc((v) => !v)}
              className="px-3 py-1.5 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{showAddLoc ? 'Close Form' : 'Add Reference Pin'}</span>
            </button>
          </div>
        </div>

        {/* Saved Location Chips + Active Selector */}
        <div className="flex flex-wrap gap-2">
          {savedLocations.map((loc) => {
            const isActive = activeLocation?.id === loc.id;
            return (
              <div
                key={loc.id}
                className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-2 transition-colors ${
                  isActive
                    ? 'bg-[#142B49] text-white border-[#142B49]'
                    : 'bg-[#F5F6F8] text-[#17283F] border-[#E5EAF0]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveLocationId(loc.id);
                    void computeRoutesForLocation(loc);
                  }}
                  className="text-start flex items-center gap-2"
                >
                  <Compass className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#C5A46D]' : 'text-[#142B49]'}`} />
                  <div>
                    <div className="font-semibold">{loc.label}</div>
                    <div className={`text-[10px] ${isActive ? 'text-white/75' : 'text-[#68778B]'}`}>
                      {loc.category} · {loc.city} · {loc.preferredTravelMode}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => deleteSavedLocation(loc.id)}
                  aria-label={`Delete ${loc.label}`}
                  className={`p-1 rounded hover:bg-black/10 ${isActive ? 'text-white/75' : 'text-[#68778B]'}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {routeNotice && (
          <div className="text-[11px] text-[#68778B] flex items-center gap-1.5">
            <RouteIcon className="w-3.5 h-3.5 text-[#142B49] shrink-0" />
            <span>
              {routeFetching ? 'Computing route matrix...' : routeNotice}
            </span>
          </div>
        )}

        {/* Add Reference Pin Form */}
        {showAddLoc && (
          <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#17283F]">Save New Workplace, School, or Preferred Pin</span>
              <div className="flex flex-wrap gap-1.5">
                {CURATED_GCC_LANDMARKS.map((lm) => (
                  <button
                    key={lm.label}
                    type="button"
                    onClick={() =>
                      setLocForm((prev) => ({
                        ...prev,
                        label: lm.label,
                        category: lm.category,
                        address: lm.address,
                        city: lm.city,
                        country: lm.country,
                        lat: lm.lat,
                        lng: lm.lng,
                      }))
                    }
                    className="px-2 py-1 rounded-lg bg-white border border-[#E5EAF0] hover:border-[#142B49] text-[11px]"
                  >
                    + {lm.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Category</label>
                <select
                  value={locForm.category}
                  onChange={(e) => setLocForm({ ...locForm, category: e.target.value as SavedLocationCategory })}
                  className="w-full px-3 py-2 bg-white border border-[#E5EAF0] rounded-xl"
                >
                  <option value="My Office">My Office</option>
                  <option value="Workplace">Workplace</option>
                  <option value="Children's School">Children's School</option>
                  <option value="University">University</option>
                  <option value="Preferred Area">Preferred Area</option>
                  <option value="Custom">Custom</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Label *</label>
                <input
                  type="text"
                  value={locForm.label}
                  onChange={(e) => setLocForm({ ...locForm, label: e.target.value })}
                  placeholder="e.g. Partner's Office — Lusail"
                  className="w-full px-3 py-2 bg-white border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Market</label>
                <select
                  value={locForm.country}
                  onChange={(e) => {
                    const nextC = e.target.value as 'Qatar' | 'UAE';
                    setLocForm({
                      ...locForm,
                      country: nextC,
                      city: nextC === 'Qatar' ? 'Doha' : 'Dubai',
                      lat: nextC === 'Qatar' ? 25.3186 : 25.2048,
                      lng: nextC === 'Qatar' ? 51.5293 : 55.2708,
                    });
                  }}
                  className="w-full px-3 py-2 bg-white border border-[#E5EAF0] rounded-xl"
                >
                  <option value="Qatar">Qatar</option>
                  <option value="UAE">UAE</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Preferred Travel Mode</label>
                <select
                  value={locForm.preferredTravelMode}
                  onChange={(e) =>
                    setLocForm({ ...locForm, preferredTravelMode: e.target.value as TravelModeOption })
                  }
                  className="w-full px-3 py-2 bg-white border border-[#E5EAF0] rounded-xl"
                >
                  <option value="DRIVE">Driving</option>
                  <option value="TRANSIT">Metro / Transit</option>
                  <option value="WALK">Walking</option>
                  <option value="BICYCLE">Cycling</option>
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={locForm.address}
                onChange={(e) => setLocForm({ ...locForm, address: e.target.value })}
                placeholder="Street address, district, or landmark to geocode..."
                className="flex-1 px-3 py-2 bg-white border border-[#E5EAF0] rounded-xl"
              />
              <button
                type="button"
                disabled={geocodingBusy}
                onClick={() => void handleGeocodeAddress()}
                className="px-3.5 py-2 bg-white border border-[#142B49] text-[#142B49] font-semibold rounded-xl hover:bg-[#142B49] hover:text-white whitespace-nowrap shrink-0"
              >
                {geocodingBusy ? 'Geocoding...' : 'Verify Address on Map'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!locForm.label.trim()) {
                    addToast('warning', 'Please enter a location label.');
                    return;
                  }
                  addSavedLocation({
                    category: locForm.category,
                    label: locForm.label.trim(),
                    address: locForm.address.trim() || `${locForm.city}, ${locForm.country}`,
                    city: locForm.city,
                    country: locForm.country,
                    lat: Number(locForm.lat),
                    lng: Number(locForm.lng),
                    preferredTravelMode: locForm.preferredTravelMode,
                  });
                  setShowAddLoc(false);
                }}
                className="px-4 py-2 bg-[#21966A] text-white font-semibold rounded-xl whitespace-nowrap shrink-0"
              >
                Save Private Location
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Map / List Toggle */}
      <div className="flex lg:hidden gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
        <button
          type="button"
          onClick={() => setMobilePanel('list')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg ${
            mobilePanel === 'list' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
          }`}
        >
          Property Matches ({rankedMatches.length})
        </button>
        <button
          type="button"
          onClick={() => setMobilePanel('map')}
          className={`flex-1 py-2 text-xs font-semibold rounded-lg inline-flex items-center justify-center gap-1.5 ${
            mobilePanel === 'map' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>Interactive Commute Map</span>
        </button>
      </div>

      {/* 3. Split Discovery Workspace: Left Ranked Cards + Right Google Maps Route View */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Ranked Property Cards (6 cols) */}
        <div
          className={`lg:col-span-6 space-y-4 ${
            mobilePanel === 'map' ? 'hidden lg:block' : 'block'
          }`}
        >
          {rankedMatches.map((match) => {
            const prop = filteredProps.find((p) => p.id === match.propertyId);
            if (!prop) return null;
            const wishlisted = wishlistPropertyIds.includes(prop.id);
            const firstVacant = units.find((u) => u.propertyId === prop.id && u.status === 'Vacant');
            const assignedBroker = brokers.find((b) => b.id === prop.assignedBrokerId);
            const isSelected = selectedProperty?.id === prop.id;
            const savedUnitsHere = units.filter(
              (u) => u.propertyId === prop.id && wishlistUnitIds.includes(u.id)
            );

            return (
              <div
                key={prop.id}
                onClick={() => setSelectedPropertyId(prop.id)}
                className={`bg-white rounded-2xl border p-4 space-y-3 cursor-pointer transition-colors ${
                  isSelected ? 'border-[#142B49] ring-1 ring-[#142B49]/20' : 'border-[#E5EAF0] hover:border-[#142B49]/40'
                }`}
              >
                <div className="flex gap-3.5">
                  <img
                    src={prop.images[0]}
                    alt={prop.name}
                    referrerPolicy="no-referrer"
                    className="w-24 h-24 rounded-xl object-cover shrink-0 border border-[#E5EAF0]"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-mono-data text-[#68778B]">
                          <span>{prop.id}</span>
                          <span>·</span>
                          <span>{prop.category}</span>
                        </div>
                        <h4 className="text-sm font-display font-bold text-[#17283F] truncate">
                          {language === 'ar' ? prop.nameAr : prop.name}
                        </h4>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2 py-0.5 rounded-lg bg-[#142B49] text-white text-[11px] font-bold tabular-nums">
                          {match.matchScore}% Match
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWishlist(prop.id);
                          }}
                          aria-label="Toggle wishlist"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              wishlisted ? 'fill-[#D94B4B] text-[#D94B4B]' : 'text-[#68778B]'
                            }`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="text-xs text-[#68778B]">
                      {prop.area}, {prop.city} · {prop.bedroomsRange} · {prop.vacantUnits} vacant units
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <span className="text-xs font-bold text-[#142B49] tabular-nums">
                        From {formatCurrency(prop.monthlyRentMin, prop.currency, language)} / mo
                      </span>
                      <StatusText status={prop.listingStatus} />
                    </div>
                  </div>
                </div>

                {/* Commute Legs to Tenant Private Locations */}
                {match.routeEstimates.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    {match.routeEstimates.map((leg) => (
                      <div
                        key={leg.locationId}
                        className="px-2.5 py-2 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 truncate font-medium text-[#17283F]">
                          <Navigation className="w-3 h-3 inline me-1 text-[#C5A46D]" />
                          {leg.locationLabel.split('—')[0].trim()}
                        </div>
                        <div className="shrink-0 font-mono-data text-end">
                          {leg.routeStatus === 'Verified Route' && leg.roadDistanceKm !== null ? (
                            <span className="font-bold text-[#21966A]">
                              {leg.roadDistanceKm} km · {leg.travelTimeMinutes} min
                            </span>
                          ) : leg.routeStatus === 'Estimated Straight-Line' ? (
                            <span className="text-[#142B49]">
                              {leg.straightLineKm} km straight-line
                            </span>
                          ) : (
                            <span className="text-[#68778B]">
                              {leg.straightLineKm} km · Route Unavailable
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Match & Unmet Criteria Summary */}
                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {match.matchedCriteria.slice(0, 3).map((c) => (
                    <span
                      key={c}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#21966A]/10 text-[#21966A] font-medium"
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{c}</span>
                    </span>
                  ))}
                  {match.unmetCriteria.slice(0, 2).map((u) => (
                    <span
                      key={u}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#D94B4B]/10 text-[#D94B4B]"
                    >
                      <XCircle className="w-3 h-3" />
                      <span>{u}</span>
                    </span>
                  ))}
                  {savedUnitsHere.map((su) => (
                    <span
                      key={su.id}
                      className="px-2 py-0.5 rounded-md bg-[#C5A46D]/20 text-[#142B49] font-semibold"
                    >
                      Saved Unit {su.unitNumber}
                    </span>
                  ))}
                </div>

                {/* Preserved Tenant Actions */}
                <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5EAF0]">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setOpenPropertyDetailModal(prop.id);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#F5F6F8] hover:bg-[#E5EAF0] text-[#17283F] rounded-xl inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Building2 className="w-3.5 h-3.5" />
                    <span>View Property</span>
                  </button>
                  {assignedBroker && firstVacant && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        contactAgentForUnit(
                          assignedBroker.id,
                          prop.id,
                          firstVacant.id,
                          nlQuery ? `AI Discovery Enquiry: ${nlQuery}` : undefined
                        );
                      }}
                      className="px-3 py-1.5 text-xs font-semibold border border-[#142B49] text-[#142B49] hover:bg-[#142B49] hover:text-white rounded-xl inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <PhoneCall className="w-3.5 h-3.5" />
                      <span>Contact Agent ({assignedBroker.name.split(' ')[0]})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (firstVacant) {
                        onProceedToHold(firstVacant.id);
                      } else {
                        addToast('info', 'No vacant units available immediately; inspect building units.');
                      }
                    }}
                    className="ms-auto px-3.5 py-1.5 text-xs font-semibold bg-[#142B49] text-white hover:bg-[#203B5C] rounded-xl whitespace-nowrap shrink-0"
                  >
                    Proceed to Hold
                  </button>
                </div>
              </div>
            );
          })}

          {parsedIntent && (
            <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4">
              <AIFeedbackBar moduleId="discovery" targetId={parsedIntent.rawQuery} />
            </div>
          )}
        </div>

        {/* Right Interactive Google Map & Route Preview (6 cols) */}
        <div
          className={`lg:col-span-6 lg:sticky lg:top-20 space-y-3 ${
            mobilePanel === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
            <div className="px-4 py-3 border-b border-[#E5EAF0] flex items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-[#17283F] inline-flex items-center gap-1.5">
                <MapIcon className="w-4 h-4 text-[#C5A46D]" />
                <span>
                  {activeLocation && selectedProperty
                    ? `Route Preview: ${activeLocation.label.split('—')[0]} → ${selectedProperty.name}`
                    : 'Interactive Property & Private Pin Map'}
                </span>
              </div>
              {activePolyRouteInfo && (
                <span className="font-mono-data font-bold text-[#21966A] tabular-nums">
                  {activePolyRouteInfo.distanceKm} km · {activePolyRouteInfo.durationMin} min
                </span>
              )}
            </div>

            <div className="h-[460px] lg:h-[560px] bg-[#E9EEF4] relative">
              {!GOOGLE_MAPS_API_KEY ? (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#F5F6F8]">
                  <MapPin className="w-8 h-8 text-[#142B49] mb-2" />
                  <div className="text-sm font-display font-bold text-[#17283F]">
                    Interactive Map Key Not Configured
                  </div>
                  <p className="text-xs text-[#68778B] max-w-sm mt-1">
                    Configure VITE_GOOGLE_MAPS_API_KEY to render interactive markers and live commute route polylines. Distance metrics continue using verified geodesic coordinates.
                  </p>
                </div>
              ) : (
                <APIProvider
                  apiKey={GOOGLE_MAPS_API_KEY}
                  libraries={['marker', 'routes']}
                  language={language}
                  region="QA"
                >
                  <TenantDiscoveryMapCanvas
                    properties={filteredProps}
                    savedLocations={savedLocations}
                    selectedProperty={selectedProperty}
                    activeLocation={activeLocation}
                    onSelectProperty={setSelectedPropertyId}
                    onRouteComputed={setActivePolyRouteInfo}
                  />
                </APIProvider>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
