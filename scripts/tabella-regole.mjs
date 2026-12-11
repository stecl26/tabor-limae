// Genera l'appendice «Le regole» del rapporto (docs/rapporto-progetto.md) da regole/campi.yaml.
//
//   node scripts/tabella-regole.mjs            # riscrive la tabella tra i segnaposto del rapporto
//   node scripts/tabella-regole.mjs --stampa   # la stampa soltanto
//
// Da dove viene ogni cosa:
// - i 28 campi, la loro colonna della Guida e le loro proprietà (iniziale, separatore, punto finale, vocabolario,
//   solo numeri, ordine, intatto) vengono da regole/campi.yaml, letto ogni volta;
// - le intestazioni ufficiali da src/io/xlsx.ts (INTESTAZIONI_UFFICIALI), nell'ordine di CAMPI;
// - quali regole nascono da ciascuna proprietà, e con quale livello, è scritto qui sotto (PER_PROPRIETA,
//   PER_CAMPO, PER_VOCABOLARIO): rispecchia src/core/motore.ts (elaboraCampo, controlloSpecifico) e
//   src/core/controlli/*.ts. Per non lasciarlo invecchiare in silenzio, lo script si ferma se una regola citata qui
//   non compare più come testo nel codice di src/core.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';
import { runnerImport } from 'vite';

const radice = resolve(import.meta.dirname, '..');
const RAPPORTO = join(radice, 'docs', 'rapporto-progetto.md');
const INIZIO = '<!-- appendice-regole:inizio (generata da scripts/tabella-regole.mjs: non modificare a mano) -->';
const FINE = '<!-- appendice-regole:fine -->';

const S = 'sicura';
const P = 'probabile';
const D = 'dubbia';

/** Che cosa fa ciascuna regola, in una riga. */
const DESCRIZIONE = {
  'testo.spazi': 'spazi doppi, a capo e spazi agli estremi tolti',
  'testo.iniziale': 'iniziale maiuscola o minuscola come vuole la Guida',
  'testo.separatore': 'separatore tra le voci uniformato (con parentesi non chiuse: solo segnalato)',
  'testo.punto': 'punto finale aggiunto',
  'testo.numerico': 'valore non numerico in un campo di soli numeri',
  'testo.ordine': 'voci in ordine alfabetico',
  'testo.zero': 'regesto o nota che contiene solo uno zero',
  'testo.numerazione': 'numerazione riscritta nella forma della Guida, o segnalata',
  'vocabolario.forma': 'termine dell’elenco con maiuscole, accenti o segni sbagliati',
  'vocabolario.duplicato': 'voce ripetuta tolta',
  'vocabolario.separatore': 'separatori tra le voci (certi: corretti; «!» al posto di «|»: proposto)',
  'vocabolario.plurale': 'forma singolare o plurale dell’elenco proposta',
  'vocabolario.refuso': 'refuso vicino a un termine dell’elenco: termine proposto',
  'vocabolario.fuori-elenco': 'voce che non è nell’elenco',
  'vocabolario.soggetto': 'soggetto senza un prefisso ammesso («Inquisizione di…»): proposta o segnalazione',
  'vocabolario.luogo': 'istituto al posto della città: città proposta, o segnalazione',
  'data.gg-mm-aaaa': 'data gg-mm-aaaa riscritta aaaa-mm-gg',
  'data.mese-minuscolo': 'mese in minuscolo',
  'data.secolo-forma': 'secolo scritto «sec. XV»',
  'data.secolo-inverso': 'forma «XV sec.» proposta come «sec. XV»',
  'data.intervallo': 'intervallo in un solo campo: estremo proposto (estremi invertiti: solo segnalato)',
  'data.doppia': 'due date in un solo campo: estremo proposto (date non valide: solo segnalato)',
  'data.impossibile': 'data che non esiste nel calendario',
  'data.fuori-intervallo': 'anno non plausibile',
  'data.non-disponibile': 'data dichiarata non disponibile: segnalata, non cancellata',
  'data.senza-anno': 'data senza anno',
  'data.formato': 'forma di data non riconosciuta',
  'persona.virgola': 'spazio attorno alla virgola di «Cognome, Nome»',
  'persona.nome-luogo': '«Nome da Luogo» riscritto «Luogo, Nome da» (sicura solo nei casi certi)',
  'persona.particella': 'particella del cognome da posporre («Da Rubiera, Aronne»)',
  'persona.forma': 'voce che non ha la forma «Cognome, Nome»',
  'persona.parentesi': 'parentesi non chiuse',
  'persona.virgole': 'più di una virgola nella voce',
  'persona.varianti': 'forse la stessa persona scritta in modi diversi (mai unita)',
  'luogo.lista': 'forma citata ricondotta alla forma della lista dei luoghi',
  'luogo.santo': '«S.» sciolto in San/Santa/Santo (sicura solo se il risultato è nella lista)',
  'luogo.sconosciuto': 'luogo che non è nella lista',
  'luogo.parentesi': 'parentesi non chiuse',
  'luogo.molti': 'troppe voci in una cella: controllo saltato',
  'luogo.istituzione': 'istituzione (per esempio il Sant’Offizio) al posto di un luogo',
};

/** Regole che nascono da una proprietà del campo in campi.yaml. */
const PER_PROPRIETA = {
  iniziale: [['testo.iniziale', S]],
  separatore: [['testo.separatore', `${S}, ${D}`]],
  puntoFinale: [['testo.punto', S]],
  soloNumeri: [['testo.numerico', D]],
  ordine: [['testo.ordine', S]],
};

/** Regole proprie di alcuni campi (controlloSpecifico del motore e casi particolari dei controlli). */
const DATE = [
  ['data.gg-mm-aaaa', S], ['data.mese-minuscolo', S], ['data.secolo-forma', S],
  ['data.secolo-inverso', P], ['data.intervallo', `${P}, ${D}`], ['data.doppia', `${P}, ${D}`],
  ['data.impossibile', D], ['data.fuori-intervallo', D], ['data.non-disponibile', D], ['data.senza-anno', D], ['data.formato', D],
];
const LUOGHI = [['luogo.lista', S], ['luogo.santo', `${S}, ${P}`], ['luogo.sconosciuto', D], ['luogo.parentesi', D], ['luogo.molti', D], ['luogo.istituzione', D]];
const ELENCO = [['vocabolario.forma', S], ['vocabolario.plurale', P], ['vocabolario.refuso', P], ['vocabolario.fuori-elenco', D]];
const PER_CAMPO = {
  estremoRemoto: DATE,
  estremoRecente: DATE,
  persone: [
    ['persona.virgola', S], ['persona.nome-luogo', `${S}, ${P}, ${D}`], ['persona.particella', `${P}, ${D}`],
    ['persona.forma', D], ['persona.parentesi', D], ['persona.virgole', D], ['persona.varianti', D],
  ],
  luoghiCitati: LUOGHI,
  luogoProduzione: LUOGHI,
  luogoConservazione: [['vocabolario.luogo', `${P}, ${D}`]],
  regesto: [['testo.zero', D]],
  noteLibere: [['testo.zero', D]],
  numerazione: [['testo.numerazione', `${S}, ${P}, ${D}`]],
  tipologiaSupporto: [['vocabolario.forma', S], ['vocabolario.plurale', P], ['vocabolario.refuso', P]],
  tipoNumerazione: ELENCO,
  consistenzaUnita: ELENCO,
  epocaNumerazione: [['vocabolario.separatore', S], ['vocabolario.duplicato', S], ['vocabolario.forma', S], ['vocabolario.refuso', P], ['vocabolario.fuori-elenco', D]],
};

/** Regole che nascono dal vocabolario indicato in campi.yaml (per i campi che non hanno già regole proprie). */
const PER_VOCABOLARIO = {
  soggetti: [['vocabolario.forma', S], ['vocabolario.soggetto', `${P}, ${D}`]],
  tipologie: [['vocabolario.forma', S], ['vocabolario.separatore', `${S}, ${P}`], ['vocabolario.plurale', P], ['vocabolario.refuso', P], ['vocabolario.fuori-elenco', D]],
  default: [['vocabolario.forma', S], ['vocabolario.separatore', `${S}, ${P}`], ['vocabolario.refuso', P], ['vocabolario.fuori-elenco', D]],
};

function regoleDelCampo(campo, r) {
  if (r.intatto) return [['testo.spazi', S]];
  const out = [['testo.spazi', S]];
  for (const [prop, regole] of Object.entries(PER_PROPRIETA)) {
    if (prop === 'ordine' ? r.ordine === 'alfabetico' && campo !== 'luogoProduzione' : r[prop]) out.push(...regole);
  }
  if (PER_CAMPO[campo]) out.push(...PER_CAMPO[campo]);
  else if (r.vocabolario) out.push(...(PER_VOCABOLARIO[r.vocabolario] ?? PER_VOCABOLARIO.default));
  if (r.vocabolario && r.separatore && !out.some(([id]) => id === 'vocabolario.duplicato')) out.push(['vocabolario.duplicato', S]);
  const viste = new Set();
  return out.filter(([id]) => !viste.has(id) && viste.add(id));
}

async function testoDelCodice(cartella) {
  let t = '';
  for (const v of await readdir(cartella, { withFileTypes: true })) {
    const p = join(cartella, v.name);
    if (v.isDirectory()) t += await testoDelCodice(p);
    else if (v.name.endsWith('.ts')) t += await readFile(p, 'utf8');
  }
  return t;
}

const cella = (s) => String(s).replace(/\|/g, '\\|');

export async function generaTabella() {
  const campi = parse(await readFile(join(radice, 'regole', 'campi.yaml'), 'utf8'));
  const { module: tipi } = await runnerImport(join(radice, 'src', 'core', 'tipi.ts'));
  const { module: xlsx } = await runnerImport(join(radice, 'src', 'io', 'xlsx.ts'));
  const codice = await testoDelCodice(join(radice, 'src', 'core'));
  const usate = new Set();
  const righe = [];
  tipi.CAMPI.forEach((campo, i) => {
    const r = campi[campo];
    if (!r) throw new Error(`Il campo «${campo}» manca in regole/campi.yaml.`);
    const colonna = /Colonna ([A-Z]+)/.exec(r.descrizione ?? '')?.[1] ?? '';
    const regole = regoleDelCampo(campo, r);
    const per = (livello) => regole.filter(([, l]) => l.split(', ').includes(livello)).map(([id]) => `\`${id}\``).join(', ') || '—';
    for (const [id] of regole) usate.add(id);
    righe.push(`| ${colonna} | ${cella(xlsx.INTESTAZIONI_UFFICIALI[i].trim())} (\`${campo}\`) | ${per(S)} | ${per(P)} | ${per(D)} |`);
  });
  const mancanti = [...usate].filter((id) => !codice.includes(`'${id}'`));
  if (mancanti.length) throw new Error(`Regole citate qui ma assenti dal codice di src/core: ${mancanti.join(', ')}.`);
  const senzaDescrizione = [...usate].filter((id) => !DESCRIZIONE[id]);
  if (senzaDescrizione.length) throw new Error(`Regole senza descrizione: ${senzaDescrizione.join(', ')}.`);
  const L = [
    'Tabella generata da `regole/campi.yaml` con `node scripts/tabella-regole.mjs`. Una regola può stare in più colonne:',
    'il livello dipende dal caso (per esempio `persona.nome-luogo` è sicura solo quando il luogo è certo).',
    '',
    '| Colonna | Campo | Corregge da sé (sicura) | Propone (probabile) | Segnala (dubbia) |',
    '| --- | --- | --- | --- | --- |',
    ...righe,
    '',
    'Che cosa fa ciascuna regola:',
    '',
    '| Regola | Che cosa fa |',
    '| --- | --- |',
    ...[...usate].sort().map((id) => `| \`${id}\` | ${cella(DESCRIZIONE[id])} |`),
  ];
  return L.join('\n');
}

const tabella = await generaTabella();
if (process.argv.includes('--stampa')) {
  console.log(tabella);
} else {
  const testo = await readFile(RAPPORTO, 'utf8');
  const a = testo.indexOf(INIZIO);
  const b = testo.indexOf(FINE);
  if (a < 0 || b < a) {
    console.error(`Segnaposto non trovati in ${RAPPORTO}: servono le righe\n${INIZIO}\n${FINE}`);
    process.exit(1);
  }
  await writeFile(RAPPORTO, `${testo.slice(0, a + INIZIO.length)}\n\n${tabella}\n\n${testo.slice(b)}`);
  console.log(`Appendice aggiornata in ${RAPPORTO}.`);
}
