# Tabor Limae (Correttore Tab): rapporto per il progetto

Digital Inquisition, 1 dicembre 2026.

<!--
Regole per chi aggiorna questo testo:
- ogni cifra viene da reports/rapporto-dati.json (npm run collaudo, npm run corpus, npm run misure sulla cartella del corpus);
- dopo ogni modifica: node scripts/verifica-rapporto.js (deve dire «tutte presenti»);
- l'appendice si rigenera con node scripts/tabella-regole.mjs;
- gli esempi presi dal corpus stanno solo nel blocco «verifica:esempi», brevi e senza regesti.
-->

Questo documento spiega che cosa è stato costruito, con quali scelte, quanto vale e che cosa resta alle persone. Le cifre vengono tutte dalle misure fatte sul corpus il giorno della consegna. Dove una cosa non è stata misurata, il testo lo dice.

## 1. Il problema

Il corpus è fatto di fogli Excel «Modulo Tab» compilati a mano, archivio per archivio, da persone diverse. Nelle cartelle «Tab Completi» e «Tribunali locali» ci sono 47 file con 51 fogli di schede, per 23.103 righe. Tre file stanno in entrambe le cartelle con lo stesso identico contenuto e sono contati una volta sola. I fogli appartengono a tre generazioni del modello: 47 seguono il modello nuovo, 3 il modello di Torino e Bologna, 1 il vecchio modello di Modena.

La Guida alla compilazione fissa le regole, ma ogni curatore le ha applicate a modo suo. Tre esempi misurati:

- **Ordine delle voci.** Nel Modena normalizzato a mano i curatori hanno messo in ordine alfabetico tutte le celle con più voci: 671 nelle persone, 1.335 nei luoghi citati, 528 nel soggettario. Nei fogli non ancora normalizzati, compreso il grezzo di Modena, 2.215 celle andrebbero riordinate.
- **Forme del soggettario.** Nel foglio grezzo di Modena 749 celle del soggettario hanno una forma diversa da quella dell'elenco, quasi sempre «Eresia*» al posto di «Eresia».
- **Punteggiatura e spazi.** In tutto il corpus mancano 4.982 punti finali che la Guida chiede nel regesto e nelle note. Gli spazi doppi, gli a capo e gli spazi in coda da togliere sono 2.832.

Sono difformità piccole, una per una. Messe insieme rendono difficile cercare persone, luoghi e materie sul portale.

## 2. Cosa è stato costruito

Una pagina web che gira nel browser, sul computer di chi la usa. Non serve installare nulla e i file non vanno su nessun server.

- **Cosa entra:** un file `.xlsx` di qualunque generazione del modello.
- **Cosa esce:** un nuovo `.xlsx`. Contiene i fogli di schede portati al modello a 28 campi, un foglio «Report» con ogni correzione fatta, un foglio «Decisioni» con un caso per riga (proposte applicate o da decidere), un foglio «Località» con i luoghi e le coordinate, e un foglio «Colonne non mappate» con i dati delle colonne che il modello nuovo non prevede. Le celle corrette sono evidenziate e hanno una nota con il valore di prima.
- **Modalità «verifica»:** nessuna modifica, solo il report di ciò che verrebbe fatto.

Ogni intervento ha uno di tre livelli di certezza:

- **Sicura:** lo strumento corregge da solo. Esempio: «Crimini Sessuali» diventa «Crimini sessuali», la forma della Guida.
- **Probabile:** lo strumento propone un valore e non lo applica. Esempio: «Da Rubiera, Aronne» potrebbe diventare «Rubiera, Aronne da», ma la particella può far parte del cognome e decide il curatore.
- **Dubbia:** lo strumento segnala senza proporre. Esempio: «Bigamia» nel soggettario non è tra i termini della Guida. La Guida lo colloca sotto «Crimini sessuali», ma la scelta spetta a chi conosce il documento.

## 3. Le scelte e il loro perché

- **Tutto nel browser.** I dati non lasciano il computer. Non c'è un server da mantenere e non si pone il problema di chi custodisce le copie.
- **Regole leggibili in file.** Ciò che lo strumento fa è scritto in file di testo nella cartella `regole/`: un file per i campi, uno per i luoghi, uno per le eccezioni, uno per le decisioni, più i vocabolari. Si possono leggere e modificare senza toccare il programma. L'appendice di questo documento è generata da quei file.
- **L'originale non si tocca.** Lo strumento scrive sempre un file nuovo. Se qualcosa va storto, l'originale è intatto.
- **Correzione automatica solo del sicuro.** Il rischio peggiore è correggere ciò che era giusto. Per questo lo strumento cambia da solo solo i casi certi e lascia il resto a una persona.
- **Eccezioni per archivio.** Alcune difformità sono legittime: un soggetto produttore non inquisitoriale a Genova, «Dublino» come luogo di conservazione per il Trinity College. Sono scritte in `regole/eccezioni.yaml` e compaiono come note, non come errori. Le eccezioni sono 4, più 1 che spegne l'ordine alfabetico delle persone per la Biblioteca Teresiana, dove le voci sono ordinate per ruolo.
- **Ordine alfabetico e inversione «Nome da Luogo».** Le ha scelte Stefano sul modello del Modena normalizzato: lì i curatori hanno ordinato le voci e scritto «Vicenza, Beatrice da» per «Beatrice da Vicenza».
- **Vocabolario = la Guida alla lettera.** Il soggettario ammette i 21 termini della Guida e nient'altro. Ciò che sta fuori elenco viene segnalato, mai sostituito d'ufficio.
- **Tipologie documentarie in forma larga.** Oltre ad Atti, Lettere e Decreti sono ammessi i casi già presenti nel corpus, come Editti. Un valore diverso riceve un avviso e non viene respinto.

## 4. I numeri

Misure sull'intero corpus: 47 file, 51 fogli, 23.103 righe, 304.085 celle non vuote controllate.

Nel corpus ci sono anche tre copie di «ASMo Normalizzato», già corrette a mano dai curatori di Modena. Servono da controllo e non sono dati da correggere, quindi le cifre che seguono le escludono. Restano 44 file, 7.326 righe e 87.797 celle controllate.

| Livello | Interventi | Celle coinvolte |
| --- | --- | --- |
| Correzioni sicure (applicate) | 11.453 | 10.774 |
| Proposte (probabili) | 1.152 | 1.065 |
| Segnalazioni (dubbie) | 8.790 | 8.458 |

Una cella può ricevere più di un intervento: per questo le celle coinvolte sono meno degli interventi.

Le regole che pesano di più:

| Regola | Livello | Interventi |
| --- | --- | --- |
| punto finale nel regesto e nelle note | sicura | 4.979 |
| spazi doppi, a capo, spazi in coda | sicura | 2.832 |
| ordine alfabetico delle voci | sicura | 2.215 |
| forma dei termini dell'elenco (maiuscole, segni) | sicura | 752 |
| separatori tra le voci | sicura | 231 |
| «Nome da Luogo» riscritto «Luogo, Nome da» | sicura | 222 |
| voce fuori dall'elenco della Guida | dubbia | 5.784 |
| luogo che non è nella lista dei luoghi | dubbia | 2.110 |
| città al posto dell'istituto nel luogo di conservazione | probabile | 738 |
| soggetto senza un prefisso ammesso | dubbia | 439 |

Le segnalazioni «fuori elenco» vengono quasi tutte dal foglio grezzo di Modena, che ha «Unità archivistiche» come tipologia documentaria: 5.266 segnalazioni in quel solo foglio. I curatori di Modena le hanno ricondotte tutte ad «Atti» (vedi il §7). La lista dei luoghi conta 11.161 forme e non basta a coprire il corpus: da qui le segnalazioni sui luoghi sconosciuti.

Alcuni esempi reali, presi dal corpus:

<!-- verifica:esempi-inizio -->
| Prima | Dopo | Regola |
| --- | --- | --- |
| Fascicolo processuale contro Francesco Fanti | Fascicolo processuale contro Francesco Fanti. | punto finale (Bologna) |
| Bologna\|Bari\|Napoli | Bari\|Bologna\|Napoli | ordine alfabetico (Bologna) |
| Eresia* | Eresia | forma dell'elenco (Modena) |
| Crimini Sessuali | Crimini sessuali | forma dell'elenco (Bologna) |
| italiano\|latino\|slavo | italiano; latino; slavo | separatore della lingua (Bologna) |
| Anna di Mosca | Mosca, Anna di | «Nome da Luogo» (Trinity College) |
| 20-01-1649 | 1649-01-20 | forma della data (Bologna, Raccolta Breventani) |
| Torre,Federico | Torre, Federico | spazio dopo la virgola (Modena) |
<!-- verifica:esempi-fine -->

Il tempo di elaborazione dell'intero corpus, con le verifiche, è stato di 9,0 secondi Il limite fissato era di 60 secondi.

## 5. Quanto è affidabile

**Collaudo su Modena.** È l'unico archivio per cui esistono sia il foglio grezzo sia la versione corretta a mano dai curatori. Le righe sono state abbinate per segnatura: 5.250 abbinate, 13 non abbinate (segnature corrette dai curatori o righe aggiunte; sono elencate nel report del collaudo). Poi, cella per cella, si è confrontato ciò che hanno cambiato i curatori con ciò che cambierebbe lo strumento da solo.

- **Ritrovata:** lo strumento arriva allo stesso valore dei curatori.
- **Discordante:** lo strumento cambia la cella, ma il risultato è diverso da quello dei curatori.
- **Mancata:** i curatori hanno cambiato la cella, lo strumento no.

| Campo | Cambiate dai curatori | Ritrovate | Discordanti | Mancate |
| --- | --- | --- | --- | --- |
| Soggettario | 1.081 | 1.025 | 20 | 36 |
| Luoghi citati | 952 | 762 | 38 | 152 |
| Persone | 722 | 576 | 42 | 104 |
| Regesto | 5.249 | 1.920 | 2.678 | 651 |
| Titolo | 56 | 5 | 0 | 51 |
| Segnatura | 51 | 0 | 0 | 51 |
| Note libere | 163 | 0 | 0 | 163 |
| Tipologia documentaria, luogo di conservazione, soggetto produttore, lingua (ciascuno) | 5.250 | 0 | 0 | 5.250 |
| **Totale** | | **4.288** | **2.778** | **22.211** |

Come leggere la tabella:

- Nei campi a voci (soggettario, luoghi, persone) lo strumento ritrova da solo la gran parte del lavoro dei curatori.
- Nel regesto lo strumento aggiunge lo stesso punto finale dei curatori. Le discordanze nascono dal fatto che i curatori hanno corretto anche il contenuto (reati, esiti, date), cosa che lo strumento non fa e non deve fare.
- Le mancate dei quattro campi riempiti in blocco sono una scelta di progetto: lo strumento non riempie i campi vuoti. Quei valori li hanno scelti i curatori per tutto l'archivio.
- Le discordanze sulle persone sono quasi tutte particelle posposte dai curatori («Rubiera, Aronne da»): lo strumento le propone, non le applica.

**Falsi positivi.** Un falso positivo è una cella giusta che lo strumento cambierebbe da solo. È l'errore più grave, perché passa inosservato.

| Dove | Prima delle correzioni | Dopo |
| --- | --- | --- |
| Modena, confronto automatico con i curatori | 0 | 0 |
| Resto del corpus, lettura a mano di tutte le correzioni sicure distinte | 9 | 0 |

I 9 casi trovati fuori da Modena erano due difetti dello strumento: lo spazio tolto prima dei puntini di omissione nei titoli bibliografici di Mantova, e la riscrittura di nomi con un titolo come «Padre Anselmo da Varese». Sono stati corretti e coperti da test. Sulla copia normalizzata di Modena lo strumento fa 1 sola correzione sicura: un punto finale che manca in una nota, e che la Guida chiede.

**Idempotenza.** Rielaborare un file già corretto non cambia nulla. È stato verificato su ogni foglio del corpus, sia sui dati corretti sia sul file `.xlsx` scritto e riletto. Nessun foglio perde righe, colonne o valori nella scrittura. Le verifiche sul corpus hanno dato 0 problemi.

**Cosa non è stato possibile verificare:**

- **La pagina in un browser vero.** La pagina fa il lavoro in un processo separato del browser (un Web Worker). I test lo sostituiscono con un'esecuzione diretta. Il Web Worker reale non è mai stato avviato in un browser durante lo sviluppo: va provato prima dell'uso.
- **Apertura del file in Excel o Numbers.** I file scritti sono stati riletti con la stessa libreria che li produce, cella per cella. Nessuno li ha aperti a vista in Excel o in Numbers.
- **Ordine alfabetico nei browser.** L'ordinamento usa le regole della lingua italiana del sistema. Con segni di punteggiatura rari, browser diversi potrebbero ordinare in modo diverso. Non è stato provato.
- **Il resto del corpus.** Fuori da Modena non esiste una versione corretta a mano. Lì l'affidabilità poggia sulla lettura delle correzioni sicure, non su un confronto con i curatori.

## 6. Valore e peso

Sul corpus senza le copie di controllo gli interventi si dividono così:

| | Quota degli interventi | Celle | Che cosa resta al curatore |
| --- | --- | --- | --- |
| Lo strumento fa da solo (sicure) | 53,5 % | 10.774 | Niente da decidere. Può controllare il «Report» se vuole. |
| Lo strumento propone (probabili) | 5,4 % | 1.065 | Accettare o rifiutare una proposta già scritta. |
| Lo strumento segnala (dubbie) | 41,1 % | 8.458 | Guardare la cella e decidere. Senza proposta. |

Il dato utile per chi dirige è questo: le 10.774 celle corrette in modo sicuro sono lavoro che il curatore non deve più fare a mano. È la misura più vicina al lavoro risparmiato che abbiamo.

**Il tempo risparmiato non è stato misurato.** Non sappiamo quanti minuti costa a un curatore una correzione a mano, né quanto costa leggere una proposta o una segnalazione. Si potrà stimarlo solo dopo una prova con un curatore: lo stesso foglio lavorato con e senza lo strumento, cronometrato.

Due avvertenze sulle quote:

- Le segnalazioni pesano molto perché nel foglio grezzo di Modena una sola difformità («Unità archivistiche») si ripete in quasi ogni riga. Una sola decisione registrata la trasformerebbe in correzione sicura (vedi il §7).
- Contando anche le tre copie di controllo, le quote cambiano (26,8 % sicure, 39,7 % probabili, 33,5 % dubbie). Il motivo: su quelle copie lo strumento propone la città al posto di «Archivio di Stato di Modena» in 5.259 righe per copia. La domanda del §7 è stata decisa il 4 dicembre (vale la città, applicata da sola); le cifre di questo rapporto si riferiscono all'esecuzione precedente.

## 7. Cosa resta al singolo curatore

Lo strumento non sostituisce il curatore. Restano a lui:

- **I casi del foglio «Decisioni»**, uno per riga, e i luoghi «da aggiungere» del foglio «Località».
- **Il contenuto storico.** Regesti, date, attribuzioni: lo strumento corregge la forma (spazi, separatori, maiuscole, punto finale, forma della data), mai il contenuto. A Modena le 2.678 celle di regesto discordanti mostrano quanto lavoro di contenuto fanno i curatori.
- **L'attribuzione di persone e luoghi.** Lo strumento controlla la forma dei nomi e segnala le possibili varianti della stessa persona. Non le unisce e non le collega a nessuna fonte esterna.
- **I campi vuoti.** Luogo di conservazione, soggetto produttore, lingua: lo strumento non li riempie.

Ci sono poi alcune decisioni editoriali ancora aperte. Oggi lo strumento applica la scelta indicata come «attuale». Ciascuna va confermata o cambiata da chi dirige il progetto.

| Decisione | Perché è aperta | Mia raccomandazione | Effetto |
| --- | --- | --- | --- |
| **Patronimici** («Andrea di Domenico» → «Domenico, Andrea di»). Attuale: riscritti in modo sicuro, come i toponimi. | Il secondo nome è quello del padre, non un luogo. I curatori di Modena li hanno riscritti allo stesso modo. | Lasciare com'è, coerente con Modena. Se si vuole distinguere, un breve elenco di nomi propri dopo «di» che fa scendere la riscrittura a proposta. | Con l'elenco, alcune riscritture oggi sicure diventano proposte da confermare. |
| **Nomi di religione con un santo** («Geminiano da San Giuseppe»). Attuale: sicura se «San Giuseppe» è nella lista dei luoghi. | La lista dei luoghi contiene San Giuseppe, San Bartolomeo, San Marco: lo strumento li tratta come toponimi. La Guida vuole i nomi di religione come sono. | Aggiungere all'elenco dei nomi religiosi (nel codice, `LUOGHI_RELIGIOSI`) le forme che il progetto riconosce. | Quei nomi diventano proposte, non riscritture. |
| **Elenco dei nomi religiosi** (Dio, Gesù, Maria, Croce, Assisi, Padova, Loyola e altri). Attuale: con questi «luoghi» la riscrittura è solo proposta. | L'elenco è stato scritto durante lo sviluppo, non dal progetto. | Farlo rileggere a chi conosce gli ordini religiosi del corpus. | Più o meno proposte sulle persone. |
| **Titolo dopo la particella** («Lucia di Giovanni Maestro Lorenzo»). Attuale: proposta. | «Maestro» può essere un titolo o parte del nome. | Lasciare come proposta. | Nessun cambiamento. |
| **Persone in disordine senza ruoli** (Trinity, Torino, Savona, Bologna AGABo, Venezia Patriarcato). Attuale: ordinate alfabeticamente. | Forse l'ordine è quello di comparsa nel documento. I dati non mostrano un criterio. | Ordinare, salvo che i curatori di quegli archivi sappiano che l'ordine conta. | Con un'eccezione, quelle celle restano come sono. |
| **Eccezione della Teresiana** (persone ordinate per ruolo). Attuale: ordine originale conservato, 338 celle. | Va confermata da chi ha curato il fondo. | Confermare: l'ordine per ruolo è informazione. | Se si toglie, l'autore non è più il primo della cella. |
| **Forme locali dei luoghi** (per esempio «Anversa» → «Antwerpen (Anversa)»). Attuale: non incluse nella lista. | È una scelta editoriale: forma italiana o forma locale. | Decidere una regola per tutto il portale prima di includerle. | Con le forme locali, molti luoghi verrebbero riscritti. |
| **Luogo di conservazione: città o istituto.** Deciso (4 dicembre): vale sempre solo la città; «Archivio di X» diventa «X» e la correzione si applica da sola. | La Guida chiede la città. Il Modena normalizzato ha «Archivio di Stato di Modena» in tutte le 5.259 righe. | Nessuna: la regola è applicata. | I fogli con l'istituto vengono riscritti con la città. |
| **«Unità archivistiche» come tipologia documentaria.** Attuale: segnalata. | Non è nella Guida. A Modena i curatori l'hanno ricondotta ad «Atti» in tutte le 5.250 righe. | Registrare la decisione «Unità archivistiche» → «Atti», se vale per ogni archivio. | Le segnalazioni diventano correzioni sicure. |

**Il foglio per chi inserisce su Arianna.** `npm run decisioni-arianna -- genera` scrive un foglio con una riga per decisione (esempio vero del corpus, che cosa succede oggi, raccomandazione, effetto) e una colonna «Risposta» (Conferma, Cambia, Altro) con una nota. `npm run decisioni-arianna -- importa <foglio>` trasforma le risposte in regole: i valori in `regole/decisioni.yaml`, gli interruttori (riscrittura «Nome + particella + luogo» sicura o proposta, elenco dei nomi religiosi, eccezione della Teresiana) in `regole/politiche.yaml`, che il motore legge. Le risposte su temi non ancora collegati al motore restano registrate in `politiche.yaml`, sotto «registrate». Una riga senza risposta non cambia niente.

**Come registrare una decisione perché valga per i file successivi.** Le decisioni stanno in `regole/decisioni.yaml`, campo per campo: il valore trovato e il valore scelto. Una forma registrata viene corretta in modo sicuro in tutti i file successivi e non viene più toccata dagli altri controlli. Esempio:

```yaml
luoghiCitati:
  Montespesulano: Montpellier
tipologiaDocumentaria:
  Unità archivistiche: Atti
```

Nella pagina si può caricare il proprio `decisioni.yaml` e scaricare quello in uso. Oggi il file contiene tre decisioni: «Unità archivistiche» → «Atti», «Paris» e «Parigi» → «Paris (Parigi)».

## 8. Limiti e prossimi passi

**Limiti di oggi:**

- Le decisioni si scrivono nella colonna «scelta» del foglio «Decisioni» e vengono rilette dalla pagina; ogni file vale per una persona, nessuna fusione tra curatori (la confluenza è in Arianna).
- L'anagrafe dei luoghi (Wikidata) va generata con `npm run anagrafe` e controllata a campione prima dell'uso; finché manca, tutti i luoghi sono «da aggiungere» e senza coordinate.
- La formattazione dei fogli originali (colori, larghezze, celle unite) non si conserva nel file nuovo. I dati sì.
- La lista dei luoghi viene da Trama Lite e dal foglio di Napoli. Non copre tutto il corpus.
- Tre file compaiono identici sia in «Tab Completi» sia in «Tribunali locali» (Genova Archivio di Stato, Modena Biblioteca Estense, Ravenna Archivio di Stato). Le misure li contano una volta sola, riconoscendoli dal contenuto. Eventuali altre sovrapposizioni con contenuto diverso non sono state cercate.
- Lo strumento non pubblica nulla sul portale e non sostituisce Excel come ambiente di lavoro.
- «Nessun rilievo» su un campo non vuol dire «campo corretto»: il foglio «Copertura» del file elenca, campo per campo, che cosa è verificato e che cosa no (testi liberi come titolo e regesto non hanno controllo sul contenuto; `manifestIIIF` e `idImmagine` solo ripuliti). Dopo l'audit della Guida (4/12/2026) i controlli tra campi sono solo segnalazioni e compaiono nel «Report», non tra i casi della pagina; i possibili refusi nei nomi (voci quasi identiche nello stesso foglio) sono segnalati solo nei casi di stessa forma piegata, perché con la distanza di edit i curatori di Modena avevano unificato una coppia su otto circa.

**Prossimi passi, in ordine di costo:**

1. **Controllare l'anagrafe dei luoghi** generata da Wikidata e decidere le forme dove la Guida e la lingua del paese divergono. Le coordinate dei luoghi mancanti hanno ancora una soluzione da scegliere (Google non è usato).
2. **Modello Excel con validazioni.** Un modulo Tab con menu a tendina presi dai vocabolari. Costa poco e previene gli errori alla fonte. Serve anche a capire se i curatori hanno bisogno di un'interfaccia vera.
3. **Schedatura rapida.** Una griglia che controlla mentre si scrive e riusa nomi e luoghi già inseriti, sulle stesse regole. È molto più lavoro: conviene farla solo se il modello Excel non basta.
4. **Confronto con i dati pubblicati sul portale.** Il portale è un'applicazione che carica i dati in modo dinamico: per leggerli bisogna intercettare le chiamate di rete con un browser. Non è stato esplorato a fondo.
5. **Autorità esterne per persone e luoghi** (Wikidata, VIAF, Dizionario Biografico degli Italiani). Oggi non sono usate. Un collegamento automatico rischia di unire persone diverse: andrebbe fatto come proposta, mai come correzione.

Da segnalare ai curatori di Modena, fuori dallo strumento: le righe non abbinate nel collaudo, alcune inversioni sbagliate «Nome, Cognome» nel normalizzato (per esempio «Francesco, Scocci») e una segnatura che compare solo nell'intestazione del foglio grezzo.

## 9. Appendice: le regole

<!-- appendice-regole:inizio (generata da scripts/tabella-regole.mjs: non modificare a mano) -->

Tabella generata da `regole/campi.yaml` con `node scripts/tabella-regole.mjs`. Una regola può stare in più colonne:
il livello dipende dal caso (per esempio `persona.nome-luogo` è sicura solo quando il luogo è certo).

| Colonna | Campo | Corregge da sé (sicura) | Propone (probabile) | Segnala (dubbia) |
| --- | --- | --- | --- | --- |
| A | Segnatura (`segnatura`) | `testo.spazi`, `testo.iniziale` | — | — |
| B | Altra segnatura (`altraSegnatura`) | `testo.spazi`, `testo.separatore` | — | `testo.separatore` |
| C | Titolo (`titolo`) | `testo.spazi`, `testo.iniziale` | — | — |
| D | Estremo remoto (`estremoRemoto`) | `testo.spazi`, `data.gg-mm-aaaa`, `data.mese-minuscolo`, `data.secolo-forma` | `data.secolo-inverso`, `data.intervallo`, `data.doppia` | `data.intervallo`, `data.doppia`, `data.impossibile`, `data.fuori-intervallo`, `data.non-disponibile`, `data.senza-anno`, `data.formato` |
| E | Estremo recente (`estremoRecente`) | `testo.spazi`, `data.gg-mm-aaaa`, `data.mese-minuscolo`, `data.secolo-forma` | `data.secolo-inverso`, `data.intervallo`, `data.doppia` | `data.intervallo`, `data.doppia`, `data.impossibile`, `data.fuori-intervallo`, `data.non-disponibile`, `data.senza-anno`, `data.formato` |
| F | definizione.tipologia (`tipologiaSupporto`) | `testo.spazi`, `testo.iniziale`, `vocabolario.forma` | `vocabolario.plurale`, `vocabolario.refuso` | — |
| G | Supporto (materiale) (`supportoMateriale`) | `testo.spazi`, `testo.iniziale`, `testo.separatore`, `vocabolario.forma`, `vocabolario.separatore`, `vocabolario.duplicato` | `vocabolario.separatore`, `vocabolario.refuso` | `testo.separatore`, `vocabolario.fuori-elenco` |
| H | dimensioni/altezza (`altezza`) | `testo.spazi` | — | `testo.numerico` |
| I | dimensioni/larghezza (`larghezza`) | `testo.spazi` | — | `testo.numerico` |
| J | tipo di numerazione (`tipoNumerazione`) | `testo.spazi`, `testo.iniziale`, `vocabolario.forma` | `vocabolario.plurale`, `vocabolario.refuso` | `vocabolario.fuori-elenco` |
| K | Numerazione (`numerazione`) | `testo.spazi`, `testo.numerazione` | `testo.numerazione` | `testo.numerazione` |
| L | epoca numerazione (`epocaNumerazione`) | `testo.spazi`, `testo.separatore`, `vocabolario.separatore`, `vocabolario.duplicato`, `vocabolario.forma` | `vocabolario.refuso` | `testo.separatore`, `vocabolario.fuori-elenco` |
| M | consistenza.quantità (`consistenzaQuantita`) | `testo.spazi` | — | `testo.numerico` |
| N | consistenza.unitàMisura (`consistenzaUnita`) | `testo.spazi`, `testo.iniziale`, `vocabolario.forma` | `vocabolario.plurale`, `vocabolario.refuso` | `vocabolario.fuori-elenco` |
| O | Tipologia documentaria (`tipologiaDocumentaria`) | `testo.spazi`, `testo.iniziale`, `testo.separatore`, `vocabolario.forma`, `vocabolario.separatore`, `vocabolario.duplicato` | `vocabolario.separatore`, `vocabolario.plurale`, `vocabolario.refuso` | `testo.separatore`, `vocabolario.fuori-elenco` |
| P | Regesto o descrizione sintetica (`regesto`) | `testo.spazi`, `testo.iniziale`, `testo.punto` | — | `testo.zero` |
| Q | Persone citate o indicizzate (`persone`) | `testo.spazi`, `testo.separatore`, `testo.ordine`, `persona.virgola`, `persona.nome-luogo` | `persona.nome-luogo`, `persona.particella` | `testo.separatore`, `persona.nome-luogo`, `persona.particella`, `persona.forma`, `persona.parentesi`, `persona.virgole`, `persona.varianti` |
| R | Luogo di conservazione (`luogoConservazione`) | `testo.spazi` | `vocabolario.luogo` | `vocabolario.luogo` |
| S | Luogo di produzione (data topica) (`luogoProduzione`) | `testo.spazi`, `testo.separatore`, `luogo.lista`, `luogo.santo` | `luogo.santo` | `testo.separatore`, `luogo.sconosciuto`, `luogo.parentesi`, `luogo.molti`, `luogo.istituzione` |
| T | Luoghi citati o indicizzati (`luoghiCitati`) | `testo.spazi`, `testo.separatore`, `testo.ordine`, `luogo.lista`, `luogo.santo` | `luogo.santo` | `testo.separatore`, `luogo.sconosciuto`, `luogo.parentesi`, `luogo.molti`, `luogo.istituzione` |
| U | Soggetto produttore (`soggettoProduttore`) | `testo.spazi`, `testo.iniziale`, `testo.separatore`, `vocabolario.forma`, `vocabolario.duplicato` | `vocabolario.soggetto` | `testo.separatore`, `vocabolario.soggetto` |
| V | Soggetti citati o indicizzati (`soggettiCitati`) | `testo.spazi`, `testo.separatore`, `vocabolario.forma`, `vocabolario.duplicato` | `vocabolario.soggetto` | `testo.separatore`, `vocabolario.soggetto` |
| W | Soggettario (`soggettario`) | `testo.spazi`, `testo.iniziale`, `testo.separatore`, `testo.ordine`, `vocabolario.forma`, `vocabolario.separatore`, `vocabolario.duplicato` | `vocabolario.separatore`, `vocabolario.refuso` | `testo.separatore`, `vocabolario.fuori-elenco` |
| X | Eventi (`eventi`) | `testo.spazi`, `testo.iniziale` | — | — |
| Y | Note libere (`noteLibere`) | `testo.spazi`, `testo.iniziale`, `testo.punto` | — | `testo.zero` |
| Z | Lingua (`lingua`) | `testo.spazi`, `testo.iniziale`, `testo.separatore`, `vocabolario.forma`, `vocabolario.separatore`, `vocabolario.duplicato` | `vocabolario.separatore`, `vocabolario.refuso` | `testo.separatore`, `vocabolario.fuori-elenco` |
| AA | Manifest IIIF (`manifestIIIF`) | `testo.spazi` | — | — |
| AB | Identificativo immagine o cartella (`idImmagine`) | `testo.spazi` | — | — |

Che cosa fa ciascuna regola:

| Regola | Che cosa fa |
| --- | --- |
| `data.doppia` | due date in un solo campo: estremo proposto (date non valide: solo segnalato) |
| `data.formato` | forma di data non riconosciuta |
| `data.fuori-intervallo` | anno non plausibile |
| `data.gg-mm-aaaa` | data gg-mm-aaaa riscritta aaaa-mm-gg |
| `data.impossibile` | data che non esiste nel calendario |
| `data.intervallo` | intervallo in un solo campo: estremo proposto (estremi invertiti: solo segnalato) |
| `data.mese-minuscolo` | mese in minuscolo |
| `data.non-disponibile` | data dichiarata non disponibile: segnalata, non cancellata |
| `data.secolo-forma` | secolo scritto «sec. XV» |
| `data.secolo-inverso` | forma «XV sec.» proposta come «sec. XV» |
| `data.senza-anno` | data senza anno |
| `luogo.istituzione` | istituzione (per esempio il Sant’Offizio) al posto di un luogo |
| `luogo.lista` | forma citata ricondotta alla forma della lista dei luoghi |
| `luogo.molti` | troppe voci in una cella: controllo saltato |
| `luogo.parentesi` | parentesi non chiuse |
| `luogo.santo` | «S.» sciolto in San/Santa/Santo (sicura solo se il risultato è nella lista) |
| `luogo.sconosciuto` | luogo che non è nella lista |
| `persona.forma` | voce che non ha la forma «Cognome, Nome» |
| `persona.nome-luogo` | «Nome da Luogo» riscritto «Luogo, Nome da» (sicura solo nei casi certi) |
| `persona.parentesi` | parentesi non chiuse |
| `persona.particella` | particella del cognome da posporre («Da Rubiera, Aronne») |
| `persona.varianti` | forse la stessa persona scritta in modi diversi: propone di unirle in una forma (mai applicata da sola) |
| `persona.virgola` | spazio attorno alla virgola di «Cognome, Nome» |
| `persona.virgole` | più di una virgola nella voce |
| `testo.iniziale` | iniziale maiuscola o minuscola come vuole la Guida |
| `testo.numerazione` | numerazione riscritta nella forma della Guida, o segnalata |
| `testo.numerico` | valore non numerico in un campo di soli numeri |
| `testo.ordine` | voci in ordine alfabetico |
| `testo.punto` | punto finale aggiunto |
| `testo.separatore` | separatore tra le voci uniformato (con parentesi non chiuse: solo segnalato) |
| `testo.spazi` | spazi doppi, a capo e spazi agli estremi tolti |
| `testo.zero` | regesto o nota che contiene solo uno zero |
| `vocabolario.duplicato` | voce ripetuta tolta |
| `vocabolario.forma` | termine dell’elenco con maiuscole, accenti o segni sbagliati |
| `vocabolario.fuori-elenco` | voce che non è nell’elenco |
| `vocabolario.luogo` | istituto al posto della città: città proposta, o segnalazione |
| `vocabolario.plurale` | forma singolare o plurale dell’elenco proposta |
| `vocabolario.refuso` | refuso vicino a un termine dell’elenco: termine proposto |
| `vocabolario.separatore` | separatori tra le voci (certi: corretti; «!» al posto di «\|»: proposto) |
| `vocabolario.soggetto` | soggetto senza un prefisso ammesso («Inquisizione di…»): proposta o segnalazione |

<!-- appendice-regole:fine -->
