/* frontend/src/components/AuthScreens.jsx */
import React, { Suspense, lazy, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import Spinner from './Spinner';
import { preloadViewChunk } from '../App';

const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
if (!googleClientId && typeof window !== 'undefined') {
  console.error("Falta la variable VITE_GOOGLE_CLIENT_ID en el archivo .env del frontend");
}

// Lazy loading con precarga inmediata cuando no hay sesión activa para evitar esperas en /login y /register
const hasActiveToken = typeof window !== 'undefined' && Boolean(localStorage.getItem('pro_fitness_token'));
const loginChunkPromise = !hasActiveToken ? import('../pages/LoginScreen') : null;
const registerChunkPromise = !hasActiveToken && typeof window !== 'undefined' && window.location.pathname.includes('register')
  ? import('../pages/RegisterScreen')
  : null;

const LoginScreen = lazy(() => loginChunkPromise || import('../pages/LoginScreen'));
const RegisterScreen = lazy(() => registerChunkPromise || import('../pages/RegisterScreen'));
const ForgotPasswordScreen = lazy(() => import('../pages/ForgotPasswordScreen'));
// ResetPasswordScreen se maneja independientemente en App.jsx por ruta directa,
// pero lo mantenemos aquí como fallback de seguridad.
const ResetPasswordScreen = lazy(() => import('../pages/ResetPasswordScreen'));

/**
 * Componente que gestiona qué pantalla de autenticación mostrar.
 * Ahora actúa principalmente como un renderizador condicional basado en la prop 'authView'.
 */
const AuthScreens = ({ authView, setAuthView }) => {

  useEffect(() => {
    // Depuración: Verifica qué vista está solicitando el router
    console.debug("AuthScreens renderizando vista:", authView);
    // Precarga anticipada de las políticas y avisos legales para que la navegación sea instantánea (0ms)
    preloadViewChunk('privacyPolicy');
    preloadViewChunk('terms');
    preloadViewChunk('legalNotice');
  }, [authView]);

  // Funciones de navegación que invocan la actualización de ruta en App.jsx
  const showLogin = () => setAuthView('login');
  const showRegister = () => setAuthView('register');
  const showForgotPassword = () => setAuthView('forgotPassword');

  // Función auxiliar para renderizar el componente correcto
  const renderContent = () => {
    switch (authView) {
      case 'register':
        return (
          <GoogleOAuthProvider clientId={googleClientId}>
            <RegisterScreen showLogin={showLogin} />
          </GoogleOAuthProvider>
        );

      case 'forgotPassword':
        return <ForgotPasswordScreen showLogin={showLogin} />;

      case 'resetPassword':
        return <ResetPasswordScreen showLogin={showLogin} />;

      case 'login':
      default:
        return (
          <GoogleOAuthProvider clientId={googleClientId}>
            <LoginScreen
              showRegister={showRegister}
              showForgotPassword={showForgotPassword}
            />
          </GoogleOAuthProvider>
        );
    }
  };

  const isFullLayoutView = authView === 'login' || authView === 'register';

  return (
    <div className="fixed inset-0 flex flex-col w-full h-full bg-bg-primary overflow-hidden animate-fade-in">
      {!['login', 'register'].includes(authView) && (
        <Helmet>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
      )}
      <div className={`flex-1 min-h-0 flex flex-col ${isFullLayoutView ? 'overflow-hidden' : 'overflow-y-auto overscroll-y-contain custom-scrollbar'}`} style={!isFullLayoutView ? { WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' } : undefined}>
        <Suspense
          fallback={
            <div className="flex h-screen w-full items-center justify-center bg-bg-primary">
              <Spinner size={40} />
            </div>
          }
        >
          {renderContent()}
        </Suspense>
      </div>

      {/* Links Legales solo para vistas sencillas (forgotPassword/resetPassword); login y register tienen su propio footer integrado con scroll fluido */}
      {!isFullLayoutView && (
        <footer className="py-6 text-center bg-bg-primary z-10">
          <div className="flex justify-center space-x-6">
            <Link 
              to="/privacy" 
              onMouseEnter={() => preloadViewChunk('privacyPolicy')}
              onTouchStart={() => preloadViewChunk('privacyPolicy')}
              className="text-xs text-text-secondary hover:text-accent transition-colors"
            >
              Política de Privacidad
            </Link>
            <Link 
              to="/terms" 
              onMouseEnter={() => preloadViewChunk('terms')}
              onTouchStart={() => preloadViewChunk('terms')}
              className="text-xs text-text-secondary hover:text-accent transition-colors"
            >
              Términos del Servicio
            </Link>
            <Link 
              to="/aviso-legal" 
              onMouseEnter={() => preloadViewChunk('legalNotice')}
              onTouchStart={() => preloadViewChunk('legalNotice')}
              className="text-xs text-text-secondary hover:text-accent transition-colors"
            >
              Aviso Legal
            </Link>
          </div>
        </footer>
      )}
    </div>
  );
};

export default AuthScreens;
