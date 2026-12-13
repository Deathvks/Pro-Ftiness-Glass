/* backend/scripts/upgradeAllUnadaptedNewsSeo.js */
import { newsAutomationService } from '../services/newsAutomationService.js';

async function main() {
  const forceAll = process.argv.includes('--force-all');
  console.log(`[UpgradeAllSEO] Starting AI SEO upgrade (forceAll=${forceAll})...`);
  const result = await newsAutomationService.optimizeExistingArticlesWithAI({ forceAll });
  console.log('[UpgradeAllSEO] Result:', JSON.stringify(result));
  process.exit(result?.success ? 0 : 1);
}

main().catch((err) => {
  console.error('[UpgradeAllSEO] Fatal error:', err);
  process.exit(1);
});
