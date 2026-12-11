# Elenco correzioni per gli archivi già online: progetto

Stato: **bozza da approvare** (7/12/2026). Passo 4 della specifica `2026-12-07-riferimento-portale-design.md`. Nessun codice scritto.

## 1. Intento

Per un archivio già pubblicato sul portale non ha senso rimandare un file completo: i file che abbiamo non coincidono con ciò che è online (controprova del 7/12), e Stefano ritiene che Hyperborea correggerebbe dal gestionale e non con un nuovo import (da confermare, punto 5 dell'email). Serve quindi un **elenco di correzioni**, scheda per scheda, che Hyperborea possa applicare da sola.

## 2. L'idea: partire dal portale, non dal file

Il portale è l'unica fotografia certa di ciò che è online. Il Tab ricostruito dal portale (già fatto) si passa al motore in modalità «verifica»: ogni correzione che il motore farebbe è una correzione da proporre al portale. Non serve sapere quale versione del file sia stata importata, e non si propone mai di «tornare» a un file vecchio.

Prova del 7/12 (motore in «verifica» sul Tab ricostruito dei 81 archivi, 10.581 schede): correzioni sicure per 54 archivi su 81; le più frequenti sono `testo.spazi` (3.543), `testo.punto` (4.739), `testo.numerazione` (266), `testo.separatore` (231), `decisione` (121), `data.gg-mm-aaaa` (78). Modena da sola ne ha 5.598. Le segnalazioni non applicabili (luoghi sconosciuti, soggettario, persone) sono molte di più, ma sono proposte da valutare, non correzioni.

**Attenzione agli artefatti.** La ricostruzione cambia alcune celle (il portale restituisce il regesto in HTML, con paragrafi separati da una riga vuota; ordina le liste; non distingue «Persone citate» da «Personaggi indicizzati»). Una parte dei numeri sopra, in particolare `testo.spazi` e `testo.punto` su regesto, è quindi **un effetto della ricostruzione e non un difetto del portale**. Lo sapremo solo con una verifica a campione.

## 3. Cosa contiene l'elenco

Un file per archivio (xlsx, più un CSV con le stesse righe), con una riga per correzione:

| colonna | contenuto |
|---|---|
| archivio, segnatura | come nel portale |
| link | `https://inquisition.arianna4.cloud/patrimonio/<id>/x` |
| campo | nome della colonna del Tab e etichetta del campo nel portale |
| valore attuale | quello del portale, tra virgolette per far vedere gli spazi |
| valore proposto | quello che propone il motore |
| tipo | «correzione di campo» oppure «unione di entità» |
| regola e perché | id della regola e motivo in italiano |
| certezza | sicura / probabile |

**Unione di entità** (non una correzione di scheda): voci che nel portale sono due entità e andrebbero una (spazi ai bordi, doppio spazio, refuso a distanza 1). Una riga per coppia con le schede coinvolte (entità A con n schede → B con m schede) e il link ad almeno una scheda per lato. Questa sezione usa la riconciliazione del piano `2026-12-07-previsione-impatto.md`.

## 4. Cosa si propone e cosa no

- **Sì:** correzioni `sicura` su colonne la cui ricostruzione è fedele (titolo, segnatura, estremi, supporto, consistenza, numerazione, luoghi, soggettario).
- **Sì, a parte:** unioni di entità identiche a meno di spazi, maiuscole, accenti.
- **No:** correzioni che dipendono dall'ordine delle celle, il regesto e le note libere finché non si controlla l'effetto HTML, le colonne `non-verificata` di `regole/attendibilita.yaml` (soggetto produttore, luogo di conservazione).
- **Mai:** riscrivere forme storiche o proposte `dubbia` come se fossero correzioni; le segnalazioni vanno in un foglio «Da valutare», non in quello delle correzioni.

## 5. Approcci considerati

| | Descrizione | Costo |
|---|---|---|
| A | Confrontare il file del ricercatore con il portale e proporre le differenze | Mescola le correzioni vere con le modifiche successive; senza sapere quale file è stato importato produce un elenco falso |
| **B** | **Motore in «verifica» sul Tab ricostruito dal portale** | Dipende dalla fedeltà della ricostruzione: serve la verifica a campione e l'esclusione di alcune colonne |
| C | Aspettare che Hyperborea indichi cosa correggere | Nessun costo, nessun progresso |

Raccomandato: **B**, con un campione di 100 correzioni controllate a mano su tre archivi (Modena, Napoli, Torino) prima di consegnare qualcosa.

## 6. Cosa non sappiamo

- Se Hyperborea corregge dal gestionale (punto 5 dell'email) e in quale forma preferisce l'elenco: xlsx, CSV, un tracciato suo.
- Se il gestionale ha già operazioni di unione di entità (per «Camposanto » e «Camposanto» e per i due «Clero»).
- Se la correzione sul portale si ripercuote sull'indice di ricerca e sulle schede già condivise.

## 7. Prerequisiti e ordine di lavoro

1. Piano `previsione-impatto` (riconciliazione e attendibilità) eseguito.
2. Verifica a campione degli artefatti di ricostruzione su `regesto`, `titolo` e `testo.spazi`/`testo.punto`; corregge `ricostruzione.ts` se necessario (per esempio, riportare i paragrafi HTML a una riga a capo come nei file).
3. Risposta di Hyperborea al punto 5: forma dell'elenco.
4. Piano di realizzazione di questo progetto (script `npm run elenco-correzioni -- <archivio>` e foglio nell'app?).

## 8. Lasciato al costruttore

Formato dei file di uscita; se l'elenco si genera dall'app o da uno script; dove tenere la fotografia usata (data e versione nel nome del file).
