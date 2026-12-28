import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  BookOpen,
  School,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  Download,
  Package,
  ShoppingCart,
  Clock,
  Boxes,
  Plus,
  History,
  GraduationCap,
  Calendar,
  Receipt,
  Search,
  ArrowLeft,
  ArrowRight
} from 'lucide-react';
import { reportsAPI, schoolsAPI, mastersAPI } from '../../services/api';
import StudentBillModal from '../students/StudentBillModal';
import SchoolAccountPanel from '../schools/SchoolAccountPanel';

// Reusable School-Wise Books Report displaying Total, Remaining, Sold and Due books per school
export default function SchoolWiseBooksReport({
  initialSchoolFilter = 'ALL',
  onAddBookForSchool,
  onViewBundleLogs,
  onViewBundles,
  embedded = false
}) {
  const [reportTab, setReportTab] = useState(embedded ? 'school' : 'hub');
  const [schoolFilter, setSchoolFilter] = useState(initialSchoolFilter);
  const [classFilter, setClassFilter] = useState('');
  const [bundleFilter, setBundleFilter] = useState('ALL');
  const [expandedSchools, setExpandedSchools] = useState({});

  // Filters for Student-Wise & School-Wise Sale Reports
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('ALL');
  const [paymentModeFilter, setPaymentModeFilter] = useState('ALL');
  const [studentSearch, setStudentSearch] = useState('');
  const [billStudent, setBillStudent] = useState(null);

  useEffect(() => {
    setSchoolFilter(initialSchoolFilter || 'ALL');
  }, [initialSchoolFilter]);

  const { data: schoolsList = [] } = useQuery({
    queryKey: ['schools'],
    queryFn: async () => {
      const res = await schoolsAPI.getAll();
      return res.data || [];
    }
  });

  const { data: mastersData } = useQuery({
    queryKey: ['masters-all'],
    queryFn: async () => {
      const res = await mastersAPI.getAll();
      return res.data || {};
    }
  });
  const classesList = mastersData?.classes || [];

  const {
    data: reportData,
    isLoading: loading,
    refetch: refetchReport
  } = useQuery({
    queryKey: ['school-books-report', schoolFilter, classFilter],
    queryFn: async () => {
      const params = {};
      if (schoolFilter && schoolFilter !== 'ALL') params.school_id = schoolFilter;
      if (classFilter) params.class_id = classFilter;
      const res = await reportsAPI.getSchoolBooks(params);
      return res.data || { summary: {}, schools: [] };
    }
  });

  const summary = reportData?.summary || {
    total_schools: 0,
    total_titles: 0,
    total_books: 0,
    remaining_books: 0,
    sold_books: 0,
    due_books: 0,
    pending_issue_books: 0,
    payment_due_books: 0,
    total_sale_amount: 0,
    total_due_amount: 0
  };

  const schoolRows = reportData?.schools || [];

  const {
    data: bundleReportData,
    isLoading: bundleLoading,
    refetch: refetchBundleReport
  } = useQuery({
    queryKey: ['bundle-students-report', schoolFilter, classFilter, bundleFilter],
    queryFn: async () => {
      const params = {};
      if (schoolFilter && schoolFilter !== 'ALL' && schoolFilter !== 'GLOBAL') params.school_id = schoolFilter;
      if (classFilter) params.class_id = classFilter;
      if (bundleFilter && bundleFilter !== 'ALL') params.bundle_id = bundleFilter;
      const res = await reportsAPI.getBundleStudents(params);
      return res.data || { bundles: [] };
    },
    enabled: reportTab === 'bundle'
  });

  const bundleReports = bundleReportData?.bundles || [];

  // Query Student-Wise Report
  const {
    data: studentWiseData,
    isLoading: studentWiseLoading,
    refetch: refetchStudentWise
  } = useQuery({
    queryKey: ['student-wise-report', schoolFilter, classFilter, paymentStatusFilter, paymentModeFilter, startDate, endDate, studentSearch],
    queryFn: async () => {
      const params = {};
      if (schoolFilter && schoolFilter !== 'ALL' && schoolFilter !== 'GLOBAL') params.school_id = schoolFilter;
      if (classFilter) params.class_id = classFilter;
      if (paymentStatusFilter && paymentStatusFilter !== 'ALL') params.payment_status = paymentStatusFilter;
      if (paymentModeFilter && paymentModeFilter !== 'ALL') params.payment_mode = paymentModeFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (studentSearch.trim()) params.search = studentSearch.trim();
      const res = await reportsAPI.getStudentWise(params);
      return res.data || { summary: {}, students: [] };
    },
    enabled: reportTab === 'student-wise'
  });

  const studentWiseSummary = studentWiseData?.summary || {
    total_students: 0,
    total_gross: 0,
    total_concession: 0,
    total_net_payable: 0,
    total_paid: 0,
    total_due: 0,
    paid_count: 0,
    partial_count: 0,
    unpaid_count: 0,
    payment_mode_totals: {}
  };
  const studentWiseRows = studentWiseData?.students || [];

  // Query School-Wise Sale Report (Class-Wise & Date-Wise)
  const {
    data: schoolSalesData,
    isLoading: schoolSalesLoading,
    refetch: refetchSchoolSales
  } = useQuery({
    queryKey: ['school-sales-report', schoolFilter, classFilter, startDate, endDate],
    queryFn: async () => {
      const params = {};
      if (schoolFilter && schoolFilter !== 'ALL' && schoolFilter !== 'GLOBAL') params.school_id = schoolFilter;
      if (classFilter) params.class_id = classFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const res = await reportsAPI.getSchoolSales(params);
      return res.data || { summary: {}, schools: [], rows: [] };
    },
    enabled: reportTab === 'school-sales'
  });

  const schoolSalesSummary = schoolSalesData?.summary || {
    total_schools: 0,
    total_classes: 0,
    total_students: 0,
    total_items_sold: 0,
    total_gross: 0,
    total_concession: 0,
    total_net_sale: 0,
    total_paid: 0,
    total_due: 0,
    payment_mode_totals: {}
  };
  const schoolSalesRows = schoolSalesData?.rows || [];

  const handleExportStudentWiseCsv = () => {
    const headers = [
      'Entry Date', 'Student ID', 'Student Name', 'Father Name', 'School', 'Class', 'Section',
      'Issued Items', 'Pending Items', 'Not Taken', 'Gross (INR)', 'Concession (INR)',
      'Net Payable (INR)', 'Paid (INR)', 'Due (INR)', 'Payment Mode', 'Transaction No', 'Payment Status'
    ];
    const rows = studentWiseRows.map((s) => [
      s.entry_date || '',
      `"${(s.student_id || '').replace(/"/g, '""')}"`,
      `"${(s.student_name || '').replace(/"/g, '""')}"`,
      `"${(s.father_name || '').replace(/"/g, '""')}"`,
      `"${(s.school_name || '').replace(/"/g, '""')}"`,
      `"${s.class_grade || ''}"`,
      `"${s.section || 'A'}"`,
      s.issued_count || 0,
      s.pending_count || 0,
      s.declined_count || 0,
      (s.total_payment || 0).toFixed(2),
      (s.concession || 0).toFixed(2),
      (s.net_payable || 0).toFixed(2),
      (s.paid_amount || 0).toFixed(2),
      (s.due_amount || 0).toFixed(2),
      s.payment_mode || 'CASH',
      `"${(s.transaction_no || '').replace(/"/g, '""')}"`,
      s.payment_status || 'UNPAID'
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `Student_Wise_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportSchoolSalesCsv = () => {
    const headers = [
      'School', 'Class', 'Sale Date', 'Students', 'Items Sold Qty',
      'Gross Sale (INR)', 'Concession (INR)', 'Net Sale (INR)', 'Paid (INR)', 'Due (INR)'
    ];
    const rows = schoolSalesRows.map((r) => [
      `"${(r.school_name || '').replace(/"/g, '""')}"`,
      `"${r.class_grade || ''}"`,
      r.sale_date || '',
      r.students_count || 0,
      r.items_sold_qty || 0,
      (r.gross_amount || 0).toFixed(2),
      (r.concession_amount || 0).toFixed(2),
      (r.net_sale_amount || 0).toFixed(2),
      (r.paid_amount || 0).toFixed(2),
      (r.due_amount || 0).toFixed(2)
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `School_Wise_Sale_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportBundleCsv = () => {
    const headers = [
      'Bundle Code',
      'Bundle Name',
      'School',
      'Class',
      'Student ID',
      'Student Name',
      'Section',
      'Assigned',
      'Net Payable (INR)',
      'Paid Amount (INR)',
      'Due Amount (INR)',
      'Payment Status',
      'Issued Items',
      'Pending Items',
      'Declined Items'
    ];
    const rows = [];
    for (const b of bundleReports) {
      for (const st of b.students || []) {
        rows.push([
          `"${(b.bundle_code || '').replace(/"/g, '""')}"`,
          `"${(b.bundle_name || '').replace(/"/g, '""')}"`,
          `"${(b.school_name || '').replace(/"/g, '""')}"`,
          `"${(b.class_grade || '').replace(/"/g, '""')}"`,
          `"${(st.student_id || '').replace(/"/g, '""')}"`,
          `"${(st.student_name || '').replace(/"/g, '""')}"`,
          `"${st.section || 'A'}"`,
          st.assigned ? 'YES' : 'NO',
          (st.net_payable || 0).toFixed(2),
          (st.paid_amount || 0).toFixed(2),
          (st.due_amount || 0).toFixed(2),
          st.payment_status || 'UNPAID',
          `"${(st.issued_items || []).map((it) => it.item_name).join('; ').replace(/"/g, '""')}"`,
          `"${(st.pending_items || []).map((it) => it.item_name).join('; ').replace(/"/g, '""')}"`,
          `"${(st.declined_items || []).map((it) => it.item_name).join('; ').replace(/"/g, '""')}"`
        ]);
      }
    }
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `Bundle_Wise_Student_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const toggleExpand = (key) => {
    setExpandedSchools((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // Export current school-wise report as CSV
  const handleExportCsv = () => {
    const headers = [
      'School Code',
      'School Name',
      'Board',
      'Students',
      'Titles',
      'Total Books',
      'Remaining Stock',
      'Sold Books',
      'Due Books (Pending)',
      'Unpaid / Credit Books',
      'Sale Amount (INR)',
      'Fee Due Amount (INR)'
    ];
    const rows = schoolRows.map((r) => [
      `"${(r.school_code || '').replace(/"/g, '""')}"`,
      `"${(r.school_name || '').replace(/"/g, '""')}"`,
      `"${r.board_type || ''}"`,
      r.total_students || 0,
      r.total_titles || 0,
      r.total_books || 0,
      r.remaining_books || 0,
      r.sold_books || 0,
      r.due_books || 0,
      r.payment_due_books || 0,
      (r.sale_amount || 0).toFixed(2),
      (r.due_amount || 0).toFixed(2)
    ]);

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `School_Wise_Books_Report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className={embedded ? 'space-y-5' : 'w-full space-y-5'}>
      {/* Header (shown on standalone Reports Management page) */}
      {!embedded && reportTab === 'hub' && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-slate-700" />
              <span>Reports Management</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => refetchReport()}
              className="p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Reports"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleExportCsv}
              disabled={schoolRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-xs transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      )}

      {!embedded && reportTab !== 'hub' && (
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setReportTab('hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Reports Management</span>
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              {reportTab === 'school'
                ? 'School & Book Stock Report'
                : reportTab === 'student-wise'
                  ? 'Student-Wise Report'
                  : reportTab === 'school-sales'
                    ? 'School Sale Report (Class & Date)'
                    : reportTab === 'accounts'
                      ? 'School Accounts & Expenses Report'
                      : 'Bundle-Wise Student Delivery Report'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => refetchReport()}
              className="p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Report"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleExportCsv}
              disabled={schoolRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-xs transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      )}

      {/* Standalone Reports Management Hub (matching Warehouse Management Hub style) */}
      {!embedded && reportTab === 'hub' && (
        <div className="space-y-5">
          {/* Overall Summary Strip (single white card with colored stat boxes) */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Total Items</div>
                <div className="text-base font-bold text-slate-900">{summary.total_books}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
                <div className="text-[10px] uppercase font-semibold text-emerald-700">Remaining Stock</div>
                <div className="text-base font-bold text-emerald-700">{summary.remaining_books}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Sold Items</div>
                <div className="text-base font-bold text-slate-900">{summary.sold_books}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                <div className="text-[10px] uppercase font-semibold text-amber-700">Due Items</div>
                <div className="text-base font-bold text-amber-700">{summary.due_books}</div>
              </div>
            </div>
          </div>

          {/* Report Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[
              {
                key: 'school',
                title: 'School & Book Stock Report',
                subtitle: 'School-wise & warehouse stock, sold & due',
                icon: School
              },
              {
                key: 'student-wise',
                title: 'Student-Wise Report',
                subtitle: 'Student fees, paid, due, concession & bills',
                icon: GraduationCap
              },
              {
                key: 'school-sales',
                title: 'School Sale Report (Class & Date)',
                subtitle: 'Class-wise & date-range sales breakdown',
                icon: Calendar
              },
              {
                key: 'bundle',
                title: 'Bundle-Wise Delivery Report',
                subtitle: 'Bundle distribution & student delivery status',
                icon: Package
              },
              {
                key: 'accounts',
                title: 'School Accounts & Expenses',
                subtitle: 'Deposits, staff/school expenses & ledger',
                icon: Boxes
              }
            ].map((card) => {
              const IconComp = card.icon;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setReportTab(card.key)}
                  className="text-left p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-400 hover:shadow-md transition group flex flex-col justify-between gap-4"
                >
                  <div className="w-11 h-11 rounded-xl border bg-slate-100 text-slate-800 border-slate-200 flex items-center justify-center">
                    <IconComp className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 flex items-center justify-between gap-2">
                      <span>{card.title}</span>
                      <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-900 group-hover:translate-x-0.5 transition shrink-0" />
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{card.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {!embedded && reportTab === 'accounts' && (
        <SchoolAccountPanel />
      )}

      {/* Report Mode Switcher (only shown inside embedded school view) */}
      {embedded && (
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1 border border-slate-200 gap-1">
          <button
            type="button"
            onClick={() => setReportTab('school')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              reportTab === 'school'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            School &amp; Book Stock Report
          </button>
          <button
            type="button"
            onClick={() => setReportTab('student-wise')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              reportTab === 'student-wise'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student-Wise Report
          </button>
          <button
            type="button"
            onClick={() => setReportTab('school-sales')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              reportTab === 'school-sales'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            School Sale Report (Class &amp; Date)
          </button>
          <button
            type="button"
            onClick={() => setReportTab('bundle')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
              reportTab === 'bundle'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Bundle-Wise Student Delivery Report
          </button>
        </div>

        {reportTab === 'bundle' && (
          <div className="flex items-center gap-2">
            <select
              value={bundleFilter}
              onChange={(e) => setBundleFilter(e.target.value)}
              className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Matching Bundles</option>
              {bundleReports.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bundle_name} ({b.bundle_code})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => refetchBundleReport()}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Bundle Report"
            >
              <RefreshCw className={`w-4 h-4 ${bundleLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleExportBundleCsv}
              disabled={bundleReports.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export Bundle CSV</span>
            </button>
          </div>
        )}
      </div>
      )}

      {(reportTab === 'bundle' || reportTab === 'school') && (reportTab === 'bundle' ? (
        <div className="space-y-4">
          {bundleReports.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-xs text-slate-400">
              {bundleLoading ? 'Loading bundle-wise student report...' : 'No bundles found for selected school/class filters.'}
            </div>
          ) : (
            bundleReports.map((b) => (
              <div key={b.id} className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="p-4 border-b border-slate-100 bg-slate-50/70 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200">
                        {b.bundle_code}
                      </span>
                      <h3 className="text-sm font-extrabold text-slate-900">{b.bundle_name}</h3>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1">
                      {b.school_name} &bull; {b.class_grade} &bull; Kit Price: <strong className="text-slate-800">₹{parseFloat(b.bundle_price || 0).toFixed(2)}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] font-bold">
                    <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                      Prepared: {b.prepared_qty} | Issued: {b.issued_qty} | Rem: {b.remaining_qty}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700">
                      Delivered: {b.summary?.fully_delivered_students || 0}/{b.summary?.assigned_students || 0}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-700">
                      Pending Items Students: {b.summary?.pending_delivery_students || 0}
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-4">Student</th>
                        <th className="py-2.5 px-3">Payment</th>
                        <th className="py-2.5 px-3">Issued (Liya)</th>
                        <th className="py-2.5 px-3">Pending (Dena Baki)</th>
                        <th className="py-2.5 px-3">Not Taken (Nahi Liya)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {(b.students || []).length === 0 ? (
                        <tr>
                          <td colSpan="5" className="py-6 text-center text-slate-400">
                            No students enrolled in {b.school_name} - {b.class_grade}.
                          </td>
                        </tr>
                      ) : (
                        b.students.map((st) => (
                          <tr key={st.id} className="hover:bg-slate-50/70 align-top">
                            <td className="py-2.5 px-4 whitespace-nowrap">
                              <div className="font-bold text-slate-900">{st.student_name}</div>
                              <div className="text-[10px] font-mono text-slate-400">
                                {st.student_id} &bull; Sec {st.section}
                                {!st.assigned && <span className="ml-1 text-amber-600 font-sans font-semibold">(Bundle Not Assigned)</span>}
                              </div>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <div className="font-bold text-slate-900">
                                ₹{st.paid_amount.toFixed(0)} / ₹{st.net_payable.toFixed(0)}
                              </div>
                              <span className={`inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                st.payment_status === 'PAID'
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : st.payment_status === 'PARTIAL'
                                  ? 'bg-amber-50 text-amber-700'
                                  : 'bg-red-50 text-red-600'
                              }`}>
                                {st.payment_status}{st.due_amount > 0 ? ` (Due ₹${st.due_amount.toFixed(0)})` : ''}
                              </span>
                            </td>
                            <td className="py-2.5 px-3">
                              {st.issued_items.length === 0 ? (
                                <span className="text-slate-300">-</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {st.issued_items.map((it) => (
                                    <span key={it.item_code} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold">
                                      {it.item_name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              {st.pending_items.length === 0 ? (
                                <span className="text-slate-300">-</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {st.pending_items.map((it) => (
                                    <span key={it.item_code} className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold">
                                      {it.item_name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-3">
                              {st.declined_items.length === 0 ? (
                                <span className="text-slate-300">-</span>
                              ) : (
                                <div className="flex flex-wrap gap-1">
                                  {st.declined_items.map((it) => (
                                    <span key={it.item_code} className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold">
                                      {it.item_name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
      <>
      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Books</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Boxes className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-2">{summary.total_books || 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {summary.total_titles || 0} book titles across {summary.total_schools || 0} schools
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-emerald-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Remaining Stock</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">{summary.remaining_books || 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">Available unsold stock in hand</div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-indigo-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">Sold Books</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-indigo-700 mt-2">{summary.sold_books || 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            Sale Value: <span className="font-bold text-slate-800">₹{(summary.total_sale_amount || 0).toLocaleString()}</span>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-amber-200/80 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-700">Due Books (Pending)</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-2">{summary.due_books || 0}</div>
          <div className="text-[11px] text-slate-500 mt-1">
            Unpaid/Credit Books: <span className="font-bold text-red-600">{summary.payment_due_books || 0}</span> &bull; ₹{(summary.total_due_amount || 0).toLocaleString()} due
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {!(embedded && initialSchoolFilter && initialSchoolFilter !== 'ALL') && (
            <div className="flex items-center gap-2">
              <School className="w-4 h-4 text-indigo-600" />
              <select
                value={schoolFilter}
                onChange={(e) => setSchoolFilter(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white text-slate-800 font-semibold outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="ALL">All Schools + Main Warehouse</option>
                <option value="GLOBAL">Main Warehouse (Godown Stock)</option>
                {schoolsList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white text-slate-700 font-medium outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Classes</option>
            {classesList.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {embedded && (
          <div className="flex flex-wrap items-center gap-2">
            {onViewBundles && (
              <button
                type="button"
                onClick={() => onViewBundles(schoolFilter)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-semibold transition"
              >
                <Package className="w-3.5 h-3.5" />
                <span>School Bundles</span>
              </button>
            )}
            {onViewBundleLogs && (
              <button
                type="button"
                onClick={() => onViewBundleLogs(schoolFilter)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 text-xs font-semibold transition"
              >
                <History className="w-3.5 h-3.5" />
                <span>Bundle Logs</span>
              </button>
            )}
            <button
              onClick={() => refetchReport()}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Report"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleExportCsv}
              disabled={schoolRows.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-sm transition disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>
          </div>
        )}
      </div>

      {/* School-Wise Summary Table with Expandable Book-Level Details */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-indigo-600" />
            <span>School-Wise Stock, Sale & Due Breakdown</span>
          </h3>
          <span className="text-xs text-slate-400">Click a school row to view individual books</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">School</th>
                <th className="py-3 px-3 text-center">Students</th>
                <th className="py-3 px-3 text-center">Titles</th>
                <th className="py-3 px-3 text-right">Total Books</th>
                <th className="py-3 px-3 text-right">Remaining</th>
                <th className="py-3 px-3 text-right">Sold</th>
                <th className="py-3 px-3 text-right">Due Books</th>
                <th className="py-3 px-4 text-right">Sale / Fee Due (₹)</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schoolRows.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-slate-400">
                    {loading ? 'Generating school-wise report...' : 'No school or book data found for selected filters.'}
                  </td>
                </tr>
              ) : (
                schoolRows.map((row) => {
                  const rowKey = row.is_global_bucket ? 'GLOBAL' : `school-${row.school_id}`;
                  const isExpanded = Boolean(expandedSchools[rowKey]);

                  return (
                    <React.Fragment key={rowKey}>
                      <tr
                        onClick={() => toggleExpand(rowKey)}
                        className={`cursor-pointer transition ${
                          row.is_global_bucket ? 'bg-slate-50/70 hover:bg-slate-100/70' : 'hover:bg-blue-50/30'
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                <span>{row.school_name}</span>
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                                  row.is_global_bucket
                                    ? 'bg-purple-100 text-purple-700'
                                    : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                                }`}>
                                  {row.school_code}
                                </span>
                              </div>
                              {!row.is_global_bucket && (
                                <div className="text-[11px] text-slate-400 mt-0.5">
                                  {row.board_type} &bull; {row.curriculum}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-3 text-center font-semibold text-slate-700">
                          {row.is_global_bucket ? '-' : row.total_students}
                        </td>
                        <td className="py-3.5 px-3 text-center font-semibold text-slate-700">
                          {row.total_titles}
                        </td>
                        <td className="py-3.5 px-3 text-right font-extrabold text-slate-900">
                          {row.total_books}
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <span className={`px-2 py-0.5 rounded-full font-bold ${
                            row.remaining_books > 0
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}>
                            {row.remaining_books}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <span className="px-2 py-0.5 rounded-full font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {row.sold_books}
                          </span>
                        </td>
                        <td className="py-3.5 px-3 text-right">
                          <div className="flex flex-col items-end gap-0.5">
                            <span className={`px-2 py-0.5 rounded-full font-bold ${
                              row.due_books > 0
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}>
                              {row.due_books} pending
                            </span>
                            {row.payment_due_books > 0 && (
                              <span className="text-[10px] font-semibold text-red-600">
                                {row.payment_due_books} unpaid
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="font-bold text-slate-900">₹{(row.sale_amount || 0).toLocaleString()}</div>
                          {!row.is_global_bucket && row.due_amount > 0 && (
                            <div className="text-[10px] font-bold text-red-600">
                              Due: ₹{row.due_amount.toLocaleString()}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => toggleExpand(rowKey)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 font-semibold text-[11px]"
                            >
                              {isExpanded ? 'Hide Books' : `Books (${row.total_titles})`}
                            </button>
                            {!row.is_global_bucket && onViewBundleLogs && (
                              <button
                                type="button"
                                onClick={() => onViewBundleLogs(String(row.school_id))}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-purple-200 bg-purple-50 hover:bg-purple-100 text-purple-700 font-semibold text-[11px]"
                                title="View Bundle Logs for this school"
                              >
                                <History className="w-3 h-3" />
                                <span>Bundle Logs</span>
                              </button>
                            )}
                            {!row.is_global_bucket && onAddBookForSchool && (
                              <button
                                type="button"
                                onClick={() => onAddBookForSchool(row.school_id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px]"
                                title="Add book directly to this school"
                              >
                                <Plus className="w-3 h-3" />
                                <span>Add Book</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>

                      {/* Expanded Book-by-Book Drilldown */}
                      {isExpanded && (
                        <tr>
                          <td colSpan="9" className="bg-slate-50/90 p-4 border-y border-slate-200">
                            {row.books.length === 0 ? (
                              <div className="text-center text-xs text-slate-400 py-3">
                                No books assigned or sold to this school yet.
                              </div>
                            ) : (
                              <div className="rounded-lg border border-slate-200 bg-white overflow-x-auto">
                                <table className="w-full text-left text-[11px]">
                                  <thead className="bg-slate-100/80 text-slate-600 font-semibold border-b border-slate-200">
                                    <tr>
                                      <th className="py-2 px-3">Code</th>
                                      <th className="py-2 px-3">Book / Item Name</th>
                                      <th className="py-2 px-3">Class</th>
                                      <th className="py-2 px-3">Type</th>
                                      <th className="py-2 px-3">Stock Source</th>
                                      <th className="py-2 px-3 text-right">Price</th>
                                      <th className="py-2 px-3 text-right">Total Books</th>
                                      <th className="py-2 px-3 text-right">Remaining</th>
                                      <th className="py-2 px-3 text-right">Sold</th>
                                      <th className="py-2 px-3 text-right">Due Books</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {row.books.map((bk, idx) => (
                                      <tr key={`${rowKey}-${bk.item_code}-${idx}`} className="hover:bg-slate-50">
                                        <td className="py-2 px-3 font-mono font-bold text-blue-600">{bk.item_code}</td>
                                        <td className="py-2 px-3 font-semibold text-slate-900">{bk.name}</td>
                                        <td className="py-2 px-3 text-slate-600">{bk.class_grade}</td>
                                        <td className="py-2 px-3">
                                          <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[10px]">
                                            {bk.item_type}
                                          </span>
                                        </td>
                                        <td className="py-2 px-3">
                                          {bk.is_global ? (
                                            <span className="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 font-semibold text-[10px]">
                                              Main Warehouse
                                            </span>
                                          ) : (
                                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold text-[10px]">
                                              School Stock
                                            </span>
                                          )}
                                        </td>
                                        <td className="py-2 px-3 text-right text-slate-700">₹{parseFloat(bk.price || 0).toFixed(2)}</td>
                                        <td className="py-2 px-3 text-right font-bold text-slate-900">{bk.total_books}</td>
                                        <td className="py-2 px-3 text-right font-bold text-emerald-600">
                                          {bk.is_global && !row.is_global_bucket ? '-' : bk.remaining_books}
                                        </td>
                                        <td className="py-2 px-3 text-right font-bold text-indigo-600">{bk.sold_books}</td>
                                        <td className="py-2 px-3 text-right">
                                          <span className="font-bold text-amber-700">{bk.due_books}</span>
                                          {bk.payment_due_books > 0 && (
                                            <span className="text-[10px] text-red-600 ml-1">
                                              ({bk.payment_due_books} unpaid)
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            )}
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      ))}

      {/* Student-Wise Report Tab */}
      {reportTab === 'student-wise' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                <input
                  type="text"
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  placeholder="Student name, ID..."
                  className="pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              {!(embedded && initialSchoolFilter && initialSchoolFilter !== 'ALL') && (
                <select
                  value={schoolFilter}
                  onChange={(e) => setSchoolFilter(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
                >
                  <option value="ALL">All Schools</option>
                  {schoolsList.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              )}
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
              >
                <option value="">All Classes</option>
                {classesList.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
              >
                <option value="ALL">All Status</option>
                <option value="PAID">PAID</option>
                <option value="PARTIAL">PARTIAL</option>
                <option value="UNPAID">UNPAID</option>
              </select>
              <select
                value={paymentModeFilter}
                onChange={(e) => setPaymentModeFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
              >
                <option value="ALL">All Modes</option>
                <option value="CASH">Cash</option>
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="ONLINE">Online</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="CHEQUE">Cheque</option>
              </select>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white outline-none"
                title="From Date"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white outline-none"
                title="To Date"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => refetchStudentWise()}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${studentWiseLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleExportStudentWiseCsv}
                disabled={studentWiseRows.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-slate-500">Total Students</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">{studentWiseSummary.total_students}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Paid: {studentWiseSummary.paid_count} &bull; Partial: {studentWiseSummary.partial_count} &bull; Unpaid: {studentWiseSummary.unpaid_count}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-slate-500">Gross Sale</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1 font-mono">₹{(studentWiseSummary.total_gross || 0).toFixed(2)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-amber-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-amber-700">Net Payable</div>
              <div className="text-xl font-extrabold text-amber-700 mt-1 font-mono">₹{(studentWiseSummary.total_net_payable || 0).toFixed(2)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-emerald-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-emerald-700">Total Paid</div>
              <div className="text-xl font-extrabold text-emerald-700 mt-1 font-mono">₹{(studentWiseSummary.total_paid || 0).toFixed(2)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-red-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-red-700">Total Due</div>
              <div className="text-xl font-extrabold text-red-600 mt-1 font-mono">₹{(studentWiseSummary.total_due || 0).toFixed(2)}</div>
            </div>
          </div>

          {/* Student-Wise Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3">Student</th>
                  <th className="py-2.5 px-3">School &amp; Class</th>
                  <th className="py-2.5 px-3 text-center">Items (Iss / Pen / NT)</th>
                  <th className="py-2.5 px-3 text-right">Net Payable</th>
                  <th className="py-2.5 px-3 text-right">Paid</th>
                  <th className="py-2.5 px-3 text-right">Due</th>
                  <th className="py-2.5 px-3 text-center">Mode</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-center">Bill</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentWiseRows.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="py-8 text-center text-slate-400">No student records match the selected filters.</td>
                  </tr>
                ) : (
                  studentWiseRows.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">{s.entry_date}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{s.student_name}</div>
                        <div className="text-[10px] text-slate-500 font-mono">{s.student_id}{s.father_name ? ` • S/o ${s.father_name}` : ''}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-800">{s.school_name}</div>
                        <div className="text-[10px] text-blue-700 font-bold">{s.class_grade} (Sec {s.section})</div>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="text-emerald-700 font-bold">{s.issued_count}</span> /{' '}
                        <span className="text-amber-600 font-bold">{s.pending_count}</span> /{' '}
                        <span className="text-slate-400 font-bold">{s.declined_count}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{(s.net_payable || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">₹{(s.paid_amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-red-600">₹{(s.due_amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-bold text-[10px]">{s.payment_mode || 'CASH'}</span>
                        {s.transaction_no && (
                          <div className="text-[10px] font-mono text-slate-500 mt-0.5">{s.transaction_no}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          s.payment_status === 'PAID' ? 'bg-emerald-50 text-emerald-700' :
                          s.payment_status === 'PARTIAL' ? 'bg-amber-50 text-amber-700' :
                          'bg-red-50 text-red-700'
                        }`}>
                          {s.payment_status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setBillStudent(s)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[10px]"
                        >
                          <Receipt className="w-3 h-3" />
                          <span>Bill</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* School-Wise Sale Report (Class-Wise & Date-Wise) Tab */}
      {reportTab === 'school-sales' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {!(embedded && initialSchoolFilter && initialSchoolFilter !== 'ALL') && (
                <select
                  value={schoolFilter}
                  onChange={(e) => setSchoolFilter(e.target.value)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
                >
                  <option value="ALL">All Schools</option>
                  {schoolsList.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              )}
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="px-3 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
              >
                <option value="">All Classes</option>
                {classesList.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white outline-none"
                title="From Date"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white outline-none"
                title="To Date"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => refetchSchoolSales()}
                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${schoolSalesLoading ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={handleExportSchoolSalesCsv}
                disabled={schoolSalesRows.length === 0}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold disabled:opacity-50"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>

          {/* Summary Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-slate-500">Schools / Classes</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">{schoolSalesSummary.total_schools} / {schoolSalesSummary.total_classes}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-slate-500">Students / Items Sold</div>
              <div className="text-xl font-extrabold text-slate-900 mt-1">{schoolSalesSummary.total_students} / {schoolSalesSummary.total_items_sold}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-indigo-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-indigo-700">Net Sale</div>
              <div className="text-xl font-extrabold text-indigo-700 mt-1 font-mono">₹{(schoolSalesSummary.total_net_sale || 0).toFixed(2)}</div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-emerald-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-emerald-700">Collected</div>
              <div className="text-xl font-extrabold text-emerald-700 mt-1 font-mono">₹{(schoolSalesSummary.total_paid || 0).toFixed(2)}</div>
              <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                {Object.entries(schoolSalesSummary.payment_mode_totals || {}).map(([m, amt]) => `${m}: ₹${amt}`).join(' • ') || 'No payments'}
              </div>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-red-200 shadow-xs">
              <div className="text-[10px] font-bold uppercase text-red-700">Due Balance</div>
              <div className="text-xl font-extrabold text-red-600 mt-1 font-mono">₹{(schoolSalesSummary.total_due || 0).toFixed(2)}</div>
            </div>
          </div>

          {/* Class-Wise & Date-Wise Sale Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">School</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3">Date</th>
                  <th className="py-2.5 px-3 text-center">Students</th>
                  <th className="py-2.5 px-3 text-center">Items Sold</th>
                  <th className="py-2.5 px-3 text-right">Gross Sale</th>
                  <th className="py-2.5 px-3 text-right">Concession</th>
                  <th className="py-2.5 px-3 text-right">Net Sale</th>
                  <th className="py-2.5 px-3 text-right">Paid</th>
                  <th className="py-2.5 px-3 text-right">Due</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schoolSalesRows.length === 0 ? (
                  <tr>
                    <td colSpan="10" className="py-8 text-center text-slate-400">No sales data found for selected filters.</td>
                  </tr>
                ) : (
                  schoolSalesRows.map((r, idx) => (
                    <tr key={`${r.school_id}-${r.class_id}-${r.sale_date}-${idx}`} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{r.school_name}</td>
                      <td className="py-2.5 px-3 font-bold text-blue-700">{r.class_grade}</td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">{r.sale_date}</td>
                      <td className="py-2.5 px-3 text-center font-semibold">{r.students_count}</td>
                      <td className="py-2.5 px-3 text-center font-bold text-indigo-700">{r.items_sold_qty}</td>
                      <td className="py-2.5 px-3 text-right font-mono">₹{(r.gross_amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-amber-700">₹{(r.concession_amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">₹{(r.net_sale_amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">₹{(r.paid_amount || 0).toFixed(2)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-red-600">₹{(r.due_amount || 0).toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {billStudent && (
        <StudentBillModal student={billStudent} onClose={() => setBillStudent(null)} />
      )}
    </div>
  );
}
