import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
  BookOpen,
  Code2,
  Palette,
  Info,
  ShieldCheck,
  ChevronDown,
  ChevronRight,
  X,
} from 'lucide-react';
import { useAppTheme, AppTheme } from '../context/ThemeContext';
import { AppNavSection } from '../types';
import { NAVIGATION_MODULES, NavigationModuleItem } from '../data/navigationModules';
import { AdhiLexiaLogo } from './AdhiLexiaLogo';

interface DashboardSidebarProps {
  activeSection: AppNavSection;
  onSectionChange: (section: AppNavSection) => void;
  onBackToHome: () => void;
  onOpenGuide: () => void;
  onOpenCodeManual: () => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  activeSection,
  onSectionChange,
  onBackToHome,
  onOpenGuide,
  onOpenCodeManual,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { theme, setTheme, presets, activePreset, isLight } = useAppTheme();

  const itemRefs = useRef<Partial<Record<AppNavSection, HTMLButtonElement | null>>>({});
  const tooltipPopoverRef = useRef<HTMLDivElement>(null);
  const hoverDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const leaveDelayRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hoveredId, setHoveredId] = useState<AppNavSection | null>(null);
  const [pinnedId, setPinnedId] = useState<AppNavSection | null>(null);
  const [isTooltipRevealed, setIsTooltipRevealed] = useState(false);
  const [isServerApiReady, setIsServerApiReady] = useState<boolean>(() =>
    Boolean(import.meta.env.VITE_GEMINI_API_KEY)
  );
  const [isAdvancedApiOpen, setIsAdvancedApiOpen] = useState<boolean>(false);
  const [tooltipCoords, setTooltipCoords] = useState<{
    top: number;
    left: number;
    width: number;
    side: 'right' | 'bottom';
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        const serverReady = Boolean(data.apiConfigured);
        const clientReady = Boolean(import.meta.env.VITE_GEMINI_API_KEY);
        setIsServerApiReady(serverReady || clientReady);
      })
      .catch(() => {
        if (!active) return;
        setIsServerApiReady(Boolean(import.meta.env.VITE_GEMINI_API_KEY));
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleId = pinnedId ?? hoveredId;
  const visibleModule: NavigationModuleItem | null = visibleId
    ? NAVIGATION_MODULES.find((m) => m.id === visibleId) || null
    : null;

  const clearTimers = useCallback(() => {
    if (hoverDelayRef.current) {
      clearTimeout(hoverDelayRef.current);
      hoverDelayRef.current = null;
    }
    if (leaveDelayRef.current) {
      clearTimeout(leaveDelayRef.current);
      leaveDelayRef.current = null;
    }
  }, []);

  const updateTooltipPosition = useCallback((id: AppNavSection) => {
    const btn = itemRefs.current[id];
    if (!btn || typeof window === 'undefined') return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(336, Math.max(268, vw - 24));

    // Pada layar desktop (>= 1024px) tampilkan melayang di kanan sidebar; pada layar sempit tampilkan di bawah tombol aman di dalam viewport
    if (vw >= 1024 && rect.right + 12 + width <= vw - 12) {
      const top = Math.max(12, Math.min(rect.top - 4, vh - 210));
      setTooltipCoords({
        top,
        left: rect.right + 10,
        width,
        side: 'right',
      });
    } else {
      const left = Math.max(12, Math.min(rect.left + 8, vw - width - 12));
      const top = Math.max(12, Math.min(rect.bottom + 8, vh - 200));
      setTooltipCoords({
        top,
        left,
        width,
        side: 'bottom',
      });
    }
  }, []);

  const scheduleHoverOpen = useCallback(
    (id: AppNavSection) => {
      clearTimers();
      hoverDelayRef.current = setTimeout(() => {
        updateTooltipPosition(id);
        setHoveredId(id);
      }, 150);
    },
    [clearTimers, updateTooltipPosition]
  );

  const scheduleHoverClose = useCallback((id: AppNavSection) => {
    if (hoverDelayRef.current) {
      clearTimeout(hoverDelayRef.current);
      hoverDelayRef.current = null;
    }
    if (leaveDelayRef.current) {
      clearTimeout(leaveDelayRef.current);
    }
    leaveDelayRef.current = setTimeout(() => {
      setHoveredId((prev) => (prev === id ? null : prev));
    }, 90);
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    if (!visibleId) {
      setTooltipCoords(null);
      setIsTooltipRevealed(false);
      return;
    }
    updateTooltipPosition(visibleId);
    setIsTooltipRevealed(false);
    const rafId = requestAnimationFrame(() => setIsTooltipRevealed(true));
    const handleReposition = () => updateTooltipPosition(visibleId);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [visibleId, updateTooltipPosition]);

  useEffect(() => {
    if (!pinnedId) return;
    const handleOutside = (e: PointerEvent) => {
      const target = e.target as Node | null;
      const btn = itemRefs.current[pinnedId];
      if (
        (tooltipPopoverRef.current && target && tooltipPopoverRef.current.contains(target)) ||
        (btn && target && btn.contains(target))
      ) {
        return;
      }
      setPinnedId(null);
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPinnedId(null);
        setHoveredId(null);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [pinnedId]);

  const cycleTheme = () => {
    const order: AppTheme[] = ['default-dark', 'light-judicial', 'amber-crimson'];
    const next = order[(order.indexOf(theme) + 1) % order.length];
    setTheme(next);
  };

  const renderSidebarBody = (collapsed: boolean, mobileMode: boolean) => (
    <div
      className={`h-full flex flex-col border-r transition-colors duration-200 ${
        isLight
          ? 'bg-white border-slate-300 text-slate-900'
          : theme === 'amber-crimson'
          ? 'bg-[#0F131F] border-[#3B2836] text-slate-100'
          : 'bg-slate-950 border-slate-800 text-slate-100'
      }`}
    >
      {/* Top: Brand Lockup + Collapse / Mobile Close + Back to Beranda */}
      <div
        className={`p-3 border-b space-y-2.5 shrink-0 ${
          isLight
            ? 'border-slate-200 bg-slate-50/70'
            : theme === 'amber-crimson'
            ? 'border-[#3B2836] bg-[#14101C]'
            : 'border-slate-800/90 bg-slate-900/40'
        }`}
      >
        <div
          className={`flex items-center ${
            collapsed ? 'justify-center flex-col gap-2' : 'justify-between gap-2'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AdhiLexiaLogo size={34} className="shrink-0" />
            {!collapsed && (
              <div className="min-w-0 leading-tight">
                <div
                  className={`text-sm font-bold tracking-wider uppercase truncate ${
                    isLight ? 'text-slate-900' : 'text-slate-50'
                  }`}
                  style={{ fontFamily: "'Cinzel', serif" }}
                >
                  ADHI LEXIA
                </div>
                <div
                  className={`text-[10px] truncate ${
                    isLight ? 'text-slate-500' : 'text-slate-400'
                  }`}
                >
                  Legal Expert &amp; AI
                </div>
              </div>
            )}
          </div>

          {mobileMode ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Tutup menu navigasi"
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isLight
                  ? 'text-slate-600 hover:bg-slate-200'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar (Perluas Area Editor)'}
              aria-label={collapsed ? 'Perluas Sidebar' : 'Ciutkan Sidebar'}
              className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                isLight
                  ? 'bg-white hover:bg-slate-100 text-slate-600 border-slate-300'
                  : theme === 'amber-crimson'
                  ? 'bg-[#171B2A] hover:bg-rose-950/60 text-slate-300 border-[#3B2836]'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Back to Landing Page Button */}
        <button
          type="button"
          onClick={() => {
            clearTimers();
            setHoveredId(null);
            setPinnedId(null);
            onBackToHome();
            if (mobileMode) onCloseMobile();
          }}
          title="Kembali ke Halaman Beranda Utama"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-start px-3'
          } gap-2 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
            isLight
              ? 'bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 border-slate-300'
              : theme === 'amber-crimson'
              ? 'bg-[#151A27] hover:bg-rose-950/50 text-amber-200 border-[#3B2836]'
              : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span className="truncate">Kembali ke Beranda</span>}
        </button>
      </div>

      {/* Middle: 5 Main Module Navigation Links */}
      <nav
        aria-label="Navigasi Modul Workspace"
        className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1"
      >
        {!collapsed && (
          <div
            className={`px-2 pb-1.5 text-[10px] font-bold uppercase tracking-wider ${
              isLight ? 'text-slate-500' : 'text-slate-500'
            }`}
          >
            Menu Modul Utama
          </div>
        )}

        {NAVIGATION_MODULES.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          const isTooltipOpen = visibleId === item.id;

          return (
            <button
              key={item.id}
              ref={(el) => {
                if (!mobileMode || isMobileOpen) {
                  itemRefs.current[item.id] = el;
                }
              }}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              aria-describedby={isTooltipOpen ? `sidebar-nav-tooltip-${item.id}` : undefined}
              onClick={() => {
                clearTimers();
                setPinnedId(null);
                setHoveredId(null);
                onSectionChange(item.id);
                if (mobileMode) onCloseMobile();
              }}
              onMouseEnter={() => scheduleHoverOpen(item.id)}
              onMouseLeave={() => scheduleHoverClose(item.id)}
              onFocus={() => {
                clearTimers();
                updateTooltipPosition(item.id);
                setHoveredId(item.id);
              }}
              onBlur={() => setHoveredId((prev) => (prev === item.id ? null : prev))}
              className={`w-full flex items-center ${
                collapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-2.5 py-2.5'
              } gap-1.5 rounded-xl border text-left text-xs font-semibold transition-all duration-150 cursor-pointer ${
                isActive
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-500/70 text-emerald-900 shadow-xs'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/55 border-rose-500/60 text-amber-200 shadow-xs'
                    : 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300 shadow-xs'
                  : isLight
                  ? 'border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                  : theme === 'amber-crimson'
                  ? 'border-transparent text-slate-300 hover:bg-[#181C2B] hover:text-white'
                  : 'border-transparent text-slate-400 hover:bg-slate-900 hover:text-slate-100'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive
                      ? isLight
                        ? 'text-emerald-700'
                        : theme === 'amber-crimson'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                      : ''
                  }`}
                />
                {!collapsed && (
                  <span className="whitespace-nowrap leading-snug">{item.label}</span>
                )}
              </div>

              {!collapsed && (
                <div className="flex items-center gap-1 shrink-0">
                  {item.badge && (
                    <span
                      className={`text-[8.5px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider leading-none border ${
                        isLight
                          ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                          : theme === 'amber-crimson'
                          ? 'bg-rose-950 text-amber-300 border-rose-500/40'
                          : 'bg-amber-950/80 text-amber-300 border-amber-500/40'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                  <span
                    aria-label={`Informasi fitur ${item.tooltipTitle}`}
                    onMouseEnter={() => scheduleHoverOpen(item.id)}
                    onClick={(e) => {
                      e.stopPropagation();
                      clearTimers();
                      updateTooltipPosition(item.id);
                      setPinnedId((prev) => (prev === item.id ? null : item.id));
                    }}
                    className={`inline-flex items-center justify-center rounded-full p-0.5 cursor-help transition-colors ${
                      isActive
                        ? isLight
                          ? 'text-emerald-700/80 hover:text-emerald-900'
                          : theme === 'amber-crimson'
                          ? 'text-amber-300/80 hover:text-amber-200'
                          : 'text-emerald-300/80 hover:text-emerald-200'
                        : isLight
                        ? 'text-slate-400 hover:text-emerald-700'
                        : 'text-slate-500 hover:text-emerald-300'
                    }`}
                  >
                    <Info className="w-3.5 h-3.5" />
                  </span>
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Quick Theme Preset Switcher + Panduan Penggunaan + Manual Integrasi API */}
      <div
        className={`p-3 border-t space-y-2 shrink-0 ${
          isLight
            ? 'border-slate-200 bg-slate-50/70'
            : theme === 'amber-crimson'
            ? 'border-[#3B2836] bg-[#14101C]'
            : 'border-slate-800/90 bg-slate-900/40'
        }`}
      >
        {/* Theme Selector (3 Preset) */}
        {collapsed ? (
          <button
            type="button"
            onClick={cycleTheme}
            title={`Tema Aktif: ${activePreset.name} (Klik untuk ganti preset)`}
            className={`w-full flex items-center justify-center p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
              isLight
                ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-[#171B2A] hover:bg-rose-950/50 text-amber-200 border-[#3B2836]'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
            }`}
          >
            <Palette className="w-4 h-4" />
          </button>
        ) : (
          <div
            className={`p-2 rounded-xl border space-y-1.5 ${
              isLight
                ? 'bg-white border-slate-200'
                : theme === 'amber-crimson'
                ? 'bg-[#151A27] border-[#3B2836]'
                : 'bg-slate-900/80 border-slate-800'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] px-0.5">
              <span
                className={`inline-flex items-center gap-1 font-bold uppercase tracking-wider ${
                  isLight ? 'text-slate-600' : 'text-slate-400'
                }`}
              >
                <Palette className="w-3 h-3" />
                Tema
              </span>
              <span
                className={`font-semibold truncate max-w-[130px] ${
                  isLight
                    ? 'text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {activePreset.name}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {presets.map((preset) => {
                const active = preset.id === theme;
                const shortLabel =
                  preset.id === 'default-dark'
                    ? 'Dark'
                    : preset.id === 'light-judicial'
                    ? 'Light'
                    : 'Amber';
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setTheme(preset.id)}
                    title={`${preset.name} — ${preset.tagline}`}
                    className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[10px] font-bold border transition-all cursor-pointer ${
                      active
                        ? isLight
                          ? 'bg-emerald-700 text-white border-emerald-700 shadow-xs'
                          : theme === 'amber-crimson'
                          ? 'bg-rose-700 text-amber-100 border-rose-500 shadow-xs'
                          : 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                        : isLight
                        ? 'bg-slate-50 hover:bg-slate-100 text-slate-600 border-slate-200'
                        : theme === 'amber-crimson'
                        ? 'bg-[#0F131F] hover:bg-[#1C2133] text-slate-400 border-[#2D2230]'
                        : 'bg-slate-950/70 hover:bg-slate-800 text-slate-400 border-slate-800'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0 border border-black/20"
                      style={{ backgroundColor: preset.accentBtnHex }}
                    />
                    <span>{shortLabel}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quick Action: Panduan Penggunaan */}
        <button
          type="button"
          onClick={() => {
            onOpenGuide();
            if (mobileMode) onCloseMobile();
          }}
          title="Panduan Penggunaan ADHI LEXIA"
          className={`w-full flex items-center ${
            collapsed ? 'justify-center px-2' : 'justify-start px-3'
          } gap-2 py-2 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
            isLight
              ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
              : theme === 'amber-crimson'
              ? 'bg-[#151A27] hover:bg-rose-950/50 text-slate-200 border-[#3B2836]'
              : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-800'
          }`}
        >
          <BookOpen className="w-3.5 h-3.5 shrink-0" />
          {!collapsed && <span className="truncate">Panduan Penggunaan</span>}
        </button>

        {/* Status Koneksi API Server (Netral) + Pengaturan Lanjutan Terlipat */}
        {collapsed ? (
          <button
            type="button"
            onClick={() => {
              onOpenCodeManual();
              if (mobileMode) onCloseMobile();
            }}
            title={
              isServerApiReady
                ? 'API Terhubung (Server) — Pengaturan Lanjutan'
                : 'Manual Integrasi API (Pengaturan Lanjutan)'
            }
            className={`w-full flex items-center justify-center p-2 rounded-lg border text-xs transition-colors cursor-pointer ${
              isLight
                ? 'bg-slate-100/80 hover:bg-slate-200/70 text-slate-600 border-slate-200'
                : theme === 'amber-crimson'
                ? 'bg-[#151A27] hover:bg-[#1E2435] text-slate-400 border-[#2D2230]'
                : 'bg-slate-900/70 hover:bg-slate-800/80 text-slate-400 border-slate-800'
            }`}
          >
            <ShieldCheck
              className={`w-3.5 h-3.5 shrink-0 ${
                isServerApiReady
                  ? isLight
                    ? 'text-emerald-700'
                    : 'text-emerald-400/80'
                  : ''
              }`}
            />
          </button>
        ) : (
          <div className="space-y-1.5">
            {isServerApiReady ? (
              <div
                className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg border text-[13px] ${
                  isLight
                    ? 'bg-slate-100/80 text-slate-700 border-slate-200'
                    : theme === 'amber-crimson'
                    ? 'bg-[#151A27]/80 text-slate-300 border-[#2D2230]'
                    : 'bg-slate-900/60 text-slate-300 border-slate-800'
                }`}
                title="Kunci API telah dikonfigurasi secara aman di sisi server"
              >
                <span className="inline-flex items-center gap-2 min-w-0">
                  <ShieldCheck
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isLight ? 'text-emerald-700' : 'text-emerald-400/85'
                    }`}
                  />
                  <span className="truncate font-medium">API Terhubung (Server)</span>
                </span>
              </div>
            ) : (
              <div
                className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[13px] ${
                  isLight
                    ? 'bg-slate-100/80 text-slate-600 border-slate-200'
                    : theme === 'amber-crimson'
                    ? 'bg-[#151A27]/80 text-slate-400 border-[#2D2230]'
                    : 'bg-slate-900/60 text-slate-400 border-slate-800'
                }`}
              >
                <Code2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Koneksi API Server</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsAdvancedApiOpen((prev) => !prev)}
              aria-expanded={isAdvancedApiOpen}
              className={`w-full flex items-center justify-between px-2 py-1 rounded-md text-[12px] transition-colors cursor-pointer ${
                isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <span>Pengaturan Lanjutan (Opsional)</span>
              {isAdvancedApiOpen ? (
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 shrink-0" />
              )}
            </button>

            {isAdvancedApiOpen && (
              <button
                type="button"
                onClick={() => {
                  onOpenCodeManual();
                  if (mobileMode) onCloseMobile();
                }}
                title="Manual Integrasi API (Override Key)"
                className={`w-full flex items-center justify-start px-3 py-2 gap-2 rounded-lg border text-[13px] font-medium transition-colors cursor-pointer ${
                  isLight
                    ? 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                    : theme === 'amber-crimson'
                    ? 'bg-[#151A27] hover:bg-[#1E2435] text-slate-300 border-[#3B2836]'
                    : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Code2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Manual Integrasi API (Override Key)</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 z-30 transition-[width] duration-200 ${
          isCollapsed ? 'w-[74px]' : 'w-[298px]'
        }`}
      >
        {renderSidebarBody(isCollapsed, false)}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-[300px] max-w-[88vw] h-full shadow-2xl">
            {renderSidebarBody(false, true)}
          </aside>
        </div>
      )}

      {/* Custom Descriptive Tooltip Portal */}
      {typeof document !== 'undefined' &&
        visibleModule &&
        tooltipCoords &&
        createPortal(
          <div
            ref={tooltipPopoverRef}
            id={`sidebar-nav-tooltip-${visibleModule.id}`}
            role="tooltip"
            style={{
              position: 'fixed',
              top: `${tooltipCoords.top}px`,
              left: `${tooltipCoords.left}px`,
              width: `${tooltipCoords.width}px`,
            }}
            onMouseEnter={() => {
              clearTimers();
              setHoveredId(visibleModule.id);
            }}
            onMouseLeave={() => scheduleHoverClose(visibleModule.id)}
            className={`z-[9999] rounded-lg border p-3.5 shadow-lg transition-all duration-150 ease-out ${
              isTooltipRevealed ? 'opacity-100 translate-x-0' : 'opacity-0 -translate-x-1'
            } ${
              isLight
                ? 'bg-white border-slate-300 text-slate-800 shadow-slate-400/35'
                : theme === 'amber-crimson'
                ? 'bg-[#191321] border-[#5B2E43] text-slate-100 shadow-black/75'
                : 'bg-slate-900 border-slate-700 text-slate-100 shadow-black/75'
            }`}
          >
            {tooltipCoords.side === 'right' && (
              <div
                aria-hidden="true"
                className={`absolute -left-1.5 top-3.5 w-3 h-3 rotate-45 border-l border-b ${
                  isLight
                    ? 'bg-white border-slate-300'
                    : theme === 'amber-crimson'
                    ? 'bg-[#191321] border-[#5B2E43]'
                    : 'bg-slate-900 border-slate-700'
                }`}
              />
            )}
            <div className="relative flex items-center gap-1.5 mb-1.5">
              <Info
                className={`w-3.5 h-3.5 shrink-0 ${
                  isLight
                    ? 'text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              />
              <span
                className={`text-xs font-bold tracking-tight ${
                  isLight
                    ? 'text-emerald-900'
                    : theme === 'amber-crimson'
                    ? 'text-amber-200'
                    : 'text-emerald-300'
                }`}
              >
                {visibleModule.tooltipTitle}
              </span>
            </div>
            <p
              className={`relative text-[11px] leading-relaxed ${
                isLight ? 'text-slate-700' : 'text-slate-200'
              }`}
            >
              {visibleModule.tooltipDescription}
            </p>
          </div>,
          document.body
        )}
    </>
  );
};
