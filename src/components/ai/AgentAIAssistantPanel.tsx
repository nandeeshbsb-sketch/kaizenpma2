import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CalendarClock,
  CheckSquare,
  FileText,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { safeParseJsonText } from '../../services/aiClientEngine';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { AIFeedbackBar } from './ContextualAIAssistant';

type AgentTab = 'listing' | 'enquiries' | 'viewings' | 'renewals' | 'ownerUpdate';

export const AgentAIAssistantPanel: React.FC = () => {
  const {
    currentUser,
    properties,
    units,
    leads,
    leases,
    agentMandates,
    addAiAuditLog,
    addToast,
    language,
  } = useApp();

  const assignedProps = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );
  const assignedIds = useMemo(() => new Set(assignedProps.map((p) => p.id)), [assignedProps]);

  const vacantUnits = useMemo(
    () => units.filter((u) => assignedIds.has(u.propertyId) && u.status === 'Vacant'),
    [units, assignedIds]
  );
  const expiringLeases = useMemo(
    () => leases.filter((l) => assignedIds.has(l.propertyId) && l.status === 'Expiring'),
    [leases, assignedIds]
  );

  const [tab, setTab] = useState<AgentTab>('listing');
  const [selectedUnitId, setSelectedUnitId] = useState(vacantUnits[0]?.id ?? '');
  const [draftText, setDraftText] = useState('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    setTab('listing');
    setSelectedUnitId(vacantUnits[0]?.id ?? '');
    setDraftText('');
    setGenerating(false);
  }, [currentUser.id, currentUser.role]);

  const generateWithAi = async (taskPrompt: string, fallbackText: string, actionLabel: string) => {
    setGenerating(true);
    try {
      const resp = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: taskPrompt,
          language,
          role: currentUser.role,
          userId: currentUser.id,
          moduleId: 'agentAssistant',
          contextSummary: JSON.stringify({
            assignedProperties: assignedProps.map((p) => ({
              id: p.id,
              name: p.name,
              city: p.city,
              area: p.area,
              amenities: p.amenities,
              currency: p.currency,
            })),
            vacantUnits: vacantUnits.map((u) => ({
              unitNumber: u.unitNumber,
              propertyId: u.propertyId,
              bedrooms: u.bedrooms,
              areaSqm: u.areaSqm,
              monthlyRent: u.monthlyRent,
              rent: u.monthlyRent,
              currency: u.currency,
            })),
            expiringLeases: expiringLeases.map((l) => ({
              contractRef: l.contractRef,
              unit: l.unitNumber,
              unitNumber: l.unitNumber,
              tenantName: l.tenantName,
              endDate: l.endDate,
              monthlyRent: l.monthlyRent,
              currency: l.currency,
            })),
            mandatesCount: agentMandates.length,
            leadsCount: leads.length,
          }),
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);
      if (resp.ok && typeof data.answer === 'string' && data.answer.trim()) {
        setDraftText(data.answer);
        addAiAuditLog({
          userId: currentUser.id,
          role: currentUser.role,
          serviceName: 'AgentOperationalAssistant',
          action: actionLabel,
          model: typeof data.model === 'string' ? data.model : 'configured-llm',
          summary: actionLabel,
        });
      } else {
        setDraftText(fallbackText);
      }
    } catch {
      setDraftText(fallbackText);
    } finally {
      setGenerating(false);
    }
  };

  const selectedUnit = vacantUnits.find((u) => u.id === selectedUnitId) ?? vacantUnits[0];
  const selectedUnitProp = assignedProps.find((p) => p.id === selectedUnit?.propertyId);

  return (
    <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-[#E5EAF0]">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C5A46D]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Property Agent AI Operational Assistant</span>
          </div>
          <h3 className="text-sm font-display font-bold text-[#17283F] mt-0.5">
            Scoped strictly to your {assignedProps.length} assigned properties & owner mandates
          </h3>
        </div>
        <div className="flex flex-wrap gap-1 p-1 bg-[#F5F6F8] rounded-xl text-xs">
          {(
            [
              ['listing', 'Listing Drafter'],
              ['enquiries', 'Enquiry Summary'],
              ['viewings', 'Viewing Checklist'],
              ['renewals', 'Expiry Follow-Up'],
              ['ownerUpdate', 'Owner Update Draft'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setDraftText('');
              }}
              className={`px-3 py-1.5 font-semibold rounded-lg whitespace-nowrap ${
                tab === id ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'listing' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={selectedUnitId}
              onChange={(e) => setSelectedUnitId(e.target.value)}
              aria-label="Select assigned vacant unit"
              className="flex-1 px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
            >
              {vacantUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber} · {u.propertyId} ({u.bedrooms}BR · {u.areaSqm} m² ·{' '}
                  {formatCurrency(u.monthlyRent, u.currency, language)}/mo)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={generating || !selectedUnit}
              onClick={() => {
                if (!selectedUnit || !selectedUnitProp) return;
                const fallback = `[DRAFT — REVIEW BEFORE PUBLISHING]\n${selectedUnitProp.name} (${selectedUnitProp.area}, ${selectedUnitProp.city}) — Unit ${selectedUnit.unitNumber}\n• Layout: ${selectedUnit.bedrooms} Bedrooms · ${selectedUnit.areaSqm} m²\n• Asking Rent: ${formatCurrency(selectedUnit.monthlyRent, selectedUnit.currency, language)} / month\n• Highlights: ${selectedUnitProp.amenities.join(', ')}\n• Viewing Availability: Strictly by verified agent booking via Kaizen Portal.`;
                void generateWithAi(
                  `Draft an accurate, professional GCC real estate listing description for Unit ${selectedUnit.unitNumber} at ${selectedUnitProp.name} (${selectedUnit.bedrooms}BR, ${selectedUnit.areaSqm} sqm, ${selectedUnit.monthlyRent} ${selectedUnit.currency}/mo). Mention amenities: ${selectedUnitProp.amenities.join(', ')}. Include a clear note that publication requires agent/owner review.`,
                  fallback,
                  'Drafted unit listing description'
                );
              }}
              className="px-4 py-2 bg-[#142B49] text-white font-semibold rounded-xl hover:bg-[#203B5C] whitespace-nowrap shrink-0"
            >
              {generating ? 'Drafting...' : 'Draft Listing Description'}
            </button>
          </div>
          <div className="text-[11px] text-[#68778B] flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#21966A]" />
            <span>Drafts are editable previews only — AI never publishes or changes asking rent automatically.</span>
          </div>
        </div>
      )}

      {tab === 'enquiries' && (
        <div className="space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {leads.slice(0, 4).map((l) => (
              <div key={l.id} className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1">
                <div className="font-semibold text-[#17283F] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#C5A46D]" />
                  <span>
                    {l.name} ({l.stage})
                  </span>
                </div>
                <div className="text-[#68778B]">
                  {l.propertyId} · Budget: {formatCurrency(l.proposedBudget, l.currency, language)} ·{' '}
                  {l.notes}
                </div>
              </div>
            ))}
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={() =>
              void generateWithAi(
                'Summarize active tenant enquiries and owner mandates for my assigned properties, ranking highest readiness leads first.',
                `Enquiry Match Summary (${leads.length} active leads):\n• Highest readiness leads are pre-qualified corporate & diplomatic applicants seeking West Bay & Lusail turnkeys.\n• ${agentMandates.length} active Owner Tenant-Finder Mandate(s) awaiting qualified shortlist.`,
                'Summarized tenant enquiries'
              )
            }
            className="px-4 py-2 bg-[#142B49] text-white font-semibold rounded-xl"
          >
            {generating ? 'Summarizing...' : 'Summarize Tenant Requirements with AI'}
          </button>
        </div>
      )}

      {tab === 'viewings' && (
        <div className="space-y-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-1.5">
            <div className="font-semibold text-[#17283F] inline-flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5 text-[#21966A]" />
              <span>Standard Property Viewing Preparation Checklist</span>
            </div>
            <ul className="list-disc ps-5 text-[#68778B] space-y-1">
              <li>Verify unit turnaround status (cleaning, MEP readiness, access card/keys at concierge).</li>
              <li>Confirm advertised rent band matches Owner mandate before presenting offer sheet.</li>
              <li>Prepare jurisdiction KYC list (Qatar ID/Passport + Salary Certificate or Emirates ID/Passport).</li>
            </ul>
          </div>
          <button
            type="button"
            disabled={generating}
            onClick={() =>
              void generateWithAi(
                'Generate a concise viewing preparation & follow-up checklist tailored for vacant units in my assigned properties.',
                'Viewing Prep Checklist:\n1. Verify concierge key release 2 hours ahead.\n2. Confirm cooling, lighting & readiness before prospect arrival.\n3. Follow up within 24 hours with reservation hold instructions if tenant wishes to lock unit.',
                'Generated viewing checklist'
              )
            }
            className="px-4 py-2 bg-[#142B49] text-white font-semibold rounded-xl"
          >
            {generating ? 'Preparing...' : 'Customize Viewing Brief'}
          </button>
        </div>
      )}

      {tab === 'renewals' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#68778B] inline-flex items-center gap-1.5">
              <CalendarClock className="w-3.5 h-3.5 text-[#E5AA32]" />
              <span>{expiringLeases.length} expiring lease(s) in your assigned portfolio</span>
            </span>
            <button
              type="button"
              disabled={generating}
              onClick={() =>
                void generateWithAi(
                  'Draft a polite, non-binding renewal check-in message for tenants whose leases are approaching expiry in my assigned portfolio. Clarify that any rent adjustment requires Owner approval.',
                  `Subject: Upcoming Lease Renewal Check-In — Kaizen Property Advisory\n\nDear Resident,\nWe noted your current tenancy approaches its scheduled end date. Please let us know if you plan to renew for another 12-month term so we may coordinate Owner confirmation and municipal registration updates smoothly.`,
                  'Drafted renewal follow-up'
                )
              }
              className="px-4 py-2 bg-[#142B49] text-white font-semibold rounded-xl"
            >
              {generating ? 'Drafting...' : 'Draft Expiry Follow-Up Message'}
            </button>
          </div>
        </div>
      )}

      {tab === 'ownerUpdate' && (
        <div className="space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[#68778B] inline-flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[#142B49]" />
              <span>Draft a transparent owner briefing covering assigned vacant units & leads</span>
            </span>
            <button
              type="button"
              disabled={generating}
              onClick={() =>
                void generateWithAi(
                  'Draft a concise Owner portfolio update summarizing my leasing activity, vacant units, active tenant mandates, and recommended next steps.',
                  `Owner Leasing Update Summary:\n• Assigned Properties Tracked: ${assignedProps.length}\n• Active Vacant Units: ${vacantUnits.length}\n• Active Qualified Leads: ${leads.length}\n• Recommended Next Step: Prioritize corporate viewing slots for turnaround-ready vacant residences.`,
                  'Drafted Owner Update'
                )
              }
              className="px-4 py-2 bg-[#142B49] text-white font-semibold rounded-xl"
            >
              {generating ? 'Drafting...' : 'Draft Owner Status Update'}
            </button>
          </div>
        </div>
      )}

      {draftText && (
        <div className="space-y-2 pt-2 border-t border-[#E5EAF0]">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#17283F] inline-flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#C5A46D]" />
              <span>Editable AI Draft (Review Before Sending or Publishing)</span>
            </span>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== 'undefined' && navigator.clipboard) {
                  void navigator.clipboard.writeText(draftText);
                  addToast('success', 'Draft copied to clipboard for final human review.');
                }
              }}
              className="px-3 py-1 text-xs font-semibold bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg hover:border-[#142B49]"
            >
              Copy Draft
            </button>
          </div>
          <textarea
            rows={5}
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            className="w-full p-3 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl text-[#17283F] leading-relaxed"
          />
          <div className="flex items-center justify-between text-[11px] text-[#68778B]">
            <span className="inline-flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              <span>Scoped to assigned properties · Condition Passport remains restricted</span>
            </span>
          </div>
          <AIFeedbackBar moduleId="agentAssistant" targetId={tab} />
        </div>
      )}
    </div>
  );
};
