import React, { useState, useEffect } from 'react';
import { Printer, Receipt, X, Settings2, GripVertical, RotateCcw } from 'lucide-react';
import { APP_NAME, useAppBranding } from '../../config/appConfig';

const REPORT_SIZES = [
  { id: 'A4', label: 'A4 Standard Invoice' },
  { id: '80mm', label: '80mm Thermal Receipt' },
  { id: '58mm', label: '58mm Thermal Receipt' }
];

const SHOP_SETTINGS_KEY = 'ibh_bill_shop_settings';
const REPORT_SIZE_KEY = 'ibh_bill_report_size';
const BILL_COLUMNS_KEY = 'ibh_bill_columns_v2';

const DEFAULT_BILL_COLUMNS = [
  { id: 'sl', label: 'S.No.', thermalLabel: '#', visible: true },
  { id: 'short_name', label: 'Short Name', thermalLabel: 'ITEM', visible: true },
  { id: 'name', label: 'Full Name', thermalLabel: 'FULL', visible: false },
  { id: 'price', label: 'Price', thermalLabel: 'RATE', visible: true },
  { id: 'qty', label: 'Qty', thermalLabel: 'Q', visible: true },
  { id: 'gst', label: 'GST', thermalLabel: 'GST', visible: true },
  { id: 'amount', label: 'Amount', thermalLabel: 'AMT', visible: true }
];

function loadBillColumns() {
  try {
    const raw = localStorage.getItem(BILL_COLUMNS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const byId = new Map(DEFAULT_BILL_COLUMNS.map((c) => [c.id, c]));
        const merged = parsed
          .filter((c) => c && byId.has(c.id))
          .map((c) => ({ ...byId.get(c.id), visible: c.visible !== false }));
        DEFAULT_BILL_COLUMNS.forEach((def) => {
          if (!merged.some((m) => m.id === def.id)) merged.push(def);
        });
        return merged;
      }
    }
  } catch (e) {
    // Fallback cleanly to default bill columns
  }
  return DEFAULT_BILL_COLUMNS.map((c) => ({ ...c }));
}

function loadShopSettings() {
  const defaultBrand = APP_NAME && APP_NAME !== 'N/A' ? APP_NAME : 'Book Distribute Management';
  try {
    const raw = localStorage.getItem(SHOP_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        shopName: parsed.shopName || defaultBrand,
        address: parsed.address || '',
        phone: parsed.phone || '',
        gstNo: parsed.gstNo || ''
      };
    }
  } catch (e) {
    // Fallback cleanly to default shop header
  }
  return {
    shopName: defaultBrand,
    address: '',
    phone: '',
    gstNo: ''
  };
}

// Student Tax Invoice & Thermal Receipt Modal supporting A4 and 80mm/58mm POS roll formats
export default function StudentBillModal({ student, onClose }) {
  const { appName, shopAddress, shopPhone, shopGst } = useAppBranding();
  const [reportSize, setReportSize] = useState(() => {
    return localStorage.getItem(REPORT_SIZE_KEY) || '80mm';
  });
  const [shopInfo, setShopInfo] = useState(() => ({
    shopName: appName || APP_NAME,
    address: shopAddress || '',
    phone: shopPhone || '',
    gstNo: shopGst || ''
  }));
  const [isEditingShop, setIsEditingShop] = useState(false);

  useEffect(() => {
    setShopInfo({
      shopName: appName || APP_NAME,
      address: shopAddress || '',
      phone: shopPhone || '',
      gstNo: shopGst || ''
    });
  }, [appName, shopAddress, shopPhone, shopGst]);
  const [columns, setColumns] = useState(loadBillColumns);
  const [dragColId, setDragColId] = useState(null);
  const [itemOrder, setItemOrder] = useState([]);
  const [dragItemKey, setDragItemKey] = useState(null);

  useEffect(() => {
    setItemOrder([]);
  }, [student?.id]);

  if (!student) return null;

  let allItems = student.items_checklist || student.items || [];
  if (typeof allItems === 'string') {
    try {
      allItems = JSON.parse(allItems);
    } catch (e) {
      allItems = [];
    }
  }
  if (!Array.isArray(allItems)) allItems = [];

  const resolveStatus = (it) => {
    const raw = (it?.item_status || it?.status || '').toString().trim().toUpperCase();
    if (raw === 'ISSUED' || it?.purchased === true || raw === 'YES') return 'ISSUED';
    if (raw === 'DECLINED') return 'DECLINED';
    return 'PENDING';
  };

  const billableItems = allItems.map((it) => {
    const st = resolveStatus(it);
    const qty = Math.max(1, parseInt(it.qty) || 1);
    const price = parseFloat(it.price) || 0;
    const taxRate = (it.is_taxable || parseFloat(it.tax_rate) > 0) ? (parseFloat(it.tax_rate) || 0) : 0;
    const computedLine = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;
    const hasBundle = Boolean(student.bundle_id || it.bundle_id);
    const isBillable = st === 'ISSUED' || (st === 'PENDING' && hasBundle);
    const amount = isBillable ? (parseFloat(it.subtotal) > 0 ? parseFloat(it.subtotal) : computedLine) : 0;
    const isNotTaken = st === 'DECLINED' || !isBillable;
    return {
      ...it,
      _status: st,
      _taxRate: taxRate,
      _amount: amount,
      _isNotTaken: isNotTaken
    };
  });

  const issuedCount = billableItems.filter((it) => it._status === 'ISSUED').length;
  const pendingCount = billableItems.filter((it) => it._status === 'PENDING').length;
  const declinedCount = billableItems.filter((it) => it._status === 'DECLINED').length;

  const bookItems = billableItems.filter((it) => (it.item_type || 'BOOK').toUpperCase() === 'BOOK');
  const otherItems = billableItems.filter((it) => (it.item_type || 'BOOK').toUpperCase() !== 'BOOK');

  const calcSubtotal = (list) => list.reduce((sum, it) => sum + (it._amount || 0), 0);

  const booksTotalA = calcSubtotal(bookItems);
  const otherTotalB = calcSubtotal(otherItems);
  const grandTotal = booksTotalA + otherTotalB;

  const concession = Math.max(0, parseFloat(student.concession) || 0);
  const netPayable = Math.max(0, grandTotal - concession);
  const paidAmount = Math.max(0, parseFloat(student.paid_amount) || 0);
  const dueAmount = Math.max(0, Math.round((netPayable - paidAmount) * 100) / 100);
  const refundAmount = Math.max(0, Math.round((paidAmount - netPayable) * 100) / 100);

  let paymentStatus = 'UNPAID';
  if (dueAmount === 0 && netPayable > 0) paymentStatus = 'PAID';
  else if (paidAmount > 0 && dueAmount > 0) paymentStatus = 'PARTIAL';

  const billNo = `INV-${student.school_id || '1'}-${student.student_id || student.id}`;
  const billDate = student.entry_date || new Date().toISOString().split('T')[0];
  const classTitle = student.class_grade || `Class ${student.class_id}`;
  const paymentMode = (student.payment_mode || 'CASH').toUpperCase();
  const transactionNo = (student.transaction_no || '').trim();

  const handleSelectSize = (sizeId) => {
    setReportSize(sizeId);
    localStorage.setItem(REPORT_SIZE_KEY, sizeId);
  };

  const handleSaveShopInfo = (e) => {
    e.preventDefault();
    localStorage.setItem(SHOP_SETTINGS_KEY, JSON.stringify(shopInfo));
    setIsEditingShop(false);
  };

  // Ordered rows: Group A (Books) -> Total A -> Group B (Notebooks / Stationery)
  const getItemKey = (it, idx) => String(it.code || it.item_code || it.name || idx);
  const orderedBillable = itemOrder.length > 0
    ? [...billableItems].sort((a, b) => {
        const idxA = itemOrder.indexOf(getItemKey(a, 0));
        const idxB = itemOrder.indexOf(getItemKey(b, 0));
        if (idxA === -1 && idxB === -1) return 0;
        if (idxA === -1) return 1;
        if (idxB === -1) return -1;
        return idxA - idxB;
      })
    : billableItems;

  const sortedBookItems = orderedBillable.filter((it) => (it.item_type || 'BOOK').toUpperCase() === 'BOOK');
  const sortedOtherItems = orderedBillable.filter((it) => (it.item_type || 'BOOK').toUpperCase() !== 'BOOK');

  let slCounter = 0;
  const orderedRows = itemOrder.length > 0
    ? orderedBillable.map((it) => ({ ...it, sl: ++slCounter }))
    : [
        ...sortedBookItems.map((it) => ({ ...it, sl: ++slCounter })),
        ...(sortedBookItems.length > 0 && sortedOtherItems.length > 0
          ? [{ isSubtotalRow: true, label: 'Total A', amount: booksTotalA }]
          : []),
        ...sortedOtherItems.map((it) => ({ ...it, sl: ++slCounter }))
      ];

  const visibleColumns = columns.filter((c) => c.visible);
  const labelColId = visibleColumns.some((c) => c.id === 'short_name')
    ? 'short_name'
    : (visibleColumns.some((c) => c.id === 'name') ? 'name' : null);

  const toggleColumnVisibility = (colId) => {
    setColumns((prev) => {
      const visibleCount = prev.filter((c) => c.visible).length;
      const target = prev.find((c) => c.id === colId);
      if (target?.visible && visibleCount <= 1) return prev;
      const next = prev.map((c) => (c.id === colId ? { ...c, visible: !c.visible } : c));
      localStorage.setItem(BILL_COLUMNS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleColDrop = (targetColId) => {
    if (!dragColId || dragColId === targetColId) {
      setDragColId(null);
      return;
    }
    setColumns((prev) => {
      const fromIdx = prev.findIndex((c) => c.id === dragColId);
      const toIdx = prev.findIndex((c) => c.id === targetColId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      localStorage.setItem(BILL_COLUMNS_KEY, JSON.stringify(next));
      return next;
    });
    setDragColId(null);
  };

  const handleResetLayout = () => {
    const resetCols = DEFAULT_BILL_COLUMNS.map((c) => ({ ...c }));
    setColumns(resetCols);
    localStorage.setItem(BILL_COLUMNS_KEY, JSON.stringify(resetCols));
    setItemOrder([]);
  };

  const handleItemRowDrop = (targetKey) => {
    if (!dragItemKey || dragItemKey === targetKey) {
      setDragItemKey(null);
      return;
    }
    const baseKeys = orderedBillable.map((it, idx) => getItemKey(it, idx));
    const fromIdx = baseKeys.indexOf(dragItemKey);
    const toIdx = baseKeys.indexOf(targetKey);
    if (fromIdx !== -1 && toIdx !== -1) {
      const next = [...baseKeys];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      setItemOrder(next);
    }
    setDragItemKey(null);
  };

  const isThermal = reportSize === '80mm' || reportSize === '58mm';

  const handlePrint = () => {
    const esc = (v) => String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

    const buildA4Html = () => {
      const colSpanCount = Math.max(1, visibleColumns.length);
      const headerHtml = visibleColumns.map((col) => {
        if (col.id === 'sl') return '<th style="width:48px;">SL.NO.</th>';
        if (col.id === 'short_name' || col.id === 'name') return '<th style="text-align:left;">ITEM / NAME</th>';
        if (col.id === 'price') return '<th style="width:72px;">Price</th>';
        if (col.id === 'qty') return '<th style="width:48px;">QTY</th>';
        if (col.id === 'gst') return '<th style="width:52px;">GST</th>';
        if (col.id === 'amount') return '<th style="width:86px;">Amount</th>';
        return '';
      }).join('');

      const rowsHtml = orderedRows.length === 0
        ? `<tr><td colspan="${colSpanCount}" style="text-align:center;padding:18px;color:#64748b;">No items marked purchased.</td></tr>`
        : orderedRows.map((row) => {
            if (row.isSubtotalRow) {
              const subCells = visibleColumns.map((col) => {
                if (col.id === labelColId) return `<td style="text-align:center;font-weight:bold;">${esc(row.label)}</td>`;
                if (col.id === 'amount') return `<td style="text-align:right;font-weight:bold;">${row.amount.toFixed(2)}</td>`;
                return '<td></td>';
              }).join('');
              return `<tr class="subtotal-row">${subCells}</tr>`;
            }
            const qty = Math.max(1, parseInt(row.qty) || 1);
            const price = parseFloat(row.price) || 0;
            const amount = row._amount ?? 0;
            const gst = row._taxRate > 0 ? `${row._taxRate}%` : '0%';
            const statusLabel = row._status === 'ISSUED' ? 'Issued' : (row._status === 'DECLINED' ? 'Not Taken' : 'Pending (Due)');
            const statusColor = row._status === 'ISSUED' ? '#047857' : (row._status === 'DECLINED' ? '#64748b' : '#b45309');
            const strikeStyle = row._isNotTaken ? 'text-decoration:line-through;color:#64748b;' : '';
            const cellsHtml = visibleColumns.map((col) => {
              if (col.id === 'sl') return `<td style="text-align:center;${strikeStyle}">${row.sl}</td>`;
              if (col.id === 'short_name') {
                return `<td>
                  <div style="${strikeStyle}">${esc(row.short_name || row.name)}</div>
                  ${labelColId === 'short_name' ? `<div style="font-size:10px;font-weight:bold;color:${statusColor};text-decoration:none;">${statusLabel}</div>` : ''}
                </td>`;
              }
              if (col.id === 'name') {
                return `<td>
                  <div style="${strikeStyle}">${esc(row.name)}</div>
                  ${labelColId === 'name' ? `<div style="font-size:10px;font-weight:bold;color:${statusColor};text-decoration:none;">${statusLabel}</div>` : ''}
                </td>`;
              }
              if (col.id === 'price') return `<td style="text-align:right;${strikeStyle}">${price.toFixed(2)}</td>`;
              if (col.id === 'qty') return `<td style="text-align:center;${strikeStyle}">${qty}</td>`;
              if (col.id === 'gst') return `<td style="text-align:center;${strikeStyle}">${esc(gst)}</td>`;
              if (col.id === 'amount') return `<td style="text-align:right;${strikeStyle}">${amount.toFixed(2)}</td>`;
              return '';
            }).join('');
            return `<tr style="${strikeStyle}">${cellsHtml}</tr>`;
          }).join('');

      const grandCells = visibleColumns.map((col) => {
        if (col.id === labelColId) return '<td style="text-align:center;">Grand Total</td>';
        if (col.id === 'amount') return `<td style="text-align:right;">${grandTotal.toFixed(2)}</td>`;
        return '<td></td>';
      }).join('');

      return `
        <!DOCTYPE html>
        <html>
          <head>
            <title>${esc(billNo)} - ${esc(student.student_name)}</title>
            <style>
              @page { size: A4 portrait; margin: 12mm; }
              body { font-family: Arial, Helvetica, sans-serif; color: #000; margin: 0; padding: 8px; font-size: 12px; }
              .inv-title { text-align: center; font-weight: bold; font-size: 13px; letter-spacing: 0.5px; margin-bottom: 4px; }
              .shop-name { font-size: 18px; font-weight: 800; text-transform: uppercase; margin: 2px 0; }
              .shop-sub { font-size: 11px; font-weight: 600; margin: 2px 0; }
              .shop-meta { display: flex; justify-content: space-between; font-size: 11px; font-weight: 600; margin-top: 4px; }
              .class-row { display: flex; justify-content: space-between; align-items: baseline; margin: 8px 0 6px; }
              .class-big { font-size: 20px; font-weight: 800; }
              .stu-box { font-size: 11px; line-height: 1.45; text-align: right; }
              table { width: 100%; border-collapse: collapse; margin-top: 4px; }
              th, td { border: 1px solid #000; padding: 4px 6px; font-size: 11.5px; }
              th { font-weight: 700; text-align: center; background: #f8fafc; }
              .subtotal-row td { font-weight: 700; background: #f8fafc; }
              .grand-row td { font-weight: 800; font-size: 14px; }
              .summary-note { margin-top: 8px; display: flex; justify-content: space-between; font-size: 11.5px; }
              .fee-box { border: 1px solid #000; padding: 6px 10px; min-width: 240px; }
              .fee-line { display: flex; justify-content: space-between; padding: 2px 0; }
              .sign { margin-top: 30px; text-align: right; font-size: 11px; font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="inv-title">TAX INVOICE</div>
            <div class="shop-name">${esc(shopInfo.shopName)}</div>
            ${shopInfo.address ? `<div class="shop-sub">${esc(shopInfo.address)}</div>` : ''}
            <div class="shop-meta">
              <span>${shopInfo.phone ? `PHONE NO. ${esc(shopInfo.phone)}` : `BILL NO: ${esc(billNo)}`}</span>
              <span>${shopInfo.gstNo ? `GST: ${esc(shopInfo.gstNo)}` : `DATE: ${esc(billDate)}`}</span>
            </div>

            <div class="class-row">
              <div class="class-big">${esc(classTitle)}</div>
              <div class="stu-box">
                <div><strong>Student:</strong> ${esc(student.student_name)} (${esc(student.student_id)})</div>
                <div><strong>School:</strong> ${esc(student.school_name || '-')} &bull; Sec ${esc(student.section || 'A')}</div>
                <div><strong>Bill:</strong> ${esc(billNo)} &bull; <strong>Date:</strong> ${esc(billDate)}</div>
              </div>
            </div>

            <table>
              <thead>
                <tr>
                  ${headerHtml}
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
                <tr class="grand-row">
                  ${grandCells}
                </tr>
              </tbody>
            </table>

            <div class="summary-note">
              <div>
                ${student.father_name ? `<div><strong>Father:</strong> ${esc(student.father_name)}</div>` : ''}
                ${student.remarks ? `<div><strong>Remarks:</strong> ${esc(student.remarks)}</div>` : ''}
                <div><strong>Status:</strong> ${esc(paymentStatus)} &bull; <strong>Mode:</strong> ${esc(paymentMode)}${transactionNo ? ` &bull; <strong>Txn No:</strong> ${esc(transactionNo)}` : ''}</div>
              </div>
              <div class="fee-box">
                ${concession > 0 ? `<div class="fee-line"><span>Concession${student.concession_reason ? ` (${esc(student.concession_reason)})` : ''}:</span><span>-${concession.toFixed(2)}</span></div>` : ''}
                <div class="fee-line" style="font-weight:bold;"><span>Net Payable:</span><span>₹${netPayable.toFixed(2)}</span></div>
                <div class="fee-line"><span>Paid Amount:</span><span>₹${paidAmount.toFixed(2)}</span></div>
                <div class="fee-line" style="font-weight:bold;"><span>Due Balance:</span><span>₹${dueAmount.toFixed(2)}</span></div>
                ${refundAmount > 0 ? `<div class="fee-line" style="font-weight:bold;color:#b45309;border-top:1px dashed #94a3b8;padding-top:3px;margin-top:3px;"><span>Refundable Amount:</span><span>₹${refundAmount.toFixed(2)}</span></div>` : ''}
              </div>
            </div>

            <div class="sign">Authorized Signatory</div>
          </body>
        </html>
      `;
    };

    const buildThermalHtml = (paperWidth) => {
      const isNarrow = paperWidth === '58mm';
      const colSpanCount = Math.max(1, visibleColumns.length);
      const tHeaderHtml = visibleColumns.map((col) => {
        if (col.id === 'sl') return '<th style="width:20px;">#</th>';
        if (col.id === 'short_name' || col.id === 'name') return '<th>ITEM / NAME</th>';
        if (col.id === 'price') return '<th style="text-align:right;">RATE</th>';
        if (col.id === 'qty') return '<th style="width:24px;text-align:center;">Q</th>';
        if (col.id === 'gst') return '<th style="text-align:center;">GST</th>';
        if (col.id === 'amount') return '<th style="width:52px;text-align:right;">AMT</th>';
        return '';
      }).join('');

      const rowsHtml = orderedRows.length === 0
        ? `<tr><td colspan="${colSpanCount}" style="text-align:center;padding:8px 0;">No items issued</td></tr>`
        : orderedRows.map((row) => {
            if (row.isSubtotalRow) {
              const subCells = visibleColumns.map((col) => {
                if (col.id === labelColId) return `<td>${esc(row.label)}</td>`;
                if (col.id === 'amount') return `<td style="text-align:right;">${row.amount.toFixed(2)}</td>`;
                return '<td></td>';
              }).join('');
              return `<tr style="border-top:1px dashed #000;border-bottom:1px dashed #000;font-weight:bold;">${subCells}</tr>`;
            }
            const qty = Math.max(1, parseInt(row.qty) || 1);
            const price = parseFloat(row.price) || 0;
            const amount = row._amount ?? 0;
            const gstLabel = row._taxRate > 0 ? ` +${row._taxRate}% GST` : '';
            const statusShort = row._status === 'ISSUED' ? 'ISSUED' : (row._status === 'DECLINED' ? 'NOT TAKEN' : 'PENDING');
            const strikeStyle = row._isNotTaken ? 'text-decoration:line-through;color:#555;' : '';
            const tCells = visibleColumns.map((col) => {
              if (col.id === 'sl') return `<td style="vertical-align:top;${strikeStyle}">${row.sl}.</td>`;
              if (col.id === 'short_name') {
                return `<td>
                  <div style="${strikeStyle}">${esc(row.short_name || row.name)}</div>
                  ${labelColId === 'short_name' ? `<div style="font-size:${isNarrow ? '9px' : '10px'};color:#333;text-decoration:none;">@${price.toFixed(2)}${gstLabel} [${statusShort}]</div>` : ''}
                </td>`;
              }
              if (col.id === 'name') {
                return `<td>
                  <div style="${strikeStyle}">${esc(row.name)}</div>
                  ${labelColId === 'name' ? `<div style="font-size:${isNarrow ? '9px' : '10px'};color:#333;text-decoration:none;">@${price.toFixed(2)}${gstLabel} [${statusShort}]</div>` : ''}
                </td>`;
              }
              if (col.id === 'price') return `<td style="text-align:right;vertical-align:top;${strikeStyle}">${price.toFixed(2)}</td>`;
              if (col.id === 'qty') return `<td style="text-align:center;vertical-align:top;${strikeStyle}">${qty}</td>`;
              if (col.id === 'gst') return `<td style="text-align:center;vertical-align:top;${strikeStyle}">${row._taxRate > 0 ? `${row._taxRate}%` : '0%'}</td>`;
              if (col.id === 'amount') return `<td style="text-align:right;vertical-align:top;${strikeStyle}">${amount.toFixed(2)}</td>`;
              return '';
            }).join('');
            return `<tr style="${strikeStyle}">${tCells}</tr>`;
          }).join('');

      return `
        <!DOCTYPE html>
        <html>
          <head>
            <title>${esc(billNo)} - Receipt</title>
            <style>
              @page { size: ${paperWidth} auto; margin: 2mm; }
              * { box-sizing: border-box; }
              body {
                font-family: 'Courier New', Courier, monospace;
                width: ${isNarrow ? '54mm' : '74mm'};
                margin: 0 auto;
                padding: 4px;
                color: #000;
                font-size: ${isNarrow ? '10px' : '11.5px'};
                line-height: 1.3;
              }
              .center { text-align: center; }
              .bold { font-weight: bold; }
              .dash { border-top: 1px dashed #000; margin: 5px 0; }
              .kv { display: flex; justify-content: space-between; gap: 4px; }
              table { width: 100%; border-collapse: collapse; margin: 4px 0; }
              th, td { padding: 2px 1px; font-size: ${isNarrow ? '9.5px' : '11px'}; }
              th { border-top: 1px dashed #000; border-bottom: 1px dashed #000; text-align: left; }
            </style>
          </head>
          <body>
            <div class="center bold" style="font-size:${isNarrow ? '11px' : '13px'};">TAX INVOICE / RECEIPT</div>
            <div class="center bold">${esc(shopInfo.shopName)}</div>
            ${shopInfo.address ? `<div class="center">${esc(shopInfo.address)}</div>` : ''}
            ${shopInfo.phone ? `<div class="center">PH: ${esc(shopInfo.phone)}</div>` : ''}
            ${shopInfo.gstNo ? `<div class="center">GST: ${esc(shopInfo.gstNo)}</div>` : ''}
            <div class="dash"></div>
            <div class="kv"><span>Bill: ${esc(billNo)}</span><span>${esc(billDate)}</span></div>
            <div>School: ${esc(student.school_name || '-')}</div>
            <div class="bold">Class: ${esc(classTitle)} (${esc(student.section || 'A')})</div>
            <div>Student: ${esc(student.student_name)}</div>
            <div>ID: ${esc(student.student_id)}</div>
            <table>
              <thead>
                <tr>
                  ${tHeaderHtml}
                </tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
            <div class="dash"></div>
            <div class="kv bold" style="font-size:${isNarrow ? '11px' : '13px'};">
              <span>GRAND TOTAL</span>
              <span>₹${grandTotal.toFixed(2)}</span>
            </div>
            ${concession > 0 ? `<div class="kv"><span>CONCESSION</span><span>-₹${concession.toFixed(2)}</span></div>` : ''}
            <div class="kv bold"><span>NET PAYABLE</span><span>₹${netPayable.toFixed(2)}</span></div>
            <div class="kv"><span>PAID</span><span>₹${paidAmount.toFixed(2)}</span></div>
            <div class="kv bold"><span>DUE BALANCE</span><span>₹${dueAmount.toFixed(2)}</span></div>
            ${refundAmount > 0 ? `<div class="kv bold"><span>REFUNDABLE</span><span>₹${refundAmount.toFixed(2)}</span></div>` : ''}
            <div class="dash"></div>
            <div class="center bold">STATUS: ${esc(paymentStatus)} | MODE: ${esc(paymentMode)}</div>
            ${transactionNo ? `<div class="center">TXN NO: ${esc(transactionNo)}</div>` : ''}
            ${student.remarks ? `<div class="center">Note: ${esc(student.remarks)}</div>` : ''}
            <div class="center" style="margin-top:6px;">** Thank You **</div>
          </body>
        </html>
      `;
    };

    const html = isThermal ? buildThermalHtml(reportSize) : buildA4Html();
    const winSize = isThermal ? 'width=420,height=760' : 'width=920,height=780';
    const printWin = window.open('', '_blank', winSize);
    if (!printWin) {
      window.print();
      return;
    }
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => {
      printWin.print();
    }, 220);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
      <div className={`bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-h-[92vh] flex flex-col overflow-hidden ${
        isThermal ? 'max-w-xl' : 'max-w-4xl'
      }`}>
        {/* Top Controls Bar */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">Student Bill &amp; Print Format</h3>
              <p className="text-[11px] text-slate-500">
                Select specific report size type before printing ({billNo})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Report Size Selector */}
            <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1">
              {REPORT_SIZES.map((sz) => (
                <button
                  key={sz.id}
                  type="button"
                  onClick={() => handleSelectSize(sz.id)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                    reportSize === sz.id
                      ? 'bg-indigo-600 text-white shadow-2xs'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {sz.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsEditingShop((v) => !v)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-[11px] font-semibold"
              title="Edit Header Shop Name, Address, Phone & GST"
            >
              <Settings2 className="w-3.5 h-3.5" />
              <span>Shop Header</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/70 transition"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Editable Shop Header Panel */}
        {isEditingShop && (
          <form onSubmit={handleSaveShopInfo} className="px-5 py-3 bg-indigo-50/60 border-b border-indigo-200 grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs">
            <input
              type="text"
              value={shopInfo.shopName}
              onChange={(e) => setShopInfo({ ...shopInfo, shopName: e.target.value })}
              placeholder="Shop / Publisher Name"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold outline-none"
            />
            <input
              type="text"
              value={shopInfo.address}
              onChange={(e) => setShopInfo({ ...shopInfo, address: e.target.value })}
              placeholder="Shop Address (Optional)"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white outline-none"
            />
            <input
              type="text"
              value={shopInfo.phone}
              onChange={(e) => setShopInfo({ ...shopInfo, phone: e.target.value })}
              placeholder="Phone No. (Optional)"
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white outline-none"
            />
            <div className="flex gap-1.5">
              <input
                type="text"
                value={shopInfo.gstNo}
                onChange={(e) => setShopInfo({ ...shopInfo, gstNo: e.target.value })}
                placeholder="GST No. (Optional)"
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white outline-none font-mono"
              />
              <button type="submit" className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold">
                Save
              </button>
            </div>
          </form>
        )}

        {/* Bill Columns & Drag-Drop Controls Bar */}
        <div className="px-5 py-2.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-slate-500 mr-1">
              Bill Columns (Drag to reorder &bull; Uncheck to hide):
            </span>
            {columns.map((col) => (
              <div
                key={col.id}
                draggable
                onDragStart={() => setDragColId(col.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleColDrop(col.id)}
                onDragEnd={() => setDragColId(null)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-grab active:cursor-grabbing select-none transition ${
                  dragColId === col.id
                    ? 'border-indigo-500 bg-indigo-50 opacity-70'
                    : col.visible
                    ? 'border-slate-200 bg-slate-50 text-slate-800 hover:border-indigo-300'
                    : 'border-slate-200 bg-slate-100 text-slate-400'
                }`}
                title="Drag to reorder column, or check/uncheck to show/hide"
              >
                <GripVertical className="w-3 h-3 text-slate-400" />
                <input
                  type="checkbox"
                  checked={col.visible}
                  onChange={() => toggleColumnVisibility(col.id)}
                  className="w-3.5 h-3.5 rounded text-indigo-600 cursor-pointer"
                />
                <span>{col.label}</span>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={handleResetLayout}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
            title="Reset columns and item order"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
        </div>

        {/* Live Bill Preview Area */}
        <div className="p-5 overflow-y-auto flex-1 bg-slate-100/80 flex justify-center">
          {isThermal ? (
            /* POS Thermal Roll Receipt Live Preview */
            <div className={`bg-white border border-slate-300 shadow-md p-4 font-mono text-slate-900 h-fit ${
              reportSize === '58mm' ? 'w-[250px] text-[10px]' : 'w-[330px] text-[11px]'
            }`}>
              <div className="text-center font-bold text-xs">TAX INVOICE / RECEIPT</div>
              <div className="text-center font-extrabold uppercase mt-0.5">{shopInfo.shopName}</div>
              {shopInfo.address && <div className="text-center text-[10px]">{shopInfo.address}</div>}
              {shopInfo.phone && <div className="text-center text-[10px]">PH: {shopInfo.phone}</div>}
              {shopInfo.gstNo && <div className="text-center text-[10px]">GST: {shopInfo.gstNo}</div>}

              <div className="border-t border-dashed border-slate-500 my-2" />

              <div className="flex justify-between">
                <span>Bill: {billNo}</span>
                <span>{billDate}</span>
              </div>
              <div className="truncate">School: {student.school_name || '-'}</div>
              <div className="font-bold">{classTitle} (Sec {student.section || 'A'})</div>
              <div>Student: {student.student_name}</div>
              <div>ID: {student.student_id}</div>

              <div className="border-t border-dashed border-slate-500 my-2" />

              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-dashed border-slate-500">
                    {visibleColumns.map((col) => (
                      <th
                        key={`th-t-${col.id}`}
                        className={`py-1 ${
                          col.id === 'sl' ? 'w-6' :
                          col.id === 'qty' ? 'text-center w-6' :
                          col.id === 'gst' ? 'text-center' :
                          col.id === 'price' || col.id === 'amount' ? 'text-right' : ''
                        }`}
                      >
                        {col.thermalLabel}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orderedRows.length === 0 ? (
                    <tr>
                      <td colSpan={Math.max(1, visibleColumns.length)} className="py-4 text-center text-slate-400">No items issued</td>
                    </tr>
                  ) : (
                    orderedRows.map((row, idx) => {
                      if (row.isSubtotalRow) {
                        return (
                          <tr key={`sub-${idx}`} className="border-y border-dashed border-slate-500 font-bold bg-slate-50">
                            {visibleColumns.map((col) => (
                              <td
                                key={`sub-t-${col.id}`}
                                className={`py-1 ${col.id === 'amount' ? 'text-right' : ''}`}
                              >
                                {col.id === labelColId ? row.label : col.id === 'amount' ? row.amount.toFixed(2) : ''}
                              </td>
                            ))}
                          </tr>
                        );
                      }
                      const qty = Math.max(1, parseInt(row.qty) || 1);
                      const price = parseFloat(row.price) || 0;
                      const amount = row._amount ?? 0;
                      const gstLabel = row._taxRate > 0 ? ` +${row._taxRate}% GST` : '';
                      const statusShort = row._status === 'ISSUED' ? 'ISSUED' : (row._status === 'DECLINED' ? 'NOT TAKEN' : 'PENDING');
                      const strikeCls = row._isNotTaken ? 'line-through text-slate-400' : '';
                      const rowKey = getItemKey(row, idx);
                      return (
                        <tr
                          key={`t-${rowKey}-${idx}`}
                          draggable
                          onDragStart={() => setDragItemKey(rowKey)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => handleItemRowDrop(rowKey)}
                          onDragEnd={() => setDragItemKey(null)}
                          className={`${strikeCls} cursor-grab active:cursor-grabbing ${dragItemKey === rowKey ? 'opacity-50 bg-indigo-50' : ''}`}
                          title="Drag row to reorder item"
                        >
                          {visibleColumns.map((col) => {
                            if (col.id === 'sl') return <td key="sl" className="py-1 align-top">{row.sl}.</td>;
                            if (col.id === 'short_name') {
                              return (
                                <td key="short_name" className="py-1 pr-1">
                                  <div className={strikeCls}>{row.short_name || row.name}</div>
                                  {labelColId === 'short_name' && (
                                    <div className="text-[9px] text-slate-500 no-underline">
                                      @{price.toFixed(2)}{gstLabel} &bull; <span className="font-bold">{statusShort}</span>
                                    </div>
                                  )}
                                </td>
                              );
                            }
                            if (col.id === 'name') {
                              return (
                                <td key="name" className="py-1 pr-1">
                                  <div className={strikeCls}>{row.name}</div>
                                  {labelColId === 'name' && (
                                    <div className="text-[9px] text-slate-500 no-underline">
                                      @{price.toFixed(2)}{gstLabel} &bull; <span className="font-bold">{statusShort}</span>
                                    </div>
                                  )}
                                </td>
                              );
                            }
                            if (col.id === 'price') return <td key="price" className="py-1 text-right align-top">{price.toFixed(2)}</td>;
                            if (col.id === 'qty') return <td key="qty" className="py-1 text-center align-top">{qty}</td>;
                            if (col.id === 'gst') return <td key="gst" className="py-1 text-center align-top">{row._taxRate > 0 ? `${row._taxRate}%` : '0%'}</td>;
                            if (col.id === 'amount') return <td key="amount" className="py-1 text-right align-top">{amount.toFixed(2)}</td>;
                            return null;
                          })}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>

              <div className="border-t border-dashed border-slate-500 my-2" />

              <div className="space-y-0.5">
                <div className="flex justify-between font-extrabold text-xs">
                  <span>GRAND TOTAL</span>
                  <span>₹{grandTotal.toFixed(2)}</span>
                </div>
                {concession > 0 && (
                  <div className="flex justify-between">
                    <span>CONCESSION</span>
                    <span>-₹{concession.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold">
                  <span>NET PAYABLE</span>
                  <span>₹{netPayable.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span>PAID</span>
                  <span>₹{paidAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-extrabold">
                  <span>DUE BALANCE</span>
                  <span>₹{dueAmount.toFixed(2)}</span>
                </div>
                {refundAmount > 0 && (
                  <div className="flex justify-between font-extrabold text-amber-700 border-t border-dashed border-amber-400 pt-1 mt-1">
                    <span>REFUNDABLE</span>
                    <span>₹{refundAmount.toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-slate-500 my-2" />
              <div className="text-center text-[10px]">
                Total: {billableItems.length} | Issued: {issuedCount} | Pending: {pendingCount} | Not Taken: {declinedCount}
              </div>
              <div className="text-center font-bold">STATUS: {paymentStatus} | MODE: {paymentMode}</div>
              {transactionNo && <div className="text-center text-[10px]">TXN NO: {transactionNo}</div>}
              {student.remarks && <div className="text-center text-[10px] mt-0.5">Note: {student.remarks}</div>}
              <div className="text-center mt-2 text-[10px]">** Thank You **</div>
            </div>
          ) : (
            /* A4 Standard Tax Invoice Sheet Live Preview */
            <div className="bg-white border border-slate-300 shadow-md p-6 w-full text-slate-900 text-xs h-fit">
              <div className="text-center font-bold text-xs tracking-wider mb-1">TAX INVOICE</div>
              <div className="text-lg font-extrabold uppercase tracking-tight">{shopInfo.shopName}</div>
              {shopInfo.address && <div className="text-[11px] font-semibold text-slate-700">{shopInfo.address}</div>}
              <div className="flex flex-wrap justify-between gap-2 text-[11px] font-semibold text-slate-700 mt-1">
                <span>{shopInfo.phone ? `PHONE NO. ${shopInfo.phone}` : `BILL NO: ${billNo}`}</span>
                <span>{shopInfo.gstNo ? `GST: ${shopInfo.gstNo}` : `DATE: ${billDate}`}</span>
              </div>

              <div className="flex flex-wrap items-end justify-between gap-3 my-3">
                <div className="text-xl font-extrabold text-slate-900">{classTitle}</div>
                <div className="text-[11px] text-slate-700 sm:text-right space-y-0.5">
                  <div><strong>Student:</strong> {student.student_name} (<span className="font-mono">{student.student_id}</span>)</div>
                  <div><strong>School:</strong> {student.school_name || '-'} &bull; Sec {student.section || 'A'}</div>
                  <div><strong>Bill:</strong> {billNo} &bull; <strong>Date:</strong> {billDate}</div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-slate-800 text-xs">
                  <thead>
                    <tr className="bg-slate-50">
                      {visibleColumns.map((col) => (
                        <th
                          key={`th-a4-${col.id}`}
                          className={`border border-slate-800 py-1.5 px-2 ${
                            col.id === 'sl' ? 'text-center w-14' :
                            col.id === 'short_name' || col.id === 'name' ? 'text-left' :
                            col.id === 'price' ? 'text-right w-20' :
                            col.id === 'qty' ? 'text-center w-14' :
                            col.id === 'gst' ? 'text-center w-16' :
                            'text-right w-24'
                          }`}
                        >
                          {col.id === 'sl' ? 'SL.NO.' : (col.id === 'short_name' || col.id === 'name') ? 'ITEM / NAME' : col.label.toUpperCase()}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {orderedRows.length === 0 ? (
                      <tr>
                        <td colSpan={Math.max(1, visibleColumns.length)} className="border border-slate-800 py-6 text-center text-slate-400">
                          No books or items marked purchased yet.
                        </td>
                      </tr>
                    ) : (
                      orderedRows.map((row, idx) => {
                        if (row.isSubtotalRow) {
                          return (
                            <tr key={`a4-sub-${idx}`} className="bg-slate-50 font-bold">
                              {visibleColumns.map((col) => (
                                <td
                                  key={`a4-sub-${col.id}`}
                                  className={`border border-slate-800 py-1 px-2 ${
                                    col.id === labelColId ? 'text-center' : col.id === 'amount' ? 'text-right font-mono' : ''
                                  }`}
                                >
                                  {col.id === labelColId ? row.label : col.id === 'amount' ? row.amount.toFixed(2) : ''}
                                </td>
                              ))}
                            </tr>
                          );
                        }
                        const qty = Math.max(1, parseInt(row.qty) || 1);
                        const price = parseFloat(row.price) || 0;
                        const amount = row._amount ?? 0;
                        const gst = row._taxRate > 0 ? `${row._taxRate}%` : '0%';
                        const statusLabel = row._status === 'ISSUED' ? 'Issued' : (row._status === 'DECLINED' ? 'Not Taken' : 'Pending (Due)');
                        const statusCls = row._status === 'ISSUED'
                          ? 'text-emerald-700'
                          : (row._status === 'DECLINED' ? 'text-slate-400' : 'text-amber-700');
                        const strikeCls = row._isNotTaken ? 'line-through text-slate-400 bg-slate-50/70' : '';
                        const rowKey = getItemKey(row, idx);
                        return (
                          <tr
                            key={`a4-${rowKey}-${idx}`}
                            draggable
                            onDragStart={() => setDragItemKey(rowKey)}
                            onDragOver={(e) => e.preventDefault()}
                            onDrop={() => handleItemRowDrop(rowKey)}
                            onDragEnd={() => setDragItemKey(null)}
                            className={`${strikeCls} cursor-grab active:cursor-grabbing ${dragItemKey === rowKey ? 'opacity-50 bg-indigo-50' : ''}`}
                            title="Drag row to reorder item"
                          >
                            {visibleColumns.map((col) => {
                              if (col.id === 'sl') return <td key="sl" className="border border-slate-800 py-1 px-2 text-center">{row.sl}</td>;
                              if (col.id === 'short_name') {
                                return (
                                  <td key="short_name" className="border border-slate-800 py-1 px-2">
                                    <div className={row._isNotTaken ? 'line-through' : ''}>{row.short_name || row.name}</div>
                                    {labelColId === 'short_name' && <div className={`text-[10px] font-bold ${statusCls}`}>{statusLabel}</div>}
                                  </td>
                                );
                              }
                              if (col.id === 'name') {
                                return (
                                  <td key="name" className="border border-slate-800 py-1 px-2">
                                    <div className={row._isNotTaken ? 'line-through' : ''}>{row.name}</div>
                                    {labelColId === 'name' && <div className={`text-[10px] font-bold ${statusCls}`}>{statusLabel}</div>}
                                  </td>
                                );
                              }
                              if (col.id === 'price') return <td key="price" className="border border-slate-800 py-1 px-2 text-right font-mono">{price.toFixed(2)}</td>;
                              if (col.id === 'qty') return <td key="qty" className="border border-slate-800 py-1 px-2 text-center">{qty}</td>;
                              if (col.id === 'gst') return <td key="gst" className="border border-slate-800 py-1 px-2 text-center">{gst}</td>;
                              if (col.id === 'amount') return <td key="amount" className="border border-slate-800 py-1 px-2 text-right font-mono">{amount.toFixed(2)}</td>;
                              return null;
                            })}
                          </tr>
                        );
                      })
                    )}
                    <tr className="font-extrabold text-sm bg-slate-50">
                      {visibleColumns.map((col) => (
                        <td
                          key={`grand-${col.id}`}
                          className={`border border-slate-800 py-1.5 px-2 ${
                            col.id === labelColId ? 'text-center' : col.id === 'amount' ? 'text-right font-mono' : ''
                          }`}
                        >
                          {col.id === labelColId ? 'Grand Total' : col.id === 'amount' ? grandTotal.toFixed(2) : ''}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-3 flex flex-wrap justify-between items-start gap-4 text-xs">
                <div className="space-y-0.5 text-slate-600">
                  {student.father_name && <div><strong>Father:</strong> {student.father_name}</div>}
                  {student.remarks && <div><strong>Remarks:</strong> {student.remarks}</div>}
                  <div>
                    <strong>Items:</strong> Total {billableItems.length} &bull;{' '}
                    <span className="text-emerald-700 font-semibold">Issued: {issuedCount}</span> &bull;{' '}
                    <span className="text-amber-700 font-semibold">Pending: {pendingCount}</span> &bull;{' '}
                    <span className="text-slate-500 font-semibold">Not Taken: {declinedCount}</span>
                  </div>
                  <div><strong>Payment Status:</strong> <span className="font-bold text-slate-900">{paymentStatus}</span> &bull; <strong>Mode:</strong> <span className="font-bold text-indigo-700">{paymentMode}</span>{transactionNo ? <> &bull; <strong>Txn No:</strong> <span className="font-mono font-bold text-slate-800">{transactionNo}</span></> : null}</div>
                </div>
                <div className="border border-slate-800 px-3 py-2 min-w-[230px] space-y-1 text-xs">
                  {concession > 0 && (
                    <div className="flex justify-between text-amber-800">
                      <span>Concession{student.concession_reason ? ` (${student.concession_reason})` : ''}:</span>
                      <span className="font-mono font-bold">-{concession.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold">
                    <span>Net Payable:</span>
                    <span className="font-mono">₹{netPayable.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700 font-semibold">
                    <span>Paid Amount:</span>
                    <span className="font-mono">₹{paidAmount.toFixed(2)}</span>
                  </div>
                  <div className={`flex justify-between font-extrabold ${dueAmount > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                    <span>Due Balance:</span>
                    <span className="font-mono">₹{dueAmount.toFixed(2)}</span>
                  </div>
                  {refundAmount > 0 && (
                    <div className="flex justify-between font-extrabold text-amber-700 border-t border-dashed border-amber-300 pt-1 mt-1">
                      <span>Refundable Amount:</span>
                      <span className="font-mono">₹{refundAmount.toFixed(2)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
          <div className="text-[11px] text-slate-500">
            Active Report Size: <strong className="text-slate-800">{REPORT_SIZES.find((s) => s.id === reportSize)?.label}</strong>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold transition"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition"
            >
              <Printer className="w-4 h-4" />
              <span>Print ({reportSize})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
