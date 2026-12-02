import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Building2, Check, FilePlus2, Plus, ShieldCheck, ShieldOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  IMG_BUSINESS_BAY,
  IMG_DOWNTOWN_BOULEVARD,
  IMG_LUSAIL_MARINA,
  IMG_LUXURY_INTERIOR,
  IMG_MARINA_HEIGHTS,
  IMG_PEARL_VILLAS,
  IMG_WAKRAH_COURTYARD,
  IMG_WEST_BAY,
} from '../../data/mockDatabase';
import { formatCurrency } from '../../i18n/translations';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { Modal, StatusText } from '../ui/Primitives';
import { CreateTenancyContractModal } from './CreateTenancyContractModal';
import type { PropertyCategory } from '../../types/pma';

export const PropertiesAndWizard: React.FC = () => {
  const {
    properties,
    currentUser,
    language,
    setOpenPropertyDetailModal,
    registerNewProperty,
    toggleOwnerAdminAccess,
    addToast,
  } = useApp();

  const isCompanyAdmin = currentUser.role === 'company_admin';

  const visibleProperties = useMemo(
    () => filterPropertiesByRole(properties, currentUser),
    [properties, currentUser]
  );

  const [wizardOpen, setWizardOpen] = useState(false);
  const [contractPropId, setContractPropId] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    name: '',
    category: (isCompanyAdmin ? 'Commercial' : 'Residential') as PropertyCategory,
    isInstitutional: isCompanyAdmin,
    propertyType: isCompanyAdmin ? 'Commercial & Institutional Tower' : 'Residential Apartment Building',
    description: '',
    country: 'Qatar' as 'Qatar' | 'UAE',
    city: 'Doha' as 'Doha' | 'Lusail' | 'Al Wakrah' | 'Dubai' | 'Abu Dhabi',
    area: 'West Bay',
    address: '',
    lat: 25.325,
    lng: 51.535,
    areaSqm: 8500,
    floors: 12,
    totalUnits: 20,
    bedroomsRange: '1–3 BR',
    bathroomsRange: '2–3 BA',
    amenities: ['Pool', 'Gym', 'Parking', 'Security', 'CCTV', 'Elevator'],
    selectedImages: [IMG_WEST_BAY, IMG_LUXURY_INTERIOR],
    ownershipDocRef: 'DEMO-DEED-2026-NEW',
  });

  const allAmenities = [
    'Pool',
    'Gym',
    'Parking',
    'Security',
    'CCTV',
    'Elevator',
    'Garden',
    'Balcony',
    'Play area',
    'Reception',
    'Maintenance',
  ];

  const toggleAmenity = (am: string) => {
    setForm((prev) => ({
      ...prev,
      amenities: prev.amenities.includes(am)
        ? prev.amenities.filter((x) => x !== am)
        : [...prev.amenities, am],
    }));
  };

  const handleSubmitWizard = (asDraft: boolean) => {
    if (!form.name.trim() || !form.address.trim()) {
      addToast('error', 'Property name and street address are required.');
      return;
    }
    const enforcedCategory: PropertyCategory =
      isCompanyAdmin && form.category === 'Residential' ? 'Commercial' : form.category;
    const enforcedInstitutional = isCompanyAdmin
      ? enforcedCategory === 'Commercial'
        ? form.isInstitutional
        : true
      : form.isInstitutional;

    registerNewProperty({
      name: form.name.trim(),
      nameAr: form.name.trim(),
      country: form.country,
      city: form.city,
      area: form.area,
      areaAr: form.area,
      address: form.address.trim(),
      propertyType: form.propertyType,
      category: enforcedCategory,
      isInstitutional: enforcedInstitutional,
      ownerAdminAccessGranted: currentUser.role === 'owner' ? false : true,
      listingStatus: 'For Rent',
      verificationState: asDraft ? 'Draft' : 'Submitted',
      currency: form.country === 'Qatar' ? 'QAR' : 'AED',
      lat: form.lat,
      lng: form.lng,
      floors: form.floors,
      bedroomsRange: form.bedroomsRange,
      bathroomsRange: form.bathroomsRange,
      areaSqm: form.areaSqm,
      totalUnits: form.totalUnits,
      monthlyRentMin: 6000,
      monthlyRentMax: 12000,
      ownerId: currentUser.ownerId ?? 'OWN-001',
      ownerName: currentUser.name,
      assignedAgentId: 'USR-AGENT-01',
      assignedBrokerId: form.country === 'Qatar' ? 'BRK-QAT-01' : 'BRK-UAE-01',
      amenities: form.amenities,
      images: form.selectedImages,
      description: form.description || `${form.propertyType} located in ${form.area}, ${form.city}.`,
      descriptionAr: `${form.propertyType} — ${form.area}`,
    });
    setWizardOpen(false);
    setStep(1);
  };

  const canRegister = ['owner', 'company_admin'].includes(currentUser.role);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            {currentUser.role === 'owner'
              ? 'My Registered Properties'
              : currentUser.role === 'company_admin'
                ? 'Commercial & Institutional Assets (Owner Authorised)'
                : 'Managed Property Register'}
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            {visibleProperties.length} properties accessible under {currentUser.role.replace('_', ' ')} scope
          </p>
        </div>
        {canRegister && (
          <button
            type="button"
            onClick={() => {
              setStep(1);
              setForm((prev) => ({
                ...prev,
                category: isCompanyAdmin ? 'Commercial' : prev.category,
                isInstitutional: isCompanyAdmin ? true : prev.isInstitutional,
                propertyType: isCompanyAdmin
                  ? 'Commercial & Institutional Tower'
                  : prev.propertyType,
              }));
              setWizardOpen(true);
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#142B49] rounded-xl hover:bg-[#203B5C] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>
              {isCompanyAdmin
                ? 'Add Commercial / Institutional Property'
                : 'Register Property (7-Step Wizard)'}
            </span>
          </button>
        )}
      </div>

      {currentUser.role === 'company_admin' && (
        <div className="px-4 py-2.5 rounded-xl bg-[#142B49]/5 border border-[#142B49]/15 text-xs text-[#142B49]">
          Governance scope: Company Administrator Properties view is strictly limited to Institutional and Commercial portfolios (all properties remain viewable inside Property Explorer).
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {visibleProperties.map((prop) => {
          const isCommercialOrInstitutional = prop.category === 'Commercial' || Boolean(prop.isInstitutional);
          return (
            <div
              key={prop.id}
              className="bg-white border border-[#E5EAF0] rounded-2xl overflow-hidden hover:border-[#142B49]/35 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="h-44 relative bg-[#E5EAF0] overflow-hidden">
                  <img
                    src={prop.images[0]}
                    alt={prop.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="font-mono-data text-[#68778B]">
                      {prop.id} · {prop.currency}
                    </span>
                    <StatusText status={prop.verificationState} />
                  </div>
                  <h3 className="text-base font-display font-bold text-[#17283F]">
                    {language === 'ar' ? prop.nameAr : prop.name}
                  </h3>
                  <p className="text-xs text-[#68778B]">
                    {prop.category}{prop.isInstitutional ? ' · Institutional' : ''} · {prop.area}, {prop.city}
                  </p>
                  <div className="pt-2 border-t border-[#E5EAF0] grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <div className="text-[#68778B]">Units</div>
                      <div className="font-bold text-[#17283F]">{prop.totalUnits}</div>
                    </div>
                    <div>
                      <div className="text-[#68778B]">Occupied</div>
                      <div className="font-bold text-[#21966A]">{prop.occupiedUnits}</div>
                    </div>
                    <div>
                      <div className="text-[#68778B]">Rate</div>
                      <div className="font-bold text-[#142B49]">{prop.occupancyRate}%</div>
                    </div>
                  </div>
                  <div className="text-xs text-[#68778B] tabular-nums">
                    Rent: {formatCurrency(prop.monthlyRentMin, prop.currency, language)} – {formatCurrency(prop.monthlyRentMax, prop.currency, language)}
                  </div>
                  {isCommercialOrInstitutional && (
                    <div className="text-[11px] font-medium pt-1">
                      Company Admin Access:{' '}
                      <span className={prop.ownerAdminAccessGranted ? 'text-[#21966A]' : 'text-[#68778B]'}>
                        {prop.ownerAdminAccessGranted ? 'Granted by Owner' : 'Restricted (Owner-Only)'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <div className="px-5 pb-4 space-y-2">
                <button
                  type="button"
                  onClick={() => setOpenPropertyDetailModal(prop.id)}
                  className="w-full py-2 text-xs font-semibold text-[#142B49] bg-[#F5F6F8] hover:bg-[#E5EAF0] rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>Open Property Profile</span>
                </button>
                {currentUser.role === 'owner' && (
                  <button
                    type="button"
                    onClick={() => setContractPropId(prop.id)}
                    className="w-full py-2 text-xs font-semibold text-[#142B49] bg-[#C5A46D]/15 border border-[#C5A46D]/40 hover:bg-[#C5A46D]/25 rounded-xl transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" />
                    <span>Create Tenancy Contract</span>
                  </button>
                )}
                {currentUser.role === 'owner' && isCommercialOrInstitutional && (
                  <button
                    type="button"
                    onClick={() => toggleOwnerAdminAccess(prop.id)}
                    className={`w-full py-2 text-xs font-semibold rounded-xl border transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap ${
                      prop.ownerAdminAccessGranted
                        ? 'border-[#D94B4B]/30 text-[#D94B4B] hover:bg-[#D94B4B]/5'
                        : 'border-[#21966A]/35 text-[#21966A] hover:bg-[#21966A]/5'
                    }`}
                  >
                    {prop.ownerAdminAccessGranted ? (
                      <>
                        <ShieldOff className="w-3.5 h-3.5" />
                        <span>Revoke Company Admin Access</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Grant Company Admin Access</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* 7-Step Property Registration Wizard */}
      <Modal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        title="Register New Property"
        subtitle={`Step ${step} of 7 · Verification Lifecycle: Draft → Submitted → Under Review → Verified → Active`}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-6 text-xs">
          {/* Animated Progress Indicator */}
          <div className="space-y-2">
            <div className="flex justify-between text-[11px] font-medium text-[#68778B]">
              {['Basics', 'Address', 'Specs', 'Amenities', 'Images', 'Docs', 'Review'].map((lbl, idx) => (
                <span key={lbl} className={step === idx + 1 ? 'text-[#142B49] font-bold' : ''}>
                  {idx + 1}. {lbl}
                </span>
              ))}
            </div>
            <div className="h-1.5 bg-[#E5EAF0] rounded-full overflow-hidden">
              <motion.div
                className="h-full bg-[#142B49]"
                initial={false}
                animate={{ width: `${(step / 7) * 100}%` }}
                transition={{ duration: 0.25 }}
              />
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-3">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Property Name *</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Lusail Waterfront Tower"
                  className="w-full px-3.5 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Category</label>
                  <select
                    value={isCompanyAdmin && form.category === 'Residential' ? 'Commercial' : form.category}
                    onChange={(e) => {
                      const nextCat = e.target.value as PropertyCategory;
                      setForm({
                        ...form,
                        category: nextCat,
                        isInstitutional:
                          isCompanyAdmin && nextCat !== 'Commercial' ? true : form.isInstitutional,
                      });
                    }}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  >
                    {!isCompanyAdmin && <option value="Residential">Residential</option>}
                    <option value="Commercial">Commercial</option>
                    <option value="Mixed-Use">Mixed-Use (Institutional)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Property Type</label>
                  <input
                    type="text"
                    value={form.propertyType}
                    onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 pt-1 text-[#17283F] font-medium">
                <input
                  type="checkbox"
                  checked={isCompanyAdmin ? true : form.isInstitutional}
                  disabled={isCompanyAdmin}
                  onChange={(e) => setForm({ ...form, isInstitutional: e.target.checked })}
                />
                <span>
                  {isCompanyAdmin
                    ? 'Institutional / Commercial Asset (required for Company Admin Properties)'
                    : 'Institutional / Commercial Asset (eligible for Owner-granted Company Admin oversight)'}
                </span>
              </label>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Description</label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Country</label>
                  <select
                    value={form.country}
                    onChange={(e) => {
                      const c = e.target.value as 'Qatar' | 'UAE';
                      setForm({
                        ...form,
                        country: c,
                        city: c === 'Qatar' ? 'Doha' : 'Dubai',
                        area: c === 'Qatar' ? 'West Bay' : 'Dubai Marina',
                        lat: c === 'Qatar' ? 25.321 : 25.0805,
                        lng: c === 'Qatar' ? 51.531 : 55.1403,
                      });
                    }}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  >
                    <option value="Qatar">Qatar (QAR)</option>
                    <option value="UAE">UAE (AED)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">City</label>
                  <input
                    type="text"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value as typeof form.city })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Area / Zone</label>
                  <input
                    type="text"
                    value={form.area}
                    onChange={(e) => setForm({ ...form, area: e.target.value })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Full Address *</label>
                <input
                  type="text"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  placeholder="Street, Building, Zone..."
                  className="w-full px-3.5 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div className="grid grid-cols-2 gap-3 tabular-nums">
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Latitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={form.lat}
                    onChange={(e) => setForm({ ...form, lat: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-medium text-[#17283F] mb-1">Longitude</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={form.lng}
                    onChange={(e) => setForm({ ...form, lng: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                  />
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 tabular-nums">
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Total Units</label>
                <input
                  type="number"
                  min={1}
                  value={form.totalUnits}
                  onChange={(e) => setForm({ ...form, totalUnits: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Floors</label>
                <input
                  type="number"
                  min={1}
                  value={form.floors}
                  onChange={(e) => setForm({ ...form, floors: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Area (m²)</label>
                <input
                  type="number"
                  min={50}
                  value={form.areaSqm}
                  onChange={(e) => setForm({ ...form, areaSqm: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Bedrooms Range</label>
                <input
                  type="text"
                  value={form.bedroomsRange}
                  onChange={(e) => setForm({ ...form, bedroomsRange: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
              <div>
                <label className="block font-medium text-[#17283F] mb-1">Bathrooms Range</label>
                <input
                  type="text"
                  value={form.bathroomsRange}
                  onChange={(e) => setForm({ ...form, bathroomsRange: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
                />
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allAmenities.map((am) => {
                const selected = form.amenities.includes(am);
                return (
                  <button
                    key={am}
                    type="button"
                    onClick={() => toggleAmenity(am)}
                    className={`px-3 py-2 rounded-xl border text-start flex items-center justify-between ${
                      selected
                        ? 'bg-[#142B49] text-white border-[#142B49]'
                        : 'bg-[#F5F6F8] text-[#17283F] border-[#E5EAF0]'
                    }`}
                  >
                    <span>{am}</span>
                    {selected && <Check className="w-3.5 h-3.5" />}
                  </button>
                );
              })}
            </div>
          )}

          {step === 5 && (
            <div className="space-y-3">
              <div className="text-[#68778B]">Select architectural gallery assets (cover image first):</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  IMG_WEST_BAY,
                  IMG_LUSAIL_MARINA,
                  IMG_PEARL_VILLAS,
                  IMG_WAKRAH_COURTYARD,
                  IMG_MARINA_HEIGHTS,
                  IMG_DOWNTOWN_BOULEVARD,
                  IMG_BUSINESS_BAY,
                  IMG_LUXURY_INTERIOR,
                ].map((img) => {
                  const chosen = form.selectedImages.includes(img);
                  return (
                    <button
                      key={img}
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          selectedImages: chosen
                            ? prev.selectedImages.filter((x) => x !== img)
                            : [...prev.selectedImages, img],
                        }))
                      }
                      className={`rounded-xl overflow-hidden border-2 h-24 ${
                        chosen ? 'border-[#142B49]' : 'border-transparent opacity-60'
                      }`}
                    >
                      <img src={img} alt="Property architectural option" className="w-full h-full object-cover" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-3">
              <label className="block font-medium text-[#17283F]">Ownership Deed / Authority Reference (Demo)</label>
              <input
                type="text"
                value={form.ownershipDocRef}
                onChange={(e) => setForm({ ...form, ownershipDocRef: e.target.value })}
                className="w-full px-3.5 py-2 font-mono-data border border-[#E5EAF0] rounded-xl"
              />
              <p className="text-[#68778B]">
                In production, title deeds are uploaded to encrypted private object storage and reviewed prior to listing publication.
              </p>
            </div>
          )}

          {step === 7 && (
            <div className="p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] space-y-2">
              <div className="font-bold text-[#17283F]">{form.name || 'Untitled Property'}</div>
              <div className="text-[#68778B]">
                {form.country} · {form.city}, {form.area} · {form.totalUnits} Units · {form.floors} Floors
              </div>
              <div className="text-[#68778B]">Amenities: {form.amenities.join(', ')}</div>
              <div className="text-[#68778B]">Reference: {form.ownershipDocRef}</div>
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-[#E5EAF0]">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              className="px-4 py-2 font-semibold text-[#68778B] border border-[#E5EAF0] rounded-xl disabled:opacity-40"
            >
              Previous
            </button>
            <div className="flex gap-2">
              {step === 7 ? (
                <>
                  <button
                    type="button"
                    onClick={() => handleSubmitWizard(true)}
                    className="px-4 py-2 font-semibold border border-[#E5EAF0] text-[#17283F] rounded-xl"
                  >
                    Save as Draft
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSubmitWizard(false)}
                    className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
                  >
                    Submit for Verification
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(7, s + 1))}
                  className="px-4 py-2 font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C]"
                >
                  Next Step
                </button>
              )}
            </div>
          </div>
        </div>
      </Modal>

      <CreateTenancyContractModal
        propertyId={contractPropId}
        onClose={() => setContractPropId(null)}
      />
    </div>
  );
};
