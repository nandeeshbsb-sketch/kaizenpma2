import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  FileSignature,
  FileText,
  Heart,
  Landmark,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { StatusText } from '../ui/Primitives';
import { TenantAIDiscovery } from '../ai/TenantAIDiscovery';
import type { OnboardingContactLog } from '../../types/pma';

const LEASING_22_STEPS = [
  '1. Property Registration',
  '2. Authority Verification',
  '3. Listing Preparation',
  '4. Marketing',
  '5. Enquiry',
  '6. Lead Qualification',
  '7. Viewing',
  '8. Offer',
  '9. Negotiation',
  '10. Owner Approval',
  '11. Tenant Documents',
  '12. Tenant Verification',
  '13. Lease Preparation',
  '14. Lease Review',
  '15. Owner Approval',
  '16. Tenant Approval',
  '17. Signature',
  '18. Applicable Registration',
  '19. Initial Payment & Deposit',
  '20. Move-in Inspection',
  '21. Handover',
  '22. Active Tenancy',
];

export const LeasingAndOnboarding: React.FC<{ initialSubTab?: 'leases' | 'reservations' | 'onboarding' | 'discovery' }> = ({
  initialSubTab = 'leases',
}) => {
  const {
    currentUser,
    leases,
    reservations,
    onboardingRecords,
    properties,
    units,
    wishlistPropertyIds,
    wishlistUnitIds,
    toggleWishlist,
    toggleUnitWishlist,
    createReservation,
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
    updateLeaseRenewal,
    language,
    setOpenPropertyDetailModal,
    addToast,
  } = useApp();

  const isOwner = currentUser.role === 'owner';
  const isCompanyAdmin = currentUser.role === 'company_admin';
  const isTenant = currentUser.role === 'tenant';
  const isOwnerOrAdmin = isOwner || isCompanyAdmin || currentUser.role === 'property_agent';

  const permittedProperties = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );
  const permittedIds = useMemo(
    () => new Set(permittedProperties.map((p) => p.id)),
    [permittedProperties]
  );

  const scopedLeases = useMemo(() => {
    if (isTenant) return leases.filter((l) => l.tenantId === currentUser.tenantId);
    return leases.filter((l) => permittedIds.has(l.propertyId));
  }, [isTenant, leases, currentUser.tenantId, permittedIds]);

  const scopedReservations = useMemo(() => {
    if (isTenant) return reservations.filter((r) => r.tenantId === currentUser.tenantId);
    return reservations.filter((r) => permittedIds.has(r.propertyId));
  }, [isTenant, reservations, currentUser.tenantId, permittedIds]);

  const scopedOnboarding = useMemo(() => {
    if (isTenant) return onboardingRecords.filter((o) => o.tenantId === currentUser.tenantId);
    return onboardingRecords.filter((o) => permittedIds.has(o.propertyId));
  }, [isTenant, onboardingRecords, currentUser.tenantId, permittedIds]);

  const [tab, setTab] = useState<'leases' | 'reservations' | 'onboarding' | 'discovery'>(
    isOwner && initialSubTab === 'discovery' ? 'leases' : initialSubTab
  );
  const vacantUnits = units.filter(
    (u) => u.status === 'Vacant' && (isTenant || permittedIds.has(u.propertyId))
  );
  const [selectedUnitId, setSelectedUnitId] = useState(vacantUnits[0]?.id ?? units[0].id);
  const [moveInDate, setMoveInDate] = useState('2027-01-01');
  const [resNotes, setResNotes] = useState('');
  const [discoverySearch, setDiscoverySearch] = useState('');
  const [discoveryCurrency, setDiscoveryCurrency] = useState<'All' | 'QAR' | 'AED'>('All');

  // Inline form state maps keyed by onboarding ID
  const [visitDates, setVisitDates] = useState<Record<string, string>>({});
  const [visitTimes, setVisitTimes] = useState<Record<string, string>>({});
  const [contactOpen, setContactOpen] = useState<Record<string, boolean>>({});
  const [contactChannel, setContactChannel] = useState<Record<string, OnboardingContactLog['channel']>>({});
  const [contactMessages, setContactMessages] = useState<Record<string, string>>({});
  const [docIdNumber, setDocIdNumber] = useState<Record<string, string>>({});
  const [docIdFile, setDocIdFile] = useState<Record<string, string>>({});
  const [docIncomeFile, setDocIncomeFile] = useState<Record<string, string>>({});
  const [depositRefs, setDepositRefs] = useState<Record<string, string>>({});
  const [govAuthorities, setGovAuthorities] = useState<Record<string, string>>({});
  const [govRefs, setGovRefs] = useState<Record<string, string>>({});
  const [certNames, setCertNames] = useState<Record<string, string>>({});

  const discoverySource = isOwner || isCompanyAdmin ? permittedProperties : properties;
  const filteredDiscovery = discoverySource.filter((p) => {
    if (discoveryCurrency !== 'All' && p.currency !== discoveryCurrency) return false;
    if (discoverySearch.trim()) {
      const q = discoverySearch.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.area.toLowerCase().includes(q) || p.city.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Leasing, Reservations & Tenant Onboarding
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            22-stage controlled leasing lifecycle · Reservation holds never auto-activate tenancy
          </p>
        </div>
        <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
          {(
            [
              ['leases', 'Contracts & 22-Step Flow'],
              ['reservations', 'Reservations / Locking'],
              ['onboarding', 'Onboarding Checklist'],
              ...(!isOwner ? [['discovery', 'Discovery & Wishlist'] as const] : []),
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                tab === id ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'leases' && (
        <div className="space-y-5">
          {/* 22-step pipeline bar */}
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5">
            <h3 className="text-sm font-display font-bold text-[#17283F] mb-3">
              End-to-End 22-Step Leasing Governance Pipeline
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2 text-[11px]">
              {LEASING_22_STEPS.map((st, idx) => (
                <div
                  key={st}
                  className={`p-2 rounded-lg border ${
                    idx < 18
                      ? 'bg-[#142B49]/[0.03] border-[#142B49]/20 text-[#17283F]'
                      : 'bg-[#F5F6F8] border-[#E5EAF0] text-[#68778B]'
                  }`}
                >
                  {st}
                </div>
              ))}
            </div>
          </div>

          {/* Lease Records */}
          <div className="space-y-4">
            {scopedLeases.map((lease) => (
              <div key={lease.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono-data text-[#68778B]">
                      <span>{lease.contractRef}</span>
                      <span>·</span>
                      <span>Version v{lease.version}</span>
                      <span>·</span>
                      <span>{lease.registrationStatus}</span>
                    </div>
                    <h4 className="text-base font-display font-bold text-[#17283F] mt-0.5">
                      {lease.propertyId} · Unit {lease.unitNumber} — {lease.tenantName}
                    </h4>
                  </div>
                  <div className="flex items-center gap-3">
                    <StatusText status={lease.status} />
                    {isOwnerOrAdmin && (
                      <button
                        type="button"
                        onClick={() => updateLeaseRenewal(lease.id)}
                        className="px-3 py-1.5 text-xs font-semibold text-[#142B49] border border-[#142B49] rounded-lg hover:bg-[#142B49] hover:text-white transition-colors inline-flex items-center gap-1.5"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Draft Renewal v{lease.version + 1}</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 p-3.5 rounded-xl bg-[#F5F6F8] text-xs tabular-nums">
                  <div>
                    <div className="text-[#68778B]">Term</div>
                    <div className="font-semibold text-[#17283F]">{lease.startDate} → {lease.endDate}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Monthly Rent</div>
                    <div className="font-semibold text-[#17283F]">{formatCurrency(lease.monthlyRent, lease.currency, language)}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Annual Rent</div>
                    <div className="font-semibold text-[#17283F]">{formatCurrency(lease.annualRent, lease.currency, language)}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Security Deposit</div>
                    <div className="font-semibold text-[#17283F]">{formatCurrency(lease.securityDeposit, lease.currency, language)}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Agent Brokerage Fee</div>
                    <div className="font-semibold text-[#142B49]">
                      {formatCurrency(lease.agentBrokerageFee ?? Math.round(lease.monthlyRent * 0.5), lease.currency, language)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Expiry Alerts</div>
                    <div className="font-semibold text-[#142B49]">{lease.alertIntervalsDays.join(' / ')} days</div>
                  </div>
                </div>

                <div className="text-xs text-[#68778B] space-y-1">
                  <div className="font-semibold text-[#17283F]">Version & Approval History</div>
                  {lease.approvalHistory.map((h, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <FileSignature className="w-3.5 h-3.5 text-[#C5A46D]" />
                      <span className="font-mono-data">{h.date}</span>
                      <span>·</span>
                      <span>{h.actor}: {h.action}</span>
                    </div>
                  ))}
                  <p className="pt-1 text-[11px] italic">
                    Illustrative template only. Not a substitute for a jurisdiction-approved tenancy contract or legal review.
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'reservations' && (
        <div className="space-y-5">
          {isTenant && (
            <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-[#17283F] inline-flex items-center gap-2">
                  <Heart className="w-4 h-4 fill-[#D94B4B] text-[#D94B4B]" />
                  <span>Tenant Wishlist — Saved Units & Properties ({wishlistUnitIds.length} units)</span>
                </h3>
                <span className="text-[11px] text-[#68778B]">
                  Automatically saved when you click Contact on a unit under Property Agents
                </span>
              </div>
              {wishlistUnitIds.length === 0 ? (
                <div className="p-3 rounded-xl bg-[#F5F6F8] text-xs text-[#68778B]">
                  No units saved yet. Browse Property Agents or Property Discovery to save preferred units.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {wishlistUnitIds.map((uId) => {
                    const u = units.find((item) => item.id === uId);
                    if (!u) return null;
                    const prop = properties.find((p) => p.id === u.propertyId);
                    return (
                      <div key={u.id} className="p-3.5 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/60 flex flex-col justify-between gap-2.5 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {prop?.images[0] && (
                              <img
                                src={prop.images[0]}
                                alt={prop.name}
                                referrerPolicy="no-referrer"
                                className="w-11 h-11 rounded-lg object-cover border border-[#E5EAF0] shrink-0"
                              />
                            )}
                            <div className="min-w-0">
                              <div className="font-bold text-[#17283F] truncate">
                                Unit {u.unitNumber} · {prop?.name ?? u.propertyId}
                              </div>
                              <div className="text-[11px] text-[#68778B]">
                                {u.bedrooms}BR · {u.areaSqm} m² · {formatCurrency(u.monthlyRent, u.currency, language)}/mo
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleUnitWishlist(u.id, u.propertyId)}
                            aria-label="Remove unit from wishlist"
                          >
                            <Heart className="w-4 h-4 fill-[#D94B4B] text-[#D94B4B]" />
                          </button>
                        </div>
                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E5EAF0]">
                          <StatusText status={u.status} />
                          {u.status === 'Vacant' && (
                            <button
                              type="button"
                              onClick={() => setSelectedUnitId(u.id)}
                              className="px-2.5 py-1 bg-[#142B49] text-white font-semibold rounded-lg"
                            >
                              Select for Hold
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-display font-bold text-[#17283F]">
              <Lock className="w-4 h-4 text-[#C5A46D]" />
              <span>Request Temporary Unit Hold</span>
            </div>
            <p className="text-xs text-[#68778B]">
              Prevents conflicting reservations. Locking a unit requires Owner approval and never substitutes for a signed tenancy contract.
            </p>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Select Vacant Unit</label>
                <select
                  value={selectedUnitId}
                  onChange={(e) => setSelectedUnitId(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                >
                  {vacantUnits.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.propertyId} · Unit {u.unitNumber} ({u.bedrooms}BR · {formatCurrency(u.monthlyRent, u.currency, language)}/mo)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Proposed Move-In Date</label>
                <input
                  type="date"
                  value={moveInDate}
                  onChange={(e) => setMoveInDate(e.target.value)}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Applicant Notes</label>
                <textarea
                  rows={2}
                  value={resNotes}
                  onChange={(e) => setResNotes(e.target.value)}
                  placeholder="Preferred lease term or corporate sponsorship..."
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  const unit = units.find((u) => u.id === selectedUnitId);
                  if (unit) {
                    createReservation(unit.propertyId, unit.id, moveInDate, resNotes);
                    setResNotes('');
                  }
                }}
                className="w-full py-2.5 font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C]"
              >
                Submit Reservation Request
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-[#17283F]">Reservation & Property Lock Queue ({scopedReservations.length})</h3>
            {scopedReservations.map((res) => {
              const linkedOnb = onboardingRecords.find(
                (o) => o.reservationId === res.id || (o.unitId === res.unitId && o.tenantId === res.tenantId)
              );
              const prop = properties.find((p) => p.id === res.propertyId);
              return (
                <div key={res.id} className="p-4 rounded-xl border border-[#E5EAF0] space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono-data font-semibold text-[#142B49]">
                      {res.id} · {prop?.name ?? res.propertyId} (Unit {res.unitNumber})
                    </span>
                    <div className="flex items-center gap-2">
                      {res.propertyLocked && (
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#21966A]/10 text-[#21966A] font-semibold inline-flex items-center gap-1">
                          <Lock className="w-3 h-3" />
                          <span>Property Locked</span>
                        </span>
                      )}
                      <StatusText status={res.status} />
                    </div>
                  </div>
                  <div className="text-[#68778B]">
                    Applicant: <strong className="text-[#17283F]">{res.tenantName}</strong> · Move-in: {res.proposedMoveIn} · Expires: {res.expiryDate}
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-[#68778B]">
                    <span>
                      Request Verified:{' '}
                      <strong className={res.verifiedByAdminOrOwner ? 'text-[#21966A]' : 'text-[#17283F]'}>
                        {res.verifiedByAdminOrOwner ? `Yes (${res.verifiedAt ?? ''})` : 'Pending'}
                      </strong>
                    </span>
                    <span>
                      Property Visit:{' '}
                      <strong className="text-[#17283F]">
                        {res.visitDate ? `${res.visitDate} · ${res.visitTime ?? ''}` : 'Not booked yet'}
                      </strong>
                    </span>
                    <span className="font-semibold text-[#17283F] tabular-nums">
                      Rent: {formatCurrency(res.monthlyRent, res.currency, language)}/mo
                    </span>
                  </div>
                  {res.notes && <p className="text-[#68778B]">{res.notes}</p>}
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E5EAF0]">
                    {isTenant && !res.propertyLocked && linkedOnb && (
                      <button
                        type="button"
                        onClick={() => lockPropertyByTenant(linkedOnb.id)}
                        className="px-3 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg inline-flex items-center gap-1"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Lock Property (Tenant)</span>
                      </button>
                    )}
                    {isOwnerOrAdmin && linkedOnb && !linkedOnb.requestVerified && (
                      <button
                        type="button"
                        onClick={() => verifyTenantRequest(linkedOnb.id)}
                        className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg inline-flex items-center gap-1"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Verify Tenant Request</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setTab('onboarding')}
                      className="px-3 py-1.5 font-semibold bg-[#F5F6F8] text-[#142B49] hover:bg-[#E5EAF0] rounded-lg"
                    >
                      Open Onboarding Workflow →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          </div>
        </div>
      )}

      {tab === 'onboarding' && (
        <div className="space-y-6">
          {scopedOnboarding.map((rec) => {
            const prop = properties.find((p) => p.id === rec.propertyId);
            const completedCount = rec.steps.filter((s) => s.completed).length;
            const defaultAuthority =
              prop?.country === 'Qatar' ? 'Baladiya Municipal Lease Registry' : 'RERA Ejari / Abu Dhabi Tawtheeq';

            const currentVisitDate = visitDates[rec.id] ?? rec.visitBooking?.date ?? '2026-12-02';
            const currentVisitTime = visitTimes[rec.id] ?? rec.visitBooking?.time ?? '11:00';
            const currentChannel = contactChannel[rec.id] ?? 'Portal Message';
            const currentMessage = contactMessages[rec.id] ?? '';
            const currentIdNo = docIdNumber[rec.id] ?? '29063401829';
            const currentIdDoc = docIdFile[rec.id] ?? 'QID_Passport_FrontBack.pdf';
            const currentIncomeDoc = docIncomeFile[rec.id] ?? 'Employment_Salary_Certificate_2026.pdf';
            const currentDepRef = depositRefs[rec.id] ?? `DEP-2026-${rec.unitNumber}`;
            const currentGovAuth = govAuthorities[rec.id] ?? defaultAuthority;
            const currentGovRef = govRefs[rec.id] ?? `REG-2026-${rec.unitNumber}-884`;
            const currentCertName = certNames[rec.id] ?? `Official_Gov_Registration_Certificate_${rec.unitNumber}.pdf`;

            const readyForActivation =
              rec.contractSigned &&
              rec.securityDepositPaid &&
              rec.governmentRegistered &&
              rec.registrationCertificateSubmitted &&
              !rec.tenancyActivated;

            return (
              <div key={rec.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5">
                {/* Header */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5EAF0]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono-data text-[#68778B]">
                      <span>{rec.id}</span>
                      <span>·</span>
                      <span>{rec.propertyId}</span>
                      <span>·</span>
                      <span>Unit {rec.unitNumber}</span>
                    </div>
                    <h3 className="text-base font-display font-bold text-[#17283F]">
                      {prop ? (language === 'ar' ? prop.nameAr : prop.name) : rec.propertyId} — {rec.tenantName}
                    </h3>
                    <div className="text-xs text-[#68778B] tabular-nums">
                      Rent: {formatCurrency(rec.monthlyRent, rec.currency, language)}/mo · Deposit: {formatCurrency(rec.securityDepositAmount, rec.currency, language)} · Agent Brokerage Fee: <strong className="text-[#142B49]">{formatCurrency(rec.agentBrokerageFee, rec.currency, language)}</strong> · Progress: <strong className="text-[#142B49]">{completedCount} / {rec.steps.length}</strong> automated steps
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    {rec.propertyLocked ? (
                      <div className="px-3.5 py-1.5 rounded-xl bg-[#21966A]/10 border border-[#21966A]/30 text-[#21966A] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Property Locked {rec.lockedAt ? `· ${rec.lockedAt}` : ''}</span>
                      </div>
                    ) : (
                      <div className="px-3.5 py-1.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-[#68778B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Awaiting Tenant Lock</span>
                      </div>
                    )}
                    <StatusText status={rec.tenancyActivated ? 'Active Tenancy' : 'Pending Activation'} />
                  </div>
                </div>

                {/* Role-Gated Interactive Action Stage Controls */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
                  {/* Left Column: Company Admin & Owner Actions */}
                  <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3">
                    <div className="font-display font-bold text-sm text-[#17283F]">
                      Company Admin & Owner Workflow Actions
                    </div>

                    {/* 1. Verify Tenant Request & Contact Tenant */}
                    <div className="flex flex-wrap items-center gap-2">
                      {isOwnerOrAdmin ? (
                        <>
                          {!rec.requestVerified ? (
                            <button
                              type="button"
                              onClick={() => verifyTenantRequest(rec.id)}
                              className="px-3.5 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Verify Tenant Request</span>
                            </button>
                          ) : (
                            <span className="px-3 py-1.5 rounded-xl bg-[#21966A]/10 text-[#21966A] font-semibold inline-flex items-center gap-1.5">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Request Verified ({rec.verifiedAt})</span>
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setContactOpen((prev) => ({ ...prev, [rec.id]: !prev[rec.id] }))}
                            className="px-3.5 py-2 font-semibold bg-white border border-[#E5EAF0] text-[#17283F] hover:border-[#142B49] rounded-xl inline-flex items-center gap-1.5"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#C5A46D]" />
                            <span>Contact Tenant</span>
                          </button>
                        </>
                      ) : (
                        <div className="text-[#68778B]">
                          Request Status:{' '}
                          <strong className={rec.requestVerified ? 'text-[#21966A]' : 'text-[#17283F]'}>
                            {rec.requestVerified ? `Verified by ${rec.verifiedBy}` : 'Pending Owner / Admin verification'}
                          </strong>
                        </div>
                      )}
                    </div>

                    {isOwnerOrAdmin && contactOpen[rec.id] && (
                      <div className="p-3 bg-white rounded-xl border border-[#E5EAF0] space-y-2">
                        <div className="text-[11px] text-[#68778B]">
                          Tenant Contact: <strong className="text-[#17283F]">{rec.tenantPhone}</strong> · {rec.tenantEmail}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select
                            value={currentChannel}
                            onChange={(e) =>
                              setContactChannel({
                                ...contactChannel,
                                [rec.id]: e.target.value as OnboardingContactLog['channel'],
                              })
                            }
                            className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          >
                            <option value="Portal Message">Portal Message</option>
                            <option value="Phone">Phone Call</option>
                            <option value="Email">Email</option>
                          </select>
                          <input
                            type="text"
                            placeholder="Write message or call summary for tenant..."
                            value={currentMessage}
                            onChange={(e) => setContactMessages({ ...contactMessages, [rec.id]: e.target.value })}
                            className="flex-1 min-w-[180px] px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              if (!currentMessage.trim()) {
                                addToast('warning', 'Enter a short message or contact note.');
                                return;
                              }
                              logTenantContact(rec.id, currentChannel, currentMessage.trim());
                              setContactMessages({ ...contactMessages, [rec.id]: '' });
                            }}
                            className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg inline-flex items-center gap-1"
                          >
                            <Send className="w-3 h-3" />
                            <span>Send</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {rec.contactHistory.length > 0 && (
                      <div className="p-2.5 bg-white rounded-xl border border-[#E5EAF0] space-y-1 max-h-24 overflow-y-auto">
                        {rec.contactHistory.map((c) => (
                          <div key={c.id} className="text-[11px] text-[#68778B]">
                            <strong className="text-[#17283F]">{c.channel}</strong> ({c.date}) — {c.message}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* 2. Property Visit Booking (Date & Time) */}
                    <div className="p-3 bg-white rounded-xl border border-[#E5EAF0] space-y-2">
                      <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#142B49]" />
                        <span>Property Visit Booking (Date & Time)</span>
                      </div>
                      {rec.visitBooking ? (
                        <div className="text-[#21966A] font-medium">
                          Booked for {rec.visitBooking.date} at {rec.visitBooking.time} (by {rec.visitBooking.bookedBy})
                        </div>
                      ) : isOwnerOrAdmin ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="date"
                            value={currentVisitDate}
                            onChange={(e) => setVisitDates({ ...visitDates, [rec.id]: e.target.value })}
                            className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <input
                            type="time"
                            value={currentVisitTime}
                            onChange={(e) => setVisitTimes({ ...visitTimes, [rec.id]: e.target.value })}
                            className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() => bookPropertyVisit(rec.id, currentVisitDate, currentVisitTime)}
                            className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg hover:bg-[#203B5C] whitespace-nowrap"
                          >
                            Book Visit
                          </button>
                        </div>
                      ) : (
                        <div className="text-[#68778B]">Awaiting date & time booking from Owner / Company Admin.</div>
                      )}
                    </div>

                    {/* 5. Send Tenancy Contract & 10. Activate Tenancy */}
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      {isOwnerOrAdmin && !rec.contractSent && (
                        <button
                          type="button"
                          disabled={!rec.propertyLocked || !rec.tenantDocumentsSubmitted}
                          onClick={() => sendTenancyContractToTenant(rec.id)}
                          className="px-3.5 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] disabled:opacity-40 inline-flex items-center gap-1.5"
                        >
                          <FileSignature className="w-3.5 h-3.5" />
                          <span>Send Tenancy Contract to Tenant</span>
                        </button>
                      )}
                      {rec.contractSent && (
                        <span className="px-3 py-1.5 rounded-xl bg-white border border-[#E5EAF0] text-[#17283F] font-semibold">
                          Contract Sent: {rec.contractRef}
                        </span>
                      )}

                      {isOwnerOrAdmin && !rec.tenancyActivated && (
                        <button
                          type="button"
                          disabled={!readyForActivation}
                          onClick={() => activateTenantLease(rec.id)}
                          className="px-4 py-2 font-semibold bg-[#21966A] text-white rounded-xl hover:bg-[#1a7c58] disabled:opacity-40 inline-flex items-center gap-1.5"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Activate Tenancy</span>
                        </button>
                      )}
                      {rec.tenancyActivated && (
                        <span className="px-3 py-1.5 rounded-xl bg-[#21966A] text-white font-semibold">
                          Tenancy Activated · {rec.activatedAt}
                        </span>
                      )}
                    </div>
                    {isOwnerOrAdmin && (!rec.propertyLocked || !rec.tenantDocumentsSubmitted) && !rec.contractSent && (
                      <div className="text-[11px] text-[#68778B]">
                        Contract sending unlocks automatically once the tenant locks the property and submits all verification documents.
                      </div>
                    )}
                    {isOwnerOrAdmin && rec.contractSent && !readyForActivation && !rec.tenancyActivated && (
                      <div className="text-[11px] text-[#68778B]">
                        Tenancy Activation unlocks automatically after security deposit, contract signing, government registration, and registration certificate submission complete.
                      </div>
                    )}
                  </div>

                  {/* Right Column: Tenant Side Actions (Read-only visibility for Owner/Admin) */}
                  <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3">
                    <div className="font-display font-bold text-sm text-[#17283F]">
                      Tenant Onboarding Submissions & Execution
                    </div>

                    {/* 3. Property Lock */}
                    <div className="p-3 bg-white rounded-xl border border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#17283F]">Property Lock Status</div>
                        <div className="text-[11px] text-[#68778B]">
                          {rec.propertyLocked
                            ? `Property Locked by ${rec.lockedBy} (${rec.lockedAt})`
                            : 'Tenant locks the property to reserve exclusive onboarding hold'}
                        </div>
                      </div>
                      {!rec.propertyLocked && isTenant && (
                        <button
                          type="button"
                          onClick={() => lockPropertyByTenant(rec.id)}
                          className="px-3.5 py-1.5 bg-[#21966A] text-white font-semibold rounded-lg inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          <span>Lock Property</span>
                        </button>
                      )}
                    </div>

                    {/* 4. Tenant Documents Submission */}
                    <div className="p-3 bg-white rounded-xl border border-[#E5EAF0] space-y-2">
                      <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                        <FileText className="w-3.5 h-3.5 text-[#142B49]" />
                        <span>Tenant Document Pack (ID & Income Proof)</span>
                      </div>
                      {rec.tenantDocumentsSubmitted && rec.submittedDocuments ? (
                        <div className="text-[#21966A] font-medium">
                          Submitted ({rec.submittedDocuments.submittedAt}): ID #{rec.submittedDocuments.idNumber} · {rec.submittedDocuments.idDocName} · {rec.submittedDocuments.incomeDocName}
                        </div>
                      ) : isTenant ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={currentIdNo}
                            onChange={(e) => setDocIdNumber({ ...docIdNumber, [rec.id]: e.target.value })}
                            placeholder="QID / Emirates ID / Passport No."
                            className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <input
                            type="text"
                            value={currentIdDoc}
                            onChange={(e) => setDocIdFile({ ...docIdFile, [rec.id]: e.target.value })}
                            placeholder="ID Document Filename"
                            className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <input
                            type="text"
                            value={currentIncomeDoc}
                            onChange={(e) => setDocIncomeFile({ ...docIncomeFile, [rec.id]: e.target.value })}
                            placeholder="Income / Sponsor Certificate"
                            className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg sm:col-span-2"
                          />
                          <button
                            type="button"
                            disabled={!rec.propertyLocked}
                            onClick={() => submitTenantOnboardingDocs(rec.id, currentIdNo, currentIdDoc, currentIncomeDoc)}
                            className="sm:col-span-2 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg disabled:opacity-40"
                          >
                            Submit All Documents
                          </button>
                        </div>
                      ) : (
                        <div className="text-[#68778B]">Awaiting tenant submission of ID & income documentation.</div>
                      )}
                    </div>

                    {/* 6. Security Deposit + Agent Brokerage Fee & 7. Contract Signing */}
                    <div className="p-3 bg-white rounded-xl border border-[#E5EAF0] space-y-2.5">
                      <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                        <Wallet className="w-3.5 h-3.5 text-[#C5A46D]" />
                        <span>Security Deposit, Agent Brokerage Fee & Contract Signing</span>
                      </div>
                      <div className="p-2.5 rounded-lg bg-[#F5F6F8] border border-[#E5EAF0] space-y-1 text-[11px] tabular-nums">
                        <div className="flex items-center justify-between text-[#68778B]">
                          <span>Security Deposit (1 month rent)</span>
                          <span className="font-semibold text-[#17283F]">
                            {formatCurrency(rec.securityDepositAmount, rec.currency, language)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[#68778B]">
                          <span>
                            Agent Brokerage Fee (50%){rec.assignedAgentName ? ` · ${rec.assignedAgentName}` : ''}
                          </span>
                          <span className="font-semibold text-[#17283F]">
                            {formatCurrency(rec.agentBrokerageFee, rec.currency, language)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between pt-1 border-t border-[#E5EAF0] font-bold text-[#142B49]">
                          <span>Total Payable by Tenant (Deposit + Brokerage Fee)</span>
                          <span>
                            {formatCurrency(rec.securityDepositAmount + rec.agentBrokerageFee, rec.currency, language)}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {rec.securityDepositPaid ? (
                          <span className="text-[#21966A] font-medium">
                            Deposit & Agent Brokerage Fee Paid ({rec.securityDepositRef})
                          </span>
                        ) : isTenant ? (
                          <div className="flex flex-wrap items-center gap-2 w-full">
                            <input
                              type="text"
                              value={currentDepRef}
                              onChange={(e) => setDepositRefs({ ...depositRefs, [rec.id]: e.target.value })}
                              className="flex-1 min-w-[140px] px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg font-mono-data"
                            />
                            <button
                              type="button"
                              disabled={!rec.contractSent}
                              onClick={() => recordSecurityDeposit(rec.id, currentDepRef)}
                              className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg disabled:opacity-40"
                            >
                              Pay Deposit & Brokerage Fee
                            </button>
                          </div>
                        ) : (
                          <span className="text-[#68778B]">
                            Deposit & Brokerage Fee Pending ({formatCurrency(rec.securityDepositAmount + rec.agentBrokerageFee, rec.currency, language)})
                          </span>
                        )}

                        {rec.contractSigned ? (
                          <span className="text-[#21966A] font-medium">· Contract Signed ({rec.signedAt})</span>
                        ) : isTenant ? (
                          <button
                            type="button"
                            disabled={!rec.contractSent}
                            onClick={() => signTenancyContract(rec.id)}
                            className="px-3 py-1.5 bg-[#21966A] text-white font-semibold rounded-lg disabled:opacity-40"
                          >
                            Sign Tenancy Contract
                          </button>
                        ) : (
                          <span className="text-[#68778B]">· Signature Pending</span>
                        )}
                      </div>
                    </div>

                    {/* 8. Government Registration & 9. Registration Certificate Submission */}
                    <div className="p-3 bg-white rounded-xl border border-[#E5EAF0] space-y-2">
                      <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                        <Landmark className="w-3.5 h-3.5 text-[#142B49]" />
                        <span>Government Registration & Certificate Submission (Tenant)</span>
                      </div>
                      {rec.governmentRegistered ? (
                        <div className="text-[#21966A] font-medium">
                          Registered: {rec.govAuthority} · Ref {rec.govRegistrationRef}
                        </div>
                      ) : isTenant ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={currentGovAuth}
                            onChange={(e) => setGovAuthorities({ ...govAuthorities, [rec.id]: e.target.value })}
                            className="flex-1 min-w-[140px] px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <input
                            type="text"
                            value={currentGovRef}
                            onChange={(e) => setGovRefs({ ...govRefs, [rec.id]: e.target.value })}
                            className="w-36 px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg font-mono-data"
                          />
                          <button
                            type="button"
                            disabled={!rec.contractSigned}
                            onClick={() => submitGovernmentRegistration(rec.id, currentGovAuth, currentGovRef)}
                            className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg disabled:opacity-40"
                          >
                            Submit Gov Registration
                          </button>
                        </div>
                      ) : (
                        <div className="text-[#68778B]">Government Registration: Pending tenant submission</div>
                      )}

                      {rec.registrationCertificateSubmitted ? (
                        <div className="text-[#21966A] font-medium">
                          Certificate Submitted: {rec.registrationCertificateName}
                        </div>
                      ) : isTenant ? (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <input
                            type="text"
                            value={currentCertName}
                            onChange={(e) => setCertNames({ ...certNames, [rec.id]: e.target.value })}
                            className="flex-1 min-w-[160px] px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                          />
                          <button
                            type="button"
                            disabled={!rec.governmentRegistered}
                            onClick={() => submitRegistrationCertificate(rec.id, currentCertName)}
                            className="px-3 py-1.5 bg-[#21966A] text-white font-semibold rounded-lg disabled:opacity-40"
                          >
                            Submit Certificate
                          </button>
                        </div>
                      ) : (
                        <div className="text-[#68778B]">Registration Certificate: Pending upload</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Automatic 10-Step Checklist (Auto-updates from real workflow actions above) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-display font-bold text-[#17283F] inline-flex items-center gap-1.5">
                      <ClipboardCheck className="w-4 h-4 text-[#21966A]" />
                      <span>Automated Onboarding Progress Checklist</span>
                    </span>
                    <span className="text-[11px] text-[#68778B]">
                      Automatically updates as each workflow action above completes
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                    {rec.steps.map((st) => (
                      <div
                        key={st.stepNumber}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                          st.completed ? 'bg-[#21966A]/[0.05] border-[#21966A]/35' : 'bg-[#F5F6F8] border-[#E5EAF0]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-[#17283F]">
                            {st.stepNumber}. {language === 'ar' ? st.labelAr : st.label}
                          </div>
                          <div className="text-[11px] text-[#68778B] truncate">
                            {st.completed
                              ? `${st.completedAt ?? 'Completed'}${st.actorNote ? ` · ${st.actorNote}` : ''}`
                              : st.jurisdictionNote
                                ? `Automated · ${st.jurisdictionNote}`
                                : 'Awaiting workflow execution'}
                          </div>
                        </div>
                        {st.completed ? (
                          <CheckCircle2 className="w-4 h-4 text-[#21966A] shrink-0" />
                        ) : (
                          <span className="text-[11px] font-semibold text-[#68778B] shrink-0">Pending</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'discovery' && isTenant ? (
        <TenantAIDiscovery
          onProceedToHold={(unitId) => {
            setSelectedUnitId(unitId);
            setTab('reservations');
          }}
        />
      ) : tab === 'discovery' ? (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={discoverySearch}
              onChange={(e) => setDiscoverySearch(e.target.value)}
              placeholder="Search West Bay, Lusail, Dubai Marina..."
              className="flex-1 px-3.5 py-2 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            />
            <select
              value={discoveryCurrency}
              onChange={(e) => setDiscoveryCurrency(e.target.value as 'All' | 'QAR' | 'AED')}
              className="px-3 py-2 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Markets</option>
              <option value="QAR">Qatar (QAR)</option>
              <option value="AED">UAE (AED)</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredDiscovery.map((prop) => {
              const wishlisted = wishlistPropertyIds.includes(prop.id);
              return (
                <div key={prop.id} className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden flex flex-col justify-between">
                  <div>
                    <img src={prop.images[0]} alt={prop.name} className="w-full h-40 object-cover" />
                    <div className="p-4 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono-data text-[#68778B]">{prop.id}</span>
                        <button type="button" onClick={() => toggleWishlist(prop.id)} aria-label="Wishlist toggle">
                          <Heart className={`w-4 h-4 ${wishlisted ? 'fill-[#D94B4B] text-[#D94B4B]' : 'text-[#68778B]'}`} />
                        </button>
                      </div>
                      <h4 className="text-sm font-bold text-[#17283F]">{prop.name}</h4>
                      <p className="text-[#68778B]">{prop.area}, {prop.city} · {prop.bedroomsRange}</p>
                      <div className="font-semibold text-[#142B49] tabular-nums">
                        From {formatCurrency(prop.monthlyRentMin, prop.currency, language)} / mo
                      </div>
                      {units.some((u) => u.propertyId === prop.id && wishlistUnitIds.includes(u.id)) && (
                        <div className="flex flex-wrap gap-1 pt-1">
                          {units
                            .filter((u) => u.propertyId === prop.id && wishlistUnitIds.includes(u.id))
                            .map((u) => (
                              <span
                                key={u.id}
                                className="px-2 py-0.5 rounded-md bg-[#D94B4B]/10 text-[#D94B4B] text-[10px] font-semibold"
                              >
                                Saved Unit {u.unitNumber}
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="p-4 pt-0 flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOpenPropertyDetailModal(prop.id)}
                      className="flex-1 py-2 text-xs font-semibold bg-[#F5F6F8] text-[#17283F] rounded-xl"
                    >
                      View
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const vac = units.find((u) => u.propertyId === prop.id && u.status === 'Vacant');
                        if (vac) setSelectedUnitId(vac.id);
                        setTab('reservations');
                      }}
                      className="flex-1 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl"
                    >
                      Proceed to Hold
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
};
