export const TUTORIAL_VIEW_MODES = [
  {
    id: 'all',
    label: 'Todas las vistas',
    badge: 'General',
    description: 'Explora todas las guías disponibles según tu perfil.',
  },
  {
    id: 'normal',
    label: 'Vista Normal',
    badge: 'Fuerza & Salud',
    description: 'Dashboard diario, rutinas, nutrición, progreso, comunidad y ajustes.',
  },
  {
    id: 'cardio',
    label: 'Modo Runner / Cardio',
    badge: 'Cardio & GPS',
    description: 'Km, ritmos, metas por disciplina, rutas GPS y cardio rápido.',
  },
  {
    id: 'trainer',
    label: 'Panel Entrenador',
    badge: 'Coach',
    roles: ['trainer', 'admin'],
    description: 'Gestión de clientes, seguimientos, asesorías y librería.',
  },
  {
    id: 'admin',
    label: 'Panel Admin',
    badge: 'Admin',
    roles: ['admin'],
    description: 'Administración global, usuarios, notificaciones y ciberseguridad.',
  },
];

export const getAllowedTutorialViewModes = (userRole) => {
  const role = String(userRole || 'user').toLowerCase().trim();
  return TUTORIAL_VIEW_MODES.filter((mode) => !mode.roles || mode.roles.includes(role));
};

export const APP_TUTORIALS = [
  {
    id: 'dashboard', title: 'Dashboard y rutina diaria', category: 'Empezar', icon: 'home', view: 'dashboard',
    description: 'Aprende a leer tu resumen, controlar la racha y acceder a tus entrenamientos y registros rápidos.',
    steps: [
      { title: 'Tu nivel y tu racha', element: '#tour-gamification', description: 'Consulta tu nivel, experiencia y racha actual. Mantén la actividad para conservarla.' },
      { title: 'Resumen semanal', element: '#tour-stats', description: 'Revisa de un vistazo tus sesiones, calorías y cumplimiento de objetivos.' },
      { title: 'Nutrición rápida', element: '#tour-nutrition', description: 'Entra al registro de comidas, agua y otros datos nutricionales.' },
      { title: 'Tus rutinas', element: '#tour-routines', description: 'Abre una rutina guardada y empieza una sesión de entrenamiento.' },
      { title: 'Cardio rápido', element: '#tour-quick-cardio', description: 'Inicia cardio sin tener que preparar una rutina de fuerza.' },
      { title: 'Peso corporal', element: '#tour-weight', description: 'Añade mediciones para consultar cómo cambia tu peso con el tiempo.' }
    ]
  },
  {
    id: 'routines', title: 'Rutinas y entrenamiento', category: 'Entrenamiento', icon: 'dumbbell', view: 'routines',
    description: 'Crea rutinas, encuentra ejercicios, usa plantillas y empieza a entrenar.',
    steps: [
      { title: 'Tus entrenamientos', element: null, description: 'Aquí organizas rutinas propias, plantillas y sesiones de cardio.' },
      { title: 'Secciones de rutinas', element: '#routines-tabs', description: 'Cambia entre Mis Rutinas, Ejercicios Manuales y, si eres administrador, Explorar.' },
      { title: 'Ejercicios Manuales', element: '#tutorial-routines-manual-exercises-tab', description: 'Aquí consultas ejercicios creados fuera del catálogo oficial. Puedes revisar sus registros, transferir el historial a otro ejercicio o eliminarlos.' },
      { title: 'Acciones principales', element: () => window.innerWidth < 768 ? '#routines-actions-mobile' : '#routines-actions-desktop', description: 'Desde aquí puedes crear una rutina o usar las herramientas disponibles.' },
      { title: 'Buscar rutinas', element: '#routines-search', description: 'Encuentra una rutina por nombre y organiza tu lista.' }
    ]
  },
  {
    id: 'nutrition', title: 'Comidas y nutrición', category: 'Nutrición', icon: 'nutrition', view: 'nutrition',
    description: 'Registra comidas, copia un tipo de comida, controla macros, agua y suplementos.',
    steps: [
      { title: 'Tu registro diario', element: '#date-navigator', description: 'Cambia de fecha para consultar o editar otro día del registro.' },
      { title: 'Calorías', element: '#calories-ring', description: 'Compara lo que has consumido con tu objetivo diario.' },
      { title: 'Macronutrientes', element: '#macro-stats', description: 'Consulta proteínas, carbohidratos y grasas.' },
      { title: 'Agua', element: '#water-tracker', description: 'Registra la hidratación y sigue tu objetivo de agua.' },
      { title: 'Añadir o copiar comida', element: '#add-food-btn', description: 'Añade alimentos a una franja. En cada comida también puedes copiar los alimentos de otra fecha o franja.' }
    ]
  },
  {
    id: 'progress', title: 'Progreso y estadísticas', category: 'Seguimiento', icon: 'chart', view: 'progress',
    description: 'Explora mapas musculares, ejercicios, nutrición, récords, peso, medidas y calendario.',
    steps: [
      { title: 'Tu progreso', element: null, description: 'Los apartados muestran distintas formas de revisar tus entrenamientos y tus cambios físicos. En móvil, usa la flecha de la cabecera para volver a la lista.' },
      { title: 'Elige qué analizar', element: '#tutorial-progress-tabs', description: 'Cambia entre mapa muscular, ejercicios, nutrición, récords, peso, medidas y calendario.' },
      { title: 'Vista seleccionada', element: '#tutorial-progress-panel', description: 'Aquí aparecen los datos del apartado abierto. Puedes volver cuando quieras para comparar tus resultados.' },
      { title: 'Calendario de entrenamientos', element: '[data-tutorial="progress-tab-calendar"]', description: 'Abre el calendario y toca un día con actividad para consultar esa sesión.' }
    ]
  },
  {
    id: 'social', title: 'Comunidad y ranking', category: 'Comunidad', icon: 'users', view: 'social',
    description: 'Muro Global, Mi Gimnasio y Amigos, reacciones rápidas, historias 24h, grupos (Squads) y ranking.',
    steps: [
      { title: 'La Comunidad', element: null, description: 'Tu espacio social para compartir entrenamientos terminados, descubrir atletas, importar sus rutinas y competir en los rankings.' },
      { title: 'Privacidad de Perfil y Muro', element: '#social-privacy-banner', description: 'Revisa si tu perfil es Público o Privado y cámbialo desde aquí. Además, desde Rutinas puedes elegir si tus sesiones se publican en "Todo el mundo", "Solo Amigos" o "No subir".' },
      { title: 'Historias de 24 Horas', element: '#social-stories', description: 'Publica fotos o vídeos de entrenamiento que desaparecen a las 24 horas, visibles para toda la comunidad o solo para tus amigos.' },
      { title: 'Muro, Ranking, Grupos y Más', element: '#social-tabs', description: 'Desliza entre el Muro, el Ranking Global (Top 50 por XP y racha), tu lista de Amigos, Grupos privados (Squads con código de invitación), Solicitudes y Búsqueda.' },
      { title: 'Global, Mi Gimnasio y Amigos', element: '#social-feed-scopes', description: 'Cambia entre Global (entrenos públicos en "Todo el mundo"), Mi Gimnasio (vincula tu centro para descubrir atletas de tu mismo gimnasio o ciudad) y Amigos.' },
      { title: 'Reacciones Rápidas, Rutinas e Histórico', element: '#social-feed-content', description: 'Da ánimo con reacciones de 1 toque (Fuego, Bestia, Respeto y PR), comenta, importa rutinas de otros atletas, envía solicitud rápida o carga publicaciones anteriores del histórico.' }
    ]
  },
  {
    id: 'challenges', title: 'Retos, misiones y recompensas', category: 'Seguimiento', icon: 'trophy', view: 'challenges',
    description: 'Completa objetivos diarios y generales, gana XP e invita a amigos.',
    steps: [
      { title: 'Retos y misiones', element: '#tutorial-challenges-header', description: 'Los retos convierten tus acciones de entrenamiento, nutrición y comunidad en objetivos con recompensas.' },
      { title: 'Invita a un amigo', element: '#tutorial-challenges-referral', description: 'Comparte tu código de invitación. Al registrarse alguien nuevo, recibes XP.' },
      { title: 'Tipos de reto', element: '#tutorial-challenges-tabs', description: 'Consulta los retos diarios, los objetivos generales y los que ya has completado.' },
      { title: 'Progreso y XP', element: null, description: 'Cada tarjeta muestra qué necesitas hacer, tu avance y la experiencia que ganarás.' }
    ]
  },
  {
    id: 'appearance', title: 'Temas y personalización', category: 'Personalización', icon: 'palette', view: 'appearance',
    description: 'Cambia el tema, el color de acento, desbloquea estilos y configura la vibración.',
    steps: [
      { title: 'Personaliza la app', element: null, description: 'Los cambios visuales se aplican a toda la interfaz.' },
      { title: 'Tema principal', element: '#tutorial-appearance-base-themes', description: 'Elige el modo del sistema, claro, oscuro u OLED.' },
      { title: 'Acentos', element: '#tutorial-appearance-accents', description: 'El color de acento destaca botones, indicadores y elementos activos. Algunos estilos se desbloquean al subir de nivel.' },
      { title: 'Temas exclusivos', element: '#tutorial-appearance-my-themes', description: 'Consulta y aplica temas especiales que se desbloquean con el progreso.' }
    ]
  },
  {
    id: 'settings', title: 'Ajustes, seguridad y privacidad', category: 'Personalización', icon: 'settings', view: 'settings',
    description: 'Administra tus datos de cuenta, notificaciones, seguridad, vibración y visibilidad social.',
    steps: [
      { title: 'Ajustes', element: null, description: 'Las opciones se agrupan por apartados. En móvil, toca uno para abrirlo y usa la flecha Atrás para volver a la lista.' },
      { title: 'Categorías', element: '#tutorial-settings-tabs', description: 'Entra en Perfil, Notificaciones, Seguridad, Privacidad Social o Sesión.' },
      { title: 'Opciones de la categoría', element: '#tutorial-settings-content', description: 'Activa avisos, configura la privacidad, activa la vibración háptica y administra la cuenta desde el panel seleccionado.' }
    ]
  },
  {
    id: 'profile', title: 'Tu perfil y datos físicos', category: 'Personalización', icon: 'user', view: 'profile',
    description: 'Edita tu nombre, correo y foto; consulta o actualiza la información de tu cuenta.',
    steps: [
      { title: 'Tu perfil', element: '#tutorial-profile-header', description: 'Esta pantalla reúne la información de tu cuenta y tu imagen de perfil.' },
      { title: 'Foto y nombre', element: '#tutorial-profile-identity', description: 'Actualiza la imagen y los datos que aparecen asociados a tu perfil.' },
      { title: 'Guardar cambios', element: '#tutorial-profile-form', description: 'Edita los campos disponibles y confirma los cambios para guardarlos.' }
    ]
  },
  {
    id: 'cardioDashboard', title: 'Cardio & Specs (Vista Runner)', category: 'Vistas y Modos', icon: 'activity', view: 'cardioDashboard',
    modeViews: ['cardio'],
    description: 'Controla tus kilómetros, ritmos, largos de piscina, tiempo mind y meta semanal en el modo cardio.',
    steps: [
      { title: 'Modo Runner y Ciclista', element: null, description: 'Esta vista reúne tus métricas cardiovasculares, disciplinas y accesos GPS en una sola pantalla.' },
      { title: 'Iniciar Cardio o GPS', element: '#tutorial-cardio-start', description: 'Pulsa aquí para registrar una sesión manual o arrancar un entrenamiento con GPS en vivo.' },
      { title: 'Filtro por disciplina', element: '#tutorial-cardio-disciplines', description: 'Cambia entre Todo, Running, Ciclismo, Natación, Yoga, HIIT o Trail para adaptar unidades y gráficas.' },
      { title: 'Resumen y Meta semanal', element: '#tutorial-cardio-hero', description: 'Consulta tu acumulado semanal y mensual y toca "Editar" para fijar tu objetivo por disciplina.' },
      { title: 'Métricas clave', element: '#tutorial-cardio-specs', description: 'Revisa ritmo medio, velocidad, tiempo activo y calorías quemadas.' },
      { title: 'Salida rápida GPS', element: '#tutorial-cardio-quickgps', description: 'Lanza al instante tracking GPS para correr, bici, trote o caminata.' },
      { title: 'Volumen y Récords', element: '#tutorial-cardio-chart', description: 'Alterna entre 7 días o 6 semanas y revisa tus mejores marcas y reparto por disciplina.' }
    ]
  },
  {
    id: 'cardioRoutes', title: 'Rutas GPS e Historial', category: 'Vistas y Modos', icon: 'activity', view: 'cardioRoutes',
    modeViews: ['cardio'],
    description: 'Explora todas tus salidas guardadas, mapas GPS, ritmos y genera tarjetas para compartir.',
    steps: [
      { title: 'Tu diario de rutas', element: null, description: 'Consulta el detalle de cada recorrido GPS, sesión de natación, yoga o indoor registrada.' },
      { title: 'Filtrar por disciplina', element: '#tutorial-cardio-disciplines', description: 'Selecciona una disciplina para centrarte en un tipo de actividad o deja "Todo" para verlas juntas.' },
      { title: 'Todas o Con distancia', element: '#tutorial-cardio-routes-filter', description: 'Filtra rápidamente entre el historial completo o únicamente sesiones con kilómetros medidos.' },
      { title: 'Mapas y Tarjetas', element: '#tutorial-cardio-routes-list', description: 'Amplía el mapa de cada ruta GPS, revisa duración/calorías y comparte tu tarjeta personalizada.' }
    ]
  },
  {
    id: 'cardio', title: 'Cardio rápido y calorías', category: 'Entrenamiento', icon: 'activity', view: 'quickCardio',
    modeViews: ['cardio', 'normal'],
    description: 'Busca actividades por uso frecuente, usa el tracking GPS o ajusta calorías personalizadas de tu reloj.',
    steps: [
      { title: 'Cardio rápido', element: null, description: 'Registra cardio sin crear una rutina de fuerza, usando cálculo automático o las kcal reales de tu smartwatch.' },
      { title: 'Busca una actividad', element: '#tutorial-cardio-search', description: 'Filtra por actividad o intensidad y consulta tus deportes más frecuentes arriba.' },
      { title: 'Elige la actividad', element: '#tutorial-cardio-list', description: 'Abre una actividad para iniciar GPS, ajustar duración o introducir calorías personalizadas.' }
    ]
  },
  {
    id: 'support', title: 'Ayuda y soporte', category: 'Más herramientas', icon: 'help', view: 'support',
    modeViews: ['normal'],
    description: 'Encuentra descargas, información de la app y el formulario para reportar problemas.',
    steps: [
      { title: 'Ayuda y comunidad', element: '#tutorial-support-main', description: 'Aquí tienes recursos de ayuda, descargas y acceso a la comunidad.' },
      { title: 'Reportar un problema', element: '#tutorial-support-bug', description: 'Si algo no funciona, envía un informe para que podamos revisarlo.' }
    ]
  },
  {
    id: 'advice', title: 'Asesoría con tu entrenador', category: 'Comunidad', icon: 'message', view: 'asesoria',
    modeViews: ['normal'],
    roles: ['trainee'],
    description: 'Consulta conversaciones, envía mensajes y comparte información con tu entrenador.',
    steps: [
      { title: 'Tu asesoría', element: '#tutorial-advice-main', description: 'Este espacio conecta tu cuenta con el entrenador que te acompaña.' },
      { title: 'Conversación', element: '#tutorial-advice-conversation', description: 'Consulta los mensajes y usa el campo de respuesta para continuar la conversación.' }
    ]
  },
  {
    id: 'trainer', title: 'Panel de entrenador', category: 'Vistas y Modos', icon: 'users', view: 'trainerPanel',
    modeViews: ['trainer'],
    roles: ['trainer', 'admin'],
    description: 'Gestiona clientes, alertas de adherencia, chats de asesoría, rutinas y librería desde la vista Coach.',
    steps: [
      { title: 'Panel de entrenador', element: null, description: 'Desde aquí gestionas clientes, alertas de adherencia, chats privados, rutinas y ejercicios.' },
      { title: 'Clientes y herramientas', element: '#tutorial-trainer-panel', description: 'Consulta las fichas de tus clientes, filtra por alertas de actividad o pulsa el icono "?" para ver la guía rápida de Coach.' }
    ]
  },
  {
    id: 'admin', title: 'Panel de administración', category: 'Vistas y Modos', icon: 'settings', view: 'adminPanel',
    modeViews: ['admin'],
    roles: ['admin'],
    description: 'Accede a la gestión de usuarios, reportes, entrenadores y herramientas globales de administración.',
    steps: [
      { title: 'Panel de administración', element: '#tutorial-admin-panel', description: 'Esta zona está reservada a administradores y reúne métricas del sistema y herramientas de mantenimiento.' },
      { title: 'Áreas de gestión', element: '#tutorial-admin-tabs', description: 'Abre un apartado para administrar usuarios, reportes, solicitudes, correos, entrenadores o valoraciones.' }
    ]
  },
  {
    id: 'securityDashboard', title: 'Ciberseguridad y auditoría', category: 'Vistas y Modos', icon: 'settings', view: 'securityDashboard',
    modeViews: ['admin'],
    roles: ['admin'],
    description: 'Supervisa ataques detectados, accesos exitosos, auto-baneos e IPs bloqueadas desde la vista Admin.',
    steps: [
      { title: 'Centro de Ciberseguridad', element: null, description: 'Monitoriza la actividad de acceso y protege la plataforma ante intentos sospechosos.' },
      { title: 'Ventana de tiempo', element: '#tutorial-security-filters', description: 'Cambia el rango entre 24h y 30 días para recalcular las métricas de seguridad.' },
      { title: 'Indicadores de defensa', element: '#tutorial-security-tiles', description: 'Revisa de un vistazo ataques bloqueados, inicios de sesión correctos, auto-bans e IPs en lista negra.' }
    ]
  },
  {
    id: 'notifications', title: 'Centro de notificaciones', category: 'Más herramientas', icon: 'bell', view: 'notifications',
    modeViews: ['normal'],
    description: 'Consulta avisos de actividad, comunidad y cuenta, y abre el contenido relacionado.',
    steps: [
      { title: 'Avisos de la app', element: null, description: 'Aquí se reúnen mensajes y alertas relacionados con tu cuenta y actividad.' },
      { title: 'Tus notificaciones', element: '#tutorial-notifications-main', description: 'Aquí se agrupan los avisos importantes. Toca uno para ir al contenido relacionado.' }
    ]
  }
];

export const TUTORIAL_COMPLETION_ACTIONS = {
  dashboard: 'completeTour',
  nutrition: 'completeNutritionTour',
  routines: 'completeRoutineTour',
  social: 'completeSocialTour'
};
