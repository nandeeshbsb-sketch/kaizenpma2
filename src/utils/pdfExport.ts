/**
 * Generates a valid single/multi-page PDF document (PDF 1.4) directly in the browser
 * for downloaded Tenancy Contracts and Monthly/Yearly Financial Statements.
 */
function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLine(text: string, maxChars = 88): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(' ');
  const out: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) out.push(current.trim());
      current = w;
    } else {
      current = current ? `${current} ${w}` : w;
    }
  }
  if (current.trim()) out.push(current.trim());
  return out;
}

export function buildPdfBlob(title: string, lines: string[]): Blob {
  const allLines: string[] = [title, '='.repeat(Math.min(72, Math.max(24, title.length))), ''];
  for (const raw of lines) {
    if (!raw.trim()) {
      allLines.push('');
    } else {
      allLines.push(...wrapLine(raw, 86));
    }
  }

  const linesPerPage = 46;
  const pages: string[][] = [];
  for (let i = 0; i < allLines.length; i += linesPerPage) {
    pages.push(allLines.slice(i, i + linesPerPage));
  }
  if (pages.length === 0) pages.push([title]);

  const objects: string[] = [];
  // 1: Catalog, 2: Pages, 3: Font
  const fontObjId = 3;
  const pageObjIds: number[] = [];
  const contentObjIds: number[] = [];

  let nextId = 4;
  for (let i = 0; i < pages.length; i++) {
    pageObjIds.push(nextId++);
    contentObjIds.push(nextId++);
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>\nendobj\n`
  );
  objects.push(
    `${fontObjId} 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n`
  );

  for (let i = 0; i < pages.length; i++) {
    const pageId = pageObjIds[i];
    const contentId = contentObjIds[i];
    const pageLines = pages[i];

    const streamOps: string[] = ['BT', '/F1 10 Tf', '50 760 Td', '14 TL'];
    pageLines.forEach((line, idx) => {
      const safe = escapePdfText(line);
      if (idx === 0) {
        streamOps.push(`(${safe}) Tj`);
      } else {
        streamOps.push(`T* (${safe}) Tj`);
      }
    });
    streamOps.push('ET');
    const stream = streamOps.join('\n');

    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 ${fontObjId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
    objects.push(
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
  }

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function triggerPdfDownload(fileName: string, title: string, lines: string[]): void {
  const safeName = fileName.toLowerCase().endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  const blob = buildPdfBlob(title, lines);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = safeName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadProfitabilityPdfReport(input: {
  scopeTitle: string;
  currency: 'QAR' | 'AED';
  periodLabel: string;
  scheduledIncome: number;
  collectedRevenue: number;
  outstandingRent: number;
  maintenanceCost: number;
  operatingExpenses: number;
  netOperatingIncome: number;
  occupancyRate: number;
  rows: {
    propertyId: string;
    propertyName: string;
    collected: number;
    expenses: number;
    noi: number;
    expenseRatio: number;
    vacancyLoss: number;
  }[];
}): void {
  const lines: string[] = [
    `Scope: ${input.scopeTitle}`,
    `Jurisdiction Currency: ${input.currency} (Isolated — No cross-currency mixing)`,
    `Reporting Period: ${input.periodLabel}`,
    `Generated: ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '',
    'PORTFOLIO SUMMARY (LEDGER-DERIVED)',
    '----------------------------------------------------------------',
    `Scheduled Rental Income : ${input.currency} ${input.scheduledIncome.toLocaleString()}`,
    `Actual Cash Collected   : ${input.currency} ${input.collectedRevenue.toLocaleString()}`,
    `Outstanding Rent        : ${input.currency} ${input.outstandingRent.toLocaleString()}`,
    `Maintenance Expenditure : ${input.currency} ${input.maintenanceCost.toLocaleString()}`,
    `Other Operating Costs   : ${input.currency} ${input.operatingExpenses.toLocaleString()}`,
    `Net Operating Income    : ${input.currency} ${input.netOperatingIncome.toLocaleString()}`,
    `Average Occupancy Rate  : ${input.occupancyRate.toFixed(1)}%`,
    '',
    'PROPERTY-LEVEL BREAKDOWN',
    '----------------------------------------------------------------',
    ...input.rows.map(
      (r) =>
        `${r.propertyId} | ${r.propertyName} | Collected: ${input.currency} ${r.collected.toLocaleString()} | Exp: ${input.currency} ${r.expenses.toLocaleString()} | NOI: ${input.currency} ${r.noi.toLocaleString()} | OER: ${r.expenseRatio.toFixed(1)}% | Vac Loss/mo: ${input.currency} ${r.vacancyLoss.toLocaleString()}`
    ),
    '',
    'Governance Notice: Derived exclusively from recorded ledger billing, receipts, and owner-approved vendor invoices. Security deposits held in trust are excluded from revenue.',
  ];
  triggerPdfDownload(
    `Kaizen_Profitability_${input.currency}_${Date.now().toString().slice(-5)}`,
    `KAIZEN PROPERTY PROFITABILITY REPORT (${input.currency})`,
    lines
  );
}

export function downloadConditionPassportPdf(input: {
  reportId: string;
  version: number;
  type: string;
  date: string;
  propertyName: string;
  unitNumber: string;
  ownerName: string;
  tenantName: string;
  inspectorName: string;
  workflowStatus: string;
  tenantAcknowledged: boolean;
  tenantAcknowledgedAt?: string;
  ownerReviewed: boolean;
  ownerReviewedAt?: string;
  items: {
    category: string;
    sectionGroup?: string;
    status: string;
    severity?: string;
    locationDetail?: string;
    comment: string;
    evidenceAdded: boolean;
    linkedWorkOrderId?: string;
  }[];
  tenantObservations?: {
    date: string;
    by: string;
    itemCategory: string;
    observationType: string;
    note: string;
  }[];
}): void {
  const lines: string[] = [
    `Report Reference : ${input.reportId} (Version v${input.version})`,
    `Inspection Type  : ${input.type}`,
    `Inspection Date  : ${input.date}`,
    `Property & Unit  : ${input.propertyName} — Unit ${input.unitNumber}`,
    `Authorised Owner : ${input.ownerName}`,
    `Recorded Tenant  : ${input.tenantName}`,
    `Inspector        : ${input.inspectorName}`,
    `Workflow Status  : ${input.workflowStatus}`,
    `Tenant Ack       : ${input.tenantAcknowledged ? `Acknowledged (${input.tenantAcknowledgedAt ?? 'Recorded'})` : 'Pending Acknowledgement'}`,
    `Owner Sign-Off   : ${input.ownerReviewed ? `Reviewed & Signed (${input.ownerReviewedAt ?? 'Recorded'})` : 'Pending Owner Review'}`,
    '',
    'INSPECTION CHECKLIST FINDINGS',
    '----------------------------------------------------------------',
    ...input.items.map(
      (it, idx) =>
        `${String(idx + 1).padStart(2, '0')}. [${it.sectionGroup ?? 'General'}] ${it.category} => ${it.status}${it.severity ? ` (${it.severity})` : ''}${it.locationDetail ? ` @ ${it.locationDetail}` : ''} | Evidence: ${it.evidenceAdded ? 'Attached' : 'None'}${it.linkedWorkOrderId ? ` | Ticket: ${it.linkedWorkOrderId}` : ''} | Note: ${it.comment || 'None'}`
    ),
    '',
    ...(input.tenantObservations && input.tenantObservations.length > 0
      ? [
          'TENANT SEPARATE OBSERVATIONS & ACKNOWLEDGEMENT LOG (IMMUTABLE AUDIT)',
          '----------------------------------------------------------------',
          ...input.tenantObservations.map(
            (o) => `[${o.date}] ${o.by} (${o.observationType} on ${o.itemCategory}): ${o.note}`
          ),
          '',
        ]
      : []),
    'Legal & Deposit Notice: This Digital Property Condition Report records documented physical state and linked maintenance tickets. It does not determine legal liability or execute automatic security deposit deductions.',
  ];
  triggerPdfDownload(
    `Kaizen_Condition_Report_${input.reportId}_v${input.version}`,
    `DIGITAL PROPERTY CONDITION REPORT — ${input.reportId}`,
    lines
  );
}

