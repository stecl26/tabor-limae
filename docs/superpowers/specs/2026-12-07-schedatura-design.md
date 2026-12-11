# Schedatura: app per compilare il Tab con pochi clic

Stato: **approvata** da Stefano il 9/12/2026 (bozza del 7/12). Nessun codice scritto; il piano di realizzazione è il passo successivo. Le incognite del §9 restano aperte e si chiudono nel piano o con l'uso. Seconda applicazione sopra il nucleo condiviso (approccio B della specifica `2026-12-07-riferimento-portale-design.md`).

## 1. Intento e perché

I ricercatori compilano a mano il foglio Tab (28 colonne) per ogni archivio. Il controllo a posteriori con Tabor Limae è rapido; **il tempo si perde nell'inserimento**, e i refusi nascono mentre si digita. In particolare nelle celle a più valori separati da `|` (persone, luoghi citati, soggetti citati, soggettario) e nel regesto, che in molti archivi è un modulo fisso da ricopiare.

La schedatura sposta il lavoro da «scrivere e poi correggere» a «scegliere e confermare»: i valori controllati si scelgono, i nomi si digitano in ordine naturale e vengono convertiti, i valori comuni di una busta si ereditano, il regesto si genera. L'uscita è un Excel Tab completo, che Tabor Limae continua a controllare come ultimo passaggio.

Chi la usa: Stefano e, in seguito, altri ricercatori che lavorano da soli (da confermare: vedi §9).

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Compilare un archivio seguendo l'albero archivio > busta > fascicolo, con una scheda per fascicolo.
- Inserire nomi e valori multipli senza scrivere `|`, virgole o maiuscole a mano.
- Generare il regesto da un modello per archivio (primo caso: Modena).
- Ereditare dalla busta i valori comuni e riproporre i valori già usati nel file.
- Creare l'albero da zero, da un Tab in corso o da un file d'albero importato (§6).
- Esportare l'xlsx a 28 colonne nello stesso formato che legge Tabor Limae.

**Non-obiettivi (primo giro)**
- Lettura automatica di PDF o foto dentro l'app (§6: prima con me, poi opzionale).
- Modifiche in blocco su molte righe, vista a griglia tipo Excel.
- Lavoro simultaneo di più persone sullo stesso foglio.
- Import verso Arianna e CSV di Hyperborea (mancano le intestazioni esatte).

**Anti-obiettivi**
- Duplicare regole e vocabolari: ogni regola vive solo nel nucleo.
- Imporre i suggerimenti del portale: il portale contiene errori (spazi ai bordi, due «Clero», forme doppie).
- Rendere la scheda più lenta della digitazione in Excel. Se un'operazione richiede più passaggi del testo libero, il progetto ha fallito.
- Accettare voci non identificabili («il vescovo di Napoli», «un frate») nel campo persone.

## 3. Vincoli

- Un unico file `index.html` che si apre con un doppio clic, offline, come Tabor Limae. Niente rete a runtime.
- Italiano con gli accenti; testi IT/EN con lo stesso meccanismo di Tabor Limae.
- Niente `.dmg`.
- Nessuna perdita di dati: ogni modifica si salva da sola e il lavoro si riapre dopo una chiusura accidentale.

## 4. Approcci considerati

| | Descrizione | Giudizio |
|---|---|---|
| A | Excel con convalida dati | Le celle a più valori non hanno menu; nessuna conversione dei nomi né regesto generato. Non risolve il problema |
| **B** | **App a schede: albero a sinistra, scheda del fascicolo a destra, tabella dei fratelli sotto** | **Scelta di Stefano.** La più comoda per inserire |
| C | App a tabella tipo Excel con pannello laterale | La griglia modificabile è la parte più costosa, e rifà Excel peggio |

Se in uso emergono modifiche in blocco frequenti, si aggiunge una vista a tabella sopra lo stesso modello dati.

## 5. Il disegno

### 5.1 Schermata

```
┌ Albero ─────────────┬ Scheda: b. 2, fasc. 7 ───────────────────────────┐
│ ▾ Modena, ASMo       │ Titolo     [Atti per diversi              ]      │
│   ▾ Processi         │ Estremi    [1584] – [1590]   Supporto [cartaceo ▾]│
│     ▸ b. 1 (24)      │ Persone    [Verdena, Giuliano ×][Petregalli, C. ×]│
│     ▾ b. 2 (31)      │            [ scrivi un nome… ]  ← Invio           │
│       · fasc. 6      │ Luoghi citati [Modena ×][Campogalliano ×]  […]   │
│       ● fasc. 7      │ Soggettario  [Eresia ×]                          │
│       · fasc. 8      │ Regesto (da modello)   tortura [no ▾] sent. [no ▾]│
│     + aggiungi       │  Nome del luogo di consumazione del reato: …     │
├──────────────────────┴──────────────────────────────────────────────────┤
│ Fratelli della busta 2: fasc. | titolo | persone | luoghi | ✓            │
└──────────────────────────────────────────────────────────────────────────┘
```

Una marca per fascicolo dice se la scheda è completa, incompleta o con avvisi del controllo.

### 5.2 Celle a più valori (persone, luoghi, soggetti, soggettario)
- Una cella è un **elenco di voci** mostrato come riquadri. Si aggiunge con Invio, si toglie con ×, si riordina trascinando. Il `|`, gli spazi e le maiuscole li scrive l'app.
- **Persone:** si digita in ordine naturale e l'app propone «Cognome, Nome» con le regole del nucleo (particelle: «Paolo da Roma» → «Roma, Paolo da»; nome + luogo). Invio conferma, Esc scrive la voce com'è. Per i nomi a due parole senza particella («Giovanni Pico») l'ordine non è deducibile: un clic sceglie quale parola è il cognome.
- **Solo persone identificabili:** una voce senza nome proprio («il vescovo di Napoli») viene rifiutata o segnalata subito, con la stessa regola del controllo.
- **Incolla di un elenco** (a capo, virgole o punti e virgola): si divide in riquadri.
- **Completamento** mentre si scrive, in quest'ordine: voci già nel file (prima quelle della stessa busta), vocabolario o lista dei luoghi del nucleo, voci del portale con l'etichetta «già nel portale». Nessun suggerimento è imposto.
- **Quasi-doppioni:** se la voce è quasi uguale a una esistente («Rosi, Mario» / «Rossi, Mario») l'app lo dice subito (riconciliazione del piano `2026-12-07-previsione-impatto.md`).

### 5.3 Dal titolo ai nomi
Quando il nome compare nel titolo in ordine naturale, le sequenze di parole con la maiuscola nel titolo sono proposte **in automatico** come candidate sotto il campo persone. Un clic le accetta (diventano «Cognome, Nome»), un clic le scarta. Nessuna candidata si inserisce da sola.

### 5.4 Regesto a modello
- Un modello per archivio, in un file di regole accanto a `regole/archivi.yaml`. Il modello elenca le righe del regesto e per ciascuna da dove prende il valore: un'altra colonna (es. luogo del reato = «luoghi citati»), il soggettario (tipo di reato) o una scelta fissa (tortura: sì/no; sentenza: sì/no).
- Primo modello: **Modena**, quattro righe (`Nome del luogo di consumazione del reato`, `Tipo di reato`, `Applicazione della tortura`, `Sentenza o decreto formale di spedizione`), come nei fascicoli reali di `Tab ASMo.xlsx`.
- Un archivio senza modello ha il campo regesto libero. Il testo generato resta modificabile a mano; la scheda ricorda che è stato modificato.

### 5.5 Ereditarietà
Ogni busta ha un insieme di valori comuni (luogo di conservazione, soggetto produttore, estremi, supporto, tipologia…) che i nuovi fascicoli ereditano. Si modifica solo ciò che cambia. Un valore ereditato è visibile come tale e non impedisce di cambiarlo.

### 5.6 Controllo
Il motore di Tabor Limae gira sulla riga mentre si compila e dà gli avvisi sulla scheda. Nessuna regola è riscritta nell'app.

## 6. Albero e import

L'albero nasce in tre modi, sullo stesso modello dati:
1. **Da zero**, con comandi rapidi («aggiungi 12 fascicoli alla busta 5»).
2. **Da un Tab in corso** (xlsx a 28 colonne): le righe si ricostruiscono come albero con le stesse regole di segnatura del nucleo.
3. **Da un file d'albero** (CSV/xlsx con le colonne `busta`, `fascicolo`, `titolo`, `estremo remoto`, `estremo recente`, più facoltative). Il formato esatto e un esempio compilato si definiscono nel piano.

**Inventari in PDF o foto — fase 1 (ora):** non c'è lettura dentro l'app. Stefano mi passa il PDF o la foto e io produco il file d'albero, che l'app importa; il risultato è sempre una bozza da controllare (errori di lettura, buste scambiate). **Fase 2 (dopo):** lettura dentro l'app con un modello linguistico via API (chiave personale, internet, avviso sulla riservatezza), progettata a parte quando altri ricercatori vorranno usarla da soli. L'app deve poter ospitare questa funzione senza cambiare il modello dati: l'import produce sempre lo stesso file d'albero.

## 7. Dati e salvataggio
- Modello dati unico: albero con archivio, buste, fascicoli e le 28 colonne per fascicolo, più i valori ereditati.
- **Salvataggio automatico** nel browser e **file di lavoro** (`.json`) da salvare e riaprire; il file di lavoro è l'unica copia che conta.
- **Esportazione** xlsx identica per formato a un Tab normale. La prova di accettazione è che Tabor Limae lo legge senza avvisi di struttura.

## 8. Dipendenze e ordine di lavoro
1. Piano `2026-12-07-previsione-impatto.md` (riconciliazione, anagrafe del portale nel nucleo): serve ai quasi-doppioni e ai suggerimenti dal portale.
2. Nucleo: separare dalla interfaccia di Tabor Limae ciò che serve anche alla schedatura (conversione di un nome in «Cognome, Nome», controllo di una riga, vocabolari, lista dei luoghi).
3. Schedatura, in questo ordine: modello dati + export; albero e scheda; casella dei nomi; regesto a modello (Modena); ereditarietà; import (Tab in corso, file d'albero); la parte di salvataggio.
4. Fase 1 degli inventari (con me) in parallelo, quando l'import del file d'albero esiste.
5. Fase 2 (API) solo dopo uso reale.

## 9. Cosa non sappiamo
- Se altri ricercatori useranno l'app da soli e quando (decide la fase 2 e la distribuzione del file).
- Se i modelli di regesto di altri archivi sono altrettanto regolari di Modena; vanno visti uno per uno.
- Quanti nomi del titolo sono proposti bene dalla ricerca automatica delle maiuscole: da misurare sui Tab reali prima di fissare la regola.
- Il nome dell'app.

## 10. Lasciato al costruttore
Struttura delle cartelle e seconda voce di compilazione nel progetto (stesso repository, secondo ingresso Vite, o repository a parte); schermate di dettaglio; combinazioni di tasti; formato preciso del file di lavoro e del file d'albero; come si ordinano i suggerimenti a parità di vicinanza.
