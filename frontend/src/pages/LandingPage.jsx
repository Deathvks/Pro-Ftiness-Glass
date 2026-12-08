/* frontend/src/pages/LandingPage.jsx */
import React, { useEffect, useState, useRef } from 'react';
import {
    Dumbbell, Activity, Shield, ChevronRight, ChevronLeft, Utensils,
    LineChart, Users, Zap, Smartphone, Trophy, ArrowRight,
    Instagram, Youtube, Github, Globe, Download, Sparkles, Bot, Apple, Check, ShieldCheck, Newspaper, Calculator, HelpCircle
} from 'lucide-react';
import { FaGooglePlay } from 'react-icons/fa';
import { FaCalculator, FaDumbbell, FaListCheck, FaUtensils, FaNewspaper, FaCircleQuestion, FaTrophy, FaHeartPulse } from 'react-icons/fa6';
import { Helmet } from 'react-helmet-async';

import packageJson from '../../package.json';
import socialService from '../services/socialService';
import MaintenanceNoticeBanner from '../components/MaintenanceNoticeBanner';
import PublicPageFooter from '../components/PublicPageFooter';
const LandingGlassShowcase = React.lazy(() => import('../components/LandingGlassShowcase'));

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

const useIntersectionObserver = (options = {}) => {
    const { threshold = 0, rootMargin = '400px', triggerOnce = true } = options;
    const [isIntersecting, setIsIntersecting] = useState(false);
    const elementRef = useRef(null);

    useEffect(() => {
        const rootElement = document.getElementById('landing-scroll-container');

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setIsIntersecting(true);
                if (triggerOnce && elementRef.current) {
                    observer.unobserve(elementRef.current);
                }
            }
        }, {
            root: rootElement || null,
            threshold,
            rootMargin
        });

        const currentElement = elementRef.current;
        if (currentElement) {
            observer.observe(currentElement);
        }

        return () => {
            if (currentElement) observer.unobserve(currentElement);
        };
    }, [threshold, rootMargin, triggerOnce]);

    return [elementRef, isIntersecting];
};

// --- ANIMACIONES SVG FLOTANTES ---
const FloatingHeroElements = () => (
    <div className="landing-floating-elements absolute inset-0 pointer-events-none overflow-hidden z-10 hidden sm:block transform-gpu" aria-hidden="true">
        <style>{`
            @keyframes float-1 {
                0% { transform: translateY(0px) rotate(0deg) translateZ(0); }
                50% { transform: translateY(-20px) rotate(10deg) translateZ(0); }
                100% { transform: translateY(0px) rotate(0deg) translateZ(0); }
            }
            @keyframes float-2 {
                0% { transform: translateY(0px) rotate(0deg) scale(1) translateZ(0); }
                50% { transform: translateY(-15px) rotate(-8deg) scale(1.05) translateZ(0); }
                100% { transform: translateY(0px) rotate(0deg) scale(1) translateZ(0); }
            }
            @keyframes float-3 {
                0% { transform: translateY(0px) rotate(0deg) translateZ(0); }
                50% { transform: translateY(15px) rotate(15deg) translateZ(0); }
                100% { transform: translateY(0px) rotate(0deg) translateZ(0); }
            }
        `}</style>

        <div className="absolute top-[5%] right-[5%] lg:right-[8%] opacity-60 animate-[float-2_7s_ease-in-out_infinite]">
            <svg width="80" height="80" viewBox="0 0 24 24" fill="none" stroke="url(#ai-grad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="drop-shadow-[0_0_20px_rgba(139,92,246,0.6)]">
                <defs>
                    <linearGradient id="ai-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop stopColor="#8b5cf6" />
                        <stop offset="1" stopColor="#ec4899" />
                    </linearGradient>
                </defs>
                <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                <circle cx="12" cy="12" r="4" className="animate-[spin_4s_linear_infinite]" />
            </svg>
        </div>

        <div className="absolute bottom-[10%] lg:bottom-[20%] left-[2%] lg:left-[5%] opacity-50 animate-[float-1_6s_ease-in-out_infinite]">
            <svg width="100" height="100" viewBox="0 0 24 24" fill="none" stroke="url(#workout-grad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="drop-shadow-[0_0_20px_rgba(59,130,246,0.6)] transform -rotate-12">
                <defs>
                    <linearGradient id="workout-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop stopColor="#3b82f6" />
                        <stop offset="1" stopColor="#8b5cf6" />
                    </linearGradient>
                </defs>
                <path d="m6.5 6.5 11 11" />
                <path d="m21 21-1-1" />
                <path d="m3 3 1 1" />
                <path d="m18 22 4-4" />
                <path d="m2 6 4-4" />
                <path d="m3 10 7-7" />
                <path d="m14 21 7-7" />
            </svg>
        </div>

        <div className="absolute top-[12%] left-[5%] lg:left-[10%] opacity-40 animate-[float-3_8s_ease-in-out_infinite]">
            <svg width="70" height="70" viewBox="0 0 24 24" fill="none" stroke="url(#food-grad)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="drop-shadow-[0_0_15px_rgba(16,185,129,0.5)] transform rotate-12">
                <defs>
                    <linearGradient id="food-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop stopColor="#10b981" />
                        <stop offset="1" stopColor="#3b82f6" />
                    </linearGradient>
                </defs>
                <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" />
                <path d="M12 4v-2c0-1.1.9-2 2-2" />
                <path d="M12 12h.01" />
            </svg>
        </div>
    </div>
);

const GymBot = ({ isDocked }) => (
    <div
        aria-hidden="true"
        className={`landing-gym-bot fixed z-30 transition-all duration-1000 ease-[cubic-bezier(0.34,1.56,0.64,1)] pointer-events-none origin-top sm:origin-right transform-gpu will-change-transform
            ${isDocked
                ? 'top-1/2 -translate-y-1/2 right-4 sm:right-10 lg:right-10 scale-[0.22] sm:scale-[0.40] opacity-20 sm:opacity-40 translate-x-0' 
                : 'top-[calc(var(--safe-top,0px)+116px)] sm:top-[22%] right-1/2 translate-x-1/2 sm:translate-x-0 sm:right-16 lg:right-24 scale-[0.40] sm:scale-100 opacity-100'
            }
        `}
    >
        <style>{`
            @keyframes gymbot-roam {
                0% { transform: translate(0, 0) rotate(0deg) translateZ(0); }
                25% { transform: translate(-8px, -5px) rotate(-3deg) translateZ(0); }
                50% { transform: translate(0, 6px) rotate(0deg) translateZ(0); }
                75% { transform: translate(8px, -5px) rotate(3deg) translateZ(0); }
                100% { transform: translate(0, 0) rotate(0deg) translateZ(0); }
            }
        `}</style>

        <div
            className="w-40 h-40 relative group cursor-pointer perspective-1000 sm:pointer-events-auto transform-gpu"
            style={{ animation: 'gymbot-roam 8s infinite ease-in-out' }}
        >
            <div className="w-full h-full relative animate-[bounce_4s_infinite_ease-in-out] group-hover:[animation-play-state:paused] transform-gpu">

                <div
                    className={`absolute inset-4 rounded-[2.5rem] flex flex-col items-center justify-center z-20 transition-all duration-500 group-hover:scale-105 group-hover:opacity-100
                    bg-gradient-to-br from-white/90 to-white/60 
                    border border-white/50 
                    shadow-[0_10px_30px_-10px_rgba(0,0,0,0.1)]
                    dark:bg-gradient-to-br dark:from-gray-800/90 dark:to-black/60
                    dark:border-white/10
                    dark:shadow-[0_10px_30px_-10px_rgba(0,0,0,0.5)] transform-gpu
                    ${isDocked ? 'shadow-accent/40 dark:shadow-accent/20' : ''}
                    `}
                    style={{ backdropFilter: 'blur(12px)', WebkitBackdropFilter: 'blur(12px)' }}
                >
                    <div className="absolute top-0 left-0 right-0 h-1/2 bg-gradient-to-b from-white/20 to-transparent rounded-t-[2.5rem] pointer-events-none"></div>
                    <div className="absolute -top-6 left-1/2 -translate-x-1/2 w-1.5 h-6 bg-gray-300 dark:bg-gray-600 rounded-full transition-all group-hover:h-8"></div>
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-accent animate-pulse shadow-[0_0_15px_var(--accent)] group-hover:scale-125 transition-transform z-10 transform-gpu"></div>

                    <div className="relative w-full px-6 py-2 flex flex-col items-center gap-3 z-10">
                        <div className="flex gap-6 w-full justify-center">
                            <div className="w-3.5 h-5 bg-accent rounded-full animate-[pulse_3s_infinite] shadow-[0_0_12px_var(--accent)] transform-gpu"></div>
                            <div className="w-3.5 h-5 bg-accent rounded-full animate-[pulse_3s_infinite] delay-100 shadow-[0_0_12px_var(--accent)] transform-gpu"></div>
                        </div>
                        <div className="w-6 h-3 bg-gray-400/50 dark:bg-gray-500/50 rounded-b-full group-hover:bg-accent/80 transition-colors group-hover:scale-110 transform-gpu"></div>
                    </div>
                </div>

                <div className="absolute top-1/2 -left-7 w-12 h-12 flex items-center justify-center origin-right animate-[spin_4s_ease-in-out_infinite_alternate] transform-gpu">
                    <div className="w-full h-2 bg-gray-300 dark:bg-gray-700 absolute right-0 rounded-full"></div>
                    <div className="absolute left-0 p-1.5 bg-accent rounded-lg shadow-lg text-accent-contrast transform -rotate-90 border border-white/20">
                        <Dumbbell size={18} fill="currentColor" />
                    </div>
                </div>

                <div className="absolute top-1/2 -right-7 w-12 h-12 flex items-center justify-center origin-left animate-[spin_4s_ease-in-out_infinite_alternate-reverse] transform-gpu">
                    <div className="w-full h-2 bg-gray-300 dark:bg-gray-700 absolute left-0 rounded-full"></div>
                    <div className="absolute right-0 p-1.5 bg-accent rounded-lg shadow-lg text-accent-contrast transform rotate-90 border border-white/20">
                        <Dumbbell size={18} fill="currentColor" />
                    </div>
                </div>

                <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-20 h-4 bg-accent/20 blur-xl rounded-[100%] transform-gpu"></div>

                <div className={`absolute -top-24 -left-28 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 px-4 py-2 rounded-2xl rounded-br-none text-xs font-bold text-accent shadow-xl transition-all duration-500 transform-gpu origin-bottom-right z-30
                    ${isDocked ? 'opacity-0 scale-50 group-hover:opacity-100 group-hover:scale-100 -translate-y-2 group-hover:translate-y-0' : 'opacity-0'}
                `}>
                    ¡Dale caña! 🔥
                </div>
            </div>
        </div>
    </div>
);

const ScrollRevealCard = ({ children, delay = 0, className = "" }) => {
    const [ref, isVisible] = useIntersectionObserver();

    return (
        <div
            ref={ref}
            className={`transform-gpu transition-all duration-700 ease-out ${className}
                ${isVisible
                    ? 'opacity-100 translate-y-0 scale-100'
                    : 'opacity-0 translate-y-12 scale-95'
                }
            `}
            style={{
                transitionDelay: `${delay}ms`,
                WebkitTransform: isVisible ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 3rem, 0) scale(0.95)'
            }}
        >
            {children}
        </div>
    );
};

const FeatureCard = ({ icon: Icon, title, desc, delay }) => (
    <ScrollRevealCard delay={delay} className="h-full">
        <div className="landing-liquid-glass h-full p-6 sm:p-8 rounded-[32px] bg-black/5 dark:bg-white/5 border-none ring-1 ring-black/5 dark:ring-white/10 backdrop-blur-xl flex flex-col items-center text-center hover:ring-accent/50 transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-accent/10 group relative overflow-hidden transform-gpu">
            <div className="absolute inset-0 bg-gradient-to-br from-accent/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 transform-gpu" />
            <div className="relative z-10 p-4 rounded-[20px] bg-accent/10 text-accent mb-6 group-hover:bg-accent group-hover:text-accent-contrast transition-all duration-500 group-hover:scale-110 ring-1 ring-accent/30 shadow-sm transform-gpu">
                <Icon size={32} strokeWidth={1.5} />
            </div>
            <h3 className="relative z-10 font-bold text-text-primary text-xl mb-3">{title}</h3>
            <p className="relative z-10 text-sm font-medium text-text-secondary leading-relaxed">{desc}</p>
        </div>
    </ScrollRevealCard>
);

const BentoCard = ({ children, className = "", delay = 0, bgIcon: BgIcon, bgIconColor = "text-text-primary" }) => (
    <ScrollRevealCard delay={delay} className={className}>
        <div className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 border-none ring-1 ring-black/5 dark:ring-white/10 backdrop-blur-xl hover:ring-accent/50 transition-all duration-500 hover:shadow-2xl hover:shadow-accent/10 group relative overflow-hidden transform-gpu">
            <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-700 pointer-events-none transform-gpu"></div>

            {BgIcon && (
                <div className={`absolute -bottom-12 -right-12 opacity-[0.03] group-hover:opacity-[0.08] group-hover:scale-110 group-hover:-rotate-12 transition-all duration-700 pointer-events-none transform-gpu ${bgIconColor}`}>
                    <BgIcon size={240} />
                </div>
            )}

            {children}
        </div>
    </ScrollRevealCard>
);

const MockupGallery = () => {
    const scrollRef = useRef(null);
    const images = [
        { src: '/aver.jpg', alt: 'Panel de inicio y resumen diario de progreso en Pro Fitness Glass' },
        { src: '/entrenamiento.png', alt: 'Registro de entrenamientos, series, repeticiones y pesos en el gimnasio' },
        { src: '/graficas.png', alt: 'Gráficas de evolución de fuerza, volumen y peso corporal' },
        { src: '/nutrición.png', alt: 'Seguimiento nutricional de calorías, proteínas, carbohidratos, grasas e hidratación con IA' },
        { src: '/social.png', alt: 'Comunidad fitness, ranking de amigos, rachas y retos semanales' },
        { src: '/perfil.png', alt: 'Perfil de atleta con nivel XP, insignias desbloqueadas y récords personales' },
        { src: '/ajustes.png', alt: 'Personalización de temas visuales Liquid Glass, Galaxia, OLED y acentos dinámicos' },
        { src: '/mapa.png', alt: 'Mapa térmico anatómico de fatiga y recuperación muscular' }
    ];

    const scroll = (direction) => {
        if (scrollRef.current) {
            const scrollAmount = window.innerWidth > 640 ? 320 : 250;
            scrollRef.current.scrollBy({
                left: direction === 'left' ? -scrollAmount : scrollAmount,
                behavior: 'smooth'
            });
        }
    };

    return (
        <div className="w-full mt-16 mb-8 relative z-20 group">
            <ScrollRevealCard delay={200}>
                <button
                    onClick={() => scroll('left')}
                    className="hidden md:flex absolute left-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary hover:text-accent rounded-[16px] items-center justify-center backdrop-blur-xl ring-1 ring-black/5 dark:ring-white/10 hover:ring-accent/50 opacity-0 group-hover:opacity-100 transition-all duration-300 shadow-xl hover:scale-110 transform-gpu"
                >
                    <ChevronLeft size={24} strokeWidth={2.5} />
                </button>
                <button
                    onClick={() => scroll('right')}
                    className="hidden md:flex absolute right-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary hover:text-accent rounded-[16px] items-center justify-center backdrop-blur-xl ring-1 ring-black/5 dark:ring-white/10 hover:ring-accent/50 opacity-0 group-hover:opacity-100 transition-all duration-300 shadow-xl hover:scale-110 transform-gpu"
                >
                    <ChevronRight size={24} strokeWidth={2.5} />
                </button>

                <div
                    ref={scrollRef}
                    className="flex gap-6 overflow-x-auto py-10 px-4 sm:px-12 snap-x snap-mandatory hide-scrollbar relative"
                    style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', WebkitOverflowScrolling: 'touch' }}
                >
                    {images.map((img, i) => (
                        <div key={i} className="snap-center shrink-0 w-[240px] sm:w-[280px] relative transition-all duration-500 hover:-translate-y-4 hover:shadow-2xl hover:shadow-accent/20 rounded-[3rem] transform-gpu">
                            <img
                                src={img.src}
                                alt={img.alt}
                                className="w-full h-auto object-contain rounded-[3rem]"
                                loading="lazy"
                                decoding="async"
                            />
                        </div>
                    ))}
                </div>
            </ScrollRevealCard>
            <style>{`
                .hide-scrollbar::-webkit-scrollbar { display: none; }
            `}</style>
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
    const containerRef = useRef(null);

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
        <div className="landing-page absolute inset-0 z-[100] bg-bg-primary overflow-hidden">
            <Helmet>
                <title>Pro Fitness Glass | App de Gimnasio Gratis, Rutinas y Nutrición IA</title>
                <meta
                    name="description"
                    content="Registra tus entrenamientos de gimnasio, aplica sobrecarga progresiva en tus rutinas de hipertrofia y fuerza, calcula tu 1RM y controla calorías y macros con IA gratis."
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
                className="absolute inset-0 z-10 text-text-primary overflow-y-auto overflow-x-hidden font-sans custom-scrollbar scroll-smooth"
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

                <FloatingHeroElements />
                <GymBot isDocked={isDocked} />

                <div className="relative z-10 flex flex-col min-h-full">

                    {/* Fondo atmosférico estático: gradientes nativos, sin seis capas con blur */}
                    <div
                        className="landing-ambient-bg absolute inset-0 pointer-events-none z-0"
                        aria-hidden="true"
                        style={{
                            backgroundImage: [
                                'radial-gradient(ellipse 42% 18% at 12% 6%, var(--color-accent-transparent), transparent 100%)',
                                'radial-gradient(ellipse 38% 16% at 88% 24%, rgba(59, 130, 246, 0.12), transparent 100%)',
                                'radial-gradient(ellipse 45% 18% at 16% 53%, rgba(168, 85, 247, 0.12), transparent 100%)',
                                'radial-gradient(ellipse 42% 18% at 82% 82%, rgba(16, 185, 129, 0.10), transparent 100%)',
                                'radial-gradient(ellipse 40% 18% at 88% 100%, rgba(245, 158, 11, 0.09), transparent 100%)'
                            ].join(', ')
                        }}
                    >
                    </div>

                    {/* --- NAVBAR --- */}
                    <nav 
                        ref={landingNavRef}
                        className="fixed top-0 left-0 w-full z-50 border-b bg-transparent border-transparent"
                        aria-label="Navegación principal"
                        style={{
                            paddingTop: 'var(--safe-top, env(safe-area-inset-top, 0px))',
                            transform: 'translate3d(0, 0, 0)',
                            opacity: 1,
                            willChange: 'transform, opacity',
                            contain: 'layout style paint',
                            backfaceVisibility: 'hidden',
                            WebkitBackfaceVisibility: 'hidden',
                            transition: 'transform 0.52s cubic-bezier(0.32, 0.72, 0, 1), opacity 0.42s cubic-bezier(0.32, 0.72, 0, 1)',
                        }}
                    >
                        <div className="flex justify-between items-center p-3 sm:p-4 md:px-8 max-w-7xl mx-auto w-full relative z-10 flex-nowrap">
                            <div
                                className="flex items-center gap-2.5 sm:gap-4 cursor-pointer group shrink-0"
                                onClick={() => containerRef.current.scrollTo({ top: 0, behavior: 'smooth' })}
                            >
                                <img src="/logo.webp" alt="Pro Fitness Glass Logo" className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg group-hover:scale-110 transition-transform duration-300 shrink-0" />
                                <span className="font-black text-lg sm:text-xl tracking-tighter hidden md:block bg-clip-text text-transparent bg-gradient-to-r from-text-primary to-text-secondary group-hover:to-accent transition-all duration-500">
                                    PRO FITNESS GLASS
                                </span>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2.5 flex-nowrap shrink-0">
                                <a
                                    href="/rutinas"
                                    className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Rutinas de Gimnasio Gratis"
                                >
                                    <FaListCheck className="text-amber-400 shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Rutinas</span>
                                </a>

                                <a
                                    href="/ejercicios"
                                    className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Guía y Enciclopedia de Ejercicios"
                                >
                                    <FaDumbbell className="text-sky-400 shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Ejercicios</span>
                                </a>

                                <a
                                    href="/calculadora-1rm"
                                    className="hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Calculadora de 1RM y Fuerza"
                                >
                                    <FaCalculator className="text-accent shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Calculadora 1RM</span>
                                </a>

                                <a
                                    href="/calculadora-calorias-macros"
                                    className="hidden 2xl:flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Calculadora de Calorías y Macros"
                                >
                                    <FaUtensils className="text-emerald-400 shrink-0 text-sm" />
                                    <span className="uppercase tracking-wider text-xs">Macros</span>
                                </a>

                                <a
                                    href="/noticias"
                                    className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-secondary hover:text-accent transition-colors text-xs font-bold shrink-0 border border-black/5 dark:border-white/10"
                                    title="Noticias y Artículos de Fitness"
                                >
                                    <Newspaper size={15} className="text-accent shrink-0" />
                                    <span className="hidden sm:inline uppercase tracking-wider text-[11px] sm:text-xs">Noticias</span>
                                </a>

                                <a
                                    href="/login"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onLogin?.();
                                    }}
                                    className="text-xs sm:text-sm font-bold text-text-primary hover:text-accent transition-colors px-3 sm:px-4 py-1.5 sm:py-2.5 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 ring-1 ring-black/5 dark:ring-white/10 rounded-xl sm:rounded-2xl active:scale-95 shrink-0 whitespace-nowrap"
                                    title="Iniciar Sesión en Pro Fitness Glass"
                                >
                                    <span className="inline sm:hidden">Entrar</span>
                                    <span className="hidden sm:inline">Iniciar Sesión</span>
                                </a>

                                <a
                                    href="/register"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        onRegister?.();
                                    }}
                                    className="text-xs sm:text-sm font-bold bg-accent hover:bg-accent/90 text-accent-contrast px-3.5 sm:px-6 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl transition-all shadow-md sm:shadow-lg shadow-accent/20 hover:shadow-accent/40 hover:-translate-y-0.5 active:translate-y-0 active:scale-95 flex items-center gap-1 sm:gap-2 shrink-0 whitespace-nowrap"
                                    title="Crear Cuenta Gratis en Pro Fitness Glass"
                                >
                                    <span>Empezar</span>
                                    <ChevronRight size={15} strokeWidth={3} className="shrink-0" />
                                </a>
                            </div>
                        </div>
                        <MaintenanceNoticeBanner />
                    </nav>

                    {/* --- HERO SECTION --- */}
                    <main 
                        className="flex-grow flex flex-col items-center px-4 pb-24 text-center w-full max-w-7xl mx-auto overflow-x-hidden relative z-10"
                        style={{ paddingTop: 'calc(var(--safe-top, 0px) + 7.75rem)' }}
                    >

                        {/* Espaciador reservado para la mascota GymBot entre el Header y la Versión */}
                        <div className="h-24 sm:h-24 md:h-12 lg:h-8 w-full mb-4 sm:mb-6 pointer-events-none" aria-hidden="true"></div>

                        <div className={`inline-flex items-center gap-3 px-5 py-2 rounded-full bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 mb-8 backdrop-blur-xl shadow-sm transition-all duration-1000 delay-100 transform-gpu ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'}`}>
                            <span className="relative flex h-2.5 w-2.5">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-accent"></span>
                            </span>
                            <span className="text-[10px] sm:text-xs font-black text-text-primary tracking-widest uppercase">Versión {appVersion}</span>
                        </div>

                        <div className={`space-y-6 max-w-5xl mx-auto transition-all duration-1000 delay-200 transform-gpu ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'}`}>
                            <h1 className="text-5xl sm:text-7xl md:text-8xl font-black tracking-tighter leading-[1] mb-8 drop-shadow-sm z-20 relative">
                                Tu Cuerpo, <br className="md:hidden" />
                                <span className="text-transparent bg-clip-text bg-gradient-to-r from-accent via-purple-400 to-accent animate-gradient-x bg-[length:200%_auto]">
                                    Bajo Control.
                                </span>
                            </h1>
                            <p className="text-lg sm:text-xl md:text-2xl text-text-secondary max-w-2xl mx-auto leading-relaxed font-medium z-20 relative">
                                La <strong>app de gimnasio gratuita</strong> que une <strong>diario de entrenamiento de pesas</strong>, <strong>rutinas de hipertrofia y fuerza</strong>, <strong>sobrecarga progresiva</strong> y <strong>contador de calorías y macros con IA</strong> en una experiencia de cristal.
                            </p>
                        </div>

                        {/* CTAs Y AVISO DE PRECIO */}
                        <div className={`flex flex-col items-center mt-12 md:mt-8 mb-8 transition-all duration-1000 delay-300 transform-gpu ${isVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-12'}`}>

                            <div className="flex flex-col sm:flex-row gap-5 w-full sm:w-auto justify-center mb-8">
                                <button
                                    onClick={onRegister}
                                    className="group relative inline-flex items-center justify-center gap-3 px-10 py-4 bg-accent hover:bg-accent/90 text-accent-contrast rounded-[24px] font-bold text-lg transition-all transform hover:-translate-y-1 active:scale-95 shadow-xl shadow-accent/25 ring-1 ring-white/20 overflow-hidden z-20 transform-gpu"
                                >
                                    <span className="absolute inset-0 w-full h-full bg-gradient-to-r from-transparent via-white/20 to-transparent -translate-x-full group-hover:animate-[shimmer_1.5s_infinite]"></span>
                                    Empezar Gratis
                                    <ArrowRight size={22} strokeWidth={2.5} className="group-hover:translate-x-1 transition-transform" />
                                </button>
                                <button
                                    onClick={onLogin}
                                    className="inline-flex items-center justify-center gap-4 px-10 py-4 bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-text-primary rounded-[24px] font-bold text-lg transition-all ring-1 ring-black/5 dark:ring-white/10 hover:ring-accent/30 hover:-translate-y-1 z-20 transform-gpu active:scale-95"
                                >
                                    Ya tengo cuenta
                                </button>
                            </div>

                            {/* GOOGLE PLAY BADGE PROMO */}
                            <div className="relative group inline-block z-20 mt-2 transform-gpu">
                                <div className="absolute -inset-1 bg-gradient-to-r from-blue-500 via-green-500 to-yellow-500 rounded-[28px] blur-lg opacity-40 group-hover:opacity-80 transition duration-500 animate-gradient-x transform-gpu"></div>
                                <a
                                    href="https://play.google.com/store/apps/details?id=com.profitnessglass.app&hl=es_419"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="relative flex items-center justify-center gap-5 px-8 py-3.5 bg-black/90 backdrop-blur-md border border-white/10 text-white rounded-[24px] font-bold transition-all transform-gpu hover:scale-105 active:scale-95 shadow-2xl"
                                    style={{ WebkitTransform: 'translateZ(0)' }}
                                >
                                    <FaGooglePlay style={{ fill: 'url(#play-grad-vibrant)' }} className="text-3xl drop-shadow-[0_0_10px_rgba(255,255,255,0.3)]" />
                                    <div className="flex flex-col text-left leading-none">
                                        <span className="text-[10px] text-gray-400 font-bold tracking-widest mb-1">CONSIGUELA EN</span>
                                        <span className="text-xl font-black tracking-tight text-white">Google Play</span>
                                    </div>

                                    <span
                                        className="absolute -top-3 -right-3 flex items-center gap-1.5 px-3 py-1 rounded-full z-30 shadow-xl overflow-hidden transform-gpu"
                                        style={{
                                            background: 'rgba(255, 255, 255, 0.1)',
                                            backdropFilter: 'blur(12px)',
                                            WebkitBackdropFilter: 'blur(12px)',
                                            border: '1px solid rgba(255, 255, 255, 0.3)'
                                        }}
                                    >
                                        <span className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse shadow-[0_0_8px_var(--accent)]"></span>
                                        <span className="text-[9px] font-black tracking-widest uppercase text-white drop-shadow-md">NUEVA</span>
                                    </span>
                                </a>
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

                        {/* --- MOCKUPS GALLERY --- */}
                        {isVisible && <MockupGallery />}

                        {/* --- EJEMPLO INTERACTIVO DE LIQUID GLASS --- */}
                        {isVisible && (
                            <React.Suspense fallback={null}>
                                <LandingGlassShowcase />
                            </React.Suspense>
                        )}

                        {/* --- SECCIÓN 1: BENTO GRID --- */}
                        <div className="w-full mt-16 relative z-10">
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

                                <BentoCard className="md:col-span-2" delay={100} bgIcon={Dumbbell} bgIconColor="text-blue-500">
                                    <div className="w-14 h-14 bg-blue-500/10 text-blue-500 rounded-[20px] ring-1 ring-blue-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-blue-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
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

                                <BentoCard delay={200} bgIcon={Bot} bgIconColor="text-purple-500">
                                    <div className="w-14 h-14 bg-purple-500/10 text-purple-500 rounded-[20px] ring-1 ring-purple-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-purple-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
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

                                <BentoCard delay={300} bgIcon={Apple} bgIconColor="text-green-500">
                                    <div className="w-14 h-14 bg-green-500/10 text-green-500 rounded-[20px] ring-1 ring-green-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-green-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <FaUtensils className="text-2xl" />
                                    </div>
                                    <h3 className="text-2xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-green-400 transition-colors relative z-10">Nutrición & Macros</h3>
                                    <p className="text-text-secondary font-medium mb-4 leading-relaxed relative z-10">
                                        Base de datos verificada. Escanea códigos de barras y controla tus calorías diarias sin estrés.
                                    </p>
                                </BentoCard>

                                <BentoCard delay={400} bgIcon={LineChart} bgIconColor="text-yellow-500">
                                    <div className="w-14 h-14 bg-yellow-500/10 text-yellow-500 rounded-[20px] ring-1 ring-yellow-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-yellow-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
                                        <LineChart size={28} strokeWidth={2} />
                                    </div>
                                    <h3 className="text-2xl font-extrabold tracking-tight text-text-primary mb-4 group-hover:text-yellow-500 transition-colors relative z-10">Análisis Visual</h3>
                                    <p className="text-text-secondary font-medium mb-4 leading-relaxed relative z-10">
                                        Gráficos interactivos de tu peso, volumen de carga y medidas para ver tu evolución real.
                                    </p>
                                </BentoCard>

                                <BentoCard delay={500} bgIcon={Globe} bgIconColor="text-orange-500">
                                    <div className="w-14 h-14 bg-orange-500/10 text-orange-500 rounded-[20px] ring-1 ring-orange-500/30 flex items-center justify-center mb-8 group-hover:scale-110 group-hover:bg-orange-500 group-hover:text-white transition-all duration-300 shadow-sm relative z-10">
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

                        {/* --- HIGHLIGHT ENTRENADOR PERSONAL --- */}
                        <div className="w-full mt-32 relative z-10">
                            <ScrollRevealCard>
                                <div className="relative group w-full">
                                    {/* Resplandor Ambiental (Sustituye al box-shadow para asegurar bordes suaves en Safari) */}
                                    <div className="absolute -inset-1 rounded-[32px] bg-accent/30 blur-[40px] opacity-40 group-hover:opacity-70 group-hover:bg-accent/40 group-hover:scale-[1.02] transition-all duration-700 pointer-events-none -z-10"></div>
                                    
                                    <div className="w-full rounded-[32px] border-none ring-1 ring-black/5 dark:ring-white/10 relative hover:ring-accent/50 transition-all duration-700 text-left isolate">
                                        
                                        {/* Capa de cristal y recorte */}
                                        <div className="landing-liquid-glass absolute inset-0 rounded-[32px] bg-black/5 dark:bg-white/5 backdrop-blur-xl overflow-hidden pointer-events-none -z-10">
                                            <div className="absolute inset-0 bg-gradient-to-br from-accent/10 via-transparent to-purple-500/10 opacity-50 group-hover:opacity-100 transition-opacity duration-700"></div>
                                            <div className="absolute -top-24 -right-24 opacity-[0.04] group-hover:opacity-[0.08] group-hover:scale-110 group-hover:rotate-12 transition-all duration-700 text-accent">
                                                <ShieldCheck size={400} />
                                            </div>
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
                                </div>
                                </div>
                            </ScrollRevealCard>
                        </div>

                        {/* --- ENTRENADOR SECTION --- */}
                    <div className="relative z-20 px-4 sm:px-6 mb-32 mt-12 max-w-6xl mx-auto w-full">
                        <ScrollRevealCard>
                            <div className="flex flex-col md:flex-row items-center gap-10 bg-black/5 dark:bg-white/5 p-8 md:p-12 rounded-[40px] ring-1 ring-black/5 dark:ring-white/10 shadow-xl overflow-hidden relative">
                                <div className="absolute top-0 right-0 w-64 h-64 bg-accent/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                                
                                <div className="shrink-0 relative group">
                                    <div className="w-48 h-48 md:w-64 md:h-64 rounded-full overflow-hidden ring-4 ring-accent/20 bg-accent/5 shadow-2xl relative z-10 transition-transform duration-700 group-hover:scale-[1.03]">
                                                    <img src="/trainer-profile.jpg" alt="Entrenador" loading="lazy" decoding="async" className="w-full h-full object-cover rounded-full" />
                                    </div>
                                    <div className="absolute -bottom-4 left-1/2 -translate-x-1/2 bg-accent text-accent-contrast px-6 py-2 rounded-full font-black text-sm tracking-widest uppercase shadow-lg whitespace-nowrap z-20 flex items-center gap-2">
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
                            </div>
                        </ScrollRevealCard>
                    </div>

                        {/* --- SECCIÓN 2: CARACTERÍSTICAS TÉCNICAS --- */}
                        <div className="w-full mt-32 relative z-10">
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
                                />
                                <FeatureCard
                                    icon={Shield}
                                    title="Privacidad Total"
                                    desc="Tus fotos y datos son privados. Tú tienes el control total de lo que compartes."
                                    delay={200}
                                />
                                <FeatureCard
                                    icon={Trophy}
                                    title="Gamificación"
                                    desc="Gana XP, sube de nivel y desbloquea medallas por tu constancia en el gym."
                                    delay={300}
                                />
                                <FeatureCard
                                    icon={Zap}
                                    title="Rápido y Fluido"
                                    desc="Interfaz Glassmorphism ultra optimizada para ser rápida en cualquier dispositivo."
                                    delay={400}
                                />
                            </div>
                        </div>

                        {/* --- SECCIÓN: HERRAMIENTAS GRATUITAS DE GIMNASIO (SEO HUB) --- */}
                        <div className="w-full mt-32 relative z-10 text-left">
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
                                <ScrollRevealCard delay={50} className="h-full">
                                    <a
                                        href="/rutinas"
                                        className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:ring-amber-500/60 backdrop-blur-xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-amber-500/15 group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="w-14 h-14 rounded-[20px] bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-amber-500 group-hover:text-slate-950 transition-all duration-300">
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
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={100} className="h-full">
                                    <a
                                        href="/ejercicios"
                                        className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:ring-blue-500/60 backdrop-blur-xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-blue-500/15 group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="w-14 h-14 rounded-[20px] bg-blue-500/15 text-blue-400 ring-1 ring-blue-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-blue-500 group-hover:text-white transition-all duration-300">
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
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={150} className="h-full">
                                    <a
                                        href="/calculadora-1rm"
                                        className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:ring-accent/60 backdrop-blur-xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-accent/15 group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="w-14 h-14 rounded-[20px] bg-accent/15 text-accent ring-1 ring-accent/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-accent group-hover:text-accent-contrast transition-all duration-300">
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
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={200} className="h-full">
                                    <a
                                        href="/calculadora-calorias-macros"
                                        className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:ring-emerald-500/60 backdrop-blur-xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-emerald-500/15 group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="w-14 h-14 rounded-[20px] bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-emerald-500 group-hover:text-slate-950 transition-all duration-300">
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
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={250} className="h-full">
                                    <a
                                        href="/noticias"
                                        className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:ring-purple-500/60 backdrop-blur-xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-purple-500/15 group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="w-14 h-14 rounded-[20px] bg-purple-500/15 text-purple-400 ring-1 ring-purple-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-purple-500 group-hover:text-white transition-all duration-300">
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
                                </ScrollRevealCard>

                                <ScrollRevealCard delay={300} className="h-full">
                                    <a
                                        href="/faq"
                                        className="landing-liquid-glass h-full p-8 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 hover:ring-cyan-500/60 backdrop-blur-xl flex flex-col justify-between transition-all duration-500 hover:-translate-y-2 hover:shadow-2xl hover:shadow-cyan-500/15 group relative overflow-hidden"
                                    >
                                        <div>
                                            <div className="w-14 h-14 rounded-[20px] bg-cyan-500/15 text-cyan-400 ring-1 ring-cyan-500/30 flex items-center justify-center mb-6 group-hover:scale-110 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-all duration-300">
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
                                </ScrollRevealCard>
                            </div>
                        </div>

                        {/* --- SECCIÓN: COMPARATIVA FRENTE A OTRAS APPS DE GIMNASIO (SEO) --- */}
                        <div className="w-full mt-32 max-w-5xl mx-auto px-4 text-left relative z-10">
                            <ScrollRevealCard>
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

                                <div className="landing-liquid-glass rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 overflow-hidden">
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

                        {/* --- SECCIÓN: PREGUNTAS FRECUENTES DE GIMNASIO (SEO FAQ) --- */}
                        <div className="w-full mt-32 max-w-5xl mx-auto px-4 text-left relative z-10">
                            <ScrollRevealCard>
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
                                    <div className="landing-liquid-glass p-6 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cuál es la mejor app gratis para apuntar pesos y rutinas en el gimnasio?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            <strong>Pro Fitness Glass</strong> permite crear rutinas personalizadas (Push Pull Legs, Torso Pierna, Full Body), registrar series, repeticiones, pesos y RPE sin límite, calcular tu 1RM automáticamente y visualizar tu mapa térmico de fatiga muscular de forma 100% gratuita en Web, Android e iOS.
                                        </p>
                                    </div>

                                    <div className="landing-liquid-glass p-6 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cómo aplicar la sobrecarga progresiva para ganar masa muscular?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            La sobrecarga progresiva consiste en aumentar gradualmente la tensión mecánica en tus ejercicios de gimnasio: subiendo de 1,25 a 2,5 kg en la barra, logrando 1 o 2 repeticiones extra con el mismo peso o mejorando tu control técnico. La app compara cada serie con tu sesión anterior en tiempo real.
                                        </p>
                                    </div>

                                    <div className="landing-liquid-glass p-6 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
                                        <h3 className="text-lg font-black text-text-primary mb-2">
                                            ¿Cómo saber cuántas calorías y proteínas tomar para hipertrofia o definición?
                                        </h3>
                                        <p className="text-sm font-medium text-text-secondary leading-relaxed">
                                            Puedes usar nuestra <a href="/calculadora-calorias-macros" className="text-accent underline font-bold">Calculadora de Calorías y Macros</a> gratuita basada en la ecuación de Mifflin-St Jeor. Para ganar músculo o perder grasa preservando tu fuerza, se recomiendan entre 1,8 y 2,2 g de proteína por kilo de peso corporal al día.
                                        </p>
                                    </div>

                                    <div className="landing-liquid-glass p-6 sm:p-7 rounded-[28px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10">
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

                        {/* --- SECCIÓN: TRANSPARENCIA Y USO DE DATOS --- */}
                        <div className="w-full mt-32 max-w-5xl mx-auto px-4 text-left relative z-10">
                            <ScrollRevealCard>
                                <div className="landing-liquid-glass p-8 md:p-12 rounded-[32px] bg-black/5 dark:bg-white/5 ring-1 ring-black/5 dark:ring-white/10 backdrop-blur-xl relative overflow-hidden transform-gpu">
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

                        {/* --- CTA FINAL --- */}
                        <div className="mt-32 w-full max-w-4xl relative z-20">
                            <ScrollRevealCard delay={200}>
                                <div className="p-1 rounded-[40px] bg-gradient-to-r from-accent/50 via-purple-500/30 to-accent/50 animate-gradient-x shadow-2xl shadow-accent/20 transform-gpu">
                                    <div className="bg-bg-primary rounded-[36px] p-12 md:p-20 text-center relative overflow-hidden group">
                                        <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-accent/10 via-transparent to-transparent opacity-50 group-hover:opacity-80 transition-opacity duration-700"></div>
                                        <div className="relative z-10">
                                            <h2 className="text-4xl md:text-6xl font-black mb-8 tracking-tight">¿Listo para el cambio?</h2>
                                            <p className="text-text-secondary font-medium text-xl mb-12 max-w-2xl mx-auto leading-relaxed">
                                                Únete hoy mismo a Pro Fitness Glass. Sin trucos, sin pagos ocultos, solo herramientas profesionales para tu mejor versión.
                                            </p>

                                            <div className="flex flex-col sm:flex-row gap-5 justify-center items-center">
                                                <button
                                                    onClick={onRegister}
                                                    className="w-full sm:w-auto px-12 py-4 bg-accent text-accent-contrast rounded-[24px] font-black text-xl shadow-xl shadow-accent/30 hover:scale-[1.02] active:scale-95 transition-all duration-300 transform-gpu"
                                                >
                                                    Comenzar Gratis
                                                </button>
                                                <a
                                                    href="https://play.google.com/store/apps/details?id=com.profitnessglass.app&hl=es_419"
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="w-full sm:w-auto relative flex items-center justify-center gap-4 px-8 py-3 bg-black border border-white/10 text-white rounded-[24px] transition-all transform-gpu hover:scale-[1.02] active:scale-95 shadow-xl hover:shadow-blue-500/20 group"
                                                    style={{ WebkitTransform: 'translateZ(0)' }}
                                                >
                                                    <FaGooglePlay style={{ fill: 'url(#play-grad-vibrant)' }} className="text-2xl group-hover:animate-pulse" />
                                                    <div className="flex flex-col text-left leading-none">
                                                        <span className="text-[9px] text-gray-400 font-bold tracking-widest uppercase mb-0.5">Disponible en</span>
                                                        <span className="text-lg font-black tracking-tight text-white">Google Play</span>
                                                    </div>

                                                    <span
                                                        className="absolute -top-3 -right-3 flex items-center gap-1.5 px-3 py-1 rounded-full z-30 shadow-xl overflow-hidden transform-gpu"
                                                        style={{
                                                            background: 'rgba(255, 255, 255, 0.1)',
                                                            backdropFilter: 'blur(12px)',
                                                            WebkitBackdropFilter: 'blur(12px)',
                                                            border: '1px solid rgba(255, 255, 255, 0.3)'
                                                        }}
                                                    >
                                                        <span className="w-1.5 h-1.5 bg-accent rounded-full animate-pulse shadow-[0_0_8px_var(--accent)]"></span>
                                                        <span className="text-[9px] font-black tracking-widest uppercase text-white drop-shadow-md">NUEVA</span>
                                                    </span>
                                                </a>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </ScrollRevealCard>
                        </div>

                    </main>

                    

                    {/* --- FOOTER UNIFICADO (PublicPageFooter) --- */}
                    <PublicPageFooter className="relative z-20" />

                </div>
            </div>
        </div>
    );
};

export default LandingPage;




