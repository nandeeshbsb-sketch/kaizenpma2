import React, { useState } from 'react';
import {
  Link2,
  Plus,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import { StatusText } from '../ui/Primitives';
import type { CRMLead, IncidentState } from '../../types/pma';

export const AdminGovernanceHub: React.FC<{
  section: 'crm' | 'crmEntitlements' | 'companySettings' | 'softwareHealth';
}> = ({ section }) => {
  const {
    currentUser,
    crmEntitlements,
    toggleCrmEntitlement,
    leads,
    addLead,
    updateLeadStage,
    properties,
    healthServices,
    incidents,
    updateIncidentState,
    integrations,
    language,
    addToast,
  } = useApp();

  const [leadForm, setLeadForm] = useState({
    name: '',
    email: '',
    phone: '',
    propertyId: 'QAT-PROP-001',
    budget: 7000,
  });
  const [incidentComment, setIncidentComment] = useState<Record<string, string>>({});

  if (section === 'crm') {
    const stages: CRMLead['stage'][] = [
      'New Enquiry',
      'Qualified',
      'Viewing Scheduled',
      'Offer Made',
      'Negotiation',
      'Lease Completed',
    ];
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">CRM Pipeline (Entitled Workspace)</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Administrator-controlled optional module · Tracks enquiries, qualifications, viewings, and conversion
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!leadForm.name.trim() || !leadForm.email.includes('@')) {
              addToast('error', 'Lead name and valid email are required.');
              return;
            }
            const p = properties.find((x) => x.id === leadForm.propertyId);
            addLead({
              name: leadForm.name,
              email: leadForm.email,
              phone: leadForm.phone || '+974 5500 0000',
              propertyId: leadForm.propertyId,
              source: 'Direct Portal',
              stage: 'New Enquiry',
              assignedAgentId: currentUser.id,
              nextFollowUp: '2026-11-30',
              proposedBudget: leadForm.budget,
              currency: p?.currency ?? 'QAR',
              notes: 'Added via CRM workspace.',
            });
            setLeadForm({ ...leadForm, name: '', email: '', phone: '' });
          }}
          className="bg-white border border-[#E5EAF0] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end"
        >
          <div>
            <label className="block font-medium mb-1">Lead Name</label>
            <input
              type="text"
              value={leadForm.name}
              onChange={(e) => setLeadForm({ ...leadForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Email</label>
            <input
              type="email"
              value={leadForm.email}
              onChange={(e) => setLeadForm({ ...leadForm, email: e.target.value })}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <div>
            <label className="block font-medium mb-1">Property</label>
            <select
              value={leadForm.propertyId}
              onChange={(e) => setLeadForm({ ...leadForm, propertyId: e.target.value })}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            >
              {properties.map((p) => (
                <option key={p.id} value={p.id}>{p.id} · {p.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium mb-1">Monthly Budget</label>
            <input
              type="number"
              value={leadForm.budget}
              onChange={(e) => setLeadForm({ ...leadForm, budget: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#E5EAF0] rounded-xl"
            />
          </div>
          <button
            type="submit"
            className="py-2 px-4 bg-[#142B49] text-white font-semibold rounded-xl hover:bg-[#203B5C] inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Lead
          </button>
        </form>

        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
          {stages.map((stage) => {
            const stageLeads = leads.filter((l) => l.stage === stage);
            return (
              <div key={stage} className="bg-white border border-[#E5EAF0] rounded-2xl p-3 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#17283F] pb-2 border-b border-[#E5EAF0]">
                  <span className="truncate">{stage}</span>
                  <span className="font-mono-data text-[#68778B]">{stageLeads.length}</span>
                </div>
                {stageLeads.map((l) => (
                  <div key={l.id} className="p-2.5 rounded-xl bg-[#F5F6F8] border border-[#E5EAF0] text-[11px] space-y-1.5">
                    <div className="font-semibold text-[#17283F] truncate">{l.name}</div>
                    <div className="text-[#68778B] truncate">{l.propertyId}</div>
                    <div className="font-semibold text-[#142B49] tabular-nums">
                      {formatCurrency(l.proposedBudget, l.currency, language)}
                    </div>
                    <select
                      value={l.stage}
                      onChange={(e) => updateLeadStage(l.id, e.target.value as CRMLead['stage'])}
                      className="w-full px-2 py-1 bg-white border border-[#E5EAF0] rounded-lg text-[11px]"
                    >
                      {stages.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  if (section === 'crmEntitlements') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">CRM Entitlement Control</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Enable or disable optional CRM workspace access for selected Property Agents and Owners
          </p>
        </div>

        <div className="space-y-3">
          {crmEntitlements.map((ent) => (
            <div key={ent.userId} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-sm text-[#17283F]">{ent.userName}</div>
                <div className="text-[#68778B]">
                  Role: {ent.role === 'property_agent' ? 'Property Agent' : 'Owner'} · Enabled:{' '}
                  {ent.enabledDate ?? 'Not enabled'} · Expiry: {ent.expiryDate ?? '—'}
                </div>
                <div className="text-[11px] text-[#68778B]">
                  Latest audit: {ent.history[0]?.action} ({ent.history[0]?.date}) by {ent.history[0]?.by}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <StatusText status={ent.enabled ? 'Active' : 'Disabled'} />
                <button
                  type="button"
                  onClick={() => toggleCrmEntitlement(ent.userId)}
                  className={`px-4 py-2 font-semibold rounded-xl transition-colors ${
                    ent.enabled
                      ? 'bg-[#D94B4B]/10 text-[#D94B4B] hover:bg-[#D94B4B]/20'
                      : 'bg-[#142B49] text-white hover:bg-[#203B5C]'
                  }`}
                >
                  {ent.enabled ? 'Disable CRM' : 'Enable CRM'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'companySettings') {
    return (
      <div className="space-y-6">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">Company Management & Integration Hub</h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Regional branches, currency settings, and external integration readiness (no secret credentials exposed)
          </p>
        </div>

        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div>
            <div className="text-[#68778B]">Operating Entity</div>
            <div className="font-bold text-[#17283F] mt-0.5">Kaizen Property Operations LLC (Demo)</div>
          </div>
          <div>
            <div className="text-[#68778B]">Branches & Timezones</div>
            <div className="font-semibold text-[#17283F] mt-0.5">Doha (AST UTC+3) · Dubai (GST UTC+4)</div>
          </div>
          <div>
            <div className="text-[#68778B]">Supported Currencies</div>
            <div className="font-semibold text-[#17283F] mt-0.5">QAR (Qatar) · AED (UAE) — Strictly Isolated</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {integrations.map((intg) => (
            <div key={intg.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-[#17283F] flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#142B49]" />
                  <span>{intg.name}</span>
                </div>
                <StatusText status={intg.status} />
              </div>
              <div className="text-[#68778B]">
                Category: {intg.category} · Scopes: {intg.scopes.join(', ')}
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-[#E5EAF0]">
                <span className="text-[#68778B]">
                  Last Sync: {intg.lastSync ?? 'Not connected'} · Webhook: {intg.webhookConfigured ? 'Ready' : 'Unconfigured'}
                </span>
                <button
                  type="button"
                  onClick={() => addToast('info', `${intg.name}: External credentials must be set securely on server.`)}
                  className="px-3 py-1 font-semibold border border-[#E5EAF0] rounded-lg hover:border-[#142B49]"
                >
                  Configure
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // softwareHealth
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-display font-bold text-[#17283F]">Software Health & Incident Operations</h2>
        <p className="text-xs text-[#68778B] mt-0.5">
          Demonstration telemetry (secrets omitted) · Green: Healthy · Yellow: Warning · Red: Critical · Grey: Unknown
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {healthServices.map((svc) => (
          <div key={svc.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#17283F]">{svc.name}</span>
              <StatusText status={svc.status} />
            </div>
            <div className="text-[#68778B]">{svc.category} · {svc.note}</div>
            <div className="font-mono-data text-[11px] text-[#17283F] tabular-nums">
              Latency: {svc.latencyMs !== null ? `${svc.latencyMs} ms` : 'N/A'} · Uptime: {svc.uptimePercent}%
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-display font-bold text-[#17283F]">Operational Incidents</h3>
        {incidents.map((inc) => (
          <div key={inc.id} className="bg-white border border-[#E5EAF0] rounded-2xl p-5 space-y-3 text-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-mono-data text-[#68778B]">{inc.id} · {inc.detectedAt}</span>
                <h4 className="text-sm font-bold text-[#17283F] mt-0.5">{inc.title}</h4>
              </div>
              <StatusText status={inc.state} />
            </div>

            <div className="space-y-1.5 bg-[#F5F6F8] p-3 rounded-xl">
              {inc.comments.map((c, idx) => (
                <div key={idx}>
                  <strong>{c.author}</strong> ({c.date}): {c.text}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                placeholder="Add incident note..."
                value={incidentComment[inc.id] ?? ''}
                onChange={(e) => setIncidentComment({ ...incidentComment, [inc.id]: e.target.value })}
                className="flex-1 min-w-[200px] px-3 py-1.5 border border-[#E5EAF0] rounded-lg"
              />
              {(['Acknowledged', 'In Progress', 'Resolved', 'Closed'] as IncidentState[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    updateIncidentState(inc.id, st, incidentComment[inc.id]);
                    setIncidentComment({ ...incidentComment, [inc.id]: '' });
                  }}
                  className="px-3 py-1.5 font-semibold border border-[#E5EAF0] rounded-lg hover:bg-[#142B49] hover:text-white transition-colors"
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
