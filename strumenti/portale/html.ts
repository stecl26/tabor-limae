// Dal HTML che il portale usa per regesto e note a testo semplice. Nessun trim dei bordi.

const NOMI: Record<string, string> = {
  quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ',
  agrave: 'à', aacute: 'á', acirc: 'â', atilde: 'ã', auml: 'ä', aring: 'å', egrave: 'è', eacute: 'é', ecirc: 'ê', euml: 'ë',
  igrave: 'ì', iacute: 'í', icirc: 'î', iuml: 'ï', ograve: 'ò', oacute: 'ó', ocirc: 'ô', otilde: 'õ', ouml: 'ö', ugrave: 'ù',
  uacute: 'ú', ucirc: 'û', uuml: 'ü', ccedil: 'ç', ntilde: 'ñ', yacute: 'ý', szlig: 'ß', aelig: 'æ', oslash: 'ø',
  Agrave: 'À', Aacute: 'Á', Acirc: 'Â', Atilde: 'Ã', Auml: 'Ä', Aring: 'Å', Egrave: 'È', Eacute: 'É', Ecirc: 'Ê', Euml: 'Ë',
  Igrave: 'Ì', Iacute: 'Í', Icirc: 'Î', Iuml: 'Ï', Ograve: 'Ò', Oacute: 'Ó', Ocirc: 'Ô', Otilde: 'Õ', Ouml: 'Ö', Ugrave: 'Ù',
  Uacute: 'Ú', Ucirc: 'Û', Uuml: 'Ü', Ccedil: 'Ç', Ntilde: 'Ñ', AElig: 'Æ', Oslash: 'Ø',
  laquo: '«', raquo: '»', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', deg: '°', sect: '§',
};

function decodifica(s: string): string {
  const unico = s.replace(/&(?:#(\d+)|#x([0-9a-fA-F]+)|([A-Za-z]+));/g, (tutto, dec: string, hex: string, nome: string) => {
    if (dec) return String.fromCodePoint(Number(dec));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return nome !== 'amp' && NOMI[nome] !== undefined ? (NOMI[nome] as string) : tutto;
  });
  // `&amp;` per ultimo: «&amp;lt;» deve restare «&lt;», non diventare «<».
  return unico.replace(/&amp;/g, '&');
}

export function htmlInTesto(s: string): string {
  return decodifica(
    s
      .replace(/<\/p>\s*<p[^>]*>/gi, '\n\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/?p[^>]*>/gi, '')
      .replace(/<[^>]+>/g, ''),
  );
}
