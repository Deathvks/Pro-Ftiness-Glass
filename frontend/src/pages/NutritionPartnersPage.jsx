/* frontend/src/pages/NutritionPartnersPage.jsx */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from 'glisse';
import {
  FaArrowRight,
  FaBagShopping,
  FaBullseye,
  FaPercent,
  FaShieldHalved,
  FaTag,
  FaArrowTrendUp,
  FaUtensils,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import PublicPageFooter from '../components/PublicPageFooter';
import PartnerContactForm from '../components/PartnerContactForm';
import PartnerBadge3D from '../components/PartnerBadge3D';
import useAppStore from '../store/useAppStore';
import nutricionHero from '../assets/partners/nutricion-hero.jpg';
import './PartnerGallery.css';

export default function NutritionPartnersPage() {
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
        '@id': 'https://profitnessglass.es/tiendas-nutricion#webpage',
        url: 'https://profitnessglass.es/tiendas-nutricion',
        name: 'Tiendas de Nutrición y Nutricionistas — Pro Fitness Glass',
        description:
          'Colabora con Pro Fitness Glass como tienda de nutrición deportiva, marca de suplementos o nutricionista. Códigos de referido, descuentos exclusivos y alcance real ante usuarios activos.',
        inLanguage: 'es',
      },
      {
        '@type': 'Service',
        name: 'Alianzas para Tiendas de Nutrición y Nutricionistas — Pro Fitness Glass',
        provider: {
          '@type': 'Organization',
          name: 'Pro Fitness Glass',
          url: 'https://profitnessglass.es',
        },
        serviceType: 'Programa de afiliados, referidos y colaboración fitness y nutrición',
        areaServed: 'ES',
      },
    ],
  };

  const galleryTiles = [
    {
      cls: 'pfg-tile--accent',
      iconCls: 'bg-black/10',
      eyebrow: '01 · PÚBLICO ACTIVO',
      title: 'Gente que cuida su día a día',
      desc: 'Atletas que entrenan cada semana y registran calorías, proteína, creatina y agua con objetivos claros de hipertrofia o definición.',
      icon: <FaBullseye size={18} />,
    },
    {
      cls: 'pfg-tile--surface',
      iconCls: 'bg-black/5 dark:bg-white/10 text-accent',
      eyebrow: '02 · REFERIDOS',
      title: 'Códigos y ventajas reales',
      desc: 'Descuentos exclusivos para la comunidad de Pro Fitness Glass y códigos de referido claros para medir lo que funciona.',
      icon: <FaTag size={18} />,
    },
    {
      cls: 'pfg-tile--accent-soft',
      iconCls: 'bg-black/5 dark:bg-white/10 text-accent',
      eyebrow: '03 · ESCALABLE',
      title: 'Del barrio a todo el país',
      desc: 'Ideal tanto para tiendas locales como para ecommerce o marcas online que buscan crecimiento constante y honesto.',
      icon: <FaArrowTrendUp size={18} />,
    },
  ];

  const missions = [
    {
      num: 'Formato 01',
      badge: { icon: <FaTag size={18} />, tone: 'emerald', motion: 'swing', shape: 'squircle', delay: 0 },
      title: 'Códigos de referido exclusivos',
      text: 'Ofrece ventajas claras a los usuarios activos de la app en proteína, creatina, alimentación fitness o packs objetivo.',
    },
    {
      num: 'Formato 02',
      badge: { icon: <FaPercent size={17} />, tone: 'amber', motion: 'orbit', shape: 'circle', delay: -1.3 },
      title: 'Presencia ligada al hábito real',
      text: 'Conecta con el atleta justo cuando revisa su registro diario de comidas, agua, creatina o progreso mensual — sin banners invasivos.',
    },
    {
      num: 'Formato 03',
      badge: { icon: <FaUtensils size={18} />, tone: 'sky', motion: 'bob', shape: 'squircle', delay: -2.1 },
      title: 'Nutricionistas y dietistas',
      text: 'Usa una app ágil para tus pacientes (búsqueda, código de barras, hábitos en 1 toque y asistente por texto) y aporta contenido de valor.',
    },
    {
      num: 'Formato 04',
      badge: { icon: <FaBagShopping size={18} />, tone: 'violet', motion: 'tilt', shape: 'circle', delay: -0.9 },
      title: 'Campañas y lanzamientos conjuntos',
      text: 'Presenta nuevos productos, guías prácticas o packs estacionales a una comunidad comprometida con resultados reales.',
    },
  ];

  return (
    <div className="pfg-gallery-page fixed inset-0 z-50 overflow-y-auto overflow-x-hidden no-scrollbar">
      <Helmet>
        <title>Tiendas de Nutrición y Nutricionistas | Pro Fitness Glass</title>
        <meta
          name="description"
          content="Alíate con Pro Fitness Glass: códigos de referido y visibilidad ante atletas activos para tiendas de nutrición, marcas y nutricionistas."
        />
        <link rel="canonical" href="https://profitnessglass.es/tiendas-nutricion" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Roboto+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <meta property="og:title" content="Tiendas de Nutrición y Nutricionistas | Pro Fitness Glass" />
        <meta
          property="og:description"
          content="Códigos de referido, descuentos exclusivos y colaboraciones honestas con usuarios que entrenan y cuidan su nutrición cada día."
        />
        <meta property="og:url" content="https://profitnessglass.es/tiendas-nutricion" />
        <meta property="og:image" content="https://profitnessglass.es/og-tiendas-nutricion.jpg" />
        <meta property="og:image:secure_url" content="https://profitnessglass.es/og-tiendas-nutricion.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Tiendas de Nutrición y Nutricionistas — Pro Fitness Glass" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Tiendas de Nutrición y Nutricionistas | Pro Fitness Glass" />
        <meta name="twitter:description" content="Códigos de referido, descuentos exclusivos y colaboraciones honestas con usuarios que entrenan y cuidan su nutrición cada día." />
        <meta name="twitter:image" content="https://profitnessglass.es/og-tiendas-nutricion.jpg" />
        <meta name="twitter:image:alt" content="Tiendas de Nutrición y Nutricionistas — Pro Fitness Glass" />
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
              onClick={() => navigate('/entrenadores')}
              className="hidden sm:inline-flex !rounded-full !px-3.5 !py-1.5 !text-xs !font-semibold !text-text-primary"
            >
              Entrenadores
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
              Proponer alianza
            </Button>
          </div>
        </div>
      </header>

      <main className="!h-auto w-full max-w-[1200px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-10 space-y-16 sm:space-y-24">
        {/* Hero editorial con fotografía cálida */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 min-h-[460px] sm:min-h-[540px] flex items-end">
          <img
            src={nutricionHero}
            alt="Bowl equilibrado con pollo, aguacate, huevo y shaker minimalista sobre mesa de pizarra oscura"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(9,10,11,0.92) 0%, rgba(9,10,11,0.74) 46%, rgba(9,10,11,0.18) 100%)',
            }}
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(9,10,11,0.1) 0%, rgba(9,10,11,0.0) 40%, rgba(9,10,11,0.88) 100%)',
            }}
          />

          <div className="relative z-10 max-w-2xl p-7 sm:p-12 space-y-5">
            <span className="pfg-mono inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/12 border border-white/15 backdrop-blur-md text-[10px] sm:text-[11px] font-medium text-[#f5f5f7]">
              Tiendas de nutrición y nutricionistas
            </span>

            <h1 className="pfg-serif text-4xl sm:text-6xl lg:text-[68px] text-white">
              <span className="italic text-accent">Conecta</span> con quien vive la nutrición cada día
            </h1>

            <p className="text-sm sm:text-lg text-[#cacace] leading-relaxed max-w-xl font-light">
              Unimos una app rápida, visual y en crecimiento continuo con tiendas de suplementos,
              marcas y nutricionistas comprometidos con resultados reales y transparentes.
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
                <span>Hablar de referidos</span>
                <FaArrowRight size={12} />
              </Button>
              <Button
                type="button"
                variant="glass"
                data-glisse-refraction="off"
                onClick={() => navigate('/sobre-nosotros')}
                className="!rounded-full !px-6 !py-3 !text-sm !font-semibold !text-white"
              >
                Conocer la app
              </Button>
            </div>
          </div>
        </section>

        {/* 3 paneles cromáticos */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="pfg-mono text-[11px] text-text-secondary">
              Alianzas con sentido
            </p>
            <h2 className="pfg-serif text-3xl sm:text-5xl text-text-primary">
              Alcance <span className="italic text-accent">real</span>, sin publicidad invasiva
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

        {/* Panel invertido del tema activo — ecosistema diario */}
        <section className="pfg-tile pfg-tile--inverted">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <p className="pfg-mono text-[10px] opacity-60">Un hábito que se repite</p>
              <h2 className="pfg-serif text-3xl sm:text-5xl">
                Tu marca cerca de cada <span className="italic">objetivo</span>
              </h2>
              <p className="text-sm opacity-75 leading-relaxed">
                Cada vez que un usuario busca qué cenar, apunta su proteína o renueva su creatina,
                encuentra un ecosistema limpio y confiable. Solo colaboramos con proyectos alineados
                con la salud y la honestidad.
              </p>
            </div>
            <div className="lg:col-span-6 grid grid-cols-2 gap-4">
              {[
                { val: '1 toque', lbl: 'Hábitos diarios' },
                { val: 'IA', lbl: 'Comida por texto' },
                { val: 'Códigos', lbl: 'Referidos medibles' },
                { val: '100%', lbl: 'Transparencia' },
              ].map((stat) => (
                <div key={stat.lbl} className="p-4 sm:p-5 rounded-2xl pfg-tile--inverted-stat">
                  <div className="pfg-serif text-3xl sm:text-4xl">{stat.val}</div>
                  <p className="pfg-mono text-[10px] opacity-70 mt-2">{stat.lbl}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Tu misión y formatos */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <p className="pfg-mono text-[11px] text-text-secondary">Modelos flexibles</p>
              <h2 className="pfg-serif text-3xl sm:text-5xl text-text-primary">
                Tu misión dentro de la comunidad
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-xs text-text-secondary">
              <FaShieldHalved className="text-accent" size={14} />
              <span>Sin anuncios molestos · acuerdos claros</span>
            </div>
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

        {/* Cross-link editorial a entrenadores */}
        <section className="pfg-tile pfg-tile--accent-soft flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <span className="pfg-mono text-[10px] text-accent">Entrenamiento</span>
            <h3 className="pfg-serif text-2xl sm:text-4xl text-text-primary">
              ¿También entrenas clientes o llevas un gimnasio?
            </h3>
            <p className="text-sm text-text-secondary leading-relaxed">
              Tenemos un espacio pensado para escalar tu asesoría con rutinas en vídeo y control real del progreso.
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
              onClick={() => navigate('/entrenadores')}
              className="!rounded-full !px-6 !py-3 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] shrink-0 inline-flex items-center gap-2"
            >
              <span>Ver entrenadores</span>
              <FaArrowRight size={11} />
            </Button>
          </div>
        </section>

        {/* Formulario */}
        <PartnerContactForm
          partnerType="nutrition"
          title="Propón una colaboración"
          subtitle="Cuéntanos si eres tienda, marca o nutricionista y qué formato te interesa explorar (códigos de referido, descuentos, contenido o alianzas)."
          organizationLabel="Tienda, marca o consulta"
          organizationPlaceholder="Ej: Nutrición Canarias / @tuconsulta"
          interests={[
            'Códigos de referido',
            'Tienda de suplementos',
            'Nutricionista / Dietista',
            'Marca / Campaña conjunta',
          ]}
          messagePlaceholder="Cuéntanos un poco sobre tu catálogo o servicios, público al que te diriges y cómo te gustaría colaborar..."
        />
      </main>

      <PublicPageFooter />
    </div>
  );
}
