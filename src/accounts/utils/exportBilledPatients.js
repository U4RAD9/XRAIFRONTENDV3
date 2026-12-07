import * as XLSX from 'xlsx';

function sanitizeSpreadsheetCell(value) {
  const str = String(value ?? '').trim();
  if (!str) return '';
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeCsvField(value) {
  const safe = sanitizeSpreadsheetCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function resolveRateForCase(c, pricingMode) {
  if (c.partner_rate !== undefined && c.partner_rate !== null) {
    return Number(c.partner_rate || 0);
  }
  if (pricingMode === 'partner_fixed_rate') {
    return Number(c.partner_rate_amount ?? c.net_amount ?? 0);
  }
  return Number(c.net_amount ?? c.partner_rate_amount ?? 0);
}

/**
 * Exports billed/selected patient cases to Excel (.xlsx) or CSV (.csv) with columns:
 * Date, Patient Name, Services, Partner Rate
 */
export function exportBilledPatients({
  cases = [],
  invoiceNumber = '',
  buyerName = '',
  pricingMode = 'booking_net_amount',
  format = 'xlsx',
}) {
  if (!Array.isArray(cases) || cases.length === 0) {
    return false;
  }

  let totalAmount = 0;
  const rows = cases.map((c) => {
    const rate = resolveRateForCase(c, pricingMode);
    totalAmount += rate;
    return {
      Date: sanitizeSpreadsheetCell(c.date || ''),
      'Patient Name': sanitizeSpreadsheetCell(c.patient_name || 'N/A'),
      Services: sanitizeSpreadsheetCell(c.services || 'N/A'),
      'Partner Rate': Number(rate.toFixed(2)),
    };
  });

  rows.push({
    Date: '',
    'Patient Name': `Total (${cases.length} Patients)`,
    Services: '',
    'Partner Rate': Number(totalAmount.toFixed(2)),
  });

  const baseName = String(invoiceNumber || buyerName || 'billed_patients')
    .replace(/[/\\:*?"<>|\s]+/g, '_')
    .replace(/^_+|_+$/g, '');

  if (format === 'csv') {
    const headers = ['Date', 'Patient Name', 'Services', 'Partner Rate'];
    const csvLines = [
      headers.join(','),
      ...rows.map((r) => [
        escapeCsvField(r.Date),
        escapeCsvField(r['Patient Name']),
        escapeCsvField(r.Services),
        Number(r['Partner Rate']).toFixed(2),
      ].join(',')),
    ];
    const blob = new Blob(['\uFEFF' + csvLines.join('\r\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${baseName}_patients.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  }

  const ws = XLSX.utils.json_to_sheet(rows);
  ws['!cols'] = [
    { wch: 14 }, // Date
    { wch: 28 }, // Patient Name
    { wch: 36 }, // Services
    { wch: 16 }, // Partner Rate
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Billed Patients');
  XLSX.writeFile(wb, `${baseName}_patients.xlsx`);
  return true;
}
