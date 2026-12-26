import React from 'react';

interface AdhiLexiaLogoProps {
  size?: number;
  className?: string;
}

/**
 * Logo Vektor (SVG) Profesional ADHI LEXIA:
 * Memadukan pilar hukum & timbangan keadilan (Justitia) dengan aksen sirkuit
 * kecerdasan buatan halus dalam nuansa emas dan biru tua yudisial.
 */
export const AdhiLexiaLogo: React.FC<AdhiLexiaLogoProps> = ({
  size = 40,
  className = '',
}) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label="Logo ADHI LEXIA"
    >
      <defs>
        <linearGradient id="alx-navy-bg" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#16325C" />
          <stop offset="55%" stopColor="#0E2140" />
          <stop offset="100%" stopColor="#081428" />
        </linearGradient>
        <linearGradient id="alx-gold" x1="14" y1="10" x2="50" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="45%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
        <linearGradient id="alx-circuit" x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#FBBF24" stopOpacity="0.9" />
        </linearGradient>
      </defs>

      {/* Perisai / Bingkai Yudisial */}
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="14"
        fill="url(#alx-navy-bg)"
        stroke="url(#alx-gold)"
        strokeWidth="1.8"
      />
      <rect
        x="6.5"
        y="6.5"
        width="51"
        height="51"
        rx="10.5"
        stroke="#60A5FA"
        strokeOpacity="0.18"
        strokeWidth="1"
      />

      {/* Aksen Sirkuit AI Simetris */}
      <path
        d="M12 20H18L21 16"
        stroke="url(#alx-circuit)"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      <path
        d="M52 20H46L43 16"
        stroke="url(#alx-circuit)"
        strokeWidth="1.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.7"
      />
      <path
        d="M13 46H19L23 49"
        stroke="#60A5FA"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M51 46H45L41 49"
        stroke="#60A5FA"
        strokeOpacity="0.45"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <circle cx="11.5" cy="20" r="1.6" fill="#FBBF24" />
      <circle cx="52.5" cy="20" r="1.6" fill="#FBBF24" />
      <circle cx="12.5" cy="46" r="1.3" fill="#60A5FA" fillOpacity="0.75" />
      <circle cx="51.5" cy="46" r="1.3" fill="#60A5FA" fillOpacity="0.75" />

      {/* Pilar Hukum Tengah */}
      <path
        d="M32 13V47"
        stroke="url(#alx-gold)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Kapital Pilar & Node AI Puncak */}
      <circle cx="32" cy="13" r="2.6" fill="#FDE68A" stroke="#0E2140" strokeWidth="1" />
      {/* Dasar Pilar (Pedestal 2 Tingkat) */}
      <rect x="23" y="47" width="18" height="3.2" rx="1.4" fill="url(#alx-gold)" />
      <rect x="19" y="51" width="26" height="3.4" rx="1.5" fill="url(#alx-gold)" fillOpacity="0.9" />

      {/* Palang Timbangan Keadilan */}
      <path
        d="M16.5 22.5C21.5 20 26.5 19.5 32 19.5C37.5 19.5 42.5 20 47.5 22.5"
        stroke="url(#alx-gold)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />

      {/* Tali & Piringan Timbangan Kiri */}
      <path d="M17.5 22.5L13 33.5M17.5 22.5L22 33.5" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
      <path
        d="M12 33.5C12 36.8 14.5 39 17.5 39C20.5 39 23 36.8 23 33.5H12Z"
        fill="url(#alx-gold)"
        fillOpacity="0.92"
      />

      {/* Tali & Piringan Timbangan Kanan */}
      <path d="M46.5 22.5L42 33.5M46.5 22.5L51 33.5" stroke="#FDE68A" strokeWidth="1.3" strokeLinecap="round" />
      <path
        d="M41 33.5C41 36.8 43.5 39 46.5 39C49.5 39 52 36.8 52 33.5H41Z"
        fill="url(#alx-gold)"
        fillOpacity="0.92"
      />

      {/* Inti Node Kecerdasan Hukum pada Pilar */}
      <circle cx="32" cy="29" r="3" fill="#0E2140" stroke="#60A5FA" strokeWidth="1.4" />
      <circle cx="32" cy="29" r="1.2" fill="#FDE68A" />
    </svg>
  );
};
