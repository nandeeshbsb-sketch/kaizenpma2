import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  Building2,
  CheckCircle2,
  Heart,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Search,
  Send,
  Share2,
  ShieldCheck,
  Star,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { EmptyState, Modal, StatusText } from '../ui/Primitives';
import type { BrokerProfile } from '../../types/pma';

export const BrokerDirectory: React.FC = () => {
  const {
    currentUser,
    brokers,
    properties,
    units,
    selectedBrokerId,
    setSelectedBrokerId,
    setOpenPropertyDetailModal,
    wishlistUnitIds,
    contactAgentForUnit,
    ownerSharePropertyWithAgent,
    agentProposeTenantForMandate,
    agentMandates,
    navigateTo,
    addToast,
    language,
  } = useApp();

  const isTenant = currentUser.role === 'tenant';
  const isOwner = currentUser.role === 'owner';
  const isAgent = currentUser.role === 'property_agent';

  const tenantJurisdiction = useMemo<'Qatar' | 'UAE'>(() => {
    const tenantProp = properties.find((p) => currentUser.assignedPropertyIds.includes(p.id));
    return tenantProp?.country ?? 'Qatar';
  }, [properties, currentUser.assignedPropertyIds]);

  const ownerProperties = useMemo(
    () => (isOwner ? filterPropertiesByRole(properties, currentUser) : []),
    [isOwner, properties, currentUser]
  );

  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState<'All' | 'Qatar' | 'UAE'>('All');

  // Owner Share Property Modal State
  const [shareModalBroker, setShareModalBroker] = useState<BrokerProfile | null>(null);
  const [sharePropertyId, setSharePropertyId] = useState<string>(ownerProperties[0]?.id ?? 'QAT-PROP-001');
  const [shareUnitId, setShareUnitId] = useState<string>('');
  const [shareRent, setShareRent] = useState<number>(9500);
  const [shareProfile, setShareProfile] = useState<string>('Corporate / Long-Term Resident');
  const [shareNotes, setShareNotes] = useState<string>('');

  // Tenant Contact Modal State (optional follow-up message after auto-saving to wishlist)
  const [contactModalContext, setContactModalContext] = useState<{
    brokerId: string;
    brokerName: string;
    propertyId: string;
    propertyName: string;
    unitId: string;
    unitNumber: string;
    currency: 'QAR' | 'AED';
    monthlyRent: number;
  } | null>(null);
  const [tenantContactNote, setTenantContactNote] = useState('');

  // Property Agent Tenant-Finder Proposal Modal State
  const [proposeMandateId, setProposeMandateId] = useState<string | null>(null);
  const [candName, setCandName] = useState('Omar Al-Sulaiti (Demo)');
  const [candEmail, setCandEmail] = useState('omar.sulaiti@corporate.example');
  const [candPhone, setCandPhone] = useState('+974 5541 9920');
  const [candNotes, setCandNotes] = useState('Verified corporate salary certificate and 12-month cheque readiness.');

  const getAgentMetrics = (broker: BrokerProfile) => {
    const agentProps = properties.filter((p) => broker.assignedPropertyIds.includes(p.id));
    const totalUnitsManaged = agentProps.reduce((sum, p) => sum + p.totalUnits, 0);
    const occupiedUnitsManaged = agentProps.reduce((sum, p) => sum + p.occupiedUnits, 0);
    const occupancyAchievedPct =
      totalUnitsManaged > 0 ? Number(((occupiedUnitsManaged / totalUnitsManaged) * 100).toFixed(1)) : 0;
    return {
      agentProps,
      totalUnitsManaged,
      occupiedUnitsManaged,
      occupancyAchievedPct,
    };
  };

  const filteredBrokers = useMemo(() => {
    return brokers.filter((b) => {
      if (isTenant && b.primaryRegion !== tenantJurisdiction) return false;
      if (!isTenant && regionFilter !== 'All' && b.primaryRegion !== regionFilter) return false;
      if (query.trim()) {
        const q = query.toLowerCase();
        const agentProps = properties.filter((p) => b.assignedPropertyIds.includes(p.id));
        return (
          b.name.toLowerCase().includes(q) ||
          b.nameAr.includes(query) ||
          b.brokerage.toLowerCase().includes(q) ||
          b.licenceNumber.toLowerCase().includes(q) ||
          b.locations.some((loc) => loc.toLowerCase().includes(q)) ||
          agentProps.some((p) => p.name.toLowerCase().includes(q) || p.area.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [brokers, isTenant, tenantJurisdiction, regionFilter, query, properties]);

  const activeBroker = useMemo(() => {
    if (selectedBrokerId) {
      const matched = filteredBrokers.find((b) => b.id === selectedBrokerId);
      if (matched) return matched;
    }
    return filteredBrokers[0] ?? null;
  }, [filteredBrokers, selectedBrokerId]);

  const activeMetrics = activeBroker ? getAgentMetrics(activeBroker) : null;

  const visibleMandates = useMemo(() => {
    if (isOwner) return agentMandates.filter((m) => m.ownerId === currentUser.ownerId);
    return agentMandates;
  }, [agentMandates, isOwner, currentUser.ownerId]);

  const openShareModal = (broker: BrokerProfile) => {
    const firstProp = ownerProperties[0];
    setSharePropertyId(firstProp?.id ?? 'QAT-PROP-001');
    const firstVacant = units.find((u) => u.propertyId === firstProp?.id && u.status === 'Vacant');
    setShareUnitId(firstVacant?.id ?? '');
    setShareRent(firstVacant?.monthlyRent ?? firstProp?.monthlyRentMin ?? 9000);
    setShareNotes('');
    setShareModalBroker(broker);
  };

  const unitsForShareProp = useMemo(
    () => units.filter((u) => u.propertyId === sharePropertyId),
    [units, sharePropertyId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-semibold text-[#C5A46D]">
            {isTenant
              ? `Jurisdiction Filter Active: ${tenantJurisdiction} · Licensed Property Agents`
              : isOwner
                ? 'Owner Agent Network · Tenant Sourcing & Portfolio Mandates'
                : 'Property Agent Ecosystem · Directory & Tenant-Finder Mandates'}
          </div>
          <h2 className="text-xl font-display font-bold text-[#17283F] mt-0.5">
            {language === 'ar'
              ? 'وكلاء العقارات والملفات المهنية'
              : isTenant
                ? `Property Agents in ${tenantJurisdiction}`
                : isOwner
                  ? 'Property Agents & Tenant Sourcing'
                  : 'Broker Directory & Professional Profiles'}
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            {isTenant
              ? `Showing verified agents operating in your ${tenantJurisdiction} jurisdiction. Click Contact on any unit to message the agent and save it automatically to your wishlist.`
              : isOwner
                ? 'Inspect every agent’s licence ID, managed properties, performance, and occupancy results. Share property details with any agent to source qualified tenants.'
                : 'Agent profiles with licence credentials, managed properties, verified success rates, and occupied unit metrics.'}
          </p>
        </div>

        {!isTenant && (
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl w-fit">
            {(['All', 'Qatar', 'UAE'] as const).map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => setRegionFilter(region)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  regionFilter === region
                    ? 'bg-[#142B49] text-white'
                    : 'text-[#68778B] hover:text-[#17283F]'
                }`}
              >
                {region === 'All' ? 'All GCC' : region}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative max-w-md flex-1">
          <Search className="w-4 h-4 text-[#68778B] absolute top-3 start-3.5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search agent name, licence ID, property, area..."
            className="w-full ps-10 pe-3.5 py-2.5 text-xs bg-white border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
          />
        </div>
        {isTenant && (
          <button
            type="button"
            onClick={() => navigateTo('wishlist')}
            className="px-4 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] rounded-xl text-[#142B49] hover:border-[#142B49] inline-flex items-center gap-2 w-fit"
          >
            <Heart className="w-3.5 h-3.5 fill-[#D94B4B] text-[#D94B4B]" />
            <span>Saved Units in Wishlist ({wishlistUnitIds.length})</span>
          </button>
        )}
      </div>

      {filteredBrokers.length === 0 ? (
        <EmptyState
          title="No Property Agents Found"
          description="No agent profiles match your search or jurisdiction criteria."
          actionLabel="Reset Search"
          onAction={() => {
            setQuery('');
            setRegionFilter('All');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Agent Directory Cards */}
          <div className="lg:col-span-5 space-y-3">
            {filteredBrokers.map((b) => {
              const selected = activeBroker?.id === b.id;
              const metrics = getAgentMetrics(b);
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setSelectedBrokerId(b.id)}
                  className={`w-full text-start p-4 rounded-2xl border transition-all space-y-3 ${
                    selected
                      ? 'bg-white border-[#142B49] ring-2 ring-[#C5A46D]/30 shadow-sm'
                      : 'bg-white border-[#E5EAF0] hover:border-[#142B49]/40'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={b.avatarUrl}
                        alt={b.name}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-xl object-cover border border-[#E5EAF0] shrink-0"
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-display font-bold text-[#17283F] truncate">
                          {language === 'ar' ? b.nameAr : b.name}
                        </h3>
                        <p className="text-xs text-[#68778B] truncate">
                          {language === 'ar' ? b.designationAr : b.designation}
                        </p>
                        <div className="text-[11px] font-mono-data text-[#142B49] mt-0.5 truncate">
                          Licence: {b.licenceNumber}
                        </div>
                      </div>
                    </div>
                    <StatusText status={b.licenceStatus} />
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5EAF0] text-[11px] tabular-nums">
                    <div>
                      <div className="text-[#68778B]">Properties</div>
                      <div className="font-bold text-[#17283F]">
                        {metrics.agentProps.length} ({metrics.totalUnitsManaged} units)
                      </div>
                    </div>
                    <div>
                      <div className="text-[#68778B]">Performance</div>
                      <div className="font-bold text-[#21966A]">
                        {b.verifiedSuccessRate !== null ? `${b.verifiedSuccessRate}%` : 'Pending'}
                      </div>
                    </div>
                    <div>
                      <div className="text-[#68778B]">Occupied</div>
                      <div className="font-bold text-[#142B49]">
                        {metrics.occupiedUnitsManaged}/{metrics.totalUnitsManaged} ({metrics.occupancyAchievedPct}%)
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* RIGHT: Selected Agent Full Profile + Properties / Units + Owner Share Actions */}
          {activeBroker && activeMetrics && (
            <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5">
              {/* Profile Header with Avatar */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-4 border-b border-[#E5EAF0]">
                <div className="flex items-start gap-4 min-w-0">
                  <img
                    src={activeBroker.avatarUrl}
                    alt={activeBroker.name}
                    referrerPolicy="no-referrer"
                    className="w-16 h-16 rounded-2xl object-cover border border-[#E5EAF0] shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-data text-[#68778B]">
                      <span>{activeBroker.id}</span>
                      <span>·</span>
                      <span>{activeBroker.primaryRegion} Jurisdiction</span>
                    </div>
                    <h3 className="text-lg font-display font-bold text-[#17283F] mt-0.5">
                      {language === 'ar' ? activeBroker.nameAr : activeBroker.name}
                    </h3>
                    <p className="text-xs text-[#68778B]">
                      {activeBroker.brokerage} · {activeBroker.association}
                    </p>
                    <div className="mt-1 inline-flex items-center gap-2 text-xs font-mono-data font-semibold text-[#142B49]">
                      <ShieldCheck className="w-3.5 h-3.5 text-[#C5A46D]" />
                      <span>Licence ID: {activeBroker.licenceNumber}</span>
                      <span className="text-[#68778B] font-normal">· Exp {activeBroker.licenceExpiry}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-start sm:items-end gap-2 shrink-0">
                  <StatusText status={activeBroker.licenceStatus} />
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => openShareModal(activeBroker)}
                      className="px-3.5 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>Contact & Share Property</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 4 Key Performance & Occupancy Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Properties Under Agent</div>
                  <div className="font-bold text-[#17283F] mt-0.5">
                    {activeMetrics.agentProps.length} Buildings
                  </div>
                  <div className="text-[11px] text-[#68778B]">{activeMetrics.totalUnitsManaged} total units</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Performance Rate</div>
                  <div className="font-bold text-[#21966A] mt-0.5">
                    {activeBroker.verifiedSuccessRate !== null
                      ? `${activeBroker.verifiedSuccessRate}% Success`
                      : 'Pending'}
                  </div>
                  <div className="text-[11px] text-[#68778B]">
                    {activeBroker.verifiedTransactions} verified leases
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Portfolio Occupied</div>
                  <div className="font-bold text-[#142B49] mt-0.5">
                    {activeMetrics.occupiedUnitsManaged} / {activeMetrics.totalUnitsManaged} Units
                  </div>
                  <div className="text-[11px] text-[#21966A] font-semibold">
                    {activeMetrics.occupancyAchievedPct}% Occupied
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Client Rating</div>
                  <div className="font-bold text-[#17283F] mt-0.5">
                    {activeBroker.ownerRating ?? '—'} Owner · {activeBroker.tenantRating ?? '—'} Tenant
                  </div>
                  <div className="text-[11px] text-[#68778B]">{activeBroker.experienceYears} yrs exp</div>
                </div>
              </div>

              {/* Occupancy Progress Bar */}
              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#17283F]">
                    Occupancy Made Across Managed Portfolio
                  </span>
                  <span className="font-bold text-[#21966A] tabular-nums">
                    {activeMetrics.occupiedUnitsManaged} Occupied / {activeMetrics.totalUnitsManaged} Total Units (
                    {activeMetrics.occupancyAchievedPct}%)
                  </span>
                </div>
                <div className="w-full h-2.5 bg-white rounded-full overflow-hidden border border-[#E5EAF0]">
                  <div
                    className="h-full bg-[#21966A] rounded-full transition-all"
                    style={{ width: `${Math.min(100, activeMetrics.occupancyAchievedPct)}%` }}
                  />
                </div>
              </div>

              {/* Contact Info */}
              <div className="p-3.5 rounded-xl border border-[#E5EAF0] flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-[#68778B]">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="w-3.5 h-3.5 text-[#142B49]" />
                    <span dir="ltr" className="font-mono-data text-[#17283F]">{activeBroker.email}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-[#142B49]" />
                    <span dir="ltr" className="font-mono-data text-[#17283F]">{activeBroker.phone}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#C5A46D]" />
                    <span>{activeBroker.locations.join(' · ')}</span>
                  </span>
                </div>
              </div>

              {/* Properties & Units Under This Agent */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-display font-bold text-sm text-[#17283F] inline-flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#142B49]" />
                    <span>Properties & Units Under {activeBroker.name} ({activeMetrics.agentProps.length})</span>
                  </span>
                  {isTenant && (
                    <span className="text-[11px] text-[#21966A] font-medium">
                      Click Contact on any unit to automatically save to Wishlist
                    </span>
                  )}
                </div>

                <div className="space-y-3">
                  {activeMetrics.agentProps.map((prop) => {
                    const propUnits = units.filter((u) => u.propertyId === prop.id);
                    return (
                      <div key={prop.id} className="p-4 rounded-xl border border-[#E5EAF0] space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <img
                              src={prop.images[0]}
                              alt={prop.name}
                              referrerPolicy="no-referrer"
                              className="w-14 h-12 rounded-lg object-cover border border-[#E5EAF0] shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-[11px] font-mono-data text-[#68778B]">
                                {prop.id} · {prop.category} · {prop.area}, {prop.city}
                              </div>
                              <div className="text-sm font-bold text-[#17283F] truncate">
                                {language === 'ar' ? prop.nameAr : prop.name}
                              </div>
                              <div className="text-[11px] text-[#21966A] font-semibold tabular-nums">
                                {prop.occupiedUnits}/{prop.totalUnits} units occupied ({prop.occupancyRate}%)
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => setOpenPropertyDetailModal(prop.id)}
                            className="px-3 py-1.5 text-xs font-semibold bg-[#F5F6F8] hover:bg-[#E5EAF0] text-[#142B49] rounded-lg shrink-0"
                          >
                            Property Details
                          </button>
                        </div>

                        {propUnits.length > 0 && (
                          <div className="space-y-1.5 pt-2 border-t border-[#E5EAF0]">
                            {propUnits.map((u) => {
                              const inWishlist = wishlistUnitIds.includes(u.id);
                              return (
                                <div
                                  key={u.id}
                                  className="p-2.5 rounded-lg bg-[#F5F6F8] flex flex-wrap items-center justify-between gap-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-mono-data font-bold text-[#17283F]">
                                      Unit {u.unitNumber}
                                    </span>
                                    <span className="text-[#68778B]">
                                      · {u.bedrooms}BR · {u.areaSqm} m²
                                    </span>
                                    <span className="font-semibold text-[#142B49] tabular-nums">
                                      · {formatCurrency(u.monthlyRent, u.currency, language)}/mo
                                    </span>
                                    <StatusText status={u.status} />
                                  </div>

                                  {isTenant && (
                                    <div className="flex items-center gap-2">
                                      {inWishlist && (
                                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#D94B4B]">
                                          <Heart className="w-3.5 h-3.5 fill-[#D94B4B] text-[#D94B4B]" />
                                          <span>Saved in Wishlist</span>
                                        </span>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          contactAgentForUnit(activeBroker.id, prop.id, u.id);
                                          setTenantContactNote(
                                            `Interested in Unit ${u.unitNumber} at ${prop.name} (${formatCurrency(u.monthlyRent, u.currency, language)}/mo). Please arrange viewing details.`
                                          );
                                          setContactModalContext({
                                            brokerId: activeBroker.id,
                                            brokerName: activeBroker.name,
                                            propertyId: prop.id,
                                            propertyName: prop.name,
                                            unitId: u.id,
                                            unitNumber: u.unitNumber,
                                            currency: u.currency,
                                            monthlyRent: u.monthlyRent,
                                          });
                                        }}
                                        className="px-3 py-1.5 text-xs font-semibold bg-[#142B49] text-white rounded-lg hover:bg-[#203B5C] inline-flex items-center gap-1"
                                      >
                                        <MessageSquare className="w-3 h-3" />
                                        <span>Contact</span>
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Reviews */}
              <div className="space-y-2.5 pt-2 border-t border-[#E5EAF0]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#17283F] inline-flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#C5A46D]" />
                    <span>Verified Owner & Tenant Reviews</span>
                  </span>
                  <span className="text-[#68778B]">{activeBroker.successRatePeriod}</span>
                </div>
                {activeBroker.reviews.length === 0 ? (
                  <div className="p-3 rounded-xl bg-[#F5F6F8] text-xs text-[#68778B]">
                    No verified feedback published yet for this demonstration profile.
                  </div>
                ) : (
                  activeBroker.reviews.map((rev) => (
                    <div key={rev.id} className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#17283F]">
                          {rev.reviewerName} · {rev.reviewerType}
                        </span>
                        <span className="inline-flex items-center gap-1 font-bold text-[#142B49] tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-[#C5A46D] text-[#C5A46D]" />
                          {rev.rating.toFixed(1)}
                        </span>
                      </div>
                      <p className="text-[#68778B]">{rev.comment}</p>
                      <div className="text-[11px] text-[#68778B] font-mono-data">
                        {rev.propertyId} · {rev.date}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Owner & Property Agent Shared Property Mandates Section (Tenant Sourcing Loop) */}
      {(isOwner || isAgent) && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-display font-bold text-[#17283F] inline-flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-[#C5A46D]" />
                <span>
                  {isOwner
                    ? 'Shared Property Details & Agent Tenant-Finder Mandates'
                    : 'Owner Property Mandates — Find Qualified Tenants'}
                </span>
              </h3>
              <p className="text-xs text-[#68778B] mt-0.5">
                {isOwner
                  ? 'Track property mandates shared with Property Agents and review tenants they source for your units.'
                  : 'Properties shared directly by Owners seeking a qualified tenant. Propose a verified tenant back to the Owner.'}
              </p>
            </div>
          </div>

          {visibleMandates.length === 0 ? (
            <div className="p-4 rounded-xl bg-[#F5F6F8] text-xs text-[#68778B]">
              No property mandates shared yet. {isOwner ? 'Click "Contact & Share Property" on any agent profile above to begin.' : ''}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleMandates.map((m) => (
                <div key={m.id} className="p-4 rounded-xl border border-[#E5EAF0] space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-data font-semibold text-[#142B49]">
                      {m.id} · {m.propertyName} {m.unitNumber ? `(Unit ${m.unitNumber})` : ''}
                    </span>
                    <StatusText
                      status={m.status === 'Shared — Sourcing Tenant' ? 'Under Review' : 'Approved'}
                    />
                  </div>
                  <div className="text-[#68778B]">
                    {isOwner ? `Assigned Agent: ${m.brokerName}` : `Owner: ${m.ownerName}`} · Shared {m.sharedAt}
                  </div>
                  <div className="flex flex-wrap gap-3 text-[11px] tabular-nums text-[#17283F]">
                    <span>
                      Target Rent: <strong>{formatCurrency(m.targetMonthlyRent, m.currency, language)}/mo</strong>
                    </span>
                    <span>· Profile: {m.preferredTenantProfile}</span>
                  </div>
                  {m.notes && <p className="text-[#68778B]">{m.notes}</p>}

                  {m.proposedTenant ? (
                    <div className="p-3 rounded-lg bg-[#21966A]/[0.06] border border-[#21966A]/30 space-y-1">
                      <div className="font-semibold text-[#21966A] inline-flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Tenant Found by Agent: {m.proposedTenant.name}</span>
                      </div>
                      <div className="text-[#17283F] font-mono-data text-[11px]">
                        {m.proposedTenant.email} · {m.proposedTenant.phone}
                      </div>
                      <div className="text-[#68778B]">{m.proposedTenant.agentNotes}</div>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => navigateTo('leasing')}
                          className="mt-1 px-3 py-1 bg-[#142B49] text-white font-semibold rounded-lg"
                        >
                          Proceed to Leasing & Onboarding →
                        </button>
                      )}
                    </div>
                  ) : (
                    isAgent && (
                      <div className="pt-1">
                        <button
                          type="button"
                          onClick={() => setProposeMandateId(m.id)}
                          className="px-3.5 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg hover:bg-[#203B5C] inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Find & Propose Tenant</span>
                        </button>
                      </div>
                    )
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tenant Contact & Auto-Wishlist Confirmation Modal */}
      <Modal
        open={Boolean(contactModalContext)}
        onClose={() => setContactModalContext(null)}
        title={`Contact ${contactModalContext?.brokerName ?? 'Property Agent'}`}
        subtitle={
          contactModalContext
            ? `${contactModalContext.propertyName} · Unit ${contactModalContext.unitNumber} · Saved to Wishlist`
            : undefined
        }
        maxWidthClass="max-w-lg"
      >
        {contactModalContext && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#21966A]/10 border border-[#21966A]/30 text-[#21966A] font-medium flex items-center gap-2">
              <Heart className="w-4 h-4 fill-[#D94B4B] text-[#D94B4B] shrink-0" />
              <span>
                Unit <strong>{contactModalContext.unitNumber}</strong> has been automatically saved to your Tenant Wishlist!
              </span>
            </div>

            <div>
              <label className="block font-semibold text-[#17283F] mb-1">
                Optional Note for Agent ({contactModalContext.brokerName})
              </label>
              <textarea
                rows={3}
                value={tenantContactNote}
                onChange={(e) => setTenantContactNote(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setContactModalContext(null);
                  navigateTo('wishlist');
                }}
                className="px-3.5 py-2 font-semibold bg-[#F5F6F8] text-[#142B49] rounded-xl hover:bg-[#E5EAF0]"
              >
                Open Wishlist & Reservations
              </button>
              <button
                type="button"
                onClick={() => {
                  contactAgentForUnit(
                    contactModalContext.brokerId,
                    contactModalContext.propertyId,
                    contactModalContext.unitId,
                    tenantContactNote
                  );
                  setContactModalContext(null);
                }}
                className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send Message</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Owner Share Property Details Modal */}
      <Modal
        open={Boolean(shareModalBroker)}
        onClose={() => setShareModalBroker(null)}
        title={`Contact & Share Property Details`}
        subtitle={shareModalBroker ? `Agent: ${shareModalBroker.name} (${shareModalBroker.licenceNumber})` : undefined}
        maxWidthClass="max-w-lg"
      >
        {shareModalBroker && (
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-[#17283F] mb-1">Select Your Property</label>
              <select
                value={sharePropertyId}
                onChange={(e) => {
                  const nextPropId = e.target.value;
                  setSharePropertyId(nextPropId);
                  const firstU = units.find((u) => u.propertyId === nextPropId && u.status === 'Vacant');
                  setShareUnitId(firstU?.id ?? '');
                  const p = ownerProperties.find((item) => item.id === nextPropId);
                  setShareRent(firstU?.monthlyRent ?? p?.monthlyRentMin ?? 9000);
                }}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              >
                {ownerProperties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} · {p.name} ({p.vacantUnits} vacant units · {p.currency})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#17283F] mb-1">Unit (Optional)</label>
                <select
                  value={shareUnitId}
                  onChange={(e) => {
                    setShareUnitId(e.target.value);
                    const u = units.find((item) => item.id === e.target.value);
                    if (u) setShareRent(u.monthlyRent);
                  }}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                >
                  <option value="">All Available / General Property Mandate</option>
                  {unitsForShareProp.map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unitNumber} ({u.bedrooms}BR · {u.status})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#17283F] mb-1">Target Monthly Rent</label>
                <input
                  type="number"
                  value={shareRent}
                  onChange={(e) => setShareRent(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-[#17283F] mb-1">Preferred Tenant Profile</label>
              <input
                type="text"
                value={shareProfile}
                onChange={(e) => setShareProfile(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#17283F] mb-1">Property Details & Instructions</label>
              <textarea
                rows={3}
                value={shareNotes}
                onChange={(e) => setShareNotes(e.target.value)}
                placeholder="Share floorplan highlights, viewing hours, lease duration preferences..."
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShareModalBroker(null)}
                className="px-3.5 py-2 font-semibold bg-[#F5F6F8] text-[#17283F] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  ownerSharePropertyWithAgent({
                    brokerId: shareModalBroker.id,
                    propertyId: sharePropertyId,
                    unitId: shareUnitId || undefined,
                    targetMonthlyRent: shareRent,
                    preferredTenantProfile: shareProfile,
                    notes:
                      shareNotes.trim() ||
                      `Owner shared property specifications for ${sharePropertyId} to source a qualified tenant.`,
                  });
                  setShareModalBroker(null);
                }}
                className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Share Property Details</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Property Agent Propose Found Tenant Modal */}
      <Modal
        open={Boolean(proposeMandateId)}
        onClose={() => setProposeMandateId(null)}
        title="Propose Qualified Tenant to Owner"
        subtitle={proposeMandateId ? `Mandate Ref: ${proposeMandateId}` : undefined}
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-[#17283F] mb-1">Prospective Tenant Name</label>
            <input
              type="text"
              value={candName}
              onChange={(e) => setCandName(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-[#17283F] mb-1">Email</label>
              <input
                type="email"
                value={candEmail}
                onChange={(e) => setCandEmail(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#17283F] mb-1">Phone</label>
              <input
                type="text"
                value={candPhone}
                onChange={(e) => setCandPhone(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold text-[#17283F] mb-1">Qualification Summary</label>
            <textarea
              rows={2}
              value={candNotes}
              onChange={(e) => setCandNotes(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setProposeMandateId(null)}
              className="px-3.5 py-2 font-semibold bg-[#F5F6F8] text-[#17283F] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (!proposeMandateId) return;
                if (!candName.trim()) {
                  addToast('warning', 'Enter the candidate tenant name.');
                  return;
                }
                agentProposeTenantForMandate({
                  mandateId: proposeMandateId,
                  tenantName: candName,
                  tenantEmail: candEmail,
                  tenantPhone: candPhone,
                  agentNotes: candNotes,
                });
                setProposeMandateId(null);
              }}
              className="px-4 py-2 font-semibold bg-[#21966A] text-white rounded-xl hover:bg-[#1a7c58]"
            >
              Send Tenant Proposal to Owner
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
