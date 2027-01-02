import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  GraduationCap,
  Search,
  CheckCircle2,
  AlertCircle,
  Plus,
  Package,
  Save,
  X,
  Ban,
  RefreshCw,
  Upload,
  Download,
  FileSpreadsheet,
  Eye,
  BookOpen,
  School,
  Trash2,
  List,
  Receipt,
  Edit2
} from 'lucide-react';
import { studentsAPI, schoolsAPI, mastersAPI, bundlesAPI, itemsAPI } from '../../services/api';
import StudentBillModal from './StudentBillModal';
import SearchableSelect from '../common/SearchableSelect';

const PAYMENT_MODES = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI / QR' },
  { value: 'CARD', label: 'Card' },
  { value: 'ONLINE', label: 'Online' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' }
];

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

export default function StudentsManager({
  initialTab = 'checklist',
  initialSchoolId = '',
  embedded = false
}) {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState(initialTab || 'checklist');

  // School-Wise Student List Filters
  const [listSchoolId, setListSchoolId] = useState(initialSchoolId ? String(initialSchoolId) : 'ALL');
  const [listClassId, setListClassId] = useState('');
  const [listSectionId, setListSectionId] = useState('');
  const [listPaymentStatus, setListPaymentStatus] = useState('');
  const [listSearch, setListSearch] = useState('');

  // Active form filter selections
  const [schoolId, setSchoolId] = useState(initialSchoolId ? String(initialSchoolId) : '');
  const [classId, setClassId] = useState(1);
  const [sectionId, setSectionId] = useState('');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [hasSearched, setHasSearched] = useState(Boolean(initialSchoolId));

  // Applied filters triggered explicitly by the Search button
  const [appliedFilters, setAppliedFilters] = useState({
    schoolId: initialSchoolId ? String(initialSchoolId) : '',
    classId: 1,
    sectionId: '',
    paymentStatus: ''
  });

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (initialSchoolId) {
      const sid = String(initialSchoolId);
      setSchoolId(sid);
      setListSchoolId(sid);
      setHasSearched(true);
      setAppliedFilters((prev) => ({ ...prev, schoolId: sid }));
    }
  }, [initialSchoolId]);

  // Debounced auto-save timers & saving indicator state per student
  const saveTimeoutsRef = useRef({});
  const [savingStatus, setSavingStatus] = useState({});

  // Inline table edits for Concession & Paid Amount: { [studentId]: { concession, paid_amount, isDirty: boolean } }
  const [rowEdits, setRowEdits] = useState({});
  const [savingRows, setSavingRows] = useState({});

  // TanStack Query for dynamic Master Lookup Tables
  const { data: mastersData } = useQuery({
    queryKey: ['masters-all'],
    queryFn: async () => {
      const res = await mastersAPI.getAll();
      return res.data || {};
    }
  });
  const classesList = mastersData?.classes || [];

  const [errorMsg, setErrorMsg] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Details & Concessions Modal State
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [checklistItems, setChecklistItems] = useState([]);
  const [concession, setConcession] = useState(0);
  const [concessionReason, setConcessionReason] = useState('');
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('CASH');
  const [transactionNo, setTransactionNo] = useState('');
  const [extraItemId, setExtraItemId] = useState('');
  const [extraItemQty, setExtraItemQty] = useState('1');
  const [billStudent, setBillStudent] = useState(null);

  // Edit Student Modal State
  const [editingStudent, setEditingStudent] = useState(null);
  const [editStudentForm, setEditStudentForm] = useState({
    student_id: '',
    student_name: '',
    father_name: '',
    email: '',
    school_id: '',
    class_id: 1,
    section_id: 1,
    remarks: ''
  });

  // Register Student Modal
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);
  const [registerForm, setRegisterForm] = useState({
    school_id: '',
    class_id: 1,
    section_id: 1,
    student_id: '',
    student_name: '',
    father_name: '',
    email: '',
    auto_check_all: false,
    bundle_id: ''
  });

  // Excel Roster Upload State
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploadSchoolId, setUploadSchoolId] = useState('');
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadStatus, setUploadStatus] = useState(null);

  // Current logged-in user (used for assigned school & class filtering)
  const loggedUser = useMemo(() => {
    try {
      const raw = localStorage.getItem('ibh_user');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }, []);

  // TanStack Query for Schools Dropdown (Cached)
  const { data: allSchools = [] } = useQuery({
    queryKey: ['schools'],
    queryFn: async () => {
      const res = await schoolsAPI.getAll();
      return res.data || [];
    }
  });

  // Restrict schools for non-admin staff when assigned_school_id is set
  const schools = useMemo(() => {
    if (loggedUser && loggedUser.role !== 'admin' && loggedUser.assigned_school_id) {
      const assignedOnly = allSchools.filter((s) => Number(s.id) === Number(loggedUser.assigned_school_id));
      if (assignedOnly.length > 0) return assignedOnly;
    }
    return allSchools;
  }, [allSchools, loggedUser]);

  // Set default school when schools list is loaded
  useEffect(() => {
    if (schools.length > 0) {
      const preferredSchool = (loggedUser?.assigned_school_id &&
        schools.find((s) => Number(s.id) === Number(loggedUser.assigned_school_id))) || schools[0];
      const isValidCurrentSchool = schools.some((s) => s.id === Number(schoolId));
      if (!schoolId || !isValidCurrentSchool) {
        setSchoolId(preferredSchool.id);
        setAppliedFilters((prev) => ({ ...prev, schoolId: preferredSchool.id }));
      }
      const isValidUploadSchool = schools.some((s) => s.id === Number(uploadSchoolId));
      if (!uploadSchoolId || !isValidUploadSchool) {
        setUploadSchoolId(String(preferredSchool.id));
      }
      if (loggedUser && loggedUser.role !== 'admin' && loggedUser.assigned_school_id) {
        setListSchoolId(String(loggedUser.assigned_school_id));
      }
    }
  }, [schools, schoolId, uploadSchoolId, loggedUser]);

  // Current selected school object for curriculum & board auto-detection
  const currentSchool = schools.find((s) => s.id === Number(schoolId)) || schools[0];

  // Available classes: universal across schools, scoped for non-admin staff if assigned_class_ids is set
  const availableClassesList = useMemo(() => {
    let list = classesList;
    if (loggedUser && loggedUser.role !== 'admin' && Array.isArray(loggedUser.assigned_class_ids) && loggedUser.assigned_class_ids.length > 0) {
      const userClassSet = new Set(loggedUser.assigned_class_ids.map(Number));
      const userFiltered = list.filter((c) => userClassSet.has(Number(c.class_number || c.id)));
      if (userFiltered.length > 0) list = userFiltered;
    }
    return list;
  }, [classesList, loggedUser]);

  // Ensure selected classId stays valid within availableClassesList
  useEffect(() => {
    if (availableClassesList.length > 0) {
      const exists = availableClassesList.some((c) => Number(c.class_number || c.id) === Number(classId));
      if (!exists) {
        const firstCid = Number(availableClassesList[0].class_number || availableClassesList[0].id);
        setClassId(firstCid);
      }
    }
  }, [availableClassesList, classId]);

  // TanStack Query for Student Roster using appliedFilters
  const {
    data: rosterData,
    isLoading: loading,
    refetch: refetchRoster
  } = useQuery({
    queryKey: [
      'students-roster',
      appliedFilters.schoolId,
      appliedFilters.classId,
      appliedFilters.sectionId,
      appliedFilters.paymentStatus
    ],
    queryFn: async () => {
      const params = {
        school_id: appliedFilters.schoolId,
        class_id: appliedFilters.classId,
        section_id: appliedFilters.sectionId
      };
      if (appliedFilters.paymentStatus) params.payment_status = appliedFilters.paymentStatus;

      const res = await studentsAPI.getRoster(params);
      return res.data || null;
    },
    enabled: hasSearched && Boolean(appliedFilters.schoolId)
  });

  // TanStack Query for School-Wise Student List across all classes/sections
  const {
    data: schoolListData,
    isLoading: schoolListLoading,
    refetch: refetchSchoolList
  } = useQuery({
    queryKey: ['students-school-list', { listSchoolId, listClassId, listSectionId, listPaymentStatus, listSearch }],
    queryFn: async () => {
      const params = {};
      if (listSchoolId && listSchoolId !== 'ALL') params.school_id = listSchoolId;
      if (listClassId) params.class_id = listClassId;
      if (listSectionId) params.section_id = listSectionId;
      if (listPaymentStatus) params.payment_status = listPaymentStatus;
      if (listSearch.trim()) params.search = listSearch.trim();
      const res = await studentsAPI.getSchoolList(params);
      return res.data || { summary: {}, students: [] };
    },
    enabled: activeTab === 'school-list'
  });

  // Query active School + Class Book Bundles for quick student assignment
  const { data: bundlesListData } = useQuery({
    queryKey: ['book-bundles', 'student-picker'],
    queryFn: async () => {
      const res = await bundlesAPI.getAll({});
      return res.data?.bundles || [];
    }
  });
  const allActiveBundles = bundlesListData || [];

  // Query inventory items for adding extra copies/items in Student Set modal
  const { data: extraInventoryItems = [] } = useQuery({
    queryKey: ['items', 'student-extra-picker'],
    queryFn: async () => {
      const res = await itemsAPI.getAll({});
      return res.data || [];
    },
    enabled: Boolean(selectedStudent)
  });

  const getBundlesForStudent = (sid, cid) =>
    allActiveBundles.filter(
      (b) => Number(b.school_id) === Number(sid) && Number(b.class_id) === Number(cid) && b.status === 'ACTIVE'
    );

  // Apply Bundle directly onto an enrolled student
  const applyBundleMutation = useMutation({
    mutationFn: async ({ bundleId, studentId }) => bundlesAPI.applyToStudent(bundleId, { student_id: studentId }),
    onSuccess: (res) => {
      setErrorMsg(null);
      setSuccessMsg(res?.message || 'Book bundle applied to student');
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
      queryClient.invalidateQueries({ queryKey: ['school-stock'] });
      queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to apply bundle to student');
    }
  });

  // Delete Student Mutation (restores purchased book stock automatically on backend)
  const deleteStudentMutation = useMutation({
    mutationFn: async (id) => studentsAPI.delete(id),
    onSuccess: (res) => {
      setSuccessMsg(res?.message || 'Student deleted successfully and book stock restored');
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      queryClient.invalidateQueries({ queryKey: ['stock-logs'] });
      queryClient.invalidateQueries({ queryKey: ['school-stock'] });
      queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to delete student');
    }
  });

  const handleDeleteStudent = (student) => {
    if (!window.confirm(`Are you sure you want to delete "${student.student_name}" (${student.student_id})? Any purchased books will be restored to stock.`)) {
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    deleteStudentMutation.mutate(student.id);
  };

  // Handle explicit Search / Filter button click in the top filter bar
  const handleApplyFilter = (e) => {
    if (e) e.preventDefault();
    setHasSearched(true);
    setAppliedFilters({
      schoolId: Number(schoolId),
      classId: Number(classId),
      sectionId: sectionId ? Number(sectionId) : '',
      paymentStatus: paymentStatusFilter
    });
  };

  // TanStack Mutation for Updating Student Checklist via Details modal
  const updateChecklistMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      return await studentsAPI.updateChecklist(id, payload);
    },
    onSuccess: (res) => {
      setSuccessMsg(res?.message || 'Checklist updated successfully');
      setSelectedStudent(null);
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      queryClient.invalidateQueries({ queryKey: ['stock-logs'] });
      queryClient.invalidateQueries({ queryKey: ['school-stock'] });
      queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to update checklist');
    }
  });

  // Inline book checkbox toggle directly in the table row
  const handleInlineToggle = async (student, itemIndex) => {
    let items = student.items_checklist || [];
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (e) { items = []; }
    }
    const updatedItems = items.map((it, idx) => {
      if (idx === itemIndex) {
        const newPurchased = !it.purchased;
        const nextStatus = newPurchased ? 'ISSUED' : 'PENDING';
        const price = parseFloat(it.price) || 0;
        const qty = Math.max(1, parseInt(it.qty) || 1);
        const taxRate = (it.is_taxable || parseFloat(it.tax_rate) > 0) ? (parseFloat(it.tax_rate) || 0) : 0;
        const lineTotal = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;
        const isPayable = newPurchased || Boolean(student.bundle_id || it.bundle_id);
        return {
          ...it,
          purchased: newPurchased,
          item_status: nextStatus,
          status: newPurchased ? 'YES' : 'NO',
          reason: newPurchased ? 'Issued' : 'Pending Delivery',
          subtotal: isPayable ? lineTotal : 0
        };
      }
      return it;
    });

    // Calculate real-time numbers locally
    const gross = updatedItems.reduce((acc, it) => acc + (parseFloat(it.subtotal) || 0), 0);
    const conc = parseFloat(student.concession) || 0;
    const net = Math.max(0, gross - conc);
    const paid = parseFloat(student.paid_amount) || 0;
    const due = Math.max(0, net - paid);
    let status = 'UNPAID';
    if (due === 0 && net > 0) status = 'PAID';
    else if (paid > 0 && due > 0) status = 'PARTIAL';

    // Optimistically update cached roster
    queryClient.setQueryData(
      [
        'students-roster',
        appliedFilters.schoolId,
        appliedFilters.classId,
        appliedFilters.sectionId,
        appliedFilters.paymentStatus
      ],
      (old) => {
        if (!old || !old.students) return old;
        const updatedStudents = old.students.map((s) => {
          if (s.id === student.id) {
            return {
              ...s,
              items_checklist: updatedItems,
              purchased_items_count: updatedItems.filter((i) => i.purchased).length,
              total_payment: gross,
              net_payable: net,
              due_amount: due,
              payment_status: status
            };
          }
          return s;
        });
        return { ...old, students: updatedStudents };
      }
    );

    // Debounced Auto-Save to avoid high-frequency database thrashing
    setSavingStatus((prev) => ({ ...prev, [student.id]: 'saving' }));

    if (saveTimeoutsRef.current[student.id]) {
      clearTimeout(saveTimeoutsRef.current[student.id]);
    }

    saveTimeoutsRef.current[student.id] = setTimeout(async () => {
      try {
        await studentsAPI.updateChecklist(student.id, { checked_items: updatedItems });
        queryClient.invalidateQueries({ queryKey: ['items'] });
        queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
        queryClient.invalidateQueries({ queryKey: ['stock-logs'] });
        queryClient.invalidateQueries({ queryKey: ['school-stock'] });
        queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
        setSavingStatus((prev) => ({ ...prev, [student.id]: 'saved' }));
        setTimeout(() => {
          setSavingStatus((prev) => {
            const next = { ...prev };
            delete next[student.id];
            return next;
          });
        }, 2000);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to update item checklist');
        queryClient.invalidateQueries({ queryKey: ['students-roster'] });
        setSavingStatus((prev) => {
          const next = { ...prev };
          delete next[student.id];
          return next;
        });
      }
    }, 600);
  };

  // Inline Decline / Minus an item from a student's bundle (sets DECLINED / ₹0 or restores ISSUED)
  const handleInlineDecline = (student, itemIndex) => {
    let items = student.items_checklist || [];
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (e) { items = []; }
    }
    const updatedItems = items.map((it, idx) => {
      if (idx !== itemIndex) return it;
      const isCurrentlyDeclined = (it.item_status || it.status || '').toUpperCase() === 'DECLINED';
      const nextStatus = isCurrentlyDeclined ? 'ISSUED' : 'DECLINED';
      const isIssued = nextStatus === 'ISSUED';
      const price = parseFloat(it.price) || 0;
      const qty = Math.max(1, parseInt(it.qty) || 1);
      const taxRate = (it.is_taxable || parseFloat(it.tax_rate) > 0) ? (parseFloat(it.tax_rate) || 0) : 0;
      const lineTotal = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;
      return {
        ...it,
        purchased: isIssued,
        item_status: nextStatus,
        status: isIssued ? 'YES' : 'DECLINED',
        reason: isIssued ? 'Issued' : 'Declined by Student',
        subtotal: isIssued ? lineTotal : 0
      };
    });

    const gross = Math.round(updatedItems.reduce((acc, it) => acc + (parseFloat(it.subtotal) || 0), 0) * 100) / 100;
    const conc = parseFloat(student.concession) || 0;
    const net = Math.max(0, gross - conc);
    const paid = parseFloat(student.paid_amount) || 0;
    const due = Math.max(0, net - paid);
    let status = 'UNPAID';
    if (due === 0 && net > 0) status = 'PAID';
    else if (paid > 0 && due > 0) status = 'PARTIAL';

    queryClient.setQueriesData({ queryKey: ['students-roster'] }, (oldData) => {
      if (!oldData || !oldData.students) return oldData;
      return {
        ...oldData,
        students: oldData.students.map((s) =>
          s.id === student.id
            ? { ...s, items_checklist: updatedItems, total_payment: gross, net_payable: net, due_amount: due, payment_status: status }
            : s
        )
      };
    });

    if (saveTimersRef.current[student.id]) clearTimeout(saveTimersRef.current[student.id]);
    setSavingStatus((prev) => ({ ...prev, [student.id]: 'saving' }));
    saveTimersRef.current[student.id] = setTimeout(async () => {
      try {
        await studentsAPI.updateChecklist(student.id, { checked_items: updatedItems });
        queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
        queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
        queryClient.invalidateQueries({ queryKey: ['bundle-students-report'] });
        setSavingStatus((prev) => ({ ...prev, [student.id]: 'saved' }));
        setTimeout(() => {
          setSavingStatus((prev) => {
            const next = { ...prev };
            delete next[student.id];
            return next;
          });
        }, 2000);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to update item checklist');
        queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      }
    }, 500);
  };

  // Inline Select All or Clear All for a student's row
  const handleInlineToggleAll = async (student, selectAll) => {
    let items = student.items_checklist || [];
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (e) { items = []; }
    }
    const updatedItems = items.map((it) => {
      if (it.status === 'OUT_OF_STOCK') return it;
      const newPurchased = selectAll;
      const nextStatus = newPurchased ? 'ISSUED' : 'PENDING';
      const price = parseFloat(it.price) || 0;
      const qty = Math.max(1, parseInt(it.qty) || 1);
      const taxRate = (it.is_taxable || parseFloat(it.tax_rate) > 0) ? (parseFloat(it.tax_rate) || 0) : 0;
      const lineTotal = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;
      const isPayable = newPurchased || Boolean(student.bundle_id || it.bundle_id);
      return {
        ...it,
        purchased: newPurchased,
        item_status: nextStatus,
        status: newPurchased ? 'YES' : 'NO',
        reason: newPurchased ? 'Issued' : 'Pending Delivery',
        subtotal: isPayable ? lineTotal : 0
      };
    });

    const gross = updatedItems.reduce((acc, it) => acc + (parseFloat(it.subtotal) || 0), 0);
    const conc = parseFloat(student.concession) || 0;
    const net = Math.max(0, gross - conc);
    const paid = parseFloat(student.paid_amount) || 0;
    const due = Math.max(0, net - paid);
    let status = 'UNPAID';
    if (due === 0 && net > 0) status = 'PAID';
    else if (paid > 0 && due > 0) status = 'PARTIAL';

    queryClient.setQueryData(
      [
        'students-roster',
        appliedFilters.schoolId,
        appliedFilters.classId,
        appliedFilters.sectionId,
        appliedFilters.paymentStatus
      ],
      (old) => {
        if (!old || !old.students) return old;
        const updatedStudents = old.students.map((s) => {
          if (s.id === student.id) {
            return {
              ...s,
              items_checklist: updatedItems,
              purchased_items_count: updatedItems.filter((i) => i.purchased).length,
              total_payment: gross,
              net_payable: net,
              due_amount: due,
              payment_status: status
            };
          }
          return s;
        });
        return { ...old, students: updatedStudents };
      }
    );

    // Debounced Auto-Save for toggle all
    setSavingStatus((prev) => ({ ...prev, [student.id]: 'saving' }));

    if (saveTimeoutsRef.current[student.id]) {
      clearTimeout(saveTimeoutsRef.current[student.id]);
    }

    saveTimeoutsRef.current[student.id] = setTimeout(async () => {
      try {
        await studentsAPI.updateChecklist(student.id, { checked_items: updatedItems });
        queryClient.invalidateQueries({ queryKey: ['items'] });
        queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
        queryClient.invalidateQueries({ queryKey: ['stock-logs'] });
        queryClient.invalidateQueries({ queryKey: ['school-stock'] });
        queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
        setSavingStatus((prev) => ({ ...prev, [student.id]: 'saved' }));
        setTimeout(() => {
          setSavingStatus((prev) => {
            const next = { ...prev };
            delete next[student.id];
            return next;
          });
        }, 2000);
      } catch (err) {
        setErrorMsg(err.message || 'Failed to update all items');
        queryClient.invalidateQueries({ queryKey: ['students-roster'] });
        setSavingStatus((prev) => {
          const next = { ...prev };
          delete next[student.id];
          return next;
        });
      }
    }, 600);
  };

  // TanStack Mutation for Registering Student
  const registerStudentMutation = useMutation({
    mutationFn: async (payload) => {
      return await studentsAPI.register(payload);
    },
    onSuccess: (res) => {
      setSuccessMsg(res?.message || 'Student registered successfully');
      setHasSearched(true);
      setIsRegisterOpen(false);
      setRegisterForm({
        student_id: '',
        student_name: '',
        father_name: '',
        email: '',
        auto_check_all: false,
        bundle_id: ''
      });
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      queryClient.invalidateQueries({ queryKey: ['stock-logs'] });
      queryClient.invalidateQueries({ queryKey: ['school-stock'] });
      queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to register student');
    }
  });

  // TanStack Mutation for Updating Student Profile
  const updateStudentMutation = useMutation({
    mutationFn: async ({ id, payload }) => {
      return await studentsAPI.update(id, payload);
    },
    onSuccess: (res) => {
      setSuccessMsg(res?.message || 'Student updated successfully');
      setEditingStudent(null);
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      queryClient.invalidateQueries({ queryKey: ['stock-logs'] });
      queryClient.invalidateQueries({ queryKey: ['school-stock'] });
      queryClient.invalidateQueries({ queryKey: ['school-dispatch-logs'] });
      queryClient.invalidateQueries({ queryKey: ['book-bundles'] });
    },
    onError: (err) => {
      setErrorMsg(err.message || 'Failed to update student');
    }
  });

  // TanStack Mutation for Excel Upload
  const uploadRosterMutation = useMutation({
    mutationFn: async ({ schoolId: targetSchoolId, file }) => {
      const formData = new FormData();
      formData.append('school_id', targetSchoolId);
      formData.append('file', file);
      return await studentsAPI.uploadExcel(formData);
    },
    onSuccess: (res) => {
      const msg = res?.message || 'Students roster uploaded successfully!';
      setSuccessMsg(msg);
      setUploadStatus({ type: 'success', message: msg });
      const targetSchool = res?.data?.school_id || Number(uploadSchoolId) || Number(schoolId);
      if (targetSchool) {
        setSchoolId(Number(targetSchool));
        setAppliedFilters((prev) => ({ ...prev, schoolId: Number(targetSchool) }));
      }
      setHasSearched(true);
      setUploadFile(null);
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['students-school-list'] });
      queryClient.invalidateQueries({ queryKey: ['schools'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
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
    const targetId = schools.some((s) => s.id === Number(uploadSchoolId))
      ? Number(uploadSchoolId)
      : (schools.some((s) => s.id === Number(schoolId)) ? Number(schoolId) : schools[0]?.id);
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

  const students = rosterData?.students || [];
  const finSummary = rosterData?.section_financial_summary;
  const curriculumInfo = rosterData?.class_curriculum;

  // Calculate aggregated financial summary considering any live row edits
  const displaySummary = useMemo(() => {
    if (!students || students.length === 0) return finSummary;
    let totalPayment = 0;
    let totalConcession = 0;
    let totalPaid = 0;
    let totalDue = 0;

    students.forEach((s) => {
      const edit = rowEdits[s.id];
      const conc = edit !== undefined ? Math.max(0, parseFloat(edit.concession) || 0) : (parseFloat(s.concession) || 0);
      const paid = edit !== undefined ? Math.max(0, parseFloat(edit.paid_amount) || 0) : (parseFloat(s.paid_amount) || 0);
      const gross = parseFloat(s.total_payment) || 0;
      const net = Math.max(0, gross - conc);
      const due = Math.max(0, net - paid);

      totalPayment += gross;
      totalConcession += conc;
      totalPaid += paid;
      totalDue += due;
    });

    return {
      total_students_in_roster: students.length,
      grand_total_payment: totalPayment,
      grand_concession_given: totalConcession,
      grand_paid_collected: totalPaid,
      grand_due_balance: totalDue
    };
  }, [students, finSummary, rowEdits]);

  // Handle inline typing of Concession, Paid Amount, Payment Mode, Concession Reason or Remarks
  const handleRowFinanceChange = (student, field, value) => {
    setRowEdits((prev) => {
      const existing = prev[student.id] || {
        concession: student.concession ?? 0,
        paid_amount: student.paid_amount ?? 0,
        payment_mode: student.payment_mode || 'CASH',
        transaction_no: student.transaction_no || '',
        concession_reason: student.concession_reason || '',
        remarks: student.remarks || ''
      };
      const nextEdit = {
        ...existing,
        [field]: value,
        isDirty: true
      };

      // If concession changes while Paid already has a value > 0, adjust Paid automatically
      if (field === 'concession') {
        const prevConc = Math.max(0, parseFloat(existing.concession) || 0);
        const newConc = Math.max(0, parseFloat(value) || 0);
        const prevPaid = Math.max(0, parseFloat(existing.paid_amount) || 0);
        if (prevPaid > 0) {
          const grossTotal = parseFloat(student.total_payment) || 0;
          const newNet = Math.max(0, Math.round((grossTotal - newConc) * 100) / 100);
          const adjustedPaid = Math.max(0, Math.min(newNet, Math.round((prevPaid - (newConc - prevConc)) * 100) / 100));
          nextEdit.paid_amount = adjustedPaid;
        }
      }

      return {
        ...prev,
        [student.id]: nextEdit
      };
    });
  };

  // Save inline financial edits & remarks for a student row
  const handleSaveStudentFinance = async (student) => {
    const edit = rowEdits[student.id];
    if (!edit) return;
    setSavingRows((prev) => ({ ...prev, [student.id]: true }));
    setErrorMsg(null);
    setSuccessMsg(null);

    const concVal = Math.max(0, parseFloat(edit.concession) || 0);
    const paidVal = Math.max(0, parseFloat(edit.paid_amount) || 0);
    const modeVal = (edit.payment_mode || student.payment_mode || 'CASH').toUpperCase();
    const txnVal = edit.transaction_no !== undefined ? edit.transaction_no : (student.transaction_no || '');
    const concReason = edit.concession_reason !== undefined ? edit.concession_reason : (student.concession_reason || '');
    const remarksVal = edit.remarks !== undefined ? edit.remarks : (student.remarks || '');

    try {
      await studentsAPI.updateChecklist(student.id, {
        concession: concVal,
        paid_amount: paidVal,
        payment_mode: modeVal,
        transaction_no: txnVal,
        concession_reason: concReason,
        remarks: remarksVal
      });
      setRowEdits((prev) => {
        const next = { ...prev };
        delete next[student.id];
        return next;
      });
      setSuccessMsg(`Financials & remarks saved for ${student.student_name}!`);
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save financial updates');
    } finally {
      setSavingRows((prev) => {
        const next = { ...prev };
        delete next[student.id];
        return next;
      });
    }
  };

  // One-click Pay Full Amount & Save for a student row
  const handlePayFullAmount = async (student, netAmount, concessionAmount, modeOverride) => {
    setSavingRows((prev) => ({ ...prev, [student.id]: true }));
    setErrorMsg(null);
    setSuccessMsg(null);
    const chosenMode = (modeOverride || rowEdits[student.id]?.payment_mode || student.payment_mode || 'CASH').toUpperCase();
    const chosenTxn = rowEdits[student.id]?.transaction_no !== undefined ? rowEdits[student.id].transaction_no : (student.transaction_no || '');
    try {
      await studentsAPI.updateChecklist(student.id, {
        concession: Math.max(0, parseFloat(concessionAmount) || 0),
        paid_amount: Math.max(0, parseFloat(netAmount) || 0),
        payment_mode: chosenMode,
        transaction_no: chosenTxn
      });
      setRowEdits((prev) => {
        const next = { ...prev };
        delete next[student.id];
        return next;
      });
      setSuccessMsg(`Full payment (₹${netAmount}) marked PAID for ${student.student_name}!`);
      queryClient.invalidateQueries({ queryKey: ['students-roster'] });
      queryClient.invalidateQueries({ queryKey: ['school-books-report'] });
      queryClient.invalidateQueries({ queryKey: ['bundle-students-report'] });
    } catch (err) {
      setErrorMsg(err.message || 'Failed to mark full payment');
    } finally {
      setSavingRows((prev) => {
        const next = { ...prev };
        delete next[student.id];
        return next;
      });
    }
  };

  // Real-time search filter for students inside the table card
  const filteredStudents = students.filter((s) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    const id = (s.student_id || '').toLowerCase();
    const name = (s.student_name || '').toLowerCase();
    const father = (s.father_name || '').toLowerCase();
    return id.includes(q) || name.includes(q) || father.includes(q);
  });

  // Open Details Modal
  const openDetailsModal = (student) => {
    setSelectedStudent(student);
    let items = student.items_checklist || [];
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (e) { items = []; }
    }
    setChecklistItems(JSON.parse(JSON.stringify(items)));
    setConcession(student.concession || 0);
    setConcessionReason(student.concession_reason || '');
    setPaidAmount(student.paid_amount || 0);
    setPaymentMode((student.payment_mode || 'CASH').toUpperCase());
    setTransactionNo(student.transaction_no || '');
    setExtraItemId('');
    setExtraItemQty('1');
  };

  // Open Bill Modal merging any unsaved inline row financial edits
  const openBillForRow = (student) => {
    const edit = rowEdits[student.id];
    if (!edit) {
      setBillStudent(student);
      return;
    }
    setBillStudent({
      ...student,
      concession: edit.concession ?? student.concession,
      paid_amount: edit.paid_amount ?? student.paid_amount,
      payment_mode: edit.payment_mode ?? student.payment_mode,
      transaction_no: edit.transaction_no ?? student.transaction_no,
      concession_reason: edit.concession_reason ?? student.concession_reason,
      remarks: edit.remarks ?? student.remarks
    });
  };

  // Open Edit Student Modal with prefilled student profile fields
  const openEditStudentModal = (student) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setEditingStudent(student);
    setEditStudentForm({
      student_id: student.student_id || '',
      student_name: student.student_name || '',
      father_name: student.father_name || '',
      email: student.email || '',
      school_id: student.school_id ? String(student.school_id) : (schools[0]?.id ? String(schools[0].id) : ''),
      class_id: Number(student.class_id) || 1,
      section_id: Number(student.section_id) || 1,
      remarks: student.remarks || ''
    });
  };

  const handleSaveEditStudent = (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    updateStudentMutation.mutate({
      id: editingStudent.id,
      payload: {
        student_id: editStudentForm.student_id,
        student_name: editStudentForm.student_name,
        father_name: editStudentForm.father_name,
        email: editStudentForm.email,
        school_id: parseInt(editStudentForm.school_id) || editingStudent.school_id,
        class_id: parseInt(editStudentForm.class_id) || editingStudent.class_id,
        section_id: parseInt(editStudentForm.section_id) || 1,
        remarks: editStudentForm.remarks
      }
    });
  };

  // Modal set 3-state item status (ISSUED, PENDING, DECLINED)
  const setItemDeliveryStatus = (index, nextStatus) => {
    const updated = [...checklistItems];
    const item = { ...updated[index] };
    const price = parseFloat(item.price) || 0;
    const qty = Math.max(1, parseInt(item.qty) || 1);
    const taxRate = (item.is_taxable || parseFloat(item.tax_rate) > 0) ? (parseFloat(item.tax_rate) || 0) : 0;
    const lineTotal = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;

    const isIssued = nextStatus === 'ISSUED';
    const isDeclined = nextStatus === 'DECLINED';

    item.item_status = nextStatus;
    item.purchased = isIssued;
    item.status = isIssued ? 'YES' : (isDeclined ? 'DECLINED' : 'NO');
    item.reason = isIssued ? 'Issued' : (isDeclined ? 'Declined by Student' : 'Pending Delivery');
    item.subtotal = isDeclined ? 0 : lineTotal;

    updated[index] = item;
    setChecklistItems(updated);
  };

  // Modal toggle item (between ISSUED and PENDING)
  const toggleItem = (index) => {
    const item = checklistItems[index];
    const currentStatus = (item.item_status || (item.purchased ? 'ISSUED' : 'PENDING')).toUpperCase();
    setItemDeliveryStatus(index, currentStatus === 'ISSUED' ? 'PENDING' : 'ISSUED');
  };

  // Modal mark out of stock (keeps item pending delivery, payable upfront)
  const markOutOfStock = (index) => {
    const updated = [...checklistItems];
    const item = { ...updated[index] };
    const price = parseFloat(item.price) || 0;
    const qty = Math.max(1, parseInt(item.qty) || 1);
    const taxRate = (item.is_taxable || parseFloat(item.tax_rate) > 0) ? (parseFloat(item.tax_rate) || 0) : 0;
    const lineTotal = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;

    item.purchased = false;
    item.item_status = 'PENDING';
    item.status = 'OUT_OF_STOCK';
    item.reason = 'Out of stock in library';
    item.subtotal = lineTotal;
    updated[index] = item;
    setChecklistItems(updated);
  };

  // Modal change item quantity (e.g. student takes 5 copies instead of bundle default)
  const setItemQty = (index, nextQtyRaw) => {
    const qty = Math.max(1, parseInt(nextQtyRaw) || 1);
    const updated = [...checklistItems];
    const item = { ...updated[index] };
    const price = parseFloat(item.price) || 0;
    const taxRate = (item.is_taxable || parseFloat(item.tax_rate) > 0) ? (parseFloat(item.tax_rate) || 0) : 0;
    const lineTotal = Math.round(price * qty * (1 + taxRate / 100) * 100) / 100;
    const itemStatus = (item.item_status || (item.purchased ? 'ISSUED' : 'PENDING')).toUpperCase();
    const hasBundle = Boolean(selectedStudent?.bundle_id || item.bundle_id);
    const isPayable = itemStatus === 'ISSUED' || (itemStatus === 'PENDING' && hasBundle);

    item.qty = qty;
    item.subtotal = isPayable ? lineTotal : 0;
    updated[index] = item;
    setChecklistItems(updated);
  };

  // Add extra copy or item from warehouse inventory into this student's set
  const handleAddExtraItemToSet = () => {
    const picked = extraInventoryItems.find((it) => String(it.id) === String(extraItemId));
    if (!picked) return;
    const addQty = Math.max(1, parseInt(extraItemQty) || 1);
    const code = (picked.item_code || '').toString().trim().toUpperCase();
    const existingIdx = checklistItems.findIndex((it) => (it.code || it.item_code || '').toUpperCase() === code);

    if (existingIdx >= 0) {
      const existing = checklistItems[existingIdx];
      setItemQty(existingIdx, (parseInt(existing.qty) || 1) + addQty);
    } else {
      const price = parseFloat(picked.price) || 0;
      const taxRate = (picked.is_taxable || parseFloat(picked.tax_rate) > 0) ? (parseFloat(picked.tax_rate) || 0) : 0;
      const lineTotal = Math.round(price * addQty * (1 + taxRate / 100) * 100) / 100;
      setChecklistItems((prev) => [
        ...prev,
        {
          item_id: picked.id,
          code,
          name: picked.name,
          item_type: picked.item_type || 'COPY',
          subject: picked.subject || '-',
          source_type: 'OTHER',
          price,
          is_taxable: Boolean(picked.is_taxable || taxRate > 0),
          tax_rate: taxRate,
          qty: addQty,
          purchased: true,
          item_status: 'ISSUED',
          status: 'YES',
          reason: 'Added Extra',
          subtotal: lineTotal
        }
      ]);
    }
    setExtraItemId('');
    setExtraItemQty('1');
  };

  // Calculate real-time numbers in Details modal
  const calcGross = Math.round(checklistItems.reduce((acc, it) => acc + (parseFloat(it.subtotal) || 0), 0) * 100) / 100;
  const parsedConcession = Math.max(0, parseFloat(concession) || 0);
  const calcNet = Math.max(0, calcGross - parsedConcession);
  const parsedPaid = Math.max(0, parseFloat(paidAmount) || 0);
  const calcDue = Math.max(0, calcNet - parsedPaid);

  let dynamicPaymentStatus = 'UNPAID';
  if (calcDue === 0 && calcNet > 0) dynamicPaymentStatus = 'PAID';
  else if (parsedPaid > 0 && calcDue > 0) dynamicPaymentStatus = 'PARTIAL';

  // Save Modal Checklist & Concession
  const handleSaveChecklist = () => {
    if (!selectedStudent) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    updateChecklistMutation.mutate({
      id: selectedStudent.id,
      payload: {
        checked_items: checklistItems,
        concession: parsedConcession,
        concession_reason: concessionReason,
        paid_amount: parsedPaid,
        payment_mode: paymentMode,
        transaction_no: transactionNo
      }
    });
  };

  // Register Student submit
  const handleRegister = (e) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    registerStudentMutation.mutate({
      school_id: parseInt(registerForm.school_id) || schoolId,
      class_id: parseInt(registerForm.class_id) || classId,
      section_id: parseInt(registerForm.section_id) || sectionId,
      student_id: registerForm.student_id,
      student_name: registerForm.student_name,
      father_name: registerForm.father_name,
      email: registerForm.email,
      auto_check_all: false,
      bundle_id: null
    });
  };

  return (
    <div className={embedded ? 'space-y-4' : 'w-full space-y-5'}>
      {/* Header */}
      {!embedded && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-blue-600" />
            <span>Manage Students & Book Checklist</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Multi-school roster filter with auto-detected curriculum, inline book checkboxes, and real-time fee calculation.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => (activeTab === 'school-list' ? refetchSchoolList() : refetchRoster())}
            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 transition"
            title="Refresh Student Data"
          >
            <RefreshCw className={`w-4 h-4 ${(loading || schoolListLoading) ? 'animate-spin' : ''}`} />
          </button>

          {/* Download Student Roster Excel Template */}
          <a
            href={studentsAPI.downloadTemplate()}
            download="student_add_template.xlsx"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-semibold shadow-sm transition"
            title="Download Student Add Template"
          >
            <Download className="w-3.5 h-3.5 text-slate-500" />
            <span>Student Add Template</span>
          </a>

          {/* Upload Excel Button */}
          <div className="relative inline-flex items-center">
            <button
              onClick={() => {
                setUploadStatus(null);
                setUploadFile(null);
                const activeId = schools.some((s) => s.id === Number(schoolId))
                  ? String(schoolId)
                  : (schools[0]?.id ? String(schools[0].id) : '');
                setUploadSchoolId(activeId);
                setIsUploadOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-blue-300 text-blue-800 bg-blue-50 hover:bg-blue-100 text-xs font-semibold shadow-sm transition"
            >
              <Upload className="w-3.5 h-3.5 text-blue-600" />
              <span>Upload Roster</span>
            </button>
          </div>

          <button
            onClick={() => {
              const targetSid = String((schoolId && schoolId !== 'ALL') ? schoolId : (schools[0]?.id || 1));
              const targetCls = classId || classesList[0]?.id || 1;
              const schObj = schools.find((s) => String(s.id) === targetSid);
              setRegisterForm({
                school_id: targetSid,
                class_id: targetCls,
                section_id: sectionId || 1,
                student_id: generateStudentId(schObj?.code, targetCls),
                student_name: '',
                father_name: '',
                email: '',
                auto_check_all: false,
                bundle_id: ''
              });
              setIsRegisterOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Register Student</span>
          </button>
        </div>
      </div>
      )}

      {/* View Switcher Tabs: Class Checklist vs School-Wise Student List */}
      {!embedded && (
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('checklist')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition ${
              activeTab === 'checklist'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Class Checklist &amp; Fee Entry</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('school-list')}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold border-b-2 transition ${
              activeTab === 'school-list'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <List className="w-4 h-4" />
            <span>School-Wise Student List</span>
          </button>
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
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs flex items-start justify-between gap-2 shadow-xs">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
            <span className="font-semibold whitespace-pre-line">{errorMsg}</span>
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
              <p className="mt-0.5 text-slate-800 font-medium">Go to Manage Schools and register your first affiliated school.</p>
            </div>
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200/60 opacity-80 shadow-2xs">
              <span className="font-extrabold text-slate-500 block text-[11px] uppercase tracking-wide">Step 2</span>
              <p className="mt-0.5 text-slate-800 font-medium">Upload the Student Roster Excel file or enroll students manually.</p>
            </div>
            <div className="bg-white/80 p-2.5 rounded-lg border border-amber-200/60 opacity-80 shadow-2xs">
              <span className="font-extrabold text-slate-500 block text-[11px] uppercase tracking-wide">Step 3</span>
              <p className="mt-0.5 text-slate-800 font-medium">Click Search to display students, manage the book checklist & collect fees.</p>
            </div>
          </div>
        </div>
      )}

      {/* School-Wise Student List View vs Class Checklist View */}
      {activeTab === 'school-list' ? (() => {
        const listSummary = schoolListData?.summary || {
          total_students: 0,
          total_books_received: 0,
          total_net_payable: 0,
          total_paid: 0,
          total_due: 0
        };
        const schoolStudents = schoolListData?.students || [];

        return (
          <div className="space-y-5">
            {/* Filters */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full md:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={listSearch}
                  onChange={(e) => setListSearch(e.target.value)}
                  placeholder="Search student, ID, father, school..."
                  className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {!(embedded && initialSchoolId) && (
                  <SearchableSelect
                    value={listSchoolId}
                    onChange={(val) => setListSchoolId(val)}
                    searchPlaceholder="Search school..."
                    className="min-w-[180px]"
                    options={[
                      ...(!(loggedUser && loggedUser.role !== 'admin' && loggedUser.assigned_school_id)
                        ? [{ value: 'ALL', label: 'All Schools' }]
                        : []),
                      ...schools.map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))
                    ]}
                  />
                )}

                <SearchableSelect
                  value={String(listClassId)}
                  onChange={(val) => setListClassId(val)}
                  className="w-40"
                  placeholder="All Classes"
                  searchPlaceholder="Search class..."
                  options={[
                    { value: '', label: 'All Classes' },
                    ...availableClassesList.map((c) => ({ value: String(c.class_number || c.id), label: c.name }))
                  ]}
                />

                <SearchableSelect
                  value={String(listSectionId)}
                  onChange={(val) => setListSectionId(val)}
                  className="w-36"
                  placeholder="All Sections"
                  searchPlaceholder="Search section..."
                  options={[
                    { value: '', label: 'All Sections' },
                    { value: '1', label: 'Sec A' },
                    { value: '2', label: 'Sec B' },
                    { value: '3', label: 'Sec C' },
                    { value: '4', label: 'Sec D' }
                  ]}
                />

                <SearchableSelect
                  value={listPaymentStatus}
                  onChange={(val) => setListPaymentStatus(val)}
                  className="w-44"
                  placeholder="All Payment Statuses"
                  searchPlaceholder="Search status..."
                  options={[
                    { value: '', label: 'All Payment Statuses' },
                    { value: 'PAID', label: 'PAID' },
                    { value: 'PARTIAL', label: 'PARTIAL' },
                    { value: 'UNPAID', label: 'UNPAID' }
                  ]}
                />
              </div>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm">
                <div className="text-[11px] font-bold uppercase text-slate-500">Total Students</div>
                <div className="text-2xl font-extrabold text-slate-900 mt-1">{listSummary.total_students}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-indigo-200/80 shadow-sm">
                <div className="text-[11px] font-bold uppercase text-indigo-700">Books Received (Total)</div>
                <div className="text-2xl font-extrabold text-indigo-700 mt-1">{listSummary.total_books_received}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-emerald-200/80 shadow-sm">
                <div className="text-[11px] font-bold uppercase text-emerald-700">Total Paid</div>
                <div className="text-2xl font-extrabold text-emerald-700 mt-1">₹{(listSummary.total_paid || 0).toLocaleString()}</div>
              </div>
              <div className="p-4 rounded-xl bg-white border border-red-200/80 shadow-sm">
                <div className="text-[11px] font-bold uppercase text-red-700">Total Due</div>
                <div className="text-2xl font-extrabold text-red-600 mt-1">₹{(listSummary.total_due || 0).toLocaleString()}</div>
              </div>
            </div>

            {/* School-Wise Students Table */}
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <School className="w-4 h-4 text-indigo-600" />
                  <span>School-Wise Students &amp; Received Books Directory</span>
                </h3>
                <span className="text-xs text-slate-400">{schoolStudents.length} students</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Student ID &amp; Name</th>
                      <th className="py-3 px-4">School</th>
                      <th className="py-3 px-3">Class &amp; Sec</th>
                      <th className="py-3 px-4">Books Received</th>
                      <th className="py-3 px-3 text-right">Net / Paid / Due</th>
                      <th className="py-3 px-3 text-center">Status</th>
                      <th className="py-3 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {schoolStudents.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="py-10 text-center text-slate-400">
                          {schoolListLoading ? 'Loading school-wise students...' : 'No students found matching selected filters.'}
                        </td>
                      </tr>
                    ) : (
                      schoolStudents.map((st) => (
                        <tr key={st.id} className="hover:bg-slate-50/80 transition">
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900">{st.student_name}</div>
                            <div className="text-[11px] text-slate-500">
                              <span className="font-mono font-bold text-blue-600">{st.student_id}</span>
                              {st.father_name ? ` • S/o ${st.father_name}` : ''}
                            </div>
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-800">{st.school_name}</td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px] font-bold">
                              {st.class_grade} &bull; Sec {st.section}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold border ${
                                st.purchased_qty_total > 0
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-slate-100 text-slate-500 border-slate-200'
                              }`}>
                                {st.purchased_items_count} / {st.total_items_count} ({st.purchased_qty_total} qty)
                              </span>
                            </div>
                            {st.purchased_books && st.purchased_books.length > 0 && (
                              <div className="flex flex-wrap gap-1 mt-1 max-w-xs">
                                {st.purchased_books.slice(0, 3).map((bk, idx) => (
                                  <span key={idx} className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[10px] font-medium truncate max-w-[130px]" title={bk.name}>
                                    {bk.name}{bk.qty > 1 ? ` x${bk.qty}` : ''}
                                  </span>
                                ))}
                                {st.purchased_books.length > 3 && (
                                  <span className="text-[10px] font-bold text-slate-500">
                                    +{st.purchased_books.length - 3} more
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-right whitespace-nowrap font-mono">
                            <div className="text-slate-900 font-bold">Net: ₹{st.net_payable}</div>
                            <div className="text-[10px] text-emerald-700 font-semibold">Paid: ₹{st.paid_amount}</div>
                            {st.due_amount > 0 && (
                              <div className="text-[10px] text-red-600 font-bold">Due: ₹{st.due_amount}</div>
                            )}
                          </td>
                          <td className="py-3 px-3 text-center">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                              st.payment_status === 'PAID'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : st.payment_status === 'PARTIAL'
                                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                                : 'bg-red-50 text-red-700 border border-red-200'
                            }`}>
                              {st.payment_status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditStudentModal(st)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white text-slate-600 hover:text-blue-600 hover:bg-blue-50 transition"
                                title="Edit Student Profile (Name, ID, Father, Class, Section)"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setBillStudent(st)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 font-semibold text-[11px]"
                                title="View or Print Student Bill"
                              >
                                <Receipt className="w-3.5 h-3.5" />
                                <span>Bill</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openDetailsModal(st)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-[11px]"
                                title="View or Edit Student Books & Payment"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>Books / Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(st)}
                                disabled={deleteStudentMutation.isPending}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition disabled:opacity-50"
                                title="Delete Student"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      })() : (
        <>
          {/* Filter Bar with School, Class, Section, Payment Status & Curriculum Auto-Detection */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-4">
        {/* Row 1: Dropdown Filters & Search Button */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-12 gap-3 items-end">
          {/* School Selector (hidden when already opened inside a specific school) */}
          {!(embedded && initialSchoolId) && (
            <div className="sm:col-span-2 md:col-span-2 lg:col-span-4">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                Select School
              </label>
              <SearchableSelect
                value={String(schoolId)}
                onChange={(val) => setSchoolId(parseInt(val))}
                searchPlaceholder="Search school..."
                options={schools.map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))}
              />
            </div>
          )}

          {/* Class Selector */}
          <div className={embedded && initialSchoolId ? 'sm:col-span-1 md:col-span-1 lg:col-span-4' : 'sm:col-span-1 md:col-span-1 lg:col-span-3'}>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Class Grade
            </label>
            <SearchableSelect
              value={String(classId)}
              onChange={(val) => setClassId(parseInt(val))}
              searchPlaceholder="Search class..."
              options={
                availableClassesList.length === 0
                  ? [{ value: '1', label: 'Class 1' }]
                  : availableClassesList.map((c) => ({
                      value: String(c.class_number || c.id),
                      label: c.name
                    }))
              }
            />
          </div>

          {/* Section Selector */}
          <div className={embedded && initialSchoolId ? 'sm:col-span-1 md:col-span-1 lg:col-span-3' : 'sm:col-span-1 md:col-span-1 lg:col-span-2'}>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Section
            </label>
            <SearchableSelect
              value={String(sectionId)}
              onChange={(val) => setSectionId(val)}
              placeholder="All Sections"
              searchPlaceholder="Search section..."
              options={[
                { value: '', label: 'All Sections' },
                { value: '1', label: 'Sec A' },
                { value: '2', label: 'Sec B' },
                { value: '3', label: 'Sec C' },
                { value: '4', label: 'Sec D' }
              ]}
            />
          </div>

          {/* Payment Status Filter */}
          <div className={embedded && initialSchoolId ? 'sm:col-span-1 md:col-span-1 lg:col-span-3' : 'sm:col-span-1 md:col-span-1 lg:col-span-2'}>
            <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
              Payment Status
            </label>
            <SearchableSelect
              value={paymentStatusFilter}
              onChange={(val) => setPaymentStatusFilter(val)}
              placeholder="All Statuses"
              searchPlaceholder="Search status..."
              options={[
                { value: '', label: 'All Statuses' },
                { value: 'PAID', label: 'PAID' },
                { value: 'PARTIAL', label: 'PARTIAL' },
                { value: 'UNPAID', label: 'UNPAID' }
              ]}
            />
          </div>

          {/* Search & Quick Add Student Action Buttons */}
          <div className={embedded && initialSchoolId ? 'sm:col-span-2 md:col-span-2 lg:col-span-2 flex items-end gap-2' : 'sm:col-span-1 md:col-span-1 lg:col-span-1 flex items-end'}>
            <button
              type="button"
              onClick={handleApplyFilter}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 active:scale-95 text-white text-xs font-medium rounded-md shadow-xs transition"
              title="Apply filters & load roster"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>
            {embedded && initialSchoolId && (
              <button
                type="button"
                onClick={() => {
                  const targetCls = classId || classesList[0]?.id || 1;
                  const schObj = schools.find((s) => String(s.id) === String(initialSchoolId));
                  setRegisterForm({
                    school_id: String(initialSchoolId),
                    class_id: targetCls,
                    section_id: sectionId || 1,
                    student_id: generateStudentId(schObj?.code, targetCls),
                    student_name: '',
                    father_name: '',
                    email: '',
                    auto_check_all: false,
                    bundle_id: ''
                  });
                  setIsRegisterOpen(true);
                }}
                className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold shadow-xs transition shrink-0"
                title="Add / Register New Student"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Student</span>
              </button>
            )}
          </div>
        </div>

        {/* Auto-detected Board & Curriculum Pill (shown in standalone mode) */}
        {!(embedded && initialSchoolId) && currentSchool && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-gradient-to-r from-blue-50/90 via-indigo-50/80 to-purple-50/70 border border-blue-200/80 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-extrabold text-blue-900 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-blue-600" />
                <span>{currentSchool.name}</span>
                <span className="font-mono text-[11px] text-slate-500 font-normal">({currentSchool.code})</span>
              </span>

              <span className="text-slate-300 hidden sm:inline">&bull;</span>

              <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                Affiliated Board:
                <span className="px-2 py-0.5 rounded-full font-bold bg-white text-blue-700 border border-blue-200 text-[11px]">
                  {currentSchool.board_type || 'CBSE'}
                </span>
              </span>

              <span className="text-slate-300 hidden sm:inline">&bull;</span>

              <span className="inline-flex items-center gap-1 text-slate-700 font-medium">
                Auto-detected Curriculum:
                <span className="px-2 py-0.5 rounded-full font-extrabold bg-indigo-600 text-white shadow-xs text-[11px] uppercase tracking-wide">
                  {currentSchool.curriculum || 'NCERT'}
                </span>
              </span>
            </div>

            {curriculumInfo && (
              <div className="text-right text-[11px] font-semibold text-slate-600">
                <span>Standard Kit: </span>
                <span className="font-bold text-slate-900">₹{curriculumInfo.full_package_cost_per_student}</span>
                <span className="text-slate-400"> ({curriculumInfo.total_package_items_count} items)</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Roster & Financial Section: Revealed ONLY after clicking Search */}
      {!hasSearched ? (
        <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-12 text-center shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4 shadow-xs">
            <Search className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900">Search to View Student Roster</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-6">
            Select School, Class Grade & Section above, then click &ldquo;Search&rdquo; to load and display the students roster and book checklist.
          </p>
          <button
            type="button"
            onClick={handleApplyFilter}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold rounded-xl shadow-md shadow-blue-500/20 transition"
          >
            <Search className="w-4 h-4" />
            <span>Search Roster</span>
          </button>
        </div>
      ) : (
        <>
          {/* Financial Section Summary */}
          {displaySummary && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          <div className="p-3 rounded-lg bg-white border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-slate-500">Roster Students</div>
            <div className="text-xl font-bold text-slate-900 mt-1">{displaySummary.total_students_in_roster}</div>
          </div>
          <div className="p-3 rounded-lg bg-white border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-slate-500">Gross Kit Total</div>
            <div className="text-xl font-bold text-slate-900 mt-1">₹{displaySummary.grand_total_payment}</div>
          </div>
          <div className="p-3 rounded-lg bg-white border border-slate-200">
            <div className="text-[10px] uppercase font-bold text-amber-600">Total Concession</div>
            <div className="text-xl font-bold text-amber-600 mt-1">₹{displaySummary.grand_concession_given}</div>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
            <div className="text-[10px] uppercase font-bold text-emerald-700">Collected</div>
            <div className="text-xl font-bold text-emerald-700 mt-1">₹{displaySummary.grand_paid_collected}</div>
          </div>
          <div className="p-3 rounded-lg bg-red-50 border border-red-200">
            <div className="text-[10px] uppercase font-bold text-red-700">Due Balance</div>
            <div className="text-xl font-bold text-red-700 mt-1">₹{displaySummary.grand_due_balance}</div>
          </div>
        </div>
      )}

      {/* Student Roster Table with Sub-line Checklist & Real-time Calculation */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <span>Class {appliedFilters.classId} &bull; {appliedFilters.sectionId ? `Section ${appliedFilters.sectionId === 1 ? 'A' : appliedFilters.sectionId === 2 ? 'B' : appliedFilters.sectionId === 3 ? 'C' : 'D'}` : 'All Sections'} Roster</span>
            <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {currentSchool?.curriculum || 'NCERT'}
            </span>
          </h3>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Student Input inside this Table Card */}
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search student by name or ID..."
                className="w-full pl-8 pr-7 py-1.5 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500 bg-white"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1.5 text-slate-400 hover:text-slate-600 text-sm font-bold leading-none"
                  title="Clear search"
                >
                  &times;
                </button>
              )}
            </div>

            <span className="text-xs font-semibold text-slate-600 shrink-0 bg-slate-100 px-3 py-1.5 rounded-full border border-slate-200/60">
              {searchQuery.trim()
                ? `${filteredStudents.length} of ${students.length} students enrolled`
                : `${students.length} students enrolled`}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/90 text-slate-600 font-bold border-b border-slate-200 text-[11px] uppercase tracking-wider">
              <tr>
                <th className="py-2.5 px-2 whitespace-nowrap w-[240px]">Student Details</th>
                <th className="py-2.5 px-2 whitespace-nowrap min-w-[300px]">Books Checklist (Items Sub-line)</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap w-[195px]">Fees & Payment</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap w-[150px]">Bundle & Payment</th>
                <th className="py-2.5 px-2 text-center whitespace-nowrap w-[110px]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-10 text-center text-slate-400">
                    {searchQuery.trim()
                      ? `No students found matching "${searchQuery}".`
                      : 'No students found. Select school/class and click "Search" or click "Register Student".'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((student) => {
                  let items = student.items_checklist || [];
                  if (typeof items === 'string') {
                    try { items = JSON.parse(items); } catch (e) { items = []; }
                  }
                  const checkedCount = items.filter((i) => i.purchased).length;

                  // Financial calculations for the row
                  const currentEdit = rowEdits[student.id];
                  const rowConcession = currentEdit !== undefined && currentEdit.concession !== undefined ? currentEdit.concession : (student.concession ?? 0);
                  const rowPaid = currentEdit !== undefined && currentEdit.paid_amount !== undefined ? currentEdit.paid_amount : (student.paid_amount ?? 0);
                  const rowPaymentMode = currentEdit !== undefined && currentEdit.payment_mode !== undefined ? currentEdit.payment_mode : (student.payment_mode || 'CASH');
                  const rowTxnNo = currentEdit !== undefined && currentEdit.transaction_no !== undefined ? currentEdit.transaction_no : (student.transaction_no || '');
                  const rowConcReason = currentEdit !== undefined && currentEdit.concession_reason !== undefined ? currentEdit.concession_reason : (student.concession_reason || '');
                  const rowRemarks = currentEdit !== undefined && currentEdit.remarks !== undefined ? currentEdit.remarks : (student.remarks || '');
                  const isRowDirty = Boolean(currentEdit?.isDirty);

                  const grossTotal = parseFloat(student.total_payment) || 0;
                  const parsedConc = Math.max(0, parseFloat(rowConcession) || 0);
                  const rowNet = Math.max(0, grossTotal - parsedConc);
                  const parsedPaid = Math.max(0, parseFloat(rowPaid) || 0);
                  const rowDue = Math.max(0, rowNet - parsedPaid);

                  let rowStatus = 'UNPAID';
                  if (rowDue === 0 && rowNet > 0) rowStatus = 'PAID';
                  else if (parsedPaid > 0 && rowDue > 0) rowStatus = 'PARTIAL';

                  const hasConcession = parsedConc > 0;

                  // Whole card border & background highlight when edited/unsaved
                  const cardHighlightClass = isRowDirty
                    ? 'border-2 border-red-400 bg-red-50/30 shadow-xs'
                    : 'border border-slate-200/90 bg-slate-50/80 group-hover:bg-white shadow-2xs';

                  return (
                    <React.Fragment key={student.id}>
                    <tr className="hover:bg-slate-50/50 transition-colors align-top group border-t-2 border-slate-200/80">
                      {/* 1. Student Details Card: Disabled read-only boxes, filled height, h-[165px] */}
                      <td className="py-2 px-1.5 whitespace-nowrap align-top w-[260px]">
                        <div className={`w-full h-[165px] p-2.5 rounded-xl flex flex-col justify-between transition-all ${cardHighlightClass}`}>
                          {/* 1. Header: Student Name & Section Badge + Unsaved Indicator */}
                          <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-200/80 shrink-0">
                            <div className="flex items-center gap-1.5 truncate">
                              <span className="font-extrabold text-slate-900 text-xs truncate max-w-[140px]" title={student.student_name}>
                                {student.student_name}
                              </span>
                              {isRowDirty && (
                                <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold bg-red-100 text-red-700 border border-red-300 animate-pulse shrink-0">
                                  Unsaved
                                </span>
                              )}
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200 shrink-0">
                              Sec {student.section || 'A'}
                            </span>
                          </div>

                          {/* 4 Clean Disabled/Read-only Info Boxes filling the height evenly */}
                          <div className="space-y-1 flex-1 pt-1">
                            {/* Row 1: ID */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-slate-500 w-11 shrink-0 select-none">
                                ID:
                              </label>
                              <div className="flex-1 bg-slate-100/90 border border-slate-200/90 rounded-md px-2 py-0.5 text-right font-mono font-bold text-blue-700 text-xs select-none cursor-default truncate">
                                {student.student_id}
                              </div>
                            </div>

                            {/* Row 2: Class */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-slate-500 w-11 shrink-0 select-none">
                                Class:
                              </label>
                              <div className="flex-1 bg-slate-100/90 border border-slate-200/90 rounded-md px-2 py-0.5 text-right text-xs font-semibold text-slate-700 select-none cursor-default truncate">
                                {student.class_grade ? (student.class_grade.startsWith('Class') ? student.class_grade : `Class ${student.class_grade}`) : 'Class 1'}
                              </div>
                            </div>

                            {/* Row 3: Roll */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-slate-500 w-11 shrink-0 select-none">
                                Roll:
                              </label>
                              <div className="flex-1 bg-slate-100/90 border border-slate-200/90 rounded-md px-2 py-0.5 text-right text-xs font-semibold text-slate-700 select-none cursor-default truncate">
                                {student.roll_no ? `Roll #${student.roll_no}` : (student.student_id ? `#${student.student_id.slice(-3)}` : '-')}
                              </div>
                            </div>

                            {/* Row 4: Father */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-slate-500 w-11 shrink-0 select-none">
                                Father:
                              </label>
                              <div className="flex-1 bg-slate-100/90 border border-slate-200/90 rounded-md px-2 py-0.5 text-right text-xs font-semibold text-slate-800 select-none cursor-default truncate" title={student.father_name || '-'}>
                                {student.father_name || '-'}
                              </div>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 2. Interactive Sub-line Books Checklist: Full width, scrollable items, exact h-[165px] */}
                      <td className="py-2 px-1.5 align-top">
                        {items.length === 0 ? (
                          <div className={`w-full h-[165px] p-3 text-center text-[11px] text-slate-400 italic rounded-xl border flex items-center justify-center ${cardHighlightClass}`}>
                            No books mapped for this class
                          </div>
                        ) : (
                          <div className={`w-full h-[165px] rounded-xl p-2.5 flex flex-col transition-all ${cardHighlightClass}`}>
                            {/* Header with Quick All / None Selection and Live Auto-Save Indicator */}
                            <div className="flex items-center justify-between text-[10px] font-bold pb-1.5 mb-1 border-b border-slate-200 shrink-0">
                              <div className="flex items-center gap-2">
                                <span className="text-slate-600">
                                  Selected: <span className="text-blue-700 font-extrabold">{checkedCount}</span> / {items.length}
                                </span>
                                {savingStatus[student.id] === 'saving' && (
                                  <span className="text-[10px] text-blue-600 font-bold animate-pulse flex items-center gap-0.5">
                                    💾 Saving...
                                  </span>
                                )}
                                {savingStatus[student.id] === 'saved' && (
                                  <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-0.5">
                                    ✔ Saved
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleInlineToggleAll(student, true)}
                                  className="text-blue-600 hover:text-blue-800 hover:underline font-bold"
                                >
                                  Select All
                                </button>
                                <span className="text-slate-300">•</span>
                                <button
                                  type="button"
                                  onClick={() => handleInlineToggleAll(student, false)}
                                  className="text-slate-500 hover:text-slate-700 hover:underline font-medium"
                                >
                                  Clear
                                </button>
                              </div>
                            </div>

                            {/* Scrollable sub-lines occupying the rest of the 165px height */}
                            <div className="flex-1 overflow-y-auto space-y-1 pr-1.5 divide-y divide-slate-100">
                              {items.map((it, idx) => {
                                const isOut = it.status === 'OUT_OF_STOCK';
                                const isDeclined = (it.item_status || it.status || '').toUpperCase() === 'DECLINED';
                                return (
                                  <div
                                    key={idx}
                                    className={`flex items-center gap-1.5 pt-1 pb-0.5 px-1.5 rounded transition select-none ${
                                      isDeclined
                                        ? 'bg-slate-100/80 text-slate-400'
                                        : it.purchased
                                        ? 'bg-blue-50/70 text-slate-900 font-medium'
                                        : isOut
                                        ? 'opacity-40 text-slate-400 line-through'
                                        : 'text-slate-500 hover:bg-white'
                                    }`}
                                  >
                                    <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(it.purchased)}
                                        disabled={isOut}
                                        onChange={() => handleInlineToggle(student, idx)}
                                        className="w-3.5 h-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer shrink-0"
                                      />
                                      <span className={`truncate flex-1 text-[11px] font-semibold ${isDeclined ? 'line-through' : ''}`} title={it.name}>
                                        {it.name}
                                      </span>
                                    </label>
                                    {(parseInt(it.qty) || 1) > 1 && (
                                      <span className="px-1.5 py-0.2 rounded bg-indigo-100 text-indigo-700 text-[10px] font-extrabold shrink-0">
                                        x{it.qty}
                                      </span>
                                    )}
                                    <span className="text-[10px] text-slate-500 font-mono shrink-0">
                                      ({it.subject || '-'})
                                    </span>
                                    <span className="text-[10px] text-slate-400 font-mono shrink-0">
                                      #{it.code}
                                    </span>
                                    <span className="text-[11px] font-bold text-slate-800 shrink-0">
                                      {isDeclined ? '₹0' : `₹${it.price}`}
                                    </span>
                                    {!isOut && (
                                      <button
                                        type="button"
                                        onClick={() => handleInlineDecline(student, idx)}
                                        title={isDeclined ? 'Restore Item to Bundle' : 'Minus / Not Taken (Decline)'}
                                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold border transition shrink-0 ${
                                          isDeclined
                                            ? 'bg-slate-600 text-white border-slate-600'
                                            : 'bg-white text-red-600 border-red-200 hover:bg-red-50'
                                        }`}
                                      >
                                        {isDeclined ? 'Not Taken' : '−'}
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* 3. Fees & Payment Card: Status, Net, Conc, Paid, Due, Mode */}
                      <td className="py-2 px-1.5 whitespace-nowrap align-top w-[195px]">
                        <div className={`w-full min-h-[165px] p-2.5 rounded-xl flex flex-col justify-between transition-all ${cardHighlightClass}`}>
                          <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-200/80 shrink-0">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${
                              rowStatus === 'PAID' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                              rowStatus === 'PARTIAL' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              'bg-red-50 text-red-700 border border-red-200'
                            }`}>
                              {rowStatus}
                            </span>
                            <span className="text-[11px] font-bold text-slate-700 font-mono">
                              Net: <span className="text-slate-900 font-extrabold">₹{rowNet}</span>
                            </span>
                          </div>

                          {/* Inputs group with comfortable py-1 height */}
                          <div className="space-y-1 flex-1 pt-1">
                            {/* 2. Concession */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-amber-800 w-11 shrink-0 select-none">
                                Conc:
                              </label>
                              <div className="relative flex-1">
                                <span className="absolute left-2 top-1 text-xs font-bold text-amber-600 select-none pointer-events-none">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={rowConcession}
                                  onChange={(e) => handleRowFinanceChange(student, 'concession', e.target.value)}
                                  onKeyDown={(e) => { if (e.key === 'Enter' && isRowDirty) handleSaveStudentFinance(student); }}
                                  placeholder="0"
                                  className={`w-full pl-5 pr-2 py-1 text-right text-xs font-bold rounded-md outline-none transition ${
                                    isRowDirty
                                      ? 'border-2 border-red-500 bg-red-50 text-red-900 shadow-2xs focus:ring-1 focus:ring-red-400'
                                      : 'border border-amber-200 bg-white text-amber-900 hover:border-amber-300 focus:ring-1 focus:ring-amber-500'
                                  }`}
                                  title="Concession amount (₹)"
                                />
                              </div>
                            </div>

                            {/* 3. Paid */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-emerald-800 w-11 shrink-0 select-none">
                                Paid:
                              </label>
                              <div className="relative flex-1">
                                <span className="absolute left-2 top-1 text-xs font-bold text-emerald-600 select-none pointer-events-none">₹</span>
                                <input
                                  type="number"
                                  min="0"
                                  value={rowPaid}
                                  onChange={(e) => handleRowFinanceChange(student, 'paid_amount', e.target.value)}
                                  onKeyDown={(e) => { if (e.key === 'Enter' && isRowDirty) handleSaveStudentFinance(student); }}
                                  placeholder="0"
                                  className={`w-full pl-5 pr-2 py-1 text-right text-xs font-bold rounded-md outline-none transition ${
                                    isRowDirty
                                      ? 'border-2 border-red-500 bg-red-50 text-red-900 shadow-2xs focus:ring-1 focus:ring-red-400'
                                      : 'border border-emerald-200 bg-white text-emerald-900 hover:border-emerald-300 focus:ring-1 focus:ring-emerald-500'
                                  }`}
                                  title="Paid amount collected (₹)"
                                />
                              </div>
                            </div>

                            {/* 4. Due box disabled */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-red-700 w-11 shrink-0 select-none">
                                Due:
                              </label>
                              <div className="relative flex-1">
                                <span className="absolute left-2 top-1 text-xs font-bold text-red-500 select-none pointer-events-none">₹</span>
                                <input
                                  type="text"
                                  disabled
                                  value={rowDue}
                                  className="w-full pl-5 pr-2 py-1 text-right text-xs font-extrabold rounded-md border border-slate-200 bg-slate-100 text-red-600 font-mono cursor-not-allowed select-none"
                                  title="Due Balance (Disabled / Auto-calculated)"
                                />
                              </div>
                            </div>

                            {/* 5. Payment Mode selector */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-indigo-800 w-11 shrink-0 select-none">
                                Mode:
                              </label>
                              <select
                                value={rowPaymentMode}
                                onChange={(e) => handleRowFinanceChange(student, 'payment_mode', e.target.value)}
                                className={`flex-1 px-1.5 py-1 text-[11px] font-bold rounded-md outline-none transition ${
                                  isRowDirty
                                    ? 'border-2 border-red-500 bg-red-50 text-red-900'
                                    : 'border border-indigo-200 bg-white text-indigo-900 hover:border-indigo-300 focus:ring-1 focus:ring-indigo-500'
                                }`}
                                title="Payment Mode (Cash, UPI, Card, etc.)"
                              >
                                {PAYMENT_MODES.map((m) => (
                                  <option key={m.value} value={m.value}>{m.label}</option>
                                ))}
                              </select>
                            </div>

                            {/* 6. Transaction No input */}
                            <div className="flex items-center gap-1.5">
                              <label className="text-[10px] font-bold text-slate-600 w-11 shrink-0 select-none">
                                Txn No:
                              </label>
                              <input
                                type="text"
                                value={rowTxnNo}
                                onChange={(e) => handleRowFinanceChange(student, 'transaction_no', e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter' && isRowDirty) handleSaveStudentFinance(student); }}
                                placeholder="UTR / Ref No."
                                className={`flex-1 px-2 py-1 text-[11px] font-mono rounded-md outline-none transition ${
                                  isRowDirty
                                    ? 'border-2 border-red-500 bg-red-50 text-red-900'
                                    : 'border border-slate-200 bg-white text-slate-800 hover:border-slate-300 focus:ring-1 focus:ring-indigo-500'
                                }`}
                                title="Transaction / UTR / Reference Number"
                              />
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* 4. Bundle & Payment Quick Actions Card: Apply Bundle, Pay Full, Save */}
                      <td className="py-2 px-1.5 align-top w-[150px]">
                        <div className={`w-full h-[165px] p-2.5 rounded-xl flex flex-col justify-center gap-2 transition-all ${cardHighlightClass}`}>
                          {(() => {
                            const rowBundles = getBundlesForStudent(student.school_id, student.class_id);
                            const primaryBundle = rowBundles.find((b) => (parseInt(b.remaining_qty) || 0) > 0) || rowBundles[0];
                            return (
                              <button
                                type="button"
                                disabled={!primaryBundle || applyBundleMutation.isPending}
                                onClick={() => primaryBundle && applyBundleMutation.mutate({ bundleId: primaryBundle.id, studentId: student.id })}
                                className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg font-bold text-[11px] border transition ${
                                  primaryBundle
                                    ? 'bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100 shadow-2xs'
                                    : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                                }`}
                                title={primaryBundle ? `Apply ${primaryBundle.bundle_name} (₹${primaryBundle.bundle_price}) • Ready: ${primaryBundle.remaining_qty}/${primaryBundle.prepared_qty}` : 'No bundle available for this class'}
                              >
                                <Package className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {primaryBundle ? `Apply (${primaryBundle.remaining_qty} left)` : 'Apply Bundle'}
                                </span>
                              </button>
                            );
                          })()}

                          <button
                            type="button"
                            disabled={rowStatus === 'PAID' || rowNet <= 0 || Boolean(savingRows[student.id])}
                            onClick={() => handlePayFullAmount(student, rowNet, rowConcession, rowPaymentMode)}
                            className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg font-bold text-[11px] transition ${
                              rowStatus === 'PAID' || rowNet <= 0
                                ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs'
                            }`}
                            title={rowStatus === 'PAID' ? 'Already Paid' : 'Pay full net amount & mark PAID'}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{savingRows[student.id] ? 'Paying...' : (rowStatus === 'PAID' ? 'Paid' : 'Pay Full')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSaveStudentFinance(student)}
                            disabled={!isRowDirty || savingRows[student.id]}
                            className={`w-full inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg font-bold text-[11px] whitespace-nowrap transition ${
                              isRowDirty
                                ? 'bg-blue-600 hover:bg-blue-700 active:scale-95 text-white shadow-xs cursor-pointer animate-pulse'
                                : 'bg-slate-200/70 border border-slate-200 text-slate-400 cursor-not-allowed'
                            }`}
                            title={isRowDirty ? 'Click to save changes (or press Enter)' : 'Save (Disabled until changes made)'}
                          >
                            {savingRows[student.id] ? (
                              <>
                                <RefreshCw className="w-3.5 h-3.5 animate-spin text-white shrink-0" />
                                <span>Saving...</span>
                              </>
                            ) : (
                              <>
                                <Save className={`w-3.5 h-3.5 shrink-0 ${isRowDirty ? 'text-white' : 'text-slate-400'}`} />
                                <span>Save</span>
                              </>
                            )}
                          </button>
                        </div>
                      </td>

                      {/* 5. Last Column: Details, Bill, Edit & Delete stacked row-wise */}
                      <td className="py-2 px-1.5 whitespace-nowrap align-top w-[110px]">
                        <div className={`w-full h-[165px] p-2 rounded-xl flex flex-col justify-between gap-1.5 transition-all ${cardHighlightClass}`}>
                          <button
                            type="button"
                            onClick={() => openDetailsModal(student)}
                            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] shadow-2xs transition"
                            title="View Complete Student Details & Breakdown Modal"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Details</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openBillForRow(student)}
                            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-bold text-[11px] transition"
                            title="Generate & Print Student Bill"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            <span>Bill</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditStudentModal(student)}
                            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-slate-200 bg-white text-slate-700 hover:text-blue-600 hover:bg-blue-50 font-bold text-[11px] transition"
                            title="Edit Student Profile"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteStudent(student)}
                            disabled={deleteStudentMutation.isPending}
                            className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100 font-bold text-[11px] transition disabled:opacity-50"
                            title="Delete Student"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                    <tr className={isRowDirty ? 'bg-red-50/20' : 'bg-slate-50/40'}>
                      <td colSpan="5" className="px-2 pb-2.5 pt-0">
                        <div className={`grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-2 rounded-xl transition-all ${cardHighlightClass}`}>
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] font-bold text-slate-600 whitespace-nowrap shrink-0 select-none">
                              Remarks:
                            </label>
                            <input
                              type="text"
                              value={rowRemarks}
                              onChange={(e) => handleRowFinanceChange(student, 'remarks', e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter' && isRowDirty) handleSaveStudentFinance(student); }}
                              placeholder="Enter remarks (e.g. Fees pending till 5th)"
                              className={`w-full px-2.5 py-1 text-xs rounded-md outline-none transition ${
                                isRowDirty
                                  ? 'border-2 border-red-500 bg-red-50 text-red-900 shadow-2xs focus:ring-1 focus:ring-red-400'
                                  : 'border border-slate-200 bg-white text-slate-800 hover:border-slate-300 focus:ring-1 focus:ring-blue-500'
                              }`}
                              title="General student remarks"
                            />
                          </div>

                          <div className="flex items-center gap-2">
                            <label className="text-[10px] font-bold text-amber-800 whitespace-nowrap shrink-0 select-none">
                              Concession Reason:
                            </label>
                            <input
                              type="text"
                              disabled={!hasConcession}
                              value={rowConcReason}
                              onChange={(e) => handleRowFinanceChange(student, 'concession_reason', e.target.value)}
                              onKeyDown={(e) => { if (e.key === 'Enter' && isRowDirty) handleSaveStudentFinance(student); }}
                              placeholder={hasConcession ? "Enter concession reason" : "Locked (Conc > 0 only)"}
                              className={`w-full px-2.5 py-1 text-xs rounded-md outline-none transition ${
                                !hasConcession
                                  ? 'border border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed placeholder:text-slate-400'
                                  : isRowDirty
                                  ? 'border-2 border-red-500 bg-red-50 text-red-900 shadow-2xs focus:ring-1 focus:ring-red-400'
                                  : 'border border-amber-200 bg-white text-slate-800 hover:border-amber-300 focus:ring-1 focus:ring-amber-500'
                              }`}
                              title={hasConcession ? "Reason for concession" : "Enter a concession amount > 0 first"}
                            />
                          </div>
                        </div>
                      </td>
                    </tr>
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
        </>
      )}
        </>
      )}

      {/* Interactive Item Checklist & Financial Details Modal */}
      {selectedStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Eye className="w-4 h-4 text-blue-600" />
                  <span>Student Details & Allocation:</span>
                  <span className="text-blue-600">{selectedStudent.student_name}</span>
                </h3>
                <p className="text-xs text-slate-500">
                  ID: {selectedStudent.student_id} &bull; {selectedStudent.class_grade || `Class ${selectedStudent.class_id || appliedFilters.classId}`} (Sec {selectedStudent.section || 'A'}) &bull; Father: {selectedStudent.father_name || '-'}
                </p>
              </div>
              <button
                onClick={() => setSelectedStudent(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-200 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Checklist items list */}
            <div className="flex-1 overflow-y-auto p-5 space-y-2">
              {/* Add Extra Copy / Item to Student Set */}
              <div className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-wrap items-center gap-2 mb-3">
                <span className="text-[11px] font-bold text-indigo-800 shrink-0">+ Add Copy / Extra Item:</span>
                <SearchableSelect
                  value={String(extraItemId)}
                  onChange={(val) => setExtraItemId(val)}
                  placeholder="-- Select Copy / Book / Item --"
                  searchPlaceholder="Search book, copy, pen..."
                  className="flex-1 min-w-[200px]"
                  options={[
                    { value: '', label: '-- Select Copy / Book / Item --' },
                    ...extraInventoryItems.map((it) => ({
                      value: String(it.id),
                      label: `${it.name} (${it.item_type}) - ₹${it.price} [Stock: ${it.stock_qty}]`
                    }))
                  ]}
                />
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-bold text-slate-600">Qty:</span>
                  <input
                    type="number"
                    min="1"
                    value={extraItemQty}
                    onChange={(e) => setExtraItemQty(e.target.value)}
                    className="w-14 px-2 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs font-bold text-center outline-none"
                  />
                </div>
                <button
                  type="button"
                  disabled={!extraItemId}
                  onClick={handleAddExtraItemToSet}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition disabled:opacity-40"
                >
                  Add to Set
                </button>
              </div>

              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                Mark Items Delivered / Purchased (Adjust Qty if needed):
              </div>

              {checklistItems.map((item, idx) => {
                const isOutOfStock = item.status === 'OUT_OF_STOCK';
                const itemStatus = (item.item_status || (item.purchased ? 'ISSUED' : (item.status === 'DECLINED' ? 'DECLINED' : 'PENDING'))).toUpperCase();
                const taxRate = (item.is_taxable || parseFloat(item.tax_rate) > 0) ? (parseFloat(item.tax_rate) || 0) : 0;
                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-2 transition ${
                      itemStatus === 'ISSUED'
                        ? 'border-emerald-300 bg-emerald-50/30 shadow-xs'
                        : itemStatus === 'DECLINED'
                        ? 'border-slate-200 bg-slate-50 opacity-70'
                        : 'border-amber-200 bg-amber-50/30'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        checked={itemStatus === 'ISSUED'}
                        disabled={isOutOfStock}
                        onChange={() => toggleItem(idx)}
                        className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                          <span>{item.name}</span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                            {item.item_type || 'BOOK'}
                          </span>
                          {taxRate > 0 && (
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              +{taxRate}% GST
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2 mt-0.5">
                          <span>Code: {item.code} {item.subject ? `&bull; ${item.subject}` : ''}</span>
                          <span className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-md px-1.5 py-0.5">
                            <span className="text-[10px] font-bold text-slate-500">Qty:</span>
                            <button
                              type="button"
                              onClick={() => setItemQty(idx, (parseInt(item.qty) || 1) - 1)}
                              className="w-4 h-4 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min="1"
                              value={item.qty || 1}
                              onChange={(e) => setItemQty(idx, e.target.value)}
                              className="w-10 text-center text-xs font-extrabold text-indigo-700 bg-transparent outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setItemQty(idx, (parseInt(item.qty) || 1) + 1)}
                              className="w-4 h-4 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center"
                            >
                              +
                            </button>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[10px] font-bold">
                        <button
                          type="button"
                          onClick={() => setItemDeliveryStatus(idx, 'ISSUED')}
                          className={`px-2 py-1 rounded-md transition ${
                            itemStatus === 'ISSUED'
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Issued
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemDeliveryStatus(idx, 'PENDING')}
                          className={`px-2 py-1 rounded-md transition ${
                            itemStatus === 'PENDING'
                              ? 'bg-amber-500 text-white shadow-xs'
                              : 'text-slate-600 hover:bg-slate-100'
                          }`}
                        >
                          Pending
                        </button>
                        <button
                          type="button"
                          onClick={() => setItemDeliveryStatus(idx, 'DECLINED')}
                          className={`px-2 py-1 rounded-md transition ${
                            itemStatus === 'DECLINED'
                              ? 'bg-slate-600 text-white shadow-xs'
                              : 'text-slate-500 hover:bg-slate-100'
                          }`}
                        >
                          Not Taken
                        </button>
                      </div>

                      <div className="text-right min-w-[72px]">
                        <div className="text-xs font-bold text-slate-900">
                          ₹{(itemStatus === 'DECLINED' ? 0 : (parseFloat(item.subtotal) || parseFloat(item.price) || 0)).toFixed(2)}
                        </div>
                        <div className="text-[10px]">
                          {itemStatus === 'ISSUED' ? (
                            <span className="text-emerald-600 font-semibold">Issued</span>
                          ) : itemStatus === 'DECLINED' ? (
                            <span className="text-slate-400 font-semibold">Declined (₹0)</span>
                          ) : isOutOfStock ? (
                            <span className="text-red-500 font-semibold">Out of Stock</span>
                          ) : (
                            <span className="text-amber-600 font-semibold">Pending Delivery</span>
                          )}
                        </div>
                      </div>

                      {!isOutOfStock && (
                        <button
                          type="button"
                          onClick={() => markOutOfStock(idx)}
                          title="Mark Out of Stock"
                          className="p-1 rounded text-slate-400 hover:text-amber-600 hover:bg-amber-50"
                        >
                          <Ban className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Financial Details Summary in Footer */}
            <div className="p-5 border-t border-slate-200 bg-slate-50 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-2.5 bg-white rounded-lg border border-slate-200 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Gross Kit Price</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5 font-mono">₹{calcGross}</div>
                </div>

                <div className="p-2.5 bg-white rounded-lg border border-slate-200 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase text-amber-600">Concession</div>
                  <div className="text-base font-bold text-amber-700 mt-0.5 font-mono">₹{concession || 0}</div>
                  {concessionReason && (
                    <div className="text-[10px] text-slate-500 truncate mt-0.5" title={concessionReason}>Reason: {concessionReason}</div>
                  )}
                </div>

                <div className="p-2.5 bg-white rounded-lg border border-slate-200 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase text-emerald-600">Paid Amount</div>
                  <div className="text-base font-bold text-emerald-700 mt-0.5 font-mono">₹{paidAmount || 0}</div>
                </div>

                <div className="p-2.5 bg-white rounded-lg border border-slate-200 shadow-2xs">
                  <div className="text-[10px] font-bold uppercase text-red-600">Due Balance</div>
                  <div className="text-base font-bold text-red-600 mt-0.5 font-mono">₹{calcDue}</div>
                </div>
              </div>

              {/* Status, Payment Mode and Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <div className="text-xs font-medium flex flex-wrap items-center gap-2">
                  <span className="text-slate-600 font-semibold">Payment Status:</span>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                    dynamicPaymentStatus === 'PAID' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                    dynamicPaymentStatus === 'PARTIAL' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                    'bg-red-50 text-red-700 border border-red-200'
                  }`}>
                    {dynamicPaymentStatus}
                  </span>

                  <span className="text-slate-600 font-semibold ml-1">Mode:</span>
                  <SearchableSelect
                    value={paymentMode}
                    onChange={(val) => setPaymentMode(val)}
                    className="w-36"
                    placeholder="Mode..."
                    searchPlaceholder="Search mode..."
                    options={PAYMENT_MODES}
                  />
                  <input
                    type="text"
                    value={transactionNo}
                    onChange={(e) => setTransactionNo(e.target.value)}
                    placeholder="Txn / UTR No."
                    className="w-32 px-2 py-1 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs font-mono outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBillStudent({
                      ...selectedStudent,
                      items_checklist: checklistItems,
                      concession: parsedConcession,
                      concession_reason: concessionReason,
                      paid_amount: parsedPaid,
                      payment_mode: paymentMode,
                      transaction_no: transactionNo
                    })}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 font-semibold text-xs transition"
                  >
                    <Receipt className="w-3.5 h-3.5" />
                    <span>View / Print Bill</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedStudent(null)}
                    className="px-4 py-2 rounded-lg text-xs font-semibold bg-slate-200 text-slate-700 hover:bg-slate-300 transition"
                  >
                    Close Details
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveChecklist}
                    disabled={updateChecklistMutation.isPending}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-sm transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{updateChecklistMutation.isPending ? 'Saving...' : 'Save Items Allocation'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Register Student Modal */}
      {isRegisterOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Register Student
              </h3>
              {embedded && initialSchoolId && (
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentSchool ? `${currentSchool.name} (${currentSchool.code})` : ''} &bull; Class {registerForm.class_id}
                </p>
              )}
            </div>

            <form onSubmit={handleRegister} className="space-y-3">
              {!(embedded && initialSchoolId) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">School *</label>
                  <SearchableSelect
                    value={String(registerForm.school_id || '')}
                    onChange={(val) => setRegisterForm({ ...registerForm, school_id: val })}
                    placeholder="Select School..."
                    searchPlaceholder="Search school..."
                    options={schools.map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))}
                  />
                </div>
              )}

              <div className={embedded && initialSchoolId ? '' : 'grid grid-cols-2 gap-3'}>
                {!(embedded && initialSchoolId) && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Class *</label>
                  <SearchableSelect
                    value={String(registerForm.class_id || '')}
                    onChange={(val) => {
                      const nextCls = parseInt(val) || 1;
                      const schObj = schools.find((s) => String(s.id) === String(registerForm.school_id));
                      setRegisterForm({
                        ...registerForm,
                        class_id: nextCls,
                        student_id: generateStudentId(schObj?.code, nextCls)
                      });
                    }}
                    placeholder="Select Class..."
                    searchPlaceholder="Search class..."
                    options={classesList.map((c) => ({ value: String(c.id), label: c.name }))}
                  />
                </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Section (Optional)</label>
                  <SearchableSelect
                    value={String(registerForm.section_id || '1')}
                    onChange={(val) => setRegisterForm({ ...registerForm, section_id: parseInt(val) || 1 })}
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
                  value={registerForm.student_id}
                  onChange={(e) => setRegisterForm({ ...registerForm, student_id: e.target.value })}
                  placeholder="Enter Student ID"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none uppercase placeholder:normal-case font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Student Name *</label>
                <input
                  type="text"
                  required
                  value={registerForm.student_name}
                  onChange={(e) => setRegisterForm({ ...registerForm, student_name: e.target.value })}
                  placeholder="Enter Student Name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Father's Name (Optional)</label>
                <input
                  type="text"
                  value={registerForm.father_name}
                  onChange={(e) => setRegisterForm({ ...registerForm, father_name: e.target.value })}
                  placeholder="Enter Father's Name"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Email (Optional)</label>
                <input
                  type="email"
                  value={registerForm.email}
                  onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })}
                  placeholder="Enter Email Address"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setIsRegisterOpen(false)}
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

      {/* Upload Student Roster Excel Modal */}
      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-md w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-blue-600" />
                <span>Bulk Upload Students Roster</span>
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
              Bulk enroll students for a school. <strong>Required:</strong> Student-ID, Student-Name, Class (must match Master Classes). <strong>Optional:</strong> Father-Name, Section (defaults to A), Email-ID.
            </p>

            {/* School Warning if No School in List */}
            {schools.length === 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-2">
                <div className="flex items-center gap-2 font-bold text-amber-800">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  <span>No school found in the list!</span>
                </div>
                <p className="text-[11px] text-amber-700 leading-relaxed">
                  There are no schools registered yet. Please go to &apos;Manage Schools&apos; to register a school before uploading student rosters.
                </p>
                <a
                  href="/manage-schools"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                >
                  <School className="w-3.5 h-3.5" />
                  <span>Go to Manage Schools</span>
                </a>
              </div>
            )}

            {/* Real-time Inline Upload Status & Detailed Validation Errors */}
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
                  value={String(uploadSchoolId || schoolId || '')}
                  disabled={schools.length === 0}
                  onChange={(val) => setUploadSchoolId(val)}
                  placeholder="Select Target School..."
                  searchPlaceholder="Search school..."
                  options={
                    schools.length === 0
                      ? [{ value: '', label: 'No school available in list' }]
                      : schools.map((s) => ({
                          value: String(s.id),
                          label: `${s.name} (${s.code} • ${s.curriculum || 'NCERT'})`
                        }))
                  }
                />
              </div>

              <div className={`border-2 border-dashed rounded-xl p-5 text-center transition ${
                schools.length === 0 ? 'border-slate-200 opacity-50 bg-slate-50 cursor-not-allowed' : 'border-slate-300 hover:border-blue-500 cursor-pointer'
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
                  className="w-full text-xs text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 disabled:opacity-50"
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
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-700 shadow-sm disabled:opacity-50 flex items-center gap-1.5"
                >
                  {uploadRosterMutation.isPending && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                  <span>{uploadRosterMutation.isPending ? 'Processing...' : 'Upload & Process'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Student Profile Modal */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 p-6 max-w-lg w-full space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-blue-600" />
                <span>Edit Student Details</span>
              </h3>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditStudent} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Student ID *</label>
                  <input
                    type="text"
                    required
                    value={editStudentForm.student_id}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, student_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none uppercase font-mono focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Student Name *</label>
                  <input
                    type="text"
                    required
                    value={editStudentForm.student_name}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, student_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Father Name</label>
                  <input
                    type="text"
                    value={editStudentForm.father_name}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, father_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
                  <input
                    type="email"
                    value={editStudentForm.email}
                    onChange={(e) => setEditStudentForm({ ...editStudentForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">School *</label>
                <SearchableSelect
                  value={String(editStudentForm.school_id || '')}
                  onChange={(val) => setEditStudentForm({ ...editStudentForm, school_id: val })}
                  placeholder="Select School..."
                  searchPlaceholder="Search school..."
                  options={schools.map((s) => ({ value: String(s.id), label: `${s.name} (${s.code})` }))}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Class *</label>
                  <SearchableSelect
                    value={String(editStudentForm.class_id || '')}
                    onChange={(val) => setEditStudentForm({ ...editStudentForm, class_id: parseInt(val) || 1 })}
                    placeholder="Select Class..."
                    searchPlaceholder="Search class..."
                    options={
                      availableClassesList.length === 0
                        ? [{ value: String(editStudentForm.class_id), label: `Class ${editStudentForm.class_id}` }]
                        : availableClassesList.map((c) => ({ value: String(c.class_number || c.id), label: c.name }))
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Section *</label>
                  <SearchableSelect
                    value={String(editStudentForm.section_id || '1')}
                    onChange={(val) => setEditStudentForm({ ...editStudentForm, section_id: parseInt(val) || 1 })}
                    placeholder="Select Section..."
                    searchPlaceholder="Search section..."
                    options={[
                      { value: '1', label: 'Section A' },
                      { value: '2', label: 'Section B' },
                      { value: '3', label: 'Section C' },
                      { value: '4', label: 'Section D' }
                    ]}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks</label>
                <input
                  type="text"
                  value={editStudentForm.remarks}
                  onChange={(e) => setEditStudentForm({ ...editStudentForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {(Number(editStudentForm.school_id) !== Number(editingStudent.school_id) ||
                Number(editStudentForm.class_id) !== Number(editingStudent.class_id)) && (
                <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-semibold">
                  Note: Changing School or Class will reset the student&apos;s book checklist for the new class and return previously issued items to stock.
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-3.5 py-2 rounded-lg text-xs text-slate-600 hover:bg-slate-100 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updateStudentMutation.isPending}
                  className="px-4 py-2 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm disabled:opacity-50"
                >
                  {updateStudentMutation.isPending ? 'Updating...' : 'Update Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Student Bill / Fee Invoice Modal */}
      <StudentBillModal
        student={billStudent}
        onClose={() => setBillStudent(null)}
      />
    </div>
  );
}
