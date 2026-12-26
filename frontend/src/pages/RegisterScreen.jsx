/* frontend/src/pages/RegisterScreen.jsx */
import React, { useState, useEffect } from 'react';
import { Sparkles, ArrowRight, Info, CheckCircle2, Eye, EyeOff, User, Mail, Lock, ShieldCheck } from 'lucide-react';
import { LiquidGlassCloseButton } from '../components/LiquidGlassBackButton';
import { FcGoogle } from 'react-icons/fc';
import { FaDiscord, FaGithub } from 'react-icons/fa';
import { FaXTwitter } from 'react-icons/fa6';
import { Button, Checkbox, Input, Progress } from 'glisse';
import GlassCard from '../components/GlassCard';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import AuthSplitLayout from '../components/AuthSplitLayout';
import AuthWaveHero from '../components/AuthWaveHero';
import Spinner from '../components/Spinner';
import { useToast } from '../hooks/useToast';
import { registerUser, signInWithGoogle, initGoogleAuth } from '../services/authService';
import useAppStore from '../store/useAppStore';
import EmailVerification from '../components/EmailVerification';
import TurnstileWidget, { isTurnstileEnabled } from '../components/TurnstileWidget';
import GoogleTermsModal from '../components/GoogleTermsModal';
import PrivacyPolicy from './PrivacyPolicy';
import EmotionalOnboarding from './EmotionalOnboarding';
import { useGoogleLogin } from '@react-oauth/google';
import SEOHead from '../components/SEOHead';
import { Capacitor } from '@capacitor/core';
import { useLocation, Link } from 'react-router-dom';
import { preloadViewChunk } from '../App';
import { EMAIL_CONSENT_VERSION, EMAIL_CONSENT_TEXT } from '../config/emailConsent';

const RegisterScreen = ({ showLogin }) => {
    const handleGoogleLogin = useAppStore(state => state.handleGoogleLogin);
    const handleDiscordLogin = useAppStore(state => state.handleDiscordLogin);
    const handleFacebookLogin = useAppStore(state => state.handleFacebookLogin);
    const handleXLogin = useAppStore(state => state.handleXLogin);
    const handleGithubLogin = useAppStore(state => state.handleGithubLogin);
    const handleSpotifyLogin = useAppStore(state => state.handleSpotifyLogin);
    const fetchInitialData = useAppStore(state => state.fetchInitialData);

    const location = useLocation();

    const [showQuiz, setShowQuiz] = useState(false);
    const [quizData, setQuizData] = useState(location.state?.prefilledData || null);

    const [username, setUsername] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [showVerification, setShowVerification] = useState(false);
    const [registeredEmail, setRegisteredEmail] = useState('');
    const [referralCode, setReferralCode] = useState(''); 

    const [showInfoModal, setShowInfoModal] = useState(false);
    const { addToast } = useToast();

    const [showGoogleModal, setShowGoogleModal] = useState(false);
    const [showPolicy, setShowPolicy] = useState(false);
    const [hasConsented, setHasConsented] = useState(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [marketingEmailConsent, setMarketingEmailConsent] = useState(false);
    const [coachingEmailConsent, setCoachingEmailConsent] = useState(false);
    const [website, setWebsite] = useState('');
    const [authTab, setAuthTab] = useState('register');
    const turnstileEnabled = isTurnstileEnabled();
    const [turnstileToken, setTurnstileToken] = useState('');
    const [turnstileResetKey, setTurnstileResetKey] = useState(0);

    useEffect(() => {
        initGoogleAuth();
        import('./LoginScreen').catch(() => {});
    }, []);

    const handleAuthTabChange = (nextTab) => {
        setAuthTab(nextTab);
        if (nextTab === 'login') {
            window.setTimeout(() => showLogin(), 165);
        }
    };

    // 🔴 AHORA ESCUCHA TANTO EL EVENTO DE STORAGE COMO EL EVENTO CUSTOM DEL MODAL
    useEffect(() => {
        const checkConsent = () => {
            const consent = localStorage.getItem('cookie_consent');
            setHasConsented(consent === 'accepted');
        };
        checkConsent();
        
        window.addEventListener('storage', checkConsent);
        window.addEventListener('cookie_consent_updated', checkConsent);
        
        return () => {
            window.removeEventListener('storage', checkConsent);
            window.removeEventListener('cookie_consent_updated', checkConsent);
        };
    }, []);

    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const ref = searchParams.get('ref');
        if (ref) {
            setReferralCode(ref);
            localStorage.setItem('pending_ref', ref);
        } else {
            const savedRef = localStorage.getItem('pending_ref');
            if (savedRef) {
                setReferralCode(savedRef);
            }
        }

        // Captura de redirección contextual para embudo de conversión (Noticias/Blog -> App)
        const redirectParam = searchParams.get('redirect');
        const fromParam = searchParams.get('from');
        if (redirectParam) {
            localStorage.setItem('lastView', redirectParam);
        } else if (fromParam) {
            const fromMap = {
                creatina: 'dashboard',
                rutina: 'routines',
                nutricion: 'nutrition',
                salud: 'progress'
            };
            if (fromMap[fromParam]) {
                localStorage.setItem('lastView', fromMap[fromParam]);
            }
        }
    }, [location.search]);

    useEffect(() => {
        const hash = window.location.hash;
        if (hash && hash.includes('access_token')) {
            const params = new URLSearchParams(hash.substring(1));
            const token = params.get('access_token');
            const state = params.get('state');

            if (token) {
                if (state === 'facebook') {
                    processFacebookToken(token);
                } else {
                    processDiscordToken(token);
                }
                window.history.replaceState(null, null, window.location.pathname + window.location.search);
            }
        }

        const search = window.location.search;
        if (search && search.includes('code=')) {
            const params = new URLSearchParams(search);
            const code = params.get('code');
            const state = params.get('state');

            if (code) {
                if (state === 'x') {
                    processXToken(code);
                    window.history.replaceState(null, null, window.location.pathname);
                }
                else if (state === 'github') {
                    processGithubCode(code);
                    window.history.replaceState(null, null, window.location.pathname);
                }
                else if (state === 'spotify') {
                    processSpotifyCode(code);
                    window.history.replaceState(null, null, window.location.pathname);
                }
            }
        }
    }, []);

    const handleQuizFinish = (data) => {
        setQuizData(data);
        setShowQuiz(false);
    };

    const generateCodeVerifier = () => {
        const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
        let verifier = '';
        const randomValues = new Uint8Array(64);
        window.crypto.getRandomValues(randomValues);
        for (let i = 0; i < randomValues.length; i++) {
            verifier += charset[randomValues[i] % charset.length];
        }
        return verifier;
    };

    const generateCodeChallenge = async (verifier) => {
        const encoder = new TextEncoder();
        const data = encoder.encode(verifier);
        const digest = await window.crypto.subtle.digest('SHA-256', data);
        let binary = '';
        const bytes = new Uint8Array(digest);
        for (let i = 0; i < bytes.byteLength; i++) {
            binary += String.fromCharCode(bytes[i]);
        }
        return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };

    const handleXClick = async () => {
        const X_CLIENT_ID = import.meta.env.VITE_X_CLIENT_ID || 'TU_X_CLIENT_ID';
        const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);

        const verifier = generateCodeVerifier();
        sessionStorage.setItem('x_code_verifier', verifier);

        const challenge = await generateCodeChallenge(verifier);

        const xAuthUrl = `https://x.com/i/oauth2/authorize?response_type=code&client_id=${X_CLIENT_ID}&redirect_uri=${redirectUri}&scope=tweet.read%20users.read&state=x&code_challenge=${challenge}&code_challenge_method=S256`;
        window.location.href = xAuthUrl;
    };

    const processXToken = async (code) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            const redirectUri = window.location.origin + window.location.pathname;
            const codeVerifier = sessionStorage.getItem('x_code_verifier');

            if (!codeVerifier) {
                throw new Error("No se encontró el verificador de seguridad.");
            }

            if (handleXLogin) {
                const currentRef = referralCode || localStorage.getItem('pending_ref');
                await handleXLogin({ code, redirectUri, codeVerifier, referralCode: currentRef });
                sessionStorage.removeItem('x_code_verifier');
                localStorage.removeItem('pending_ref'); 
            } else {
                throw new Error("Error de configuración interna.");
            }
        } catch (err) {
            const msg = err.message || 'Error con X.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const handleGithubClick = () => {
        const GITHUB_CLIENT_ID = import.meta.env.VITE_GITHUB_CLIENT_ID || 'TU_GITHUB_CLIENT_ID';
        const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
        const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${GITHUB_CLIENT_ID}&redirect_uri=${redirectUri}&scope=user:email&state=github`;
        window.location.href = githubAuthUrl;
    };

    const processGithubCode = async (code) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            if (handleGithubLogin) {
                const currentRef = referralCode || localStorage.getItem('pending_ref');
                await handleGithubLogin({ code, referralCode: currentRef });
                localStorage.removeItem('pending_ref'); 
            } else {
                throw new Error("Error de configuración interna.");
            }
        } catch (err) {
            const msg = err.message || 'Error con GitHub.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const handleSpotifyClick = () => {
        const SPOTIFY_CLIENT_ID = import.meta.env.VITE_SPOTIFY_CLIENT_ID || 'TU_SPOTIFY_CLIENT_ID';
        const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
        const spotifyAuthUrl = `https://accounts.spotify.com/authorize?response_type=code&client_id=${SPOTIFY_CLIENT_ID}&redirect_uri=${redirectUri}&scope=user-read-email%20user-read-private&state=spotify`;
        window.location.href = spotifyAuthUrl;
    };

    const processSpotifyCode = async (code) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            const redirectUri = window.location.origin + window.location.pathname;

            if (handleSpotifyLogin) {
                const currentRef = referralCode || localStorage.getItem('pending_ref');
                await handleSpotifyLogin({ code, redirectUri, referralCode: currentRef });
                localStorage.removeItem('pending_ref'); 
            } else {
                throw new Error("Error de configuración interna.");
            }
        } catch (err) {
            const msg = err.message || 'Error con Spotify.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const processFacebookToken = async (token) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            if (handleFacebookLogin) {
                const currentRef = referralCode || localStorage.getItem('pending_ref');
                await handleFacebookLogin({ token, referralCode: currentRef });
                localStorage.removeItem('pending_ref'); 
            } else {
                throw new Error("Error de configuración interna.");
            }
        } catch (err) {
            const msg = err.message || 'Error con Facebook.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const handleFacebookClick = () => {
        const FACEBOOK_CLIENT_ID = import.meta.env.VITE_FACEBOOK_CLIENT_ID || 'TU_FACEBOOK_CLIENT_ID';
        const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
        const facebookAuthUrl = `https://www.facebook.com/v18.0/dialog/oauth?client_id=${FACEBOOK_CLIENT_ID}&redirect_uri=${redirectUri}&response_type=token&scope=email,public_profile&state=facebook`;
        window.location.href = facebookAuthUrl;
    };

    const processDiscordToken = async (token) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            if (handleDiscordLogin) {
                const currentRef = referralCode || localStorage.getItem('pending_ref');
                await handleDiscordLogin({ token, referralCode: currentRef });
                localStorage.removeItem('pending_ref'); 
            } else {
                throw new Error("Error de configuración interna.");
            }
        } catch (err) {
            const msg = err.message || 'Error con Discord.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const handleDiscordClick = () => {
        const DISCORD_CLIENT_ID = import.meta.env.VITE_DISCORD_CLIENT_ID || 'TU_DISCORD_CLIENT_ID';
        const redirectUri = encodeURIComponent(window.location.origin + window.location.pathname);
        const discordAuthUrl = `https://discord.com/api/oauth2/authorize?client_id=${DISCORD_CLIENT_ID}&redirect_uri=${redirectUri}&response_type=token&scope=identify%20email&state=discord`;
        window.location.href = discordAuthUrl;
    };

    const processGoogleToken = async (token) => {
        setShowGoogleModal(false);
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            if (handleGoogleLogin) {
                const currentRef = referralCode || localStorage.getItem('pending_ref');
                await handleGoogleLogin({ token, referralCode: currentRef });
                localStorage.removeItem('pending_ref'); 
            } else {
                throw new Error("Error de configuración interna.");
            }
        } catch (err) {
            const msg = err.message || 'Error con Google.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const loginWithGoogle = useGoogleLogin({
        onSuccess: (tokenResponse) => processGoogleToken(tokenResponse.access_token),
        onError: () => addToast('No se pudo conectar con Google.', 'error'),
    });

    const handleGoogleClick = async () => {
        if (Capacitor.isNativePlatform()) {
            try {
                const user = await signInWithGoogle();
                const token = user.authentication?.idToken;

                if (token) {
                    await processGoogleToken(token);
                } else {
                    addToast('No se recibió el token de identificación.', 'error');
                }
            } catch (error) {
                if (error?.message && !error.message.includes('Canceled')) {
                    addToast('Error al registrarse con Google', 'error');
                }
            }
        } else {
            if (hasConsented) {
                loginWithGoogle();
            } else {
                setShowGoogleModal(true);
            }
        }
    };

    const reqs = [
        { id: 'length', label: 'Al menos 12 caracteres', valid: password.length >= 12 },
        { id: 'upper', label: 'Una mayúscula', valid: /[A-Z]/.test(password) },
        { id: 'lower', label: 'Una minúscula', valid: /[a-z]/.test(password) },
        { id: 'special', label: 'Un carácter especial (!@#$...)', valid: /[!@#$%^&*(),.?":{}|<>\-_+=\x5B\x5D\x2F\x5C'`]/.test(password) },
        { id: 'digits', label: 'No más de 3 números seguidos', valid: !/\d{4,}/.test(password) && password.length > 0 }
    ];
    const isValidPassword = reqs.every(r => r.valid);

    const validateForm = () => {
        const newErrors = {};
        if (!username.trim()) {
            newErrors.username = 'Requerido.';
        } else if (username.length < 3 || username.length > 30) {
            newErrors.username = 'Debe tener entre 3 y 30 chars.';
        } else if (!/^[a-zA-Z0-9_.-]+$/.test(username)) {
            newErrors.username = 'Sin espacios ni caracteres raros.';
        }

        if (!email.trim()) {
            newErrors.email = 'Requerido.';
        } else if (!/\S+@\S+\.\S+/.test(email)) {
            newErrors.email = 'Email inválido.';
        }
        
        if (!password) {
            newErrors.password = 'Requerida.';
        } else if (!isValidPassword) {
            newErrors.password = 'La contraseña no cumple los requisitos.';
        }
        
        if (password !== confirmPassword) {
            newErrors.confirmPassword = 'Las contraseñas no coinciden.';
        }

        if (!acceptedTerms) {
            newErrors.acceptedTerms = 'Debes aceptar los Términos del Servicio y la Política de Privacidad para continuar.';
        }
        return newErrors;
    };

    const handleRegister = async (e) => {
        e.preventDefault();
        const formErrors = validateForm();
        if (Object.keys(formErrors).length > 0) {
            setErrors(formErrors);
            return;
        }

        setErrors({});
        setIsLoading(true);

        try {
            const currentRef = referralCode || localStorage.getItem('pending_ref');
            
            const response = await registerUser({
                username,
                email,
                password,
                social_privacy: 'private',
                consentAccepted: true,
                consentTimestamp: new Date().toISOString(),
                marketingEmailConsent,
                coachingEmailConsent,
                emailConsentVersion: EMAIL_CONSENT_VERSION,
                referralCode: currentRef,
                website,
                ...(turnstileToken ? { 'cf-turnstile-response': turnstileToken } : {}),
            });

            addToast(response.message, 'success');
            setRegisteredEmail(email);

            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');
            localStorage.removeItem('pending_ref'); 

            if (quizData) {
                localStorage.setItem('temp_onboarding_data', JSON.stringify(quizData));
            } else {
                localStorage.removeItem('temp_onboarding_data');
            }

            setShowVerification(true);
        } catch (err) {
            const errorMessage = err.message || 'Error en el registro.';
            if (err.errors && Array.isArray(err.errors)) {
                const apiErrors = {};
                err.errors.forEach(error => {
                    if (error.param) {
                        apiErrors[error.param] = error.msg;
                    }
                });
                setErrors(apiErrors);
            } else if (errorMessage.toLowerCase().includes('nombre de usuario')) {
                setErrors({ username: errorMessage });
            } else if (errorMessage.toLowerCase().includes('email')) {
                setErrors({ email: errorMessage });
            } else {
                setErrors({ api: errorMessage });
            }
            addToast(errorMessage, 'error');
            setTurnstileToken('');
            setTurnstileResetKey((k) => k + 1);
            setPassword('');
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerificationSuccess = async () => {
        try {
            await fetchInitialData();
        } catch (error) {
            console.error('Error fetching initial data:', error);
        }
    };

    const handleBackToRegister = () => {
        setShowVerification(false);
        setRegisteredEmail('');
    };

    if (showQuiz) {
        return <EmotionalOnboarding onFinish={handleQuizFinish} onBack={() => setShowQuiz(false)} />;
    }

    if (showVerification) {
        return (
            <>
                <SEOHead title="Verificar Email - Pro Fitness Glass" route="register/verify" noIndex={true} />
                <EmailVerification email={registeredEmail} onBack={handleBackToRegister} onSuccess={handleVerificationSuccess} />
            </>
        );
    }

    if (showPolicy) {
        return <PrivacyPolicy onBack={() => setShowPolicy(false)} />;
    }

    const validReqsCount = reqs.filter((r) => r.valid).length;

    return (
        <>
            <SEOHead title="Crear Cuenta Gratis | Pro Fitness Glass" description="Regístrate gratis en Pro Fitness Glass y empieza a crear rutinas de entrenamiento, registrar series, calcular tu 1RM y controlar tus calorías y macros." route="register" />

            <AuthSplitLayout
                mode="register"
                isRegister
                mobileHero={
                    <AuthWaveHero
                        variant="register"
                        title="Crea tu cuenta"
                        subtitle="Empieza tu transformación hoy mismo."
                        onBack={() => handleAuthTabChange('login')}
                    />
                }
            >
                <div className="pfg-motion-rise hidden lg:block" style={{ '--pfg-delay': '30ms' }}>
                    <img src="/logo.webp" alt="Pro Fitness Glass Logo" className="w-16 h-16 sm:w-20 sm:h-20 lg:w-16 lg:h-16 mx-auto mb-2 sm:mb-3 lg:mb-2 object-contain drop-shadow-md transition-transform duration-500 hover:scale-105" />
                </div>

                <div className="pfg-motion-rise text-center mb-4 hidden lg:block" style={{ '--pfg-delay': '90ms' }}>
                    <h1 className="text-2xl sm:text-3xl font-black text-text-primary mb-1 tracking-tight">Crea tu cuenta</h1>
                    <p className="text-text-secondary text-xs sm:text-sm font-medium">Empieza tu transformación hoy mismo.</p>
                </div>

                {/* Deslizante Glisse 120 FPS entre Login y Registro */}
                <div className="pfg-motion-rise mb-4 w-full" style={{ '--pfg-delay': '100ms' }}>
                    <GlassSegmentedTabs
                        id="auth-mode-switcher"
                        fullWidth
                        size="md"
                        ariaLabel="Cambiar entre iniciar sesión y crear cuenta"
                        value={authTab}
                        onChange={handleAuthTabChange}
                        items={[
                            { value: 'login', label: 'Iniciar Sesión' },
                            { value: 'register', label: 'Crear Cuenta' },
                        ]}
                    />
                </div>

                <GlassCard data-glisse-refraction="off" className="pfg-motion-rise auth-wave-sheet app-lg-auth-card p-5 sm:p-8 lg:p-6 relative rounded-[28px] lg:rounded-[32px] transition-colors duration-300 w-full" style={{ '--pfg-delay': '140ms' }}>
                    <form onSubmit={handleRegister} className="flex flex-col gap-3.5 sm:gap-4 relative z-10" noValidate>
                        <div
                            aria-hidden="true"
                            style={{
                                position: 'absolute',
                                left: '-9999px',
                                width: '1px',
                                height: '1px',
                                overflow: 'hidden',
                                opacity: 0,
                                pointerEvents: 'none',
                            }}
                        >
                            <label htmlFor="register-website">No rellenar este campo</label>
                            <input
                                id="register-website"
                                name="website"
                                type="text"
                                tabIndex={-1}
                                autoComplete="off"
                                value={website}
                                onChange={(e) => setWebsite(e.target.value)}
                            />
                        </div>
                        {errors.api && <p className="text-center text-red text-xs font-medium">{errors.api}</p>}

                        <div className="text-left">
                            <label htmlFor="register-username" className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5 px-1">
                                Nombre de usuario
                            </label>
                            <Input
                                id="register-username"
                                name="username"
                                type="text"
                                autoComplete="username"
                                spellCheck={false}
                                enterKeyHint="next"
                                placeholder="ej. alex_fit"
                                icon={<User size={16} />}
                                clearable
                                maxLength={30}
                                size="lg"
                                className={`app-lg-auth-input ${errors.username ? 'app-lg-auth-input--error' : ''}`}
                                value={username}
                                onValueChange={(val) => {
                                    setUsername(val);
                                    if (errors.username) setErrors((prev) => ({ ...prev, username: '' }));
                                }}
                            />
                            {errors.username && <p className="form-error-text text-left text-[10px] sm:text-xs mt-1 font-medium px-2">{errors.username}</p>}
                        </div>

                        <div className="text-left">
                            <label htmlFor="register-email" className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5 px-1">
                                Email
                            </label>
                            <Input
                                id="register-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                spellCheck={false}
                                enterKeyHint="next"
                                placeholder="tu@email.com"
                                icon={<Mail size={16} />}
                                clearable
                                size="lg"
                                className={`app-lg-auth-input ${errors.email ? 'app-lg-auth-input--error' : ''}`}
                                value={email}
                                onValueChange={(val) => {
                                    setEmail(val);
                                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                                }}
                            />
                            {errors.email && <p className="form-error-text text-left text-[10px] sm:text-xs mt-1 font-medium px-2">{errors.email}</p>}
                        </div>

                        <div className="text-left">
                            <label htmlFor="register-password" className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5 px-1">
                                Contraseña
                            </label>
                            <Input
                                id="register-password"
                                name="new-password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                enterKeyHint="next"
                                placeholder="Mínimo 12 caracteres seguros"
                                icon={<Lock size={16} />}
                                clearable={false}
                                trailing={
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword(!showPassword)}
                                        aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                                        className="p-1 text-text-tertiary hover:text-text-primary transition-colors cursor-pointer"
                                    >
                                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                                    </button>
                                }
                                size="lg"
                                className={`app-lg-auth-input ${errors.password ? 'app-lg-auth-input--error' : ''}`}
                                value={password}
                                onValueChange={(val) => {
                                    setPassword(val);
                                    if (errors.password) setErrors((prev) => ({ ...prev, password: '' }));
                                }}
                            />
                            {errors.password && <p className="form-error-text text-left text-[10px] sm:text-xs mt-1 font-medium px-2">{errors.password}</p>}

                            {password.length > 0 && (
                                <div className="mt-2.5 space-y-2 px-1">
                                    <Progress value={validReqsCount} max={reqs.length} aria-label="Seguridad de la contraseña" />
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-1 gap-x-2">
                                        {reqs.map(r => (
                                            <div key={r.id} className="flex items-center gap-1.5">
                                                {r.valid ? (
                                                    <CheckCircle2 size={12} className="text-accent shrink-0" />
                                                ) : (
                                                    <div className="w-3 h-3 rounded-full border border-glass-border shrink-0" />
                                                )}
                                                <span className={`text-[10px] sm:text-[11px] transition-colors ${r.valid ? 'text-text-primary font-semibold' : 'text-text-secondary'}`}>
                                                    {r.label}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        <div className="text-left">
                            <label htmlFor="register-confirm-password" className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5 px-1">
                                Confirmar contraseña
                            </label>
                            <Input
                                id="register-confirm-password"
                                name="confirm-password"
                                type={showConfirmPassword ? 'text' : 'password'}
                                autoComplete="new-password"
                                enterKeyHint="done"
                                placeholder="Repite tu contraseña"
                                icon={<ShieldCheck size={16} />}
                                clearable={false}
                                trailing={
                                    <button
                                        type="button"
                                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                        aria-label={showConfirmPassword ? 'Ocultar confirmación' : 'Mostrar confirmación'}
                                        className="p-1 text-text-tertiary hover:text-text-primary transition-colors cursor-pointer"
                                    >
                                        {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                                    </button>
                                }
                                size="lg"
                                className={`app-lg-auth-input ${errors.confirmPassword ? 'app-lg-auth-input--error' : ''}`}
                                value={confirmPassword}
                                onValueChange={(val) => {
                                    setConfirmPassword(val);
                                    if (errors.confirmPassword) setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                                }}
                            />
                            {errors.confirmPassword && <p className="form-error-text text-left text-[10px] sm:text-xs mt-1 font-medium px-2">{errors.confirmPassword}</p>}

                            {confirmPassword.length > 0 && (
                                <div className="mt-2 flex items-center gap-1.5 px-1">
                                    {password === confirmPassword ? (
                                        <CheckCircle2 size={12} className="text-accent shrink-0" />
                                    ) : (
                                        <div className="w-3 h-3 rounded-full border border-glass-border shrink-0" />
                                    )}
                                    <span className={`text-[10px] sm:text-[11px] transition-colors ${password === confirmPassword ? 'text-text-primary font-semibold' : 'text-text-secondary'}`}>
                                        Las contraseñas coinciden
                                    </span>
                                </div>
                            )}
                        </div>

                        {/* Checkbox obligatorio de Consentimiento Activo (Art. 6.1.a y 7 RGPD / Art. 7 LOPDGDD) */}
                        <div className="pt-1 text-left">
                            <label htmlFor="register-terms" className="flex items-start gap-2.5 cursor-pointer group select-none">
                                <div className="pt-0.5 shrink-0">
                                    <Checkbox
                                        id="register-terms"
                                        checked={acceptedTerms}
                                        onCheckedChange={(checked) => {
                                            setAcceptedTerms(checked);
                                            if (errors.acceptedTerms) {
                                                setErrors((prev) => {
                                                    const updated = { ...prev };
                                                    delete updated.acceptedTerms;
                                                    return updated;
                                                });
                                            }
                                        }}
                                    />
                                </div>
                                <span className="text-[11px] sm:text-xs font-medium text-text-secondary group-hover:text-text-primary transition-colors leading-relaxed">
                                    He leído y acepto los{' '}
                                    <Link
                                        to="/terms"
                                        onMouseEnter={() => preloadViewChunk('terms')}
                                        onTouchStart={() => preloadViewChunk('terms')}
                                        className="text-accent hover:underline font-bold"
                                        onClick={(e) => e.stopPropagation()}
                                    >
                                        Términos de Servicio
                                    </Link>
                                    {' '}y la{' '}
                                    <button
                                        type="button"
                                        onMouseEnter={() => preloadViewChunk('privacyPolicy')}
                                        onTouchStart={() => preloadViewChunk('privacyPolicy')}
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            setShowPolicy(true);
                                        }}
                                        className="text-accent hover:underline font-bold inline"
                                    >
                                        Política de Privacidad
                                    </button>
                                    . Confirmo tener al menos 14 años y autorizo el tratamiento de mis datos de entrenamiento y nutrición.
                                </span>
                            </label>
                            {errors.acceptedTerms && (
                                <p className="form-error-text text-left text-[10px] sm:text-xs mt-1.5 font-medium px-1 text-red-500">
                                    {errors.acceptedTerms}
                                </p>
                            )}
                        </div>

                        <div className="space-y-2 text-left">
                            {[
                                { id: 'register-consent-training', purpose: 'training', checked: marketingEmailConsent, setChecked: setMarketingEmailConsent },
                                { id: 'register-consent-coaching', purpose: 'coaching', checked: coachingEmailConsent, setChecked: setCoachingEmailConsent }
                            ].map(({ id: consentId, purpose, checked, setChecked }) => (
                                <label key={purpose} htmlFor={consentId} className="flex items-start gap-2.5 cursor-pointer group select-none">
                                    <div className="pt-0.5 shrink-0">
                                        <Checkbox
                                            id={consentId}
                                            checked={checked}
                                            onCheckedChange={setChecked}
                                        />
                                    </div>
                                    <span className="text-[11px] sm:text-xs font-medium text-text-secondary group-hover:text-text-primary transition-colors leading-relaxed">
                                        {EMAIL_CONSENT_TEXT[purpose]}
                                    </span>
                                </label>
                            ))}
                        </div>

                        <TurnstileWidget
                            action="signup"
                            resetKey={turnstileResetKey}
                            onVerify={(token) => setTurnstileToken(token)}
                            className="mt-1"
                        />

                        <Button
                            type="submit"
                            variant="filled"
                            size="lg"
                            loading={isLoading}
                            disabled={isLoading || !isValidPassword || !confirmPassword || password !== confirmPassword || !acceptedTerms || (turnstileEnabled && !turnstileToken)}
                            className="app-lg-accent-cta w-full justify-center rounded-[18px] lg:rounded-[20px] py-3.5 text-xs sm:text-sm font-black mt-1"
                        >
                            Crear Cuenta Gratis
                        </Button>
                    </form>

                    <div className="relative flex py-4 sm:py-5 items-center z-10">
                        <div className="flex-grow border-t border-glass-border"></div>
                        <span className="flex-shrink-0 mx-3 sm:mx-4 text-text-muted text-[10px] sm:text-xs font-bold uppercase tracking-widest">O regístrate con</span>
                        <div className="flex-grow border-t border-glass-border"></div>
                    </div>

                    <div className="flex flex-row justify-center items-center gap-2.5 sm:gap-3 flex-wrap relative z-10">
                        <Button
                            onClick={handleGoogleClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Registrarse con Google"
                            aria-label="Registrarse con Google"
                            className="app-lg-social-pill"
                            icon={<FcGoogle size={21} />}
                        />
                        <Button
                            onClick={handleDiscordClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Registrarse con Discord"
                            aria-label="Registrarse con Discord"
                            className="app-lg-social-pill"
                            icon={<FaDiscord size={21} className="text-[#5865F2]" />}
                        />
                        <Button
                            onClick={handleXClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Registrarse con X"
                            aria-label="Registrarse con X"
                            className="app-lg-social-pill"
                            icon={<FaXTwitter size={18} />}
                        />
                        <Button
                            onClick={handleGithubClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Registrarse con GitHub"
                            aria-label="Registrarse con GitHub"
                            className="app-lg-social-pill"
                            icon={<FaGithub size={20} />}
                        />
                    </div>

                    <div
                        onClick={() => setShowQuiz(true)}
                        className="app-lg-specular-card mt-5 relative group overflow-hidden rounded-[20px] lg:rounded-[24px] cursor-pointer shadow-lg transition-transform duration-300 hover:-translate-y-0.5 border border-white/15 hover:border-accent/40"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-accent/90 to-accent/65 dark:from-gray-900/95 dark:to-black/90 opacity-95 z-10 transition-opacity" />
                        <img
                            src="https://images.unsplash.com/photo-1517836357463-d25dfeac3438?auto=format&fit=crop&w=800&q=80"
                            alt="Fitness Background"
                            className="absolute inset-0 w-full h-full object-cover mix-blend-overlay opacity-50 dark:opacity-35 z-0 transition-transform duration-700 group-hover:scale-110"
                        />
                        <div className="relative z-20 p-3 sm:p-4 lg:p-3.5 flex items-center justify-between">
                            <div className="flex flex-col items-start gap-0.5 sm:gap-1">
                                <div className="flex items-center gap-1.5 sm:gap-2">
                                    <span className="bg-white/20 dark:bg-white/10 p-1 sm:p-1.5 rounded-[10px] sm:rounded-[12px] backdrop-blur-sm shadow-sm ring-1 ring-white/20 group-hover:ring-accent/50 transition-all">
                                        <Sparkles size={14} className="text-white animate-pulse sm:w-4 sm:h-4 lg:w-[14px] lg:h-[14px]" />
                                    </span>
                                    <span className="font-bold text-white text-[10px] sm:text-xs tracking-wide drop-shadow-md">
                                        TEST INTERACTIVO
                                    </span>
                                </div>
                                <p className="text-[10px] sm:text-xs text-white/90 text-left max-w-[150px] sm:max-w-[180px] leading-tight font-medium drop-shadow-sm pl-1">
                                    Tu plan ideal en &lt; 2 min.
                                </p>
                            </div>

                            <div className="flex items-center gap-1.5 sm:gap-2">
                                <button
                                    type="button"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setShowInfoModal(true);
                                    }}
                                    className="p-1 sm:p-1.5 rounded-full text-white/75 hover:text-white hover:bg-white/20 transition-all hover:scale-110 active:scale-95"
                                    title="Más información"
                                    aria-label="Más información sobre el test interactivo"
                                >
                                    <Info size={16} className="sm:w-5 sm:h-5 lg:w-4 lg:h-4" />
                                </button>
                                <div className="bg-white/95 dark:bg-white/15 text-accent dark:text-white p-2 sm:p-2.5 lg:p-2 rounded-[12px] sm:rounded-[14px] shadow-lg transform group-hover:translate-x-1 transition-all duration-300">
                                    <ArrowRight size={16} strokeWidth={3} className="sm:w-[18px] sm:h-[18px] lg:w-4 lg:h-4" />
                                </div>
                            </div>
                        </div>
                    </div>

                </GlassCard>

                <div className="mt-3 sm:mt-4 text-center">
                    <button
                        type="button"
                        onClick={() => handleAuthTabChange('login')}
                        className="text-xs sm:text-sm font-medium text-text-secondary hover:opacity-80 transition-opacity cursor-pointer"
                    >
                        ¿Ya tienes cuenta? <span className="text-accent font-bold">Inicia sesión</span>
                    </button>
                </div>
            </AuthSplitLayout>

            {showInfoModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md animate-[fade-in_0.2s_ease-out]">
                    <div className="absolute inset-0" onClick={() => setShowInfoModal(false)} />
                    <GlassCard className="app-lg-auth-card w-full max-w-sm p-6 sm:p-8 relative z-10 animate-[slide-up_0.3s_ease-out] rounded-[28px] sm:rounded-[32px]">
                        <LiquidGlassCloseButton
                            onClick={() => setShowInfoModal(false)}
                            className="absolute top-4 sm:top-5 right-4 sm:right-5"
                        />

                        <div className="flex flex-col items-center text-center mb-5 sm:mb-6">
                            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-[16px] sm:rounded-[20px] flex items-center justify-center mb-3 sm:mb-4 ring-2 ring-accent/30 bg-accent/10">
                                <Sparkles className="text-accent w-6 h-6 sm:w-8 sm:h-8" />
                            </div>
                            <h3 className="text-lg sm:text-xl font-bold text-text-primary">¿Qué es el Test Interactivo?</h3>
                        </div>

                        <div className="space-y-3 sm:space-y-4 mb-6 sm:mb-8">
                            <p className="text-text-secondary text-xs sm:text-sm leading-relaxed">
                                Es una herramienta inteligente diseñada para crear tu perfil de fitness perfecto en cuestión de segundos.
                            </p>

                            <div className="space-y-2.5 sm:space-y-3">
                                <div className="flex items-start gap-2.5 sm:gap-3 text-left">
                                    <CheckCircle2 size={16} className="text-accent mt-0.5 shrink-0 sm:w-[18px] sm:h-[18px]" />
                                    <span className="text-xs sm:text-sm text-text-primary font-medium">Rutina de entrenamiento personalizada.</span>
                                </div>
                                <div className="flex items-start gap-2.5 sm:gap-3 text-left">
                                    <CheckCircle2 size={16} className="text-accent mt-0.5 shrink-0 sm:w-[18px] sm:h-[18px]" />
                                    <span className="text-xs sm:text-sm text-text-primary font-medium">Cálculo de macros y calorías exactas.</span>
                                </div>
                                <div className="flex items-start gap-2.5 sm:gap-3 text-left">
                                    <CheckCircle2 size={16} className="text-accent mt-0.5 shrink-0 sm:w-[18px] sm:h-[18px]" />
                                    <span className="text-xs sm:text-sm text-text-primary font-medium">Adaptado a tu nivel y equipamiento.</span>
                                </div>
                            </div>
                        </div>

                        <Button
                            type="button"
                            variant="filled"
                            size="lg"
                            onClick={() => { setShowInfoModal(false); setShowQuiz(true); }}
                            icon={<Sparkles size={16} />}
                            className="app-lg-accent-cta w-full justify-center py-3.5 rounded-[18px] font-bold text-sm sm:text-base"
                        >
                            ¡Comenzar Test Gratis!
                        </Button>
                    </GlassCard>
                </div>
            )}

            <GoogleTermsModal
                isOpen={showGoogleModal}
                onClose={() => setShowGoogleModal(false)}
                onAccept={() => {
                    setShowGoogleModal(false);
                    loginWithGoogle();
                }}
                onShowPolicy={() => setShowPolicy(true)}
            />
        </>
    );
};

export default RegisterScreen;
