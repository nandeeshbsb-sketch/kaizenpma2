import React, { useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileCheck2,
  GitCompareArrows,
  Lock,
  MessageSquarePlus,
  Plus,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { downloadConditionPassportPdf } from '../../utils/pdfExport';
import { EmptyState, Modal, StatusText } from '../ui/Primitives';
import type {
  InspectionItem,
  InspectionItemStatus,
  InspectionReport,
  TenantInspectionObservation,
} from '../../types/pma';

const STANDARD_PASSPORT_SECTIONS: InspectionItem['category'][] = [
  'Walls',
  'Floors',
  'Ceilings',
  'Doors',
  'Windows',
  'Plumbing',
  'Electrical',
  'AC',
  'Kitchen',
  'Bathrooms',
  'Appliances',
  'Furniture',
  'Parking',
  'General condition',
];

const INSPECTION_TYPES: InspectionReport['type'][] = [
  'Initial',
  'Pre-move-in',
  'Move-in',
  'Periodic',
  'Maintenance-related',
  'Move-out',
  'Final handover',
];

const SECTION_GROUPS: NonNullable<InspectionItem['sectionGroup']>[] = [
  'Structural',
  'Electrical',
  'Plumbing',
  'HVAC',
  'Kitchen',
  'Bathrooms',
  'Other',
];

function inferSectionGroup(cat: InspectionItem['category']): NonNullable<InspectionItem['sectionGroup']> {
  if (['Walls', 'Floors', 'Ceilings', 'Doors', 'Windows'].includes(cat)) return 'Structural';
  if (cat === 'Electrical') return 'Electrical';
  if (cat === 'Plumbing') return 'Plumbing';
  if (cat === 'AC') return 'HVAC';
  if (cat === 'Kitchen' || cat === 'Appliances') return 'Kitchen';
  if (cat === 'Bathrooms') return 'Bathrooms';
  return 'Other';
}

export const ConditionPassport: React.FC = () => {
  const {
    currentUser,
    properties,
    units,
    inspections,
    updateInspectionItem,
    submitInspectionReport,
    createInspectionReport,
    acknowledgeInspectionByTenant,
    reviewInspectionByOwner,
    addTenantInspectionObservation,
    updateOwnerInternalNotes,
    linkInspectionItemToWorkOrder,
    addToast,
  } = useApp();

  const isTenant = currentUser.role === 'tenant';
  const isOwner = currentUser.role === 'owner';
  const isAdmin = currentUser.role === 'company_admin';
  const canCreatePassport = (isOwner || isAdmin) && currentUser.role !== 'maintenance_provider';

  const [viewMode, setViewMode] = useState<'reports' | 'compare'>('reports');
  const [typeFilter, setTypeFilter] = useState<'All' | InspectionReport['type']>('All');
  const [propertyFilter, setPropertyFilter] = useState<string>('All');
  const [draftComments, setDraftComments] = useState<Record<string, string>>({});
  const [draftEvidence, setDraftEvidence] = useState<Record<string, boolean>>({});
  const [ownerNotesDrafts, setOwnerNotesDrafts] = useState<Record<string, string>>({});
  const [obsFormMap, setObsFormMap] = useState<
    Record<
      string,
      {
        itemCategory: string;
        observationType: TenantInspectionObservation['observationType'];
        note: string;
        filename: string;
        acknowledgeWithDisagreement: boolean;
      }
    >
  >({});
  const [expandedEvidenceItemId, setExpandedEvidenceItemId] = useState<string | null>(null);
  const [newPassportOpen, setNewPassportOpen] = useState(false);

  const permittedProperties = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );

  const permittedIds = useMemo(
    () => new Set(permittedProperties.map((p) => p.id)),
    [permittedProperties]
  );

  const [newPropId, setNewPropId] = useState<string>(permittedProperties[0]?.id ?? 'QAT-PROP-001');
  const [newUnitId, setNewUnitId] = useState<string>('');
  const [newType, setNewType] = useState<InspectionReport['type']>('Periodic');
  const [newInspector, setNewInspector] = useState<string>(currentUser.name);

  // Strict Tenant & Role Isolation: Tenants ONLY see their own tenancy reports
  const visibleInspections = useMemo(() => {
    return inspections.filter((rep) => {
      if (isTenant) {
        if (rep.tenantId !== currentUser.tenantId) return false;
      } else {
        if (!permittedIds.has(rep.propertyId)) return false;
      }
      if (typeFilter !== 'All' && rep.type !== typeFilter) return false;
      if (propertyFilter !== 'All' && rep.propertyId !== propertyFilter) return false;
      return true;
    });
  }, [inspections, isTenant, currentUser.tenantId, permittedIds, typeFilter, propertyFilter]);

  // Comparison units (units that exist in visible inspections)
  const comparableUnits = useMemo(() => {
    const unitIds = Array.from(new Set(visibleInspections.map((r) => r.unitId)));
    return unitIds.map((uid) => {
      const unitReports = visibleInspections
        .filter((r) => r.unitId === uid)
        .sort((a, b) => a.date.localeCompare(b.date));
      const unitObj = units.find((u) => u.id === uid);
      const propObj = properties.find((p) => p.id === unitReports[0]?.propertyId);
      return {
        unitId: uid,
        label: `${propObj?.name ?? unitReports[0]?.propertyId} · Unit ${unitObj?.unitNumber ?? unitReports[0]?.unitNumber} (${unitReports.length} reports)`,
        reports: unitReports,
      };
    });
  }, [visibleInspections, units, properties]);

  const [compareUnitId, setCompareUnitId] = useState<string>('');
  const selectedCompareGroup = useMemo(() => {
    return (
      comparableUnits.find((c) => c.unitId === compareUnitId) ??
      comparableUnits.find((c) => c.reports.length >= 2) ??
      comparableUnits[0] ??
      null
    );
  }, [comparableUnits, compareUnitId]);

  const getNormalizedItems = (rep: InspectionReport): InspectionItem[] => {
    const byCategory = new Map(rep.items.map((it) => [it.category, it]));
    return STANDARD_PASSPORT_SECTIONS.map((cat, idx) => {
      const existing = byCategory.get(cat);
      if (existing) {
        return {
          ...existing,
          sectionGroup: existing.sectionGroup ?? inferSectionGroup(cat),
        };
      }
      return {
        id: `${rep.id}-STD-${idx + 1}`,
        sectionGroup: inferSectionGroup(cat),
        category: cat,
        status: 'Unselected',
        comment: '',
        evidenceAdded: false,
      };
    });
  };

  const unitsForSelectedProp = useMemo(
    () => units.filter((u) => u.propertyId === newPropId),
    [units, newPropId]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Digital Property Condition Report
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            All 7 inspection stages & 14 grouped sections · Immutable signed evidence · Separate tenant observations · Move-in vs Move-out audit
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
            <button
              type="button"
              onClick={() => setViewMode('reports')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                viewMode === 'reports' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
              }`}
            >
              Condition Reports ({visibleInspections.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1 ${
                viewMode === 'compare' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
              }`}
            >
              <GitCompareArrows className="w-3.5 h-3.5" />
              <span>Move-in vs Move-out</span>
            </button>
          </div>

          {canCreatePassport && (
            <button
              type="button"
              onClick={() => {
                const firstProp = permittedProperties[0]?.id ?? 'QAT-PROP-001';
                setNewPropId(firstProp);
                const firstUnit = units.find((u) => u.propertyId === firstProp);
                setNewUnitId(firstUnit?.id ?? '');
                setNewInspector(currentUser.name);
                setNewPassportOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Condition Report</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      {viewMode === 'reports' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap gap-1 p-1 bg-[#F5F6F8] rounded-xl">
            {(['All', ...INSPECTION_TYPES] as const).map((tp) => (
              <button
                key={tp}
                type="button"
                onClick={() => setTypeFilter(tp)}
                className={`px-2.5 py-1.5 font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  typeFilter === tp ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
                }`}
              >
                {tp === 'All' ? 'All 7 Types' : tp}
              </button>
            ))}
          </div>

          {!isTenant && (
            <select
              value={propertyFilter}
              onChange={(e) => setPropertyFilter(e.target.value)}
              aria-label="Filter inspections by property"
              className="px-3 py-2 border border-[#E5EAF0] rounded-xl bg-[#F5F6F8] text-[#17283F]"
            >
              <option value="All">All Authorised Properties ({permittedProperties.length})</option>
              {permittedProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {/* VIEW 2: MOVE-IN VS MOVE-OUT SIDE-BY-SIDE COMPARISON */}
      {viewMode === 'compare' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div>
              <h3 className="text-sm font-display font-bold text-[#17283F]">
                Move-in vs Periodic / Move-out Condition Comparison
              </h3>
              <p className="text-[#68778B] mt-0.5">
                Side-by-side baseline comparison across all 14 checklist items. Informational audit only — never executes automatic deposit deductions.
              </p>
            </div>
            <select
              value={selectedCompareGroup?.unitId ?? ''}
              onChange={(e) => setCompareUnitId(e.target.value)}
              aria-label="Select unit to compare inspections"
              className="px-3 py-2 border border-[#E5EAF0] rounded-xl bg-[#F5F6F8] text-[#17283F]"
            >
              {comparableUnits.map((c) => (
                <option key={c.unitId} value={c.unitId}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          {!selectedCompareGroup || selectedCompareGroup.reports.length < 2 ? (
            <EmptyState
              title="Baseline & Follow-up Pair Needed"
              description="Select a unit with at least two inspections (e.g., Move-in and Periodic or Move-out) to view side-by-side condition changes."
            />
          ) : (
            (() => {
              const baseline = selectedCompareGroup.reports[0];
              const latest = selectedCompareGroup.reports[selectedCompareGroup.reports.length - 1];
              const baseItems = getNormalizedItems(baseline);
              const latestItems = getNormalizedItems(latest);
              return (
                <div className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#F5F6F8] border-b border-[#E5EAF0] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span>
                      Baseline: <strong>{baseline.id}</strong> ({baseline.type} · {baseline.date})
                    </span>
                    <span>
                      Latest: <strong>{latest.id}</strong> ({latest.type} · {latest.date})
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-start">
                      <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                        <tr>
                          <th className="py-2.5 px-4 text-start font-medium">Group / Section</th>
                          <th className="py-2.5 px-4 text-start font-medium">
                            {baseline.type} ({baseline.date})
                          </th>
                          <th className="py-2.5 px-4 text-start font-medium">
                            {latest.type} ({latest.date})
                          </th>
                          <th className="py-2.5 px-4 text-start font-medium">Change / Linked Ticket</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5EAF0]">
                        {baseItems.map((bItem, i) => {
                          const lItem = latestItems[i];
                          const changed = bItem.status !== lItem.status;
                          return (
                            <tr
                              key={bItem.category}
                              className={changed ? 'bg-[#E5AA32]/[0.06]' : 'hover:bg-[#F5F6F8]/60'}
                            >
                              <td className="py-2.5 px-4">
                                <div className="font-semibold text-[#17283F]">{bItem.category}</div>
                                <div className="text-[10px] text-[#68778B]">{bItem.sectionGroup}</div>
                              </td>
                              <td className="py-2.5 px-4">
                                <StatusText status={bItem.status} />
                                {bItem.comment && (
                                  <div className="text-[11px] text-[#68778B] mt-0.5">{bItem.comment}</div>
                                )}
                              </td>
                              <td className="py-2.5 px-4">
                                <StatusText status={lItem.status} />
                                {lItem.comment && (
                                  <div className="text-[11px] text-[#68778B] mt-0.5">{lItem.comment}</div>
                                )}
                              </td>
                              <td className="py-2.5 px-4">
                                {lItem.linkedWorkOrderId ? (
                                  <span className="font-mono-data font-semibold text-[#142B49]">
                                    Ticket {lItem.linkedWorkOrderId}
                                  </span>
                                ) : changed ? (
                                  <span className="text-[#B57B14] font-semibold">Condition Changed</span>
                                ) : (
                                  <span className="text-[#21966A]">Consistent</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })()
          )}
        </div>
      )}

      {/* VIEW 1: DETAILED CONDITION REPORTS */}
      {viewMode === 'reports' &&
        (visibleInspections.length === 0 ? (
          <EmptyState
            title="No Condition Reports Found"
            description="No Property Condition Reports match your current filter criteria or tenancy scope."
          />
        ) : (
          visibleInspections.map((rep) => {
            const prop = properties.find((p) => p.id === rep.propertyId);
            const allItems = getNormalizedItems(rep);
            const isImmutableSigned = Boolean(rep.ownerReviewed && rep.tenantAcknowledged);
            const checklistLocked = isTenant || isImmutableSigned;
            const noIssueCount = allItems.filter(
              (i) => i.status === 'No Issue' || i.status === 'Good Condition'
            ).length;
            const repairCount = allItems.filter((i) =>
              ['Minor Issue', 'Repair Required', 'Damage/Complaint Observed', 'Existing Damage'].includes(
                i.status
              )
            ).length;
            const unselectedCount = allItems.filter((i) => i.status === 'Unselected').length;
            const linkedCount = allItems.filter((i) => Boolean(i.linkedWorkOrderId)).length;

            const obsDraft = obsFormMap[rep.id] ?? {
              itemCategory: 'General condition',
              observationType: 'Additional Observation' as const,
              note: '',
              filename: '',
              acknowledgeWithDisagreement: false,
            };

            return (
              <div key={rep.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5">
                {/* Header & Role Sign-Off Actions */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5EAF0]">
                  <div>
                    <div className="text-xs font-mono-data text-[#68778B] flex flex-wrap items-center gap-2">
                      <span>
                        {rep.id} · v{rep.version ?? 1} · {rep.type} Inspection · {rep.date}
                      </span>
                      {isImmutableSigned && (
                        <span className="px-2 py-0.5 rounded bg-[#142B49] text-white inline-flex items-center gap-1 text-[10px]">
                          <Lock className="w-3 h-3" /> Signed Immutable Record
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-display font-bold text-[#17283F] mt-0.5">
                      {prop?.name ?? rep.propertyId} · Unit {rep.unitNumber} — Inspector: {rep.inspectorName}
                    </h3>
                    <div className="text-xs text-[#68778B] mt-1 flex flex-wrap items-center gap-3">
                      <span>
                        Tenant: <strong className="text-[#17283F]">{rep.tenantName}</strong>
                      </span>
                      <span>
                        Tenant Ack:{' '}
                        <strong className={rep.tenantAcknowledged ? 'text-[#21966A]' : 'text-[#E5AA32]'}>
                          {rep.tenantAcknowledged
                            ? `Acknowledged${rep.tenantAcknowledgedAt ? ` (${rep.tenantAcknowledgedAt})` : ''}`
                            : 'Pending'}
                        </strong>
                      </span>
                      <span>
                        Owner Review:{' '}
                        <strong className={rep.ownerReviewed ? 'text-[#21966A]' : 'text-[#E5AA32]'}>
                          {rep.ownerReviewed
                            ? `Signed Off${rep.ownerReviewedAt ? ` (${rep.ownerReviewedAt})` : ''}`
                            : 'Pending'}
                        </strong>
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusText status={rep.workflowStatus} />

                    <button
                      type="button"
                      onClick={() => {
                        downloadConditionPassportPdf({
                          reportId: rep.id,
                          version: rep.version ?? 1,
                          type: rep.type,
                          date: rep.date,
                          propertyName: prop?.name ?? rep.propertyId,
                          unitNumber: rep.unitNumber,
                          ownerName: prop?.ownerName ?? 'Authorised Owner',
                          tenantName: rep.tenantName,
                          inspectorName: rep.inspectorName,
                          workflowStatus: rep.workflowStatus,
                          tenantAcknowledged: rep.tenantAcknowledged,
                          tenantAcknowledgedAt: rep.tenantAcknowledgedAt,
                          ownerReviewed: rep.ownerReviewed,
                          ownerReviewedAt: rep.ownerReviewedAt,
                          items: allItems,
                          tenantObservations: rep.tenantObservations,
                        });
                        addToast('success', `Downloaded PDF Condition Report for ${rep.id}.`);
                      }}
                      className="px-3 py-2 text-xs font-semibold bg-white border border-[#E5EAF0] text-[#142B49] rounded-xl hover:border-[#142B49] inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download PDF</span>
                    </button>

                    {isTenant && !rep.tenantAcknowledged && (
                      <button
                        type="button"
                        onClick={() => acknowledgeInspectionByTenant(rep.id)}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#21966A] text-white rounded-xl hover:bg-[#1a7c58] inline-flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Acknowledge Report</span>
                      </button>
                    )}

                    {isOwner && !rep.ownerReviewed && (
                      <button
                        type="button"
                        onClick={() => reviewInspectionByOwner(rep.id)}
                        className="px-3.5 py-2 text-xs font-semibold bg-[#C5A46D] text-[#142B49] rounded-xl hover:bg-[#b5935c] inline-flex items-center gap-1.5"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Owner Review & Sign-Off</span>
                      </button>
                    )}

                    {!isTenant && !isImmutableSigned && (
                      <button
                        type="button"
                        onClick={() => submitInspectionReport(rep.id)}
                        className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5" />
                        <span>Submit Report</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* 14-Section Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs tabular-nums">
                  <div className="p-3 rounded-xl bg-[#F5F6F8]">
                    <div className="text-[#68778B]">Checklist Sections</div>
                    <div className="font-bold text-[#17283F] mt-0.5">{allItems.length} Standard Rooms</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6F8]">
                    <div className="text-[#68778B]">Good / No Issue</div>
                    <div className="font-bold text-[#21966A] mt-0.5">{noIssueCount} Verified</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6F8]">
                    <div className="text-[#68778B]">Issues / Repairs</div>
                    <div className="font-bold text-[#D94B4B] mt-0.5">{repairCount} Flagged</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6F8]">
                    <div className="text-[#68778B]">Pending Selection</div>
                    <div className="font-bold text-[#142B49] mt-0.5">{unselectedCount} Unselected</div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#F5F6F8]">
                    <div className="text-[#68778B]">Linked Maintenance</div>
                    <div className="font-bold text-[#142B49] mt-0.5">{linkedCount} Work Orders</div>
                  </div>
                </div>

                {/* Grouped Checklist Sections */}
                <div className="space-y-4">
                  {SECTION_GROUPS.map((group) => {
                    const groupItems = allItems.filter((it) => it.sectionGroup === group);
                    if (groupItems.length === 0) return null;
                    return (
                      <div key={group} className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-[#142B49] px-1">
                          {group}
                        </div>
                        {groupItems.map((item) => {
                          const commentVal = draftComments[item.id] ?? item.comment;
                          const evidenceVal = draftEvidence[item.id] ?? item.evidenceAdded;
                          const isIssue = [
                            'Minor Issue',
                            'Repair Required',
                            'Damage/Complaint Observed',
                            'Existing Damage',
                          ].includes(item.status);
                          const evidenceList = item.evidenceItems ?? [];

                          return (
                            <div
                              key={item.id}
                              className="p-3.5 rounded-xl border border-[#E5EAF0] bg-[#F5F6F8]/50 space-y-2 text-xs"
                            >
                              <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
                                <div className="lg:col-span-2">
                                  <div className="font-semibold text-[#17283F]">{item.category}</div>
                                  <div className="flex flex-wrap gap-1 mt-0.5 text-[10px]">
                                    {item.locationDetail && (
                                      <span className="text-[#68778B]">{item.locationDetail}</span>
                                    )}
                                    {item.severity && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#D94B4B]/10 text-[#D94B4B] font-semibold">
                                        {item.severity}
                                      </span>
                                    )}
                                    {item.resolutionStatus && (
                                      <span className="px-1.5 py-0.5 rounded bg-[#142B49]/10 text-[#142B49] font-semibold">
                                        {item.resolutionStatus}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="lg:col-span-3">
                                  <select
                                    disabled={checklistLocked}
                                    value={item.status}
                                    onChange={(e) => {
                                      const next = e.target.value as InspectionItemStatus;
                                      updateInspectionItem(
                                        rep.id,
                                        item.id,
                                        next,
                                        commentVal,
                                        evidenceVal
                                      );
                                    }}
                                    className="w-full px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg disabled:opacity-75"
                                  >
                                    <option value="Unselected">Select Condition...</option>
                                    <option value="Good Condition">Good Condition</option>
                                    <option value="No Issue">No Issue</option>
                                    <option value="Minor Issue">Minor Issue</option>
                                    <option value="Repair Required">Repair Required</option>
                                    <option value="Damage/Complaint Observed">
                                      Damage/Complaint Observed
                                    </option>
                                    <option value="Existing Damage">Existing Damage</option>
                                    <option value="Not Applicable">Not Applicable</option>
                                  </select>
                                </div>

                                <div className="lg:col-span-4">
                                  <input
                                    type="text"
                                    readOnly={checklistLocked}
                                    value={commentVal}
                                    onChange={(e) =>
                                      setDraftComments({
                                        ...draftComments,
                                        [item.id]: e.target.value,
                                      })
                                    }
                                    placeholder="Inspection notes (required if repair/damage)..."
                                    className="w-full px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg"
                                  />
                                </div>

                                <div className="lg:col-span-3 flex flex-wrap items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (!checklistLocked && evidenceList.length === 0) {
                                        const nextEv = !evidenceVal;
                                        setDraftEvidence({ ...draftEvidence, [item.id]: nextEv });
                                        updateInspectionItem(
                                          rep.id,
                                          item.id,
                                          item.status,
                                          commentVal,
                                          nextEv
                                        );
                                      } else {
                                        setExpandedEvidenceItemId(
                                          expandedEvidenceItemId === item.id ? null : item.id
                                        );
                                      }
                                    }}
                                    className={`px-2.5 py-1.5 rounded-lg border inline-flex items-center gap-1 ${
                                      evidenceVal
                                        ? 'bg-[#21966A]/10 text-[#21966A] border-[#21966A]/30'
                                        : 'bg-white text-[#68778B] border-[#E5EAF0]'
                                    }`}
                                  >
                                    <Camera className="w-3.5 h-3.5" />
                                    <span>
                                      {evidenceVal
                                        ? `Evidence (${Math.max(1, evidenceList.length)})`
                                        : checklistLocked
                                        ? 'No Evidence'
                                        : 'Attach Photo'}
                                    </span>
                                  </button>

                                  {item.linkedWorkOrderId ? (
                                    <span className="px-2.5 py-1.5 rounded-lg bg-[#142B49]/10 text-[#142B49] font-mono-data font-semibold inline-flex items-center gap-1">
                                      <FileCheck2 className="w-3 h-3" />
                                      <span>{item.linkedWorkOrderId}</span>
                                    </span>
                                  ) : (
                                    !isTenant &&
                                    isIssue && (
                                      <button
                                        type="button"
                                        onClick={() => linkInspectionItemToWorkOrder(rep.id, item.id)}
                                        className="px-2.5 py-1.5 rounded-lg bg-[#142B49] text-white inline-flex items-center gap-1 hover:bg-[#203B5C]"
                                      >
                                        <Wrench className="w-3 h-3" />
                                        <span>Link Ticket</span>
                                      </button>
                                    )
                                  )}
                                </div>
                              </div>

                              {/* Immutable Evidence Metadata Log */}
                              {expandedEvidenceItemId === item.id && evidenceList.length > 0 && (
                                <div className="p-2.5 rounded-lg bg-white border border-[#E5EAF0] space-y-1 text-[11px]">
                                  <div className="font-semibold text-[#142B49]">
                                    Immutable Evidence Audit Metadata (Deletion Disabled)
                                  </div>
                                  {evidenceList.map((ev) => (
                                    <div
                                      key={ev.fileId}
                                      className="flex flex-wrap items-center justify-between gap-2 text-[#68778B]"
                                    >
                                      <span>
                                        <strong className="font-mono-data text-[#17283F]">
                                          {ev.originalFilename}
                                        </strong>{' '}
                                        ({ev.fileType} · v{ev.version}) — {ev.description}
                                      </span>
                                      <span className="font-mono-data">
                                        By {ev.uploader} ({ev.uploaderRole}) · {ev.timestamp}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>

                {/* OWNER / ADMIN INTERNAL NOTES (Strictly HIDDEN from Tenants) */}
                {!isTenant && (
                  <div className="p-4 rounded-xl bg-[#142B49]/[0.04] border border-[#142B49]/20 space-y-2 text-xs">
                    <div className="font-semibold text-[#142B49] flex items-center justify-between">
                      <span>Owner & Company Admin Internal Notes (Hidden from Tenant)</span>
                      <span className="text-[10px] font-mono-data text-[#68778B]">Role-Isolated</span>
                    </div>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="text"
                        value={ownerNotesDrafts[rep.id] ?? rep.ownerInternalNotes ?? ''}
                        onChange={(e) =>
                          setOwnerNotesDrafts({ ...ownerNotesDrafts, [rep.id]: e.target.value })
                        }
                        placeholder="Add private warranty claim, contractor follow-up, or internal inspection memo..."
                        className="flex-1 px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          updateOwnerInternalNotes(
                            rep.id,
                            ownerNotesDrafts[rep.id] ?? rep.ownerInternalNotes ?? ''
                          )
                        }
                        className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-lg hover:bg-[#203B5C] shrink-0"
                      >
                        Save Internal Note
                      </button>
                    </div>
                  </div>
                )}

                {/* SEPARATE TENANT OBSERVATIONS & DISAGREEMENT LOG (Never mutates original report) */}
                <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                      <MessageSquarePlus className="w-4 h-4 text-[#C5A46D]" />
                      <span>
                        Tenant Observations & Disagreement Log (
                        {(rep.tenantObservations ?? []).length})
                      </span>
                    </div>
                    <span className="text-[10px] text-[#68778B]">
                      Appends separate entry — original signed report remains unmodified
                    </span>
                  </div>

                  {(rep.tenantObservations ?? []).length > 0 && (
                    <div className="space-y-1.5">
                      {(rep.tenantObservations ?? []).map((obs) => (
                        <div
                          key={obs.id}
                          className="p-2.5 rounded-lg bg-white border border-[#E5EAF0] space-y-1"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-[#17283F]">
                              {obs.itemCategory} · {obs.observationType}
                              {obs.acknowledgedWithDisagreement ? ' (Acknowledged with Disagreement)' : ''}
                            </span>
                            <span className="font-mono-data text-[10px] text-[#68778B]">
                              {obs.by} · {obs.date}
                            </span>
                          </div>
                          <p className="text-[#68778B]">{obs.note}</p>
                          {obs.filename && (
                            <div className="text-[10px] font-mono-data text-[#21966A]">
                              Tenant Attachment: {obs.filename}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {isTenant && (
                    <div className="pt-2 border-t border-[#E5EAF0] space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <select
                          value={obsDraft.itemCategory}
                          onChange={(e) =>
                            setObsFormMap({
                              ...obsFormMap,
                              [rep.id]: { ...obsDraft, itemCategory: e.target.value },
                            })
                          }
                          className="px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg"
                        >
                          {STANDARD_PASSPORT_SECTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <select
                          value={obsDraft.observationType}
                          onChange={(e) =>
                            setObsFormMap({
                              ...obsFormMap,
                              [rep.id]: {
                                ...obsDraft,
                                observationType: e.target
                                  .value as TenantInspectionObservation['observationType'],
                              },
                            })
                          }
                          className="px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg"
                        >
                          <option value="Additional Observation">Additional Observation</option>
                          <option value="Disagreement">Disagreement with Rating</option>
                          <option value="Photo Evidence">Upload Additional Photo Evidence</option>
                        </select>
                        <input
                          type="text"
                          value={obsDraft.filename}
                          onChange={(e) =>
                            setObsFormMap({
                              ...obsFormMap,
                              [rep.id]: { ...obsDraft, filename: e.target.value },
                            })
                          }
                          placeholder="Photo filename (e.g. closet_scratch.jpg)"
                          className="px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg"
                        />
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={obsDraft.note}
                          onChange={(e) =>
                            setObsFormMap({
                              ...obsFormMap,
                              [rep.id]: { ...obsDraft, note: e.target.value },
                            })
                          }
                          placeholder="Enter separate tenant note or disagreement without editing original checklist..."
                          className="flex-1 px-3 py-2 bg-white border border-[#E5EAF0] rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!obsDraft.note.trim()) {
                              addToast('error', 'Enter your observation note before submitting.');
                              return;
                            }
                            addTenantInspectionObservation(rep.id, {
                              itemCategory: obsDraft.itemCategory,
                              observationType: obsDraft.observationType,
                              note: obsDraft.note.trim(),
                              filename: obsDraft.filename.trim() || undefined,
                              acknowledgedWithDisagreement:
                                obsDraft.observationType === 'Disagreement' ||
                                obsDraft.acknowledgeWithDisagreement,
                            });
                            setObsFormMap({
                              ...obsFormMap,
                              [rep.id]: {
                                ...obsDraft,
                                note: '',
                                filename: '',
                              },
                            });
                          }}
                          className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-lg hover:bg-[#203B5C] shrink-0"
                        >
                          Submit Separate Observation
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-[11px] text-[#68778B]">
                  Legal Notice: Digital Property Condition Reports record documented physical condition and link issues to maintenance work orders without determining legal liability or executing automatic security deposit deductions.
                </p>
              </div>
            );
          })
        ))}

      {/* New Condition Report Modal */}
      <Modal
        open={newPassportOpen}
        onClose={() => setNewPassportOpen(false)}
        title="Create New Digital Condition Report"
        subtitle="All 14 sections start Unselected (never pre-selects No Issue)"
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const targetUnitId = newUnitId || unitsForSelectedProp[0]?.id;
            if (!targetUnitId) {
              addToast('error', 'Select a unit under this property first.');
              return;
            }
            createInspectionReport({
              propertyId: newPropId,
              unitId: targetUnitId,
              type: newType,
              inspectorName: newInspector,
            });
            setNewPassportOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Property *</label>
            <select
              value={newPropId}
              onChange={(e) => {
                setNewPropId(e.target.value);
                const first = units.find((u) => u.propertyId === e.target.value);
                setNewUnitId(first?.id ?? '');
              }}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
            >
              {permittedProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {p.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Unit *</label>
              <select
                value={newUnitId || unitsForSelectedProp[0]?.id || ''}
                onChange={(e) => setNewUnitId(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
              >
                {unitsForSelectedProp.map((u) => (
                  <option key={u.id} value={u.id}>
                    Unit {u.unitNumber}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Inspection Type (All 7)</label>
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as InspectionReport['type'])}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
              >
                {INSPECTION_TYPES.map((tp) => (
                  <option key={tp} value={tp}>
                    {tp}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Inspector Name</label>
            <input
              type="text"
              value={newInspector}
              onChange={(e) => setNewInspector(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5EAF0]">
            <button
              type="button"
              onClick={() => setNewPassportOpen(false)}
              className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#68778B] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
            >
              Create 14-Section Condition Report
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
