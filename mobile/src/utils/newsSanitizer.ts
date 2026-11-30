/**
 * Sanitizes and normalizes editorial Markdown content before saving or previewing.
 */
export function sanitizeNewsContent(rawContent = ''): string {
  if (!rawContent || typeof rawContent !== 'string') return '';

  let content = rawContent;

  if (content.includes('\\n') || content.includes('\\r')) {
    content = content.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n').replace(/\\r/g, '\n');
  }

  content = content.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  content = content.replace(/^>\s*\n(?=>)/gm, '');

  content = content.replace(
    /^(?:>\s*)?\[?(?:DATO CIENT[IÍ]FICO|EVIDENCIA CIENT[IÍ]FICA|ESTUDIO CIENT[IÍ]FICO)\]?:?\s*([^\r\n]+)$/gim,
    (_, rest: string) => `> [!IMPORTANT]\n> **Dato Científico:** ${rest.trim()}`
  );
  content = content.replace(
    /^(?:>\s*)?\[?(?:CONSEJO PR[AÁ]CTICO|CONSEJO)\]?:?\s*([^\r\n]+)$/gim,
    (_, rest: string) => `> [!TIP]\n> **Consejo Práctico:** ${rest.trim()}`
  );
  content = content.replace(
    /^(?:>\s*)?\[?(?:ATENCI[OÓ]N|ADVERTENCIA)\]?:?\s*([^\r\n]+)$/gim,
    (_, rest: string) => `> [!WARNING]\n> **Atención:** ${rest.trim()}`
  );
  content = content.replace(
    /^(?:>\s*)?\[?(?:NOTA CLAVE|NOTA|APUNTE|DESMINTIENDO EL MITO)\]?:?\s*([^\r\n]+)$/gim,
    (_, rest: string) => `> [!NOTE]\n> **Nota:** ${rest.trim()}`
  );

  content = content.replace(/^(?:>\s*)?\[?(?:EVIDENCIA CIENT[IÍ]FICA|ESTUDIO CIENT[IÍ]FICO|DATO CIENT[IÍ]FICO)\]?:?\s*$/gim, '> [!IMPORTANT]');
  content = content.replace(/^(?:>\s*)?\[?(?:CONSEJO PR[AÁ]CTICO|CONSEJO)\]?:?\s*$/gim, '> [!TIP]');
  content = content.replace(/^(?:>\s*)?\[?(?:ATENCI[OÓ]N|ADVERTENCIA)\]?:?\s*$/gim, '> [!WARNING]');
  content = content.replace(/^(?:>\s*)?\[?(?:NOTA CLAVE|NOTA|APUNTE|DESMINTIENDO EL MITO)\]?:?\s*$/gim, '> [!NOTE]');

  content = content.replace(
    /^(?:>\s*)?\[!(IMPORTANT|TIP|WARNING|NOTE|CAUTION)\][^\S\r\n]+([^\r\n]+)$/gim,
    (_, type: string, rest: string) => `> [!${type.toUpperCase()}]\n> ${rest.trim()}`
  );

  content = content.replace(/^>\s*>+\s*/gm, '> ');

  content = content.replace(/^>\s*#{1,4}\s*(.+)$/gm, (_, heading: string) => {
    const raw = heading.trim();
    const qSplit = raw.match(/^(.{4,65}\?)\s+([A-ZÁÉÍÓÚ].{20,})$/);
    if (qSplit) return `> **${qSplit[1].trim()}**\n> ${qSplit[2].trim()}`;
    const cSplit = raw.match(/^([A-ZÁÉÍÓÚ][^:.?]{4,45}:)\s+([A-ZÁÉÍÓÚ].{20,})$/);
    if (cSplit) return `> **${cSplit[1].trim()}**\n> ${cSplit[2].trim()}`;
    return `> **${raw}**`;
  });

  content = content.replace(
    /(?<!\[)Calculadora de 1RM y Porcentajes(?![^\[]*\])(?!\([^\)]*\))/g,
    '[Calculadora de 1RM y Porcentajes](/calculadora-1rm)'
  );
  content = content.replace(/(?<!\[)Calculadora de 1RM(?![^\[]*\])(?!\([^\)]*\))/g, '[Calculadora de 1RM](/calculadora-1rm)');
  content = content.replace(
    /(?<!\[)Calculadora de Calor[ií]as y Macros(?![^\[]*\])(?!\([^\)]*\))/g,
    '[Calculadora de Calorías y Macros](/calculadora-calorias-macros)'
  );
  content = content.replace(
    /(?<!\[)Gu[ií]a de Ejercicios y Rutinas de Gimnasio(?![^\[]*\])(?!\([^\)]*\))/g,
    '[Guía de Ejercicios y Rutinas de Gimnasio](/ejercicios)'
  );
  content = content.replace(
    /(?<!\[)Gu[ií]a de Ejercicios de Gimnasio(?![^\[]*\])(?!\([^\)]*\))/g,
    '[Guía de Ejercicios de Gimnasio](/ejercicios)'
  );

  const sanitizedLines: string[] = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (/^#{1,3}\s+/.test(trimmed)) {
      const level = trimmed.match(/^#+/)?.[0] || '##';
      const raw = trimmed.replace(/^#+\s*/, '').trim();

      const qSplit = raw.match(/^(.{4,65}\?)\s+([A-ZÁÉÍÓÚ].{25,})$/);
      if (qSplit) {
        sanitizedLines.push(`${level} ${qSplit[1].trim()}`, '', qSplit[2].trim());
        continue;
      }

      const cSplit = raw.match(/^([A-ZÁÉÍÓÚ][^:.?]{4,45}:)\s+([A-ZÁÉÍÓÚ].{30,})$/);
      if (cSplit) {
        sanitizedLines.push(`${level} ${cSplit[1].trim()}`, '', cSplit[2].trim());
        continue;
      }

      const tSplit = raw.match(/^([A-ZÁÉÍÓÚ][a-zà-ÿA-Z0-9\s]{4,45})\s+([A-ZÁÉÍÓÚ][a-zà-ÿ].{30,})$/);
      if (tSplit) {
        sanitizedLines.push(`${level} ${tSplit[1].trim()}`, '', tSplit[2].trim());
        continue;
      }
    }
    sanitizedLines.push(line);
  }

  return sanitizedLines.join('\n').replace(/\n{3,}/g, '\n\n');
}

export function countMarkdownWords(content = ''): number {
  const trimmed = content.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateReadingTime(words: number): number {
  return Math.max(1, Math.ceil(words / 200));
}
