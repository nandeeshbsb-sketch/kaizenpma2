import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  BarChart3,
  CheckSquare,
  Download,
  ExternalLink,
  Info,
  Layers,
  RotateCcw,
  Sparkles,
  Square,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  buildProfitabilityTrendSeries,
  computePropertyProfitabilityList,
  generateProfitabilityInsights,
} from '../../services/intelligenceEngine';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { downloadProfitabilityPdfReport } from '../../utils/pdfExport';
import { KPICard, StatusText } from '../ui/Primitives';
import type { CurrencyCode } from '../../types/pma';

export const FinancialsAndProfitability: React.FC = () => {
  const {
    currentUser,
    properties,
    ledger,
    utilities,
    units,
    subscriptions,
    language,
    setOpenPropertyDetailModal,
    addToast,
  } = useApp();

  const isAdmin = currentUser.role === 'company_admin';
  const isOwner = currentUser.role === 'owner';

  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>('QAR');
  const [tab, setTab] = useState<
    'profitability' | 'comparison' | 'ledger' | 'utilities' | 'benchmarking' | 'subscriptions'
  >('profitability');
  const [granularity, setGranularity] = useState<'monthly' | 'quarterly' | 'yearly'>('monthly');

  // Multi-Dimensional Portfolio Filters
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [areaFilter, setAreaFilter] = useState<string>('All');
  const [propertyFilter, setPropertyFilter] = useState<string>('All');
  const [unitFilter, setUnitFilter] = useState<string>('All');
  const [ownerFilter, setOwnerFilter] = useState<string>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [occupancyFilter, setOccupancyFilter] = useState<'All' | 'High (85%+)' | 'Has Vacancy'>('All');
  const [dateFrom, setDateFrom] = useState<string>('2026-01');
  const [dateTo, setDateTo] = useState<string>('2026-12');

  const [compareIds, setCompareIds] = useState<string[]>([]);

  const rolePermittedAllProps = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );

  const currencyBaseProps = useMemo(
    () => rolePermittedAllProps.filter((p) => p.currency === selectedCurrency),
    [rolePermittedAllProps, selectedCurrency]
  );

  const availableCities = useMemo(
    () => Array.from(new Set(currencyBaseProps.map((p) => p.city))),
    [currencyBaseProps]
  );
  const availableAreas = useMemo(
    () => Array.from(new Set(currencyBaseProps.map((p) => p.area))),
    [currencyBaseProps]
  );
  const availableOwners = useMemo(() => {
    const map = new Map<string, string>();
    currencyBaseProps.forEach((p) => map.set(p.ownerId, p.ownerName));
    return Array.from(map.entries());
  }, [currencyBaseProps]);

  const availableUnitNumbers = useMemo(() => {
    const allowedIds = new Set(currencyBaseProps.map((p) => p.id));
    return Array.from(
      new Set(
        ledger
          .filter((l) => l.currency === selectedCurrency && allowedIds.has(l.propertyId))
          .map((l) => l.unitNumber)
      )
    );
  }, [ledger, selectedCurrency, currencyBaseProps]);

  const propertyDetails = useMemo(
    () =>
      computePropertyProfitabilityList(rolePermittedAllProps, ledger, utilities, units, {
        currency: selectedCurrency,
        country: selectedCurrency === 'QAR' ? 'Qatar' : 'UAE',
        city: cityFilter,
        area: areaFilter,
        propertyId: propertyFilter,
        unitNumber: unitFilter,
        ownerId: isAdmin ? ownerFilter : 'All',
        category: categoryFilter,
        occupancyStatus: occupancyFilter,
        dateFrom,
        dateTo,
      }),
    [
      rolePermittedAllProps,
      ledger,
      utilities,
      units,
      selectedCurrency,
      cityFilter,
      areaFilter,
      propertyFilter,
      unitFilter,
      isAdmin,
      ownerFilter,
      categoryFilter,
      occupancyFilter,
      dateFrom,
      dateTo,
    ]
  );

  const filteredPropIds = useMemo(() => propertyDetails.map((d) => d.property.id), [propertyDetails]);

  const totals = useMemo(() => {
    const scheduled = propertyDetails.reduce((s, d) => s + d.scheduledRentalIncome, 0);
    const collected = propertyDetails.reduce((s, d) => s + d.actualRentCollected, 0);
    const otherIncome = propertyDetails.reduce((s, d) => s + d.otherApprovedIncome, 0);
    const outstanding = propertyDetails.reduce((s, d) => s + d.outstandingRent, 0);
    const maint = propertyDetails.reduce((s, d) => s + d.maintenanceCost, 0);
    const mgmt = propertyDetails.reduce((s, d) => s + d.managementFees, 0);
    const util = propertyDetails.reduce((s, d) => s + d.utilityExpenses, 0);
    const otherOp = propertyDetails.reduce((s, d) => s + d.otherOperatingExpenses, 0);
    const totalExp = maint + mgmt + util + otherOp;
    const noi = collected + otherIncome - totalExp;
    const vacancyLoss = propertyDetails.reduce((s, d) => s + d.estimatedVacancyLossMonthly, 0);
    const totalUnits = propertyDetails.reduce((s, d) => s + d.property.totalUnits, 0);
    const occupiedUnits = propertyDetails.reduce((s, d) => s + d.property.occupiedUnits, 0);
    const occupancyRate = totalUnits > 0 ? (occupiedUnits / totalUnits) * 100 : 0;
    const avgRevPerOccupied = occupiedUnits > 0 ? (collected + otherIncome) / occupiedUnits : 0;
    const collectionRate = scheduled > 0 ? (collected / scheduled) * 100 : 0;
    const expenseRatio = collected + otherIncome > 0 ? (totalExp / (collected + otherIncome)) * 100 : 0;

    return {
      scheduled,
      collected,
      otherIncome,
      outstanding,
      maint,
      mgmt,
      util,
      otherOp,
      totalExp,
      noi,
      vacancyLoss,
      occupancyRate,
      avgRevPerOccupied,
      collectionRate,
      expenseRatio,
    };
  }, [propertyDetails]);

  const trendSeries = useMemo(
    () =>
      buildProfitabilityTrendSeries(
        ledger,
        utilities,
        filteredPropIds,
        selectedCurrency,
        granularity,
        dateFrom,
        dateTo
      ),
    [ledger, utilities, filteredPropIds, selectedCurrency, granularity, dateFrom, dateTo]
  );

  const costCategoryData = useMemo(
    () => [
      { category: 'Maintenance', amount: totals.maint, fill: '#142B49' },
      { category: 'Other Operating', amount: totals.otherOp, fill: '#C5A46D' },
      { category: 'Utilities', amount: totals.util, fill: '#2E7D8C' },
      { category: 'Management Fee', amount: totals.mgmt, fill: '#68778B' },
    ],
    [totals]
  );

  const insights = useMemo(
    () => generateProfitabilityInsights(propertyDetails, utilities, selectedCurrency),
    [propertyDetails, utilities, selectedCurrency]
  );

  const scopedLedger = useMemo(
    () =>
      ledger.filter(
        (l) =>
          l.currency === selectedCurrency &&
          filteredPropIds.includes(l.propertyId) &&
          (unitFilter === 'All' || l.unitNumber === unitFilter) &&
          l.periodMonth >= dateFrom &&
          l.periodMonth <= dateTo
      ),
    [ledger, selectedCurrency, filteredPropIds, unitFilter, dateFrom, dateTo]
  );

  const scopedUtilities = useMemo(
    () =>
      utilities.filter(
        (u) =>
          u.currency === selectedCurrency &&
          filteredPropIds.includes(u.propertyId) &&
          u.periodMonth >= dateFrom &&
          u.periodMonth <= dateTo
      ),
    [utilities, selectedCurrency, filteredPropIds, dateFrom, dateTo]
  );

  const effectiveCompareList = useMemo(() => {
    if (compareIds.length >= 2) {
      return propertyDetails.filter((d) => compareIds.includes(d.property.id));
    }
    return propertyDetails.slice(0, 3);
  }, [propertyDetails, compareIds]);

  const toggleCompareProp = (propId: string) => {
    setCompareIds((prev) =>
      prev.includes(propId) ? prev.filter((x) => x !== propId) : [...prev, propId].slice(0, 5)
    );
  };

  const resetFilters = () => {
    setCityFilter('All');
    setAreaFilter('All');
    setPropertyFilter('All');
    setUnitFilter('All');
    setOwnerFilter('All');
    setCategoryFilter('All');
    setOccupancyFilter('All');
    setDateFrom('2026-01');
    setDateTo('2026-12');
  };

  const handleExportPdf = () => {
    downloadProfitabilityPdfReport({
      scopeTitle: isAdmin
        ? `Company Portfolio — ${selectedCurrency === 'QAR' ? 'Qatar' : 'UAE'}`
        : `${currentUser.name} Owned Portfolio`,
      currency: selectedCurrency,
      periodLabel: `${dateFrom} to ${dateTo}`,
      scheduledIncome: totals.scheduled,
      collectedRevenue: totals.collected,
      outstandingRent: totals.outstanding,
      maintenanceCost: totals.maint,
      operatingExpenses: totals.mgmt + totals.util + totals.otherOp,
      netOperatingIncome: totals.noi,
      occupancyRate: totals.occupancyRate,
      rows: propertyDetails.map((d) => ({
        propertyId: d.property.id,
        propertyName: d.property.name,
        collected: d.actualRentCollected,
        expenses: d.totalOperatingExpenses,
        noi: d.netOperatingIncome,
        expenseRatio: d.operatingExpenseRatio,
        vacancyLoss: d.estimatedVacancyLossMonthly,
      })),
    });
    addToast('success', `Downloaded ${selectedCurrency} Property Profitability Intelligence PDF.`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            {isAdmin
              ? 'Property Intelligence → Profitability Overview'
              : isOwner
              ? 'My Properties → Financial Intelligence'
              : 'Financials & Property Profitability Intelligence'}
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Derived strictly from reconciled ledger billing, receipts, and owner-approved invoices · QAR and AED strictly isolated
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Currency Isolation Switch */}
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
            {(['QAR', 'AED'] as CurrencyCode[]).map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => {
                  setSelectedCurrency(cur);
                  resetFilters();
                  setCompareIds([]);
                }}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors ${
                  selectedCurrency === cur ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                }`}
              >
                {cur === 'QAR' ? 'Qatar (QAR)' : 'UAE (AED)'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportPdf}
            className="px-3.5 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>Financial Report (PDF)</span>
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl w-fit">
        {(
          [
            ['profitability', 'Profitability Overview'],
            ['comparison', 'Property Comparison'],
            ['ledger', 'Ledger'],
            ['utilities', 'Utilities'],
            ['benchmarking', 'Benchmarking'],
            ...(isAdmin ? [['subscriptions', 'Users & Subscriptions'] as const] : []),
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap transition-colors ${
              tab === id ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Multi-Dimensional Filter Strip */}
      {(tab === 'profitability' || tab === 'comparison' || tab === 'ledger') && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[#17283F]">
              Multi-Dimensional Portfolio Filters ({selectedCurrency} · {propertyDetails.length} properties matched)
            </span>
            <button
              type="button"
              onClick={resetFilters}
              className="text-[11px] font-semibold text-[#142B49] hover:text-[#C5A46D] inline-flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset Filters</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter by city"
              className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Cities</option>
              {availableCities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              aria-label="Filter by region"
              className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Regions</option>
              {availableAreas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>

            <select
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              aria-label="Filter by property"
              className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Properties</option>
              {currencyBaseProps.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} · {p.name}
                </option>
              ))}
            </select>

            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              aria-label="Filter by unit"
              className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Units / Scope</option>
              {availableUnitNumbers.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>

            {isAdmin && (
              <select
                value={ownerFilter}
                onChange={(e) => setOwnerFilter(e.target.value)}
                aria-label="Filter by owner"
                className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
              >
                <option value="All">All Owners</option>
                {availableOwners.map(([oid, oname]) => (
                  <option key={oid} value={oid}>
                    {oname}
                  </option>
                ))}
              </select>
            )}

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by property category"
              className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Categories</option>
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
              <option value="Mixed-Use">Mixed-Use</option>
            </select>

            <select
              value={occupancyFilter}
              onChange={(e) => setOccupancyFilter(e.target.value as typeof occupancyFilter)}
              aria-label="Filter by occupancy status"
              className="px-2.5 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Occupancy</option>
              <option value="High (85%+)">High Occupancy (85%+)</option>
              <option value="Has Vacancy">Has Vacant Units</option>
            </select>

            <div className="flex items-center gap-1">
              <select
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From month"
                className="w-full px-2 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
              >
                <option value="2026-01">From Jan 26</option>
                <option value="2026-03">From Mar 26</option>
                <option value="2026-06">From Jun 26</option>
                <option value="2026-09">From Sep 26</option>
                <option value="2026-11">From Nov 26</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: PROFITABILITY OVERVIEW */}
      {tab === 'profitability' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-3.5">
            <KPICard
              label="Scheduled Income"
              value={totals.scheduled}
              prefix={`${selectedCurrency} `}
              subtext="Gross lease billing"
            />
            <KPICard
              label="Collected Rent"
              value={totals.collected}
              prefix={`${selectedCurrency} `}
              subtext={`${totals.collectionRate.toFixed(1)}% collection`}
            />
            <KPICard
              label="Outstanding Rent"
              value={totals.outstanding}
              prefix={`${selectedCurrency} `}
              subtext="Excluded from NOI"
            />
            <KPICard
              label="Total Operating Exp"
              value={totals.totalExp}
              prefix={`${selectedCurrency} `}
              subtext={`Maint: ${formatCurrency(totals.maint, selectedCurrency, language)}`}
            />
            <KPICard
              label="Net Operating Income"
              value={totals.noi}
              prefix={`${selectedCurrency} `}
              accentGold
              subtext={`${totals.expenseRatio.toFixed(1)}% OpEx ratio`}
            />
            <KPICard
              label="Vacancy Potential Loss"
              value={totals.vacancyLoss}
              prefix={`${selectedCurrency} `}
              subtext={`${totals.occupancyRate.toFixed(1)}% Occ · Avg ${formatCurrency(totals.avgRevPerOccupied, selectedCurrency, language)}/occ`}
            />
          </div>

          {/* Interactive Trends + Cost Drivers */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 bg-white border border-[#E5EAF0] rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm font-display font-bold text-[#17283F] flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4 text-[#C5A46D]" />
                    <span>Revenue, Operating Expenses & NOI Trend ({selectedCurrency})</span>
                  </h3>
                  <p className="text-[11px] text-[#68778B]">Derived strictly from reconciled period ledger entries</p>
                </div>
                <div className="flex gap-1 p-1 bg-[#F5F6F8] rounded-xl text-xs">
                  {(['monthly', 'quarterly', 'yearly'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGranularity(g)}
                      className={`px-2.5 py-1 font-semibold rounded-lg capitalize ${
                        granularity === g ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              {trendSeries.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-xs text-[#68778B]">
                  Insufficient ledger history for the selected filters.
                </div>
              ) : (
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                      <XAxis dataKey="period" tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} tickLine={false} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: 11 }} />
                      <Area type="monotone" dataKey="collectedRevenue" name="Collected Revenue" stroke="#142B49" fill="#142B49" fillOpacity={0.14} strokeWidth={2} />
                      <Area type="monotone" dataKey="totalExpenses" name="Operating + Maint Exp" stroke="#C5A46D" fill="#C5A46D" fillOpacity={0.14} strokeWidth={2} />
                      <Area type="monotone" dataKey="netOperatingIncome" name="NOI" stroke="#21966A" fill="#21966A" fillOpacity={0.16} strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="lg:col-span-4 bg-white border border-[#E5EAF0] rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-display font-bold text-[#17283F] mb-1">
                  Cost Driver Breakdown ({selectedCurrency})
                </h3>
                <p className="text-[11px] text-[#68778B] mb-3">
                  Maintenance vs Management vs Utilities vs Other Operating
                </p>
              </div>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={costCategoryData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: '#68778B' }} axisLine={false} />
                    <YAxis dataKey="category" type="category" width={92} tick={{ fontSize: 11, fill: '#17283F' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                      {costCategoryData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6F8] text-[11px] text-[#68778B] space-y-1">
                <div><strong>Governance Rule:</strong> Security deposits & uncollected invoices are excluded from realised income.</div>
                <div><strong>Records Analysed:</strong> {scopedLedger.length} ledger rows + {scopedUtilities.length} utility bills.</div>
              </div>
            </div>
          </div>

          {/* Explainable Profitability Insights Panel */}
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-display font-bold text-[#17283F] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C5A46D]" />
                <span>Explainable Profitability Insights ({insights.length})</span>
              </h3>
              <span className="text-[11px] text-[#68778B]">
                Every insight includes supporting ledger values, formula basis, and data completeness
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {insights.slice(0, 6).map((ins) => (
                <div
                  key={ins.id}
                  className={`p-4 rounded-xl border text-xs space-y-1.5 ${
                    ins.severity === 'warning'
                      ? 'bg-[#E5AA32]/[0.06] border-[#E5AA32]/30'
                      : ins.severity === 'positive'
                      ? 'bg-[#21966A]/[0.05] border-[#21966A]/30'
                      : 'bg-[#F5F6F8] border-[#E5EAF0]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-[#17283F]">{ins.whatChanged}</div>
                    <span className="px-2 py-0.5 rounded-md bg-white border border-[#E5EAF0] text-[10px] font-semibold shrink-0">
                      {ins.confidence}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono-data text-[#68778B]">
                    {ins.propertyId} · {ins.propertyName} · {ins.period}
                  </div>
                  <div className="text-[#17283F]"><strong>Supporting Data:</strong> {ins.supportingData}</div>
                  <div className="text-[#68778B]"><strong>Calculation Basis:</strong> {ins.calculationMethod}</div>
                  <div className="text-[#142B49] font-medium pt-0.5"><strong>Suggested Action:</strong> {ins.suggestedAction}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Property-Wise Profitability Breakdown Table */}
          <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
              <h3 className="font-display font-bold text-sm text-[#17283F]">
                Property-Wise Profitability & Performance Breakdown ({selectedCurrency})
              </h3>
              <span className="text-xs text-[#68778B]">Click a property to open its deep financial profile</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                  <tr>
                    <th className="py-2.5 px-4 text-start font-medium">Property</th>
                    <th className="py-2.5 px-4 text-end font-medium">Scheduled</th>
                    <th className="py-2.5 px-4 text-end font-medium">Collected</th>
                    <th className="py-2.5 px-4 text-end font-medium">Outstanding</th>
                    <th className="py-2.5 px-4 text-end font-medium">Maint. + OpEx</th>
                    <th className="py-2.5 px-4 text-end font-medium">NOI</th>
                    <th className="py-2.5 px-4 text-end font-medium">Occupancy</th>
                    <th className="py-2.5 px-4 text-end font-medium">Vacancy Loss/mo</th>
                    <th className="py-2.5 px-4 text-start font-medium">Data Status</th>
                    <th className="py-2.5 px-4 text-end font-medium">Profile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {propertyDetails.map((row) => (
                    <tr key={row.property.id} className="hover:bg-[#F5F6F8]/60">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#17283F]">{row.property.id} · {row.property.name}</div>
                        <div className="text-[11px] text-[#68778B]">{row.property.category} · {row.property.area}</div>
                      </td>
                      <td className="py-3 px-4 text-end">
                        {row.dataCompleteness === 'Insufficient Data' ? 'Insufficient Data' : formatCurrency(row.scheduledRentalIncome, selectedCurrency, language)}
                      </td>
                      <td className="py-3 px-4 text-end text-[#21966A] font-semibold">
                        {row.dataCompleteness === 'Insufficient Data' ? '—' : formatCurrency(row.actualRentCollected, selectedCurrency, language)}
                      </td>
                      <td className="py-3 px-4 text-end text-[#D94B4B]">
                        {row.dataCompleteness === 'Insufficient Data' ? '—' : formatCurrency(row.outstandingRent, selectedCurrency, language)}
                      </td>
                      <td className="py-3 px-4 text-end">
                        {formatCurrency(row.totalOperatingExpenses, selectedCurrency, language)}
                      </td>
                      <td className="py-3 px-4 text-end font-bold text-[#142B49]">
                        {row.dataCompleteness === 'Insufficient Data' ? 'Insufficient Data' : formatCurrency(row.netOperatingIncome, selectedCurrency, language)}
                      </td>
                      <td className="py-3 px-4 text-end">{row.occupancyRate.toFixed(1)}%</td>
                      <td className="py-3 px-4 text-end text-[#B57B14]">
                        {formatCurrency(row.estimatedVacancyLossMonthly, selectedCurrency, language)}
                      </td>
                      <td className="py-3 px-4">
                        <StatusText status={row.dataCompleteness} />
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => setOpenPropertyDetailModal(row.property.id)}
                          className="text-xs font-semibold text-[#142B49] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Inspect</span>
                          <ExternalLink className="w-3 h-3" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MULTI-PROPERTY COMPARISON (OWNER & ADMIN) */}
      {tab === 'comparison' && (
        <div className="space-y-5">
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-display font-bold text-[#17283F]">
                  Select Properties to Compare Side-by-Side ({selectedCurrency})
                </h3>
                <p className="text-[#68778B] mt-0.5">
                  Select up to 5 permitted properties (defaults to first 3 when fewer than 2 are selected)
                </p>
              </div>
              <span className="font-mono-data text-[#68778B]">{effectiveCompareList.length} properties compared</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {propertyDetails.map((d) => {
                const checked = compareIds.includes(d.property.id);
                return (
                  <button
                    key={d.property.id}
                    type="button"
                    onClick={() => toggleCompareProp(d.property.id)}
                    className={`px-3 py-1.5 rounded-xl border font-semibold inline-flex items-center gap-1.5 ${
                      checked
                        ? 'bg-[#142B49] text-white border-[#142B49]'
                        : 'bg-[#F5F6F8] text-[#17283F] border-[#E5EAF0]'
                    }`}
                  >
                    {checked ? <CheckSquare className="w-3.5 h-3.5 text-[#C5A46D]" /> : <Square className="w-3.5 h-3.5" />}
                    <span>{d.property.id} · {d.property.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                  <tr>
                    <th className="py-3 px-4 text-start font-medium">Profitability Metric</th>
                    {effectiveCompareList.map((d) => (
                      <th key={d.property.id} className="py-3 px-4 text-end font-semibold text-[#17283F]">
                        <div>{d.property.name}</div>
                        <div className="text-[10px] font-mono-data text-[#68778B]">{d.property.id}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {[
                    {
                      label: 'Scheduled Rental Income',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        d.dataCompleteness === 'Insufficient Data'
                          ? 'Insufficient Data'
                          : formatCurrency(d.scheduledRentalIncome, selectedCurrency, language),
                    },
                    {
                      label: 'Actual Cash Collected',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        d.dataCompleteness === 'Insufficient Data'
                          ? 'Insufficient Data'
                          : formatCurrency(d.actualRentCollected, selectedCurrency, language),
                    },
                    {
                      label: 'Outstanding Rent',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        d.dataCompleteness === 'Insufficient Data'
                          ? '—'
                          : formatCurrency(d.outstandingRent, selectedCurrency, language),
                    },
                    {
                      label: 'Maintenance Expenditure',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        formatCurrency(d.maintenanceCost, selectedCurrency, language),
                    },
                    {
                      label: 'Management & Utilities & Other OpEx',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        formatCurrency(d.managementFees + d.utilityExpenses + d.otherOperatingExpenses, selectedCurrency, language),
                    },
                    {
                      label: 'Net Operating Income (NOI)',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        d.dataCompleteness === 'Insufficient Data'
                          ? 'Insufficient Data'
                          : formatCurrency(d.netOperatingIncome, selectedCurrency, language),
                    },
                    {
                      label: 'Occupancy Rate',
                      fn: (d: (typeof effectiveCompareList)[number]) => `${d.occupancyRate.toFixed(1)}% (${d.property.occupiedUnits}/${d.property.totalUnits})`,
                    },
                    {
                      label: 'Monthly Vacancy Opportunity Loss',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        formatCurrency(d.estimatedVacancyLossMonthly, selectedCurrency, language),
                    },
                    {
                      label: 'Revenue per Occupied Unit',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        formatCurrency(d.revenuePerOccupiedUnit, selectedCurrency, language),
                    },
                    {
                      label: 'Expense per Unit',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        formatCurrency(d.expensePerUnit, selectedCurrency, language),
                    },
                    {
                      label: 'Operating Expense Ratio',
                      fn: (d: (typeof effectiveCompareList)[number]) =>
                        d.dataCompleteness === 'Insufficient Data' ? 'Insufficient Data' : `${d.operatingExpenseRatio.toFixed(1)}%`,
                    },
                  ].map((metric) => (
                    <tr key={metric.label} className="hover:bg-[#F5F6F8]/60">
                      <td className="py-3 px-4 font-semibold text-[#17283F]">{metric.label}</td>
                      {effectiveCompareList.map((d) => (
                        <td key={d.property.id} className="py-3 px-4 text-end text-[#142B49]">
                          {metric.fn(d)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LEDGER */}
      {tab === 'ledger' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-[#17283F]">
              Reconciled Transaction Ledger ({selectedCurrency})
            </h3>
            <span className="text-xs text-[#68778B]">{scopedLedger.length} entries</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                <tr>
                  <th className="py-2.5 px-4 text-start">Ref</th>
                  <th className="py-2.5 px-4 text-start">Period</th>
                  <th className="py-2.5 px-4 text-start">Property / Unit</th>
                  <th className="py-2.5 px-4 text-start">Type</th>
                  <th className="py-2.5 px-4 text-start">Description</th>
                  <th className="py-2.5 px-4 text-end">Billed</th>
                  <th className="py-2.5 px-4 text-end">Paid</th>
                  <th className="py-2.5 px-4 text-start">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                {scopedLedger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F5F6F8]/60">
                    <td className="py-3 px-4 font-mono-data">{entry.transactionRef}</td>
                    <td className="py-3 px-4 font-mono-data">{entry.periodMonth}</td>
                    <td className="py-3 px-4">{entry.propertyId} · {entry.unitNumber}</td>
                    <td className="py-3 px-4">{entry.type}</td>
                    <td className="py-3 px-4 text-[#68778B] max-w-xs truncate">{entry.description}</td>
                    <td className="py-3 px-4 text-end">{formatCurrency(entry.amountBilled, entry.currency, language)}</td>
                    <td className="py-3 px-4 text-end font-semibold">{formatCurrency(entry.amountPaid, entry.currency, language)}</td>
                    <td className="py-3 px-4"><StatusText status={entry.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: UTILITIES */}
      {tab === 'utilities' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-display font-bold text-[#17283F] flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#C5A46D]" /> Utility & Consumption Monitoring ({selectedCurrency})
              </h3>
              <p className="text-xs text-[#68778B] mt-0.5">
                Source: Manual Entry & CSV Bill Imports (Smart meter telemetry awaits hardware integration)
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            {scopedUtilities.map((u) => (
              <div key={u.id} className="p-4 rounded-xl border border-[#E5EAF0] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#17283F]">
                    {u.propertyId} · {u.utilityType} ({u.scope})
                  </span>
                  {u.unusualAlert ? (
                    <span className="inline-flex items-center gap-1 text-[#D94B4B] font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" /> +21.9% Variance Alert
                    </span>
                  ) : (
                    <StatusText status="Normal" />
                  )}
                </div>
                <div className="flex justify-between tabular-nums">
                  <span className="text-[#68778B]">Period: {u.periodMonth}</span>
                  <span className="font-bold text-[#17283F]">
                    {u.consumptionUnits.toLocaleString()} {u.unitLabel} · {formatCurrency(u.billAmount, u.currency, language)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: BENCHMARKING GOVERNANCE */}
      {tab === 'benchmarking' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-sm font-display font-bold text-[#17283F]">
            <BarChart3 className="w-4 h-4 text-[#142B49]" />
            <span>Property Operations Benchmarking (Governance Notice)</span>
          </div>
          <p className="text-[#68778B] leading-relaxed">
            Anonymised external peer benchmarking is currently marked <strong className="text-[#17283F]">Unavailable — Insufficient Aggregated Cohort Data</strong>.
            To preserve strict owner privacy boundaries, Kaizen never exposes another owner's identifiable property occupancy,
            maintenance cost per unit, or rent collection metrics without sufficient multi-company aggregation.
          </p>
          <div className="p-3 rounded-xl bg-[#F5F6F8] flex items-center gap-2 text-[#17283F]">
            <Info className="w-4 h-4 text-[#C5A46D] shrink-0" />
            <span>Internal comparisons within your authorised scope are available under the <strong>Property Comparison</strong> tab.</span>
          </div>
        </div>
      )}

      {/* TAB 6: SUBSCRIPTIONS (ADMIN ONLY) */}
      {tab === 'subscriptions' && isAdmin && (() => {
        const currencySubs = subscriptions.filter((s) => s.currency === selectedCurrency);
        const totalUsersAll = subscriptions.reduce((sum, s) => sum + s.activeUsersCount, 0);
        const currencyUsers = currencySubs.reduce((sum, s) => sum + s.activeUsersCount, 0);
        const currencyMrr = currencySubs.reduce((sum, s) => sum + s.monthlyFee, 0);
        const currencyYtd = currencySubs.reduce((sum, s) => sum + s.revenueGeneratedYtd, 0);
        const activeOrgs = currencySubs.filter((s) => s.status === 'Active').length;

        const planSummaries = (['Core Operations', 'Enterprise GCC', 'Private Deployment'] as const).map((plan) => {
          const matching = currencySubs.filter((s) => s.planName === plan);
          return {
            plan,
            accounts: matching.length,
            users: matching.reduce((sum, s) => sum + s.activeUsersCount, 0),
            mrr: matching.reduce((sum, s) => sum + s.monthlyFee, 0),
            ytd: matching.reduce((sum, s) => sum + s.revenueGeneratedYtd, 0),
          };
        });

        return (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard
                label={`Active Platform Users (${selectedCurrency})`}
                value={currencyUsers}
                subtext={`${totalUsersAll} total users across Qatar & UAE`}
              />
              <KPICard
                label={`Subscribed Orgs (${selectedCurrency})`}
                value={currencySubs.length}
                subtext={`${activeOrgs} Active · ${currencySubs.length - activeOrgs} Trial`}
              />
              <KPICard
                label={`Monthly Plan Revenue (${selectedCurrency})`}
                value={currencyMrr}
                prefix={`${selectedCurrency} `}
                subtext="Recurring monthly billing"
              />
              <KPICard
                label={`YTD Revenue Generated (${selectedCurrency})`}
                value={currencyYtd}
                prefix={`${selectedCurrency} `}
                accentGold
                subtext="Collected platform SaaS revenue"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {planSummaries.map((ps) => (
                <div key={ps.plan} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-sm text-[#17283F] inline-flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-[#C5A46D]" />
                      <span>{ps.plan}</span>
                    </span>
                    <span className="font-mono-data text-[#68778B] tabular-nums">{ps.accounts} Orgs</span>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-[#E5EAF0] tabular-nums">
                    <div>
                      <div className="text-[#68778B]">Users</div>
                      <div className="font-bold text-[#17283F]">{ps.users}</div>
                    </div>
                    <div>
                      <div className="text-[#68778B]">Monthly</div>
                      <div className="font-bold text-[#142B49]">{formatCurrency(ps.mrr, selectedCurrency, language)}</div>
                    </div>
                    <div>
                      <div className="text-[#68778B]">YTD Rev</div>
                      <div className="font-bold text-[#21966A]">{formatCurrency(ps.ytd, selectedCurrency, language)}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-display font-bold text-[#17283F] inline-flex items-center gap-2">
                  <Users className="w-4 h-4 text-[#142B49]" />
                  <span>Subscribed Accounts, Active Users & Revenue Generated ({selectedCurrency})</span>
                </h3>
                <span className="text-xs text-[#68778B]">Switch Qatar (QAR) / UAE (AED) above to inspect regional SaaS revenue</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                    <tr>
                      <th className="py-2.5 px-4 text-start">Organisation & Contact</th>
                      <th className="py-2.5 px-4 text-start">Role</th>
                      <th className="py-2.5 px-4 text-start">Subscription Plan</th>
                      <th className="py-2.5 px-4 text-end">Active Users</th>
                      <th className="py-2.5 px-4 text-end">Managed Units</th>
                      <th className="py-2.5 px-4 text-end">Monthly Fee</th>
                      <th className="py-2.5 px-4 text-end">YTD Revenue Generated</th>
                      <th className="py-2.5 px-4 text-start">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                    {currencySubs.map((sub) => (
                      <tr key={sub.id} className="hover:bg-[#F5F6F8]/60">
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#17283F]">{sub.organisationName}</div>
                          <div className="text-[#68778B]">{sub.contactName} · {sub.email}</div>
                        </td>
                        <td className="py-3 px-4">{sub.role.replace('_', ' ')}</td>
                        <td className="py-3 px-4 font-semibold text-[#142B49]">
                          {sub.planName} ({sub.billingCycle})
                        </td>
                        <td className="py-3 px-4 text-end font-semibold">{sub.activeUsersCount}</td>
                        <td className="py-3 px-4 text-end">{sub.managedUnitsCount}</td>
                        <td className="py-3 px-4 text-end">
                          {formatCurrency(sub.monthlyFee, sub.currency, language)}
                        </td>
                        <td className="py-3 px-4 text-end font-bold text-[#21966A]">
                          {formatCurrency(sub.revenueGeneratedYtd, sub.currency, language)}
                        </td>
                        <td className="py-3 px-4">
                          <StatusText status={sub.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
