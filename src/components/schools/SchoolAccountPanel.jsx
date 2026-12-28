import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Wallet,
  Plus,
  MinusCircle,
  RefreshCw,
  Download,
  Trash2,
  BookOpen,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  UserCheck,
  X
} from 'lucide-react';
import { schoolAccountsAPI, schoolsAPI, authAPI } from '../../services/api';

const EXPENSE_CATEGORIES = [
  { value: 'TRANSPORT', label: 'Transport / Delivery' },
  { value: 'PACKAGING', label: 'Packaging / Bags' },
  { value: 'PRINTING', label: 'Printing / Photocopy' },
  { value: 'STAFF_ALLOWANCE', label: 'Staff / Employee Allowance' },
  { value: 'BOOK_PURCHASE', label: 'Book / Copy Purchase' },
  { value: 'STATIONERY', label: 'Stationery / Misc' },
  { value: 'OTHER', label: 'Other Expense' }
];

const PAYMENT_MODES = ['CASH', 'UPI', 'CARD', 'ONLINE', 'BANK_TRANSFER', 'CHEQUE'];

export default function SchoolAccountPanel({ initialSchoolFilter = 'ALL', embedded = false }) {
  const queryClient = useQueryClient();

  const [schoolFilter, setSchoolFilter] = useState(initialSchoolFilter || 'ALL');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [subTab, setSubTab] = useState('ledger'); // ledger | expenses | books
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Add Deposit / Expense Modal
  const [txnModalType, setTxnModalType] = useState(null); // 'DEPOSIT' | 'EXPENSE' | null
  const [txnForm, setTxnForm] = useState({
    school_id: '',
    employee_id: '',
    entry_date: new Date().toISOString().split('T')[0],
    category: 'FUND_DEPOSIT',
    amount: '',
    payment_mode: 'CASH',
    transaction_no: '',
    description: ''
  });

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

  const { data: staffUsers = [] } = useQuery({
    queryKey: ['staff-users'],
    queryFn: async () => {
      const res = await authAPI.getUsers();
      return res.data || [];
    }
  });

  const {
    data: summaryData,
    isLoading: summaryLoading,
    refetch: refetchSummary
  } = useQuery({
    queryKey: ['school-account-summary', schoolFilter, startDate, endDate],
    queryFn: async () => {
      const params = {};
      if (schoolFilter && schoolFilter !== 'ALL') params.school_id = schoolFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const res = await schoolAccountsAPI.getSummary(params);
      return res.data || { summary: {}, schools: [] };
    }
  });

  const {
    data: txnData,
    isLoading: txnLoading,
    refetch: refetchTxns
  } = useQuery({
    queryKey: ['school-account-txns', schoolFilter, startDate, endDate],
    queryFn: async () => {
      const params = {};
      if (schoolFilter && schoolFilter !== 'ALL') params.school_id = schoolFilter;
      if (startDate) params.start_date = startDate;
      if (endDate) params.end_date = endDate;
      const res = await schoolAccountsAPI.getTransactions(params);
      return res.data || { summary: {}, transactions: [] };
    }
  });

  const createTxnMutation = useMutation({
    mutationFn: async (payload) => schoolAccountsAPI.createTransaction(payload),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(res?.message || 'Entry saved');
      setTxnModalType(null);
      queryClient.invalidateQueries({ queryKey: ['school-account-summary'] });
      queryClient.invalidateQueries({ queryKey: ['school-account-txns'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to save entry');
    }
  });

  const deleteTxnMutation = useMutation({
    mutationFn: async (id) => schoolAccountsAPI.deleteTransaction(id),
    onSuccess: () => {
      setSuccessMsg('Transaction deleted');
      queryClient.invalidateQueries({ queryKey: ['school-account-summary'] });
      queryClient.invalidateQueries({ queryKey: ['school-account-txns'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to delete transaction');
    }
  });

  const overall = summaryData?.summary || {
    total_deposited: 0,
    total_expenses: 0,
    fund_balance: 0,
    student_sales_collected: 0,
    student_sales_due: 0,
    net_account_balance: 0,
    total_books_available: 0,
    total_books_sold: 0,
    total_books_needed: 0,
    expense_by_category: {}
  };
  const schoolSummaries = summaryData?.schools || [];
  const transactions = txnData?.transactions || [];

  const allBooksRows = schoolSummaries.flatMap((sch) =>
    (sch.books || []).map((bk) => ({
      ...bk,
      school_name: sch.school_name,
      school_code: sch.school_code
    }))
  );

  const openTxnModal = (type) => {
    setErrorMsg(null);
    const defaultSid = schoolFilter !== 'ALL' ? schoolFilter : (schoolsList[0]?.id ? String(schoolsList[0].id) : '');
    const selectedSch = schoolsList.find((s) => String(s.id) === String(defaultSid));
    setTxnForm({
      school_id: defaultSid,
      employee_id: selectedSch?.bundle_employee_id ? String(selectedSch.bundle_employee_id) : '',
      entry_date: new Date().toISOString().split('T')[0],
      category: type === 'DEPOSIT' ? 'FUND_DEPOSIT' : 'TRANSPORT',
      amount: '',
      payment_mode: 'CASH',
      transaction_no: '',
      description: ''
    });
    setTxnModalType(type);
  };

  const handleTxnSubmit = (e) => {
    e.preventDefault();
    createTxnMutation.mutate({
      ...txnForm,
      txn_type: txnModalType
    });
  };

  const handleExportCsv = () => {
    const headers = ['Date', 'School', 'Type', 'Category', 'Description', 'Employee', 'Mode', 'Txn No', 'Amount (INR)'];
    const rows = transactions.map((t) => [
      t.entry_date || '',
      `"${(t.school_name || '').replace(/"/g, '""')}"`,
      t.txn_type,
      t.category || '',
      `"${(t.description || '').replace(/"/g, '""')}"`,
      `"${(t.employee_name || '').replace(/"/g, '""')}"`,
      t.payment_mode || 'CASH',
      `"${(t.transaction_no || '').replace(/"/g, '""')}"`,
      (parseFloat(t.amount) || 0).toFixed(2)
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.setAttribute('download', `School_Account_Ledger_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-semibold">{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="font-bold">&times;</button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-600" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-bold">&times;</button>
        </div>
      )}

      {/* Filter & Action Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {!(embedded && initialSchoolFilter && initialSchoolFilter !== 'ALL') && (
            <select
              value={schoolFilter}
              onChange={(e) => setSchoolFilter(e.target.value)}
              className="px-3 py-1.5 border border-indigo-200 rounded-lg text-xs bg-indigo-50/40 text-indigo-900 font-bold outline-none"
            >
              <option value="ALL">All Schools</option>
              {schoolsList.map((s) => (
                <option key={s.id} value={String(s.id)}>{s.name} ({s.code})</option>
              ))}
            </select>
          )}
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
          <button
            type="button"
            onClick={() => { refetchSummary(); refetchTxns(); }}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${(summaryLoading || txnLoading) ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openTxnModal('DEPOSIT')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Deposit</span>
          </button>
          <button
            type="button"
            onClick={() => openTxnModal('EXPENSE')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold shadow-xs"
          >
            <MinusCircle className="w-3.5 h-3.5" />
            <span>Add Expense</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={transactions.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-xl bg-white border border-emerald-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-emerald-700">Total Deposited</div>
          <div className="text-xl font-extrabold text-emerald-700 mt-1 font-mono">₹{(overall.total_deposited || 0).toFixed(2)}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Funds Added</div>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-blue-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-blue-700">Sales Collected</div>
          <div className="text-xl font-extrabold text-blue-700 mt-1 font-mono">₹{(overall.student_sales_collected || 0).toFixed(2)}</div>
          <div className="text-[10px] text-amber-600 mt-0.5">Due: ₹{(overall.student_sales_due || 0).toFixed(2)}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-red-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-red-700">Total Expenses</div>
          <div className="text-xl font-extrabold text-red-600 mt-1 font-mono">₹{(overall.total_expenses || 0).toFixed(2)}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Amount Spent</div>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-indigo-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-indigo-700">Account Balance</div>
          <div className="text-xl font-extrabold text-indigo-700 mt-1 font-mono">₹{(overall.net_account_balance || 0).toFixed(2)}</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Fund Left: ₹{(overall.fund_balance || 0).toFixed(2)}</div>
        </div>
        <div className="p-3.5 rounded-xl bg-white border border-amber-200 shadow-xs">
          <div className="text-[10px] font-bold uppercase text-amber-700">Books Stock / Needed</div>
          <div className="text-xl font-extrabold text-slate-900 mt-1">
            <span className="text-emerald-700">{overall.total_books_available || 0}</span>
            <span className="text-slate-400 mx-1">/</span>
            <span className="text-red-600">{overall.total_books_needed || 0}</span>
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">Available / To Bring</div>
        </div>
      </div>

      {/* School-Wise Employee & Balance Strip */}
      {schoolSummaries.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {schoolSummaries.map((sch) => (
            <div key={sch.school_id} className="p-3.5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-extrabold text-slate-900">{sch.school_name}</div>
                  <div className="text-[10px] text-indigo-700 font-semibold flex items-center gap-1 mt-0.5">
                    <UserCheck className="w-3 h-3" />
                    <span>Bundle Employee: {sch.bundle_employee_name || 'Unassigned'}</span>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-mono text-[10px] font-bold">{sch.school_code}</span>
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[10px] pt-1 border-t border-slate-100">
                <div>Deposited: <strong className="text-emerald-700">₹{sch.total_deposited}</strong></div>
                <div>Sales: <strong className="text-blue-700">₹{sch.student_sales_collected}</strong></div>
                <div>Expenses: <strong className="text-red-600">₹{sch.total_expenses}</strong></div>
                <div>Net Bal: <strong className="text-indigo-700">₹{sch.net_account_balance}</strong></div>
                <div>Books: <strong className="text-emerald-700">{sch.total_books_available}</strong></div>
                <div>To Bring: <strong className="text-red-600">{sch.total_books_needed}</strong></div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Sub-tabs */}
      <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 gap-1">
        <button
          type="button"
          onClick={() => setSubTab('ledger')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${subTab === 'ledger' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'}`}
        >
          Account Ledger ({transactions.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('expenses')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${subTab === 'expenses' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'}`}
        >
          Expense Breakdown (By Category)
        </button>
        <button
          type="button"
          onClick={() => setSubTab('books')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${subTab === 'books' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'}`}
        >
          Books Available &amp; To Bring ({allBooksRows.length})
        </button>
      </div>

      {/* Sub-tab 1: Ledger */}
      {subTab === 'ledger' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">School</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Expense Category</th>
                <th className="py-2.5 px-3">Description</th>
                <th className="py-2.5 px-3">Employee</th>
                <th className="py-2.5 px-3">Mode / Txn</th>
                <th className="py-2.5 px-3 text-right">Amount</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-8 text-center text-slate-400">
                    No deposit or expense entries yet. Click &quot;Paisa Dala&quot; or &quot;Kharch Kiya&quot; to add one.
                  </td>
                </tr>
              ) : (
                transactions.map((t) => {
                  const isExp = t.txn_type === 'EXPENSE';
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap">{t.entry_date}</td>
                      <td className="py-2.5 px-3 font-bold text-slate-900">{t.school_name}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${isExp ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-700'}`}>
                          {isExp ? 'EXPENSE' : 'DEPOSIT'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-700">{t.category || '-'}</td>
                      <td className="py-2.5 px-3 text-slate-600">{t.description || '-'}</td>
                      <td className="py-2.5 px-3 text-indigo-700 font-semibold">{t.employee_name || '-'}</td>
                      <td className="py-2.5 px-3 text-[11px]">
                        <span className="font-bold">{t.payment_mode || 'CASH'}</span>
                        {t.transaction_no && <div className="font-mono text-[10px] text-slate-500">{t.transaction_no}</div>}
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono font-bold ${isExp ? 'text-red-600' : 'text-emerald-700'}`}>
                        {isExp ? '-' : '+'}₹{(parseFloat(t.amount) || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => deleteTxnMutation.mutate(t.id)}
                          className="p-1 rounded text-red-500 hover:bg-red-50"
                          title="Delete Entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Sub-tab 2: Expense Category Breakdown */}
      {subTab === 'expenses' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 space-y-3">
          <h4 className="text-xs font-extrabold uppercase text-slate-700">Expense Breakdown by Category</h4>
          {Object.keys(overall.expense_by_category || {}).length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-400">No expenses recorded yet.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {Object.entries(overall.expense_by_category).map(([cat, amt]) => (
                <div key={cat} className="p-3 rounded-xl bg-red-50/50 border border-red-100 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800">{cat}</span>
                  <span className="text-sm font-extrabold font-mono text-red-600">₹{Number(amt).toFixed(2)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 3: Book Stock & Aur Lana Hai */}
      {subTab === 'books' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-3">School</th>
                <th className="py-2.5 px-3">Code</th>
                <th className="py-2.5 px-3">Book / Item Name</th>
                <th className="py-2.5 px-3 text-right">Available Qty</th>
                <th className="py-2.5 px-3 text-right">Sold</th>
                <th className="py-2.5 px-3 text-right">Pending / Due</th>
                <th className="py-2.5 px-3 text-right">To Bring (Shortage)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {allBooksRows.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400">No books mapped to selected school(s) yet.</td>
                </tr>
              ) : (
                allBooksRows.map((bk, idx) => (
                  <tr key={`${bk.school_code}-${bk.item_code}-${idx}`} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3 font-semibold text-slate-800">{bk.school_name}</td>
                    <td className="py-2.5 px-3 font-mono text-blue-700 font-bold">{bk.item_code}</td>
                    <td className="py-2.5 px-3 font-bold text-slate-900">
                      {bk.item_name} <span className="text-[10px] text-slate-400">({bk.item_type})</span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-bold text-emerald-700">{bk.available_qty}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-indigo-700">{bk.sold_qty}</td>
                    <td className="py-2.5 px-3 text-right font-bold text-amber-700">{bk.pending_qty + bk.due_qty}</td>
                    <td className="py-2.5 px-3 text-right">
                      {bk.to_bring_qty > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-50 text-red-700 font-extrabold">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{bk.to_bring_qty}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 font-semibold">0</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Add Deposit / Expense Modal */}
      {txnModalType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Wallet className={`w-5 h-5 ${txnModalType === 'DEPOSIT' ? 'text-emerald-600' : 'text-red-600'}`} />
                <span>{txnModalType === 'DEPOSIT' ? 'Add School Deposit' : 'Record School Expense'}</span>
              </h3>
              <button type="button" onClick={() => setTxnModalType(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTxnSubmit} className="space-y-3">
              {!(embedded && initialSchoolFilter && initialSchoolFilter !== 'ALL') && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">School *</label>
                  <select
                    required
                    value={txnForm.school_id}
                    onChange={(e) => setTxnForm({ ...txnForm, school_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
                  >
                    {schoolsList.map((s) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Date *</label>
                  <input
                    type="date"
                    required
                    value={txnForm.entry_date}
                    onChange={(e) => setTxnForm({ ...txnForm, entry_date: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Amount (₹) *</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={txnForm.amount}
                    onChange={(e) => setTxnForm({ ...txnForm, amount: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-bold outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    {txnModalType === 'EXPENSE' ? 'Expense Category' : 'Category'}
                  </label>
                  {txnModalType === 'EXPENSE' ? (
                    <select
                      value={txnForm.category}
                      onChange={(e) => setTxnForm({ ...txnForm, category: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={txnForm.category}
                      onChange={(e) => setTxnForm({ ...txnForm, category: e.target.value })}
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Bundle Employee</label>
                  <select
                    value={txnForm.employee_id}
                    onChange={(e) => setTxnForm({ ...txnForm, employee_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
                  >
                    <option value="">-- Select Employee --</option>
                    {staffUsers.map((u) => (
                      <option key={u.id} value={u.id}>{u.name} ({u.role})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Mode</label>
                  <select
                    value={txnForm.payment_mode}
                    onChange={(e) => setTxnForm({ ...txnForm, payment_mode: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs bg-white font-semibold outline-none"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Transaction No</label>
                  <input
                    type="text"
                    value={txnForm.transaction_no}
                    onChange={(e) => setTxnForm({ ...txnForm, transaction_no: e.target.value })}
                    placeholder="UTR / Ref No."
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs font-mono outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Details / Remarks</label>
                <textarea
                  rows="2"
                  value={txnForm.description}
                  onChange={(e) => setTxnForm({ ...txnForm, description: e.target.value })}
                  placeholder={txnModalType === 'EXPENSE' ? 'e.g. Transport fare for delivering Class 1-5 bundles' : 'e.g. Advance cash given to bundle employee'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setTxnModalType(null)} className="px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createTxnMutation.isPending}
                  className={`px-4 py-2 rounded-lg text-xs font-bold text-white shadow-sm disabled:opacity-50 ${
                    txnModalType === 'DEPOSIT' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
                  }`}
                >
                  {createTxnMutation.isPending ? 'Saving...' : 'Save Entry'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
