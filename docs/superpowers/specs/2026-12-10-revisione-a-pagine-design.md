# Revisione a pagine: progetto

Data: 10 dicembre 2026. Stato: da approvare. Ramo di lavoro: `revisione/2026-12-10-a-pagine` (da `main`, `0bf73b0`).

## Perché

La schermata Revisione è una sola pagina lunga. Con il file ASDNa di Napoli (32 buste, 20 casi da decidere) misura 7.502 px, 96 pulsanti e 42 campi; con un tipo aperto 3.754 px. Il flusso non è chiaro: riepilogo, mappa delle buste, mappa dei tipi, elenco, barra di scarico stanno tutti insieme.

Stefano vuole che la Revisione si comporti come un sito di più pagine autonome, ciascuna con poche azioni, e che si possa lavorare **per busta/fascicolo** oppure **per tipo di errore**: i due modi sono opzionali, alla pari, a scelta di chi lavora. Se l'usabilità resta quella dell'app in R, la funzione buona non serve.

Le fisarmoniche del ramo precedente (già in `main`) hanno ridotto il problema, non lo hanno risolto: restano una pagina sola.

## Obiettivi

- Ogni pagina ha un solo scopo e un solo pulsante primario; nessuna pagina è più alta di circa due schermate (1440×900) con i dati ASDNa.
- «Per tipo» e «Per busta» sono due ingressi uguali e saltabili. Chi li usa entrambi non vede decisioni duplicate o contraddittorie.
- Un solo contatore «n di N casi decisi», calcolato sugli stessi casi ovunque compaia.
- Si va avanti e indietro tra le pagine anche con i pulsanti del browser.
- Nessuna funzione della Revisione attuale si perde (vedi «Che cosa resta»).

## Non obiettivi

- Non cambia il modello delle decisioni (`revisione-stato.ts`: `StatoRevisione`, scelte, chiavi dei casi), né il formato della bozza e del segnalibro, né l'xlsx in uscita.
- Non cambiano le regole (`regole/*.yaml`), la Previsione d'impatto in sé, il logo, la schedatura.
- Nessun server e nessun secondo file: resta un'unica pagina statica; le «pagine» sono viste dentro la sezione Revisione.

## Anti-obiettivi (sarebbe un fallimento anche se funziona)

- Pagine che ripropongono lo stesso elenco di decisioni con stati da tenere allineati a mano.
- Più di un pulsante primario in una pagina; «Avanti» in rosso dove manca una decisione.
- Una funzione tolta senza dirlo (testo scritto a mano, scelta per fascicolo, segnalibro, Annulla, tastiera).
- Colori scelti a mano per il tema notturno: si usano le variabili del tema già in uso.

## Le pagine

Menu laterale sempre visibile (su telefono: una riga «Passo 3 di 6» che apre l'elenco), con stato per ciascun passo, e in basso il contatore unico. Barra in basso fissa con «Indietro» e «Avanti: <destinazione>».

1. **Panoramica**: i quattro numeri attuali (casi da decidere, fascicoli con almeno un caso, correzioni sicure già nel file, fascicoli del foglio), il contatore, il selettore del foglio se ce n'è più d'uno, e **«Scegli come lavorare»** con due schede identiche, «Per tipo di errore» e «Per busta e fascicolo». Il modo usato per ultimo è evidenziato, non scelto d'ufficio. La legenda «sicura / probabile / dubbia» sta qui, chiusa.
2. **Luogo di conservazione**: la decisione per archivio (oggi in testa alla pagina). Il passo esiste solo se il foglio ha quel caso.
3. **Per tipo**: l'elenco dei tipi con famiglia, certezza (probabile/dubbia), quanti da decidere e «Apri». Sotto-pagina **Casi del tipo**: una riga per caso (casella, valore nel file → proposta, motivo, fascicoli e buste, certezza, stato), «Seleziona tutti», «Accetta i selezionati» come primario, «Accetta/Mantieni tutto il gruppo» secondari.
4. **Per busta**: la griglia delle buste con quanti casi hanno. Sotto-pagina **Casi della busta**, fatta come Casi del tipo.
5. **Previsione d'impatto**: la previsione esistente, per foglio, senza segnaposto; se non è disponibile, il messaggio attuale.
6. **Scarico**: riepilogo di ciò che resta («Se scarichi ora, N casi restano com'è nel file»), Salva bozza, e i file scaricabili (corretto, evidenziato, rapporto, località; in «solo controllo» il rapporto).

«Avanti» porta al passo seguente del menu, che non è mai obbligatorio: ogni voce del menu si apre in qualsiasi momento. Da Panoramica si può andare direttamente allo Scarico.

## Come i due modi restano coerenti

Le decisioni stanno in un solo `StatoRevisione`, con chiave per caso. «Per tipo» e «Per busta» sono due viste degli stessi casi, non due elenchi con stato proprio: decidere un caso in una vista lo mostra deciso nell'altra, per costruzione. I due contatori nel menu contano gli stessi casi distinti (un caso in più buste vale uno), esclusa la decisione sul luogo di conservazione, che ha il suo passo; il contatore unico «n di N» include anche quella. Così la somma dei tipi e quella delle buste coincidono, e il 20° caso del contatore (il luogo di conservazione) ha un posto visibile.

## Che cosa resta, e dove

Dentro le righe di Casi del tipo e Casi della busta, riusando la riga già fatta nella fisarmonica:

- Accetta la proposta / Mantieni il valore, e il campo «Scrivi la forma corretta»: nella riga, in forma compatta; il campo si apre dalla riga.
- «Scelte per fascicolo», con i fascicoli uno per uno, il prefisso comune delle segnature e il segnalibro: nel dettaglio della riga.
- «Mostra: da decidere / tutti»: in cima alle due sotto-pagine, con «da decidere» come valore iniziale; i casi appena decisi restano in lista finché non si cambia vista.
- Selezione a gruppo, Annulla dell'ultima azione di gruppo, «Accetta tutte le probabili» (non in «solo controllo»): barra della sotto-pagina e barra in basso.
- Tastiera J / K / N / A / M e l'interruttore delle scorciatoie: restano, riferiti ai casi della pagina aperta; N cerca il prossimo caso da decidere nella vista in cui ci si trova.
- «Ultimo fascicolo revisionato / Riprendi da…»: nella Panoramica; «Riprendi» apre Casi della busta con il fascicolo aperto.
- Paginazione dei casi (200 per volta): resta, con «Mostra altri N casi». Nessuna riga di segnaposto.

## Vincoli

- TypeScript, nessuna dipendenza nuova. Tutto il testo con `t('…')` e traduzione in `src/i18n/en.ts`; `tests/i18n.test.ts` deve passare.
- Accessibilità: a ogni cambio di pagina il fuoco va al titolo della pagina e un annuncio lo dice (la regione `aria-live` esiste già e non va ricostruita); `aria-current="step"` sul passo attuale; tutto raggiungibile da tastiera.
- Colori e temi: solo le variabili esistenti, chiaro e scuro; i colori di certezza restano quelli già a norma.
- Nomi lunghi: la riga va a capo (due righe) e mostra il nome intero in `title`; nessun limite a ~40 caratteri.
- Le buste senza casi non riempiono la pagina: sono dietro «Mostra le N buste senza casi», chiuso (con ASDNa, 18 buste in meno in vista).
- Non verificabili qui: telefono vero e VoiceOver. Si verifica in WebKit a sei larghezze e nei due temi, e lo si dichiara come limite.

## Approcci considerati

- **A. Una variabile «pagina» nella chiusura di `costruisciRevisione` e `corpo()` che sceglie cosa disegnare.** Il più rapido, riusa tutto. Contro: `revisione.ts` ha già 677 righe in una chiusura sola; il menu, la barra, la cronologia del browser e sei pagine la renderebbero ingestibile.
- **B. Navigazione e guscio separati, pagine come funzioni che ricevono un contesto.** La logica di navigazione (elenco dei passi, avanti/indietro, numeri del menu) è pura e provata a parte (`revisione-navigazione.ts`); il guscio (menu, barra, cronologia) e le pagine stanno in moduli propri; `revisione.ts` conserva stato, azioni e componenti di riga e li passa alle pagine. **Scelto come proposta**: un rifacimento medio, che lascia intatti stato e bozza e rende ogni pagina provabile da sola.
- **C. Pagine HTML vere e distinte.** Scartato: l'app è un file statico senza server e il file Excel vive in memoria; una pagina nuova lo perderebbe.

Scelto: **B** (proposta mia, in attesa di approvazione).

## Le mie decisioni (da controllare)

1. **Cronologia del browser**: ogni pagina è una voce della cronologia (`history.pushState`, con `popstate` per tornare); «Indietro» del browser torna alla pagina prima, non esce dall'app. Senza file caricato non fa nulla. Se in `main.ts` c'è già un uso di cronologia o di hash, si adatta.
2. **Ultimo modo usato**: si ricorda in `localStorage` (come le scorciatoie) e serve solo a evidenziare una scheda nella Panoramica; l'app non salta mai a una pagina da sola.
3. **Buste senza casi** dietro un interruttore chiuso (diverso dal mockup D, che le mostra tutte: con centinaia di buste non regge).
4. **Previsione e Scarico** riusano i pezzi esistenti: la previsione si costruisce in `main.ts` e passa alla Revisione come nodo (o funzione) opzionale; lo scarico riprende i pulsanti della barra attuale.
5. **Il foglio**: il selettore sta nella Panoramica e cambiarlo riporta alla Panoramica.

## Da lasciare a chi costruisce

Struttura dei file e nomi, dettagli visivi oltre ai mockup (`~/Desktop/Mockup Revisione a pagine/D/`, nove JPEG: D-1 Panoramica, D-2 Luogo, D-3 Per tipo, D-4 Casi del tipo, D-5 Per busta, D-6 Casi della busta, D-7 Previsione, D-8 Scarico, D-4 notturno), animazioni di passaggio (nessuna obbligatoria; se ci sono, rispettano `prefers-reduced-motion`), testi di aiuto.

I mockup D vanno aggiornati nei punti noti: D-1 (due schede alla pari), D-3 e D-5 (stessi stati), D-4 (togliere «Altri 4 casi»), D-7 (previsione reale invece del segnaposto).

## Come si prova

- Test unitari sulla navigazione (passi, avanti/indietro, numeri del menu coerenti tra tipo e busta).
- Test dell'interfaccia come i `tests/revisione-ui.test.ts` esistenti, per ogni pagina e per le funzioni elencate in «Che cosa resta».
- Prova con il file `Tab Completi/Napoli/ASDNa buste 1-32.xlsx` in WebKit senza finestra: altezza di ogni pagina, sei larghezze, due temi, percorso completo (Panoramica → Per tipo → Per busta → Previsione → Scarico) con un solo contatore coerente.
- `npm test`, `npm run build` puliti prima di unire.

## Dopo la lettura del costruttore

Scelte mie, da controllare:

6. **Che cosa conta come «deciso»**: si decide per fascicolo. Un caso (stesso valore, stesso campo, stessa proposta: `src/core/casi.ts`) è un raggruppamento per comodità, non un'identità: due omonimi in buste diverse possono essere persone diverse. Un caso è «deciso» quando lo sono tutti i suoi fascicoli, altrimenti «in parte (2 di 3)». Contatori, griglia, filtro «da decidere» e «Prossimo» usano la stessa regola, ovunque.
7. **Il contatore «n di N»**: vale per il foglio aperto e conta solo i casi del foglio. Le scelte riprese da una bozza (`giaPrese`, celle già salvate, non casi) si mostrano a parte nella Panoramica e nello Scarico («più N scelte riprese dalla bozza»), non dentro N.
8. **«Indietro»** della barra in basso: torna alla pagina da cui si è venuti (una sotto-pagina torna al suo elenco), come il tasto Indietro del browser. Niente trappola sulla Panoramica: da lì il browser esce normalmente. Rianalizzando il file la cronologia della Revisione si azzera. Le sotto-pagine non hanno «Avanti»: hanno «Torna all'elenco».
9. **Dove si incastra la Revisione**: resta dentro la pagina esistente, sotto la zona del file e «Analizza», con menu e barra attaccati alla sezione. La Previsione esce da «Dettagli dell'analisi» e compare una volta sola, nel passo 5.
10. **«Accetta tutte le probabili»**: solo nell'elenco Per tipo, per il foglio aperto, con il numero nell'etichetta. Mai nelle sotto-pagine, dove toccherebbe casi che non si vedono.
11. **«Avanti» primario**: su Panoramica, Luogo (a decisione presa) e Previsione; secondario nelle pagine che elencano casi da decidere. Nelle sotto-pagine il primario è «Accetta i selezionati».
12. Stati dei passi nel menu: «da fare», «n da decidere», «fatto»; «da calcolare» sulla Previsione. Passi senza contenuto nascosti. «Famiglia» nell'elenco dei tipi = il nome del campo.

## Decisioni di Stefano (10/12)

**D1. Omonimia: l'unità di decisione è il fascicolo.** Stefano ha rilevato che il raggruppamento in casi si basa solo sull'uguaglianza del testo e che a cent'anni di distanza due persone possono avere lo stesso nome. Decisione: l'azione sul gruppo («tutti i N fascicoli») resta, ma **con conferma** nei tipi di identità, e la scelta fascicolo per fascicolo è sempre a un clic dalla riga.
- **Tipi di identità** (decidere significa dire che due occorrenze sono la stessa persona o lo stesso luogo): «Varianti della stessa persona», «Più produttori», «Luogo estero», «Luogo che può essere estero». L'elenco sta in una costante, derivata dalle regole in `regole/`, e chi costruisce la completa leggendole. Gli altri tipi (forma del nome, particelle, date, maiuscole…) sono di forma: l'azione sul gruppo vale senza conferma.
- **La conferma** dice quanti fascicoli e quali buste tocca («Accetta in 3 buste: b.1, b.7, b.15 · 4 fascicoli») e offre «Decidi uno per uno» accanto a «Accetta in tutti».
- Nella pagina di una busta le azioni valgono solo per i fascicoli di quella busta; nella pagina di un tipo, per tutti i fascicoli del caso.
- Il motore dei casi (`casi.ts`) non cambia; cambia che cosa significa «deciso» e come si disegna lo stato «in parte».

**D2. Funzioni della mappa attuale** (proposta di Stefano accettata con «procedi con le tue decisioni»): restano esempi e «Vedi le coppie» (anche per i tipi con sole sicure, righe non apribili), la barra sicure/probabili/dubbie nella Panoramica, le sicure per busta e i marcatori «sei qui» e segnalibro sulla griglia; sono tolti la selezione multipla con maiusc+clic, l'incrocio tipo×busta e «Raggruppa per».
