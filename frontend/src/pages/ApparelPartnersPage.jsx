/* frontend/src/pages/ApparelPartnersPage.jsx */
import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { Button } from 'glisse';
import {
  FaArrowRight,
  FaArrowTrendUp,
  FaBagShopping,
  FaBullseye,
  FaDumbbell,
  FaShieldHalved,
  FaShirt,
  FaTag,
  FaUsers,
} from 'react-icons/fa6';
import LiquidGlassBackButton from '../components/LiquidGlassBackButton';
import PublicPageFooter from '../components/PublicPageFooter';
import PartnerContactForm from '../components/PartnerContactForm';
import PartnerBadge3D from '../components/PartnerBadge3D';
import useAppStore from '../store/useAppStore';
import ropaHero from '../assets/partners/ropa-hero.jpg';
import './PartnerGallery.css';

const FAQ_ITEMS = [
  {
    q: '¿Qué tipo de tiendas o marcas pueden colaborar?',
    a: 'Colaboramos con tiendas físicas locales, ecommerce de ropa deportiva, marcas de gymwear y tiendas de equipamiento o accesorios de fuerza (straps, cinturones, muñequeras, bandas, magnesio o calzado).',
  },
  {
    q: '¿Cómo funciona un código de referido o descuento?',
    a: 'Creamos una ventaja exclusiva para la comunidad de Pro Fitness Glass con un código propio o enlace medible. Así sabes exactamente cuántas visitas y ventas genera la colaboración.',
  },
  {
    q: '¿Tiene coste fijo empezar a colaborar?',
    a: 'Podemos plantear acuerdos flexibles: descuentos para usuarios, modelo de referido por resultados, packs de lanzamiento o visibilidad en web y redes sociales según el tamaño de tu tienda.',
  },
  {
    q: '¿Mis datos del formulario están protegidos?',
    a: 'Sí. El formulario cuenta con protección anti-bots Cloudflare Turnstile, límite de envíos, validación estricta en servidor y solo usamos tus datos para responder a tu propuesta conforme a nuestra Política de Privacidad.',
  },
];

export default function ApparelPartnersPage() {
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
        '@id': 'https://profitnessglass.es/tiendas-ropa#webpage',
        url: 'https://profitnessglass.es/tiendas-ropa',
        name: 'Tiendas de Ropa Deportiva y Equipamiento — Pro Fitness Glass',
        description:
          'Colabora con Pro Fitness Glass como tienda de ropa deportiva, marca de gymwear o equipamiento fitness. Códigos de referido, drops exclusivos y visibilidad ante atletas activos.',
        inLanguage: 'es',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Inicio', item: 'https://profitnessglass.es/' },
          { '@type': 'ListItem', position: 2, name: 'Ropa deportiva y equipamiento', item: 'https://profitnessglass.es/tiendas-ropa' },
        ],
      },
      {
        '@type': 'Service',
        name: 'Alianzas para Tiendas de Ropa Deportiva y Equipamiento — Pro Fitness Glass',
        provider: {
          '@type': 'Organization',
          name: 'Pro Fitness Glass',
          url: 'https://profitnessglass.es',
        },
        serviceType: 'Programa de afiliados, códigos de descuento y colaboración para ropa deportiva y material de entrenamiento',
        areaServed: 'ES',
      },
      {
        '@type': 'FAQPage',
        mainEntity: FAQ_ITEMS.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };

  const galleryTiles = [
    {
      cls: 'pfg-tile--accent',
      iconCls: 'bg-black/10',
      eyebrow: '01 · COMUNIDAD ACTIVA',
      title: 'Gente que entrena de verdad',
      desc: 'Usuarios que van al gimnasio cada semana, registran cargas, siguen su progreso y renuevan ropa técnica y accesorios con frecuencia.',
      icon: <FaBullseye size={18} />,
    },
    {
      cls: 'pfg-tile--surface',
      iconCls: 'bg-black/5 dark:bg-white/10 text-accent',
      eyebrow: '02 · CÓDIGOS MEDIBLES',
      title: 'Ventajas claras y reales',
      desc: 'Descuentos exclusivos para la comunidad con códigos o enlaces propios para medir cada clic y venta sin letra pequeña.',
      icon: <FaTag size={18} />,
    },
    {
      cls: 'pfg-tile--accent-soft',
      iconCls: 'bg-black/5 dark:bg-white/10 text-accent',
      eyebrow: '03 · ESCALABLE',
      title: 'Tienda local o ecommerce',
      desc: 'Funciona tanto para comercios de barrio y boutiques fitness como para marcas online que envían a toda España.',
      icon: <FaArrowTrendUp size={18} />,
    },
  ];

  const formats = [
    {
      num: 'Formato 01',
      badge: { icon: <FaTag size={18} />, tone: 'emerald', motion: 'swing', shape: 'squircle', delay: 0 },
      title: 'Códigos de descuento y referidos',
      text: 'Ofrece un beneficio directo a atletas de Pro Fitness Glass en camisetas, shorts, mallas, sudaderas o colecciones técnicas.',
    },
    {
      num: 'Formato 02',
      badge: { icon: <FaDumbbell size={18} />, tone: 'sky', motion: 'tilt', shape: 'circle', delay: -1.4 },
      title: 'Accesorios y material de fuerza',
      text: 'Destaca straps, cinturones, muñequeras, rodilleras, bandas elásticas o mochilas justo donde la comunidad busca mejorar su entrenamiento.',
    },
    {
      num: 'Formato 03',
      badge: { icon: <FaShirt size={18} />, tone: 'cyan', motion: 'bob', shape: 'squircle', delay: -2.0 },
      title: 'Drops y lanzamientos conjuntos',
      text: 'Acompañamos tus nuevas colecciones, ediciones limitadas o campañas de temporada con menciones limpias en web, app y redes sociales.',
    },
    {
      num: 'Formato 04',
      badge: { icon: <FaUsers size={18} />, tone: 'amber', motion: 'orbit', shape: 'circle', delay: -0.8 },
      title: 'Sorteos y retos de comunidad',
      text: 'Impulsa el reconocimiento de tu marca premiando a los atletas más constantes dentro de los retos mensuales de la plataforma.',
    },
  ];

  return (
    <div className="pfg-gallery-page fixed inset-0 z-50 overflow-y-auto overflow-x-hidden no-scrollbar">
      <Helmet>
        <title>Tiendas de Ropa Deportiva y Equipamiento | Pro Fitness Glass</title>
        <meta
          name="description"
          content="Alíate con Pro Fitness Glass como tienda de ropa deportiva, marca de gymwear o equipamiento fitness. Códigos exclusivos, drops y alcance real ante atletas activos."
        />
        <link rel="canonical" href="https://profitnessglass.es/tiendas-ropa" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=Roboto+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
        <meta property="og:title" content="Tiendas de Ropa Deportiva y Equipamiento | Pro Fitness Glass" />
        <meta
          property="og:description"
          content="Códigos de referido, lanzamientos conjuntos y visibilidad honesta ante atletas que entrenan cada semana."
        />
        <meta property="og:url" content="https://profitnessglass.es/tiendas-ropa" />
        <meta property="og:image" content="https://profitnessglass.es/og-tiendas-ropa.jpg" />
        <meta property="og:image:secure_url" content="https://profitnessglass.es/og-tiendas-ropa.jpg" />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta property="og:image:alt" content="Tiendas de Ropa Deportiva y Equipamiento — Pro Fitness Glass" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Tiendas de Ropa Deportiva y Equipamiento | Pro Fitness Glass" />
        <meta
          name="twitter:description"
          content="Códigos de referido, lanzamientos conjuntos y visibilidad honesta ante atletas que entrenan cada semana."
        />
        <meta name="twitter:image" content="https://profitnessglass.es/og-tiendas-ropa.jpg" />
        <meta name="twitter:image:alt" content="Tiendas de Ropa Deportiva y Equipamiento — Pro Fitness Glass" />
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
              Nutrición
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
        {/* Hero editorial con fotografía de ropa técnica y accesorios */}
        <section className="relative overflow-hidden rounded-[30px] border border-white/10 min-h-[460px] sm:min-h-[540px] flex items-end">
          <img
            src={ropaHero}
            alt="Ropa deportiva técnica en negro y verde esmeralda, shorts, straps de levantamiento y shaker sobre pizarra oscura"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(95deg, rgba(9,10,11,0.92) 0%, rgba(9,10,11,0.72) 48%, rgba(9,10,11,0.16) 100%)',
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
              Ropa deportiva y equipamiento
            </span>

            <h1 className="pfg-serif text-4xl sm:text-6xl lg:text-[68px] text-white">
              <span className="italic text-accent">Viste</span> a quien entrena cada semana
            </h1>

            <p className="text-sm sm:text-lg text-[#cacace] leading-relaxed max-w-xl font-light">
              Conectamos tiendas de ropa deportiva, marcas de gymwear y material de fuerza con una
              comunidad comprometida mediante códigos exclusivos, drops y colaboraciones honestas.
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
                <span>Hablar de colaboración</span>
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
              Visibilidad con criterio
            </p>
            <h2 className="pfg-serif text-3xl sm:text-5xl text-text-primary">
              Tu marca dentro del <span className="italic text-accent">gimnasio</span> real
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

        {/* Panel de métricas integrado con el tema */}
        <section className="pfg-tile pfg-tile--inverted">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-3">
              <p className="pfg-mono text-[10px] opacity-60">Presencia limpia y medible</p>
              <h2 className="pfg-serif text-3xl sm:text-5xl">
                Cada entreno es una <span className="italic">oportunidad</span> real
              </h2>
              <p className="text-sm opacity-75 leading-relaxed">
                Sin anuncios molestos ni banners genéricos: presentamos tiendas y marcas que de verdad
                aportan calidad, comodidad y durabilidad a quien levanta peso o entrena a diario.
              </p>
            </div>
            <div className="lg:col-span-6 grid grid-cols-2 gap-4">
              {[
                { val: 'Códigos', lbl: 'Referidos medibles' },
                { val: 'Drops', lbl: 'Lanzamientos propios' },
                { val: 'Multi', lbl: 'App, web y redes' },
                { val: '100%', lbl: 'Trato directo' },
              ].map((stat) => (
                <div key={stat.lbl} className="p-4 sm:p-5 rounded-2xl pfg-tile--inverted-stat">
                  <div className="pfg-serif text-3xl sm:text-4xl">{stat.val}</div>
                  <p className="pfg-mono text-[10px] opacity-70 mt-2">{stat.lbl}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Formatos de colaboración */}
        <section className="space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl space-y-2">
              <p className="pfg-mono text-[11px] text-text-secondary">Modelos flexibles</p>
              <h2 className="pfg-serif text-3xl sm:text-5xl text-text-primary">
                Cómo colaboramos con tu tienda
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-xs text-text-secondary">
              <FaShieldHalved className="text-accent" size={14} />
              <span>Sin banners invasivos · acuerdos transparentes</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {formats.map((f) => (
              <div key={f.title} className="pfg-tile pfg-tile--surface pfg-mission-card flex items-start gap-5">
                <PartnerBadge3D {...f.badge} />
                <div className="space-y-1.5 min-w-0">
                  <span className="pfg-mono text-[10px] text-text-secondary block">{f.num}</span>
                  <h3 className="text-lg font-bold tracking-tight text-text-primary">{f.title}</h3>
                  <p className="text-sm text-text-secondary leading-relaxed">{f.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Preguntas frecuentes (SEO + claridad) */}
        <section className="space-y-6">
          <div className="max-w-2xl space-y-2">
            <p className="pfg-mono text-[11px] text-text-secondary">Dudas habituales</p>
            <h2 className="pfg-serif text-3xl sm:text-4xl text-text-primary">
              Preguntas frecuentes
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {FAQ_ITEMS.map((item) => (
              <div key={item.q} className="pfg-tile pfg-tile--surface space-y-2">
                <h3 className="text-base font-bold tracking-tight text-text-primary flex items-start gap-2.5">
                  <FaBagShopping size={14} className="text-accent shrink-0 mt-1" />
                  <span>{item.q}</span>
                </h3>
                <p className="text-sm text-text-secondary leading-relaxed">{item.a}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Cross-link editorial a entrenadores y nutrición */}
        <section className="pfg-tile pfg-tile--accent-soft flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="space-y-1.5 max-w-xl">
            <span className="pfg-mono text-[10px] text-accent">Otros programas</span>
            <h3 className="pfg-serif text-2xl sm:text-4xl text-text-primary">
              ¿También llevas suplementación o entrenamiento?
            </h3>
            <p className="text-sm text-text-secondary leading-relaxed">
              Consulta nuestros espacios dedicados a tiendas de nutrición, nutricionistas y entrenadores personales.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <Button
              type="button"
              variant="glass"
              data-glisse-refraction="off"
              onClick={() => navigate('/tiendas-nutricion')}
              className="!rounded-full !px-5 !py-2.5 !text-xs !font-bold !text-text-primary"
            >
              Tiendas y nutrición
            </Button>
            <Button
              type="button"
              variant="filled"
              tint="var(--color-accent)"
              data-glisse-refraction="off"
              onClick={() => navigate('/entrenadores')}
              className="!rounded-full !px-5 !py-2.5 !text-xs !font-extrabold !text-[var(--btn-accent-text,#09090b)] inline-flex items-center gap-2"
            >
              <span>Entrenadores</span>
              <FaArrowRight size={11} />
            </Button>
          </div>
        </section>

        {/* Formulario seguro */}
        <PartnerContactForm
          partnerType="apparel"
          title="Propón una colaboración"
          subtitle="Cuéntanos si diriges una tienda física, ecommerce o marca de ropa/equipamiento deportivo y qué formato te interesa explorar."
          organizationLabel="Tienda o marca"
          organizationPlaceholder="Ej: IronWear Canarias / @tumarca"
          interests={[
            'Códigos de descuento / referido',
            'Ropa deportiva / Gymwear',
            'Equipamiento y accesorios',
            'Drop o sorteo conjunto',
          ]}
          messagePlaceholder="Cuéntanos qué productos vendes, si tienes tienda física u online y cómo te gustaría colaborar con Pro Fitness Glass..."
        />
      </main>

      <PublicPageFooter />
    </div>
  );
}
