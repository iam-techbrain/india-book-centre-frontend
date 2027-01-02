import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Attach JWT token and ensure FormData requests let browser set multipart boundary
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ibh_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  return config;
});

// Unwrap standard response structure & retry transient DB cold-start/503 errors up to 3 times
api.interceptors.response.use(
  (response) => {
    return response.data;
  },
  async (error) => {
    const config = error.config;
    const status = error.response?.status;
    const isTransient = !error.response || status === 502 || status === 503 || status === 504;

    if (config && isTransient) {
      config.__retryCount = config.__retryCount || 0;
      if (config.__retryCount < 3) {
        config.__retryCount += 1;
        await new Promise((resolve) => setTimeout(resolve, 1000 * config.__retryCount));
        return api(config);
      }
    }

    const errorData = error.response ? error.response.data : {
      success: false,
      message: error.message || 'Network connection failed',
      error: error.message
    };
    return Promise.reject(errorData);
  }
);

export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  forgotPassword: (data) => api.post('/auth/forgot-password', data),
  resetPassword: (data) => api.post('/auth/reset-password', data),
  me: () => api.get('/auth/me'),
  getUsers: () => api.get('/auth/users')
};

export const mastersAPI = {
  getAll: () => api.get('/masters/all'),
  seedDefaults: () => api.post('/masters/seed'),
  // Item Types
  getItemTypes: () => api.get('/masters/item-types'),
  createItemType: (data) => api.post('/masters/item-types', data),
  updateItemType: (id, data) => api.put(`/masters/item-types/${id}`, data),
  deleteItemType: (id) => api.delete(`/masters/item-types/${id}`),
  // Classes
  getClasses: () => api.get('/masters/classes'),
  createClass: (data) => api.post('/masters/classes', data),
  updateClass: (id, data) => api.put(`/masters/classes/${id}`, data),
  deleteClass: (id) => api.delete(`/masters/classes/${id}`),
  // Subjects
  getSubjects: () => api.get('/masters/subjects'),
  createSubject: (data) => api.post('/masters/subjects', data),
  updateSubject: (id, data) => api.put(`/masters/subjects/${id}`, data),
  deleteSubject: (id) => api.delete(`/masters/subjects/${id}`),
  // Publishers
  getPublishers: () => api.get('/masters/publishers'),
  createPublisher: (data) => api.post('/masters/publishers', data),
  updatePublisher: (id, data) => api.put(`/masters/publishers/${id}`, data),
  deletePublisher: (id) => api.delete(`/masters/publishers/${id}`),
  // Boards
  getBoards: () => api.get('/masters/boards'),
  createBoard: (data) => api.post('/masters/boards', data),
  updateBoard: (id, data) => api.put(`/masters/boards/${id}`, data),
  deleteBoard: (id) => api.delete(`/masters/boards/${id}`),
  // Curriculums
  getCurriculums: () => api.get('/masters/curriculums'),
  createCurriculum: (data) => api.post('/masters/curriculums', data),
  updateCurriculum: (id, data) => api.put(`/masters/curriculums/${id}`, data),
  deleteCurriculum: (id) => api.delete(`/masters/curriculums/${id}`)
};

export const schoolsAPI = {
  getAll: () => api.get('/schools'),
  getById: (id) => api.get(`/schools/${id}`),
  create: (data) => api.post('/schools', data),
  update: (id, data) => api.put(`/schools/${id}`, data),
  delete: (id) => api.delete(`/schools/${id}`)
};

export const itemsAPI = {
  getAll: (params) => api.get('/items', { params }),
  getById: (id) => api.get(`/items/${id}`),
  getHistory: (id) => api.get(`/items/${id}/history`),
  addStock: (id, data) => api.post(`/items/${id}/add-stock`, data),
  create: (data) => api.post('/items', data),
  update: (id, data) => api.put(`/items/${id}`, data),
  delete: (id) => api.delete(`/items/${id}`),
  downloadTemplate: () => `${API_BASE_URL}/items/template`,
  uploadExcel: (formData) => api.post('/items/upload-excel', formData)
};

export const studentsAPI = {
  getRoster: (params) => api.get('/students', { params }),
  getSchoolList: (params) => api.get('/students/school-list', { params }),
  getById: (id) => api.get(`/students/${id}`),
  register: (data) => api.post('/students', data),
  update: (id, data) => api.put(`/students/${id}`, data),
  updateChecklist: (id, data) => api.patch(`/students/${id}/checklist`, data),
  delete: (id) => api.delete(`/students/${id}`),
  downloadTemplate: () => `${API_BASE_URL}/students/template`,
  uploadExcel: (formData) => api.post('/students/upload-excel', formData)
};

export const reportsAPI = {
  getSchoolBooks: (params) => api.get('/reports/school-books', { params }),
  getBundleStudents: (params) => api.get('/reports/bundle-students', { params }),
  getStudentWise: (params) => api.get('/reports/student-wise', { params }),
  getSchoolSales: (params) => api.get('/reports/school-sales', { params }),
  getStockLogs: (params) => api.get('/reports/stock-logs', { params })
};

export const usersAPI = {
  getAll: () => api.get('/users'),
  create: (data) => api.post('/users', data),
  update: (id, data) => api.put(`/users/${id}`, data),
  delete: (id) => api.delete(`/users/${id}`)
};

export const bundlesAPI = {
  getAll: (params) => api.get('/bundles', { params }),
  getStudentCount: (params) => api.get('/bundles/student-count', { params }),
  getLogs: (params) => api.get('/bundles/logs', { params }),
  create: (data) => api.post('/bundles', data),
  prepareMore: (id, data) => api.post(`/bundles/${id}/prepare`, data),
  applyToStudent: (id, data) => api.post(`/bundles/${id}/apply-to-student`, data),
  applyToClass: (id, data) => api.post(`/bundles/${id}/apply-to-class`, data),
  delete: (id) => api.delete(`/bundles/${id}`)
};

export const settingsAPI = {
  getApp: () => api.get('/settings/app'),
  updateApp: (data) => api.put('/settings/app', data),
  getEmail: () => api.get('/settings/email'),
  updateEmail: (data) => api.put('/settings/email', data),
  testEmail: (data) => api.post('/settings/email/test', data),
  getCacheStatus: () => api.get('/settings/cache-status'),
  flushCache: () => api.post('/settings/cache-flush')
};

export const schoolAccountsAPI = {
  getSummary: (params) => api.get('/school-accounts/summary', { params }),
  getTransactions: (params) => api.get('/school-accounts/transactions', { params }),
  createTransaction: (data) => api.post('/school-accounts/transactions', data),
  deleteTransaction: (id) => api.delete(`/school-accounts/transactions/${id}`)
};

export default api;
