/* frontend/src/pages/FAQPage.jsx */
import React, { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button, SearchField } from 'glisse';
import {
  FaMagnifyingGlass,
  FaCircleQuestion,
  FaChevronDown,
  FaCircleInfo,
  FaNewspaper,
  FaLayerGroup,
  FaBolt,
  FaDumbbell,
  FaMicrochip,
  FaShieldHalved,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import GlassSegmentedTabs from '../components/GlassSegmentedTabs';
import PublicPageFooter from '../components/PublicPageFooter';
import useAppStore from '../store/useAppStore';
import { supportEmail } from '../config/mailContacts';

const FAQ_DATA = [
  {
    category: 'general',
    categoryLabel: 'General y Gratuidad',
    question: '¿Pro Fitness Glass es realmente gratis o tiene costos ocultos?',
    answer: 'Pro Fitness Glass es 100% gratuita. Todas las funciones —creación ilimitada de rutinas, historial completo de por vida, vídeos biomecánicos, animaciones 3D, cronómetro en segundo plano, calculadoras de 1RM y macros, e IA Synapse— están desbloqueadas sin cuotas de suscripción mensual ni muros de pago.'
  },
  {
    category: 'general',
    categoryLabel: 'General y Gratuidad',
    question: '¿En qué plataformas y dispositivos puedo utilizar la aplicación?',
    answer: 'Puedes utilizarla en cualquier dispositivo: dispones de una aplicación nativa para Android en Google Play Store y de una Progressive Web App (PWA) de alto rendimiento compatible con navegadores de escritorio (Windows, macOS, Linux) y dispositivos móviles iOS (iPhone/iPad).'
  },
  {
    category: 'general',
    categoryLabel: 'General y Gratuidad',
    question: '¿Cómo descargo e instalo la app en mi teléfono Android?',
    answer: 'Puedes descargarla directamente desde Google Play Store buscando "Pro Fitness Glass" o a través del botón oficial en nuestra página de inicio. También puedes instalarla como acceso directo PWA desde Chrome abriendo el menú y seleccionando "Añadir a la pantalla de inicio".'
  },
  {
    category: 'training',
    categoryLabel: 'Entrenamiento y Rutinas',
    question: '¿Cómo funciona el registro de series y la sobrecarga progresiva?',
    answer: 'En cada ejercicio puedes registrar la carga en kilogramos, repeticiones y Repeticiones en Reserva (RIR o RPE). Pro Fitness Glass compara de forma automática cada serie con tu registro histórico previo y te indica cuándo batir una marca, ayudándote a aplicar sobrecarga progresiva técnica en cada entrenamiento.'
  },
  {
    category: 'training',
    categoryLabel: 'Entrenamiento y Rutinas',
    question: '¿El temporizador de descanso sigue funcionando con la pantalla bloqueada?',
    answer: 'Sí. En la aplicación de Android disponemos de un servicio nativo en primer plano con notificación interactiva. El temporizador continúa con precisión absoluta aunque apagues la pantalla o cambies a reproducir música u otra aplicación, notificándote con sonido o vibración al terminar el descanso.'
  },
  {
    category: 'training',
    categoryLabel: 'Entrenamiento y Rutinas',
    question: '¿Cómo puedo alternar entre vídeo y animación 3D en un ejercicio?',
    answer: 'Al pulsar sobre cualquier ejercicio durante tu sesión o en la enciclopedia de ejercicios, verás un selector que te permite alternar al instante entre el vídeo en alta definición con ejecución de un atleta real y la animación anatómica 3D que resalta los músculos agonistas y sinergistas.'
  },
  {
    category: 'training',
    categoryLabel: 'Entrenamiento y Rutinas',
    question: '¿Puedo compartir mis rutinas con amigos o clientes?',
    answer: 'Sí. Cada rutina dispone de un botón para generar un enlace web público compartido (del tipo /share/routine/:id). Cualquier persona que reciba el enlace puede visualizar la rutina completa con sus series y descansos e importarla a su cuenta con un solo clic.'
  },
  {
    category: 'tech',
    categoryLabel: 'Nutrición e IA',
    question: '¿Qué es el Asistente de IA Synapse y en qué me ayuda?',
    answer: 'Synapse es el asistente inteligente especializado en ciencias del deporte integrado en Pro Fitness Glass. Puedes consultarle dudas sobre cómo realizar un ejercicio, sustituciones seguras por molestias articulares, pautas de recuperación y recomendaciones de volumen según tu fatiga acumulada.'
  },
  {
    category: 'tech',
    categoryLabel: 'Nutrición e IA',
    question: '¿Qué fórmulas científicas utiliza la calculadora de 1RM y macros?',
    answer: 'Para calcular el 1RM (Repetición Máxima) combinamos las ecuaciones científicas de Epley, Brzycki y Lander para ofrecer una media ponderada precisa y sin riesgo lesivo. Para nutrición, empleamos la fórmula de Mifflin-St Jeor para calcular el TMB y el gasto energético total (TDEE), desglosando proteínas (1.8-2.2 g/kg), grasas saludables e hidratos.'
  },
  {
    category: 'security',
    categoryLabel: 'Cuenta y Seguridad',
    question: '¿Mis datos se sincronizan en la nube y están seguros?',
    answer: 'Sí. Todo tu historial de marcas personales (PRs), peso corporal, series y notas se almacena de forma segura en nuestros servidores con cifrado en tránsito SSL/TLS. Puedes cambiar de móvil o acceder desde el ordenador sin perder ni una sola repetición.'
  },
  {
    category: 'security',
    categoryLabel: 'Cuenta y Seguridad',
    question: '¿Cómo funciona la autenticación de doble factor (2FA)?',
    answer: 'Puedes activar la verificación en dos pasos (2FA) desde los ajustes de seguridad de tu cuenta. Te permite añadir una capa extra de protección mediante códigos temporales enviados por correo o generados con aplicaciones TOTP (como Google Authenticator).'
  },
  {
    category: 'general',
    categoryLabel: 'General y Gratuidad',
    question: '¿En qué se diferencia Pro Fitness Glass de apps como Hevy o Strong?',
    answer: 'La diferencia principal radica en la libertad del usuario: no limitamos el número de rutinas (en Hevy gratis solo puedes guardar 3 o 4), no bloqueamos tu historial pasado a 3 meses, incluimos vídeos y 3D en cada ejercicio, temporizador nativo en segundo plano, calculadoras deportivas e IA, todo sin cobrarte 10 € a 15 € mensuales.'
  },
  {
    category: 'training',
    categoryLabel: 'Entrenamiento y Rutinas',
    question: '¿Cómo funciona el modo entrenador y asesoría personal?',
    answer: 'Si trabajas con un entrenador personal registrado en Pro Fitness Glass, puedes vincular tu cuenta con él mediante un código o invitación. Tu entrenador podrá asignarte rutinas personalizadas, monitorizar tus cargas en directo y darte feedback sobre tu evolución de forma totalmente confidencial.'
  },
  {
    category: 'tech',
    categoryLabel: 'Android y Tecnología',
    question: '¿Se puede utilizar la aplicación sin conexión a internet (offline)?',
    answer: 'Sí. Gracias a la tecnología Progressive Web App (PWA) y el almacenamiento local seguro de datos, puedes abrir la aplicación y consultar tus rutinas guardadas incluso si estás en un sótano o sala de pesas con poca cobertura.'
  },
  {
    category: 'general',
    categoryLabel: 'General y Gratuidad',
    question: '¿Quién ha desarrollado Pro Fitness Glass y cuál es el contacto oficial?',
    answer: `Pro Fitness Glass ha sido creada y desarrollada de forma independiente por Dylan Jesús Suárez Falcón, con la misión de democratizar la salud deportiva. Puedes contactar con soporte desde la plataforma o por correo en ${supportEmail}.`
  }
];

const CATEGORY_TABS = [
  { value: 'all', label: 'Todas', icon: FaLayerGroup },
  { value: 'general', label: 'General', icon: FaBolt },
  { value: 'training', label: 'Entreno', icon: FaDumbbell },
  { value: 'tech', label: 'Nutri e IA', icon: FaMicrochip },
  { value: 'security', label: 'Seguridad', icon: FaShieldHalved },
];

export default function FAQPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [openQuestions, setOpenQuestions] = useState(() => new Set([FAQ_DATA[0].question, FAQ_DATA[1].question]));

  const handleBack = () => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(isAuthenticated ? '/dashboard' : '/');
    }
  };

  const toggleAccordion = (question) => {
    setOpenQuestions((prev) => {
      const next = new Set(prev);
      if (next.has(question)) next.delete(question);
      else next.add(question);
      return next;
    });
  };

  const filteredFAQs = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    return FAQ_DATA.filter((faq) => {
      const matchCategory = selectedCategory === 'all' || faq.category === selectedCategory;
      const matchQuery =
        !query ||
        faq.question.toLowerCase().includes(query) ||
        faq.answer.toLowerCase().includes(query) ||
        faq.categoryLabel.toLowerCase().includes(query);
      return matchCategory && matchQuery;
    });
  }, [searchQuery, selectedCategory]);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_DATA.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer
      }
    }))
  };

  const glassCardClass =
    'landing-liquid-glass app-lg-specular-card rounded-[24px] border border-glass-border bg-bg-secondary/45';

  return (
    <div
      className="landing-page fixed inset-0 z-50 bg-bg-primary text-text-primary overflow-y-auto overflow-x-hidden custom-scrollbar"
      style={{ WebkitOverflowScrolling: 'touch' }}
    >
      <Helmet>
        <title>Preguntas Frecuentes (FAQ) sobre Pro Fitness Glass | Dudas y Respuestas Oficiales</title>
        <meta
          name="description"
          content="Respuestas oficiales a todas las dudas sobre Pro Fitness Glass: gratuidad, rutinas ilimitadas, app Android en Play Store, IA Synapse, cálculo de 1RM y sincronización en la nube."
        />
        <meta
          name="keywords"
          content="faq pro fitness glass, preguntas frecuentes gimnasio app, pro fitness glass gratis o pago, como funciona pro fitness glass, descargar pro fitness glass android, tracker fitness gratis"
        />
        <link rel="canonical" href="https://profitnessglass.es/faq" />
        <link rel="alternate" hrefLang="es" href="https://profitnessglass.es/faq" />
        <link rel="alternate" hrefLang="x-default" href="https://profitnessglass.es/faq" />
        <meta property="og:title" content="Preguntas Frecuentes (FAQ) — Pro Fitness Glass" />
        <meta
          property="og:description"
          content="Todo lo que necesitas saber sobre la plataforma libre de gimnasio, nutrición y sobrecarga progresiva Pro Fitness Glass."
        />
        <meta property="og:url" content="https://profitnessglass.es/faq" />
        <meta property="og:type" content="website" />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      {/* Halo ambiental estático ultra-ligero (sin blur) */}
      <div
        className="pointer-events-none fixed inset-0 z-0"
        aria-hidden="true"
        style={{
          backgroundImage:
            'radial-gradient(ellipse 65% 32% at 50% 0%, var(--color-accent-transparent), transparent 72%)',
        }}
      />

      {/* Cabecera sticky Liquid Glass (Glisse) */}
      <header
        className="sticky top-0 z-30 border-b border-glass-border bg-bg-primary/85 backdrop-blur-xl"
        style={{ paddingTop: 'var(--safe-top, env(safe-area-inset-top, 0px))' }}
      >
        <div className="w-full max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LiquidGlassBackButton
              size="md"
              onClick={handleBack}
              data-glisse-refraction="off"
            />
            <Link to="/" className="flex items-center gap-2 min-w-0">
              <img
                src="/icons/icon-96.png"
                alt="Pro Fitness Glass"
                className="w-8 h-8 rounded-xl object-contain shrink-0"
              />
              <span className="text-sm sm:text-base font-extrabold tracking-tight truncate text-text-primary">
                Pro Fitness Glass
              </span>
            </Link>
          </div>

          <nav aria-label="Navegación principal de FAQ" className="hidden md:flex items-center gap-2">
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => navigate('/sobre-nosotros')}
              className="app-lg-news-pill !min-h-[36px] !rounded-full !px-4 !text-xs !font-semibold !text-text-secondary hover:!text-text-primary inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FaCircleInfo size={12} className="opacity-80" />
              <span>¿Quiénes Somos?</span>
            </Button>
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
          </nav>

          <Button
            type="button"
            variant="filled"
            tint="var(--color-accent)"
            size="sm"
            data-glisse-refraction="off"
            onClick={() => navigate(isAuthenticated ? '/dashboard' : '/register')}
            className="app-lg-accent-cta !min-h-[36px] !rounded-full !px-4 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] whitespace-nowrap shrink-0"
          >
            {isAuthenticated ? 'Mi Panel' : (
              <>
                <span className="sm:hidden">Empezar</span>
                <span className="hidden sm:inline">Crear Cuenta</span>
              </>
            )}
          </Button>
        </div>
      </header>

      <div className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14 pb-6">
        {/* Encabezado */}
        <header className="text-center mb-8 sm:mb-10">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-accent/12 border border-accent/25 text-accent font-bold text-[11px] sm:text-xs uppercase tracking-wider mb-4">
            <FaCircleQuestion size={13} />
            <span>Centro de Ayuda y Respuestas Oficiales</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-text-primary tracking-tight leading-tight text-balance mb-4">
            Preguntas Frecuentes (FAQ)
          </h1>

          <p className="max-w-2xl mx-auto text-sm sm:text-base text-text-secondary leading-relaxed text-pretty">
            Encuentra respuestas claras sobre el funcionamiento de Pro Fitness Glass, nuestra política de gratuidad, herramientas científicas y características técnicas.
          </p>
        </header>

        {/* Buscador Glisse (mismo patrón probado que Noticias) */}
        <div className="max-w-2xl mx-auto mb-5">
          <SearchField
            size="lg"
            value={searchQuery}
            onValueChange={setSearchQuery}
            placeholder="Buscar duda (ej: gratis, temporizador, 1RM, Android, rutinas...)"
            aria-label="Buscar preguntas frecuentes"
            icon={<FaMagnifyingGlass className="text-xs text-text-tertiary" />}
            className="app-lg-news-search w-full"
          />
          {searchQuery.trim() && (
            <p className="text-xs font-semibold text-text-secondary mt-2 px-1 text-center">
              {filteredFAQs.length} resultado{filteredFAQs.length === 1 ? '' : 's'} para «{searchQuery.trim()}»
            </p>
          )}
        </div>

        {/* Pestañas deslizantes Glisse (TabBar) */}
        <div className="mb-8">
          <GlassSegmentedTabs
            scrollable
            preset="categories"
            size="lg"
            ariaLabel="Categorías de preguntas frecuentes"
            value={selectedCategory}
            onChange={setSelectedCategory}
            items={CATEGORY_TABS}
          />
        </div>

        {/* Lista de Acordeones (Liquid Glass ligero sin backdrop-blur por tarjeta) */}
        {filteredFAQs.length === 0 ? (
          <div className={`${glassCardClass} p-8 sm:p-10 text-center my-8`}>
            <FaCircleQuestion size={32} className="mx-auto text-text-tertiary mb-3" />
            <h3 className="text-base font-bold text-text-primary mb-1">
              No encontramos preguntas para esa búsqueda
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary mb-4">
              Prueba con palabras como «gratis», «rutinas», «1RM», «Android» o borra el filtro.
            </p>
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="app-lg-news-pill !min-h-[38px] !rounded-full !px-5 !text-xs !font-bold !text-text-primary"
            >
              Mostrar todas
            </Button>
          </div>
        ) : (
          <div className="space-y-3 mb-12">
            {filteredFAQs.map((faq) => {
              const isOpen = openQuestions.has(faq.question);
              return (
                <article
                  key={faq.question}
                  className={`${glassCardClass} overflow-hidden transition-colors duration-150 ${
                    isOpen ? '!border-accent/40' : 'hover:!border-glass-border'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleAccordion(faq.question)}
                    aria-expanded={isOpen}
                    className="w-full p-4 sm:p-5 text-left flex items-center justify-between gap-4 outline-none select-none cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                          isOpen ? 'bg-accent' : 'bg-accent/55'
                        }`}
                      />
                      <h2 className="text-sm sm:text-base font-bold text-text-primary tracking-tight leading-snug">
                        {faq.question}
                      </h2>
                    </div>
                    <span
                      className={`w-8 h-8 rounded-full bg-black/5 dark:bg-white/[0.06] border border-glass-border flex items-center justify-center shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-accent' : 'text-text-secondary'
                      }`}
                    >
                      <FaChevronDown size={12} />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-3 text-xs sm:text-sm text-text-secondary leading-relaxed border-t border-glass-border/60">
                      <p className="text-pretty">{faq.answer}</p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}

        {/* Caja de ayuda adicional */}
        <section className={`${glassCardClass} p-7 sm:p-10 text-center`}>
          <div className="w-12 h-12 rounded-2xl bg-accent/15 border border-accent/25 text-accent flex items-center justify-center mx-auto mb-4">
            <FaCircleQuestion size={20} />
          </div>
          <h2 className="text-xl sm:text-3xl font-black text-text-primary tracking-tight text-balance mb-2.5">
            ¿Tienes alguna otra duda o propuesta?
          </h2>
          <p className="text-xs sm:text-sm text-text-secondary max-w-lg mx-auto mb-7 leading-relaxed text-pretty">
            Pro Fitness Glass está en evolución constante y escuchamos directamente a nuestra comunidad de atletas para seguir añadiendo mejoras.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              data-glisse-refraction="off"
              onClick={() => navigate('/sobre-nosotros')}
              className="app-lg-accent-cta w-full sm:w-auto !min-h-[46px] !rounded-full !px-6 !text-xs sm:!text-sm !font-extrabold !text-[var(--btn-accent-text,#09090b)] justify-center"
            >
              Conocer al Creador y Misión
            </Button>
            <Button
              type="button"
              variant="glass"
              data-glisse-refraction="off"
              onClick={() => navigate(isAuthenticated ? '/support' : '/login')}
              className="app-lg-news-pill w-full sm:w-auto !min-h-[46px] !rounded-full !px-6 !text-xs sm:!text-sm !font-bold !text-text-primary justify-center"
            >
              Contactar Soporte
            </Button>
          </div>
        </section>

        <PublicPageFooter />
      </div>
    </div>
  );
}
