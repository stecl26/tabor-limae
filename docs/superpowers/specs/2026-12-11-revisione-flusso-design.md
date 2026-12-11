# Revisione: come si va avanti, a colpo d'occhio

Data: 11 dicembre 2026. Stato: da approvare. Ramo: `revisione/2026-12-11-continua` (da `main`, `36efb4a`). Corregge e completa [la revisione a pagine](2026-12-10-revisione-a-pagine-design.md).

## Perché

Stefano segnala da giorni lo stesso difetto: quando chiude un lavoro di correzione, per tipo o per busta, non capisce come e dove proseguire. Non c'è un punto della situazione e la navigazione è frastagliata. Vuole che sia chiaro, intuitivo, semplice, tutto a colpo d'occhio.

Riprodotto l'11/12 nella pagina vera (WebKit, file ASDNa buste 1-32, 20 casi):

- decisa l'ultima scheda di un tipo non succede niente: il caso resta in lista, nessun segno di fine;
- «Avanti» dal tipo propone «Per busta», che mostra gli stessi casi, come se fosse un lavoro nuovo;
- per tornare all'elenco bisogna trovare un link piccolo, «Torna all'elenco»;
- i tipi finiti restano mescolati agli altri, senza segno;
- sopra il primo caso ci sono più di dieci comandi, anche per un tipo con un solo caso;
- la parte alta della pagina (file, «Analizza», banner) resta in vista mentre si lavora e la Revisione parte a circa 400 px.

## Obiettivi

- Chiusa un'unità di lavoro (tipo o busta), la pagina lo dice e indica il passo dopo, senza cercarlo.
- In ogni momento una pagina sola mostra che cosa è fatto, che cosa resta e dove si è.
- Un solo lavoro, visto in due modi: nessun passo del menu sembra una ripetizione.
- Ogni pagina mostra solo i comandi utili in quel momento.
- Si va avanti senza che la pagina si muova da sola.

## Non obiettivi

- Non cambiano `StatoRevisione`, la chiave dei casi, la bozza, il segnalibro, l'xlsx in uscita, le regole, la Previsione, la pagina del luogo di conservazione, lo Scarico.
- Restano le decisioni D1 e D2 del 10/12: omonimia, conferma nei tipi di identità, scelta per fascicolo a un clic.
- Nessun server, nessuna dipendenza nuova.

## Anti-obiettivi

- La pagina che salta da sola altrove.
- Più di un pulsante primario in una pagina.
- Un modo di lavorare nascosto o reso secondario: «Per tipo» e «Per busta» restano alla pari.
- Una funzione tolta senza dirlo.

## Le cinque decisioni di Stefano (11/12)

Ognuna ha una colonna «prima» (fino al 10/12), «prova» (primo tentativo dell'11/12, non salvato) e «scelta».

### 1. Dopo aver chiuso un tipo o una busta

| Prima | Prova | Scelta |
|---|---|---|
| Niente. «Avanti» proponeva l'altro modo. | Barra in basso «✓ Tipo completato» e pulsante rosso «Continua: prossimo». | **Schermata di fine tipo/busta** |

Appena l'ultimo caso di un tipo (o di una busta) viene deciso, la pagina diventa un riepilogo: «Tipo completato» con quanti casi ha deciso; quanto resta in tutto (tipi o buste, casi, barra «n di N»); pulsante primario «Prossimo tipo: …» (o «Prossima busta: …», con i casi da decidere); secondari «Punto della situazione» e «Annulla l'ultima decisione»; link «Rivedi i casi di questo tipo». Se non resta niente: «Tutti i casi sono decisi» e il primario va alla Previsione.

### 2. Dove si vede la situazione

| Prima | Prova | Scelta |
|---|---|---|
| Panoramica fissa all'inizio; a sinistra solo il contatore. | Barra di avanzamento a sinistra e mappa delle unità dentro il tipo o la busta. | **La Panoramica diventa viva: «Situazione»** |

La pagina «Situazione» sostituisce la Panoramica, è la prima voce del menu e si aggiorna a ogni decisione. Contiene i quattro numeri attuali, la barra sicure/probabili/dubbie, il selettore del foglio e «Ultimo fascicolo / Riprendi da», più due elenchi affiancati: i tipi e le buste, ciascuno con ✓ (fatto) o il numero dei casi che restano; un clic apre quell'unità. Un solo «Continua» primario. A sinistra resta solo il contatore con la barra di avanzamento. Sparisce la mappa dentro la pagina del tipo.

### 3. Due modi, un solo lavoro

| Prima | Prova | Scelta |
|---|---|---|
| Due passi «Per tipo» e «Per busta», entrambi «18 da decidere». | Due passi; «Avanti» non propone più l'altro. | **Un solo passo «Decidi» con interruttore «Per tipo \| Per busta»** |

Il menu ha cinque passi: Situazione, Luogo di conservazione (solo se il foglio ha quel caso), Decidi, Previsione, Scarico. In «Decidi» l'interruttore cambia la vista sugli stessi casi; il numero «da decidere» è uno solo. Il modo usato per ultimo si ricorda come oggi.

### 4. I comandi nella pagina dei casi

| Prima | Prova | Scelta |
|---|---|---|
| Più di dieci comandi sopra il primo caso. | Invariata. | **Solo ciò che serve ora** |

In cima restano «Accetta tutti i N», «Mantieni tutti i N» e «Mostra: da decidere \| tutti». I comandi sui selezionati compaiono solo quando almeno un caso è spuntato. «Prossimo da decidere» e «Torna all'elenco» spariscono dalla pagina (restano il tasto N, la barra in basso e il menu). Le scorciatoie stanno in una riga chiusa «Tastiera». La conferma per i tipi di identità resta.

### 5. La parte alta della pagina

| Prima | Prova | Scelta |
|---|---|---|
| File, «Solo controllo», «Analizza» e banner restano in vista. | Invariata. | **Striscia compatta dopo l'analisi** |

Finita l'analisi, la parte alta si riduce a una riga: nome del file · correzioni applicate · «Cambia file» / «Analizza di nuovo». La Revisione parte subito sotto. Le opzioni complete (compreso «Solo controllo») si riaprono con un clic.

## Approcci considerati

Per ogni punto Stefano ha scelto tra tre alternative (le altre due, in sintesi):

1. Barra in basso con pulsante (A); salto automatico con annulla (C, scartato: la pagina non salta da sola).
2. Mappa sempre nel menu (A); striscia fissa in alto (C).
3. Due passi raggruppati (A); modo scelto una volta (C).
4. Stessi comandi in due righe (B); barra assente sotto i 4 casi (C).
5. Solo scorrimento al titolo (B); modalità a tutto schermo (C).

## Le mie scelte, da controllare

- **Quando compare la schermata di fine.** Solo quando un'azione dell'utente porta l'unità da «non completa» a «completa». Aprire un'unità già completa, o cambiare «Mostra: tutti», non la fa comparire. Compare una volta: dopo «Rivedi i casi» non ricompare finché l'unità non torna incompleta.
- **«Annulla l'ultima decisione».** Oggi «Annulla» esiste solo per le azioni di gruppo. Si estende a ogni decisione che completa un'unità: ripristina lo stato di prima di quell'azione.
- **La barra in basso nelle pagine dei casi** tiene lo stato («Questo tipo: n di m decisi») e un pulsante secondario «Continua: …» che salta al prossimo; il primario è nella schermata di fine. È la parte della prova che si conserva.
- **«Per busta» e luogo di conservazione:** invariati; il luogo ha il suo passo, prima di «Decidi».
- **Nome «Soggetto produttore · Soggetto produttore»:** quando campo e regola hanno lo stesso nome si dice una volta sola (già nella prova).
- **Telefono:** la riga «Passo n di N» mostra anche «n di N» casi decisi (già nella prova).
- **Le buste senza casi** restano dietro l'interruttore chiuso.

## Da lasciare a chi costruisce

Struttura dei file, testi esatti e traduzione inglese, aspetto della schermata di fine e della striscia, nomi delle funzioni. Dove cade la striscia (`main.ts`) e come si riapre. Tutto il testo con `t('…')`; `tests/i18n.test.ts` deve passare.

## Come si prova

- Test unitari: scelta del «prossimo» (già scritti in `tests/revisione-navigazione.test.ts`), passi del menu a cinque voci, quando compare la fine.
- Test dell'interfaccia: chiusura di un tipo e di una busta, schermata di fine, annulla, interruttore dei modi, comandi sui selezionati che compaiono e spariscono, Situazione che si aggiorna.
- Prova in WebKit senza finestra con ASDNa (`~/Desktop/InquisitioNET/Tab Completi/Napoli/ASDNa buste 1-32.xlsx`): percorso Situazione → Decidi → chiudo un tipo → fine → prossimo → … → Previsione → Scarico, a 1440 px e a 390 px, chiaro e scuro; contatore uguale ovunque.
- Non verificabili qui: telefono vero e VoiceOver.
- `npm test` e `npm run build` puliti prima di unire.

## Stato del lavoro già fatto (la prova)

Sul ramo, non salvato: logica «prossima unità» e «passo dopo il lavoro» con test; barra di avanzamento; stato nella barra in basso; ✓ negli elenchi; nome non doppio; traduzioni. Sono basi riusabili. La mappa delle unità nel menu laterale si toglie (decisione 2); gli elenchi «Per tipo» e «Per busta» diventano sezioni di «Decidi» e della «Situazione».
