/* mobile/src/services/authService.js */
// import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';
const GoogleAuth = {
  initialize: () => {},
  signIn: async () => { throw new Error('Google SignIn not configured for React Native yet'); },
  signOut: async () => {}
};
import apiClient from './apiClient';

// ID de Cliente Web (Debe coincidir con el de la consola de Google Cloud - Tipo Aplicación Web)
// Este ID se usa para la inicialización en Web y para validar tokens en el backend.
const GOOGLE_CLIENT_ID = '459101292666-53tga4c1l8u2se5k21gsf5rk85825udq.apps.googleusercontent.com';

export const loginUser = (credentials) => {
    return apiClient('/auth/login', { body: credentials, method: 'POST' });
};

export const registerUser = (userData) => {
    return apiClient('/auth/register', { body: userData, method: 'POST' });
};

export const verifyEmail = (verificationData) => {
    return apiClient('/auth/verify-email', { body: verificationData, method: 'POST' });
};

export const logoutUser = async () => {
    // Intentamos cerrar sesión en Google (silenciosamente si falla o no hay sesión)
    try {
        await GoogleAuth.signOut();
    } catch (e) {
        console.warn('Error signing out from Google:', e);
    }
    return apiClient('/auth/logout', { method: 'POST' });
};

export const resendVerificationEmail = (email) => {
    return apiClient('/auth/resend-verification', {
        method: 'POST',
        body: { email }
    });
};

export const updateEmailForVerification = (newEmail) => {
    return apiClient('/auth/update-email-verification', {
        method: 'PUT',
        body: { email: newEmail }
    });
};

export const forgotPassword = (email) => {
    return apiClient('/auth/forgot-password', {
        method: 'POST',
        body: { email },
    });
};

export const resetPassword = (resetData) => {
    return apiClient('/auth/reset-password', {
        method: 'POST',
        body: resetData,
    });
};

export const inspectSecurityAlert = (token) => {
    return apiClient('/auth/security-alert/inspect', {
        method: 'POST',
        body: { token },
    });
};

export const revokeFromSecurityAlert = (token, revokeAll = false) => {
    return apiClient('/auth/security-alert/revoke', {
        method: 'POST',
        body: { token, revokeAll },
    });
};

export const googleLogin = (payload) => {
    return apiClient('/auth/google-login', {
        method: 'POST',
        body: payload,
    });
};

export const discordLogin = (payload) => {
    return apiClient('/auth/discord-login', {
        method: 'POST',
        body: payload,
    });
};

export const facebookLogin = (payload) => {
    return apiClient('/auth/facebook-login', {
        method: 'POST',
        body: payload,
    });
};

export const xLogin = (payload) => {
    // Payload debe contener { code, redirectUri, codeVerifier }
    return apiClient('/auth/x-login', {
        method: 'POST',
        body: payload,
    });
};

// --- INICIO DE LA MODIFICACIÓN: Añadido githubLogin ---
export const githubLogin = (payload) => {
    return apiClient('/auth/github-login', {
        method: 'POST',
        body: payload,
    });
};
// --- FIN DE LA MODIFICACIÓN ---

// --- INICIO DE LA MODIFICACIÓN: Añadido spotifyLogin ---
export const spotifyLogin = (payload) => {
    // Payload debe contener { code, redirectUri }
    return apiClient('/auth/spotify-login', {
        method: 'POST',
        body: payload,
    });
};
// --- FIN DE LA MODIFICACIÓN ---

// --- GOOGLE AUTH PLUGIN ---

export const initGoogleAuth = () => {
    // Inicialización para WEB. 
    // NOTA: En Android/iOS esta función NO debe llamarse si se usa capacitor.config.json,
    // ya que el plugin se autoconfigura. (Controlado en LoginScreen.jsx)
    try {
        GoogleAuth.initialize({
            clientId: GOOGLE_CLIENT_ID,
            scopes: ['profile', 'email'],
            grantOfflineAccess: true,
        });
    } catch (e) {
        console.warn('GoogleAuth initialize warning:', e);
    }
};

export const signInWithGoogle = async () => {
    // Retorna { authentication: { idToken: '...' }, ... }
    return await GoogleAuth.signIn();
};

// --- FUNCIONES 2FA ---

export const verify2FALogin = (data) => apiClient('/2fa/login/verify', { method: 'POST', body: data });

export const resend2FACode = (data) => apiClient('/2fa/login/resend', { method: 'POST', body: data });

export const setup2FAApp = () => apiClient('/2fa/setup/app', { method: 'POST' });

export const enable2FAApp = (data) => apiClient('/2fa/enable/app', { method: 'POST', body: data });

export const setup2FAEmail = () => apiClient('/2fa/setup/email', { method: 'POST' });

export const enable2FAEmail = (data) => apiClient('/2fa/enable/email', { method: 'POST', body: data });

export const disable2FA = () => apiClient('/2fa/disable', { method: 'POST' });