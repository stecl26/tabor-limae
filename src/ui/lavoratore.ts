// Web Worker: stesso codice del nucleo, fuori dal thread della pagina.
// Ha l'anagrafe e il riferimento del portale; le regole le riceve dalla pagina con ogni richiesta.
import { conAnagrafeScelte } from '../core/decisioni';
import { anagrafeIncorporata, riferimentoIncorporato } from './dati-compressi';
import { elaboraNucleo } from './elabora-nucleo';
import { ErroreUtente, type RichiestaLavoratore, type RispostaLavoratore } from './tipi-ui';

const invia = (m: RispostaLavoratore, trasferibili: Transferable[] = []) =>
  (self as unknown as Worker).postMessage(m, trasferibili);

self.onmessage = async (ev: MessageEvent<RichiestaLavoratore>) => {
  const r = ev.data;
  if (r.tipo === 'allinea') {
    try {
      invia({ tipo: 'allineate', ...conAnagrafeScelte(r.scelte, await anagrafeIncorporata()) });
    } catch (e) {
      invia({ tipo: 'errore', messaggio: e instanceof ErroreUtente ? e.message : 'Non riesco a rileggere le decisioni della bozza. Riprova.' });
    }
    return;
  }
  const { dati, nomeFile, modalita, sorgenti, extra } = r;
  try {
    const esito = await elaboraNucleo(dati, nomeFile, modalita, sorgenti, (fatto, totale) =>
      invia({ tipo: 'avanzamento', fatto, totale }), extra, await riferimentoIncorporato(), await anagrafeIncorporata(),
    );
    invia({ tipo: 'fine', esito }, [esito.xlsx, esito.xlsxPulito, esito.xlsxEvidenziato]);
  } catch (e) {
    const messaggio =
      e instanceof ErroreUtente || (e instanceof Error && /regole|decisioni/i.test(e.message))
        ? (e as Error).message
        : 'Qualcosa è andato storto durante l’analisi del file.';
    invia({ tipo: 'errore', messaggio });
  }
};
