import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  School,
  Plus,
  Trash2,
  Edit2,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  RefreshCw,
  FileSpreadsheet,
  Upload,
  Download,
  Package,
  History,
  ArrowLeft,
  Search,
  Users,
  Wallet,
  UserCheck,
  BookOpen,
  ArrowRight
} from 'lucide-react';
import { schoolsAPI, mastersAPI, studentsAPI, reportsAPI, bundlesAPI, authAPI } from '../../services/api';
import BundlesManager from '../bundles/BundlesManager';
import SchoolWiseBooksReport from '../reports/SchoolWiseBooksReport';
import SchoolAccountPanel from './SchoolAccountPanel';
import StudentsManager from '../students/StudentsManager';
import SearchableSelect from '../common/SearchableSelect';

function slugifySchoolName(name) {
  return String(name || 'school')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function generateStudentId(schoolCode = 'SCH', classNum = 1) {
  const code = String(schoolCode || 'SCH').trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || 'SCH';
  const cls = String(parseInt(classNum) || 1).padStart(2, '0');
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yy = String(now.getFullYear()).slice(-2);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${code}-${cls}-${dd}${mm}${yy}-${rand}`;
}

// Manage School workspace: Schools overview, School Hub, Bundles, Account, Reports, Logs & Students
export default function SchoolsManager({ initialTab = 'schools', currentPath = '', onNavigate }) {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState(initialTab || 'schools');
  const [focusedSchoolId, setFocusedSchoolId] = useState('ALL');
  const [schoolSearch, setSchoolSearch] = useState('');
  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab || 'schools');
  }, [initialTab]);

  // Excel Roster Upload State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadSchoolId, setUploadSchoolId] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);

  // TanStack Query for dynamic Master Lookup Tables
  const { data: mastersData } = useQuery({
    queryKey: ['masters-all'],
    queryFn: async () => {
      const res = await mastersAPI.getAll();
      return res.data || {};
    }
  });
  const boardTypesList = mastersData?.board_types || [];
  const curriculumsList = mastersData?.curriculums || [];
  const classesList = mastersData?.classes || [];

  // Register Student Modal State (inside Upload Student view)
  const [isRegStudentOpen, setIsRegStudentOpen] = useState(false);
  const [regStudentForm, setRegStudentForm] = useState({
    class_id: 1,
    section_id: 1,
    student_id: '',
    student_name: '',
    father_name: '',
    email: ''
  });
  const [regStudentError, setRegStudentError] = useState(null);

  const registerStudentMutation = useMutation({
    mutationFn: async (payload) => studentsAPI.create(payload),
    onSuccess: (res) => {
      setRegStudentError(null);
      setIsRegStudentOpen(false);
      setSuccessMsg(res?.message || 'Student registered successfully');
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['school-wise-students-list'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
    },
    onError: (err) => {
      setRegStudentError(err?.message || 'Failed to register student');
    }
  });

  const { data: staffUsers = [] } = useQuery({
    queryKey: ['staff-users'],
    queryFn: async () => {
      const res = await authAPI.getUsers();
      return res.data || [];
    }
  });

  // Add / Edit School Modal State
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState(null);
  const [formData, setFormData] = useState({
    code: '',
    name: '',
    address: '',
    board_type: 'CBSE',
    curriculum: 'NCERT',
    bundle_employee_id: '',
    status: 'ACTIVE'
  });

  // Open modal for new school
  const handleOpenAddModal = () => {
    setEditingSchool(null);
    setFormData({
      code: '',
      name: '',
      address: '',
      board_type: boardTypesList[0]?.name || 'CBSE',
      curriculum: curriculumsList[0]?.name || 'NCERT',
      bundle_employee_id: '',
      status: 'ACTIVE'
    });
    setIsAddOpen(true);
  };

  // Open modal for editing school
  const handleOpenEditModal = (school) => {
    setEditingSchool(school);
    setFormData({
      code: school.code || '',
      name: school.name || '',
      address: school.address || '',
      board_type: school.board_type || (boardTypesList[0]?.name || 'CBSE'),
      curriculum: school.curriculum || (curriculumsList[0]?.name || 'NCERT'),
      bundle_employee_id: school.bundle_employee_id ? String(school.bundle_employee_id) : '',
      status: school.status || 'ACTIVE'
    });
    setIsAddOpen(true);
  };

  // TanStack Query for Schools
  const { data: schools = [], isLoading: loading, refetch: refetchSchools } = useQuery({
    queryKey: ['schools'],
    queryFn: async () => {
      const res = await schoolsAPI.getAll();
      return res.data || [];
    }
  });

  // TanStack Query for School-Wise Book Metrics
  const { data: schoolBooksReport } = useQuery({
    queryKey: ['school-books-report', 'ALL', ''],
    queryFn: async () => {
      const res = await reportsAPI.getSchoolBooks();
      return res.data || { schools: [] };
    }
  });

  const bookStatsBySchool = (schoolBooksReport?.schools || []).reduce((acc, row) => {
    if (!row.is_global_bucket && row.school_id) {
      acc[row.school_id] = row;
    }
    return acc;
  }, {});

  // TanStack Query for School-Wise Bundle Counts
  const { data: bundlesSummaryData } = useQuery({
    queryKey: ['book-bundles', 'manage-school-cards'],
    queryFn: async () => {
      const res = await bundlesAPI.getAll();
      return res.data || { bundles: [] };
    }
  });

  const bundleCountBySchool = (bundlesSummaryData?.bundles || []).reduce((acc, b) => {
    const sid = b.school_id;
    if (sid) {
      acc[sid] = (acc[sid] || 0) + 1;
    }
    return acc;
  }, {});

  const handleOpenSchoolAction = (schoolObj, action = 'manage') => {
    const targetSchool = schoolObj || focusedSchoolObj;
    if (!targetSchool) {
      setActiveTab('schools');
      if (onNavigate) onNavigate('schools', '/manage-schools');
      return;
    }
    setFocusedSchoolId(String(targetSchool.id));
    setActiveTab(action);
    const slug = slugifySchoolName(targetSchool.name || targetSchool.code);
    if (onNavigate) {
      onNavigate('schools', `/manageschool/${slug}/${action}`);
    }
  };

  const handleBackToSchools = () => {
    setFocusedSchoolId('ALL');
    setActiveTab('schools');
    if (onNavigate) {
      onNavigate('schools', '/manage-schools');
    }
  };

  const focusedSchoolObj = schools.find((s) => String(s.id) === String(focusedSchoolId)) || null;

  // Sync URL /manageschool/:schoolSlug/:action with activeTab & focusedSchoolId
  useEffect(() => {
    if (!currentPath || !currentPath.startsWith('/manageschool/')) {
      if (currentPath === '/manage-schools' && activeTab !== 'schools' && initialTab === 'schools') {
        setActiveTab('schools');
      }
      return;
    }
    const parts = currentPath.replace(/^\/+|\/+$/g, '').split('/');
    // parts: ['manageschool', schoolSlug, action]
    if (parts.length >= 2 && schools.length > 0) {
      const slug = parts[1].toLowerCase();
      const action = parts[2] || 'manage';
      const matched = schools.find(
        (s) => slugifySchoolName(s.name) === slug || slugifySchoolName(s.code) === slug
      );
      if (matched) {
        setFocusedSchoolId(String(matched.id));
        setActiveTab(action);
      }
    }
  }, [currentPath, schools]);
  const filteredSchools = schools.filter((s) => {
    if (!schoolSearch.trim()) return true;
    const q = schoolSearch.trim().toLowerCase();
    return (
      (s.name || '').toLowerCase().includes(q) ||
      (s.code || '').toLowerCase().includes(q) ||
      (s.address || '').toLowerCase().includes(q) ||
      (s.board_type || '').toLowerCase().includes(q)
    );
  });

  // Set default uploadSchoolId when schools are loaded
  useEffect(() => {
    if (schools.length > 0 && (!uploadSchoolId || !schools.some((s) => s.id === Number(uploadSchoolId)))) {
      setUploadSchoolId(schools[0].id);
    }
  }, [schools, uploadSchoolId]);

  // TanStack Mutation for Adding School
  const addSchoolMutation = useMutation({
    mutationFn: async (newSchool) => {
      return await schoolsAPI.create(newSchool);
    },
    onSuccess: (res) => {
      setSuccessMsg(res?.message || 'School registered successfully');
      setIsAddOpen(false);
      setEditingSchool(null);
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to register school');
    }
  });

  // TanStack Mutation for Updating School
  const updateSchoolMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      return await schoolsAPI.update(id, payload);
    },
    onSuccess: (res) => {
      setSuccessMsg(res?.message || 'School updated successfully');
      setIsAddOpen(false);
      setEditingSchool(null);
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to update school');
    }
  });

  // TanStack Mutation for Deleting School
  const deleteSchoolMutation = useMutation({
    mutationFn: async (id) => {
      return await schoolsAPI.delete(id);
    },
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(res?.message || 'School deleted successfully');
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['users'] });
      queryClient.invalidateQueries({ queryKey: ['staff-users'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundle-logs'] });
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
    },
    onError: (err) => {
      const msg = err.message || 'Failed to delete school';
      setSuccessMsg(null);
      setErrorMsg(msg);
      window.alert(msg);
    }
  });

  // TanStack Mutation for Uploading School Roster Excel
  const uploadRosterMutation = useMutation({
    mutationFn: async ({ schoolId, file }) => {
      const form = new FormData();
      form.append('school_id', schoolId);
      form.append('file', file);
      return await studentsAPI.uploadExcel(form);
    },
    onSuccess: (res) => {
      const msg = res?.message || 'Students roster uploaded successfully!';
      setSuccessMsg(msg);
      setUploadStatus({ type: 'success', message: msg });
      setUploadFile(null);
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      setTimeout(() => {
        setIsUploadOpen(false);
        setUploadStatus(null);
      }, 2000);
    },
    onError: (err) => {
      const baseMsg = err?.message || 'Failed to upload students roster';
      const detail = err?.error && err.error !== baseMsg ? `${baseMsg} (${err.error})` : baseMsg;
      setErrorMsg(detail);
      setUploadStatus({ type: 'error', message: detail, data: err?.data || null });
    }
  });

  const handleUploadRoster = (e) => {
    e.preventDefault();
    if (!schools || schools.length === 0) {
      setUploadStatus({ type: 'error', message: 'No schools found in the list! Please register a school first.' });
      return;
    }
    const targetId = uploadSchoolId || schools[0]?.id;
    if (!targetId) {
      setUploadStatus({ type: 'error', message: 'Please select a target school.' });
      return;
    }
    if (!uploadFile) {
      setUploadStatus({ type: 'error', message: 'Please select an Excel file to upload.' });
      return;
    }
    setUploadStatus(null);
    setErrorMsg(null);
    setSuccessMsg(null);
    uploadRosterMutation.mutate({ schoolId: targetId, file: uploadFile });
  };

  const handleSaveSchool = (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    if (editingSchool) {
      updateSchoolMutation.mutate({ id: editingSchool.id, payload: formData });
    } else {
      addSchoolMutation.mutate(formData);
    }
  };

  const handleDelete = (id, name) => {
    if (!window.confirm(`Are you sure you want to delete school "${name}"?`)) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    deleteSchoolMutation.mutate(id);
  };

  // Calculate dispatch stats per school
  const getDispatchStats = (school) => {
    const enrolledStudents = school.students_count || 0;
    const delivered = school.delivered_books_count || 0;
    const pending = Math.max(0, enrolledStudents - delivered);
    const deliveryRate = enrolledStudents > 0 ? Math.round((delivered / enrolledStudents) * 100) : 0;

    return {
      enrolledStudents,
      delivered,
      pending,
      deliveryRate
    };
  };

  return (
    <div className="w-full space-y-4">
      {/* Header: Main Schools View OR Prominent Back Bar for Sub-views */}
      {activeTab === 'schools' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <School className="w-5 h-5 text-slate-700" />
              <span>Manage School</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => refetchSchools()}
              className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
              title="Refresh Schools"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-xs transition active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>Register School</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'manage') {
                  handleBackToSchools();
                } else {
                  handleOpenSchoolAction(focusedSchoolObj, 'manage');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>
                {activeTab === 'manage'
                  ? 'Back to Register School'
                  : `Back to ${focusedSchoolObj ? focusedSchoolObj.name : 'School Manage'}`}
              </span>
            </button>

            <div>
              <div className="flex items-center gap-2">
                {focusedSchoolObj && (
                  <span className="px-2 py-0.5 rounded bg-slate-900 text-white font-mono text-[10px] font-semibold">
                    {focusedSchoolObj.code}
                  </span>
                )}
                <h1 className="text-base sm:text-lg font-extrabold text-slate-900">
                  {activeTab === 'manage'
                    ? (focusedSchoolObj ? focusedSchoolObj.name : 'Manage School')
                    : activeTab === 'create-bundle'
                      ? 'Create Bundle'
                      : activeTab === 'bundles'
                        ? 'Manage Bundles'
                        : activeTab === 'reports' || activeTab === 'report'
                          ? 'Manage Reports'
                          : activeTab === 'account'
                            ? 'Manage Account'
                            : activeTab === 'logs'
                              ? 'Manage Logs'
                              : activeTab === 'upload-student'
                                ? 'Upload Student Roster'
                                : activeTab === 'view-students'
                                  ? 'View Students'
                                  : activeTab === 'distribute-books'
                                    ? 'Distribute Books'
                                    : 'Manage School'}
                </h1>
              </div>
              <p className="text-xs text-slate-500">
                {focusedSchoolObj
                  ? `${focusedSchoolObj.name} • ${focusedSchoolObj.board_type} • ${focusedSchoolObj.curriculum}`
                  : 'All Affiliated Schools'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Notifications */}
      {successMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span className="font-semibold">{successMsg}</span>
          </div>
          <button type="button" onClick={() => setSuccessMsg(null)} className="text-emerald-700 hover:text-emerald-900 font-bold text-sm leading-none">&times;</button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            <span className="font-semibold">{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)} className="text-red-700 hover:text-red-900 font-bold text-sm leading-none">&times;</button>
        </div>
      )}

      {/* Workflow Step Notification: Displayed when no schools exist */}
      {schools.length === 0 && (
        <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs shadow-xs space-y-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-amber-900 text-sm">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Important Setup Steps: No school is registered in the system yet!</span>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1 text-slate-700">
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200/60 shadow-2xs">
              <span className="font-extrabold text-amber-700 block text-[11px] uppercase tracking-wide">Step 1 (Mandatory)</span>
              <p className="mt-0.5 text-slate-800 font-medium">Register your school first (with School Code, Name, Affiliated Board & Curriculum).</p>
            </div>
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200/60 opacity-80 shadow-2xs">
              <span className="font-extrabold text-slate-500 block text-[11px] uppercase tracking-wide">Step 2</span>
              <p className="mt-0.5 text-slate-800 font-medium">Upload the Student Roster Excel spreadsheet for the registered school.</p>
            </div>
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200/60 opacity-80 shadow-2xs">
              <span className="font-extrabold text-slate-500 block text-[11px] uppercase tracking-wide">Step 3</span>
              <p className="mt-0.5 text-slate-800 font-medium">Go to Manage Students to verify class book checklists and calculate student fees.</p>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'manage' && focusedSchoolObj && (() => {
        const stats = getDispatchStats(focusedSchoolObj);
        const bkStats = bookStatsBySchool[focusedSchoolObj.id] || {
          total_books: 0,
          remaining_books: 0,
          sold_books: 0,
          due_books: 0
        };
        const bundleCount = bundleCountBySchool[focusedSchoolObj.id] || 0;

        const actionCards = [
          {
            key: 'upload-student',
            title: 'Upload Student',
            subtitle: 'Excel roster import, template & register student',
            icon: Upload,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: null
          },
          {
            key: 'bundles',
            title: 'Manage Bundles',
            subtitle: 'Create, view, pack & edit bundles',
            icon: Package,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: `${bundleCount} Bundles`
          },
          {
            key: 'view-students',
            title: 'School-Wise Student List',
            subtitle: 'Enrolled student directory',
            icon: Users,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: `${stats.enrolledStudents} Students`
          },
          {
            key: 'distribute-books',
            title: 'Class Checklist & Fee Entry',
            subtitle: 'Distribute books, bundles & bills',
            icon: BookOpen,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: `${stats.pending} Pending`
          },
          {
            key: 'account',
            title: 'Manage Account',
            subtitle: 'School ledger, payouts & dues',
            icon: Wallet,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: null
          },
          {
            key: 'reports',
            title: 'Manage Reports',
            subtitle: 'Item stock, sold & remaining',
            icon: BarChart3,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: `${bkStats.total_books} Items`
          },
          {
            key: 'logs',
            title: 'Manage Logs',
            subtitle: 'Bundle & issue audit history',
            icon: History,
            color: 'bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-400',
            badge: null
          }
        ];

        return (
          <div className="space-y-5">
            {/* Selected School Summary Strip */}
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-center">
                <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] uppercase font-semibold text-slate-500">Students</div>
                  <div className="text-base font-extrabold text-slate-900">{stats.enrolledStudents}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
                  <div className="text-[10px] uppercase font-semibold text-emerald-700">Delivered</div>
                  <div className="text-base font-extrabold text-emerald-700">{stats.delivered}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                  <div className="text-[10px] uppercase font-semibold text-amber-700">Pending</div>
                  <div className="text-base font-extrabold text-amber-700">{stats.pending}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-blue-50 border border-blue-100">
                  <div className="text-[10px] uppercase font-semibold text-blue-700">Total Items</div>
                  <div className="text-base font-extrabold text-blue-900">{bkStats.total_books}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-100">
                  <div className="text-[10px] uppercase font-semibold text-indigo-700">Sold</div>
                  <div className="text-base font-extrabold text-indigo-800">{bkStats.sold_books}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-100">
                  <div className="text-[10px] uppercase font-semibold text-emerald-700">Remaining</div>
                  <div className="text-base font-extrabold text-emerald-800">{bkStats.remaining_books}</div>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-100">
                  <div className="text-[10px] uppercase font-semibold text-amber-700">Due</div>
                  <div className="text-base font-extrabold text-amber-800">{bkStats.due_books}</div>
                </div>
              </div>
            </div>

            {/* Action Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {actionCards.map((card) => {
                const IconComp = card.icon;
                return (
                  <button
                    key={card.key}
                    type="button"
                    onClick={() => handleOpenSchoolAction(focusedSchoolObj, card.key)}
                    className={`text-left p-5 rounded-xl bg-white border border-slate-200 hover:shadow-md transition group flex flex-col justify-between gap-4 ${card.color.split(' ').filter((c) => c.startsWith('hover:')).join(' ')}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${card.color.split(' ').filter((c) => !c.startsWith('hover:')).join(' ')}`}>
                        <IconComp className="w-5 h-5" />
                      </div>
                      {card.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                          {card.badge}
                        </span>
                      )}
                    </div>
                    <div>
                      <div className="text-sm font-extrabold text-slate-900 flex items-center justify-between">
                        <span>{card.title}</span>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-indigo-600 group-hover:translate-x-0.5 transition" />
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{card.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {activeTab === 'create-bundle' && (
        <BundlesManager
          initialSchoolFilter={focusedSchoolId}
          initialTab="bundles"
          embedded
          autoOpenCreate
        />
      )}

      {activeTab === 'bundles' && (
        <BundlesManager
          initialSchoolFilter={focusedSchoolId}
          initialTab="bundles"
          embedded
        />
      )}

      {(activeTab === 'report' || activeTab === 'reports') && (
        <SchoolWiseBooksReport
          initialSchoolFilter={focusedSchoolId}
          embedded
        />
      )}

      {activeTab === 'logs' && (
        <BundlesManager
          initialSchoolFilter={focusedSchoolId}
          initialTab="logs"
          embedded
        />
      )}

      {activeTab === 'account' && (
        <SchoolAccountPanel initialSchoolFilter={focusedSchoolId} embedded />
      )}

      {activeTab === 'upload-student' && focusedSchoolObj && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm w-full space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Upload Students — {focusedSchoolObj.name} ({focusedSchoolObj.code})
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Download the Excel template, upload student roster, or register an individual student.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={studentsAPI.downloadTemplate()}
                download="student_add_template.xlsx"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold shadow-xs transition"
              >
                <Download className="w-3.5 h-3.5 text-slate-500" />
                <span>Student Add Template</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  const defaultCls = classesList[0]?.id || 1;
                  setRegStudentError(null);
                  setRegStudentForm({
                    class_id: defaultCls,
                    section_id: 1,
                    student_id: generateStudentId(focusedSchoolObj.code, defaultCls),
                    student_name: '',
                    father_name: '',
                    email: ''
                  });
                  setIsRegStudentOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register Student</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!uploadFile) return;
              setUploadStatus(null);
              uploadRosterMutation.mutate({
                schoolId: focusedSchoolObj.id,
                file: uploadFile
              });
            }}
            className="space-y-4"
          >
            <div className="p-4 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/60 space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Select Student Excel File (.xlsx / .xls / .csv)
              </label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                required
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                className="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
              />
            </div>

            {uploadStatus && (
              <div className={`p-3 rounded-lg text-xs font-semibold ${
                uploadStatus.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-800 border border-red-200'
              }`}>
                {uploadStatus.message}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={uploadRosterMutation.isPending || !uploadFile}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span>{uploadRosterMutation.isPending ? 'Uploading...' : 'Upload Student Roster'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === 'view-students' && (
        <StudentsManager
          initialTab="school-list"
          initialSchoolId={focusedSchoolId}
          embedded
        />
      )}

      {activeTab === 'distribute-books' && (
        <StudentsManager
          initialTab="checklist"
          initialSchoolId={focusedSchoolId}
          embedded
        />
      )}

      {activeTab === 'schools' && (
        <>
          {/* Section 1: School Overview Cards */}
          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-600" />
                <div>
                  <h2 className="text-base font-bold text-slate-900">Schools Summary &amp; Quick Navigation</h2>
                  <p className="text-xs text-slate-500">Students enrolled, book delivery progress, inventory, and direct links to school bundles &amp; reports</p>
                </div>
              </div>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={schoolSearch}
                  onChange={(e) => setSchoolSearch(e.target.value)}
                  placeholder="Search school name, code, board..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredSchools.map((school) => {
                const stats = getDispatchStats(school);
                const bkStats = bookStatsBySchool[school.id] || {
                  total_books: 0,
                  remaining_books: 0,
                  sold_books: 0,
                  due_books: 0
                };
                const bundleCount = bundleCountBySchool[school.id] || 0;

                return (
                  <div
                    key={`report-${school.id}`}
                    onClick={() => handleOpenSchoolAction(school, 'manage')}
                    className="p-5 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-indigo-400 hover:shadow-md transition space-y-4 cursor-pointer group"
                  >
                    {/* Card Header with Board Badge & Edit School Button */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                            {school.code}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            school.status === 'ACTIVE'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}>
                            {school.status || 'ACTIVE'}
                          </span>
                        </div>
                        <h3 className="text-base font-extrabold text-slate-900 mt-1.5 truncate">{school.name}</h3>
                        <p className="text-xs text-slate-500 truncate">{school.address || 'Address not registered'}</p>
                      </div>

                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-blue-800">
                          {school.board_type} &bull; {school.curriculum}
                        </span>
                        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(school)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-indigo-50 hover:border-indigo-200 text-slate-700 hover:text-indigo-700 text-[11px] font-bold transition shadow-2xs"
                          >
                            <Edit2 className="w-3 h-3" />
                            <span>Edit School</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(school.id, school.name)}
                            disabled={deleteSchoolMutation.isPending}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-400 hover:text-red-600 hover:bg-red-50 hover:border-red-200 transition disabled:opacity-50"
                            title="Delete School"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Row 1: Student Enrollment & Book Delivery Status */}
                    <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-center">
                      <div className="p-2.5 rounded-lg bg-white border border-slate-100">
                        <div className="text-[10px] uppercase font-semibold text-slate-500">Total Students</div>
                        <div className="text-base font-extrabold text-slate-900">{stats.enrolledStudents}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100">
                        <div className="text-[10px] uppercase font-semibold text-emerald-700">Books Delivered</div>
                        <div className="text-base font-extrabold text-emerald-700">{stats.delivered}</div>
                      </div>
                      <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-100">
                        <div className="text-[10px] uppercase font-semibold text-amber-700">Pending Students</div>
                        <div className="text-base font-extrabold text-amber-700">{stats.pending}</div>
                      </div>
                    </div>

                    {/* Row 2: School Item Stock Breakdown (Total Items, Sold, Remaining, Due) */}
                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-100">
                        <div className="text-[9px] uppercase font-bold text-blue-700">Total Items</div>
                        <div className="text-sm font-extrabold text-blue-900">{bkStats.total_books}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-indigo-50/70 border border-indigo-100">
                        <div className="text-[9px] uppercase font-bold text-indigo-700">Sold</div>
                        <div className="text-sm font-extrabold text-indigo-800">{bkStats.sold_books}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100">
                        <div className="text-[9px] uppercase font-bold text-emerald-700">Remaining</div>
                        <div className="text-sm font-extrabold text-emerald-800">{bkStats.remaining_books}</div>
                      </div>
                      <div className="p-2 rounded-lg bg-amber-50/70 border border-amber-100">
                        <div className="text-[9px] uppercase font-bold text-amber-700">Due</div>
                        <div className="text-sm font-extrabold text-amber-800">{bkStats.due_books}</div>
                      </div>
                    </div>

                    {/* Dispatch Progress Bar */}
                    <div>
                      <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                        <span>Delivery Progress</span>
                        <span className="font-bold text-indigo-600">{stats.deliveryRate}%</span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className="h-full bg-indigo-600 rounded-full transition-all"
                          style={{ width: `${stats.deliveryRate}%` }}
                        />
                      </div>
                    </div>

                    {school.bundle_employee_name && (
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-indigo-700 bg-indigo-50/70 px-2.5 py-1 rounded-lg border border-indigo-100">
                        <UserCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>Bundle Employee: {school.bundle_employee_name}</span>
                      </div>
                    )}

                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs font-bold text-indigo-600">
                      <span>Click card to Manage School (Bundles, Account, Reports, Students)</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </div>
                  </div>
                );
              })}
            </div>

            {filteredSchools.length === 0 && (
              <div className="p-8 text-center text-xs text-slate-400">
                {schools.length === 0
                  ? 'No schools registered yet. Click "Register School" to add one.'
                  : `No school matched "${schoolSearch}".`}
              </div>
            )}
          </div>
        </>
      )}

      {/* Add / Edit School Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {editingSchool ? `Edit School (${editingSchool.code})` : 'Register New School'}
            </h3>
            <form onSubmit={handleSaveSchool} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">School Code *</label>
                  <input
                    type="text"
                    required
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                    placeholder="Enter School Code"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none uppercase placeholder:normal-case font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Board *</label>
                  <SearchableSelect
                    value={formData.board_type}
                    onChange={(val) => setFormData({ ...formData, board_type: val })}
                    placeholder="Select Board..."
                    searchPlaceholder="Search board..."
                    options={
                      boardTypesList.length === 0
                        ? [{ value: 'CBSE', label: 'CBSE' }]
                        : boardTypesList.map((b) => ({ value: b.name, label: b.name }))
                    }
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">School Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Enter School Name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Campus Address</label>
                <textarea
                  rows="2"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="Enter School Address"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Curriculum <span className="text-red-500">*</span>
                  </label>
                  <SearchableSelect
                    value={formData.curriculum}
                    onChange={(val) => setFormData({ ...formData, curriculum: val })}
                    placeholder="Select Curriculum..."
                    searchPlaceholder="Search curriculum..."
                    options={
                      curriculumsList.length === 0
                        ? [{ value: 'NCERT', label: 'NCERT' }]
                        : curriculumsList.map((cur) => ({ value: cur.name, label: cur.name }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Status *</label>
                  <SearchableSelect
                    value={formData.status}
                    onChange={(val) => setFormData({ ...formData, status: val })}
                    placeholder="Select Status..."
                    searchPlaceholder="Search status..."
                    options={[
                      { value: 'ACTIVE', label: 'ACTIVE' },
                      { value: 'INACTIVE', label: 'INACTIVE' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Bundle Employee (Account &amp; Bundle Handler)</label>
                <SearchableSelect
                  value={String(formData.bundle_employee_id || '')}
                  onChange={(val) => setFormData({ ...formData, bundle_employee_id: val })}
                  placeholder="-- Select Bundle Employee (Optional) --"
                  searchPlaceholder="Search employee..."
                  options={[
                    { value: '', label: '-- Select Bundle Employee (Optional) --' },
                    ...staffUsers.map((u) => ({
                      value: String(u.id),
                      label: `${u.name} (${u.role || 'staff'})`
                    }))
                  ]}
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsAddOpen(false);
                    setEditingSchool(null);
                  }}
                  className="px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addSchoolMutation.isPending || updateSchoolMutation.isPending}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm disabled:opacity-50"
                >
                  {editingSchool
                    ? (updateSchoolMutation.isPending ? 'Updating...' : 'Update School')
                    : (addSchoolMutation.isPending ? 'Saving...' : 'Save School')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Upload School Students Excel Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600" />
                <span>Upload School Student Roster</span>
              </h3>
              <button
                type="button"
                onClick={() => {
                  setIsUploadOpen(false);
                  setUploadStatus(null);
                  setUploadFile(null);
                }}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold leading-none p-1"
                title="Close"
              >
                &times;
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Bulk enroll students for a school. Books checklist for each class will be attached automatically!
            </p>

            {/* School Warning if No School in List */}
            {schools.length === 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-800">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>No school found in the list!</span>
                </div>
                <p className="text-[11px] text-amber-700 leading-relaxed">
                  There are no schools registered yet. Please register at least one school before uploading a student roster.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsUploadOpen(false);
                    setUploadStatus(null);
                    handleOpenAddModal();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Register School Now</span>
                </button>
              </div>
            )}

            {/* Real-time Inline Upload Status & Validation Errors */}
            {uploadStatus && (
              <div className={`p-3 rounded-xl border text-xs space-y-2.5 ${
                uploadStatus.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}>
                <div className="flex items-start gap-2 font-semibold">
                  {uploadStatus.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <span className="whitespace-pre-line">{uploadStatus.message}</span>
                </div>

                {uploadStatus.type === 'error' && Array.isArray(uploadStatus.data?.errors) && uploadStatus.data.errors.length > 0 && (
                  <div className="space-y-2">
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-red-200 bg-white">
                      <table className="w-full text-left text-[11px]">
                        <thead className="bg-red-100/70 text-red-900 font-bold sticky top-0">
                          <tr>
                            <th className="py-1.5 px-2">Row</th>
                            <th className="py-1.5 px-2">Student ID / Name</th>
                            <th className="py-1.5 px-2">Column</th>
                            <th className="py-1.5 px-2">Value</th>
                            <th className="py-1.5 px-2">Reason</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-red-100">
                          {uploadStatus.data.errors.map((errItem, idx) => (
                            <tr key={`${errItem.row_number}-${errItem.field}-${idx}`}>
                              <td className="py-1 px-2 font-mono font-bold text-slate-700">#{errItem.row_number}</td>
                              <td className="py-1 px-2">
                                <div className="font-mono font-semibold text-slate-900">{errItem.student_id}</div>
                                <div className="text-[10px] text-slate-500">{errItem.student_name}</div>
                              </td>
                              <td className="py-1 px-2 font-bold text-red-700">{errItem.field}</td>
                              <td className="py-1 px-2 font-mono text-slate-800">{errItem.value}</td>
                              <td className="py-1 px-2 text-red-800">{errItem.reason}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {Array.isArray(uploadStatus.data.allowed_classes) && (
                      <div className="p-2 rounded-lg bg-white border border-slate-200 text-[10px] text-slate-600">
                        <strong>Allowed Master Classes:</strong> {uploadStatus.data.allowed_classes.join(', ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleUploadRoster} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Target School *</label>
                <SearchableSelect
                  value={String(uploadSchoolId || '')}
                  disabled={schools.length === 0}
                  onChange={(val) => setUploadSchoolId(parseInt(val) || '')}
                  placeholder="Select Target School..."
                  searchPlaceholder="Search school..."
                  options={
                    schools.length === 0
                      ? [{ value: '', label: 'No school available in list' }]
                      : schools.map((s) => ({
                          value: String(s.id),
                          label: `${s.name} (${s.code} • ${s.board_type})`
                        }))
                  }
                />
              </div>

              <div className={`border-2 border-dashed rounded-xl p-5 text-center transition ${
                schools.length === 0 ? 'border-slate-200 opacity-50 bg-slate-50 cursor-not-allowed' : 'border-slate-300 hover:border-indigo-500 cursor-pointer'
              }`}>
                <input
                  type="file"
                  accept=".xlsx, .xls, .csv"
                  required
                  disabled={schools.length === 0 || uploadRosterMutation.isPending}
                  onChange={(e) => {
                    setUploadStatus(null);
                    setUploadFile(e.target.files[0]);
                  }}
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 disabled:opacity-50"
                />
                <p className="text-[11px] text-slate-400 mt-2">
                  Columns: [Student ID, Student Name, Father Name, Class, Section, Email] &bull; <strong>Max 500 rows per upload</strong>
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsUploadOpen(false);
                    setUploadStatus(null);
                    setUploadFile(null);
                  }}
                  className="px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={schools.length === 0 || uploadRosterMutation.isPending || !uploadFile}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 text-white hover:bg-indigo-700 shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {uploadRosterMutation.isPending && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{uploadRosterMutation.isPending ? 'Processing...' : 'Upload & Enroll Students'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Register Student Modal (from Upload Student view) */}
      {isRegStudentOpen && focusedSchoolObj && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Register Student</h3>
                <p className="text-xs text-slate-500">{focusedSchoolObj.name} ({focusedSchoolObj.code})</p>
              </div>
              <button
                type="button"
                onClick={() => setIsRegStudentOpen(false)}
                className="text-slate-400 hover:text-slate-700 font-bold text-lg leading-none"
              >
                &times;
              </button>
            </div>

            {regStudentError && (
              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
                {regStudentError}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setRegStudentError(null);
                registerStudentMutation.mutate({
                  school_id: focusedSchoolObj.id,
                  class_id: parseInt(regStudentForm.class_id) || 1,
                  section_id: parseInt(regStudentForm.section_id) || 1,
                  student_id: regStudentForm.student_id.trim(),
                  student_name: regStudentForm.student_name.trim(),
                  father_name: regStudentForm.father_name.trim(),
                  email: regStudentForm.email.trim() || null
                });
              }}
              className="space-y-3"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Class *</label>
                  <SearchableSelect
                    value={String(regStudentForm.class_id || '')}
                    onChange={(val) => {
                      const nextCls = parseInt(val) || 1;
                      setRegStudentForm({
                        ...regStudentForm,
                        class_id: nextCls,
                        student_id: generateStudentId(focusedSchoolObj.code, nextCls)
                      });
                    }}
                    placeholder="Select Class..."
                    searchPlaceholder="Search class..."
                    options={classesList.map((c) => ({ value: String(c.id), label: c.name }))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Section</label>
                  <SearchableSelect
                    value={String(regStudentForm.section_id || '1')}
                    onChange={(val) => setRegStudentForm({ ...regStudentForm, section_id: parseInt(val) || 1 })}
                    placeholder="Select Section..."
                    searchPlaceholder="Search section..."
                    options={[
                      { value: '1', label: 'Sec A' },
                      { value: '2', label: 'Sec B' },
                      { value: '3', label: 'Sec C' },
                      { value: '4', label: 'Sec D' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Student ID *</label>
                <input
                  type="text"
                  required
                  value={regStudentForm.student_id}
                  onChange={(e) => setRegStudentForm({ ...regStudentForm, student_id: e.target.value })}
                  placeholder="Enter Student ID"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none uppercase font-mono placeholder:normal-case"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Student Name *</label>
                <input
                  type="text"
                  required
                  value={regStudentForm.student_name}
                  onChange={(e) => setRegStudentForm({ ...regStudentForm, student_name: e.target.value })}
                  placeholder="Enter Student Name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Father Name *</label>
                <input
                  type="text"
                  required
                  value={regStudentForm.father_name}
                  onChange={(e) => setRegStudentForm({ ...regStudentForm, father_name: e.target.value })}
                  placeholder="Enter Father Name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={regStudentForm.email}
                  onChange={(e) => setRegStudentForm({ ...regStudentForm, email: e.target.value })}
                  placeholder="Enter Email"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsRegStudentOpen(false)}
                  className="px-3 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={registerStudentMutation.isPending}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm disabled:opacity-50"
                >
                  {registerStudentMutation.isPending ? 'Registering...' : 'Register Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
