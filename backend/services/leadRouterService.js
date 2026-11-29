/* backend/services/leadRouterService.js */
import { Op } from 'sequelize';
import models from '../models/index.js';

const { User, LeadAssignmentLog, sequelize } = models;

// Serializa las asignaciones automáticas para evitar condiciones de carrera en turnos simultáneos.
let assignmentQueueTail = Promise.resolve();

const runSerialized = (fn) => {
  const next = assignmentQueueTail.then(fn, fn);
  assignmentQueueTail = next.catch(() => {});
  return next;
};

/**
 * Determina si una cuenta con rol trainer/admin participa en el reparto automático.
 * Por defecto: todos los 'trainer' activos (salvo desactivación manual) y los 'admin' solo si se activan explícitamente.
 */
export const isCoachEligibleForAutoLeads = (user) => {
  if (!user) return false;
  if (typeof user.accepts_auto_leads === 'boolean') {
    return user.accepts_auto_leads;
  }
  return user.role === 'trainer';
};

/**
 * Calcula por entrenador la carga activa procedente únicamente del reparto de la app
 * (consultas abiertas + alumnos convertidos cuyo origen fue auto_lead),
 * ignorando los clientes captados manualmente fuera de la app.
 */
export const buildAutoLeadQueueState = async ({ transaction } = {}) => {
  const staff = await User.findAll({
    where: { role: { [Op.in]: ['trainer', 'admin'] } },
    attributes: ['id', 'name', 'username', 'role', 'profile_image_url', 'accepts_auto_leads', 'last_auto_lead_at'],
    order: [['id', 'ASC']],
    transaction,
  });

  const trainersOnly = staff.filter((u) => u.role === 'trainer');
  const poolBase = trainersOnly.length > 0 ? staff.filter(isCoachEligibleForAutoLeads) : staff;
  // Si ningún entrenador tiene activo el reparto, caemos de forma segura al primer admin/staff disponible
  const eligible = poolBase.length > 0 ? poolBase : staff;

  const staffIds = staff.map((u) => u.id);
  const [openLeadRows, autoTraineeRows, manualTraineeRows] =
    staffIds.length > 0
      ? await Promise.all([
          User.findAll({
            where: {
              role: 'user',
              trainer_id: null,
              lead_trainer_id: { [Op.in]: staffIds },
            },
            attributes: ['lead_trainer_id', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
            group: ['lead_trainer_id'],
            raw: true,
            transaction,
          }),
          User.findAll({
            where: {
              role: 'trainee',
              trainer_id: { [Op.in]: staffIds },
              assignment_source: 'auto_lead',
            },
            attributes: ['trainer_id', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
            group: ['trainer_id'],
            raw: true,
            transaction,
          }),
          User.findAll({
            where: {
              role: 'trainee',
              trainer_id: { [Op.in]: staffIds },
              [Op.or]: [
                { assignment_source: null },
                { assignment_source: { [Op.ne]: 'auto_lead' } },
              ],
            },
            attributes: ['trainer_id', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
            group: ['trainer_id'],
            raw: true,
            transaction,
          }),
        ])
      : [[], [], []];

  const openLeadMap = {};
  openLeadRows.forEach((r) => {
    openLeadMap[String(r.lead_trainer_id)] = Number(r.cnt) || 0;
  });

  const autoTraineeMap = {};
  autoTraineeRows.forEach((r) => {
    autoTraineeMap[String(r.trainer_id)] = Number(r.cnt) || 0;
  });

  const manualTraineeMap = {};
  manualTraineeRows.forEach((r) => {
    manualTraineeMap[String(r.trainer_id)] = Number(r.cnt) || 0;
  });

  const eligibleIdSet = new Set(eligible.map((e) => String(e.id)));

  const queue = staff.map((u) => {
    const idStr = String(u.id);
    const openLeadsCount = openLeadMap[idStr] || 0;
    const autoTraineesCount = autoTraineeMap[idStr] || 0;
    const manualClientsCount = manualTraineeMap[idStr] || 0;
    const activeAutoCount = openLeadsCount + autoTraineesCount;
    const lastTs = u.last_auto_lead_at ? new Date(u.last_auto_lead_at).getTime() : 0;

    return {
      id: u.id,
      name: u.name || u.username,
      username: u.username,
      role: u.role,
      profile_image_url: u.profile_image_url,
      acceptsAutoLeads: isCoachEligibleForAutoLeads(u),
      isEligibleNow: eligibleIdSet.has(idStr),
      openLeadsCount,
      autoTraineesCount,
      manualClientsCount,
      activeAutoCount,
      lastAutoLeadAt: u.last_auto_lead_at || null,
      _lastTs: Number.isFinite(lastTs) ? lastTs : 0,
    };
  });

  const eligibleQueue = queue
    .filter((item) => item.isEligibleNow)
    .sort((a, b) => {
      if (a.activeAutoCount !== b.activeAutoCount) {
        return a.activeAutoCount - b.activeAutoCount;
      }
      if (a._lastTs !== b._lastTs) {
        return a._lastTs - b._lastTs;
      }
      return a.id - b.id;
    });

  const nextTrainerId = eligibleQueue[0]?.id ?? null;

  return {
    queue: queue.map(({ _lastTs, ...rest }) => ({
      ...rest,
      isNextInQueue: nextTrainerId !== null && rest.id === nextTrainerId,
    })),
    nextTrainer: eligibleQueue[0] || null,
    eligibleSorted: eligibleQueue,
  };
};

/**
 * Asigna automáticamente un entrenador usando Least-Loaded Round-Robin:
 * 1) Quien menos asignaciones activas del reparto automático tenga (los nuevos empiezan en 0 y se nivelan)
 * 2) En empate, quien lleve más tiempo sin recibir un turno (rotación 1, 1, 1, 1)
 */
export const assignAutoLeadToUser = (userId) =>
  runSerialized(async () => {
    const client = await User.findByPk(userId);
    if (!client) return null;

    if (client.trainer_id) {
      const existing = await User.findByPk(client.trainer_id, {
        attributes: ['id', 'username', 'name', 'profile_image_url', 'lastSeen', 'role'],
      });
      if (existing) return { trainer: existing, newlyAssigned: false };
    }

    if (client.lead_trainer_id) {
      const existingLead = await User.findByPk(client.lead_trainer_id, {
        attributes: ['id', 'username', 'name', 'profile_image_url', 'lastSeen', 'role'],
      });
      if (existingLead) return { trainer: existingLead, newlyAssigned: false };
    }

    const { eligibleSorted } = await buildAutoLeadQueueState();
    const chosenEntry = eligibleSorted[0];
    if (!chosenEntry) return null;

    const chosenTrainer = await User.findByPk(chosenEntry.id, {
      attributes: ['id', 'username', 'name', 'profile_image_url', 'lastSeen', 'role', 'last_auto_lead_at'],
    });
    if (!chosenTrainer) return null;

    const now = new Date();
    const snapshot = eligibleSorted.map((c) => ({
      trainerId: c.id,
      name: c.name,
      username: c.username,
      activeAutoCount: c.activeAutoCount,
      openLeadsCount: c.openLeadsCount,
      autoTraineesCount: c.autoTraineesCount,
      manualClientsCount: c.manualClientsCount,
    }));

    const maxOther = eligibleSorted.reduce((max, item) => Math.max(max, item.activeAutoCount), 0);
    const minCount = chosenEntry.activeAutoCount;
    const modeNote =
      minCount < maxOther
        ? `Nivelando entrenador con menor carga app (${minCount} vs máx ${maxOther})`
        : `Turno rotativo equitativo (${minCount} activos)`;

    await sequelize.transaction(async (transaction) => {
      client.lead_trainer_id = chosenTrainer.id;
      if (!client.assignment_source) {
        client.assignment_source = 'auto_lead';
      }
      await client.save({ transaction });

      chosenTrainer.last_auto_lead_at = now;
      await chosenTrainer.save({ transaction });

      await LeadAssignmentLog.create(
        {
          client_id: client.id,
          trainer_id: chosenTrainer.id,
          previous_trainer_id: null,
          assigned_by_id: null,
          event_type: 'auto_assigned',
          reason: `${modeNote} · ${eligibleSorted.length} en reparto`,
          counts_snapshot: snapshot,
          created_at: now,
        },
        { transaction }
      );
    });

    return { trainer: chosenTrainer, newlyAssigned: true };
  });

export const recordLeadAssignmentEvent = async ({
  clientId,
  trainerId = null,
  previousTrainerId = null,
  assignedById = null,
  eventType = 'admin_reassigned',
  reason = null,
  countsSnapshot = null,
  transaction = undefined,
}) => {
  try {
    await LeadAssignmentLog.create(
      {
        client_id: clientId,
        trainer_id: trainerId,
        previous_trainer_id: previousTrainerId,
        assigned_by_id: assignedById,
        event_type: eventType,
        reason,
        counts_snapshot: countsSnapshot,
        created_at: new Date(),
      },
      { transaction }
    );
  } catch (err) {
    console.error('[LeadRouter] Error guardando log de reparto:', err.message);
  }
};
