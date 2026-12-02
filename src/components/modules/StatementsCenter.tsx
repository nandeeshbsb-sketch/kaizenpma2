import React, { useMemo, useState } from 'react';
import { Calendar, CalendarRange, Download, FilePlus2, Printer } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { formatCurrency } from '../../i18n/translations';
import {
  buildTenantLedgerStatement,
  computeFinancialSummaryByCurrency,
  filterPropertiesByRole,
} from '../../services/pmaRepository';
import { triggerPdfDownload } from '../../utils/pdfExport';
import { StatusText } from '../ui/Primitives';
import type { CurrencyCode } from '../../types/pma';

const MONTHS_2026 = [
  '2026-01',
  '2026-02',
  '2026-03',
  '2026-04',
  '2026-05',
  '2026-06',
  '2026-07',
  '2026-08',
  '2026-09',
  '2026-10',
  '2026-11',
  '2026-12',
];

export const StatementsCenter: React.FC = () => {
  const { currentUser, ledger, properties, language, addDocumentRecord, addToast } = useApp();
  const isTenant = currentUser.role === 'tenant';

  const [statementType, setStatementType] = useState<'tenant' | 'owner' | 'cashflow'>(
    isTenant ? 'tenant' : 'owner'
  );
  const [periodMode, setPeriodMode] = useState<'monthly' | 'yearly'>('monthly');
  const [selectedYear, setSelectedYear] = useState<string>('2026');
  const [selectedMonth, setSelectedMonth] = useState<string>('2026-11');
  const [selectedCurrency, setSelectedCurrency] = useState<CurrencyCode>('QAR');
  const [selectedPropertyId, setSelectedPropertyId] = useState<string>('All');

  const tenantStatement = useMemo(
    () => buildTenantLedgerStatement(ledger, currentUser.tenantId ?? 'TEN-001', selectedYear),
    [ledger, currentUser.tenantId, selectedYear]
  );

  const selectedMonthRow =
    tenantStatement.rows.find((r) => r.periodMonth === selectedMonth) ?? tenantStatement.rows[0];

  const permittedProps = useMemo(
    () => filterPropertiesByRole(properties, currentUser).filter((p) => p.currency === selectedCurrency),
    [properties, currentUser, selectedCurrency]
  );

  const scopedPropertyIds = useMemo(() => {
    if (selectedPropertyId !== 'All' && permittedProps.some((p) => p.id === selectedPropertyId)) {
      return [selectedPropertyId];
    }
    return permittedProps.map((p) => p.id);
  }, [permittedProps, selectedPropertyId]);

  const ownerMonthlySummary = useMemo(() => {
    const scoped = ledger.filter(
      (l) =>
        l.currency === selectedCurrency &&
        scopedPropertyIds.includes(l.propertyId) &&
        l.periodMonth === selectedMonth
    );
    return {
      summary: computeFinancialSummaryByCurrency(scoped, selectedCurrency),
      transactions: scoped,
    };
  }, [ledger, selectedCurrency, scopedPropertyIds, selectedMonth]);

  const ownerYearlyRows = useMemo(() => {
    return MONTHS_2026.map((m) => {
      const monthCode = m.replace('2026', selectedYear);
      const monthLedger = ledger.filter(
        (l) =>
          l.currency === selectedCurrency &&
          scopedPropertyIds.includes(l.propertyId) &&
          l.periodMonth === monthCode
      );
      const s = computeFinancialSummaryByCurrency(monthLedger, selectedCurrency);
      return {
        periodMonth: monthCode,
        ...s,
        txCount: monthLedger.length,
      };
    });
  }, [ledger, selectedCurrency, scopedPropertyIds, selectedYear]);

  const ownerYearlyTotals = useMemo(() => {
    const scoped = ledger.filter(
      (l) =>
        l.currency === selectedCurrency &&
        scopedPropertyIds.includes(l.propertyId) &&
        l.periodMonth.startsWith(selectedYear)
    );
    return {
      summary: computeFinancialSummaryByCurrency(scoped, selectedCurrency),
      transactions: scoped,
    };
  }, [ledger, selectedCurrency, scopedPropertyIds, selectedYear]);

  const handleDownloadStatementPdf = (title: string, fileSlug: string, lines: string[]) => {
    triggerPdfDownload(`${fileSlug}.pdf`, title, [
      'DEMONSTRATION DATA — NOT A LEGAL DOCUMENT OR FINANCIAL RECORD',
      ...lines,
    ]);
    addToast('success', `Generated & downloaded PDF: ${title}`);
  };

  const handleSaveToVault = (title: string) => {
    const targetPropId =
      selectedPropertyId !== 'All'
        ? selectedPropertyId
        : permittedProps[0]?.id ?? currentUser.assignedPropertyIds[0] ?? 'QAT-PROP-001';
    addDocumentRecord({
      name: title,
      category: 'Rental statements',
      documentScope: statementType === 'tenant' ? 'Tenant Document' : 'Owner Document',
      propertyId: targetPropId,
      unitId: statementType === 'tenant' ? 'UNIT-WB-1402' : undefined,
      relatedUser: currentUser.name,
      status: 'Approved',
      fileType: 'PDF',
      allowedRoles: ['company_admin', 'property_agent', 'owner', 'tenant'],
      templateKey: periodMode === 'monthly' ? 'monthly_statement' : 'yearly_statement',
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-display font-bold text-[#17283F]">
            Monthly & Yearly Financial Statements
          </h2>
          <p className="text-xs text-[#68778B] mt-0.5">
            Generated dynamically Monthly-wise & Yearly-wise from reconciled ledger rows · Isolated by QAR / AED
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Statement Type Tabs */}
          <div className="flex flex-wrap gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
            <button
              type="button"
              onClick={() => setStatementType('tenant')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                statementType === 'tenant' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
              }`}
            >
              Tenant Statement
            </button>
            {!isTenant && (
              <>
                <button
                  type="button"
                  onClick={() => setStatementType('owner')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                    statementType === 'owner' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                  }`}
                >
                  Owner Financial
                </button>
                <button
                  type="button"
                  onClick={() => setStatementType('cashflow')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg ${
                    statementType === 'cashflow' ? 'bg-[#142B49] text-white' : 'text-[#68778B]'
                  }`}
                >
                  Cash-Flow
                </button>
              </>
            )}
          </div>

          {/* Monthly-wise vs Yearly-wise Mode Toggle */}
          <div className="flex gap-1 p-1 bg-white border border-[#E5EAF0] rounded-xl">
            <button
              type="button"
              onClick={() => setPeriodMode('monthly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 ${
                periodMode === 'monthly' ? 'bg-[#C5A46D] text-[#142B49]' : 'text-[#68778B]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Monthly-wise</span>
            </button>
            <button
              type="button"
              onClick={() => setPeriodMode('yearly')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg inline-flex items-center gap-1.5 ${
                periodMode === 'yearly' ? 'bg-[#C5A46D] text-[#142B49]' : 'text-[#68778B]'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>Yearly-wise</span>
            </button>
          </div>
        </div>
      </div>

      {/* Disclaimer Banner */}
      <div className="px-4 py-2.5 rounded-xl bg-[#142B49]/5 border border-[#142B49]/15 text-xs font-semibold text-[#142B49]">
        DEMONSTRATION DATA — NOT A LEGAL DOCUMENT OR FINANCIAL RECORD
      </div>

      {/* TENANT STATEMENT: MONTHLY-WISE OR YEARLY-WISE */}
      {statementType === 'tenant' && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E5EAF0]">
            <div>
              <div className="text-xs font-mono-data text-[#68778B]">
                {periodMode === 'monthly'
                  ? `Statement ID: STMT-M-${selectedMonth}-WB1402`
                  : `Annual Statement ID: STMT-Y-${selectedYear}-WB1402`}
              </div>
              <h3 className="text-lg font-display font-bold text-[#17283F] mt-0.5">
                {periodMode === 'monthly'
                  ? `Monthly Tenant Statement (${selectedMonth}) — West Bay Residences (Unit WB-1402)`
                  : `Yearly Tenant Statement (FY ${selectedYear}) — West Bay Residences (Unit WB-1402)`}
              </h3>
              <p className="text-xs text-[#68778B]">
                Tenant: Tariq Al-Mansoori (Demo) · Currency: QAR
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              {periodMode === 'monthly' ? (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="Select statement month"
                  className="px-3 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg"
                >
                  {tenantStatement.rows.map((r) => (
                    <option key={r.periodMonth} value={r.periodMonth}>
                      {r.periodMonth}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  aria-label="Select statement year"
                  className="px-3 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg"
                >
                  <option value="2026">FY 2026</option>
                  <option value="2025">FY 2025</option>
                </select>
              )}

              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-1.5 text-xs font-semibold border border-[#E5EAF0] rounded-lg inline-flex items-center gap-1"
              >
                <Printer className="w-3.5 h-3.5" /> Print
              </button>

              {!isTenant && (
                <button
                  type="button"
                  onClick={() =>
                    handleSaveToVault(
                      periodMode === 'monthly'
                        ? `Monthly Tenant Statement — ${selectedMonth} (Unit WB-1402)`
                        : `Yearly Tenant Statement — FY ${selectedYear} (Unit WB-1402)`
                    )
                  }
                  className="px-3 py-1.5 text-xs font-semibold border border-[#142B49] text-[#142B49] rounded-lg inline-flex items-center gap-1"
                >
                  <FilePlus2 className="w-3.5 h-3.5" /> Save to Vault
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  if (periodMode === 'monthly' && selectedMonthRow) {
                    handleDownloadStatementPdf(
                      `Monthly Tenant Statement (${selectedMonthRow.periodMonth})`,
                      `Monthly_Tenant_Statement_${selectedMonthRow.periodMonth}`,
                      [
                        `Statement ID: STMT-M-${selectedMonthRow.periodMonth}-WB1402`,
                        'Property: QAT-PROP-001 (West Bay Residences) | Unit: WB-1402',
                        `Opening Balance: QAR ${selectedMonthRow.openingBalance.toFixed(2)}`,
                        `Monthly Rent Charge: QAR ${selectedMonthRow.rentCharge.toFixed(2)}`,
                        `Approved Maintenance: QAR ${selectedMonthRow.approvedCharges.toFixed(2)}`,
                        `Payment Received: QAR ${selectedMonthRow.paymentReceived.toFixed(2)}`,
                        `Closing Balance: QAR ${selectedMonthRow.closingBalance.toFixed(2)}`,
                        `Due Date: ${selectedMonthRow.dueDate} | Payment Date: ${selectedMonthRow.paymentDate}`,
                        `Status: ${selectedMonthRow.status} | Ref: ${selectedMonthRow.transactionRef} / ${selectedMonthRow.receiptRef}`,
                      ]
                    );
                  } else {
                    handleDownloadStatementPdf(
                      `Yearly Tenant Statement (FY ${selectedYear})`,
                      `Yearly_Tenant_Statement_${selectedYear}`,
                      [
                        `Property: QAT-PROP-001 (West Bay Residences) | Unit: WB-1402 | FY ${selectedYear}`,
                        `Annual Rent Billed: QAR ${tenantStatement.annualBilled.toFixed(2)}`,
                        `Annual Payments Received: QAR ${tenantStatement.annualPaid.toFixed(2)}`,
                        `Annual Closing Balance: QAR ${tenantStatement.annualClosing.toFixed(2)}`,
                        '--- Monthly Ledger Breakdown ---',
                        ...tenantStatement.rows.map(
                          (r) =>
                            `${r.periodMonth} | Billed: QAR ${r.rentCharge.toFixed(2)} | Paid: QAR ${r.paymentReceived.toFixed(2)} | Closing: QAR ${r.closingBalance.toFixed(2)} | Ref: ${r.receiptRef}`
                        ),
                      ]
                    );
                  }
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#142B49] text-white rounded-lg inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Generate PDF
              </button>
            </div>
          </div>

          {periodMode === 'monthly' && selectedMonthRow ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 text-xs tabular-nums">
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Opening Balance</div>
                  <div className="text-base font-bold text-[#17283F] mt-1">
                    {formatCurrency(selectedMonthRow.openingBalance, 'QAR', language)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Monthly Rent Charge</div>
                  <div className="text-base font-bold text-[#17283F] mt-1">
                    {formatCurrency(selectedMonthRow.rentCharge, 'QAR', language)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Approved Maintenance</div>
                  <div className="text-base font-bold text-[#17283F] mt-1">
                    {formatCurrency(selectedMonthRow.approvedCharges, 'QAR', language)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Payment Received</div>
                  <div className="text-base font-bold text-[#21966A] mt-1">
                    {formatCurrency(selectedMonthRow.paymentReceived, 'QAR', language)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#142B49] text-white">
                  <div className="text-white/75">Closing Balance</div>
                  <div className="text-base font-bold mt-1">
                    {formatCurrency(selectedMonthRow.closingBalance, 'QAR', language)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#68778B] pt-2 border-t border-[#E5EAF0]">
                <span>
                  Due Date: {selectedMonthRow.dueDate} · Payment Date: {selectedMonthRow.paymentDate} · Txn:{' '}
                  <span className="font-mono-data">{selectedMonthRow.transactionRef}</span> · Receipt:{' '}
                  <span className="font-mono-data">{selectedMonthRow.receiptRef}</span>
                </span>
                <StatusText status={selectedMonthRow.status} />
              </div>
            </>
          ) : periodMode === 'yearly' && tenantStatement.rows.length > 0 ? (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs tabular-nums">
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Annual Rent Billed</div>
                  <div className="text-base font-bold text-[#17283F] mt-1">
                    {formatCurrency(tenantStatement.annualBilled, 'QAR', language)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Annual Payments</div>
                  <div className="text-base font-bold text-[#21966A] mt-1">
                    {formatCurrency(tenantStatement.annualPaid, 'QAR', language)}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Approved Charges / Credits</div>
                  <div className="text-base font-bold text-[#17283F] mt-1">QAR 0.00 / QAR 0.00</div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#142B49] text-white">
                  <div className="text-white/75">Annual Closing Balance</div>
                  <div className="text-base font-bold mt-1">
                    {formatCurrency(tenantStatement.annualClosing, 'QAR', language)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto border border-[#E5EAF0] rounded-xl">
                <table className="w-full text-xs tabular-nums">
                  <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                    <tr>
                      <th className="py-2 px-3 text-start">Period</th>
                      <th className="py-2 px-3 text-end">Opening</th>
                      <th className="py-2 px-3 text-end">Rent Billed</th>
                      <th className="py-2 px-3 text-end">Paid</th>
                      <th className="py-2 px-3 text-end">Closing</th>
                      <th className="py-2 px-3 text-start">Receipt Ref</th>
                      <th className="py-2 px-3 text-start">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0]">
                    {tenantStatement.rows.map((r) => (
                      <tr key={r.periodMonth}>
                        <td className="py-2 px-3 font-mono-data">{r.periodMonth}</td>
                        <td className="py-2 px-3 text-end">{formatCurrency(r.openingBalance, 'QAR', language)}</td>
                        <td className="py-2 px-3 text-end">{formatCurrency(r.rentCharge, 'QAR', language)}</td>
                        <td className="py-2 px-3 text-end text-[#21966A] font-semibold">
                          {formatCurrency(r.paymentReceived, 'QAR', language)}
                        </td>
                        <td className="py-2 px-3 text-end font-semibold">
                          {formatCurrency(r.closingBalance, 'QAR', language)}
                        </td>
                        <td className="py-2 px-3 font-mono-data text-[#68778B]">{r.receiptRef}</td>
                        <td className="py-2 px-3">
                          <StatusText status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="py-8 text-center text-xs text-[#68778B]">
              No reconciled ledger rows recorded for FY {selectedYear}.
            </div>
          )}
        </div>
      )}

      {/* OWNER FINANCIAL & CASHFLOW STATEMENT: MONTHLY-WISE & YEARLY-WISE */}
      {!isTenant && (statementType === 'owner' || statementType === 'cashflow') && (
        <div className="bg-white border border-[#E5EAF0] rounded-2xl p-6 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#E5EAF0]">
            <div>
              <h3 className="text-lg font-display font-bold text-[#17283F]">
                {periodMode === 'monthly'
                  ? `Monthly ${statementType === 'owner' ? 'Owner Financial' : 'Cash-Flow'} Statement (${selectedMonth} · ${selectedCurrency})`
                  : `Yearly ${statementType === 'owner' ? 'Owner Financial' : 'Cash-Flow'} Statement (FY ${selectedYear} · ${selectedCurrency})`}
              </h3>
              <p className="text-xs text-[#68778B]">
                Separates Rent Billed from Cash Collected · Reconciles Opening + Receipts − Expenses = Net Cash Movement
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <select
                value={selectedPropertyId}
                onChange={(e) => setSelectedPropertyId(e.target.value)}
                aria-label="Filter statement property"
                className="px-3 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg"
              >
                <option value="All">All {selectedCurrency} Properties ({permittedProps.length})</option>
                {permittedProps.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.id} — {p.name}
                  </option>
                ))}
              </select>

              {periodMode === 'monthly' ? (
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  aria-label="Select monthly period"
                  className="px-3 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg"
                >
                  {MONTHS_2026.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              ) : (
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  aria-label="Select yearly period"
                  className="px-3 py-1.5 text-xs bg-[#F5F6F8] border border-[#E5EAF0] rounded-lg"
                >
                  <option value="2026">FY 2026</option>
                  <option value="2025">FY 2025</option>
                </select>
              )}

              {(['QAR', 'AED'] as CurrencyCode[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    setSelectedCurrency(c);
                    setSelectedPropertyId('All');
                  }}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                    selectedCurrency === c
                      ? 'bg-[#142B49] text-white border-[#142B49]'
                      : 'border-[#E5EAF0] text-[#68778B]'
                  }`}
                >
                  {c}
                </button>
              ))}

              <button
                type="button"
                onClick={() =>
                  handleSaveToVault(
                    `${periodMode === 'monthly' ? `Monthly (${selectedMonth})` : `Yearly (FY ${selectedYear})`} ${
                      statementType === 'owner' ? 'Owner Financial' : 'Cash-Flow'
                    } Statement (${selectedCurrency})`
                  )
                }
                className="px-3 py-1.5 text-xs font-semibold border border-[#142B49] text-[#142B49] rounded-lg inline-flex items-center gap-1"
              >
                <FilePlus2 className="w-3.5 h-3.5" /> Save to Vault
              </button>

              <button
                type="button"
                onClick={() => {
                  const activeSummary =
                    periodMode === 'monthly' ? ownerMonthlySummary.summary : ownerYearlyTotals.summary;
                  const periodLabel = periodMode === 'monthly' ? selectedMonth : `FY_${selectedYear}`;
                  handleDownloadStatementPdf(
                    `${periodMode === 'monthly' ? 'Monthly' : 'Yearly'} ${statementType.toUpperCase()} Statement (${periodLabel} · ${selectedCurrency})`,
                    `${periodMode}_${statementType}_statement_${periodLabel}_${selectedCurrency}`,
                    [
                      `Period: ${periodLabel} | Currency: ${selectedCurrency}`,
                      `Properties Scope: ${selectedPropertyId === 'All' ? `All (${scopedPropertyIds.join(', ')})` : selectedPropertyId}`,
                      `Rent Billed: ${selectedCurrency} ${activeSummary.rentBilled.toLocaleString()}`,
                      `Cash Collected: ${selectedCurrency} ${activeSummary.rentCollected.toLocaleString()}`,
                      `Outstanding Rent: ${selectedCurrency} ${activeSummary.outstandingRent.toLocaleString()}`,
                      `Operating Expenses: ${selectedCurrency} ${activeSummary.operatingExpenses.toLocaleString()}`,
                      `Maintenance Expenses: ${selectedCurrency} ${activeSummary.maintenanceExpenses.toLocaleString()}`,
                      `Closing Net Operating Cash: ${selectedCurrency} ${activeSummary.netOperatingIncome.toLocaleString()}`,
                    ]
                  );
                }}
                className="px-3.5 py-1.5 text-xs font-semibold bg-[#142B49] text-white rounded-lg inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" /> Generate PDF
              </button>
            </div>
          </div>

          {periodMode === 'monthly' ? (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Period</div>
                  <div className="font-bold text-[#17283F] mt-1 font-mono-data">{selectedMonth}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Rent Billed</div>
                  <div className="font-bold text-[#17283F] mt-1">
                    {formatCurrency(ownerMonthlySummary.summary.rentBilled, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Cash Collected</div>
                  <div className="font-bold text-[#21966A] mt-1">
                    {formatCurrency(ownerMonthlySummary.summary.rentCollected, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Operating Exp.</div>
                  <div className="font-bold text-[#17283F] mt-1">
                    {formatCurrency(ownerMonthlySummary.summary.operatingExpenses, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Maintenance Exp.</div>
                  <div className="font-bold text-[#17283F] mt-1">
                    {formatCurrency(ownerMonthlySummary.summary.maintenanceExpenses, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#142B49] text-white">
                  <div className="text-white/75">Monthly Net Cash</div>
                  <div className="font-bold mt-1">
                    {formatCurrency(ownerMonthlySummary.summary.netOperatingIncome, selectedCurrency, language)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto border border-[#E5EAF0] rounded-xl">
                <table className="w-full text-xs tabular-nums">
                  <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                    <tr>
                      <th className="py-2 px-3 text-start">Date</th>
                      <th className="py-2 px-3 text-start">Property / Unit</th>
                      <th className="py-2 px-3 text-start">Type</th>
                      <th className="py-2 px-3 text-start">Description</th>
                      <th className="py-2 px-3 text-end">Billed</th>
                      <th className="py-2 px-3 text-end">Paid / Settled</th>
                      <th className="py-2 px-3 text-start">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0]">
                    {ownerMonthlySummary.transactions.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 text-center text-[#68778B]">
                          No reconciled {selectedCurrency} entries for {selectedMonth}.
                        </td>
                      </tr>
                    ) : (
                      ownerMonthlySummary.transactions.map((tx) => (
                        <tr key={tx.id}>
                          <td className="py-2 px-3 font-mono-data">{tx.date}</td>
                          <td className="py-2 px-3 font-mono-data">
                            {tx.propertyId} · {tx.unitNumber}
                          </td>
                          <td className="py-2 px-3">{tx.type}</td>
                          <td className="py-2 px-3 text-[#68778B]">{tx.description}</td>
                          <td className="py-2 px-3 text-end">
                            {formatCurrency(tx.amountBilled, tx.currency, language)}
                          </td>
                          <td className="py-2 px-3 text-end font-semibold text-[#17283F]">
                            {formatCurrency(tx.amountPaid, tx.currency, language)}
                          </td>
                          <td className="py-2 px-3">
                            <StatusText status={tx.status} />
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-3 text-xs tabular-nums">
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Fiscal Year</div>
                  <div className="font-bold text-[#17283F] mt-1 font-mono-data">FY {selectedYear}</div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Annual Rent Billed</div>
                  <div className="font-bold text-[#17283F] mt-1">
                    {formatCurrency(ownerYearlyTotals.summary.rentBilled, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Annual Collected</div>
                  <div className="font-bold text-[#21966A] mt-1">
                    {formatCurrency(ownerYearlyTotals.summary.rentCollected, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Operating Exp.</div>
                  <div className="font-bold text-[#17283F] mt-1">
                    {formatCurrency(ownerYearlyTotals.summary.operatingExpenses, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F6F8]">
                  <div className="text-[#68778B]">Maintenance Exp.</div>
                  <div className="font-bold text-[#17283F] mt-1">
                    {formatCurrency(ownerYearlyTotals.summary.maintenanceExpenses, selectedCurrency, language)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#142B49] text-white">
                  <div className="text-white/75">Annual Net Cash</div>
                  <div className="font-bold mt-1">
                    {formatCurrency(ownerYearlyTotals.summary.netOperatingIncome, selectedCurrency, language)}
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto border border-[#E5EAF0] rounded-xl">
                <table className="w-full text-xs tabular-nums">
                  <thead className="bg-[#F5F6F8] text-[#68778B] border-b border-[#E5EAF0]">
                    <tr>
                      <th className="py-2 px-3 text-start">Month</th>
                      <th className="py-2 px-3 text-end">Rent Billed</th>
                      <th className="py-2 px-3 text-end">Collected</th>
                      <th className="py-2 px-3 text-end">Outstanding</th>
                      <th className="py-2 px-3 text-end">OpEx & Maint.</th>
                      <th className="py-2 px-3 text-end">Net Cash Movement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5EAF0]">
                    {ownerYearlyRows.map((row) => (
                      <tr key={row.periodMonth} className={row.txCount > 0 ? 'bg-white' : 'bg-[#F5F6F8]/40 text-[#68778B]'}>
                        <td className="py-2 px-3 font-mono-data font-semibold">{row.periodMonth}</td>
                        <td className="py-2 px-3 text-end">{formatCurrency(row.rentBilled, selectedCurrency, language)}</td>
                        <td className="py-2 px-3 text-end text-[#21966A] font-semibold">
                          {formatCurrency(row.rentCollected, selectedCurrency, language)}
                        </td>
                        <td className="py-2 px-3 text-end text-[#D94B4B]">
                          {formatCurrency(row.outstandingRent, selectedCurrency, language)}
                        </td>
                        <td className="py-2 px-3 text-end">
                          {formatCurrency(row.operatingExpenses + row.maintenanceExpenses, selectedCurrency, language)}
                        </td>
                        <td className="py-2 px-3 text-end font-bold text-[#142B49]">
                          {formatCurrency(row.netOperatingIncome, selectedCurrency, language)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
