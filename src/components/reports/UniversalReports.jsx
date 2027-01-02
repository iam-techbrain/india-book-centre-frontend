import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Globe,
  BookOpen,
  School,
  TrendingUp,
  UserCog,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  Download
} from 'lucide-react';
import {
  reportsAPI,
  itemsAPI,
  schoolsAPI,
  schoolAccountsAPI,
  bundlesAPI,
  usersAPI
} from '../../services/api';
import SearchableSelect from '../common/SearchableSelect';

// Universal Reports Hub: Books Report, School Reports, Sales Report, Staff Report, Due Report
export default function UniversalReports() {
  const [activeCard, setActiveCard] = useState('hub'); // 'hub' | 'books' | 'schools' | 'sales' | 'staff' | 'due'
  const [schoolFilter, setSchoolFilter] = useState('ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: schools = [] } = useQuery({
    queryKey: ['schools'],
    queryFn: async () => (await schoolsAPI.getAll()).data || []
  });

  const { data: items = [], isLoading: itemsLoading, refetch: refetchItems } = useQuery({
    queryKey: ['items', 'universal-reports'],
    queryFn: async () => (await itemsAPI.getAll({})).data || []
  });

  const { data: booksReportData, isLoading: schoolReportLoading, refetch: refetchSchoolReport } = useQuery({
    queryKey: ['school-books-report', 'universal', schoolFilter],
    queryFn: async () => {
      const params = {};
      if (schoolFilter !== 'ALL') params.school_id = schoolFilter;
      return (await reportsAPI.getSchoolBooks(params)).data || { schools: [], summary: {} };
    }
  });

  const { data: studentWiseData, isLoading: studentLoading, refetch: refetchStudentReport } = useQuery({
    queryKey: ['student-wise-report', 'universal', schoolFilter, startDate, endDate, searchQuery],
    queryFn: async () => {
      const params = {};
      if (schoolFilter !== 'ALL') params.school_id = schoolFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      if (searchQuery.trim()) params.search = searchQuery.trim();
      return (await reportsAPI.getStudentWiseReport(params)).data || { students: [], summary: {} };
    }
  });

  const { data: accountSummaryData, refetch: refetchAccounts } = useQuery({
    queryKey: ['school-account-summary', 'universal', schoolFilter, startDate, endDate],
    queryFn: async () => {
      const params = {};
      if (schoolFilter !== 'ALL') params.school_id = schoolFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      return (await schoolAccountsAPI.getSummary(params)).data || { summary: {}, schools: [] };
    }
  });

  const { data: accountTxnData, refetch: refetchTxns } = useQuery({
    queryKey: ['school-account-txns', 'universal', schoolFilter, startDate, endDate],
    queryFn: async () => {
      const params = {};
      if (schoolFilter !== 'ALL') params.school_id = schoolFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      return (await schoolAccountsAPI.getTransactions(params)).data || { transactions: [] };
    }
  });

  const { data: users = [] } = useQuery({
    queryKey: ['users'],
    queryFn: async () => (await usersAPI.getAll()).data || []
  });

  const { data: bundleLogsData } = useQuery({
    queryKey: ['book-bundle-logs', 'universal', schoolFilter],
    queryFn: async () => {
      const params = {};
      if (schoolFilter !== 'ALL') params.school_id = schoolFilter;
      return (await bundlesAPI.getLogs(params)).data || { logs: [] };
    }
  });

  const schoolRows = (booksReportData?.schools || []).filter((r) => !r.is_global_bucket);
  const studentsList = studentWiseData?.students || [];
  const accountSchools = accountSummaryData?.schools || [];
  const transactions = accountTxnData?.transactions || [];
  const bundleLogs = bundleLogsData?.logs || [];

  // Computed metrics for Universal Hub
  const totalBookStock = items.reduce((s, it) => s + (parseInt(it.stock_qty) || 0), 0);
  const totalBookValue = items.reduce((s, it) => s + ((parseInt(it.stock_qty) || 0) * (parseFloat(it.price) || 0)), 0);
  const totalSalesCollected = studentsList.reduce((s, st) => s + (parseFloat(st.paid_amount) || 0), 0);
  const dueStudents = studentsList.filter((st) => (parseFloat(st.due_amount) || 0) > 0);
  const totalFeeDue = dueStudents.reduce((s, st) => s + (parseFloat(st.due_amount) || 0), 0);
  const dueItems = items.filter((it) => (parseInt(it.due_qty) || 0) > 0);
  const staffExpenses = transactions.filter((t) => t.transaction_type === 'EXPENSE');
  const totalStaffAllowance = staffExpenses
    .filter((t) => t.expense_category === 'STAFF_ALLOWANCE')
    .reduce((s, t) => s + (parseFloat(t.amount) || 0), 0);

  const handleRefreshAll = () => {
    refetchItems();
    refetchSchoolReport();
    refetchStudentReport();
    refetchAccounts();
    refetchTxns();
  };

  const exportCsv = (filename, headers, rows) => {
    const csvRows = [headers.join(',')];
    rows.forEach((r) => {
      csvRows.push(r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','));
    });
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const cards = [
    {
      key: 'books',
      title: 'Books Report',
      subtitle: 'All books, copies & stationery stock, sold & valuation',
      icon: BookOpen,
      badge: `${items.length} Titles`
    },
    {
      key: 'schools',
      title: 'School Reports',
      subtitle: 'School-wise students, books, deposits & expenses',
      icon: School,
      badge: `${schools.length} Schools`
    },
    {
      key: 'sales',
      title: 'Sales Report',
      subtitle: 'Student sales, paid amounts, concessions & modes',
      icon: TrendingUp,
      badge: `₹${totalSalesCollected.toLocaleString()}`
    },
    {
      key: 'staff',
      title: 'Staff Report',
      subtitle: 'Staff users, assigned schools, allowances & logs',
      icon: UserCog,
      badge: `${users.length} Staff`
    },
    {
      key: 'due',
      title: 'Due Report',
      subtitle: 'Pending student fee dues & due/shortage items',
      icon: AlertTriangle,
      badge: `₹${totalFeeDue.toLocaleString()} Due`
    }
  ];

  const filteredItems = items.filter((it) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      (it.name || '').toLowerCase().includes(q) ||
      (it.item_code || '').toLowerCase().includes(q) ||
      (it.publisher || '').toLowerCase().includes(q)
    );
  });

  const isLoading = itemsLoading || schoolReportLoading || studentLoading;

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      {activeCard === 'hub' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Globe className="w-5 h-5 text-slate-700" />
              <span>Universal Reports</span>
            </h1>
          </div>
          <button
            type="button"
            onClick={handleRefreshAll}
            className="p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 transition self-start"
            title="Refresh All Reports"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setActiveCard('hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Universal Reports</span>
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              {cards.find((c) => c.key === activeCard)?.title}
            </h1>
          </div>

          <button
            type="button"
            onClick={handleRefreshAll}
            className="p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      )}

      {/* Hub View */}
      {activeCard === 'hub' && (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Warehouse Stock</div>
                <div className="text-base font-bold text-slate-900">{totalBookStock} pcs</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Books Value</div>
                <div className="text-base font-bold text-slate-900">₹{totalBookValue.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
                <div className="text-[10px] uppercase font-semibold text-emerald-700">Total Sales</div>
                <div className="text-base font-bold text-emerald-700">₹{totalSalesCollected.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Staff Allowance</div>
                <div className="text-base font-bold text-slate-900">₹{totalStaffAllowance.toLocaleString()}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                <div className="text-[10px] uppercase font-semibold text-amber-700">Total Fee Due</div>
                <div className="text-base font-bold text-amber-700">₹{totalFeeDue.toLocaleString()}</div>
              </div>
            </div>
          </div>

          {/* 5 Universal Report Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {cards.map((card) => {
              const IconComp = card.icon;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setActiveCard(card.key)}
                  className="text-left p-5 rounded-xl bg-white border border-slate-200 hover:border-slate-400 hover:shadow-md transition group flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="w-11 h-11 rounded-xl border bg-slate-100 text-slate-800 border-slate-200 flex items-center justify-center">
                      <IconComp className="w-5 h-5" />
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                      {card.badge}
                    </span>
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

      {/* Common Filter Bar inside any Report */}
      {activeCard !== 'hub' && (
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SearchableSelect
              value={String(schoolFilter)}
              onChange={(val) => setSchoolFilter(val)}
              searchPlaceholder="Search school..."
              className="min-w-[190px]"
              options={[
                { value: 'ALL', label: 'All Schools' },
                ...schools.map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
              ]}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search..."
              className="px-3 py-1.5 border border-slate-200 rounded-md text-xs outline-none w-48"
            />
            {(activeCard === 'sales' || activeCard === 'staff') && (
              <>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white outline-none"
                />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-200 rounded-md text-xs bg-white outline-none"
                />
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (activeCard === 'books') {
                exportCsv(
                  'Universal_Books_Report',
                  ['Code', 'Name', 'Type', 'Class', 'Price', 'Tax%', 'Remaining', 'Sold', 'Due', 'Value'],
                  filteredItems.map((it) => [
                    it.item_code, it.name, it.item_type, it.class_id, it.price, it.tax_percent || 0,
                    it.stock_qty, it.sold_qty || 0, it.due_qty || 0,
                    (parseInt(it.stock_qty) || 0) * (parseFloat(it.price) || 0)
                  ])
                );
              } else if (activeCard === 'schools') {
                exportCsv(
                  'Universal_School_Reports',
                  ['School', 'Code', 'Students', 'Total Books', 'Remaining', 'Sold', 'Due Books'],
                  schoolRows.map((r) => [
                    r.school_name, r.school_code, r.student_count, r.total_books, r.remaining_books, r.sold_books, r.due_books
                  ])
                );
              } else if (activeCard === 'sales') {
                exportCsv(
                  'Universal_Sales_Report',
                  ['Student ID', 'Name', 'School', 'Class', 'Net Payable', 'Paid', 'Due', 'Status', 'Mode'],
                  studentsList.map((s) => [
                    s.student_id, s.student_name, s.school_name, s.class_grade, s.net_payable, s.paid_amount, s.due_amount, s.payment_status, s.payment_mode
                  ])
                );
              } else if (activeCard === 'staff') {
                exportCsv(
                  'Universal_Staff_Report',
                  ['Name', 'Email', 'Role', 'Assigned School', 'Branding'],
                  users.map((u) => [u.name, u.email, u.role, u.assigned_school_name || 'All Schools', u.assigned_branding_uid || 'Global'])
                );
              } else if (activeCard === 'due') {
                exportCsv(
                  'Universal_Due_Report',
                  ['Student ID', 'Student Name', 'School', 'Class', 'Net Payable', 'Paid', 'Due Amount'],
                  dueStudents.map((s) => [s.student_id, s.student_name, s.school_name, s.class_grade, s.net_payable, s.paid_amount, s.due_amount])
                );
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      )}

      {/* 1. Books Report */}
      {activeCard === 'books' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Item Name</th>
                  <th className="py-3 px-3">Type</th>
                  <th className="py-3 px-3">Class</th>
                  <th className="py-3 px-3 text-right">Price</th>
                  <th className="py-3 px-3 text-right">Tax</th>
                  <th className="py-3 px-3 text-right">Remaining</th>
                  <th className="py-3 px-3 text-right">Sold</th>
                  <th className="py-3 px-3 text-right">Due</th>
                  <th className="py-3 px-4 text-right">Stock Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((it) => (
                  <tr key={it.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4 font-mono font-semibold text-slate-700">{it.item_code}</td>
                    <td className="py-2.5 px-4 font-semibold text-slate-900">{it.name}</td>
                    <td className="py-2.5 px-3">{it.item_type}</td>
                    <td className="py-2.5 px-3">Class {it.class_id}</td>
                    <td className="py-2.5 px-3 text-right">₹{it.price}</td>
                    <td className="py-2.5 px-3 text-right">{it.tax_percent || 0}%</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{it.stock_qty}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-slate-700">{it.sold_qty || 0}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-700">{it.due_qty || 0}</td>
                    <td className="py-2.5 px-4 text-right font-bold text-slate-900">
                      ₹{((parseInt(it.stock_qty) || 0) * (parseFloat(it.price) || 0)).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. School Reports */}
      {activeCard === 'schools' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">School</th>
                  <th className="py-3 px-3 text-right">Students</th>
                  <th className="py-3 px-3 text-right">Total Books</th>
                  <th className="py-3 px-3 text-right">Remaining</th>
                  <th className="py-3 px-3 text-right">Sold</th>
                  <th className="py-3 px-3 text-right">Due Books</th>
                  <th className="py-3 px-4 text-right">Deposited</th>
                  <th className="py-3 px-4 text-right">Expenses</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schoolRows.map((r) => {
                  const acc = accountSchools.find((a) => Number(a.school_id) === Number(r.school_id)) || {};
                  return (
                    <tr key={r.school_id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-semibold text-slate-900">
                        {r.school_name} <span className="font-mono text-[10px] text-slate-500">({r.school_code})</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold">{r.student_count || 0}</td>
                      <td className="py-2.5 px-3 text-right font-bold">{r.total_books || 0}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{r.remaining_books || 0}</td>
                      <td className="py-2.5 px-3 text-right font-bold">{r.sold_books || 0}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-amber-700">{r.due_books || 0}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-emerald-700">₹{(acc.total_deposited || 0).toLocaleString()}</td>
                      <td className="py-2.5 px-4 text-right font-semibold text-red-600">₹{(acc.total_expenses || 0).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 3. Sales Report */}
      {activeCard === 'sales' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">School &amp; Class</th>
                  <th className="py-3 px-3 text-right">Net Payable</th>
                  <th className="py-3 px-3 text-right">Paid</th>
                  <th className="py-3 px-3 text-right">Due</th>
                  <th className="py-3 px-3">Mode</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {studentsList.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-4">
                      <div className="font-semibold text-slate-900">{st.student_name}</div>
                      <div className="text-[10px] font-mono text-slate-500">{st.student_id}</div>
                    </td>
                    <td className="py-2.5 px-4 text-slate-600">{st.school_name} &bull; {st.class_grade}</td>
                    <td className="py-2.5 px-3 text-right font-semibold">₹{st.net_payable}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">₹{st.paid_amount}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-700">₹{st.due_amount}</td>
                    <td className="py-2.5 px-3">{st.payment_mode || 'CASH'}</td>
                    <td className="py-2.5 px-4 font-bold">{st.payment_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Staff Report */}
      {activeCard === 'staff' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 font-semibold text-xs text-slate-900">
              Staff &amp; Users Directory ({users.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Name</th>
                    <th className="py-2.5 px-4">Email</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-4">Assigned School</th>
                    <th className="py-2.5 px-4">Bundle Logs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => {
                    const logCount = bundleLogs.filter(
                      (l) => (l.staff_name || '').toLowerCase() === (u.name || '').toLowerCase() ||
                             (l.performed_by || '').toLowerCase() === (u.name || '').toLowerCase()
                    ).length;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{u.name}</td>
                        <td className="py-2.5 px-4 text-slate-600">{u.email}</td>
                        <td className="py-2.5 px-3 uppercase font-bold">{u.role}</td>
                        <td className="py-2.5 px-4">{u.assigned_school_name || 'All Schools'}</td>
                        <td className="py-2.5 px-4 font-semibold">{logCount} actions</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 font-semibold text-xs text-slate-900">
              Staff &amp; School Expenses ({staffExpenses.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">School</th>
                    <th className="py-2.5 px-4">Category</th>
                    <th className="py-2.5 px-4">Employee / Staff</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {staffExpenses.map((t) => (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4">{t.transaction_date}</td>
                      <td className="py-2.5 px-4 font-semibold">{t.school_name}</td>
                      <td className="py-2.5 px-4">{t.expense_category}</td>
                      <td className="py-2.5 px-4">{t.staff_name || '-'}</td>
                      <td className="py-2.5 px-4 text-right font-bold text-red-600">₹{t.amount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 5. Due Report */}
      {activeCard === 'due' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 font-semibold text-xs text-slate-900">
              Student Fee Dues ({dueStudents.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Student</th>
                    <th className="py-2.5 px-4">School &amp; Class</th>
                    <th className="py-2.5 px-3 text-right">Net Payable</th>
                    <th className="py-2.5 px-3 text-right">Paid</th>
                    <th className="py-2.5 px-4 text-right">Due Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dueStudents.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-6 text-center text-slate-400">No pending student fee dues.</td>
                    </tr>
                  ) : (
                    dueStudents.map((st) => (
                      <tr key={st.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-semibold text-slate-900">{st.student_name} ({st.student_id})</td>
                        <td className="py-2.5 px-4">{st.school_name} &bull; {st.class_grade}</td>
                        <td className="py-2.5 px-3 text-right">₹{st.net_payable}</td>
                        <td className="py-2.5 px-3 text-right text-emerald-700">₹{st.paid_amount}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-amber-700">₹{st.due_amount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 font-semibold text-xs text-slate-900">
              Due / Shortage Warehouse Books ({dueItems.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">Item Name</th>
                    <th className="py-2.5 px-3 text-right">In Stock</th>
                    <th className="py-2.5 px-4 text-right">Due Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dueItems.length === 0 ? (
                    <tr>
                      <td colSpan="4" className="py-6 text-center text-slate-400">No due/shortage items.</td>
                    </tr>
                  ) : (
                    dueItems.map((it) => (
                      <tr key={it.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4 font-mono">{it.item_code}</td>
                        <td className="py-2.5 px-4 font-semibold">{it.name}</td>
                        <td className="py-2.5 px-3 text-right">{it.stock_qty}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-amber-700">{it.due_qty}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
