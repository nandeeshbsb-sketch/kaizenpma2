import React, { useEffect, useMemo, useState } from 'react';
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
  AlertCircle,
  CheckCircle2,
  Edit3,
  Globe2,
  Megaphone,
  Plus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  computeJurisdictionIntelligence,
  FX_REFERENCE,
  safeParseJsonText,
} from '../../services/aiClientEngine';
import { KPICard, StatusText } from '../ui/Primitives';
import { AIExplainabilityBlock, AIFeedbackBar } from './ContextualAIAssistant';
import type { CurrencyCode, Jurisdiction, MarketingStrategyPlan, PropertyCategory } from '../../types/pma';

export const AdminAIIntelligence: React.FC<{ mode: 'bi' | 'marketing' }> = ({ mode }) => {
  const {
    currentUser,
    properties,
    ledger,
    utilities,
    units,
    workOrders,
    vendors,
    marketingStrategies,
    addMarketingStrategy,
    updateMarketingStrategy,
    approveMarketingStrategy,
    marketingCampaigns,
    addMarketingCampaign,
    addAiAuditLog,
    addToast,
    language,
  } = useApp();

  const [fxMode, setFxMode] = useState<'separated' | 'indicative_qar' | 'indicative_aed'>('separated');
  const [aiBrief, setAiBrief] = useState<string | null>(null);
  const [briefLoading, setBriefLoading] = useState(false);

  // Marketing Generator state
  const [genJurisdiction, setGenJurisdiction] = useState<Jurisdiction>('Qatar');
  const [genCategory, setGenCategory] = useState<PropertyCategory | 'All'>('Mixed-Use');
  const [genObjective, setGenObjective] =
    useState<MarketingStrategyPlan['objective']>('Reduce Vacancy');
  const [genBudget, setGenBudget] = useState('18000');
  const [genLoading, setGenLoading] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editPlan, setEditPlan] = useState('');

  // Log campaign form state
  const [showLogCamp, setShowLogCamp] = useState(false);
  const [campForm, setCampForm] = useState({
    campaignName: '',
    jurisdiction: 'Qatar' as Jurisdiction,
    propertyCategory: 'Residential' as PropertyCategory | 'All',
    spendAmount: '8500',
    views: '1800',
    enquiries: '14',
    viewings: '6',
    offers: '2',
    leasesClosed: '1',
    periodLabel: 'Dec 2026',
  });

  useEffect(() => {
    setAiBrief(null);
    setBriefLoading(false);
    setEditingId(null);
    setShowLogCamp(false);
  }, [currentUser.id, mode, language]);

  const intel = useMemo(
    () =>
      computeJurisdictionIntelligence({
        properties,
        ledger,
        utilities,
        units,
        workOrders,
        vendors,
      }),
    [properties, ledger, utilities, units, workOrders, vendors]
  );

  const qatarRow = intel.jurisdictionRows.find((r) => r.country === 'Qatar');
  const uaeRow = intel.jurisdictionRows.find((r) => r.country === 'UAE');

  const chartData = useMemo(
    () =>
      intel.cityRows.map((row) => ({
        city: row.label,
        occupancy: row.occupancyRate,
        collection: row.collectionRate,
        noiDisplay:
          fxMode === 'indicative_qar' && row.currency === 'AED'
            ? Math.round(row.netOperatingIncome * FX_REFERENCE.AED_TO_QAR)
            : fxMode === 'indicative_aed' && row.currency === 'QAR'
            ? Math.round(row.netOperatingIncome * FX_REFERENCE.QAR_TO_AED)
            : row.netOperatingIncome,
      })),
    [intel.cityRows, fxMode]
  );

  const buildFallbackAdminBrief = () =>
    `Company Administrator Executive Summary: Qatar manages ${qatarRow?.propertyCount ?? 0} properties (${qatarRow?.occupancyRate ?? 0}% occ, QAR ${(qatarRow?.netOperatingIncome ?? 0).toLocaleString()} NOI); UAE manages ${uaeRow?.propertyCount ?? 0} properties (${uaeRow?.occupancyRate ?? 0}% occ, AED ${(uaeRow?.netOperatingIncome ?? 0).toLocaleString()} NOI). Maintain native QAR & AED ledger isolation prior to approving vacancy campaigns.`;

  const handleGenerateBrief = async () => {
    setBriefLoading(true);
    try {
      const resp = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query:
            'Produce an executive Company Administrator brief comparing Qatar (QAR) vs UAE (AED) performance, commercial vs residential NOI, underperforming markets, and priority operational actions.',
          language,
          role: currentUser.role,
          userId: currentUser.id,
          moduleId: 'aiBusinessIntel',
          contextSummary: JSON.stringify({
            qatarProperties: properties
              .filter((p) => p.country === 'Qatar')
              .map((p) => ({ id: p.id, vacant: p.vacantUnits })),
            uaeProperties: properties
              .filter((p) => p.country === 'UAE')
              .map((p) => ({ id: p.id, vacant: p.vacantUnits })),
            verifiedVendors: vendors
              .filter((v) => v.verified)
              .map((v) => ({
                name: v.name,
                sla: v.slaComplianceRate,
                rating: v.verifiedRating,
                disputes: v.disputeCount,
              })),
            jurisdictions: intel.jurisdictionRows,
            categories: intel.categoryRows,
            fxReference: FX_REFERENCE,
          }),
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);
      if (resp.ok && typeof data.answer === 'string' && data.answer.trim()) {
        setAiBrief(data.answer);
        addAiAuditLog({
          userId: currentUser.id,
          role: currentUser.role,
          serviceName: 'JurisdictionPerformanceAnalyticsService',
          action: 'Generated Executive BI Brief',
          model: typeof data.model === 'string' ? data.model : 'configured-llm',
          summary: 'Qatar vs UAE cross-portfolio brief',
        });
      } else {
        setAiBrief(buildFallbackAdminBrief());
      }
    } catch {
      setAiBrief(buildFallbackAdminBrief());
      addToast('info', 'Generated cross-market executive summary from verified ledgers.');
    } finally {
      setBriefLoading(false);
    }
  };

  const handleGenerateStrategy = async () => {
    setGenLoading(true);
    const currency: CurrencyCode = genJurisdiction === 'Qatar' ? 'QAR' : 'AED';
    const budgetNum = Math.max(1000, Number(genBudget) || 15000);
    const evidence = intel.jurisdictionRows
      .map(
        (r) =>
          `${r.label}: ${r.occupancyRate}% occupancy, ${r.vacantUnits} vacant units, ${r.currency} ${r.netOperatingIncome.toLocaleString()} NOI`
      )
      .join(' | ');

    try {
      const resp = await fetch('/api/v1/ai/marketing-strategy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: currentUser.role,
          userId: currentUser.id,
          jurisdiction: genJurisdiction,
          propertyCategory: genCategory,
          currency,
          budgetAmount: budgetNum,
          objective: genObjective,
          portfolioEvidence: evidence,
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);
      const draft = (data.draft ?? null) as Record<string, unknown> | null;
      if (resp.ok && draft) {
        addMarketingStrategy({
          title:
            typeof draft.title === 'string'
              ? draft.title
              : `${genJurisdiction} ${genCategory} ${genObjective} Draft`,
          jurisdiction: genJurisdiction,
          propertyCategory: genCategory,
          currency,
          budgetAmount: budgetNum,
          objective: genObjective,
          targetAudience:
            typeof draft.targetAudience === 'string'
              ? draft.targetAudience
              : `Qualified ${genCategory} Tenants in ${genJurisdiction}`,
          channels: Array.isArray(draft.channels)
            ? (draft.channels as string[])
            : ['Licensed Kaizen Agents', 'Corporate Relocation'],
          messagingAngles: Array.isArray(draft.messagingAngles)
            ? (draft.messagingAngles as string[])
            : ['Verified Condition Passport'],
          promotionalPlan:
            typeof draft.promotionalPlan === 'string' ? draft.promotionalPlan : evidence,
          expectedOutcomeNote:
            typeof draft.expectedOutcomeNote === 'string'
              ? draft.expectedOutcomeNote
              : 'Track conversion in Marketing Campaign Feedback Loop.',
          supportingPortfolioEvidence: evidence,
          dataLimitations: 'Requires Company Admin review & approval prior to spend release or publication.',
          createdBy: currentUser.name,
        });
      } else {
        throw new Error('Fallback to local draft');
      }
    } catch {
      addMarketingStrategy({
        title: `${genJurisdiction} ${genCategory} ${genObjective} Draft`,
        jurisdiction: genJurisdiction,
        propertyCategory: genCategory,
        currency,
        budgetAmount: budgetNum,
        objective: genObjective,
        targetAudience: `Qualified ${genCategory} Tenants & Corporate Relocations in ${genJurisdiction}`,
        channels: ['Licensed Kaizen Agents', 'Corporate Relocation Partners', 'Digital Listings'],
        messagingAngles: [
          `Verified Condition Passport & transparent ${currency} terms`,
          `Priority turnaround units across ${genJurisdiction}`,
        ],
        promotionalPlan: `Allocate ${currency} ${budgetNum.toLocaleString()} across agent referrals and corporate outreach. Pending Admin approval before spend release.`,
        expectedOutcomeNote: 'Measure enquiries, viewings, offers, and leases closed.',
        supportingPortfolioEvidence: evidence,
        dataLimitations: 'Requires Company Admin review & approval prior to spend release or publication.',
        createdBy: currentUser.name,
      });
    } finally {
      setGenLoading(false);
    }
  };

  if (mode === 'bi') {
    return (
      <div className="space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-display font-bold text-[#17283F]">
              AI Executive Business Intelligence & Market Comparison
            </h2>
            <p className="text-xs text-[#68778B] mt-0.5">
              Deterministic ledger analytics + AI interpretation across Qatar (QAR) & UAE (AED)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={fxMode}
              onChange={(e) =>
                setFxMode(e.target.value as 'separated' | 'indicative_qar' | 'indicative_aed')
              }
              aria-label="Currency comparison mode"
              className="px-3 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] rounded-xl text-[#142B49]"
            >
              <option value="separated">Strict Currency Separation (QAR & AED)</option>
              <option value="indicative_qar">Indicative FX Equivalent (QAR · 1 QAR = 1.0089 AED)</option>
              <option value="indicative_aed">Indicative FX Equivalent (AED · 1 AED = 0.9912 QAR)</option>
            </select>
            <button
              type="button"
              disabled={briefLoading}
              onClick={() => void handleGenerateBrief()}
              className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>{briefLoading ? 'Generating Brief...' : 'Generate AI Executive Brief'}</span>
            </button>
          </div>
        </div>

        {/* Currency Safety Banner */}
        <div className="p-3.5 rounded-xl bg-white border border-[#E5EAF0] text-xs text-[#68778B] flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#21966A] shrink-0" />
          <span>
            {fxMode === 'separated'
              ? 'Official Currency Isolation Active: QAR and AED ledgers are calculated and reported independently. Gross rent collected is never confused with Net Operating Income.'
              : FX_REFERENCE.note}
          </span>
        </div>

        {/* Top KPI Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <KPICard
            label="Qatar Portfolio Occupancy"
            value={qatarRow?.occupancyRate ?? 0}
            suffix="%"
            decimals={1}
            subtext={`${qatarRow?.occupiedUnits ?? 0}/${qatarRow?.totalUnits ?? 0} Units · QAR NOI ${(qatarRow?.netOperatingIncome ?? 0).toLocaleString()}`}
          />
          <KPICard
            label="UAE Portfolio Occupancy"
            value={uaeRow?.occupancyRate ?? 0}
            suffix="%"
            decimals={1}
            subtext={`${uaeRow?.occupiedUnits ?? 0}/${uaeRow?.totalUnits ?? 0} Units · AED NOI ${(uaeRow?.netOperatingIncome ?? 0).toLocaleString()}`}
            accentGold
          />
          <KPICard
            label="Open Maintenance Tickets"
            value={workOrders.filter((w) => w.status !== 'Closed').length}
            subtext="Company-wide tracked jobs"
          />
          <KPICard
            label="Avg Verified Vendor SLA"
            value={qatarRow?.avgVendorSla ?? 0}
            suffix="%"
            decimals={1}
            subtext={`${vendors.filter((v) => v.verified).length} Verified Contractors`}
          />
        </div>

        {aiBrief && (
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-2 text-xs">
            <div className="font-display font-bold text-sm text-[#142B49] inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C5A46D]" />
              <span>AI Executive Portfolio Interpretation</span>
            </div>
            <div className="text-[#17283F] whitespace-pre-wrap leading-relaxed">{aiBrief}</div>
            <AIExplainabilityBlock
              explainability={{
                what: 'Cross-jurisdiction portfolio comparison (Qatar vs UAE)',
                why: 'Surfaces market-level occupancy gaps, NOI efficiency, and maintenance drag.',
                supportingData: `${properties.length} properties, ${ledger.length} ledger postings, ${workOrders.length} work orders.`,
                period: 'FY 2026 cumulative ledger window',
                assumptions: FX_REFERENCE.note,
                limitations: 'Advisory brief only; budgets and rent adjustments require Owner/Admin sign-off.',
                confidence: 'High',
                governanceNotice: 'Human approval mandatory for all strategic and financial interventions.',
              }}
            />
            <AIFeedbackBar moduleId="aiBusinessIntel" targetId="exec-brief" />
          </div>
        )}

        {/* Jurisdiction Comparison Table + Chart */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E5EAF0] flex items-center justify-between">
              <h3 className="text-sm font-display font-bold text-[#17283F] inline-flex items-center gap-2">
                <Globe2 className="w-4 h-4 text-[#C5A46D]" />
                <span>Jurisdiction & City Performance Matrix</span>
              </h3>
              <span className="text-[11px] text-[#68778B]">Native currency per market</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-start">
                <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                  <tr>
                    <th className="py-2.5 px-4 text-start font-medium">Market / City</th>
                    <th className="py-2.5 px-3 text-end font-medium">Occ %</th>
                    <th className="py-2.5 px-3 text-end font-medium">Rent Collected</th>
                    <th className="py-2.5 px-3 text-end font-medium">Net NOI</th>
                    <th className="py-2.5 px-4 text-end font-medium">Open WOs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                  {intel.cityRows.map((row) => (
                    <tr key={row.label} className="hover:bg-[#F5F6F8]/60">
                      <td className="py-3 px-4 font-semibold text-[#17283F]">
                        {row.label} <span className="text-[11px] text-[#68778B]">({row.country})</span>
                      </td>
                      <td className="py-3 px-3 text-end font-bold text-[#142B49]">{row.occupancyRate}%</td>
                      <td className="py-3 px-3 text-end">
                        {formatCurrency(row.rentCollected, row.currency, language)}
                      </td>
                      <td className="py-3 px-3 text-end font-bold text-[#21966A]">
                        {formatCurrency(row.netOperatingIncome, row.currency, language)}
                      </td>
                      <td className="py-3 px-4 text-end">{row.openWorkOrders}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-[#17283F]">
              City Occupancy (%) & Collection Rate (%)
            </h3>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5EAF0" vertical={false} />
                  <XAxis dataKey="city" tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#68778B' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Bar dataKey="occupancy" name="Occupancy %" fill="#142B49" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="collection" name="Collection %" fill="#C5A46D" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Property Type Breakdown & Underperforming Action Alerts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-[#17283F] inline-flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#142B49]" />
              <span>Property Category Breakdown (Commercial vs Residential vs Mixed-Use)</span>
            </h3>
            <div className="space-y-2.5 text-xs">
              {intel.categoryRows.map((cat) => (
                <div
                  key={`${cat.currency}-${cat.category}`}
                  className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex items-center justify-between gap-3 tabular-nums"
                >
                  <div>
                    <div className="font-semibold text-[#17283F]">
                      {cat.category} · {cat.currency} ({cat.propertyCount} properties)
                    </div>
                    <div className="text-[#68778B]">
                      Occ: {cat.occupancyRate}% · Maint Spend:{' '}
                      {formatCurrency(cat.maintenanceCost, cat.currency, language)}
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-[11px] text-[#68778B]">Net NOI</div>
                    <div className="font-bold text-[#142B49]">
                      {formatCurrency(cat.netOperatingIncome, cat.currency, language)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-display font-bold text-[#17283F] inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#E5AA32]" />
              <span>Underperforming Market Diagnosis & Priority Actions</span>
            </h3>
            <div className="space-y-2.5 text-xs">
              {intel.cityRows.map((row) => (
                <div key={row.label} className="p-3 rounded-xl border border-[#E5EAF0] space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#17283F]">{row.label}</span>
                    <span className="font-mono-data text-[11px] text-[#142B49]">
                      {row.vacantUnits} Vacant
                    </span>
                  </div>
                  {row.underperformingReason && (
                    <div className="text-[#D94B4B] font-medium">{row.underperformingReason}</div>
                  )}
                  <div className="text-[#68778B]">
                    Recommended Action: <strong className="text-[#17283F]">{row.recommendedAdminAction}</strong>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ---------------- MODE: MARKETING STRATEGY & CAMPAIGN TRACKER ---------------- */
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            AI Marketing Strategy & Campaign Performance Tracker
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            AI generates structured drafts grounded in vacancy data · Strategies require Admin approval & never auto-publish
          </p>
        </div>
      </div>

      {/* Strategy Draft Generator */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4 text-xs">
        <div className="font-display font-bold text-sm text-[#17283F] inline-flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#C5A46D]" />
          <span>Generate AI Marketing Strategy Draft</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Jurisdiction</label>
            <select
              value={genJurisdiction}
              onChange={(e) => setGenJurisdiction(e.target.value as Jurisdiction)}
              className="w-full px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="Qatar">Qatar (QAR)</option>
              <option value="Dubai">Dubai / UAE (AED)</option>
              <option value="UAE">UAE All Emirates (AED)</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Property Category</label>
            <select
              value={genCategory}
              onChange={(e) => setGenCategory(e.target.value as PropertyCategory | 'All')}
              className="w-full px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="All">All Categories</option>
              <option value="Residential">Residential</option>
              <option value="Commercial">Commercial</option>
              <option value="Mixed-Use">Mixed-Use</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Campaign Objective</label>
            <select
              value={genObjective}
              onChange={(e) =>
                setGenObjective(e.target.value as MarketingStrategyPlan['objective'])
              }
              className="w-full px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              <option value="Reduce Vacancy">Reduce Vacancy</option>
              <option value="Attract Corporate Tenants">Attract Corporate Tenants</option>
              <option value="Commercial Lease-Up">Commercial Lease-Up</option>
              <option value="Renewal Retention">Renewal Retention</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">
              Planned Budget ({genJurisdiction === 'Qatar' ? 'QAR' : 'AED'})
            </label>
            <input
              type="number"
              min={1000}
              value={genBudget}
              onChange={(e) => setGenBudget(e.target.value)}
              className="w-full px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl tabular-nums"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              disabled={genLoading}
              onClick={() => void handleGenerateStrategy()}
              className="w-full py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] disabled:opacity-50"
            >
              {genLoading ? 'Drafting...' : 'Create AI Draft'}
            </button>
          </div>
        </div>
      </div>

      {/* Strategy Review & Approval Queue */}
      <div className="space-y-4">
        {marketingStrategies.map((plan) => {
          const isEditing = editingId === plan.id;
          return (
            <div key={plan.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAF0]">
                <div>
                  <div className="font-mono-data text-[11px] text-[#68778B]">
                    {plan.id} · {plan.jurisdiction} · {plan.propertyCategory} · Budget{' '}
                    {formatCurrency(plan.budgetAmount, plan.currency, language)}
                  </div>
                  <h3 className="text-sm font-display font-bold text-[#17283F] mt-0.5">{plan.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <StatusText status={plan.status} />
                  {plan.status !== 'Approved for Launch' && (
                    <button
                      type="button"
                      onClick={() => {
                        if (isEditing) {
                          updateMarketingStrategy(plan.id, {
                            title: editTitle || plan.title,
                            promotionalPlan: editPlan || plan.promotionalPlan,
                          });
                          setEditingId(null);
                        } else {
                          setEditingId(plan.id);
                          setEditTitle(plan.title);
                          setEditPlan(plan.promotionalPlan);
                        }
                      }}
                      className="px-3 py-1.5 font-semibold border border-[#E5EAF0] rounded-lg hover:border-[#142B49] inline-flex items-center gap-1"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isEditing ? 'Save Edits' : 'Review & Edit'}</span>
                    </button>
                  )}
                  {plan.status !== 'Approved for Launch' && (
                    <button
                      type="button"
                      onClick={() => approveMarketingStrategy(plan.id)}
                      className="px-3 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Approve for Launch</span>
                    </button>
                  )}
                </div>
              </div>

              {isEditing ? (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full px-3 py-2 border border-[#142B49] rounded-xl font-semibold"
                  />
                  <textarea
                    rows={3}
                    value={editPlan}
                    onChange={(e) => setEditPlan(e.target.value)}
                    className="w-full px-3 py-2 border border-[#142B49] rounded-xl"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-[#F5F6F8] space-y-1">
                    <div className="font-semibold text-[#17283F]">Target Audience & Channels</div>
                    <div className="text-[#68778B]">{plan.targetAudience}</div>
                    <div className="text-[#142B49] font-medium">Channels: {plan.channels.join(' · ')}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6F8] space-y-1">
                    <div className="font-semibold text-[#17283F]">Execution Plan & Supporting Evidence</div>
                    <div className="text-[#68778B]">{plan.promotionalPlan}</div>
                    <div className="text-[11px] text-[#68778B] pt-1">
                      Evidence: {plan.supportingPortfolioEvidence}
                    </div>
                  </div>
                </div>
              )}

              <AIFeedbackBar moduleId="aiMarketing" targetId={plan.id} />
            </div>
          );
        })}
      </div>

      {/* Campaign Performance Tracker */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-sm font-display font-bold text-[#17283F]">
            <Megaphone className="w-4 h-4 text-[#C5A46D]" />
            <span>Marketing Campaign Performance Feedback Loop</span>
          </div>
          <button
            type="button"
            onClick={() => setShowLogCamp((v) => !v)}
            className="px-3 py-1.5 text-xs font-semibold bg-[#F5F6F8] border border-[#E5EAF0] hover:border-[#142B49] text-[#142B49] rounded-xl inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{showLogCamp ? 'Close' : 'Log Campaign Result'}</span>
          </button>
        </div>

        {showLogCamp && (
          <div className="p-4 border-b border-[#E5EAF0] bg-[#F5F6F8] grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
            <input
              type="text"
              placeholder="Campaign Name"
              value={campForm.campaignName}
              onChange={(e) => setCampForm({ ...campForm, campaignName: e.target.value })}
              className="col-span-2 px-2.5 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
            />
            <select
              value={campForm.jurisdiction}
              onChange={(e) => setCampForm({ ...campForm, jurisdiction: e.target.value as Jurisdiction })}
              className="px-2.5 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
            >
              <option value="Qatar">Qatar (QAR)</option>
              <option value="Dubai">Dubai (AED)</option>
            </select>
            <input
              type="number"
              placeholder="Spend"
              value={campForm.spendAmount}
              onChange={(e) => setCampForm({ ...campForm, spendAmount: e.target.value })}
              className="px-2.5 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
            />
            <input
              type="number"
              placeholder="Enquiries"
              value={campForm.enquiries}
              onChange={(e) => setCampForm({ ...campForm, enquiries: e.target.value })}
              className="px-2.5 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
            />
            <input
              type="number"
              placeholder="Leases Closed"
              value={campForm.leasesClosed}
              onChange={(e) => setCampForm({ ...campForm, leasesClosed: e.target.value })}
              className="px-2.5 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
            />
            <button
              type="button"
              onClick={() => {
                if (!campForm.campaignName.trim()) {
                  addToast('warning', 'Enter campaign name.');
                  return;
                }
                addMarketingCampaign({
                  campaignName: campForm.campaignName.trim(),
                  jurisdiction: campForm.jurisdiction,
                  propertyCategory: campForm.propertyCategory,
                  currency: campForm.jurisdiction === 'Qatar' ? 'QAR' : 'AED',
                  spendAmount: Number(campForm.spendAmount) || 0,
                  views: Number(campForm.views) || 0,
                  enquiries: Number(campForm.enquiries) || 0,
                  viewings: Number(campForm.viewings) || 0,
                  offers: Number(campForm.offers) || 0,
                  leasesClosed: Number(campForm.leasesClosed) || 0,
                  periodLabel: campForm.periodLabel,
                });
                setShowLogCamp(false);
              }}
              className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg"
            >
              Save Result
            </button>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-start">
            <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
              <tr>
                <th className="py-2.5 px-4 text-start font-medium">Campaign</th>
                <th className="py-2.5 px-3 text-start font-medium">Market / Period</th>
                <th className="py-2.5 px-3 text-end font-medium">Spend</th>
                <th className="py-2.5 px-3 text-end font-medium">Views</th>
                <th className="py-2.5 px-3 text-end font-medium">Enquiries</th>
                <th className="py-2.5 px-3 text-end font-medium">Viewings → Offers</th>
                <th className="py-2.5 px-3 text-end font-medium">Leases Closed</th>
                <th className="py-2.5 px-4 text-end font-medium">Cost / Enquiry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
              {marketingCampaigns.map((c) => {
                const cpe = c.enquiries > 0 ? Math.round(c.spendAmount / c.enquiries) : 0;
                return (
                  <tr key={c.id} className="hover:bg-[#F5F6F8]/60">
                    <td className="py-3 px-4 font-semibold text-[#17283F]">{c.campaignName}</td>
                    <td className="py-3 px-3 text-[#68778B]">
                      {c.jurisdiction} · {c.periodLabel}
                    </td>
                    <td className="py-3 px-3 text-end">
                      {formatCurrency(c.spendAmount, c.currency, language)}
                    </td>
                    <td className="py-3 px-3 text-end">{c.views.toLocaleString()}</td>
                    <td className="py-3 px-3 text-end font-semibold text-[#142B49]">{c.enquiries}</td>
                    <td className="py-3 px-3 text-end">
                      {c.viewings} → {c.offers}
                    </td>
                    <td className="py-3 px-3 text-end font-bold text-[#21966A]">{c.leasesClosed}</td>
                    <td className="py-3 px-4 text-end font-mono-data">
                      {cpe > 0 ? formatCurrency(cpe, c.currency, language) : 'Insufficient Data'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
