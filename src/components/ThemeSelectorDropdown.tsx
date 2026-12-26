import React, { useState, useRef, useEffect } from 'react';
import { Palette, Check, ChevronDown, Sparkles } from 'lucide-react';
import { useAppTheme, AppTheme, ThemePresetInfo } from '../context/ThemeContext';

interface ThemeSelectorDropdownProps {
  compact?: boolean;
  surfaceVariant?: 'auto' | 'emerald-glass';
}

export const ThemeSelectorDropdown: React.FC<ThemeSelectorDropdownProps> = ({
  compact = false,
  surfaceVariant = 'auto',
}) => {
  const { theme, setTheme, presets, activePreset, isLight } = useAppTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Dismiss dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, []);

  const handleSelectTheme = (selectedTheme: AppTheme) => {
    setTheme(selectedTheme);
    setIsOpen(false);
  };

  const isEmeraldGlass = surfaceVariant === 'emerald-glass';

  return (
    <div className="relative inline-block text-left" ref={dropdownRef}>
      {/* Trigger Button Labeled "Pilihan Tema Tampilan" */}
      <button
        id="theme-selector-toggle-btn"
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="true"
        title="Pilihan Tema Tampilan Dashboard"
        className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all duration-200 cursor-pointer shadow-sm ${
          isEmeraldGlass
            ? 'bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-50 border-emerald-700/50 hover:border-emerald-500/60 backdrop-blur-md shadow-black/30'
            : isLight
            ? 'bg-white hover:bg-slate-100 text-slate-800 border-slate-300 hover:border-slate-400 shadow-slate-200'
            : theme === 'amber-crimson'
            ? 'bg-[#151A27] hover:bg-[#1A2234] text-rose-100 border-[#3B2836] hover:border-rose-500/50 shadow-black/40'
            : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700/80 hover:border-slate-600 shadow-black/40'
        }`}
      >
        <div className="flex items-center gap-1.5">
          <Palette
            className={`w-3.5 h-3.5 transition-colors duration-200 ${
              isEmeraldGlass
                ? 'text-amber-300'
                : isLight
                ? 'text-emerald-600'
                : theme === 'amber-crimson'
                ? 'text-rose-400'
                : 'text-amber-400'
            }`}
          />
          {!compact && <span className="hidden sm:inline">Pilihan Tema Tampilan:</span>}
          <span
            className={`font-bold flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] ${
              isEmeraldGlass
                ? 'bg-emerald-900/80 text-emerald-100 border border-emerald-600/40'
                : isLight
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : theme === 'amber-crimson'
                ? 'bg-rose-950/70 text-rose-300 border border-rose-800/40'
                : 'bg-amber-950/70 text-amber-300 border border-amber-800/40'
            }`}
          >
            <span>{activePreset.icon}</span>
            <span>{activePreset.name}</span>
          </span>
        </div>

        {/* Mini Color Swatch preview */}
        <div className="flex items-center gap-1 pl-1">
          <span
            className="w-2.5 h-2.5 rounded-full border border-black/20 shadow-xs"
            style={{ backgroundColor: activePreset.bgHex }}
            title={`Latar: ${activePreset.bgHex}`}
          />
          <span
            className="w-2.5 h-2.5 rounded-full border border-black/20 shadow-xs"
            style={{ backgroundColor: activePreset.accentBtnHex }}
            title={`Aksen: ${activePreset.accentBtnHex}`}
          />
        </div>

        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Dropdown Menu Panel */}
      {isOpen && (
        <div
          className={`absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border shadow-2xl p-3 z-50 animate-in fade-in zoom-in-95 duration-150 ${
            isLight
              ? 'bg-white border-slate-300 text-slate-900 shadow-slate-300/60'
              : theme === 'amber-crimson'
              ? 'bg-[#151A27] border-[#3B2836] text-slate-100 shadow-black/80'
              : 'bg-slate-900 border-slate-700 text-slate-100 shadow-black/80'
          }`}
          role="menu"
          aria-orientation="vertical"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div
                className={`w-6 h-6 rounded-lg flex items-center justify-center ${
                  isLight
                    ? 'bg-emerald-100 text-emerald-700'
                    : theme === 'amber-crimson'
                    ? 'bg-rose-950 text-rose-300'
                    : 'bg-amber-950 text-amber-300'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider">
                  Pilihan Tema Tampilan
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  Kustomisasi warna dashboard &amp; tata naskah
                </p>
              </div>
            </div>

            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              3 Preset
            </span>
          </div>

          {/* Preset Options List */}
          <div className="space-y-2">
            {presets.map((preset: ThemePresetInfo) => {
              const isCurrent = preset.id === theme;

              return (
                <button
                  key={preset.id}
                  id={`theme-preset-option-${preset.id}`}
                  onClick={() => handleSelectTheme(preset.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col gap-2 relative group ${
                    isCurrent
                      ? isLight
                        ? 'bg-emerald-50/70 border-emerald-500/80 ring-1 ring-emerald-400 shadow-sm'
                        : preset.id === 'amber-crimson'
                        ? 'bg-rose-950/40 border-rose-500/70 ring-1 ring-rose-500/40 shadow-sm'
                        : 'bg-amber-950/30 border-amber-500/70 ring-1 ring-amber-500/40 shadow-sm'
                      : isLight
                      ? 'bg-slate-50/80 hover:bg-slate-100 border-slate-200 hover:border-slate-300 text-slate-700'
                      : 'bg-slate-950/60 hover:bg-slate-800/80 border-slate-800/90 hover:border-slate-700 text-slate-300'
                  }`}
                  role="menuitem"
                >
                  {/* Top Bar: Icon, Name, Tagline & Checkmark */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-base">{preset.icon}</span>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            {preset.name}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                            ({preset.tagline})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider ${
                          isCurrent
                            ? isLight
                              ? 'bg-emerald-600 text-white'
                              : preset.id === 'amber-crimson'
                              ? 'bg-rose-600 text-white'
                              : 'bg-amber-500 text-black'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {preset.badge}
                      </span>
                      {isCurrent && (
                        <div
                          className={`w-4 h-4 rounded-full flex items-center justify-center ${
                            isLight
                              ? 'bg-emerald-600 text-white'
                              : preset.id === 'amber-crimson'
                              ? 'bg-rose-500 text-white'
                              : 'bg-amber-400 text-slate-950'
                          }`}
                        >
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Description */}
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {preset.description}
                  </p>

                  {/* Color Palette Swatches Bar */}
                  <div className="flex items-center gap-2 pt-1 border-t border-slate-200/60 dark:border-slate-800/60 text-[10px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="w-3.5 h-3.5 rounded border border-black/20 shadow-xs"
                        style={{ backgroundColor: preset.bgHex }}
                      />
                      <span className="text-slate-500 dark:text-slate-400">Latar: {preset.bgHex}</span>
                    </div>

                    <div className="flex items-center gap-1.5 ml-auto">
                      <span
                        className="w-3.5 h-3.5 rounded border border-black/20 shadow-xs"
                        style={{ backgroundColor: preset.accentBtnHex }}
                      />
                      <span className="text-slate-500 dark:text-slate-400">Aksen: {preset.accentBtnHex}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Footer note */}
          <div className="mt-2.5 pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              <span>Transisi visual instan 200ms</span>
            </span>
            <span>Tersimpan di peramban</span>
          </div>
        </div>
      )}
    </div>
  );
};
