/* frontend/src/data/fitnessCatalog.js */
export const MUSCLE_GROUPS = [
  'Todos',
  'Pecho',
  'Espalda',
  'Pierna y Glúteo',
  'Hombros',
  'Brazos',
  'Abdomen y Core',
];

export const PUBLIC_EXERCISES = [
  {
    slug: 'press-de-banca',
    id: 'press-banca-barra',
    name: 'Press de Banca Plano con Barra',
    shortName: 'Press de Banca',
    muscleGroup: 'Pecho',
    secondaryMuscles: 'Tríceps braquial, Deltoides anterior',
    equipment: 'Barra olímpica y banco plano',
    difficulty: 'Intermedio',
    idealReps: '5 - 8 reps (Fuerza) | 8 - 12 reps (Hipertrofia)',
    restTime: '2.5 a 3.5 min',
    seoTitle: 'Press de Banca con Barra: Técnica, Músculos y Errores',
    seoDescription:
      'Aprende cómo hacer Press de Banca plano con barra correctamente: retracción escapular, leg drive, rango óptimo para hipertrofia y errores a evitar.',
    quickAnswer:
      'El press de banca plano con barra es el movimiento multiarticular de referencia para desarrollar fuerza general e hipertrofia global del pectoral mayor. Para sacar músculo sin castigar el hombro, la clave está en fijar las escápulas contra el banco, bajar de forma controlada hasta tocar el esternón bajo con los codos a 45°-60° y aplicar sobrecarga progresiva constante.',
    technique: [
      'Túmbate en el banco con los ojos justo debajo de la barra, junta los omóplatos hacia atrás y abajo (retracción y depresión escapular) y mantén los glúteos apoyados.',
      'Agarra la barra ligeramente más ancho que tus hombros (aprox. 1,5 veces tu ancho biacromial) con las muñecas rectas alineadas sobre los antebrazos.',
      'Empuja suavemente el suelo con toda la planta del pie (Leg Drive) para crear un arco torácico estable antes de sacar la barra del rack.',
      'Baja la barra en 2-3 segundos en trayectoria ligeramente diagonal hasta tocar la parte inferior del esternón con los codos a 45°-60° del torso.',
      'Empuja hacia arriba y ligeramente atrás en dirección a los soportes sin perder la tensión escapular ni despegar la cadera del banco.',
    ],
    biomechanicsGuide: [
      'A diferencia de empujar completamente en línea recta vertical, la barra en un press de banca eficiente describe una ligera diagonal (en forma de "J" invertida): desciende desde la línea de los hombros hacia el esternón inferior y vuelve hacia arriba sobre los hombros al bloquear. Esto reduce el brazo de momento sobre el deltoides anterior y aumenta la capacidad de fuerza.',
      'La posición de los pies y el empuje continuo contra el suelo (Leg Drive) transfieren tensión isométrica a través de la cadera y el torso, impidiendo que los hombros se adelanten al llegar al punto de estancamiento (sticking point). Un arco lumbar natural y moderado —sin exageración extrema de powerlifting competitivo— coloca el pectoral en una línea de tracción óptima.',
      'Si tu objetivo principal es la hipertrofia pectoral y no levantar un 1RM máximo, evita rebotar la barra en el pecho. Hacer una micropausa controlada de 0,5 segundos justo sobre la camiseta elimina el reflejo miotático falso y obliga al pectoral a iniciar la subida bajo alta tensión mecánica.',
    ],
    mistakesList: [
      {
        mistake: 'Abrir los codos a 90° en forma de "T" respecto al tronco.',
        fix: 'Gira ligeramente los codos hacia tus costillas (ángulo de 45° a 60°); notarás al instante menos pinzamiento en el hombro y más estiramiento pectoral.',
      },
      {
        mistake: 'Perder la retracción escapular y redondear los hombros al final del empuje.',
        fix: 'Piensa en empujarte a ti mismo contra el respaldo del banco en lugar de lanzar los hombros hacia el techo al bloquear los codos.',
      },
      {
        mistake: 'Doblar las muñecas hacia atrás dejando caer la barra hacia los dedos.',
        fix: 'Apoya la barra sobre la base gruesa de la palma (talón de la mano), justo encima del hueso del antebrazo, manteniendo los nudillos apuntando arriba.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Realiza 2-3 series de aproximación progresivas sin fatiga (por ejemplo: barra sola × 10 reps, 50 % × 6 reps y 75 % × 3 reps) antes de tus series efectivas.',
      rule:
        'Usa doble progresión en un rango de 6 a 10 repeticiones con RIR 1-2. Cuando logres completar 10 repeticiones limpias en todas tus series efectivas respetando la técnica, sube 2,5 kg totales en la siguiente sesión.',
      rirTarget: 'Deja 1 o 2 repeticiones en recámara (RIR 1-2) en tus series principales y descansa 2,5 a 3,5 minutos entre ellas.',
    },
    variations: [
      {
        name: 'Press Plano con Mancuernas',
        whenToUse: 'Ideal si sientes molestias en hombro/muñeca con la barra recta o buscas mayor convergencia y recorrido.',
      },
      {
        name: 'Press de Banca en Máquina Convergente / Multipower',
        whenToUse: 'Excelente opción cuando entrenas solo cerca del fallo muscular sin spotter y quieres máxima estabilidad.',
      },
      {
        name: 'Press de Banca con Pausa de 2 Segundos',
        whenToUse: 'Úsalo si te quedas clavado justo al despegar la barra del pecho para construir fuerza real desde el estiramiento.',
      },
    ],
    commonMistake:
      'Abrir los codos a 90° en forma de "T", lo que sobrecarga el manguito rotador del hombro y reduce la activación pectoral.',
    faqs: [
      {
        q: '¿Hasta dónde hay que bajar la barra en press de banca?',
        a: 'Para hipertrofia y fuerza completa, baja hasta rozar suavemente la parte inferior del esternón sin rebotar. Quedarse a mitad de recorrido recorta justo la fase de mayor estiramiento pectoral.',
      },
      {
        q: '¿Cuál es el mejor agarre para pecho sin lesionar los hombros?',
        a: 'Un agarre medio donde tus antebrazos queden prácticamente perpendiculares al suelo en el punto más bajo (generalmente con el meñique o anular cerca de las marcas del moleteado olímpico).',
      },
      {
        q: '¿Cuántas series semanales de press de banca necesito para crecer?',
        a: 'Entre 3 y 4 series efectivas de press plano por sesión (dentro de un total semanal de 10-16 series de pectoral combinándolo con inclinado y cruces) suele ofrecer el mejor balance estímulo-fatiga.',
      },
      {
        q: '¿Cómo sé cuánto peso poner en cada serie?',
        a: 'Puedes estimar tu repetición máxima en nuestra Calculadora 1RM gratuita y empezar tus series de hipertrofia entre el 70 % y el 82 % de tu 1RM.',
      },
    ],
    references: [
      {
        title: 'Lauver, J. D., et al. (2015). Influence of bench angle on upper extremity muscular activation during bench press. Eur J Sport Sci.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/25799093/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2016). Longer interset rest periods enhance muscle strength and hypertrophy. J Strength Cond Res.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27128148/',
      },
    ],
    relatedSlugs: ['press-inclinado-mancuernas', 'press-militar', 'extension-de-triceps'],
  },
  {
    slug: 'press-inclinado-mancuernas',
    id: 'press-inclinado-mancuernas',
    name: 'Press Inclinado con Mancuernas (30°)',
    shortName: 'Press Inclinado',
    muscleGroup: 'Pecho',
    secondaryMuscles: 'Deltoides anterior, Tríceps',
    equipment: 'Mancuernas y banco inclinado a 30°',
    difficulty: 'Principiante / Intermedio',
    idealReps: '8 - 12 repeticiones',
    restTime: '2 a 3 min',
    seoTitle: 'Press Inclinado con Mancuernas a 30°: Guía Pecho Superior',
    seoDescription:
      'Domina el Press Inclinado con mancuernas a 30° para desarrollar el pectoral clavicular superior con máxima tensión mecánica y seguridad articular.',
    quickAnswer:
      'El press inclinado con mancuernas a 30° es uno de los mejores ejercicios del gimnasio para rellenar la parte superior del pecho (porción clavicular). Poner el banco a 30° —y no a 45° o 60°— aumenta el reclutamiento del pectoral superior sin que el deltoides anterior se lleve casi todo el esfuerzo.',
    technique: [
      'Ajusta el respaldo del banco a unos 30° (normalmente uno o dos puntos por encima de la horizontal) y el asiento ligeramente elevado para no resbalar hacia adelante.',
      'Apoya las mancuernas sobre tus muslos, impulsa una rodilla tras otra mientras te recuestas atrás y coloca los omóplatos bien asentados sobre el respaldo.',
      'Desciende las mancuernas durante 2-3 segundos manteniendo los codos a unos 45° respecto al tronco hasta sentir un estiramiento profundo a los lados del pecho superior.',
      'Empuja convergiendo suavemente las mancuernas hacia arriba sobre la línea de las clavículas, sin golpearlas entre sí arriba para no perder la tensión pectoral.',
    ],
    biomechanicsGuide: [
      'Los estudios electromiográficos que comparan inclinaciones de 0°, 30°, 45° y declinado demuestran que 30° optimiza la activación de la cabeza clavicular del pectoral mayor mientras mantiene controlada la implicación del deltoides anterior. A partir de 45°-60°, la carga mecánica se desplaza hacia un press vertical de hombro.',
      'Trabajar con mancuernas en lugar de barra elimina la limitación de la barra contra el esternón y permite acercar ligeramente los húmeros en la parte alta (aducción horizontal completa), además de equilibrar de forma independiente posibles descompensaciones entre lado izquierdo y derecho.',
      'Un truco clave para cuidar la cápsula anterior del hombro: rota ligeramente las palmas unos 15°-20° hacia adentro (agarre semi-neutro leve) en lugar de mantener las mancuernas en línea totalmente horizontal.',
    ],
    mistakesList: [
      {
        mistake: 'Subir el respaldo a 45° o 60° pensando que así trabaja más el pecho alto.',
        fix: 'Baja el banco a 30°; si tu banco solo tiene muescas fijas de 15° y 45°, es preferible la de ~25°-30° antes que un banco casi sentado.',
      },
      {
        mistake: 'Chocar con fuerza las mancuernas arriba en cada repetición.',
        fix: 'Detén la subida cuando tus manos estén alineadas con los hombros; en ese punto vertical casi no hay brazo de momento útil para el pectoral y solo pierdes tensión.',
      },
      {
        mistake: 'Acortar la bajada por miedo o exceso de peso.',
        fix: 'Baja el peso un 10-15 % y aprovecha el rango completo abajo haciendo una breve pausa sin rebote; la hipertrofia en estiramiento multiplica los resultados.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Haz 2 series de aproximación ligeras (10 reps con el 45 % y 5 reps con el 70 % de tu carga de trabajo) para lubricar hombros y codos.',
      rule:
        'Aplica doble progresión de 8 a 12 repeticiones. Cuando completes 3 series de 12 repeticiones con RIR 1-2 y bajada de 2 segundos, salta a la siguiente pareja de mancuernas disponible (por ejemplo, de 22,5 kg a 25 kg) y vuelve a 8 reps.',
      rirTarget: 'Trabaja entre RIR 1 y 2 en todas las series y descansa 2-3 minutos para no perder rendimiento por fatiga de tríceps.',
    },
    variations: [
      {
        name: 'Press Inclinado en Máquina Smith / Multipower (30°)',
        whenToUse: 'Muy útil cuando las mancuernas ya son pesadas y te cuesta subirlas o cuando quieres entrenar cerca del fallo con máxima estabilidad.',
      },
      {
        name: 'Press Inclinado con Barra (30°)',
        whenToUse: 'Permite saltos de carga más finos (2,5 kg totales) cuando buscas progresión de fuerza pura en pecho superior.',
      },
      {
        name: 'Aperturas Inclinadas en Polea Baja',
        whenToUse: 'Perfecto complemento de aislamiento si tus tríceps se cansan antes que tu pectoral en los presses.',
      },
    ],
    commonMistake:
      'Colocar el banco demasiado vertical (45° o 60°), convirtiendo el ejercicio en un press de hombros.',
    faqs: [
      {
        q: '¿Qué inclinación exacta es mejor para pecho superior: 30° o 45°?',
        a: '30° suele ser superior para la mayoría de personas porque maximiza la activación de las fibras claviculares del pectoral sin disparar la fatiga del deltoides anterior como ocurre a 45°.',
      },
      {
        q: '¿Es mejor empezar la sesión de pecho por el inclinado o por banca plana?',
        a: 'Si notas el pecho superior más rezagado estéticamente o quieres proteger el hombro, empezar la sesión fresco con el press inclinado a 30° es una excelente estrategia.',
      },
      {
        q: '¿Por qué me duelen los hombros al bajar las mancuernas?',
        a: 'Casi siempre ocurre por abrir los codos a 90° o no fijar los omóplatos contra el banco. Mete los codos a 45°, saca ligeramente el pecho y evita que los hombros rueden hacia adelante.',
      },
      {
        q: '¿Se puede hacer en casa o con poco material?',
        a: 'Sí, solo necesitas un banco regulable estable y un par de mancuernas; si únicamente tienes banco plano, puedes elevar la zona delantera de forma segura o combinarlo con flexiones declinadas.',
      },
    ],
    references: [
      {
        title: 'Lauver, J. D., et al. (2015). Influence of bench angle on upper extremity muscular activation during bench press. Eur J Sport Sci.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/25799093/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
    ],
    relatedSlugs: ['press-de-banca', 'elevaciones-laterales', 'extension-de-triceps'],
  },
  {
    slug: 'sentadilla-libre',
    id: 'sentadilla-libre-barra',
    name: 'Sentadilla Libre con Barra (Back Squat)',
    shortName: 'Sentadilla Libre',
    muscleGroup: 'Pierna y Glúteo',
    secondaryMuscles: 'Glúteo mayor, Aductores, Erectores espinales, Core',
    equipment: 'Barra olímpica y Rack / Jaula de potencia',
    difficulty: 'Intermedio / Avanzado',
    idealReps: '5 - 8 reps (Fuerza) | 8 - 10 reps (Hipertrofia)',
    restTime: '3 a 4 min',
    seoTitle: 'Sentadilla Libre con Barra: Técnica Biomecánica Paso a Paso',
    seoDescription:
      'Cómo hacer sentadilla libre profunda sin lesionarte la espalda o rodillas: agarre, respiración Valsalva, profundidad y progresión de cargas.',
    quickAnswer:
      'La sentadilla libre con barra es el pilar compuesto más completo para cuádriceps, aductores y glúteo mayor, además de fortalecer el core bajo carga axial. Ejecutarla rompiendo el paralelo (cadera por debajo o a nivel de la rodilla) genera adaptaciones musculares claramente superiores frente a medias sentadillas cortas.',
    technique: [
      'Coloca los soportes del rack a la altura de tu esternón alto y ajusta los pines de seguridad justo por debajo de tu punto más bajo de sentadilla.',
      'Apoya la barra sobre los trapecios superiores (barra alta para enfatizar cuádriceps) con las manos lo más cerradas que tu movilidad permita para compactar la espalda alta.',
      'Da 2 o 3 pasos cortos hacia atrás, coloca los pies a la anchura de hombros con las puntas ligeramente abiertas (15°-30°) y distribuye el peso en el trípode del pie (talón, base del dedo gordo y meñique).',
      'Toma aire profundamente hacia el abdomen antes de cada repetición compactando el core a 360° (maniobra de Valsalva) y desciende doblando rodillas y cadera al mismo tiempo.',
      'Rompe el paralelo manteniendo el torso estable y empuja el suelo con toda la planta del pie manteniendo las rodillas alineadas en la dirección de tus punteras.',
    ],
    biomechanicsGuide: [
      'Los estudios de resonancia magnética que comparan sentadilla completa frente a media sentadilla (como Kubo et al., 2019) demuestran mayor crecimiento en cuádriceps (especialmente vastos), glúteo mayor y aductores cuando se alcanza profundidad real. El aductor mayor colabora activamente en la salida desde el fondo.',
      'Tu anatomía femoral influye en cuánto se inclina el torso: personas con fémures largos necesitan inclinarse más hacia adelante o elevar ligeramente los talones con zapatillas de halterofilia para permitir que la rodilla avance sobre el pie sin redondear la zona lumbar al bajar (butt wink).',
      'Respira entre repeticiones en la posición erguida superior, nunca sueltes todo el aire en el fondo del levantamiento o perderás presión intraabdominal y estabilidad lumbar justo en el momento de mayor brazo de palanca.',
    ],
    mistakesList: [
      {
        mistake: 'Colapsar las rodillas hacia adentro al subir (valgo dinámico) o levantar los talones.',
        fix: 'Piensa en "atornillar" los pies al suelo separando el suelo lateralmente con las plantas; si te falta movilidad de tobillo, prueba discos finos o calzado de halterofilia.',
      },
      {
        mistake: 'Cortar el descenso a mitad de recorrido para cargar más kilos.',
        fix: 'Grábate de perfil y asegúrate de que el pliegue de tu cadera baja al menos hasta quedar paralelo con la parte superior de la rodilla.',
      },
      {
        mistake: 'Mirar totalmente hacia el techo hiperextendiendo el cuello durante la subida.',
        fix: 'Fija la vista en un punto diagonal en el suelo a 2-3 metros por delante de ti para mantener la columna cervical neutra y alineada con el torso.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Dedica 3-4 series cortas ascendentes (barra vacía × 8, 50 % × 5, 70 % × 3, 85 % × 1-2) más movilidad breve de tobillo y cadera sin cansarte.',
      rule:
        'Progresa en bloques de 5 a 8 repeticiones (o 6-10 en enfoque hipertrofia) dejando RIR 2 en la mayoría de series para proteger la técnica lumbar. Sube 2,5 a 5 kg cuando todas tus series superen el tope.',
      rirTarget: 'Descansa entre 3 y 4 minutos entre series pesadas para recuperar sistema nervioso y presión arterial.',
    },
    variations: [
      {
        name: 'Sentadilla Frontal (Front Squat)',
        whenToUse: 'Pone la barra delante sobre deltoides, exige torso más vertical y reduce carga lumbar mientras enfatiza cuádriceps.',
      },
      {
        name: 'Hack Squat en Máquina / Sentadilla Péndulo',
        whenToUse: 'Elimina el factor limitante de estabilidad de espalda baja, permitiéndote llevar el cuádriceps cerca del fallo con seguridad.',
      },
      {
        name: 'Sentadilla Goblet con Mancuerna o Kettlebell',
        whenToUse: 'Ideal para principiantes o calentamiento técnico para aprender el patrón profundo con torso recto.',
      },
    ],
    commonMistake:
      'Dejar que las rodillas colapsen hacia adentro (valgo de rodilla) o despegar los talones del suelo al bajar.',
    faqs: [
      {
        q: '¿Es malo que las rodillas pasen la punta de los pies en sentadilla?',
        a: 'No en rodillas sanas. Permitir que la rodilla avance naturalmente es necesario para mantener el torso equilibrado sobre el mediopié y reclutar más el cuádriceps; forzarla hacia atrás sobrecarga mucho la espalda baja.',
      },
      {
        q: '¿Barra alta o barra baja para ganar masa muscular?',
        a: 'La barra alta (sobre trapecios) suele dar mejor estímulo en cuádriceps con menor estrés en codos y muñecas; la barra baja permite mover algo más de kilo reclutando algo más la cadena posterior.',
      },
      {
        q: '¿Debo usar cinturón de halterofilia siempre?',
        a: 'No es obligatorio en series de calentamiento ni cargas ligeras. Resérvalo para tus series pesadas (a partir del ~75-80 % de tu 1RM) para aumentar la presión intraabdominal empujando el abdomen contra el cinturón.',
      },
      {
        q: '¿Cuántas veces a la semana conviene hacer sentadilla?',
        a: '1 o 2 sesiones semanales suelen ser ideales (por ejemplo sentadilla libre un día y una variante estable como Hack Squat o Búlgara en el segundo día de pierna).',
      },
    ],
    references: [
      {
        title: 'Kubo, K., et al. (2019). Effects of squat training with different depths on lower limb muscle volumes. Eur J Appl Physiol.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/31230110/',
      },
      {
        title: 'Plotkin, D. L., Contreras, B. M., et al. (2023). Hip thrust and back squat training elicit similar gluteus muscle hypertrophy.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/37877099/',
      },
    ],
    relatedSlugs: ['sentadilla-bulgara', 'peso-muerto-rumano', 'hip-thrust'],
  },
  {
    slug: 'sentadilla-bulgara',
    id: 'sentadilla-bulgara',
    name: 'Sentadilla Búlgara con Mancuernas',
    shortName: 'Sentadilla Búlgara',
    muscleGroup: 'Pierna y Glúteo',
    secondaryMuscles: 'Cuádriceps, Glúteo mayor y medio, Isquiosurales',
    equipment: 'Mancuernas y banco o soporte trasero',
    difficulty: 'Intermedio',
    idealReps: '8 - 12 reps por pierna',
    restTime: '90 s entre piernas',
    seoTitle: 'Sentadilla Búlgara: Cómo Hacerla para Cuádriceps o Glúteo',
    seoDescription:
      'Guía definitiva de Sentadilla Búlgara con mancuernas: colocación exacta del pie, inclinación del torso según tu objetivo y errores comunes.',
    quickAnswer:
      'La sentadilla búlgara unilateral con mancuernas permite estimular cuádriceps y glúteos al máximo con la mitad de carga axial sobre la columna que una sentadilla trasera. Con un pequeño cambio en la distancia del pie delantero y la inclinación del tronco puedes orientar el trabajo hacia glúteo o hacia cuádriceps.',
    technique: [
      'Siéntate en el borde del banco con una pierna totalmente estirada hacia adelante y marca ese punto con el talón; esa suele ser tu distancia ideal de partida al ponerte de pie.',
      'Apoya el empeine del pie trasero (o puntera si prefieres estabilidad) sobre el banco, que idealmente no debe superar la altura de tu rodilla.',
      'Para cuádriceps: da un paso ligeramente más corto, mantén el torso casi vertical y deja que la rodilla avance. Para glúteo: alarga un poco el paso, inclina el torso 20°-25° adelante y baja la cadera hacia atrás.',
      'Desciende controlado en 2-3 segundos hasta que la rodilla trasera quede a pocos centímetros del suelo y empuja el suelo con toda la planta del pie delantero (sobre todo mediopié/talón).',
    ],
    biomechanicsGuide: [
      'Al trabajar a una pierna, el glúteo medio y los estabilizadores de cadera trabajan intensamente para evitar que la pelvis caiga hacia el lado libre. Si pierdes demasiado equilibrio y eso te impide acercarte al fallo muscular, usa una sola mancuerna en la mano contraria a la pierna adelantada y sujeta suavemente un rack con la otra mano.',
      'La altura del banco trasero marca la comodidad: un banco demasiado alto hiperextiende el psoas de la pierna trasera y te bloquea abajo antes de estirar bien el glúteo de la pierna de trabajo.',
      'Realizarla en un rango completo sin rebotar en el suelo produce una tensión brutal en estiramiento tanto sobre el cuádriceps (en versión vertical) como sobre el glúteo mayor (con inclinación de tronco).',
    ],
    mistakesList: [
      {
        mistake: 'Poner los pies totalmente alineados como si caminaras por una cuerda floja.',
        fix: 'Separa los pies lateralmente a la anchura de tus caderas ("como sobre vías de tren") para ganar una base de equilibrio sólida al instante.',
      },
      {
        mistake: 'Empujar con la pierna trasera apoyada en el banco en vez de cargar la delantera.',
        fix: 'Asegúrate de sentir el 85-90 % de tu peso corporal en la pierna adelantada; la trasera solo actúa como un apoyo de equilibrio ligero.',
      },
      {
        mistake: 'Acortar el ejercicio y hacer series rápidas por incomodidad cardiovascular.',
        fix: 'Respira 1 segundo arriba entre repeticiones si hace falta y respeta los 60-90 s de pausa entre una pierna y la otra para mantener calidad.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Haz 1 serie de 8 repeticiones por pierna sin peso para calibrar distancia del pie y equilibrio, más 1 serie de 5 reps con el 50 % del peso.',
      rule:
        'Empieza siempre por tu pierna más débil o menos coordinada y realiza exactamente el mismo número de repeticiones con la fuerte. Sube de mancuernas cuando hagas 12 reps sólidas con RIR 1-2.',
      rirTarget: 'RIR 1-2; descansa 60-90 s al cambiar de pierna y 2 minutos al terminar ambas.',
    },
    variations: [
      {
        name: 'Sentadilla Búlgara con Mano Apoyada (1 Mancuerna Contralateral)',
        whenToUse: 'La mejor variante para hipertrofia pura cuando el equilibrio te limita, ya que estabilizas el torso con el rack y puedes cargar más duro.',
      },
      {
        name: 'Sentadilla Búlgara en Multipower / Smith',
        whenToUse: 'Estabilidad total sin fatiga de agarre, perfecta para entrenar cuádriceps o glúteo muy cerca del fallo.',
      },
      {
        name: 'Zancada Trasera (Reverse Lunge) con Déficit',
        whenToUse: 'Si el banco trasero te resulta incómodo para el empeine o la cadera, pisar sobre un disco bajo y dar zancada atrás da estímulo similar.',
      },
    ],
    commonMistake:
      'Empujar con la pierna trasera apoyada en el banco en lugar de concentrar el 90% de la carga en la pierna delantera.',
    faqs: [
      {
        q: '¿Por qué me tira más el cuádriceps de la pierna de atrás que la pierna delantera?',
        a: 'Ocurre cuando el banco es demasiado alto o llevas el peso corporal hacia atrás al bajar. Baja la altura de apoyo, inclina ligeramente el torso adelante y mantén el centro de gravedad sobre el pie delantero.',
      },
      {
        q: '¿Con 1 mancuerna o 2 mancuernas es mejor?',
        a: 'Con 2 mancuernas trabajas de forma simétrica sin rotación, pero sujetarte con una mano al rack y usar una mancuerna pesada en la otra mano suele permitir más estímulo de hipertrofia sin perder estabilidad.',
      },
      {
        q: '¿Debo descansar entre una pierna y otra?',
        a: 'Sí, descansar 45-90 segundos entre izquierda y derecha evita que la fatiga cardiovascular limite las repeticiones de la segunda pierna.',
      },
      {
        q: '¿Sustituye a la sentadilla libre con barra?',
        a: 'Puede complementarla o incluso sustituirla perfectamente en personas con molestias lumbares que buscan hipertrofia de pierna y glúteo.',
      },
    ],
    references: [
      {
        title: 'Kubo, K., et al. (2019). Effects of squat training with different depths on lower limb muscle volumes. Eur J Appl Physiol.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/31230110/',
      },
      {
        title: 'Plotkin, D. L., et al. (2023). Hip thrust and back squat training elicit similar gluteus muscle hypertrophy. Front Physiol.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/37877099/',
      },
    ],
    relatedSlugs: ['hip-thrust', 'sentadilla-libre', 'peso-muerto-rumano'],
  },
  {
    slug: 'peso-muerto-rumano',
    id: 'peso-muerto-rumano',
    name: 'Peso Muerto Rumano con Barra o Mancuernas (RDL)',
    shortName: 'Peso Muerto Rumano',
    muscleGroup: 'Pierna y Glúteo',
    secondaryMuscles: 'Isquiosurales, Glúteo mayor, Erectores espinales, Dorsal',
    equipment: 'Barra olímpica o mancuernas pesadas',
    difficulty: 'Intermedio',
    idealReps: '6 - 10 repeticiones',
    restTime: '2.5 a 3 min',
    seoTitle: 'Peso Muerto Rumano (RDL): Técnica para Isquios y Glúteo',
    seoDescription:
      'Aprende la bisagra de cadera en Peso Muerto Rumano para hipertrofiar isquiosurales y glúteo mayor protegiendo tu zona lumbar.',
    quickAnswer:
      'El Peso Muerto Rumano (RDL) es el movimiento rey de bisagra de cadera para hipertrofiar isquiosurales y glúteo mayor en estiramiento bajo carga. Su secreto no está en tocar el suelo con los discos, sino en empujar la cadera atrás lo máximo posible con la espalda neutra y detener la bajada en cuanto la cadera deje de retroceder.',
    technique: [
      'Saca la barra del rack (en lugar de levantarla desde el suelo fatigado), colócate con pies a la anchura de caderas y activa los dorsales como si quisieras exprimir naranjas bajo las axilas.',
      'Mantén las rodillas ligeramente desbloqueadas (unos 15° fijos de flexión durante toda la serie, sin seguir doblándolas al bajar).',
      'Inicia la bajada llevando la cadera directamente hacia atrás —imagina cerrar la puerta de un coche con los glúteos— mientras la barra resbala rozando muslos y espinillas.',
      'Detén el descenso justo por debajo de las rodillas o a mitad de la espinilla (donde tus isquios lleguen a su tope real de estiramiento sin redondear la lumbar).',
      'Empuja el suelo y lleva la cadera adelante con fuerza contrayendo glúteos e isquios, deteniéndote totalmente erguido sin hiperextender la espalda atrás.',
    ],
    biomechanicsGuide: [
      'Estudios electromiográficos (McAllister et al., 2014) muestran que el RDL produce una activación altísima de los isquiosurales —especialmente semitendinoso y bíceps femoral— sometidos a máxima tensión cuando están elongados en flexión de cadera.',
      'A diferencia del peso muerto convencional, donde se flexionan más las rodillas para arrancar desde el suelo, en el RDL la barra nunca descansa en el suelo entre repeticiones y el ángulo de rodilla se mantiene constante para aislar la bisagra pélvica.',
      'Si tu fuerza de agarre falla antes que tus piernas, usa correas (straps) en tus series principales de hipertrofia: el objetivo aquí es estimular isquios y glúteo, no convertirlo en un ejercicio limitante de antebrazo.',
    ],
    mistakesList: [
      {
        mistake: 'Bajar la barra hasta el suelo doblando la columna lumbar en el último tramo.',
        fix: 'Tu rango útil termina en el segundo exacto en que tu cadera ya no va más atrás; bajar más solo dobla vértebras y quita tensión a los isquios.',
      },
      {
        mistake: 'Separar la barra varios centímetros por delante de las piernas al descender.',
        fix: 'Activa el dorsal ancho pegando los brazos hacia atrás; la barra o mancuernas deben ir literalmente deslizando sobre tus muslos.',
      },
      {
        mistake: 'Hiperextender la zona lumbar inclinando los hombros atrás al terminar la subida.',
        fix: 'Termina firme y recto apretando glúteos y abdomen como en una plancha de pie.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Realiza 2-3 series progresivas de 5-6 repeticiones (40 %, 65 %, 80 % de carga) afinando la bisagra de cadera antes de cargar el peso efectivo.',
      rule:
        'Trabaja en 6 a 10 repeticiones manteniendo una excéntrica controlada de 2-3 segundos. Sube 2,5-5 kg cuando completes 3 series de 10 reps con espalda perfectamente neutra y RIR 2.',
      rirTarget: 'Mantén siempre al menos RIR 1-2 por seguridad lumbar y descansa 2,5 a 3 minutos entre series.',
    },
    variations: [
      {
        name: 'Peso Muerto Rumano con Mancuernas',
        whenToUse: 'Te deja colocar las manos ligeramente a los lados/delante para mayor comodidad lumbar y libertad natural de muñecas.',
      },
      {
        name: 'RDL Unilateral con Apoyo (B-Stance / Kickstand)',
        whenToUse: 'Excelente cuando tienes poco peso en casa o quieres corregir asimetrías entre glúteo izquierdo y derecho.',
      },
      {
        name: 'Curl Femoral Sentado (Seated Leg Curl)',
        whenToUse: 'Complemento perfecto en máquinas que entrena el isquio también en flexión de rodilla con la cadera flexionada.',
      },
    ],
    commonMistake:
      'Bajar la barra hasta el suelo doblando la columna lumbar en lugar de detenerse donde termina el rango de cadera.',
    faqs: [
      {
        q: '¿Cuál es la diferencia entre Peso Muerto Rumano y Peso Muerto Convencional?',
        a: 'En el convencional las placas tocan el suelo en cada rep y las rodillas se doblan bastante más para arrancar; el Rumano parte de arriba, mantiene las rodillas semibloqueadas (~15°) y prioriza el estiramiento continuo de isquios y glúteos.',
      },
      {
        q: '¿Por qué me duele la espalda baja haciendo RDL?',
        a: 'Normalmente por alejar la barra del centro de gravedad, no bloquear las costillas/core antes de bajar, o bajar más allá de tu movilidad actual de isquiosurales.',
      },
      {
        q: '¿Cómo sé hasta dónde tengo que bajar exactamente?',
        a: 'Mírate de lado: cuando notes que tus caderas dejan de desplazarse hacia atrás y la barra solo sigue bajando porque tu pecho cae, ese centímetro anterior es tu tope perfecto.',
      },
      {
        q: '¿Debo usar straps en peso muerto rumano?',
        a: 'Para hipertrofia de cadena posterior, sí son totalmente recomendables en tus series pesadas para que tu agarre no te haga parar con 3 repeticiones de margen en las piernas.',
      },
    ],
    references: [
      {
        title: 'McAllister, M. J., et al. (2014). Muscle activity during different hamstring exercises. J Strength Cond Res.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/24149748/',
      },
      {
        title: 'Maeo, S., et al. (2021). Greater hamstrings muscle hypertrophy but similar damage protection after training at long vs short muscle lengths.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/33009197/',
      },
    ],
    relatedSlugs: ['hip-thrust', 'sentadilla-libre', 'remo-con-barra'],
  },
  {
    slug: 'hip-thrust',
    id: 'hip-thrust-barra',
    name: 'Hip Thrust con Barra (Empuje de Cadera)',
    shortName: 'Hip Thrust',
    muscleGroup: 'Pierna y Glúteo',
    secondaryMuscles: 'Glúteo mayor, Isquiosurales, Cuádriceps',
    equipment: 'Barra olímpica, almohadilla y banco estable',
    difficulty: 'Principiante / Intermedio',
    idealReps: '8 - 12 repeticiones',
    restTime: '2 a 3 min',
    seoTitle: 'Hip Thrust con Barra: Guía Técnica y Errores para Glúteos',
    seoDescription:
      'Cómo hacer Hip Thrust correctamente para máxima activación del glúteo mayor: altura de escápulas, posición de tibias y retroversión pélvica.',
    quickAnswer:
      'El Hip Thrust con barra es el ejercicio específico de extensión de cadera que aplica máxima tensión al glúteo mayor en la posición de acortamiento (arriba), con casi cero fatiga en la espalda baja. Combinado con una sentadilla o RDL que trabaje el glúteo en estiramiento, forma el dúo más efectivo para su desarrollo.',
    technique: [
      'Usa un banco estable ( idealmente de 38-43 cm de altura; si es alto, apoya los pies sobre discos o step bajo) y coloca una almohadilla gruesa sobre la barra a la altura del pliegue pélvico.',
      'Apoya únicamente la punta inferior de tus omóplatos en el borde del banco, deslizando la columna como una bisagra rígida en bloque.',
      'Coloca los pies a la anchura de hombros con punteras algo abiertas de modo que, en el punto más alto del empuje, tus tibias queden totalmente verticales a 90° respecto al suelo.',
      'Mantén la vista fija hacia adelante (mentón recogido mirando una pared frontal, no al techo) y empuja con los talones haciendo una leve retroversión pélvica al bloquear.',
      'Aguanta 1 segundo apretando fuerte los glúteos arriba y baja controlado sin perder la alineación de costillas y pelvis.',
    ],
    biomechanicsGuide: [
      'En 2023, Plotkin, Contreras et al. compararon directamente el crecimiento muscular de Hip Thrust frente a Sentadilla trasera y hallaron ganancias similares de masa en el glúteo mayor, destacando que el Hip Thrust logra una activación máxima en el bloqueo final sin fatigar cuádriceps ni erectores lumbares.',
      'Mantener la mirada al frente (flexión torácica ligera / costillas bajas) bloquea automáticamente la columna lumbar en posición neutra e impide arquear la espalda baja en lugar de extender realmente la cadera.',
      'La distancia de tus pies define qué músculo trabaja más: pies demasiado lejos disparan los isquiosurales (pueden dar calambres); pies demasiado cerca transfieren carga al cuádriceps; tibias a 90° arriba clavan la tensión en el glúteo.',
    ],
    mistakesList: [
      {
        mistake: 'Mirar al techo al subir arqueando la zona lumbar.',
        fix: 'Mira fijo hacia delante todo el tiempo ("como si sostuvieras una pelota bajo la barbilla") para que el movimiento pivote solo desde tu cadera.',
      },
      {
        mistake: 'Colocar un banco demasiado alto que te obligue a doblar la espalda para alcanzarlo.',
        fix: 'Si el banco supera la altura de tu mitad de espinilla, usa un banco de hip thrust específico o apoya un disco plano debajo de la espalda/pies para igualar alturas.',
      },
      {
        mistake: 'Dejar que la barra ruede hacia el ombligo o caiga de golpe abajo.',
        fix: 'Sujeta la barra con ambas manos bloqueando su posición sobre el hueso ilíaco y controla el descenso durante 2 segundos.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Haz 1 serie de activación sin barra (puente de glúteo a una pierna × 10 reps) y 2 series ascendentes (50 % × 8, 75 % × 5) antes de cargar discos pesados.',
      rule:
        'Trabaja en 8 a 12 repeticiones con pausa de 1 segundo arriba. Cuando completes todas las series de 12 reps sin perder la altura de cadera ni el bloqueo final, añade 5 kg totales.',
      rirTarget: 'RIR 1-2 en series principales; al tener poca fatiga axial, puedes mantener descansos de 2 a 2,5 minutos.',
    },
    variations: [
      {
        name: 'Hip Thrust en Máquina Específica (Plate Loaded)',
        whenToUse: 'Ahorra muchísimo tiempo de montaje de barra/discos y ofrece trayectoria guiada súper cómoda.',
      },
      {
        name: 'Hip Thrust Unilateral o B-Stance con Mancuerna',
        whenToUse: 'Ideal en casa o gimnasio lleno para corregir asimetrías sin necesitar 140 kg de barra.',
      },
      {
        name: 'Kas Glute Bridge (Puente de Glúteo Corto)',
        whenToUse: 'Enfatiza el tercio superior del rango con menos recorrido de rodilla cuando sientes demasiado el cuádriceps.',
      },
    ],
    commonMistake:
      'Arquear la espalda baja mirando al techo en vez de mantener las costillas bajas y realizar retroversión pélvica arriba.',
    faqs: [
      {
        q: '¿Hip Thrust o Sentadilla para crecer glúteos?',
        a: 'Lo ideal es combinar ambos: la sentadilla profunda y la búlgara trabajan el glúteo en estiramiento bajo carga, y el Hip Thrust lo remata con máxima tensión en acortamiento sin agotar tus cuádriceps ni espalda.',
      },
      {
        q: '¿Por qué me tiran los isquios atrás del muslo o se me suben las pantorrillas?',
        a: 'Tus pies están un paso demasiado adelantados. Acerca ligeramente los talones hacia el banco para que al subir las espinillas queden totalmente perpendiculares (90°).',
      },
      {
        q: '¿Hace falta tocar el suelo con los discos en cada repetición?',
        a: 'No es obligatorio si las placas son grandes o buscas tensión continua; puedes parar un instante antes o rozar el suelo suavemente sin rebotar.',
      },
      {
        q: '¿Cuántas veces a la semana hacer Hip Thrust?',
        a: 'De 1 a 2 veces por semana en rangos de 3-4 series funciona genial porque genera poco daño muscular y recupera rápido.',
      },
    ],
    references: [
      {
        title: 'Plotkin, D. L., Contreras, B. M., et al. (2023). Hip thrust and back squat training elicit similar gluteus muscle hypertrophy. Front Physiol.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/37877099/',
      },
      {
        title: 'Kubo, K., et al. (2019). Effects of squat training with different depths on lower limb muscle volumes. Eur J Appl Physiol.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/31230110/',
      },
    ],
    relatedSlugs: ['sentadilla-bulgara', 'peso-muerto-rumano', 'sentadilla-libre'],
  },
  {
    slug: 'dominadas-jalon-pecho',
    id: 'dominadas-pronas-lastradas',
    name: 'Dominadas Pronas y Jalón al Pecho',
    shortName: 'Dominadas y Jalón',
    muscleGroup: 'Espalda',
    secondaryMuscles: 'Dorsal ancho, Redondo mayor, Bíceps, Trapecio inferior',
    equipment: 'Barra de dominadas o Polea alta',
    difficulty: 'Intermedio',
    idealReps: '6 - 10 reps (Dominadas) | 8 - 12 reps (Jalón)',
    restTime: '2 a 3 min',
    seoTitle: 'Dominadas y Jalón al Pecho: Técnica para Amplitud Dorsal',
    seoDescription:
      'Mejora tus dominadas pronas y jalón al pecho: depresión escapular inicial, trayectoria de codos y progresión con lastre.',
    quickAnswer:
      'Las dominadas y el jalón al pecho son los patrones verticales esenciales para desarrollar anchura de espalda (dorsal ancho y redondo mayor). Más allá del ancho del agarre, lo que multiplica la activación dorsal es iniciar cada repetición bajando los hombros lejos de las orejas y tirar con los codos hacia tus bolsillos.',
    technique: [
      'Sujeta la barra o el maneral con un agarre prono o neutro ligeramente superior al ancho de tus hombros (aprox. 1,2 a 1,5 veces el ancho biacromial).',
      'Desde brazos completamente estirados arriba, inicia el movimiento deprimiendo las escápulas (bajando los hombros) antes de doblar los codos.',
      'Saca ligeramente el pecho hacia la barra y tracciona dirigiendo los codos hacia abajo y ligeramente adelante (plano escapular), nunca solo detrás de la espalda.',
      'Sube hasta que la barbilla supere limpiamente la barra (en dominadas) o el maneral toque la clavícula superior (en jalón) y controla el regreso 2-3 segundos estirando dorsales arriba.',
    ],
    biomechanicsGuide: [
      'Investigaciones comparando amplitudes de agarre en jalón al pecho (Andersen et al., 2014; Lusk et al., 2010) confirman que un agarre medio (~1,5 veces el ancho de hombros) iguala la activación del dorsal ancho frente a agarres ultra anchos, pero permite mover cargas significativamente mayores con mayor recorrido y comodidad en los hombros.',
      'Pensar en "bajar los codos hacia las caderas" en lugar de pensar en "subir la cabeza a la barra" cambia por completo el reclutamiento muscular, evitando que el bíceps braquial robe toda la serie y colapse antes de que el dorsal llegue al estímulo necesario.',
      'Combinar una versión vertical pronada/neutra ancha (para fibras ilíacas/superiores) con un agarre neutro más cerrado al frente aprovecha distintas líneas de tiro sobre el dorsal ancho.',
    ],
    mistakesList: [
      {
        mistake: 'Usar un agarre extremadamente abierto creyendo que así ensanchas más la espalda.',
        fix: 'Reduce ligeramente la anchura justo fuera de tus hombros; ganarás rango de estiramiento completo y mayor fuerza real en el dorsal.',
      },
      {
        mistake: 'Encoger los hombros hacia las orejas en la parte alta del tirón (dominada o jalón).',
        fix: 'Saca pecho y aleja siempre los hombros de las orejas al tirar; mantén el tronco firme evitando balancear el torso hacia atrás en exceso.',
      },
      {
        mistake: 'Quedarse corto en la subida o no estirar por completo arriba.',
        fix: 'Cada repetición válida debe empezar con los brazos extendidos (pequeño estiramiento dorsal) y terminar con el pecho arriba.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Haz 2 series de aproximación en polea alta o dominadas asistidas (50 % × 8 reps y 75 % × 4 reps) activando la depresión escapular.',
      rule:
        'Si aún no llegas a 6 dominadas limpias, construye base en el jalón al pecho hasta igualar o superar tu peso corporal en 8-10 reps. Cuando hagas 3×10 dominadas estrictas, añade lastre progresivo en cinturón (+2,5 kg a +5 kg).',
      rirTarget: 'Trabaja con RIR 1-2 y descansa 2 a 3 minutos entre series para no perder calidad técnica.',
    },
    variations: [
      {
        name: 'Jalón al Pecho con Agarre Neutro Estrecho (Triángulo / Mag Grip)',
        whenToUse: 'Coloca los brazos en el plano sagital frente a ti, enfatizando muchísimo la porción inferior/torácica del dorsal con cero dolor de hombro.',
      },
      {
        name: 'Dominadas Supinas (Chin-Ups)',
        whenToUse: 'Involucran fuertemente el bíceps como asistente y suelen ser más fáciles para progresar tus primeras repeticiones libres.',
      },
      {
        name: 'Jalón Unilateral en Polea Alta',
        whenToUse: 'Permite alinear cada brazo exactamente con las fibras de un dorsal a la vez y lograr un estiramiento brutal.',
      },
    ],
    commonMistake:
      'Tirar exclusivamente con los bíceps encogiendo los hombros hacia las orejas y balanceando las piernas.',
    faqs: [
      {
        q: '¿Dominadas o jalón al pecho: cuál es mejor para hipertrofia?',
        a: 'Si puedes hacer 6-12 dominadas estrictas controladas (o con lastre), ambos estimulan de forma similar el dorsal ancho; el jalón ofrece más estabilidad y progresión microscópica, mientras las dominadas dan gran estímulo de core y transferencia atlética.',
      },
      {
        q: '¿Sirve de algo hacer el jalón trasnuca?',
        a: 'No aporta mayor crecimiento dorsal que el jalón al pecho frontal y sí pone al hombro en rotación externa extrema bajo carga, aumentando el riesgo de pinzamiento. Hazlo siempre por delante.',
      },
      {
        q: '¿Cómo mejorar si no me hago ni 1 dominada?',
        a: 'Combina series de jalón al pecho pesado (6-10 reps) con negativas excéntricas controladas de 4 segundos en barra libre y dominadas asistidas con goma fina o máquina.',
      },
      {
        q: '¿Puedo usar straps en el jalón o en dominadas?',
        a: 'Sí: cuando tu peso corporal o carga en polea hace que se te abran los dedos antes de cansar la espalda, las correas permiten aislar al 100 % el dorsal.',
      },
    ],
    references: [
      {
        title: 'Andersen, V., et al. (2014). Effects of grip width on muscle strength and activation in the lat pull-down. J Strength Cond Res.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/24662157/',
      },
      {
        title: 'Lusk, S. J., et al. (2010). Grip width and forearm orientation effects on muscle activity during the lat pull-down.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/20543740/',
      },
    ],
    relatedSlugs: ['remo-con-barra', 'curl-de-biceps', 'peso-muerto-rumano'],
  },
  {
    slug: 'remo-con-barra',
    id: 'remo-con-barra',
    name: 'Remo con Barra (Pendlay / 45°) y Remo en Polea',
    shortName: 'Remo con Barra',
    muscleGroup: 'Espalda',
    secondaryMuscles: 'Dorsal ancho, Romboides, Trapecio medio, Deltoides posterior',
    equipment: 'Barra olímpica o Polea baja (Gironda)',
    difficulty: 'Intermedio',
    idealReps: '6 - 10 reps (Barra) | 10 - 12 reps (Polea)',
    restTime: '2 a 3 min',
    seoTitle: 'Remo con Barra y Remo Gironda: Densidad de Espalda',
    seoDescription:
      'Cómo ejecutar el Remo con Barra a 45° y el remo en polea baja para engrosar dorsal ancho, romboides y trapecio medio sin balanceos.',
    quickAnswer:
      'El remo horizontal es indispensable para construir grosor y densidad en la parte media y superior de la espalda (romboides, trapecio medio y dorsal). Ya sea con barra libre a 45° o apoyado en polea/máquina, la clave está en permitir que las escápulas se estiren al frente abajo y retraerlas con control al llevar los codos atrás.',
    technique: [
      'En remo con barra a 45°, agarra la barra prono un poco más ancho que hombros, desbloquea rodillas e inclina el torso a ~45° manteniendo la espalda plana.',
      'Mantén el abdomen firme para que el ángulo de tu torso no cambie durante las repeticiones (ni te levantes al tirar).',
      'Tira de la barra hacia la boca del estómago o el ombligo dirigiendo los codos hacia atrás, nunca solo hacia arriba.',
      'Aprieta un instante arriba y controla el descenso 2 segundos permitiendo que los hombros y escápulas se abran suavemente al final del recorrido.',
    ],
    biomechanicsGuide: [
      'La dirección hacia donde tiras cambia el reparto muscular: llevar la barra baja hacia el ombligo con codos pegados al cuerpo enfatiza más el dorsal ancho; llevarla ligeramente más alta con codos abiertos a ~45°-60° hacia el esternón bajo trabaja de lleno el trapecio medio, romboides y deltoides posterior.',
      'El remo libre con barra exige mucho trabajo isométrico de los erectores espinales e isquiosurales para sostener el tronco. Si entrenas pesado en sentadilla o peso muerto esa misma semana y notas la lumbar cargada, alternar el remo con barra con un remo con pecho apoyado (T-Bar o máquina) te dará más hipertrofia con mucha menos fatiga lumbar.',
      'Evita la inercia excesiva: cada vez que pegas un tirón levantando el tronco, robas el trabajo dinámico del trapecio y dorsal para regalárselo a los extensores lumbares.',
    ],
    mistakesList: [
      {
        mistake: 'Poner demasiados kilos y terminar haciendo el ejercicio casi de pie sacudiendo la espalda.',
        fix: 'Grábate de lado: si tu torso sube y baja más de 10°-15°, baja el peso y clava tu inclinación fija.',
      },
      {
        mistake: 'Dejar las escápulas totalmente bloqueadas atrás sin permitir estiramiento abajo.',
        fix: 'Controla el descenso y deja que los omóplatos se deslicen suavemente hacia adelante (protracción controlada) antes de iniciar la siguiente tracción.',
      },
      {
        mistake: 'Tirar únicamente flexionando las muñecas y sobrecargando los antebrazos.',
        fix: 'Imagina tus manos como simples ganchos pasivos y dirige el movimiento pensando únicamente en llevar los codos hacia atrás.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Realiza 2 series progresivas de 6-8 reps al 50 % y 75 % del peso efectivo ajustando la postura estable del torso.',
      rule:
        'Usa rango de 6 a 10 reps en remo libre con barra (RIR 1-2) o 8 a 12 reps en remo con apoyo/polea. Sube 2,5 kg al completar todas las repeticiones con técnica estricta.',
      rirTarget: 'Descansa 2 a 3 minutos entre series; en remos libres prioriza RIR 1-2 sin deformar la espalda.',
    },
    variations: [
      {
        name: 'Remo con Pecho Apoyado en Banco o Máquina (Chest-Supported Row)',
        whenToUse: 'La mejor variante para hipertrofia pura cuando buscas aislar espalda alta y media sin fatigar la zona lumbar.',
      },
      {
        name: 'Remo Gironda en Polea Baja',
        whenToUse: 'Mantiene tensión uniforme en todo el recorrido y permite jugar fácilmente con distintos manerales (neutro estrecho o barra ancha).',
      },
      {
        name: 'Remo Pendlay (desde el suelo en cada rep)',
        whenToUse: 'Excelente para fuerza explosiva de tirón horizontal descansando la lumbar brevemente entre repeticiones.',
      },
    ],
    commonMistake:
      'Usar demasiado impulso lumbar levantando el torso en cada repetición para mover más peso del que controla la espalda.',
    faqs: [
      {
        q: '¿Qué es mejor: remo con barra a 45° o remo en polea/máquina con apoyo?',
        a: 'Si buscas estética e hipertrofia de espalda sin agotar tu lumbar, un remo apoyado en pecho o máquina suele rendir aún más; el remo libre con barra aporta gran fuerza estabilizadora global si lo controlas bien.',
      },
      {
        q: '¿Agarre prono o supino en el remo con barra?',
        a: 'El agarre prono permite alinear mejor codos y dorsal/espalda alta sin sobrecargar el tendón del bíceps cuando mueves cargas pesadas.',
      },
      {
        q: '¿Debo juntar los omóplatos en cada repetición?',
        a: 'Sí, retraer las escápulas arriba mientras dejas que se abran de forma controlada abajo asegura el recorrido anatómico completo de romboides y trapecio medio.',
      },
      {
        q: '¿Cuántas series de remo a la semana son recomendables?',
        a: 'Combinar 6-8 series semanales de tracciones horizontales (remos) con 6-8 de tracciones verticales (dominadas/jalones) equilibra el desarrollo completo en V y densidad dorsal.',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
      {
        title: 'Andersen, V., et al. (2014). Effects of grip width on muscle strength and activation in back pulling movements.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/24662157/',
      },
    ],
    relatedSlugs: ['dominadas-jalon-pecho', 'peso-muerto-rumano', 'curl-de-biceps'],
  },
  {
    slug: 'press-militar',
    id: 'press-militar-hombros',
    name: 'Press Militar con Barra o Mancuernas',
    shortName: 'Press Militar',
    muscleGroup: 'Hombros',
    secondaryMuscles: 'Deltoides anterior y lateral, Tríceps, Trapecio superior',
    equipment: 'Barra olímpica o Mancuernas',
    difficulty: 'Intermedio',
    idealReps: '6 - 10 repeticiones',
    restTime: '2 a 3 min',
    seoTitle: 'Press Militar de Hombros: Técnica Segura en Plano Escapular',
    seoDescription:
      'Aprende el Press Militar con barra o mancuernas: bloqueo lumbar, ángulo de codos a 30° y progresión de fuerza para hombros fuertes.',
    quickAnswer:
      'El press militar es el ejercicio básico por excelencia de fuerza vertical para el deltoides anterior y el tríceps. Para proteger la articulación acromioclavicular y evitar dolor lumbar, mantén los codos ligeramente adelantados (plano escapular a ~30°) y aprieta fuerte glúteos y abdomen para no arquear la espalda.',
    technique: [
      'Si lo haces con barra de pie, coloca las manos justo por fuera de tus hombros con los codos ligeramente por delante de la barra (antebrazos verticales vistos de frente).',
      'Si usas mancuernas sentado, pon el respaldo casi vertical (80°-85°, no totalmente a 90° rígido) y adelanta los codos unos 30° en plano escapular.',
      'Toma aire al abdomen, aprieta glúteos y abdominales para bloquear la pelvis en posición neutra antes de iniciar el empuje.',
      'Empuja en línea vertical pegado a la cara (echando levemente la barbilla atrás para que pase la barra) y mete la cabeza bajo la barra al bloquear arriba.',
      'Baja controlado hasta que la barra roce la parte alta del pecho/clavículas (o las mancuernas alcancen la altura de las orejas/hombros).',
    ],
    biomechanicsGuide: [
      'Alinear los húmeros a unos 30° por delante del plano frontal (el llamado plano escapular) coincide con la orientación anatómica natural de la escápula sobre la caja torácica. Empujar desde ahí deja más espacio libre al tendón del supraespinoso que abrir los codos a 180° hacia los lados.',
      'De pie trabajas mucho más el core y la estabilidad global, pero sentado en banco con respaldo sólido eliminas los pequeños balanceos de cadera y puedes llevar el hombro con mayor seguridad a un rango de 8-12 repeticiones para hipertrofia.',
      'Como el deltoides anterior ya recibe muchísimo estímulo indirecto en el press de banca y el press inclinado, no suele hacer falta un volumen gigante de press militar en una misma semana; 3-6 series semanales bien hechas bastan en la mayoría de rutinas.',
    ],
    mistakesList: [
      {
        mistake: 'Abrir totalmente los codos hacia los laterales como una portería.',
        fix: 'Gira los codos ligeramente hacia adelante (~30°), alineados justo debajo de tus muñecas.',
      },
      {
        mistake: 'Arquear mucho la espalda baja convirtiendo el press vertical en un press inclinado de pie.',
        fix: 'Contrae fuerte glúteos y costillas abajo antes de empujar; si sigues arqueando, reduce 5 kg o pásate a la versión sentada con respaldo.',
      },
      {
        mistake: 'Ayudarse con un pequeño rebote de rodillas (Push Press) cuando buscas hipertrofia estricta.',
        fix: 'Mantén las rodillas bloqueadas sin flexión para que la fuerza nazca exclusivamente de hombros y tríceps.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Realiza 2-3 series ligeras progresivas (barra vacía × 8, 55 % × 5, 80 % × 2) cuidando la movilidad torácica.',
      rule:
        'Progresa en rango de 6 a 10 repeticiones. Al tratarse de un grupo más pequeño que pecho o pierna, las subidas de peso son más graduales: sube 1,25-2,5 kg totales (o usa microdiscos) cuando alcances el tope de reps.',
      rirTarget: 'Mantén RIR 1-2 y descansa 2 a 3 minutos entre series.',
    },
    variations: [
      {
        name: 'Press de Hombros Sentado con Mancuernas',
        whenToUse: 'Más estabilidad de espalda, mayor libertad articular de muñeca y menor fatiga sistémica para hipertrofia.',
      },
      {
        name: 'Press Landmine a Una Mano (Barra en Esquina)',
        whenToUse: 'El arco diagonal natural del Landmine es la alternativa más amigable del mundo para hombros con molestias en vertical puro.',
      },
      {
        name: 'Press de Hombros en Máquina Convergente',
        whenToUse: 'Excelente estabilidad al final de una sesión de empuje para apretar el deltoides sin riesgo técnico.',
      },
    ],
    commonMistake:
      'Abrir los codos totalmente hacia los lados o impulsar la barra con las piernas (Push Press) cuando buscas hipertrofia estricta.',
    faqs: [
      {
        q: '¿Por qué el press militar no ensancha tanto los hombros visto de frente?',
        a: 'Porque su perfil de resistencia y flexión de hombro trabajan principalmente la cabeza anterior del deltoides; para dar esa anchura visual "3D", debes priorizar las elevaciones laterales para el deltoides medio.',
      },
      {
        q: '¿De pie o sentado para ganar masa muscular?',
        a: 'Sentado en banco a ~80° suele generar algo más de estímulo estable para hipertrofia de hombro; de pie es genial si quieres trabajar también fuerza funcional y estabilidad del core.',
      },
      {
        q: '¿El press trasnuca es recomendable?',
        a: 'Para la gran mayoría de levantadores no merece la pena: coloca la articulación en abducción y rotación externa máxima bajo compresión. Trabaja siempre por delante de la cabeza.',
      },
      {
        q: '¿Cuántos kilos es un buen press militar?',
        a: 'Mover el 60-75 % de tu peso corporal en press militar estricto con barra suele indicar un nivel sólido de fuerza de tren superior. Calcula tus porcentajes en la Calculadora 1RM.',
      },
    ],
    references: [
      {
        title: 'Lauver, J. D., et al. (2015). Influence of bench angle on upper extremity muscular activation (anterior deltoid vs pectoralis).',
        url: 'https://pubmed.ncbi.nlm.nih.gov/25799093/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2019). How many times per week should a muscle be trained to maximize muscle hypertrophy?',
        url: 'https://pubmed.ncbi.nlm.nih.gov/30558493/',
      },
    ],
    relatedSlugs: ['elevaciones-laterales', 'press-de-banca', 'extension-de-triceps'],
  },
  {
    slug: 'elevaciones-laterales',
    id: 'elevaciones-laterales-polea-mancuerna',
    name: 'Elevaciones Laterales con Mancuernas o Polea',
    shortName: 'Elevaciones Laterales',
    muscleGroup: 'Hombros',
    secondaryMuscles: 'Deltoides lateral (haz medio)',
    equipment: 'Mancuernas o Polea baja a la altura de la muñeca',
    difficulty: 'Principiante',
    idealReps: '12 - 16 reps controladas',
    restTime: '90 s a 2 min',
    seoTitle: 'Elevaciones Laterales: Cómo Ensanchar Hombros Sin Trapecio',
    seoDescription:
      'Técnica perfecta de elevaciones laterales en plano escapular con mancuernas o polea para aislar el deltoides medio y ganar anchura.',
    quickAnswer:
      'Las elevaciones laterales son el único ejercicio imprescindible para aislar el deltoides lateral y construir hombros anchos y redondeados. Su error más común es cargar demasiado peso y tirar con el trapecio: funciona muchísimo mejor pensar en alejar las manos hacia las paredes laterales en plano escapular con control excéntrico.',
    technique: [
      'Ponte de pie estable (o sentado con ligero apoyo) sosteniendo mancuernas o el maneral de una polea situada a la altura de tu muñeca o muslo.',
      'Inclina los brazos ligeramente unos 15°-20° hacia adelante (plano escapular) con una microflexión fija de codo (sin doblar ni estirar el brazo en medio de la serie).',
      'Eleva los brazos pensando en empujar las mancuernas lejos hacia las paredes de los lados —no hacia arriba— hasta que los brazos queden paralelos al suelo.',
      'Mantén los hombros bajos (sin encogerlos hacia las orejas) y desciende en 2 segundos manteniendo la tensión antes de descansar abajo.',
    ],
    biomechanicsGuide: [
      'Con mancuernas, la gravedad genera máxima tensión arriba (brazo a 90°) y prácticamente cero tensión abajo junto a los muslos. En cambio, en polea baja colocada a la altura de la muñeca o cadera, el cable tira en diagonal y mantiene tensión máxima justo cuando el deltoides lateral empieza a contraerse en estiramiento.',
      'Por eso combinar elevaciones laterales en polea y mancuerna —o hacerlas en plano escapular evitando girar excesivamente los pulgares hacia abajo ("vaciar jarras")— maximiza la hipertrofia del haz lateral con total salud del manguito rotador.',
      'El deltoides medio responde genial a repeticiones moderadas-altas (12-20 reps) y recupera rápido, por lo que tolera entrenar con alta frecuencia (2 o 3 veces por semana).',
    ],
    mistakesList: [
      {
        mistake: 'Coger mancuernas demasiado pesadas y balancear la cadera para subirlas.',
        fix: 'Baja el peso (incluso a 6-10 kg por mano bien controlados), apoya la espalda en un banco inclinado si hace falta y frena totalmente la bajada.',
      },
      {
        mistake: 'Girar el meñique hacia el techo y el pulgar hacia el suelo en rotación interna forzada.',
        fix: 'Mantén los nudillos alineados o el pulgar neutra/levemente elevado en plano escapular; protegerás el supraespinoso sin perder activación lateral.',
      },
      {
        mistake: 'Encoger los trapecios hacia el cuello al subir las manos.',
        fix: 'Relaja el cuello hacia abajo y piensa en que tus muñecas barren un arco lo más amplio posible hacia las esquinas de la sala.',
      },
    ],
    progressionProtocol: {
      warmup:
        '1 serie ligera de 12-15 reps con mancuernas muy suaves o goma para lubricar la cápsula del hombro.',
      rule:
        'Progresa entre 12 y 16 repeticiones (o hasta 20 reps) dado que los saltos de peso en mancuernas pequeñas son porcentualmente altos: pasa de 8 kg a 10 kg solo cuando completes 3-4 series de 16 reps estrictas sin tirones.',
      rirTarget: 'En este ejercicio de bajo estrés articular puedes acercarte mucho al fallo (RIR 0-1) descansando 90 segundos.',
    },
    variations: [
      {
        name: 'Elevaciones Laterales en Polea a Altura de Muñeca',
        whenToUse: 'Nuestra variante favorita para estímulo en estiramiento con tensión constante desde el primer grado de subida.',
      },
      {
        name: 'Elevaciones Laterales en Máquina de Hombros',
        whenToUse: 'Muy estable y perfecta para técnicas de alta intensidad (myo-reps o drop sets) sin involucrar trapecio ni lumbar.',
      },
      {
        name: 'Elevaciones Laterales Inclinadas en Banco (Egyptian / Cable)',
        whenToUse: 'Cambia ligeramente el ángulo de resistencia para exprimir más el tercio inferior del movimiento.',
      },
    ],
    commonMistake:
      'Elegir mancuernas demasiado pesadas y balancear la cadera en cada repetición.',
    faqs: [
      {
        q: '¿Polea o mancuernas para elevaciones laterales?',
        a: 'Ambas funcionan, pero la polea (a altura de cadera/muñeca) ofrece una curva de resistencia más pareja en la parte baja del estiramiento. Alternar o hacer una de cada en la semana es ideal.',
      },
      {
        q: '¿Hay que subir las mancuernas por encima de la línea del hombro?',
        a: 'Para hipertrofia pura del deltoides lateral, subir hasta la horizontal (90°) o un pelín más basta; mucho más arriba el trapecio superior se lleva casi todo el movimiento.',
      },
      {
        q: '¿Por qué me duele delante del hombro al hacer elevaciones laterales?',
        a: 'Probablemente llevas los pulgares rotados hacia abajo o haces el movimiento muy atrás en vez de adelantar los brazos 15°-20° en plano escapular.',
      },
      {
        q: '¿Cuántas veces a la semana entrenar hombros laterales?',
        a: 'Al ser un músculo pequeño que recupera rápido, entre 2 y 3 veces por semana sumando 10-14 series totales semanales da resultados excelentes.',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2019). Training frequency and muscle hypertrophy meta-analysis.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/30558493/',
      },
    ],
    relatedSlugs: ['press-militar', 'press-inclinado-mancuernas', 'extension-de-triceps'],
  },
  {
    slug: 'curl-de-biceps',
    id: 'curl-biceps-inclinado-barra-z',
    name: 'Curl de Bíceps en Banco Inclinado y Barra Z',
    shortName: 'Curl de Bíceps',
    muscleGroup: 'Brazos',
    secondaryMuscles: 'Bíceps braquial (cabeza larga y corta), Braquial',
    equipment: 'Mancuernas en banco a 45°-60° o Barra Z',
    difficulty: 'Principiante',
    idealReps: '8 - 12 repeticiones',
    restTime: '90 s a 2 min',
    seoTitle: 'Curl de Bíceps Inclinado y Barra Z: Máxima Hipertrofia',
    seoDescription:
      'Cómo hacer curl de bíceps con estiramiento completo bajo carga: fijación de codos, supinación y control excéntrico.',
    quickAnswer:
      'Para maximizar el crecimiento del bíceps braquial no basta con doblar el codo con inercia: debes extender el brazo por completo abajo en cada repetición y combinar variantes con el codo ligeramente atrás del torso (banco inclinado o polea atrás) para estirar la cabeza larga sin mover el hombro.',
    technique: [
      'En banco inclinado (45°-60°), apoya la espalda y deja colgar los brazos detrás del plano del tronco con las palmas mirando al frente o en neutro al inicio.',
      'Mantén la parte superior del brazo (húmero) prácticamente congelada como un ancla; el movimiento debe nacer solo del codo.',
      'Flexiona subiendo las mancuernas mientras supinas ligeramente la muñeca (girando el meñique hacia arriba/afuera) y aprieta 0,5 segundos arriba.',
      'Baja en 2-3 segundos estirando por completo el brazo abajo hasta notar tensión en el bíceps sin despegar los omóplatos del banco.',
    ],
    biomechanicsGuide: [
      'El bíceps braquial es biarticular: cruza tanto el codo como el hombro. Por eso, cuando extiendes el hombro llevando el codo detrás del cuerpo en un banco inclinado (o con una polea detrás de ti), la cabeza larga del bíceps recibe un estiramiento completo bajo tensión.',
      'Estudios recientes sobre rango de movimiento en curl de brazo (Pedrosa et al., 2023) muestran que trabajar la fase inicial estirada del recorrido promueve adaptaciones hipertróficas mayores que limitarse solo a la mitad superior acortada.',
      'Usar una Barra Z en tus series más pesadas de pie alivia la tensión angular en las muñecas y el radio frente a una barra recta completamente rígida.',
    ],
    mistakesList: [
      {
        mistake: 'Balancear la espalda baja y adelantar los codos hacia el frente en cada subida.',
        fix: 'Si quieres enfocar el bíceps real, baja 2 kg y mantén el codo fijo; adelantar el codo pasa el trabajo al deltoides anterior.',
      },
      {
        mistake: 'Acortar los últimos centímetros de bajada dejando los codos semidoblados.',
        fix: 'Estira el codo totalmente en cada repetición controlada: justo ese tramo inferior estirado es el más valioso para crecer.',
      },
      {
        mistake: 'Flexionar las muñecas hacia adentro doblando las manos hacia los antebrazos.',
        fix: 'Mantén las muñecas firmes en línea neutra con el antebrazo para que el flexor del carpo no limite tu carga.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Si ya hiciste dominadas o remos en la sesión, tus bíceps ya están calientes; con 1 serie ligera × 10 reps es suficiente antes de empezar.',
      rule:
        'Usa doble progresión en 8 a 12 repeticiones (o 10-15 en polea). Sube al siguiente escalón de peso solo cuando completes las repeticiones objetivo bajando en 2 segundos reales.',
      rirTarget: 'Llega cerca del fallo (RIR 0-1) descansando 90 segundos a 2 minutos entre series.',
    },
    variations: [
      {
        name: 'Curl en Polea Detrás del Cuerpo (Bayesian Curl)',
        whenToUse: 'Estiramiento máximo del bíceps con resistencia de cable constante justo en el punto más estirado abajo.',
      },
      {
        name: 'Curl en Banco Scott / Predicador (Preacher Curl)',
        whenToUse: 'Bloquea cualquier trampa de hombro o espalda; da un pico máximo de tensión en el tramo inicial estirado.',
      },
      {
        name: 'Curl Martillo (Hammer Curl)',
        whenToUse: 'El agarre neutro activa fuertemente el braquial y el braquiorradial, dando mayor grosor lateral al brazo y antebrazo.',
      },
    ],
    commonMistake:
      'Adelantar los codos al subir el peso o acortar la mitad inferior del recorrido.',
    faqs: [
      {
        q: '¿Qué es mejor para brazos: curl con barra Z o mancuernas inclinadas?',
        a: 'Se complementan de maravilla: la barra Z te deja aplicar gran carga mecánica con comodidad de muñeca, y el banco inclinado o polea Bayesian estira a tope la cabeza larga.',
      },
      {
        q: '¿Con qué frecuencia puedo entrenar bíceps?',
        a: 'Es un músculo que recupera muy rápido: 2 a 3 veces por semana repartiendo 8 a 14 series directas semanales (contando el estímulo previo de remos y dominadas) funciona muy bien.',
      },
      {
        q: '¿Sirve el curl 21 o las superseries?',
        a: 'Como técnica puntual de congestión al final de la sesión pueden ser divertidas, pero para ganar tamaño a largo plazo manda progresar en cargas en series convencionales completas de 8-12 reps.',
      },
      {
        q: '¿Por qué me duele el antebrazo en el curl con barra recta?',
        a: 'La supinación completa forzada de la barra recta estresa a muchas personas en la inserción del radio; cambiar a barra Z o mancuernas resuelve el problema al instante.',
      },
    ],
    references: [
      {
        title: 'Pedrosa, G. F., et al. (2023). Training in the Initial Range of Motion Promotes Greater Muscle Adaptations Than at Final in the Arm Curl.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/36828324/',
      },
      {
        title: 'Pedrosa, G. F., et al. (2022). Partial range of motion training elicits favorable improvements when carried out at long muscle lengths.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/33977835/',
      },
    ],
    relatedSlugs: ['dominadas-jalon-pecho', 'remo-con-barra', 'extension-de-triceps'],
  },
  {
    slug: 'extension-de-triceps',
    id: 'extension-triceps-polea-katana',
    name: 'Extensión de Tríceps en Polea Alta y Trasnuca (Overhead)',
    shortName: 'Extensión de Tríceps',
    muscleGroup: 'Brazos',
    secondaryMuscles: 'Tríceps braquial (cabeza lateral, medial y larga)',
    equipment: 'Polea con cuerda o barra recta',
    difficulty: 'Principiante',
    idealReps: '10 - 15 repeticiones',
    restTime: '90 s a 2 min',
    seoTitle: 'Extensión de Tríceps en Polea y Overhead: Guía Técnica',
    seoDescription:
      'Trabaja las tres cabezas del tríceps combinando extensión en polea alta y trasnuca overhead para estimular la cabeza larga.',
    quickAnswer:
      'El tríceps supone alrededor de dos tercios del volumen total del brazo. Como su cabeza larga cruza la articulación del hombro, la ciencia reciente demuestra que añadir extensiones por encima de la cabeza (overhead) en polea o mancuerna produce una hipertrofia notablemente superior frente a hacer solo empujes abajo con el brazo pegado al costado.',
    technique: [
      'En extensión de polea alta, agarra la barra V, recta o cuerda doble larga, da medio paso atrás inclinándote unos 15° adelante y clava los codos pegados a tus costillas.',
      'Extiende únicamente el antebrazo hacia abajo hasta bloquear totalmente los codos apretando un instante el tríceps sin llevar los hombros hacia adelante.',
      'Controla la subida 2 segundos permitiendo que el antebrazo suba todo lo posible sobre el bíceps sin que se separen ni suban los codos.',
      'En la variante Overhead (trasnuca en polea), coloca la polea abajo/media, da la espalda, lleva los codos elevados junto a la cabeza, deja estirar a fondo los tríceps detrás y extiende fuerte adelante.',
    ],
    biomechanicsGuide: [
      'En 2023, Maeo et al. compararon entrenar la extensión de codo con el brazo por encima de la cabeza frente a la posición neutra al costado y hallaron alrededor de un 40 % más de hipertrofia global del tríceps —especialmente en la cabeza larga— gracias al estiramiento completo en flexión de hombro.',
      'Sin embargo, la extensión en polea alta con brazos pegados al tronco sigue siendo excelente para estimular la cabeza lateral y medial sin fatigar el hombro, por lo que incluir ambas variantes en tu semana cubre todas las regiones del tríceps.',
      'Un detalle ergonómico importante: si usas una cuerda estándar corta, muchas veces choca con tus muslos antes de extender del todo el codo; usar dos cuerdas unidas o una barra recta/V en pronación permite extender al 100 % cómodamente.',
    ],
    mistakesList: [
      {
        mistake: 'Echar todo el peso del torso sobre la cuerda balanceando hombros y espalda.',
        fix: 'Mantén los codos clavados en el aire como si tuvieran un eje fijo atravesándolos; solo debe girar la bisagra del codo.',
      },
      {
        mistake: 'Recortar la flexión arriba quedándose en un recorrido corto de 45°.',
        fix: 'Deja que las manos suban hasta tocar casi tus bíceps/pecho en cada subida controlada para estirar las fibras bajo carga.',
      },
      {
        mistake: 'Hacer siempre el mismo empuje hacia abajo y olvidar el trabajo por encima de la cabeza.',
        fix: 'Dedica al menos 1 de tus 2 ejercicios semanales de tríceps a una extensión overhead en polea (katana o cuerda trasnuca).',
      },
    ],
    progressionProtocol: {
      warmup:
        'Tras tus presses de pecho u hombro el codo ya está caliente; haz 1 serie de bombeo suave × 12 reps para comprobar molestias antes de cargar.',
      rule:
        'Trabaja en 10 a 15 repeticiones estrictas. Sube la placa de polea cuando superes 3 series de 15 repeticiones con bloqueo limpio abajo.',
      rirTarget: 'Acércate al fallo técnico (RIR 0-1) descansando 90 segundos entre series.',
    },
    variations: [
      {
        name: 'Extensión Overhead "Katana" en Polea con Dos Cuerdas',
        whenToUse: 'Estira la cabeza larga del tríceps con resistencia uniforme y casi cero molestia de codos frente a la mancuerna trasnuca.',
      },
      {
        name: 'Press Francés (Skullcrusher) con Barra Z Llevada Tras la Cabeza',
        whenToUse: 'Permite mucha sobrecarga en estiramiento llevando la barra ligeramente detrás del cráneo en banco plano.',
      },
      {
        name: 'Extensión con Barra V o Recta en Polea Alta',
        whenToUse: 'Fácil de estabilizar y progresar con cargas más pesadas sin que falle el agarre de cuerda.',
      },
    ],
    commonMistake:
      'Mover los hombros y echarse encima de la cuerda usando el pecho y el abdomen.',
    faqs: [
      {
        q: '¿Cuerda o barra en polea para tríceps?',
        a: 'Ambas trabajan las 3 cabezas. La barra V o recta suele ofrecer más estabilidad y permite cargar un poco más sin cansar las manos; una cuerda doble larga da mayor libertad de muñeca al final.',
      },
      {
        q: '¿Por qué me duelen los codos al hacer press francés o trasnuca?',
        a: 'Suele pasar si bajas demasiado rápido sin calentar o con agarre muy rígido. Prueba a hacer la versión en polea (cables) o mantén los codos ligeramente más apuntando arriba/adelante en lugar de abrirlos.',
      },
      {
        q: '¿Hacer solo press de banca ya basta para tríceps?',
        a: 'Los presses desarrollan muy bien las cabezas lateral y medial, pero estimulan poco la cabeza larga; añadir extensiones aisladas (sobre todo overhead) marca la diferencia en el tamaño del brazo.',
      },
      {
        q: '¿Cuántas series directas de tríceps semanales necesito?',
        a: 'Si ya haces presses de pecho y hombro, añadir entre 6 y 12 series directas semanales repartidas en 2 días suele ser el punto óptimo.',
      },
    ],
    references: [
      {
        title: 'Maeo, S., et al. (2023). Triceps brachii hypertrophy is substantially greater after elbow extension training performed in the overhead versus neutral arm position. Eur J Sport Sci.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/35833444/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
    ],
    relatedSlugs: ['press-de-banca', 'press-inclinado-mancuernas', 'curl-de-biceps'],
  },
  {
    slug: 'crunch-abdominal',
    id: 'crunch-polea-rueda-abdominal',
    name: 'Crunch Abdominal en Polea Alta y Rueda Abdominal',
    shortName: 'Crunch Abdominal',
    muscleGroup: 'Abdomen y Core',
    secondaryMuscles: 'Recto abdominal, Oblicuos, Transverso',
    equipment: 'Polea alta con cuerda o Ab Wheel',
    difficulty: 'Intermedio',
    idealReps: '10 - 15 reps con sobrecarga',
    restTime: '90 segundos',
    seoTitle: 'Crunch Abdominal en Polea Alta: Cómo Marcar Abdomen',
    seoDescription:
      'Aplica sobrecarga progresiva real en el abdomen mediante flexión espinal en polea alta o rueda abdominal sin tirar de los flexores de cadera.',
    quickAnswer:
      'Hacer 200 abdominales diarios sin peso solo entrena resistencia muscular, no hipertrofia. Para desarrollar los "cuadritos" del recto abdominal y que se noten mejor incluso sin porcentajes extremos de grasa, necesitas flexión espinal bajo carga progresiva (como crunch en polea alta o elevaciones de piernas flexionando la pelvis) en rangos de 10 a 15 repeticiones.',
    technique: [
      'Coloca una cuerda en la polea alta, arrodíllate a ~1 metro de distancia sobre una colchoneta y fija ambos extremos de la cuerda a los lados de tu cuello/frente (sin tirar de la nuca).',
      'Bloquea tus caderas y glúteos en posición fija; imagina que están pegados a una pared invisible detrás de ti para que no suban ni bajen.',
      'Expulsa el aire mientras enrollas únicamente la columna vertebral llevando el esternón hacia la pelvis (como si quisieras meter los codos hacia el ombligo, no al suelo).',
      'Aprieta el abdomen abajo durante 1 segundo sintiendo la contracción total y vuelve arriba despacio estirando ligeramente la espalda alta con control.',
    ],
    biomechanicsGuide: [
      'La función anatómica principal del recto abdominal es aproximar las costillas hacia la pelvis (flexión espinal). Cuando bajas manteniendo la espalda plana y simplemente doblas la cadera como una reverencia, quien realiza el 80 % del trabajo son el psoas ilíaco y el recto femoral, no el abdomen.',
      'El crunch en polea alta o en máquina específica permite añadir placas de peso semana a semana exactamente igual que harías en curl de bíceps o press de banca, aplicando verdadera sobrecarga progresiva en 8-15 repeticiones.',
      'Combinar un ejercicio de flexión espinal dinámica (crunch en polea) con un ejercicio anti-extensión (Rueda Abdominal / Ab Wheel) construye un core estéticamente grueso y funcionalmente férreo para sentadillas y pesos muertos.',
    ],
    mistakesList: [
      {
        mistake: 'Sentarse sobre los talones manteniendo la espalda recta haciendo una reverencia de cadera.',
        fix: 'Clava la cadera rígida en ángulo fijo y dobla exclusivamente el torso redondeando la zona dorsal/lumbar hacia adentro.',
      },
      {
        mistake: 'Tirar de la cuerda con los brazos y los dorsales en vez de usar los abdominales.',
        fix: 'Sujeta la cuerda apoyada fija contra tus hombros/sienes y no dejes que los codos se separen ni cambien su ángulo respecto a tu cabeza.',
      },
      {
        mistake: 'No completar la subida dejando el abdomen siempre encogido.',
        fix: 'Estira suavemente el torso en la fase excéntrica para trabajar todo el rango de contracción a estiramiento del recto abdominal.',
      },
    ],
    progressionProtocol: {
      warmup:
        'Apenas requiere calentamiento tras una sesión normal; realiza 1 serie ligera × 10 reps para encontrar la distancia idónea de rodillas respecto a la polea.',
      rule:
        'Trabaja 3 series de 10 a 15 repeticiones con 1 segundo de contracción abajo. Cuando hagas 3×15 reps sin mover la cadera ni tirar de cadera, sube 1 placa de peso.',
      rirTarget: 'Trabaja en RIR 1-2 descansando 90 segundos entre series.',
    },
    variations: [
      {
        name: 'Elevación de Piernas Colgado con Retroversión Pélvica',
        whenToUse: 'Recuerda subir las rodillas o punteras enroscando la pelvis hacia el pecho —no solo levantar piernas rectas— para implicar de verdad el recto abdominal.',
      },
      {
        name: 'Rueda Abdominal (Ab Wheel Rollout)',
        whenToUse: 'Trabajo brutal de anti-extensión para todo el core anterior sin sobrecargar la polea.',
      },
      {
        name: 'Crunch en Máquina Selectorizada de Abdomen',
        whenToUse: 'Estabilidad total si te cuesta coordinar el bloqueo de cadera en la polea con cuerda.',
      },
    ],
    commonMistake:
      'Flexionar la cadera sentándose sobre los talones con la espalda recta en vez de curvar el abdomen.',
    faqs: [
      {
        q: '¿Hacer abdominales quema grasa de la barriga?',
        a: 'No existe la pérdida de grasa localizada. Entrenar el abdomen con peso aumenta el grosor y relieve muscular de los abdominales, pero destaparlos depende del déficit calórico global que puedes calcular en nuestra Calculadora de Calorías y Macros.',
      },
      {
        q: '¿Cuántas veces a la semana entrenar abdomen?',
        a: '2 o 3 veces por semana al final de tus sesiones (6 a 9 series totales semanales intensas) es más que suficiente si también haces sentadillas, remos y presses pesados.',
      },
      {
        q: '¿Por qué me duelen los flexores de la cadera al hacer abdominales?',
        a: 'Porque estás pivotando en la articulación de la cadera con la espalda rígida en lugar de flexionar la columna acercando costillas y pubis.',
      },
      {
        q: '¿Cuánto peso debo poner en la polea?',
        a: 'El necesario para que hacer más de 12-15 repeticiones con exhalación controlada y cadera totalmente inmóvil te cueste esfuerzo real.',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
      {
        title: 'Morton, R. W., et al. (2018). Protein supplementation and resistance training-induced gains in muscle mass and strength.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
      },
    ],
    relatedSlugs: ['sentadilla-libre', 'peso-muerto-rumano', 'dominadas-jalon-pecho'],
  },
];

export const PUBLIC_ROUTINES = [
  {
    slug: 'push-pull-legs',
    name: 'Rutina Push Pull Legs (Empuje - Tirón - Pierna)',
    shortName: 'Push Pull Legs (PPL)',
    days: '3 o 6 días / semana',
    level: 'Intermedio / Avanzado',
    goal: 'Hipertrofia y Fuerza Óptima',
    weeklyVolume: '12 - 18 series efectivas por grupo muscular (Frecuencia 2 en 6 días)',
    seoTitle: 'Rutina Push Pull Legs (PPL): Plantilla Día a Día y Series',
    seoDescription:
      'Rutina completa Push Pull Legs (Empuje, Tirón, Pierna) de 3 o 6 días para ganar masa muscular con ejercicios exactos, series, reps y RIR.',
    desc: 'Divide el cuerpo según patrones biomecánicos: Día 1 Empuje (Pecho, Hombro, Tríceps), Día 2 Tirón (Espalda, Bíceps, Deltoides posterior) y Día 3 Pierna completa y Glúteo.',
    quickVerdict:
      'La división Push Pull Legs (Empuje, Tirón, Pierna) es una de las estructuras más populares y eficientes de la historia moderna de la hipertrofia. Agrupar en cada sesión los músculos que trabajan juntos en el mismo patrón biomecánico evita solapamientos de fatiga entre días seguidos —por ejemplo, nunca entrenas pecho al día siguiente de reventar hombros o tríceps—.',
    weeklyDistribution: [
      'Si dispones de 6 días a la semana, encadenas Empuje -> Tirón -> Pierna -> Empuje -> Tirón -> Pierna -> Descanso (o un esquema 3 días on / 1 descanso rotativo para recuperar aún mejor el sistema nervioso). Así alcanzas Frecuencia 2 en absolutamente todos los grupos musculares con sesiones de 55-70 minutos.',
      'Si solo puedes entrenar 3 días a la semana (por ejemplo Lunes Push, Miércoles Pull, Viernes Legs), esta plantilla sigue siendo totalmente funcional: cada grupo trabaja una vez a la semana con volumen concentrado, aunque para principiantes de 3 días suele rendir mejor una Full Body.',
      'El orden de los ejercicios dentro de cada día está pensado para exprimir primero los multiarticulares pesados frescos (Press de Banca, Dominadas, Sentadilla Libre) y rematar después con aislamientos estables donde acercarse más al fallo sin riesgo técnico.',
    ],
    progressionAndRir:
      'Aplica doble progresión en todos los ejercicios: muévete dentro del rango marcado dejando RIR 1-2 en los multiarticulares grandes y acercándote a RIR 0-1 en elevaciones laterales, curls y extensiones. Cuando alcances el tope de repeticiones en todas tus series limpias, sube 2,5 kg en tren superior o 2,5-5 kg en pierna. Programa una semana de descarga ligera (reduciendo series a la mitad) cada 6-8 semanas de progreso continuo.',
    idealFor: [
      'Personas intermedias o avanzadas que disfrutan entrenando 5 o 6 días por semana sesiones limpias y directas.',
      'Atletas con buena capacidad de recuperación (sueño de 7-9 horas y alimentación controlada) que quieren acumular 12-18 series semanales por músculo sin sesiones interminables de 2 horas.',
      'Quienes buscan una estética equilibrada en V, brazos completos y piernas sólidas sin solapar fatiga articular.',
    ],
    avoidOrAdaptIf: [
      'Solo puedes ir 3 o 4 días al gimnasio con seguridad: en ese caso te dará mucha más frecuencia útil la Torso-Pierna 4 días o la Full Body 3 días.',
      'Notas fatiga crónica de codos o lumbar en la versión de 6 días seguidos: cambia al formato PPL + Descanso (3 días trabajo, 1 descanso) o recorta 1 serie por ejercicio.',
    ],
    nutritionAndRecovery:
      'Para sostener 5-6 entrenamientos semanales de Push Pull Legs, asegúrate de cubrir entre 1,6 y 2,2 g de proteína por kilo de peso corporal y suficiente aporte de carbohidratos alrededor de tus sesiones. Si tu objetivo es ganar masa muscular limpia, calcula un superávit ligero del 10-15 % en la Calculadora de Calorías y Macros de Pro Fitness Glass.',
    schedule: [
      {
        dayTitle: 'Día 1 · Empuje (Push: Pecho, Hombro, Tríceps)',
        exercises: [
          { slug: 'press-de-banca', sets: '3-4 series × 5-8 reps (RIR 1-2)' },
          { slug: 'press-inclinado-mancuernas', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'press-militar', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'elevaciones-laterales', sets: '4 series × 12-16 reps (RIR 1)' },
          { slug: 'extension-de-triceps', sets: '3 series × 10-15 reps (RIR 1)' },
        ],
      },
      {
        dayTitle: 'Día 2 · Tirón (Pull: Espalda, Bíceps, Core)',
        exercises: [
          { slug: 'dominadas-jalon-pecho', sets: '3-4 series × 6-10 reps (RIR 1-2)' },
          { slug: 'remo-con-barra', sets: '3-4 series × 8-10 reps (RIR 1-2)' },
          { slug: 'curl-de-biceps', sets: '3-4 series × 8-12 reps (RIR 1)' },
          { slug: 'crunch-abdominal', sets: '3 series × 10-15 reps (RIR 1)' },
        ],
      },
      {
        dayTitle: 'Día 3 · Pierna Completa y Glúteo (Legs)',
        exercises: [
          { slug: 'sentadilla-libre', sets: '3-4 series × 5-8 reps (RIR 2)' },
          { slug: 'peso-muerto-rumano', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'sentadilla-bulgara', sets: '3 series × 8-12 reps por pierna (RIR 1-2)' },
          { slug: 'hip-thrust', sets: '3 series × 8-12 reps (RIR 1-2)' },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Es mejor hacer Push Pull Legs 6 días seguidos o 3 días sí y 1 descanso?',
        a: 'Para la mayoría de personas que entrenan intenso con RIR 1-2, descansar 1 día cada 3 entrenamientos (PPL - Descanso - PPL) evita que el sistema nervioso se agote al llegar al segundo bloque semanal.',
      },
      {
        q: '¿En el segundo ciclo de la semana puedo variar algún ejercicio?',
        a: '¡Claro! Por ejemplo, en Empuje B puedes abrir con Press Inclinado o Press Militar en lugar de Banca Plana, y en Pierna B priorizar Peso Muerto Rumano o Hip Thrust antes de Búlgara.',
      },
      {
        q: '¿Cuánto debo descansar entre series en esta rutina?',
        a: 'Descansa 2,5-3,5 minutos en básicos multiarticulares (banca, sentadilla, rumano, dominadas) y 90 segundos a 2 minutos en aislamientos (laterales, curls, extensiones).',
      },
      {
        q: '¿Cómo sé qué pesos usar el primer día?',
        a: 'Estima tu carga inicial con nuestra Calculadora 1RM gratuita tomando entre el 70 % y el 80 % para rangos de 8-10 reps y registra cada serie en la app para superarla la siguiente semana.',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., Grgic, J., & Krieger, J. (2019). How many times per week should a muscle be trained to maximize muscle hypertrophy?',
        url: 'https://pubmed.ncbi.nlm.nih.gov/30558493/',
      },
      {
        title: 'Schoenfeld, B. J., Ogborn, D., & Krieger, J. W. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
      {
        title: 'Morton, R. W., et al. (2018). Protein supplementation and resistance training-induced gains in muscle mass and strength.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
      },
    ],
  },
  {
    slug: 'torso-pierna-4-dias',
    name: 'Rutina Torso - Pierna (Upper / Lower)',
    shortName: 'Torso - Pierna (4 días)',
    days: '4 días / semana',
    level: 'Principiante / Intermedio / Avanzado',
    goal: 'Máxima Recuperación y Frecuencia 2',
    weeklyVolume: '10 - 16 series semanales por grupo muscular con 3 días completos de descanso',
    seoTitle: 'Rutina Torso Pierna 4 Días (Upper Lower) para Hipertrofia',
    seoDescription:
      'La mejor rutina Torso Pierna de 4 días con frecuencia 2: distribución semanal lunes-martes-jueves-viernes, series, repeticiones y descansos.',
    desc: 'Entrena cada grupo muscular 2 veces por semana con 3 días completos de descanso. Ideal para progresar en cargas cada semana sin acumular fatiga excesiva.',
    quickVerdict:
      'Para el 80 % de personas que compaginan gimnasio con trabajo o estudios, la Torso-Pierna de 4 días es probablemente la rutina más equilibrada y sostenible que existe. Consigues estimular cada músculo dos veces por semana (Frecuencia 2) mientras disfrutas de 3 días completos libres a la semana para recuperarte y progresar en cargas sin estancarte.',
    weeklyDistribution: [
      'El calendario clásico reparte las sesiones en Lunes (Torso A), Martes (Pierna A), Miércoles (Descanso), Jueves (Torso B), Viernes (Pierna B), y Sábado-Domingo libres. Alternar el foco entre sesión A y sesión B mantiene la frescura mental y ataca distintos ángulos musculares.',
      'En los días de Torso combinas empujes y tracciones en el mismo día (por ejemplo Press de Banca seguido de Remo con Barra); como un patrón descansa al antagonista del otro, rindes mucho mejor en fuerza que metiendo cuatro ejercicios seguidos del mismo músculo.',
      'En los días de Pierna alternas un día centrado en Sentadilla Libre + bisagra ligera (Pierna A) con otro centrado en Peso Muerto Rumano + Sentadilla Búlgara (Pierna B), evitando fundir la espalda baja haciendo sentadilla pesada y peso muerto pesado juntos.',
    ],
    progressionAndRir:
      'Al tener 3 días enteros de recuperación semanal, esta rutina premia ser ambicioso en la sobrecarga progresiva: anota cada kilo y repetición de Torso A/B y Pierna A/B y busca batir al menos 1 repetición o 1,25-2,5 kg respecto a la semana previa en la mayoría de ejercicios principales respetando RIR 1-2.',
    idealFor: [
      'Cualquier nivel (principiante con 3-6 meses de experiencia, intermedio o avanzado) que quiera progresar fuerte entrenando 4 días fijos a la semana.',
      'Personas que buscan fuerza y masa muscular equilibrada en pecho, espalda, hombros y pierna sin saturar las articulaciones.',
      'Etapas de volumen o incluso de definición donde recuperar entre sesiones marca la diferencia.',
    ],
    avoidOrAdaptIf: [
      'Quieres priorizar muchísimo tus brazos o hombros frente al resto del cuerpo y prefieres sesiones más cortas dedicadas solo a ellos (en ese caso considera PPL o Arnold Split).',
      'Tus sesiones de Torso superan los 75 minutos: puedes mover elevaciones laterales o abdomen al final del día de Pierna para equilibrar duraciones.',
    ],
    nutritionAndRecovery:
      'Aprovecha los 3 días de descanso semanal para caminar ligero (NEAT activo) sin añadir cardio agresivo que robe recuperación a tus piernas entre martes y viernes. Asegúrate de dormir 7-8 horas y ajustar tu objetivo calórico en la Calculadora de Calorías y Macros.',
    schedule: [
      {
        dayTitle: 'Día 1 y Día 3 · Torso (Upper: Pecho, Espalda, Hombros, Brazos)',
        exercises: [
          { slug: 'press-de-banca', sets: '3 series × 6-8 reps (Día 1) / Press Inclinado 3×8-12 (Día 3)' },
          { slug: 'remo-con-barra', sets: '3 series × 8-10 reps (RIR 1-2)' },
          { slug: 'dominadas-jalon-pecho', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'press-militar', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'elevaciones-laterales', sets: '3 series × 12-16 reps (RIR 1)' },
          { slug: 'curl-de-biceps', sets: '2-3 series × 8-12 reps (RIR 1)' },
          { slug: 'extension-de-triceps', sets: '2-3 series × 10-15 reps (RIR 1)' },
        ],
      },
      {
        dayTitle: 'Día 2 y Día 4 · Pierna (Lower: Cuádriceps, Isquios, Glúteo, Core)',
        exercises: [
          { slug: 'sentadilla-libre', sets: '3 series × 5-8 reps (Día 2) / Sentadilla Búlgara 3×8-10 (Día 4)' },
          { slug: 'peso-muerto-rumano', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'hip-thrust', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'crunch-abdominal', sets: '3 series × 12-15 reps (RIR 1)' },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Torso-Pierna o Push Pull Legs si voy 4 días al gimnasio?',
        a: 'Torso-Pierna 4 días sin duda: te da Frecuencia 2 real en todos los grupos musculares todas las semanas, mientras que PPL en 4 días deja las frecuencias descompensadas cada semana.',
      },
      {
        q: '¿Se desarrollan bien los brazos en una Torso-Pierna?',
        a: 'Sí, sobre todo si en Torso B empiezas o priorizas antes los bíceps/tríceps (o los mueves al principio del día de Pierna si notas los codos cansados tras remar y empujar).',
      },
      {
        q: '¿Puedo mover un día al sábado si falto entre semana?',
        a: 'Totalmente: lo único importante es no entrenar dos días de Torso seguidos ni dos días de Pierna seguidos sin al menos 48 horas entre ellos.',
      },
      {
        q: '¿Cuánto dura cada sesión normalmente?',
        a: 'Alrededor de 55 a 70 minutos si respetas tus descansos (2-3 min en básicos, 90 s en brazos y laterales).',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., Ogborn, D., & Krieger, J. W. (2016). Effects of resistance training frequency on measures of muscle hypertrophy.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27102172/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2019). How many times per week should a muscle be trained to maximize muscle hypertrophy?',
        url: 'https://pubmed.ncbi.nlm.nih.gov/30558493/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2016). Longer interset rest periods enhance muscle strength and hypertrophy.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27128148/',
      },
    ],
  },
  {
    slug: 'full-body-cientifica',
    name: 'Rutina Full Body Científica (3 Días)',
    shortName: 'Full Body 3 Días',
    days: '3 días / semana (L - X - V)',
    level: 'Principiante / Intermedio',
    goal: 'Eficiencia, Fuerza Base e Hipertrofia (Frecuencia 3)',
    weeklyVolume: '9 - 12 series de alta calidad por grupo muscular repartidas en 3 sesiones',
    seoTitle: 'Rutina Full Body de 3 Días para Ganar Músculo en el Gimnasio',
    seoDescription:
      'Rutina Full Body científica para lunes, miércoles y viernes: prioriza básicos multiarticulares, sobrecarga progresiva y máxima eficiencia.',
    desc: 'Estimula todo el cuerpo en cada sesión priorizando multiarticulares (Sentadilla, Press de Banca, Dominadas, Peso Muerto Rumano y Press Militar).',
    quickVerdict:
      'Si solo puedes entrenar 3 días por semana —o estás empezando y quieres acelerar tu dominio técnico y tu síntesis proteica al máximo—, la Full Body de 3 días es imbatible. Al repartir el estímulo de cada músculo entre Lunes, Miércoles y Viernes, casi todas tus series se hacen totalmente fresco y con altísima calidad mecánica (sin "series basura").',
    weeklyDistribution: [
      'La estructura alterna Sesión A (Lunes y Viernes, con énfasis en Sentadilla, Press de Banca y Remo) y Sesión B (Miércoles, con énfasis en Peso Muerto Rumano, Press Inclinado, Dominadas e Hip Thrust). La semana siguiente puedes invertir el orden (B-A-B) para que todos los patrones reciban igual atención.',
      'Con 3 series efectivas bien intensas por ejercicio alcanzas entre 9 y 12 series semanales de altísimo valor por músculo, dentro de la franja óptima de eficiencia descrita en los metaanálisis de volumen semanal.',
      'Al disponer de 48 horas completas de descanso entre cada sesión (y 72 horas el fin de semana), es muy difícil sobreentrenar y el progreso en cargas de los ejercicios básicos es rapidísimo durante los primeros meses.',
    ],
    progressionAndRir:
      'Cada vez que repitas Sesión A o B intenta añadir al menos 1 repetición total en tus series o subir 1,25-2,5 kg si alcanzaste el tope del rango manteniendo RIR 1-2. En ejercicios muy técnicos como sentadilla libre y peso muerto rumano prioriza la limpieza del movimiento antes que apurar el fallo muscular.',
    idealFor: [
      'Principiantes e intermedios que quieren transformar su físico entrenando únicamente 3 días a la semana (1 hora por sesión).',
      'Personas con agenda muy apretada o que practican otro deporte (fútbol, running, artes marciales) los días libres.',
      'Fases de recomposición corporal o pérdida de grasa para retener toda tu fuerza y masa muscular con poco desgaste semanal.',
    ],
    avoidOrAdaptIf: [
      'Disfrutas yendo 5-6 días a la semana al gimnasio y prefieres centrarte en 1-2 músculos por día: en ese caso te gustará más PPL o Arnold Split.',
      'Eres muy avanzado moviendo sentadillas de más de 160 kg y presses muy altos: hacer pierna y torso pesado en el mismo día puede resultar muy exigente.',
    ],
    nutritionAndRecovery:
      'Los días libres (Martes, Jueves y fin de semana) es cuando tu cuerpo realmente repara y construye el tejido muscular estimulado en la sesión. Mantén tu ingesta diaria de proteína estable (~1,6-2 g/kg) todos los días, no solo los días que pisas el gimnasio.',
    schedule: [
      {
        dayTitle: 'Sesión A · Lunes y Viernes (Énfasis Fuerza y Básicos)',
        exercises: [
          { slug: 'sentadilla-libre', sets: '3 series × 6-8 reps (RIR 2)' },
          { slug: 'press-de-banca', sets: '3 series × 6-10 reps (RIR 1-2)' },
          { slug: 'remo-con-barra', sets: '3 series × 8-10 reps (RIR 1-2)' },
          { slug: 'elevaciones-laterales', sets: '3 series × 12-16 reps (RIR 1)' },
          { slug: 'curl-de-biceps', sets: '2 series × 10-12 reps (RIR 1)' },
        ],
      },
      {
        dayTitle: 'Sesión B · Miércoles (Énfasis Posterior y Estabilidad)',
        exercises: [
          { slug: 'peso-muerto-rumano', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'press-inclinado-mancuernas', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'dominadas-jalon-pecho', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'hip-thrust', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'extension-de-triceps', sets: '2-3 series × 10-15 reps (RIR 1)' },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Se puede ganar mucho músculo yendo solo 3 días al gimnasio?',
        a: 'Sí: cuando el volumen semanal total está entre 9 y 12 series efectivas de alta calidad por músculo y aplicas sobrecarga progresiva real, 3 días de Full Body producen excelentes ganancias musculares.',
      },
      {
        q: '¿Por qué no hay 5 ejercicios de brazo en esta rutina?',
        a: 'Porque los remos, dominadas, press de banca y press inclinado ya trabajan intensamente bíceps y tríceps en los 3 días de la semana; añadir 2-3 series directas de aislamiento por sesión los remata sin saturar los codos.',
      },
      {
        q: '¿Puedo hacer esta Full Body Martes, Jueves y Sábado?',
        a: 'Por supuesto: cualquier reparto que deje al menos 1 día de descanso entre sesiones (L-X-V o M-J-S) funciona exactamente igual.',
      },
      {
        q: '¿Cuánto tiempo tarda en verse progreso con Full Body 3 días?',
        a: 'Las mejoras de fuerza y técnica suelen notarse desde las primeras 2-3 semanas; los cambios visuales estables aparecen a partir de las 8-12 semanas registrando tus marcas.',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., et al. (2019). Training frequency and muscle hypertrophy meta-analysis.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/30558493/',
      },
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and hypertrophy.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
      {
        title: 'Morton, R. W., et al. (2018). Protein supplementation and resistance training-induced gains in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/28698222/',
      },
    ],
  },
  {
    slug: 'arnold-split',
    name: 'Rutina Arnold Split (6 Días Antagonista)',
    shortName: 'Arnold Split (6 días)',
    days: '6 días / semana',
    level: 'Intermedio / Avanzado',
    goal: 'Prioridad en Brazos, Hombros y Volumen Alto',
    weeklyVolume: '14 - 20 series semanales con superseries antagonistas pecho/espalda y bíceps/tríceps',
    seoTitle: 'Rutina Arnold Split de 6 Días: Pecho/Espalda, Hombro/Brazo y Pierna',
    seoDescription:
      'Distribución clásica Arnold Split adaptada a la ciencia moderna: combina pecho y espalda, prioriza hombros y brazos frescos y entrena pierna 2 veces por semana.',
    desc: 'Agrupa Pecho + Espalda en día 1, Hombros + Bíceps + Tríceps en día 2 y Pierna en día 3, repitiendo dos ciclos por semana para dar prioridad real a los brazos.',
    quickVerdict:
      'La Arnold Split nació en la era dorada del culturismo y sigue siendo hoy una de las distribuciones favoritas para quienes notan los hombros y los brazos rezagados. ¿El motivo? A diferencia de Push Pull Legs —donde llegas a tríceps y bíceps ya cansado tras empujar pecho o remar espalda—, aquí dedicas un día completo en exclusiva a entrenar hombros, bíceps y tríceps totalmente frescos.',
    weeklyDistribution: [
      'Ciclo de 3 días repetido dos veces por semana: Día 1 Pecho + Espalda (emparejamiento antagonista clásico), Día 2 Hombros + Brazos completos, Día 3 Pierna + Core, más 1 día de descanso completo (o esquema rotativo 3 días sí / 1 descanso si necesitas más margen).',
      'En el Día 1 puedes alternar series de pecho y espalda (por ejemplo una serie de Press de Banca, descansas 90 segundos, haces una serie de Dominadas/Jalón, descansas 90 segundos): esta estrategia de superseries o pares antagonistas ahorra mucho tiempo y permite mantener una altísima producción de fuerza.',
      'El Día 2 aprovecha toda tu energía fresca para Press Militar, Elevaciones Laterales pesadas y trabajo completo de Bíceps + Tríceps antes del Día 3 de Pierna.',
    ],
    progressionAndRir:
      'Al entrenar 6 días por semana con alto volumen acumulado (14-20 series por grupo muscular), el control de la fatiga es obligatorio: mantén RIR 1-2 casi todo el tiempo en lugar de ir al fallo absoluto en todas las series de pecho y espalda, o los hombros acumularán cansancio justo antes del Día 2. Programa descargas cada 6 semanas.',
    idealFor: [
      'Levantadores intermedios y avanzados que quieren priorizar estéticamente brazos (bíceps/tríceps) y anchura de hombros.',
      'Personas que llevan años haciendo Push Pull Legs y quieren un cambio de estímulo altamente motivante.',
      'Quienes tienen tiempo y buena recuperación (alimentación en superávit o mantenimiento y 7-8 horas de sueño) para entrenar 5-6 días por semana.',
    ],
    avoidOrAdaptIf: [
      'Eres principiante (< 1 año entrenando serio): tanto volumen semanal suele ser innecesario y te progresará mejor una Full Body o Torso-Pierna.',
      'Sientes molestias previas en tendones del hombro o codo: si haces pecho/espalda lunes y hombro/brazo martes, darte un día de descanso intermedio o vigilar los ejercicios con codos muy cargados evita sobrecargas.',
    ],
    nutritionAndRecovery:
      'La Arnold Split consume mucha energía semanal: no la hagas en un déficit calórico agresivo sin recortar volumen un 25-30 %. Calcula tus macros y proteínas recomendadas (1,6-2,2 g/kg) en nuestra Calculadora de Calorías y Macros y registra tus tiempos de descanso en Pro Fitness Glass para evitar sesiones eternas.',
    schedule: [
      {
        dayTitle: 'Día 1 · Pecho y Espalda (Antagonistas)',
        exercises: [
          { slug: 'press-de-banca', sets: '3-4 series × 6-8 reps (RIR 1-2)' },
          { slug: 'dominadas-jalon-pecho', sets: '3-4 series × 6-10 reps (RIR 1-2)' },
          { slug: 'press-inclinado-mancuernas', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'remo-con-barra', sets: '3 series × 8-10 reps (RIR 1-2)' },
        ],
      },
      {
        dayTitle: 'Día 2 · Hombros y Brazos Completos',
        exercises: [
          { slug: 'press-militar', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'elevaciones-laterales', sets: '4 series × 12-16 reps (RIR 0-1)' },
          { slug: 'curl-de-biceps', sets: '4 series × 8-12 reps (RIR 1)' },
          { slug: 'extension-de-triceps', sets: '4 series × 10-15 reps (RIR 1)' },
        ],
      },
      {
        dayTitle: 'Día 3 · Pierna y Core',
        exercises: [
          { slug: 'sentadilla-libre', sets: '3 series × 5-8 reps (RIR 2)' },
          { slug: 'peso-muerto-rumano', sets: '3 series × 6-10 reps (RIR 2)' },
          { slug: 'sentadilla-bulgara', sets: '3 series × 8-12 reps/pierna (RIR 1-2)' },
          { slug: 'hip-thrust', sets: '3 series × 8-12 reps (RIR 1-2)' },
          { slug: 'crunch-abdominal', sets: '3 series × 10-15 reps (RIR 1)' },
        ],
      },
    ],
    faqs: [
      {
        q: '¿Es mejor la Arnold Split o Push Pull Legs?',
        a: 'Push Pull Legs gestiona algo mejor la recuperación articular de hombros y codos porque nunca empujas dos días seguidos; Arnold Split gana cuando tu prioridad absoluta es entrenar los brazos y hombros frescos al 100 %.',
      },
      {
        q: '¿Se pueden hacer superseries de Pecho y Espalda en el Día 1?',
        a: 'Sí, alternar un ejercicio de pecho con uno de espalda descansando 60-90 segundos entre ambos ahorra mucho tiempo de sesión y mantiene un excelente rendimiento en fuerza.',
      },
      {
        q: '¿No se fatigan los hombros haciendo Pecho el Día 1 y Hombros el Día 2?',
        a: 'El deltoides anterior sí trabaja en pecho, por eso el Día 2 solo lleva 3 series moderadas de Press Militar (RIR 2) y pone el mayor protagonismo en el deltoides lateral y brazos, que estaban frescos.',
      },
      {
        q: '¿Cuántas series semanales salen en total por músculo?',
        a: 'Al hacer dos vueltas a la semana, acumulas entre 12 y 16 series directas por grupo muscular (y algo más en brazo sumando trabajo indirecto), un rango muy sólido para intermedios-avanzados.',
      },
    ],
    references: [
      {
        title: 'Schoenfeld, B. J., et al. (2017). Dose-response relationship between weekly resistance training volume and increases in muscle mass.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/27433992/',
      },
      {
        title: 'Maeo, S., et al. (2023). Triceps brachii hypertrophy after overhead vs neutral elbow extension training.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/35833444/',
      },
      {
        title: 'Pedrosa, G. F., et al. (2023). Training in the Initial Range of Motion Promotes Greater Muscle Adaptations in Arm Curl.',
        url: 'https://pubmed.ncbi.nlm.nih.gov/36828324/',
      },
    ],
  },
];

export const findExerciseBySlug = (slug = '') =>
  PUBLIC_EXERCISES.find((ex) => ex.slug === slug || ex.id === slug) || null;

export const findRoutineBySlug = (slug = '') =>
  PUBLIC_ROUTINES.find((r) => r.slug === slug) || null;
