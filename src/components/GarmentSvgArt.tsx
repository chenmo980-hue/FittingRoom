import React from "react";
import type { GarmentItem } from "../utils/fittingMath";

interface GarmentSvgArtProps {
  sampleKey: NonNullable<GarmentItem["sampleKey"]>;
  className?: string;
}

/**
 * Tailored vector fashion garment silhouettes for instant zero-latency sample try-on.
 */
export const GarmentSvgArt: React.FC<GarmentSvgArtProps> = ({
  sampleKey,
  className = "w-full h-full",
}) => {
  switch (sampleKey) {
    case "white_shirt":
      return (
        <svg viewBox="0 0 220 220" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ws-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FAF9F6" />
              <stop offset="60%" stopColor="#F0EDE6" />
              <stop offset="100%" stopColor="#E1DDD4" />
            </linearGradient>
          </defs>
          {/* Body + sleeves */}
          <path
            d="M72 22 L38 36 L14 82 L44 96 L58 68 L56 196 Q110 206 164 196 L162 68 L176 96 L206 82 L182 36 L148 22 L134 14 Q110 28 86 14 Z"
            fill="url(#ws-grad)"
            stroke="#C9C3B8"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Collar */}
          <path
            d="M86 14 L110 46 L134 14 L126 30 L110 48 L94 30 Z"
            fill="#FFFFFF"
            stroke="#C9C3B8"
            strokeWidth="1.2"
          />
          {/* Placket */}
          <path d="M106 46 L114 46 L114 198 L106 198 Z" fill="#EFECE6" opacity="0.7" />
          <line x1="110" y1="46" x2="110" y2="198" stroke="#D1CBC0" strokeWidth="1" />
          {[66, 92, 118, 144, 170].map((cy) => (
            <circle key={cy} cx="110" cy={cy} r="2.1" fill="#A9A398" />
          ))}
          {/* Subtle drape folds */}
          <path d="M74 64 Q80 120 72 184" stroke="#DCD6CB" strokeWidth="1" opacity="0.7" />
          <path d="M146 64 Q140 120 148 184" stroke="#DCD6CB" strokeWidth="1" opacity="0.7" />
        </svg>
      );

    case "charcoal_blazer":
      return (
        <svg viewBox="0 0 240 280" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="cb-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#48494F" />
              <stop offset="50%" stopColor="#35363C" />
              <stop offset="100%" stopColor="#25262B" />
            </linearGradient>
            <linearGradient id="cb-sleeve" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#3C3D43" />
              <stop offset="50%" stopColor="#2E2F34" />
              <stop offset="100%" stopColor="#232429" />
            </linearGradient>
          </defs>
          {/* Left & Right tailored full-length sleeves */}
          <path
            d="M72 22 C54 26 42 36 36 58 L20 226 L48 230 L64 82 Z"
            fill="url(#cb-sleeve)"
            stroke="#202126"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M168 22 C186 26 198 36 204 58 L220 226 L192 230 L176 82 Z"
            fill="url(#cb-sleeve)"
            stroke="#202126"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Jacket Torso */}
          <path
            d="M72 22 L98 14 L120 112 L142 14 L168 22 L176 82 L182 260 Q146 268 124 260 L120 118 L116 260 Q94 268 58 260 L64 82 Z"
            fill="url(#cb-grad)"
            stroke="#1F2024"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Crisp Lapels */}
          <path d="M98 14 L78 52 L92 64 L84 84 L116 140 L120 112 Z" fill="#4C4D54" stroke="#222328" strokeWidth="1.1" />
          <path d="M142 14 L162 52 L148 64 L156 84 L124 140 L120 112 Z" fill="#313238" stroke="#222328" strokeWidth="1.1" />
          {/* Buttons & welt pockets */}
          <circle cx="109" cy="176" r="2.8" fill="#1C1D20" stroke="#5E6068" strokeWidth="0.8" />
          <circle cx="131" cy="176" r="2.8" fill="#1C1D20" stroke="#5E6068" strokeWidth="0.8" />
          <line x1="72" y1="210" x2="100" y2="210" stroke="#1E1F24" strokeWidth="2.2" />
          <line x1="140" y1="210" x2="168" y2="210" stroke="#1E1F24" strokeWidth="2.2" />
          <line x1="146" y1="92" x2="168" y2="92" stroke="#1E1F24" strokeWidth="1.6" />
          {/* Subtle shoulder seam shading */}
          <path d="M72 22 L66 78 M168 22 L174 78" stroke="#232429" strokeWidth="1.1" opacity="0.65" />
        </svg>
      );

    case "oat_knit":
      return (
        <svg viewBox="0 0 220 230" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="ok-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#E5DAC8" />
              <stop offset="55%" stopColor="#D3C5AF" />
              <stop offset="100%" stopColor="#BFB097" />
            </linearGradient>
          </defs>
          <path
            d="M74 20 C52 28 38 40 32 60 L18 192 L46 196 L58 76 L58 206 Q110 214 162 206 L162 76 L174 196 L202 192 L188 60 C182 40 168 28 146 20 Q110 42 74 20 Z"
            fill="url(#ok-grad)"
            stroke="#AE9F87"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M74 20 Q110 44 146 20 L142 30 Q110 52 78 30 Z"
            fill="#C7B8A0"
            stroke="#AE9F87"
            strokeWidth="1.1"
          />
          <rect x="58" y="192" width="104" height="14" rx="2" fill="#C4B49C" opacity="0.65" />
          {[68, 78, 88, 98, 108, 118, 128, 138, 148, 156].map((x) => (
            <line key={x} x1={x} y1="192" x2={x} y2="206" stroke="#A6967D" strokeWidth="0.9" opacity="0.7" />
          ))}
        </svg>
      );

    case "sage_tee":
      return (
        <svg viewBox="0 0 220 220" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="st-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8F9D8A" />
              <stop offset="55%" stopColor="#7A8775" />
              <stop offset="100%" stopColor="#647060" />
            </linearGradient>
          </defs>
          <path
            d="M74 18 L36 32 L14 86 L46 100 L58 68 L56 196 Q110 202 164 196 L162 68 L174 100 L206 86 L184 32 L146 18 Q110 38 74 18 Z"
            fill="url(#st-grad)"
            stroke="#566152"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M76 18 Q110 40 144 18" stroke="#566152" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.6" />
          <path d="M76 18 Q110 40 144 18" stroke="#9AA895" strokeWidth="1.2" fill="none" />
          <line x1="58" y1="186" x2="162" y2="186" stroke="#586354" strokeWidth="1" strokeDasharray="3 2" opacity="0.6" />
        </svg>
      );

    case "denim_jeans":
      return (
        <svg viewBox="0 0 200 340" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="dj-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#5B7490" />
              <stop offset="22%" stopColor="#7A96B5" />
              <stop offset="48%" stopColor="#647F9C" />
              <stop offset="52%" stopColor="#5F7996" />
              <stop offset="78%" stopColor="#7E9AB9" />
              <stop offset="100%" stopColor="#546D88" />
            </linearGradient>
          </defs>
          <path
            d="M42 12 L158 12 L166 96 L154 328 L112 328 L100 106 L88 328 L46 328 L34 96 Z"
            fill="url(#dj-grad)"
            stroke="#465E76"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          {/* Waistband */}
          <rect x="41" y="10" width="118" height="18" rx="2" fill="#5D7794" stroke="#465E76" strokeWidth="1.2" />
          <circle cx="100" cy="19" r="2.8" fill="#B5A68E" />
          <line x1="100" y1="28" x2="100" y2="80" stroke="#465E76" strokeWidth="1.1" />
          {/* Pockets */}
          <path d="M43 32 Q60 52 40 70" stroke="#C6B79B" strokeWidth="1.2" fill="none" />
          <path d="M157 32 Q140 52 160 70" stroke="#C6B79B" strokeWidth="1.2" fill="none" />
          {/* Subtle vertical center leg seam sheen */}
          <path d="M68 90 L67 318 M132 90 L133 318" stroke="#99B3CF" strokeWidth="10" strokeLinecap="round" opacity="0.1" />
          {/* Hem stitching */}
          <line x1="47" y1="319" x2="88" y2="319" stroke="#C6B79B" strokeWidth="1.1" />
          <line x1="112" y1="319" x2="153" y2="319" stroke="#C6B79B" strokeWidth="1.1" />
        </svg>
      );

    case "slate_trousers":
      return (
        <svg viewBox="0 0 200 320" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="sl-grad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#23252A" />
              <stop offset="28%" stopColor="#353840" />
              <stop offset="50%" stopColor="#222429" />
              <stop offset="72%" stopColor="#353840" />
              <stop offset="100%" stopColor="#202226" />
            </linearGradient>
          </defs>
          <path
            d="M46 16 L154 16 L164 88 L150 296 L112 296 L100 108 L88 296 L50 296 L36 88 Z"
            fill="url(#sl-grad)"
            stroke="#17181B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <rect x="45" y="14" width="110" height="16" rx="2" fill="#2A2C32" stroke="#17181B" strokeWidth="1" />
          {/* Pressed center creases */}
          <line x1="72" y1="34" x2="69" y2="290" stroke="#4D5059" strokeWidth="1" opacity="0.6" />
          <line x1="128" y1="34" x2="131" y2="290" stroke="#4D5059" strokeWidth="1" opacity="0.6" />
          <line x1="100" y1="30" x2="100" y2="78" stroke="#17181B" strokeWidth="1.2" />
        </svg>
      );

    case "black_dress":
      return (
        <svg viewBox="0 0 200 320" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="bd-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#323238" />
              <stop offset="50%" stopColor="#1E1E22" />
              <stop offset="100%" stopColor="#131316" />
            </linearGradient>
          </defs>
          <path
            d="M66 16 L76 16 Q100 54 124 16 L134 16 L142 56 Q130 98 134 136 Q152 214 166 296 Q100 308 34 296 Q48 214 66 136 Q70 98 58 56 Z"
            fill="url(#bd-grad)"
            stroke="#0F0F12"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path d="M84 138 Q100 144 116 138" stroke="#3D3D45" strokeWidth="1.1" opacity="0.6" />
          <path d="M74 164 Q66 226 56 286" stroke="#3A3A42" strokeWidth="1.2" opacity="0.45" />
          <path d="M126 164 Q134 226 144 286" stroke="#3A3A42" strokeWidth="1.2" opacity="0.45" />
        </svg>
      );

    case "khaki_trench":
      return (
        <svg viewBox="0 0 240 340" className={className} fill="none" aria-hidden="true">
          <defs>
            <linearGradient id="kt-grad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#CBB18D" />
              <stop offset="55%" stopColor="#B69973" />
              <stop offset="100%" stopColor="#9A7E5B" />
            </linearGradient>
          </defs>
          <path
            d="M72 20 L30 34 L12 192 L44 196 L58 84 L40 320 L108 320 L114 110 L126 110 L132 320 L200 320 L182 84 L196 196 L228 192 L210 34 L168 20 L144 12 L120 68 L96 12 Z"
            fill="url(#kt-grad)"
            stroke="#876D4D"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          {/* Storm flap / lapels */}
          <path d="M96 12 L72 56 L114 106 L120 68 Z" fill="#C4A882" stroke="#876D4D" strokeWidth="1.2" />
          <path d="M144 12 L168 56 L126 106 L120 68 Z" fill="#AE906B" stroke="#876D4D" strokeWidth="1.2" />
          {/* Belt */}
          <rect x="52" y="148" width="136" height="12" rx="2" fill="#A18460" stroke="#7A6244" strokeWidth="1" />
          <rect x="108" y="146" width="24" height="16" rx="2" fill="none" stroke="#5E4A32" strokeWidth="2.2" />
          {/* Double-breasted buttons */}
          {[96, 126, 184, 214].map((cy) => (
            <g key={cy}>
              <circle cx="96" cy={cy} r="3.2" fill="#4E3F2E" />
              <circle cx="144" cy={cy} r="3.2" fill="#4E3F2E" />
            </g>
          ))}
        </svg>
      );
  }
};
