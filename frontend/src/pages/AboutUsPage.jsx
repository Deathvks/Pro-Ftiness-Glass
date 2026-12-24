/* frontend/src/pages/AboutUsPage.jsx */
import React, { useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from 'glisse';
import {
  FaDumbbell,
  FaHandshake,
  FaBrain,
  FaShieldHalved,
  FaFire,
  FaStopwatch,
  FaMapLocationDot,
  FaLayerGroup,
  FaCircleCheck,
  FaTrophy,
  FaChevronRight,
  FaCircleQuestion,
  FaUsers,
  FaLaptopCode,
  FaNewspaper,
  FaCheck,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import PublicPageFooter from '../components/PublicPageFooter';
import useAppStore from '../store/useAppStore';
import './AboutUs3D.css';

const SUPPORTS_VIEW_TIMELINE =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

/**
 * Interactive 3D tilt wrapper driven directly via DOM CSS vars (zero React re-renders).
 * Automatically disabled on touch devices and prefers-reduced-motion.
 */
function TiltCard3D({ children, className = '', maxTilt = 5.5, style }) {
  const cardRef = useRef(null);

  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse') return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    el.dataset.tilting = 'true';
    el.style.setProperty('--ry', `${(px * maxTilt * 2).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${(-py * maxTilt * 2).toFixed(2)}deg`);
  };

  const handlePointerLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    delete el.dataset.tilting;
    el.style.setProperty('--rx', '0deg');
    el.style.setProperty('--ry', '0deg');
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`pfg-about-tilt ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  );
}

/**
 * Scroll-driven 3D unfold reveal section.
 */
function Reveal3D({ children, className = '', delay = 0 }) {
  return (
    <div
      className={`pfg-about-reveal ${className}`.trim()}
      style={{ '--pfg-delay': `${delay}ms` }}
    >
      {children}
    </div>
  );
}

export default function AboutUsPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  const scrollRef = useRef(null);
  const progressBarRef = useRef(null);
  const heroInnerRef = useRef(null);
  const bgGlowRef = useRef(null);
  const prismLeftRef = useRef(null);
  const prismRightRef = useRef(null);
  const showcaseRef = useRef(null);
  const phoneLeftRef = useRef(null);
  const phoneCenterRef = useRef(null);
  const phoneRightRef = useRef(null);

  // Scroll-linked 3D parallax + phone fan + progress bar driven via rAF directly on refs (0 React re-renders)
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return undefined;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const updateScrollEffects = () => {
      rafId = 0;
      const scrollTop = container.scrollTop;
      const maxScroll = Math.max(1, container.scrollHeight - container.clientHeight);
      const progress = Math.max(0, Math.min(1, scrollTop / maxScroll));

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
      }

      if (reducedMotion) return;

      // Subtle hero depth recession on scroll
      const heroFactor = Math.min(1, scrollTop / 520);
      if (heroInnerRef.current) {
        const y = (scrollTop * 0.18).toFixed(1);
        const rx = (heroFactor * 12).toFixed(2);
        const scale = (1 - heroFactor * 0.06).toFixed(3);
        const opacity = Math.max(0.22, 1 - heroFactor * 0.78).toFixed(3);
        heroInnerRef.current.style.transform = `perspective(1000px) translate3d(0, ${y}px, 0) rotateX(${rx}deg) scale(${scale})`;
        heroInnerRef.current.style.opacity = opacity;
      }

      // Floating hero prisms parallax in opposite 3D angles
      if (prismLeftRef.current) {
        prismLeftRef.current.style.transform = `translate3d(${(-heroFactor * 42).toFixed(1)}px, ${(scrollTop * 0.36).toFixed(1)}px, 0) rotateY(${(heroFactor * 22).toFixed(1)}deg)`;
      }
      if (prismRightRef.current) {
        prismRightRef.current.style.transform = `translate3d(${(heroFactor * 42).toFixed(1)}px, ${(scrollTop * 0.28).toFixed(1)}px, 0) rotateY(${(-heroFactor * 22).toFixed(1)}deg)`;
      }

      // DRAMATIC 3D Phone Fan Showcase driven by scroll position (responsive bounds so phones never clip on mobile)
      if (showcaseRef.current) {
        const rect = showcaseRef.current.getBoundingClientRect();
        const vh = container.clientHeight || window.innerHeight || 800;
        const vw = container.clientWidth || window.innerWidth || 390;
        const rawP = 1 - (rect.top - vh * 0.08) / (vh * 0.85);
        const p = Math.max(0, Math.min(1, rawP)); // 0 = tilted fanned-in, 1 = upright fanned-wide
        const inv = 1 - p;
        const isNarrow = vw < 640;
        const sideBaseWidth = isNarrow ? Math.max(102, Math.min(156, vw * 0.285)) : 228;
        const sideScale = isNarrow ? 0.78 + p * 0.08 : 0.82 + p * 0.08;
        const maxSafeSpread = isNarrow
          ? Math.max(48, vw / 2 - (sideBaseWidth * sideScale) / 2 - 14)
          : Math.min(280, vw / 2 - sideBaseWidth * 0.52 - 20);
        const spreadBase = isNarrow ? maxSafeSpread * 0.68 : Math.min(165, maxSafeSpread * 0.6);
        const spreadX = spreadBase + p * (maxSafeSpread - spreadBase);

        if (phoneCenterRef.current) {
          const rx = (inv * (isNarrow ? 16 : 22)).toFixed(2);
          const tz = (p * (isNarrow ? 34 : 54)).toFixed(1);
          const sc = (isNarrow ? 0.92 + p * 0.08 : 0.9 + p * 0.12).toFixed(3);
          const ty = (inv * (isNarrow ? 14 : 26)).toFixed(1);
          phoneCenterRef.current.style.transform = `translate3d(0, ${ty}px, ${tz}px) rotateX(${rx}deg) scale(${sc})`;
        }
        if (phoneLeftRef.current) {
          const ry = ((isNarrow ? 22 : 30) - p * (isNarrow ? 12 : 18)).toFixed(2);
          const rx = (inv * (isNarrow ? 14 : 18)).toFixed(2);
          const rz = (-5 + p * 2).toFixed(2);
          const ty = ((isNarrow ? 22 : 34) - p * (isNarrow ? 12 : 18)).toFixed(1);
          phoneLeftRef.current.style.transform = `translate3d(${(-spreadX).toFixed(1)}px, ${ty}px, ${(-35 + p * 18).toFixed(1)}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${sideScale.toFixed(3)})`;
        }
        if (phoneRightRef.current) {
          const ry = (-(isNarrow ? 22 : 30) + p * (isNarrow ? 12 : 18)).toFixed(2);
          const rx = (inv * (isNarrow ? 14 : 18)).toFixed(2);
          const rz = (5 - p * 2).toFixed(2);
          const ty = ((isNarrow ? 22 : 34) - p * (isNarrow ? 12 : 18)).toFixed(1);
          phoneRightRef.current.style.transform = `translate3d(${spreadX.toFixed(1)}px, ${ty}px, ${(-35 + p * 18).toFixed(1)}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${rz}deg) scale(${sideScale.toFixed(3)})`;
        }
      }

      // Gentle ambient aura drift
      if (bgGlowRef.current) {
        bgGlowRef.current.style.transform = `translate3d(0, ${(-progress * 90).toFixed(1)}px, 0)`;
      }
    };

    const handleScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateScrollEffects);
    };

    updateScrollEffects();
    container.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    // Fallback reveal observer for browsers without CSS view-timeline support
    let observer = null;
    if (!SUPPORTS_VIEW_TIMELINE && typeof IntersectionObserver !== 'undefined') {
      const nodes = container.querySelectorAll('.pfg-about-reveal');
      observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.setAttribute('data-revealed', 'true');
              observer.unobserve(entry.target);
            }
          }
        },
        { root: container, threshold: 0.08, rootMargin: '80px' }
      );
      nodes.forEach((n) => observer.observe(n));
    }

    return () => {
      container.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
    };
  }, []);

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(isAuthenticated ? '/dashboard' : '/');
    }
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'AboutPage',
        '@id': 'https://profitnessglass.es/sobre-nosotros#webpage',
        url: 'https://profitnessglass.es/sobre-nosotros',
        name: '¿Qué es Pro Fitness Glass? — Quiénes Somos, Misión y Plataforma Fitness',
        description:
          'Conoce la historia, tecnología y filosofía 100% gratuita detrás de Pro Fitness Glass, la app de entrenamiento de gimnasio, hipertrofia y nutrición con diseño Glassmorphism e IA.',
        inLanguage: 'es',
      },
      {
        '@type': 'SoftwareApplication',
        name: 'Pro Fitness Glass',
        applicationCategory: 'HealthApplication',
        operatingSystem: 'Android, Web Browser, Windows, macOS, iOS',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'EUR',
        },
        description:
          'Aplicación de entrenamiento y nutrición para gimnasio 100% gratuita con sobrecarga progresiva, vídeos de técnica, animaciones anatómicas, temporizador nativo en segundo plano y asistente de IA Synapse.',
        author: {
          '@type': 'Person',
          name: 'Dylan Jesús Suárez Falcón',
          jobTitle: 'Fundador y Desarrollador Principal',
          image: 'https://profitnessglass.es/27B6A09D-BE3C-4CCD-AB66-3328BB57E60BIMG_20250601_211116.jpg',
        },
      },
      {
        '@type': 'Organization',
        name: 'Pro Fitness Glass',
        url: 'https://profitnessglass.es',
        logo: 'https://profitnessglass.es/icons/icon-512.png',
        founder: {
          '@type': 'Person',
          name: 'Dylan Jesús Suárez Falcón',
          image: 'https://profitnessglass.es/27B6A09D-BE3C-4CCD-AB66-3328BB57E60BIMG_20250601_211116.jpg',
        },
        sameAs: [
          'https://play.google.com/store/apps/details?id=com.profitnessglass.app',
        ],
      },
    ],
  };

  const modules = [
    {
      icon: <FaDumbbell size={18} />,
      title: 'Entrenamiento y Sobrecarga Progresiva',
      description:
        'Registro serie a serie con carga (kg), repeticiones y RIR/RPE. Comparativa automática frente a tu sesión previa.',
    },
    {
      icon: <FaLayerGroup size={18} />,
      title: 'Guía Biomecánica en Vídeo y Animación 3D',
      description:
        'Más de 300 ejercicios clasificados por grupo muscular, con clips en alta definición y animaciones anatómicas.',
    },
    {
      icon: <FaBrain size={18} />,
      title: 'Entrenador con Inteligencia Artificial (Synapse)',
      description:
        'Resuelve dudas de técnica, sugiere variantes y ajusta el volumen de entrenamiento según tu fatiga acumulada.',
    },
    {
      icon: <FaStopwatch size={18} />,
      title: 'Temporizador Nativo en Segundo Plano',
      description:
        'Cronómetro con servicio en primer plano y notificación flotante en Android, exacto con la pantalla bloqueada.',
    },
    {
      icon: <FaFire size={18} />,
      title: 'Nutrición y Calculadoras Deportivas',
      description:
        'TMB y TDEE con Mifflin-St Jeor, control de déficit o superávit, macronutrientes, agua y creatina.',
    },
    {
      icon: <FaMapLocationDot size={18} />,
      title: 'Radar y Mapa de Gimnasios',
      description:
        'Geolocalización en tiempo real para encontrar salas de musculación, calistenia y gimnasios cercanos.',
    },
    {
      icon: <FaTrophy size={18} />,
      title: 'Gamificación y Temas de Cristal Líquido',
      description:
        'Niveles XP, avatares y temas Glassmorphism personalizables, incluido Aurora Boreal Nivel 20.',
    },
    {
      icon: <FaUsers size={18} />,
      title: 'Red Social Deportiva y Modo Entrenador',
      description:
        'Comparte rutinas con un enlace web y permite a entrenadores seguir pesos, marcas y evolución en privado.',
    },
  ];

  const comparisonRows = [
    {
      feature: 'Rutinas Guardadas',
      ours: 'Ilimitadas y gratuitas',
      others: 'Límite de 3 o 4 en versión gratis',
    },
    {
      feature: 'Historial y Gráficos',
      ours: 'Historial completo de por vida',
      others: 'Capado a 3 meses si no pagas',
    },
    {
      feature: 'Vídeos de Técnica y 3D',
      ours: 'Vídeo HD + animación anatómica',
      others: 'GIFs simples o estáticos',
    },
    {
      feature: 'Temporizador Flotante',
      ours: 'Nativo en segundo plano (Android)',
      others: 'Se corta si bloqueas o sales',
    },
    {
      feature: 'Inteligencia Artificial',
      ours: 'Synapse IA integrada',
      others: 'No disponible o con pago mensual',
    },
    {
      feature: 'Calculadoras Científicas',
      ours: '1RM (Epley/Brzycki) + Macros TDEE',
      others: 'Requiere apps adicionales',
    },
  ];

  const glassSurfaceClass =
    'landing-liquid-glass app-lg-specular-card rounded-[28px] border border-glass-border bg-bg-secondary/45';

  return (
    <div
      ref={scrollRef}
      className="landing-page fixed inset-0 z-50 bg-bg-primary text-text-primary overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <Helmet>
        <title>¿Qué es Pro Fitness Glass? — Quiénes Somos, Misión y App de Gimnasio 100% Gratis</title>
        <meta
          name="description"
          content="Descubre qué es Pro Fitness Glass, la plataforma de gimnasio 100% gratuita creada por Dylan Jesús Suárez Falcón con sobrecarga progresiva, vídeos biomecánicos, IA Synapse y estética Glassmorphism sin suscripciones de pago."
        />
        <meta
          name="keywords"
          content="que es pro fitness glass, quienes somos pro fitness glass, app gimnasio gratis, mejor app fitness gratuita, tracker gimnasio sobrecarga progresiva, app pesas sin suscripcion, dylan jesus suarez falcon, synapse ia fitness"
        />
        <link rel="canonical" href="https://profitnessglass.es/sobre-nosotros" />
        <link rel="alternate" hrefLang="es" href="https://profitnessglass.es/sobre-nosotros" />
        <link rel="alternate" hrefLang="x-default" href="https://profitnessglass.es/sobre-nosotros" />
        <meta property="og:title" content="¿Qué es Pro Fitness Glass? — Quiénes Somos y Misión" />
        <meta
          property="og:description"
          content="La plataforma libre definitiva para registrar tus entrenamientos de fuerza, hipertrofia y nutrición deportiva. 100% gratis, sin muros de pago."
        />
        <meta property="og:url" content="https://profitnessglass.es/sobre-nosotros" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://profitnessglass.es/og-preview.jpg" />
        <meta name="twitter:image" content="https://profitnessglass.es/og-preview.jpg" />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      {/* Barra superior de progreso ligada al scroll */}
      <div className="pfg-about-progress-track" aria-hidden="true">
        <div ref={progressBarRef} className="pfg-about-progress-bar" />
      </div>

      {/* Halo ambiental sutil con paralaje suave al deslizar */}
      <div
        ref={bgGlowRef}
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          backgroundImage: [
            'radial-gradient(ellipse 65% 32% at 50% 0%, var(--color-accent-transparent), transparent 72%)',
            'radial-gradient(ellipse 55% 28% at 88% 72%, rgba(56, 189, 248, 0.06), transparent 72%)',
          ].join(', '),
        }}
      />

      {/* Cabecera sticky Liquid Glass (Glisse) */}
      <header
        className="sticky top-0 z-30 border-b border-glass-border bg-bg-primary/80 backdrop-blur-2xl"
        style={{ paddingTop: 'var(--safe-top, env(safe-area-inset-top, 0px))' }}
      >
        <div className="w-full max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LiquidGlassBackButton
              size="md"
              onClick={handleBack}
              data-glisse-refraction="off"
            />
            <Link to="/" className="flex items-center gap-2.5 min-w-0 group">
              <img
                src="/icons/icon-96.png"
                alt="Pro Fitness Glass"
                className="w-8 h-8 rounded-xl object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
              />
              <span className="text-sm sm:text-base font-extrabold tracking-tight truncate text-text-primary">
                Pro Fitness Glass
              </span>
            </Link>
          </div>

          <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-2">
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => navigate('/noticias')}
              className="app-lg-news-pill !min-h-[36px] !rounded-full !px-4 !text-xs !font-semibold !text-text-secondary hover:!text-text-primary inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FaNewspaper size={12} className="opacity-80" />
              <span>Guías y Artículos</span>
            </Button>
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => navigate('/faq')}
              className="app-lg-news-pill !min-h-[36px] !rounded-full !px-4 !text-xs !font-semibold !text-text-secondary hover:!text-text-primary inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FaCircleQuestion size={12} className="opacity-80" />
              <span>Preguntas Frecuentes (FAQ)</span>
            </Button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
              className="app-lg-accent-cta !min-h-[36px] !rounded-full !px-4 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] whitespace-nowrap"
            >
              {isAuthenticated ? 'Mi Panel' : (
                <>
                  <span className="sm:hidden">Empezar</span>
                  <span className="hidden sm:inline">Crear Cuenta Gratis</span>
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      <div className="pfg-about-stage relative z-10 w-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-12 sm:pt-20 pb-4 flex flex-col gap-16 sm:gap-20">
        {/* Hero con profundidad 3D y prismas flotantes ligados al scroll */}
        <header className="relative text-center flex flex-col items-center py-4 sm:py-6">
          {/* Prismas flotantes 3D (solo escritorio para mantener móvil limpio) */}
          <div
            ref={prismLeftRef}
            aria-hidden="true"
            className="hidden lg:block absolute -left-2 top-6 z-0 pointer-events-none"
          >
            <div className="pfg-about-prism-a landing-liquid-glass rounded-2xl border border-glass-border px-4 py-3 flex items-center gap-3 shadow-2xl">
              <div className="w-9 h-9 rounded-xl bg-accent/15 border border-accent/25 text-accent flex items-center justify-center">
                <FaDumbbell size={15} />
              </div>
              <div className="text-left">
                <div className="text-sm font-black text-text-primary leading-none tabular-nums">300+</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-text-secondary mt-1">
                  Ejercicios HD &amp; 3D
                </div>
              </div>
            </div>
          </div>

          <div
            ref={prismRightRef}
            aria-hidden="true"
            className="hidden lg:block absolute -right-2 bottom-4 z-0 pointer-events-none"
          >
            <div className="pfg-about-prism-b landing-liquid-glass rounded-2xl border border-glass-border px-4 py-3 flex items-center gap-3 shadow-2xl">
              <div className="w-9 h-9 rounded-xl bg-sky-500/15 border border-sky-500/25 text-sky-400 flex items-center justify-center">
                <FaBrain size={15} />
              </div>
              <div className="text-left">
                <div className="text-sm font-black text-text-primary leading-none tabular-nums">0 € / mes</div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-text-secondary mt-1">
                  Synapse IA incluida
                </div>
              </div>
            </div>
          </div>

          <div ref={heroInnerRef} className="relative z-10 flex flex-col items-center">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-accent/12 border border-accent/25 text-accent font-bold text-[11px] sm:text-xs uppercase tracking-wider mb-6">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              <span>Software 100% Gratuito y de Alto Rendimiento</span>
            </div>

            <h1 className="max-w-4xl text-4xl sm:text-5xl lg:text-[58px] font-black text-text-primary tracking-tight leading-[1.06] text-balance mb-6">
              Entrenamiento de Fuerza Real.{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-sky-400 to-accent">
                Sin Muros de Pago ni Trampas.
              </span>
            </h1>

            <p className="max-w-2xl text-base sm:text-lg text-text-secondary leading-relaxed text-pretty">
              <strong>Pro Fitness Glass</strong> es la plataforma integral de musculación, hipertrofia, nutrición y comunidad deportiva con estética <em>Glassmorphism</em>. Creada para devolver a los atletas una herramienta libre, rápida y rigurosa.
            </p>
          </div>
        </header>

        {/* Escaparate 3D real de la app — abanico de 3 teléfonos que se despliega al deslizar */}
        <section
          ref={showcaseRef}
          aria-label="Vista previa interactiva en 3D de Pro Fitness Glass"
          className="pfg-about-showcase-perspective relative -mt-4 sm:-mt-10 py-6 sm:py-10 flex items-center justify-center overflow-visible"
        >
          <div className="pfg-about-showcase-rig relative w-full max-w-[920px] h-[300px] sm:h-[470px] flex items-center justify-center">
            <div className="pfg-about-showcase-floor" aria-hidden="true" />

            {/* Teléfono izquierdo: Entrenamiento */}
            <div
              ref={phoneLeftRef}
              className="pfg-about-phone absolute w-[clamp(102px,28.5vw,156px)] sm:w-[228px] z-10"
            >
              <div className="pfg-about-phone-screen">
                <img
                  src="/mockups/02_entrenamiento.webp"
                  alt="Pantalla de entrenamiento y sobrecarga progresiva de Pro Fitness Glass"
                  className="w-full h-full object-cover object-top"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <span className="pfg-about-phone-caption hidden sm:inline-flex px-3 py-1 rounded-full bg-bg-secondary/95 border border-glass-border text-[10px] font-black uppercase tracking-wider text-text-secondary shadow-lg">
                Sobrecarga Progresiva
              </span>
            </div>

            {/* Teléfono derecho: Mapa muscular */}
            <div
              ref={phoneRightRef}
              className="pfg-about-phone absolute w-[clamp(102px,28.5vw,156px)] sm:w-[228px] z-10"
            >
              <div className="pfg-about-phone-screen">
                <img
                  src="/mockups/04_mapa_muscular.webp"
                  alt="Mapa térmico muscular interactivo de Pro Fitness Glass"
                  className="w-full h-full object-cover object-top"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <span className="pfg-about-phone-caption hidden sm:inline-flex px-3 py-1 rounded-full bg-bg-secondary/95 border border-glass-border text-[10px] font-black uppercase tracking-wider text-text-secondary shadow-lg">
                Mapa Muscular
              </span>
            </div>

            {/* Teléfono central: Dashboard protagonista */}
            <div
              ref={phoneCenterRef}
              className="pfg-about-phone absolute w-[clamp(124px,34.5vw,186px)] sm:w-[258px] z-20"
            >
              <div className="pfg-about-phone-screen">
                <img
                  src="/mockups/01_dashboard.webp"
                  alt="Panel principal de Pro Fitness Glass"
                  className="w-full h-full object-cover object-top"
                  loading="eager"
                  decoding="async"
                />
              </div>
              <span className="pfg-about-phone-caption inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-accent text-[var(--btn-accent-text,#09090b)] text-[10px] sm:text-[11px] font-black uppercase tracking-wider shadow-xl">
                <span className="w-1.5 h-1.5 rounded-full bg-current" />
                Pro Fitness Glass · 100% Gratis
              </span>
            </div>
          </div>
        </section>

        {/* Filosofía — layout editorial en 2 columnas con inclinación 3D */}
        <Reveal3D>
          <TiltCard3D maxTilt={4} className={`${glassSurfaceClass} p-7 sm:p-10 lg:p-12`}>
            <section aria-labelledby="mision-title">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
                <div className="lg:col-span-5 flex flex-col items-start gap-4">
                  <div className="pfg-about-tilt-pop w-11 h-11 rounded-2xl bg-accent/15 border border-accent/25 text-accent flex items-center justify-center shrink-0">
                    <FaHandshake size={20} />
                  </div>
                  <div className="space-y-2 pfg-about-tilt-pop-sm">
                    <span className="block text-xs font-extrabold text-accent uppercase tracking-[0.14em]">
                      Nuestra Filosofía
                    </span>
                    <h2
                      id="mision-title"
                      className="text-2xl sm:text-3xl lg:text-4xl font-black text-text-primary tracking-tight leading-[1.12] text-balance"
                    >
                      Por Qué Nació Pro Fitness Glass
                    </h2>
                  </div>
                </div>

                <div className="lg:col-span-7 space-y-4 text-sm sm:text-base text-text-secondary leading-relaxed text-pretty">
                  <p className="text-text-primary/95">
                    En los últimos años, la industria de las apps de fitness ha tomado un rumbo perjudicial para los deportistas: aplicaciones populares como <em>Hevy</em> o <em>Strong</em> cobran entre <strong>10 € y 15 € al mes</strong> por funciones básicas como guardar más de 3 o 4 rutinas, ver tus marcas históricas completas o usar un temporizador sin publicidad.
                  </p>
                  <p>
                    Creemos que el acceso a herramientas de salud, registro de fuerza y educación biomecánica debe ser universal. <strong>Pro Fitness Glass nació con un principio innegociable: todas las herramientas principales son y seguirán siendo 100% gratuitas</strong>, sin suscripciones obligatorias y respetando siempre la privacidad de tus datos.
                  </p>
                </div>
              </div>
            </section>
          </TiltCard3D>
        </Reveal3D>

        {/* Módulos — cuadrícula equilibrada 4×2 con entrada 3D en cascada y tilt interactivo */}
        <section aria-labelledby="caracteristicas-title" className="space-y-8">
          <Reveal3D>
            <div className="space-y-2 max-w-2xl">
              <span className="block text-xs font-extrabold text-accent uppercase tracking-[0.14em]">
                Arsenal Deportivo
              </span>
              <h2
                id="caracteristicas-title"
                className="text-2xl sm:text-4xl font-black text-text-primary tracking-tight text-balance"
              >
                ¿Qué Incluye Nuestra Plataforma?
              </h2>
              <p className="text-sm sm:text-base text-text-secondary leading-relaxed text-pretty">
                Todo lo necesario para progresar en el gimnasio desde el primer día, reunido en una sola app.
              </p>
            </div>
          </Reveal3D>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 items-stretch">
            {modules.map((mod, idx) => (
              <Reveal3D key={mod.title} delay={idx * 45} className="h-full">
                <TiltCard3D
                  maxTilt={8.5}
                  className={`${glassSurfaceClass} p-6 flex flex-col gap-4 h-full hover:border-accent/40`}
                >
                  <article className="flex flex-col gap-4 h-full">
                    <div className="pfg-about-tilt-pop w-11 h-11 rounded-2xl bg-accent/12 border border-accent/25 text-accent flex items-center justify-center shrink-0">
                      {mod.icon}
                    </div>
                    <div className="space-y-2 pfg-about-tilt-pop-sm">
                      <h3 className="text-base sm:text-[17px] font-bold text-text-primary leading-snug text-balance">
                        {mod.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-text-secondary leading-relaxed text-pretty">
                        {mod.description}
                      </p>
                    </div>
                  </article>
                </TiltCard3D>
              </Reveal3D>
            ))}
          </div>
        </section>

        {/* Comparativa */}
        <Reveal3D>
          <section aria-labelledby="comparativa-title" className="space-y-8">
            <div className="space-y-2 max-w-2xl">
              <span className="block text-xs font-extrabold text-accent uppercase tracking-[0.14em]">
                Comparativa
              </span>
              <h2
                id="comparativa-title"
                className="text-2xl sm:text-4xl font-black text-text-primary tracking-tight text-balance"
              >
                ¿En Qué Nos Diferenciamos?
              </h2>
              <p className="text-sm sm:text-base text-text-secondary leading-relaxed text-pretty">
                Compara objetivamente lo que ofrece Pro Fitness Glass frente a las alternativas tradicionales del mercado.
              </p>
            </div>

            <div className={`${glassSurfaceClass} overflow-hidden`}>
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-xs sm:text-sm border-collapse min-w-[560px]">
                  <thead>
                    <tr className="border-b border-glass-border bg-black/10 dark:bg-white/[0.03]">
                      <th scope="col" className="py-4 px-5 sm:px-6 text-[11px] font-extrabold uppercase tracking-wider text-text-secondary w-[34%]">
                        Funcionalidad
                      </th>
                      <th scope="col" className="py-4 px-5 sm:px-6 text-[11px] font-extrabold uppercase tracking-wider text-accent w-[34%]">
                        Pro Fitness Glass
                      </th>
                      <th scope="col" className="py-4 px-5 sm:px-6 text-[11px] font-extrabold uppercase tracking-wider text-text-secondary w-[32%]">
                        Otras Apps (Hevy, Strong...)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-glass-border">
                    {comparisonRows.map((row) => (
                      <tr key={row.feature} className="hover:bg-black/[0.03] dark:hover:bg-white/[0.02] transition-colors">
                        <td className="py-4 px-5 sm:px-6 font-semibold text-text-primary">
                          {row.feature}
                        </td>
                        <td className="py-4 px-5 sm:px-6 text-text-primary font-semibold">
                          <span className="inline-flex items-center gap-2.5">
                            <span className="w-5 h-5 rounded-full bg-accent/15 border border-accent/35 text-accent flex items-center justify-center shrink-0">
                              <FaCheck size={10} />
                            </span>
                            <span>{row.ours}</span>
                          </span>
                        </td>
                        <td className="py-4 px-5 sm:px-6 text-text-secondary">
                          {row.others}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        </Reveal3D>

        {/* Creador — retrato 3D con aro orbital giratorio y tilt */}
        <Reveal3D>
          <TiltCard3D maxTilt={4.5} className={`${glassSurfaceClass} p-7 sm:p-10 lg:p-12`}>
            <section aria-labelledby="creador-title">
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center">
                <div className="md:col-span-4 flex justify-center">
                  <div className="relative w-48 h-48 sm:w-56 sm:h-56 flex items-center justify-center pfg-about-tilt-pop">
                    {/* Aro orbital suave rotando */}
                    <div
                      aria-hidden="true"
                      className="pfg-about-orbit-ring absolute inset-0 rounded-full opacity-75"
                      style={{
                        background:
                          'conic-gradient(from 0deg, color-mix(in srgb, var(--color-accent) 70%, transparent), transparent 32%, rgba(56, 189, 248, 0.55) 60%, transparent 88%, color-mix(in srgb, var(--color-accent) 70%, transparent))',
                        padding: '2px',
                        WebkitMask:
                          'linear-gradient(#000 0 0) content-box, linear-gradient(#000 0 0)',
                        WebkitMaskComposite: 'xor',
                        maskComposite: 'exclude',
                      }}
                    />
                    <div className="relative w-44 h-44 sm:w-52 sm:h-52 rounded-full p-1.5 bg-gradient-to-b from-accent/40 via-glass-border to-transparent shadow-2xl">
                      <div className="relative w-full h-full rounded-full overflow-hidden bg-bg-primary ring-1 ring-white/10">
                        <img
                          src="/27B6A09D-BE3C-4CCD-AB66-3328BB57E60BIMG_20250601_211116.jpg"
                          alt="Dylan Jesús Suárez Falcón — Creador de Pro Fitness Glass"
                          className="w-full h-full object-cover object-[50%_22%] scale-[1.12] brightness-[0.88] contrast-[1.06] transition-transform duration-500 hover:scale-[1.16]"
                          loading="lazy"
                        />
                        <div
                          className="pointer-events-none absolute inset-0"
                          style={{
                            background:
                              'radial-gradient(circle at 50% 42%, transparent 48%, rgba(var(--bg-primary-rgb, 15, 23, 42), 0.52) 100%)',
                          }}
                        />
                        <div
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-16"
                          style={{
                            background:
                              'linear-gradient(to top, rgba(var(--bg-primary-rgb, 15, 23, 42), 0.68), transparent)',
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="md:col-span-8 text-center md:text-left space-y-4 pfg-about-tilt-pop-sm">
                  <div className="space-y-1.5">
                    <span className="block text-xs font-extrabold text-accent uppercase tracking-[0.14em]">
                      Creador y Desarrollador Principal
                    </span>
                    <h2
                      id="creador-title"
                      className="text-2xl sm:text-4xl font-black text-text-primary tracking-tight"
                    >
                      Dylan Jesús Suárez Falcón
                    </h2>
                  </div>

                  <p className="text-sm sm:text-base text-text-secondary leading-relaxed max-w-2xl mx-auto md:mx-0 text-pretty">
                    Apasionado del entrenamiento de fuerza, la biomecánica deportiva y la ingeniería de software moderna. Pro Fitness Glass fue concebida y desarrollada desde cero con la visión de combinar tecnología punta (React, Vite, Capacitor nativo y arquitectura PWA) con el respeto total hacia la comunidad del gimnasio.
                  </p>

                  <div className="flex items-center justify-center md:justify-start gap-2.5 flex-wrap pt-1">
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/5 dark:bg-white/[0.06] border border-glass-border text-xs font-semibold text-text-secondary">
                      <FaLaptopCode size={13} className="text-accent" />
                      <span>Desarrollo Independiente</span>
                    </span>
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/5 dark:bg-white/[0.06] border border-glass-border text-xs font-semibold text-text-secondary">
                      <FaShieldHalved size={13} className="text-accent" />
                      <span>Privacidad y 2FA</span>
                    </span>
                    <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-black/5 dark:bg-white/[0.06] border border-glass-border text-xs font-semibold text-text-secondary">
                      <FaCircleCheck size={13} className="text-accent" />
                      <span>Sin Venta de Datos</span>
                    </span>
                  </div>
                </div>
              </div>
            </section>
          </TiltCard3D>
        </Reveal3D>

        {/* CTA final con profundidad 3D y botones Glisse de igual altura */}
        <Reveal3D>
          <TiltCard3D maxTilt={2.2} className={`${glassSurfaceClass} text-center p-8 sm:p-12 lg:p-14`}>
            <section aria-labelledby="cta-heading">
              <div className="max-w-2xl mx-auto space-y-4 pfg-about-tilt-pop-sm">
                <h2
                  id="cta-heading"
                  className="text-2xl sm:text-4xl font-black text-text-primary tracking-tight leading-[1.12] text-balance"
                >
                  ¿Listo para llevar tu entrenamiento al siguiente nivel?
                </h2>
                <p className="text-sm sm:text-base text-text-secondary leading-relaxed text-pretty">
                  Únete a Pro Fitness Glass hoy mismo. Regístrate en segundos y empieza a registrar tus marcas de forma gratuita.
                </p>
              </div>

              <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3.5 pfg-about-tilt-pop">
                <Button
                  type="button"
                  variant="filled"
                  tint="var(--color-accent)"
                  data-glisse-refraction="off"
                  onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
                  className="app-lg-accent-cta w-full sm:w-auto !min-h-[48px] !rounded-full !px-7 !text-sm sm:!text-base !font-extrabold !text-[var(--btn-accent-text,#09090b)] justify-center"
                >
                  {isAuthenticated ? 'Ir a mi Panel de Entrenamiento' : 'Crear Cuenta Gratis'}
                </Button>

                <Button
                  type="button"
                  variant="glass"
                  data-glisse-refraction="off"
                  onClick={() => navigate('/faq')}
                  className="app-lg-news-pill w-full sm:w-auto !min-h-[48px] !rounded-full !px-6 !text-sm sm:!text-base !font-bold !text-text-primary inline-flex items-center justify-center gap-2"
                >
                  <span>Ver Preguntas Frecuentes (FAQ)</span>
                  <FaChevronRight size={12} />
                </Button>
              </div>
            </section>
          </TiltCard3D>
        </Reveal3D>

        <PublicPageFooter />
      </div>
    </div>
  );
}
