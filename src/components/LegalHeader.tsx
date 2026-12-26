import React from 'react';
import { ShieldCheck, Cpu, Menu } from 'lucide-react';
import { useAppTheme } from '../context/ThemeContext';
import { AppNavSection } from '../types';
import { NAVIGATION_MODULES } from '../data/navigationModules';
import { AdhiLexiaLogo } from './AdhiLexiaLogo';

interface LegalHeaderProps {
  activeSection?: AppNavSection;
  onOpenMobileSidebar?: () => void;
}

export const LegalHeader: React.FC<LegalHeaderProps> = ({
  activeSection = 'drafting',
  onOpenMobileSidebar,
}) => {
  const { theme, isLight } = useAppTheme();
  const activeModule =
    NAVIGATION_MODULES.find((m) => m.id === activeSection) || NAVIGATION_MODULES[0];

  return (
    <header
      className={`border-b sticky top-0 z-20 backdrop-blur transition-colors duration-200 ${
        isLight
          ? 'border-slate-300 bg-white/95 text-slate-900 shadow-xs'
          : theme === 'amber-crimson'
          ? 'border-[#3B2836] bg-[#0B0F19]/90 text-rose-100'
          : 'border-slate-800 bg-[#0F172A]/90 text-slate-100'
      }`}
    >
      <div className="w-full px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
        {/* Left: Mobile Drawer Button + Slim Brand & Active Module Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMobileSidebar && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              aria-label="Buka menu navigasi samping"
              className={`lg:hidden p-2 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                isLight
                  ? 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-300'
                  : theme === 'amber-crimson'
                  ? 'bg-[#151A27] hover:bg-rose-950/60 text-amber-200 border-[#3B2836]'
                  : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
            >
              <Menu className="w-4 h-4" />
            </button>
          )}

          <div className="lg:hidden shrink-0">
            <AdhiLexiaLogo size={32} />
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1
                className={`text-sm sm:text-base font-bold tracking-wider uppercase transition-colors duration-200 ${
                  isLight ? 'text-slate-900' : 'text-slate-100'
                }`}
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                ADHI LEXIA
              </h1>
              <span
                aria-hidden="true"
                className={`hidden sm:inline ${isLight ? 'text-slate-400' : 'text-slate-600'}`}
              >
                /
              </span>
              <span
                className={`text-xs sm:text-sm font-bold truncate ${
                  isLight
                    ? 'text-emerald-800'
                    : theme === 'amber-crimson'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
                }`}
              >
                {activeModule.label}
              </span>
            </div>
            <p
              className={`hidden sm:block text-[11px] font-medium truncate ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Adhi Legal Expert &amp; Intelligence Assistant
            </p>
          </div>
        </div>

        {/* Right: Clean Uncluttered Status Indicators */}
        <div
          className={`flex items-center gap-3 text-[11px] font-medium shrink-0 ${
            isLight ? 'text-slate-600' : 'text-slate-400'
          }`}
        >
          <span
            className={`hidden md:inline-flex items-center gap-1 font-semibold ${
              isLight
                ? 'text-emerald-700'
                : theme === 'amber-crimson'
                ? 'text-rose-300'
                : 'text-emerald-300'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            JDIH STANDAR
          </span>
          <span
            aria-hidden="true"
            className={`hidden md:inline ${isLight ? 'text-slate-300' : 'text-slate-700'}`}
          >
            |
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <Cpu
              className={`w-3.5 h-3.5 ${
                isLight
                  ? 'text-emerald-600'
                  : theme === 'amber-crimson'
                  ? 'text-rose-400'
                  : 'text-cyan-400'
              }`}
            />
            <span
              className={`font-semibold ${
                isLight
                  ? 'text-slate-800'
                  : theme === 'amber-crimson'
                  ? 'text-rose-200'
                  : 'text-cyan-300'
              }`}
            >
              gemini-3.5-flash-lite
            </span>
          </span>
        </div>
      </div>
    </header>
  );
};


