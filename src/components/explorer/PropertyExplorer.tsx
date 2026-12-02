/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { MarkerClusterer, SuperClusterAlgorithm, type Marker as ClusterMarker, type Renderer } from '@googlemaps/markerclusterer';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertCircle,
  Building2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  Layers,
  List,
  Map as MapIcon,
  MapPin,
  Maximize2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  computePropertyBuildingHealth,
  type BuildingHealthAssessment,
  type BuildingHealthState,
} from '../../services/intelligenceEngine';
import { computeFinancialSummaryByCurrency, filterPropertiesByRole } from '../../services/pmaRepository';
import { StatusText } from '../ui/Primitives';
import type { ListingStatus, PropertyCategory, PropertyRecord } from '../../types/pma';

type ExplorerTab = 'Overview' | 'My Property' | 'Analytics' | 'Cashflow' | 'Customers';
type MapDisplayMode = 'Clusters' | 'Apartments' | 'Building Health';
type PortfolioFilter = 'All' | PropertyCategory;
type BhkFilter = 'All' | 'Studio' | '1' | '2' | '3' | '4+';
type HealthFilter = 'All' | '90+' | '95+';
type AvailabilityFilter = 'All' | 'hasVacant' | 'highOcc';

const PORTFOLIO_OPTIONS: { value: PortfolioFilter; label: string; labelAr: string }[] = [
  { value: 'All', label: 'All Portfolios', labelAr: 'كل المحافظ' },
  { value: 'Residential', label: 'Residence', labelAr: 'سكني' },
  { value: 'Commercial', label: 'Commercial', labelAr: 'تجاري' },
  { value: 'Mixed-Use', label: 'Mixed Portfolios', labelAr: 'محافظ مختلطة' },
];

const BHK_OPTIONS: { value: BhkFilter; label: string }[] = [
  { value: 'All', label: 'All BHK' },
  { value: 'Studio', label: 'Studio' },
  { value: '1', label: '1 BHK' },
  { value: '2', label: '2 BHK' },
  { value: '3', label: '3 BHK' },
  { value: '4+', label: '4 BHK+' },
];

function parseBedroomBounds(bedroomsRange: string): { min: number; max: number } {
  const lower = bedroomsRange.toLowerCase();
  const nums = Array.from(bedroomsRange.matchAll(/\d+/g)).map((m) => Number(m[0]));
  const hasStudio = lower.includes('studio');
  if (nums.length === 0) {
    return hasStudio ? { min: 0, max: 0 } : { min: 1, max: 3 };
  }
  const min = hasStudio ? 0 : Math.min(...nums);
  const max = Math.max(...nums);
  return { min, max };
}

function matchesBhkFilter(bedroomsRange: string, filter: BhkFilter): boolean {
  if (filter === 'All') return true;
  const { min, max } = parseBedroomBounds(bedroomsRange);
  if (filter === 'Studio') return min === 0;
  if (filter === '4+') return max >= 4;
  const target = Number(filter);
  return target >= min && target <= max;
}

function getPortfolioDisplayLabel(category: PropertyCategory, language: 'en' | 'ar'): string {
  const match = PORTFOLIO_OPTIONS.find((opt) => opt.value === category);
  if (!match) return category;
  return language === 'ar' ? match.labelAr : match.label;
}

interface CameraTarget {
  center: { lat: number; lng: number };
  zoom: number;
  seq: number;
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '';
const Z_INDEX_SELECTED = 1000;
const Z_INDEX_HOVER = 999;

const MapCameraController: React.FC<{ target: CameraTarget | null }> = ({ target }) => {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    map.panTo(target.center);
    map.setZoom(target.zoom);
  }, [map, target]);

  return null;
};

function getHealthPinStyle(status: BuildingHealthState, isSelected: boolean, isHovered: boolean): string {
  const ring = isSelected
    ? 'scale-110 ring-4 ring-white/80 border-white'
    : isHovered
    ? 'scale-105 border-[#C5A46D]'
    : 'border-white hover:scale-105';
  switch (status) {
    case 'Healthy':
      return `bg-[#21966A] text-white ${ring}`;
    case 'Attention Required':
      return `bg-[#E5AA32] text-[#142B49] ${ring}`;
    case 'Critical':
      return `bg-[#D94B4B] text-white ${ring}`;
    default:
      return `bg-[#68778B] text-white ${ring}`;
  }
}

interface PropertyPinMarkerProps {
  prop: PropertyRecord;
  baseZIndex: number;
  isSelected: boolean;
  isHovered: boolean;
  mapMode: MapDisplayMode;
  health?: BuildingHealthAssessment;
  onRegisterMarker: (prop: PropertyRecord, marker: google.maps.marker.AdvancedMarkerElement | null) => void;
  onSelectProperty: (propId: string) => void;
  onHoverProperty: (propId: string | null) => void;
}

const PropertyPinMarker: React.FC<PropertyPinMarkerProps> = ({
  prop,
  baseZIndex,
  isSelected,
  isHovered,
  mapMode,
  health,
  onRegisterMarker,
  onSelectProperty,
  onHoverProperty,
}) => {
  const handleRef = useCallback(
    (el: google.maps.marker.AdvancedMarkerElement | null) => {
      onRegisterMarker(prop, el);
    },
    [prop, onRegisterMarker]
  );

  const zIndex = isSelected ? Z_INDEX_SELECTED : isHovered ? Z_INDEX_HOVER : baseZIndex;
  const healthMode = mapMode === 'Building Health';
  const healthStatus: BuildingHealthState = health?.status ?? 'Unknown';

  return (
    <AdvancedMarker
      ref={handleRef}
      position={{ lat: prop.lat, lng: prop.lng }}
      zIndex={zIndex}
      title={`${prop.name} (${prop.area})${healthMode ? ` — Health: ${healthStatus}` : ''}`}
      onClick={() => onSelectProperty(prop.id)}
      onMouseEnter={() => onHoverProperty(prop.id)}
      onMouseLeave={() => onHoverProperty(null)}
    >
      <div
        className={`px-2.5 py-1 rounded-xl border-2 text-[11px] font-bold whitespace-nowrap shadow-md cursor-pointer transition-all duration-150 ${
          healthMode
            ? getHealthPinStyle(healthStatus, isSelected, isHovered)
            : isSelected
            ? 'bg-[#C5A46D] text-[#142B49] border-white scale-110 ring-4 ring-[#C5A46D]/35'
            : isHovered
            ? 'bg-[#203B5C] text-white border-[#C5A46D] scale-105 ring-2 ring-[#C5A46D]/40'
            : 'bg-[#142B49] text-white border-white hover:scale-105'
        }`}
      >
        <span>{prop.area}</span>
        <span className="opacity-85 ms-1.5 tabular-nums">
          {healthMode
            ? health?.score !== null && health?.score !== undefined
              ? `${health.score}%`
              : 'N/A'
            : `${prop.occupancyRate}%`}
        </span>
      </div>
    </AdvancedMarker>
  );
};

interface ClusteredPropertyMarkersProps {
  orderedProperties: Array<{ prop: PropertyRecord; baseZIndex: number }>;
  selectedPropertyId: string | null;
  hoveredPropertyId: string | null;
  clusteringEnabled: boolean;
  mapMode: MapDisplayMode;
  healthMap: Record<string, BuildingHealthAssessment>;
  onSelectProperty: (propId: string) => void;
  onHoverProperty: (propId: string | null) => void;
  onClusterFocus: (propId: string) => void;
}

const ClusteredPropertyMarkers: React.FC<ClusteredPropertyMarkersProps> = ({
  orderedProperties,
  selectedPropertyId,
  hoveredPropertyId,
  clusteringEnabled,
  mapMode,
  healthMap,
  onSelectProperty,
  onHoverProperty,
  onClusterFocus,
}) => {
  const map = useMap();
  const markerLib = useMapsLibrary('marker');
  const [markers, setMarkers] = useState<Record<string, google.maps.marker.AdvancedMarkerElement>>({});
  const markerPropLookup = useRef<WeakMap<object, PropertyRecord>>(new WeakMap());
  const onClusterFocusRef = useRef(onClusterFocus);

  useEffect(() => {
    onClusterFocusRef.current = onClusterFocus;
  }, [onClusterFocus]);

  const handleRegisterMarker = useCallback(
    (prop: PropertyRecord, marker: google.maps.marker.AdvancedMarkerElement | null) => {
      setMarkers((prev) => {
        if (marker) {
          markerPropLookup.current.set(marker, prop);
          if (prev[prop.id] === marker) return prev;
          return { ...prev, [prop.id]: marker };
        }
        if (!prev[prop.id]) return prev;
        const { [prop.id]: _removed, ...rest } = prev;
        return rest;
      });
    },
    []
  );

  // Build Google Maps MarkerClusterer with Kaizen Navy + Gold AdvancedMarkerElement clusters
  const clusterer = useMemo(() => {
    if (!map || !markerLib || !clusteringEnabled) return null;

    const kaizenRenderer: Renderer = {
      render: ({ count, position, markers: clusterMarkers }, _stats, currentMap) => {
        const totalUnits = (clusterMarkers ?? []).reduce((sum, m) => {
          const linkedProp = markerPropLookup.current.get(m);
          return sum + (linkedProp?.totalUnits ?? 0);
        }, 0);

        const pill = document.createElement('div');
        pill.className =
          'bg-[#142B49] text-white border-2 border-[#C5A46D] rounded-full px-3 py-1.5 text-xs font-bold whitespace-nowrap shadow-lg flex items-center gap-2 cursor-pointer hover:scale-105 transition-transform select-none';

        const dot = document.createElement('span');
        dot.className = 'w-2 h-2 rounded-full bg-[#C5A46D] shrink-0';

        const label = document.createElement('span');
        label.className = 'tabular-nums';
        label.textContent = `${count} ${count === 1 ? 'Property' : 'Properties'}`;

        pill.appendChild(dot);
        pill.appendChild(label);

        if (totalUnits > 0) {
          const unitBadge = document.createElement('span');
          unitBadge.className = 'bg-white/15 px-1.5 py-0.5 rounded-full text-[11px] tabular-nums';
          unitBadge.textContent = `${totalUnits}u`;
          pill.appendChild(unitBadge);
        }

        return new markerLib.AdvancedMarkerElement({
          map: currentMap,
          position,
          content: pill,
          zIndex: Z_INDEX_HOVER + count,
        });
      },
    };

    return new MarkerClusterer({
      map,
      algorithm: new SuperClusterAlgorithm({ radius: 75, maxZoom: 14 }),
      renderer: kaizenRenderer,
      onClusterClick: (_event, cluster, currentMap) => {
        if (cluster.bounds) {
          currentMap.fitBounds(cluster.bounds, 80);
        } else {
          currentMap.panTo(cluster.position);
          currentMap.setZoom((currentMap.getZoom() ?? 11) + 2);
        }
        const firstProp = cluster.markers
          ?.map((m) => markerPropLookup.current.get(m))
          .find((p): p is PropertyRecord => Boolean(p));
        if (firstProp) {
          onClusterFocusRef.current(firstProp.id);
        }
      },
    });
  }, [map, markerLib, clusteringEnabled]);

  // Keep clusterer synchronized with active filtered markers and clean up when disabled
  useEffect(() => {
    const activeMarkers = Object.values(markers) as ClusterMarker[];

    if (!clusterer) {
      if (map) {
        activeMarkers.forEach((m) => {
          (m as google.maps.marker.AdvancedMarkerElement).map = map;
        });
      }
      return;
    }

    clusterer.clearMarkers(true);
    if (activeMarkers.length > 0) {
      clusterer.addMarkers(activeMarkers);
    }

    return () => {
      clusterer.clearMarkers(true);
    };
  }, [clusterer, markers, map]);

  // Detach clusterer cleanly on unmount or mode switch
  useEffect(() => {
    return () => {
      if (clusterer) {
        clusterer.clearMarkers();
        clusterer.setMap(null);
      }
    };
  }, [clusterer]);

  return (
    <>
      {orderedProperties.map(({ prop, baseZIndex }) => (
        <PropertyPinMarker
          key={prop.id}
          prop={prop}
          baseZIndex={baseZIndex}
          isSelected={selectedPropertyId === prop.id}
          isHovered={hoveredPropertyId === prop.id}
          mapMode={mapMode}
          health={healthMap[prop.id]}
          onRegisterMarker={handleRegisterMarker}
          onSelectProperty={onSelectProperty}
          onHoverProperty={onHoverProperty}
        />
      ))}
    </>
  );
};

interface GoogleMapCanvasProps {
  filteredProperties: PropertyRecord[];
  selectedProperty: PropertyRecord | null;
  hoveredPropertyId: string | null;
  mapMode: MapDisplayMode;
  healthMap: Record<string, BuildingHealthAssessment>;
  cameraTarget: CameraTarget | null;
  onSelectProperty: (propId: string) => void;
  onHoverProperty: (propId: string | null) => void;
  onClusterFocus: (propId: string) => void;
  onZoomChange: (zoom: number) => void;
}

const GoogleMapCanvas: React.FC<GoogleMapCanvasProps> = ({
  filteredProperties,
  selectedProperty,
  hoveredPropertyId,
  mapMode,
  healthMap,
  cameraTarget,
  onSelectProperty,
  onHoverProperty,
  onClusterFocus,
  onZoomChange,
}) => {
  const status = useApiLoadingStatus();

  // Sort markers descending by latitude for base depth layering (southern pins in front)
  const orderedProperties = useMemo(() => {
    return [...filteredProperties]
      .sort((a, b) => b.lat - a.lat)
      .map((prop, index) => ({ prop, baseZIndex: index + 1 }));
  }, [filteredProperties]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="w-full h-full min-h-[540px] lg:min-h-[680px] flex flex-col items-center justify-center p-8 text-center bg-[#F5F6F8]">
        <AlertCircle className="w-8 h-8 text-[#D94B4B] mb-3" />
        <h4 className="text-sm font-display font-bold text-[#17283F]">
          Unable to load Google Maps view
        </h4>
        <p className="text-xs text-[#68778B] max-w-md mt-1">
          Unable to load map tiles. Please verify your network connection or Google Maps API key restrictions.
        </p>
      </div>
    );
  }

  return (
    <GoogleMap
      mapId="DEMO_MAP_ID"
      defaultCenter={{ lat: 25.321, lng: 51.531 }}
      defaultZoom={11}
      gestureHandling="greedy"
      mapTypeControl={false}
      streetViewControl={false}
      fullscreenControl={false}
      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
      onZoomChanged={(ev) => {
        const z = ev.detail?.zoom;
        if (typeof z === 'number') {
          onZoomChange(Math.round(z));
        }
      }}
      style={{ width: '100%', height: '100%' }}
    >
      <MapCameraController target={cameraTarget} />

      <ClusteredPropertyMarkers
        orderedProperties={orderedProperties}
        selectedPropertyId={selectedProperty?.id ?? null}
        hoveredPropertyId={hoveredPropertyId}
        clusteringEnabled={mapMode === 'Clusters'}
        mapMode={mapMode}
        healthMap={healthMap}
        onSelectProperty={onSelectProperty}
        onHoverProperty={onHoverProperty}
        onClusterFocus={onClusterFocus}
      />
    </GoogleMap>
  );
};

export const PropertyExplorer: React.FC = () => {
  const {
    properties,
    currentUser,
    language,
    selectedPropertyId,
    setSelectedPropertyId,
    setOpenPropertyDetailModal,
    wishlistPropertyIds,
    toggleWishlist,
    ledger,
    leases,
    workOrders,
    assets,
    pmSchedules,
    inspections,
  } = useApp();

  const healthAssessmentById = useMemo(() => {
    const map: Record<string, BuildingHealthAssessment> = {};
    properties.forEach((p) => {
      map[p.id] = computePropertyBuildingHealth(p.id, assets, workOrders, pmSchedules, inspections);
    });
    return map;
  }, [properties, assets, workOrders, pmSchedules, inspections]);

  const propertyHealthById = useMemo(() => {
    const map: Record<string, number | null> = {};
    properties.forEach((p) => {
      map[p.id] = healthAssessmentById[p.id]?.score ?? null;
    });
    return map;
  }, [properties, healthAssessmentById]);

  const [activeTab, setActiveTab] = useState<ExplorerTab>('Overview');
  const [mapMode, setMapMode] = useState<MapDisplayMode>('Clusters');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | ListingStatus>('All');
  const [categoryFilter, setCategoryFilter] = useState<PortfolioFilter>('All');
  const [bhkFilter, setBhkFilter] = useState<BhkFilter>('All');
  const [countryFilter, setCountryFilter] = useState<'All' | 'Qatar' | 'UAE'>('All');
  const [cityFilter, setCityFilter] = useState<'All' | 'Doha' | 'Lusail' | 'Al Wakrah' | 'Dubai'>('All');
  const [healthFilter, setHealthFilter] = useState<HealthFilter>('All');
  const [availabilityFilter, setAvailabilityFilter] = useState<AvailabilityFilter>('All');
  const [amenityFilter, setAmenityFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'occupancy' | 'health' | 'units' | 'rent'>('occupancy');
  const [mobileView, setMobileView] = useState<'split' | 'list' | 'map'>('split');
  const [previewOpen, setPreviewOpen] = useState(true);
  const [showFilters, setShowFilters] = useState(false);
  const [hoveredPropertyId, setHoveredPropertyId] = useState<string | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(11);
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(null);

  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const permittedProperties = useMemo(
    () =>
      currentUser.role === 'company_admin'
        ? properties
        : filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );

  const activeExtraFilterCount = useMemo(() => {
    let count = 0;
    if (countryFilter !== 'All') count += 1;
    if (cityFilter !== 'All') count += 1;
    if (healthFilter !== 'All') count += 1;
    if (availabilityFilter !== 'All') count += 1;
    if (amenityFilter !== 'All') count += 1;
    return count;
  }, [countryFilter, cityFilter, healthFilter, availabilityFilter, amenityFilter]);

  const hasActiveFilters =
    searchQuery.trim().length > 0 ||
    statusFilter !== 'All' ||
    categoryFilter !== 'All' ||
    bhkFilter !== 'All' ||
    activeExtraFilterCount > 0;

  const resetAllFilters = useCallback(() => {
    setSearchQuery('');
    setStatusFilter('All');
    setCategoryFilter('All');
    setBhkFilter('All');
    setCountryFilter('All');
    setCityFilter('All');
    setHealthFilter('All');
    setAvailabilityFilter('All');
    setAmenityFilter('All');
    setSortBy('occupancy');
  }, []);

  const filteredProperties = useMemo(() => {
    return permittedProperties
      .filter((p) => {
        if (activeTab === 'My Property' && currentUser.role === 'property_agent') {
          if (!currentUser.assignedPropertyIds.includes(p.id)) return false;
        }
        if (statusFilter !== 'All' && p.listingStatus !== statusFilter) return false;
        if (categoryFilter !== 'All' && p.category !== categoryFilter) return false;
        if (!matchesBhkFilter(p.bedroomsRange, bhkFilter)) return false;
        if (countryFilter !== 'All' && p.country !== countryFilter) return false;
        if (cityFilter !== 'All' && p.city !== cityFilter) return false;
        const propHealth = propertyHealthById[p.id];
        if (healthFilter === '90+' && (propHealth === null || propHealth < 90)) return false;
        if (healthFilter === '95+' && (propHealth === null || propHealth < 95)) return false;
        if (availabilityFilter === 'hasVacant' && p.vacantUnits <= 0) return false;
        if (availabilityFilter === 'highOcc' && p.occupancyRate < 90) return false;
        if (amenityFilter !== 'All' && !p.amenities.includes(amenityFilter)) return false;
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          return (
            p.name.toLowerCase().includes(q) ||
            p.nameAr.includes(searchQuery) ||
            p.id.toLowerCase().includes(q) ||
            p.area.toLowerCase().includes(q) ||
            p.city.toLowerCase().includes(q) ||
            p.propertyType.toLowerCase().includes(q) ||
            p.bedroomsRange.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'occupancy') return b.occupancyRate - a.occupancyRate;
        if (sortBy === 'health') return (propertyHealthById[b.id] ?? -1) - (propertyHealthById[a.id] ?? -1);
        if (sortBy === 'units') return b.totalUnits - a.totalUnits;
        return a.monthlyRentMin - b.monthlyRentMin;
      });
  }, [
    permittedProperties,
    activeTab,
    currentUser,
    statusFilter,
    categoryFilter,
    bhkFilter,
    countryFilter,
    cityFilter,
    healthFilter,
    availabilityFilter,
    amenityFilter,
    propertyHealthById,
    searchQuery,
    sortBy,
  ]);

  const selectedProperty: PropertyRecord | null = useMemo(() => {
    return (
      filteredProperties.find((p) => p.id === selectedPropertyId) ??
      filteredProperties[0] ??
      null
    );
  }, [filteredProperties, selectedPropertyId]);

  const selectedIndex = useMemo(() => {
    if (!selectedProperty) return -1;
    return filteredProperties.findIndex((p) => p.id === selectedProperty.id);
  }, [filteredProperties, selectedProperty]);

  const moveCamera = useCallback((lat: number, lng: number, zoom: number) => {
    setCameraTarget({ center: { lat, lng }, zoom, seq: Date.now() });
  }, []);

  const scrollSidebarToProperty = useCallback((propId: string) => {
    cardRefs.current[propId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, []);

  const handleSelectCard = useCallback(
    (prop: PropertyRecord) => {
      setSelectedPropertyId(prop.id);
      setPreviewOpen(true);
      moveCamera(prop.lat, prop.lng, 15);
    },
    [setSelectedPropertyId, moveCamera]
  );

  const handleMarkerClick = useCallback(
    (propId: string) => {
      setSelectedPropertyId(propId);
      setPreviewOpen(true);
      scrollSidebarToProperty(propId);
    },
    [setSelectedPropertyId, scrollSidebarToProperty]
  );

  const handleClusterFocus = useCallback(
    (firstPropertyId: string) => {
      setSelectedPropertyId(firstPropertyId);
      setPreviewOpen(true);
      scrollSidebarToProperty(firstPropertyId);
    },
    [setSelectedPropertyId, scrollSidebarToProperty]
  );

  const handleStepProperty = useCallback(
    (direction: -1 | 1) => {
      if (filteredProperties.length === 0) return;
      const baseIndex = selectedIndex >= 0 ? selectedIndex : 0;
      const nextIndex = (baseIndex + direction + filteredProperties.length) % filteredProperties.length;
      const nextProp = filteredProperties[nextIndex];
      if (!nextProp) return;
      setSelectedPropertyId(nextProp.id);
      setPreviewOpen(true);
      scrollSidebarToProperty(nextProp.id);
      moveCamera(nextProp.lat, nextProp.lng, Math.max(currentZoom, 15));
    },
    [filteredProperties, selectedIndex, setSelectedPropertyId, scrollSidebarToProperty, moveCamera, currentZoom]
  );

  const qarSummary = useMemo(() => computeFinancialSummaryByCurrency(ledger, 'QAR'), [ledger]);
  const aedSummary = useMemo(() => computeFinancialSummaryByCurrency(ledger, 'AED'), [ledger]);

  return (
    <div className="space-y-4">
      {/* Explorer Header Bar */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl">
          {(['Overview', 'My Property', 'Analytics', 'Cashflow', 'Customers'] as ExplorerTab[]).map(
            (tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab
                    ? 'bg-white text-[#142B49] shadow-sm'
                    : 'text-[#68778B] hover:text-[#17283F]'
                }`}
              >
                {tab}
              </button>
            )
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl">
            {(
              currentUser.role === 'tenant'
                ? (['Clusters', 'Apartments'] as MapDisplayMode[])
                : (['Clusters', 'Apartments', 'Building Health'] as MapDisplayMode[])
            ).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  setMapMode(mode);
                  if (mode === 'Clusters') {
                    moveCamera(25.25, 53.3, 7);
                  }
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  mapMode === mode
                    ? 'bg-[#142B49] text-white'
                    : 'text-[#68778B] hover:text-[#17283F]'
                }`}
              >
                {mode === 'Clusters' ? (
                  <Layers className="w-3.5 h-3.5" />
                ) : mode === 'Building Health' ? (
                  <Activity className="w-3.5 h-3.5" />
                ) : (
                  <Building2 className="w-3.5 h-3.5" />
                )}
                <span>{mode}</span>
              </button>
            ))}
          </div>

          <div className="flex lg:hidden items-center gap-1 p-1 bg-[#F5F6F8] rounded-xl">
            <button
              type="button"
              onClick={() => setMobileView('list')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                mobileView === 'list' ? 'bg-white text-[#142B49] shadow-sm' : 'text-[#68778B]'
              }`}
            >
              <List className="w-3.5 h-3.5" /> Properties
            </button>
            <button
              type="button"
              onClick={() => setMobileView('map')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1 whitespace-nowrap shrink-0 ${
                mobileView === 'map' ? 'bg-white text-[#142B49] shadow-sm' : 'text-[#68778B]'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" /> Map Interface
            </button>
          </div>
        </div>
      </div>

      {/* Contextual Secondary Tabs */}
      {activeTab === 'Analytics' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <div className="text-xs text-[#68778B]">Portfolio Average Occupancy</div>
            <div className="text-2xl font-display font-bold text-[#17283F] tabular-nums mt-1">
              {(
                filteredProperties.reduce((s, p) => s + p.occupancyRate, 0) /
                Math.max(1, filteredProperties.length)
              ).toFixed(1)}
              %
            </div>
          </div>
          <div>
            <div className="text-xs text-[#68778B]">Total Occupied / Vacant Units</div>
            <div className="text-2xl font-display font-bold text-[#17283F] tabular-nums mt-1">
              {filteredProperties.reduce((s, p) => s + p.occupiedUnits, 0)} /{' '}
              {filteredProperties.reduce((s, p) => s + p.vacantUnits, 0)}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#68778B]">Geospatial Markets Active</div>
            <div className="text-2xl font-display font-bold text-[#17283F] mt-1">
              Doha · Lusail · Dubai
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Cashflow' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0]">
            <div className="text-xs font-semibold text-[#142B49]">Qatar Portfolio Cashflow (QAR)</div>
            <div className="mt-2 grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div>
                <div className="text-[#68778B]">Collected</div>
                <div className="font-bold text-[#21966A] mt-0.5">{formatCurrency(qarSummary.rentCollected, 'QAR', language)}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Expenses</div>
                <div className="font-bold text-[#17283F] mt-0.5">
                  {formatCurrency(qarSummary.operatingExpenses + qarSummary.maintenanceExpenses, 'QAR', language)}
                </div>
              </div>
              <div>
                <div className="text-[#68778B]">NOI</div>
                <div className="font-bold text-[#142B49] mt-0.5">{formatCurrency(qarSummary.netOperatingIncome, 'QAR', language)}</div>
              </div>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0]">
            <div className="text-xs font-semibold text-[#142B49]">UAE Portfolio Cashflow (AED)</div>
            <div className="mt-2 grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div>
                <div className="text-[#68778B]">Collected</div>
                <div className="font-bold text-[#21966A] mt-0.5">{formatCurrency(aedSummary.rentCollected, 'AED', language)}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Expenses</div>
                <div className="font-bold text-[#17283F] mt-0.5">
                  {formatCurrency(aedSummary.operatingExpenses + aedSummary.maintenanceExpenses, 'AED', language)}
                </div>
              </div>
              <div>
                <div className="text-[#68778B]">NOI</div>
                <div className="font-bold text-[#142B49] mt-0.5">{formatCurrency(aedSummary.netOperatingIncome, 'AED', language)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'Customers' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6">
          <h4 className="text-sm font-semibold text-[#17283F] mb-3">Active Portfolio Tenancies</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {leases.map((l) => (
              <div key={l.id} className="p-3.5 rounded-xl border border-[#E5EAF0] flex items-center justify-between">
                <div>
                  <div className="font-semibold text-[#17283F]">{l.tenantName}</div>
                  <div className="text-[#68778B] mt-0.5">{l.propertyId} · Unit {l.unitNumber}</div>
                </div>
                <StatusText status={l.status} />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Split Explorer: Properties Left + Map Interface Right */}
      <div dir="ltr" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch min-h-[640px]">
        {/* Left Synchronized Property List & Filters (5/12 cols) */}
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className={`lg:col-span-5 bg-white border border-[#E5EAF0] rounded-2xl flex flex-col overflow-hidden max-h-[700px] ${
            mobileView === 'map' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-4 border-b border-[#E5EAF0] space-y-2.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#68778B]">
              <span className="font-semibold text-[#17283F]">
                Properties ({filteredProperties.length} of {permittedProperties.length})
              </span>
              <div className="flex items-center gap-2">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#142B49] hover:text-[#C5A46D] transition-colors whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
                <span className="tabular-nums">
                  {mapMode === 'Clusters' ? 'Auto-Clustered' : 'All Pins'} · z{currentZoom}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-[#68778B] absolute top-3 start-3" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search West Bay, DIFC, City Walk, 2 BHK..."
                  className="w-full ps-9 pe-3 py-2 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                aria-label="Toggle convenient filters"
                className={`px-2.5 py-2 rounded-xl border transition-colors inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                  showFilters || activeExtraFilterCount > 0
                    ? 'bg-[#142B49] text-white border-[#142B49]'
                    : 'border-[#E5EAF0] text-[#68778B] hover:text-[#17283F]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Filters{activeExtraFilterCount > 0 ? ` (${activeExtraFilterCount})` : ''}</span>
              </button>
            </div>

            {/* Portfolio Category Filter: Residence, Commercial, Mixed Portfolios */}
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#68778B]">
                Portfolio Type
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {PORTFOLIO_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategoryFilter(opt.value)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      categoryFilter === opt.value
                        ? 'bg-[#142B49] text-white'
                        : 'bg-[#F5F6F8] text-[#68778B] hover:text-[#17283F]'
                    }`}
                  >
                    {language === 'ar' ? opt.labelAr : opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bedroom Configuration Filter: 1 BHK, 2 BHK, 3 BHK, 4 BHK+ */}
            <div className="space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#68778B]">
                Configuration (BHK)
              </div>
              <div className="flex flex-wrap items-center gap-1">
                {BHK_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setBhkFilter(opt.value)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      bhkFilter === opt.value
                        ? 'bg-[#C5A46D] text-[#142B49]'
                        : 'bg-[#F5F6F8] text-[#68778B] hover:text-[#17283F]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Listing Status Filter */}
            <div className="flex flex-wrap items-center gap-1">
              {(['All', 'For Rent', 'For Sale', 'Under Construction'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-[#203B5C] text-white'
                      : 'bg-[#F5F6F8] text-[#68778B] hover:text-[#17283F]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Convenient Additional Filters */}
            {showFilters && (
              <div className="pt-2.5 border-t border-[#E5EAF0] grid grid-cols-2 gap-2">
                <select
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value as 'All' | 'Qatar' | 'UAE')}
                  aria-label="Filter by jurisdiction"
                  className="px-2.5 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg text-[#17283F]"
                >
                  <option value="All">All Jurisdictions</option>
                  <option value="Qatar">Qatar (QAR)</option>
                  <option value="UAE">UAE (AED)</option>
                </select>
                <select
                  value={cityFilter}
                  onChange={(e) =>
                    setCityFilter(e.target.value as 'All' | 'Doha' | 'Lusail' | 'Al Wakrah' | 'Dubai')
                  }
                  aria-label="Filter by city"
                  className="px-2.5 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg text-[#17283F]"
                >
                  <option value="All">All Cities</option>
                  <option value="Doha">Doha</option>
                  <option value="Lusail">Lusail</option>
                  <option value="Al Wakrah">Al Wakrah</option>
                  <option value="Dubai">Dubai</option>
                </select>
                <select
                  value={healthFilter}
                  onChange={(e) => setHealthFilter(e.target.value as HealthFilter)}
                  aria-label="Filter by property health"
                  className="px-2.5 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg text-[#17283F]"
                >
                  <option value="All">All Property Health</option>
                  <option value="95+">Health 95%+ (Optimal)</option>
                  <option value="90+">Health 90%+ (Low Maint.)</option>
                </select>
                <select
                  value={availabilityFilter}
                  onChange={(e) => setAvailabilityFilter(e.target.value as AvailabilityFilter)}
                  aria-label="Filter by availability"
                  className="px-2.5 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg text-[#17283F]"
                >
                  <option value="All">All Availability</option>
                  <option value="hasVacant">Vacant Units Ready</option>
                  <option value="highOcc">High Occupancy (90%+)</option>
                </select>
                <select
                  value={amenityFilter}
                  onChange={(e) => setAmenityFilter(e.target.value)}
                  aria-label="Filter by amenity"
                  className="px-2.5 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg text-[#17283F]"
                >
                  <option value="All">All Amenities</option>
                  <option value="Pool">Pool</option>
                  <option value="Gym">Gym</option>
                  <option value="Parking">Parking</option>
                  <option value="Balcony">Balcony</option>
                  <option value="Garden">Garden</option>
                  <option value="Reception">Concierge / Reception</option>
                  <option value="Security">24/7 Security</option>
                </select>
                <select
                  value={sortBy}
                  onChange={(e) =>
                    setSortBy(e.target.value as 'occupancy' | 'health' | 'units' | 'rent')
                  }
                  aria-label="Sort properties"
                  className="px-2.5 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg text-[#17283F]"
                >
                  <option value="occupancy">Sort: Occupancy</option>
                  <option value="health">Sort: Property Health</option>
                  <option value="units">Sort: Total Units</option>
                  <option value="rent">Sort: Starting Rent</option>
                </select>
              </div>
            )}
          </div>

          <div className="p-3 space-y-2.5 overflow-y-auto flex-1">
            {filteredProperties.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <div className="text-xs text-[#68778B]">
                  No properties match your active filters.
                </div>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-3 py-1.5 text-xs font-semibold text-[#142B49] bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg hover:border-[#142B49] inline-flex items-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset All Filters</span>
                  </button>
                )}
              </div>
            ) : (
              filteredProperties.map((prop) => {
                const isSelected = selectedProperty?.id === prop.id;
                const isHovered = hoveredPropertyId === prop.id;
                const isWishlisted = wishlistPropertyIds.includes(prop.id);
                return (
                  <div
                    key={prop.id}
                    ref={(el) => {
                      cardRefs.current[prop.id] = el;
                    }}
                    onClick={() => handleSelectCard(prop)}
                    onMouseEnter={() => setHoveredPropertyId(prop.id)}
                    onMouseLeave={() => setHoveredPropertyId(null)}
                    className={`group rounded-xl border p-3 transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[#142B49] ring-2 ring-[#C5A46D]/30 bg-[#142B49]/[0.03] shadow-sm'
                        : isHovered
                        ? 'border-[#C5A46D] bg-[#C5A46D]/[0.04]'
                        : 'border-[#E5EAF0] bg-white hover:border-[#142B49]/40'
                    }`}
                  >
                    <div className="flex gap-3">
                      <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 bg-[#E5EAF0]">
                        <img
                          src={prop.images[0]}
                          alt={prop.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-mono-data text-[#68778B]">
                            {prop.id} · {getPortfolioDisplayLabel(prop.category, language)} · {prop.bedroomsRange}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleWishlist(prop.id);
                            }}
                            aria-label="Toggle wishlist"
                            className="text-[#68778B] hover:text-[#D94B4B]"
                          >
                            <Heart
                              className={`w-3.5 h-3.5 ${isWishlisted ? 'fill-[#D94B4B] text-[#D94B4B]' : ''}`}
                            />
                          </button>
                        </div>
                        <h4 className="text-xs font-display font-bold text-[#17283F] truncate mt-0.5">
                          {language === 'ar' ? prop.nameAr : prop.name}
                        </h4>
                        <p className="text-[11px] text-[#68778B] truncate">
                          {prop.propertyType} · {prop.area}, {prop.city}
                        </p>
                        <div className="text-[11px] font-semibold text-[#142B49] tabular-nums mt-0.5">
                          From {formatCurrency(prop.monthlyRentMin, prop.currency, language)} / mo
                        </div>

                        <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                          <span className="text-[#17283F] font-medium">
                            {prop.occupiedUnits}/{prop.totalUnits} Occ · {prop.vacantUnits} Avail
                          </span>
                          <span className="font-bold text-[#142B49]">{prop.occupancyRate}%</span>
                        </div>

                        <div className="mt-1.5 h-1.5 w-full bg-[#E5EAF0] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#142B49] rounded-full transition-all duration-300"
                            style={{ width: `${prop.occupancyRate}%` }}
                          />
                        </div>

                        {/* Building Health Bar (Operational Indicator — never defaults Unknown to Healthy) */}
                        {(() => {
                          const healthInfo = healthAssessmentById[prop.id];
                          const hScore = healthInfo?.score ?? null;
                          const hStatus = healthInfo?.status ?? 'Unknown';
                          const barColor =
                            hStatus === 'Healthy'
                              ? 'bg-[#21966A]'
                              : hStatus === 'Attention Required'
                              ? 'bg-[#E5AA32]'
                              : hStatus === 'Critical'
                              ? 'bg-[#D94B4B]'
                              : 'bg-[#68778B]';
                          const textColor =
                            hStatus === 'Healthy'
                              ? 'text-[#21966A]'
                              : hStatus === 'Attention Required'
                              ? 'text-[#E5AA32]'
                              : hStatus === 'Critical'
                              ? 'text-[#D94B4B]'
                              : 'text-[#68778B]';
                          return (
                            <>
                              <div className="mt-2 flex items-center justify-between text-[11px] tabular-nums">
                                <span className="text-[#17283F] font-medium">Property Health</span>
                                <span className={`font-bold ${textColor}`}>
                                  {hScore !== null ? `${hScore}% · ${hStatus}` : 'Insufficient Data'}
                                </span>
                              </div>
                              <div className="mt-1.5 h-1.5 w-full bg-[#E5EAF0] rounded-full overflow-hidden">
                                <div
                                  className={`h-full ${barColor} rounded-full transition-all duration-300`}
                                  style={{ width: `${hScore !== null ? hScore : 15}%` }}
                                />
                              </div>
                            </>
                          );
                        })()}

                        <div className="mt-2 flex items-center justify-between">
                          <StatusText status={prop.listingStatus} />
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenPropertyDetailModal(prop.id);
                            }}
                            className="text-[11px] font-semibold text-[#142B49] hover:underline"
                          >
                            Details
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Right Interactive Google Map Interface (7/12 cols) */}
        <div
          dir={language === 'ar' ? 'rtl' : 'ltr'}
          className={`lg:col-span-7 relative bg-[#E9EEF4] border border-[#E5EAF0] rounded-2xl overflow-hidden h-[540px] lg:h-[700px] ${
            mobileView === 'list' ? 'hidden lg:block' : 'block'
          }`}
        >
          {!GOOGLE_MAPS_API_KEY ? (
            <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#F5F6F8]">
              <MapPin className="w-8 h-8 text-[#142B49] mb-3" />
              <h4 className="text-sm font-display font-bold text-[#17283F]">
                Google Maps API Key Not Available
              </h4>
              <p className="text-xs text-[#68778B] max-w-md mt-1">
                Configure VITE_GOOGLE_MAPS_API_KEY in your environment settings to display the interactive Google Maps property explorer.
              </p>
            </div>
          ) : (
            <APIProvider
              apiKey={GOOGLE_MAPS_API_KEY}
              libraries={['marker']}
              language={language}
              region="QA"
            >
              <GoogleMapCanvas
                filteredProperties={filteredProperties}
                selectedProperty={selectedProperty}
                hoveredPropertyId={hoveredPropertyId}
                mapMode={mapMode}
                healthMap={healthAssessmentById}
                cameraTarget={cameraTarget}
                onSelectProperty={handleMarkerClick}
                onHoverProperty={setHoveredPropertyId}
                onClusterFocus={handleClusterFocus}
                onZoomChange={setCurrentZoom}
              />
            </APIProvider>
          )}

          {/* Map Interface Icon Badge (Top Right of Map) */}
          <div className="absolute top-3 end-3 z-[20] px-3 py-1.5 bg-white/95 backdrop-blur border border-[#E5EAF0] rounded-xl shadow-sm inline-flex items-center gap-1.5 text-xs font-semibold text-[#142B49] whitespace-nowrap pointer-events-none">
            <MapIcon className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>{language === 'ar' ? 'واجهة الخريطة' : 'Map Interface'}</span>
          </div>

          {/* Building Health Map Layer Legend */}
          {mapMode === 'Building Health' && (
            <div className="absolute top-14 end-3 z-[20] px-3 py-2 bg-white/95 backdrop-blur border border-[#E5EAF0] rounded-xl shadow-sm text-[11px] space-y-1">
              <div className="font-bold text-[#142B49]">Building Health Layer</div>
              <div className="flex items-center gap-1.5 text-[#17283F]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#21966A]" /> Healthy (80–100%)
              </div>
              <div className="flex items-center gap-1.5 text-[#17283F]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#E5AA32]" /> Attention Required
              </div>
              <div className="flex items-center gap-1.5 text-[#17283F]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#D94B4B]" /> Critical
              </div>
              <div className="flex items-center gap-1.5 text-[#17283F]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#68778B]" /> Unknown / Insufficient Data
              </div>
            </div>
          )}

          {/* Quick Region Jump Controls */}
          <div className="absolute top-3 start-3 z-[20] flex flex-wrap gap-1.5 max-w-[75%]">
            <button
              type="button"
              onClick={() => moveCamera(25.25, 53.3, 7)}
              className="px-3 py-1.5 text-xs font-semibold bg-white/95 backdrop-blur border border-[#E5EAF0] rounded-xl text-[#142B49] shadow-sm hover:bg-white whitespace-nowrap shrink-0"
            >
              GCC Overview
            </button>
            <button
              type="button"
              onClick={() => moveCamera(25.321, 51.531, 11)}
              className="px-3 py-1.5 text-xs font-semibold bg-white/95 backdrop-blur border border-[#E5EAF0] rounded-xl text-[#142B49] shadow-sm hover:bg-white whitespace-nowrap shrink-0"
            >
              Focus Doha / Lusail
            </button>
            <button
              type="button"
              onClick={() => moveCamera(25.14, 55.2, 11)}
              className="px-3 py-1.5 text-xs font-semibold bg-white/95 backdrop-blur border border-[#E5EAF0] rounded-xl text-[#142B49] shadow-sm hover:bg-white whitespace-nowrap shrink-0"
            >
              Focus Dubai Marina / Downtown
            </button>
          </div>

          {/* Floating / Synchronized Property Preview Card */}
          <AnimatePresence>
            {selectedProperty && previewOpen && (
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                className="absolute bottom-4 start-4 end-4 sm:end-auto sm:w-[400px] z-[20] bg-white/98 backdrop-blur-md border border-[#E5EAF0] rounded-2xl shadow-xl p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono-data text-[#68778B]">
                      {selectedProperty.id} · {selectedProperty.currency} · {selectedIndex + 1}/{filteredProperties.length}
                    </div>
                    <h4 className="text-sm font-display font-bold text-[#17283F] truncate">
                      {language === 'ar' ? selectedProperty.nameAr : selectedProperty.name}
                    </h4>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStepProperty(-1)}
                      className="p-1 rounded-lg text-[#68778B] hover:text-[#142B49] hover:bg-[#F5F6F8]"
                      aria-label="Previous property"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepProperty(1)}
                      className="p-1 rounded-lg text-[#68778B] hover:text-[#142B49] hover:bg-[#F5F6F8]"
                      aria-label="Next property"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewOpen(false)}
                      className="p-1 rounded-lg text-[#68778B] hover:text-[#17283F]"
                      aria-label="Close property preview"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 mb-3">
                  <img
                    src={selectedProperty.images[0]}
                    alt={selectedProperty.name}
                    referrerPolicy="no-referrer"
                    className="col-span-2 h-28 w-full object-cover rounded-xl"
                  />
                  <img
                    src={selectedProperty.images[1] ?? selectedProperty.images[0]}
                    alt={`${selectedProperty.name} interior`}
                    referrerPolicy="no-referrer"
                    className="col-span-1 h-28 w-full object-cover rounded-xl"
                  />
                </div>

                <p className="text-xs text-[#68778B] flex items-center gap-1.5 truncate mb-3">
                  <MapPin className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
                  <span className="truncate">{selectedProperty.address}</span>
                </p>

                <div className="grid grid-cols-4 gap-2 py-2.5 border-y border-[#E5EAF0] text-center text-[11px] tabular-nums mb-3">
                  <div>
                    <div className="text-[#68778B]">Units</div>
                    <div className="font-bold text-[#17283F]">{selectedProperty.totalUnits}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Occupied</div>
                    <div className="font-bold text-[#21966A]">{selectedProperty.occupiedUnits}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Vacant</div>
                    <div className="font-bold text-[#17283F]">{selectedProperty.vacantUnits}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Beds</div>
                    <div className="font-bold text-[#17283F]">{selectedProperty.bedroomsRange}</div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <StatusText status={selectedProperty.listingStatus} />
                  <button
                    type="button"
                    onClick={() => setOpenPropertyDetailModal(selectedProperty.id)}
                    className="px-3.5 py-2 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View Full Property Details</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {selectedProperty && !previewOpen && (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="absolute bottom-4 start-4 z-[20] px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl shadow-lg inline-flex items-center gap-2"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Show Preview: {selectedProperty.name}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

