/* backend/services/retentionCohortsService.js */
import { Op } from 'sequelize';
import db from '../models/index.js';
import { DAILY_NON_TRANSACTIONAL_PUSH_CAP } from './notificationService.js';

const DAY_MS = 24 * 60 * 60 * 1000;

const toWeekMondayKey = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const utc = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const offset = utc.getUTCDay() === 0 ? -6 : 1 - utc.getUTCDay();
  utc.setUTCDate(utc.getUTCDate() + offset);
  return utc.toISOString().slice(0, 10);
};

const formatWeekLabel = (mondayKey) => {
  try {
    const d = new Date(`${mondayKey}T12:00:00Z`);
    const day = d.getUTCDate();
    const month = new Intl.DateTimeFormat('es-ES', { month: 'short', timeZone: 'UTC' })
      .format(d)
      .replace('.', '');
    return `${day} ${month}`;
  } catch {
    return mondayKey;
  }
};

const makeBucket = () => ({
  total: 0,
  d1Eligible: 0,
  d1Retained: 0,
  d7Eligible: 0,
  d7Retained: 0,
  d30Eligible: 0,
  d30Retained: 0,
});

const pushUserToBucket = (bucket, u) => {
  bucket.total += 1;
  if (u.ageDays >= 1) {
    bucket.d1Eligible += 1;
    if (u.retainedDays >= 1) bucket.d1Retained += 1;
  }
  if (u.ageDays >= 7) {
    bucket.d7Eligible += 1;
    if (u.retainedDays >= 7) bucket.d7Retained += 1;
  }
  if (u.ageDays >= 30) {
    bucket.d30Eligible += 1;
    if (u.retainedDays >= 30) bucket.d30Retained += 1;
  }
};

const formatBucket = (bucket) => ({
  total: bucket.total,
  d1: {
    eligible: bucket.d1Eligible,
    retained: bucket.d1Retained,
    pct: bucket.d1Eligible > 0 ? Math.round((bucket.d1Retained / bucket.d1Eligible) * 100) : null,
  },
  d7: {
    eligible: bucket.d7Eligible,
    retained: bucket.d7Retained,
    pct: bucket.d7Eligible > 0 ? Math.round((bucket.d7Retained / bucket.d7Eligible) * 100) : null,
  },
  d30: {
    eligible: bucket.d30Eligible,
    retained: bucket.d30Retained,
    pct: bucket.d30Eligible > 0 ? Math.round((bucket.d30Retained / bucket.d30Eligible) * 100) : null,
  },
});

export const getRetentionCohortsOverview = async () => {
  const nowMs = Date.now();
  const ninetyDaysAgo = new Date(nowMs - 90 * DAY_MS);
  const twentyFourHoursAgo = new Date(nowMs - DAY_MS);

  const [users, workoutStats, nutritionStats, pushStats, cappedLast24h, sentCappedLast24h] =
    await Promise.all([
      db.User.findAll({
        where: {
          role: { [Op.ne]: 'admin' },
          created_at: { [Op.gte]: ninetyDaysAgo },
        },
        attributes: [
          'id',
          'google_id',
          'lastSeen',
          'last_activity_date',
          ['created_at', 'createdAt'],
        ],
        raw: true,
      }).catch(() => []),
      db.sequelize
        .query(
          `SELECT user_id, COUNT(*) AS cnt, MAX(workout_date) AS maxDate
           FROM workout_logs
           GROUP BY user_id`,
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
      db.sequelize
        .query(
          `SELECT user_id, COUNT(*) AS cnt, MAX(log_date) AS maxDate
           FROM nutrition_logs
           GROUP BY user_id`,
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
      db.sequelize
        .query(
          `SELECT user_id, COUNT(*) AS cnt
           FROM push_subscriptions
           GROUP BY user_id`,
          { type: db.sequelize.QueryTypes.SELECT }
        )
        .catch(() => []),
      db.Notification
        ? db.Notification.count({
            where: {
              created_at: { [Op.gte]: twentyFourHoursAgo },
              [Op.and]: [
                db.sequelize.where(
                  db.sequelize.cast(db.sequelize.col('data'), 'CHAR'),
                  { [Op.like]: '%"__pushCappedBlocked":true%' }
                ),
              ],
            },
          }).catch(() => 0)
        : Promise.resolve(0),
      db.Notification
        ? db.Notification.count({
            where: {
              created_at: { [Op.gte]: twentyFourHoursAgo },
              [Op.and]: [
                db.sequelize.where(
                  db.sequelize.cast(db.sequelize.col('data'), 'CHAR'),
                  { [Op.like]: '%"__pushCapped":true%' }
                ),
              ],
            },
          }).catch(() => 0)
        : Promise.resolve(0),
    ]);

  const workoutMap = new Map(
    (workoutStats || []).map((r) => [
      String(r.user_id),
      { cnt: Number(r.cnt) || 0, maxDate: r.maxDate },
    ])
  );
  const nutriMap = new Map(
    (nutritionStats || []).map((r) => [
      String(r.user_id),
      { cnt: Number(r.cnt) || 0, maxDate: r.maxDate },
    ])
  );
  const pushMap = new Map(
    (pushStats || []).map((r) => [String(r.user_id), Number(r.cnt) || 0])
  );

  const overall = makeBucket();
  const withFirstWorkout = makeBucket();
  const withoutFirstWorkout = makeBucket();
  const withPush = makeBucket();
  const withoutPush = makeBucket();
  const withNutrition = makeBucket();
  const withoutNutrition = makeBucket();
  const authGoogle = makeBucket();
  const authEmail = makeBucket();
  const weeklyMap = new Map();

  for (const row of users || []) {
    const createdMs = Date.parse(row.createdAt || row.created_at || '');
    if (!Number.isFinite(createdMs) || createdMs <= 0) continue;

    const uid = String(row.id);
    const wInfo = workoutMap.get(uid) || { cnt: 0, maxDate: null };
    const nInfo = nutriMap.get(uid) || { cnt: 0, maxDate: null };
    const pushCnt = pushMap.get(uid) || 0;

    const candidateTimes = [
      Date.parse(row.lastSeen || ''),
      Date.parse(row.last_activity_date ? `${row.last_activity_date}T23:59:59Z` : ''),
      Date.parse(wInfo.maxDate || ''),
      Date.parse(nInfo.maxDate ? `${String(nInfo.maxDate).slice(0, 10)}T23:59:59Z` : ''),
    ].filter((t) => Number.isFinite(t) && t > 0);

    const maxActiveMs = candidateTimes.length > 0 ? Math.max(...candidateTimes) : createdMs;
    const ageDays = Math.max(0, (nowMs - createdMs) / DAY_MS);
    const retainedDays = Math.max(0, (maxActiveMs - createdMs) / DAY_MS);

    const record = { ageDays, retainedDays };
    pushUserToBucket(overall, record);

    if (wInfo.cnt >= 1) pushUserToBucket(withFirstWorkout, record);
    else pushUserToBucket(withoutFirstWorkout, record);

    if (pushCnt >= 1) pushUserToBucket(withPush, record);
    else pushUserToBucket(withoutPush, record);

    if (nInfo.cnt >= 1) pushUserToBucket(withNutrition, record);
    else pushUserToBucket(withoutNutrition, record);

    if (row.google_id) pushUserToBucket(authGoogle, record);
    else pushUserToBucket(authEmail, record);

    const wk = toWeekMondayKey(createdMs);
    if (wk) {
      if (!weeklyMap.has(wk)) weeklyMap.set(wk, makeBucket());
      pushUserToBucket(weeklyMap.get(wk), record);
    }
  }

  const weeklyCohorts = [...weeklyMap.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 6)
    .map(([weekKey, b]) => ({
      weekKey,
      label: formatWeekLabel(weekKey),
      ...formatBucket(b),
    }));

  return {
    windowDays: 90,
    overall: formatBucket(overall),
    segments: [
      {
        id: 'first_workout',
        label: '1er entrenamiento',
        positive: { label: 'Con 1+ entreno', ...formatBucket(withFirstWorkout) },
        negative: { label: 'Sin entrenar', ...formatBucket(withoutFirstWorkout) },
      },
      {
        id: 'push',
        label: 'Notificaciones push',
        positive: { label: 'Push activo', ...formatBucket(withPush) },
        negative: { label: 'Sin push', ...formatBucket(withoutPush) },
      },
      {
        id: 'nutrition',
        label: 'Nutrición diaria',
        positive: { label: 'Usa nutrición', ...formatBucket(withNutrition) },
        negative: { label: 'Sin registros', ...formatBucket(withoutNutrition) },
      },
      {
        id: 'auth',
        label: 'Tipo de registro',
        positive: { label: 'Google', ...formatBucket(authGoogle) },
        negative: { label: 'Correo', ...formatBucket(authEmail) },
      },
    ],
    weeklyCohorts,
    fatigueCap: {
      dailyCap: DAILY_NON_TRANSACTIONAL_PUSH_CAP,
      sentCappedLast24h: Number(sentCappedLast24h) || 0,
      cappedLast24h: Number(cappedLast24h) || 0,
    },
  };
};
