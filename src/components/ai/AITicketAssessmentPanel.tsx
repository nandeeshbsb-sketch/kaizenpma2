import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardList,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildFallbackTicketAssessment,
  safeParseJsonText,
} from '../../services/aiClientEngine';
import { StatusText } from '../ui/Primitives';
import { AIExplainabilityBlock, AIFeedbackBar } from './ContextualAIAssistant';
import type { MaintenanceAIAssessment, MaintenanceWorkOrder } from '../../types/pma';

export const AITicketAssessmentPanel: React.FC<{
  workOrder: MaintenanceWorkOrder;
  compact?: boolean;
}> = ({ workOrder, compact = false }) => {
  const {
    currentUser,
    workOrders,
    assets,
    vendors,
    quotes,
    maintenanceAssessments,
    upsertMaintenanceAssessment,
    saveOwnerTicketDecision,
    saveTechnicianDiagnosisAndCompare,
    assignVerifiedVendorDirect,
    updateWorkOrderByProvider,
    addAiAuditLog,
    addToast,
  } = useApp();

  const [expanded, setExpanded] = useState(!compact);
  const [generating, setGenerating] = useState(false);
  const [ownerReason, setOwnerReason] = useState('');
  const [ownerInstr, setOwnerInstr] = useState('');
  const [techConfirmed, setTechConfirmed] = useState('');
  const [techResolution, setTechResolution] = useState('');
  const [accuracyMatch, setAccuracyMatch] =
    useState<NonNullable<MaintenanceAIAssessment['diagnosisAccuracyMatch']>>('Matched');

  useEffect(() => {
    setExpanded(!compact);
    setGenerating(false);
    setOwnerReason('');
    setOwnerInstr('');
    setTechConfirmed('');
    setTechResolution('');
  }, [currentUser.id, currentUser.role, workOrder.id, compact]);

  const assessment = useMemo(() => {
    const existing = maintenanceAssessments.find((a) => a.workOrderId === workOrder.id);
    if (existing) return existing;
    return buildFallbackTicketAssessment({
      workOrder,
      allWorkOrders: workOrders,
      assets,
      vendors,
      quotes,
    });
  }, [maintenanceAssessments, workOrder, workOrders, assets, vendors, quotes]);

  const role = currentUser.role;
  const isTenant = role === 'tenant';
  const isOwner = role === 'owner';
  const isAdmin = role === 'company_admin';
  const isProvider = role === 'maintenance_provider';
  const isAgent = role === 'property_agent';

  const recommendedVendors = useMemo(
    () =>
      vendors.filter(
        (v) =>
          v.verified &&
          v.active &&
          (assessment.recommendedVendorIds.includes(v.id) || v.categories.includes(workOrder.category))
      ),
    [vendors, assessment.recommendedVendorIds, workOrder.category]
  );

  const handleRunLiveAssessment = async () => {
    setGenerating(true);
    try {
      const priorCount = workOrders.filter(
        (w) => w.id !== workOrder.id && w.propertyId === workOrder.propertyId && w.category === workOrder.category
      ).length;
      const resp = await fetch('/api/v1/ai/maintenance-assessment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: currentUser.role,
          userId: currentUser.id,
          historyCount: priorCount,
          vendorNames: recommendedVendors.map((v) => v.name),
          workOrder: {
            id: workOrder.id,
            propertyId: workOrder.propertyId,
            unitNumber: workOrder.unitNumber,
            category: workOrder.category,
            priority: workOrder.priority,
            description: workOrder.description,
            beforeNotes: workOrder.beforeNotes,
          },
        }),
      });
      const rawText = await resp.text();
      const data = safeParseJsonText(rawText);
      const assessPayload = (data.assessment ?? null) as Record<string, unknown> | null;
      if (resp.ok && assessPayload) {
        const base = buildFallbackTicketAssessment({
          workOrder,
          allWorkOrders: workOrders,
          assets,
          vendors,
          quotes,
        });
        const merged: MaintenanceAIAssessment = {
          ...base,
          ...assessment,
          model: typeof assessPayload.model === 'string' ? assessPayload.model : base.model,
          generatedAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          issueSummarySimple:
            typeof assessPayload.issueSummarySimple === 'string' && assessPayload.issueSummarySimple
              ? assessPayload.issueSummarySimple
              : base.issueSummarySimple,
          issueSummaryTechnical:
            typeof assessPayload.issueSummaryTechnical === 'string' && assessPayload.issueSummaryTechnical
              ? assessPayload.issueSummaryTechnical
              : base.issueSummaryTechnical,
          possibleCauses:
            Array.isArray(assessPayload.possibleCauses) && assessPayload.possibleCauses.length > 0
              ? (assessPayload.possibleCauses as string[])
              : base.possibleCauses,
          safetyPrecautions:
            Array.isArray(assessPayload.safetyPrecautions) && assessPayload.safetyPrecautions.length > 0
              ? (assessPayload.safetyPrecautions as string[])
              : base.safetyPrecautions,
          diagnosticSteps:
            Array.isArray(assessPayload.diagnosticSteps) && assessPayload.diagnosticSteps.length > 0
              ? (assessPayload.diagnosticSteps as string[])
              : base.diagnosticSteps,
          partsToCheck:
            Array.isArray(assessPayload.partsToCheck) && assessPayload.partsToCheck.length > 0
              ? (assessPayload.partsToCheck as string[])
              : base.partsToCheck,
        };
        upsertMaintenanceAssessment(merged);
        addAiAuditLog({
          userId: currentUser.id,
          role: currentUser.role,
          serviceName: 'MaintenanceDiagnosisAssistanceService',
          action: `Refreshed AI diagnosis for ${workOrder.id}`,
          model: merged.model,
          summary: workOrder.category,
        });
        addToast('success', `AI diagnostic guidance updated for ${workOrder.id}.`);
      } else {
        const refreshed = buildFallbackTicketAssessment({
          workOrder,
          allWorkOrders: workOrders,
          assets,
          vendors,
          quotes,
        });
        upsertMaintenanceAssessment(refreshed);
        addToast('info', `Refreshed grounded diagnostic guidance for ${workOrder.id}.`);
      }
    } catch {
      const refreshed = buildFallbackTicketAssessment({
        workOrder,
        allWorkOrders: workOrders,
        assets,
        vendors,
        quotes,
      });
      upsertMaintenanceAssessment(refreshed);
      addToast('info', 'Refreshed grounded ticket assessment from maintenance & vendor registers.');
    } finally {
      setGenerating(false);
    }
  };

  if (compact && !expanded) {
    return (
      <div className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#C5A46D] shrink-0" />
          <span className="font-semibold text-[#142B49] truncate">
            AI Ticket Summary ({assessment.confidence} Confidence):
          </span>
          <span className="text-[#68778B] truncate max-w-[360px]">
            {isTenant ? assessment.issueSummarySimple : assessment.issueSummaryTechnical}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="px-3 py-1 bg-white border border-[#E5EAF0] hover:border-[#142B49] text-[#142B49] font-semibold rounded-lg whitespace-nowrap shrink-0"
        >
          Open AI Guidance
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5EAF0]">
        <div className="flex items-center gap-2 font-display font-bold text-[#142B49]">
          <Bot className="w-4 h-4 text-[#C5A46D]" />
          <span>
            {isTenant
              ? 'AI Issue Guidance (Resident Safe View)'
              : isProvider
              ? 'AI Technical Diagnostic Assistant'
              : 'AI Maintenance Diagnosis & Accountability Summary'}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="font-mono-data text-[11px] text-[#68778B]">
            Confidence: {assessment.confidence}
          </span>
          {!isTenant && (
            <button
              type="button"
              disabled={generating}
              onClick={() => void handleRunLiveAssessment()}
              className="px-2.5 py-1 bg-white border border-[#142B49] text-[#142B49] hover:bg-[#142B49] hover:text-white font-semibold rounded-lg whitespace-nowrap shrink-0"
            >
              {generating ? 'Refreshing...' : 'Refresh AI Analysis'}
            </button>
          )}
          {compact && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="px-2 py-1 text-[#68778B] hover:text-[#17283F]"
            >
              Collapse
            </button>
          )}
        </div>
      </div>

      {/* Role-Specific Summary View */}
      {isTenant && (
        <div className="space-y-2">
          <p className="text-[#17283F] leading-relaxed">{assessment.issueSummarySimple}</p>
          <div className="p-2.5 rounded-lg bg-white border border-[#E5EAF0] flex items-start gap-2 text-[#D94B4B]">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Safety notice: {assessment.safetyPrecautions[1] || 'Do not attempt invasive electrical or pressurized plumbing DIY repairs.'}
            </span>
          </div>
          <div className="text-[#68778B]">
            Next Step:{' '}
            <strong className="text-[#17283F]">
              {workOrder.assignedVendorName
                ? `Verified specialist (${workOrder.assignedVendorName}) assigned for inspection.`
                : 'Awaiting Owner review and verified vendor dispatch.'}
            </strong>
          </div>
        </div>
      )}

      {isAgent && (
        <div className="space-y-2">
          <p className="text-[#17283F]">{assessment.issueSummarySimple}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="p-2.5 rounded-lg bg-white border border-[#E5EAF0]">
              <div className="text-[#68778B]">Coordination Status</div>
              <div className="font-semibold text-[#142B49] mt-0.5">
                {workOrder.status} · Owner Priority {workOrder.priorityConfirmedByOwner ? 'Confirmed' : 'Pending'}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-white border border-[#E5EAF0]">
              <div className="text-[#68778B]">Assigned Schedule</div>
              <div className="font-semibold text-[#17283F] mt-0.5">
                {workOrder.scheduledDate ?? workOrder.preferredAppointment}
              </div>
            </div>
          </div>
        </div>
      )}

      {(isOwner || isAdmin) && (
        <div className="space-y-3">
          <p className="text-[#17283F] leading-relaxed font-medium">{assessment.issueSummaryTechnical}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-1">
              <div className="font-semibold text-[#17283F]">Possible Root Causes (Advisory)</div>
              <ul className="list-disc ps-4 text-[#68778B] space-y-0.5">
                {assessment.possibleCauses.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-1">
              <div className="font-semibold text-[#17283F]">Short-Term & Preventive Actions</div>
              <ul className="list-disc ps-4 text-[#68778B] space-y-0.5">
                {assessment.shortTermActions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
                {assessment.longTermPreventiveActions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-1">
            <div className="font-semibold text-[#17283F]">Grounded Cost & Asset History</div>
            <div className="text-[#68778B]">{assessment.estimatedCostNote}</div>
            <div className="text-[#68778B]">{assessment.supportingHistoryNote}</div>
          </div>

          {/* Verified Vendor Recommendations (Owner retains final dispatch authority) */}
          {recommendedVendors.length > 0 && (
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-2">
              <div className="font-semibold text-[#17283F] flex items-center justify-between">
                <span>AI Shortlisted Verified Vendors (Owner Retains Final Authority)</span>
                <span className="text-[11px] text-[#68778B]">{recommendedVendors.length} qualified</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {recommendedVendors.map((v) => (
                  <div
                    key={v.id}
                    className="px-3 py-2 rounded-lg bg-[#F5F6F8] border border-[#E5EAF0] flex items-center gap-3"
                  >
                    <div>
                      <div className="font-semibold text-[#17283F]">{v.name}</div>
                      <div className="text-[11px] text-[#68778B] tabular-nums">
                        SLA {v.slaComplianceRate}% · Rating {v.verifiedRating}/5
                      </div>
                    </div>
                    {isOwner &&
                      ['Owner Review', 'Awaiting Quotes'].includes(workOrder.status) &&
                      !workOrder.assignedVendorId && (
                        <button
                          type="button"
                          onClick={() => assignVerifiedVendorDirect(workOrder.id, v.id)}
                          className="px-2.5 py-1 bg-[#142B49] text-white font-semibold rounded-lg whitespace-nowrap shrink-0"
                        >
                          Select Vendor
                        </button>
                      )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Owner Governance Actions */}
          {isOwner && (
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#17283F]">
                  Owner Triage Decision ({assessment.ownerDecision ?? 'Pending Review'})
                </span>
                <span className="text-[11px] text-[#21966A]">Human Approval Controlled</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={ownerInstr}
                  onChange={(e) => setOwnerInstr(e.target.value)}
                  placeholder="Optional owner instructions for vendor/agent..."
                  className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                />
                <input
                  type="text"
                  value={ownerReason}
                  onChange={(e) => setOwnerReason(e.target.value)}
                  placeholder="Decision rationale / note..."
                  className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    saveOwnerTicketDecision(workOrder.id, 'Accepted', ownerReason, ownerInstr)
                  }
                  className="px-3 py-1.5 bg-[#21966A] text-white font-semibold rounded-lg inline-flex items-center gap-1"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Accept AI Assessment</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveOwnerTicketDecision(
                      workOrder.id,
                      'Inspection Requested',
                      ownerReason || 'On-site technical inspection requested before parts approval.',
                      ownerInstr
                    )
                  }
                  className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg"
                >
                  Inspect First
                </button>
                <button
                  type="button"
                  onClick={() =>
                    saveOwnerTicketDecision(
                      workOrder.id,
                      'Rejected',
                      ownerReason || 'Owner overrode automated assessment.',
                      ownerInstr
                    )
                  }
                  className="px-3 py-1.5 border border-[#D94B4B] text-[#D94B4B] font-semibold rounded-lg"
                >
                  Reject
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Maintenance Provider / Technician Technical View + Resolution Comparison Loop */}
      {isProvider && (
        <div className="space-y-3">
          <p className="text-[#17283F] font-medium leading-relaxed">{assessment.issueSummaryTechnical}</p>

          {assessment.ownerInstructions && (
            <div className="p-2.5 rounded-lg bg-white border border-[#C5A46D] text-[#142B49]">
              <strong>Owner Instructions:</strong> {assessment.ownerInstructions}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-1">
              <div className="font-semibold text-[#D94B4B] flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Safety Precautions</span>
              </div>
              <ul className="list-disc ps-4 text-[#68778B] space-y-0.5">
                {assessment.safetyPrecautions.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-1">
              <div className="font-semibold text-[#17283F]">Diagnostic Steps</div>
              <ul className="list-disc ps-4 text-[#68778B] space-y-0.5">
                {assessment.diagnosticSteps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
            <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-1">
              <div className="font-semibold text-[#17283F]">Suggested Parts to Check</div>
              <ul className="list-disc ps-4 text-[#68778B] space-y-0.5">
                {assessment.partsToCheck.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          </div>

          {/* Separate Confirmed Diagnosis & AI Feedback Loop */}
          <div className="p-3 rounded-lg bg-white border border-[#E5EAF0] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-[#142B49] inline-flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5 text-[#21966A]" />
                <span>Technician Confirmed Diagnosis & AI Accuracy Loop</span>
              </span>
              {assessment.diagnosisAccuracyMatch && (
                <span className="font-mono-data text-[11px] font-bold text-[#21966A]">
                  Recorded: {assessment.diagnosisAccuracyMatch}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input
                type="text"
                value={techConfirmed || assessment.technicianConfirmedDiagnosis || ''}
                onChange={(e) => setTechConfirmed(e.target.value)}
                placeholder="Actual root cause found on-site..."
                className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
              />
              <input
                type="text"
                value={techResolution || assessment.technicianResolutionSummary || ''}
                onChange={(e) => setTechResolution(e.target.value)}
                placeholder="Actual repair / parts replaced..."
                className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg"
              />
              <select
                value={accuracyMatch}
                onChange={(e) =>
                  setAccuracyMatch(
                    e.target.value as NonNullable<MaintenanceAIAssessment['diagnosisAccuracyMatch']>
                  )
                }
                aria-label="Compare AI suggestion vs actual cause"
                className="px-2.5 py-1.5 border border-[#E5EAF0] rounded-lg bg-[#F5F6F8]"
              >
                <option value="Matched">AI Suggestion: Matched</option>
                <option value="Partially Matched">AI Suggestion: Partially Matched</option>
                <option value="Different Cause">AI Suggestion: Different Cause</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  const diag =
                    techConfirmed.trim() ||
                    assessment.technicianConfirmedDiagnosis ||
                    'Verified on-site inspection findings.';
                  const resSum =
                    techResolution.trim() ||
                    assessment.technicianResolutionSummary ||
                    'Completed functional verification and safety test.';
                  saveTechnicianDiagnosisAndCompare(workOrder.id, diag, resSum, accuracyMatch);
                }}
                className="px-3 py-1.5 bg-[#142B49] text-white font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Save Confirmed Diagnosis & Comparison
              </button>
              <button
                type="button"
                onClick={() => {
                  const draft = `On-site ${workOrder.category} check completed (${techConfirmed || assessment.possibleCauses[0]}). ${techResolution || 'Verified pressure, isolation, and safe system operation.'}`;
                  setTechResolution(draft);
                  updateWorkOrderByProvider(workOrder.id, { afterNotes: draft });
                }}
                className="px-3 py-1.5 border border-[#142B49] text-[#142B49] font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                Draft Completion Note (Requires Final Submit)
              </button>
            </div>
          </div>
        </div>
      )}

      <AIExplainabilityBlock
        explainability={{
          what: `Diagnostic guidance for ${workOrder.id} (${workOrder.category})`,
          why: 'Reduces repeat visits while enforcing human approval for vendor awards & invoices.',
          supportingData: assessment.supportingHistoryNote,
          period: `Ticket logged ${workOrder.createdAt}`,
          assumptions: 'Preliminary causes are non-binding until physical technician inspection.',
          limitations: assessment.dataLimitations,
          confidence: assessment.confidence,
          governanceNotice:
            'Technicians cannot approve their own invoices or close Owner complaints; Owners retain sole vendor/invoice authority.',
        }}
      />
      <AIFeedbackBar moduleId="maintenance" targetId={workOrder.id} />
    </div>
  );
};

/* ---------------- Dedicated Maintenance Provider AI Technical Workspace ---------------- */

export const MaintenanceTechAIWorkspace: React.FC = () => {
  const { currentUser, workOrders, navigateTo } = useApp();
  const assignedJobs = useMemo(
    () => workOrders.filter((w) => w.assignedVendorId === currentUser.vendorId),
    [workOrders, currentUser.vendorId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            AI Technical Maintenance Assistant
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Scoped strictly to your {assignedJobs.length} assigned work order(s) · Diagnostics, safety checks & resolution comparison loop
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigateTo('workOrders')}
          className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <ClipboardList className="w-3.5 h-3.5" />
          <span>Open Dispatch Queue</span>
        </button>
      </div>

      <div className="space-y-5">
        {assignedJobs.map((wo) => (
          <div key={wo.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-display font-bold text-[#17283F]">
                <Wrench className="w-4 h-4 text-[#C5A46D]" />
                <span>
                  {wo.id} · {wo.category} · {wo.propertyId} (Unit {wo.unitNumber})
                </span>
              </div>
              <div className="flex items-center gap-2">
                <StatusText status={wo.priority} />
                <StatusText status={wo.status} />
              </div>
            </div>
            <p className="text-xs text-[#68778B]">{wo.description}</p>
            <AITicketAssessmentPanel workOrder={wo} />
          </div>
        ))}
      </div>
    </div>
  );
};
