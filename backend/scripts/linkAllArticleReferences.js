/* backend/scripts/linkAllArticleReferences.js */
import models from '../models/index.js';
import { linkReferencesInMarkdown } from '../services/referenceLinkerService.js';

const { News } = models;

async function main() {
  const articles = await News.findAll({
    order: [['id', 'ASC']],
  });

  let updatedCount = 0;
  for (const art of articles) {
    const linked = await linkReferencesInMarkdown(art.content || '');
    if (linked !== art.content) {
      await art.update({ content: linked });
      updatedCount++;
      console.log(`[RefLinker] [${art.id}/${articles.length}] Enlazadas referencias en "${art.title}"`);
    }
  }

  console.log(`[RefLinker] Completado: ${updatedCount}/${articles.length} artículo(s) actualizados con enlaces verificados.`);
  process.exit(0);
}

main().catch((err) => {
  console.error('[RefLinker] Error:', err);
  process.exit(1);
});
