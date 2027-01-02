import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  Save,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Plus,
  Trash2,
  Check,
  Edit2,
  X,
  UserCog,
  Mail,
  Building2,
  ArrowLeft,
  ArrowRight,
  Send,
  Database,
  Cpu,
  Eye
} from 'lucide-react';
import { settingsAPI } from '../../services/api';
import UsersManager from '../users/UsersManager';
import {
  DEFAULT_APP_NAME,
  DEFAULT_APP_SHORT_NAME,
  setRuntimeAppBranding,
  useAppBranding
} from '../../config/appConfig';

// Unified Setting Management Hub: Branding Profiles, Staff & Users, and Email/SMTP Settings
export default function AppSettingsManager() {
  const queryClient = useQueryClient();
  const { appName } = useAppBranding();
  const [settingTab, setSettingTab] = useState('hub'); // 'hub' | 'branding' | 'users' | 'email'

  const { data: settingsData } = useQuery({
    queryKey: ['app-settings'],
    queryFn: async () => {
      const res = await settingsAPI.getApp();
      return res.data || null;
    }
  });

  const { data: emailData } = useQuery({
    queryKey: ['email-settings'],
    queryFn: async () => {
      const res = await settingsAPI.getEmail();
      return res.data || null;
    }
  });

  const [previewKey, setPreviewKey] = useState(null);
  const {
    data: cacheStatusData,
    isFetching: isCacheFetching,
    refetch: refetchCacheStatus
  } = useQuery({
    queryKey: ['cache-status'],
    queryFn: async () => {
      const res = await settingsAPI.getCacheStatus();
      return res.data || null;
    },
    refetchInterval: settingTab === 'cache' ? 5000 : false
  });

  const flushCacheMutation = useMutation({
    mutationFn: () => settingsAPI.flushCache(),
    onSuccess: (res) => {
      setSuccessMsg(res.message || 'Redis cache cleared');
      refetchCacheStatus();
      setTimeout(() => setSuccessMsg(null), 4000);
    },
    onError: (err) => {
      setErrorMsg(err?.message || 'Failed to flush Redis cache');
      setTimeout(() => setErrorMsg(null), 4000);
    }
  });

  const profiles = Array.isArray(settingsData?.profiles) && settingsData.profiles.length > 0
    ? settingsData.profiles
    : [{ uid: 'default', app_name: DEFAULT_APP_NAME, app_short_name: DEFAULT_APP_SHORT_NAME, shop_address: '', shop_phone: '', shop_gst: '' }];

  const activeProfileUid = settingsData?.active_uid || profiles[0]?.uid || 'default';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [editingUid, setEditingUid] = useState('default');
  const [nameInput, setNameInput] = useState('');
  const [shortInput, setShortInput] = useState('');
  const [addressInput, setAddressInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [gstInput, setGstInput] = useState('');

  // Email & SMTP Settings form state
  const [emailForm, setEmailForm] = useState({
    from_name: DEFAULT_APP_NAME,
    from_email: '',
    smtp_host: '',
    smtp_port: 587,
    smtp_secure: false,
    smtp_user: '',
    smtp_pass: '',
    enable_forgot_password_email: true,
    enable_bill_email: false
  });
  const [testEmailAddr, setTestEmailAddr] = useState('');
  const [emailSuccess, setEmailSuccess] = useState(null);
  const [emailError, setEmailError] = useState(null);

  const [successMsg, setSuccessMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);

  useEffect(() => {
    if (emailData) {
      setEmailForm({
        from_name: emailData.from_name || DEFAULT_APP_NAME,
        from_email: emailData.from_email || '',
        smtp_host: emailData.smtp_host || '',
        smtp_port: emailData.smtp_port || 587,
        smtp_secure: Boolean(emailData.smtp_secure),
        smtp_user: emailData.smtp_user || '',
        smtp_pass: '',
        enable_forgot_password_email: emailData.enable_forgot_password_email !== false,
        enable_bill_email: Boolean(emailData.enable_bill_email)
      });
    }
  }, [emailData]);

  useEffect(() => {
    if (settingsData && !isModalOpen) {
      try {
        const savedUser = JSON.parse(localStorage.getItem('ibh_user') || 'null');
        if (savedUser?.assigned_branding_uid && Array.isArray(settingsData.profiles)) {
          const assigned = settingsData.profiles.find((p) => p.uid === savedUser.assigned_branding_uid);
          if (assigned) {
            setRuntimeAppBranding(assigned);
            return;
          }
        }
      } catch (e) {
        // Ignore parse error
      }
      setRuntimeAppBranding(settingsData);
    }
  }, [settingsData, isModalOpen]);

  const updateMutation = useMutation({
    mutationFn: async (payload) => settingsAPI.updateApp(payload),
    onSuccess: (res) => {
      setErrorMsg(null);
      const saved = res?.data;
      if (saved) {
        try {
          const savedUser = JSON.parse(localStorage.getItem('ibh_user') || 'null');
          const assigned = savedUser?.assigned_branding_uid && Array.isArray(saved.profiles)
            ? saved.profiles.find((p) => p.uid === savedUser.assigned_branding_uid)
            : null;
          setRuntimeAppBranding(assigned || saved);
        } catch (e) {
          setRuntimeAppBranding(saved);
        }
      }
      queryClient.invalidateQueries({ queryKey: ['app-settings'] });
      setIsModalOpen(false);
      setSuccessMsg(`Settings saved! Active branding profile: "${saved?.app_name || nameInput}".`);
    },
    onError: (err) => {
      setSuccessMsg(null);
      setErrorMsg(err?.message || 'Failed to save settings');
    }
  });

  const saveEmailMutation = useMutation({
    mutationFn: async (payload) => settingsAPI.updateEmail(payload),
    onSuccess: (res) => {
      setEmailError(null);
      setEmailSuccess(res?.message || 'Email settings saved successfully');
      queryClient.invalidateQueries({ queryKey: ['email-settings'] });
    },
    onError: (err) => {
      setEmailSuccess(null);
      setEmailError(err?.message || 'Failed to save email settings');
    }
  });

  const testEmailMutation = useMutation({
    mutationFn: async (payload) => settingsAPI.testEmail(payload),
    onSuccess: (res) => {
      setEmailError(null);
      setEmailSuccess(res?.message || 'Test email sent!');
    },
    onError: (err) => {
      setEmailSuccess(null);
      setEmailError(err?.message || 'Failed to send test email');
    }
  });

  const handleOpenAddModal = () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsAddingNew(true);
    setEditingUid(`uid-${Date.now()}`);
    setNameInput('');
    setShortInput('');
    setAddressInput('');
    setPhoneInput('');
    setGstInput('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (profile) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsAddingNew(false);
    setEditingUid(profile.uid);
    setNameInput(profile.app_name || '');
    setShortInput(profile.app_short_name || '');
    setAddressInput(profile.shop_address || '');
    setPhoneInput(profile.shop_phone || '');
    setGstInput(profile.shop_gst || '');
    setIsModalOpen(true);
  };

  const handleSave = (e) => {
    e.preventDefault();
    setSuccessMsg(null);
    setErrorMsg(null);
    const trimmedName = nameInput.trim() || DEFAULT_APP_NAME;
    const trimmedShort = shortInput.trim().toUpperCase() || DEFAULT_APP_SHORT_NAME;

    updateMutation.mutate({
      uid: editingUid,
      active_uid: editingUid,
      app_name: trimmedName,
      app_short_name: trimmedShort,
      shop_address: addressInput.trim(),
      shop_phone: phoneInput.trim(),
      shop_gst: gstInput.trim().toUpperCase()
    });
  };

  const handleActivateProfile = (p) => {
    setSuccessMsg(null);
    setErrorMsg(null);
    updateMutation.mutate({
      active_uid: p.uid,
      profiles
    });
  };

  const handleDeleteProfile = (p) => {
    if (profiles.length <= 1) {
      setErrorMsg('At least one branding profile must remain.');
      return;
    }
    if (!window.confirm(`Delete branding profile "${p.app_name}"?`)) return;
    const nextProfiles = profiles.filter((item) => item.uid !== p.uid);
    const nextActiveUid = activeProfileUid === p.uid ? nextProfiles[0].uid : activeProfileUid;
    updateMutation.mutate({
      active_uid: nextActiveUid,
      profiles: nextProfiles
    });
  };

  const hubCards = [
    {
      key: 'branding',
      title: 'Branding Profiles',
      subtitle: 'Manage portal names, shop headers, address & GST',
      icon: Building2,
      badge: `${profiles.length} Profiles`
    },
    {
      key: 'users',
      title: 'Staff & Users',
      subtitle: 'Create staff logins, assign schools & branding profiles',
      icon: UserCog,
      badge: 'Access Control'
    },
    {
      key: 'email',
      title: 'Email & SMTP Settings',
      subtitle: 'Sender email for Forget Password OTP, bills & alerts',
      icon: Mail,
      badge: emailData?.smtp_host ? 'Configured' : 'Setup Needed'
    },
    {
      key: 'cache',
      title: 'Database & Redis Monitor',
      subtitle: 'Live Neon Postgres status, Redis cached keys & update logs',
      icon: Database,
      badge: cacheStatusData?.redis?.connected ? `${cacheStatusData.redis.total_keys} Keys` : 'Monitor'
    }
  ];

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      {settingTab === 'hub' ? (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Settings className="w-5 h-5 text-slate-700" />
              <span>Setting Management</span>
            </h1>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSettingTab('hub')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition active:scale-95"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Setting Management</span>
            </button>
            <h1 className="text-base sm:text-lg font-bold text-slate-900">
              {hubCards.find((c) => c.key === settingTab)?.title}
            </h1>
          </div>
        </div>
      )}

      {/* 3-Card Hub */}
      {settingTab === 'hub' && (
        <div className="space-y-5">
          {/* Active Summary Strip */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Active Branding</div>
                <div className="text-sm font-bold text-slate-900 truncate">{appName}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Saved Profiles</div>
                <div className="text-sm font-bold text-slate-900">{profiles.length}</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-[10px] uppercase font-semibold text-slate-500">Forget Password Email</div>
                <div className="text-sm font-bold text-slate-900 truncate">
                  {emailData?.smtp_host ? (emailData.from_email || emailData.smtp_user) : 'Not Configured'}
                </div>
              </div>
            </div>
          </div>

          {/* 4 Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {hubCards.map((card) => {
              const IconComp = card.icon;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setSettingTab(card.key)}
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

      {/* Staff & Users Tab */}
      {settingTab === 'users' && <UsersManager embedded />}

      {/* Email & SMTP Settings Tab */}
      {settingTab === 'email' && (
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Email &amp; SMTP Configuration</h2>
            <p className="text-xs text-slate-500">
              Configure outgoing email used for Forget Password OTP, student bills, and notifications.
            </p>
          </div>

          {emailError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{emailError}</span>
            </div>
          )}
          {emailSuccess && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{emailSuccess}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setEmailSuccess(null);
              setEmailError(null);
              saveEmailMutation.mutate(emailForm);
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sender Name *</label>
                <input
                  type="text"
                  required
                  value={emailForm.from_name}
                  onChange={(e) => setEmailForm({ ...emailForm, from_name: e.target.value })}
                  placeholder="India Book Center"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sender Email (From Address) *</label>
                <input
                  type="email"
                  required
                  value={emailForm.from_email}
                  onChange={(e) => setEmailForm({ ...emailForm, from_email: e.target.value })}
                  placeholder="noreply@indiabookcentre.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">SMTP Host *</label>
                <input
                  type="text"
                  required
                  value={emailForm.smtp_host}
                  onChange={(e) => setEmailForm({ ...emailForm, smtp_host: e.target.value })}
                  placeholder="smtp.gmail.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SMTP Port *</label>
                <input
                  type="number"
                  required
                  value={emailForm.smtp_port}
                  onChange={(e) => setEmailForm({ ...emailForm, smtp_port: parseInt(e.target.value) || 587 })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SMTP Username / Email *</label>
                <input
                  type="text"
                  required
                  value={emailForm.smtp_user}
                  onChange={(e) => setEmailForm({ ...emailForm, smtp_user: e.target.value })}
                  placeholder="your-email@gmail.com"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  SMTP Password / App Password {emailData?.has_password ? '(Saved — leave blank to keep)' : '*'}
                </label>
                <input
                  type="password"
                  required={!emailData?.has_password}
                  value={emailForm.smtp_pass}
                  onChange={(e) => setEmailForm({ ...emailForm, smtp_pass: e.target.value })}
                  placeholder={emailData?.has_password ? '••••••••••••' : 'Enter SMTP / App Password'}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-5 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailForm.smtp_secure}
                  onChange={(e) => setEmailForm({ ...emailForm, smtp_secure: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span>Use SSL/TLS (Port 465)</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailForm.enable_forgot_password_email}
                  onChange={(e) => setEmailForm({ ...emailForm, enable_forgot_password_email: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span>Send Forget Password OTP via Email</span>
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={emailForm.enable_bill_email}
                  onChange={(e) => setEmailForm({ ...emailForm, enable_bill_email: e.target.checked })}
                  className="w-4 h-4 rounded"
                />
                <span>Enable Student Bill Email</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <input
                  type="email"
                  value={testEmailAddr}
                  onChange={(e) => setTestEmailAddr(e.target.value)}
                  placeholder="Test recipient email..."
                  className="px-3 py-2 border border-slate-200 rounded-md text-xs outline-none w-56"
                />
                <button
                  type="button"
                  disabled={testEmailMutation.isPending}
                  onClick={() => {
                    setEmailSuccess(null);
                    setEmailError(null);
                    testEmailMutation.mutate({ test_email: testEmailAddr });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{testEmailMutation.isPending ? 'Sending...' : 'Send Test Email'}</span>
                </button>
              </div>

              <button
                type="submit"
                disabled={saveEmailMutation.isPending}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saveEmailMutation.isPending ? 'Saving...' : 'Save Email Settings'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Branding Profiles Tab */}
      {settingTab === 'branding' && (
        <>
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Branding Profiles ({profiles.length})</h2>
                <p className="text-xs text-slate-500">Manage portal &amp; bill branding names</p>
              </div>
              <button
                type="button"
                onClick={handleOpenAddModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Branding Profile</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {profiles.map((p) => {
                const isActive = p.uid === activeProfileUid;
                return (
                  <div
                    key={p.uid}
                    className={`p-4 rounded-xl border transition space-y-2 ${
                      isActive
                        ? 'border-slate-900 bg-slate-50/70 shadow-xs'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">{p.app_name}</div>
                        <div className="text-[10px] font-mono text-slate-500">
                          {p.app_short_name} &bull; {p.uid}
                        </div>
                      </div>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                          Active
                        </span>
                      )}
                    </div>

                    {(p.shop_address || p.shop_phone || p.shop_gst) && (
                      <div className="text-[11px] text-slate-500 truncate">
                        {[p.shop_address, p.shop_phone, p.shop_gst].filter(Boolean).join(' • ')}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                      {!isActive ? (
                        <button
                          type="button"
                          onClick={() => handleActivateProfile(p)}
                          disabled={updateMutation.isPending}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-[10px] font-medium transition"
                        >
                          <Check className="w-3 h-3" />
                          <span>Set Active</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-700">Currently in use</span>
                      )}

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(p)}
                          className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
                          title="Edit Profile"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {profiles.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleDeleteProfile(p)}
                            disabled={updateMutation.isPending}
                            className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                            title="Delete Profile"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add / Edit Branding Profile Modal */}
          {isModalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
              <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900">
                      {isAddingNew ? 'Add New Branding Profile' : 'Edit Branding Profile'}
                    </h3>
                    <p className="text-xs text-slate-500">
                      {isAddingNew ? 'Create a new portal & bill header profile.' : `Editing UID: ${editingUid}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form onSubmit={handleSave} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Application / Shop Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Enter portal or shop name"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Short Name / Code *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={12}
                        value={shortInput}
                        onChange={(e) => setShortInput(e.target.value)}
                        placeholder="e.g. IBC"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 uppercase outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Shop Address (Optional)
                    </label>
                    <input
                      type="text"
                      value={addressInput}
                      onChange={(e) => setAddressInput(e.target.value)}
                      placeholder="Enter shop address"
                      className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Phone No. (Optional)
                      </label>
                      <input
                        type="text"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder="Enter phone number"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        GST No. (Optional)
                      </label>
                      <input
                        type="text"
                        value={gstInput}
                        onChange={(e) => setGstInput(e.target.value)}
                        placeholder="Enter GST number"
                        className="w-full px-3 py-2 border border-slate-200 rounded-lg text-xs text-slate-900 uppercase outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setIsModalOpen(false)}
                      className="px-3 py-2 rounded-md text-xs text-slate-600 hover:bg-slate-100 font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={updateMutation.isPending}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-xs transition disabled:opacity-50"
                    >
                      {updateMutation.isPending ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Save className="w-3.5 h-3.5" />
                      )}
                      <span>{updateMutation.isPending ? 'Saving...' : 'Save & Activate'}</span>
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </>
      )}

      {/* Database & Redis Monitor View */}
      {settingTab === 'cache' && (
        <div className="space-y-5">
          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Top KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-500">Database</div>
              <div className="text-base font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${cacheStatusData?.database?.connected ? 'bg-emerald-500' : 'bg-red-500'}`} />
                <span className="uppercase">{cacheStatusData?.database?.dialect || '—'}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                Ping: {cacheStatusData?.database?.latency_ms ?? '—'} ms
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-500">Redis Cache</div>
              <div className="text-base font-extrabold text-slate-900 mt-1 flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${cacheStatusData?.redis?.connected ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                <span>{cacheStatusData?.redis?.connected ? 'CONNECTED' : 'FALLBACK'}</span>
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5 truncate" title={cacheStatusData?.redis?.redis_url}>
                {cacheStatusData?.redis?.redis_url || 'Not configured'}
              </div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-500">Cached Keys</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {cacheStatusData?.redis?.total_keys ?? 0}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Prefix: ibc:*</div>
            </div>

            <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs">
              <div className="text-[11px] font-bold uppercase text-slate-500">Redis Memory</div>
              <div className="text-2xl font-extrabold text-slate-900 mt-1">
                {cacheStatusData?.redis?.memory_used || '0 B'}
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">Auto-refreshes every 5s</div>
            </div>
          </div>

          {/* Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Cpu className="w-4 h-4 text-slate-700" />
              <span>
                Cached GET requests Neon DB ko sleep se bachate hain; write hone par cache auto-clear hota hai.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => refetchCacheStatus()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCacheFetching ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                type="button"
                disabled={flushCacheMutation.isPending || !cacheStatusData?.redis?.connected}
                onClick={() => flushCacheMutation.mutate()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{flushCacheMutation.isPending ? 'Clearing...' : 'Clear All Cache'}</span>
              </button>
            </div>
          </div>

          {/* Active Cached Keys Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Active Cached Data ({cacheStatusData?.redis?.keys?.length || 0})
              </h3>
              <span className="text-[11px] text-slate-500">Click View to inspect cached JSON</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold">
                    <th className="py-2.5 px-4">Module</th>
                    <th className="py-2.5 px-4">API Endpoint</th>
                    <th className="py-2.5 px-4">Summary</th>
                    <th className="py-2.5 px-4">Size</th>
                    <th className="py-2.5 px-4">TTL</th>
                    <th className="py-2.5 px-4 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!cacheStatusData?.redis?.keys || cacheStatusData.redis.keys.length === 0) ? (
                    <tr>
                      <td colSpan="6" className="py-8 text-center text-slate-400">
                        {cacheStatusData?.redis?.connected
                          ? 'Abhi koi key cached nahi hai. Pages open karein to yahan data dikhega.'
                          : 'Redis connected nahi hai (Docker/VPS par start karne ke baad yahan live keys dikhengi).'}
                      </td>
                    </tr>
                  ) : (
                    cacheStatusData.redis.keys.map((item) => (
                      <tr key={item.key} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-4">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800 font-bold text-[10px] uppercase">
                            {item.prefix}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-800">{item.endpoint}</td>
                        <td className="py-2.5 px-4 text-slate-600">{item.summary || '—'}</td>
                        <td className="py-2.5 px-4 text-slate-500">{(item.size_bytes / 1024).toFixed(1)} KB</td>
                        <td className="py-2.5 px-4 font-semibold text-emerald-700">{item.ttl_seconds}s</td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setPreviewKey(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold text-[11px]"
                          >
                            <Eye className="w-3 h-3" />
                            <span>View</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Live Cache Activity Log */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">
                Recent Cache Activity (Hits, Updates &amp; Invalidations)
              </h3>
              <span className="text-[11px] text-slate-500">Latest 60 events</span>
            </div>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] font-bold">
                  <tr>
                    <th className="py-2 px-4">Time</th>
                    <th className="py-2 px-4">Action</th>
                    <th className="py-2 px-4">Module</th>
                    <th className="py-2 px-4">Key / Endpoint</th>
                    <th className="py-2 px-4">Detail</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(!cacheStatusData?.redis?.recent_events || cacheStatusData.redis.recent_events.length === 0) ? (
                    <tr>
                      <td colSpan="5" className="py-6 text-center text-slate-400">
                        Abhi koi cache activity record nahi hui hai.
                      </td>
                    </tr>
                  ) : (
                    cacheStatusData.redis.recent_events.map((ev) => (
                      <tr key={ev.id} className="hover:bg-slate-50/60">
                        <td className="py-2 px-4 text-slate-500 whitespace-nowrap">
                          {new Date(ev.time).toLocaleTimeString()}
                        </td>
                        <td className="py-2 px-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              ev.action === 'HIT'
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : ev.action === 'SET'
                                ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                : 'bg-amber-50 text-amber-700 border border-amber-200'
                            }`}
                          >
                            {ev.action}
                          </span>
                        </td>
                        <td className="py-2 px-4 font-semibold uppercase text-slate-700">{ev.prefix}</td>
                        <td className="py-2 px-4 font-mono text-slate-700">{ev.key}</td>
                        <td className="py-2 px-4 text-slate-500">{ev.extra}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* JSON Preview Modal */}
          {previewKey && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
              <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Cached Data Preview</h4>
                    <p className="text-[11px] font-mono text-slate-500">{previewKey.key}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewKey(null)}
                    className="p-1 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <pre className="p-3 rounded-xl bg-slate-950 text-emerald-300 text-[11px] font-mono overflow-auto max-h-96">
                  {(() => {
                    try {
                      return JSON.stringify(JSON.parse(previewKey.preview), null, 2);
                    } catch {
                      return previewKey.preview;
                    }
                  })()}
                </pre>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
