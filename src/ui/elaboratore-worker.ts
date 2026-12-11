// Elaboratore di produzione: parla con il Web Worker.
import Lavoratore from './lavoratore.ts?worker&inline';
import { leggiFile } from './leggi-file';
import { conDecisioni } from './regole-incorporate';
import { ErroreUtente, EXTRA_VUOTO, type AllineaScelte, type Elaboratore, type RichiestaLavoratore, type RispostaLavoratore } from './tipi-ui';

export const elaboratoreWorker: Elaboratore = async (file, modalita, progresso, sorgenti, extra) => {
  const dati = await leggiFile(file);
  const w = new Lavoratore();
  return new Promise((ok, ko) => {
    const chiudi = () => w.terminate();
    w.onmessage = (ev: MessageEvent<RispostaLavoratore>) => {
      const m = ev.data;
      if (m.tipo === 'avanzamento') progresso?.(m.fatto, m.totale);
      else if (m.tipo === 'fine') { chiudi(); ok(m.esito); }
      else if (m.tipo === 'allineate') { chiudi(); ko(new ErroreUtente('La risposta dell’elaborazione non è arrivata in modo leggibile. Riprova con il file.')); }
      else { chiudi(); ko(new ErroreUtente(m.messaggio)); }
    };
    w.onmessageerror = () => { chiudi(); ko(new ErroreUtente('La risposta dell’elaborazione non è arrivata in modo leggibile. Riprova con il file.')); };
    w.onerror = () => { chiudi(); ko(new ErroreUtente('L’elaborazione si è interrotta in modo imprevisto. Riprova; se succede ancora, ricarica la pagina.')); };
    const richiesta: RichiestaLavoratore = { tipo: 'elabora', dati, nomeFile: file.name, modalita, sorgenti: sorgenti ?? conDecisioni(null), extra: extra ?? EXTRA_VUOTO };
    w.postMessage(richiesta, [dati]);
  });
};

export const allineaConWorker: AllineaScelte = (scelte) =>
  new Promise((ok, ko) => {
    const w = new Lavoratore();
    const chiudi = () => w.terminate();
    w.onmessage = (ev: MessageEvent<RispostaLavoratore>) => {
      const m = ev.data;
      chiudi();
      if (m.tipo === 'allineate') ok({ scelte: m.scelte, corrette: m.corrette });
      else ko(new ErroreUtente('Non riesco a rileggere le decisioni della bozza. Riprova.'));
    };
    w.onerror = () => { chiudi(); ko(new ErroreUtente('Non riesco a rileggere le decisioni della bozza. Riprova.')); };
    w.postMessage({ tipo: 'allinea', scelte } satisfies RichiestaLavoratore);
  });
