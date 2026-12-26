/* frontend/src/components/AuthWaveHero.jsx */
import React from 'react';

/**
 * Cabecera de ondas fluidas estilo Liquid Glass para Login y Registro en móvil (Web y Capacitor).
 * Usa dinámicamente `--color-accent` y `--bg-primary` para adaptarse a todos los temas.
 */
export default function AuthWaveHero({
  variant = 'login',
  title,
  subtitle,
  brandName = 'Pro Fitness Glass',
}) {
  const isRegister = variant === 'register';
  const gradPrefix = isRegister ? 'pfgr' : 'pfgl';

  return (
    <div
      className={`lg:hidden relative w-full overflow-hidden shrink-0 ${
        isRegister ? 'min-h-[252px]' : 'min-h-[272px]'
      }`}
      style={{
        backgroundColor: 'color-mix(in srgb, var(--color-accent) 18%, #050814)',
        paddingTop: 'calc(0.75rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 390 310"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        <defs>
          <linearGradient id={`${gradPrefix}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 16%, #050814)' }} />
            <stop offset="58%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 32%, #071022)' }} />
            <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 14%, #04060f)' }} />
          </linearGradient>
          <linearGradient id={`${gradPrefix}-w1`} x1="0" y1="0" x2="1" y2="0.35">
            <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 55%, #38bdf8)' }} />
            <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 58%, #ffffff)' }} />
          </linearGradient>
          <linearGradient id={`${gradPrefix}-w2`} x1="0" y1="0" x2="1" y2="0.25">
            <stop offset="0%" style={{ stopColor: 'var(--color-accent)' }} />
            <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 64%, #a855f7)' }} />
          </linearGradient>
          <linearGradient id={`${gradPrefix}-w3`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 60%, #a855f7)' }} />
            <stop offset="100%" style={{ stopColor: 'color-mix(in srgb, var(--color-accent) 42%, #e879f9)' }} />
          </linearGradient>
        </defs>

        <path d="M0 0 H390 V310 H0 Z" fill={`url(#${gradPrefix}-bg)`} />

        {isRegister ? (
          <>
            <path
              d="M95 -10 C190 38, 295 10, 390 120 L390 310 L355 310 C350 185, 250 102, 70 0 Z"
              fill={`url(#${gradPrefix}-w1)`}
            />
            <path
              d="M125 -10 C225 46, 310 52, 390 165 L390 310 L368 310 C342 208, 240 125, 108 0 Z"
              fill={`url(#${gradPrefix}-w2)`}
            />
            <path
              d="M158 -10 C248 54, 326 95, 390 212 L390 310 L380 310 C340 232, 245 148, 138 0 Z"
              fill={`url(#${gradPrefix}-w3)`}
            />
          </>
        ) : (
          <>
            <path
              d="M0 108 C68 156, 152 136, 238 80 C298 42, 348 20, 390 16 L390 164 C330 140, 255 148, 185 176 C115 204, 48 200, 0 166 Z"
              fill={`url(#${gradPrefix}-w1)`}
            />
            <path
              d="M0 130 C74 174, 158 156, 248 104 C308 70, 355 54, 390 52 L390 198 C318 168, 240 170, 170 198 C104 224, 46 218, 0 186 Z"
              fill={`url(#${gradPrefix}-w2)`}
            />
            <path
              d="M0 154 C82 190, 168 174, 256 130 C314 101, 358 92, 390 94 L390 242 C315 210, 232 208, 158 226 C92 242, 42 238, 0 216 Z"
              fill={`url(#${gradPrefix}-w3)`}
            />
            <path
              d="M0 178 C88 214, 176 202, 268 166 C322 145, 360 140, 390 144 L390 310 L0 310 Z"
              fill={`url(#${gradPrefix}-bg)`}
            />
          </>
        )}
      </svg>

      {!isRegister && (
        <svg
          aria-hidden="true"
          viewBox="0 0 390 48"
          preserveAspectRatio="none"
          className="pointer-events-none absolute bottom-0 left-0 right-0 w-full h-[36px] sm:h-[42px]"
        >
          <path
            d="M0 32 C95 4, 185 0, 290 16 C332 22, 366 20, 390 12 L390 48 L0 48 Z"
            style={{ fill: 'var(--bg-primary)' }}
          />
        </svg>
      )}

      <div
        className={`relative z-10 flex flex-col justify-between px-6 sm:px-8 max-w-2xl mx-auto ${
          isRegister ? 'min-h-[230px] pb-14' : 'min-h-[246px] pb-14 sm:pb-16'
        }`}
      >
        <div className="flex items-center gap-2.5 self-start">
          <span className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 backdrop-blur-md flex items-center justify-center shrink-0">
            <img src="/logo.webp" alt={brandName} className="w-6 h-6 object-contain" />
          </span>
          <span className="text-base font-extrabold text-white tracking-tight">{brandName}</span>
        </div>

        <div className="text-left max-w-[88%] mt-6">
          <h1
            className={`font-extrabold text-white tracking-tight whitespace-pre-line ${
              isRegister ? 'text-[31px] leading-[1.16]' : 'text-[30px] leading-[1.14]'
            }`}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 text-sm font-medium text-white/80 leading-snug">{subtitle}</p>
          )}
        </div>
      </div>
    </div>
  );
}
