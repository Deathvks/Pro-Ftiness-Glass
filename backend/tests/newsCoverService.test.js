import test from 'node:test';
import assert from 'node:assert/strict';
import {
  coverIdentity,
  editorialCoverPath,
  planNewsCoverRepairs,
  selectNewsCover,
} from '../services/newsCoverService.js';

test('coverIdentity normalizes Unsplash, Cloudinary versions and local news-covers consistently', () => {
  assert.equal(
    coverIdentity('https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80'),
    'unsplash:photo-1517838277536-f5f99be501cd'
  );
  assert.equal(
    coverIdentity('https://res.cloudinary.com/bwsuzhku/image/upload/v1700000/pro-fitness/news-covers/src-abcdef12345678.jpg'),
    coverIdentity('https://res.cloudinary.com/bwsuzhku/image/upload/v9999999/pro-fitness/news-covers/src-abcdef12345678.jpg')
  );
  assert.equal(
    coverIdentity('https://res.cloudinary.com/bwsuzhku/image/upload/v1700000/pro-fitness/news-covers/src-abcdef12345678.jpg'),
    coverIdentity('https://profitnessglass.es/images/news-covers/src-abcdef12345678.jpg')
  );
});

test('selectNewsCover nunca reutiliza una imagen ya asignada y planNewsCoverRepairs repara duplicados', async () => {
  // Simular artículos donde dos comparten la misma foto y probar reparación con catálogo saturado
  const fakeArticles = [
    {
      id: 1,
      title: 'Glicógeno muscular',
      slug: 'glicogeno-muscular',
      category: 'Nutrición',
      tags: 'nutrición, glucógeno',
      image_url: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=1200&q=80',
    },
    {
      id: 2,
      title: 'Alcohol e hipertrofia',
      slug: 'alcohol-y-hipertrofia',
      category: 'Nutrición',
      tags: 'alcohol, músculo',
      image_url: 'https://images.unsplash.com/photo-1482049016688-2d3e1b311543?auto=format&fit=crop&w=1200&q=80',
    },
  ];

  const repairs = await planNewsCoverRepairs(fakeArticles, async () => 'ok');
  assert.equal(repairs.length, 1);
  assert.equal(repairs[0].article.id, 2);
  assert.notEqual(coverIdentity(repairs[0].newImage), coverIdentity(fakeArticles[0].image_url));

  // Incluso si falla toda red externa, nunca repite una ya usada
  const fallbackCover = await selectNewsCover({
    category: 'Nutrición',
    slug: 'articulo-unico-sin-repetir',
    used: new Set([coverIdentity(fakeArticles[0].image_url), coverIdentity(repairs[0].newImage)]),
    inspect: async () => 'broken',
  });
  assert.notEqual(coverIdentity(fallbackCover), coverIdentity(fakeArticles[0].image_url));
  assert.ok(fallbackCover && (fallbackCover === editorialCoverPath('articulo-unico-sin-repetir') || !fallbackCover.includes('photo-1482049016688-2d3e1b311543')));
});
