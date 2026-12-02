import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  ClipboardList,
  Compass,
  FileCheck2,
  Info,
  Megaphone,
  Plus,
  QrCode,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Square,
  TrendingDown,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  computePropertyBuildingHealth,
  computeVacancyIntelligence,
  type BuildingHealthState,
} from '../../services/intelligenceEngine';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { EmptyState, KPICard, Modal, StatusText } from '../ui/Primitives';
import type { PreventiveMaintenanceSchedule } from '../../types/pma';

type BuildingHealthTab = 'health' | 'alerts' | 'pm' | 'assets';
type VacancyEngineTab = 'readiness' | 'risks' | 'pricing' | 'automation';

function getHealthBadgeClasses(status: BuildingHealthState): {
  bar: string;
  text: string;
  pill: string;
} {
  switch (status) {
    case 'Healthy':
      return {
        bar: 'bg-[#21966A]',
        text: 'text-[#21966A]',
        pill: 'bg-[#21966A]/10 text-[#21966A] border-[#21966A]/30',
      };
    case 'Attention Required':
      return {
        bar: 'bg-[#E5AA32]',
        text: 'text-[#B57B14]',
        pill: 'bg-[#E5AA32]/15 text-[#B57B14] border-[#E5AA32]/30',
      };
    case 'Critical':
      return {
        bar: 'bg-[#D94B4B]',
        text: 'text-[#D94B4B]',
        pill: 'bg-[#D94B4B]/10 text-[#D94B4B] border-[#D94B4B]/30',
      };
    default:
      return {
        bar: 'bg-[#68778B]',
        text: 'text-[#68778B]',
        pill: 'bg-[#F5F6F8] text-[#68778B] border-[#E5EAF0]',
      };
  }
}

export const BuildingHealthAndVacancy: React.FC<{ mode: 'buildingHealth' | 'vacancyEngine' }> = ({
  mode,
}) => {
  const {
    assets,
    properties,
    units,
    leases,
    leads,
    reservations,
    workOrders,
    vendors,
    inspections,
    pmSchedules,
    predictiveAlerts,
    vacancyConfig,
    currentUser,
    language,
    navigateTo,
    setSelectedPropertyId,
    updateUnitReadiness,
    advertiseReadyUnit,
    addPmSchedule,
    approvePmSchedule,
    completePmSchedule,
    acknowledgePredictiveAlert,
    resolvePredictiveAlert,
    assignWorkOrderFromAlert,
    updateVacancyWorkflowConfig,
    addToast,
  } = useApp();

  const isOwner = currentUser.role === 'owner';
  const isAdmin = currentUser.role === 'company_admin';

  // Building Health state
  const [bhTab, setBhTab] = useState<BuildingHealthTab>('health');
  const [bhPropertyFilter, setBhPropertyFilter] = useState<string>('All');
  const [selectedAssetQr, setSelectedAssetQr] = useState<string | null>(null);
  const [alertVendorMap, setAlertVendorMap] = useState<Record<string, string>>({});
  const [newPmOpen, setNewPmOpen] = useState(false);
  const [pmForm, setPmForm] = useState({
    propertyId: '',
    assetId: '',
    systemCategory: 'HVAC' as PreventiveMaintenanceSchedule['systemCategory'],
    title: '',
    frequency: 'Quarterly' as PreventiveMaintenanceSchedule['frequency'],
    customDays: 45,
    nextDueDate: '2026-12-15',
    assignedVendorId: '',
    checklistNotes: '',
  });

  // Vacancy Engine state
  const [vacTab, setVacTab] = useState<VacancyEngineTab>('readiness');
  const [vacPropertyFilter, setVacPropertyFilter] = useState<string>('All');

  const permittedProps = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );
  const permittedIds = useMemo(() => permittedProps.map((p) => p.id), [permittedProps]);

  // USP 2 Computations
  const healthAssessments = useMemo(() => {
    const targetProps =
      bhPropertyFilter === 'All'
        ? permittedProps
        : permittedProps.filter((p) => p.id === bhPropertyFilter);
    return targetProps.map((prop) => ({
      prop,
      assessment: computePropertyBuildingHealth(
        prop.id,
        assets,
        workOrders,
        pmSchedules,
        inspections
      ),
    }));
  }, [permittedProps, bhPropertyFilter, assets, workOrders, pmSchedules, inspections]);

  const scopedAssets = useMemo(
    () =>
      assets.filter(
        (a) =>
          permittedIds.includes(a.propertyId) &&
          (bhPropertyFilter === 'All' || a.propertyId === bhPropertyFilter)
      ),
    [assets, permittedIds, bhPropertyFilter]
  );

  const scopedAlerts = useMemo(
    () =>
      predictiveAlerts.filter(
        (a) =>
          permittedIds.includes(a.propertyId) &&
          (bhPropertyFilter === 'All' || a.propertyId === bhPropertyFilter)
      ),
    [predictiveAlerts, permittedIds, bhPropertyFilter]
  );

  const scopedPmSchedules = useMemo(
    () =>
      pmSchedules.filter(
        (s) =>
          permittedIds.includes(s.propertyId) &&
          (bhPropertyFilter === 'All' || s.propertyId === bhPropertyFilter)
      ),
    [pmSchedules, permittedIds, bhPropertyFilter]
  );

  // USP 4 Computations
  const scopedVacPropertyIds = useMemo(
    () =>
      vacPropertyFilter === 'All'
        ? permittedIds
        : permittedIds.filter((id) => id === vacPropertyFilter),
    [permittedIds, vacPropertyFilter]
  );

  const vacantUnits = useMemo(
    () => units.filter((u) => u.status === 'Vacant' && scopedVacPropertyIds.includes(u.propertyId)),
    [units, scopedVacPropertyIds]
  );

  const vacancyIntel = useMemo(
    () =>
      computeVacancyIntelligence(
        properties,
        units,
        leases,
        leads,
        reservations,
        inspections,
        vacancyConfig,
        scopedVacPropertyIds
      ),
    [properties, units, leases, leads, reservations, inspections, vacancyConfig, scopedVacPropertyIds]
  );

  /* ============================================================================
   * MODE 1: USP 2 — PREDICTIVE PROPERTY MAINTENANCE & BUILDING HEALTH
   * ============================================================================ */
  if (mode === 'buildingHealth') {
    const healthyCount = healthAssessments.filter((h) => h.assessment.status === 'Healthy').length;
    const attentionCount = healthAssessments.filter(
      (h) => h.assessment.status === 'Attention Required'
    ).length;
    const criticalCount = healthAssessments.filter((h) => h.assessment.status === 'Critical').length;
    const unknownCount = healthAssessments.filter((h) => h.assessment.status === 'Unknown').length;
    const activeAlertsCount = scopedAlerts.filter((a) => a.status !== 'Resolved').length;
    const overduePmCount = scopedPmSchedules.filter((s) => s.status === 'Overdue').length;
    const pmDoneOrSched = scopedPmSchedules.filter(
      (s) => s.status === 'Completed' || s.status === 'Scheduled'
    ).length;
    const pmCompletionPct =
      scopedPmSchedules.length > 0 ? Math.round((pmDoneOrSched / scopedPmSchedules.length) * 100) : 0;

    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold text-[#17283F]">
              Predictive Maintenance & Building Health Intelligence
            </h2>
            <p className="text-xs text-[#68778B] mt-0.5">
              Operational building health indicators, rule-based predictive risk alerts, preventive maintenance schedules & QR asset registry
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bhPropertyFilter}
              onChange={(e) => setBhPropertyFilter(e.target.value)}
              aria-label="Filter building health by property"
              className="px-3 py-2 text-xs bg-white border border-[#E5EAF0] rounded-xl text-[#17283F]"
            >
              <option value="All">All Authorised Properties ({permittedProps.length})</option>
              {permittedProps.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.name}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => navigateTo('propertyExplorer')}
              className="px-3.5 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-xl hover:border-[#142B49] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Compass className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>Building Health Map Layer</span>
            </button>
            {(isOwner || isAdmin) && (
              <button
                type="button"
                onClick={() => {
                  setPmForm((prev) => ({
                    ...prev,
                    propertyId:
                      bhPropertyFilter !== 'All'
                        ? bhPropertyFilter
                        : permittedProps[0]?.id ?? 'QAT-PROP-001',
                    assignedVendorId: vendors.find((v) => v.verified)?.id ?? '',
                  }));
                  setNewPmOpen(true);
                }}
                className="px-3.5 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New PM Schedule</span>
              </button>
            )}
          </div>
        </div>

        {/* Governance & Operational Disclaimer */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E5EAF0] flex items-start gap-2.5 text-xs text-[#68778B]">
          <Info className="w-4 h-4 text-[#142B49] shrink-0 mt-0.5" />
          <span>
            <strong className="text-[#17283F]">Operational Indicator Notice:</strong> Building Health scores reflect logged assets, open work orders, preventive service adherence, and unresolved Condition Report items. This score is an operational decision indicator — not a certified structural or civil engineering inspection. Properties with zero recorded maintenance or asset data strictly report <strong>Unknown / Insufficient Data</strong>.
          </span>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
          <KPICard
            label="Monitored Properties"
            value={healthAssessments.length}
            subtext={`${healthyCount} Healthy · ${unknownCount} Unknown`}
          />
          <KPICard
            label="Attention / Critical"
            value={attentionCount + criticalCount}
            subtext={`${criticalCount} Critical · ${attentionCount} Attention`}
            accentGold
          />
          <KPICard
            label="Active Predictive Risks"
            value={activeAlertsCount}
            subtext="Pattern-flagged items"
            onClick={() => setBhTab('alerts')}
          />
          <KPICard
            label="Overdue PM Tasks"
            value={overduePmCount}
            subtext={`${scopedPmSchedules.length} total schedules`}
            onClick={() => setBhTab('pm')}
          />
          <KPICard
            label="Preventive Adherence"
            value={pmCompletionPct}
            suffix="%"
            subtext="Completed + On-Schedule"
            onClick={() => setBhTab('pm')}
          />
          <KPICard
            label="Tracked Asset Register"
            value={scopedAssets.length}
            subtext={`${scopedAssets.filter((a) => a.status === 'Overdue Service').length} overdue service`}
            onClick={() => setBhTab('assets')}
          />
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl w-fit">
          {(
            [
              ['health', `Building Health (${healthAssessments.length})`],
              ['alerts', `Predictive Risk Alerts (${activeAlertsCount} Active)`],
              ['pm', `Preventive Schedules (${scopedPmSchedules.length})`],
              ['assets', `Asset Register & QR (${scopedAssets.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setBhTab(id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                bhTab === id ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: BUILDING HEALTH OVERVIEW & 6-SYSTEM BREAKDOWN */}
        {bhTab === 'health' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {healthAssessments.map(({ prop, assessment }) => {
              const style = getHealthBadgeClasses(assessment.status);
              return (
                <div
                  key={prop.id}
                  className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4 text-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-mono-data text-[11px] text-[#68778B]">
                        {prop.id} · {prop.area}, {prop.city}
                      </div>
                      <h3 className="text-base font-display font-bold text-[#17283F] truncate mt-0.5">
                        {language === 'ar' ? prop.nameAr : prop.name}
                      </h3>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold ${style.pill}`}
                      >
                        {assessment.score !== null
                          ? `${assessment.score}/100 · ${assessment.status}`
                          : 'Unknown / Insufficient Data'}
                      </span>
                      <span className="text-[10px] text-[#68778B]">
                        Data Coverage: {assessment.dataCompleteness}
                      </span>
                    </div>
                  </div>

                  {/* Operational Score Meter */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] mb-1 tabular-nums">
                      <span className="text-[#68778B]">Operational Building Health Score</span>
                      <span className={`font-bold ${style.text}`}>
                        {assessment.score !== null ? `${assessment.score}%` : 'Insufficient Data'}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-[#E5EAF0] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${style.bar} rounded-full transition-all duration-300`}
                        style={{ width: `${assessment.score !== null ? assessment.score : 12}%` }}
                      />
                    </div>
                  </div>

                  {/* Operational Counts */}
                  <div className="grid grid-cols-4 gap-2 p-3 rounded-xl bg-[#F5F6F8] tabular-nums text-center">
                    <div>
                      <div className="text-[10px] text-[#68778B]">Open Issues</div>
                      <div className="font-bold text-[#17283F] mt-0.5">{assessment.openIssuesCount}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#68778B]">Critical</div>
                      <div className="font-bold text-[#D94B4B] mt-0.5">{assessment.criticalIssuesCount}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#68778B]">Overdue PM</div>
                      <div className="font-bold text-[#B57B14] mt-0.5">{assessment.overduePmCount}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[#68778B]">Condition Defects</div>
                      <div className="font-bold text-[#142B49] mt-0.5">
                        {assessment.unresolvedConditionDefects}
                      </div>
                    </div>
                  </div>

                  {/* 6-System Indicators */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[#17283F]">
                      6-System Operational Status
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {assessment.systemIndicators.map((sys) => {
                        const sysStyle = getHealthBadgeClasses(sys.state);
                        return (
                          <div
                            key={sys.system}
                            className="p-2.5 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/60"
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-semibold text-[#17283F] truncate">{sys.system}</span>
                              <span className={`w-2 h-2 rounded-full shrink-0 ${sysStyle.bar}`} />
                            </div>
                            <div className={`text-[10px] font-semibold mt-0.5 ${sysStyle.text}`}>
                              {sys.state}
                            </div>
                            <div className="text-[10px] text-[#68778B] truncate mt-0.5">{sys.note}</div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Explainable Contributing Factors */}
                  <div className="pt-2 border-t border-[#E5EAF0] space-y-1">
                    <div className="text-[11px] font-semibold text-[#17283F]">Contributing Factors</div>
                    <ul className="space-y-1 text-[11px] text-[#68778B]">
                      {assessment.factorsSummary.map((f, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#C5A46D] mt-1.5 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#E5EAF0]">
                    <span className="text-[11px] text-[#68778B]">
                      PM Completion:{' '}
                      <strong className="text-[#17283F]">
                        {assessment.preventiveCompletionRate !== null
                          ? `${assessment.preventiveCompletionRate}%`
                          : 'Not yet scheduled'}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPropertyId(prop.id);
                        navigateTo('propertyExplorer');
                      }}
                      className="text-xs font-semibold text-[#142B49] hover:underline"
                    >
                      Inspect on Health Map →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: PREDICTIVE RISK DETECTION & ALERTS WORKFLOW */}
        {bhTab === 'alerts' && (
          <div className="space-y-3">
            {scopedAlerts.length === 0 ? (
              <EmptyState
                title="No Predictive Alerts Flagged"
                description="No recurring breakdown patterns or overdue maintenance escalation risks match your current property scope."
              />
            ) : (
              scopedAlerts.map((alert) => {
                const prop = properties.find((p) => p.id === alert.propertyId);
                const selectedVendor = alertVendorMap[alert.id] ?? '';
                const verifiedVendors = vendors.filter((v) => v.verified && v.active);

                return (
                  <div
                    key={alert.id}
                    className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2">
                      <div>
                        <div className="font-mono-data text-[#68778B]">
                          {alert.id} · {alert.propertyId} ({prop?.name})
                          {alert.assetId ? ` · Asset ${alert.assetId}` : ''} · Detected {alert.detectedAt}
                        </div>
                        <h4 className="text-sm font-display font-bold text-[#17283F] mt-0.5 flex items-center gap-2">
                          <AlertTriangle
                            className={`w-4 h-4 shrink-0 ${
                              alert.riskLevel === 'Critical'
                                ? 'text-[#D94B4B]'
                                : alert.riskLevel === 'High'
                                ? 'text-[#E5AA32]'
                                : 'text-[#3985C9]'
                            }`}
                          />
                          <span>{alert.title}</span>
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusText status={alert.riskLevel} />
                        <StatusText status={alert.status} />
                        <span className="px-2 py-1 rounded-lg bg-[#F5F6F8] border border-[#E5EAF0] text-[11px] font-semibold text-[#17283F]">
                          Confidence: {alert.confidence}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F5F6F8]">
                      <div>
                        <div className="font-semibold text-[#17283F] mb-0.5">Supporting Evidence & Pattern</div>
                        <p className="text-[#68778B] leading-relaxed">{alert.evidence}</p>
                        <p className="text-[#142B49] font-medium mt-1">Pattern: {alert.pattern}</p>
                      </div>
                      <div>
                        <div className="font-semibold text-[#17283F] mb-0.5">Recommended Inspection & Action</div>
                        <p className="text-[#68778B] leading-relaxed">{alert.recommendedInspection}</p>
                        <p className="text-[#21966A] font-medium mt-1">Action: {alert.suggestedAction}</p>
                      </div>
                    </div>

                    {alert.dataLimitations && (
                      <div className="text-[11px] text-[#68778B] italic">
                        Data Limitation Note: {alert.dataLimitations}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5EAF0]">
                      <div className="text-[11px] text-[#68778B]">
                        {alert.acknowledgedBy && (
                          <span>
                            Acknowledged by <strong>{alert.acknowledgedBy}</strong> ({alert.acknowledgedAt})
                          </span>
                        )}
                        {alert.linkedWorkOrderId && (
                          <span className="ms-2 font-mono-data font-semibold text-[#142B49]">
                            · Linked Work Order: {alert.linkedWorkOrderId}
                          </span>
                        )}
                      </div>

                      {alert.status !== 'Resolved' && (
                        <div className="flex flex-wrap items-center gap-2">
                          {alert.status === 'Active' && (
                            <button
                              type="button"
                              onClick={() => acknowledgePredictiveAlert(alert.id)}
                              className="px-3 py-1.5 font-semibold border border-[#E5EAF0] bg-[#F5F6F8] text-[#17283F] rounded-lg hover:border-[#142B49]"
                            >
                              Acknowledge Alert
                            </button>
                          )}

                          {!alert.linkedWorkOrderId && (
                            <>
                              <select
                                value={selectedVendor}
                                onChange={(e) =>
                                  setAlertVendorMap({ ...alertVendorMap, [alert.id]: e.target.value })
                                }
                                aria-label="Select verified vendor for alert work order"
                                className="px-2.5 py-1.5 bg-white border border-[#E5EAF0] rounded-lg text-xs"
                              >
                                <option value="">Owner Review Queue (No Direct Vendor)</option>
                                {verifiedVendors.map((v) => (
                                  <option key={v.id} value={v.id}>
                                    {v.name} (SLA {v.slaComplianceRate}%)
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() =>
                                  assignWorkOrderFromAlert(alert.id, selectedVendor || undefined)
                                }
                                className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg hover:bg-[#203B5C] inline-flex items-center gap-1"
                              >
                                <Wrench className="w-3.5 h-3.5" />
                                <span>Create & Assign Work Order</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => resolvePredictiveAlert(alert.id)}
                            className="px-3 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg hover:bg-[#1a7c58]"
                          >
                            Resolve
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: PREVENTIVE MAINTENANCE SCHEDULER */}
        {bhTab === 'pm' && (
          <div className="space-y-3">
            {scopedPmSchedules.length === 0 ? (
              <EmptyState
                title="No Preventive Schedules Configured"
                description="Schedule Daily, Weekly, Monthly, Quarterly, Half-Yearly, Annual, or Custom inspections for HVAC, Elevators, Pumps, and Fire Safety."
              />
            ) : (
              scopedPmSchedules.map((sch) => {
                const prop = properties.find((p) => p.id === sch.propertyId);
                return (
                  <div
                    key={sch.id}
                    className="bg-white border border-[#E5EAF0] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 font-mono-data text-[#68778B]">
                        <span>{sch.id}</span>
                        <span>·</span>
                        <span>{sch.propertyId} ({prop?.name})</span>
                        {sch.assetId && (
                          <>
                            <span>·</span>
                            <span>Asset {sch.assetId}</span>
                          </>
                        )}
                      </div>
                      <div className="text-sm font-display font-bold text-[#17283F] flex flex-wrap items-center gap-2">
                        <span>{sch.title}</span>
                        <span className="px-2 py-0.5 rounded bg-[#F5F6F8] border border-[#E5EAF0] text-[11px] font-semibold text-[#142B49]">
                          {sch.systemCategory}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#C5A46D]/15 text-[#142B49] text-[11px] font-semibold">
                          {sch.frequency}
                          {sch.frequency === 'Custom' && sch.customDays ? ` (${sch.customDays}d)` : ''}
                        </span>
                      </div>
                      <div className="text-[#68778B]">
                        Next Due: <strong className="text-[#17283F]">{sch.nextDueDate}</strong>
                        {sch.lastCompletedDate && ` · Last Completed: ${sch.lastCompletedDate}`}
                        {sch.assignedVendorName && ` · Assigned Vendor: ${sch.assignedVendorName}`}
                      </div>
                      {sch.checklistNotes && (
                        <div className="text-[11px] text-[#68778B]">Scope: {sch.checklistNotes}</div>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <StatusText status={sch.status} />
                      {!sch.ownerApproved && isOwner && (
                        <button
                          type="button"
                          onClick={() => approvePmSchedule(sch.id)}
                          className="px-3 py-1.5 font-semibold bg-[#C5A46D] text-[#142B49] rounded-lg hover:bg-[#b5935c]"
                        >
                          Owner Approve Schedule
                        </button>
                      )}
                      {sch.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => completePmSchedule(sch.id)}
                          className="px-3 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg hover:bg-[#1a7c58]"
                        >
                          Mark Cycle Completed
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 4: ASSET REGISTER & QR TRACKING */}
        {bhTab === 'assets' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {scopedAssets.map((asset) => (
              <div
                key={asset.id}
                className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono-data text-[#68778B]">
                      {asset.id} · {asset.propertyId}
                    </div>
                    <h4 className="text-sm font-display font-bold text-[#17283F] mt-0.5">
                      {asset.assetType} — {asset.manufacturer} {asset.model}
                    </h4>
                  </div>
                  <StatusText status={asset.status} />
                </div>

                <div className="text-[#68778B]">
                  {asset.building} · {asset.location} · Installed {asset.installDate}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F5F6F8] tabular-nums">
                  <div>
                    <div className="text-[#68778B]">Last Service</div>
                    <div className="font-semibold text-[#17283F]">{asset.lastServiceDate}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Next Service</div>
                    <div className="font-semibold text-[#142B49]">{asset.nextServiceDate}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Warranty Expiry</div>
                    <div className="font-semibold text-[#17283F]">{asset.warrantyExpiry}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Service Logs</div>
                    <div className="font-semibold text-[#17283F]">
                      {asset.serviceHistoryCount ?? 1} cycle(s)
                    </div>
                  </div>
                </div>

                {asset.supportingDocRef && (
                  <div className="text-[11px] text-[#68778B] flex items-center gap-1.5">
                    <FileCheck2 className="w-3.5 h-3.5 text-[#142B49]" />
                    <span>Supporting Doc Ref: <strong className="font-mono-data">{asset.supportingDocRef}</strong></span>
                  </div>
                )}

                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#68778B]">
                    Failures (12m): <strong className="text-[#17283F]">{asset.failuresLast12Months}</strong> · Provider: {asset.serviceProvider}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedAssetQr(selectedAssetQr === asset.qrCodeRef ? null : asset.qrCodeRef)
                    }
                    className="px-2.5 py-1.5 font-semibold text-[#142B49] bg-[#F5F6F8] rounded-lg inline-flex items-center gap-1"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>{asset.qrCodeRef}</span>
                  </button>
                </div>

                {selectedAssetQr === asset.qrCodeRef && (
                  <div className="p-3 rounded-xl bg-[#142B49] text-white flex items-center justify-between">
                    <div>
                      <div className="font-semibold">QR Asset Tag Active</div>
                      <div className="font-mono-data text-white/80">{asset.qrCodeRef}</div>
                    </div>
                    <Activity className="w-5 h-5 text-[#C5A46D]" />
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* New Preventive Maintenance Schedule Modal */}
        <Modal
          open={newPmOpen}
          onClose={() => setNewPmOpen(false)}
          title="Schedule Preventive Maintenance Cycle"
          subtitle="Supports Daily, Weekly, Monthly, Quarterly, Half-Yearly, Annual, or Custom intervals with Owner approval"
          maxWidthClass="max-w-lg"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pmForm.title.trim()) {
                addToast('error', 'Schedule title is required.');
                return;
              }
              const vendor = vendors.find((v) => v.id === pmForm.assignedVendorId);
              addPmSchedule({
                propertyId: pmForm.propertyId || permittedProps[0]?.id || 'QAT-PROP-001',
                assetId: pmForm.assetId || undefined,
                systemCategory: pmForm.systemCategory,
                title: pmForm.title,
                frequency: pmForm.frequency,
                customDays: pmForm.frequency === 'Custom' ? pmForm.customDays : undefined,
                nextDueDate: pmForm.nextDueDate,
                assignedVendorId: vendor?.id,
                assignedVendorName: vendor?.name,
                checklistNotes: pmForm.checklistNotes,
              });
              setPmForm({ ...pmForm, title: '', checklistNotes: '' });
              setNewPmOpen(false);
            }}
            className="space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Property *</label>
                <select
                  value={pmForm.propertyId}
                  onChange={(e) => setPmForm({ ...pmForm, propertyId: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                >
                  {permittedProps.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.id} — {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">System Category</label>
                <select
                  value={pmForm.systemCategory}
                  onChange={(e) =>
                    setPmForm({
                      ...pmForm,
                      systemCategory: e.target.value as PreventiveMaintenanceSchedule['systemCategory'],
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                >
                  {['HVAC', 'Elevator', 'Water Pump', 'Electrical', 'Plumbing', 'Fire Safety', 'General Inspection'].map(
                    (c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#17283F] mb-1">Schedule Title *</label>
              <input
                type="text"
                value={pmForm.title}
                onChange={(e) => setPmForm({ ...pmForm, title: e.target.value })}
                placeholder="e.g. Chiller Plant Pre-Summer Inspection"
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Frequency</label>
                <select
                  value={pmForm.frequency}
                  onChange={(e) =>
                    setPmForm({
                      ...pmForm,
                      frequency: e.target.value as PreventiveMaintenanceSchedule['frequency'],
                    })
                  }
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                >
                  {['Daily', 'Weekly', 'Monthly', 'Quarterly', 'Half-Yearly', 'Annual', 'Custom'].map(
                    (f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    )
                  )}
                </select>
              </div>
              {pmForm.frequency === 'Custom' && (
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Every (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={pmForm.customDays}
                    onChange={(e) => setPmForm({ ...pmForm, customDays: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
              )}
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Next Due Date</label>
                <input
                  type="date"
                  value={pmForm.nextDueDate}
                  onChange={(e) => setPmForm({ ...pmForm, nextDueDate: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block font-medium text-[#17283F] mb-1">Preferred Verified Vendor</label>
              <select
                value={pmForm.assignedVendorId}
                onChange={(e) => setPmForm({ ...pmForm, assignedVendorId: e.target.value })}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
              >
                <option value="">Assign Later</option>
                {vendors
                  .filter((v) => v.verified && v.active)
                  .map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.categories.join(', ')})
                    </option>
                  ))}
              </select>
            </div>

            <div>
              <label className="block font-medium text-[#17283F] mb-1">Checklist Scope</label>
              <textarea
                rows={2}
                value={pmForm.checklistNotes}
                onChange={(e) => setPmForm({ ...pmForm, checklistNotes: e.target.value })}
                placeholder="Safety tests, filter replacements, calibration steps..."
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E5EAF0]">
              <button
                type="button"
                onClick={() => setNewPmOpen(false)}
                className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#68778B] rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
              >
                Save PM Schedule
              </button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  /* ============================================================================
   * MODE 2: USP 4 — RENTAL VACANCY REDUCTION ENGINE
   * ============================================================================ */
  const readyCount = vacantUnits.filter(
    (u) =>
      u.readiness.cleaning &&
      u.readiness.maintenance &&
      u.readiness.inspection &&
      u.readiness.listingReady
  ).length;
  const advertisedCount = vacantUnits.filter((u) => Boolean(u.advertised)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Rental Vacancy Reduction & Turnaround Engine
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Track vacant unit readiness, pre-relisting Condition Report blocks, conversion funnel, pricing benchmarks & automated expiry alerts
          </p>
        </div>

        <select
          value={vacPropertyFilter}
          onChange={(e) => setVacPropertyFilter(e.target.value)}
          aria-label="Filter vacancy engine by property"
          className="px-3 py-2 text-xs bg-white border border-[#E5EAF0] rounded-xl text-[#17283F] w-fit"
        >
          <option value="All">All Authorised Properties ({permittedProps.length})</option>
          {permittedProps.map((p) => (
            <option key={p.id} value={p.id}>
              {p.id} — {p.name}
            </option>
          ))}
        </select>
      </div>

      {/* Vacancy Reduction KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <KPICard
          label="Tracked Vacant Units"
          value={vacancyIntel.totalVacantTracked}
          subtext={`${readyCount} ready · ${advertisedCount} advertised`}
        />
        <KPICard
          label="Avg Vacancy Duration"
          value={vacancyIntel.avgVacancyDays ?? 0}
          suffix={vacancyIntel.avgVacancyDays !== null ? 'd' : ''}
          subtext={`${vacancyIntel.vacantOver30Days} unit(s) >30 days`}
        />
        <KPICard
          label="Expiring Leases"
          value={vacancyIntel.expiringLeasesCount}
          subtext="Within alert window"
          accentGold
        />
        <KPICard
          label="Est. QAR Vacancy Loss/mo"
          value={vacancyIntel.potentialMonthlyLossByCurrency.QAR}
          prefix="QAR "
          subtext={`AED: ${formatCurrency(vacancyIntel.potentialMonthlyLossByCurrency.AED, 'AED', language)}/mo`}
        />
        <KPICard
          label="Enquiry → Viewing"
          value={vacancyIntel.funnel.enquiryToViewingRate}
          decimals={1}
          suffix="%"
          subtext={`${vacancyIntel.funnel.viewings} of ${vacancyIntel.funnel.enquiries} leads`}
        />
        <KPICard
          label="Risk Alerts Detected"
          value={vacancyIntel.riskAlerts.length}
          subtext="Duration / Condition / Expiry"
          onClick={() => setVacTab('risks')}
        />
      </div>

      {/* Interactive Leasing Conversion Funnel */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-display font-bold text-[#17283F]">
            Leasing Conversion Funnel (Portfolio Scope)
          </h3>
          <span className="text-[11px] text-[#68778B]">
            Derived from active unit listings, CRM leads, reservations & active leases
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs tabular-nums">
          {[
            { label: 'Active Listings', val: vacancyIntel.funnel.activeListings, color: 'border-[#142B49] bg-[#142B49]/5' },
            { label: 'Enquiries / Holds', val: vacancyIntel.funnel.enquiries, color: 'border-[#3985C9] bg-[#3985C9]/5' },
            { label: 'Viewings Booked', val: vacancyIntel.funnel.viewings, color: 'border-[#C5A46D] bg-[#C5A46D]/10' },
            { label: 'Offers / Negotiation', val: vacancyIntel.funnel.offers, color: 'border-[#E5AA32] bg-[#E5AA32]/10' },
            { label: 'Leases Active / Closed', val: vacancyIntel.funnel.leasesClosed, color: 'border-[#21966A] bg-[#21966A]/10' },
          ].map((stage, idx) => (
            <div key={stage.label} className={`p-3 rounded-xl border ${stage.color}`}>
              <div className="text-[10px] font-mono-data text-[#68778B]">Stage 0{idx + 1}</div>
              <div className="font-semibold text-[#17283F] mt-0.5">{stage.label}</div>
              <div className="text-lg font-display font-bold text-[#142B49] mt-1">{stage.val}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Vacancy Engine Sub-Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl w-fit">
        {(
          [
            ['readiness', `Unit Readiness & Pre-Relisting (${vacantUnits.length})`],
            ['risks', `Vacancy Risk Detection (${vacancyIntel.riskAlerts.length})`],
            ['pricing', `Rental Pricing Intelligence (${vacancyIntel.pricingComparisons.length})`],
            ['automation', 'Automated Workflow Config'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setVacTab(id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              vacTab === id ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: UNIT READINESS & PRE-RELISTING CONDITION GATE */}
      {vacTab === 'readiness' && (
        <div className="space-y-3">
          {vacantUnits.length === 0 ? (
            <EmptyState
              title="No Vacant Units in Selected Scope"
              description="All units within the selected portfolio filter are currently occupied or reserved."
            />
          ) : (
            vacantUnits.map((unit) => {
              const prop = properties.find((p) => p.id === unit.propertyId);
              const daysVacant = unit.vacantSince
                ? Math.max(
                    1,
                    Math.round(
                      (new Date('2026-11-26').getTime() - new Date(unit.vacantSince).getTime()) /
                        86400000
                    )
                  )
                : 14;
              const allReady =
                unit.readiness.cleaning &&
                unit.readiness.maintenance &&
                unit.readiness.inspection &&
                unit.readiness.listingReady;
              const preRelistCheck = vacancyIntel.preRelistingBlockersByUnit[unit.id];

              return (
                <div
                  key={unit.id}
                  className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-4 min-w-0">
                      <div className="w-24 h-20 rounded-xl overflow-hidden bg-[#E5EAF0] shrink-0 border border-[#E5EAF0] flex items-center justify-center">
                        {prop?.images[0] ? (
                          <img
                            src={prop.images[0]}
                            alt={prop.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Building2 className="w-6 h-6 text-[#68778B]" />
                        )}
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 font-mono-data text-[#68778B]">
                          <span>{unit.propertyId}</span>
                          <span>·</span>
                          <span>Unit {unit.unitNumber}</span>
                          <span>·</span>
                          <span>Vacant Since {unit.vacantSince}</span>
                        </div>
                        <div className="text-sm font-display font-bold text-[#17283F] truncate">
                          {prop ? (language === 'ar' ? prop.nameAr : prop.name) : unit.propertyId}
                        </div>
                        <div className="text-[#17283F] font-semibold tabular-nums">
                          {daysVacant} Days Vacant ·{' '}
                          {formatCurrency(unit.monthlyRent, unit.currency, language)}/mo
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(
                        [
                          ['cleaning', 'Cleaning'],
                          ['maintenance', 'Maintenance'],
                          ['inspection', 'Inspection'],
                          ['listingReady', 'Listing Ready'],
                        ] as const
                      ).map(([field, label]) => {
                        const done = unit.readiness[field];
                        return (
                          <button
                            key={field}
                            type="button"
                            onClick={() => updateUnitReadiness(unit.id, field)}
                            className={`px-3 py-1.5 rounded-xl border font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                              done
                                ? 'bg-[#21966A]/10 border-[#21966A]/30 text-[#21966A]'
                                : 'bg-[#F5F6F8] border-[#E5EAF0] text-[#68778B]'
                            }`}
                          >
                            {done ? (
                              <CheckSquare className="w-3.5 h-3.5" />
                            ) : (
                              <Square className="w-3.5 h-3.5" />
                            )}
                            <span>{label}</span>
                          </button>
                        );
                      })}

                      {allReady && !unit.advertised && (
                        <button
                          type="button"
                          onClick={() => {
                            if (preRelistCheck?.blocked) {
                              addToast(
                                'warning',
                                `Pre-relisting Condition Report ${preRelistCheck.reportId} has ${preRelistCheck.defectCount} unresolved defect(s). Resolve in Condition Report first.`
                              );
                              return;
                            }
                            advertiseReadyUnit(unit.id);
                          }}
                          className={`px-4 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                            preRelistCheck?.blocked
                              ? 'bg-[#D94B4B] text-white hover:bg-[#b83b3b]'
                              : 'bg-[#142B49] hover:bg-[#203B5C] text-white'
                          }`}
                        >
                          <Megaphone className="w-3.5 h-3.5 text-[#C5A46D]" />
                          <span>{preRelistCheck?.blocked ? 'Condition Hold' : 'Property Ready'}</span>
                        </button>
                      )}

                      {allReady && unit.advertised && (
                        <span className="px-3.5 py-1.5 rounded-xl bg-[#21966A] text-white font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Advertised {unit.advertisedAt ? `· ${unit.advertisedAt}` : ''}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Pre-Relisting Condition Report Check */}
                  {preRelistCheck && (
                    <div
                      className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] ${
                        preRelistCheck.blocked
                          ? 'bg-[#D94B4B]/10 border-[#D94B4B]/30 text-[#D94B4B]'
                          : 'bg-[#F5F6F8] border-[#E5EAF0] text-[#68778B]'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        {preRelistCheck.blocked ? (
                          <ShieldAlert className="w-4 h-4 shrink-0" />
                        ) : (
                          <ClipboardList className="w-4 h-4 text-[#21966A] shrink-0" />
                        )}
                        <span>
                          <strong>Pre-Relisting Condition Check:</strong> {preRelistCheck.summary}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigateTo('inspections')}
                        className="font-semibold underline whitespace-nowrap shrink-0 text-[#142B49]"
                      >
                        Open Condition Report →
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: VACANCY RISK DETECTION */}
      {vacTab === 'risks' && (
        <div className="space-y-3">
          {vacancyIntel.riskAlerts.length === 0 ? (
            <EmptyState
              title="No Active Vacancy Risks"
              description="No extended vacancies, condition holds, or expiring leases detected in the current scope."
            />
          ) : (
            vacancyIntel.riskAlerts.map((risk) => (
              <div
                key={risk.id}
                className="bg-white border border-[#E5EAF0] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono-data text-[#68778B]">
                    <span>{risk.id}</span>
                    <span>·</span>
                    <span>{risk.propertyId} ({risk.propertyName})</span>
                    <span>·</span>
                    <span>Unit {risk.unitNumber}</span>
                    <span className="px-2 py-0.5 rounded bg-[#F5F6F8] text-[#142B49] font-semibold">
                      {risk.category}
                    </span>
                  </div>
                  <div className="text-sm font-display font-bold text-[#17283F]">{risk.reason}</div>
                  <div className="text-[#68778B]">{risk.supportingData}</div>
                  <div className="text-[#21966A] font-medium">
                    Recommended Action: {risk.recommendedAction}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <StatusText status={risk.riskLevel} />
                  {risk.category === 'Condition Hold' ? (
                    <button
                      type="button"
                      onClick={() => navigateTo('inspections')}
                      className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                    >
                      Review Condition Report
                    </button>
                  ) : risk.category === 'Lease Expiring' ? (
                    <button
                      type="button"
                      onClick={() => navigateTo('leasing')}
                      className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                    >
                      Open Leasing & Renewals
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => navigateTo('brokerDirectory')}
                      className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                    >
                      Share with Agent
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: INTERNAL PORTFOLIO RENTAL PRICING INTELLIGENCE */}
      {vacTab === 'pricing' && (
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-white border border-[#E5EAF0] flex items-start gap-2.5 text-xs text-[#68778B]">
            <TrendingDown className="w-4 h-4 text-[#C5A46D] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#17283F]">Internal Portfolio Benchmark Disclosure:</strong> Asking rents are benchmarked strictly against verified achieved leases and comparable units recorded inside the Kaizen property portfolio within the same city & currency — not external unverified third-party market claims. Owners retain final approval on any rent adjustments.
            </span>
          </div>

          <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                  <tr>
                    <th className="py-3 px-4 text-start font-medium">Property & Unit</th>
                    <th className="py-3 px-4 text-end font-medium">Current Asking</th>
                    <th className="py-3 px-4 text-end font-medium">Achieved Lease Avg (Same City)</th>
                    <th className="py-3 px-4 text-end font-medium">Internal Comparable Range</th>
                    <th className="py-3 px-4 text-end font-medium">Variance vs Achieved</th>
                    <th className="py-3 px-4 text-start font-medium">Pricing Signal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {vacancyIntel.pricingComparisons.map((row) => (
                    <tr key={row.unitId} className="hover:bg-[#F5F6F8]/60">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#17283F]">
                          {row.propertyName} — Unit {row.unitNumber}
                        </div>
                        <div className="font-mono-data text-[11px] text-[#68778B]">
                          {row.propertyId} · {row.currency}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-end font-bold text-[#142B49]">
                        {formatCurrency(row.currentAskingRent, row.currency, language)}
                      </td>
                      <td className="py-3 px-4 text-end">
                        {row.actualAchievedAvg !== null
                          ? formatCurrency(row.actualAchievedAvg, row.currency, language)
                          : 'Insufficient Data'}
                      </td>
                      <td className="py-3 px-4 text-end text-[#68778B]">
                        {formatCurrency(row.internalComparableMin, row.currency, language)} –{' '}
                        {formatCurrency(row.internalComparableMax, row.currency, language)}
                      </td>
                      <td className="py-3 px-4 text-end font-semibold">
                        {row.varianceVsInternalAvgPercent !== null
                          ? `${row.varianceVsInternalAvgPercent > 0 ? '+' : ''}${row.varianceVsInternalAvgPercent}%`
                          : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold ${
                            row.pricingSignal === 'Competitive'
                              ? 'bg-[#21966A]/10 text-[#21966A]'
                              : row.pricingSignal === 'Slightly Above Internal Comps'
                              ? 'bg-[#E5AA32]/15 text-[#B57B14]'
                              : 'bg-[#F5F6F8] text-[#68778B]'
                          }`}
                        >
                          {row.pricingSignal}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CONFIGURABLE AUTOMATED VACANCY WORKFLOW */}
      {vacTab === 'automation' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5 text-xs">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E5EAF0]">
            <div>
              <h3 className="text-base font-display font-bold text-[#17283F] flex items-center gap-2">
                <Sliders className="w-4 h-4 text-[#C5A46D]" />
                <span>Automated Lease Expiry & Pre-Relisting Governance Rules</span>
              </h3>
              <p className="text-[#68778B] mt-1">
                Configure pre-expiry alert intervals and mandatory Owner approval gates before rent changes or listing publication.
              </p>
            </div>
            <Settings className="w-5 h-5 text-[#68778B]" />
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-[#17283F]">Lease Expiry Alert Intervals (Days Before End)</div>
            <div className="flex flex-wrap gap-2">
              {[90, 60, 30, 15, 7].map((day) => {
                const active = vacancyConfig.alertIntervalsDays.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const next = active
                        ? vacancyConfig.alertIntervalsDays.filter((d) => d !== day)
                        : [...vacancyConfig.alertIntervalsDays, day].sort((a, b) => b - a);
                      updateVacancyWorkflowConfig({ alertIntervalsDays: next });
                    }}
                    className={`px-3.5 py-2 rounded-xl border font-semibold transition-colors ${
                      active
                        ? 'bg-[#142B49] text-white border-[#142B49]'
                        : 'bg-[#F5F6F8] text-[#68778B] border-[#E5EAF0]'
                    }`}
                  >
                    {day} Days
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {(
              [
                [
                  'autoRenewalCheck',
                  'Automated Tenant Renewal Intention Check',
                  'Automatically sends renewal confirmation prompt when lease enters alert window.',
                ],
                [
                  'requirePreRelistingConditionCheck',
                  'Require Clean Pre-Relisting Condition Report',
                  'Flags vacant units with unresolved Move-out defects before allowing Property Ready listing.',
                ],
                [
                  'ownerMustApproveRentChange',
                  'Require Owner Approval for Rent Adjustments',
                  'Suggested pricing reductions never apply automatically without explicit Owner authorization.',
                ],
                [
                  'ownerMustApproveListingPublish',
                  'Require Owner Sign-Off Before Listing Publish',
                  'Maintains full owner control over vacancy marketing activation.',
                ],
              ] as const
            ).map(([key, title, desc]) => {
              const checked = vacancyConfig[key];
              return (
                <div
                  key={key}
                  className="p-4 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/60 flex items-start justify-between gap-3"
                >
                  <div>
                    <div className="font-semibold text-[#17283F]">{title}</div>
                    <p className="text-[#68778B] mt-0.5 leading-relaxed">{desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateVacancyWorkflowConfig({ [key]: !checked })}
                    className={`px-3 py-1.5 rounded-lg font-semibold shrink-0 ${
                      checked
                        ? 'bg-[#21966A] text-white'
                        : 'bg-white border border-[#E5EAF0] text-[#68778B]'
                    }`}
                  >
                    {checked ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
