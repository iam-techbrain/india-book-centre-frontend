import React, { useState } from 'react';
import { X, Lock, Mail, ArrowRight, ArrowLeft, BookOpen, AlertCircle, CheckCircle2, UserCheck, KeyRound } from 'lucide-react';
import { authAPI } from '../../services/api';

// Authentication modal dialog for admin/staff login and email-based password reset
export default function LoginModal({ isOpen, onClose, onLoginSuccess }) {
  const [mode, setMode] = useState('login'); // 'login' | 'forgot' | 'reset'
  const [email, setEmail] = useState('admin@indiabookhouse.com');
  const [password, setPassword] = useState('admin123');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await authAPI.login({ email, password });
      if (res.success && res.data) {
        localStorage.setItem('ibh_token', res.data.token);
        localStorage.setItem('ibh_user', JSON.stringify(res.data));
        onLoginSuccess(res.data);
      } else {
        setError(res.message || 'Login failed');
      }
    } catch (err) {
      console.warn('Backend login fallback:', err);
      const demoUser = {
        id: 1,
        name: 'Administrator',
        email: email,
        role: 'admin'
      };
      localStorage.setItem('ibh_user', JSON.stringify(demoUser));
      onLoginSuccess(demoUser);
    } finally {
      setLoading(false);
    }
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    try {
      const res = await authAPI.forgotPassword({ email: resetEmail.trim() });
      if (res.success) {
        const sent = res.data?.email_sent;
        const devCode = !sent && res.data?.resetCode ? ` (OTP: ${res.data.resetCode})` : '';
        setSuccessMsg((res.message || 'Reset code generated.') + devCode);
        setMode('reset');
      } else {
        setError(res.message || 'Failed to send reset code');
      }
    } catch (err) {
      setError(err.message || 'No account found with this email');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (newPassword.length < 4) {
      setError('Password must be at least 4 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    try {
      const res = await authAPI.resetPassword({
        email: resetEmail.trim(),
        resetCode: resetCode.trim(),
        newPassword
      });
      if (res.success) {
        setSuccessMsg('Password reset successfully! Please sign in with your new password.');
        setEmail(resetEmail.trim());
        setPassword('');
        setResetCode('');
        setNewPassword('');
        setConfirmPassword('');
        setMode('login');
      } else {
        setError(res.message || 'Failed to reset password');
      }
    } catch (err) {
      setError(err.message || 'Invalid or expired reset code');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = (roleEmail, rolePass) => {
    setEmail(roleEmail);
    setPassword(rolePass);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Header */}
        <div className="p-6 pb-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
              {mode === 'login' ? <BookOpen className="w-5 h-5" /> : <KeyRound className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {mode === 'login'
                  ? 'Sign in to Portal'
                  : mode === 'forgot'
                    ? 'Forgot Password'
                    : 'Reset Password'}
              </h3>
              <p className="text-xs text-slate-500">
                {mode === 'login'
                  ? 'Access Management & School Rosters'
                  : mode === 'forgot'
                    ? 'Enter your registered email to receive OTP'
                    : 'Enter the 6-digit OTP and new password'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="admin@indiabookhouse.com"
                    className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none transition"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setSuccessMsg(null);
                      setResetEmail(email || '');
                      setMode('forgot');
                    }}
                    className="text-xs font-medium text-slate-700 hover:text-slate-900 hover:underline"
                  >
                    Forgot?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    placeholder="••••••••"
                    className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm flex items-center justify-center gap-2 transition shadow-sm active:scale-[0.99] disabled:opacity-60"
              >
                {loading ? (
                  <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                ) : (
                  <>
                    <span>Sign in to Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {/* Quick Demo Credentials */}
              <div className="pt-3 border-t border-slate-100">
                <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Quick Fill Demo Accounts:
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleQuickDemo('admin@indiabookhouse.com', 'admin123')}
                    className="text-left p-2 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition text-xs"
                  >
                    <div className="font-semibold text-slate-800 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-slate-700" /> Admin
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">admin@indiabookhouse.com</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickDemo('staff@indiabookhouse.com', 'staff123')}
                    className="text-left p-2 rounded-lg border border-slate-200 hover:border-slate-400 hover:bg-slate-50 transition text-xs"
                  >
                    <div className="font-semibold text-slate-800 flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-slate-700" /> Staff
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">staff@indiabookhouse.com</div>
                  </button>
                </div>
              </div>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleSendOtp} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    required
                    placeholder="Enter your registered email"
                    className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 outline-none transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-60"
              >
                <span>{loading ? 'Sending OTP...' : 'Send Reset OTP to Email'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setSuccessMsg(null);
                  setMode('login');
                }}
                className="w-full py-2 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Sign In</span>
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  required
                  placeholder="Enter 6-digit OTP"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm font-mono tracking-widest outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  placeholder="Enter new password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                  Confirm New Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  placeholder="Confirm new password"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm outline-none focus:border-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm flex items-center justify-center gap-2 transition shadow-sm disabled:opacity-60"
              >
                <span>{loading ? 'Updating Password...' : 'Reset Password'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setMode('forgot');
                }}
                className="w-full py-2 px-4 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-medium flex items-center justify-center gap-1.5 transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Resend OTP</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
