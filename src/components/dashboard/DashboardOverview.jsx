import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  School,
  BookOpen,
  DollarSign,
  ArrowUpRight,
  Database,
  UserCog,
  BarChart3,
  TrendingUp,
  Wallet
} from 'lucide-react';
import { schoolsAPI, itemsAPI, studentsAPI, reportsAPI, schoolAccountsAPI } from '../../services/api';
import { useAppBranding } from '../../config/appConfig';

// Executive dashboard displaying real-time metrics and financial overview
export default function DashboardOverview({ onNavigate }) {
  const { appName: APP_NAME } = useAppBranding();
  // Query schools data for registered school count
  const { data: schoolsData } = useQuery({
    queryKey: ['schools'],
    queryFn: async () => {
      const res = await schoolsAPI.getAll();
      return res.data || [];
    }
  });

  // Query items data for stock valuation and total items count
  const { data: itemsData } = useQuery({
    queryKey: ['items', 'dashboard'],
    queryFn: async () => {
      const res = await itemsAPI.getAll({});
      return res.data || [];
    }
  });

  // Query school-wise book inventory report summary
  const { data: booksReportData } = useQuery({
    queryKey: ['school-books-report', 'ALL', ''],
    queryFn: async () => {
      const res = await reportsAPI.getSchoolBooks();
      return res.data || null;
    }
  });

  const bookReportSummary = booksReportData?.summary || {
    total_books: 0,
    remaining_books: 0,
    sold_books: 0,
    due_books: 0
  };

  const schools = schoolsData || [];
  const items = itemsData || [];
  const activeSchoolId = schools[0]?.id;

  // Query student roster for financial collection calculations
  const { data: rosterData } = useQuery({
    queryKey: ['students-roster', activeSchoolId, 1, 1, ''],
    queryFn: async () => {
      const res = await studentsAPI.getRoster({ school_id: activeSchoolId, class_id: 1, section_id: 1 });
      return res.data || null;
    },
    enabled: Boolean(activeSchoolId)
  });

  // Query overall school accounts summary (Revenue Collection & Expenses)
  const { data: accountSummaryData } = useQuery({
    queryKey: ['school-account-summary', 'dashboard'],
    queryFn: async () => {
      const res = await schoolAccountsAPI.getSummary({});
      return res.data || { summary: {} };
    }
  });

  // Query expense transactions for School vs Staff breakdown
  const { data: accountTxnData } = useQuery({
    queryKey: ['school-account-txns', 'dashboard'],
    queryFn: async () => {
      const res = await schoolAccountsAPI.getTransactions({});
      return res.data || { transactions: [] };
    }
  });

  const accountSummary = accountSummaryData?.summary || {};
  const accountTransactions = accountTxnData?.transactions || [];
  const salesCollected = parseFloat(accountSummary.student_sales_collected) || 0;
  const totalDeposited = parseFloat(accountSummary.total_deposited) || 0;
  const totalExpenses = parseFloat(accountSummary.total_expenses) || 0;
  const staffExpenses = accountTransactions
    .filter((t) => t.transaction_type === 'EXPENSE' && t.expense_category === 'STAFF_ALLOWANCE')
    .reduce((sum, t) => sum + (parseFloat(t.amount) || 0), 0);
  const schoolOtherExpenses = Math.max(0, Math.round((totalExpenses - staffExpenses) * 100) / 100);

  // Calculate warehouse stock and valuation totals
  const totalStock = items.reduce((acc, it) => acc + (parseInt(it.stock_qty) || 0), 0);
  const totalValuation = items.reduce((acc, it) => acc + ((parseInt(it.stock_qty) || 0) * (parseFloat(it.price) || 0)), 0);

  // Section level financial summary fallback
  const finSummary = rosterData?.section_financial_summary || {
    total_students_in_roster: 0,
    grand_total_payment: 0,
    grand_concession_given: 0,
    grand_net_payable: 0,
    grand_paid_collected: 0,
    grand_due_balance: 0,
    collection_rate: '0%'
  };

  return (
    <div className="w-full space-y-5">
      {/* Top Banner */}
      <div className="p-6 rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-zinc-900 text-white shadow-sm border border-slate-800 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-white/5 skew-x-12" />
        <div className="relative z-10 max-w-2xl">
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Welcome to {APP_NAME} Portal
          </h1>
          <p className="text-sm text-slate-300 mt-2 leading-relaxed">
            Manage school profiles, dispatch tracking, Class 1-12 NCERT curriculum kits, and student fee checklists from one unified console.
          </p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Registered Schools */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Registered Schools</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <School className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2.5">{schools.length}</div>
          <div className="text-[11px] text-slate-500 mt-1">Affiliations: CBSE &amp; ICSE</div>
        </div>

        {/* Card 2: Inventory Books */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Inventory Books</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2.5">{bookReportSummary.total_books || totalStock} Total</div>
          <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-x-1.5">
            <span><strong className="text-emerald-600">{totalStock}</strong> left</span>
            <span>&bull; <strong className="text-slate-700">{bookReportSummary.sold_books || 0}</strong> sold</span>
            <span>&bull; <strong className="text-amber-600">{bookReportSummary.due_books || 0}</strong> due</span>
          </div>
        </div>

        {/* Card 3: Total Books Price (Inventory Valuation) */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Books Value</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
              <DollarSign className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 mt-2.5">
            ₹{totalValuation.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Total warehouse stock price</div>
        </div>

        {/* Card 4: Revenue Collection */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Revenue Collection</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-700 mt-2.5">
            ₹{salesCollected.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            School Deposits: <strong className="text-slate-700">₹{totalDeposited.toLocaleString()}</strong>
          </div>
        </div>

        {/* Card 5: School & Staff Expenses */}
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs hover:border-slate-300 transition">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">School &amp; Staff Expense</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-bold text-red-600 mt-2.5">
            ₹{totalExpenses.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Staff: <strong className="text-slate-700">₹{staffExpenses.toLocaleString()}</strong> &bull; School: <strong className="text-slate-700">₹{schoolOtherExpenses.toLocaleString()}</strong>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Financial Summary & Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Financial Section Summary */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-slate-900">Class 1 (Section A) Collection Report</h3>
              <p className="text-xs text-slate-500">Live reconciliation of kit fees, concessions and dues</p>
            </div>
            <button
              onClick={() => onNavigate('schools')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition"
            >
              <span>School Management</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">Gross Kit Amount</div>
              <div className="text-lg font-bold text-slate-900 mt-1">₹{finSummary.grand_total_payment}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100">
              <div className="text-[11px] font-semibold text-slate-500 uppercase">Total Concession</div>
              <div className="text-lg font-bold text-amber-600 mt-1">₹{finSummary.grand_concession_given}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-emerald-50/60 border border-emerald-100">
              <div className="text-[11px] font-semibold text-emerald-700 uppercase">Total Collected</div>
              <div className="text-lg font-bold text-emerald-700 mt-1">₹{finSummary.grand_paid_collected}</div>
            </div>
            <div className="p-3.5 rounded-lg bg-red-50/60 border border-red-100">
              <div className="text-[11px] font-semibold text-red-700 uppercase">Outstanding Due</div>
              <div className="text-lg font-bold text-red-700 mt-1">₹{finSummary.grand_due_balance}</div>
            </div>
          </div>

          {/* Progress Bar */}
          <div>
            <div className="flex justify-between text-xs font-medium text-slate-600 mb-1.5">
              <span>Section Fee Collection Rate</span>
              <span className="font-bold text-blue-600">{finSummary.collection_rate}</span>
            </div>
            <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-600 to-emerald-500 rounded-full transition-all duration-500"
                style={{ width: finSummary.collection_rate || '78%' }}
              />
            </div>
          </div>
        </div>

        {/* Right: Quick Action Cards */}
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900 mb-1">Quick Actions</h3>
            <p className="text-xs text-slate-500 mb-4">Jump directly to your task</p>

            <div className="space-y-2">
              <button
                onClick={() => onNavigate('masters-all')}
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-900 hover:text-white hover:border-slate-900 flex items-center justify-between text-left transition text-xs font-semibold text-slate-800 group"
              >
                <div className="flex items-center gap-2.5">
                  <Database className="w-4 h-4 text-slate-500 group-hover:text-white transition" />
                  <span>Master Data</span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition" />
              </button>

              <button
                onClick={() => onNavigate('books')}
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-900 hover:text-white hover:border-slate-900 flex items-center justify-between text-left transition text-xs font-semibold text-slate-800 group"
              >
                <div className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 text-slate-500 group-hover:text-white transition" />
                  <span>Warehouse Management</span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition" />
              </button>

              <button
                onClick={() => onNavigate('schools')}
                className="w-full p-2.5 rounded-lg border border-slate-900 bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-between text-left transition text-xs font-semibold shadow-xs"
              >
                <div className="flex items-center gap-2.5">
                  <School className="w-4 h-4 text-white" />
                  <span>School Management</span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-300" />
              </button>

              <button
                onClick={() => onNavigate('reports')}
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-900 hover:text-white hover:border-slate-900 flex items-center justify-between text-left transition text-xs font-semibold text-slate-800 group"
              >
                <div className="flex items-center gap-2.5">
                  <BarChart3 className="w-4 h-4 text-slate-500 group-hover:text-white transition" />
                  <span>Reports Management</span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition" />
              </button>

              <button
                onClick={() => onNavigate('settings')}
                className="w-full p-2.5 rounded-lg border border-slate-200 bg-slate-50/70 hover:bg-slate-900 hover:text-white hover:border-slate-900 flex items-center justify-between text-left transition text-xs font-semibold text-slate-800 group"
              >
                <div className="flex items-center gap-2.5">
                  <UserCog className="w-4 h-4 text-slate-500 group-hover:text-white transition" />
                  <span>Setting Management</span>
                </div>
                <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-white transition" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
