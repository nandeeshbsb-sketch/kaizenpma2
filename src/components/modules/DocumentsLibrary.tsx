import React, { useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Eye,
  FilePlus2,
  FileSignature,
  FileText,
  FileWarning,
  Home,
  Lock,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { triggerPdfDownload } from '../../utils/pdfExport';
import { Modal, StatusText } from '../ui/Primitives';
import { CreateTenancyContractModal } from './CreateTenancyContractModal';
import type { DocumentRecord } from '../../types/pma';

export const DocumentsLibrary: React.FC = () => {
  const { documents, currentUser, properties, units, addDocumentRecord, addToast, language } = useApp();

  const isTenant = currentUser.role === 'tenant';
  const isOwner = currentUser.role === 'owner';
  const isAdmin = currentUser.role === 'company_admin';
  const canUpload = !isTenant;

  const [propertyFilter, setPropertyFilter] = useState<string>('All');
  const [unitFilter, setUnitFilter] = useState<string>('All');
  const [scopeFilter, setScopeFilter] = useState<'All' | 'Owner Document' | 'Tenant Document'>('All');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [previewDoc, setPreviewDoc] = useState<DocumentRecord | null>(null);
  const [zoom, setZoom] = useState(100);
  const [page, setPage] = useState(1);

  // Owner Create Tenancy Contract Modal
  const [contractModalPropId, setContractModalPropId] = useState<string | null>(null);

  // Admin / Owner Upload Document Modal
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadPropId, setUploadPropId] = useState<string>('');
  const [uploadUnitId, setUploadUnitId] = useState<string>('');
  const [uploadScope, setUploadScope] = useState<'Owner Document' | 'Tenant Document'>('Owner Document');
  const [uploadCategory, setUploadCategory] = useState<DocumentRecord['category']>('Ownership');
  const [uploadTitle, setUploadTitle] = useState<string>('');

  const permittedProperties = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );

  const permittedIds = useMemo(
    () => new Set(permittedProperties.map((p) => p.id)),
    [permittedProperties]
  );

  const getDocScope = (doc: DocumentRecord): 'Owner Document' | 'Tenant Document' => {
    if (doc.documentScope) return doc.documentScope;
    if (
      doc.category === 'Tenant documents' ||
      doc.category === 'Tenancy contracts' ||
      doc.category === 'Receipts' ||
      doc.category === 'Inspection reports'
    ) {
      return 'Tenant Document';
    }
    return 'Owner Document';
  };

  const roleAccessibleDocs = useMemo(() => {
    return documents.filter((d) => {
      if (isTenant) {
        // Tenant sees ALL tenant documents and owner documents for their residence / assigned properties in strict Read-Only format
        const matchesTenantProp = currentUser.assignedPropertyIds.includes(d.propertyId);
        const matchesTenantUser = d.relatedUser === currentUser.name;
        return d.allowedRoles.includes('tenant') && (matchesTenantProp || matchesTenantUser);
      }
      if (!d.allowedRoles.includes(currentUser.role)) return false;
      if ((isOwner || isAdmin) && !permittedIds.has(d.propertyId)) {
        return false;
      }
      return true;
    });
  }, [documents, currentUser, isTenant, isOwner, isAdmin, permittedIds]);

  const filteredDocs = useMemo(() => {
    return roleAccessibleDocs.filter((d) => {
      if (propertyFilter !== 'All' && d.propertyId !== propertyFilter) return false;
      if (unitFilter !== 'All') {
        if (unitFilter === 'BUILDING_LEVEL' && d.unitId) return false;
        if (unitFilter !== 'BUILDING_LEVEL' && d.unitId !== unitFilter) return false;
      }
      if (scopeFilter !== 'All' && getDocScope(d) !== scopeFilter) return false;
      if (categoryFilter !== 'All' && d.category !== categoryFilter) return false;
      return true;
    });
  }, [roleAccessibleDocs, propertyFilter, unitFilter, scopeFilter, categoryFilter]);

  const categories = ['All', ...Array.from(new Set(roleAccessibleDocs.map((d) => d.category)))];

  // Properties to render property-wise sections
  const propertiesToDisplay = useMemo(() => {
    const baseProps =
      propertyFilter === 'All'
        ? permittedProperties
        : permittedProperties.filter((p) => p.id === propertyFilter);
    return baseProps;
  }, [permittedProperties, propertyFilter]);

  const availableUnitsForFilter = useMemo(() => {
    const scopedPropIds =
      propertyFilter === 'All' ? new Set(permittedProperties.map((p) => p.id)) : new Set([propertyFilter]);
    return units.filter((u) => scopedPropIds.has(u.propertyId));
  }, [units, propertyFilter, permittedProperties]);

  const buildDocumentLines = (doc: DocumentRecord): string[] => {
    const prop = properties.find((p) => p.id === doc.propertyId);
    const unit = doc.unitId ? units.find((u) => u.id === doc.unitId) : undefined;
    const scope = getDocScope(doc);
    const lines: string[] = [
      'DEMONSTRATION DATA — NOT A LEGAL DOCUMENT OR FINANCIAL RECORD',
      `Document ID: ${doc.id} (Version v${doc.version})`,
      `Classification: ${scope} | Category: ${doc.category}`,
      `Property: ${doc.propertyId} — ${prop?.name ?? ''} (${prop?.currency ?? ''})`,
      unit ? `Unit: ${unit.unitNumber} (Floor ${unit.floor}, ${unit.bedrooms}BR)` : 'Scope: Building / Property-Wide Record',
      `Related Party: ${doc.relatedUser}`,
      `Status: ${doc.status} | Uploaded: ${doc.uploadDate}${doc.expiryDate ? ` | Expiry: ${doc.expiryDate}` : ''}`,
      '------------------------------------------------------------------------',
    ];

    if (doc.contractData) {
      lines.push(
        `Creation Method: ${doc.contractData.creationMethod === 'template' ? 'Kaizen Jurisdiction Contract Template' : `Uploaded PDF (${doc.contractData.fileName ?? 'contract.pdf'})`}`,
        `Tenant: ${doc.contractData.tenantName}`,
        `Unit Number: ${doc.contractData.unitNumber}`,
        `Lease Term: ${doc.contractData.startDate} to ${doc.contractData.endDate}`,
        `Monthly Rent: ${doc.contractData.currency} ${doc.contractData.monthlyRent.toLocaleString()} (${doc.contractData.paymentFrequency})`,
        `Security Deposit: ${doc.contractData.currency} ${doc.contractData.securityDeposit.toLocaleString()}`,
        `Special Conditions: ${doc.contractData.specialConditions || 'Standard GCC residential/commercial clauses apply.'}`
      );
    } else if (doc.templateKey === 'tenancy_agreement') {
      lines.push(
        'Illustrative Tenancy Contract record. Monthly Rent: QAR 6,000.00 | Deposit: QAR 6,000.00 | Term: 2026-01-01 to 2026-12-31.'
      );
    } else {
      lines.push(
        'Structured demonstration record maintained inside the Kaizen property & unit document vault.'
      );
    }
    return lines;
  };

  const handleDownload = (doc: DocumentRecord) => {
    if (isTenant) {
      addToast('info', 'Tenant vault is Read-Only. Downloading is restricted in read-only mode.');
      return;
    }
    if (doc.contractData?.pdfDataUrl) {
      const a = document.createElement('a');
      a.href = doc.contractData.pdfDataUrl;
      a.download = doc.contractData.fileName || `${doc.id}_contract.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      addToast('success', `Downloaded PDF: ${doc.name}`);
      return;
    }
    triggerPdfDownload(`${doc.id}_${doc.templateKey}_v${doc.version}.pdf`, doc.name, buildDocumentLines(doc));
    addToast('success', `Downloaded PDF copy: ${doc.name}`);
  };

  const renderDocCard = (doc: DocumentRecord) => {
    const scope = getDocScope(doc);
    const unit = doc.unitId ? units.find((u) => u.id === doc.unitId) : undefined;

    return (
      <div
        key={doc.id}
        className="bg-white border border-[#E5EAF0] rounded-2xl p-4 flex flex-col justify-between gap-3 text-xs hover:border-[#142B49]/35 transition-colors"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-data text-[11px] text-[#68778B]">
              {doc.id} · v{doc.version} · {doc.fileType}
            </span>
            <StatusText status={doc.status} />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                scope === 'Owner Document'
                  ? 'bg-[#142B49]/10 text-[#142B49]'
                  : 'bg-[#C5A46D]/15 text-[#8A6D3B]'
              }`}
            >
              {scope}
            </span>
            {unit && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-mono-data bg-[#F5F6F8] text-[#17283F] border border-[#E5EAF0]">
                Unit {unit.unitNumber}
              </span>
            )}
            {isTenant && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[#F5F6F8] text-[#68778B] inline-flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" /> Read-Only
              </span>
            )}
          </div>

          <h4 className="text-sm font-display font-bold text-[#17283F] leading-snug">{doc.name}</h4>

          <div className="text-[#68778B] text-[11px]">
            {doc.category} · {doc.propertyId}
          </div>
          <div className="text-[11px] text-[#68778B]">
            Party: {doc.relatedUser} · {doc.uploadDate}
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setPreviewDoc(doc);
            setZoom(100);
            setPage(1);
          }}
          className="w-full py-2 font-semibold bg-[#F5F6F8] hover:bg-[#E5EAF0] text-[#142B49] rounded-xl inline-flex items-center justify-center gap-1.5"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{isTenant ? 'Read-Only Preview' : 'Preview Document'}</span>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Property & Unit-Wise Document Vault
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            {isTenant
              ? 'Read-only access to all Tenant Documents & Property Owner Documents for your unit and building'
              : isOwner
              ? 'Property & unit-wise Owner & Tenant documents · Create tenancy contracts per property using templates or PDF upload'
              : 'Authorised Commercial & Institutional property & unit document register'}
          </p>
        </div>

        {canUpload && (
          <div className="flex flex-wrap gap-2">
            {isOwner && permittedProperties.length > 0 && (
              <button
                type="button"
                onClick={() => setContractModalPropId(permittedProperties[0].id)}
                className="px-4 py-2 text-xs font-semibold bg-[#C5A46D] text-[#142B49] rounded-xl hover:bg-[#b5935c] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSignature className="w-3.5 h-3.5" />
                <span>Create Tenancy Contract</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const defaultProp = permittedProperties[0]?.id ?? 'QAT-PROP-001';
                setUploadPropId(defaultProp);
                setUploadUnitId('');
                setUploadTitle('');
                setUploadModalOpen(true);
              }}
              className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FilePlus2 className="w-3.5 h-3.5" />
              <span>Upload Property / Unit Document</span>
            </button>
          </div>
        )}
      </div>

      {/* Strict Read-Only Notice for Tenant */}
      {isTenant && (
        <div className="px-4 py-3 rounded-xl bg-[#142B49]/5 border border-[#142B49]/15 text-xs text-[#142B49] flex items-center gap-2.5">
          <Lock className="w-4 h-4 shrink-0 text-[#C5A46D]" />
          <span>
            <strong>Read-Only Vault:</strong> All Tenant Documents (contracts, IDs, statements, receipts, condition passports) and Owner Property Documents (title deeds, registrations, property guidelines) are provided below in read-only format.
          </span>
        </div>
      )}

      {/* Property, Unit, Document Scope & Category Filters */}
      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-4 space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-semibold text-[#68778B] mb-1 text-[11px]">Filter by Property</label>
            <select
              value={propertyFilter}
              onChange={(e) => {
                setPropertyFilter(e.target.value);
                setUnitFilter('All');
              }}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-[#F5F6F8] text-[#17283F]"
            >
              <option value="All">All Permitted Properties ({permittedProperties.length})</option>
              {permittedProperties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} — {language === 'ar' ? p.nameAr : p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#68778B] mb-1 text-[11px]">Filter by Unit</label>
            <select
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-[#F5F6F8] text-[#17283F]"
            >
              <option value="All">All Units & Building-Level</option>
              <option value="BUILDING_LEVEL">Building / Property-Level Only</option>
              {availableUnitsForFilter.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber} ({u.propertyId})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-[#68778B] mb-1 text-[11px]">Document Group</label>
            <div className="flex gap-1 p-1 bg-[#F5F6F8] rounded-xl border border-[#E5EAF0]">
              {(['All', 'Owner Document', 'Tenant Document'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScopeFilter(sc)}
                  className={`flex-1 py-1.5 px-2 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    scopeFilter === sc ? 'bg-[#142B49] text-white' : 'text-[#68778B] hover:text-[#17283F]'
                  }`}
                >
                  {sc === 'All' ? 'All Docs' : sc === 'Owner Document' ? 'Owner Docs' : 'Tenant Docs'}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[#E5EAF0]">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1 text-[11px] font-semibold rounded-xl border transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#142B49] text-white border-[#142B49]'
                  : 'bg-[#F5F6F8] text-[#68778B] border-[#E5EAF0] hover:text-[#17283F]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Property-Wise & Unit-Wise Organized Sections */}
      {propertiesToDisplay.length === 0 ? (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-10 text-center text-xs text-[#68778B]">
          No accessible properties available for your current role scope.
        </div>
      ) : (
        <div className="space-y-6">
          {propertiesToDisplay.map((prop) => {
            const propDocs = filteredDocs.filter((d) => d.propertyId === prop.id);
            const buildingLevelDocs = propDocs.filter((d) => !d.unitId);
            const unitLevelDocs = propDocs.filter((d) => Boolean(d.unitId));

            // Group unit-level documents by unitId
            const unitIdsWithDocs = Array.from(new Set(unitLevelDocs.map((d) => d.unitId!)));
            const propUnits = units.filter((u) => u.propertyId === prop.id);
            const allOrderedUnitIds = Array.from(
              new Set([
                ...propUnits.filter((u) => unitIdsWithDocs.includes(u.id)).map((u) => u.id),
                ...unitIdsWithDocs,
              ])
            );

            if (propDocs.length === 0 && !isOwner) return null;

            return (
              <div key={prop.id} className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden">
                {/* Property Header Bar */}
                <div className="px-5 py-4 bg-[#F5F6F8] border-b border-[#E5EAF0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#142B49] text-white flex items-center justify-center shrink-0">
                      <Building2 className="w-5 h-5 text-[#C5A46D]" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-data text-[#68778B]">
                        <span>{prop.id}</span>
                        <span>·</span>
                        <span>{prop.category}{prop.isInstitutional ? ' · Institutional' : ''}</span>
                        <span>·</span>
                        <span>{propDocs.length} documents</span>
                      </div>
                      <h3 className="text-base font-display font-bold text-[#17283F]">
                        {language === 'ar' ? prop.nameAr : prop.name} — {prop.area}, {prop.city}
                      </h3>
                    </div>
                  </div>

                  {/* Owner-Exclusive Per-Property Create Tenancy Contract Action */}
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setContractModalPropId(prop.id)}
                      className="px-4 py-2 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <FileSignature className="w-3.5 h-3.5 text-[#C5A46D]" />
                      <span>Create Tenancy Contract</span>
                    </button>
                  )}
                </div>

                <div className="p-5 space-y-6">
                  {propDocs.length === 0 ? (
                    <div className="text-xs text-[#68778B] py-4 text-center">
                      No matching documents for this property under active filters. Use "Create Tenancy Contract" above to issue or attach a contract PDF.
                    </div>
                  ) : (
                    <>
                      {/* 1. Property-Wide Owner & Building Documents */}
                      {buildingLevelDocs.length > 0 && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between text-xs border-b border-[#E5EAF0] pb-2">
                            <span className="font-display font-bold text-[#17283F] inline-flex items-center gap-1.5">
                              <FileText className="w-3.5 h-3.5 text-[#142B49]" />
                              <span>Property-Level Owner & Building Documents ({buildingLevelDocs.length})</span>
                            </span>
                            {isTenant && (
                              <span className="text-[11px] text-[#68778B]">Read-Only Access</span>
                            )}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {buildingLevelDocs.map(renderDocCard)}
                          </div>
                        </div>
                      )}

                      {/* 2. Unit-Wise Tenant & Unit Documents */}
                      {allOrderedUnitIds.map((uId) => {
                        const unitObj = units.find((u) => u.id === uId);
                        const uDocs = unitLevelDocs.filter((d) => d.unitId === uId);
                        if (uDocs.length === 0) return null;

                        return (
                          <div key={uId} className="space-y-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-[#E5EAF0] pb-2">
                              <div className="font-display font-bold text-[#17283F] inline-flex items-center gap-1.5">
                                <Home className="w-3.5 h-3.5 text-[#C5A46D]" />
                                <span>
                                  Unit {unitObj?.unitNumber ?? uId}
                                  {unitObj
                                    ? ` · ${unitObj.bedrooms}BR · ${formatCurrency(unitObj.monthlyRent, unitObj.currency, language)}/mo`
                                    : ''}
                                  {unitObj?.tenantName ? ` — Tenant: ${unitObj.tenantName}` : ''}
                                </span>
                              </div>
                              <span className="text-[11px] text-[#68778B]">
                                {uDocs.length} unit-wise {uDocs.length === 1 ? 'document' : 'documents'}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                              {uDocs.map(renderDocCard)}
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Owner Per-Property Create Tenancy Contract Modal */}
      <CreateTenancyContractModal
        propertyId={contractModalPropId}
        onClose={() => setContractModalPropId(null)}
      />

      {/* Upload Property / Unit Document Modal (Admin & Owner only) */}
      <Modal
        open={uploadModalOpen && canUpload}
        onClose={() => setUploadModalOpen(false)}
        title="Upload Property or Unit Document"
        subtitle="Categorise documents cleanly by property, unit, and Owner / Tenant classification"
        maxWidthClass="max-w-lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!uploadTitle.trim()) {
              addToast('error', 'Please enter a document title.');
              return;
            }
            addDocumentRecord({
              name: uploadTitle.trim(),
              category: uploadCategory,
              documentScope: uploadScope,
              propertyId: uploadPropId,
              unitId: uploadUnitId || undefined,
              relatedUser: currentUser.name,
              status: 'Submitted',
              fileType: 'PDF',
              allowedRoles: ['company_admin', 'property_agent', 'owner', 'tenant'],
              templateKey: 'compliance_upload',
            });
            setUploadModalOpen(false);
          }}
          className="space-y-4 text-xs"
        >
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Property *</label>
            <select
              value={uploadPropId}
              onChange={(e) => {
                setUploadPropId(e.target.value);
                setUploadUnitId('');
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
              <label className="block font-medium text-[#17283F] mb-1">Unit (Optional)</label>
              <select
                value={uploadUnitId}
                onChange={(e) => setUploadUnitId(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
              >
                <option value="">Property-Wide (No Unit)</option>
                {units
                  .filter((u) => u.propertyId === uploadPropId)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      Unit {u.unitNumber}
                    </option>
                  ))}
              </select>
            </div>
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Document Group</label>
              <select
                value={uploadScope}
                onChange={(e) => setUploadScope(e.target.value as 'Owner Document' | 'Tenant Document')}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
              >
                <option value="Owner Document">Owner Document</option>
                <option value="Tenant Document">Tenant Document</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Category</label>
            <select
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value as DocumentRecord['category'])}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
            >
              <option value="Ownership">Ownership</option>
              <option value="Property registration">Property registration</option>
              <option value="Property information">Property information</option>
              <option value="Tenancy contracts">Tenancy contracts</option>
              <option value="Tenant documents">Tenant documents</option>
              <option value="Rental statements">Rental statements</option>
              <option value="Receipts">Receipts</option>
              <option value="Compliance">Compliance</option>
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Document Title *</label>
            <input
              type="text"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
              placeholder="e.g. Updated Fire Safety Certificate or Tenant Passport"
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E5EAF0]">
            <button
              type="button"
              onClick={() => setUploadModalOpen(false)}
              className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#68778B] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
            >
              Save to Vault
            </button>
          </div>
        </form>
      </Modal>

      {/* Preview-First Modal */}
      <Modal
        open={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        title={previewDoc?.name ?? ''}
        subtitle={
          previewDoc
            ? `${getDocScope(previewDoc)} · ${previewDoc.category} · ${previewDoc.propertyId} · v${previewDoc.version}${
                isTenant ? ' · READ-ONLY' : ''
              }`
            : ''
        }
        maxWidthClass="max-w-3xl"
      >
        {previewDoc && (
          <div className="space-y-4 text-xs">
            <div className="px-3.5 py-2 rounded-xl bg-[#142B49]/5 border border-[#142B49]/15 font-semibold text-[#142B49] flex items-center justify-between gap-2">
              <span>DEMONSTRATION DATA — NOT A LEGAL DOCUMENT OR FINANCIAL RECORD</span>
              {isTenant && (
                <span className="px-2 py-0.5 rounded bg-white border border-[#142B49]/20 text-[10px] inline-flex items-center gap-1">
                  <Lock className="w-3 h-3" /> READ-ONLY FORMAT
                </span>
              )}
            </div>

            {previewDoc.fileType === 'XLSX' ? (
              <div className="p-10 rounded-2xl bg-[#F5F6F8] border border-[#E5EAF0] text-center space-y-3">
                <FileWarning className="w-8 h-8 text-[#E5AA32] mx-auto" />
                <h4 className="text-sm font-bold text-[#17283F]">Inline Preview Not Supported for .XLSX Archive</h4>
                <p className="text-[#68778B] max-w-md mx-auto">
                  Spreadsheet archive files are stored securely in private object storage and cannot be rendered directly inside the PDF viewer.
                </p>
              </div>
            ) : previewDoc.contractData?.pdfDataUrl ? (
              <div className="space-y-2">
                <div className="p-2.5 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl flex items-center justify-between">
                  <span className="font-mono-data text-[#17283F]">
                    Uploaded PDF: {previewDoc.contractData.fileName} ({previewDoc.contractData.fileSizeKb} KB)
                  </span>
                  <StatusText status={previewDoc.status} />
                </div>
                <iframe
                  title={previewDoc.name}
                  src={previewDoc.contractData.pdfDataUrl}
                  className="w-full h-[380px] rounded-2xl border border-[#E5EAF0] bg-white"
                />
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between p-2.5 bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 bg-white border border-[#E5EAF0] rounded-lg"
                    >
                      Prev
                    </button>
                    <span className="font-mono-data">Page {page} of 2</span>
                    <button
                      type="button"
                      onClick={() => setPage((p) => Math.min(2, p + 1))}
                      className="px-2.5 py-1 bg-white border border-[#E5EAF0] rounded-lg"
                    >
                      Next
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.max(80, z - 10))}
                      className="p-1.5 bg-white border border-[#E5EAF0] rounded-lg"
                      aria-label="Zoom out"
                    >
                      <ZoomOut className="w-3.5 h-3.5" />
                    </button>
                    <span className="font-mono-data">{zoom}%</span>
                    <button
                      type="button"
                      onClick={() => setZoom((z) => Math.min(140, z + 10))}
                      className="p-1.5 bg-white border border-[#E5EAF0] rounded-lg"
                      aria-label="Zoom in"
                    >
                      <ZoomIn className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-6 rounded-2xl border border-[#E5EAF0] bg-white shadow-inner overflow-auto max-h-[380px]">
                  <div style={{ fontSize: `${(12 * zoom) / 100}px` }} className="space-y-3 leading-relaxed">
                    <div className="flex items-center justify-between border-b border-[#E5EAF0] pb-3">
                      <div className="flex items-center gap-2 font-display font-bold text-[#142B49]">
                        <FileText className="w-4 h-4" />
                        <span>Kaizen PDF Viewer — Page {page}</span>
                      </div>
                      <StatusText status={previewDoc.status} />
                    </div>
                    <pre className="whitespace-pre-wrap font-sans text-[#17283F]">
                      {buildDocumentLines(previewDoc).join('\n')}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#E5EAF0] flex items-center justify-between gap-3">
              <span className="text-[#68778B]">
                {isTenant
                  ? 'Read-only tenant viewer enabled. Editing and modifications are restricted to the Property Owner / Admin.'
                  : 'Originals protected via signed private storage policy.'}
              </span>
              {!isTenant && (
                <button
                  type="button"
                  onClick={() => handleDownload(previewDoc)}
                  className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PDF</span>
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
