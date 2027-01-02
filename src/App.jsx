import React, { useState, useEffect, useCallback } from 'react';
import { useIsFetching, useIsMutating, useQuery } from '@tanstack/react-query';
import { settingsAPI } from './services/api';
import { APP_NAME, LANDING_APP_NAME, setRuntimeAppBranding, useAppBranding } from './config/appConfig';
import Navbar from './components/layout/Navbar';
import LandingPage from './components/landing/LandingPage';
import LoginModal from './components/auth/LoginModal';
import Sidebar from './components/layout/Sidebar';
import Header from './components/layout/Header';
import DashboardOverview from './components/dashboard/DashboardOverview';
import MastersManager from './components/masters/MastersManager';
import BooksManager from './components/books/BooksManager';
import SchoolsManager from './components/schools/SchoolsManager';
import StudentsManager from './components/students/StudentsManager';
import UsersManager from './components/users/UsersManager';
import AppSettingsManager from './components/settings/AppSettingsManager';
import SchoolWiseBooksReport from './components/reports/SchoolWiseBooksReport';
import UniversalReports from './components/reports/UniversalReports';

// Canonical route mapping between view IDs and clean URLs
export const ROUTE_MAP = {
  landing: '/',
  dashboard: '/dashboard',
  books: '/manage-books',
  bundles: '/book-bundles',
  'school-dispatch': '/school-dispatch',
  'school-books-report': '/school-books-report',
  'reports': '/reports',
  'universal-reports': '/universal-reports',
  schools: '/manage-schools',
  students: '/manage-students',
  users: '/manage-users',
  settings: '/settings',
  'masters': '/masters',
  'masters-all': '/masters',
  'masters-item-types': '/masters/items',
  'masters-classes': '/masters/classes',
  'masters-subjects': '/masters/subjects',
  'masters-publishers': '/masters/publishers',
  'masters-boards': '/masters/boards',
  'masters-curriculums': '/masters/curriculums'
};

// Dynamic titles mapped to views using configurable APP_NAME
const VIEW_TITLES = {
  landing: `${APP_NAME} - LMS & School Book Allocation`,
  dashboard: `Dashboard & Reports | ${APP_NAME}`,
  books: `Manage Books & Inventory | ${APP_NAME}`,
  bundles: `Book Bundles & Kits | ${APP_NAME}`,
  'school-dispatch': `School Stock & Reports | ${APP_NAME}`,
  'school-books-report': `School-Wise Books Report | ${APP_NAME}`,
  'reports': `Reports Management | ${APP_NAME}`,
  'universal-reports': `Universal Reports | ${APP_NAME}`,
  schools: `Manage School | ${APP_NAME}`,
  students: `Manage Students & Checklist | ${APP_NAME}`,
  users: `Manage Staff & Users | ${APP_NAME}`,
  settings: `App Settings | ${APP_NAME}`,
  'masters': `Master Data Management | ${APP_NAME}`,
  'masters-all': `Master Data Management | ${APP_NAME}`,
  'masters-item-types': `Master / Item Types | ${APP_NAME}`,
  'masters-classes': `Master / Classes | ${APP_NAME}`,
  'masters-subjects': `Master / Subjects | ${APP_NAME}`,
  'masters-publishers': `Master / Publishers | ${APP_NAME}`,
  'masters-boards': `Master / Board Types | ${APP_NAME}`,
  'masters-curriculums': `Master / Curriculums | ${APP_NAME}`
};

// Helper to parse URL path (or hash fallback) into active view ID
export function getViewFromUrl(pathname = window.location.pathname, hash = window.location.hash) {
  let path = pathname || '';
  if (hash && hash.startsWith('#/')) {
    path = hash.substring(1);
  }
  path = path.replace(/\/+$/, '') || '/';

  if (path.startsWith('/manageschool/')) {
    return 'schools';
  }

  switch (path) {
    case '':
    case '/':
      return 'landing';
    case '/dashboard':
      return 'dashboard';
    case '/books':
    case '/manage-books':
      return 'books';
    case '/bundles':
    case '/book-bundles':
      return 'bundles';
    case '/school-dispatch':
      return 'school-dispatch';
    case '/school-books-report':
    case '/reports/school-books':
      return 'school-books-report';
    case '/reports':
      return 'reports';
    case '/universal-reports':
      return 'universal-reports';
    case '/schools':
    case '/manage-school':
    case '/manage-schools':
      return 'schools';
    case '/students':
    case '/manage-students':
      return 'students';
    case '/users':
    case '/manage-users':
      return 'users';
    case '/settings':
      return 'settings';
    case '/masters':
    case '/masters/all':
    case '/masters/items':
    case '/items':
      return 'masters-items';
    case '/masters/classes':
    case '/classes':
      return 'masters-classes';
    case '/masters/subjects':
    case '/subjects':
      return 'masters-subjects';
    case '/masters/publishers':
    case '/masters/authors':
    case '/publishers':
    case '/authors':
      return 'masters-publishers';
    case '/masters/boards':
    case '/boards':
      return 'masters-boards';
    case '/masters/curriculums':
    case '/curriculums':
      return 'masters-curriculums';
    default:
      return 'landing';
  }
}

export default function App() {
  // Initialize view directly from URL
  const [currentView, setCurrentView] = useState(() => {
    return getViewFromUrl(window.location.pathname, window.location.hash);
  });

  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const isFetching = useIsFetching();
  const isMutating = useIsMutating();
  const isGlobalBusy = isFetching > 0 || isMutating > 0;
  const { appName } = useAppBranding();

  const { data: appSettingsData } = useQuery({
    queryKey: ['app-settings'],
    queryFn: async () => {
      const res = await settingsAPI.getApp();
      return res.data || null;
    },
    staleTime: 60000
  });

  useEffect(() => {
    if (user?.assigned_branding_uid && Array.isArray(appSettingsData?.profiles)) {
      const assigned = appSettingsData.profiles.find((p) => p.uid === user.assigned_branding_uid);
      if (assigned) {
        setRuntimeAppBranding(assigned);
        return;
      }
    }
    if (user?.branding_profile?.app_name) {
      setRuntimeAppBranding(user.branding_profile);
      return;
    }
    if (appSettingsData?.app_name) {
      setRuntimeAppBranding(appSettingsData);
    }
  }, [appSettingsData, user]);

  // Check saved authentication & pre-warm backend/Neon DB on mount
  useEffect(() => {
    const apiBase = import.meta.env.VITE_API_URL || '/api';
    fetch(`${apiBase}/health`).catch(() => {});
    try {
      const savedUser = localStorage.getItem('ibh_user');
      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
    } catch (e) {
      console.warn('Failed to parse saved user', e);
    }
  }, []);

  // Update browser document.title whenever currentView or appName changes
  useEffect(() => {
    const baseTitle = VIEW_TITLES[currentView] || `${appName} - LMS`;
    document.title = baseTitle.replace(APP_NAME, appName);
  }, [currentView, appName]);

  // Navigate to a view and update browser URL
  const navigateTo = useCallback((viewId, replace = false, customPath = null) => {
    const targetPath = customPath || ROUTE_MAP[viewId] || '/dashboard';
    if (window.location.pathname !== targetPath) {
      if (replace) {
        window.history.replaceState({ view: viewId, path: targetPath }, '', targetPath);
      } else {
        window.history.pushState({ view: viewId, path: targetPath }, '', targetPath);
      }
    }
    setCurrentView(viewId);
  }, []);

  // Listen to browser Back / Forward history events (popstate)
  useEffect(() => {
    const handlePopState = () => {
      const detectedView = getViewFromUrl(window.location.pathname, window.location.hash);
      setCurrentView(detectedView);
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Sync initial URL if loaded on sub-path
  useEffect(() => {
    const detectedView = getViewFromUrl(window.location.pathname, window.location.hash);
    if (detectedView && detectedView !== 'landing') {
      const canonical = ROUTE_MAP[detectedView];
      if (canonical && window.location.pathname !== canonical) {
        window.history.replaceState({ view: detectedView }, '', canonical);
      }
    }
  }, []);

  const handleLoginSuccess = (userData) => {
    setUser(userData);
    if (userData?.branding_profile?.app_name) {
      setRuntimeAppBranding(userData.branding_profile);
    }
    setIsLoginOpen(false);
    navigateTo('dashboard');
  };

  const handleLogout = () => {
    localStorage.removeItem('ibh_token');
    localStorage.removeItem('ibh_user');
    setUser(null);
    if (appSettingsData?.app_name) {
      setRuntimeAppBranding(appSettingsData);
    }
    navigateTo('landing');
    setMobileMenuOpen(false);
  };

  const handleMasterTabChange = (tabId) => {
    const tabMap = {
      item_types: 'masters-item-types',
      classes: 'masters-classes',
      subjects: 'masters-subjects',
      authors_publishers: 'masters-publishers',
      board_types: 'masters-boards',
      curriculums: 'masters-curriculums'
    };
    const targetView = tabMap[tabId] || 'masters-item-types';
    navigateTo(targetView);
  };

  const isLoggedIn = Boolean(user);

  // If on landing page (URL: /)
  if (currentView === 'landing') {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Navbar
          onOpenLogin={() => setIsLoginOpen(true)}
          isLoggedIn={isLoggedIn}
          onGoToDashboard={() => navigateTo('dashboard')}
        />

        <LandingPage
          onOpenLogin={() => setIsLoginOpen(true)}
          onGoToDashboard={() => navigateTo('dashboard')}
          isLoggedIn={isLoggedIn}
        />

        <LoginModal
          isOpen={isLoginOpen}
          onClose={() => setIsLoginOpen(false)}
          onLoginSuccess={handleLoginSuccess}
        />
      </div>
    );
  }

  // Render Portal Active View
  const renderPortalContent = () => {
    if (currentView === 'dashboard') {
      return <DashboardOverview onNavigate={(view) => navigateTo(view)} />;
    }
    if (currentView.startsWith('masters')) {
      return <MastersManager subView={currentView} onTabChange={handleMasterTabChange} />;
    }
    if (currentView === 'books') {
      return <BooksManager />;
    }
    if (currentView === 'bundles') {
      return <SchoolsManager initialTab="bundles" onNavigate={(view) => navigateTo(view)} />;
    }
    if (currentView === 'school-dispatch') {
      return <SchoolsManager initialTab="schools" onNavigate={(view) => navigateTo(view)} />;
    }
    if (currentView === 'school-books-report') {
      return <SchoolWiseBooksReport />;
    }
    if (currentView === 'reports' || currentView === 'universal-reports') {
      return <UniversalReports />;
    }
    if (currentView === 'schools') {
      return (
        <SchoolsManager
          initialTab="schools"
          currentPath={window.location.pathname}
          onNavigate={(view, customPath) => navigateTo(view, false, customPath)}
        />
      );
    }
    if (currentView === 'students') {
      return <StudentsManager />;
    }
    if (currentView === 'users') {
      return <UsersManager />;
    }
    if (currentView === 'settings') {
      return <AppSettingsManager />;
    }
    return <DashboardOverview onNavigate={(view) => navigateTo(view)} />;
  };

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-slate-100 relative">
      {/* Global Top Loading Animation Bar */}
      {isGlobalBusy && (
        <div className="fixed top-0 left-0 right-0 z-[100] h-1 bg-blue-100 overflow-hidden pointer-events-none">
          <div className="h-full w-1/3 bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-600 rounded-full animate-top-loader" />
        </div>
      )}
      {/* Portal Sidebar (Desktop + Mobile Drawer) */}
      <Sidebar
        currentView={currentView}
        setCurrentView={navigateTo}
        onGoHome={() => navigateTo('landing')}
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        collapsed={sidebarCollapsed}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-50/60">
        <Header
          currentView={currentView}
          user={user}
          onGoHome={() => navigateTo('landing')}
          onLogout={handleLogout}
          onNavigate={(view) => navigateTo(view)}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onToggleSidebar={() => setSidebarCollapsed((prev) => !prev)}
        />

        <main className="flex-1 overflow-y-auto p-4 sm:p-6 flex flex-col">
          <div className="flex-1">
            {renderPortalContent()}
          </div>

          {/* Shadcn-style Minimal Portal Footer */}
          <footer className="mt-6 pt-3 border-t border-slate-200/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
            <div>
              &copy; {new Date().getFullYear()} <span className="font-semibold text-slate-700">{LANDING_APP_NAME}</span>. Multi-School Book Distribution Portal.
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigateTo('landing')}
                className="hover:text-slate-900 transition"
              >
                Landing Page
              </button>
              <span className="text-slate-300">&bull;</span>
              <a
                href="/docs"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-slate-900 transition"
              >
                API Docs
              </a>
            </div>
          </footer>
        </main>
      </div>

      <LoginModal
        isOpen={isLoginOpen}
        onClose={() => setIsLoginOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />
    </div>
  );
}
