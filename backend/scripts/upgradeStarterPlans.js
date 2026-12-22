/* backend/scripts/upgradeStarterPlans.js */
import models from '../models/index.js';
import { upgradeLegacyStarterRoutinesForUser } from '../services/starterPlanService.js';

const { Routine } = models;
const isApply = process.argv.includes('--apply');

const run = async () => {
  const rows = await Routine.findAll({
    where: { folder: 'Plan Inicial', is_trainer_template: false },
    attributes: ['user_id'],
    group: ['user_id'],
    raw: true,
  });

  console.log(`[StarterPlanV2] Usuarios con carpeta "Plan Inicial": ${rows.length} (modo: ${isApply ? 'APPLY' : 'DRY-RUN'})`);
  let upgraded = 0;
  let skipped = 0;

  for (const row of rows) {
    const res = await upgradeLegacyStarterRoutinesForUser(row.user_id, { dryRun: !isApply });
    if (res.upgraded) {
      upgraded++;
      console.log(`  [UPGRADE] user=${row.user_id} (@${res.username}) goal=${res.goal} count=${res.routineCount}`);
    } else {
      skipped++;
      console.log(`  [SKIP]    user=${row.user_id} reason=${res.reason}`);
    }
  }

  console.log(`[StarterPlanV2] Resumen -> actualizables/actualizados: ${upgraded}, omitidos: ${skipped}`);
  process.exit(0);
};

run().catch((err) => {
  console.error('[StarterPlanV2] Error:', err);
  process.exit(1);
});
