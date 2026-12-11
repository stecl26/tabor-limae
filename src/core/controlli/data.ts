import type { Campo, Esito, RisultatoControllo } from '../tipi';

type CampoData = Extract<Campo, 'estremoRemoto' | 'estremoRecente'>;

const ANNO_MIN = 1400;
const ANNO_MAX = 1900;

const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MESI_ALT = MESI.join('|');
/** Secoli ammessi: XV–XIX coprono 1400–1900. */
const SECOLI = 'XV|XVI|XVII|XVIII|XIX';

/* ---------- espressioni regolari, una per forma ---------- */

const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const RE_ANNO = /^\d{4}$/;
const RE_MESE_ANNO = new RegExp(`^(${MESI_ALT}) (\\d{4})$`);
const RE_MESE_ANNO_MAIUSC = new RegExp(`^(${MESI_ALT}) (\\d{4})$`, 'i');
const RE_SECOLO = new RegExp(`^sec\\. (${SECOLI})$`);
const RE_SECOLO_VARIANTE = new RegExp(`^(?:sec\\.?|secolo) (${SECOLI})$`, 'i');
const RE_SECOLO_PARTE = new RegExp(
  `^(?:(?:prima|seconda) metà del|(?:primo|secondo|terzo|ultimo) quarto del|fine|inizio) sec\\. (?:${SECOLI})$`,
);
const RE_SECOLO_INVERSO = new RegExp(`^(${SECOLI}) sec\\.$`, 'i');
const RE_GG_MM_AAAA = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/;
const RE_INTERVALLO_ANNI = /^(\d{4})-(\d{4})$/;
const RE_NON_DISPONIBILE = /^(?:n\.? ?d\.?|s\.? ?d\.?|senza data|data non disponibile)$/i;

/* ---------- calendario ---------- */

/** Anno bisestile nel calendario gregoriano; gli anni secolari non divisibili per 400 sono ambigui (giuliano) e restano a parte. */
function giorniDelMese(anno: number, mese: number): number | null {
  if (mese === 2) {
    if (anno % 100 === 0 && anno % 400 !== 0) return null; // 29 ambiguo: bisestile solo nel calendario giuliano
    return anno % 4 === 0 ? 29 : 28;
  }
  return [4, 6, 9, 11].includes(mese) ? 30 : 31;
}

type EsameData = { ok: true } | { ok: false; motivo: string };

function esaminaAnno(anno: number): EsameData {
  if (anno < ANNO_MIN || anno > ANNO_MAX) {
    return { ok: false, motivo: `anno ${anno} fuori dall'intervallo ${ANNO_MIN}–${ANNO_MAX}` };
  }
  return { ok: true };
}

function esaminaData(anno: number, mese: number, giorno: number): EsameData {
  const a = esaminaAnno(anno);
  if (!a.ok) return a;
  if (mese < 1 || mese > 12) return { ok: false, motivo: `mese ${mese} impossibile` };
  const max = giorniDelMese(anno, mese);
  if (giorno < 1 || giorno > 31) return { ok: false, motivo: `giorno ${giorno} impossibile` };
  if (max === null) {
    return giorno <= 28 ? { ok: true } : { ok: false, motivo: `29 febbraio ${anno} ambiguo (calendario giuliano o gregoriano)` };
  }
  if (giorno > max) return { ok: false, motivo: `il giorno ${giorno} non esiste nel mese ${mese} del ${anno}` };
  return { ok: true };
}

const due = (n: number | string): string => String(n).padStart(2, '0');

/* ---------- controllo ---------- */

export function controllaData(valore: string, campo: CampoData = 'estremoRemoto'): RisultatoControllo {
  const v = valore.trim();
  if (v === '') return { valore, esiti: [] };

  const esito = (regola: string, certezza: Esito['certezza'], dopo: string | null, messaggio: string): RisultatoControllo => ({
    valore: certezza === 'sicura' && dopo !== null ? dopo : valore,
    esiti: [{ campo, prima: valore, dopo, regola, certezza, messaggio }],
  });
  const dubbia = (regola: string, messaggio: string) => esito(regola, 'dubbia', null, messaggio);
  const ok: RisultatoControllo = { valore, esiti: [] };

  // aaaa-mm-gg
  let m = RE_ISO.exec(v);
  if (m) {
    const anno = Number(m[1]);
    const r = esaminaData(anno, Number(m[2]), Number(m[3]));
    if (r.ok) return ok;
    const excel = anno > ANNO_MAX ? ' (può essere una data convertita da Excel: verificare il valore originale)' : '';
    return dubbia('data.impossibile', `Data non valida: ${r.motivo}${excel}.`);
  }

  // aaaa
  if (RE_ANNO.test(v)) {
    const r = esaminaAnno(Number(v));
    return r.ok ? ok : dubbia('data.fuori-intervallo', `Anno non plausibile: ${r.motivo}.`);
  }

  // [mese] aaaa
  if (RE_MESE_ANNO.test(v)) {
    const r = esaminaAnno(Number((RE_MESE_ANNO.exec(v) as RegExpExecArray)[2]));
    return r.ok ? ok : dubbia('data.fuori-intervallo', `Anno non plausibile: ${r.motivo}.`);
  }
  m = RE_MESE_ANNO_MAIUSC.exec(v);
  if (m) {
    const r = esaminaAnno(Number(m[2]));
    if (!r.ok) return dubbia('data.fuori-intervallo', `Anno non plausibile: ${r.motivo}.`);
    const dopo = `${(m[1] as string).toLowerCase()} ${m[2]}`;
    return esito('data.mese-minuscolo', 'sicura', dopo, 'Il mese va scritto in minuscolo.');
  }

  // secoli
  if (RE_SECOLO.test(v) || RE_SECOLO_PARTE.test(v)) return ok;
  m = RE_SECOLO_VARIANTE.exec(v);
  if (m) {
    return esito('data.secolo-forma', 'sicura', `sec. ${(m[1] as string).toUpperCase()}`, 'Il secolo si scrive «sec. XV».');
  }
  m = RE_SECOLO_INVERSO.exec(v);
  if (m) {
    const dopo = `sec. ${(m[1] as string).toUpperCase()}`;
    return esito('data.secolo-inverso', 'probabile', dopo, `Forma «${v}» da scrivere «${dopo}».`);
  }

  // gg/mm/aaaa, gg-mm-aaaa
  m = RE_GG_MM_AAAA.exec(v);
  if (m) {
    const [g, me, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const r = esaminaData(a, me, g);
    if (!r.ok) return dubbia('data.impossibile', `Data non valida: ${r.motivo}.`);
    return esito('data.gg-mm-aaaa', 'sicura', `${a}-${due(me)}-${due(g)}`, 'Data riscritta nella forma aaaa-mm-gg.');
  }

  // 29 marzo 1644 → 1644-03-29
  m = new RegExp(`^(\\d{1,2}) (${MESI_ALT}) (\\d{4})$`, 'i').exec(v);
  if (m) {
    const mese = MESI.indexOf((m[2] as string).toLowerCase()) + 1;
    const r = esaminaData(Number(m[3]), mese, Number(m[1]));
    if (!r.ok) return dubbia('data.impossibile', `Data non valida: ${r.motivo}.`);
    return esito('data.forma-estesa', 'probabile', `${m[3]}-${due(mese)}-${due(m[1] as string)}`, 'Data riscritta nella forma aaaa-mm-gg.');
  }

  // 1644-03 → marzo 1644 (solo mese e anno)
  m = /^(\d{4})-(\d{2})$/.exec(v);
  if (m) {
    const mese = Number(m[2]);
    if (mese < 1 || mese > 12) return dubbia('data.impossibile', `Data non valida: mese ${mese} impossibile.`);
    const a = esaminaAnno(Number(m[1]));
    if (!a.ok) return dubbia('data.fuori-intervallo', `Anno non plausibile: ${a.motivo}.`);
    // «1610-11» può essere anche l'arco 1610-1611 con l'anno abbreviato: se il secondo numero supera le ultime due cifre dell'anno, non si sceglie
    if (mese > Number((m[1] as string).slice(2))) {
      return dubbia('data.mese-o-anno', `«${v}» può essere ${MESI[mese - 1]} ${m[1]} oppure l’arco ${m[1]}-${(m[1] as string).slice(0, 2)}${m[2]}: lo decide chi cura.`);
    }
    const dopo = `${MESI[mese - 1]} ${m[1]}`;
    return esito('data.mese-numerico', 'probabile', dopo, `Solo mese e anno: la Guida vuole «${dopo}».`);
  }

  // 1644-3-9 → 1644-03-09
  m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (m) {
    const r = esaminaData(Number(m[1]), Number(m[2]), Number(m[3]));
    if (!r.ok) return dubbia('data.impossibile', `Data non valida: ${r.motivo}.`);
    return esito('data.iso-incompleta', 'probabile', `${m[1]}-${due(m[2] as string)}-${due(m[3] as string)}`, 'Data riscritta nella forma aaaa-mm-gg.');
  }

  // intervallo di anni
  m = RE_INTERVALLO_ANNI.exec(v);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    const ra = esaminaAnno(a);
    const rb = esaminaAnno(b);
    if (!ra.ok) return dubbia('data.fuori-intervallo', `Anno non plausibile: ${ra.motivo}.`);
    if (!rb.ok) return dubbia('data.fuori-intervallo', `Anno non plausibile: ${rb.motivo}.`);
    if (a > b) return dubbia('data.intervallo', `Intervallo ${a}-${b} con gli estremi invertiti.`);
    return esito(
      'data.intervallo',
      'probabile',
      String(a),
      `Intervallo in un solo campo: estremoRemoto ${a}, estremoRecente ${b}.`,
    );
  }

  // due date separate da |
  if (v.includes('|')) {
    const parti = v.split('|').map((p) => p.trim());
    const valide = parti.length === 2 && parti.every((p) => {
      const iso = RE_ISO.exec(p);
      if (iso) return esaminaData(Number(iso[1]), Number(iso[2]), Number(iso[3])).ok;
      return RE_ANNO.test(p) && esaminaAnno(Number(p)).ok;
    });
    if (!valide) return dubbia('data.doppia', 'Più date in un solo campo, non tutte valide: controllare e distribuire in estremo remoto e recente.');
    const [x, y] = [...parti].sort() as [string, string];
    return esito('data.doppia', 'probabile', x, `Due date in un solo campo: estremoRemoto ${x}, estremoRecente ${y}.`);
  }

  if (RE_NON_DISPONIBILE.test(v)) return dubbia('data.non-disponibile', 'Data non disponibile: segnalata, non cancellata.');
  if (/^\d{1,2} [a-zà-ù]+$/i.test(v) && MESI.includes(v.split(' ')[1]!.toLowerCase())) {
    return dubbia('data.senza-anno', 'Giorno e mese senza anno.');
  }
  return dubbia('data.formato', 'Forma di data non riconosciuta.');
}

/* ---------- periodi e archi ---------- */

const NUMERO_SECOLO: Record<string, number> = { XV: 15, XVI: 16, XVII: 17, XVIII: 18, XIX: 19 };
const RE_SEC = `sec\\. (${SECOLI})`;
const RE_META = new RegExp(`^(prima|seconda) metà del ${RE_SEC}$`);
const RE_QUARTO = new RegExp(`^(primo|secondo|terzo|ultimo) quarto del ${RE_SEC}$`);
const RE_FINE = new RegExp(`^fine ${RE_SEC}$`);
const RE_INIZIO = new RegExp(`^inizio ${RE_SEC}$`);
const RE_SECOLO_SOLO = new RegExp(`^${RE_SEC}$`);

interface PeriodoData {
  da: number;
  a: number;
}

/** Gli anni coperti da una forma di data valida della Guida; `null` per ogni altra forma. */
export function periodoData(valore: string): PeriodoData | null {
  const v = valore.trim();
  let m = RE_ISO.exec(v);
  if (m) return esaminaData(Number(m[1]), Number(m[2]), Number(m[3])).ok ? { da: Number(m[1]), a: Number(m[1]) } : null;
  if (RE_ANNO.test(v)) return esaminaAnno(Number(v)).ok ? { da: Number(v), a: Number(v) } : null;
  m = RE_MESE_ANNO.exec(v);
  if (m) return esaminaAnno(Number(m[2])).ok ? { da: Number(m[2]), a: Number(m[2]) } : null;
  const inizio = (romano: string | undefined): number => ((NUMERO_SECOLO[romano ?? ''] ?? 0) - 1) * 100 + 1;
  if ((m = RE_SECOLO_SOLO.exec(v))) return { da: inizio(m[1]), a: inizio(m[1]) + 99 };
  if ((m = RE_META.exec(v))) return m[1] === 'prima' ? { da: inizio(m[2]), a: inizio(m[2]) + 49 } : { da: inizio(m[2]) + 50, a: inizio(m[2]) + 99 };
  if ((m = RE_QUARTO.exec(v))) {
    const k = ['primo', 'secondo', 'terzo', 'ultimo'].indexOf(m[1] as string);
    return { da: inizio(m[2]) + k * 25, a: inizio(m[2]) + k * 25 + 24 };
  }
  if ((m = RE_FINE.exec(v))) return { da: inizio(m[1]) + 90, a: inizio(m[1]) + 99 };
  if ((m = RE_INIZIO.exec(v))) return { da: inizio(m[1]), a: inizio(m[1]) + 9 };
  return null;
}

const RE_SECOLI_BREVE = new RegExp(`^sec\\. (${SECOLI})\\s*-\\s*(${SECOLI})$`, 'i');
const RE_SECOLI_BREVE_INV = new RegExp(`^(${SECOLI})\\s*-\\s*(${SECOLI}) sec\\.$`, 'i');

/** Le due parti di un valore che contiene chiaramente due estremi, e se l'ordine va controllato. */
function dueEstremi(v: string): { parti: [string, string]; ordinabile: boolean } | null {
  let m = RE_SECOLI_BREVE.exec(v) ?? RE_SECOLI_BREVE_INV.exec(v);
  if (m) return { parti: [`sec. ${(m[1] as string).toUpperCase()}`, `sec. ${(m[2] as string).toUpperCase()}`], ordinabile: false };
  if (v.includes('|')) {
    const p = v.split('|').map((x) => x.trim());
    return p.length === 2 ? { parti: [p[0] as string, p[1] as string], ordinabile: true } : null;
  }
  const lunghi = v.split(/\s+[-–—]\s+/);
  if (lunghi.length === 2) return { parti: [lunghi[0] as string, lunghi[1] as string], ordinabile: false };
  m = RE_INTERVALLO_ANNI.exec(v);
  return m ? { parti: [m[1] as string, m[2] as string], ordinabile: false } : null;
}

/**
 * Un valore con due estremi chiari in «Estremo remoto» e «Estremo recente» vuoto: gli estremi per le due celle.
 * Una data sola non produce mai un estremo recente; estremi invertiti, uguali o non validi → `null`.
 */
export function distribuisciArco(remoto: string, recente: string): { remoto: string; recente: string } | null {
  if (recente.trim() !== '') return null;
  const due = dueEstremi(remoto.trim());
  if (!due) return null;
  let [x, y] = due.parti;
  let px = periodoData(x);
  let py = periodoData(y);
  if (!px || !py) return null;
  // stesso anno: due date complete si ordinano per giorno; altre coppie dello stesso periodo non sono un arco
  const stessoPeriodo = px.da === py.da && px.a === py.a;
  const giorni = RE_ISO.test(x) && RE_ISO.test(y) && x !== y;
  if (due.ordinabile && (px.da > py.da || (stessoPeriodo && giorni && x > y))) [x, y, px, py] = [y, x, py, px];
  if (px.da > py.da || px.a > py.a) return null;
  if (stessoPeriodo && !(giorni && x < y)) return null;
  return { remoto: x, recente: y };
}
