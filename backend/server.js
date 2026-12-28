/* backend/server.js */
import './instrument.js';
import * as Sentry from '@sentry/node';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import compression from 'compression'; // OPTIMIZACIÓN: Ahorro de ancho de banda (Gzip)
import { createServer } from 'http';
import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import db from './models/index.js';
import errorHandler from './middleware/errorHandler.js';
import path from 'path';
import fs from 'fs';
import { fileURLToPath, pathToFileURL } from 'url';
import { exec } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

import authRoutes from './routes/auth.js';
import passkeyRoutes from './routes/passkeyRoutes.js';
import sudoRoutes from './routes/sudoRoutes.js';
import bodyweightRoutes from './routes/bodyweight.js';
import bodyMeasurementRoutes from './routes/bodyMeasurements.js';
import creatinaRoutes from './routes/creatina.js';
import exerciseRoutes from './routes/exercises.js';
import exerciseListRoutes from './routes/exerciseList.js';
import favoriteMealsRoutes from './routes/favoriteMeals.js';
import nutritionRoutes from './routes/nutrition.js';
import personalRecordsRoutes from './routes/personalRecords.js';
import routineRoutes from './routes/routines.js';
import templateRoutinesRoutes from './routes/templateRoutines.js';
import userRoutes from './routes/users.js';
import workoutRoutes from './routes/workouts.js';
import adminRoutes from './routes/admin.js';
import notificationRoutes from './routes/notifications.js';
import twoFactorRoutes from './routes/twoFactor.js';
import sessionRoutes from './routes/sessionRoutes.js';
import socialRoutes from './routes/social.js';
import reportRoutes from './routes/reports.js';
import ratingRoutes from './routes/ratings.js';
import gamificationRoutes from './routes/gamificationRoutes.js';
import storyRoutes from './routes/stories.js';
import squadRoutes from './routes/squads.js';
import aiRoutes from './routes/ai.js';
import trainerRoutes from './routes/trainerRoutes.js';
import chatRoutes from './routes/chat.js';
import securityRoutes from './routes/securityRoutes.js';
import newsRoutes from './routes/news.js';
import publicRoutes from './routes/publicRoutes.js';
import emailPreferencesRoutes from './routes/emailPreferences.js';
import { seedInitialNewsIfEmpty, getSitemapNews, getRSSNews, serveDynamicNewsHtml } from './controllers/newsController.js';
import { scheduleNewsPrerender } from './services/newsPrerenderService.js';
import { checkBlacklist, sniffingDetector } from './middleware/securityMonitor.js';
import { startCronJobs } from './services/cronService.js';
import { setIO, setLiveWorkoutState, clearSocketLiveWorkouts } from './services/socketBus.js';
import { publicApiOrigin } from './config/mailContacts.js';

const app = express();
const httpServer = createServer(app);

app.set('trust proxy', 1);

// OPTIMIZACIÓN: Cabeceras de seguridad
app.use(helmet({ crossOriginResourcePolicy: false }));

// Middleware de Seguridad (Bloqueo de IPs)
app.use(checkBlacklist);
app.use(sniffingDetector);

// OPTIMIZACIÓN: Compresión global antes de cualquier ruta o archivo estático
app.use(compression());
app.use(cookieParser());

// --- Configuración CORS ---
const isProduction = process.env.NODE_ENV === 'production';

const allowedOrigins = [
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
  'https://profitnessglass.es',
  'https://www.profitnessglass.es',
  'https://pro-fitness-glass.zeabur.app',
  'https://pro-fitness-glass.app',
  publicApiOrigin,
  process.env.FRONTEND_URL
].filter(Boolean);

if (!isProduction) {
  allowedOrigins.push(process.env.CORS_ORIGIN || 'http://localhost:5173');
  allowedOrigins.push('http://localhost');
}

const corsOptions = {
  origin: function (origin, callback) {
    // Si no hay origen (ej. curl, postman) o si estamos en desarrollo, permitimos más flexibilidad
    if (!origin) {
      return callback(null, true);
    }
    
    // Permitir subredes locales típicas en desarrollo (192.168.x.x, 10.x.x.x, 172.x.x.x, localhost, 127.0.0.1)
    const isLocalNetwork = !isProduction && /^http:\/\/(192\.168\.|10\.|172\.|localhost|127\.0\.0\.1)/.test(origin);
    
    if (allowedOrigins.includes(origin) || isLocalNetwork || (!isProduction && origin.includes('localhost'))) {
      callback(null, true);
    } else {
      console.warn(`[CORS] Origen bloqueado: ${origin}`);
      callback(new Error(`El origen ${origin} no está permitido por CORS`));
    }
  },
  credentials: true,
  maxAge: 86400, // Cachear preflight OPTIONS 24h para evitar tormenta de peticiones en recargas
  optionsSuccessStatus: 200
};

app.use(cors(corsOptions));

const io = new Server(httpServer, {
  cors: {
    origin: corsOptions.origin,
    methods: ["GET", "POST"],
    credentials: true
  }
});

io.use((socket, next) => {
  let token = socket.handshake.auth?.token;
  if (!token && socket.handshake.headers?.cookie) {
    const match = socket.handshake.headers.cookie.match(/(?:^|;\s*)token=([^;]+)/);
    if (match) token = match[1];
  }
  if (!token) {
    console.error('Socket error: Token required for socket', socket.id);
    return next(new Error('Authentication error: Token required'));
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = decoded;
    next();
  } catch (err) {
    if (!err.message.includes('jwt expired')) {
      console.error('Socket error: Invalid token for socket', socket.id, err.message);
    }
    return next(new Error('Authentication error: Invalid token'));
  }
});

io.engine.on("connection_error", (err) => {
  console.error("🔴 Engine.io connection error:", err.code, err.message, err.context);
});

io.on('connection', (socket) => {
  // Unimos el socket a una sala única con su ID de usuario para poder enviarle eventos directos
  const userId = socket.user?.userId || socket.user?.id;
  if (userId) {
    socket.join(userId.toString());
  }
  if (socket.user?.role === 'admin') {
    socket.join('admin');
  }

  socket.on('workout_live_status', (payload) => {
    if (!userId) return;
    setLiveWorkoutState(userId, socket.id, payload || {});
  });

  socket.on('disconnect', () => {
    clearSocketLiveWorkouts(socket.id);
  });
});

app.set('io', io);
setIO(io);

// Headers de seguridad
app.use((req, res, next) => {
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('Cross-Origin-Embedder-Policy', 'require-corp');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});

const defaultJsonParser = express.json({ limit: '2mb' });
app.use((req, res, next) => {
  // Permitir payloads JSON grandes (base64) únicamente en /api/ai/scan-food
  if (req.path === '/api/ai/scan-food') return next();
  return defaultJsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '2mb' }));

// --- ARCHIVOS ESTÁTICOS (con caché para ahorrar tráfico) ---
// Las capturas de reportes de bugs nunca deben servirse sin autenticación de administrador
app.use('/uploads/reports', (req, res) => {
  return res.status(403).json({
    error: 'Acceso denegado. Las capturas de reportes requieren sesión de administrador.'
  });
});

const staticPath = path.join(__dirname, 'public');
app.use(express.static(staticPath, {
  maxAge: '7d',        // El navegador/app guarda los archivos 7 días sin volver a pedirlos
  etag: true,          // Si el archivo cambia en el servidor, se descarga la versión nueva
  lastModified: true,  // Permite al navegador verificar si el archivo fue modificado
  immutable: false,    // Los archivos pueden cambiar (ej: foto de perfil actualizada)
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  }
}));

// --- Rutas API ---
app.use('/api/auth/passkeys', passkeyRoutes);
app.use('/api/auth/sudo', sudoRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/email-preferences', emailPreferencesRoutes);
app.use('/api/bodyweight', bodyweightRoutes);
app.use('/api/measurements', bodyMeasurementRoutes);
app.use('/api/creatina', creatinaRoutes);
app.use('/api/exercises', exerciseRoutes);
app.use('/api/exercise-list', exerciseListRoutes);
app.use('/api/meals', favoriteMealsRoutes);
app.use('/api/nutrition', nutritionRoutes);
app.use('/api/records', personalRecordsRoutes);
app.use('/api/routines', routineRoutes);
app.use('/api/template-routines', templateRoutinesRoutes);
app.use('/api/users', userRoutes);
app.use('/api/workouts', workoutRoutes);
app.use('/api/admin/security', securityRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/2fa', twoFactorRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/social', socialRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/ratings', ratingRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/stories', storyRoutes);
app.use('/api/squads', squadRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/trainer', trainerRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/news', newsRoutes);
app.use('/api/public', publicRoutes);

// Helper para escapar caracteres especiales reservados en XML/RSS
const escapeXml = (unsafe = '') => {
  if (!unsafe) return '';
  return String(unsafe)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
};

// Sitemap XML dinámico con todas las páginas, fichas SEO y noticias indexables en tiempo real
app.get('/sitemap.xml', async (req, res) => {
  try {
    const newsItems = await getSitemapNews();
    const baseUrl = 'https://profitnessglass.es';
    let catalogUrls = [];
    const catalogPath = path.resolve(__dirname, '../frontend/src/data/fitnessCatalog.js');
    if (fs.existsSync(catalogPath)) {
      try {
        const { PUBLIC_EXERCISES = [], PUBLIC_ROUTINES = [] } = await import(pathToFileURL(catalogPath).href);
        catalogUrls = [
          '  <url><loc>' + baseUrl + '/rutinas</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>',
          ...PUBLIC_EXERCISES.map(ex => '  <url><loc>' + baseUrl + '/ejercicios/' + encodeURIComponent(ex.slug) + '</loc><changefreq>monthly</changefreq><priority>0.85</priority></url>'),
          ...PUBLIC_ROUTINES.map(r => '  <url><loc>' + baseUrl + '/rutinas/' + encodeURIComponent(r.slug) + '</loc><changefreq>monthly</changefreq><priority>0.85</priority></url>')
        ];
      } catch {}
    }
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      '  <url><loc>' + baseUrl + '/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>',
      '  <url><loc>' + baseUrl + '/calculadora-1rm</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>',
      '  <url><loc>' + baseUrl + '/calculadora-calorias-macros</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>',
      '  <url><loc>' + baseUrl + '/ejercicios</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>',
      ...catalogUrls,
      '  <url><loc>' + baseUrl + '/noticias</loc><changefreq>daily</changefreq><priority>0.9</priority></url>',
      '  <url><loc>' + baseUrl + '/sobre-nosotros</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>',
      '  <url><loc>' + baseUrl + '/entrenadores</loc><changefreq>monthly</changefreq><priority>0.88</priority></url>',
      '  <url><loc>' + baseUrl + '/tiendas-nutricion</loc><changefreq>monthly</changefreq><priority>0.88</priority></url>',
      '  <url><loc>' + baseUrl + '/faq</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>',
      '  <url><loc>' + baseUrl + '/mantenimiento</loc><changefreq>weekly</changefreq><priority>0.5</priority></url>',
      '  <url><loc>' + baseUrl + '/privacy</loc><changefreq>monthly</changefreq><priority>0.3</priority></url>',
      '  <url><loc>' + baseUrl + '/terms</loc><changefreq>monthly</changefreq><priority>0.3</priority></url>',
      '  <url><loc>' + baseUrl + '/aviso-legal</loc><changefreq>monthly</changefreq><priority>0.3</priority></url>',
      ...newsItems.map(item => '  <url><loc>' + baseUrl + '/noticias/' + encodeURIComponent(item.slug || '') + '</loc><lastmod>' + new Date(item.updatedAt || item.published_at).toISOString() + '</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>'),
      '</urlset>'
    ].join('\n');
    res.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.send(xml);
  } catch (e) {
    res.status(500).send('Error generating sitemap');
  }
});

// Feed RSS 2.0 dinámico para Google Noticias, Discover y agregadores
app.get(['/rss.xml', '/feed.xml'], async (req, res) => {
  try {
    const newsItems = await getRSSNews();
    const baseUrl = 'https://profitnessglass.es';
    const lastBuildDate = newsItems.length > 0
      ? new Date(newsItems[0].published_at || newsItems[0].updatedAt).toUTCString()
      : new Date().toUTCString();

    const itemsXml = newsItems.map(item => {
      const url = `${baseUrl}/noticias/${encodeURIComponent(item.slug || '')}`;
      const pubDate = new Date(item.published_at || item.updatedAt).toUTCString();
      const escapedTitle = escapeXml(item.title);
      const escapedSummary = escapeXml(item.summary);
      const category = escapeXml(item.category || 'Fitness');
      const escapedImageUrl = item.image_url ? escapeXml(item.image_url) : '';

      return `    <item>
      <title>${escapedTitle}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${escapedSummary}</description>
      <category>${category}</category>
      <pubDate>${pubDate}</pubDate>
      ${escapedImageUrl ? `<enclosure url="${escapedImageUrl}" type="image/jpeg" length="0" />` : ''}
    </item>`;
    }).join('\n');

    const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Pro Fitness Glass - Noticias y Artículos de Ciencia Fitness</title>
    <link>${baseUrl}/noticias</link>
    <description>Actualidad, hipertrofia, nutrición deportiva, salud y biomecánica basada en evidencia científica.</description>
    <language>es-ES</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${baseUrl}/rss.xml" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />
${itemsXml}
  </channel>
</rss>`;

    res.header('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
    res.header('Content-Type', 'application/xml; charset=utf-8');
    res.send(rss);
  } catch (e) {
    console.error('Error generating RSS:', e);
    res.status(500).send('Error generating RSS feed');
  }
});

// Verificación IndexNow para motores de búsqueda (Bing, Yandex, etc.)
app.get('/f478a2e99b0c41d6832fb91e0a8d5c3f.txt', (req, res) => {
  res.type('text/plain').send('f478a2e99b0c41d6832fb91e0a8d5c3f');
});

// Rutas HTML dinámicas para /noticias y /noticias/:slug (fallback SEO para artículos nuevos y 404 real)
app.get(['/noticias', '/noticias/:slug'], serveDynamicNewsHtml);

Sentry.setupExpressErrorHandler(app);
app.use(errorHandler);

const PORT = process.env.PORT || 3001;

import chatController from './controllers/chatController.js';

const isProductionDB = process.env.NODE_ENV === 'production' || !!process.env.MYSQL_HOST;
(isProductionDB ? db.sequelize.authenticate() : db.sequelize.sync())
  .then(async () => {
    // Verificación defensiva inmediata de columnas de gimnasio en users
    try {
      const [cols] = await db.sequelize.query('DESCRIBE users').catch(() => [[]]);
      const colNames = Array.isArray(cols) ? cols.map(c => c.Field) : [];
      if (colNames.length > 0 && !colNames.includes('show_gym')) {
        await db.sequelize.query('ALTER TABLE users ADD COLUMN show_gym TINYINT(1) NOT NULL DEFAULT 1').catch(() => {});
        console.log('Columna show_gym añadida a users.');
      }
      if (colNames.length > 0 && !colNames.includes('gym_data')) {
        await db.sequelize.query('ALTER TABLE users ADD COLUMN gym_data TEXT NULL').catch(() => {});
        console.log('Columna gym_data añadida a users.');
      }
      if (colNames.length > 0 && !colNames.includes('lead_trainer_id')) {
        await db.sequelize.query('ALTER TABLE users ADD COLUMN lead_trainer_id INT NULL').catch(() => {});
        console.log('Columna lead_trainer_id añadida a users.');
      }
      if (colNames.length > 0 && !colNames.includes('assignment_source')) {
        await db.sequelize.query('ALTER TABLE users ADD COLUMN assignment_source VARCHAR(32) NULL').catch(() => {});
        console.log('Columna assignment_source añadida a users.');
      }
      if (colNames.length > 0 && !colNames.includes('accepts_auto_leads')) {
        await db.sequelize.query('ALTER TABLE users ADD COLUMN accepts_auto_leads TINYINT(1) NULL DEFAULT NULL').catch(() => {});
        console.log('Columna accepts_auto_leads añadida a users.');
      }
      if (colNames.length > 0 && !colNames.includes('last_auto_lead_at')) {
        await db.sequelize.query('ALTER TABLE users ADD COLUMN last_auto_lead_at DATETIME NULL').catch(() => {});
        console.log('Columna last_auto_lead_at añadida a users.');
      }

      const [likeCols] = await db.sequelize.query('DESCRIBE workout_likes').catch(() => [[]]);
      const likeColNames = Array.isArray(likeCols) ? likeCols.map(c => c.Field) : [];
      if (likeColNames.length > 0 && !likeColNames.includes('reaction_type')) {
        await db.sequelize.query("ALTER TABLE workout_likes ADD COLUMN reaction_type VARCHAR(20) NOT NULL DEFAULT 'fire'").catch(() => {});
        console.log('Columna reaction_type añadida a workout_likes.');
      }

      const bugReportTable = typeof db.BugReport?.getTableName === 'function' ? db.BugReport.getTableName() : 'BugReports';
      const [bugCols] = await db.sequelize.query(`DESCRIBE \`${bugReportTable}\``).catch(() => [[]]);
      const bugColNames = Array.isArray(bugCols) ? bugCols.map(c => c.Field) : [];
      if (bugColNames.length > 0 && !bugColNames.includes('admin_note')) {
        await db.sequelize.query(`ALTER TABLE \`${bugReportTable}\` ADD COLUMN admin_note TEXT NULL`).catch(() => {});
        console.log(`Columna admin_note añadida a ${bugReportTable}.`);
      }
      if (bugColNames.length > 0 && !bugColNames.includes('resolved_by')) {
        await db.sequelize.query(`ALTER TABLE \`${bugReportTable}\` ADD COLUMN resolved_by INT NULL`).catch(() => {});
        console.log(`Columna resolved_by añadida a ${bugReportTable}.`);
      }
      if (bugColNames.length > 0 && !bugColNames.includes('resolved_at')) {
        await db.sequelize.query(`ALTER TABLE \`${bugReportTable}\` ADD COLUMN resolved_at DATETIME NULL`).catch(() => {});
        console.log(`Columna resolved_at añadida a ${bugReportTable}.`);
      }
      if (bugColNames.length > 0 && !bugColNames.includes('priority')) {
        await db.sequelize.query(`ALTER TABLE \`${bugReportTable}\` ADD COLUMN priority VARCHAR(16) NOT NULL DEFAULT 'medium'`).catch(() => {});
        console.log(`Columna priority añadida a ${bugReportTable}.`);
      }

      const [sessionCols] = await db.sequelize.query('DESCRIBE user_sessions').catch(() => [[]]);
      const sessionColNames = Array.isArray(sessionCols) ? sessionCols.map(c => c.Field) : [];
      if (sessionColNames.length > 0 && !sessionColNames.includes('country')) {
        await db.sequelize.query('ALTER TABLE user_sessions ADD COLUMN country VARCHAR(8) NULL').catch(() => {});
        console.log('Columna country añadida a user_sessions.');
      }
      if (sessionColNames.length > 0 && !sessionColNames.includes('city')) {
        await db.sequelize.query('ALTER TABLE user_sessions ADD COLUMN city VARCHAR(100) NULL').catch(() => {});
        console.log('Columna city añadida a user_sessions.');
      }
    } catch (schemaErr) {
      console.warn('Verificación defensiva de esquema en users:', schemaErr.message);
    }

    // Verificación defensiva inmediata de tabla de rastreo de noticias y retención 72h
    try {
      if (db.NewsVisitLog) {
        await db.NewsVisitLog.sync();
      }
      if (db.RetentionRescueLog) {
        await db.RetentionRescueLog.sync();
      }
      if (db.LeadAssignmentLog) {
        await db.LeadAssignmentLog.sync();
      }
      if (db.AiActivityLog) {
        await db.AiActivityLog.sync();
      }
      if (db.AdminEmailMeta) {
        await db.AdminEmailMeta.sync();
      }
      if (db.AdminEmailRule) {
        await db.AdminEmailRule.sync();
      }
    } catch (newsErr) {
      console.warn('Verificación defensiva de tablas auxiliares:', newsErr.message);
    }

    httpServer.listen(PORT, () => {
      console.log(`🚀 Server (HTTP + Socket.io) running on port ${PORT}`);
    });
    startCronJobs();

    const migrateEnv = (process.env.NODE_ENV === 'production' || process.env.MYSQL_HOST) ? 'production' : 'development';
    console.log(`Ejecutando migraciones pendientes (${migrateEnv})...`);
    exec(`npx --yes sequelize-cli db:migrate --env ${migrateEnv}`, (err, stdout, stderr) => {
      if (stdout) console.log(stdout);
      if (stderr) console.error(stderr);
      if (err) {
        console.error('Error al ejecutar migraciones automáticas:', err.message);
      } else {
        console.log('Migraciones completadas exitosamente.');
      }
    });

    // Retroactively send bot replies for "sin compromiso" users
    chatController.runRetroactiveBotReplies();
    await seedInitialNewsIfEmpty();
    if (!isProductionDB) {
      import('./services/newsSyncService.js')
        .then(({ syncNewsFromProduction }) => syncNewsFromProduction())
        .catch((err) => console.warn('[NewsSync] Auto-sync startup warning:', err.message));
    }
    setTimeout(() => scheduleNewsPrerender('startup'), 3000);
  })
  .catch(err => {
    console.error('❌ Database connection failed:', err.message);
    console.error(err.stack);
  });

export { io };




