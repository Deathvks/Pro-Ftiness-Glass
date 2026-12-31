/* frontend/src/pages/LandingPage.jsx */
import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
    Dumbbell, Activity, Shield, ChevronRight, ChevronLeft, Utensils,
    LineChart, Users, Zap, Smartphone, Trophy, ArrowRight,
    Globe, Download, Sparkles, Bot, Apple, Check, ShieldCheck, Newspaper
} from 'lucide-react';
import { Button } from 'glisse';
import { FaGooglePlay } from 'react-icons/fa';
import { FaCalculator, FaDumbbell, FaFireFlameCurved, FaHeartPulse, FaListCheck, FaUtensils, FaNewspaper, FaCircleQuestion, FaTrophy, FaShirt } from 'react-icons/fa6';
import { Helmet } from 'react-helmet-async';

import packageJson from '../../package.json';
import socialService from '../services/socialService';
import PublicPageFooter from '../components/PublicPageFooter';
import PartnerBadge3D from '../components/PartnerBadge3D';
import './Landing3D.css';
const loadLandingGlassShowcase = () => import('../components/LandingGlassShowcase');
const LandingGlassShowcase = React.lazy(loadLandingGlassShowcase);

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
const BACKEND_BASE_URL = API_BASE_URL.endsWith('/api') ? API_BASE_URL.slice(0, -4) : API_BASE_URL;

// --- COMPONENTES AUXILIARES ---

const TikTokIcon = ({ size = 20, className }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
    </svg>
);

const SUPPORTS_VIEW_TIMELINE =
    typeof CSS !== 'undefined' &&
    typeof CSS.supports === 'function' &&
    CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

let sharedRevealObserver = null;

const observeRevealNode = (el) => {
    if (!el || SUPPORTS_VIEW_TIMELINE) return () => {};
    if (!sharedRevealObserver) {
        const rootElement = document.getElementById('landing-scroll-container');
        sharedRevealObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        const target = entry.target;
                        target.setAttribute('data-revealed', 'true');
                        sharedRevealObserver.unobserve(target);
                    }
                }
            },
            { root: rootElement || null, threshold: 0, rootMargin: '240px' }
        );
    }
    sharedRevealObserver.observe(el);
    return () => {
        if (sharedRevealObserver && el) sharedRevealObserver.unobserve(el);
    };
};

// --- ELEMENTOS FLOTANTES 3D LIQUID GLASS EN HERO ---
const FloatingHeroElements = ({ heroRef }) => (
    <div ref={heroRef} className="landing-floating-elements absolute inset-0 pointer-events-none overflow-hidden z-10 hidden lg:block" aria-hidden="true">
        {/* Halo orbital sutil estático para profundidad Liquid Glass */}
        <div
            className="absolute top-[210px] left-1/2 -translate-x-1/2 -translate-y-1/2 w-[760px] h-[760px] rounded-full border border-white/10 opacity-40"
            style={{
                background: 'radial-gradient(circle, transparent 58%, rgba(255, 255, 255, 0.035) 68%, transparent 72%)',
            }}
        />

        {/* Prisma flotante superior izquierdo: Sobrecarga Progresiva */}
        <div className="absolute top-[148px] left-[3%] xl:left-[6%] pfg-land-prism-parallax-left">
            <div className="pfg-float-depth-a landing-glass-prism app-lg-specular-card rounded-[24px] px-4 py-3 flex items-center gap-3 min-w-[215px]">
                <div
                    className="w-10 h-10 rounded-[14px] text-white flex items-center justify-center shrink-0 border border-white/30"
                    style={{
                        background: 'linear-gradient(145deg, #0ea5e9, #2563eb)',
                        boxShadow: '0 8px 20px rgba(14, 165, 233, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
                    }}
                >
                    <FaDumbbell size={16} />
                </div>
                <div className="text-left leading-tight">
                    <span className="block text-[10px] font-black uppercase tracking-wider text-text-tertiary">Récord 1RM</span>
                    <span className="block text-sm font-black text-text-primary">Press Banca · 112 kg</span>
                </div>
            </div>
        </div>

        {/* Prisma flotante medio izquierdo: Macros IA */}
        <div className="absolute top-[492px] left-[2.5%] xl:left-[4%] pfg-land-prism-parallax-left-low">
            <div className="pfg-float-depth-b landing-glass-prism app-lg-specular-card rounded-[24px] px-4 py-3 flex items-center gap-3 min-w-[205px]">
                <div
                    className="w-10 h-10 rounded-[14px] text-white flex items-center justify-center shrink-0 border border-white/30"
                    style={{
                        background: 'linear-gradient(145deg, #f59e0b, #ea580c)',
                        boxShadow: '0 8px 20px rgba(245, 158, 11, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
                    }}
                >
                    <FaFireFlameCurved size={16} />
                </div>
                <div className="text-left leading-tight">
                    <span className="block text-[10px] font-black uppercase tracking-wider text-text-tertiary">Macros IA</span>
                    <span className="block text-sm font-black text-text-primary">182 g Proteína · 98%</span>
                </div>
            </div>
        </div>

        {/* Prisma flotante inferior derecho: Recuperación SNC */}
        <div className="absolute top-[492px] right-[2.5%] xl:right-[4%] pfg-land-prism-parallax-right">
            <div className="pfg-float-depth-a landing-glass-prism app-lg-specular-card rounded-[24px] px-4 py-3 flex items-center gap-3 min-w-[205px]">
                <div
                    className="w-10 h-10 rounded-[14px] text-white flex items-center justify-center shrink-0 border border-white/30"
                    style={{
                        background: 'linear-gradient(145deg, #a855f7, #6366f1)',
                        boxShadow: '0 8px 20px rgba(168, 85, 247, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.5)',
                    }}
                >
                    <FaHeartPulse size={16} />
                </div>
                <div className="text-left leading-tight">
                    <span className="block text-[10px] font-black uppercase tracking-wider text-text-tertiary">Recuperación</span>
                    <span className="block text-sm font-black text-text-primary">Mapa Térmico · 94%</span>
                </div>
            </div>
        </div>
    </div>
);

const GymBot = ({ isDocked }) => (
    <div
        aria-hidden="true"
        className={`landing-gym-bot fixed z-30 transition-[transform,opacity] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] pointer-events-none origin-top sm:origin-right
            ${isDocked
                ? 'top-1/2 -translate-y-1/2 right-4 sm:right-10 lg:right-10 scale-[0.22] sm:scale-[0.40] opacity-20 sm:opacity-40 translate-x-0' 
                : 'top-[calc(var(--safe-top,0px)+116px)] sm:top-[22%] right-1/2 translate-x-1/2 sm:translate-x-0 sm:right-16 lg:right-24 scale-[0.40] sm:scale-100 opacity-100'
            }
        `}
    >
        <div className="w-40 h-40 relative group sm:pointer-events-auto">
            <div className="w-full h-full relative">
                <div
                    className={`absolute inset-4 rounded-[2.5rem] flex flex-col items-center justify-center z-20 transition-transform duration-300 group-hover:scale-105
                    bg-gradient-to-br from-white/95 to-white/75 
                    border border-white/60 
                    shadow-[0_10px_28px_-10px_rgba(0,0,0,0.14)]
                    dark:bg-gradient-to-br dark:from-gray-800/95 dark:to-slate-950/90
                    dark:border-white/15
                    dark:shadow-[0_10px_28px_-10px_rgba(0,0,0,0.45)]
                    ${isDocked ? 'shadow-accent/30' : ''}
                    `}
                >
                    <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-[2.5rem] pointer-events-none"></div>
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-1.5 h-6 bg-gray-300 dark:bg-gray-600 rounded-full"></div>
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-accent shadow-[0_0_12px_var(--accent)] z-10"></div>

                    <div className="relative w-full px-6 py-2 flex flex-col items-center gap-3 z-10">
                        <div className="flex gap-6 w-full justify-center">
                            <div className="w-3.5 h-5 bg-accent rounded-full shadow-[0_0_10px_var(--accent)]"></div>
                            <div className="w-3.5 h-5 bg-accent rounded-full shadow-[0_0_10px_var(--accent)]"></div>
                        </div>
                        <div className="w-6 h-3 bg-gray-400/50 dark:bg-gray-500/50 rounded-b-full group-hover:bg-accent/80 transition-colors"></div>
                    </div>
                </div>

                <div className="absolute top-1/2 -left-7 w-12 h-12 flex items-center justify-center origin-right -rotate-12">
                    <div className="w-full h-2 bg-gray-300 dark:bg-gray-700 absolute right-0 rounded-full"></div>
                    <div className="absolute left-0 p-1.5 bg-accent rounded-lg shadow-lg text-accent-contrast transform -rotate-90 border border-white/20">
                        <Dumbbell size={18} fill="currentColor" />
                    </div>
                </div>

                <div className="absolute top-1/2 -right-7 w-12 h-12 flex items-center justify-center origin-left rotate-12">
                    <div className="w-full h-2 bg-gray-300 dark:bg-gray-700 absolute left-0 rounded-full"></div>
                    <div className="absolute right-0 p-1.5 bg-accent rounded-lg shadow-lg text-accent-contrast transform rotate-90 border border-white/20">
                        <Dumbbell size={18} fill="currentColor" />
                    </div>
                </div>

                <div className={`absolute -top-24 -left-28 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-4 py-2 rounded-2xl rounded-br-none text-xs font-bold text-accent shadow-xl transition-[transform,opacity] duration-300 origin-bottom-right z-30
                    ${isDocked ? 'opacity-0 scale-50 group-hover:opacity-100 group-hover:scale-100' : 'opacity-0'}
                `}>
                    ¡Dale caña! 🔥
                </div>
            </div>
        </div>
    </div>
);

const LandingTiltCard3D = ({ children, className = '', maxTilt = 7 }) => {
    const ref = useRef(null);
    const rectRef = useRef(null);
    const rafRef = useRef(null);
    const lastPointerRef = useRef({ x: 0, y: 0 });

    const handleEnter = (e) => {
        if (e.pointerType === 'touch' || !ref.current) return;
        rectRef.current = ref.current.getBoundingClientRect();
    };

    const handleMove = (e) => {
        const el = ref.current;
        if (!el || e.pointerType === 'touch') return;
        lastPointerRef.current.x = e.clientX;
        lastPointerRef.current.y = e.clientY;
        if (rafRef.current !== null) return;
        rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            const node = ref.current;
            if (!node) return;
            const rect = rectRef.current || node.getBoundingClientRect();
            rectRef.current = rect;
            if (!rect.width || !rect.height) return;
            const px = (lastPointerRef.current.x - rect.left) / rect.width;
            const py = (lastPointerRef.current.y - rect.top) / rect.height;
            const ry = (px - 0.5) * 2 * maxTilt;
            const rx = (0.5 - py) * 2 * maxTilt;
            if (node.getAttribute('data-tilting') !== 'true') {
                node.setAttribute('data-tilting', 'true');
            }
            node.style.setProperty('--lrx', `${rx.toFixed(2)}deg`);
            node.style.setProperty('--lry', `${ry.toFixed(2)}deg`);
        });
    };

    const handleLeave = () => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }
        rectRef.current = null;
        const el = ref.current;
        if (!el) return;
        el.removeAttribute('data-tilting');
        el.style.setProperty('--lrx', '0deg');
        el.style.setProperty('--lry', '0deg');
    };

    return (
        <div
            ref={ref}
            onPointerEnter={handleEnter}
            onPointerMove={handleMove}
            onPointerLeave={handleLeave}
            onPointerCancel={handleLeave}
            className={`pfg-land-tilt ${className}`}
        >
            {children}
        </div>
    );
};

const ScrollRevealCard = ({ children, delay = 0, className = "", variant = "" }) => {
    const ref = useRef(null);

    useEffect(() => {
        if (SUPPORTS_VIEW_TIMELINE || !ref.current) return undefined;
        return observeRevealNode(ref.current);
    }, []);

    return (
        <div
            ref={ref}
            data-reveal={variant || undefined}
            className={`${variant ? 'pfg-land-reveal' : 'pfg-reveal-card'} ${className}`}
            style={delay ? { '--pfg-reveal-delay': `${delay}ms` } : undefined}
        >
            {children}
        </div>
    );
};

const FeatureCard = ({ icon: Icon, title, desc, delay, reveal = 'left' }) => (
    <ScrollRevealCard delay={delay} variant={reveal} className="h-full">
        <LandingTiltCard3D maxTilt={6} className="landing-liquid-glass app-lg-specular-card h-full p-6 sm:p-8 rounded-[32px] flex flex-col items-center text-center hover:ring-1 hover:ring-accent/50 group relative">
            <div className="pfg-land-tilt-pop relative z-10 p-4 rounded-[20px] bg-accent/10 text-accent mb-6 group-hover:bg-accent group-hover:text-accent-contrast transition-[transform,background-color] duration-300 group-hover:scale-110 ring-1 ring-accent/30 shadow-sm">
                <Icon size={32} strokeWidth={1.5} />
            </div>
            <h3 className="pfg-land-tilt-pop-sm relative z-10 font-bold text-text-primary text-xl mb-3">{title}</h3>
            <p className="relative z-10 text-sm font-medium text-text-secondary leading-relaxed">{desc}</p>
        </LandingTiltCard3D>
    </ScrollRevealCard>
);

const BentoCard = ({ children, className = "", delay = 0, bgIcon: BgIcon, bgIconColor = "text-text-primary", reveal = "left" }) => (
    <ScrollRevealCard delay={delay} variant={reveal} className={className}>
        <LandingTiltCard3D maxTilt={5} className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-accent/50 group relative overflow-hidden">
            {BgIcon && (
                <div className={`absolute -bottom-12 -right-12 opacity-[0.035] group-hover:opacity-[0.08] transition-opacity duration-500 pointer-events-none ${bgIconColor}`}>
                    <BgIcon size={240} />
                </div>
            )}

            {children}
        </LandingTiltCard3D>
    </ScrollRevealCard>
);

const DeferredLandingSection = ({ children, minHeight = 420, rootMargin = '900px 0px' }) => {
    const [shouldMount, setShouldMount] = useState(false);
    const holderRef = useRef(null);

    useEffect(() => {
        if (shouldMount) return undefined;
        const node = holderRef.current;
        if (!node || typeof IntersectionObserver === 'undefined') {
            setShouldMount(true);
            return undefined;
        }
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting)) {
                    setShouldMount(true);
                    observer.disconnect();
                }
            },
            { rootMargin }
        );
        observer.observe(node);
        return () => observer.disconnect();
    }, [shouldMount, rootMargin]);

    return (
        <div ref={holderRef} className="w-full" style={shouldMount ? undefined : { minHeight }}>
            {shouldMount ? children : null}
        </div>
    );
};

const MockupGallery = () => {
    const scrollRef = useRef(null);
    const slideRefs = useRef([]);
    const rafRef = useRef(null);
    const initializedRef = useRef(false);
    const images = [
        { src: '/mockups/01_dashboard.webp', alt: 'Panel de inicio y resumen diario de progreso en Pro Fitness Glass' },
        { src: '/mockups/02_entrenamiento.webp', alt: 'Registro de entrenamientos, sobrecarga progresiva y avisos inteligentes en el gimnasio' },
        { src: '/mockups/03_nutricion.webp', alt: 'Seguimiento nutricional de calorías, proteínas, carbohidratos, grasas e hidratación con IA' },
        { src: '/mockups/04_mapa_muscular.webp', alt: 'Mapa térmico anatómico de fatiga y recuperación muscular' },
        { src: '/mockups/05_rutinas.webp', alt: 'Rutinas de gimnasio y volumen muscular semanal' },
        { src: '/mockups/06_gps_cardio.webp', alt: 'Ruta GPS y seguimiento de cardio en directo' },
        { src: '/mockups/07_progreso.webp', alt: 'Gráficas de evolución de fuerza, volumen y 1RM' },
        { src: '/mockups/08_comunidad.webp', alt: 'Comunidad fitness, ranking de amigos, rachas y retos semanales' },
        { src: '/mockups/09_apariencia.webp', alt: 'Personalización de temas visuales Liquid Glass, Galaxia, OLED y acentos dinámicos' }
    ];

    const slideCentersRef = useRef([]);
    const slideMetricsRef = useRef({ width: 0, isMobile: false, reduced: false });

    const measureCoverflow = () => {
        const scroller = scrollRef.current;
        if (!scroller) return;
        const reduced =
            typeof window !== 'undefined' &&
            window.matchMedia &&
            window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
        slideMetricsRef.current = { width: scroller.clientWidth, isMobile, reduced };
        slideCentersRef.current = slideRefs.current.map((slide) =>
            slide ? slide.offsetLeft + slide.offsetWidth / 2 : null
        );
    };

    const applyCoverflow = () => {
        const scroller = scrollRef.current;
        if (!scroller) return;
        const { width, isMobile, reduced } = slideMetricsRef.current;
        const scrollerWidth = width || scroller.clientWidth;
        const isDesktop = !isMobile && scrollerWidth >= 700;
        const maxAngle = reduced ? 0 : isDesktop ? 14 : 22;
        const center = scroller.scrollLeft + scrollerWidth / 2;
        const span = Math.max(220, scrollerWidth * (isDesktop ? 0.62 : 0.68));

        slideRefs.current.forEach((slide, idx) => {
            if (!slide) return;
            const slideCenter = slideCentersRef.current[idx] ?? (slide.offsetLeft + slide.offsetWidth / 2);
            const norm = Math.max(-1.45, Math.min(1.45, (slideCenter - center) / span));
            const absNorm = Math.abs(norm);
            const rotateY = reduced ? 0 : -norm * maxAngle;
            const scale = reduced ? 1 : Math.max(isDesktop ? 0.88 : 0.76, (isDesktop ? 1.02 : 1.04) - absNorm * (isDesktop ? 0.12 : 0.18));
            const translateZ = reduced ? 0 : Math.max(isDesktop ? -55 : -110, (isDesktop ? 16 : 26) - absNorm * (isDesktop ? 50 : 82));
            const opacity = Math.max(isDesktop ? 0.78 : 0.42, 1 - absNorm * (isDesktop ? 0.18 : 0.34));

            slide.style.transform = `translate3d(0, 0, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
            slide.style.opacity = opacity.toFixed(3);
            slide.style.zIndex = String(Math.round(30 - absNorm * 10));
            const isActive = absNorm < (isDesktop ? 0.32 : 0.24);
            if (isActive && slide.getAttribute('data-active') !== 'true') {
                slide.setAttribute('data-active', 'true');
            } else if (!isActive && slide.hasAttribute('data-active')) {
                slide.removeAttribute('data-active');
            }
        });
    };

    const scheduleCoverflow = () => {
        if (rafRef.current !== null) return;
        rafRef.current = requestAnimationFrame(() => {
            rafRef.current = null;
            applyCoverflow();
        });
    };

    const centerSlide = (index, behavior = 'smooth') => {
        const scroller = scrollRef.current;
        const slide = slideRefs.current[index];
        if (!scroller || !slide) return;
        const targetLeft = slide.offsetLeft - (scroller.clientWidth - slide.clientWidth) / 2;
        scroller.scrollTo({ left: Math.max(0, targetLeft), behavior });
    };

    useEffect(() => {
        const scroller = scrollRef.current;
        if (!scroller) return undefined;

        if (!initializedRef.current) {
            initializedRef.current = true;
            requestAnimationFrame(() => {
                measureCoverflow();
                if (typeof window !== 'undefined' && window.innerWidth >= 768) {
                    scroller.scrollTo({ left: 0, behavior: 'instant' });
                } else {
                    centerSlide(1, 'instant');
                }
                applyCoverflow();
            });
        } else {
            measureCoverflow();
            applyCoverflow();
        }

        const onResize = () => {
            measureCoverflow();
            scheduleCoverflow();
        };
        window.addEventListener('resize', onResize, { passive: true });
        return () => {
            window.removeEventListener('resize', onResize);
            if (rafRef.current !== null) {
                cancelAnimationFrame(rafRef.current);
                rafRef.current = null;
            }
        };
    }, []);

    const scroll = (direction) => {
        if (scrollRef.current) {
            const scrollAmount = window.innerWidth > 640 ? 290 : 235;
            scrollRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    return (
        <div className="w-full mt-14 mb-8 relative z-20 group">
            <ScrollRevealCard delay={120} variant="desk">
                <div className="pfg-land-coverflow-stage relative">
                    <div className="pfg-land-coverflow-floor" aria-hidden="true" />
                    <Button
                        type="button"
                        variant="glass"
                        size="lg"
                        data-glisse-refraction="off"
                        onClick={() => scroll('left')}
                        aria-label="Desplazar galería a la izquierda"
                        icon={<ChevronLeft size={22} strokeWidth={2.5} />}
                        className="app-lg-back-btn hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-40 opacity-85 hover:opacity-100 transition-opacity duration-200"
                    />
                    <Button
                        type="button"
                        variant="glass"
                        size="lg"
                        data-glisse-refraction="off"
                        onClick={() => scroll('right')}
                        aria-label="Desplazar galería a la derecha"
                        icon={<ChevronRight size={22} strokeWidth={2.5} />}
                        className="app-lg-back-btn hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-40 opacity-85 hover:opacity-100 transition-opacity duration-200"
                    />

                    <div
                        ref={scrollRef}
                        onScroll={scheduleCoverflow}
                        tabIndex={0}
                        role="region"
                        aria-label="Capturas interactivas en 3D de Pro Fitness Glass"
                        className="pfg-land-coverflow-scroller flex items-center gap-2 sm:gap-4 overflow-x-auto py-12 sm:py-14 snap-x snap-mandatory relative focus:outline-none"
                    >
                        {images.map((img, i) => (
                            <button
                                key={i}
                                ref={(el) => { slideRefs.current[i] = el; }}
                                type="button"
                                onClick={() => centerSlide(i)}
                                aria-label={`Centrar captura: ${img.alt}`}
                                className="pfg-land-coverflow-slide landing-liquid-glass app-lg-specular-card snap-center md:snap-start shrink-0 w-[216px] sm:w-[264px] p-1.5 relative rounded-[2rem] sm:rounded-[2.3rem] cursor-pointer focus:outline-none"
                            >
                                <img
                                    src={img.src}
                                    alt={img.alt}
                                    width={600}
                                    height={1067}
                                    className="w-full h-auto object-contain rounded-[1.65rem] sm:rounded-[1.95rem] pointer-events-none select-none"
                                    loading="lazy"
                                    decoding="async"
                                />
                            </button>
                        ))}
                    </div>
                </div>
            </ScrollRevealCard>
        </div>
    );
};

// --- COMPONENTE PRINCIPAL ---

const LandingPage = ({ onLogin, onRegister }) => {
    const currentYear = new Date().getFullYear();
    const appVersion = packageJson.version;

    const [isVisible, setIsVisible] = useState(false);
    const [isDocked, setIsDocked] = useState(false);
    const isDockedRef = useRef(false);
    const isHeaderHiddenRef = useRef(false);
    const landingNavRef = useRef(null);
    const scrollRafRef = useRef(null);
    const lastScrollY = useRef(0);
    const accumulatedDownRef = useRef(0);
    const accumulatedUpRef = useRef(0);
    const [communityUsers, setCommunityUsers] = useState([]);
    const [apkDownloadUrl, setApkDownloadUrl] = useState(null);
    const pageRef = useRef(null);
    const containerRef = useRef(null);
    const contentRef = useRef(null);
    const progressBarRef = useRef(null);
    const heroGridRef = useRef(null);
    const heroDepthRef = useRef(null);
    const heroPrismsRef = useRef(null);
    const maxScrollRef = useRef(1);
    const lastHeroPRef = useRef(-1);

    useEffect(() => {
        const scroller = containerRef.current;
        const content = contentRef.current;
        if (!scroller || !content) return undefined;
        const updateMaxScroll = () => {
            maxScrollRef.current = Math.max(1, scroller.scrollHeight - scroller.clientHeight);
        };
        updateMaxScroll();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', updateMaxScroll, { passive: true });
            return () => window.removeEventListener('resize', updateMaxScroll);
        }
        const ro = new ResizeObserver(updateMaxScroll);
        ro.observe(content);
        ro.observe(scroller);
        return () => ro.disconnect();
    }, []);

    useEffect(() => {
        setIsVisible(true);

        const fetchCommunityPreview = async () => {
            try {
                const response = await socialService.getLeaderboard();
                const usersList = Array.isArray(response) ? response : (response.data || []);

                const validUsers = usersList
                    .filter(user => user.profile_image_url)
                    .slice(0, 5)
                    .map(user => {
                        if (user.profile_image_url.startsWith('http')) {
                            return user.profile_image_url;
                        }
                        return `${BACKEND_BASE_URL}${user.profile_image_url}`;
                    });

                setCommunityUsers(validUsers);
            } catch (error) {
                console.log('Modo vista previa: No se pudieron cargar avatares reales.', error);
            }
        };

        const fetchVersionInfo = async () => {
            try {
                const response = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
                if (response.ok) {
                    const data = await response.json();
                    if (data && data.downloadUrl) {
                        setApkDownloadUrl(data.downloadUrl);
                    }
                }
            } catch (error) {
                console.warn("No se pudo obtener la información de versión dinámica", error);
            }
        };

        fetchCommunityPreview();
        fetchVersionInfo();

        // Precargar el chunk e imagen de "Prueba cómo se siente nuestro cristal" en idle
        // para que esté listo al instante antes de que el usuario llegue haciendo scroll.
        const preloadShowcase = () => {
            loadLandingGlassShowcase().catch(() => {});
            const img = new Image();
            img.decoding = 'async';
            img.src = '/assets/themes/ocean.webp';
        };
        let idleId = null;
        let timeoutId = null;
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
            idleId = window.requestIdleCallback(preloadShowcase, { timeout: 1800 });
        } else {
            timeoutId = window.setTimeout(preloadShowcase, 1000);
        }
        return () => {
            if (idleId !== null && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
                window.cancelIdleCallback(idleId);
            }
            if (timeoutId !== null) window.clearTimeout(timeoutId);
        };
    }, []);

    const syncLandingNavDOM = () => {
        const nav = landingNavRef.current;
        if (!nav) return;
        if (isHeaderHiddenRef.current) {
            nav.style.transform = 'translate3d(0, -100%, 0)';
            nav.style.opacity = '0';
            nav.style.pointerEvents = 'none';
        } else {
            nav.style.transform = 'translate3d(0, 0, 0)';
            nav.style.opacity = '1';
            nav.style.pointerEvents = 'auto';
        }
    };

    const handleScroll = (e) => {
        const target = e.currentTarget;
        if (scrollRafRef.current !== null) return;
        scrollRafRef.current = requestAnimationFrame(() => {
            scrollRafRef.current = null;
            const scrollTop = Math.max(0, target.scrollTop);
            // Actualizar únicamente la barra hoja (0 recálculo de estilos en el subárbol)
            if (progressBarRef.current) {
                const progress = Math.min(1, scrollTop / maxScrollRef.current);
                progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
            }
            // Actualizar --pfg-hero-p SOLO en los 3 nodos del hero y dejar de tocarlos tras 560 px
            const heroP = Math.min(1, scrollTop / 560);
            if (Math.abs(heroP - lastHeroPRef.current) > 0.001) {
                lastHeroPRef.current = heroP;
                const heroPVal = heroP.toFixed(4);
                heroGridRef.current?.style.setProperty('--pfg-hero-p', heroPVal);
                heroDepthRef.current?.style.setProperty('--pfg-hero-p', heroPVal);
                heroPrismsRef.current?.style.setProperty('--pfg-hero-p', heroPVal);
            }
            const shouldBeDocked = scrollTop > 50;

            if (isDockedRef.current !== shouldBeDocked) {
                isDockedRef.current = shouldBeDocked;
                setIsDocked(shouldBeDocked);
            }

            if (scrollTop <= 36) {
                if (isHeaderHiddenRef.current) {
                    isHeaderHiddenRef.current = false;
                    syncLandingNavDOM();
                }
                accumulatedDownRef.current = 0;
                accumulatedUpRef.current = 0;
                lastScrollY.current = scrollTop;
                return;
            }

            const delta = scrollTop - lastScrollY.current;
            if (delta > 0) {
                accumulatedDownRef.current += delta;
                accumulatedUpRef.current = 0;
                if (accumulatedDownRef.current > 14 && scrollTop > 52 && !isHeaderHiddenRef.current) {
                    isHeaderHiddenRef.current = true;
                    syncLandingNavDOM();
                }
            } else if (delta < 0) {
                accumulatedUpRef.current += Math.abs(delta);
                accumulatedDownRef.current = 0;
            }
            lastScrollY.current = scrollTop;
        });
    };

    return (
        <div ref={pageRef} className="landing-page absolute inset-0 z-[100] bg-bg-primary overflow-hidden">
            {/* Barra superior de progreso Liquid Glass al desplazarse */}
            <div className="pfg-scroll-progress-track" aria-hidden="true">
                <div ref={progressBarRef} className="pfg-scroll-progress-bar" />
            </div>
            <Helmet>
                <title>Pro Fitness Glass | App de Gym, Rutinas y Macros IA</title>
                <meta
                    name="description"
                    content="Registra entrenamientos de gimnasio, sobrecarga progresiva, rutinas, 1RM, calorías y macros con IA. 100% gratis y sin anuncios."
                />
                <link rel="canonical" href="https://profitnessglass.es/" />
                <link rel="alternate" hrefLang="es" href="https://profitnessglass.es/" />
                <link rel="alternate" hrefLang="x-default" href="https://profitnessglass.es/" />
            </Helmet>

            {/* Fondo de cristal eliminado por optimización de rendimiento */}

            <div
                id="landing-scroll-container"
                ref={containerRef}
                onScroll={handleScroll}
                className="absolute inset-0 z-10 text-text-primary overflow-y-auto overflow-x-hidden font-sans custom-scrollbar"
                style={{ WebkitOverflowScrolling: 'touch' }}
            >
                <svg width="0" height="0" className="absolute pointer-events-none">
                    <defs>
                        <linearGradient id="play-grad-vibrant" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop stopColor="#4285F4" offset="0%" />
                            <stop stopColor="#34A853" offset="33%" />
                            <stop stopColor="#FBBC05" offset="66%" />
                            <stop stopColor="#EA4335" offset="100%" />
                        </linearGradient>
                    </defs>
                </svg>

                <FloatingHeroElements heroRef={heroPrismsRef} />
                <GymBot isDocked={isDocked} />

                <div ref={contentRef} className="relative z-10 flex flex-col min-h-full">

                    {/* Fondo atmosférico estático: gradientes nativos, sin seis capas con blur */}
                    <div
                        className="landing-ambient-bg absolute inset-0 pointer-events-none z-0"
                        aria-hidden="true"
                        style={{
                            backgroundImage: [
                                'radial-gradient(ellipse 42% 18% at 12% 6%, var(--color-accent-transparent), transparent 100%)',
                                'radial-gradient(ellipse 38% 16% at 88% 24%, rgba(59, 130, 246, 0.12), transparent 100%)',
                                'radial-gradient(ellipse 45% 18% at 16% 53%, rgba(168, 85, 247, 0.12), transparent 100%)',
                                'radial-gradient(ellipse 55% 16% at 82% 82%, rgba(16, 185, 129, 0.08), transparent 72%)',
                                'radial-gradient(ellipse 90% 12% at 55% 100%, rgba(245, 158, 11, 0.05), transparent 72%)'
                            ].join(', ')
                        }}
                    >
                    </div>

                    {/* --- NAVBAR FLOTANTE LIQUID GLASS --- */}
                    <nav 
                        ref={landingNavRef}
                        data-glisse-refraction="off"
                        className="fixed top-0 left-0 w-full z-50 px-2.5 sm:px-4 pointer-events-none"
                        aria-label="Navegación principal"
                        style={{
                            paddingTop: 'calc(0.5rem + var(--safe-top, env(safe-area-inset-top, 0px)))',
                            transform: 'translate3d(0, 0, 0)',
                            opacity: 1,
                            willChange: 'transform, opacity',
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            transition: 'transform 0.52s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.42s cubic-bezier(0.32, 0.72, 0, 1)',
                        }}
                    >
                        <div className="app-lg-landing-nav-shell pointer-events-auto flex justify-between items-center px-3 py-2 sm:px-5 sm:py-2.5 rounded-[22px] sm:rounded-full max-w-7xl mx-auto w-full relative z-10 flex-nowrap">
                            <div
                                className="flex items-center gap-2.5 sm:gap-3.5 cursor-pointer group shrink-0"
                                onClick={() => containerRef.current.scrollTo({ top: 0, behavior: 'smooth' })}
                            >
                                <img src="/logo.webp" alt="Pro Fitness Glass Logo" className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg group-hover:scale-110 transition-transform duration-300 shrink-0" />
                                <span className="font-black text-base sm:text-lg tracking-tighter hidden md:block bg-clip-text text-transparent bg-gradient-to-r from-text-primary to-text-secondary group-hover:to-accent transition-all duration-500">
                                    PRO FITNESS GLASS
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2 flex-nowrap shrink-0">
                                <a
                                    href="/rutinas"
                                    className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Rutinas de Gimnasio Gratis"
                                >
                                    <FaListCheck className="text-amber-400 shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Rutinas</span>
                                </a>

                                <a
                                    href="/ejercicios"
                                    className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Guía y Enciclopedia de Ejercicios"
                                >
                                    <FaDumbbell className="text-sky-400 shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Ejercicios</span>
                                </a>

                                <a
                                    href="/calculadora-1rm"
                                    className="hidden xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Calculadora de 1RM y Fuerza"
                                >
                                    <FaCalculator className="text-accent shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Calculadora 1RM</span>
                                </a>

                                <a
                                    href="/calculadora-calorias-macros"
                                    className="hidden 2xl:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Calculadora de Calorías y Macros"
                                >
                                    <FaUtensils className="text-emerald-400 shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Macros</span>
                                </a>

                                <a
                                    href="/noticias"
                                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Noticias y Artículos de Fitness"
                                >
                                    <Newspaper size={14} className="text-accent shrink-0" />
                                    <span className="hidden sm:inline uppercase tracking-wider text-[11px] sm:text-xs">Noticias</span>
                                </a>

                                <Button
                                    type="button"
                                    variant="glass"
                                    size="md"
                                    onClick={onLogin}
                                    className="app-lg-news-pill px-3 sm:px-4 text-xs sm:text-sm font-bold shrink-0 whitespace-nowrap"
                                    title="Iniciar Sesión en Pro Fitness Glass"
                                >
                                    <span className="inline sm:hidden">Entrar</span>
                                    <span className="hidden sm:inline">Iniciar Sesión</span>
                                </Button>

                                <Button
                                    type="button"
                                    variant="filled"
                                    size="md"
                                    onClick={onRegister}
                                    className="app-lg-accent-cta app-lg-accent-cta--compact px-3.5 sm:px-5 text-xs sm:text-sm font-extrabold gap-1 justify-center shrink-0 whitespace-nowrap"
                                    title="Crear Cuenta Gratis en Pro Fitness Glass"
                                >
                                    <span>Empezar</span>
                                    <ChevronRight size={15} strokeWidth={3} className="shrink-0 -mr-1" />
                                </Button>
                            </div>
                        </div>
                    </nav>

                    {/* --- HERO SECTION --- */}
                    <main 
                        className="flex-grow flex flex-col items-center px-4 pb-24 text-center w-full max-w-7xl mx-auto overflow-x-hidden relative z-10"
                        style={{ paddingTop: 'calc(var(--safe-top, 0px) + 5.75rem)' }}
                    >
                        {/* Rejilla 3D en perspectiva del Hero (se desvanece al bajar) */}
                        <div ref={heroGridRef} className="pfg-land-grid-wrap" aria-hidden="true">
                            <div className="pfg-land-grid-plane" />
                        </div>

                        {/* Resplandores radiales ligeros (sin filter:blur) detrás del Hero */}
                        <div
                            className="pointer-events-none absolute top-4 left-[4%] w-[420px] h-[420px] rounded-full opacity-25 -z-10"
                            style={{ background: 'radial-gradient(circle, var(--color-accent) 0%, transparent 70%)' }}
                            aria-hidden="true"
                        />
                        <div
                            className="pointer-events-none absolute top-28 right-[4%] w-[460px] h-[460px] rounded-full opacity-20 -z-10"
                            style={{ background: 'radial-gradient(circle, color-mix(in srgb, var(--color-accent) 60%, #a855f7) 0%, transparent 70%)' }}
                            aria-hidden="true"
                        />

                        {/* Espaciador reservado para la mascota GymBot entre el Header y la Versión */}
                        <div className="h-24 sm:h-24 md:h-12 lg:h-8 w-full mb-4 sm:mb-6 pointer-events-none" aria-hidden="true"></div>

                        <div ref={heroDepthRef} className="pfg-land-hero-depth flex flex-col items-center w-full">
                        <div className="pfg-motion-rise inline-flex items-center gap-2 mb-8 flex-wrap justify-center" style={{ '--pfg-delay': '40ms' }}>
                            <div className="landing-liquid-glass app-lg-specular-card inline-flex items-center gap-3 px-5 py-2 rounded-full">
                                <span className="inline-flex rounded-full h-2.5 w-2.5 bg-accent shadow-[0_0_8px_var(--color-accent)]"></span>
                                <span className="text-[10px] sm:text-xs font-black text-text-primary tracking-widest uppercase">Versión {appVersion}</span>
                            </div>
                        </div>

                        <div className="space-y-6 max-w-5xl mx-auto">
                            <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tighter leading-[1] mb-8 drop-shadow-sm z-20 relative">
                                Tu Cuerpo, <br className="md:hidden" />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-purple-400 to-accent">
                                    Bajo Control.
                                </span>
                            </h1>
                            <p className="text-lg sm:text-xl md:text-2xl text-text-secondary max-w-2xl mx-auto leading-relaxed font-medium z-20 relative">
                                La <strong>app de gimnasio gratuita</strong> que une <strong>diario de entrenamiento de pesas</strong>, <strong>rutinas de hipertrofia y fuerza</strong>, <strong>sobrecarga progresiva</strong> y <strong>contador de calorías y macros con IA</strong> en una experiencia de cristal.
                            </p>
                        </div>

                        {/* CTAs Y AVISO DE PRECIO CON GLISSE */}
                        <div className="pfg-motion-rise flex flex-col items-center mt-10 md:mt-8 mb-8" data-glisse-refraction="off" style={{ '--pfg-delay': '190ms' }}>

                            <div className="flex flex-col sm:flex-row gap-4 w-full sm:w-auto justify-center mb-7">
                                <Button
                                    type="button"
                                    variant="filled"
                                    size="lg"
                                    onClick={onRegister}
                                    className="app-lg-accent-cta group relative px-10 !min-h-[54px] !rounded-[24px] text-base sm:text-lg font-black z-20 overflow-hidden justify-center"
                                >
                                    <span>Empezar Gratis</span>
                                    <ArrowRight size={20} strokeWidth={2.5} className="group-hover:translate-x-1 transition-transform -mr-0.5" />
                                </Button>
                                <Button
                                    type="button"
                                    variant="glass"
                                    size="lg"
                                    onClick={onLogin}
                                    className="app-lg-news-pill px-10 !min-h-[54px] !rounded-[24px] text-base sm:text-lg font-extrabold z-20"
                                >
                                    Ya tengo cuenta
                                </Button>
                            </div>

                            {/* Píldoras cinéticas Liquid Glass debajo de los CTAs */}
                            <div className="pfg-motion-rise flex flex-wrap justify-center gap-2.5 mb-7 max-w-2xl" style={{ '--pfg-delay': '260ms' }}>
                                {[
                                    { text: 'Apple Liquid Glass 120 FPS', dot: '#38bdf8' },
                                    { text: 'Sobrecarga Progresiva Real', dot: '#a855f7' },
                                    { text: 'Macros y Escáner con IA', dot: '#10b981' },
                                ].map((pill) => (
                                    <span
                                        key={pill.text}
                                        className="landing-liquid-glass app-lg-specular-card inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] sm:text-xs font-extrabold text-text-primary tracking-wide"
                                    >
                                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: pill.dot, boxShadow: `0 0 8px ${pill.dot}` }} aria-hidden="true" />
                                        {pill.text}
                                    </span>
                                ))}
                            </div>

                            {/* GOOGLE PLAY BADGE PROMO */}
                            <div className="relative group inline-block z-20 mt-1 transition-transform duration-200 hover:scale-[1.03] active:scale-95">
                                <a
                                    href="https://play.google.com/store/apps/details?id=com.profitnessglass.app&hl=es_419"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="app-lg-specular-card relative flex items-center justify-center gap-5 px-8 py-3.5 bg-black/95 border border-white/15 text-white rounded-[24px] font-bold shadow-xl"
                                >
                                    <FaGooglePlay style={{ fill: 'url(#play-grad-vibrant)' }} className="text-3xl" />
                                    <div className="flex flex-col text-left leading-none">
                                        <span className="text-[10px] text-gray-400 font-bold tracking-widest mb-1">CONSIGUELA EN</span>
                                        <span className="text-xl font-black tracking-tight text-white">Google Play</span>
                                    </div>
                                </a>

                                <span
                                    className="pointer-events-none absolute -top-2.5 -right-2.5 flex items-center gap-1.5 px-3 py-1 rounded-full z-30 shadow-lg bg-slate-900/95 border border-white/25"
                                >
                                    <span className="w-1.5 h-1.5 bg-accent rounded-full"></span>
                                    <span className="text-[9px] font-black tracking-widest uppercase text-white">NUEVA</span>
                                </span>
                            </div>

                            {apkDownloadUrl && (
                                <a
                                    href={apkDownloadUrl}
                                    className="mt-6 inline-flex items-center justify-center gap-2 text-xs font-bold text-text-tertiary hover:text-accent transition-colors z-20 transform-gpu uppercase tracking-wider"
                                >
                                    <Download size={16} strokeWidth={2.5} />
                                    Descargar APK directamente
                                </a>
                            )}

                            <p className="mt-6 text-sm font-medium text-text-secondary z-20">
                                Sin tarjeta de crédito. <span className="text-accent font-extrabold tracking-wide">100% Gratuito.</span>
                            </p>
                        </div>
                        </div>

                        {/* --- MOCKUPS GALLERY --- */}
                        <DeferredLandingSection minHeight={480}>
                            <MockupGallery />
                        </DeferredLandingSection>

                        {/* --- EJEMPLO INTERACTIVO DE LIQUID GLASS --- */}
                        <DeferredLandingSection minHeight={520} rootMargin="1100px 0px">
                            <React.Suspense
                                fallback={
                                    <div
                                        className="w-full mt-20 mb-8 max-w-5xl mx-auto rounded-[32px] sm:rounded-[40px] border border-white/15 min-h-[500px] opacity-60"
                                        style={{ backgroundImage: 'linear-gradient(135deg, #0ea5e9 0%, #0369a1 50%, #0f172a 100%)' }}
                                        aria-hidden="true"
                                    />
                                }
                            >
                                <LandingGlassShowcase />
                            </React.Suspense>
                        </DeferredLandingSection>

                        {/* --- SECCIÓN 1: BENTO GRID --- */}
                        <div className="w-full mt-16 relative z-10">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard>
                                <div className="flex items-center justify-center gap-5 mb-14">
                                    <div className="h-px w-16 bg-gradient-to-r from-transparent to-accent/50"></div>
                                    <h2 className="text-xs font-black text-accent tracking-[0.25em] uppercase drop-shadow-sm">
                                        Todo lo que necesitas
                                    </h2>
                                    <div className="h-px w-16 bg-gradient-to-l from-transparent to-accent/50"></div>
                                </div>
                            </ScrollRevealCard>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">

                                <BentoCard className="md:col-span-2" delay={100} reveal="left" bgIcon={Dumbbell} bgIconColor="text-blue-500">
                                    <div className="pfg-land-tilt-pop w-14 h-14 bg-blue-500/10 text-blue-500 rounded-[20px] ring-1 ring-blue-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-blue-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <FaDumbbell className="text-2xl" />
                                    </div>
                                    <h3 className="text-3xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-blue-400 transition-colors relative z-10">Diario de Gimnasio y Rutinas de Pesas</h3>
                                    <p className="text-text-secondary font-medium mb-8 max-w-md text-lg leading-relaxed relative z-10">
                                        Diseña rutinas de hipertrofia y fuerza (Push Pull Legs, Torso Pierna o Full Body) con superseries, dropsets y descansos automáticos. Aplica sobrecarga progresiva registrando pesos, repeticiones, RPE y tu 1RM en tiempo real.
                                    </p>
                                    <div className="flex gap-3 flex-wrap relative z-10">
                                        {['Sobrecarga Progresiva', 'Hipertrofia y Fuerza', 'Superseries', '1RM Estimado'].map(tag => (
                                            <span key={tag} className="px-3 py-1.5 bg-black/5 dark:bg-white/5 rounded-md text-[10px] font-black uppercase tracking-wider text-text-secondary ring-1 ring-black/5 dark:ring-white/10 group-hover:ring-blue-500/30 group-hover:text-blue-400 transition-colors">
                                                {tag}
                                            </span>
                                        ))}
                                    </div>
                                </BentoCard>

                                <BentoCard delay={200} reveal="right" bgIcon={Bot} bgIconColor="text-purple-500">
                                    <div className="pfg-land-tilt-pop w-14 h-14 bg-purple-500/10 text-purple-500 rounded-[20px] ring-1 ring-purple-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-purple-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <Sparkles size={28} strokeWidth={2} />
                                    </div>
                                    <h3 className="text-2xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-purple-400 transition-colors relative z-10">IA Integrada</h3>
                                    <p className="text-text-secondary font-medium mb-6 leading-relaxed relative z-10">
                                        Asistente inteligente para generar entrenamientos personalizados desde cero con un solo clic.
                                    </p>
                                    <div className="flex gap-3 flex-wrap relative z-10 mt-auto">
                                        <span className="px-3 py-1.5 bg-purple-500/10 rounded-md text-[10px] font-black uppercase tracking-wider text-purple-400 ring-1 ring-purple-500/30">Auto-Ajuste</span>
                                    </div>
                                </BentoCard>

                                <BentoCard delay={300} reveal="left" bgIcon={Apple} bgIconColor="text-green-500">
                                    <div className="pfg-land-tilt-pop w-14 h-14 bg-green-500/10 text-green-500 rounded-[20px] ring-1 ring-green-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-green-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <FaUtensils className="text-2xl" />
                                    </div>
                                    <h3 className="text-2xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-green-400 transition-colors relative z-10">Nutrición & Macros</h3>
                                    <p className="text-text-secondary font-medium mb-4 leading-relaxed relative z-10">
                                        Base de datos verificada. Escanea códigos de barras y controla tus calorías diarias sin estrés.
                                    </p>
                                </BentoCard>

                                <BentoCard delay={400} reveal="desk" bgIcon={LineChart} bgIconColor="text-yellow-500">
                                    <div className="pfg-land-tilt-pop w-14 h-14 bg-yellow-500/10 text-yellow-500 rounded-[20px] ring-1 ring-yellow-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-yellow-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <LineChart size={28} strokeWidth={2} />
                                    </div>
                                    <h3 className="text-2xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-yellow-500 transition-colors relative z-10">Análisis Visual</h3>
                                    <p className="text-text-secondary font-medium mb-4 leading-relaxed relative z-10">
                                        Gráficos interactivos de tu peso, volumen de carga y medidas para ver tu evolución real.
                                    </p>
                                </BentoCard>

                                <BentoCard delay={500} reveal="right" bgIcon={Globe} bgIconColor="text-orange-500">
                                    <div className="pfg-land-tilt-pop w-14 h-14 bg-orange-500/10 text-orange-500 rounded-[20px] ring-1 ring-orange-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-orange-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <Users size={28} strokeWidth={2} />
                                    </div>
                                    <h3 className="text-2xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-orange-400 transition-colors relative z-10">Comunidad</h3>
                                    <p className="text-text-secondary font-medium mb-8 leading-relaxed relative z-10">
                                        Comparte tus logros, sube historias de tus entrenos y encuentra motivación con tus amigos.
                                    </p>
                                    <div className="flex items-center gap-5 relative z-10">
                                        <div className="flex -space-x-3 pl-2">
                                            {[0, 1, 2].map((index) => {
                                                const userImage = communityUsers[index];
                                                return (
                                                    <div key={index} className="w-10 h-10 rounded-full bg-black/5 dark:bg-white/5 ring-2 ring-bg-primary flex items-center justify-center overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:z-10 relative shadow-md">
                                                        {userImage ? (
                                                            <img
                                                                src={userImage}
                                                                alt={`Usuario ${index + 1}`}
                                                                className="w-full h-full object-cover"
                                                                loading="lazy"
                                                                decoding="async"
                                                                onError={(e) => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
                                                            />
                                                        ) : null}
                                                        <div style={{ display: userImage ? 'none' : 'flex' }} className="w-full h-full items-center justify-center bg-black/5 dark:bg-white/5">
                                                            <Users size={14} className="text-text-tertiary" />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </BentoCard>

                            </div>
                            </div>
                        </div>

                        {/* --- HIGHLIGHT ENTRENADOR PERSONAL --- */}
                        <div className="w-full mt-32 relative z-10">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard variant="desk">
                                <div className="relative group w-full">
                                    <LandingTiltCard3D maxTilt={2.5} className="landing-liquid-glass app-lg-specular-card w-full rounded-[32px] relative hover:ring-1 hover:ring-accent/50 text-left overflow-hidden">
                                        <div className="absolute -top-24 -right-24 opacity-[0.04] pointer-events-none text-accent">
                                            <ShieldCheck size={360} />
                                        </div>

                                    {/* Contenido */}
                                    <div className="relative z-10 p-8 md:p-12 flex flex-col md:flex-row items-start md:items-center gap-8 md:gap-12">
                                        <div className="p-6 bg-accent/20 text-accent rounded-[28px] ring-1 ring-accent/40 shadow-lg shrink-0 group-hover:scale-110 transition-transform duration-500 transform-gpu flex items-center justify-center">
                                            <ShieldCheck size={56} strokeWidth={1.5} />
                                        </div>
                                        
                                        <div className="flex-1">
                                            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 ring-1 ring-accent/30 mb-4">
                                                <span className="w-2 h-2 rounded-full bg-accent animate-pulse shadow-[0_0_8px_var(--accent)]"></span>
                                                <span className="text-xs font-black uppercase tracking-wider text-accent drop-shadow-sm">Nueva Función</span>
                                            </div>
                                            
                                            <h3 className="text-3xl md:text-5xl font-black tracking-tight text-text-primary mb-6 drop-shadow-sm">
                                                Conecta con tu <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-purple-400">Entrenador</span>
                                            </h3>
                                            
                                            <p className="text-lg md:text-xl font-medium text-text-secondary leading-relaxed mb-8 max-w-2xl">
                                                La evolución definitiva de tu entrenamiento ha llegado. Pro Fitness Glass rompe la barrera digital conectándote en tiempo real con tu preparador. Despídete de los PDFs y capturas de pantalla; ahora, cada repetición y cada caloría se sincroniza al instante.
                                            </p>
                                            
                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                <div className="flex items-start gap-3 bg-black/10 dark:bg-white/5 p-4 rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
                                                    <div className="p-2 bg-purple-500/20 text-purple-400 rounded-xl mt-0.5">
                                                        <Shield size={20} strokeWidth={2.5} />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-text-primary mb-1">Privacidad Absoluta</h4>
                                                        <p className="text-sm font-medium text-text-secondary">Tus fotos de progreso y datos sensibles están encriptados. Solo serán visibles para ti y tu entrenador.</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-start gap-3 bg-black/10 dark:bg-white/5 p-4 rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
                                                    <div className="p-2 bg-blue-500/20 text-blue-400 rounded-xl mt-0.5">
                                                        <Zap size={20} strokeWidth={2.5} />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-text-primary mb-1">Sincronización en Vivo</h4>
                                                        <p className="text-sm font-medium text-text-secondary">Olvídate de mandar excels. Tu preparador recibe tus entrenamientos y diarios de dieta automáticamente.</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-start gap-3 bg-black/10 dark:bg-white/5 p-4 rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
                                                    <div className="p-2 bg-green-500/20 text-green-400 rounded-xl mt-0.5">
                                                        <LineChart size={20} strokeWidth={2.5} />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-text-primary mb-1">Análisis y Feedback</h4>
                                                        <p className="text-sm font-medium text-text-secondary">Tu entrenador puede analizar tus gráficas de volumen y fatiga muscular desde su panel profesional.</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-start gap-3 bg-black/10 dark:bg-white/5 p-4 rounded-2xl ring-1 ring-black/5 dark:ring-white/10">
                                                    <div className="p-2 bg-accent/20 text-accent rounded-xl mt-0.5">
                                                        <Dumbbell size={20} strokeWidth={2.5} />
                                                    </div>
                                                    <div>
                                                        <h4 className="font-bold text-text-primary mb-1">Ajustes Inmediatos</h4>
                                                        <p className="text-sm font-medium text-text-secondary">Si te estancas, modificará tu rutina y la tendrás lista en la app al segundo para tu próxima sesión.</p>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </LandingTiltCard3D>
                                </div>
                            </ScrollRevealCard>
                            </div>
                        </div>

                        {/* --- ENTRENADOR SECTION --- */}
                    <div className="relative z-20 px-4 sm:px-6 mt-12 max-w-6xl mx-auto w-full">
                        <div className="landing-deferred-section">
                        <ScrollRevealCard variant="desk">
                            <LandingTiltCard3D maxTilt={3} className="landing-liquid-glass app-lg-specular-card flex flex-col md:flex-row items-center gap-10 p-8 md:p-12 rounded-[40px] relative">
                                <div className="absolute top-0 right-0 w-80 h-80 rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none opacity-40" style={{ background: 'radial-gradient(circle, var(--color-accent) 0%, transparent 70%)' }}></div>
                                
                                <div className="shrink-0 relative group" style={{ transformStyle: 'preserve-3d' }}>
                                    <div className="pfg-land-trainer-orbit" aria-hidden="true" />
                                    <div className="w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden ring-4 ring-accent/20 bg-accent/5 shadow-2xl relative z-10 transition-transform duration-700 group-hover:scale-[1.03]">
                                                    <img src="/trainer-profile.jpg" alt="Entrenador" loading="lazy" decoding="async" className="w-full h-full object-cover rounded-full" />
                                    </div>
                                    <div className="pfg-land-trainer-badge-3d absolute -bottom-4 left-1/2 bg-accent text-accent-contrast px-6 py-2 rounded-full font-black text-sm tracking-widest uppercase shadow-lg whitespace-nowrap z-20 flex items-center gap-2">
                                        <ShieldCheck size={16} /> Preparador Oficial
                                    </div>
                                </div>

                                <div className="flex-1 text-center md:text-left z-10">
                                    <h2 className="text-4xl md:text-5xl font-black text-text-primary mb-4 tracking-tight uppercase">Conoce al Entrenador</h2>
                                    <p className="text-text-secondary text-lg leading-relaxed mb-6 font-medium">
                                        Especialista en hipertrofia y composición corporal. Te guiaré paso a paso con rutinas adaptadas, nutrición científica y motivación constante para que alcances tu mejor versión sin dietas extremas ni entrenamientos sin sentido.
                                    </p>
                                    <div className="flex flex-wrap gap-3 justify-center md:justify-start">
                                        <span className="px-4 py-2 bg-black/5 dark:bg-white/10 rounded-xl text-sm font-bold flex items-center gap-2 text-text-primary"><Trophy size={16} className="text-accent"/> Años de Experiencia</span>
                                        <span className="px-4 py-2 bg-black/5 dark:bg-white/10 rounded-xl text-sm font-bold flex items-center gap-2 text-text-primary"><Users size={16} className="text-accent"/> Cientos de Asesorados</span>
                                        <span className="px-4 py-2 bg-black/5 dark:bg-white/10 rounded-xl text-sm font-bold flex items-center gap-2 text-text-primary"><Activity size={16} className="text-accent"/> Certificado Oficial</span>
                                    </div>
                                </div>
                            </LandingTiltCard3D>
                        </ScrollRevealCard>
                        </div>
                    </div>

                        {/* --- SECCIÓN 2: CARACTERÍSTICAS TÉCNICAS --- */}
                        <div className="w-full mt-20 sm:mt-24 relative z-10">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard>
                                <h2 className="text-4xl md:text-5xl font-black tracking-tight text-center mb-16">
                                    Diseñado para <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-purple-500">Rendir</span>
                                </h2>
                            </ScrollRevealCard>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                                <FeatureCard
                                    icon={Smartphone}
                                    title="PWA Instalable"
                                    desc="Instálala como una app nativa en iOS y Android. Funciona incluso sin internet."
                                    delay={100}
                                    reveal="left"
                                />
                                <FeatureCard
                                    icon={Shield}
                                    title="Privacidad Total"
                                    desc="Tus fotos y datos son privados. Tú tienes el control total de lo que compartes."
                                    delay={200}
                                    reveal="desk"
                                />
                                <FeatureCard
                                    icon={Trophy}
                                    title="Gamificación"
                                    desc="Gana XP, sube de nivel y desbloquea medallas por tu constancia en el gym."
                                    delay={300}
                                    reveal="desk"
                                />
                                <FeatureCard
                                    icon={Zap}
                                    title="Rápido y Fluido"
                                    desc="Interfaz Glassmorphism ultra optimizada para ser rápida en cualquier dispositivo."
                                    delay={400}
                                    reveal="right"
                                />
                            </div>
                            </div>
                        </div>

                        {/* --- SECCIÓN: HERRAMIENTAS GRATUITAS DE GIMNASIO (SEO HUB) --- */}
                        <div className="w-full mt-32 relative z-10 text-left">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard>
                                <div className="text-center max-w-3xl mx-auto mb-14">
                                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 ring-1 ring-accent/30 mb-4">
                                        <FaCalculator className="text-accent text-xs" />
                                        <span className="text-xs font-black uppercase tracking-widest text-accent">Acceso Libre sin Registro</span>
                                    </div>
                                    <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-text-primary mb-4">
                                        Herramientas Gratuitas de <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-blue-400">Gimnasio y Nutrición</span>
                                    </h2>
                                    <p className="text-text-secondary font-medium text-base sm:text-lg leading-relaxed">
                                        Calcula tus cargas de entrenamiento, planifica tu déficit calórico o volumen muscular y aprende fisiología aplicada al gimnasio con nuestras herramientas públicas.
                                    </p>
                                </div>
                            </ScrollRevealCard>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                                <ScrollRevealCard delay={50} variant="left" className="h-full">
                                    <LandingTiltCard3D maxTilt={5} className="h-full rounded-[32px]">
                                    <a
                                        href="/rutinas"
                                        className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-amber-500/60 flex flex-col justify-between group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="pfg-land-tilt-pop w-14 h-14 rounded-[20px] bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-slate-950 transition-all duration-300">
                                                <FaListCheck className="text-2xl" />
                                            </div>
                                            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-amber-400 mb-2">Programación de Gimnasio</span>
                                            <h3 className="text-2xl font-black text-text-primary mb-3 group-hover:text-amber-400 transition-colors">
                                                Rutinas de Gimnasio Gratis
                                            </h3>
                                            <p className="text-sm font-medium text-text-secondary leading-relaxed mb-6">
                                                Plantillas semanales estructuradas de Push Pull Legs, Torso Pierna, Full Body y Arnold Split por nivel, días de entrenamiento y objetivo.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-amber-400 group-hover:translate-x-1 transition-transform">
                                            Explorar Rutinas de Gimnasio <ArrowRight size={16} />
                                        </span>
                                    </a>
                                    </LandingTiltCard3D>
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={100} variant="desk" className="h-full">
                                    <LandingTiltCard3D maxTilt={5} className="h-full rounded-[32px]">
                                    <a
                                        href="/ejercicios"
                                        className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-blue-500/60 flex flex-col justify-between group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="pfg-land-tilt-pop w-14 h-14 rounded-[20px] bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-blue-500 group-hover:text-white transition-all duration-300">
                                                <FaHeartPulse className="text-2xl" />
                                            </div>
                                            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-blue-400 mb-2">Técnica y Biomecánica</span>
                                            <h3 className="text-2xl font-black text-text-primary mb-3 group-hover:text-blue-400 transition-colors">
                                                Guía y Enciclopedia de Ejercicios
                                            </h3>
                                            <p className="text-sm font-medium text-text-secondary leading-relaxed mb-6">
                                                Técnica paso a paso de Press de Banca, Sentadilla Búlgara, Peso Muerto Rumano, Dominadas, músculos implicados y errores frecuentes.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-blue-400 group-hover:translate-x-1 transition-transform">
                                            Ver Guía de Ejercicios <ArrowRight size={16} />
                                        </span>
                                    </a>
                                    </LandingTiltCard3D>
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={150} variant="right" className="h-full">
                                    <LandingTiltCard3D maxTilt={5} className="h-full rounded-[32px]">
                                    <a
                                        href="/calculadora-1rm"
                                        className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-accent/60 flex flex-col justify-between group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="pfg-land-tilt-pop w-14 h-14 rounded-[20px] bg-accent/15 text-accent ring-1 ring-accent/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-accent group-hover:text-accent-contrast transition-all duration-300">
                                                <FaDumbbell className="text-2xl" />
                                            </div>
                                            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-accent mb-2">Fuerza e Hipertrofia</span>
                                            <h3 className="text-2xl font-black text-text-primary mb-3 group-hover:text-accent transition-colors">
                                                Calculadora de 1RM y Porcentajes
                                            </h3>
                                            <p className="text-sm font-medium text-text-secondary leading-relaxed mb-6">
                                                Calcula tu repetición máxima (1RM) en Press de Banca, Sentadilla, Peso Muerto o Press Militar con las fórmulas de Epley, Brzycki y Lander y descubre tus cargas exactas del 60% al 100%.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-accent group-hover:translate-x-1 transition-transform">
                                            Abrir Calculadora 1RM <ArrowRight size={16} />
                                        </span>
                                    </a>
                                    </LandingTiltCard3D>
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={200} variant="left" className="h-full">
                                    <LandingTiltCard3D maxTilt={5} className="h-full rounded-[32px]">
                                    <a
                                        href="/calculadora-calorias-macros"
                                        className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-emerald-500/60 flex flex-col justify-between group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="pfg-land-tilt-pop w-14 h-14 rounded-[20px] bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-all duration-300">
                                                <FaUtensils className="text-2xl" />
                                            </div>
                                            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-emerald-400 mb-2">Nutrición Deportiva</span>
                                            <h3 className="text-2xl font-black text-text-primary mb-3 group-hover:text-emerald-400 transition-colors">
                                                Calculadora de Calorías y Macros
                                            </h3>
                                            <p className="text-sm font-medium text-text-secondary leading-relaxed mb-6">
                                                Conoce tu gasto energético diario (TDEE), metabolismo basal (TMB) y tus gramos exactos de proteína, carbohidratos, grasas, agua y creatina para definición o volumen limpio.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-emerald-400 group-hover:translate-x-1 transition-transform">
                                            Calcular Calorías y Macros <ArrowRight size={16} />
                                        </span>
                                    </a>
                                    </LandingTiltCard3D>
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={250} variant="desk" className="h-full">
                                    <LandingTiltCard3D maxTilt={5} className="h-full rounded-[32px]">
                                    <a
                                        href="/noticias"
                                        className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-purple-500/60 flex flex-col justify-between group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="pfg-land-tilt-pop w-14 h-14 rounded-[20px] bg-purple-500/15 text-purple-400 ring-1 ring-purple-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-purple-500 group-hover:text-white transition-all duration-300">
                                                <FaNewspaper className="text-2xl" />
                                            </div>
                                            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-purple-400 mb-2">Evidencia Científica</span>
                                            <h3 className="text-2xl font-black text-text-primary mb-3 group-hover:text-purple-400 transition-colors">
                                                Guías de Gimnasio, Hipertrofia y Suplementos
                                            </h3>
                                            <p className="text-sm font-medium text-text-secondary leading-relaxed mb-6">
                                                Artículos directos y prácticos sobre sobrecarga progresiva, descanso entre series, creatina monohidrato, déficit calórico inteligente y biomecánica en el gimnasio.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-purple-400 group-hover:translate-x-1 transition-transform">
                                            Explorar Artículos y Guías <ArrowRight size={16} />
                                        </span>
                                    </a>
                                    </LandingTiltCard3D>
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={300} variant="right" className="h-full">
                                    <LandingTiltCard3D maxTilt={5} className="h-full rounded-[32px]">
                                    <a
                                        href="/faq"
                                        className="landing-liquid-glass app-lg-specular-card h-full p-8 rounded-[32px] hover:ring-1 hover:ring-cyan-500/60 flex flex-col justify-between group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="pfg-land-tilt-pop w-14 h-14 rounded-[20px] bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-all duration-300">
                                                <FaCircleQuestion className="text-2xl" />
                                            </div>
                                            <span className="inline-block text-[11px] font-black uppercase tracking-widest text-cyan-400 mb-2">Dudas y Plataforma</span>
                                            <h3 className="text-2xl font-black text-text-primary mb-3 group-hover:text-cyan-400 transition-colors">
                                                Preguntas Frecuentes (FAQ)
                                            </h3>
                                            <p className="text-sm font-medium text-text-secondary leading-relaxed mb-6">
                                                Resuelve todas tus dudas sobre cómo funciona el diario sin internet, la exportación CSV/JSON, la app Android y las herramientas gratuitas.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-sm font-black text-cyan-400 group-hover:translate-x-1 transition-transform">
                                            Ver Preguntas Frecuentes <ArrowRight size={16} />
                                        </span>
                                    </a>
                                    </LandingTiltCard3D>
                                </ScrollRevealCard>
                            </div>
                            </div>
                        </div>

                        {/* --- SECCIÓN: COMPARATIVA FRENTE A OTRAS APPS DE GIMNASIO (SEO) --- */}
                        <div className="w-full mt-32 max-w-5xl mx-auto px-4 text-left relative z-10">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard variant="desk">
                                <div className="text-center mb-12">
                                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-accent/10 ring-1 ring-accent/30 mb-4">
                                        <FaTrophy className="text-accent text-xs" />
                                        <span className="text-xs font-black uppercase tracking-widest text-accent">Todo en Uno Sin Límites</span>
                                    </div>
                                    <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-text-primary mb-4">
                                        La Alternativa Gratuita a las <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-blue-400">Apps de Gimnasio de Pago</span>
                                    </h2>
                                    <p className="text-text-secondary font-medium text-base sm:text-lg max-w-2xl mx-auto">
                                        Mientras que otras aplicaciones limitan cuántas rutinas puedes guardar o cobran suscripciones mensuales por el escáner de códigos de barras y gráficas, en <strong>Pro Fitness Glass</strong> tienes todo desbloqueado.
                                    </p>
                                </div>

                                <div className="landing-liquid-glass app-lg-specular-card rounded-[32px] overflow-hidden">
                                    <div className="overflow-x-auto">
                                        <table className="w-full text-left border-collapse">
                                            <thead>
                                                <tr className="border-b border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 text-xs font-black uppercase tracking-wider text-text-secondary">
                                                    <th className="py-4 px-5">Función de Entrenamiento y Nutrición</th>
                                                    <th className="py-4 px-5 text-accent">Pro Fitness Glass</th>
                                                    <th className="py-4 px-5 text-text-tertiary">Apps Tradicionales (Versión Gratis)</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-black/5 dark:divide-white/5 text-sm font-medium">
                                                <tr>
                                                    <td className="py-3.5 px-5 font-bold text-text-primary">Rutinas de Gimnasio Personalizadas</td>
                                                    <td className="py-3.5 px-5 text-emerald-400 font-black">Ilimitadas Gratis</td>
                                                    <td className="py-3.5 px-5 text-text-tertiary">Limitado a 3 o 4 rutinas</td>
                                                </tr>
                                                <tr>
                                                    <td className="py-3.5 px-5 font-bold text-text-primary">Entrenador IA de Sobrecarga Progresiva</td>
                                                    <td className="py-3.5 px-5 text-emerald-400 font-black">Incluido Gratis</td>
                                                    <td className="py-3.5 px-5 text-text-tertiary">Solo en suscripción Pro</td>
                                                </tr>
                                                <tr>
                                                    <td className="py-3.5 px-5 font-bold text-text-primary">Contador de Calorías, Macros y Escáner con IA</td>
                                                    <td className="py-3.5 px-5 text-emerald-400 font-black">Integrado en la misma App</td>
                                                    <td className="py-3.5 px-5 text-text-tertiary">Requiere instalar otra app de pago</td>
                                                </tr>
                                                <tr>
                                                    <td className="py-3.5 px-5 font-bold text-text-primary">Mapa Térmico de Fatiga Muscular y 1RM</td>
                                                    <td className="py-3.5 px-5 text-emerald-400 font-black">100% Desbloqueado</td>
                                                    <td className="py-3.5 px-5 text-text-tertiary">De pago mensual / anual</td>
                                                </tr>
                                            </tbody>
                                        </table>
                                    </div>
                                </div>
                            </ScrollRevealCard>
                            </div>
                        </div>

                        {/* --- SECCIÓN: PREGUNTAS FRECUENTES DE GIMNASIO (SEO FAQ) --- */}
                        <div className="w-full mt-32 max-w-5xl mx-auto px-4 text-left relative z-10">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard variant="desk">
                                <div className="text-center mb-12">
                                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-purple-500/10 ring-1 ring-purple-500/30 mb-4">
                                        <FaCircleQuestion className="text-purple-400 text-xs" />
                                        <span className="text-xs font-black uppercase tracking-widest text-purple-400">Dudas Resueltas</span>
                                    </div>
                                    <h2 className="text-3xl sm:text-5xl font-black tracking-tight text-text-primary">
                                        Preguntas Frecuentes sobre <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent to-purple-400">Gimnasio y Entrenamiento</span>
                                    </h2>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                                    <div className="landing-liquid-glass app-lg-specular-card p-6 sm:p-7 rounded-[28px]">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cuál es la mejor app gratis para apuntar pesos y rutinas en el gimnasio?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            <strong>Pro Fitness Glass</strong> permite crear rutinas personalizadas (Push Pull Legs, Torso Pierna, Full Body), registrar series, repeticiones, pesos y RPE sin límite, calcular tu 1RM automáticamente y visualizar tu mapa térmico de fatiga muscular de forma 100% gratuita en Web, Android e iOS.
                                        </p>
                                    </div>

                                    <div className="landing-liquid-glass app-lg-specular-card p-6 sm:p-7 rounded-[28px]">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cómo aplicar la sobrecarga progresiva para ganar masa muscular?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            La sobrecarga progresiva consiste en aumentar gradualmente la tensión mecánica en tus ejercicios de gimnasio: subiendo de 1,25 a 2,5 kg en la barra, logrando 1 o 2 repeticiones extra con el mismo peso o mejorando tu control técnico. La app compara cada serie con tu sesión anterior en tiempo real.
                                        </p>
                                    </div>

                                    <div className="landing-liquid-glass app-lg-specular-card p-6 sm:p-7 rounded-[28px]">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cómo saber cuántas calorías y proteínas tomar para hipertrofia o definición?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            Puedes usar nuestra <a href="/calculadora-calorias-macros" className="text-accent underline font-bold">Calculadora de Calorías y Macros</a> gratuita basada en la ecuación de Mifflin-St Jeor. Para ganar músculo o perder grasa preservando tu fuerza, se recomiendan entre 1,8 y 2,2 g de proteína por kilo de peso corporal al día.
                                        </p>
                                    </div>

                                    <div className="landing-liquid-glass app-lg-specular-card p-6 sm:p-7 rounded-[28px]">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cómo calcular mi 1RM (repetición máxima) sin riesgo de lesión?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            No necesitas levantar tu peso límite a 1 sola repetición. Con nuestra <a href="/calculadora-1rm" className="text-accent underline font-bold">Calculadora de 1RM</a> puedes introducir un peso que muevas entre 3 y 10 repeticiones y obtener al instante tu fuerza máxima estimada y tu tabla de porcentajes de entrenamiento.
                                        </p>
                                    </div>
                                </div>
                            </ScrollRevealCard>
                            </div>
                        </div>

                        {/* --- SECCIÓN: TRANSPARENCIA Y USO DE DATOS --- */}
                        <div className="w-full mt-32 max-w-5xl mx-auto px-4 text-left relative z-10">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard variant="desk">
                                <div className="landing-liquid-glass app-lg-specular-card p-8 md:p-12 rounded-[32px] relative overflow-hidden">
                                    <div className="absolute top-0 right-0 p-12 opacity-5 pointer-events-none">
                                        <Shield size={200} />
                                    </div>

                                    <div className="flex items-center gap-5 mb-8 relative z-10">
                                        <div className="p-4 bg-blue-500/10 text-blue-500 rounded-[20px] ring-1 ring-blue-500/30">
                                            <Shield size={32} strokeWidth={2} />
                                        </div>
                                        <h3 className="text-2xl md:text-3xl font-extrabold tracking-tight text-text-primary">Transparencia y Uso de Datos</h3>
                                    </div>

                                    <p className="text-text-secondary font-medium text-lg leading-relaxed mb-8 relative z-10">
                                        En <strong>Pro Fitness Glass</strong>, tu privacidad es fundamental. Solo solicitamos los datos estrictamente necesarios para ofrecerte la mejor experiencia posible:
                                    </p>

                                    <ul className="space-y-5 text-text-secondary font-medium mb-10 relative z-10">
                                        <li className="flex items-start gap-4">
                                            <Check size={20} className="text-green-500 shrink-0 mt-1" strokeWidth={2.5} />
                                            <span><strong className="text-text-primary">Inicio de Sesión con Google:</strong> Solicitamos acceso a tu dirección de correo electrónico y nombre de perfil público. Esto se usa <em>exclusivamente</em> para crear tu cuenta, identificarte de forma segura y permitirte sincronizar tu progreso entre dispositivos.</span>
                                        </li>
                                        <li className="flex items-start gap-4">
                                            <Check size={20} className="text-green-500 shrink-0 mt-1" strokeWidth={2.5} />
                                            <span><strong className="text-text-primary">Salud y Progreso:</strong> Tus rutinas, pesos y medidas se almacenan de forma segura en nuestros servidores para generar tus gráficas. Tú tienes el control absoluto sobre qué información haces pública en la comunidad.</span>
                                        </li>
                                        <li className="flex items-start gap-4">
                                            <Check size={20} className="text-green-500 shrink-0 mt-1" strokeWidth={2.5} />
                                            <span><strong className="text-text-primary">Sin venta de datos:</strong> Tus datos te pertenecen. No vendemos ni compartimos tu información personal con terceros para fines publicitarios.</span>
                                        </li>
                                    </ul>

                                    <div className="relative z-10">
                                        <a href="/privacy" className="inline-flex items-center gap-2 text-accent font-bold px-6 py-3.5 bg-accent/10 hover:bg-accent hover:text-accent-contrast rounded-[20px] transition-all active:scale-95">
                                            Leer la Política de Privacidad <ChevronRight size={18} strokeWidth={2.5} />
                                        </a>
                                    </div>
                                </div>
                            </ScrollRevealCard>
                            </div>
                        </div>

                        {/* --- CTA FINAL --- */}
                        <div className="mt-32 w-full max-w-4xl relative z-20" data-glisse-refraction="off">
                            <div className="landing-deferred-section">
                            <ScrollRevealCard delay={120} variant="portal">
                                <div className="pfg-land-cta-shell">
                                    <div className="pfg-land-cta-ring" aria-hidden="true" />
                                    <div className="landing-liquid-glass app-lg-specular-card rounded-[38px] p-12 md:p-20 text-center relative overflow-hidden group">
                                        <div className="relative z-10">
                                            <h2 className="text-4xl md:text-6xl font-black mb-8 tracking-tight">¿Listo para el cambio?</h2>
                                            <p className="text-text-secondary font-medium text-xl mb-12 max-w-2xl mx-auto leading-relaxed">
                                                Únete hoy mismo a Pro Fitness Glass. Sin trucos, sin pagos ocultos, solo herramientas profesionales para tu mejor versión.
                                            </p>

                                            <div className="flex flex-col sm:flex-row gap-5 justify-center items-center">
                                                <Button
                                                    type="button"
                                                    variant="filled"
                                                    size="lg"
                                                    onClick={onRegister}
                                                    className="app-lg-accent-cta w-full sm:w-auto px-12 !min-h-[56px] !rounded-[24px] font-black text-lg justify-center"
                                                >
                                                    Comenzar Gratis
                                                </Button>
                                                <a
                                                    href="https://play.google.com/store/apps/details?id=com.profitnessglass.app&hl=es_419"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="w-full sm:w-auto relative flex items-center justify-center gap-4 px-8 py-3 bg-black border border-white/10 text-white rounded-[24px] transition-transform duration-200 hover:scale-[1.02] active:scale-95 shadow-xl group"
                                                >
                                                    <FaGooglePlay style={{ fill: 'url(#play-grad-vibrant)' }} className="text-2xl" />
                                                    <div className="flex flex-col text-left leading-none">
                                                        <span className="text-[9px] text-gray-400 font-bold tracking-widest uppercase mb-0.5">Disponible en</span>
                                                        <span className="text-lg font-black tracking-tight text-white">Google Play</span>
                                                    </div>

                                                    <span className="absolute -top-3 -right-3 flex items-center gap-1.5 px-3 py-1 rounded-full z-30 shadow-lg bg-slate-900/90 border border-white/25">
                                                        <span className="w-1.5 h-1.5 bg-accent rounded-full"></span>
                                                        <span className="text-[9px] font-black tracking-widest uppercase text-white">NUEVA</span>
                                                    </span>
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </ScrollRevealCard>
                            </div>
                        </div>

                        {/* --- PROFESIONALES Y TIENDAS (ENTRENADORES / NUTRICIÓN) --- */}
                        <section className="mt-12 w-full max-w-4xl relative z-20" data-glisse-refraction="off">
                            <div className="landing-deferred-section">
                                <div className="text-center mb-6 px-2">
                                    <span className="inline-block text-[10px] font-black uppercase tracking-[0.2em] text-accent mb-2">
                                        Colaboraciones
                                    </span>
                                    <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-text-primary">
                                        ¿Eres entrenador, nutricionista o tienda?
                                    </h2>
                                    <p className="text-sm text-text-secondary mt-1.5 max-w-xl mx-auto leading-relaxed">
                                        Conecta con atletas reales en una plataforma escalable, cuidada y en crecimiento continuo.
                                    </p>
                                </div>

                                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                    <Link
                                        to="/entrenadores"
                                        className="landing-liquid-glass app-lg-specular-card pfg-mission-card rounded-[28px] p-6 text-left flex flex-col justify-between gap-5 border border-glass-border hover:-translate-y-1 transition-transform duration-200 group"
                                    >
                                        <div className="space-y-3">
                                            <PartnerBadge3D
                                                icon={<FaDumbbell size={18} />}
                                                tone="emerald"
                                                motion="tilt"
                                                shape="squircle"
                                                delay={0}
                                            />
                                            <h3 className="text-lg font-black text-text-primary tracking-tight">
                                                Entrenadores y gimnasios
                                            </h3>
                                            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                                                Gestiona alumnos, asigna rutinas con vídeo y sigue su progreso real sin PDFs ni hojas de cálculo.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-xs font-black text-accent group-hover:gap-3 transition-all">
                                            <span>Ver entrenadores</span>
                                            <ArrowRight size={14} />
                                        </span>
                                    </Link>

                                    <Link
                                        to="/tiendas-nutricion"
                                        className="landing-liquid-glass app-lg-specular-card pfg-mission-card rounded-[28px] p-6 text-left flex flex-col justify-between gap-5 border border-glass-border hover:-translate-y-1 transition-transform duration-200 group"
                                    >
                                        <div className="space-y-3">
                                            <PartnerBadge3D
                                                icon={<FaUtensils size={18} />}
                                                tone="amber"
                                                motion="bob"
                                                shape="circle"
                                                delay={-1.1}
                                            />
                                            <h3 className="text-lg font-black text-text-primary tracking-tight">
                                                Tiendas y nutricionistas
                                            </h3>
                                            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                                                Códigos de referido, ventajas exclusivas y alianzas transparentes ligadas al hábito diario.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-xs font-black text-accent group-hover:gap-3 transition-all">
                                            <span>Ver nutrición</span>
                                            <ArrowRight size={14} />
                                        </span>
                                    </Link>

                                    <Link
                                        to="/tiendas-ropa"
                                        className="landing-liquid-glass app-lg-specular-card pfg-mission-card rounded-[28px] p-6 text-left flex flex-col justify-between gap-5 border border-glass-border hover:-translate-y-1 transition-transform duration-200 group"
                                    >
                                        <div className="space-y-3">
                                            <PartnerBadge3D
                                                icon={<FaShirt size={18} />}
                                                tone="sky"
                                                motion="swing"
                                                shape="squircle"
                                                delay={-2.0}
                                            />
                                            <h3 className="text-lg font-black text-text-primary tracking-tight">
                                                Ropa y equipamiento
                                            </h3>
                                            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
                                                Drops, códigos de descuento y presencia honesta para tiendas de ropa deportiva y material.
                                            </p>
                                        </div>
                                        <span className="inline-flex items-center gap-2 text-xs font-black text-accent group-hover:gap-3 transition-all">
                                            <span>Ver ropa deportiva</span>
                                            <ArrowRight size={14} />
                                        </span>
                                    </Link>
                                </div>
                            </div>
                        </section>

                    </main>

                    

                    {/* --- FOOTER UNIFICADO (PublicPageFooter) --- */}
                    <PublicPageFooter className="relative z-20" />

                </div>
            </div>
        </div>
    );
};

export default LandingPage;




