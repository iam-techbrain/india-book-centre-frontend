import React, { useState, useEffect, useRef } from 'react';
import {
  ExternalLink,
  Shield,
  Menu,
  Download,
  Settings,
  User,
  LogOut,
  Home,
  ChevronDown,
  PanelLeft,
  X,
  Sun,
  Moon
} from 'lucide-react';
import PwaInstallModal from '../common/PwaInstallModal';
import { useAppBranding } from '../../config/appConfig';

// Shadcn-inspired portal top header with breadcrumb and user account dropdown
export default function Header({
  currentView,
  user,
  onToggleMobileMenu,
  onToggleSidebar,
  onNavigate,
  onGoHome,
  onLogout
}) {
  const { appName: APP_NAME, appShortName } = useAppBranding();
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('ibc_theme') || 'light';
    } catch {
      return 'light';
    }
  });
  const dropdownRef = useRef(null);

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('ibc_theme', theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      setIsInstalled(true);
      return;
    }

    const onInstalled = () => setIsInstalled(true);
    window.addEventListener('pwa-installed', onInstalled);
    return () => window.removeEventListener('pwa-installed', onInstalled);
  }, []);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [menuOpen]);

  const handleInstallClick = async () => {
    setMenuOpen(false);
    if (window.deferredPWAInstallPrompt) {
      window.deferredPWAInstallPrompt.prompt();
      const { outcome } = await window.deferredPWAInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        window.deferredPWAInstallPrompt = null;
        setIsInstalled(true);
      }
    } else {
      setShowInstallModal(true);
    }
  };

  const getBreadcrumb = () => {
    switch (currentView) {
      case 'dashboard':
        return 'Dashboard';
      case 'books':
        return 'Warehouse Management';
      case 'bundles':
        return 'School Management • Bundles';
      case 'reports':
      case 'school-books-report':
        return 'Reports Management';
      case 'universal-reports':
        return 'Universal Reports';
      case 'school-dispatch':
      case 'schools':
        return 'School Management';
      case 'students':
        return 'Manage Students';
      case 'users':
      case 'settings':
        return 'Setting Management';
      case 'masters-all':
      case 'masters':
        return 'Master Data';
      case 'masters-item-types':
        return 'Master / Item Types';
      case 'masters-classes':
        return 'Master / Classes';
      case 'masters-subjects':
        return 'Master / Subjects';
      case 'masters-publishers':
        return 'Master / Publishers';
      case 'masters-boards':
        return 'Master / Board Types';
      case 'masters-curriculums':
        return 'Master / Curriculums';
      default:
        return 'Portal';
    }
  };

  const userInitial = user?.name ? user.name[0].toUpperCase() : 'A';

  return (
    <header className="h-14 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-3 sm:px-5 flex items-center justify-between shrink-0 sticky top-0 z-30">
      {/* Left: Sidebar Trigger + Divider + Breadcrumb */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100 md:hidden transition"
          aria-label="Toggle Navigation Menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="hidden md:inline-flex items-center justify-center w-8 h-8 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition"
            title="Toggle Sidebar"
          >
            <PanelLeft className="w-4 h-4" />
          </button>
        )}

        <div className="h-4 w-px bg-slate-200 hidden sm:block" />

        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-slate-900 leading-none truncate">
              {getBreadcrumb()}
            </h2>
            <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-medium border border-slate-200/80">
              {appShortName}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 hidden sm:block truncate mt-0.5">
            {APP_NAME} &bull; Multi-School Portal
          </p>
        </div>
      </div>

      {/* Right: Theme Toggle + User Account Dropdown */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition shrink-0"
          title={theme === 'dark' ? 'Switch to White (Light) Mode' : 'Switch to Black (Dark) Mode'}
          aria-label="Toggle Theme"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex items-center gap-2 h-9 px-2.5 rounded-lg border border-slate-200/80 bg-white hover:bg-slate-50 transition text-left focus:outline-none focus:ring-2 focus:ring-slate-900/10"
        >
          <div className="w-6 h-6 rounded-full bg-slate-900 text-white flex items-center justify-center font-semibold text-[11px] shrink-0">
            {userInitial}
          </div>
          <div className="hidden sm:block leading-none">
            <div className="text-xs font-semibold text-slate-900 leading-none">{user?.name || 'Administrator'}</div>
            <div className="text-[10px] text-slate-500 capitalize flex items-center gap-0.5 mt-0.5 leading-none">
              <Shield className="w-2.5 h-2.5 text-slate-400" />
              <span>{user?.role || 'Admin'}</span>
            </div>
          </div>
          <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${menuOpen ? 'rotate-180' : ''}`} />
        </button>

        {/* Shadcn-style Dropdown Menu */}
        {menuOpen && (
          <div className="absolute right-0 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg z-50 animate-in fade-in zoom-in-95 duration-100">
            {/* User Header */}
            <div className="px-2.5 py-2 border-b border-slate-100 mb-1">
              <div className="text-xs font-semibold text-slate-900 truncate">{user?.name || 'Administrator'}</div>
              <div className="text-[11px] text-slate-500 truncate">{user?.email || 'admin@indiabookhouse.com'}</div>
            </div>

            {/* Menu Items */}
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setProfileModalOpen(true);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
            >
              <User className="w-3.5 h-3.5 text-slate-500" />
              <span>Profile</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (onNavigate) onNavigate('settings');
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
            >
              <Settings className="w-3.5 h-3.5 text-slate-500" />
              <span>App Settings</span>
            </button>

            {!isInstalled && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
              >
                <Download className="w-3.5 h-3.5 text-emerald-600" />
                <span>Install App</span>
              </button>
            )}

            <a
              href="/docs"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
            >
              <span className="flex items-center gap-2.5">
                <ExternalLink className="w-3.5 h-3.5 text-slate-500" />
                <span>Swagger Docs</span>
              </span>
            </a>

            <button
              type="button"
              onClick={() => {
                toggleTheme();
                setMenuOpen(false);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-slate-500" />
                  <span>White Mode (Light)</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-500" />
                  <span>Black Mode (Dark)</span>
                </>
              )}
            </button>

            <div className="my-1 border-t border-slate-100" />

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (onGoHome) onGoHome();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition"
            >
              <Home className="w-3.5 h-3.5 text-slate-500" />
              <span>Landing Page</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                if (onLogout) onLogout();
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-xs font-medium text-red-600 hover:bg-red-50 transition"
            >
              <LogOut className="w-3.5 h-3.5 text-red-500" />
              <span>Logout</span>
            </button>
          </div>
        )}
        </div>
      </div>

      {/* Profile Summary Modal */}
      {profileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-xl border border-slate-200 shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-slate-900 text-white flex items-center justify-center font-semibold text-sm">
                  {userInitial}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">{user?.name || 'Administrator'}</h3>
                  <p className="text-[11px] text-slate-500 capitalize">{user?.role || 'Admin'} Account</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Email</span>
                <span className="font-medium text-slate-900">{user?.email || 'admin@indiabookhouse.com'}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500">Active Branding</span>
                <span className="font-medium text-slate-900">{APP_NAME}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-slate-500">Assigned School</span>
                <span className="font-medium text-slate-900">{user?.assigned_school_name || 'All Schools'}</span>
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setProfileModalOpen(false)}
                className="px-3.5 py-1.5 rounded-md bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PWA Install Guide Modal */}
      <PwaInstallModal isOpen={showInstallModal} onClose={() => setShowInstallModal(false)} />
    </header>
  );
}
