/* backend/controllers/nutritionController.js */
import db from '../models/index.js';
import { Op } from 'sequelize';
import axios from 'axios';
import path from 'path';
import fs from 'fs/promises';
import sharp from 'sharp';
import { fileURLToPath } from 'url';
import { deleteFile } from '../services/imageService.js';
import {
  addXp,
  checkStreak,
  processFoodGamification,
  CALORIE_TARGET_XP,
  getWaterXpToday,
  addWaterXpToday
} from '../services/gamificationService.js';
import { createNotification } from '../services/notificationService.js';
import { emitToAdminsThrottled } from '../services/socketBus.js';
import { supportContact } from '../config/mailContacts.js';
import { trainingDateFormatter, trainingDateKey } from '../utils/weeklyTraining.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FOOD_IMAGES_DIR = path.join(__dirname, '..', 'public', 'images', 'food');

const { NutritionLog, WaterLog, FavoriteMeal, LocalFood, User, Notification, BodyWeightLog, sequelize } = db;

const MAX_DAILY_WATER_XP = 50;
const searchCache = new Map();
const CACHE_TTL = 1000 * 60 * 60 * 24;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const OFF_USER_AGENT = `ProFitnessGlass - Android - Version 7.12.0 - https://profitnessglass.es - ${supportContact}`;

const offSearchTimestamps = [];
const canMakeOffSearch = () => {
  const now = Date.now();
  while (offSearchTimestamps.length > 0 && now - offSearchTimestamps[0] > 60000) {
    offSearchTimestamps.shift();
  }
  return offSearchTimestamps.length < 25;
};

const ensureUploadDirExists = async (dirPath) => {
  try {
    await fs.access(dirPath);
  } catch (error) {
    await fs.mkdir(dirPath, { recursive: true });
  }
};

const downloadAndConvertToWebP = async (imageUrl, outputDir) => {
  if (!imageUrl) return null;
  try {
    await ensureUploadDirExists(outputDir);
    const response = await axios({ url: imageUrl, responseType: 'arraybuffer' });
    const imageBuffer = Buffer.from(response.data);
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const webpFilename = `barcode-${uniqueSuffix}.webp`;
    const outputPath = path.join(outputDir, webpFilename);

    await sharp(imageBuffer)
      .rotate()
      .resize(600, 600, { fit: sharp.fit.inside, withoutEnlargement: true })
      .webp({ quality: 70 })
      .toFile(outputPath);

    return `/images/food/${webpFilename}`;
  } catch (error) {
    return null;
  }
};

const fetchProductFromOFFDetailed = async (barcode) => {
  try {
    const apiUrl = `https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=product_name,product_name_es,generic_name,brands,image_url,image_front_url,serving_quantity,nutriments`;
    const response = await axios.get(apiUrl, {
      timeout: 8000,
      headers: { 'User-Agent': OFF_USER_AGENT }
    });
    if (!response.data || response.data.status === 0 || !response.data.product) {
      return { product: null, errorKind: 'not_found', status: 404 };
    }
    return { product: response.data.product, errorKind: null, status: 200 };
  } catch (err) {
    if (err?.response?.status === 404) {
      return { product: null, errorKind: 'not_found', status: 404 };
    }
    if (err?.code === 'ECONNABORTED' || String(err?.message || '').toLowerCase().includes('timeout')) {
      return { product: null, errorKind: 'timeout', status: 504 };
    }
    if (err?.response?.status === 429) {
      return { product: null, errorKind: 'rate_limit', status: 429 };
    }
    return { product: null, errorKind: 'upstream', status: 502 };
  }
};

const fetchProductFromOFF = async (barcode) => {
  const { product } = await fetchProductFromOFFDetailed(barcode);
  return product;
};

const persistProductToLocalFood = async (product, localImageUrl = null) => {
  if (!product || !LocalFood) return null;
  try {
    const barcode = product.code ? String(product.code).trim() : null;
    let name = (product.product_name_es || product.product_name || product.generic_name || (product.brands ? `${product.brands} Producto` : null) || (barcode ? `Producto ${barcode}` : 'Alimento')).trim();
    const brand = product.brands ? product.brands.split(',')[0].trim() : null;

    if (brand && !name.toLowerCase().includes(brand.toLowerCase())) {
      name = `${name} (${brand})`;
    }

    const servingQuantity = parseFloat(product.serving_quantity) || null;
    const nutriments = product.nutriments || {};
    const calories = Math.round(parseFloat(nutriments['energy-kcal_100g'] ?? nutriments['energy-kcal'] ?? 0));
    const protein_g = Math.round(parseFloat(nutriments.proteins_100g ?? nutriments.proteins ?? 0) * 10) / 10;
    const carbs_g = Math.round(parseFloat(nutriments.carbohydrates_100g ?? nutriments.carbohydrates ?? 0) * 10) / 10;
    const fats_g = Math.round(parseFloat(nutriments.fat_100g ?? nutriments.fat ?? 0) * 10) / 10;
    const sugars_g = Math.round(parseFloat(nutriments.sugars_100g ?? nutriments.sugars ?? 0) * 10) / 10;

    let existing = null;
    if (barcode) {
      existing = await LocalFood.findOne({ where: { barcode } });
    }
    if (!existing) {
      existing = await LocalFood.findOne({ where: { name } });
    }

    if (existing) {
      await existing.update({
        barcode: barcode || existing.barcode,
        brand: brand || existing.brand,
        serving_quantity: servingQuantity || existing.serving_quantity,
        calories: calories || existing.calories,
        protein_g: protein_g || existing.protein_g,
        carbs_g: carbs_g || existing.carbs_g,
        fats_g: fats_g || existing.fats_g,
        sugars_g: sugars_g || existing.sugars_g,
        image_url: localImageUrl || existing.image_url,
        last_synced_at: new Date()
      });
      return existing;
    }

    const created = await LocalFood.create({
      name,
      barcode,
      brand,
      serving_quantity: servingQuantity,
      calories,
      protein_g,
      carbs_g,
      fats_g,
      sugars_g,
      image_url: localImageUrl,
      last_synced_at: new Date()
    });
    return created;
  } catch (err) {
    if (err.name === 'SequelizeUniqueConstraintError' && product.code) {
      try {
        const fallbackName = `${(product.product_name_es || product.product_name || 'Producto').trim()} [${product.code}]`;
        const fallbackCreated = await LocalFood.create({
          name: fallbackName,
          barcode: String(product.code).trim(),
          brand: product.brands ? product.brands.split(',')[0].trim() : null,
          serving_quantity: parseFloat(product.serving_quantity) || null,
          calories: Math.round(parseFloat(product.nutriments?.['energy-kcal_100g'] ?? 0)),
          protein_g: parseFloat(product.nutriments?.proteins_100g ?? 0),
          carbs_g: parseFloat(product.nutriments?.carbohydrates_100g ?? 0),
          fats_g: parseFloat(product.nutriments?.fat_100g ?? 0),
          sugars_g: parseFloat(product.nutriments?.sugars_100g ?? 0),
          image_url: localImageUrl,
          last_synced_at: new Date()
        });
        return fallbackCreated;
      } catch (innerErr) {
        console.error('Error in fallback persistProductToLocalFood:', innerErr.message);
      }
    }
    console.error('Error persisting product to LocalFood:', err.message);
    return null;
  }
};

const refreshFoodFromOFF = async (barcode) => {
  const product = await fetchProductFromOFF(barcode);
  if (!product) return null;

  const originalImageUrl = product.image_url || product.image_front_url || null;
  let localImageUrl = null;
  if (originalImageUrl) {
    localImageUrl = await downloadAndConvertToWebP(originalImageUrl, FOOD_IMAGES_DIR);
  }

  return await persistProductToLocalFood(product, localImageUrl);
};

const isImageInUse = async (imageUrl, excludeLogId = null) => {
  if (!imageUrl) return false;
  const whereClause = { image_url: imageUrl };
  if (excludeLogId) whereClause.id = { [Op.ne]: excludeLogId };

  const logsCount = await NutritionLog.count({ where: whereClause });
  if (logsCount > 0) return true;

  const favsCount = await FavoriteMeal.count({ where: { image_url: imageUrl } });
  if (favsCount > 0) return true;

  return false;
};

const checkCalorieTargetReward = async (userId, logDate) => {
  try {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const todayNotifications = await Notification.findAll({
      where: {
        user_id: userId,
        created_at: { [Op.between]: [startOfDay, endOfDay] }
      },
      attributes: ['data', 'message'],
      raw: true
    });

    const alreadyAwarded = todayNotifications.some(n => {
      let data = n.data;
      if (typeof data === 'string') { try { data = JSON.parse(data); } catch (e) { } }
      if (data && data.reason === 'Objetivo de calorías cumplido') return true;
      return n.message && n.message.includes('Objetivo de calorías cumplido');
    });

    if (alreadyAwarded) return null;

    const user = await User.findByPk(userId, { raw: true });
    if (!user) return null;

    const lastWeightLog = await BodyWeightLog.findOne({
      where: { user_id: userId },
      order: [['log_date', 'DESC']],
      attributes: ['weight_kg'],
      raw: true
    });

    const weight = lastWeightLog ? parseFloat(lastWeightLog.weight_kg) : 70;
    const { gender, age, height, activity_level, goal } = user;
    const userHeight = height || 170;
    const userAge = age || 30;
    const userActivity = activity_level || 1.2;
    const userGender = gender || 'male';

    let bmr = userGender === 'male'
      ? 10 * weight + 6.25 * userHeight - 5 * userAge + 5
      : 10 * weight + 6.25 * userHeight - 5 * userAge - 161;
    let target = bmr * userActivity;

    if (goal === 'lose') target -= 500;
    else if (goal === 'gain') target += 500;

    target = Math.round(target);

    const totalCalories = await NutritionLog.sum('calories', { where: { user_id: userId, log_date: logDate } }) || 0;

    if (totalCalories >= target) {
      return await addXp(userId, CALORIE_TARGET_XP, 'Objetivo de calorías cumplido');
    }
    return null;
  } catch (error) {
    return null;
  }
};

const getNutritionLogsByDate = async (req, res, next) => {
  try {
    const { date } = req.query;
    const { userId } = req.user;
    if (!date) return res.status(400).json({ error: 'La fecha es requerida.' });

    const nutritionLogs = await NutritionLog.findAll({ where: { user_id: userId, log_date: date }, order: [['meal_type', 'ASC'], ['id', 'ASC']] });
    const waterLog = await WaterLog.findOne({ where: { user_id: userId, log_date: date } });

    res.json({ nutrition: nutritionLogs, water: waterLog });
  } catch (error) {
    next(error);
  }
};

const getRecentMeals = async (req, res, next) => {
  try {
    const { userId } = req.user;

    const recentLogs = await NutritionLog.findAll({
      where: { user_id: userId },
      attributes: { exclude: ['client_request_id'] },
      limit: 50,
      order: [['id', 'DESC']],
      raw: true
    });

    const uniqueMeals = [];
    const descriptionsSeen = new Set();

    for (const log of recentLogs) {
      const lowerCaseDescription = log.description.toLowerCase();
      if (!descriptionsSeen.has(lowerCaseDescription)) {
        descriptionsSeen.add(lowerCaseDescription);
        uniqueMeals.push(log);
      }
    }
    res.json(uniqueMeals.slice(0, 20));
  } catch (error) {
    next(error);
  }
};

const getNutritionSummary = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { month, year } = req.query;
    if (!month || !year) return res.status(400).json({ error: 'El mes y el año son requeridos.' });

    const startDate = new Date(year, month - 1, 1);
    const endDate = new Date(year, month, 0);

    const nutritionSummary = await NutritionLog.findAll({
      where: { user_id: userId, log_date: { [Op.between]: [startDate, endDate] } },
      attributes: [
        ['log_date', 'date'],
        [sequelize.fn('sum', sequelize.col('calories')), 'total_calories'],
        [sequelize.fn('sum', sequelize.col('protein_g')), 'total_protein'],
        [sequelize.fn('sum', sequelize.col('carbs_g')), 'total_carbs'],
        [sequelize.fn('sum', sequelize.col('fats_g')), 'total_fats'],
        [sequelize.fn('sum', sequelize.col('sugars_g')), 'total_sugars']
      ],
      group: ['log_date'],
      order: [['log_date', 'ASC']],
      raw: true
    });

    const waterSummary = await WaterLog.findAll({
      where: { user_id: userId, log_date: { [Op.between]: [startDate, endDate] } },
      attributes: ['log_date', 'quantity_ml'],
      order: [['log_date', 'ASC']],
      raw: true
    });

    res.json({ nutritionSummary, waterSummary });
  } catch (error) {
    next(error);
  }
};

const inFlightFoodRequests = new Map();

const addFoodLog = async (req, res, next) => {
  const { userId } = req.user;
  const rawClientRequestId = req.body?.client_request_id ? String(req.body.client_request_id).trim() : null;
  const lockKey = rawClientRequestId ? `${userId}:${rawClientRequestId}` : null;

  // Evitar inserciones duplicadas si llegan dos peticiones idénticas al mismo milisegundo
  if (lockKey && inFlightFoodRequests.has(lockKey)) {
    try {
      const result = await inFlightFoodRequests.get(lockKey);
      return res.status(200).json(result);
    } catch (err) {
      return next(err);
    }
  }

  const execute = async () => {
    const t = await sequelize.transaction();
    try {
      const { client_request_id, log_date, meal_type, description, calories, protein_g, carbs_g, fats_g, sugars_g, weight_g, image_url, micronutrients, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, sugars_per_100g, save_as_favorite } = req.body;

      if (client_request_id) {
        const existing = await NutritionLog.findOne({ where: { user_id: userId, client_request_id: String(client_request_id).trim() }, transaction: t });
        if (existing) {
          await t.commit();
          return { status: 200, payload: existing.toJSON ? existing.toJSON() : existing };
        }
      }

      let sanitizedImageUrl = image_url;
      if (sanitizedImageUrl === 'null' || sanitizedImageUrl === 'undefined' || sanitizedImageUrl === '') sanitizedImageUrl = null;
      const finalImageUrl = (req.file && req.file.processedPath) ? req.file.processedPath : sanitizedImageUrl;

      const foodData = {
        user_id: userId,
        client_request_id: rawClientRequestId || null,
        log_date,
        meal_type,
        description,
        calories: calories || 0,
        protein_g: protein_g || null,
        carbs_g: carbs_g || null,
        fats_g: fats_g || null,
        sugars_g: sugars_g || null,
        weight_g: weight_g || null,
        image_url: finalImageUrl,
        micronutrients: micronutrients || null,
        calories_per_100g: calories_per_100g || null,
        protein_per_100g: protein_per_100g || null,
        carbs_per_100g: carbs_per_100g || null,
        fat_per_100g: fat_per_100g || null,
        sugars_per_100g: sugars_per_100g || null
      };

      const newLog = await NutritionLog.create(foodData, { transaction: t });

      if (save_as_favorite) {
        const favData = { ...foodData, name: description, user_id: userId };
        delete favData.log_date;
        delete favData.meal_type;
        delete favData.client_request_id;

        const existingFav = await FavoriteMeal.findOne({ where: { user_id: userId, name: description }, transaction: t });
        if (existingFav) {
          await existingFav.update(favData, { transaction: t });
        } else {
          await FavoriteMeal.create(favData, { transaction: t });
        }
      }

      await t.commit();

      const gamificationEvents = [];
      try {
        const { trackChallenge, getSpainWeekRange } = await import('../services/challengeService.js');
        const { mondayStr, sundayStr } = getSpainWeekRange();

        // Ejecutar lecturas independientes en paralelo para evitar timeouts al guardar
        const [distinctDaysThisWeek, user, totalCalories, totalProtein] = await Promise.all([
          NutritionLog.count({
            where: {
              user_id: userId,
              log_date: { [Op.between]: [mondayStr, sundayStr] }
            },
            distinct: true,
            col: 'log_date'
          }),
          User.findByPk(userId, { attributes: ['id', 'target_calories', 'target_protein'] }),
          NutritionLog.sum('calories', { where: { user_id: userId, log_date } }),
          NutritionLog.sum('protein_g', { where: { user_id: userId, log_date } }),
        ]);

        // Ejecutar retos secuencialmente para evitar bloqueos concurrentes sobre la fila del usuario
        const challengeTasks = [
          { key: 'daily_5_meals', opts: {}, reason: 'Reto: 5 comidas diarias' },
        ];
        if (distinctDaysThisWeek > 0) {
          challengeTasks.push({
            key: 'nutri_3_days_week',
            opts: { setProgress: distinctDaysThisWeek },
            reason: 'Reto semanal: Ritmo Nutricional',
          });
        }
        if (save_as_favorite) {
          challengeTasks.push({ key: 'nutri_save_favorite', opts: {}, reason: 'Reto: Comida en Favoritos' });
        }
        if (user && user.target_calories > 0 && (totalCalories || 0) >= user.target_calories) {
          challengeTasks.push({ key: 'daily_calories', opts: {}, reason: 'Reto: Calorías diarias' });
        }
        if (user && user.target_protein > 0 && (totalProtein || 0) >= user.target_protein) {
          challengeTasks.push({ key: 'daily_protein', opts: {}, reason: 'Reto: Proteína diaria' });
        }

        for (const task of challengeTasks) {
          const r = await trackChallenge(userId, task.key, 1, task.opts);
          if (r?.completedNow && r?.xpResult) {
            gamificationEvents.push({ type: 'xp', amount: r.xpResult.xpAdded, reason: task.reason });
          }
        }
      } catch (gError) {
        console.error('Error gamification nutrition:', gError);
      }

      emitToAdminsThrottled('admin_users_updated', { userId, reason: 'nutrition' }, 3000);
      return { status: 201, payload: { ...newLog.toJSON(), gamification: gamificationEvents } };
    } catch (error) {
      if (!t.finished) await t.rollback();
      if (error?.name === 'SequelizeUniqueConstraintError' && rawClientRequestId) {
        const existing = await NutritionLog.findOne({ where: { user_id: userId, client_request_id: rawClientRequestId } });
        if (existing) return { status: 200, payload: existing.toJSON ? existing.toJSON() : existing };
      }
      if (req.file && req.file.processedPath) deleteFile(req.file.processedPath);
      throw error;
    }
  };

  const workPromise = execute();
  if (lockKey) inFlightFoodRequests.set(lockKey, workPromise.then((r) => r.payload));
  try {
    const result = await workPromise;
    return res.status(result.status).json(result.payload);
  } catch (error) {
    return next(error);
  } finally {
    if (lockKey) inFlightFoodRequests.delete(lockKey);
  }
};

const addFoodLogsBulk = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { userId } = req.user;
    const logs = Array.isArray(req.body?.logs) ? req.body.logs : [];
    if (!logs.length || logs.length > 100) {
      await t.rollback();
      return res.status(400).json({ error: 'La lista de alimentos no es válida.' });
    }
    if (logs.some(log => !log.client_request_id || !log.log_date || !log.meal_type || !log.description)) {
      await t.rollback();
      return res.status(400).json({ error: 'Cada alimento debe incluir su identificador y sus datos básicos.' });
    }

    const requestIds = [...new Set(logs.map(log => String(log.client_request_id)))];
    const existing = await NutritionLog.findAll({
      where: { user_id: userId, client_request_id: { [Op.in]: requestIds } },
      transaction: t,
    });
    const existingIds = new Set(existing.map(log => log.client_request_id));
    const seenInPayload = new Set();
    const newLogs = logs.filter(log => {
      const reqId = String(log.client_request_id);
      if (existingIds.has(reqId) || seenInPayload.has(reqId)) return false;
      seenInPayload.add(reqId);
      return true;
    }).map(log => ({
      user_id: userId,
      client_request_id: String(log.client_request_id),
      log_date: log.log_date,
      meal_type: log.meal_type,
      description: log.description,
      calories: log.calories || 0,
      protein_g: log.protein_g || null,
      carbs_g: log.carbs_g || null,
      fats_g: log.fats_g || null,
      sugars_g: log.sugars_g ?? log.sugar_g ?? null,
      weight_g: log.weight_g || null,
      image_url: log.image_url && !['null', 'undefined'].includes(log.image_url) ? log.image_url : null,
      micronutrients: log.micronutrients || null,
      calories_per_100g: log.calories_per_100g || null,
      protein_per_100g: log.protein_per_100g || null,
      carbs_per_100g: log.carbs_per_100g || null,
      fat_per_100g: log.fat_per_100g || null,
      sugars_per_100g: log.sugars_per_100g || null,
    }));
    const created = newLogs.length
      ? await NutritionLog.bulkCreate(newLogs, { transaction: t })
      : [];
    await t.commit();

    const gamificationEvents = [];
    if (created.length) {
      try {
        const { trackChallenge } = await import('../services/challengeService.js');
        const mealChallenge = await trackChallenge(userId, 'daily_5_meals', created.length);
        if (mealChallenge.completedNow && mealChallenge.xpResult) {
          gamificationEvents.push({ type: 'xp', amount: mealChallenge.xpResult.xpAdded, reason: 'Reto: 5 comidas diarias' });
        }
      } catch (error) {
        console.error('Error gamification bulk nutrition:', error);
      }
    }

    const result = [...existing, ...created].sort((a, b) => requestIds.indexOf(a.client_request_id) - requestIds.indexOf(b.client_request_id));
    emitToAdminsThrottled('admin_users_updated', { userId, reason: 'nutrition' }, 3000);
    return res.status(201).json({ nutrition: result, createdCount: created.length, gamification: gamificationEvents });
  } catch (error) {
    if (!t.finished) await t.rollback();
    next(error);
  }
};

const updateFoodLog = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const { logId } = req.params;
    const { userId } = req.user;

    const log = await NutritionLog.findOne({ where: { id: logId, user_id: userId }, transaction: t });
    if (!log) {
      await t.rollback();
      if (req.file && req.file.processedPath) deleteFile(req.file.processedPath);
      return res.status(404).json({ error: 'Registro no encontrado.' });
    }

    const { description, calories, protein_g, carbs_g, fats_g, sugars_g, weight_g, image_url, meal_type, log_date, micronutrients, calories_per_100g, protein_per_100g, carbs_per_100g, fat_per_100g, sugars_per_100g, save_as_favorite } = req.body;

    const oldImageUrl = log.image_url;
    let newImageUrl;
    if (req.file && req.file.processedPath) newImageUrl = req.file.processedPath;
    else if (image_url !== undefined) newImageUrl = (image_url === 'null' || image_url === '' || image_url === undefined) ? null : image_url;
    else newImageUrl = oldImageUrl;

    const foodData = {
      description: description ?? log.description,
      calories: calories ?? log.calories,
      protein_g: protein_g ?? log.protein_g,
      carbs_g: carbs_g ?? log.carbs_g,
      fats_g: fats_g ?? log.fats_g,
      sugars_g: sugars_g ?? log.sugars_g,
      weight_g: weight_g ?? log.weight_g,
      image_url: newImageUrl,
      meal_type: meal_type ?? log.meal_type,
      log_date: log_date ?? log.log_date,
      micronutrients: micronutrients ?? log.micronutrients,
      calories_per_100g: calories_per_100g ?? log.calories_per_100g,
      protein_per_100g: protein_per_100g ?? log.protein_per_100g,
      carbs_per_100g: carbs_per_100g ?? log.carbs_per_100g,
      fat_per_100g: fat_per_100g ?? log.fat_per_100g,
      sugars_per_100g: sugars_per_100g ?? log.sugars_per_100g
    };

    await log.update(foodData, { transaction: t });

    const favData = { ...foodData, name: foodData.description, user_id: userId };
    delete favData.log_date;
    delete favData.meal_type;

    if (save_as_favorite) {
      const existingFav = await FavoriteMeal.findOne({ where: { user_id: userId, name: foodData.description }, transaction: t });
      if (existingFav) await existingFav.update(favData, { transaction: t });
      else await FavoriteMeal.create(favData, { transaction: t });
    }
    // EL ELSE ELIMINADO AQUÍ. Ya no sobreescribirá el favorito a menos que save_as_favorite sea true.

    await t.commit();

    if (oldImageUrl && oldImageUrl !== newImageUrl) {
      const inUse = await isImageInUse(oldImageUrl, logId);
      if (!inUse) deleteFile(oldImageUrl);
    }

    const gamificationEvents = [];
    try {
      const calorieResult = await checkCalorieTargetReward(userId, foodData.log_date);
      if (calorieResult && calorieResult.success) gamificationEvents.push({ type: 'xp', amount: CALORIE_TARGET_XP, reason: 'Objetivo de calorías cumplido' });
    } catch (gError) { }

    res.json({ ...log.toJSON(), gamification: gamificationEvents });

  } catch (error) {
    if (!t.finished) await t.rollback();
    if (req.file && req.file.processedPath) deleteFile(req.file.processedPath);
    next(error);
  }
};

const deleteFoodLog = async (req, res, next) => {
  try {
    const { logId } = req.params;
    const { userId } = req.user;
    const log = await NutritionLog.findOne({ where: { id: logId, user_id: userId } });
    if (!log) return res.status(404).json({ error: 'Registro no encontrado.' });

    const imageUrl = log.image_url;
    await log.destroy();

    if (imageUrl) {
      const inUse = await isImageInUse(imageUrl);
      if (!inUse) deleteFile(imageUrl);
    }
    res.status(204).send();
  } catch (error) {
    next(error);
  }
};

const upsertWaterLog = async (req, res, next) => {
  try {
    const { userId } = req.user;
    const { log_date, quantity_ml } = req.body;
    if (!log_date || quantity_ml === undefined) return res.status(400).json({ error: 'Fecha y cantidad son requeridas.' });

    const user = await User.findByPk(userId);
    const lastWeightLog = await BodyWeightLog.findOne({
      where: { user_id: userId },
      order: [['log_date', 'DESC']],
      attributes: ['weight_kg'],
      raw: true
    });

    const weight = lastWeightLog ? parseFloat(lastWeightLog.weight_kg) : 70;
    const waterTarget = weight > 0 ? weight * 35 : 2500;

    const [waterLog, created] = await WaterLog.findOrCreate({ where: { user_id: userId, log_date }, defaults: { quantity_ml: 0 } });
    const prevQuantity = created ? 0 : waterLog.quantity_ml;
    const prevProgress = Math.min(prevQuantity / waterTarget, 1);

    waterLog.quantity_ml = quantity_ml;
    await waterLog.save();

    const gamificationEvents = [];
    try {
      const currentProgress = quantity_ml / waterTarget;
      if (currentProgress >= 1) {
        const { trackChallenge } = await import('../services/challengeService.js');
        const waterRes = await trackChallenge(userId, 'daily_water', 1);
        if (waterRes.completedNow && waterRes.xpResult) {
          gamificationEvents.push({ type: 'xp', amount: waterRes.xpResult.xpAdded, reason: 'Reto: Objetivo de agua' });
        }
      }
    } catch (gError) {
      console.error('Error gamification water:', gError);
    }

    res.json({ ...waterLog.toJSON(), gamification: gamificationEvents });
  } catch (error) { next(error); }
};

const searchByBarcode = async (req, res, next) => {
  try {
    const { barcode } = req.params;
    if (!barcode) return res.status(400).json({ error: 'Código de barras requerido.' });

    // 1. Local Cache Lookup (MySQL local_foods)
    if (LocalFood) {
      try {
        const cached = await LocalFood.findOne({ where: { barcode: String(barcode).trim() } });
        if (cached) {
          // Stale check (30 days) -> Trigger background sync without blocking user
          const isStale = !cached.last_synced_at || (Date.now() - new Date(cached.last_synced_at).getTime() > THIRTY_DAYS_MS);
          if (isStale) {
            refreshFoodFromOFF(barcode).catch(err => {
              console.error(`[SmartSync] Background refresh failed for ${barcode}:`, err.message);
            });
          }

          // Gamification
          try {
            const { trackChallenge } = await import('../services/challengeService.js');
            const userId = req.user?.id || req.user?.userId;
            if (userId) await trackChallenge(userId, 'nutri_scan_3_barcodes', 1);
          } catch (err) {}

          return res.json({
            product: {
              product_name: cached.name,
              brand: cached.brand || null,
              nutriments: {
                'energy-kcal_100g': cached.calories || 0,
                'energy-kcal': cached.calories || 0,
                'proteins_100g': cached.protein_g || 0,
                'proteins': cached.protein_g || 0,
                'carbohydrates_100g': cached.carbs_g || 0,
                'carbohydrates': cached.carbs_g || 0,
                'fat_100g': cached.fats_g || 0,
                'fat': cached.fats_g || 0,
                'fats_100g': cached.fats_g || 0,
                'sugars_100g': cached.sugars_g || 0,
                'sugars': cached.sugars_g || 0
              },
              image_url: cached.image_url || null,
              serving_quantity: cached.serving_quantity || null,
              barcode: cached.barcode,
              source: 'local_cache',
              last_synced_at: cached.last_synced_at
            }
          });
        }
      } catch (cacheErr) {
        console.error('[SmartSync] Error querying LocalFood cache:', cacheErr.message);
      }
    }

    // 2. Fetch from OpenFoodFacts if not in local cache
    const cleanBarcode = String(barcode).trim();
    const { product, errorKind } = await fetchProductFromOFFDetailed(cleanBarcode);
    if (!product) {
      if (errorKind === 'timeout') {
        return res.status(504).json({
          error: 'OpenFoodFacts tardó demasiado en responder. Inténtalo de nuevo en unos segundos o créalo manualmente.',
          code: 'OFF_TIMEOUT',
        });
      }
      if (errorKind === 'rate_limit') {
        return res.status(429).json({
          error: 'OpenFoodFacts ha limitado temporalmente las consultas. Espera unos segundos y reintenta.',
          code: 'OFF_RATE_LIMIT',
        });
      }
      if (errorKind === 'upstream') {
        return res.status(502).json({
          error: 'No se pudo consultar OpenFoodFacts ahora mismo (servicio externo caído o inestable). Reintenta en unos segundos o créalo manualmente.',
          code: 'OFF_UNAVAILABLE',
        });
      }
      return res.status(404).json({
        error: `No se encontró el código ${cleanBarcode} en nuestra base de datos ni en OpenFoodFacts. Puedes añadirlo manualmente.`,
        code: 'PRODUCT_NOT_FOUND',
        product: { product_name: 'Producto no encontrado', nutriments: {}, image_url: null },
      });
    }

    const originalImageUrl = product.image_url || product.image_front_url || null;
    let localImageUrl = null;
    if (originalImageUrl) {
      localImageUrl = await downloadAndConvertToWebP(originalImageUrl, FOOD_IMAGES_DIR);
    }

    // Persist to local_foods for instant future scans
    const saved = await persistProductToLocalFood(product, localImageUrl);

    // Gamification
    try {
      const { trackChallenge } = await import('../services/challengeService.js');
      const userId = req.user?.id || req.user?.userId;
      if (userId) await trackChallenge(userId, 'nutri_scan_3_barcodes', 1);
    } catch (err) {}

    const nutriments = product.nutriments || {};
    res.json({
      product: {
        product_name: saved?.name || product.product_name_es || product.product_name || product.generic_name || product.brands || 'Producto escaneado',
        brand: saved?.brand || (product.brands ? product.brands.split(',')[0].trim() : null),
        nutriments: nutriments,
        image_url: localImageUrl || originalImageUrl,
        serving_quantity: product.serving_quantity || null,
        barcode: barcode,
        source: 'openfoodfacts',
        last_synced_at: new Date()
      }
    });
  } catch (error) {
    if (error.code === 'ECONNABORTED' || (error.message && error.message.includes('timeout'))) {
      return res.status(408).json({ error: 'El servidor tardó demasiado en responder.' });
    }
    if (error.response && error.response.status === 404) {
      return res.status(404).json({
        error: 'Producto no encontrado en OpenFoodFacts. Puedes añadirlo manualmente.',
        code: 'PRODUCT_NOT_FOUND',
        product: { product_name: 'No encontrado' },
      });
    }
    next(error);
  }
};

const refreshFoodByBarcode = async (req, res, next) => {
  try {
    const { barcode } = req.params;
    if (!barcode) return res.status(400).json({ error: 'Código de barras requerido.' });

    const updated = await refreshFoodFromOFF(barcode);
    if (!updated) {
      return res.status(404).json({ error: 'No se pudo actualizar el producto desde OpenFoodFacts.' });
    }

    res.json({
      success: true,
      product: {
        product_name: updated.name,
        brand: updated.brand || null,
        nutriments: {
          'energy-kcal_100g': updated.calories,
          'energy-kcal': updated.calories,
          'proteins_100g': updated.protein_g,
          'proteins': updated.protein_g,
          'carbohydrates_100g': updated.carbs_g,
          'carbohydrates': updated.carbs_g,
          'fat_100g': updated.fats_g,
          'fat': updated.fats_g,
          'fats_100g': updated.fats_g,
          'sugars_100g': updated.sugars_g,
          'sugars': updated.sugars_g
        },
        image_url: updated.image_url,
        serving_quantity: updated.serving_quantity,
        barcode: updated.barcode,
        source: 'openfoodfacts_refreshed',
        last_synced_at: updated.last_synced_at
      }
    });
  } catch (error) {
    next(error);
  }
};

const uploadFoodImage = async (req, res, next) => {
  if (req.imageUrl) res.status(201).json({ imageUrl: req.imageUrl });
  else res.status(400).json({ error: "No se procesó ninguna imagen." });
};

const SEARCH_STOP_WORDS = new Set(['de', 'del', 'la', 'el', 'los', 'las', 'con', 'sin', 'en', 'y', 'o', 'al', 'a', 'para', 'por']);

const normalizeFoodText = (value = '') =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const boundedEditDistance = (a, b, maxDist = 2) => {
  if (a === b) return 0;
  const la = a.length;
  const lb = b.length;
  if (Math.abs(la - lb) > maxDist) return maxDist + 1;
  if (la === 0) return lb <= maxDist ? lb : maxDist + 1;
  if (lb === 0) return la <= maxDist ? la : maxDist + 1;

  const dp = Array.from({ length: la + 1 }, () => new Array(lb + 1).fill(0));
  for (let i = 0; i <= la; i++) dp[i][0] = i;
  for (let j = 0; j <= lb; j++) dp[0][j] = j;

  for (let i = 1; i <= la; i++) {
    let rowMin = maxDist + 1;
    for (let j = 1; j <= lb; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
      if (val < rowMin) rowMin = val;
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[la][lb];
};

const scoreFoodMatch = (candidateText, normalizedQuery) => {
  if (!normalizedQuery) return 1;
  const text = normalizeFoodText(candidateText);
  if (!text) return 0;
  if (text === normalizedQuery) return 1000;
  if (text.startsWith(normalizedQuery)) return 900 - Math.min(80, text.length - normalizedQuery.length);
  if (text.includes(normalizedQuery)) return 760 - Math.min(80, text.indexOf(normalizedQuery));

  const rawTokens = normalizedQuery.split(' ').filter(Boolean);
  const meaningful = rawTokens.filter((tok) => !SEARCH_STOP_WORDS.has(tok));
  const queryTokens = meaningful.length > 0 ? meaningful : rawTokens;
  const textTokens = text.split(' ').filter(Boolean);

  let totalScore = 0;
  for (const qTok of queryTokens) {
    const maxDist = qTok.length >= 7 ? 2 : qTok.length >= 4 ? 1 : 0;
    let best = 0;
    for (const tTok of textTokens) {
      if (tTok === qTok) { best = Math.max(best, 140); break; }
      if (tTok.startsWith(qTok)) { best = Math.max(best, 115); continue; }
      if (qTok.length >= 3 && tTok.includes(qTok)) { best = Math.max(best, 95); continue; }
      if (maxDist > 0) {
        const dist = boundedEditDistance(qTok, tTok, maxDist);
        if (dist <= maxDist) { best = Math.max(best, 80 - dist * 20); continue; }
        if (tTok.length > qTok.length + 1) {
          const pDist = boundedEditDistance(qTok, tTok.slice(0, qTok.length + 1), maxDist);
          if (pDist <= maxDist) best = Math.max(best, 68 - pDist * 18);
        }
      }
    }
    if (best === 0) return 0;
    totalScore += best;
  }
  return totalScore + Math.max(0, 20 - Math.max(0, textTokens.length - queryTokens.length) * 3);
};

const buildSmartLikePatterns = (normalizedQuery) => {
  const tokens = normalizedQuery.split(' ').filter(Boolean);
  const meaningful = tokens.filter((t) => !SEARCH_STOP_WORDS.has(t));
  const active = meaningful.length > 0 ? meaningful : tokens;
  const patterns = new Set();
  for (const tok of active.slice(0, 4)) {
    patterns.add(`%${tok}%`);
    // Raíz corta de 3 letras para capturar erratas como "pechga" -> "pec" / "pechuga"
    if (tok.length >= 4) patterns.add(`%${tok.slice(0, 3)}%`);
  }
  return [...patterns];
};

const searchFoods = async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q) return res.json([]);

    const searchTerm = q.toLowerCase().trim();
    const normalizedQuery = normalizeFoodText(q);
    const cacheKey = normalizedQuery || searchTerm;
    const likePatterns = buildSmartLikePatterns(normalizedQuery || searchTerm);
    const buildNameOrClause = (field = 'name') => ({
      [Op.or]: likePatterns.map((pattern) =>
        sequelize.where(sequelize.fn('LOWER', sequelize.col(field)), 'LIKE', pattern)
      )
    });

    const [favoriteCandidates, localCandidates] = await Promise.all([
      FavoriteMeal.findAll({
        where: buildNameOrClause('name'),
        limit: 120,
        raw: true
      }),
      LocalFood ? LocalFood.findAll({
        where: {
          [Op.or]: [
            buildNameOrClause('name'),
            buildNameOrClause('brand')
          ]
        },
        limit: 200,
        raw: true
      }) : Promise.resolve([])
    ]);

    const rankItems = (rows, getLabel, limit) =>
      rows
        .map((row) => ({ row, score: scoreFoodMatch(getLabel(row), normalizedQuery) }))
        .filter((entry) => entry.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, limit)
        .map((entry) => entry.row);

    const favoriteResults = rankItems(favoriteCandidates, (f) => f.name, 15);
    const localFoods = rankItems(localCandidates, (food) => `${food.name || ''} ${food.brand || ''}`, 50);

    const formattedFavorites = favoriteResults.map(f => ({
      ...f, source: 'local', calories_per_100g: (f.weight_g > 0) ? (f.calories / f.weight_g * 100) : 0
    }));

    const formattedLocals = localFoods.map(food => ({
      id: `local-${food.id}`,
      name: food.name,
      brand: food.brand || null,
      barcode: food.barcode || null,
      calories: food.calories,
      protein_g: food.protein_g,
      carbs_g: food.carbs_g,
      fats_g: food.fats_g,
      sugars_g: food.sugars_g,
      calories_per_100g: food.calories,
      protein_per_100g: food.protein_g,
      carbs_per_100g: food.carbs_g,
      fat_per_100g: food.fats_g,
      sugars_per_100g: food.sugars_g,
      image_url: food.image_url || null,
      serving_quantity: food.serving_quantity || null,
      source: 'local_db',
      weight_g: 100
    }));

    const localResults = [...formattedFavorites, ...formattedLocals];

    if (searchCache.has(cacheKey)) {
      const cachedData = searchCache.get(cacheKey);
      if (Date.now() - cachedData.timestamp < CACHE_TTL) {
        return res.json([...localResults, ...cachedData.results]);
      }
    }

    let externalResults = [];

    if (canMakeOffSearch()) {
      try {
        offSearchTimestamps.push(Date.now());
        const offRes = await axios.get(`https://world.openfoodfacts.org/cgi/search.pl`, {
          params: {
            search_terms: normalizedQuery || q,
            search_simple: 1,
            action: 'process',
            json: 1,
            page_size: 20,
            fields: 'code,product_name,product_name_es,generic_name,brands,nutriments,image_front_small_url,serving_quantity,serving_size'
          },
          timeout: 6000,
          headers: { 'User-Agent': OFF_USER_AGENT }
        });

        if (offRes.data && offRes.data.products) {
          // Deduplicate external hits against local results (sin distinguir tildes)
          const seenBarcodes = new Set(localResults.map(r => r.barcode).filter(Boolean));
          const seenNames = new Set(localResults.map(r => normalizeFoodText(r.name)));

          externalResults = offRes.data.products
            .filter(p => {
              if (p.code && seenBarcodes.has(String(p.code).trim())) return false;
              const pName = normalizeFoodText(p.product_name_es || p.product_name || p.generic_name || '');
              if (pName && seenNames.has(pName)) return false;
              return true;
            })
            .map(p => {
              let servingWeight = null;
              if (p.serving_quantity && !isNaN(Number(p.serving_quantity)) && Number(p.serving_quantity) > 0) {
                servingWeight = Math.round(Number(p.serving_quantity) * 10) / 10;
              } else if (p.serving_size && typeof p.serving_size === 'string') {
                const match = p.serving_size.match(/(\d+(?:[.,]\d+)?)\s*(?:g|ml|gr|gramos)/i);
                if (match) {
                  const parsed = parseFloat(match[1].replace(',', '.'));
                  if (parsed > 0) servingWeight = Math.round(parsed * 10) / 10;
                }
              }

              const calPer100 = parseFloat(p.nutriments?.['energy-kcal_100g'] ?? p.nutriments?.['energy-kcal'] ?? 0) || 0;
              const protPer100 = parseFloat(p.nutriments?.proteins_100g ?? p.nutriments?.proteins ?? 0) || 0;
              const carbsPer100 = parseFloat(p.nutriments?.carbohydrates_100g ?? p.nutriments?.carbohydrates ?? 0) || 0;
              const fatPer100 = parseFloat(p.nutriments?.fat_100g ?? p.nutriments?.fat ?? 0) || 0;
              const sugarsPer100 = parseFloat(p.nutriments?.sugars_100g ?? p.nutriments?.sugars ?? 0) || 0;

              const finalWeight = servingWeight && servingWeight > 0 ? servingWeight : 100;
              const factor = finalWeight / 100;

              return {
                id: `off-${p.code}`,
                barcode: p.code || null,
                brand: p.brands ? p.brands.split(',')[0].trim() : null,
                name: p.product_name_es || p.product_name || p.generic_name || (p.brands ? `${p.brands} Alimento` : 'Sin nombre'),
                calories: Math.round(calPer100 * factor),
                protein_g: parseFloat((protPer100 * factor).toFixed(1)),
                carbs_g: parseFloat((carbsPer100 * factor).toFixed(1)),
                fats_g: parseFloat((fatPer100 * factor).toFixed(1)),
                sugars_g: parseFloat((sugarsPer100 * factor).toFixed(1)),
                calories_per_100g: calPer100,
                protein_per_100g: protPer100,
                carbs_per_100g: carbsPer100,
                fat_per_100g: fatPer100,
                sugars_per_100g: sugarsPer100,
                image_url: p.image_front_small_url || null,
                serving_quantity: p.serving_quantity || null,
                serving_weight_g: servingWeight && servingWeight > 0 ? servingWeight : null,
                source: 'openfoodfacts',
                weight_g: finalWeight
              };
            });

          searchCache.set(cacheKey, { timestamp: Date.now(), results: externalResults });

          // Background auto-cache top 5 items into LocalFood for offline & instant future queries
          const topHits = offRes.data.products.slice(0, 5);
          Promise.all(topHits.map(p => persistProductToLocalFood(p))).catch(err => {
            console.error('[SmartSync] Error auto-caching search results:', err.message);
          });
        }
      } catch (err) {
        console.error('[SmartSync] Error fetching OFF search results:', err.message);
      }
    }
    // Gamification
    try {
      const { trackChallenge } = await import('../services/challengeService.js');
      const userId = req.user?.userId || req.user?.id;
      if (userId) await trackChallenge(userId, 'nutri_search_meal', 1);
    } catch (err) {}

    res.json([...localResults, ...externalResults]);
  } catch (error) {
    next(error);
  }
};

const getNutritionHabits = async (req, res, next) => {
  try {
    const userId = req.user.userId || req.user.id;
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const thirtyDaysKey = thirtyDaysAgo.toISOString().slice(0, 10);

    const [user, logs] = await Promise.all([
      User.findByPk(userId, { attributes: ['timezone'], raw: true }),
      NutritionLog.findAll({
        where: {
          user_id: userId,
          log_date: { [Op.gte]: thirtyDaysKey },
        },
        attributes: { exclude: ['client_request_id'] },
        order: [['log_date', 'DESC'], ['id', 'DESC']],
        limit: 400,
        raw: true,
      }),
    ]);

    const tz = user?.timezone || 'Europe/Madrid';
    const formatter = trainingDateFormatter(tz);
    const todayKey = trainingDateKey(now, formatter) || now.toISOString().slice(0, 10);

    let localHour = now.getUTCHours();
    try {
      localHour = parseInt(
        new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, hour: 'numeric' }).format(now),
        10
      );
    } catch { /* fallback UTC */ }

    const suggestedMealType =
      localHour < 12 ? 'breakfast' : localHour < 16 ? 'lunch' : localHour < 20 ? 'snack' : 'dinner';

    // Racha diaria de nutrición (días consecutivos registrando al menos 1 comida)
    const loggedDates = new Set(
      (logs || []).map((row) => String(row.log_date || '').slice(0, 10)).filter(Boolean)
    );
    const todayLogged = loggedDates.has(todayKey);

    let nutritionStreak = 0;
    const cursor = new Date(`${todayKey}T12:00:00Z`);
    if (!todayLogged) {
      // Si aún no ha registrado hoy, mantiene viva la racha si registró ayer
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    for (let i = 0; i < 31; i += 1) {
      const k = cursor.toISOString().slice(0, 10);
      if (loggedDates.has(k)) {
        nutritionStreak += 1;
        cursor.setUTCDate(cursor.getUTCDate() - 1);
      } else {
        break;
      }
    }

    // Top 8 alimentos habituales por frecuencia (conserva porción y macros del registro más reciente)
    const freqMap = new Map();
    for (const row of logs || []) {
      const desc = String(row.description || '').trim();
      if (!desc) continue;
      const mealType = ['breakfast', 'lunch', 'dinner', 'snack'].includes(row.meal_type)
        ? row.meal_type
        : suggestedMealType;
      const key = `${desc.toLowerCase()}__${mealType}`;
      const existing = freqMap.get(key);
      if (!existing) {
        freqMap.set(key, {
          key,
          count: 1,
          lastDate: String(row.log_date || '').slice(0, 10),
          description: desc,
          meal_type: mealType,
          calories: Math.round((parseFloat(row.calories) || 0) * 10) / 10,
          protein_g: Math.round((parseFloat(row.protein_g) || 0) * 10) / 10,
          carbs_g: Math.round((parseFloat(row.carbs_g) || 0) * 10) / 10,
          fats_g: Math.round((parseFloat(row.fats_g) || 0) * 10) / 10,
          sugars_g: Math.round((parseFloat(row.sugars_g) || 0) * 10) / 10,
          weight_g: row.weight_g ? parseFloat(row.weight_g) : null,
          calories_per_100g: row.calories_per_100g ?? null,
          protein_per_100g: row.protein_per_100g ?? null,
          carbs_per_100g: row.carbs_per_100g ?? null,
          fat_per_100g: row.fat_per_100g ?? null,
          sugars_per_100g: row.sugars_per_100g ?? null,
          micronutrients: row.micronutrients ?? null,
        });
      } else {
        existing.count += 1;
      }
    }

    const habituals = [...freqMap.values()]
      .sort((a, b) => (b.count - a.count) || (b.lastDate > a.lastDate ? 1 : -1))
      .slice(0, 8);

    res.json({
      habituals,
      nutritionStreak,
      todayLogged,
      suggestedMealType,
    });
  } catch (error) {
    next(error);
  }
};

export default {
  getNutritionLogsByDate,
  getRecentMeals,
  getNutritionHabits,
  getNutritionSummary,
  addFoodLog,
  addFoodLogsBulk,
  updateFoodLog,
  deleteFoodLog,
  upsertWaterLog,
  searchByBarcode,
  refreshFoodByBarcode,
  uploadFoodImage,
  searchFoods
};
