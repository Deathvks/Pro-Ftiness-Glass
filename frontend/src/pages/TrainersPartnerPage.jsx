/* frontend/src/pages/TrainersPartnerPage.jsx */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from 'glisse';
import {
  FaArrowRight,
  FaChartLine,
  FaComments,
  FaDumbbell,
  FaHeartPulse,
  FaMobileScreenButton,
  FaShieldHalved,
  FaArrowTrendUp,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import PublicPageFooter from '../components/PublicPageFooter';
import PartnerContactForm from '../components/PartnerContactForm';
import PartnerBadge3D from '../components/PartnerBadge3D';
import useAppStore from '../store/useAppStore';
import entrenadoresHero from '../assets/partners/entrenadores-hero.jpg';
import './PartnerGallery.css';

export default function TrainersPartnerPage() {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((state) => state.isAuthenticated);

  const handleBack = () => {
    if (window.history.length > 1) navigate(-1);
    else navigate(isAuthenticated ? '/dashboard' : '/');
  };

  const scrollToContact = (e) => {
    e?.preventDefault?.();
    document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': 'https://profitnessglass.es/entrenadores#webpage',
        url: 'https://profitnessglass.es/entrenadores',
        name: 'Entrenadores Personales y Gimnasios — Pro Fitness Glass',
        description:
          'Únete a Pro Fitness Glass como entrenador personal o gimnasio. Escala tu cartera de clientes con panel de gestión, rutinas con vídeo, seguimiento real y chat directo.',
        inLanguage: 'es',
      },
      {
        '@type': 'Service',
        name: 'Plataforma para Entrenadores Personales — Pro Fitness Glass',
        provider: {
          '@type': 'Organization',
          name: 'Pro Fitness Glass',
          url: 'https://profitnessglass.es',
        },
        serviceType: 'Software de gestión de clientes y asesoría fitness online',
        areaServed: 'ES',
      },
    ],
  };

  const galleryTiles = [
    {
      cls: 'pfg-tile--accent',
      iconCls: 'bg-black/10',
      eyebrow: '01 · ESCALABILIDAD',
      title: 'Sin techos para crecer',
      desc: 'Pasa de unos pocos alumnos a gestionar decenas o cientos en Web, Android e iOS/PWA, olvidándote de PDFs y hojas de cálculo.',
      icon: <FaArrowTrendUp size={18} />,
    },
    {
      cls: 'pfg-tile--surface',
      iconCls: 'bg-black/5 dark:bg-white/10 text-accent',
      eyebrow: '02 · ADHERENCIA',
      title: 'Fácil de verdad para tu cliente',
      desc: 'Interfaz limpia y táctil: registran series, descansos, peso corporal y comidas en segundos, así que siguen el plan sin fricción.',
      icon: <FaMobileScreenButton size={18} />,
    },
    {
      cls: 'pfg-tile--accent-soft',
      iconCls: 'bg-black/5 dark:bg-white/10 text-accent',
      eyebrow: '03 · COMPROMISO',
      title: 'Hecha con criterio real',
      desc: 'Actualizamos la app cada semana junto a atletas y entrenadores: vídeos biomecánicos, descansos fiables y datos de progreso claros.',
      icon: <FaShieldHalved size={18} />,
    },
  ];

  const missions = [
    {
      num: 'Misión 01',
      badge: { icon: <FaDumbbell size={18} />, tone: 'emerald', motion: 'tilt', shape: 'squircle', delay: 0 },
      title: 'Diseña y asigna rutinas con vídeo',
      text: 'Crea plantillas propias y envíalas en un toque con ejercicios reales, demostraciones en vídeo, descansos ajustados y notas técnicas.',
    },
    {
      num: 'Misión 02',
      badge: { icon: <FaChartLine size={18} />, tone: 'sky', motion: 'bob', shape: 'circle', delay: -1.1 },
      title: 'Supervisa su evolución real',
      text: 'Consulta pesos, repeticiones, nuevos récords (PRs), constancia semanal y adherencia nutricional desde tu panel de entrenador.',
    },
    {
      num: 'Misión 03',
      badge: { icon: <FaComments size={18} />, tone: 'violet', motion: 'swing', shape: 'squircle', delay: -2.2 },
      title: 'Cercanía real en Asesoría',
      text: 'Resuelve dudas, ajusta cargas y motiva a cada alumno desde el chat integrado en la propia plataforma, sin mezclar tu WhatsApp personal.',
    },
    {
      num: 'Misión 04',
      badge: { icon: <FaHeartPulse size={18} />, tone: 'amber', motion: 'orbit', shape: 'circle', delay: -0.7 },
      title: 'Entrenamiento, nutrición y hábitos',
      text: 'Integra fuerza, cardio, agua, creatina y objetivos de macros en un solo espacio para resultados medibles y duraderos.',
    },
  ];

  return (
    <div className="pfg-gallery-page fixed inset-0 z-50 overflow-y-auto overflow-x-hidden no-scrollbar">
      <Helmet>
        <title>Entrenadores Personales y Gimnasios | Pro Fitness Glass</title>
        <meta
          name="description"
          content="Colabora como entrenador personal o gimnasio: gestiona clientes, asigna rutinas con vídeo, sigue su progreso y escala tu asesoría."
        />
        <link rel="canonical" href="https://profitnessglass.es/entrenadores" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Roboto+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <meta property="og:title" content="Entrenadores Personales y Gimnasios | Pro Fitness Glass" />
        <meta
          property="og:description"
          content="Escala tu asesoría fitness con una app editorial, escalable y fácil para tus clientes. Sin PDFs ni Excel."
        />
        <meta property="og:url" content="https://profitnessglass.es/entrenadores" />
        <meta property="og:image" content="https://profitnessglass.es/og-entrenadores.jpg" />
        <meta property="og:image:secure_url" content="https://profitnessglass.es/og-entrenadores.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Entrenadores Personales y Gimnasios — Pro Fitness Glass" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Entrenadores Personales y Gimnasios | Pro Fitness Glass" />
        <meta name="twitter:description" content="Escala tu asesoría fitness con una app editorial, escalable y fácil para tus clientes. Sin PDFs ni Excel." />
        <meta name="twitter:image" content="https://profitnessglass.es/og-entrenadores.jpg" />
        <meta name="twitter:image:alt" content="Entrenadores Personales y Gimnasios — Pro Fitness Glass" />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      {/* Navbar Liquid Glass */}
      <header className="sticky top-0 z-30 border-b border-glass-border bg-bg-primary/92 backdrop-blur-2xl">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <LiquidGlassBackButton
              size="md"
              onClick={handleBack}
              data-glisse-refraction="off"
            />
            <Link to="/" className="flex items-center gap-2 min-w-0">
              <img src="/icons/icon-96.png" alt="Pro Fitness Glass" className="w-7 h-7 rounded-lg shrink-0" />
              <span className="text-sm sm:text-base font-bold tracking-tight truncate text-text-primary">
                Pro Fitness Glass
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="glass"
              size="sm"
              data-glisse-refraction="off"
              onClick={() => navigate('/tiendas-nutricion')}
              className="hidden sm:inline-flex !rounded-full !px-3.5 !py-1.5 !text-xs !font-semibold !text-text-primary"
            >
              Tiendas y Nutrición
            </Button>
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              size="sm"
              data-glisse-refraction="off"
              onClick={scrollToContact}
              className="!rounded-full !px-4 !py-1.5 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] whitespace-nowrap"
            >
              Contactar
            </Button>
          </div>
        </div>
      </header>

      <main className="!h-auto w-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-10 space-y-16 sm:space-y-24">
        {/* Hero fotográfico full-card estilo galería */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 min-h-[460px] sm:min-h-[540px] flex items-end">
          <img
            src={entrenadoresHero}
            alt="Entrenador personal guiando a un atleta con mancuernas en un gimnasio moderno"
            className="absolute inset-0 w-full h-full object-cover object-right"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(9,10,11,0.92) 0%, rgba(9,10,11,0.78) 44%, rgba(9,10,11,0.22) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(9,10,11,0.12) 0%, rgba(9,10,11,0.0) 40%, rgba(9,10,11,0.88) 100%)',
            }}
          />

          <div className="relative z-10 max-w-2xl p-7 sm:p-12 space-y-5">
            <span className="pfg-mono inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/12 border border-white/15 backdrop-blur-md text-[10px] sm:text-[11px] font-medium text-[#f5f5f7]">
              Programa para entrenadores y gimnasios
            </span>

            <h1 className="pfg-serif text-4xl sm:text-6xl lg:text-[68px] text-white">
              <span className="italic text-accent">Escala</span> tu asesoría con cercanía real
            </h1>

            <p className="text-sm sm:text-lg text-[#cacace] leading-relaxed max-w-xl font-light">
              Pro Fitness Glass nace para hacer accesible el entrenamiento bien hecho. Unimos una
              experiencia visual cuidada, escalabilidad real y herramientas directas para que
              acompañes a más clientes sin perder el toque humano.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button
                type="button"
                variant="filled"
                tint="#ffffff"
                data-glisse-refraction="off"
                onClick={scrollToContact}
                className="!rounded-full !px-6 !py-3 !text-sm !font-bold !text-black inline-flex items-center gap-2"
              >
                <span>Quiero colaborar</span>
                <FaArrowRight size={12} />
              </Button>
              <Button
                type="button"
                variant="glass"
                data-glisse-refraction="off"
                onClick={() => navigate('/sobre-nosotros')}
                className="!rounded-full !px-6 !py-3 !text-sm !font-semibold !text-white"
              >
                Nuestra misión
              </Button>
            </div>
          </div>
        </section>

        {/* 3 paneles cromáticos (estilo Origin Financial) */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="pfg-mono text-[11px] text-text-secondary">
              Por qué Pro Fitness Glass
            </p>
            <h2 className="pfg-serif text-3xl sm:text-5xl text-text-primary">
              Tecnología <span className="italic text-accent">silenciosa</span> para buenos entrenadores
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {galleryTiles.map((tile) => (
              <div key={tile.title} className={`pfg-tile ${tile.cls} flex flex-col justify-between gap-8 min-h-[260px]`}>
                <div className="flex items-center justify-between gap-3">
                  <span className="pfg-mono text-[10px] opacity-80">{tile.eyebrow}</span>
                  <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${tile.iconCls}`}>
                    {tile.icon}
                  </div>
                </div>
                <div className="space-y-2.5">
                  <h3 className="pfg-serif text-[30px] sm:text-[34px] leading-[1.0]">{tile.title}</h3>
                  <p className="text-sm leading-relaxed opacity-85 font-light">{tile.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Panel invertido del tema activo — prueba y oportunidad */}
        <section className="pfg-tile pfg-tile--inverted">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="pfg-mono text-[10px] opacity-60">Alcance y oportunidad</p>
              <h2 className="pfg-serif text-3xl sm:text-5xl">
                Una base <span className="italic">sólida</span> para llegar a más metas
              </h2>
              <p className="text-sm opacity-75 leading-relaxed">
                Cada semana mejoramos rendimiento, adherencia y herramientas de seguimiento para que
                tus alumnos entrenen mejor y tú puedas crecer con tranquilidad.
              </p>
            </div>
            <div className="lg:col-span-7 grid grid-cols-2 gap-4 sm:gap-6">
              {[
                { val: '113+', lbl: 'Ejercicios con vídeo' },
                { val: 'Multi', lbl: 'Web, Android e iOS' },
                { val: '0 €', lbl: 'Entrada para clientes' },
                { val: '24/7', lbl: 'Seguimiento en directo' },
              ].map((stat) => (
                <div key={stat.lbl} className="p-4 sm:p-5 rounded-2xl pfg-tile--inverted-stat">
                  <div className="pfg-serif text-3xl sm:text-5xl">{stat.val}</div>
                  <p className="pfg-mono text-[10px] opacity-70 mt-2">{stat.lbl}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tu misión en la app */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <p className="pfg-mono text-[11px] text-text-secondary">Tu rol en la plataforma</p>
              <h2 className="pfg-serif text-3xl sm:text-5xl text-text-primary">
                Tu misión dentro de la app
              </h2>
            </div>
            <p className="text-sm text-text-secondary max-w-sm leading-relaxed">
              La tecnología quita el trabajo repetitivo; tú aportas el criterio, la técnica y el acompañamiento humano.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {missions.map((m) => (
              <div key={m.title} className="pfg-tile pfg-tile--surface pfg-mission-card flex items-start gap-5">
                <PartnerBadge3D {...m.badge} />
                <div className="space-y-1.5 min-w-0">
                  <span className="pfg-mono text-[10px] text-text-secondary block">{m.num}</span>
                  <h3 className="text-lg font-bold tracking-tight text-text-primary">{m.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{m.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Cross-link editorial */}
        <section className="pfg-tile pfg-tile--accent-soft flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <span className="pfg-mono text-[10px] text-accent">También abierto</span>
            <h3 className="pfg-serif text-2xl sm:text-4xl text-text-primary">
              ¿Tienes tienda de nutrición o consulta?
            </h3>
            <p className="text-sm text-text-secondary leading-relaxed">
              Descubre nuestro programa de códigos de referido, visibilidad por objetivo y colaboraciones honestas.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0 self-start sm:self-auto">
            <Button
              type="button"
              variant="glass"
              data-glisse-refraction="off"
              onClick={() => navigate('/tiendas-ropa')}
              className="!rounded-full !px-5 !py-3 !text-xs !font-bold !text-text-primary shrink-0"
            >
              Ropa deportiva
            </Button>
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              data-glisse-refraction="off"
              onClick={() => navigate('/tiendas-nutricion')}
              className="!rounded-full !px-6 !py-3 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] shrink-0 inline-flex items-center gap-2"
            >
              <span>Ver tiendas y nutrición</span>
              <FaArrowRight size={11} />
            </Button>
          </div>
        </section>

        {/* Formulario */}
        <PartnerContactForm
          partnerType="trainer"
          title="Hablemos de tu proyecto"
          subtitle="Cuéntanos cómo trabajas y cuántos clientes gestionas. Te responderemos personalmente para activar tu acceso."
          organizationLabel="Gimnasio o proyecto"
          organizationPlaceholder="Ej: Studio Fit / Asesoría online"
          interests={[
            'Entrenador personal online',
            'Entrenador presencial',
            'Gimnasio o centro',
            'Alianza / Contenido',
          ]}
          messagePlaceholder="Cuéntanos tu especialidad, número aproximado de clientes y qué te gustaría escalar con Pro Fitness Glass..."
        />
      </main>

      <PublicPageFooter />
    </div>
  );
}
