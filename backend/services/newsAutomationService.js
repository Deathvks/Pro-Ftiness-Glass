import { sanitizeNewsContent } from '../utils/newsSanitizer.js';
/* backend/services/newsAutomationService.js */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenerativeAI, SchemaType } from '@google/generative-ai';
import models from '../models/index.js';
import { invalidateNewsCache } from '../controllers/newsController.js';
import { getIO } from './socketBus.js';
import { getUsedNewsCoverIdentities, planNewsCoverRepairs, selectNewsCover, serializeCoverWrite } from './newsCoverService.js';
import { scheduleNewsPrerender } from './newsPrerenderService.js';
import { linkReferencesInMarkdown } from './referenceLinkerService.js';

const { News } = models;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const STATE_FILE_PATH = path.resolve(__dirname, '../data/news_automation_state.json');

// Banco SEO de consultas reales de gimnasio con alto volumen de búsqueda en España y Latinoamérica (Long-Tail SEO)
const HIGH_INTENT_GYM_SEARCH_TOPICS = [
  '¿Puedo beber cerveza o alcohol si voy al gimnasio? Cómo afecta al músculo y cuánta cantidad importa',
  'Rutina Push Pull Legs (Empuje, Tirón, Pierna) de 3 y 6 días: estructura exacta y series para hipertrofia',
  'Rutina Torso Pierna 4 días en el gimnasio: cómo distribuir ejercicios para ganar masa muscular y fuerza',
  'Cuánta proteína al día necesito para ganar músculo según mi peso (y qué dice la ciencia sobre el reparto)',
  'Creatina monohidrato: cuánta tomar por kilo, cuándo es mejor y mitos reales sobre riñones y retención',
  'Cómo subir tu 1RM en Press de Banca sin dolor de hombro: retracción escapular, leg drive y progresión',
  'Cuántas series por grupo muscular a la semana necesitas realmente para hipertrofia según la evidencia',
  '¿Hacer cardio antes o después de las pesas? Cómo combinarlos sin frenar tus ganancias de fuerza',
  'Sentadilla Búlgara en el gimnasio: cómo colocar el pie y el torso para enfocar glúteo vs cuádriceps',
  'Volumen limpio o definición: qué hacer primero si tienes grasa abdominal (guía práctica paso a paso)',
  'Qué es el RIR y el RPE en el gimnasio: a cuántas repeticiones del fallo entrenar en cada ejercicio',
  'Peso Muerto Rumano vs Peso Muerto Convencional: cuál elegir para hipertrofiar isquiosurales y glúteos',
  'Qué comer antes y después de entrenar para ganar músculo: timing real sin obsesiones',
  'Dominadas pronas vs Jalón al pecho: diferencias reales de activación dorsal y cómo progresar en lastre',
  'Cuánto descansar entre series para ganar masa muscular y fuerza según cada tipo de ejercicio'
];

/**
 * Estándar editorial y SEO E-E-A-T compartido para artículos de fondo en Pro Fitness Glass.
 */
export const SEO_LONGFORM_RULES = `ESTÁNDAR EDITORIAL Y SEO DE FONDO (OBLIGATORIO):
1. EXTENSIÓN REAL PARA POSICIONAR EN GOOGLE (YMYL / FITNESS): Entre 1.500 y 2.200 palabras reales (~8 a 11 minutos de lectura). Prohibido entregar resúmenes cortos de 300-500 palabras. Cada apartado debe aportar contexto práctico, ejemplos numéricos concretos, matices por dosis o nivel y criterio real de entrenador.
2. INTENCIÓN DE BÚSQUEDA Y RESPUESTA DIRECTA INICIAL:
   - Titular H1 / "title": formulado como busca un usuario real en Google (ej. "¿Puedo beber cerveza si voy al gimnasio?..." o "Cuánta proteína tomar al día para ganar músculo..."), claro y específico (máx. 85 caracteres).
   - "summary" (entradilla, 2 frases): resume la respuesta práctica y el enfoque del artículo.
   - Primeros 2 párrafos del cuerpo: RESPUESTA DIRECTA a la búsqueda real desde la primera frase (qué pasa en la práctica según cantidad/nivel, sin intros vacías como "Desde hace siglos...", "El deporte es vital..." ni frases hechas de IA como "La ciencia tiene respuestas definitivas").
3. RIGOR YMYL Y FUENTES CIENTÍFICAS VERIFICABLES (E-E-A-T):
   - PROHIBIDO lanzar porcentajes o afirmaciones fisiológicas huérfanas ("reduce un 37%", "sube la fuerza un 12%") sin citar el estudio o entidad y explicar la dosis/condiciones reales del experimento.
   - Cita estudios concretos reales (primer autor, año y revista u organismo: p. ej. Parr et al., 2014 en PLOS ONE; Morton et al., 2018 en British Journal of Sports Medicine; Schoenfeld et al., 2017 en Journal of Sports Sciences; JISSN / ISSN Position Stand; ACSM; OMS). Nunca inventes URLs ni DOIs falsos.
   - Al final del artículo, incluye siempre la sección "## Referencias y estudios citados" con una lista de 3 a 5 estudios u organismos reales citados en el texto (autor, año, tema del hallazgo y revista/institución).
4. TONO HUMANO, CERCANO Y PRÁCTICO:
   - Escribe como un preparador físico y nutricionista deportivo experimentado hablando de tú a tú con alguien que entrena en el gimnasio.
   - Evita por completo muletillas de IA ("dato científico:", "en conclusión", "es fundamental destacar", "puntos clave para llevarte", "desmintiendo el mito:" como fórmula robótica).
   - Párrafos ágiles de 2 a 4 líneas para lectura cómoda en móvil, con ejemplos reales de sesiones, gramos o repeticiones.
5. ESTRUCTURA MARKDOWN Y ENCABEZADOS LIMPIOS:
   - Entre 5 y 7 secciones principales "## " con subapartados "### " cuando ayuden a ordenar dosis, niveles o errores frecuentes.
   - Cada "## " y "### " va OBLIGATORIAMENTE en su propia línea con una línea en blanco antes y después. NUNCA uses "#" solo ni Title Case forzado en cada palabra.
6. BLOQUES VISUALES Y TABLAS PRÁCTICAS:
   - Incluye 1 o 2 tablas comparativas Markdown útiles (ej. impacto según dosis/volumen, principiante vs avanzado, alimentos/protocolos).
   - Incluye 1 o 2 cajas editoriales (> [!TIP], > [!IMPORTANT] o > [!NOTE]) con un consejo práctico o matiz relevante escrito en lenguaje natural, sin encabezados "#" ni corchetes dentro.
7. ENLACES INTERNOS SEO NATURALES (2 o 3 enlaces contextuales):
   - Integra de forma natural donde realmente aporten utilidad al lector enlaces Markdown hacia nuestras herramientas gratuitas:
     * [Calculadora de 1RM y Porcentajes](/calculadora-1rm)
     * [Calculadora de Calorías y Macros](/calculadora-calorias-macros)
     * [Guía de Ejercicios de Gimnasio](/ejercicios)
     * [Guía de Rutinas de Entrenamiento](/rutinas)
8. SECCIÓN DE PREGUNTAS FRECUENTES PARA RICH SNIPPETS:
   - Incluye la sección "## Preguntas frecuentes" con exactamente 4 preguntas reales formuladas como las busca la gente en "Otras preguntas de los usuarios" usando "### ¿...?" y respuestas claras de 2 a 4 líneas debajo de cada una.
9. METADATOS SEO:
   - seo_title: entre 50 y 60 caracteres con la palabra clave principal al inicio.
   - seo_description: entre 140 y 155 caracteres con respuesta clara y beneficio práctico.
   - tags: 5 a 8 palabras clave separadas por comas.
   - reading_time: entero acorde a ~200 palabras/minuto (normalmente entre 8 y 11).`;

export function computeReadingTime(content = '', declaredMinutes = null) {
  const words = String(content || '').trim().split(/\s+/).filter(Boolean).length;
  if (words > 0) return Math.max(1, Math.round(words / 200));
  return Math.max(1, Number(declaredMinutes) || 8);
}

const slugify = (text) => {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

/**
 * Calcula la próxima fecha de ejecución diaria (por defecto a las 09:00 hora de Madrid / España)
 */
const calculateNextRun = (targetHour = 9, targetMinute = 0) => {
  const now = new Date();
  const next = new Date(now);
  next.setHours(targetHour, targetMinute, 0, 0);

  if (now.getTime() >= next.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next.toISOString();
};

class NewsAutomationService {
  constructor() {
    this.status = 'idle'; // 'idle' | 'generating' | 'completed' | 'error'
    this.currentStep = 'En espera de la próxima ejecución programada';
    this.scheduledHour = 9;
    this.scheduledMinute = 0;
    this.nextRunAt = calculateNextRun(this.scheduledHour, this.scheduledMinute);
    this.lastRunAt = null;
    this.logs = [];
    this.lastResult = null;
    this.history = [];
    this.isGenerating = false;

    this.loadPersistedState();

    // Hidratar historial y último resultado directamente desde la BD en el arranque
    this.ensureHydrated().catch((err) => {
      console.warn('[NewsAutomation] Error hidratando desde base de datos:', err.message);
    });

    // Reparar portadas existentes al iniciar el servicio.
    setTimeout(() => {
      this.ensureUniqueCovers().catch((err) => {
        console.warn('[NewsAutomation] Error asegurando portadas únicas:', err.message);
      });
    }, 4000);
  }

  async ensureHydrated() {
    if (this.history && this.history.length > 0 && this.lastResult) {
      return;
    }
    try {
      const recentNews = await News.findAll({
        order: [['published_at', 'DESC'], ['id', 'DESC']],
        limit: 10,
        attributes: ['id', 'title', 'slug', 'category', 'image_url', 'published_at', 'createdAt']
      });

      if (recentNews && recentNews.length > 0) {
        if (!this.history || this.history.length === 0) {
          this.history = recentNews.map((n) => ({
            id: n.id,
            title: n.title,
            slug: n.slug,
            category: n.category,
            image_url: n.image_url,
            createdAt: n.published_at || n.createdAt,
            durationSeconds: null
          }));
        }

        if (!this.lastResult) {
          const latest = recentNews[0];
          this.lastResult = {
            success: true,
            articleId: latest.id,
            articleTitle: latest.title,
            articleSlug: latest.slug,
            category: latest.category,
            image_url: latest.image_url,
            completedAt: latest.published_at || latest.createdAt,
            durationSeconds: null
          };
          if (!this.lastRunAt && (latest.published_at || latest.createdAt)) {
            this.lastRunAt = new Date(latest.published_at || latest.createdAt).toISOString();
          }
        }
      }
    } catch (e) {
      console.warn('[NewsAutomation] Error hidratando historial desde BD:', e.message);
    }
  }

  loadPersistedState() {
    try {
      if (fs.existsSync(STATE_FILE_PATH)) {
        const raw = fs.readFileSync(STATE_FILE_PATH, 'utf8');
        const data = JSON.parse(raw);
        if (data) {
          this.scheduledHour = data.scheduledHour ?? 9;
          this.scheduledMinute = data.scheduledMinute ?? 0;
          this.nextRunAt = data.nextRunAt || calculateNextRun(this.scheduledHour, this.scheduledMinute);
          this.lastRunAt = data.lastRunAt || null;
          this.lastResult = data.lastResult || null;
          this.history = Array.isArray(data.history) ? data.history.slice(0, 15) : [];
          this.logs = Array.isArray(data.logs) ? data.logs.slice(-30) : [];
          if (data.status && data.status !== 'generating') {
            this.status = data.status;
          }
        }
      }
    } catch (e) {
      console.warn('[NewsAutomation] Error cargando estado persistido:', e.message);
    }

    if (!this.nextRunAt || new Date(this.nextRunAt).getTime() < Date.now() - 60000) {
      this.nextRunAt = calculateNextRun(this.scheduledHour, this.scheduledMinute);
    }
  }

  savePersistedState() {
    try {
      const dataDir = path.dirname(STATE_FILE_PATH);
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      const data = {
        status: this.status,
        scheduledHour: this.scheduledHour,
        scheduledMinute: this.scheduledMinute,
        nextRunAt: this.nextRunAt,
        lastRunAt: this.lastRunAt,
        lastResult: this.lastResult,
        history: this.history.slice(0, 15),
        logs: this.logs.slice(-30)
      };
      fs.writeFileSync(STATE_FILE_PATH, JSON.stringify(data, null, 2), 'utf8');
    } catch (e) {
      console.warn('[NewsAutomation] Error guardando estado persistido:', e.message);
    }
  }

  addLog(message, level = 'info') {
    const timestamp = new Date().toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
    const logItem = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      time: timestamp,
      message,
      level
    };
    this.logs.push(logItem);
    if (this.logs.length > 50) this.logs.shift();

    try {
      if (io) {
        io.emit('news_automation_log', logItem);
        io.emit('news_automation_status', this.getStatus());
      }
    } catch {}

    this.savePersistedState();
    return logItem;
  }

  broadcastStatus() {
    try {
      const io = getIO();
      if (io) {
        io.emit('news_automation_status', this.getStatus());
      }
    } catch {}
  }

  getStatus() {
    const now = Date.now();
    const nextTime = new Date(this.nextRunAt).getTime();
    const remainingMs = Math.max(0, nextTime - now);

    return {
      status: this.status,
      currentStep: this.currentStep,
      isGenerating: this.isGenerating,
      scheduledHour: this.scheduledHour,
      scheduledMinute: this.scheduledMinute,
      nextRunAt: this.nextRunAt,
      lastRunAt: this.lastRunAt,
      remainingMs,
      logs: this.logs,
      lastResult: this.lastResult,
      history: this.history.slice(0, 10)
    };
  }

  /**
   * Sanea y asegura que ningún artículo existente comparta la misma imagen de portada
   */
  async ensureUniqueCovers() {
    try {
      const updatedArticles = await serializeCoverWrite(async () => {
        const articles = await News.findAll({
          attributes: ['id', 'title', 'slug', 'category', 'tags', 'image_url'],
          order: [['id', 'ASC']],
        });
        const repairs = await planNewsCoverRepairs(articles);
        if (repairs.length) {
          await News.sequelize.transaction(async transaction => {
            for (const { article, newImage } of repairs) {
              await article.update({ image_url: newImage }, { transaction });
            }
          });
        }
        return repairs.map(({ article, newImage }) => ({ id: article.id, title: article.title, newImage }));
      });
      if (updatedArticles.length > 0) {
        const byId = new Map(updatedArticles.map(article => [article.id, article.newImage]));
        this.history = this.history.map(item => byId.has(item.id) ? { ...item, image_url: byId.get(item.id) } : item);
        if (byId.has(this.lastResult?.articleId)) {
          this.lastResult.image_url = byId.get(this.lastResult.articleId);
        }
        invalidateNewsCache();
        scheduleNewsPrerender('covers_repaired');
        this.addLog(`🖼️ Se repararon las portadas de ${updatedArticles.length} artículo(s).`, 'info');
      }

      return { success: true, updatedCount: updatedArticles.length, updatedArticles };
    } catch (e) {
      console.warn('[NewsAutomation] Error en ensureUniqueCovers:', e.message);
      return { success: false, error: e.message };
    }
  }

  /**
   * Ejecuta el ciclo completo de creación de noticia con Gemini
   */
  async executeDailyNewsGeneration({ isManual = false, forcedTopic = null } = {}) {
    if (this.isGenerating) {
      console.warn('[NewsAutomation] Ya hay un proceso de generación en curso.');
      return { success: false, error: 'Ya hay un proceso en curso' };
    }

    this.isGenerating = true;
    this.status = 'generating';
    this.currentStep = 'Iniciando escaneo de actualidad y análisis de historial...';
    this.addLog(`🚀 ${isManual ? 'Lanzamiento manual' : 'Disparo automático'} iniciado.`, 'info');
    this.broadcastStatus();

    const startTime = Date.now();

    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error('GEMINI_API_KEY no está configurada en las variables de entorno.');
      }

      // PASO 1: Consultar artículos recientes para evitar repetir temas.
      this.currentStep = 'Examinando los temas de las noticias recientes...';
      this.addLog('📚 Consultando los últimos artículos publicados...', 'info');

      const existingArticles = await News.findAll({
        order: [['published_at', 'DESC']],
        limit: 30,
        attributes: ['title', 'category']
      });

      const recentTitlesList = existingArticles.map((a, i) => `${i + 1}. [${a.category}] "${a.title}"`).join('\n');
      this.addLog(`🔍 Encontrados ${existingArticles.length} artículos previos. Asegurando originalidad...`, 'info');

      // PASO 2: Configurar modelo Gemini 3.6 Flash con fallback a Gemini 3.5 Flash Lite
      this.currentStep = 'Conectando con Gemini 3.6 Flash para idear y redactar el artículo de élite...';
      this.addLog('🧠 Gemini 3.6 Flash analizando tendencias científicas, nutrición y biohacking...', 'info');

      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const createGenerativeModel = (modelName) => genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
              topic_rationale: { type: SchemaType.STRING },
              title: { type: SchemaType.STRING },
              slug: { type: SchemaType.STRING },
              summary: { type: SchemaType.STRING },
              category: { type: SchemaType.STRING },
              tags: { type: SchemaType.STRING },
              reading_time: { type: SchemaType.INTEGER },
              content: { type: SchemaType.STRING },
              seo_title: { type: SchemaType.STRING },
              seo_description: { type: SchemaType.STRING },
            },
            required: ['title', 'slug', 'summary', 'category', 'content', 'seo_title', 'seo_description']
          }
        }
      });

      const prompt = `Eres el redactor jefe y especialista en SEO deportivo y E-E-A-T de Pro Fitness Glass (plataforma de entrenamiento, sobrecarga progresiva y nutrición deportiva).
Tu objetivo es crear una GUÍA COMPLETA Y PRÁCTICA DE ÉLITE que responda a la búsqueda real del usuario en Google, aporte contexto honesto respaldado por estudios reales y posicione en primeras posiciones.

${forcedTopic ? `TEMA SOLICITADO: "${forcedTopic}"` : `INSTRUCCIÓN DE TEMA:
1. Elige un tema de alto interés práctico en entrenamiento, hipertrofia, nutrición deportiva, recuperación o suplementación (priorizando dudas reales que la gente busca en Google).
2. IMPORTANTE: NO repitas temas ya tratados. Aquí tienes los títulos recientes que NO debes duplicar:
${recentTitlesList || '(No hay artículos previos)'}
Ideas orientativas de formato e intención de búsqueda:
- ${HIGH_INTENT_GYM_SEARCH_TOPICS.slice(0, 6).join('\n- ')}`}

CATEGORÍAS PERMITIDAS:
Puedes elegir una de las estándar: "Entrenamiento", "Nutrición", "Suplementación", "Salud", "Novedades", o crear una coherente ("Descanso y Sueño", "Biomecánica", "Cardio y Resistencia", "Longevidad").

${SEO_LONGFORM_RULES}`;

      this.addLog('⚡ Enviando directrices editoriales y SEO a Gemini 3.6 Flash...', 'info');
      let aiResponse;
      try {
        const model = createGenerativeModel('gemini-3.6-flash');
        aiResponse = await model.generateContent(prompt);
      } catch (genErr) {
        this.addLog(`⚠️ Gemini 3.6 Flash ocupado (${genErr.message.substring(0, 70)}...). Conectando con Gemini 3.5 Flash Lite...`, 'warn');
        const fallbackModel = createGenerativeModel('gemini-3.5-flash-lite');
        aiResponse = await fallbackModel.generateContent(prompt);
      }
      const rawText = aiResponse.response.text();

      this.currentStep = 'Procesando y validando artículo generado por Gemini...';
      let parsed;
      try {
        parsed = JSON.parse(rawText);
      if (parsed.content) {
        parsed.content = await linkReferencesInMarkdown(sanitizeNewsContent(parsed.content));
      }
      } catch (err) {
        throw new Error('Gemini no devolvió un JSON con la estructura requerida.');
      }

      this.addLog(`💡 Tema ideado: "${parsed.title}" (Categoría: ${parsed.category})`, 'success');

      const createdArticle = await serializeCoverWrite(async () => {
        const baseSlug = slugify(parsed.slug || parsed.title) || `articulo-${Date.now()}`;
        let finalSlug = baseSlug;
        let counter = 1;
        while (await News.findOne({ where: { slug: finalSlug } })) {
          finalSlug = `${baseSlug}-${counter++}`;
        }

        this.currentStep = 'Comprobando la portada contra el histórico de noticias...';
        const category = parsed.category.trim();
        const used = await getUsedNewsCoverIdentities(News);
        const selectedImage = await selectNewsCover({ category, title: parsed.title, tags: parsed.tags, slug: finalSlug, used });
        this.addLog(`🖼️ Portada asignada para [${category}].`, 'info');
        this.currentStep = 'Guardando artículo en la base de datos y publicando...';
        return News.create({
          title: parsed.title,
          slug: finalSlug,
          summary: parsed.summary,
          content: parsed.content,
          category,
          tags: parsed.tags || '',
          image_url: selectedImage,
          author_name: 'Equipo Científico Pro Fitness Glass',
          reading_time: computeReadingTime(parsed.content, parsed.reading_time),
          views_count: 0,
          likes_count: 0,
          is_published: true,
          published_at: new Date(),
          seo_title: parsed.seo_title || parsed.title,
          seo_description: parsed.seo_description || parsed.summary
        });
      });

      // PASO 6: Limpiar cachés del servidor y SWR
      invalidateNewsCache();
      this.addLog('🧹 Cachés de servidor y SWR invalidadas para entrega instantánea.', 'info');

      // PASO 7: Actualizar tiempos y estados
      const durationSeconds = ((Date.now() - startTime) / 1000).toFixed(1);
      this.lastRunAt = new Date().toISOString();
      this.nextRunAt = calculateNextRun(this.scheduledHour, this.scheduledMinute);
      this.status = 'completed';
      this.currentStep = 'Noticia publicada con éxito. Próxima automatización programada.';

      this.lastResult = {
        success: true,
        articleId: createdArticle.id,
        articleTitle: createdArticle.title,
        articleSlug: createdArticle.slug,
        category: createdArticle.category,
        image_url: createdArticle.image_url,
        completedAt: this.lastRunAt,
        durationSeconds
      };

      this.history.unshift({
        id: createdArticle.id,
        title: createdArticle.title,
        slug: createdArticle.slug,
        category: createdArticle.category,
        image_url: createdArticle.image_url,
        createdAt: this.lastRunAt,
        success: true
      });
      if (this.history.length > 20) this.history.pop();

      this.addLog(`🎉 ¡ÉXITO! Noticia creada en ${durationSeconds}s: "${createdArticle.title}"`, 'success');
      this.savePersistedState();
      this.broadcastStatus();

      try {
        if (io) {
          io.emit('new_public_article', {
            id: createdArticle.id,
            title: createdArticle.title,
            slug: createdArticle.slug,
            category: createdArticle.category,
            image_url: createdArticle.image_url
          });
        }
      } catch {}

      // PASO 8: Notificar indexación inmediata a motores de búsqueda (Bing, Yandex vía IndexNow)
      // y regenerar prerender estático en dist/noticias sin esperar a un rebuild manual
      this.notifySearchEngines(createdArticle.slug).catch((err) => {
        console.warn('[NewsAutomation] Error notificando IndexNow:', err.message);
      });
      import('./newsPrerenderService.js')
        .then(({ scheduleNewsPrerender }) => scheduleNewsPrerender('dailyAutomation'))
        .catch(() => {});

      return {
        success: true,
        article: createdArticle,
        durationSeconds
      };
    } catch (err) {
      console.error('[NewsAutomation] Error en executeDailyNewsGeneration:', err);
      const durationSeconds = ((Date.now() - startTime) / 1000).toFixed(1);
      this.status = 'error';
      this.currentStep = `Error: ${err.message}`;
      this.addLog(`❌ ERROR al generar artículo: ${err.message}`, 'error');

      this.lastResult = {
        success: false,
        error: err.message,
        completedAt: new Date().toISOString(),
        durationSeconds
      };

      this.savePersistedState();
      this.broadcastStatus();
      return { success: false, error: err.message };
    } finally {
      this.isGenerating = false;
      this.broadcastStatus();
    }
  }

  /**
   * Notifica a IndexNow (Bing, Yandex, etc.) y a Google WebSub (PubSubHubbub vía RSS)
   */
  async notifySearchEngines(slug) {
    const baseUrl = 'https://profitnessglass.es';
    const articleUrl = `${baseUrl}/noticias/${slug}`;
    const host = 'profitnessglass.es';
    const key = 'f478a2e99b0c41d6832fb91e0a8d5c3f';
    const keyLocation = `${baseUrl}/${key}.txt`;

    try {
      this.addLog(`📡 Notificando a motores de búsqueda (IndexNow / Bing + WebSub Google RSS) sobre "${slug}"...`, 'info');
      const [indexNowRes, webSubRes] = await Promise.allSettled([
        fetch('https://api.indexnow.org/indexnow', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json; charset=utf-8' },
          body: JSON.stringify({
            host,
            key,
            keyLocation,
            urlList: [articleUrl, `${baseUrl}/calculadora-1rm`, `${baseUrl}/calculadora-calorias-macros`, `${baseUrl}/ejercicios`, `${baseUrl}/sitemap.xml`, `${baseUrl}/rss.xml`]
          })
        }),
        fetch('https://pubsubhubbub.appspot.com/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=utf-8' },
          body: new URLSearchParams({
            'hub.mode': 'publish',
            'hub.url': `${baseUrl}/rss.xml`
          }).toString()
        })
      ]);

      if (indexNowRes.status === 'fulfilled' && (indexNowRes.value.ok || indexNowRes.value.status === 200 || indexNowRes.value.status === 202)) {
        this.addLog(`✅ IndexNow notificado (HTTP ${indexNowRes.value.status}).`, 'success');
      } else {
        const msg = indexNowRes.status === 'fulfilled' ? `HTTP ${indexNowRes.value.status}` : indexNowRes.reason?.message;
        this.addLog(`⚠️ IndexNow respondió: ${msg}.`, 'warn');
      }

      if (webSubRes.status === 'fulfilled' && (webSubRes.value.ok || webSubRes.value.status === 204 || webSubRes.value.status === 200)) {
        this.addLog(`✅ Hub WebSub (Google RSS) notificado (HTTP ${webSubRes.value.status}).`, 'success');
      } else {
        const msg = webSubRes.status === 'fulfilled' ? `HTTP ${webSubRes.value.status}` : webSubRes.reason?.message;
        this.addLog(`⚠️ WebSub respondió: ${msg}.`, 'warn');
      }
    } catch (err) {
      this.addLog(`⚠️ No se pudo enviar notificación a buscadores: ${err.message}`, 'warn');
    }
  }


  /**
   * Re-optimiza y adapta las noticias existentes en la BD al nuevo estándar de retención
   * (450-650 palabras, ~3 min lectura, párrafos cortos y enlaces internos SEO hacia las calculadoras y ejercicios),
   * conservando intactos su ID, slug, imagen de portada, visitas y likes.
   */
  async optimizeExistingArticlesWithAI({ articleId = null, forceAll = false } = {}) {
    if (this.isGenerating) {
      return { success: false, error: 'Ya hay un proceso de IA en curso' };
    }

    this.isGenerating = true;
    this.status = 'generating';
    this.currentStep = 'Iniciando adaptación de noticias existentes al nuevo formato de retención y SEO...';
    this.addLog('🪄 Iniciando adaptación inteligente de noticias existentes (conservando URLs, visitas y portadas)...', 'info');
    this.broadcastStatus();

    const startTime = Date.now();

    try {
      if (!process.env.GEMINI_API_KEY) {
        throw new Error('GEMINI_API_KEY no está configurada en las variables de entorno.');
      }

      const where = articleId ? { id: articleId } : {};
      const allArticles = await News.findAll({
        where,
        order: [['id', 'ASC']]
      });

      if (!allArticles || allArticles.length === 0) {
        this.addLog('ℹ️ No se encontraron artículos para adaptar.', 'info');
        this.status = 'completed';
        this.currentStep = 'No hay artículos pendientes de adaptar.';
        return { success: true, updatedCount: 0 };
      }

      // Si no es un artículo individual ni forceAll, priorizar los que son cortos (< 1100 palabras),
      // carecen de preguntas frecuentes, referencias científicas o enlaces internos
      let targets = allArticles;
      if (!articleId && !forceAll) {
        const unadapted = allArticles.filter((a) => {
          const text = a.content || '';
          const hasInternalLinks =
            text.includes('/calculadora-1rm') ||
            text.includes('/calculadora-calorias-macros') ||
            text.includes('/ejercicios') ||
            text.includes('/rutinas');
          const hasFaq = /##\s+preguntas frecuentes/i.test(text);
          const hasReferences = /##\s+referencias/i.test(text);
          const wordCount = text.split(/\s+/).filter(Boolean).length;
          return !hasInternalLinks || !hasFaq || !hasReferences || wordCount < 1100;
        });
        if (unadapted.length > 0) {
          targets = unadapted;
        }
      }

      this.addLog(`📚 Se van a adaptar y optimizar ${targets.length} artículo(s) existente(s) con Gemini 3.6 Flash...`, 'info');

      const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
      const createOptimizationModel = (modelName) => genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: SchemaType.OBJECT,
            properties: {
              title: { type: SchemaType.STRING },
              summary: { type: SchemaType.STRING },
              content: { type: SchemaType.STRING },
              reading_time: { type: SchemaType.INTEGER },
              seo_title: { type: SchemaType.STRING },
              seo_description: { type: SchemaType.STRING },
              tags: { type: SchemaType.STRING }
            },
            required: ['title', 'summary', 'content', 'reading_time', 'seo_title', 'seo_description']
          }
        }
      });

      let currentModelName = 'gemini-3.6-flash';
      let updatedCount = 0;
      let processedCount = 0;

      const processArticle = async (art, index) => {
        try {
          const prompt = `Eres el editor jefe y especialista en SEO deportivo y E-E-A-T de Pro Fitness Glass.
Reescribe en profundidad el siguiente artículo ya publicado para transformarlo en una guía completa de referencia que posicione en Google y resuelva la intención de búsqueda real del usuario, conservando su temática central.

ARTÍCULO ACTUAL:
- Título actual: "${art.title}"
- Categoría: "${art.category}"
- Resumen actual: "${art.summary}"
- Contenido actual:
${art.content}

${SEO_LONGFORM_RULES}

IMPORTANTE SOBRE EL TÍTULO EN LA REESCRITURA:
- Mejora el título y seo_title si suenan robóticos o abstractos para adaptarlos a cómo busca la gente en Google, manteniendo la promesa temática del artículo.`;

          let aiRes;
          try {
            const model = createOptimizationModel(currentModelName);
            aiRes = await model.generateContent(prompt);
          } catch (itemModelErr) {
            if (currentModelName !== 'gemini-3.5-flash-lite') {
              this.addLog(`⚠️ Gemini 3.6 Flash ocupado (${itemModelErr.message.substring(0, 60)}...). Conmutando a Gemini 3.5 Flash Lite para las adaptaciones...`, 'warn');
              currentModelName = 'gemini-3.5-flash-lite';
              const fallbackModel = createOptimizationModel(currentModelName);
              aiRes = await fallbackModel.generateContent(prompt);
            } else {
              await new Promise((r) => setTimeout(r, 2500));
              const retryModel = createOptimizationModel(currentModelName);
              aiRes = await retryModel.generateContent(prompt);
            }
          }
          const parsed = JSON.parse(aiRes.response.text());

          const cleanContent = await linkReferencesInMarkdown(sanitizeNewsContent(parsed.content || art.content));
          const wordCount = cleanContent.split(/\s+/).filter(Boolean).length;
          const readingTime = computeReadingTime(cleanContent, parsed.reading_time);
          const nextTitle = String(parsed.title || art.title || '').trim().slice(0, 255) || art.title;
          const nextSeoTitle = String(parsed.seo_title || nextTitle || art.seo_title || '').trim().slice(0, 255);
          const nextTags = String(parsed.tags || art.tags || '').trim().slice(0, 255);

          await art.update({
            title: nextTitle,
            summary: parsed.summary || art.summary,
            content: cleanContent,
            reading_time: readingTime,
            seo_title: nextSeoTitle,
            seo_description: parsed.seo_description || parsed.summary || art.seo_description,
            tags: nextTags
          });

          updatedCount++;
          processedCount++;
          invalidateNewsCache();
          this.currentStep = `Optimizando SEO de fondo [${processedCount}/${targets.length}]: "${nextTitle}"...`;
          this.addLog(`✅ [${index + 1}/${targets.length}] Adaptado con éxito: "${nextTitle}" (${wordCount} palabras, ~${readingTime} min lectura)`, 'success');
          this.broadcastStatus();
        } catch (itemErr) {
          processedCount++;
          this.addLog(`⚠️ [${index + 1}/${targets.length}] Error adaptando "${art.title}": ${itemErr.message}`, 'warn');
          this.broadcastStatus();
        }
      };

      const CONCURRENCY = Math.min(3, targets.length);
      let cursor = 0;
      const workers = Array.from({ length: CONCURRENCY }, async () => {
        while (cursor < targets.length) {
          const idx = cursor++;
          const art = targets[idx];
          this.currentStep = `Optimizando SEO de fondo [${idx + 1}/${targets.length}]: "${art.title}"...`;
          this.addLog(`⚡ [${idx + 1}/${targets.length}] Reescribiendo "${art.title}" al estándar SEO de fondo (1.500-2.200 palabras, fuentes reales y FAQ)...`, 'info');
          this.broadcastStatus();
          await processArticle(art, idx);
        }
      });
      await Promise.all(workers);

      const durationSeconds = ((Date.now() - startTime) / 1000).toFixed(1);
      this.status = 'completed';
      this.currentStep = `¡Adaptación completada! ${updatedCount} artículo(s) actualizados al nuevo formato.`;
      this.lastRunAt = new Date().toISOString();
      this.lastResult = {
        success: true,
        articleTitle: `${updatedCount} noticia(s) adaptadas al nuevo formato SEO y retención`,
        category: 'Optimización IA',
        completedAt: this.lastRunAt,
        durationSeconds
      };

      this.addLog(`🎉 ¡PROCESO COMPLETADO en ${durationSeconds}s! Se han adaptado ${updatedCount} noticia(s) existentes conservando sus URLs.`, 'success');
      if (updatedCount > 0) {
        scheduleNewsPrerender('existing_optimized');
      }
      this.savePersistedState();
      this.broadcastStatus();

      return { success: true, updatedCount, durationSeconds };
    } catch (err) {
      console.error('[NewsAutomation] Error en optimizeExistingArticlesWithAI:', err);
      this.status = 'error';
      this.currentStep = `Error: ${err.message}`;
      this.addLog(`❌ Error en adaptación de noticias: ${err.message}`, 'error');
      this.savePersistedState();
      this.broadcastStatus();
      return { success: false, error: err.message };
    } finally {
      this.isGenerating = false;
      this.broadcastStatus();
    }
  }

  updateSchedule(hour, minute = 0) {
    this.scheduledHour = hour;
    this.scheduledMinute = minute;
    this.nextRunAt = calculateNextRun(this.scheduledHour, this.scheduledMinute);
    this.addLog(`⏰ Hora programada actualizada a las ${String(this.scheduledHour).padStart(2, '0')}:${String(this.scheduledMinute).padStart(2, '0')}`, 'info');
    this.savePersistedState();
    this.broadcastStatus();
    return this.getStatus();
  }
}

export const newsAutomationService = new NewsAutomationService();
export default newsAutomationService;
