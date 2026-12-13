/* backend/scripts/upgradeAlcoholArticleSeo.js */
import models from '../models/index.js';
import { sanitizeNewsContent } from '../utils/newsSanitizer.js';
import { computeReadingTime } from '../services/newsAutomationService.js';

const { News } = models;

const BROKEN_HEADING_PAIRS = [
  ['### Tensión', 'Mecánica: El Rey de la Hipertrofia'],
  ['## Implementación', 'Práctica: Control del Tempo y Aplicación'],
  ['## Tabla Comparativa:', 'Impacto del Tempo en el TUT y la Hipertrofia'],
  ['## Descanso', 'Pasivo: Cero Esfuerzo, Cero Estrés'],
  ['## Rango', 'Completo vs Parciales en Estiramiento'],
  ['## Comparativa:', 'Ayuno 16/8 vs Distribución Tradicional'],
  ['## Comparativa:', 'Serie Tradicional vs. Serie Cluster'],
  ['## El efecto Muscle', 'Full y la refractariedad anabólica'],
  ['## Estrategias', 'Clave para Sensibilizar tu Músculo'],
  ['### Protocolo', 'Práctico de Aplicación en el Gimnasio'],
  ['## BFR vs', 'Entrenamiento Pesado Tradicional'],
  ['## La Ciencia', 'Detrás del Estiramiento Bajo Carga'],
  ['## El Protocolo Expres:', 'Cómo aplicarlo en tu entrenamiento'],
  ['## Protocolo', 'Ideal: Cómo Estructurar tus Sesiones'],
];

const ALCOHOL_ARTICLE = {
  slug: 'alcohol-y-hipertrofia-efectos-musculo',
  title: '¿Puedo beber cerveza si voy al gimnasio? Alcohol e hipertrofia según la ciencia',
  seo_title: '¿Puedo beber cerveza si voy al gym? Alcohol e hipertrofia',
  seo_description:
    'Descubre cuánta cerveza o alcohol frena realmente la hipertrofia, qué dicen los estudios sobre mTOR y fuerza y cómo minimizar su impacto sin obsesionarte.',
  summary:
    'Sí puedes tomar una o dos cervezas puntuales sin perder tus avances en el gimnasio, pero beber en exceso o justo después de entrenar frena la síntesis de proteínas y empeora tu descanso nocturno.',
  tags: 'alcohol e hipertrofia, beber cerveza gimnasio, alcohol y masa muscular, recuperacion muscular, nutricion deportiva, mTOR',
  content: `Sí puedes tomarte una o dos cervezas de vez en cuando aunque vayas al gimnasio, y no vas a tirar por la borda el trabajo de toda la semana. El problema real no es una caña suelta en una comida social, sino **cuánto alcohol bebes, cuándo lo haces respecto al entrenamiento y qué desplaza en tu dieta y descanso**.

Cuando hablamos de alcohol e hipertrofia conviene separar dos escenarios muy distintos: un consumo bajo y ocasional frente a una noche de varias copas o cerveza tras una sesión exigente. La fisiología deportiva lleva años midiendo ambos casos y las diferencias son enormes.

## Qué pasa realmente en tu músculo cuando bebes alcohol

El etanol no es un nutriente utilizable para construir tejido ni reponer glucógeno. En cuanto entra en sangre, tu hígado lo prioriza como sustancia tóxica frente a la oxidación de grasas y carbohidratos, alterando de forma temporal el entorno hormonal y celular de recuperación.

Sin embargo, el impacto depende de la dosis por kilo de peso corporal. No ocurre lo mismo tras una cerveza de 330 ml (~13 g de alcohol) que tras ingerir 6 a 8 consumiciones seguidas en una noche.

### Síntesis de proteínas y vía mTOR: qué midieron los estudios reales

El dato que suele circular sin contexto sobre el "37% menos de síntesis proteica" proviene de un ensayo clínico controlado muy concreto: **Parr et al. (2014), publicado en PLOS ONE**. En ese trabajo, hombres físicamente activos completaron una sesión exigente de fuerza y resistencia y después consumieron **1,5 g de alcohol por kilo de peso** (unos 105 g de alcohol puro para alguien de 70 kg, equivalente a unas 8 cervezas de tercio o 10-12 unidades estándar).

Con esa dosis elevada, incluso tomando 25 g de proteína de suero, la síntesis de proteínas miofibrilares cayó un **24% respecto al grupo que solo tomó proteína**, y hasta un **37% cuando el alcohol se combinó con carbohidratos sin proteína**. Es decir, el freno anabólico es real, pero se observó con un consumo alto concentrado en pocas horas (*binge drinking*), no con una caña aislada.

En una línea coherente, **Duplanty et al. (2017)** evaluaron la señalización de mTORC1 en hombres tras entrenar fuerza con una ingesta de 1,09 g/kg de alcohol y comprobaron que la activación de rutas anabólicas clave quedaba atenuada durante las horas posteriores a la sesión.

### Fuerza, deshidratación y recuperación neuromuscular

Más allá de la proteína muscular, el alcohol altera la recuperación de la fuerza en los días siguientes cuando la dosis supera cierto umbral tras un estímulo con daño muscular.

En el estudio clásico de **Barnes, Mündel y Stannard (2010, European Journal of Applied Physiology)**, los participantes realizaron 300 contracciones excéntricas máximas y bebieron **1,0 g/kg de etanol** (alrededor de 5 o 6 consumiciones estándar). A las 36 horas, la pérdida de pico de fuerza fue claramente mayor en el grupo que bebió alcohol (alrededor del 41% al 45% de caída frente al 26% al 32% del grupo control con zumo sin alcohol), mientras la pierna no ejercitada no empeoró, demostrando una interferencia directa sobre el tejido en recuperación. En cambio, cuando el mismo equipo (**Barnes et al., 2011**) probó una dosis moderada de **0,5 g/kg** (unas 2 o 3 cervezas en alguien de 75 kg), **no encontraron diferencias negativas relevantes en la recuperación de la fuerza**.

La revisión científica de **Vella y Cameron-Smith (2010, Nutrients)** y la de **Barnes (2014, Sports Medicine)** coinciden en el mismo criterio práctico: el riesgo real para el rendimiento y la masa muscular aparece con consumos moderados-altos repetidos o justo después de entrenar pesado, especialmente cuando desplazan al descanso, la hidratación y la reaparición de glucógeno.

### El enemigo invisible: sueño fragmentado y calorías vacías

Aunque dos copas no bloqueen directamente la señal anabólica durante 48 horas, el alcohol sí reduce la calidad del sueño profundo y suprime la fase REM en la segunda mitad de la noche. Dormir peor eleva la sensación de fatiga al día siguiente y recorta la producción natural de hormona de crecimiento nocturna, haciendo que rindas peor en tus series pesadas de la semana.

A nivel energético, cada gramo de alcohol aporta **7 kcal** sin micronutrientes ni saciedad. Tres copas o cuatro cañas suman fácilmente entre 450 y 700 kcal extra que, si estás en fase de definición, frenan tu déficit semanal sin darte nada de proteína a cambio. Si quieres comprobar cuánto margen calórico real tienes en tu semana, ajusta tu presupuesto en la [Calculadora de Calorías y Macros](/calculadora-calorias-macros).

## Comparativa práctica según cuánto bebas

Para tomar decisiones sin culpabilidad ni excusas, conviene mirar la cantidad real de etanol y cómo encaja con tu entrenamiento.

| Consumo estimado | Dosis aprox. (persona 75 kg) | Impacto en síntesis proteica y fuerza | Recomendación práctica |
|---|---|---|---|
| 1 cerveza (330 ml) o 1 copa de vino | ~0,17 g/kg | Mínimo si comes proteína suficiente | Compatible en cena o comida social |
| 2-3 cervezas o 2 copas | ~0,35 - 0,5 g/kg | Leve; sueño algo más ligero | Evita tomarlas justo tras entrenar pierna o torso pesado |
| 5 o más consumiciones (noche de fiesta) | >= 1,0 g/kg | Caída notable de recuperación, peor sueño y resaca | No intentes batir récords al día siguiente; hidrátate y ajusta carga |

> [!IMPORTANT]
> La dosis marca la diferencia: los descensos fuertes de mTOR y fuerza publicados en la literatura ocurren con consumos de entre 1,0 y 1,5 g de alcohol por kilo en una sola sesión, no por compartir una cerveza o una copa de vino en una comida.

## Cómo minimizar el impacto si sales el fin de semana

No hace falta aislarse socialmente para progresar en el gimnasio, pero sí aplicar sentido común en el orden de tus comidas y entrenamientos.

### 1. Separa el alcohol de tu sesión más dura

Si sabes que vas a cenar fuera o salir el sábado por la noche, entrena tus grupos prioritarios o más exigentes (sentadilla, peso muerto, tirón pesado) por la mañana o el día anterior. Así dejas pasar entre 6 y 10 horas antes de beber, permitiendo que la ventana inicial de síntesis proteica y reposición de glucógeno funcione con normalidad.

### 2. Asegura la proteína antes de brindar

Como demostró el estudio de **Parr et al. (2014)**, acompañar el posentreno con proteína atenúa parte del golpe frente a ingerir solo alcohol o carbohidratos. Antes de salir, realiza una comida sólida rica en proteínas magras (35 a 45 g de proteína procedentes de pollo, pescado, huevos, tofu o queso fresco) y algo de fibra y carbohidratos complejos para enlentecer la absorción gástrica del etanol.

### 3. Cuida las calorías del resto del día y mantén tus marcas

Si sabes que por la noche consumirás 400 o 500 kcal entre bebidas, recorta ligeramente grasas añadidas o carbohidratos simples en comida y merienda manteniendo intacta tu ingesta de proteína diaria. Puedes calcular tus objetivos exactos en la [Calculadora de Calorías y Macros](/calculadora-calorias-macros).

Al día siguiente, evita testear marcas máximas si has dormido mal o notas deshidratación. Si quieres verificar cómo ajustar porcentajes submáximos para entrenar técnico sin sobrecargar el sistema nervioso, consulta tus pesos de trabajo con la [Calculadora de 1RM y Porcentajes](/calculadora-1rm).

### 4. Alterna cada consumición con agua y electrolitos

El efecto diurético del etanol inhibe la hormona antidiurética (vasopresina), aumentando la pérdida de líquido y sodio. Beber un vaso grande de agua entre cada copa y añadir un buen vaso de agua con algo de sal o electrolitos antes de acostarte reduce notablemente la resaca y protege tu hidratación muscular para el entrenamiento siguiente.

> [!TIP]
> Si te apetece el hábito social de tomar algo sin penalizar tu recuperación ni sumar calorías líquidas innecesarias, la cerveza 0,0 mantiene el sabor con apenas 60-80 kcal por tercio y cero interferencia sobre el sueño REM o la vía mTOR.

## ¿Qué hacer al día siguiente tras una noche con alcohol?

Si la noche se alargó más de la cuenta, no intentes "castigarte" haciendo dos horas de cardio en ayunas para quemarlo: solo añadirás estrés sobre un cuerpo ya deshidratado y con peor descanso.

Lo más inteligente ese día es beber abundante agua, desayunar comida real con proteína y fruta, caminar 30 o 40 minutos al aire libre y, si tocaba entrenamiento de hipertrofia en el gimnasio, mover tu sesión pesada 24 horas o trabajar a un RIR algo más conservador dentro de tu planificación en la [Guía de Rutinas de Entrenamiento](/rutinas).

## Preguntas frecuentes

### ¿Puedo beber cerveza después de entrenar si me tomo un batido de proteínas?

Puedes tomar una cerveza ocasional varias horas después sin drama, pero justo al salir del gimnasio conviene priorizar agua, proteína y comida sólida. Aunque el batido protege parte de la respuesta anabólica, meter alcohol inmediatamente posentreno no aporta ventaja alguna y puede empeorar tu descanso si es por la noche.

### ¿Engorda la cerveza aunque entrene fuerza cuatro días a la semana?

La cerveza engorda únicamente si te hace superar tus calorías de mantenimiento de forma habitual. Un tercio ronda las 140-150 kcal y frena temporalmente la quema de grasas mientras el hígado metaboliza el etanol, por lo que si controlas tus macros totales puedes encajar un consumo moderado sin acumular grasa.

### ¿Cuánto alcohol se considera seguro para no perder masa muscular?

Los ensayos en sujetos entrenados sugieren que dosis por debajo de 0,5 g/kg de alcohol de manera puntual (unas 2 cervezas en alguien de 75 kg, lejos de la sesión pesada) apenas alteran la fuerza ni la recuperación. A partir de 1,0 g/kg en adelante es cuando la síntesis proteica y la recuperación caen con claridad.

### ¿Es mejor elegir cerveza, vino o destilados con refresco zero si estoy definiendo?

En fase de definición manda el balance calórico y los gramos totales de etanol. Una copa de vino tinto o un destilado con refresco sin azúcar aportan algo menos de carbohidratos y calorías que varias cervezas, aunque la prioridad sigue siendo limitar el total de unidades de alcohol y no descuidar tu proteína ni tu sueño.

## Referencias y estudios citados

- **Parr, E. B., Camera, D. M., Areta, J. L., et al. (2014).** *Alcohol Ingestion Impairs Maximal Post-Exercise Rates of Myofibrillar Protein Synthesis following a Single Bout of Concurrent Training.* PLOS ONE, 9(2), e88384.
- **Barnes, M. J., Mündel, T., & Stannard, S. R. (2010).** *Post-exercise alcohol ingestion exacerbates eccentric-exercise induced losses in performance.* European Journal of Applied Physiology.
- **Barnes, M. J., Mündel, T., & Stannard, S. R. (2011).** *A low dose of alcohol does not impact skeletal muscle performance after exercise-induced muscle damage.* European Journal of Applied Physiology.
- **Barnes, M. J. (2014).** *Alcohol: Impact on Sports Performance and Recovery in Male Athletes.* Sports Medicine.
- **Duplanty, A. A., Budnar, R. G., Luk, H. Y., et al. (2017).** *Effect of Acute Alcohol Ingestion on Resistance Exercise-Induced mTORC1 Signaling in Human Muscle.* Journal of Strength and Conditioning Research.
- **Vella, L. D., & Cameron-Smith, D. (2010).** *Alcohol, athletic performance and recovery.* Nutrients.`,
};

async function run() {
  let repairedCount = 0;
  const allRows = await News.findAll();

  for (const row of allRows) {
    if (row.slug === ALCOHOL_ARTICLE.slug) continue;
    let text = String(row.content || '');
    let touched = false;
    for (const [partA, partB] of BROKEN_HEADING_PAIRS) {
      const brokenPattern = `${partA}\n\n${partB}`;
      if (text.includes(brokenPattern)) {
        text = text.replaceAll(brokenPattern, `${partA} ${partB}`);
        touched = true;
      }
    }
    const sanitized = sanitizeNewsContent(text);
    if (touched || sanitized !== row.content) {
      await row.update({ content: sanitized });
      repairedCount++;
      console.log(`Repaired headings in [${row.id}] ${row.slug}`);
    }
  }

  const alc = await News.findOne({ where: { slug: ALCOHOL_ARTICLE.slug } });
  const cleanAlcoholContent = sanitizeNewsContent(ALCOHOL_ARTICLE.content);
  const wordCount = cleanAlcoholContent.split(/\s+/).filter(Boolean).length;
  const readingTime = computeReadingTime(cleanAlcoholContent);

  if (alc) {
    await alc.update({
      title: ALCOHOL_ARTICLE.title,
      seo_title: ALCOHOL_ARTICLE.seo_title,
      seo_description: ALCOHOL_ARTICLE.seo_description,
      summary: ALCOHOL_ARTICLE.summary,
      tags: ALCOHOL_ARTICLE.tags,
      content: cleanAlcoholContent,
      reading_time: readingTime,
    });
    console.log(`Updated [${alc.id}] ${alc.slug}: ${wordCount} words, ${readingTime} min read.`);
  } else {
    console.warn(`Article ${ALCOHOL_ARTICLE.slug} not found in DB.`);
  }

  console.log(`Done. Headings repaired in ${repairedCount} other article(s).`);
  process.exit(0);
}

run().catch((err) => {
  console.error('Error upgrading SEO content:', err);
  process.exit(1);
});
