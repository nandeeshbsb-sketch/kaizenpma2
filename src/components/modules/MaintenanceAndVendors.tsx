import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
  GitCompareArrows,
  MessageSquareWarning,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { computeVendorAccountability } from '../../services/intelligenceEngine';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { EmptyState, Modal, StatusText } from '../ui/Primitives';
import { AITicketAssessmentPanel } from '../ai/AITicketAssessmentPanel';
import type { MaintenanceWorkOrder, VendorReviewDispute } from '../../types/pma';

const WORK_ORDER_STAGES = [
  'Submitted / Owner Review',
  'Quotes / Assignment',
  'Scheduled',
  'In Progress',
  'Tenant Confirmation',
  'Closed',
];

const MAINTENANCE_CATEGORIES = [
  'Plumbing',
  'Electrical',
  'HVAC',
  'Civil works',
  'Painting',
  'Carpentry',
  'Cleaning',
  'Pest control',
  'Elevator maintenance',
  'Fire safety',
  'Appliance repair',
  'General maintenance',
] as const;

function getStageIndex(status: MaintenanceWorkOrder['status']): number {
  switch (status) {
    case 'Submitted':
    case 'Owner Review':
      return 0;
    case 'Awaiting Quotes':
    case 'Assigned':
      return 1;
    case 'Scheduled':
      return 2;
    case 'In Progress':
    case 'Disputed':
      return 3;
    case 'Pending Tenant Confirmation':
    case 'Owner Closure Pending':
      return 4;
    case 'Closed':
      return 5;
    default:
      return 0;
  }
}

export const MaintenanceAndVendors: React.FC = () => {
  const {
    currentUser,
    workOrders,
    quotes,
    vendors,
    vendorReviews,
    properties,
    createMaintenanceComplaint,
    approveQuoteAndAssignVendor,
    assignVerifiedVendorDirect,
    addVerifiedVendor,
    verifyExistingVendor,
    updateWorkOrderByProvider,
    tenantConfirmOrDisputeWork,
    ownerCloseOrReopenWork,
    ownerConfirmWorkOrderPriority,
    ownerApproveInvoice,
    submitWorkOrderInvoice,
    submitVendorReviewOrDispute,
    resolveVendorDispute,
    language,
    addToast,
  } = useApp();

  const isTenant = currentUser.role === 'tenant';
  const isOwner = currentUser.role === 'owner';
  const isAdmin = currentUser.role === 'company_admin';
  const isProvider = currentUser.role === 'maintenance_provider';
  const canBrowseVendors = isOwner || isAdmin || currentUser.role === 'property_agent';

  const [subTab, setSubTab] = useState<'orders' | 'vendors'>('orders');
  const [vendorViewMode, setVendorViewMode] = useState<'directory' | 'compare' | 'audit'>('directory');
  const [selectedWorkOrderId, setSelectedWorkOrderId] = useState<string | null>(null);
  const [profileVendorId, setProfileVendorId] = useState<string | null>(null);
  const [reviewVendorId, setReviewVendorId] = useState<string | null>(null);
  const [compareVendorIds, setCompareVendorIds] = useState<string[]>(['VND-001', 'VND-002']);

  // Vendor marketplace filters
  const [vendorSearch, setVendorSearch] = useState('');
  const [vendorCategoryFilter, setVendorCategoryFilter] = useState<string>('All');
  const [vendorAreaFilter, setVendorAreaFilter] = useState<string>('All');
  const [verifiedOnlyFilter, setVerifiedOnlyFilter] = useState<boolean>(false);

  const [showAddVendor, setShowAddVendor] = useState(false);
  const [vendorForm, setVendorForm] = useState({
    name: '',
    licenceNumber: '',
    licenceExpiry: '2027-12-31',
    insuranceExpiry: '2027-12-31',
    teamCapacity: '8',
    operatingHours: '08:00–18:00 (24/7 Emergency)',
    description: '',
    categoriesText: 'HVAC, Electrical',
    coverageAreasText: 'West Bay, Msheireb, DIFC',
    contactEmail: '',
    contactPhone: '+974 4400 8820',
    technicianName: '',
    technicianSpecialty: 'Senior MEP Specialist',
  });

  const [reviewForm, setReviewForm] = useState({
    workOrderId: '',
    rating: 5,
    timely: true,
    qualitySatisfactory: true,
    transparentPricing: true,
    comment: '',
    disputeFlag: false,
    disputeType: 'Quality Dispute' as NonNullable<VendorReviewDispute['disputeType']>,
    disputeReason: '',
  });
  const [resolutionDrafts, setResolutionDrafts] = useState<Record<string, string>>({});

  const [complaintForm, setComplaintForm] = useState({
    category: 'Plumbing' as MaintenanceWorkOrder['category'],
    priority: 'Medium' as MaintenanceWorkOrder['priority'],
    preferredAppointment: '2026-11-29 10:00–13:00',
    description: '',
  });
  const [disputeTexts, setDisputeTexts] = useState<Record<string, string>>({});
  const [afterNotesMap, setAfterNotesMap] = useState<Record<string, string>>({});
  const [scheduleInputs, setScheduleInputs] = useState<Record<string, string>>({});
  const [invoiceAmounts, setInvoiceAmounts] = useState<Record<string, string>>({});

  const permittedPropertyIds = useMemo(
    () => new Set(filterPropertiesByRole(properties, currentUser).map((p) => p.id)),
    [properties, currentUser]
  );

  // Enforce strict role isolation on work orders
  const visibleWorkOrders = useMemo(() => {
    if (isTenant) return workOrders.filter((w) => w.tenantId === currentUser.tenantId);
    if (isOwner) return workOrders.filter((w) => w.ownerId === currentUser.ownerId);
    if (isProvider) return workOrders.filter((w) => w.assignedVendorId === currentUser.vendorId);
    return workOrders.filter((w) => permittedPropertyIds.has(w.propertyId));
  }, [workOrders, currentUser, isTenant, isOwner, isProvider, permittedPropertyIds]);

  const detailWorkOrder = useMemo(
    () => visibleWorkOrders.find((w) => w.id === selectedWorkOrderId) ?? null,
    [visibleWorkOrders, selectedWorkOrderId]
  );

  // Live accountability snapshots computed directly from workOrders + verified reviews
  const vendorSnapshots = useMemo(() => {
    return vendors.map((v) => computeVendorAccountability(v, workOrders, vendorReviews));
  }, [vendors, workOrders, vendorReviews]);

  const allCoverageAreas = useMemo(() => {
    const set = new Set<string>();
    vendors.forEach((v) => v.coverageAreas.forEach((a) => set.add(a)));
    return Array.from(set).sort();
  }, [vendors]);

  const filteredVendorSnapshots = useMemo(() => {
    return vendorSnapshots.filter(({ vendor }) => {
      if (verifiedOnlyFilter && (!vendor.verified || !vendor.active)) return false;
      if (
        vendorCategoryFilter !== 'All' &&
        !vendor.categories.some((c) => c.toLowerCase() === vendorCategoryFilter.toLowerCase())
      ) {
        return false;
      }
      if (
        vendorAreaFilter !== 'All' &&
        !vendor.coverageAreas.some((a) => a.toLowerCase() === vendorAreaFilter.toLowerCase())
      ) {
        return false;
      }
      if (vendorSearch.trim()) {
        const q = vendorSearch.toLowerCase();
        return (
          vendor.name.toLowerCase().includes(q) ||
          vendor.licenceNumber.toLowerCase().includes(q) ||
          vendor.categories.some((c) => c.toLowerCase().includes(q)) ||
          vendor.coverageAreas.some((a) => a.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [vendorSnapshots, verifiedOnlyFilter, vendorCategoryFilter, vendorAreaFilter, vendorSearch]);

  const toggleCompareVendor = (vendorId: string) => {
    setCompareVendorIds((prev) => {
      if (prev.includes(vendorId)) return prev.filter((id) => id !== vendorId);
      if (prev.length >= 4) {
        addToast('info', 'Select up to 4 vendors for side-by-side comparison.');
        return prev;
      }
      return [...prev, vendorId];
    });
  };

  const profileSnapshot = useMemo(
    () => vendorSnapshots.find((s) => s.vendor.id === profileVendorId) ?? null,
    [vendorSnapshots, profileVendorId]
  );

  const reviewTargetVendor = useMemo(
    () => vendors.find((v) => v.id === reviewVendorId) ?? null,
    [vendors, reviewVendorId]
  );

  const eligibleCompletedWorkOrders = useMemo(() => {
    if (!reviewTargetVendor) return [];
    return workOrders.filter(
      (w) =>
        w.assignedVendorId === reviewTargetVendor.id &&
        (w.status === 'Closed' ||
          w.status === 'Pending Tenant Confirmation' ||
          w.status === 'Owner Closure Pending')
    );
  }, [workOrders, reviewTargetVendor]);

  const handleSubmitComplaint = (e: React.FormEvent) => {
    e.preventDefault();
    if (!complaintForm.description.trim()) {
      addToast('error', 'Please describe the maintenance issue.');
      return;
    }
    createMaintenanceComplaint({
      propertyId: 'QAT-PROP-001',
      unitId: 'UNIT-WB-1402',
      category: complaintForm.category,
      description: complaintForm.description,
      priority: complaintForm.priority,
      preferredAppointment: complaintForm.preferredAppointment,
    });
    setComplaintForm({ ...complaintForm, description: '' });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            {isProvider
              ? 'Assigned Maintenance Work Orders'
              : 'Maintenance Lifecycle & Vendor Accountability'}
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            {isTenant
              ? 'Submit complaints and confirm completion. Owners assign verified providers.'
              : isProvider
              ? 'Access limited to assigned jobs. Owners approve invoices and close complaints.'
              : 'Owner-controlled quotation comparison, verified vendor accountability SLA scorecards, technician dispatch & audit trail.'}
          </p>
        </div>

        {canBrowseVendors && (
          <div className="flex gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
            <button
              type="button"
              onClick={() => setSubTab('orders')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg ${
                subTab === 'orders' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
              }`}
            >
              Work Orders ({visibleWorkOrders.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('vendors')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg ${
                subTab === 'vendors' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
              }`}
            >
              Vendor Marketplace ({vendors.length})
            </button>
          </div>
        )}
      </div>

      {/* Tenant Complaint Creation Form */}
      {isTenant && (
        <form
          onSubmit={handleSubmitComplaint}
          className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4"
        >
          <h3 className="text-sm font-display font-bold text-[#17283F]">
            Submit New Maintenance Complaint
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Category</label>
              <select
                value={complaintForm.category}
                onChange={(e) =>
                  setComplaintForm({
                    ...complaintForm,
                    category: e.target.value as MaintenanceWorkOrder['category'],
                  })
                }
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              >
                {MAINTENANCE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Requested Priority</label>
              <select
                value={complaintForm.priority}
                onChange={(e) =>
                  setComplaintForm({
                    ...complaintForm,
                    priority: e.target.value as MaintenanceWorkOrder['priority'],
                  })
                }
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Urgent">Urgent</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Preferred Appointment</label>
              <input
                type="text"
                value={complaintForm.preferredAppointment}
                onChange={(e) =>
                  setComplaintForm({ ...complaintForm, preferredAppointment: e.target.value })
                }
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
              />
            </div>
          </div>
          <div className="text-xs">
            <label className="block font-medium text-[#17283F] mb-1">Issue Description</label>
            <textarea
              rows={2}
              value={complaintForm.description}
              onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
              placeholder="Describe the issue and location inside Unit WB-1402..."
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#68778B]">
              Owner/Agent confirms final priority & selects verified provider.
            </span>
            <button
              type="submit"
              className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
            >
              Submit Complaint
            </button>
          </div>
        </form>
      )}

      {/* Work Orders List */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          {visibleWorkOrders.map((wo) => {
            const prop = properties.find((p) => p.id === wo.propertyId);
            const woQuotes = quotes.filter((q) => q.workOrderId === wo.id);
            const stageIdx = getStageIndex(wo.status);

            return (
              <div
                key={wo.id}
                className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4 text-xs"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-mono-data text-[#68778B]">
                      {wo.id} · Complaint {wo.complaintId} · {wo.propertyId} (Unit {wo.unitNumber})
                    </div>
                    <h4 className="text-base font-display font-bold text-[#17283F] mt-0.5">
                      {wo.category} — {prop?.name}
                    </h4>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusText status={wo.priority} />
                    <span className="text-[11px] font-medium text-[#68778B]">
                      {wo.priorityConfirmedByOwner ? 'Priority Confirmed' : 'Priority Unconfirmed'}
                    </span>
                    <StatusText status={wo.status} />
                    <button
                      type="button"
                      onClick={() => setSelectedWorkOrderId(wo.id)}
                      className="px-3 py-1.5 font-semibold bg-[#F5F6F8] hover:bg-[#E5EAF0] text-[#142B49] rounded-lg inline-flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Work Order Details</span>
                    </button>
                  </div>
                </div>

                <p className="text-[#17283F] leading-relaxed">{wo.description}</p>

                {/* Lifecycle Strip */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {WORK_ORDER_STAGES.map((stage, i) => (
                    <div
                      key={stage}
                      className={`px-2 py-1.5 rounded-lg border text-[10px] font-semibold text-center ${
                        i <= stageIdx
                          ? 'bg-[#142B49]/10 border-[#142B49]/30 text-[#142B49]'
                          : 'bg-[#F5F6F8] border-[#E5EAF0] text-[#68778B]'
                      }`}
                    >
                      {stage}
                    </div>
                  ))}
                </div>

                {/* Full Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div>
                    <div className="text-[#68778B]">Tenant & Property</div>
                    <div className="font-semibold text-[#17283F] mt-0.5">{wo.tenantName}</div>
                    <div className="text-[11px] text-[#68778B]">
                      Unit {wo.unitNumber} · {wo.ownerId}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Timeline Dates</div>
                    <div className="font-semibold text-[#17283F] mt-0.5">
                      Created: {wo.createdAt}
                    </div>
                    <div className="text-[11px] text-[#68778B]">
                      {wo.startedAt ? `Started: ${wo.startedAt}` : 'Not started yet'}
                      {wo.completedAt ? ` · Done: ${wo.completedAt}` : ''}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Appointment & Dispatch</div>
                    <div className="font-semibold text-[#17283F] mt-0.5">
                      {wo.scheduledDate
                        ? `Scheduled: ${wo.scheduledDate}`
                        : `Preferred: ${wo.preferredAppointment}`}
                    </div>
                    <div className="text-[11px] text-[#68778B]">
                      Tenant Confirm:{' '}
                      {wo.tenantConfirmed === true
                        ? 'Confirmed'
                        : wo.tenantConfirmed === false
                        ? 'Disputed'
                        : 'Pending'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Assigned Provider & Technician</div>
                    <div className="font-semibold text-[#17283F] mt-0.5">
                      {wo.assignedVendorName ?? 'Pending Owner Selection'}
                    </div>
                    <div className="text-[11px] text-[#68778B]">
                      Technician: {wo.assignedTechnicianName ?? 'Unassigned'}
                    </div>
                  </div>
                </div>

                {/* External Blocker Note if logged */}
                {wo.externalBlockerReason && wo.externalBlockerReason !== 'None' && (
                  <div className="p-2.5 rounded-xl bg-[#3985C9]/10 border border-[#3985C9]/20 text-[11px] text-[#142B49] flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#3985C9] shrink-0" />
                    <span>
                      <strong>External Blocker Logged ({wo.externalBlockerHours ?? 0}h excluded from vendor SLA):</strong>{' '}
                      {wo.externalBlockerReason}
                    </span>
                  </div>
                )}

                {/* Dispute Alert Banner if Disputed */}
                {wo.disputeReason && (
                  <div className="p-3 rounded-xl bg-[#D94B4B]/10 border border-[#D94B4B]/30 text-[#D94B4B] flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                    <span>
                      <strong>Tenant Dispute Logged:</strong> {wo.disputeReason}
                    </span>
                  </div>
                )}

                {/* Before / After Notes & Evidence */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border border-[#E5EAF0]">
                    <div className="font-semibold text-[#17283F] mb-1">
                      Before Notes {wo.hasBeforeEvidence ? '· Photo Attached' : '· No Photo'}
                    </div>
                    <p className="text-[#68778B]">{wo.beforeNotes || 'None recorded'}</p>
                  </div>
                  <div className="p-3 rounded-xl border border-[#E5EAF0]">
                    <div className="font-semibold text-[#17283F] mb-1">
                      After Evidence {wo.hasAfterEvidence ? '· Photo Attached' : '· Pending'}
                    </div>
                    <p className="text-[#68778B]">{wo.afterNotes || 'Awaiting completion report'}</p>
                  </div>
                </div>

                {/* Owner Priority Confirmation + Quotation Comparison & Direct Assignment */}
                {(isOwner || isAdmin) && !wo.priorityConfirmedByOwner && (
                  <div className="p-3 rounded-xl bg-[#C5A46D]/10 border border-[#C5A46D]/30 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#17283F] font-medium">
                      Owner Priority Check: Requested priority is <strong>{wo.priority}</strong>.
                    </span>
                    {isOwner && (
                      <div className="flex flex-wrap gap-1.5">
                        {(['Low', 'Medium', 'High', 'Urgent'] as const).map((p) => (
                          <button
                            key={p}
                            type="button"
                            onClick={() => ownerConfirmWorkOrderPriority(wo.id, p)}
                            className={`px-2.5 py-1 rounded-lg font-semibold border ${
                              p === wo.priority
                                ? 'bg-[#142B49] text-white border-[#142B49]'
                                : 'bg-white text-[#17283F] border-[#E5EAF0]'
                            }`}
                          >
                            Confirm {p}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {(isOwner || isAdmin) && ['Owner Review', 'Awaiting Quotes'].includes(wo.status) && (
                  <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3">
                    <div className="font-semibold text-[#17283F]">
                      Owner Vendor Selection & Quotation Comparison (Owner retains final selection authority)
                    </div>
                    {woQuotes.length > 0 ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {woQuotes.map((q) => (
                          <div
                            key={q.id}
                            className="bg-white p-3.5 rounded-xl border border-[#E5EAF0] space-y-2"
                          >
                            <div className="flex items-center justify-between font-semibold">
                              <span>{q.vendorName}</span>
                              <span className="font-mono-data">{q.quoteNumber}</span>
                            </div>
                            <div className="text-[#68778B] tabular-nums">
                              Labour: {formatCurrency(q.labourCost, q.currency, language)} · Materials:{' '}
                              {formatCurrency(q.materialsCost, q.currency, language)} ·{' '}
                              {q.taxTreatmentNote}
                            </div>
                            <div className="flex items-center justify-between pt-1">
                              <span className="font-bold text-[#142B49] tabular-nums">
                                Total: {formatCurrency(q.total, q.currency, language)}
                              </span>
                              {isOwner && q.approvalStatus === 'Pending Owner Review' && (
                                <button
                                  type="button"
                                  onClick={() => approveQuoteAndAssignVendor(q.id)}
                                  className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg hover:bg-[#203B5C]"
                                >
                                  Approve & Assign
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        {vendors
                          .filter((v) => v.verified && v.active)
                          .map((v) => (
                            <button
                              key={v.id}
                              type="button"
                              onClick={() => assignVerifiedVendorDirect(wo.id, v.id)}
                              className="px-3 py-1.5 font-semibold bg-white border border-[#142B49] text-[#142B49] rounded-lg hover:bg-[#142B49] hover:text-white"
                            >
                              Assign {v.name}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Provider Actions */}
                {isProvider && wo.status !== 'Closed' && (
                  <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3">
                    <div className="font-semibold text-[#17283F]">
                      Technician Dispatch, Schedule, Evidence & Invoice
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {wo.status === 'Assigned' && (
                        <>
                          <input
                            type="text"
                            value={scheduleInputs[wo.id] ?? wo.preferredAppointment}
                            onChange={(e) =>
                              setScheduleInputs({ ...scheduleInputs, [wo.id]: e.target.value })
                            }
                            placeholder="Scheduled date & time..."
                            className="px-3 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateWorkOrderByProvider(wo.id, {
                                status: 'Scheduled',
                                scheduledDate: scheduleInputs[wo.id] ?? wo.preferredAppointment,
                              })
                            }
                            className="px-3 py-1.5 font-semibold bg-[#C5A46D] text-[#142B49] rounded-lg inline-flex items-center gap-1"
                          >
                            <CalendarClock className="w-3.5 h-3.5" />
                            <span>Confirm Schedule</span>
                          </button>
                        </>
                      )}

                      {(wo.status === 'Assigned' || wo.status === 'Scheduled') && (
                        <button
                          type="button"
                          onClick={() =>
                            updateWorkOrderByProvider(wo.id, {
                              status: 'In Progress',
                              startedAt: new Date().toISOString().slice(0, 10),
                            })
                          }
                          className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                        >
                          Start Work
                        </button>
                      )}

                      {(wo.status === 'In Progress' || wo.status === 'Disputed') && (
                        <>
                          <input
                            type="text"
                            placeholder="Enter completion work notes..."
                            value={afterNotesMap[wo.id] ?? ''}
                            onChange={(e) =>
                              setAfterNotesMap({ ...afterNotesMap, [wo.id]: e.target.value })
                            }
                            className="flex-1 min-w-[200px] px-3 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateWorkOrderByProvider(wo.id, {
                                afterNotes:
                                  afterNotesMap[wo.id] ||
                                  'Completed repair and verified system pressure/operation.',
                                hasAfterEvidence: true,
                                completedAt: new Date().toISOString().slice(0, 10),
                                status: 'Pending Tenant Confirmation',
                              })
                            }
                            className="px-3 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg"
                          >
                            Upload After Evidence & Submit for Tenant Confirmation
                          </button>
                        </>
                      )}

                      {!wo.invoice && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5EAF0] w-full">
                          <input
                            type="number"
                            min={50}
                            value={invoiceAmounts[wo.id] ?? '450'}
                            onChange={(e) =>
                              setInvoiceAmounts({ ...invoiceAmounts, [wo.id]: e.target.value })
                            }
                            className="w-32 px-3 py-1.5 bg-white border border-[#E5EAF0] rounded-lg tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const amt = Number(invoiceAmounts[wo.id] ?? '450');
                              if (amt > 0) submitWorkOrderInvoice(wo.id, amt);
                            }}
                            className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                          >
                            Submit Vendor Invoice
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Tenant Confirmation or Dispute */}
                {isTenant && wo.status === 'Pending Tenant Confirmation' && (
                  <div className="p-4 rounded-xl bg-[#21966A]/[0.05] border border-[#21966A]/30 space-y-2">
                    <div className="font-semibold text-[#17283F]">
                      Work Marked Completed — Tenant Review
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => tenantConfirmOrDisputeWork(wo.id, true)}
                        className="px-3.5 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirm Completion
                      </button>
                      <input
                        type="text"
                        placeholder="If incomplete, enter dispute reason..."
                        value={disputeTexts[wo.id] ?? ''}
                        onChange={(e) =>
                          setDisputeTexts({ ...disputeTexts, [wo.id]: e.target.value })
                        }
                        className="px-3 py-1.5 bg-white border border-[#E5EAF0] rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          tenantConfirmOrDisputeWork(
                            wo.id,
                            false,
                            disputeTexts[wo.id] || 'Issue persists'
                          )
                        }
                        className="px-3.5 py-1.5 font-semibold bg-[#D94B4B] text-white rounded-lg"
                      >
                        Dispute Incomplete Work
                      </button>
                    </div>
                  </div>
                )}

                {/* Role-Scoped AI Maintenance Triage & Technical Guidance */}
                <AITicketAssessmentPanel workOrder={wo} compact />

                {/* Detailed Invoice & Owner Final Closure */}
                {wo.invoice && (
                  <div className="p-4 rounded-xl border border-[#E5EAF0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="font-semibold text-[#17283F] flex flex-wrap items-center gap-2">
                        <FileCheck2 className="w-4 h-4 text-[#C5A46D]" />
                        <span>Invoice {wo.invoice.invoiceNumber}</span>
                        <StatusText status={wo.invoice.status} />
                      </div>
                      <div className="text-[#68778B] tabular-nums">
                        Base: {formatCurrency(wo.invoice.amount, wo.invoice.currency, language)} ·
                        Tax: {formatCurrency(wo.invoice.taxAmount, wo.invoice.currency, language)} ·
                        Total:{' '}
                        <strong className="text-[#17283F]">
                          {formatCurrency(wo.invoice.total, wo.invoice.currency, language)}
                        </strong>
                      </div>
                      <div className="text-[11px] text-[#68778B]">
                        {wo.invoice.taxTreatment} · Issued {wo.invoice.issueDate} · Due{' '}
                        {wo.invoice.dueDate}
                        {wo.invoice.receiptRef ? ` · Receipt: ${wo.invoice.receiptRef}` : ''}
                      </div>
                    </div>
                    {isOwner && (
                      <div className="flex flex-wrap gap-2">
                        {wo.invoice.status === 'Submitted' && (
                          <button
                            type="button"
                            onClick={() => ownerApproveInvoice(wo.id)}
                            className="px-3 py-1.5 font-semibold bg-[#142B49] text-white rounded-lg"
                          >
                            Approve Invoice
                          </button>
                        )}
                        {wo.status !== 'Closed' && (
                          <button
                            type="button"
                            onClick={() => ownerCloseOrReopenWork(wo.id, true)}
                            className="px-3 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg"
                          >
                            Close Complaint
                          </button>
                        )}
                        {wo.status === 'Closed' && (
                          <button
                            type="button"
                            onClick={() => ownerCloseOrReopenWork(wo.id, false)}
                            className="px-3 py-1.5 font-semibold border border-[#E5EAF0] text-[#17283F] rounded-lg"
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* USP 3: VENDOR MARKETPLACE WITH PERFORMANCE ACCOUNTABILITY (Hidden from Tenants) */}
      {subTab === 'vendors' && canBrowseVendors && (
        <div className="space-y-4">
          {/* Governance Banner & Top Controls */}
          <div className="p-4 rounded-2xl bg-white border border-[#E5EAF0] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5">
              <div className="font-semibold text-[#17283F]">
                Verified Vendor Marketplace & Work-Order SLA Accountability
              </div>
              <p className="text-[#68778B]">
                Only verified active vendors may be assigned. Performance scores derive strictly from completed linked work orders (external Owner/Tenant delays excluded). Owners retain 100% vendor selection authority.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex gap-1 p-1 bg-[#F5F6F8] rounded-xl">
                {(
                  [
                    ['directory', `Directory (${filteredVendorSnapshots.length})`],
                    ['compare', `Side-by-Side (${compareVendorIds.length})`],
                    ['audit', `Reviews & Disputes (${vendorReviews.length})`],
                  ] as const
                ).map(([m, label]) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setVendorViewMode(m)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg whitespace-nowrap ${
                      vendorViewMode === m ? 'bg-white text-[#142B49] shadow-sm' : 'text-[#68778B]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setShowAddVendor((prev) => !prev)}
                  className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showAddVendor ? 'Close Form' : 'Add Verified Vendor'}</span>
                </button>
              )}
            </div>
          </div>

          {/* 12-Category, Region, Verification & Search Filters */}
          <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#68778B] absolute top-3 start-3" />
                <input
                  type="text"
                  value={vendorSearch}
                  onChange={(e) => setVendorSearch(e.target.value)}
                  placeholder="Search vendor name, CR, zone..."
                  className="w-full ps-9 pe-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl"
                />
              </div>

              <select
                value={vendorCategoryFilter}
                onChange={(e) => setVendorCategoryFilter(e.target.value)}
                aria-label="Filter vendor by trade category"
                className="px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl text-[#17283F]"
              >
                <option value="All">All 12 Maintenance Categories</option>
                {MAINTENANCE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={vendorAreaFilter}
                onChange={(e) => setVendorAreaFilter(e.target.value)}
                aria-label="Filter vendor by coverage area"
                className="px-3 py-2 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl text-[#17283F]"
              >
                <option value="All">All Coverage Zones</option>
                {allCoverageAreas.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setVerifiedOnlyFilter((v) => !v)}
                className={`px-3 py-2 rounded-xl border font-semibold transition-colors ${
                  verifiedOnlyFilter
                    ? 'bg-[#21966A] text-white border-[#21966A]'
                    : 'bg-[#F5F6F8] text-[#17283F] border-[#E5EAF0]'
                }`}
              >
                {verifiedOnlyFilter ? 'Showing Verified Active Only' : 'Show Verified Active Only'}
              </button>
            </div>
          </div>

          {isAdmin && showAddVendor && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!vendorForm.name.trim() || !vendorForm.contactEmail.trim()) {
                  addToast('error', 'Vendor name and contact email are required.');
                  return;
                }
                addVerifiedVendor({
                  name: vendorForm.name,
                  licenceNumber: vendorForm.licenceNumber,
                  licenceExpiry: vendorForm.licenceExpiry,
                  insuranceExpiry: vendorForm.insuranceExpiry,
                  teamCapacity: Number(vendorForm.teamCapacity) || 8,
                  operatingHours: vendorForm.operatingHours,
                  description: vendorForm.description,
                  categories: vendorForm.categoriesText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  coverageAreas: vendorForm.coverageAreasText
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                  contactEmail: vendorForm.contactEmail,
                  contactPhone: vendorForm.contactPhone,
                  technicianName: vendorForm.technicianName,
                  technicianSpecialty: vendorForm.technicianSpecialty,
                });
                setVendorForm({
                  name: '',
                  licenceNumber: '',
                  licenceExpiry: '2027-12-31',
                  insuranceExpiry: '2027-12-31',
                  teamCapacity: '8',
                  operatingHours: '08:00–18:00 (24/7 Emergency)',
                  description: '',
                  categoriesText: 'HVAC, Electrical',
                  coverageAreasText: 'West Bay, Msheireb, DIFC',
                  contactEmail: '',
                  contactPhone: '+974 4400 8820',
                  technicianName: '',
                  technicianSpecialty: 'Senior MEP Specialist',
                });
                setShowAddVendor(false);
              }}
              className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-display font-bold text-[#17283F]">
                  Onboard & Verify Commercial / Facility Vendor
                </h3>
                <span className="text-[11px] font-semibold text-[#21966A]">
                  Auto-verified upon admin submission
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">
                    Vendor Company Name *
                  </label>
                  <input
                    type="text"
                    value={vendorForm.name}
                    onChange={(e) => setVendorForm({ ...vendorForm, name: e.target.value })}
                    placeholder="e.g. Lusail Precision HVAC LLC"
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">
                    Trade Licence / CR No. *
                  </label>
                  <input
                    type="text"
                    value={vendorForm.licenceNumber}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, licenceNumber: e.target.value })
                    }
                    placeholder="e.g. CR-90124-QAT"
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl font-mono-data"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">
                    Service Trades (comma separated)
                  </label>
                  <input
                    type="text"
                    value={vendorForm.categoriesText}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, categoriesText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Coverage Zones</label>
                  <input
                    type="text"
                    value={vendorForm.coverageAreasText}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, coverageAreasText: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Dispatch Email *</label>
                  <input
                    type="email"
                    value={vendorForm.contactEmail}
                    onChange={(e) => setVendorForm({ ...vendorForm, contactEmail: e.target.value })}
                    placeholder="dispatch@vendor.example"
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={vendorForm.contactPhone}
                    onChange={(e) => setVendorForm({ ...vendorForm, contactPhone: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl font-mono-data"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">
                    Lead Technician Name
                  </label>
                  <input
                    type="text"
                    value={vendorForm.technicianName}
                    onChange={(e) =>
                      setVendorForm({ ...vendorForm, technicianName: e.target.value })
                    }
                    placeholder="e.g. Tariq Haddad"
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">
                    Licence / Insurance Expiry & Capacity
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="date"
                      value={vendorForm.licenceExpiry}
                      onChange={(e) =>
                        setVendorForm({ ...vendorForm, licenceExpiry: e.target.value })
                      }
                      className="flex-1 px-2 py-2 border border-[#E5EAF0] rounded-xl"
                    />
                    <input
                      type="number"
                      min={1}
                      value={vendorForm.teamCapacity}
                      onChange={(e) =>
                        setVendorForm({ ...vendorForm, teamCapacity: e.target.value })
                      }
                      title="Technician capacity"
                      className="w-16 px-2 py-2 border border-[#E5EAF0] rounded-xl"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddVendor(false)}
                  className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#68778B] rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 font-semibold bg-[#21966A] text-white rounded-xl hover:bg-[#1a7c58] inline-flex items-center gap-1.5"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Save & Verify Vendor</span>
                </button>
              </div>
            </form>
          )}

          {/* VENDOR DIRECTORY VIEW */}
          {vendorViewMode === 'directory' && (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredVendorSnapshots.map((snap) => {
                const v = snap.vendor;
                const isSelectedCompare = compareVendorIds.includes(v.id);
                return (
                  <div
                    key={v.id}
                    className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-bold text-[#17283F]">{v.name}</h4>
                          <div className="font-mono-data text-[11px] text-[#68778B]">
                            {v.licenceNumber} · Exp {v.licenceExpiry}
                          </div>
                        </div>
                        <StatusText status={v.verified ? 'Verified' : 'Unverified'} />
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {v.categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2 py-0.5 rounded bg-[#F5F6F8] border border-[#E5EAF0] text-[10px] font-semibold text-[#142B49]"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>

                      <div className="text-[#68778B]">
                        Coverage: <strong className="text-[#17283F]">{v.coverageAreas.join(', ')}</strong>
                      </div>
                      <div className="text-[#68778B] flex flex-wrap gap-3">
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#142B49]" /> Capacity: {v.teamCapacity} techs
                        </span>
                        <span>Insurance: {v.insuranceStatus} ({v.insuranceExpiry})</span>
                      </div>

                      {/* Real Work-Order Accountability Scorecard */}
                      <div className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-2 tabular-nums">
                        <div className="flex items-center justify-between text-[10px] text-[#68778B]">
                          <span className="font-semibold text-[#17283F]">
                            Work-Order SLA Accountability
                          </span>
                          <span>{snap.completedJobs}/{snap.totalAssignedJobs} jobs</span>
                        </div>
                        {snap.hasSufficientJobHistory ? (
                          <div className="grid grid-cols-4 gap-2 text-center">
                            <div>
                              <div className="text-[10px] text-[#68778B]">Net Resp</div>
                              <div className="font-bold text-[#17283F]">
                                {snap.avgResponseHoursNet !== null
                                  ? `${snap.avgResponseHoursNet}h`
                                  : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#68778B]">On-Time SLA</div>
                              <div className="font-bold text-[#21966A]">
                                {snap.onTimeSlaRatePercent !== null
                                  ? `${snap.onTimeSlaRatePercent}%`
                                  : '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#68778B]">Reopened</div>
                              <div className="font-bold text-[#17283F]">
                                {snap.reopenedRatePercent !== null
                                  ? `${snap.reopenedRatePercent}%`
                                  : '0%'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-[#68778B]">Rating</div>
                              <div className="font-bold text-[#17283F] inline-flex items-center gap-0.5 justify-center">
                                <Star className="w-3 h-3 text-[#C5A46D] fill-[#C5A46D]" />
                                {snap.verifiedReviewAverage ?? v.verifiedRating}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-[#68778B]">
                            Insufficient Linked Job History (0 work orders completed)
                          </div>
                        )}
                        {snap.externalExcludedHoursTotal > 0 && (
                          <div className="text-[10px] text-[#3985C9]">
                            Includes {snap.externalExcludedHoursTotal}h external delay exclusion
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#E5EAF0]">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setProfileVendorId(v.id)}
                          className="flex-1 py-1.5 px-2.5 font-semibold bg-[#142B49] text-white rounded-lg hover:bg-[#203B5C] inline-flex items-center justify-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Profile & SLA</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompareVendor(v.id)}
                          className={`py-1.5 px-2.5 font-semibold rounded-lg border inline-flex items-center gap-1 ${
                            isSelectedCompare
                              ? 'bg-[#C5A46D] text-[#142B49] border-[#C5A46D]'
                              : 'bg-white text-[#142B49] border-[#E5EAF0]'
                          }`}
                        >
                          <GitCompareArrows className="w-3.5 h-3.5" />
                          <span>{isSelectedCompare ? 'Comparing' : 'Compare'}</span>
                        </button>
                        {(isOwner || isAdmin) && (
                          <button
                            type="button"
                            onClick={() => {
                              setReviewVendorId(v.id);
                              setReviewForm((prev) => ({
                                ...prev,
                                workOrderId: '',
                                comment: '',
                                disputeFlag: false,
                                disputeReason: '',
                              }));
                            }}
                            className="py-1.5 px-2.5 font-semibold bg-[#F5F6F8] border border-[#E5EAF0] text-[#17283F] rounded-lg hover:border-[#142B49]"
                          >
                            Review
                          </button>
                        )}
                      </div>

                      {!v.verified && (
                        <div className="space-y-1.5 pt-1">
                          <div className="p-2 rounded-lg bg-[#D94B4B]/10 text-[#D94B4B] flex items-center gap-1.5 text-[11px]">
                            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                            <span>Assignment blocked until verification completes</span>
                          </div>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => verifyExistingVendor(v.id)}
                              className="w-full py-2 font-semibold bg-[#21966A] text-white rounded-xl hover:bg-[#1a7c58] inline-flex items-center justify-center gap-1.5"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Verify & Activate Vendor</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* SIDE-BY-SIDE VENDOR COMPARISON MATRIX */}
          {vendorViewMode === 'compare' && (
            <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-display font-bold text-[#17283F]">
                    Side-by-Side Vendor Accountability Comparison
                  </h3>
                  <p className="text-xs text-[#68778B]">
                    Compare verified credentials, SLA metrics & disputes objectively. Owner always makes final selection.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {vendors.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => toggleCompareVendor(v.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        compareVendorIds.includes(v.id)
                          ? 'bg-[#142B49] text-white border-[#142B49]'
                          : 'bg-[#F5F6F8] text-[#68778B] border-[#E5EAF0]'
                      }`}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
              </div>

              {compareVendorIds.length < 2 ? (
                <EmptyState
                  title="Select at Least 2 Vendors"
                  description="Choose 2 to 4 vendors above to compare live SLA metrics and verification standing side by side."
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-start">
                    <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                      <tr>
                        <th className="py-2.5 px-4 text-start font-medium">Accountability Metric</th>
                        {compareVendorIds.map((vid) => {
                          const snap = vendorSnapshots.find((s) => s.vendor.id === vid);
                          return (
                            <th key={vid} className="py-2.5 px-4 text-start font-bold text-[#142B49]">
                              {snap?.vendor.name ?? vid}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5EAF0] tabular-nums">
                      {[
                        {
                          label: 'Verification Status',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s?.vendor.verified ? 'Verified Active' : 'Unverified (Blocked)';
                          },
                        },
                        {
                          label: 'Licence & Insurance Expiry',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s ? `${s.vendor.licenceExpiry} / ${s.vendor.insuranceExpiry}` : '—';
                          },
                        },
                        {
                          label: 'Trade Categories',
                          render: (vid: string) =>
                            vendorSnapshots.find((x) => x.vendor.id === vid)?.vendor.categories.join(', ') ??
                            '—',
                        },
                        {
                          label: 'Completed / Total Jobs',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s ? `${s.completedJobs} / ${s.totalAssignedJobs}` : '—';
                          },
                        },
                        {
                          label: 'Net Avg Response (excl. blockers)',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s?.avgResponseHoursNet !== null && s?.avgResponseHoursNet !== undefined
                              ? `${s.avgResponseHoursNet} hrs`
                              : 'Insufficient History';
                          },
                        },
                        {
                          label: 'Net Avg Resolution (excl. blockers)',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s?.avgCompletionHoursNet !== null && s?.avgCompletionHoursNet !== undefined
                              ? `${s.avgCompletionHoursNet} hrs`
                              : 'Insufficient History';
                          },
                        },
                        {
                          label: 'On-Time SLA Compliance %',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s?.onTimeSlaRatePercent !== null && s?.onTimeSlaRatePercent !== undefined
                              ? `${s.onTimeSlaRatePercent}%`
                              : 'Insufficient History';
                          },
                        },
                        {
                          label: 'Reopened Job Rate %',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s?.reopenedRatePercent !== null && s?.reopenedRatePercent !== undefined
                              ? `${s.reopenedRatePercent}%`
                              : '—';
                          },
                        },
                        {
                          label: 'Verified Review Rating / Disputes',
                          render: (vid: string) => {
                            const s = vendorSnapshots.find((x) => x.vendor.id === vid);
                            return s
                              ? `${s.verifiedReviewAverage ?? 'No reviews'} ★ (${s.verifiedDisputeCount} disputes)`
                              : '—';
                          },
                        },
                      ].map((row) => (
                        <tr key={row.label} className="hover:bg-[#F5F6F8]/60">
                          <td className="py-2.5 px-4 font-semibold text-[#17283F]">{row.label}</td>
                          {compareVendorIds.map((vid) => (
                            <td key={vid} className="py-2.5 px-4 text-[#17283F]">
                              {row.render(vid)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* VERIFIED WORK-ORDER REVIEWS & DISPUTES AUDIT TRAIL */}
          {vendorViewMode === 'audit' && (
            <div className="space-y-3">
              {vendorReviews.length === 0 ? (
                <EmptyState
                  title="No Verified Work-Order Reviews Yet"
                  description="Reviews and disputes can only be submitted against completed or closed work orders."
                />
              ) : (
                vendorReviews.map((rev) => {
                  const vendor = vendors.find((v) => v.id === rev.vendorId);
                  return (
                    <div
                      key={rev.id}
                      className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <div className="font-mono-data text-[#68778B]">
                            {rev.id} · Work Order {rev.workOrderId} · {rev.propertyId} · {rev.date}
                          </div>
                          <div className="text-sm font-display font-bold text-[#17283F] mt-0.5 flex items-center gap-2">
                            <span>{vendor?.name ?? rev.vendorId}</span>
                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[#142B49]">
                              <Star className="w-3.5 h-3.5 text-[#C5A46D] fill-[#C5A46D]" />
                              {rev.rating}/5
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {rev.disputeFlag ? (
                            <span
                              className={`px-2.5 py-1 rounded-lg font-semibold ${
                                rev.resolved
                                  ? 'bg-[#21966A]/10 text-[#21966A]'
                                  : 'bg-[#D94B4B]/10 text-[#D94B4B]'
                              }`}
                            >
                              {rev.disputeType} · {rev.resolved ? 'Resolved' : 'Open Dispute'}
                            </span>
                          ) : (
                            <StatusText status="Verified & Published" />
                          )}
                        </div>
                      </div>

                      <p className="text-[#17283F]">{rev.comment}</p>
                      <div className="flex flex-wrap gap-3 text-[11px] text-[#68778B]">
                        <span>By: <strong>{rev.reviewerName}</strong> ({rev.reviewerRole})</span>
                        <span>Timely: <strong>{rev.timely ? 'Yes' : 'No'}</strong></span>
                        <span>Quality: <strong>{rev.qualitySatisfactory ? 'Satisfactory' : 'Deficient'}</strong></span>
                        <span>Pricing: <strong>{rev.transparentPricing ? 'Transparent' : 'Disputed'}</strong></span>
                      </div>

                      {rev.disputeReason && (
                        <div className="p-3 rounded-xl bg-[#D94B4B]/5 border border-[#D94B4B]/20 text-[#D94B4B]">
                          <strong>Dispute Reason:</strong> {rev.disputeReason}
                        </div>
                      )}
                      {rev.resolutionNote && (
                        <div className="p-3 rounded-xl bg-[#21966A]/5 border border-[#21966A]/20 text-[#21966A]">
                          <strong>Resolution Audit Note:</strong> {rev.resolutionNote}
                        </div>
                      )}

                      {rev.disputeFlag && !rev.resolved && (isOwner || isAdmin) && (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E5EAF0]">
                          <input
                            type="text"
                            value={resolutionDrafts[rev.id] ?? ''}
                            onChange={(e) =>
                              setResolutionDrafts({ ...resolutionDrafts, [rev.id]: e.target.value })
                            }
                            placeholder="Enter dispute resolution & sign-off note..."
                            className="flex-1 min-w-[200px] px-3 py-1.5 bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              resolveVendorDispute(
                                rev.id,
                                resolutionDrafts[rev.id] ||
                                  'Rectification verified and closed with Owner sign-off.'
                              )
                            }
                            className="px-3.5 py-1.5 font-semibold bg-[#21966A] text-white rounded-lg"
                          >
                            Resolve Dispute
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>
      )}

      {/* VENDOR PROFILE & ACCOUNTABILITY MODAL */}
      <Modal
        open={Boolean(profileSnapshot)}
        onClose={() => setProfileVendorId(null)}
        title={profileSnapshot ? `${profileSnapshot.vendor.name} — Vendor Profile` : ''}
        subtitle={
          profileSnapshot
            ? `Licence ${profileSnapshot.vendor.licenceNumber} · ${profileSnapshot.reportingPeriod}`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {profileSnapshot && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAF0]">
              <div className="text-[#68778B] max-w-xl">{profileSnapshot.vendor.description}</div>
              <StatusText status={profileSnapshot.vendor.verified ? 'Verified' : 'Unverified'} />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[#F5F6F8]">
              <div>
                <div className="text-[#68778B]">Licence Expiry</div>
                <div className="font-bold text-[#17283F]">{profileSnapshot.vendor.licenceExpiry}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Insurance Expiry</div>
                <div className="font-bold text-[#17283F]">{profileSnapshot.vendor.insuranceExpiry}</div>
              </div>
              <div>
                <div className="text-[#68778B]">Team Capacity</div>
                <div className="font-bold text-[#17283F]">
                  {profileSnapshot.vendor.teamCapacity} Technicians
                </div>
              </div>
              <div>
                <div className="text-[#68778B]">Operating Hours</div>
                <div className="font-bold text-[#17283F]">{profileSnapshot.vendor.operatingHours}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
              <div className="p-3 rounded-xl border border-[#E5EAF0]">
                <div className="text-[#68778B]">Jobs Completed</div>
                <div className="text-base font-bold text-[#142B49] mt-0.5">
                  {profileSnapshot.completedJobs}/{profileSnapshot.totalAssignedJobs}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#E5EAF0]">
                <div className="text-[#68778B]">Net Response Hrs</div>
                <div className="text-base font-bold text-[#142B49] mt-0.5">
                  {profileSnapshot.avgResponseHoursNet !== null
                    ? `${profileSnapshot.avgResponseHoursNet}h`
                    : 'N/A'}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#E5EAF0]">
                <div className="text-[#68778B]">Net Resolution Hrs</div>
                <div className="text-base font-bold text-[#142B49] mt-0.5">
                  {profileSnapshot.avgCompletionHoursNet !== null
                    ? `${profileSnapshot.avgCompletionHoursNet}h`
                    : 'N/A'}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#E5EAF0]">
                <div className="text-[#68778B]">On-Time SLA</div>
                <div className="text-base font-bold text-[#21966A] mt-0.5">
                  {profileSnapshot.onTimeSlaRatePercent !== null
                    ? `${profileSnapshot.onTimeSlaRatePercent}%`
                    : 'N/A'}
                </div>
              </div>
              <div className="p-3 rounded-xl border border-[#E5EAF0]">
                <div className="text-[#68778B]">Verified Rating</div>
                <div className="text-base font-bold text-[#17283F] mt-0.5">
                  {profileSnapshot.verifiedReviewAverage ?? '—'} ★
                </div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#3985C9]/5 border border-[#3985C9]/20 text-[11px] text-[#142B49]">
              Accountability Fairness Rule: {profileSnapshot.externalExcludedHoursTotal}h of documented Owner approval, Tenant access, or supplier backorder delays were excluded from this vendor&apos;s SLA calculation.
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[#17283F]">Assigned Technician Roster</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {profileSnapshot.vendor.technicians.map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] flex items-center justify-between"
                  >
                    <span className="font-semibold text-[#17283F]">{t.name}</span>
                    <span className="text-[#68778B]">{t.specialty}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-[#17283F]">
                Verified Work-Order Reviews & Disputes ({profileSnapshot.verifiedReviewCount})
              </div>
              {vendorReviews
                .filter((r) => r.vendorId === profileSnapshot.vendor.id)
                .map((r) => (
                  <div key={r.id} className="p-3 rounded-xl border border-[#E5EAF0] space-y-1">
                    <div className="flex items-center justify-between font-semibold">
                      <span>
                        {r.workOrderId} · {r.reviewerName} ({r.rating}/5 ★)
                      </span>
                      <span className="font-mono-data text-[#68778B]">{r.date}</span>
                    </div>
                    <p className="text-[#68778B]">{r.comment}</p>
                    {r.disputeFlag && (
                      <div className="text-[#D94B4B] font-semibold">
                        {r.disputeType}: {r.disputeReason} ({r.resolved ? 'Resolved' : 'Open'})
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}
      </Modal>

      {/* LOG VERIFIED WORK-ORDER REVIEW OR DISPUTE MODAL */}
      <Modal
        open={Boolean(reviewTargetVendor)}
        onClose={() => setReviewVendorId(null)}
        title={reviewTargetVendor ? `Verified Review / Dispute — ${reviewTargetVendor.name}` : ''}
        subtitle="Reviews are strictly permitted only against completed/closed linked work orders"
        maxWidthClass="max-w-lg"
      >
        {reviewTargetVendor && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const woId = reviewForm.workOrderId || eligibleCompletedWorkOrders[0]?.id;
              const wo = workOrders.find((w) => w.id === woId);
              if (!wo) {
                addToast(
                  'error',
                  'No completed work orders exist for this vendor yet. Only completed work orders can be reviewed.'
                );
                return;
              }
              submitVendorReviewOrDispute({
                workOrderId: wo.id,
                vendorId: reviewTargetVendor.id,
                propertyId: wo.propertyId,
                reviewerRole: currentUser.role,
                reviewerName: currentUser.name,
                rating: reviewForm.rating,
                timely: reviewForm.timely,
                qualitySatisfactory: reviewForm.qualitySatisfactory,
                transparentPricing: reviewForm.transparentPricing,
                comment: reviewForm.comment.trim() || 'Completed inspection and verified work order quality.',
                disputeFlag: reviewForm.disputeFlag,
                disputeType: reviewForm.disputeFlag ? reviewForm.disputeType : undefined,
                disputeReason: reviewForm.disputeFlag ? reviewForm.disputeReason : undefined,
              });
              setReviewVendorId(null);
            }}
            className="space-y-4 text-xs"
          >
            {eligibleCompletedWorkOrders.length === 0 ? (
              <div className="p-4 rounded-xl bg-[#D94B4B]/10 border border-[#D94B4B]/30 text-[#D94B4B]">
                This vendor has 0 completed work orders in the ledger. Unverified or speculative reviews are blocked by governance rules.
              </div>
            ) : (
              <>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">
                    Verified Completed Work Order *
                  </label>
                  <select
                    value={reviewForm.workOrderId || eligibleCompletedWorkOrders[0]?.id}
                    onChange={(e) => setReviewForm({ ...reviewForm, workOrderId: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                  >
                    {eligibleCompletedWorkOrders.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.id} · {w.category} · {w.propertyId} ({w.status})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-medium text-[#17283F] mb-1">Overall Rating</label>
                    <select
                      value={reviewForm.rating}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, rating: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                    >
                      {[5, 4, 3, 2, 1].map((n) => (
                        <option key={n} value={n}>
                          {n} / 5 Stars
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-col justify-end gap-1.5">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={reviewForm.timely}
                        onChange={(e) => setReviewForm({ ...reviewForm, timely: e.target.checked })}
                      />
                      <span>Timely Response & Completion</span>
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={reviewForm.qualitySatisfactory}
                        onChange={(e) =>
                          setReviewForm({ ...reviewForm, qualitySatisfactory: e.target.checked })
                        }
                      />
                      <span>Workmanship Satisfactory</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Review Notes</label>
                  <textarea
                    rows={2}
                    value={reviewForm.comment}
                    onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                    placeholder="Document workmanship, site cleanliness & invoice accuracy..."
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>

                <div className="p-3 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-2">
                  <label className="inline-flex items-center gap-2 font-semibold text-[#D94B4B]">
                    <input
                      type="checkbox"
                      checked={reviewForm.disputeFlag}
                      onChange={(e) =>
                        setReviewForm({ ...reviewForm, disputeFlag: e.target.checked })
                      }
                    />
                    <MessageSquareWarning className="w-4 h-4" />
                    <span>Flag Formal Accountability Dispute</span>
                  </label>
                  {reviewForm.disputeFlag && (
                    <div className="space-y-2 pt-1">
                      <select
                        value={reviewForm.disputeType}
                        onChange={(e) =>
                          setReviewForm({
                            ...reviewForm,
                            disputeType: e.target.value as NonNullable<
                              VendorReviewDispute['disputeType']
                            >,
                          })
                        }
                        className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                      >
                        <option value="Quality Dispute">Quality Dispute</option>
                        <option value="Invoice Dispute">Invoice Dispute</option>
                        <option value="Delay Dispute">Delay Dispute</option>
                      </select>
                      <input
                        type="text"
                        value={reviewForm.disputeReason}
                        onChange={(e) =>
                          setReviewForm({ ...reviewForm, disputeReason: e.target.value })
                        }
                        placeholder="Specify dispute details for vendor audit log..."
                        className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                      />
                    </div>
                  )}
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-[#E5EAF0]">
                  <button
                    type="button"
                    onClick={() => setReviewVendorId(null)}
                    className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#68778B] rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
                  >
                    Submit Verified Record
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </Modal>

      {/* Full Work Order Details Modal (Preserved) */}
      <Modal
        open={Boolean(detailWorkOrder)}
        onClose={() => setSelectedWorkOrderId(null)}
        title={detailWorkOrder ? `Work Order Details — ${detailWorkOrder.id}` : ''}
        subtitle={
          detailWorkOrder
            ? `Complaint ${detailWorkOrder.complaintId} · ${detailWorkOrder.propertyId} (Unit ${detailWorkOrder.unitNumber})`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {detailWorkOrder &&
          (() => {
            const prop = properties.find((p) => p.id === detailWorkOrder.propertyId);
            const assignedVendor = vendors.find((v) => v.id === detailWorkOrder.assignedVendorId);
            return (
              <div className="space-y-5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5EAF0]">
                  <div className="flex items-center gap-2 font-display font-bold text-sm text-[#17283F]">
                    <Wrench className="w-4 h-4 text-[#C5A46D]" />
                    <span>
                      {detailWorkOrder.category} — {prop?.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusText status={detailWorkOrder.priority} />
                    <StatusText status={detailWorkOrder.status} />
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F5F6F8] space-y-1.5">
                  <div className="font-semibold text-[#17283F]">Reported Issue Description</div>
                  <p className="text-[#68778B] leading-relaxed">{detailWorkOrder.description}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-[#E5EAF0] space-y-2">
                    <div className="font-semibold text-[#17283F]">Parties & Verification</div>
                    <div>
                      Tenant: <strong>{detailWorkOrder.tenantName}</strong> (
                      {detailWorkOrder.tenantId})
                    </div>
                    <div>
                      Owner ID: <strong className="font-mono-data">{detailWorkOrder.ownerId}</strong>
                    </div>
                    <div>
                      Owner Priority Confirmation:{' '}
                      <strong>
                        {detailWorkOrder.priorityConfirmedByOwner
                          ? 'Confirmed'
                          : 'Pending Owner Review'}
                      </strong>
                    </div>
                    <div>
                      Tenant Sign-Off:{' '}
                      <strong>
                        {detailWorkOrder.tenantConfirmed === true
                          ? 'Confirmed Completed'
                          : detailWorkOrder.tenantConfirmed === false
                          ? `Disputed (${detailWorkOrder.disputeReason})`
                          : 'Pending'}
                      </strong>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-[#E5EAF0] space-y-2">
                    <div className="font-semibold text-[#17283F] flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-[#21966A]" />
                      <span>Assigned Provider & Schedule</span>
                    </div>
                    <div>
                      Vendor: <strong>{detailWorkOrder.assignedVendorName ?? 'Not yet assigned'}</strong>
                    </div>
                    <div>
                      Technician:{' '}
                      <strong>{detailWorkOrder.assignedTechnicianName ?? 'Pending dispatch'}</strong>
                    </div>
                    {assignedVendor && (
                      <div className="text-[#68778B]">
                        Licence: <span className="font-mono-data">{assignedVendor.licenceNumber}</span> · SLA:{' '}
                        {assignedVendor.slaComplianceRate}%
                      </div>
                    )}
                    <div>
                      Preferred Appointment: <strong>{detailWorkOrder.preferredAppointment}</strong>
                    </div>
                    <div>
                      Scheduled Date:{' '}
                      <strong>{detailWorkOrder.scheduledDate ?? 'Not scheduled yet'}</strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F5F6F8] tabular-nums">
                  <div>
                    <div className="text-[#68778B]">Created Date</div>
                    <div className="font-bold text-[#17283F]">{detailWorkOrder.createdAt}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Started Date</div>
                    <div className="font-bold text-[#17283F]">{detailWorkOrder.startedAt ?? '—'}</div>
                  </div>
                  <div>
                    <div className="text-[#68778B]">Completed Date</div>
                    <div className="font-bold text-[#17283F]">{detailWorkOrder.completedAt ?? '—'}</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl border border-[#E5EAF0]">
                    <div className="font-semibold text-[#17283F] mb-1">
                      Before Notes{' '}
                      {detailWorkOrder.hasBeforeEvidence ? '(Evidence Attached)' : '(No Photo)'}
                    </div>
                    <p className="text-[#68778B]">{detailWorkOrder.beforeNotes || 'None recorded'}</p>
                  </div>
                  <div className="p-3.5 rounded-xl border border-[#E5EAF0]">
                    <div className="font-semibold text-[#17283F] mb-1">
                      After Notes{' '}
                      {detailWorkOrder.hasAfterEvidence ? '(Evidence Attached)' : '(Pending)'}
                    </div>
                    <p className="text-[#68778B]">
                      {detailWorkOrder.afterNotes || 'Pending technician completion report'}
                    </p>
                  </div>
                </div>

                {/* Full Role-Scoped AI Ticket Assessment */}
                <AITicketAssessmentPanel workOrder={detailWorkOrder} />

                {detailWorkOrder.invoice && (
                  <div className="p-4 rounded-xl bg-[#142B49]/[0.04] border border-[#142B49]/20 space-y-2 tabular-nums">
                    <div className="flex items-center justify-between font-semibold text-[#17283F]">
                      <span>Invoice Breakdown — {detailWorkOrder.invoice.invoiceNumber}</span>
                      <StatusText status={detailWorkOrder.invoice.status} />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <div className="text-[#68778B]">Net Labour/Materials</div>
                        <div className="font-bold">
                          {formatCurrency(
                            detailWorkOrder.invoice.amount,
                            detailWorkOrder.invoice.currency,
                            language
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#68778B]">Tax / VAT</div>
                        <div className="font-bold">
                          {formatCurrency(
                            detailWorkOrder.invoice.taxAmount,
                            detailWorkOrder.invoice.currency,
                            language
                          )}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#68778B]">Invoice Total</div>
                        <div className="font-bold text-[#142B49]">
                          {formatCurrency(
                            detailWorkOrder.invoice.total,
                            detailWorkOrder.invoice.currency,
                            language
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="text-[11px] text-[#68778B]">
                      {detailWorkOrder.invoice.taxTreatment} · Issued{' '}
                      {detailWorkOrder.invoice.issueDate} · Due {detailWorkOrder.invoice.dueDate}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}
      </Modal>
    </div>
  );
};
