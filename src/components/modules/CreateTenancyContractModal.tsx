import React, { useEffect, useMemo, useState } from 'react';
import { FileCheck2, FileText, FileUp, ShieldAlert } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { Modal } from '../ui/Primitives';

interface CreateTenancyContractModalProps {
  propertyId: string | null;
  onClose: () => void;
}

export const CreateTenancyContractModal: React.FC<CreateTenancyContractModalProps> = ({
  propertyId,
  onClose,
}) => {
  const { properties, units, createTenancyContractByOwner, language, addToast } = useApp();

  const property = useMemo(
    () => properties.find((p) => p.id === propertyId) ?? null,
    [properties, propertyId]
  );

  const propertyUnits = useMemo(
    () => units.filter((u) => u.propertyId === propertyId),
    [units, propertyId]
  );

  const [mode, setMode] = useState<'template' | 'pdf_upload'>('template');
  const [unitId, setUnitId] = useState<string>('');
  const [tenantName, setTenantName] = useState<string>('Tariq Al-Mansoori (Demo)');
  const [startDate, setStartDate] = useState<string>('2026-12-01');
  const [endDate, setEndDate] = useState<string>('2027-11-30');
  const [monthlyRent, setMonthlyRent] = useState<number>(6000);
  const [securityDeposit, setSecurityDeposit] = useState<number>(6000);
  const [paymentFrequency, setPaymentFrequency] = useState<'Monthly' | 'Quarterly'>('Monthly');
  const [specialConditions, setSpecialConditions] = useState<string>(
    'Includes allocated parking bay and standard preventive MEP maintenance coverage.'
  );

  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [uploadedFileSizeKb, setUploadedFileSizeKb] = useState<number>(0);
  const [uploadedPdfDataUrl, setUploadedPdfDataUrl] = useState<string>('');
  const [pdfError, setPdfError] = useState<string>('');

  useEffect(() => {
    if (!property) return;
    const firstUnit = propertyUnits[0];
    setMode('template');
    setUnitId(firstUnit?.id ?? '');
    setTenantName(firstUnit?.tenantName ?? 'Prospective Tenant');
    setMonthlyRent(firstUnit?.monthlyRent ?? property.monthlyRentMin);
    setSecurityDeposit(firstUnit?.monthlyRent ?? property.monthlyRentMin);
    setUploadedFileName('');
    setUploadedFileSizeKb(0);
    setUploadedPdfDataUrl('');
    setPdfError('');
  }, [property, propertyUnits]);

  if (!property) return null;

  const selectedUnit = propertyUnits.find((u) => u.id === unitId) ?? propertyUnits[0];

  const handleUnitChange = (nextUnitId: string) => {
    setUnitId(nextUnitId);
    const u = propertyUnits.find((item) => item.id === nextUnitId);
    if (u) {
      setMonthlyRent(u.monthlyRent);
      setSecurityDeposit(u.monthlyRent);
      if (u.tenantName) setTenantName(u.tenantName);
    }
  };

  const handlePdfSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPdfError('');
    const file = e.target.files?.[0];
    if (!file) return;

    const isPdf =
      file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setUploadedFileName('');
      setUploadedFileSizeKb(0);
      setUploadedPdfDataUrl('');
      const msg = 'Invalid file format. Only PDF (.pdf) files are accepted for Tenancy Contracts.';
      setPdfError(msg);
      addToast('error', msg);
      e.target.value = '';
      return;
    }

    setUploadedFileName(file.name);
    setUploadedFileSizeKb(Math.max(1, Math.round(file.size / 1024)));

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedPdfDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUnit) {
      addToast('error', 'No unit available for this property.');
      return;
    }
    if (!tenantName.trim()) {
      addToast('error', 'Tenant name is required.');
      return;
    }
    if (mode === 'pdf_upload' && !uploadedFileName) {
      const msg = 'Please select a valid .pdf tenancy contract file before submitting.';
      setPdfError(msg);
      addToast('error', msg);
      return;
    }

    createTenancyContractByOwner({
      creationMethod: mode,
      propertyId: property.id,
      unitId: selectedUnit.id,
      tenantName: tenantName.trim(),
      startDate,
      endDate,
      monthlyRent: Number(monthlyRent) || selectedUnit.monthlyRent,
      securityDeposit: Number(securityDeposit) || selectedUnit.monthlyRent,
      paymentFrequency,
      specialConditions,
      fileName: mode === 'pdf_upload' ? uploadedFileName : undefined,
      fileSizeKb: mode === 'pdf_upload' ? uploadedFileSizeKb : undefined,
      pdfDataUrl: mode === 'pdf_upload' ? uploadedPdfDataUrl : undefined,
    });
    onClose();
  };

  return (
    <Modal
      open={Boolean(property)}
      onClose={onClose}
      title={`Create Tenancy Contract — ${property.name}`}
      subtitle={`${property.id} · ${property.area}, ${property.city} (${property.currency})`}
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5 text-xs">
        {/* Two Explicit Contract Creation Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setMode('template');
              setPdfError('');
            }}
            className={`p-3.5 rounded-xl border text-start transition-all flex items-start gap-3 ${
              mode === 'template'
                ? 'border-[#142B49] bg-[#142B49]/[0.04] ring-2 ring-[#C5A46D]/30'
                : 'border-[#E5EAF0] bg-white hover:border-[#142B49]/40'
            }`}
          >
            <FileText className="w-4 h-4 text-[#142B49] shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-bold text-[#17283F]">Create Using Template</div>
              <div className="text-[11px] text-[#68778B] mt-0.5">
                Build structured {property.country} lease terms & generate contract PDF
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setMode('pdf_upload')}
            className={`p-3.5 rounded-xl border text-start transition-all flex items-start gap-3 ${
              mode === 'pdf_upload'
                ? 'border-[#142B49] bg-[#142B49]/[0.04] ring-2 ring-[#C5A46D]/30'
                : 'border-[#E5EAF0] bg-white hover:border-[#142B49]/40'
            }`}
          >
            <FileUp className="w-4 h-4 text-[#C5A46D] shrink-0 mt-0.5" />
            <div>
              <div className="font-display font-bold text-[#17283F]">Add Tenancy Contract (PDF Only)</div>
              <div className="text-[11px] text-[#68778B] mt-0.5">
                Attach a custom or authority tenancy agreement strictly in .PDF format
              </div>
            </div>
          </button>
        </div>

        {/* Unit & Tenant Selection */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Property Unit *</label>
            <select
              value={selectedUnit?.id ?? ''}
              onChange={(e) => handleUnitChange(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
            >
              {propertyUnits.map((u) => (
                <option key={u.id} value={u.id}>
                  Unit {u.unitNumber} · {u.bedrooms}BR · {formatCurrency(u.monthlyRent, u.currency, language)}/mo ({u.status})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Tenant Legal Name *</label>
            <input
              type="text"
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
              placeholder="Enter tenant name..."
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Lease Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div>
            <label className="block font-medium text-[#17283F] mb-1">Lease End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
        </div>

        {mode === 'template' ? (
          <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3">
            <div className="font-semibold text-[#17283F]">
              {property.country === 'Qatar'
                ? 'Qatar Municipal Tenancy Contract Template Fields'
                : 'Dubai / UAE RERA Tenancy Contract Template Fields'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">
                  Monthly Rent ({property.currency})
                </label>
                <input
                  type="number"
                  min={500}
                  value={monthlyRent}
                  onChange={(e) => setMonthlyRent(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">
                  Security Deposit ({property.currency})
                </label>
                <input
                  type="number"
                  min={0}
                  value={securityDeposit}
                  onChange={(e) => setSecurityDeposit(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white tabular-nums"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Payment Frequency</label>
                <select
                  value={paymentFrequency}
                  onChange={(e) => setPaymentFrequency(e.target.value as 'Monthly' | 'Quarterly')}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Quarterly">Quarterly</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-medium text-[#17283F] mb-1">Special Clauses & Inclusions</label>
              <textarea
                rows={2}
                value={specialConditions}
                onChange={(e) => setSpecialConditions(e.target.value)}
                className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl bg-white"
              />
            </div>
          </div>
        ) : (
          <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-3">
            <div className="flex items-center justify-between">
              <div className="font-semibold text-[#17283F]">Upload Tenancy Contract File</div>
              <span className="text-[11px] font-bold text-[#142B49] px-2 py-0.5 rounded bg-white border border-[#E5EAF0]">
                PDF ONLY (.pdf)
              </span>
            </div>
            <label className="block p-5 rounded-xl border-2 border-dashed border-[#142B49]/30 bg-white text-center cursor-pointer hover:border-[#142B49] transition-colors">
              <FileUp className="w-6 h-6 text-[#142B49] mx-auto mb-2" />
              <div className="font-semibold text-[#17283F]">
                {uploadedFileName ? uploadedFileName : 'Select signed or draft Tenancy Contract (.pdf only)'}
              </div>
              <div className="text-[11px] text-[#68778B] mt-1">
                {uploadedFileName
                  ? `PDF validated (${uploadedFileSizeKb} KB) · Ready to attach`
                  : 'All non-PDF formats (.docx, .xlsx, .jpg, .txt) are strictly rejected'}
              </div>
              <input
                type="file"
                accept=".pdf,application/pdf"
                onChange={handlePdfSelect}
                className="hidden"
              />
            </label>
            {pdfError && (
              <div className="p-2.5 rounded-lg bg-[#D94B4B]/10 border border-[#D94B4B]/30 text-[#D94B4B] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{pdfError}</span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-3 border-t border-[#E5EAF0]">
          <span className="text-[11px] text-[#68778B]">
            Stored as a PDF record inside {property.id} Document Vault & visible read-only to the tenant.
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#68778B] rounded-xl"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>{mode === 'template' ? 'Generate Contract (PDF)' : 'Add Contract PDF'}</span>
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
};
