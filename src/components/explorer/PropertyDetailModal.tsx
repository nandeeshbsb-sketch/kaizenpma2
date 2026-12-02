import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  MapPin,
  Maximize2,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { galleryImageVariants } from '../../motion/variants';
import {
  buildProfitabilityTrendSeries,
  computePropertyBuildingHealth,
  computePropertyProfitabilityList,
} from '../../services/intelligenceEngine';
import { downloadProfitabilityPdfReport } from '../../utils/pdfExport';
import { Modal, StatusText } from '../ui/Primitives';

export const PropertyDetailModal: React.FC = () => {
  const {
    openPropertyDetailModal,
    setOpenPropertyDetailModal,
    properties,
    brokers,
    units,
    ledger,
    utilities,
    assets,
    workOrders,
    pmSchedules,
    inspections,
    currentUser,
    language,
    navigateTo,
    setSelectedBrokerId,
    addToast,
  } = useApp();

  const [imgIndex, setImgIndex] = useState(0);
  const [fullscreenOpen, setFullscreenOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'financials'>('overview');
  const [granularity, setGranularity] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');

  const property = properties.find((p) => p.id === openPropertyDetailModal) ?? null;

  const canViewFinancials = ['company_admin', 'owner', 'property_agent'].includes(currentUser.role);
  const canViewOwnerDetails = ['company_admin', 'property_agent', 'owner'].includes(currentUser.role);

  const profDetail = useMemo(() => {
    if (!property || !canViewFinancials) return null;
    return (
      computePropertyProfitabilityList([property], ledger, utilities, units, {
        currency: property.currency,
        propertyId: property.id,
      })[0] ?? null
    );
  }, [property, canViewFinancials, ledger, utilities, units]);

  const trendSeries = useMemo(() => {
    if (!property || !canViewFinancials) return [];
    return buildProfitabilityTrendSeries(
      ledger,
      utilities,
      [property.id],
      property.currency,
      granularity
    );
  }, [property, canViewFinancials, ledger, utilities, granularity]);

  const unitRevenueBreakdown = useMemo(() => {
    if (!property || !canViewFinancials) return [];
    const propLedger = ledger.filter(
      (e) => e.propertyId === property.id && (e.type === 'Rent Payment' || e.type === 'Rent Charge')
    );
    const byUnit = new Map<string, { unit: string; billed: number; collected: number }>();
    propLedger.forEach((e) => {
      const cur = byUnit.get(e.unitNumber) ?? { unit: e.unitNumber, billed: 0, collected: 0 };
      cur.billed += e.amountBilled;
      cur.collected += e.amountPaid;
      byUnit.set(e.unitNumber, cur);
    });
    return Array.from(byUnit.values());
  }, [property, canViewFinancials, ledger]);

  const buildingHealth = useMemo(() => {
    if (!property || currentUser.role === 'tenant') return null;
    return computePropertyBuildingHealth(property.id, assets, workOrders, pmSchedules, inspections);
  }, [property, currentUser.role, assets, workOrders, pmSchedules, inspections]);

  if (!property) return null;

  const assignedBroker = brokers.find((b) => b.id === property.assignedBrokerId);
  const propertyUnits = units.filter((u) => u.propertyId === property.id);

  const images = property.images;
  const safeIndex = imgIndex % images.length;

  const handleOpenBrokerProfile = () => {
    if (!assignedBroker) return;
    setOpenPropertyDetailModal(null);
    setSelectedBrokerId(assignedBroker.id);
    if (currentUser.role === 'property_agent') {
      navigateTo('brokerDirectory');
    } else if (currentUser.role === 'owner' || currentUser.role === 'tenant') {
      navigateTo('propertyAgents');
    }
  };

  return (
    <>
      <Modal
        open={Boolean(property)}
        onClose={() => {
          setImgIndex(0);
          setActiveTab('overview');
          setOpenPropertyDetailModal(null);
        }}
        title={language === 'ar' ? property.nameAr : property.name}
        subtitle={`${property.id} · ${property.propertyType} · ${property.area}, ${property.city}`}
        maxWidthClass="max-w-5xl"
      >
        {canViewFinancials && (
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-[#E5EAF0]">
            <div className="flex gap-1 p-1 bg-[#F5F6F8] rounded-xl text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3 py-1.5 font-semibold rounded-lg ${
                  activeTab === 'overview' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                }`}
              >
                Overview & Gallery
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('financials')}
                className={`px-3 py-1.5 font-semibold rounded-lg inline-flex items-center gap-1.5 ${
                  activeTab === 'financials' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Property Financial Intelligence</span>
              </button>
            </div>

            {activeTab === 'financials' && profDetail && (
              <button
                type="button"
                onClick={() => {
                  downloadProfitabilityPdfReport({
                    scopeTitle: `${property.id} — ${property.name}`,
                    currency: property.currency,
                    periodLabel: 'FY 2026 Ledger-Derived Profile',
                    scheduledIncome: profDetail.scheduledRentalIncome,
                    collectedRevenue: profDetail.actualRentCollected,
                    outstandingRent: profDetail.outstandingRent,
                    maintenanceCost: profDetail.maintenanceCost,
                    operatingExpenses:
                      profDetail.managementFees +
                      profDetail.utilityExpenses +
                      profDetail.otherOperatingExpenses,
                    netOperatingIncome: profDetail.netOperatingIncome,
                    occupancyRate: profDetail.occupancyRate,
                    rows: [
                      {
                        propertyId: property.id,
                        propertyName: property.name,
                        collected: profDetail.actualRentCollected,
                        expenses: profDetail.totalOperatingExpenses,
                        noi: profDetail.netOperatingIncome,
                        expenseRatio: profDetail.operatingExpenseRatio,
                        vacancyLoss: profDetail.estimatedVacancyLossMonthly,
                      },
                    ],
                  });
                  addToast('success', `Downloaded financial intelligence PDF for ${property.name}.`);
                }}
                className="px-3 py-1.5 text-xs font-semibold bg-[#142B49] text-white rounded-xl inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Download Property Report (PDF)</span>
              </button>
            )}
          </div>
        )}

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT: Gallery + Thumbnails + Amenities */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative h-72 sm:h-80 rounded-2xl overflow-hidden bg-[#142B49]/5 border border-[#E5EAF0]">
                <AnimatePresence mode="wait">
                  <motion.img
                    key={images[safeIndex]}
                    src={images[safeIndex]}
                    alt={`${property.name} photograph ${safeIndex + 1}`}
                    referrerPolicy="no-referrer"
                    variants={galleryImageVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    className="w-full h-full object-cover"
                  />
                </AnimatePresence>

                <button
                  type="button"
                  onClick={() => setImgIndex((prev) => (prev - 1 + images.length) % images.length)}
                  aria-label="Previous image"
                  className="absolute top-1/2 -translate-y-1/2 start-3 p-2 rounded-full bg-white/90 text-[#142B49] shadow hover:bg-white"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setImgIndex((prev) => (prev + 1) % images.length)}
                  aria-label="Next image"
                  className="absolute top-1/2 -translate-y-1/2 end-3 p-2 rounded-full bg-white/90 text-[#142B49] shadow hover:bg-white"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFullscreenOpen(true)}
                  aria-label="Fullscreen gallery"
                  className="absolute bottom-3 end-3 px-3 py-1.5 rounded-lg bg-[#142B49]/85 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#142B49]"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Fullscreen</span>
                </button>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {images.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setImgIndex(i)}
                    className={`w-20 h-14 rounded-lg overflow-hidden border-2 shrink-0 transition-all ${
                      i === safeIndex ? 'border-[#142B49]' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={src} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>

              <div className="pt-2">
                <div className="text-xs font-semibold text-[#17283F] mb-2">Building Amenities</div>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-[#68778B]">
                  {property.amenities.map((am) => (
                    <span key={am} className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D]" />
                      <span>{am}</span>
                    </span>
                  ))}
                </div>
              </div>

              {propertyUnits.length > 0 && (
                <div className="pt-3 border-t border-[#E5EAF0]">
                  <div className="text-xs font-semibold text-[#17283F] mb-2">Sample Unit Register ({propertyUnits.length} tracked)</div>
                  <div className="space-y-1.5">
                    {propertyUnits.map((u) => (
                      <div
                        key={u.id}
                        className="flex items-center justify-between text-xs p-2.5 rounded-lg bg-[#F5F6F8] border border-[#E5EAF0]"
                      >
                        <span className="font-mono-data font-semibold text-[#17283F]">
                          {u.unitNumber} · {u.bedrooms}BR · {u.areaSqm} m²
                        </span>
                        <div className="flex items-center gap-3 tabular-nums">
                          <span className="font-medium text-[#17283F]">
                            {formatCurrency(u.monthlyRent, u.currency, language)}/mo
                          </span>
                          <StatusText status={u.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* RIGHT: Property Information, Specs, Building Health Indicator, Assigned Broker */}
            <div className="lg:col-span-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <StatusText status={property.verificationState} />
                <span className="text-xs font-medium text-[#68778B]">
                  {property.category} · {property.listingStatus}
                </span>
              </div>

              <p className="text-xs text-[#68778B] leading-relaxed">
                {language === 'ar' ? property.descriptionAr : property.description}
              </p>

              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-2 text-xs">
                <div className="flex items-start gap-2 text-[#17283F]">
                  <MapPin className="w-4 h-4 text-[#C5A46D] shrink-0 mt-0.5" />
                  <span>{property.address}</span>
                </div>
                <div className="grid grid-cols-2 gap-y-2 pt-2 border-t border-[#E5EAF0] tabular-nums">
                  <div>
                    <span className="text-[#68778B]">Total Area:</span>{' '}
                    <strong className="text-[#17283F]">{property.areaSqm.toLocaleString()} m²</strong>
                  </div>
                  <div>
                    <span className="text-[#68778B]">Floors:</span>{' '}
                    <strong className="text-[#17283F]">{property.floors}</strong>
                  </div>
                  <div>
                    <span className="text-[#68778B]">Bedrooms:</span>{' '}
                    <strong className="text-[#17283F]">{property.bedroomsRange}</strong>
                  </div>
                  <div>
                    <span className="text-[#68778B]">Bathrooms:</span>{' '}
                    <strong className="text-[#17283F]">{property.bathroomsRange}</strong>
                  </div>
                </div>
              </div>

              <div className="p-3.5 rounded-xl border border-[#E5EAF0] space-y-2 text-xs tabular-nums">
                <div className="font-semibold text-[#17283F]">Occupancy & Performance</div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-[#F5F6F8] rounded-lg">
                    <div className="text-[#68778B]">Total Units</div>
                    <div className="font-bold text-sm text-[#17283F]">{property.totalUnits}</div>
                  </div>
                  <div className="p-2 bg-[#F5F6F8] rounded-lg">
                    <div className="text-[#68778B]">Occupied</div>
                    <div className="font-bold text-sm text-[#21966A]">{property.occupiedUnits}</div>
                  </div>
                  <div className="p-2 bg-[#F5F6F8] rounded-lg">
                    <div className="text-[#68778B]">Vacant</div>
                    <div className="font-bold text-sm text-[#17283F]">{property.vacantUnits}</div>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#68778B]">Occupancy Rate</span>
                  <span className="font-bold text-[#142B49]">{property.occupancyRate}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#68778B]">Rent Range</span>
                  <span className="font-semibold text-[#17283F]">
                    {formatCurrency(property.monthlyRentMin, property.currency, language)} –{' '}
                    {formatCurrency(property.monthlyRentMax, property.currency, language)}
                  </span>
                </div>
              </div>

              {buildingHealth && (
                <div className="p-3.5 rounded-xl border border-[#E5EAF0] text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#17283F] inline-flex items-center gap-1.5">
                      <Activity className="w-3.5 h-3.5 text-[#21966A]" />
                      <span>Building Health Operational Score</span>
                    </span>
                    <span
                      className={`font-bold ${
                        buildingHealth.status === 'Healthy'
                          ? 'text-[#21966A]'
                          : buildingHealth.status === 'Attention Required'
                          ? 'text-[#E5AA32]'
                          : buildingHealth.status === 'Critical'
                          ? 'text-[#D94B4B]'
                          : 'text-[#68778B]'
                      }`}
                    >
                      {buildingHealth.score !== null ? `${buildingHealth.score}/100 · ${buildingHealth.status}` : 'Unknown / Insufficient Data'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#68778B]">{buildingHealth.factorsSummary[0]}</p>
                </div>
              )}

              {canViewOwnerDetails && (
                <div className="p-3.5 rounded-xl border border-[#E5EAF0] text-xs space-y-1">
                  <div className="text-[#68778B]">Authorised Ownership Record</div>
                  <div className="font-semibold text-[#17283F]">{property.ownerName}</div>
                  <div className="font-mono-data text-[11px] text-[#68778B]">Owner ID: {property.ownerId}</div>
                </div>
              )}

              {assignedBroker && (
                <div className="p-3.5 rounded-xl border border-[#E5EAF0] text-xs flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[#68778B] flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-[#C5A46D]" />
                      <span>Assigned Property Agent / Broker</span>
                    </div>
                    <div className="font-semibold text-[#17283F] truncate mt-0.5">
                      {language === 'ar' ? assignedBroker.nameAr : assignedBroker.name}
                    </div>
                    <div className="text-[11px] text-[#68778B]">{assignedBroker.licenceNumber}</div>
                  </div>
                  {['property_agent', 'owner', 'tenant'].includes(currentUser.role) && (
                    <button
                      type="button"
                      onClick={handleOpenBrokerProfile}
                      className="px-3 py-1.5 text-xs font-semibold text-[#142B49] border border-[#142B49] rounded-lg hover:bg-[#142B49] hover:text-white transition-colors inline-flex items-center gap-1 shrink-0"
                    >
                      <span>View Profile</span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* PROPERTY-LEVEL FINANCIAL INTELLIGENCE TAB */}
        {activeTab === 'financials' && profDetail && (
          <div className="space-y-5 text-xs">
            {profDetail.dataCompleteness === 'Insufficient Data' && (
              <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-[#17283F]">
                <strong>Insufficient Ledger Data:</strong> No financial ledger entries have been posted yet for {property.name} ({property.currency}).
                Metrics below reflect current occupancy & asking unit registers only until receipts and vendor invoices are recorded.
              </div>
            )}

            {/* 3 Pillars: Revenue | Expenses | Performance */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 tabular-nums">
              <div className="p-4 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/60 space-y-2">
                <div className="font-display font-bold text-sm text-[#17283F]">Revenue Breakdown</div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Scheduled Rental Income</span>
                  <span className="font-semibold">{formatCurrency(profDetail.scheduledRentalIncome, property.currency, language)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Actual Rent Collected</span>
                  <span className="font-bold text-[#21966A]">{formatCurrency(profDetail.actualRentCollected, property.currency, language)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Other Approved Income</span>
                  <span className="font-semibold">{formatCurrency(profDetail.otherApprovedIncome, property.currency, language)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#E5EAF0]">
                  <span className="text-[#68778B]">Outstanding Rent</span>
                  <span className="font-bold text-[#D94B4B]">{formatCurrency(profDetail.outstandingRent, property.currency, language)}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/60 space-y-2">
                <div className="font-display font-bold text-sm text-[#17283F]">Expenses Breakdown</div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Maintenance & Vendor Invoices</span>
                  <span className="font-semibold">{formatCurrency(profDetail.maintenanceCost, property.currency, language)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Property Management Fees</span>
                  <span className="font-semibold">{formatCurrency(profDetail.managementFees, property.currency, language)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Utilities & Chiller</span>
                  <span className="font-semibold">{formatCurrency(profDetail.utilityExpenses, property.currency, language)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#E5EAF0]">
                  <span className="text-[#68778B]">Other Approved Operating</span>
                  <span className="font-bold text-[#17283F]">{formatCurrency(profDetail.otherOperatingExpenses, property.currency, language)}</span>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-[#142B49]/20 bg-[#142B49]/[0.03] space-y-2">
                <div className="font-display font-bold text-sm text-[#142B49]">Net Performance</div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Net Operating Income (NOI)</span>
                  <span className="font-bold text-[#142B49]">{formatCurrency(profDetail.netOperatingIncome, property.currency, language)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Revenue / Occupied Unit</span>
                  <span className="font-semibold">{formatCurrency(profDetail.revenuePerOccupiedUnit, property.currency, language)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#68778B]">Expense / Unit</span>
                  <span className="font-semibold">{formatCurrency(profDetail.expensePerUnit, property.currency, language)}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-[#E5EAF0]">
                  <span className="text-[#68778B]">OpEx Ratio · Vacancy Loss/mo</span>
                  <span className="font-bold text-[#B57B14]">
                    {profDetail.operatingExpenseRatio.toFixed(1)}% · {formatCurrency(profDetail.estimatedVacancyLossMonthly, property.currency, language)}
                  </span>
                </div>
              </div>
            </div>

            {/* Trend Analysis Chart */}
            <div className="p-4 rounded-xl border border-[#E5EAF0] bg-white space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-display font-bold text-sm text-[#17283F]">
                  Financial Trend Analysis ({property.currency})
                </span>
                <div className="flex gap-1 p-1 bg-[#F5F6F8] rounded-lg">
                  {(['monthly', 'quarterly', 'yearly'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGranularity(g)}
                      className={`px-2.5 py-1 font-semibold rounded-md capitalize ${
                        granularity === g ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              {trendSeries.length === 0 ? (
                <div className="py-10 text-center text-[#68778B]">No historical ledger entries recorded for trend plotting.</div>
              ) : (
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={trendSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} />
                      <Tooltip />
                      <Bar dataKey="collectedRevenue" name="Collected" fill="#142B49" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="totalExpenses" name="Expenses" fill="#C5A46D" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="netOperatingIncome" name="NOI" fill="#21966A" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Revenue by Unit Table */}
            {unitRevenueBreakdown.length > 0 && (
              <div className="border border-[#E5EAF0] rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-[#F5F6F8] font-semibold text-[#17283F]">
                  Revenue by Unit / Ledger Scope ({property.currency})
                </div>
                <div className="divide-y divide-[#E5EAF0] tabular-nums">
                  {unitRevenueBreakdown.map((u) => (
                    <div key={u.unit} className="px-4 py-2.5 flex items-center justify-between">
                      <span className="font-mono-data font-semibold">{u.unit}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-[#68778B]">Scheduled: {formatCurrency(u.billed, property.currency, language)}</span>
                        <span className="font-bold text-[#21966A]">Collected: {formatCurrency(u.collected, property.currency, language)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Fullscreen Lightbox */}
      {fullscreenOpen && (
        <div className="fixed inset-0 z-[70] bg-black/95 flex flex-col items-center justify-center p-4">
          <button
            type="button"
            onClick={() => setFullscreenOpen(false)}
            className="absolute top-5 end-5 p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
            aria-label="Close fullscreen gallery"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={images[safeIndex]}
            alt={property.name}
            referrerPolicy="no-referrer"
            className="max-h-[82vh] max-w-[92vw] object-contain rounded-xl"
          />
          <div className="mt-4 flex items-center gap-4 text-xs text-white/80">
            <button
              type="button"
              onClick={() => setImgIndex((prev) => (prev - 1 + images.length) % images.length)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            >
              Previous
            </button>
            <span>
              {safeIndex + 1} / {images.length}
            </span>
            <button
              type="button"
              onClick={() => setImgIndex((prev) => (prev + 1) % images.length)}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </>
  );
};
