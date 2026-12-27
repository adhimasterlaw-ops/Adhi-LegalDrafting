import React from 'react';
import { ArrowRight, BookOpen, ShieldCheck, ArrowUpRight } from 'lucide-react';
import { AppNavSection } from '../types';
import { NAVIGATION_MODULES } from '../data/navigationModules';
import { AdhiLexiaLogo } from './AdhiLexiaLogo';
import { ThemeSelectorDropdown } from './ThemeSelectorDropdown';

interface LandingPageProps {
  onEnterWorkspace: (targetSection?: AppNavSection) => void;
  onOpenGuide: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onEnterWorkspace,
  onOpenGuide,
}) => {
  return (
    <div
      className="min-h-screen flex flex-col relative overflow-x-hidden text-slate-100"
      style={{
        background:
          'radial-gradient(ellipse at 50% 18%, rgba(16, 185, 129, 0.16) 0%, transparent 55%), linear-gradient(145deg, #041f18 0%, #063327 52%, #0b4a38 100%)',
      }}
    >
      {/* Judicial Architectural Watermark & Atmospheric Vignette Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        {/* Left Emerald Radial Glow Halo behind Courthouse Pillars */}
        <div
          className="absolute -left-24 sm:-left-12 lg:left-[1%] top-12 sm:top-16 w-[460px] sm:w-[620px] h-[460px] sm:h-[540px] rounded-full blur-3xl opacity-45"
          style={{
            background:
              'radial-gradient(circle at 46% 48%, rgba(52, 211, 153, 0.32) 0%, rgba(16, 185, 129, 0.16) 42%, rgba(251, 191, 36, 0.06) 62%, transparent 78%)',
          }}
        />

        {/* Right Emerald Radial Glow Halo behind Judicial Gavel */}
        <div
          className="hidden sm:block absolute -right-20 lg:right-[1%] top-16 sm:top-20 w-[380px] lg:w-[500px] h-[380px] lg:h-[460px] rounded-full blur-3xl opacity-45"
          style={{
            background:
              'radial-gradient(circle at 52% 48%, rgba(52, 211, 153, 0.32) 0%, rgba(251, 191, 36, 0.12) 45%, rgba(16, 185, 129, 0.08) 65%, transparent 78%)',
          }}
        />

        {/* Left Middle: Classical Courthouse / Supreme Court Pillars Silhouette (26% Opacity, Dimensional Rim Highlights) */}
        <svg
          viewBox="0 0 680 560"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="absolute -left-20 sm:-left-10 lg:left-[1.5%] xl:left-[3%] top-14 sm:top-16 w-[420px] sm:w-[540px] lg:w-[620px] h-auto opacity-[0.26] drop-shadow-[0_12px_28px_rgba(2,18,13,0.75)]"
        >
          <defs>
            <linearGradient id="courthouseGoldStroke" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FBBF24" />
              <stop offset="55%" stopColor="#D97706" />
              <stop offset="100%" stopColor="#34D399" />
            </linearGradient>
            <linearGradient id="courthouseEmeraldFill" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#064E3B" stopOpacity="0.16" />
            </linearGradient>
            <linearGradient id="columnRim" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#34D399" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0.8" />
            </linearGradient>
          </defs>

          {/* Pediment (Triangular Classical Roof) */}
          <path
            d="M40 165L340 46L640 165H40Z"
            fill="url(#courthouseEmeraldFill)"
            stroke="#FBBF24"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M78 154L340 62L602 154H78Z"
            fill="#041F18"
            fillOpacity="0.35"
            stroke="#34D399"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Pediment Crown Finial & Emblem */}
          <path d="M330 46L340 30L350 46" stroke="#FBBF24" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="340" cy="116" r="20" fill="#041F18" fillOpacity="0.45" stroke="#FBBF24" strokeWidth="1.8" />
          <circle cx="340" cy="116" r="13" stroke="#34D399" strokeWidth="1.4" />
          <path d="M328 116H352M340 104V128" stroke="#FBBF24" strokeWidth="1.5" />

          {/* Entablature / Architrave Beam */}
          <rect
            x="52"
            y="165"
            width="576"
            height="22"
            fill="url(#courthouseEmeraldFill)"
            stroke="#34D399"
            strokeWidth="1.8"
          />
          <line x1="54" y1="167" x2="626" y2="167" stroke="#FBBF24" strokeWidth="1.5" />
          <rect
            x="68"
            y="187"
            width="544"
            height="13"
            fill="#D97706"
            fillOpacity="0.22"
            stroke="#FBBF24"
            strokeWidth="1.5"
          />

          {/* 6 Fluted Judicial Columns with Ionic Capitals */}
          {[104, 190, 276, 364, 450, 536].map((x) => (
            <g key={x}>
              {/* Ionic Capital */}
              <rect
                x={x - 9}
                y="200"
                width="58"
                height="14"
                rx="3"
                fill="#064E3B"
                fillOpacity="0.55"
                stroke="#FBBF24"
                strokeWidth="1.7"
              />
              <circle cx={x - 4} cy="210" r="5.5" fill="#041F18" stroke="#FBBF24" strokeWidth="1.5" />
              <circle cx={x + 44} cy="210" r="5.5" fill="#041F18" stroke="#FBBF24" strokeWidth="1.5" />

              {/* Column Shaft */}
              <rect
                x={x}
                y="214"
                width="40"
                height="240"
                fill="url(#courthouseEmeraldFill)"
                stroke="url(#columnRim)"
                strokeWidth="1.7"
              />
              {/* Left Rim Highlight & Vertical Fluting */}
              <line x1={x + 3} y1="216" x2={x + 3} y2="452" stroke="#FBBF24" strokeOpacity="0.65" strokeWidth="1.5" />
              <line x1={x + 12} y1="218" x2={x + 12} y2="450" stroke="#34D399" strokeOpacity="0.7" strokeWidth="1.5" />
              <line x1={x + 20} y1="218" x2={x + 20} y2="450" stroke="#FBBF24" strokeOpacity="0.65" strokeWidth="1.5" />
              <line x1={x + 28} y1="218" x2={x + 28} y2="450" stroke="#34D399" strokeOpacity="0.7" strokeWidth="1.5" />

              {/* Column Plinth & Base */}
              <rect
                x={x - 7}
                y="454"
                width="54"
                height="15"
                rx="2"
                fill="#064E3B"
                fillOpacity="0.55"
                stroke="#34D399"
                strokeWidth="1.6"
              />
              <line x1={x - 6} y1="455" x2={x + 46} y2="455" stroke="#FBBF24" strokeWidth="1.4" />
            </g>
          ))}

          {/* Grand Courthouse Steps */}
          <rect
            x="48"
            y="469"
            width="584"
            height="16"
            fill="url(#courthouseEmeraldFill)"
            stroke="#34D399"
            strokeWidth="1.6"
          />
          <line x1="49" y1="470" x2="631" y2="470" stroke="#FBBF24" strokeWidth="1.4" />
          <rect
            x="32"
            y="485"
            width="616"
            height="18"
            fill="url(#courthouseEmeraldFill)"
            stroke="#34D399"
            strokeWidth="1.6"
          />
          <line x1="33" y1="486" x2="647" y2="486" stroke="#FBBF24" strokeOpacity="0.85" strokeWidth="1.4" />
          <rect
            x="16"
            y="503"
            width="648"
            height="20"
            fill="#064E3B"
            fillOpacity="0.4"
            stroke="#FBBF24"
            strokeWidth="1.8"
          />
        </svg>

        {/* Right Middle: Judicial Gavel Striking Sound Block (27% Opacity, Dynamic Angle & Rim Highlights) */}
        <svg
          viewBox="0 0 480 460"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="hidden sm:block absolute -right-14 md:-right-8 lg:right-[1.5%] xl:right-[3.5%] top-16 sm:top-20 w-[300px] md:w-[370px] lg:w-[440px] h-auto opacity-[0.27] drop-shadow-[0_12px_28px_rgba(2,18,13,0.75)]"
        >
          <defs>
            <linearGradient id="gavelBodyFill" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#064E3B" stopOpacity="0.22" />
            </linearGradient>
            <linearGradient id="gavelBrassBand" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#D97706" stopOpacity="0.4" />
            </linearGradient>
          </defs>

          {/* Judicial Crest Orbit Rings */}
          <circle
            cx="245"
            cy="225"
            r="182"
            stroke="#FBBF24"
            strokeOpacity="0.65"
            strokeWidth="1.6"
            strokeDasharray="7 8"
          />
          <circle cx="245" cy="225" r="158" stroke="#34D399" strokeOpacity="0.55" strokeWidth="1.5" />

          {/* Tilted Judicial Gavel in Dynamic Striking Angle */}
          <g transform="rotate(-30 235 190)">
            {/* Gavel Handle */}
            <rect
              x="223"
              y="204"
              width="24"
              height="184"
              rx="10"
              fill="url(#gavelBodyFill)"
              stroke="#34D399"
              strokeWidth="2"
            />
            {/* Handle Rim Highlight & Turned Grip Rings */}
            <line x1="227" y1="210" x2="227" y2="380" stroke="#FBBF24" strokeWidth="1.5" strokeOpacity="0.85" />
            <line x1="223" y1="255" x2="247" y2="255" stroke="#FBBF24" strokeWidth="1.5" />
            <line x1="223" y1="330" x2="247" y2="330" stroke="#FBBF24" strokeWidth="1.5" />
            <rect
              x="217"
              y="366"
              width="36"
              height="26"
              rx="8"
              fill="url(#gavelBrassBand)"
              stroke="#FBBF24"
              strokeWidth="1.8"
            />

            {/* Gavel Mallet Head */}
            <rect
              x="152"
              y="126"
              width="166"
              height="78"
              rx="14"
              fill="url(#gavelBodyFill)"
              stroke="#34D399"
              strokeWidth="2.2"
            />
            {/* Top Rim Highlight on Mallet Head */}
            <line x1="164" y1="130" x2="306" y2="130" stroke="#FBBF24" strokeWidth="1.8" />

            {/* Dual Gold/Brass Bands on Mallet Head */}
            <rect
              x="170"
              y="124"
              width="15"
              height="82"
              rx="3"
              fill="url(#gavelBrassBand)"
              stroke="#FBBF24"
              strokeWidth="1.8"
            />
            <rect
              x="285"
              y="124"
              width="15"
              height="82"
              rx="3"
              fill="url(#gavelBrassBand)"
              stroke="#FBBF24"
              strokeWidth="1.8"
            />

            {/* Striking End Caps */}
            <rect
              x="138"
              y="136"
              width="14"
              height="58"
              rx="5"
              fill="url(#gavelBrassBand)"
              stroke="#FBBF24"
              strokeWidth="1.7"
            />
            <rect
              x="318"
              y="136"
              width="14"
              height="58"
              rx="5"
              fill="url(#gavelBrassBand)"
              stroke="#FBBF24"
              strokeWidth="1.7"
            />
          </g>

          {/* Striking Impact Shockwave Arcs */}
          <path
            d="M116 324C124 308 142 300 160 302"
            stroke="#FBBF24"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M104 338C110 326 120 318 134 316"
            stroke="#34D399"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Circular Judicial Sound Block */}
          <ellipse
            cx="222"
            cy="358"
            rx="110"
            ry="23"
            fill="url(#gavelBodyFill)"
            stroke="#FBBF24"
            strokeWidth="2.1"
          />
          <path
            d="M112 358V384C112 396.7 161.25 407 222 407C282.75 407 332 396.7 332 384V358"
            fill="#064E3B"
            fillOpacity="0.38"
            stroke="#34D399"
            strokeWidth="2"
          />
          <path
            d="M114 371C130 382 172 390 222 390C272 390 314 382 330 371"
            stroke="#FBBF24"
            strokeOpacity="0.65"
            strokeWidth="1.5"
          />
          <ellipse
            cx="222"
            cy="356"
            rx="76"
            ry="13"
            stroke="#34D399"
            strokeWidth="1.6"
          />
        </svg>

        {/* Protective Center Dark Emerald Gradient Backdrop — Ensures 100% Crisp Hero Title & CTA Readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 48% 44% at 50% 34%, rgba(3, 25, 19, 0.78) 0%, rgba(4, 31, 24, 0.45) 58%, transparent 100%)',
          }}
        />

        {/* Soft Perimeter Vignette & Smooth Bottom Edge Blending */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 42%, transparent 48%, rgba(2, 16, 11, 0.65) 100%)',
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-40"
          style={{
            background: 'linear-gradient(to top, rgba(3, 21, 16, 0.88), transparent)',
          }}
        />
      </div>

      {/* Top Navigation Utility Bar (Header + Theme Selector + Panduan Penggunaan) */}
      <header className="relative z-30 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-3 border-b border-emerald-800/35">
        <div className="flex items-center gap-2.5">
          <AdhiLexiaLogo size={34} />
          <div className="leading-tight">
            <span
              className="block text-sm font-bold tracking-wider uppercase text-[#F8FAFC]"
              style={{ fontFamily: "'Cinzel', serif" }}
            >
              ADHI LEXIA
            </span>
            <span className="hidden sm:block text-[10px] font-medium text-emerald-200/75">
              Adhi Legal Expert &amp; Intelligence Assistant
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap justify-end">
          <ThemeSelectorDropdown surfaceVariant="emerald-glass" />
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all duration-200 cursor-pointer shadow-sm bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-50 border-emerald-700/50 hover:border-emerald-500/60 backdrop-blur-md"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>Panduan Penggunaan</span>
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 flex flex-col justify-center">
        <section className="text-center max-w-4xl mx-auto space-y-6">
          <div className="flex flex-row items-center justify-center gap-4 sm:gap-8">
            <div className="text-left space-y-2">
              <h1
                className="text-3xl sm:text-5xl md:text-6xl font-extrabold tracking-[0.12em] uppercase leading-none text-[#F8FAFC] drop-shadow-[0_4px_18px_rgba(2,16,12,0.75)]"
                style={{ fontFamily: "'Cinzel', serif" }}
              >
                ADHI LEXIA
              </h1>
              <p className="text-xs sm:text-base md:text-lg font-semibold tracking-wide text-amber-300 drop-shadow-[0_2px_10px_rgba(2,16,12,0.65)]">
                Adhi Legal Expert &amp; Intelligence Assistant
              </p>
            </div>

            <svg
              viewBox="0 0 120 120"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              role="img"
              aria-label="Emblem Timbangan Keadilan ADHI LEXIA"
              className="w-[176px] h-[176px] sm:w-[208px] sm:h-[208px] md:w-[220px] md:h-[220px] shrink-0 select-none justitia-float-hover cursor-pointer drop-shadow-[0_10px_22px_rgba(212,175,55,0.28)]"
            >
              <defs>
                <linearGradient id="hero-justitia-gold" x1="18" y1="12" x2="102" y2="108" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FEF08A" />
                  <stop offset="38%" stopColor="#D4AF37" />
                  <stop offset="72%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#B45309" />
                </linearGradient>
                <linearGradient id="hero-justitia-gold-soft" x1="60" y1="10" x2="60" y2="110" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#D4AF37" stopOpacity="0.35" />
                </linearGradient>
                <radialGradient id="hero-justitia-glow" cx="50%" cy="46%" r="50%">
                  <stop offset="0%" stopColor="#D4AF37" stopOpacity="0.22" />
                  <stop offset="70%" stopColor="#D4AF37" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
                </radialGradient>
              </defs>

              {/* Soft ambient halo */}
              <circle cx="60" cy="58" r="54" fill="url(#hero-justitia-glow)" />

              {/* Outer fine judicial ring */}
              <circle
                cx="60"
                cy="60"
                r="51"
                stroke="url(#hero-justitia-gold-soft)"
                strokeWidth="1.25"
                strokeDasharray="3 3"
                opacity="0.7"
              />
              <circle
                cx="60"
                cy="60"
                r="46"
                stroke="url(#hero-justitia-gold)"
                strokeWidth="1.8"
                opacity="0.88"
              />

              {/* Subtle laurel leaf accents left & right */}
              <g stroke="url(#hero-justitia-gold)" strokeWidth="1.4" strokeLinecap="round" opacity="0.72">
                <path d="M24 72C19 63 19 52 24 43" />
                <path d="M20.5 64C23.5 62.5 25.5 60 26.5 57.5" />
                <path d="M20.5 54C23.5 53 25.5 51 27 48.5" />
                <path d="M25 71C28 70 30 68.5 31.5 66.5" />

                <path d="M96 72C101 63 101 52 96 43" />
                <path d="M99.5 64C96.5 62.5 94.5 60 93.5 57.5" />
                <path d="M99.5 54C96.5 53 94.5 51 93 48.5" />
                <path d="M95 71C92 70 90 68.5 88.5 66.5" />
              </g>

              {/* Classical fluted column / pillar stem */}
              <rect x="55.5" y="30" width="9" height="53" rx="1.8" fill="url(#hero-justitia-gold)" />
              <path
                d="M58 32V81M62 32V81"
                stroke="#451A03"
                strokeOpacity="0.28"
                strokeWidth="0.9"
                strokeLinecap="round"
              />

              {/* Pillar capital (Ionic crest) */}
              <rect x="51" y="29" width="18" height="4.2" rx="2" fill="url(#hero-justitia-gold)" />
              <circle cx="60" cy="22.5" r="4.2" fill="url(#hero-justitia-gold)" stroke="#FEF08A" strokeWidth="1.2" />
              <path d="M60 14.5L61.6 18.4L60 17.5L58.4 18.4L60 14.5Z" fill="#FEF08A" />

              {/* Stepped pedestal base */}
              <rect x="46" y="82.5" width="28" height="4.2" rx="1.6" fill="url(#hero-justitia-gold)" />
              <rect x="38.5" y="88" width="43" height="5" rx="2" fill="url(#hero-justitia-gold)" />
              <rect x="33" y="94" width="54" height="3.2" rx="1.6" fill="#D4AF37" opacity="0.82" />

              {/* Balanced crossbar beam */}
              <path
                d="M27.5 40.5C38 35.2 49 34 60 34C71 34 82 35.2 92.5 40.5"
                stroke="url(#hero-justitia-gold)"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <circle cx="29" cy="40.5" r="2.6" fill="#FEF08A" />
              <circle cx="91" cy="40.5" r="2.6" fill="#FEF08A" />

              {/* Left scale chains & bowl */}
              <path
                d="M29 41L19.5 60.5M29 41L38.5 60.5M29 42V60.5"
                stroke="#FDE68A"
                strokeWidth="1.45"
                strokeLinecap="round"
              />
              <path
                d="M17.5 60.5H40.5C40.5 66.8 35.3 71.5 29 71.5C22.7 71.5 17.5 66.8 17.5 60.5Z"
                fill="url(#hero-justitia-gold)"
                stroke="#FEF08A"
                strokeWidth="1"
              />

              {/* Right scale chains & bowl */}
              <path
                d="M91 41L81.5 60.5M91 41L100.5 60.5M91 42V60.5"
                stroke="#FDE68A"
                strokeWidth="1.45"
                strokeLinecap="round"
              />
              <path
                d="M79.5 60.5H102.5C102.5 66.8 97.3 71.5 91 71.5C84.7 71.5 79.5 66.8 79.5 60.5Z"
                fill="url(#hero-justitia-gold)"
                stroke="#FEF08A"
                strokeWidth="1"
              />

              {/* Central medallion diamond on pillar */}
              <circle cx="60" cy="54" r="5.5" fill="#06281E" stroke="#FDE68A" strokeWidth="1.5" />
              <path d="M60 50.2L63.8 54L60 57.8L56.2 54L60 50.2Z" fill="#F59E0B" />
            </svg>
          </div>

          <p className="text-sm sm:text-base leading-relaxed max-w-2xl mx-auto text-[#CBD5E1]">
            Platform Terpadu Perancangan Peraturan Perundang-undangan, Audit Rancangan Regulasi,
            Pendapat Hukum (Legal Opinion), Telaahan Staf, Repositori JDIH, dan Legal Consultation
            Room.
          </p>

          <div className="pt-2 flex flex-col items-center gap-3.5">
            <button
              type="button"
              onClick={() => onEnterWorkspace()}
              className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-xl text-sm sm:text-base font-extrabold transition-all duration-200 cursor-pointer hover:scale-[1.02] active:scale-[0.98] bg-[#10B981] hover:bg-[#34D399] text-[#022017] border border-emerald-300/60 shadow-[0_0_32px_rgba(16,185,129,0.42)] hover:shadow-[0_0_40px_rgba(52,211,153,0.55)]"
            >
              <span>Masuk ke Dashboard Workspace</span>
              <ArrowRight className="w-4 h-4 stroke-[2.5]" />
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-medium text-emerald-100/80">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>Standar JDIH Nasional</span>
              <span aria-hidden="true">·</span>
              <span>Anti-Halusinasi &amp; Citation-Grounded</span>
              <span aria-hidden="true">·</span>
              <span>Ekspor Word &amp; PDF</span>
            </div>
          </div>
        </section>

        {/* 6 Interactive Module Summary Cards (Dark Emerald Glassmorphism) */}
        <section className="mt-12 sm:mt-14 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-amber-300/90">
              Pilih Modul Kerja Spesialis
            </h2>
            <span className="text-[11px] text-emerald-200/75">
              Klik kartu untuk langsung membuka modul di Workspace
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {NAVIGATION_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              const isPrimaryConsultation = mod.id === 'consultation-room';
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onEnterWorkspace(mod.id)}
                  className={`group text-left rounded-2xl p-4.5 flex flex-col justify-between gap-4 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 backdrop-blur-md border shadow-[0_8px_28px_rgba(2,16,12,0.45)] hover:shadow-[0_14px_34px_rgba(4,47,36,0.65)] ${
                    isPrimaryConsultation
                      ? 'bg-emerald-900/65 border-emerald-400/55 hover:bg-emerald-900/80 hover:border-amber-300/70'
                      : 'bg-emerald-950/60 border-emerald-700/40 hover:bg-emerald-900/65 hover:border-emerald-400/60'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-xl border flex items-center justify-center transition-colors bg-emerald-900/70 border-emerald-600/45 text-amber-300 group-hover:bg-[#10B981] group-hover:border-emerald-300 group-hover:text-[#022017]">
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="flex items-center gap-2">
                        {mod.badge && (
                          <span className="text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider leading-none border bg-amber-400/15 text-amber-300 border-amber-300/45">
                            {mod.badge}
                          </span>
                        )}
                        <span className="text-[10px] font-mono font-semibold tabular-nums text-emerald-300/65">
                          0{idx + 1}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <h3 className="text-sm font-bold leading-snug text-[#F8FAFC] group-hover:text-amber-200 transition-colors">
                        {mod.label}
                      </h3>
                      <p className="text-xs leading-relaxed text-[#CBD5E1]">
                        {mod.cardSummary}
                      </p>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-emerald-800/60 flex items-center justify-between text-[11px] font-bold text-emerald-300 group-hover:text-amber-300 transition-colors">
                    <span>{isPrimaryConsultation ? 'Mulai Konsultasi' : 'Buka Modul'}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Dignified Footer */}
      <footer className="relative z-10 border-t border-emerald-800/50 bg-[#031712]/75 backdrop-blur-sm py-4 px-4 text-center text-xs text-emerald-200/75">
        <p>
          ADHI LEXIA &copy; {new Date().getFullYear()} — Adhi Legal Expert &amp; Intelligence
          Assistant • Ekosistem Perancangan &amp; Analisis Hukum Indonesia
        </p>
      </footer>
    </div>
  );
};
