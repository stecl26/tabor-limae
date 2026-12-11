# Revisione con mappa, elenco unico e selezione multipla: progetto

Data: 8/12/2026. Stato: da approvare. Riguarda `src/ui/revisione.ts`, `src/ui/revisione-stato.ts`, `src/ui/stile.css`, i dati che `src/ui/elabora-diretto.ts` passa alla pagina e i test collegati.

## 1. Perché

Chi corregge un Tab in «Correggi» non riesce a vedere tutto il lavoro in un colpo d'occhio e non sa a che punto sia. Oggi:

- l'elenco della pagina contiene solo i casi (le proposte probabili già nel file e i dubbi). Le correzioni sicure sono un numero e un rimando al rapporto;
- non c'è una vista d'insieme per tipo e per busta insieme;
- si lavora una busta alla volta o un gruppo per tipo; non c'è «prossimo da decidere», né «caso 17 di 20», né un segno di dove finisce l'elenco. La barra in basso dà una percentuale ma non dice dove stanno i casi rimasti;
- le azioni multiple si fanno solo su un intero gruppo di tipo;
- dopo lo scarico resta il link «Annulla» di «Accetta tutte le probabili», che non c'entra con lo scarico (errore da correggere).

Utenti: curatori che lavorano a lungo su centinaia di schede, competenza archivistica alta, poca tolleranza per il lavoro ripetitivo (PRODUCT.md). Decisione di Stefano: unire la mappa (lavoro per blocchi) e la coda (lavoro in fila), con la mappa in primo piano.

## 2. Obiettivi, non obiettivi, anti-obiettivi

Obiettivi:
1. Un colpo d'occhio su tutte le correzioni: sicure, probabili (già nel file, ribaltabili), da decidere, per tipo e per busta.
2. Un solo elenco di casi, filtrabile e raggruppabile per busta o per tipo.
3. Selezione e deselezione multiple di casi, con azioni di gruppo.
4. Sapere sempre dove si è, dove si finisce e qual è il prossimo da decidere.
5. Layout di massima chiarezza, nello stile esistente.

Non obiettivi: cambiare i controlli o le regole; elencare in pagina tutte le correzioni sicure una per una; toccare il formato della bozza, del file corretto o del rapporto; nuove dipendenze.

Anti-obiettivi (sarebbe un fallimento anche se funziona): una pagina più lenta con i Tab grandi; stati codificati solo dal colore; un'azione di gruppo che cambia casi che l'utente non vedeva; perdere le scelte già prese o la compatibilità con le bozze esistenti.

## 3. Dati reali (46 Tab del corpus, 8/12/2026)

| Misura | Intervallo |
|---|---|
| Casi distinti da decidere | da 2 a 262 (mediana 2; massimo Tab ASMo) |
| Tipi di correzione (campo × regola) con casi | da 3 a 18 |
| Buste per foglio | da 1 a 245 (ASMo) |
| Fascicoli toccati da un solo caso | da 1 a 367 |
| Celle corrette con certezza «sicura» | fino a 14.187 (ASMo) |

Conseguenze: i casi si possono elencare tutti; le sicure no. La mappa delle buste deve reggere 245 caselle; l'elenco deve reggere 262 casi senza ricostruirsi a ogni clic.

## 4. Approcci considerati

- **A. Due schede come oggi, più una striscia di riepilogo.** Poco lavoro, ma non risolve selezione multipla né fine dell'elenco: due elenchi separati, due stati di filtro.
- **B. Mappa in alto e un solo elenco filtrabile e raggruppabile (scelto).** La mappa filtra, l'elenco decide, la barra guida. Costa di più (nuovo stato di filtro e selezione), ma un solo posto dove si decide.
- **C. Solo coda guidata, un caso per volta.** Chiarissima sul «dove finisce», ma toglie il quadro d'insieme e le azioni a blocchi; con 262 casi è lenta.

Stefano ha seguito la raccomandazione di unire mappa e coda (B). Sulle sicure ha scelto «riassunte per regola».

## 5. Progetto

### 5.1 Struttura della pagina (dall'alto)

1. Titolo, selettore del foglio (se più fogli), riepilogo breve.
2. **Mappa**:
   - barra unica che mostra la composizione di tutte le correzioni per certezza: sicure già applicate (celle), probabili già nel file e ribaltabili (casi), dubbie (casi). Per le sicure si contano le celle, per le altre i casi; l'etichetta lo dice. È una fotografia fissa dell'analisi, distinta dalla barra di avanzamento in basso (decisi / da decidere);
   - **per tipo**: una riga per tipologia (nome leggibile da `nomi-regole.ts`), con i tre conteggi, un casella di spunta per il filtro e, per i tipi che hanno solo sicure, la riga si apre in «Esempi» (vedi 5.3);
   - **per busta**: una casella per busta, nell'ordine del foglio, con tre stati distinguibili anche senza colore (nessun caso: vuota; da decidere: piena con numero; decisa: spunta), più i marcatori «sei qui» e «segnalibro». Nome e conteggi nel `title` e nel nome accessibile.
3. **Elenco dei casi**: intestazione con il filtro attivo («Luogo estero · buste b.5–b.9 · da decidere»), «Raggruppa per: busta | tipo», «Mostra: da decidere | tutti», «Seleziona i N visibili», «Deseleziona». Sotto, i casi; l'ultimo è seguito da «Fine dell'elenco».
4. **Barra fissa in basso**: posizione («Caso 17 di 20» sul filtro attivo), avanzamento a tre parti con il numero dei rimasti, «← Precedente», «Prossimo da decidere →», «Salva bozza», «Scarica ▾». Con una selezione attiva, sopra la barra compare la barra di selezione: «N selezionati: Accetta · Mantieni · Togli scelta · Deseleziona».
5. «Dettagli dell'analisi» (chiusa) come oggi.

### 5.2 Modello di stato (senza DOM, in `revisione-stato.ts`)

- `filtro`: insieme dei tipi (chiave `campo|regola`), insieme delle buste, stato (`da-decidere` | `tutti`). Insiemi vuoti = nessun vincolo.
- `selezione`: insieme di `chiaveCaso`.
- Un caso passa il filtro se il suo tipo è nel filtro (o il filtro tipi è vuoto) **e** tocca almeno un fascicolo in una busta del filtro (o il filtro buste è vuoto) **e** rispetta lo stato.
- **Ordine dell'elenco**: raggruppato per busta, nell'ordine del foglio (busta, poi riga del primo fascicolo); raggruppato per tipo, per tipo (con i non decisi per primi, come oggi) e dentro il tipo per numero di celle. Ogni raggruppamento ha un primo e un ultimo caso definiti.
- **Posizione corrente**: il caso con il fuoco o l'ultimo su cui si è deciso; se non c'è, il primo da decidere. «Prossimo da decidere» va al successivo non deciso nell'ordine dell'elenco filtrato; arrivato in fondo, riparte dall'inizio una sola volta dicendolo («Ripartito dall'inizio»); se non ne restano, mostra «Finito: scarica il file».
- Le scelte restano `stato.casi` e `stato.fascicoli` come oggi (stesso formato, stesse bozze).

### 5.3 Correzioni sicure riassunte per regola

I dati nuovi, calcolati dall'analisi e passati alla pagina:
- per foglio e per regola: celle corrette, fascicoli toccati, le coppie distinte «prima → dopo» con il numero di celle, limitate alle prime 200 per regola (le più frequenti), più il conteggio di quelle omesse;
- per foglio e per busta: celle corrette con certezza sicura (per la casella e il suo `title`).

Nella mappa per tipo la riga di una regola con sicure ha un «Esempi»: tre coppie «prima → dopo»; un «Vedi le N coppie» apre l'elenco delle coppie in sola lettura, a pagine di 50. Oltre le 200 coppie: «e altre N nel rapporto». Nessuna azione sulle sicure (sono già nel file e non si decidono).

### 5.4 Selezione e azioni di gruppo

- Ogni caso ha una casella; «Seleziona i N visibili» seleziona i casi dell'elenco filtrato (anche quelli oltre il limite di visualizzazione); la selezione sopravvive ai cambi di filtro e raggruppamento ma la barra di selezione dice sempre quanti sono, e quanti fuori dal filtro attivo.
- **Accetta** vale solo per i casi selezionati con una proposta (gli altri sono contati e saltati, con un messaggio); **Mantieni** e **Togli scelta** valgono per tutti i selezionati; «Accetta tutto il gruppo» e «Mantieni tutto il gruppo» di oggi diventano scorciatoie sullo stesso meccanismo.
- Ambito dell'azione con un filtro per busta attivo: vale per i soli fascicoli di quelle buste (scelte per fascicolo, già supportate da `decidiFascicolo`). Senza filtro per busta, vale per l'intero caso (`decidiCaso`). L'etichetta dei pulsanti lo dice: «Accetta (in 2 buste)» / «Accetta (tutti i fascicoli)».
- Ogni azione di gruppo è annullabile con un solo «Annulla» fino alla prossima azione; il link «Annulla» compare solo accanto al messaggio dell'azione che annulla e scompare con qualunque altro messaggio (correzione del difetto visto: oggi sopravvive allo scarico).

### 5.5 Avanzamento e fine dell'elenco

L'avanzamento in basso conta solo i casi, come oggi: decisi e da decidere. Un caso con `applicata = true` (probabile già nel file) resta «da decidere» finché non è confermato o ribaltato, come oggi. «Mostra: da decidere» e «Prossimo da decidere» lo includono. L'etichetta dice «N casi da decidere su M»; a zero: «Finito: scarica il file». La percentuale resta, accanto alla posizione.

### 5.6 Tastiera e accessibilità

Restano J/K per spostarsi tra i casi, A e M per accettare e mantenere. Aggiunte: barra spaziatrice sulla casella del caso per selezionare; «N» per «prossimo da decidere». Stati mai solo a colore (forma e testo). Le caselle di busta sono pulsanti con `aria-pressed` e nome accessibile completo. Il bersaglio minimo è quello già in `stile.css`. Il suggerimento dei tasti resta nascosto sui dispositivi touch.

### 5.7 Responsive e tema

La mappa per tipo e quella per busta si impilano sotto i 900 px; le caselle vanno a capo. La barra fissa passa a due righe sotto i 600 px; la barra di selezione sta sopra, a larghezza piena. Nessun colore nuovo fuori dai token chiaro/notte già esistenti.

### 5.8 Prestazioni

Il Tab più grande (ASMo) ha 245 caselle e 262 casi: si costruiscono una volta e il filtro nasconde e mostra, senza ricostruire. Il limite di 150 fascicoli per busta e la costruzione pigra dei gruppi aperti restano. L'elenco delle coppie sicure è a pagine. L'analisi non deve rallentare di più del 10% (oggi ASMo 1,5 s); la pagina deve restare fluida con 262 casi e 245 buste.

### 5.9 Stati

Nessun caso e nessuna sicura: «Il file non ha correzioni». Solo sicure: mappa con la barra e le righe di regola, elenco vuoto con «Nessun caso da decidere», pulsante di scarico. Tutto deciso: «Finito». Più fogli: la mappa e l'elenco sono del foglio selezionato. Modalità «verifica»: la mappa mostra le stesse cifre ma le «sicure» sono «da correggere» (non applicate) e non c'è «Accetta tutte le probabili».

### 5.10 Testi e lingua

Tutti i testi nuovi passano da `t()` con la traduzione inglese in `src/i18n/en.ts` (il test `i18n` lo impone). Terminologia come nel README: busta = box, fascicolo = case file.

### 5.11 Chiarimenti emersi dal controllo del progetto

- **Scelta per caso e scelte per fascicolo.** Vale la regola attuale (`effettiva`): la scelta per fascicolo prevale su quella per caso, per quel fascicolo. Un'azione di gruppo con filtro per busta scrive scelte per fascicolo senza toccare la scelta per caso. «Annulla» ripristina lo stato intero com'era prima dell'azione (istantanea, come oggi per «Accetta tutte le probabili»).
- **«Deciso» in una vista filtrata.** `deciso` globale resta com'è (caso con scelta propria, oppure ogni suo fascicolo coperto) e governa avanzamento e «Finito». Per la vista si aggiunge `decisoIn(caso, stato, buste)`: deciso se ha scelta per caso, oppure ogni suo fascicolo nelle buste del filtro ha una scelta. «Prossimo da decidere», «Caso N di M» e la casella della busta usano la versione della vista. Così un'azione limitata a una busta chiude quella busta senza far ricomparire il caso nel «prossimo».
- **Casella di busta.** Vuota: nessun caso la tocca. Numero: almeno un caso ha ancora fascicoli suoi senza scelta. Spunta: ogni caso che la tocca è deciso per i fascicoli di quella busta.
- **Conteggi.** Quelli della mappa (per tipo e per busta) sono globali, non cambiano con il filtro: si aggiornano solo quando si decide. Il numero dei «visibili», «Seleziona i N visibili» e «Caso N di M» riguardano l'elenco filtrato, e M conta tutti i casi filtrati, decisi o no.
- **Posizione.** «Caso N di M»: se il caso corrente è fuori dall'elenco filtrato, mostra solo «M casi nell'elenco». «Precedente» e J/K non vanno a capo; solo «Prossimo da decidere» riparte una volta dall'inizio, dicendolo.
- **Dove nascono i dati sulle sicure.** In `elabora-diretto.ts`, dai `risultati` (`applicati`), come dati semplici nel campo `revisione` dell'esito, serializzabili per il Worker e senza effetto su `StatoRevisione` né sulle bozze.
- **Che cosa sostituiamo.** Le schede «Per busta» e «Per tipo» e la paginazione per busta diventano il raggruppamento dell'elenco; il segnalibro diventa un marcatore sulla mappa e «Riprendi da qui» resta nella barra. «Accetta tutte le probabili» resta con lo stesso ambito di oggi (tutti i casi probabili con proposta, di tutti i fogli, non decisi). Nella bozza si salvano solo le scelte (`stato.casi`, `stato.fascicoli`) e il segnalibro: filtri, selezione e raggruppamento non si salvano.
- **Più fogli.** La selezione è per foglio e si svuota quando si cambia foglio.

## 6. Verifica

- Unit test sul modello di stato (filtro, ordine, posizione, prossimo, ambito per busta, annulla).
- Test di pagina (jsdom) per mappa, filtri, selezione multipla, azioni di gruppo, «prossimo da decidere», fine elenco, correzione dell'«Annulla».
- Prova con Tab ASMo e con ASDNa (367 fascicoli in un caso solo) su tre larghezze (1280, 768, 390), tema chiaro e notte, con il browser.
- Tempi dell'analisi sul Tab ASMo prima e dopo.

## 7. Scelte fatte da chi scrive (da controllare)

1. L'unità di selezione è il caso, non il fascicolo; le eccezioni per fascicolo restano dentro il caso aperto.
2. Con un filtro per busta l'azione di gruppo vale solo per i fascicoli di quelle buste.
3. Ordine dell'elenco: quello del foglio per busta; per tipo, i non decisi per primi.
4. Le sicure: 200 coppie per regola, pagine da 50, sola lettura.
5. Posizione corrente = fuoco o ultima decisione.
6. «N» come tasto per il prossimo da decidere.
7. Le chiarificazioni del §5.11 (precedenza tra scelte, «deciso» per vista, conteggi globali, selezione per foglio).

## 8. Lasciato a chi costruisce

Proporzioni e spaziature della mappa e delle caselle entro i token esistenti; formulazione esatta dei messaggi; scelta fra `<details>` e pulsante per «Esempi».
