import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export const U4RAD_SUPPLIER_INFO = {
  name: 'U4RAD Technologies Private Limited',
  address: 'C-406, 4th Floor, Nirvana Courtyard, Sector 50 Gurgaon - 122018, Haryana',
  pan: 'AADCU5592R',
  uam: 'HR05E0030329',
  cin: 'U86100HR2024PTC120732',
  contact: '9811310922',
  gst: '06AADCU5592R1ZH',
  bank: {
    account: '7721759004',
    beneficiary: 'U4rad Technologies Pvt. Ltd.',
    ifsc: 'IDIB000G631',
    swift: 'IDIBINBBSXT',
    branch: 'Indian Bank, Green Park, New Delhi',
  },
  declaration:
    'We declare that we are registered MSME service provider. Interest is applicable on late payment as per section 15 of the MSME Act, 2006.',
};

export function formatInrNumber(val) {
  const num = Number(val || 0);
  return num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const parts = String(dateStr).split('-');
  if (parts.length !== 3) return String(dateStr);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const y = parts[0].slice(-2);
  const mIdx = parseInt(parts[1], 10) - 1;
  const d = parts[2].slice(0, 2);
  if (mIdx >= 0 && mIdx < 12) {
    return `${d}-${months[mIdx]}-${y}`;
  }
  return dateStr;
}

/**
 * Generates an official U4RAD Technologies Private Limited invoice PDF matching
 * the company's standard Tally-style Tax/Service Invoice layout.
 */
export function generateU4radInvoicePdf(invoice, { mode = 'download' } = {}) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 10;
  const contentWidth = pageWidth - margin * 2;
  const borderColor = [45, 55, 72];

  // Title
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text('Invoice', pageWidth / 2, 13, { align: 'center' });

  const startY = 16;
  const leftWidth = contentWidth * 0.5;
  const rightWidth = contentWidth - leftWidth;
  const rightCol1W = rightWidth * 0.5;

  // Compute Left Top Supplier + Buyer wrapped text heights first
  doc.setFontSize(8.5);
  const supplierLines = [
    ...doc.splitTextToSize(U4RAD_SUPPLIER_INFO.address, leftWidth - 5),
    `PAN : ${U4RAD_SUPPLIER_INFO.pan}`,
    `UAM : ${U4RAD_SUPPLIER_INFO.uam}`,
    `CIN : ${U4RAD_SUPPLIER_INFO.cin}`,
    `Contact : ${U4RAD_SUPPLIER_INFO.contact}`,
    `GST No. : ${U4RAD_SUPPLIER_INFO.gst}`,
  ];
  const supplierBoxH = Math.max(33, 8 + supplierLines.length * 4 + 2);

  const buyerAddrLines = doc.splitTextToSize(invoice.buyer_address || '-', leftWidth - 5);
  const buyerMetaLines = [];
  if (invoice.buyer_pan) buyerMetaLines.push(`PAN : ${invoice.buyer_pan}`);
  if (invoice.buyer_gst) buyerMetaLines.push(`GSTIN/UIN : ${invoice.buyer_gst}`);
  if (invoice.buyer_state_name || invoice.buyer_state_code) {
    buyerMetaLines.push(
      `State Name : ${invoice.buyer_state_name || '-'}${
        invoice.buyer_state_code ? `, Code : ${invoice.buyer_state_code}` : ''
      }`
    );
  }
  const buyerBoxH = Math.max(30, 10 + (buyerAddrLines.length + buyerMetaLines.length) * 4 + 3);
  const topGridH = Math.max(supplierBoxH + buyerBoxH, 74);
  const actualSupplierH = supplierBoxH;

  // Draw Left Column Boxes (Supplier + Buyer)
  doc.setDrawColor(...borderColor);
  doc.setLineWidth(0.25);
  doc.rect(margin, startY, leftWidth, topGridH);
  doc.line(margin, startY + actualSupplierH, margin + leftWidth, startY + actualSupplierH);

  // Fill Supplier Info
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(U4RAD_SUPPLIER_INFO.name, margin + 2.5, startY + 5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  let curY = startY + 9.5;
  supplierLines.forEach((line) => {
    doc.text(line, margin + 2.5, curY);
    curY += 3.9;
  });

  // Fill Buyer Info
  const buyerStartY = startY + actualSupplierH;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Buyer (Bill to)', margin + 2.5, buyerStartY + 4.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  const buyerNameLines = doc.splitTextToSize(invoice.buyer_name || '-', leftWidth - 5);
  let bY = buyerStartY + 9;
  buyerNameLines.forEach((l) => {
    doc.text(l, margin + 2.5, bY);
    bY += 4.2;
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  buyerAddrLines.forEach((l) => {
    doc.text(l, margin + 2.5, bY);
    bY += 3.9;
  });
  buyerMetaLines.forEach((l) => {
    doc.text(l, margin + 2.5, bY);
    bY += 3.9;
  });

  // Draw Right Column Metadata Grid (7 stacked pairs fitting topGridH cleanly)
  const rightRows = [
    [
      { label: 'Invoice No.', val: invoice.invoice_number || '' },
      { label: 'Dated', val: formatDisplayDate(invoice.invoice_date) },
    ],
    [
      { label: 'Delivery Note', val: invoice.delivery_note || '' },
      { label: 'Mode/Terms of Payment', val: invoice.payment_terms || '' },
    ],
    [
      { label: "Supplier's Ref.", val: invoice.supplier_ref || '' },
      { label: 'Other Reference(s)', val: invoice.other_references || '' },
    ],
    [
      { label: "Buyer's Order No.", val: invoice.buyers_order_no || '' },
      { label: 'Dated', val: formatDisplayDate(invoice.buyers_order_date) },
    ],
    [
      { label: 'Despatch Document No.', val: invoice.despatch_doc_no || '' },
      { label: 'Delivery Note Date', val: formatDisplayDate(invoice.delivery_note_date) },
    ],
    [
      { label: 'Despatched through', val: invoice.despatched_through || '' },
      { label: 'Destination', val: invoice.destination || '' },
    ],
  ];
  const lastRowTerms = { label: 'Terms of Delivery', val: invoice.terms_of_delivery || '' };
  const rowCount = rightRows.length + 1;
  const cellH = topGridH / rowCount;
  const rx = margin + leftWidth;

  doc.rect(rx, startY, rightWidth, topGridH);
  rightRows.forEach((pair, idx) => {
    const ry = startY + idx * cellH;
    if (idx > 0) doc.line(rx, ry, rx + rightWidth, ry);
    doc.line(rx + rightCol1W, ry, rx + rightCol1W, ry + cellH);

    pair.forEach((cell, cIdx) => {
      const cx = rx + (cIdx === 0 ? 0 : rightCol1W);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(71, 85, 105);
      doc.text(cell.label, cx + 2, ry + 3.4);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(15, 23, 42);
      const valText = doc.splitTextToSize(String(cell.val || ''), rightCol1W - 4)[0] || '';
      doc.text(valText, cx + 2, ry + 7.6);
    });
  });

  // Terms of Delivery full right-width row
  const termsY = startY + rightRows.length * cellH;
  doc.line(rx, termsY, rx + rightWidth, termsY);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(71, 85, 105);
  doc.text(lastRowTerms.label, rx + 2, termsY + 3.4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(15, 23, 42);
  const termsLines = doc.splitTextToSize(lastRowTerms.val, rightWidth - 4).slice(0, 2);
  termsLines.forEach((l, i) => doc.text(l, rx + 2, termsY + 7.4 + i * 3.5));

  // Services Table
  const items = Array.isArray(invoice.items) ? invoice.items : [];
  const tableBody = items.map((item, idx) => {
    const caseLine = item.cases_count ? `(CASES NO ${item.cases_count})` : '';
    const periodLine = item.period_label ? `(Period: - ${item.period_label})` : '';
    const subParts = [caseLine, periodLine].filter(Boolean).join('\n');
    const descText = subParts ? `${item.description}\n${subParts}` : item.description;

    return [
      String(idx + 1),
      descText,
      formatInrNumber(item.amount),
    ];
  });

  // Add Subtotal / Tax row if GST > 0, then Grand Total row
  const gstRate = Number(invoice.gst_rate || 0);
  const taxAmt = Number(invoice.tax_amount || 0);
  if (gstRate > 0 && taxAmt > 0) {
    tableBody.push(['', `Taxable Value`, formatInrNumber(invoice.taxable_value)]);
    tableBody.push(['', `GST @ ${gstRate}%`, formatInrNumber(taxAmt)]);
  }

  tableBody.push([
    '',
    'Total',
    `INR ${formatInrNumber(invoice.total_amount)}`,
  ]);

  autoTable(doc, {
    startY: startY + topGridH,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Sl No.', 'Description of Services', 'Amount']],
    body: tableBody,
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [15, 23, 42],
      lineColor: borderColor,
      lineWidth: 0.25,
      cellPadding: 2.5,
      valign: 'top',
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
    },
    columnStyles: {
      0: { cellWidth: 15, halign: 'center' },
      1: { cellWidth: contentWidth - 52, halign: 'left' },
      2: { cellWidth: 37, halign: 'right', fontStyle: 'bold' },
    },
    didParseCell(data) {
      const isTotalRow = data.section === 'body' && data.row.index === tableBody.length - 1;
      if (isTotalRow) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [248, 250, 252];
        if (data.column.index === 1) data.cell.styles.halign = 'right';
      }
    },
  });

  let afterTableY = doc.lastAutoTable.finalY;

  // Amount Chargeable (in words) Box
  const wordsLines = doc.splitTextToSize(invoice.amount_in_words || '', contentWidth - 30);
  const wordsBoxH = Math.max(13, 6 + wordsLines.length * 4 + 2);
  if (afterTableY + wordsBoxH + 55 > doc.internal.pageSize.getHeight() - 10) {
    doc.addPage();
    afterTableY = 12;
  }

  doc.setDrawColor(...borderColor);
  doc.rect(margin, afterTableY, contentWidth, wordsBoxH);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Amount Chargeable (in words)', margin + 2.5, afterTableY + 4.2);
  doc.text('E. & O.E', margin + contentWidth - 2.5, afterTableY + 4.2, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  let wY = afterTableY + 9;
  wordsLines.forEach((l) => {
    doc.text(l, margin + 2.5, wY);
    wY += 4;
  });

  // Tax Summary Table
  autoTable(doc, {
    startY: afterTableY + wordsBoxH,
    margin: { left: margin, right: margin },
    theme: 'grid',
    head: [['Taxable Value', 'Tax Rate', 'Total Tax Amount']],
    body: [
      [
        formatInrNumber(invoice.taxable_value),
        gstRate > 0 ? `${gstRate}%` : 'NIL (0%)',
        taxAmt > 0 ? formatInrNumber(taxAmt) : '0.00',
      ],
    ],
    styles: {
      font: 'helvetica',
      fontSize: 8,
      textColor: [15, 23, 42],
      lineColor: borderColor,
      lineWidth: 0.25,
      cellPadding: 2,
      halign: 'right',
    },
    headStyles: {
      fillColor: [248, 250, 252],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      halign: 'center',
    },
  });

  const afterTaxY = doc.lastAutoTable.finalY;

  // Tax Amount in words + Bank Details + Declaration + Signatory Footer Box
  const footerBoxH = 50;
  doc.rect(margin, afterTaxY, contentWidth, footerBoxH);

  // Tax Amount in words line
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Tax Amount (in words) : ${taxAmt > 0 ? `INR ${formatInrNumber(taxAmt)} Only` : 'NIL'}`,
    margin + 2.5,
    afterTaxY + 4.8
  );
  doc.line(margin, afterTaxY + 7, margin + contentWidth, afterTaxY + 7);

  // Vertical split inside bottom footer (Left: Bank + Declaration | Right: Authorised Signatory)
  const bankColW = contentWidth * 0.62;
  const sigX = margin + bankColW;
  const bankStartY = afterTaxY + 7;
  doc.line(sigX, bankStartY, sigX, afterTaxY + footerBoxH);

  // Bank Details
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text("Company's Bank Detail", margin + 2.5, bankStartY + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  const bankRows = [
    `Beneficiary Account : ${U4RAD_SUPPLIER_INFO.bank.account}`,
    `Beneficiary Name    : ${U4RAD_SUPPLIER_INFO.bank.beneficiary}`,
    `Bank IFSC Code      : ${U4RAD_SUPPLIER_INFO.bank.ifsc}`,
    `Bank Swift Code     : ${U4RAD_SUPPLIER_INFO.bank.swift}`,
    `Bank Name & Branch  : ${U4RAD_SUPPLIER_INFO.bank.branch}`,
  ];
  let bkY = bankStartY + 9;
  bankRows.forEach((line) => {
    doc.text(line, margin + 2.5, bkY);
    bkY += 3.8;
  });

  // MSME Declaration
  const declY = bkY + 1.5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.3);
  doc.text('Declaration:', margin + 2.5, declY);
  doc.setFont('helvetica', 'normal');
  const declLines = doc.splitTextToSize(U4RAD_SUPPLIER_INFO.declaration, bankColW - 5);
  declLines.forEach((l, i) => doc.text(l, margin + 2.5, declY + 3.5 + i * 3.3));

  // Signatory Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('For U4RAD Technologies Pvt Ltd', sigX + (contentWidth - bankColW) / 2, bankStartY + 6, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('Authorised Signatory', sigX + (contentWidth - bankColW) / 2, afterTaxY + footerBoxH - 4, {
    align: 'center',
  });

  // Footer note
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text('This is a Computer Generated Invoice', pageWidth / 2, afterTaxY + footerBoxH + 5, {
    align: 'center',
  });

  if (mode === 'bloburl') {
    return doc.output('bloburl');
  }

  const safeFileNo = String(invoice.invoice_number || 'invoice').replace(/[/\\:*?"<>|]/g, '_');
  doc.save(`${safeFileNo}.pdf`);
  return null;
}
