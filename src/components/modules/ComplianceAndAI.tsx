import React, { useMemo, useState } from 'react';
import { Bot, Send, ShieldCheck } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { filterPropertiesByRole } from '../../services/pmaRepository';
import { StatusText } from '../ui/Primitives';
import type { Jurisdiction } from '../../types/pma';

export const ComplianceRegister: React.FC = () => {
  const { complianceRecords, properties, currentUser, language } = useApp();
  const [jurisdiction, setJurisdiction] = useState<'All' | Jurisdiction>('All');

  const permittedIds = useMemo(
    () => new Set(filterPropertiesByRole(properties, currentUser).map((p) => p.id)),
    [properties, currentUser]
  );

  const filtered = complianceRecords.filter(
    (c) =>
      (jurisdiction === 'All' || c.jurisdiction === jurisdiction) &&
      ((currentUser.role !== 'owner' && currentUser.role !== 'company_admin') || permittedIds.has(c.propertyId))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            GCC Compliance Intelligence Workspace
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Jurisdiction-aware checklists for Qatar, Dubai & Abu Dhabi · Demonstration rules require legal review
          </p>
        </div>
        <div className="flex gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
          {(['All', 'Qatar', 'Dubai', 'Abu Dhabi'] as const).map((j) => (
            <button
              key={j}
              type="button"
              onClick={() => setJurisdiction(j)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                jurisdiction === j ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
              }`}
            >
              {j}
            </button>
          ))}
        </div>
      </div>

      <div className="px-4 py-2.5 rounded-xl bg-[#142B49]/5 border border-[#142B49]/15 text-xs text-[#142B49]">
        Governance notice: Compliance records below are demonstration rules separated by jurisdiction and do not constitute official government submission or legal certification.
      </div>

      <div className="space-y-3">
        {filtered.map((item) => (
          <div key={item.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-2 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono-data text-[#68778B]">
                <span>{item.id}</span>
                <span>·</span>
                <span className="font-sans font-semibold text-[#142B49]">{item.jurisdiction}</span>
                <span>·</span>
                <span>{item.propertyId}</span>
              </div>
              <StatusText status={item.verificationStatus} />
            </div>
            <h4 className="text-sm font-display font-bold text-[#17283F]">{item.requirement}</h4>
            <div className="text-[#68778B]">Applicability: {item.applicability}</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E5EAF0] text-[#68778B]">
              <div>Responsible: <strong className="text-[#17283F]">{item.responsibleUser}</strong></div>
              <div>Due Date: <strong className="text-[#17283F]">{item.dueDate}</strong></div>
              <div>Ref: <strong className="font-mono-data text-[#17283F]">{item.referenceNumber}</strong></div>
              <div>
                Est. Fee:{' '}
                <strong className="text-[#17283F]">
                  {item.feeAmount ? formatCurrency(item.feeAmount, item.currency, language) : 'N/A'}
                </strong>
              </div>
            </div>
            <p className="text-[11px] text-[#68778B]">{item.notes}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AIOperationsAssistant: React.FC = () => {
  const { currentUser, properties, leases, workOrders, documents, units, language } = useApp();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [history, setHistory] = useState<{ role: 'user' | 'assistant'; text: string }[]>([]);

  // Build strictly role-scoped verified operational context
  const verifiedContext = useMemo(() => {
    const scopedProps = filterPropertiesByRole(properties, currentUser);
    const propIds = scopedProps.map((p) => p.id);
    const scopedLeases = leases.filter((l) =>
      currentUser.role === 'tenant' ? l.tenantId === currentUser.tenantId : propIds.includes(l.propertyId)
    );
    const scopedWo = workOrders.filter((w) =>
      currentUser.role === 'tenant'
        ? w.tenantId === currentUser.tenantId
        : currentUser.role === 'maintenance_provider'
        ? w.assignedVendorId === currentUser.vendorId
        : propIds.includes(w.propertyId)
    );
    const scopedDocs = documents.filter((d) => d.allowedRoles.includes(currentUser.role));
    const scopedVacant = units.filter((u) => u.status === 'Vacant' && propIds.includes(u.propertyId));

    return JSON.stringify(
      {
        activeRole: currentUser.role,
        accessibleProperties: scopedProps.map((p) => ({
          id: p.id,
          name: p.name,
          country: p.country,
          currency: p.currency,
          totalUnits: p.totalUnits,
          occupiedUnits: p.occupiedUnits,
          vacantUnits: p.vacantUnits,
          occupancyRate: p.occupancyRate,
        })),
        vacantUnits: scopedVacant.map((u) => ({
          propertyId: u.propertyId,
          unit: u.unitNumber,
          vacantSince: u.vacantSince,
          monthlyRent: u.monthlyRent,
          currency: u.currency,
        })),
        leases: scopedLeases.map((l) => ({
          contractRef: l.contractRef,
          propertyId: l.propertyId,
          unit: l.unitNumber,
          endDate: l.endDate,
          status: l.status,
          monthlyRent: l.monthlyRent,
          currency: l.currency,
        })),
        maintenanceWorkOrders: scopedWo.map((w) => ({
          id: w.id,
          propertyId: w.propertyId,
          unit: w.unitNumber,
          category: w.category,
          priority: w.priority,
          status: w.status,
        })),
        documentsCount: scopedDocs.length,
      },
      null,
      2
    );
  }, [currentUser, properties, leases, workOrders, documents, units]);

  const samplePrompts =
    language === 'ar'
      ? [
          'ما هي العقود التي تنتهي خلال 60 يوماً؟',
          'اعرض طلبات الصيانة المفتوحة حسب الأولوية.',
          'ما هي الوحدات الشاغرة المتاحة حالياً؟',
        ]
      : [
          'Which leases expire in the next 60 days?',
          'Show all unresolved maintenance requests and their status.',
          'Which units are currently vacant and since when?',
          'Summarise my accessible property portfolio occupancy.',
        ];

  const handleAsk = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;
    setLoading(true);
    setErrorText(null);
    setHistory((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuery('');

    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: trimmed,
          language,
          role: currentUser.role,
          contextSummary: verifiedContext,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorText(data.error ?? 'AI service returned an error.');
      } else {
        setHistory((prev) => [...prev, { role: 'assistant', text: data.answer }]);
      }
    } catch {
      setErrorText('Network error contacting AI Operations server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-display font-bold text-[#17283F]">
          {language === 'ar' ? 'المساعد الذكي للعمليات العقارية' : 'Multilingual AI Operations Assistant'}
        </h2>
        <p className="text-xs text-[#68778B] mt-0.5">
          Grounded strictly in your role-permitted records · Cannot approve legal contracts, payments, or vendor selections
        </p>
      </div>

      <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {samplePrompts.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => handleAsk(sp)}
              disabled={loading}
              className="px-3 py-1.5 text-xs font-medium bg-[#F5F6F8] hover:bg-[#E5EAF0] text-[#142B49] rounded-xl transition-colors"
            >
              {sp}
            </button>
          ))}
        </div>

        <div className="space-y-3 min-h-[240px] max-h-[420px] overflow-y-auto p-4 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0]">
          {history.length === 0 ? (
            <div className="text-center py-12 text-xs text-[#68778B] space-y-2">
              <Bot className="w-7 h-7 mx-auto text-[#142B49]" />
              <p>
                Ask an operational question in English or Arabic. Responses respect your active role ({currentUser.role.replace('_', ' ')}).
              </p>
            </div>
          ) : (
            history.map((msg, i) => (
              <div
                key={i}
                className={`p-3.5 rounded-xl text-xs whitespace-pre-wrap leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#142B49] text-white ms-auto max-w-xl'
                    : 'bg-white border border-[#E5EAF0] text-[#17283F] max-w-2xl'
                }`}
              >
                {msg.text}
              </div>
            ))
          )}
          {loading && (
            <div className="p-3.5 rounded-xl bg-white border border-[#E5EAF0] text-xs text-[#68778B] max-w-md animate-pulse">
              Analysing verified operational context...
            </div>
          )}
        </div>

        {errorText && (
          <div className="p-3 rounded-xl bg-[#D94B4B]/10 border border-[#D94B4B]/30 text-xs text-[#D94B4B]">
            {errorText}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleAsk(query);
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              language === 'ar'
                ? 'اسأل عن العقود، الصيانة، الوحدات الشاغرة...'
                : 'Ask about expiring leases, maintenance tickets, vacant units...'
            }
            className="flex-1 px-4 py-2.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-xl focus:outline-none focus:border-[#142B49]"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="px-4 py-2.5 text-xs font-semibold bg-[#142B49] text-white rounded-xl hover:bg-[#203B5C] disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>

        <div className="text-[11px] text-[#68778B] flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#142B49]" />
          <span>RBAC Enforcement: Human approval required for all contract, payment, and vendor decisions.</span>
        </div>
      </div>
    </div>
  );
};
