'use client';

import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  BrainCircuit,
  Map as MapIcon,
  Database,
  BarChart3,
  BellRing,
  BookOpen,
  Users,
  Activity,
  History,
  HelpCircle,
  Menu,
  X,
  ChevronDown,
  Sun,
  Moon,
} from 'lucide-react';

export type EcosystemSectionId =
  | 'overview'
  | 'ai'
  | 'map'
  | 'datacenter'
  | 'stats'
  | 'emergency'
  | 'docs'
  | 'iot'
  | 'alerts'
  | 'history'
  | 'guide'
  | 'citizen';

interface NavigationBarProps {
  activeSection: EcosystemSectionId;
  onSelectSection: (section: EcosystemSectionId) => void;
  activeAlertCount?: number;
}

const PRIMARY_NAV_ITEMS: Array<{
  id: EcosystemSectionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Research Overview', shortLabel: 'Overview', icon: LayoutDashboard },
  { id: 'ai', label: 'AI Research Lab', shortLabel: 'AI Lab', icon: BrainCircuit },
  { id: 'map', label: 'Research GIS', shortLabel: 'GIS', icon: MapIcon },
  { id: 'datacenter', label: 'Data Center', shortLabel: 'Data', icon: Database },
  { id: 'stats', label: 'Research Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'emergency', label: 'Emergency Center', shortLabel: 'Emergency', icon: BellRing },
  { id: 'docs', label: 'Research Documentation', shortLabel: 'Docs', icon: BookOpen },
];

const UTILITY_ITEMS: Array<{
  id: EcosystemSectionId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'citizen', label: 'Chế độ Người dân', icon: Users },
  { id: 'iot', label: 'Trạm Quan trắc IoT (Demo)', icon: Activity },
  { id: 'alerts', label: 'Trung tâm Cảnh báo', icon: BellRing },
  { id: 'history', label: 'Lịch sử Cảnh báo', icon: History },
  { id: 'guide', label: 'Hướng dẫn Sử dụng', icon: HelpCircle },
];

export const NavigationBar: React.FC<NavigationBarProps> = ({
  activeSection,
  onSelectSection,
  activeAlertCount = 0,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [utilityOpen, setUtilityOpen] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = window.localStorage.getItem('easup_theme_mode');
    if (saved === 'dark') {
      document.documentElement.classList.add('dark-theme');
      setIsDarkMode(true);
    }
  }, []);

  const toggleThemeMode = () => {
    const next = !isDarkMode;
    setIsDarkMode(next);
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark-theme', next);
    }
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('easup_theme_mode', next ? 'dark' : 'light');
    }
  };

  const handleSelect = (id: EcosystemSectionId) => {
    onSelectSection(id);
    setMobileOpen(false);
    setUtilityOpen(false);
  };

  const isUtilityActive = UTILITY_ITEMS.some((u) => u.id === activeSection);

  return (
    <nav
      aria-label="Điều hướng EASUP RESEARCH"
      className="bg-gradient-to-r from-[#14532D] via-[#0B4F6C] to-[#0A4393] text-white border-b border-white/15 shadow-sm sticky top-0 z-[600]"
    >
      <div className="max-w-7xl mx-auto px-2 sm:px-4">
        <div className="flex items-center justify-between h-11 gap-2">
          {/* Desktop 7 Primary Research Items */}
          <div className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0A4393] shadow-sm font-bold'
                      : 'text-white/90 hover:bg-white/15 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'emergency' && activeAlertCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[9px] font-black bg-rose-600 text-white">
                      {activeAlertCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Mobile Toggle + Current Label */}
          <div className="flex lg:hidden items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
              aria-label="Mở menu điều hướng"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <span className="text-xs font-bold truncate">
              {PRIMARY_NAV_ITEMS.find((n) => n.id === activeSection)?.label ||
                UTILITY_ITEMS.find((u) => u.id === activeSection)?.label ||
                'Research Overview'}
            </span>
          </div>

          {/* Right Theme Toggle, Utility Dropdown & Quick Citizen Mode */}
          <div className="relative flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleThemeMode}
              className="px-2 sm:px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer bg-white/15 hover:bg-white/25 text-white border border-white/25"
              title={isDarkMode ? 'Chuyển sang Nền Sáng' : 'Chuyển sang Nền Tối'}
              aria-label={isDarkMode ? 'Chuyển sang Nền Sáng' : 'Chuyển sang Nền Tối'}
            >
              {isDarkMode ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">Sáng</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-sky-200 shrink-0" />
                  <span className="hidden sm:inline">Tối</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSelect('citizen')}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                activeSection === 'citizen'
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Người dân</span>
            </button>

            <button
              type="button"
              onClick={() => setUtilityOpen((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 cursor-pointer border border-white/25 ${
                isUtilityActive ? 'bg-white text-[#0A4393] font-bold' : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              <span>Tiện ích</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>

            {utilityOpen && (
              <div className="absolute right-0 top-11 w-56 bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 py-1.5 z-[650]">
                {UTILITY_ITEMS.map((u) => {
                  const Icon = u.icon;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => handleSelect(u.id)}
                      className={`w-full px-3 py-2 text-xs font-semibold flex items-center gap-2 text-left cursor-pointer hover:bg-[#F0F5FC] ${
                        activeSection === u.id ? 'bg-[#F0F5FC] text-[#0A4393] font-bold' : ''
                      }`}
                    >
                      <Icon className="w-4 h-4 text-[#14532D]" />
                      <span>{u.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden pb-3 pt-1 space-y-2 border-t border-white/15">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {PRIMARY_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    className={`px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 text-left cursor-pointer ${
                      isActive ? 'bg-white text-[#0A4393] font-bold' : 'bg-white/10 text-white hover:bg-white/20'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.shortLabel}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-white/15">
              {UTILITY_ITEMS.map((u) => {
                const Icon = u.icon;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => handleSelect(u.id)}
                    className="px-2.5 py-1.5 rounded-lg text-[11px] bg-white/10 text-white hover:bg-white/20 flex items-center gap-1.5 text-left cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{u.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};
