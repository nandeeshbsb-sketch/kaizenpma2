import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Home,
  Megaphone,
  ShieldCheck,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  computePropertyProfitabilityList,
  computeVacancyIntelligence,
  generateProfitabilityInsights,
} from '../../services/intelligenceEngine';
import {
  buildTenantLedgerStatement,
  computeFinancialSummaryByCurrency,
  filterPropertiesByRole,
} from '../../services/pmaRepository';
import { KPICard, StatusText } from '../ui/Primitives';
import { AgentAIAssistantPanel } from '../ai/AgentAIAssistantPanel';

export const RoleDashboard: React.FC = () => {
  const { currentUser } = useApp();

  switch (currentUser.role) {
    case 'company_admin':
      return <CompanyAdminDashboard />;
    case 'property_agent':
      return <PropertyAgentDashboard />;
    case 'owner':
      return <OwnerDashboard />;
    case 'tenant':
      return <TenantDashboard />;
    case 'maintenance_provider':
      return <MaintenanceProviderDashboard />;
  }
};

/* ---------------- 1. COMPANY ADMINISTRATOR ---------------- */
const CompanyAdminDashboard: React.FC = () => {
  const {
    currentUser,
    properties,
    leases,
    workOrders,
    documents,
    ledger,
    healthServices,
    complianceRecords,
    brokers,
    subscriptions,
    language,
    navigateTo,
    setOpenPropertyDetailModal,
  } = useApp();

  const scopedProperties = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );
  const scopedIds = useMemo(() => new Set(scopedProperties.map((p) => p.id)), [scopedProperties]);
  const scopedLedger = useMemo(
    () => ledger.filter((l) => scopedIds.has(l.propertyId)),
    [ledger, scopedIds]
  );
  const scopedWorkOrders = useMemo(
    () => workOrders.filter((w) => scopedIds.has(w.propertyId)),
    [workOrders, scopedIds]
  );
  const scopedDocuments = useMemo(
    () => documents.filter((d) => scopedIds.has(d.propertyId)),
    [documents, scopedIds]
  );
  const scopedLeases = useMemo(
    () => leases.filter((l) => scopedIds.has(l.propertyId)),
    [leases, scopedIds]
  );
  const scopedCompliance = useMemo(
    () => complianceRecords.filter((c) => scopedIds.has(c.propertyId)),
    [complianceRecords, scopedIds]
  );

  const totalUnits = scopedProperties.reduce((s, p) => s + p.totalUnits, 0);
  const occupiedUnits = scopedProperties.reduce((s, p) => s + p.occupiedUnits, 0);
  const vacantUnits = scopedProperties.reduce((s, p) => s + p.vacantUnits, 0);
  const occRate = totalUnits > 0 ? (occupiedUnits / totalUnits) * 100 : 0;

  const qatarCount = scopedProperties.filter((p) => p.country === 'Qatar').length;
  const uaeCount = scopedProperties.filter((p) => p.country === 'UAE').length;

  const qarSummary = useMemo(() => computeFinancialSummaryByCurrency(scopedLedger, 'QAR'), [scopedLedger]);
  const aedSummary = useMemo(() => computeFinancialSummaryByCurrency(scopedLedger, 'AED'), [scopedLedger]);

  const portfolioChart = scopedProperties.map((p) => ({
    name: p.id.replace('-PROP-', '-'),
    occupancy: p.occupancyRate,
    occupied: p.occupiedUnits,
    vacant: p.vacantUnits,
  }));

  const healthyCount = healthServices.filter((s) => s.status === 'Healthy').length;
  const totalPlatformUsers = subscriptions.reduce((s, sub) => s + sub.activeUsersCount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Company Operations Overview
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Commercial & Institutional assets with Owner access · {totalPlatformUsers} SaaS platform users · QAR & AED ledgers isolated
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('softwareHealth')}
            className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] rounded-xl text-[#17283F] hover:border-[#142B49] whitespace-nowrap"
          >
            System Health: {healthyCount}/{healthServices.length} Healthy
          </button>
          <button
            type="button"
            onClick={() => navigateTo('financials')}
            className="px-3.5 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] whitespace-nowrap"
          >
            Subscriptions & Financials
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard
          label="Authorised Properties"
          value={scopedProperties.length}
          subtext={`${qatarCount} Qatar · ${uaeCount} UAE`}
          onClick={() => navigateTo('properties')}
        />
        <KPICard label="Managed Units" value={totalUnits} subtext={`${occupiedUnits} Occupied · ${vacantUnits} Vacant`} />
        <KPICard label="Portfolio Occupancy" value={occRate} decimals={1} suffix="%" accentGold />
        <KPICard
          label="Open Maintenance"
          value={scopedWorkOrders.filter((w) => w.status !== 'Closed').length}
          subtext="Across authorised buildings"
          onClick={() => navigateTo('maintenance')}
        />
        <KPICard
          label="Pending Documents"
          value={scopedDocuments.filter((d) => d.status !== 'Approved').length}
          subtext={`${scopedLeases.filter((l) => l.status === 'Expiring').length} Expiring leases`}
          onClick={() => navigateTo('documents')}
        />
      </div>

      {/* Separated QAR & AED Financials */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { title: 'Qatar Commercial / Institutional Ledger (QAR)', data: qarSummary },
          { title: 'UAE Commercial / Institutional Ledger (AED)', data: aedSummary },
        ].map(({ title, data }) => (
          <div key={data.currency} className="bg-white border border-[#E5EAF0] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-display font-bold text-[#17283F]">{title}</h3>
              <span className="text-xs font-mono-data font-semibold text-[#C5A46D]">{data.currency}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
              <div>
                <div className="text-[#68778B]">Rent Billed</div>
                <div className="font-bold text-[#17283F] mt-0.5">{formatCurrency(data.rentBilled, data.currency, language)}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Collected</div>
                <div className="font-bold text-[#21966A] mt-0.5">{formatCurrency(data.rentCollected, data.currency, language)}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Outstanding</div>
                <div className="font-bold text-[#D94B4B] mt-0.5">{formatCurrency(data.outstandingRent, data.currency, language)}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Net Operating Income</div>
                <div className="font-bold text-[#142B49] mt-0.5">{formatCurrency(data.netOperatingIncome, data.currency, language)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Occupancy Chart + Compliance & Broker Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-display font-bold text-[#17283F]">Occupancy Rate by Property (%)</h3>
            <span className="text-xs text-[#68778B]">Derived from unit registers</span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={portfolioChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} tickLine={false} />
                <Tooltip />
                <Bar dataKey="occupancy" radius={[6, 6, 0, 0]} fill="#142B49">
                  {portfolioChart.map((_, idx) => (
                    <Cell key={idx} fill={idx < 4 ? '#142B49' : '#C5A46D'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-[#17283F]">Compliance & Operational Alerts</h3>
            <button type="button" onClick={() => navigateTo('compliance')} className="text-xs font-semibold text-[#142B49] hover:underline">
              View Register
            </button>
          </div>
          <div className="space-y-2.5">
            {scopedCompliance.slice(0, 3).map((c) => (
              <div key={c.id} className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-xs flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-semibold text-[#17283F] truncate">{c.jurisdiction} · {c.requirement}</div>
                  <div className="text-[#68778B] mt-0.5">{c.propertyId} · Due {c.dueDate}</div>
                </div>
                <StatusText status={c.verificationStatus} />
              </div>
            ))}
          </div>
          <div className="pt-2 border-t border-[#E5EAF0]">
            <div className="text-xs font-semibold text-[#17283F] mb-2">Broker Performance Snapshot (Demo)</div>
            <div className="space-y-2">
              {brokers.slice(0, 2).map((b) => (
                <div key={b.id} className="flex items-center justify-between text-xs">
                  <span className="text-[#17283F] truncate">{b.name}</span>
                  <span className="font-mono-data font-semibold text-[#142B49]">
                    {b.verifiedTransactions} txns · {b.verifiedSuccessRate}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Portfolio Table */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-[#17283F]">Authorised Commercial & Institutional Portfolio</h3>
          <span className="text-xs text-[#68778B]">{scopedProperties.length} properties</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">Property ID</th>
                <th className="py-2.5 px-4 text-start font-medium">Name</th>
                <th className="py-2.5 px-4 text-start font-medium">Market</th>
                <th className="py-2.5 px-4 text-end font-medium">Units</th>
                <th className="py-2.5 px-4 text-end font-medium">Occupancy</th>
                <th className="py-2.5 px-4 text-start font-medium">Status</th>
                <th className="py-2.5 px-4 text-end font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0]">
              {scopedProperties.map((p) => (
                <tr key={p.id} className="hover:bg-[#F5F6F8]/70 transition-colors">
                  <td className="py-3 px-4 font-mono-data text-[#17283F]">{p.id}</td>
                  <td className="py-3 px-4 font-semibold text-[#17283F]">{p.name}</td>
                  <td className="py-3 px-4 text-[#68778B]">{p.area}, {p.city} ({p.currency})</td>
                  <td className="py-3 px-4 text-end tabular-nums">{p.occupiedUnits}/{p.totalUnits}</td>
                  <td className="py-3 px-4 text-end tabular-nums font-semibold">{p.occupancyRate}%</td>
                  <td className="py-3 px-4"><StatusText status={p.verificationState} /></td>
                  <td className="py-3 px-4 text-end">
                    <button
                      type="button"
                      onClick={() => setOpenPropertyDetailModal(p.id)}
                      className="text-xs font-semibold text-[#142B49] hover:underline"
                    >
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

/* ---------------- 2. PROPERTY AGENT ---------------- */
const PropertyAgentDashboard: React.FC = () => {
  const {
    properties,
    currentUser,
    units,
    leads,
    leases,
    workOrders,
    agentMandates,
    navigateTo,
    isCrmEnabledForCurrentUser,
  } = useApp();

  const assignedProps = useMemo(() => filterPropertiesByRole(properties, currentUser), [properties, currentUser]);
  const totalUnits = assignedProps.reduce((s, p) => s + p.totalUnits, 0);
  const occupied = assignedProps.reduce((s, p) => s + p.occupiedUnits, 0);
  const vacantUnitsList = units.filter((u) => u.status === 'Vacant' && assignedProps.some((p) => p.id === u.propertyId));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">Property Agent Workspace</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Assigned portfolio coordination · Broker Directory, Owner Tenant-Finder Mandates & Vacancy Pipeline
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigateTo('brokerDirectory')}
            className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] rounded-xl text-[#142B49] hover:border-[#142B49]"
          >
            Broker Directory & Mandates ({agentMandates.length})
          </button>
          <button
            type="button"
            onClick={() => navigateTo('vacancyEngine')}
            className="px-3.5 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
          >
            Vacancy Reduction Engine
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <KPICard label="Assigned Properties" value={assignedProps.length} onClick={() => navigateTo('propertyExplorer')} />
        <KPICard label="Assigned Units" value={totalUnits} subtext={`${occupied} Occupied`} />
        <KPICard
          label="Owner Tenant Mandates"
          value={agentMandates.length}
          subtext={`${agentMandates.filter((m) => m.status === 'Shared — Sourcing Tenant').length} awaiting tenant`}
          onClick={() => navigateTo('brokerDirectory')}
        />
        <KPICard label="Active Enquiries / Leads" value={leads.length} subtext={isCrmEnabledForCurrentUser ? 'CRM Enabled' : 'CRM Disabled'} />
        <KPICard label="Expiring Leases" value={leases.filter((l) => l.status === 'Expiring').length} accentGold onClick={() => navigateTo('leasing')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-[#17283F]">Enquiry & Viewing Pipeline</h3>
            <button type="button" onClick={() => navigateTo('leasing')} className="text-xs font-semibold text-[#142B49] hover:underline">
              Manage Leasing
            </button>
          </div>
          <div className="space-y-2.5">
            {leads.map((lead) => (
              <div key={lead.id} className="p-3.5 rounded-xl border border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-[#17283F]">{lead.name} {lead.organisation ? `· ${lead.organisation}` : ''}</div>
                  <div className="text-[#68778B] mt-0.5">{lead.propertyId} · Source: {lead.source} · Follow-up: {lead.nextFollowUp}</div>
                </div>
                <StatusText status={lead.stage} />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-[#17283F]">Coordinated Tasks & Maintenance</h3>
            <span className="text-[11px] text-[#68778B]">{vacantUnitsList.length} vacant tracked</span>
          </div>
          {workOrders.map((wo) => (
            <div key={wo.id} className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-xs flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-[#17283F] truncate">{wo.id} · {wo.category} ({wo.unitNumber})</div>
                <div className="text-[#68778B] truncate">{wo.propertyId} · Owner controls vendor approval</div>
              </div>
              <StatusText status={wo.status} />
            </div>
          ))}
        </div>
      </div>

      {/* Role-Scoped Property Agent AI Operational Assistant */}
      <AgentAIAssistantPanel />
    </div>
  );
};

/* ---------------- 3. OWNER ---------------- */
const OwnerDashboard: React.FC = () => {
  const {
    properties,
    units,
    leases,
    leads,
    reservations,
    utilities,
    currentUser,
    ledger,
    workOrders,
    quotes,
    inspections,
    predictiveAlerts,
    pmSchedules,
    vacancyConfig,
    language,
    navigateTo,
    setOpenPropertyDetailModal,
  } = useApp();

  const ownedProps = useMemo(() => filterPropertiesByRole(properties, currentUser), [properties, currentUser]);
  const ownedIds = useMemo(() => ownedProps.map((p) => p.id), [ownedProps]);
  const ownedLedger = useMemo(() => ledger.filter((l) => ownedIds.includes(l.propertyId)), [ledger, ownedIds]);

  const qar = useMemo(() => computeFinancialSummaryByCurrency(ownedLedger, 'QAR'), [ownedLedger]);
  const aed = useMemo(() => computeFinancialSummaryByCurrency(ownedLedger, 'AED'), [ownedLedger]);

  const pendingVendorActions = workOrders.filter(
    (w) => ownedIds.includes(w.propertyId) && ['Owner Review', 'Awaiting Quotes', 'Owner Closure Pending'].includes(w.status)
  );
  const pendingQuotesCount = quotes.filter(
    (q) =>
      q.approvalStatus === 'Pending Owner Review' &&
      workOrders.some((w) => w.id === q.workOrderId && ownedIds.includes(w.propertyId))
  ).length;
  const activeHealthAlerts = predictiveAlerts.filter(
    (a) => ownedIds.includes(a.propertyId) && a.status !== 'Resolved'
  );
  const unapprovedPmCount = pmSchedules.filter(
    (s) => ownedIds.includes(s.propertyId) && !s.ownerApproved
  ).length;
  const pendingConditionSignOffs = inspections.filter(
    (r) => ownedIds.includes(r.propertyId) && !r.ownerReviewed
  );

  const topProfitInsight = useMemo(() => {
    const qarDetails = computePropertyProfitabilityList(ownedProps, ownedLedger, utilities, units, {
      currency: 'QAR',
    });
    return generateProfitabilityInsights(qarDetails, utilities, 'QAR')[0] ?? null;
  }, [ownedProps, ownedLedger, utilities, units]);

  const ownerVacancySummary = useMemo(
    () =>
      computeVacancyIntelligence(
        ownedProps,
        units,
        leases,
        leads,
        reservations,
        inspections,
        vacancyConfig,
        ownedIds
      ),
    [ownedProps, units, leases, leads, reservations, inspections, vacancyConfig, ownedIds]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">Owner Cross-Property Control Centre</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Strictly isolated to {currentUser.name} · Full authority over vendor selection, quotations & closures
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => navigateTo('maintenance')}
            className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] rounded-xl text-[#142B49] hover:border-[#142B49]"
          >
            Review Quotes (
            {
              quotes.filter(
                (q) =>
                  q.approvalStatus === 'Pending Owner Review' &&
                  workOrders.some((w) => w.id === q.workOrderId && ownedIds.includes(w.propertyId))
              ).length
            }
            )
          </button>
          <button
            type="button"
            onClick={() => navigateTo('properties')}
            className="px-3.5 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
          >
            + Register New Property
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Owned Properties"
          value={ownedProps.length}
          subtext={`${ownedProps.filter((p) => p.country === 'Qatar').length} Qatar · ${ownedProps.filter((p) => p.country === 'UAE').length} UAE`}
          onClick={() => navigateTo('properties')}
        />
        <KPICard
          label="Total Owned Units"
          value={ownedProps.reduce((s, p) => s + p.totalUnits, 0)}
          subtext={`${ownedProps.reduce((s, p) => s + p.occupiedUnits, 0)} Occupied`}
        />
        <KPICard
          label="Pending Vendor / Closure Actions"
          value={pendingVendorActions.length}
          accentGold
          onClick={() => navigateTo('maintenance')}
        />
        <KPICard
          label="Qatar Net Operating Income"
          value={qar.netOperatingIncome}
          prefix="QAR "
          subtext={`AED NOI: ${formatCurrency(aed.netOperatingIncome, 'AED', language)}`}
          onClick={() => navigateTo('financials')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {[
          { label: 'Qatar Owned Portfolio (QAR)', s: qar },
          { label: 'UAE Owned Portfolio (AED)', s: aed },
        ].map(({ label, s }) => (
          <div key={label} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-[#17283F]">{label}</h3>
              <button type="button" onClick={() => navigateTo('statements')} className="text-xs font-semibold text-[#142B49] hover:underline">
                Owner Statement
              </button>
            </div>
            <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#68778B]">Rent Billed</div>
                <div className="font-bold text-[#17283F] mt-1">{formatCurrency(s.rentBilled, s.currency, language)}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#68778B]">Rent Collected</div>
                <div className="font-bold text-[#21966A] mt-1">{formatCurrency(s.rentCollected, s.currency, language)}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#F5F6F8]">
                <div className="text-[#68778B]">Outstanding</div>
                <div className="font-bold text-[#D94B4B] mt-1">{formatCurrency(s.outstandingRent, s.currency, language)}</div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Consolidated Cross-USP Owner Decision Centre */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-display font-bold text-[#17283F]">
              Owner Decision Centre (All 5 Strategic Intelligence Modules)
            </h3>
            <p className="text-xs text-[#68778B]">
              Priority items across Profitability, Building Health, Vendor Selection, Vacancy Reduction & Condition Sign-Offs
            </p>
          </div>
          <span className="text-[11px] font-mono-data text-[#68778B]">Owner Authority Active</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#142B49]">
                <TrendingUp className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Profitability Intelligence</span>
              </div>
              <p className="text-[11px] text-[#68778B] leading-relaxed">
                {topProfitInsight
                  ? `${topProfitInsight.propertyName}: ${topProfitInsight.whatChanged}`
                  : 'Compare QAR & AED property-wise net operating income.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('financials')}
              className="w-full py-1.5 font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-lg hover:border-[#142B49]"
            >
              Financial Intelligence
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#142B49]">
                <Activity className="w-3.5 h-3.5 text-[#D94B4B]" />
                <span>Building Health Alerts</span>
              </div>
              <p className="text-[11px] text-[#68778B] leading-relaxed">
                {activeHealthAlerts.length} active predictive alert(s) · {unapprovedPmCount} PM schedule(s) awaiting your sign-off.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('buildingHealth')}
              className="w-full py-1.5 font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-lg hover:border-[#142B49]"
            >
              Inspect Building Health
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#142B49]">
                <Wrench className="w-3.5 h-3.5 text-[#21966A]" />
                <span>Vendor Accountability</span>
              </div>
              <p className="text-[11px] text-[#68778B] leading-relaxed">
                {pendingQuotesCount} quote(s) & {pendingVendorActions.length} work order(s) require Owner vendor selection.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('maintenance')}
              className="w-full py-1.5 font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-lg hover:border-[#142B49]"
            >
              Compare & Assign
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#142B49]">
                <Megaphone className="w-3.5 h-3.5 text-[#C5A46D]" />
                <span>Vacancy Reduction</span>
              </div>
              <p className="text-[11px] text-[#68778B] leading-relaxed">
                {ownerVacancySummary.totalVacantTracked} vacant unit(s) · {ownerVacancySummary.riskAlerts.length} vacancy/pricing alert(s).
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('vacancyEngine')}
              className="w-full py-1.5 font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-lg hover:border-[#142B49]"
            >
              Open Vacancy Engine
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex flex-col justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-[#142B49]">
                <ClipboardCheck className="w-3.5 h-3.5 text-[#3985C9]" />
                <span>Condition Sign-Offs</span>
              </div>
              <p className="text-[11px] text-[#68778B] leading-relaxed">
                {pendingConditionSignOffs.length} Condition Report(s) awaiting Owner review & sign-off.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('inspections')}
              className="w-full py-1.5 font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-lg hover:border-[#142B49]"
            >
              Review Reports
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-display font-bold text-[#17283F]">My Properties Performance Comparison</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {ownedProps.map((p) => (
            <div key={p.id} className="p-4 rounded-xl border border-[#E5EAF0] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-data text-[#68778B]">{p.id}</span>
                <StatusText status={p.verificationState} />
              </div>
              <h4 className="text-sm font-bold text-[#17283F]">{p.name}</h4>
              <p className="text-xs text-[#68778B]">{p.area}, {p.city} · {p.currency}</p>
              <div className="flex justify-between text-xs tabular-nums pt-2 border-t border-[#E5EAF0]">
                <span>{p.occupiedUnits}/{p.totalUnits} Units</span>
                <span className="font-bold text-[#142B49]">{p.occupancyRate}% Occupied</span>
              </div>
              <button
                type="button"
                onClick={() => setOpenPropertyDetailModal(p.id)}
                className="w-full py-1.5 text-xs font-semibold text-[#142B49] bg-[#F5F6F8] hover:bg-[#E5EAF0] rounded-lg"
              >
                Open Property Profile
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

/* ---------------- 4. TENANT ---------------- */
const TenantDashboard: React.FC = () => {
  const {
    currentUser,
    leases,
    ledger,
    workOrders,
    documents,
    reservations,
    language,
    navigateTo,
  } = useApp();

  const myLease = leases.find((l) => l.tenantId === currentUser.tenantId) ?? leases[0];
  const statement = useMemo(
    () => buildTenantLedgerStatement(ledger, currentUser.tenantId ?? 'TEN-001', '2026'),
    [ledger, currentUser.tenantId]
  );
  const myComplaints = workOrders.filter((w) => w.tenantId === currentUser.tenantId);

  return (
    <div className="space-y-6">
      <div className="bg-[#142B49] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#C5A46D] font-medium">Active Residence · {myLease.propertyId}</div>
          <h2 className="text-2xl font-display font-bold mt-1">
            West Bay Residences — Unit {myLease.unitNumber}
          </h2>
          <p className="text-xs text-white/80 mt-1">
            Contract {myLease.contractRef} · Expires {myLease.endDate} · Monthly Rent{' '}
            {formatCurrency(myLease.monthlyRent, myLease.currency, language)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigateTo('statements')}
            className="px-4 py-2 text-xs font-semibold bg-white text-[#142B49] rounded-xl hover:bg-[#F5F6F8]"
          >
            View Statements
          </button>
          <button
            type="button"
            onClick={() => navigateTo('maintenance')}
            className="px-4 py-2 text-xs font-semibold border border-white/30 text-white rounded-xl hover:bg-white/10"
          >
            Report Maintenance
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          label="Monthly Rent"
          value={myLease.monthlyRent}
          prefix={`${myLease.currency} `}
          subtext="Due 1st of month"
        />
        <KPICard
          label="2026 Closing Balance"
          value={statement.annualClosing}
          decimals={2}
          prefix={`${statement.currency} `}
          subtext={`Paid: ${formatCurrency(statement.annualPaid, statement.currency, language)}`}
          onClick={() => navigateTo('statements')}
        />
        <KPICard
          label="My Maintenance Tickets"
          value={myComplaints.length}
          subtext="Owner assigns verified provider"
          onClick={() => navigateTo('maintenance')}
        />
        <KPICard
          label="Unit Reservations"
          value={reservations.length}
          subtext="Pending hold requests"
          onClick={() => navigateTo('wishlist')}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-[#17283F] flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-[#E5AA32]" /> Lease Expiry & Renewal Notice
            </h3>
            <StatusText status={myLease.status} />
          </div>
          <p className="text-xs text-[#68778B] leading-relaxed">
            Your lease expires on <strong className="text-[#17283F]">{myLease.endDate}</strong>. Alert schedule: 60 / 30 / 15 / 7 days before expiry.
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => navigateTo('leasing')}
              className="px-3.5 py-2 text-xs font-semibold bg-[#F5F6F8] text-[#142B49] rounded-xl hover:bg-[#E5EAF0]"
            >
              Lease & Onboarding Checklist
            </button>
            <button
              type="button"
              onClick={() => navigateTo('inspections')}
              className="px-3.5 py-2 text-xs font-semibold bg-[#F5F6F8] text-[#142B49] rounded-xl hover:bg-[#E5EAF0]"
            >
              Condition Passport
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-display font-bold text-[#17283F] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#142B49]" /> Recent Documents & Statements
            </h3>
            <button type="button" onClick={() => navigateTo('documents')} className="text-xs font-semibold text-[#142B49] hover:underline">
              All Documents
            </button>
          </div>
          <div className="space-y-2">
            {documents
              .filter((d) => d.allowedRoles.includes('tenant'))
              .slice(0, 3)
              .map((doc) => (
                <div key={doc.id} className="p-2.5 rounded-xl bg-[#F5F6F8] text-xs flex items-center justify-between gap-2">
                  <span className="font-medium text-[#17283F] truncate">{doc.name}</span>
                  <StatusText status={doc.status} />
                </div>
              ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/* ---------------- 5. MAINTENANCE PROVIDER ---------------- */
const MaintenanceProviderDashboard: React.FC = () => {
  const { currentUser, workOrders, navigateTo } = useApp();

  const assignedJobs = workOrders.filter((w) => w.assignedVendorId === currentUser.vendorId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">Maintenance Provider Operations</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Scoped strictly to assigned work orders · Owners retain invoice approval & complaint closure authority
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('workOrders')}
          className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] whitespace-nowrap"
        >
          Manage Work Orders
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard label="Assigned Work Orders" value={assignedJobs.length} onClick={() => navigateTo('workOrders')} />
        <KPICard
          label="In Progress / Scheduled"
          value={assignedJobs.filter((j) => ['Assigned', 'Scheduled', 'In Progress'].includes(j.status)).length}
        />
        <KPICard
          label="Pending Completion Evidence"
          value={assignedJobs.filter((j) => !j.hasAfterEvidence).length}
          accentGold
        />
        <KPICard
          label="Submitted Invoices"
          value={assignedJobs.filter((j) => Boolean(j.invoice)).length}
          onClick={() => navigateTo('invoices')}
        />
      </div>

      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-[#17283F]">Active Assigned Dispatch Queue</h3>
          <span className="text-xs text-[#68778B]">Technicians: Youssef Al-Khatib · Rami Haddad</span>
        </div>
        <div className="space-y-2.5">
          {assignedJobs.map((job) => (
            <div key={job.id} className="p-4 rounded-xl border border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <div className="flex items-center gap-2 font-semibold text-[#17283F]">
                  <Wrench className="w-3.5 h-3.5 text-[#142B49]" />
                  <span>{job.id} · {job.category} · {job.propertyId} ({job.unitNumber})</span>
                </div>
                <p className="text-[#68778B]">{job.description}</p>
                <div className="text-[11px] text-[#68778B]">
                  Technician: {job.assignedTechnicianName} · Appointment: {job.scheduledDate ?? job.preferredAppointment}
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <StatusText status={job.status} />
                <button
                  type="button"
                  onClick={() => navigateTo('workOrders')}
                  className="px-3 py-1.5 font-semibold text-[#142B49] bg-[#F5F6F8] hover:bg-[#E5EAF0] rounded-lg inline-flex items-center gap-1"
                >
                  <span>Update</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="p-4 rounded-xl bg-white border border-[#E5EAF0] text-xs text-[#68778B] flex items-start gap-2.5">
        <ShieldCheck className="w-4 h-4 text-[#142B49] shrink-0 mt-0.5" />
        <span>
          Provider governance: You may acknowledge jobs, update schedules, upload before/after photographs, and submit invoices.
          You cannot browse unassigned properties, approve your own invoices, or close owner complaints.
        </span>
      </div>
    </div>
  );
};
