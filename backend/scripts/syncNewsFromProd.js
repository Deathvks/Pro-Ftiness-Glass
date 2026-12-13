/* backend/scripts/syncNewsFromProd.js */
import { syncNewsFromProduction } from '../services/newsSyncService.js';

async function main() {
  const force = process.argv.includes('--force');
  console.log(`[NewsSync] Synchronizing local DB from production (force=${force})...`);
  const result = await syncNewsFromProduction({ force });
  console.log('[NewsSync] Done:', JSON.stringify(result));
  process.exit(0);
}

main().catch((err) => {
  console.error('[NewsSync] Fatal error:', err);
  process.exit(1);
});
