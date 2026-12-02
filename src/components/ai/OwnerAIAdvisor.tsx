import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  computeOwnerPropertyAdvisorData,
  safeParseJsonText,
} from '../../services/aiClientEngine';
import { StatusText } from '../ui/Primitives';
import { AIExplainabilityBlock, AIFeedbackBar } from './ContextualAIAssistant';
import type { OwnerActionCategory, OwnerActionTimeframe } from '../../types/pma';

const ACTION_CATEGORIES: OwnerActionCategory[] = [
  'Increase Rental Revenue',
  'Reduce Operating Costs',
  'Improve Occupancy',
  'Maintain Property Condition',
];

const TIMEFRAMES: OwnerActionTimeframe[] = [
  'Immediate Attention',
  'Short-Term Improvements',
  'Long-Term Improvements',
  'Preventive Actions',
];

export const OwnerAIAdvisor: React.FC = () => {
  const {
    currentUser,
    properties,
    units,
    leases,
    ledger,
    utilities,
    workOrders,
    inspections,
    predictiveAlerts,
    ownerActionPlans,
    updateOwnerActionPlanStatus,
    addAiAuditLog,
    addToast,
    language,
  } = useApp();

  const ownerId = currentUser.ownerId ?? 'OWN-001';

  const propertyReports = useMemo(
    () =>
      computeOwnerPropertyAdvisorData({
        ownerId,
        properties,
        units,
        leases,
        ledger,
        utilities,
        workOrders,
        inspections,
        predictiveAlerts,
      }),
    [ownerId, properties, units, leases, ledger, utilities, workOrders, inspections, predictiveAlerts]
  );

  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('ALL');
  const [selectedCategory, setSelectedCategory] = useState<'ALL' | OwnerActionCategory>('ALL');
  const [aiAdvisoryText, setAiAdvisoryText] = useState<string | null>(null);
  const [loadingAi, setLoadingAi] = useState(false);

  useEffect(() => {
    setSelectedPropertyId('ALL');
    setSelectedCategory('ALL');
    setAiAdvisoryText(null);
    setLoadingAi(false);
  }, [currentUser.id, ownerId, language]);

  const scopedReports = useMemo(
    () =>
      selectedPropertyId === 'ALL'
        ? propertyReports
        : propertyReports.filter((r) => r.property.id === selectedPropertyId),
    [propertyReports, selectedPropertyId]
  );

  const scopedPlans = useMemo(
    () =>
      ownerActionPlans.filter(
        (p) =>
          p.ownerId === ownerId &&
          (selectedPropertyId === 'ALL' || p.propertyId === selectedPropertyId) &&
          (selectedCategory === 'ALL' || p.category === selectedCategory)
      ),
    [ownerActionPlans, ownerId, selectedPropertyId, selectedCategory]
  );

  const buildOwnerFallbackSummary = () =>
    `Owner Portfolio Intelligence Summary (${ownerId}): Evaluated ${scopedReports.length} owned property/properties. ${scopedReports
      .map(
        (r) =>
          `${r.property.name} (${r.financial.currency} ${r.financial.netOperatingIncome.toLocaleString()} NOI · ${r.occupancy.occupancyRate}% occ · ${r.maintenance.openWorkOrders} open WOs)`
      )
      .join(' | ')}. Review prioritized action cards below to accept, delegate to your Property Agent, or request vendor quotes.`;

  const handleAskOwnerAdvisor = async () => {
    setLoadingAi(true);
    try {
      const resp = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query:
            selectedPropertyId === 'ALL'
              ? 'Summarize performance across my Qatar and UAE properties, highlighting where NOI improved or declined and which immediate owner actions protect returns.'
              : `Provide a focused 5-pillar performance analysis and prioritized next actions for property ${selectedPropertyId}.`,
          language,
          role: currentUser.role,
          userId: currentUser.id,
          moduleId: 'aiOwnerAdvisor',
          contextSummary: JSON.stringify({
            ownerId,
            ownedProperties: scopedReports.map((r) => ({
              id: r.property.id,
              name: r.property.name,
              occupancyRate: r.occupancy.occupancyRate,
              vacantUnits: r.occupancy.vacantUnits,
            })),
            openWorkOrders: workOrders
              .filter((w) => scopedReports.some((r) => r.property.id === w.propertyId) && w.status !== 'Closed')
              .map((w) => ({ id: w.id, category: w.category })),
            activePredictiveAlerts: predictiveAlerts
              .filter((a) => scopedReports.some((r) => r.property.id === a.propertyId) && a.status !== 'Resolved')
              .map((a) => ({ id: a.id, title: a.title })),
            ledgerTotalsByCurrency: {
              QAR_collected: scopedReports
                .filter((r) => r.financial.currency === 'QAR')
                .reduce((s, r) => s + r.financial.rentCollected, 0),
              AED_collected: scopedReports
                .filter((r) => r.financial.currency === 'AED')
                .reduce((s, r) => s + r.financial.rentCollected, 0),
            },
          }),
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);
      if (resp.ok && typeof data.answer === 'string' && data.answer.trim()) {
        setAiAdvisoryText(data.answer);
        addAiAuditLog({
          userId: currentUser.id,
          role: currentUser.role,
          serviceName: 'PropertyPerformanceAnalysisService',
          action: 'Generated Owner Property Performance Report',
          model: typeof data.model === 'string' ? data.model : 'configured-llm',
          summary: selectedPropertyId,
        });
      } else {
        setAiAdvisoryText(buildOwnerFallbackSummary());
      }
    } catch {
      setAiAdvisoryText(buildOwnerFallbackSummary());
      addToast('info', 'Generated Owner report from verified property ledger registers.');
    } finally {
      setLoadingAi(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Owner AI Property Performance & Optimisation Advisor
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Strictly scoped to your portfolio ({ownerId}) · 5-Pillar Performance Report & Prioritised Action Plan
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedPropertyId}
            onChange={(e) => setSelectedPropertyId(e.target.value)}
            aria-label="Filter owned property"
            className="px-3 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] rounded-xl text-[#142B49]"
          >
            <option value="ALL">All Owned Properties ({propertyReports.length})</option>
            {propertyReports.map((r) => (
              <option key={r.property.id} value={r.property.id}>
                {r.property.name} ({r.property.currency})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={loadingAi}
            onClick={() => void handleAskOwnerAdvisor()}
            className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
            <span>{loadingAi ? 'Analyzing...' : 'Generate AI Portfolio Summary'}</span>
          </button>
        </div>
      </div>

      {/* Live AI Executive Narrative */}
      {aiAdvisoryText && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-2 text-xs">
          <div className="font-display font-bold text-sm text-[#142B49] inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#C5A46D]" />
            <span>Owner Executive Performance Narrative</span>
          </div>
          <div className="text-[#17283F] whitespace-pre-wrap leading-relaxed">{aiAdvisoryText}</div>
          <AIExplainabilityBlock
            explainability={{
              what: 'Owner-scoped 5-pillar asset intelligence report',
              why: 'Connects ledger NOI, occupancy, maintenance backlog, pricing exposure, and Condition Passport.',
              supportingData: `${scopedReports.length} owned properties evaluated strictly in native currencies.`,
              period: 'Oct–Nov 2026 operational comparison window',
              assumptions: 'Recommendations do not execute rent changes or vendor awards automatically.',
              limitations: 'Requires owner review before instructing Property Agents or Vendors.',
              confidence: 'High',
              governanceNotice: 'Owner retains 100% decision authority over all properties, rents, and vendors.',
            }}
          />
          <AIFeedbackBar moduleId="aiOwnerAdvisor" targetId={selectedPropertyId} />
        </div>
      )}

      {/* 5-Pillar Per-Property Performance Breakdown Cards */}
      <div className="space-y-4">
        {scopedReports.map((rep) => (
          <div key={rep.property.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAF0]">
              <div>
                <div className="text-[11px] font-mono-data text-[#68778B]">
                  {rep.property.id} · {rep.property.area}, {rep.property.city} · {rep.property.category}
                </div>
                <h3 className="text-base font-display font-bold text-[#17283F]">
                  {language === 'ar' ? rep.property.nameAr : rep.property.name}
                </h3>
              </div>
              <div className="flex items-center gap-3 text-xs">
                {rep.financial.noiDeltaPercent !== null ? (
                  <span
                    className={`px-2.5 py-1 rounded-lg font-semibold tabular-nums ${
                      rep.financial.noiDeltaPercent >= 0
                        ? 'bg-[#21966A]/10 text-[#21966A]'
                        : 'bg-[#D94B4B]/10 text-[#D94B4B]'
                    }`}
                  >
                    MoM NOI: {rep.financial.noiDeltaPercent >= 0 ? '+' : ''}
                    {rep.financial.noiDeltaPercent}%
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-lg bg-[#F5F6F8] text-[#68778B]">
                    MoM Comparison: Single-Period Ledger
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 text-xs tabular-nums">
              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1">
                <div className="font-semibold text-[#142B49] inline-flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span>Financial</span>
                </div>
                <div className="text-[#68778B]">
                  Collected: <strong className="text-[#17283F]">{formatCurrency(rep.financial.rentCollected, rep.financial.currency, language)}</strong>
                </div>
                <div className="text-[#21966A] font-bold">
                  Net NOI: {formatCurrency(rep.financial.netOperatingIncome, rep.financial.currency, language)}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1">
                <div className="font-semibold text-[#142B49] inline-flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#21966A]" />
                  <span>Occupancy</span>
                </div>
                <div className="text-lg font-bold text-[#17283F]">{rep.occupancy.occupancyRate}%</div>
                <div className="text-[#68778B]">
                  {rep.occupancy.vacantUnits} vacant · {rep.occupancy.expiringLeases60d} expiring
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1">
                <div className="font-semibold text-[#142B49] inline-flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-[#D94B4B]" />
                  <span>Maintenance</span>
                </div>
                <div className="text-[#68778B]">
                  Open Jobs: <strong className="text-[#17283F]">{rep.maintenance.openWorkOrders}</strong>
                </div>
                <div className="text-[#68778B]">
                  Predictive Alerts: <strong>{rep.maintenance.activePredictiveAlerts}</strong>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1">
                <div className="font-semibold text-[#142B49] inline-flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span>Pricing Guidance</span>
                </div>
                <div className="text-[11px] text-[#68778B] leading-relaxed">
                  {rep.pricing.vacancyHoldingNote}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1">
                <div className="font-semibold text-[#142B49] inline-flex items-center gap-1.5">
                  <ClipboardCheck className="w-3.5 h-3.5 text-[#3985C9]" />
                  <span>Condition Health</span>
                </div>
                <div className="text-[#68778B]">
                  Reports: <strong>{rep.condition.reportsCount}</strong>
                </div>
                <div className={rep.condition.openDefectsCount > 0 ? 'text-[#D94B4B] font-semibold' : 'text-[#21966A]'}>
                  {rep.condition.openDefectsCount} open defects flagged
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Categorised & Prioritised Owner Action Plan */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-display font-bold text-[#17283F] inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C5A46D]" />
              <span>Prioritised Owner Action Plan ({scopedPlans.length})</span>
            </h3>
            <p className="text-xs text-[#68778B]">
              Filter by objective category and execute owner-approved operational delegations
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedCategory('ALL')}
              className={`px-3 py-1.5 rounded-xl font-semibold ${
                selectedCategory === 'ALL'
                  ? 'bg-[#142B49] text-white'
                  : 'bg-[#F5F6F8] text-[#68778B]'
              }`}
            >
              All Objectives
            </button>
            {ACTION_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl font-semibold ${
                  selectedCategory === cat
                    ? 'bg-[#142B49] text-white'
                    : 'bg-[#F5F6F8] text-[#68778B]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          {TIMEFRAMES.map((tf) => {
            const items = scopedPlans.filter((p) => p.timeframe === tf);
            if (items.length === 0) return null;
            return (
              <div key={tf} className="space-y-2.5">
                <div className="text-xs font-bold text-[#142B49] border-b border-[#E5EAF0] pb-1">
                  {tf} ({items.length})
                </div>
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] font-mono-data text-[#68778B]">
                          {item.propertyId} · {item.category} · Confidence: {item.confidence}
                        </div>
                        <div className="text-sm font-bold text-[#17283F]">{item.title}</div>
                      </div>
                      <StatusText status={item.status} />
                    </div>
                    <p className="text-[#68778B] leading-relaxed">{item.rationale}</p>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
                      <div className="p-2.5 rounded-lg bg-white border border-[#E5EAF0]">
                        <strong>Supporting Evidence:</strong> {item.supportingEvidence}
                      </div>
                      <div className="p-2.5 rounded-lg bg-white border border-[#E5EAF0]">
                        <strong>Expected Impact:</strong> {item.expectedImpact}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => updateOwnerActionPlanStatus(item.id, 'Accepted')}
                        className="px-3 py-1.5 bg-[#21966A] text-white font-semibold rounded-lg inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Accept</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOwnerActionPlanStatus(
                            item.id,
                            'Assigned to Agent',
                            'Delegated to Property Agent for tenant sourcing'
                          )
                        }
                        className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg inline-flex items-center gap-1"
                      >
                        <Briefcase className="w-3.5 h-3.5" />
                        <span>Assign to Agent</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateOwnerActionPlanStatus(
                            item.id,
                            'Quotation Requested',
                            'Verified vendor quotation requested by Owner'
                          )
                        }
                        className="px-3 py-1.5 bg-white border border-[#142B49] text-[#142B49] font-semibold rounded-lg"
                      >
                        Request Vendor Quote
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOwnerActionPlanStatus(item.id, 'Maintenance Scheduled')}
                        className="px-3 py-1.5 bg-white border border-[#E5EAF0] text-[#17283F] font-semibold rounded-lg"
                      >
                        Schedule Maintenance
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOwnerActionPlanStatus(item.id, 'Completed')}
                        className="px-3 py-1.5 bg-white border border-[#E5EAF0] text-[#21966A] font-semibold rounded-lg"
                      >
                        Mark Completed
                      </button>
                      <button
                        type="button"
                        onClick={() => updateOwnerActionPlanStatus(item.id, 'Rejected')}
                        className="ms-auto px-3 py-1.5 border border-[#D94B4B] text-[#D94B4B] font-semibold rounded-lg inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
