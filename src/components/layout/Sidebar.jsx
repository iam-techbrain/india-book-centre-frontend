import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Database,
  BookOpen,
  School,
  ChevronDown,
  ChevronRight,
  Tag,
  Bookmark,
  Layers,
  Building2,
  FileText,
  UserCog,
  Compass,
  X,
  BarChart3,
  Settings,
  Globe
} from 'lucide-react';
import { useAppBranding, LANDING_APP_NAME } from '../../config/appConfig';

// Shadcn-inspired collapsible sidebar navigation
export default function Sidebar({
  currentView,
  setCurrentView,
  onGoHome,
  isOpen = false,
  onClose,
  collapsed = false
}) {
  const { appShortName } = useAppBranding();
  const APP_NAME = LANDING_APP_NAME;
  const [mastersOpen, setMastersOpen] = useState(
    currentView.startsWith('masters-') || currentView === 'masters'
  );

  useEffect(() => {
    if (currentView.startsWith('masters')) {
      setMastersOpen(true);
    }
  }, [currentView]);

  const masterSublinks = [
    { id: 'masters-item-types', label: 'Item Types', icon: <Tag className="w-3.5 h-3.5" /> },
    { id: 'masters-classes', label: 'Classes (1-12)', icon: <Layers className="w-3.5 h-3.5" /> },
    { id: 'masters-subjects', label: 'Subjects', icon: <Bookmark className="w-3.5 h-3.5" /> },
    { id: 'masters-publishers', label: 'Authors / Publishers', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'masters-boards', label: 'Board Types', icon: <Compass className="w-3.5 h-3.5" /> },
    { id: 'masters-curriculums', label: 'Curriculums', icon: <FileText className="w-3.5 h-3.5" /> }
  ];

  const mainNav = [
    { id: 'books', label: 'Stock Management', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'schools', label: 'School Management', icon: <School className="w-4 h-4" /> },
    { id: 'reports', label: 'Reports Management', icon: <Globe className="w-4 h-4" /> },
    { id: 'settings', label: 'Setting Management', icon: <Settings className="w-4 h-4" /> }
  ];

  const handleNavClick = (viewId) => {
    setCurrentView(viewId);
    if (onClose) onClose();
  };

  return (
    <>
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 md:hidden transition-opacity duration-200"
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed md:relative inset-y-0 left-0 z-50 bg-white text-slate-700 flex flex-col shrink-0 border-r border-slate-200 select-none transition-all duration-200 ${
          collapsed ? 'md:w-16 w-64' : 'w-64'
        } ${isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}`}
      >
        {/* Brand Header */}
        <div className="h-14 px-3.5 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div
            className="flex items-center gap-2.5 cursor-pointer min-w-0"
            onClick={() => { onGoHome(); if (onClose) onClose(); }}
            title={APP_NAME}
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <h1 className="text-[13px] font-semibold text-slate-900 tracking-tight leading-tight truncate">
                  {APP_NAME}
                </h1>
                <span className="text-[10px] text-slate-500 font-medium block truncate">
                  {appShortName} &bull; Portal
                </span>
              </div>
            )}
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 md:hidden transition"
            aria-label="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          {/* Overview */}
          <div className="space-y-0.5">
            {!collapsed && (
              <div className="text-[11px] font-medium text-slate-400 px-2.5 pb-1">
                Overview
              </div>
            )}
            <button
              onClick={() => handleNavClick('dashboard')}
              title="Dashboard"
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition ${
                currentView === 'dashboard'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              } ${collapsed ? 'justify-center' : ''}`}
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">Dashboard</span>}
            </button>
          </div>

          {/* Configuration */}
          <div className="space-y-0.5">
            {!collapsed && (
              <div className="text-[11px] font-medium text-slate-400 px-2.5 pb-1">
                Configuration
              </div>
            )}
            <button
              onClick={() => {
                if (collapsed) {
                  handleNavClick('masters-all');
                } else {
                  setMastersOpen(!mastersOpen);
                  if (!currentView.startsWith('masters')) {
                    setCurrentView('masters-all');
                  }
                }
              }}
              title="Master Data"
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-[13px] font-medium transition ${
                currentView.startsWith('masters')
                  ? 'bg-slate-100 text-slate-900 font-semibold'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              } ${collapsed ? 'justify-center' : ''}`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Database className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">Master Data</span>}
              </div>
              {!collapsed && (
                mastersOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                )
              )}
            </button>

            {!collapsed && mastersOpen && (
              <div className="ml-3.5 pl-2.5 border-l border-slate-200 my-1 space-y-0.5">
                <button
                  onClick={() => handleNavClick('masters-all')}
                  className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium transition ${
                    currentView === 'masters-all' || currentView === 'masters'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <span>All 6 Masters</span>
                </button>
                {masterSublinks.map((sub) => (
                  <button
                    key={sub.id}
                    onClick={() => handleNavClick(sub.id)}
                    className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium transition ${
                      currentView === sub.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                    }`}
                  >
                    {sub.icon}
                    <span className="truncate">{sub.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Operations */}
          <div className="space-y-0.5">
            {!collapsed && (
              <div className="text-[11px] font-medium text-slate-400 px-2.5 pb-1">
                Operations
              </div>
            )}
            {mainNav.map((item) => {
              const isActive =
                currentView === item.id ||
                (item.id === 'schools' && (
                  currentView === 'bundles' ||
                  currentView === 'school-dispatch'
                )) ||
                (item.id === 'settings' && currentView === 'users');
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  title={item.label}
                  className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-[13px] font-medium transition ${
                    isActive
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  } ${collapsed ? 'justify-center' : ''}`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        </div>

        {/* Clean Shadcn Sidebar Footer */}
        <div className="p-3 border-t border-slate-200 shrink-0">
          {collapsed ? (
            <div className="w-8 h-8 mx-auto rounded-md bg-slate-100 text-slate-700 flex items-center justify-center text-[10px] font-bold">
              {appShortName}
            </div>
          ) : (
            <div className="px-2 py-1.5 rounded-md bg-slate-50 border border-slate-200/80 flex items-center justify-between">
              <div className="min-w-0">
                <div className="text-[11px] font-semibold text-slate-800 truncate">{APP_NAME}</div>
                <div className="text-[10px] text-slate-500">Multi-School Edition</div>
              </div>
              <span className="px-1.5 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-semibold text-slate-600 shrink-0">
                v1.0
              </span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
