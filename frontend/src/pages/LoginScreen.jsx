/* frontend/src/pages/LoginScreen.jsx */
import React, { useState, useEffect, useRef } from 'react';
import { LogIn, ArrowLeft, Smartphone, Mail, Sparkles, Lock, Eye, EyeOff, User } from 'lucide-react';
import { FcGoogle } from 'react-icons/fc';
import { FaDiscord, FaGithub } from 'react-icons/fa';
import { FaXTwitter, FaFingerprint } from 'react-icons/fa6';
import { Button, Checkbox, Input } from 'glisse';
import GlassCard from '../components/GlassCard';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import AuthSplitLayout from '../components/AuthSplitLayout';
import AuthWaveHero from '../components/AuthWaveHero';
import Spinner from '../components/Spinner';
import useAppStore from '../store/useAppStore';
import { useToast } from '../hooks/useToast';
import GoogleTermsModal from '../components/GoogleTermsModal';
import PrivacyPolicy from './PrivacyPolicy';
import { useGoogleLogin } from '@react-oauth/google';
import { resend2FACode, initGoogleAuth, signInWithGoogle } from '../services/authService';
import { isPasskeySupported } from '../services/passkeyService';
import EmailVerification from '../components/EmailVerification';
import TurnstileWidget, { isTurnstileEnabled } from '../components/TurnstileWidget';
import SEOHead from '../components/SEOHead';
import { Capacitor } from '@capacitor/core';
import { useLocation } from 'react-router-dom';

const LoginScreen = ({ showRegister, showForgotPassword }) => {
    const handleLogin = useAppStore(state => state.handleLogin);
    const handlePasskeyLogin = useAppStore(state => state.handlePasskeyLogin);
    const handleGoogleLogin = useAppStore(state => state.handleGoogleLogin);
    const handleDiscordLogin = useAppStore(state => state.handleDiscordLogin);
    const handleFacebookLogin = useAppStore(state => state.handleFacebookLogin);
    const handleXLogin = useAppStore(state => state.handleXLogin);
    const handleGithubLogin = useAppStore(state => state.handleGithubLogin);
    const handleSpotifyLogin = useAppStore(state => state.handleSpotifyLogin);

    const twoFactorPending = useAppStore(state => state.twoFactorPending);
    const handleVerify2FA = useAppStore(state => state.handleVerify2FA);
    const cancelTwoFactor = useAppStore(state => state.cancelTwoFactor);

    const { addToast } = useToast();
    const location = useLocation();

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(true);
    const [authTab, setAuthTab] = useState('login');
    const [verificationCode, setVerificationCode] = useState('');

    const [otp, setOtp] = useState(new Array(6).fill(""));
    const inputRefs = useRef([]);

    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [isPasskeyLoading, setIsPasskeyLoading] = useState(false);
    const passkeySupported = isPasskeySupported();

    const [showGoogleModal, setShowGoogleModal] = useState(false);
    const [showPolicy, setShowPolicy] = useState(false);
    const [hasConsented, setHasConsented] = useState(false);
    const [maintenanceMode, setMaintenanceMode] = useState(false);
    
    // Añadido para gestionar cuentas no verificadas
    const [showVerification, setShowVerification] = useState(false);
    const [unverifiedEmail, setUnverifiedEmail] = useState('');
    const turnstileEnabled = isTurnstileEnabled();
    const [turnstileToken, setTurnstileToken] = useState('');
    const [turnstileResetKey, setTurnstileResetKey] = useState(0);

    useEffect(() => {
        initGoogleAuth();
        import('./RegisterScreen').catch(() => {});
        // Ping al backend para detectar si está en mantenimiento
        const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;
        fetch(`${API_BASE_URL}/auth/login`, { method: 'HEAD' })
            .then(res => { if (res.status === 503) setMaintenanceMode(true); })
            .catch(() => {});
    }, []);

    const handleAuthTabChange = (nextTab) => {
        setAuthTab(nextTab);
        if (nextTab === 'register') {
            window.setTimeout(() => showRegister(), 165);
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

    // 🔴 CAPTURAR CÓDIGO REFERIDO Y REDIRECCIÓN CONTEXTUAL DESDE URL
    useEffect(() => {
        const searchParams = new URLSearchParams(location.search);
        const ref = searchParams.get('ref');
        if (ref) {
            localStorage.setItem('pending_ref', ref);
        }

        // Redirección contextual para embudo de conversión (Noticias/Blog -> App)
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
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            const redirectUri = window.location.origin + window.location.pathname;
            const codeVerifier = sessionStorage.getItem('x_code_verifier');
            const currentRef = localStorage.getItem('pending_ref');

            if (!codeVerifier) {
                throw new Error("No se encontró el verificador de seguridad.");
            }

            await handleXLogin({ code, redirectUri, codeVerifier, referralCode: currentRef });
            sessionStorage.removeItem('x_code_verifier');
            localStorage.removeItem('pending_ref');
            setIsLoading(false);
        } catch (err) {
            const msg = err.message || 'Error con X.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const processFacebookToken = async (token) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            const currentRef = localStorage.getItem('pending_ref');
            await handleFacebookLogin({ token, referralCode: currentRef });
            localStorage.removeItem('pending_ref');
            setIsLoading(false);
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
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            const currentRef = localStorage.getItem('pending_ref');
            await handleGithubLogin({ code, referralCode: currentRef });
            localStorage.removeItem('pending_ref');
            setIsLoading(false);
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
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            const redirectUri = window.location.origin + window.location.pathname;
            const currentRef = localStorage.getItem('pending_ref');

            await handleSpotifyLogin({ code, redirectUri, referralCode: currentRef });
            localStorage.removeItem('pending_ref');
            setIsLoading(false);
        } catch (err) {
            const msg = err.message || 'Error con Spotify.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const processDiscordToken = async (token) => {
        setIsLoading(true);
        setErrors({});
        try {
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            const currentRef = localStorage.getItem('pending_ref');
            await handleDiscordLogin({ token, referralCode: currentRef });
            localStorage.removeItem('pending_ref');
            setIsLoading(false);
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
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');

            const currentRef = localStorage.getItem('pending_ref');
            await handleGoogleLogin({ token, referralCode: currentRef });
            localStorage.removeItem('pending_ref');
            setIsLoading(false);
        } catch (err) {
            const msg = err.message || 'Error con Google.';
            addToast(msg, 'error');
            setErrors({ api: msg });
            setIsLoading(false);
        }
    };

    const loginWithGoogle = useGoogleLogin({
        onSuccess: (tokenResponse) => processGoogleToken(tokenResponse.access_token),
        onError: () => { addToast('No se pudo conectar con Google.', 'error'); },
    });

    const handleGoogleClick = async () => {
        if (Capacitor.isNativePlatform()) {
            try {
                const user = await signInWithGoogle();
                const token = user.authentication?.idToken;

                if (token) {
                    await processGoogleToken(token);
                }
            } catch (error) {
                // Silenciado
            }
        } else {
            if (hasConsented) {
                loginWithGoogle();
            } else {
                setShowGoogleModal(true);
            }
        }
    };

    const validateForm = () => {
        const newErrors = {};
        if (!email.trim()) newErrors.email = 'El email o usuario es requerido.';
        if (!password) newErrors.password = 'La contraseña es requerida.';
        return newErrors;
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        const formErrors = validateForm();
        if (Object.keys(formErrors).length > 0) {
            setErrors(formErrors);
            return;
        }
        if (turnstileEnabled && !turnstileToken) {
            const msg = 'Completa la verificación de seguridad para iniciar sesión.';
            addToast(msg, 'warning');
            setErrors({ api: msg });
            return;
        }
        setErrors({});
        setIsLoading(true);
        try {
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');
            
            // Si hace un login normal con su cuenta correctamente, podemos borrar el ref
            localStorage.removeItem('pending_ref');

            await handleLogin({
                email,
                password,
                rememberMe,
                ...(turnstileToken ? { 'cf-turnstile-response': turnstileToken } : {}),
            });
            setIsLoading(false);
        } catch (err) {
            // Manejar específicamente el error de "Cuenta no verificada"
            if (err.data && err.data.requiresVerification) {
                setUnverifiedEmail(err.data.email || email);
                setShowVerification(true);
                addToast('Tu cuenta no está verificada. Por favor, verifica tu email.', 'error');
            } else {
                const errorMessage = err.message || 'Error al iniciar sesión.';
                addToast(errorMessage, 'error');
                setErrors({ api: errorMessage });
            }
            setTurnstileToken('');
            setTurnstileResetKey((k) => k + 1);
            setPassword('');
            setIsLoading(false);
        }
    };

    const handlePasskeyClick = async () => {
        if (isLoading || isPasskeyLoading || !passkeySupported) return;
        setErrors({});
        setIsPasskeyLoading(true);
        try {
            localStorage.removeItem('temp_onboarding_data');
            localStorage.removeItem('onboarding_data');
            localStorage.removeItem('onboarding_step');
            localStorage.removeItem('pending_ref');

            await handlePasskeyLogin({ email, rememberMe });
        } catch (err) {
            if (!err?.cancelled) {
                const msg = err?.message || 'No se pudo iniciar sesión con Passkey.';
                addToast(msg, 'error');
                setErrors({ api: msg });
            }
        } finally {
            setIsPasskeyLoading(false);
        }
    };

    const handleOtpChange = (element, index) => {
        if (isNaN(element.value)) return false;
        const newOtp = [...otp];
        newOtp[index] = element.value.substring(element.value.length - 1);
        setOtp(newOtp);
        setVerificationCode(newOtp.join(""));
        if (element.value && index < 5) inputRefs.current[index + 1].focus();
    };

    const handleOtpKeyDown = (e, index) => {
        if (e.key === "Backspace" && !otp[index] && index > 0) {
            inputRefs.current[index - 1].focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const data = e.clipboardData.getData("text");
        if (!data) return;
        const numbers = data.replace(/\D/g, '').slice(0, 6).split("");
        if (numbers.length === 0) return;
        const newOtp = [...otp];
        numbers.forEach((num, i) => { if (i < 6) newOtp[i] = num; });
        setOtp(newOtp);
        setVerificationCode(newOtp.join(""));
        const nextIndex = Math.min(numbers.length, 5);
        if (inputRefs.current[nextIndex]) inputRefs.current[nextIndex].focus();
    };

    const handle2FASubmit = async (e) => {
        e.preventDefault();
        if (!verificationCode.trim() || verificationCode.length < 6) {
            setErrors({ code: 'Introduce el código completo.' });
            return;
        }
        setIsLoading(true);
        setErrors({});
        try {
            const payload = {
                userId: twoFactorPending.userId,
                method: twoFactorPending.method,
                token: twoFactorPending.method === 'app' ? verificationCode : undefined,
                code: twoFactorPending.method === 'email' ? verificationCode : undefined,
                rememberMe: twoFactorPending.rememberMe,
            };
            await handleVerify2FA(payload);
        } catch (err) {
            const msg = err.message || 'Código incorrecto.';
            addToast(msg, 'error');
            setErrors({ api: msg, code: msg });
            setIsLoading(false);
            setOtp(new Array(6).fill(""));
            setVerificationCode('');
        }
    };

    const handleResendCode = async () => {
        if (!twoFactorPending?.email) return;
        try {
            await resend2FACode({ email: twoFactorPending.email, userId: twoFactorPending.userId });
            addToast('Código reenviado a tu correo.', 'success');
        } catch (err) {
            addToast('Error al reenviar el código.', 'error');
        }
    };

    const handleCancel2FA = () => {
        cancelTwoFactor();
        setOtp(new Array(6).fill(""));
        setVerificationCode('');
        setErrors({});
        setIsLoading(false);
    };

    if (showPolicy) return <PrivacyPolicy onBack={() => setShowPolicy(false)} />;

    if (showVerification) {
        return (
            <>
                <SEOHead title="Verificar Email - Pro Fitness Glass" route="login/verify" noIndex={true} />
                <EmailVerification 
                    email={unverifiedEmail} 
                    onBack={() => setShowVerification(false)} 
                    onSuccess={() => {
                        // Si la verificación tiene éxito, obligamos a hacer login de nuevo
                        // o podemos hacer refresh si fetchInitialData ya ha ocurrido.
                        setShowVerification(false);
                    }} 
                    backButtonText="Volver al inicio de sesión"
                />
            </>
        );
    }

    if (twoFactorPending) {
        const isEmailMethod = twoFactorPending.method === 'email';
        return (
            <AuthSplitLayout mode="login">
                <SEOHead title="Verificación en Dos Pasos - Pro Fitness Glass" route="2fa-verify" noIndex={true} />
                <div className="pfg-motion-rise mx-auto text-accent mb-4 flex justify-center" style={{ '--pfg-delay': '40ms' }}>
                    {isEmailMethod ? <Mail size={40} /> : <Smartphone size={40} />}
                </div>
                <h1 className="pfg-motion-rise text-3xl font-bold mb-2" style={{ '--pfg-delay': '80ms' }}>Verificación</h1>
                <p className="pfg-motion-rise text-text-secondary mb-6 text-sm" style={{ '--pfg-delay': '110ms' }}>
                    {isEmailMethod ? `Introduce el código enviado a ${twoFactorPending.email}` : 'Introduce el código de tu aplicación autenticadora'}
                </p>
                <GlassCard className="pfg-motion-rise app-lg-auth-card p-6 sm:p-10 rounded-[32px]" style={{ '--pfg-delay': '150ms' }}>
                    <form noValidate onSubmit={handle2FASubmit} className="flex flex-col gap-6 relative z-10">
                        {errors.api && <p className="text-center text-red text-sm">{errors.api}</p>}
                        <div className="flex justify-center gap-1.5 sm:gap-2">
                            {otp.map((digit, index) => (
                                <input
                                    key={index}
                                    ref={(el) => (inputRefs.current[index] = el)}
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    aria-label={`Dígito ${index + 1}`}
                                    maxLength={1}
                                    value={digit}
                                    onChange={(e) => handleOtpChange(e.target, index)}
                                    onKeyDown={(e) => handleOtpKeyDown(e, index)}
                                    onPaste={handlePaste}
                                    onFocus={(e) => e.target.select()}
                                    className={`flex-1 min-w-0 max-w-[3.25rem] h-14 sm:h-16 min-h-[3.5rem] sm:min-h-[4rem] p-0 leading-none rounded-[16px] border-2 text-xl sm:text-2xl font-bold text-center outline-none transition-all bg-black/5 dark:bg-white/5 text-text-primary caret-accent ${digit ? 'border-accent shadow-lg shadow-accent/20' : 'border-glass-border focus:border-accent focus:shadow-lg focus:shadow-accent/20'}`}
                                />
                            ))}
                        </div>
                        {errors.code && <p className="form-error-text text-center text-xs -mt-2">{errors.code}</p>}
                        <Button
                            type="submit"
                            variant="filled"
                            size="lg"
                            loading={isLoading}
                            disabled={isLoading || verificationCode.length < 6}
                            className="app-lg-accent-cta w-full justify-center rounded-[20px] py-3.5 text-sm font-bold"
                        >
                            Verificar
                        </Button>
                    </form>
                    <div className="mt-6 flex flex-col gap-3 items-center relative z-10">
                        {isEmailMethod && (
                            <Button onClick={handleResendCode} type="button" variant="glass" size="sm" className="app-lg-news-pill px-4 text-xs font-semibold text-accent">
                                ¿No recibiste el código? Reenviar
                            </Button>
                        )}
                        <Button onClick={handleCancel2FA} type="button" variant="glass" size="sm" className="app-lg-news-pill px-4 text-xs font-semibold text-text-secondary gap-1.5">
                            <ArrowLeft size={14} /> Volver al inicio de sesión
                        </Button>
                    </div>
                </GlassCard>
            </AuthSplitLayout>
        );
    }

    return (
        <>
            <SEOHead title="Iniciar Sesión | Pro Fitness Glass" description="Inicia sesión en Pro Fitness Glass para acceder a tus rutinas de gimnasio, diario de entrenamiento, seguimiento de macros y récords personales." route="login" />
            <AuthSplitLayout
                mode="login"
                mobileHero={
                    <AuthWaveHero
                        variant="login"
                        title="Bienvenido de nuevo"
                        subtitle="Retoma tu progreso donde lo dejaste."
                    />
                }
            >

                <div className="pfg-motion-rise hidden lg:block" style={{ '--pfg-delay': '30ms' }}>
                    <img src="/logo.webp" alt="Pro Fitness Glass Logo" className="w-16 h-16 sm:w-20 sm:h-20 mx-auto mb-3 object-contain drop-shadow-md transition-transform duration-500 hover:scale-105" />
                </div>

                <div className="pfg-motion-rise text-center mb-4 hidden lg:block" style={{ '--pfg-delay': '90ms' }}>
                    <h1 className="text-2xl sm:text-3xl font-black text-text-primary mb-1 tracking-tight">Bienvenido de nuevo</h1>
                    <p className="text-text-secondary text-xs sm:text-sm font-medium">Inicia sesión para continuar con tu progreso.</p>
                </div>

                {/* Deslizante Glisse 120 FPS entre Login y Registro */}
                <div className="pfg-motion-rise mb-4 lg:mb-5 w-full" style={{ '--pfg-delay': '100ms' }}>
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

                <GlassCard data-glisse-refraction="off" className="pfg-motion-rise auth-wave-sheet app-lg-auth-card p-6 sm:p-9 relative rounded-[32px] transition-colors duration-300" style={{ '--pfg-delay': '140ms' }}>
                    <form onSubmit={handleSubmit} className="flex flex-col gap-4 relative z-10" noValidate>
                        {maintenanceMode && (
                            <div className="bg-yellow-500/20 border border-yellow-500/40 rounded-2xl p-4 text-center">
                                <p className="text-yellow-400 text-sm font-bold">🔧 Estamos en mantenimiento</p>
                                <p className="text-yellow-400/80 text-xs mt-1">Volvemos enseguida, ¡gracias por tu paciencia!</p>
                            </div>
                        )}
                        {errors.api && <p className="text-center text-red text-sm font-medium">{errors.api}</p>}

                        <div className="text-left">
                            <label htmlFor="login-email" className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5 px-1">
                                Email o usuario
                            </label>
                            <Input
                                id="login-email"
                                name="email"
                                type="text"
                                autoComplete="username"
                                spellCheck={false}
                                enterKeyHint="next"
                                placeholder="tu@email.com o usuario"
                                icon={<User size={16} />}
                                clearable
                                size="lg"
                                className={`app-lg-auth-input ${errors.email ? 'app-lg-auth-input--error' : ''}`}
                                value={email}
                                onValueChange={(val) => {
                                    setEmail(val);
                                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
                                }}
                            />
                            {errors.email && <p className="form-error-text text-left text-xs mt-1.5 font-medium px-2">{errors.email}</p>}
                        </div>

                        <div className="text-left">
                            <label htmlFor="login-password" className="block text-[11px] font-bold uppercase tracking-wider text-text-secondary mb-1.5 px-1">
                                Contraseña
                            </label>
                            <Input
                                id="login-password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                enterKeyHint="done"
                                placeholder="••••••••••••"
                                icon={<Lock size={16} />}
                                clearable={false}
                                trailing={
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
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

                            <div className="flex flex-col mt-2.5 px-1 gap-2">
                                {errors.password && <p className="form-error-text text-left text-xs font-medium">{errors.password}</p>}
                                <div className="flex flex-wrap justify-between items-center gap-y-2.5 gap-x-2 w-full mt-1">
                                    <label htmlFor="login-remember" className="flex items-center gap-2 cursor-pointer group select-none">
                                        <Checkbox
                                            id="login-remember"
                                            checked={rememberMe}
                                            onCheckedChange={setRememberMe}
                                        />
                                        <span className="text-xs font-semibold text-text-secondary group-hover:text-text-primary transition-colors">
                                            Recordar sesión
                                        </span>
                                    </label>
                                    <button
                                        onClick={(e) => {
                                            e.preventDefault();
                                            showForgotPassword();
                                        }}
                                        type="button"
                                        className="text-xs font-semibold text-text-secondary hover:text-accent transition-colors shrink-0 cursor-pointer"
                                    >
                                        ¿Olvidaste tu contraseña?
                                    </button>
                                </div>
                            </div>
                        </div>

                        <TurnstileWidget
                            action="login"
                            resetKey={turnstileResetKey}
                            onVerify={(token) => {
                                setTurnstileToken(token);
                                if (token) {
                                    setErrors((prev) => (prev.api ? { ...prev, api: '' } : prev));
                                }
                            }}
                            className="mt-1"
                        />

                        <Button
                            type="submit"
                            variant="filled"
                            size="lg"
                            loading={isLoading}
                            disabled={isLoading || isPasskeyLoading || (turnstileEnabled && !turnstileToken)}
                            icon={!isLoading ? <LogIn size={18} /> : undefined}
                            className="app-lg-accent-cta w-full justify-center rounded-[20px] py-3.5 text-sm font-black mt-2"
                        >
                            Iniciar Sesión
                        </Button>

                        {passkeySupported && (
                            <Button
                                type="button"
                                variant="glass"
                                size="lg"
                                loading={isPasskeyLoading}
                                disabled={isLoading || isPasskeyLoading}
                                onClick={handlePasskeyClick}
                                icon={!isPasskeyLoading ? <FaFingerprint size={17} className="text-accent" /> : undefined}
                                className="w-full justify-center rounded-[20px] py-3 text-sm font-bold border border-glass-border text-text-primary hover:border-accent/50 transition-colors"
                            >
                                Entrar con Passkey / Face ID
                            </Button>
                        )}
                    </form>

                    <div className="relative flex py-5 items-center z-10">
                        <div className="flex-grow border-t border-glass-border"></div>
                        <span className="flex-shrink-0 mx-4 text-text-muted text-[11px] font-bold uppercase tracking-widest">O continúa con</span>
                        <div className="flex-grow border-t border-glass-border"></div>
                    </div>

                    <div className="flex flex-row justify-center items-center gap-3 flex-wrap relative z-10">
                        <Button
                            onClick={handleGoogleClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Iniciar sesión con Google"
                            aria-label="Iniciar sesión con Google"
                            className="app-lg-social-pill"
                            icon={<FcGoogle size={22} />}
                        />

                        <Button
                            onClick={handleDiscordClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Iniciar sesión con Discord"
                            aria-label="Iniciar sesión con Discord"
                            className="app-lg-social-pill text-[#5865F2]"
                            icon={<FaDiscord size={22} className="text-[#5865F2]" />}
                        />

                        <Button
                            onClick={handleXClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Iniciar sesión con X (Twitter)"
                            aria-label="Iniciar sesión con X (Twitter)"
                            className="app-lg-social-pill"
                            icon={<FaXTwitter size={19} />}
                        />

                        <Button
                            onClick={handleGithubClick}
                            disabled={isLoading}
                            type="button"
                            variant="glass"
                            size="lg"
                            title="Iniciar sesión con GitHub"
                            aria-label="Iniciar sesión con GitHub"
                            className="app-lg-social-pill"
                            icon={<FaGithub size={21} />}
                        />
                    </div>

                    <div className="mt-7 pt-5 border-t border-glass-border/60 flex flex-wrap justify-center items-center gap-2 relative z-10">
                        <span className="text-sm font-medium text-text-secondary">¿Aún no tienes cuenta?</span>
                        <button
                            onClick={(e) => {
                                e.preventDefault();
                                handleAuthTabChange('register');
                            }}
                            type="button"
                            className="text-sm font-black text-accent hover:text-accent/80 transition-colors cursor-pointer"
                        >
                            Regístrate ahora
                        </button>
                    </div>
                </GlassCard>
            </AuthSplitLayout>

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

export default LoginScreen;