import React from 'react';
import { Scale, ShieldCheck, Cpu, Code2, PenTool, FileSearch, MessageSquareText, ClipboardList, Library } from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';
import { ThemeSelectorDropdown } from './ThemeSelectorDropdown';
import { AppNavSection } from '../types';

interface LegalHeaderProps {
  onOpenCodeManual: () => void;
  activeSection?: AppNavSection;
  onSectionChange?: (section: AppNavSection) => void;
}

export const LegalHeader: React.FC<LegalHeaderProps> = ({
  onOpenCodeManual,
  activeSection = 'drafting',
  onSectionChange,
}) => {
  const { theme, isLight } = useAppTheme();

  return (
    <header
      className={`border-b sticky top-0 z-30 backdrop-blur transition-colors duration-200 ${
        isLight
          ? 'border-slate-300 bg-white/95 text-slate-900 shadow-xs'
          : theme === 'amber-crimson'
          ? 'border-[#3B2836] bg-[#0B0F19]/90 text-rose-100'
          : 'border-slate-800 bg-[#0F172A]/90 text-slate-100'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        {/* Brand & Emblem */}
        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shadow-lg transition-all duration-200 border ${
              isLight
                ? 'bg-emerald-700 text-white border-emerald-600 shadow-emerald-900/20'
                : theme === 'amber-crimson'
                ? 'bg-gradient-to-br from-rose-700 via-rose-800 to-amber-800 text-amber-200 border-rose-500/40 shadow-rose-950/60'
                : 'bg-gradient-to-br from-amber-600 via-amber-700 to-amber-900 text-amber-200 border-amber-500/30 shadow-amber-950/50'
            }`}
          >
            <Scale className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1
                className={`text-lg font-bold tracking-wider uppercase transition-colors duration-200 ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                ADHI LEGAL DRAFTING SYSTEM
              </h1>
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border flex items-center gap-1 transition-colors duration-200 ${
                  isLight
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950/80 text-rose-300 border-rose-500/40'
                    : 'bg-emerald-950/80 text-emerald-300 border-emerald-500/40'
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                JDIH STANDAR
              </span>
            </div>
            <p
              className={`text-xs font-medium transition-colors duration-200 ${
                isLight ? 'text-slate-600' : 'text-slate-400'
              }`}
            >
              Sektor Kesehatan Daerah: Harmonisasi UU No. 17/2023 &amp; PP No. 28/2024
            </p>
          </div>
        </div>

        {/* Status & Action Hub */}
        <div className="flex items-center gap-2.5 flex-wrap self-end md:self-center">
          {/* Global Theme Selector Dropdown Menu */}
          <ThemeSelectorDropdown />

          <div
            className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-xs transition-colors duration-200 ${
              isLight
                ? 'bg-slate-100 border-slate-300 text-slate-700'
                : theme === 'amber-crimson'
                ? 'bg-[#151A27] border-[#3B2836] text-rose-200'
                : 'bg-slate-900 border-slate-800 text-slate-300'
            }`}
          >
            <Cpu
              className={`w-3.5 h-3.5 ${
                isLight
                  ? 'text-emerald-600'
                  : theme === 'amber-crimson'
                  ? 'text-rose-400'
                  : 'text-cyan-400'
              }`}
            />
            <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>Model:</span>
            <span
              className={`font-semibold ${
                isLight
                  ? 'text-slate-900'
                  : theme === 'amber-crimson'
                  ? 'text-rose-300'
                  : 'text-cyan-300'
              }`}
            >
              gemini-3.5-flash-lite
            </span>
          </div>

          <button
            onClick={onOpenCodeManual}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all duration-200 cursor-pointer shadow-sm ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/70 hover:bg-rose-900 text-rose-200 border-rose-700/50'
                : 'bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 border-indigo-700/50'
            }`}
            title="Lihat petunjuk teknis integrasi API Express & Gemini SDK"
          >
            <Code2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Manual Integrasi API</span>
            <span className="sm:hidden">API</span>
          </button>
        </div>
      </div>

      {/* Primary Workspace Navigation Bar */}
      {onSectionChange && (
        <nav
          aria-label="Navigasi Utama"
          className={`border-t transition-colors duration-200 ${
            isLight
              ? 'border-slate-200 bg-slate-50/90'
              : theme === 'amber-crimson'
              ? 'border-[#2E202B] bg-[#0D111C]/90'
              : 'border-slate-800/80 bg-slate-950/60'
          }`}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto">
            {(
              [
                {
                  id: 'drafting' as AppNavSection,
                  label: 'Perancang Regulasi (Drafting)',
                  shortLabel: 'Drafting',
                  icon: PenTool,
                  badge: null,
                },
                {
                  id: 'analyzer' as AppNavSection,
                  label: 'Legislative Draft Analyzer',
                  shortLabel: 'Draft Analyzer',
                  icon: FileSearch,
                  badge: null,
                },
                {
                  id: 'legal-opinion' as AppNavSection,
                  label: 'Legal Opinion',
                  shortLabel: 'Legal Opinion',
                  icon: MessageSquareText,
                  badge: null,
                },
                {
                  id: 'telaahan-staf' as AppNavSection,
                  label: 'Telaahan Staf',
                  shortLabel: 'Telaahan Staf',
                  icon: ClipboardList,
                  badge: null,
                },
                {
                  id: 'pustaka-regulasi' as AppNavSection,
                  label: 'Pustaka Regulasi',
                  shortLabel: 'Pustaka',
                  icon: Library,
                  badge: 'BARU',
                },
              ]
            ).map((item) => {
              const Icon = item.icon;
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSectionChange(item.id)}
                  className={`relative flex items-center gap-2 px-3.5 py-2.5 text-xs font-bold whitespace-nowrap transition-colors duration-200 cursor-pointer border-b-2 ${
                    isActive
                      ? isLight
                        ? 'border-emerald-700 text-emerald-800 bg-white'
                        : theme === 'amber-crimson'
                        ? 'border-rose-500 text-amber-300 bg-rose-950/25'
                        : 'border-emerald-400 text-emerald-300 bg-slate-900/70'
                      : isLight
                      ? 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      : 'border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-900/40'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{item.label}</span>
                  <span className="sm:hidden">{item.shortLabel}</span>
                  {item.badge && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider border ${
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
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </header>
  );
};

