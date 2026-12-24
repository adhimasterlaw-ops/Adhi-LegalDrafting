import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme = 'default-dark' | 'light-judicial' | 'amber-crimson';

export interface ThemePresetInfo {
  id: AppTheme;
  name: string;
  tagline: string;
  badge: string;
  description: string;
  bgHex: string;
  cardHex: string;
  accentBtnHex: string;
  highlightHex: string;
  icon: string;
}

export const THEME_PRESETS: ThemePresetInfo[] = [
  {
    id: 'default-dark',
    name: 'Default Dark',
    tagline: 'Yurispidana Dark',
    badge: 'Standar JDIH',
    description: 'Latar slate/charcoal gelap (#0F172A), tombol aksen deep emerald green, dan highlight oranye/amber.',
    bgHex: '#0F172A',
    cardHex: '#1E293B',
    accentBtnHex: '#059669', // Deep Emerald
    highlightHex: '#F59E0B', // Amber
    icon: '🌙',
  },
  {
    id: 'light-judicial',
    name: 'Light Judicial',
    tagline: 'Bright Emerald',
    badge: 'Resmi Cetak',
    description: 'Latar bersih minimalis (#FAFAFA), kartu abu-abu lembut, border slate tegas, teks kontras tinggi, tombol aksen emerald.',
    bgHex: '#FAFAFA',
    cardHex: '#FFFFFF',
    accentBtnHex: '#047857', // Deep Emerald
    highlightHex: '#059669', // Emerald
    icon: '📜',
  },
  {
    id: 'amber-crimson',
    name: 'Amber-Crimson Dark',
    tagline: 'Delik & Sanksi',
    badge: 'Penegakan',
    description: 'Latar gelap pekat (#0B0F19) dengan aksen tombol crimson red tegas dan highlight emas/amber untuk sanksi & delik hukum.',
    bgHex: '#0B0F19',
    cardHex: '#151A27',
    accentBtnHex: '#E11D48', // Crimson Red
    highlightHex: '#FBBF24', // Gold
    icon: '🚨',
  },
];

interface ThemeContextType {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  presets: ThemePresetInfo[];
  activePreset: ThemePresetInfo;
  isLight: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

const THEME_STORAGE_KEY = 'adhi_global_dashboard_theme';

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(THEME_STORAGE_KEY) as AppTheme;
        if (saved === 'default-dark' || saved === 'light-judicial' || saved === 'amber-crimson') {
          return saved;
        }
      } catch (e) {
        console.warn('Unable to access localStorage for theme:', e);
      }
    }
    return 'default-dark';
  });

  const applyThemeToDOM = (activeTheme: AppTheme) => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', activeTheme);
      if (activeTheme === 'light-judicial') {
        document.documentElement.classList.remove('dark');
        document.documentElement.classList.add('light');
        document.body.style.backgroundColor = '#FAFAFA';
        document.body.style.color = '#0F172A';
      } else if (activeTheme === 'amber-crimson') {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        document.body.style.backgroundColor = '#0B0F19';
        document.body.style.color = '#F8FAFC';
      } else {
        document.documentElement.classList.remove('light');
        document.documentElement.classList.add('dark');
        document.body.style.backgroundColor = '#0F172A';
        document.body.style.color = '#F8FAFC';
      }
    }
  };

  const setTheme = (newTheme: AppTheme) => {
    setThemeState(newTheme);
    applyThemeToDOM(newTheme);
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(THEME_STORAGE_KEY, newTheme);
      } catch (e) {
        console.warn('Unable to save theme to localStorage:', e);
      }
    }
  };

  useEffect(() => {
    applyThemeToDOM(theme);
  }, [theme]);

  const activePreset = THEME_PRESETS.find((p) => p.id === theme) || THEME_PRESETS[0];

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        presets: THEME_PRESETS,
        activePreset,
        isLight: theme === 'light-judicial',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useAppTheme = (): ThemeContextType => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useAppTheme must be used within a ThemeProvider');
  }
  return context;
};
