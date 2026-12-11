# Tabor Limae: riferimento al portale, nucleo condiviso, previsione d'impatto

Stato: **bozza da approvare** (7/12/2026). Nessun codice scritto.

## 1. Intento e perché

I fogli Tab sono compilati a mano da un ricercatore per archivio. Ne nascono difformità e refusi, ed è lunga e laboriosa. Tabor Limae normalizza i fogli prima che vadano a Hyperborea, che li importa in Arianna. In un secondo momento una app di **schedatura** permetterà al ricercatore di compilare con pochi clic, seguendo l'albero archivio > busta > fascicolo, con regole e vocabolari controllati. Allora il normalizzatore diventerà un controllo finale.

Finora le regole vengono dalla Guida alla compilazione. Il portale pubblicato è un dato in più, e ha permesso di scoprire che non coincide con la Guida né con i nostri file. Questo progetto fa del portale una **fonte di prova** (cosa esiste, come l'import ha trattato i dati), da usare con senso critico.

## 2. Obiettivi, non-obiettivi, anti-obiettivi

**Obiettivi**
- Una fotografia datata e riproducibile del portale, con relazioni e ruoli.
- Una ricostruzione portale → Tab (28 colonne) e una controprova su Modena, Torino, Napoli e Bologna, i quattro archivi di cui abbiamo file e esito.
- Per ogni file, una **previsione d'impatto** prima dell'invio.
- Un nucleo (regole, vocabolari, validatore, anagrafe) usabile da Tabor Limae e, poi, dalla schedatura.
- Per gli archivi già online, un elenco di correzioni per Hyperborea.

**Non-obiettivi (ora)**
- La schedatura: qui solo i requisiti che il nucleo deve soddisfare.
- Il CSV di import: servono le intestazioni esatte di Hyperborea.
- Modificare qualcosa sul portale (sola lettura).

**Anti-obiettivi**
- Uno strumento che «segue il portale» copiandone gli errori, o che «segue la Guida» creando doppioni.
- Riscrivere forme storiche legittime (archivi del Cinque e Seicento).
- Previsioni presentate come certe quando non sono state verificate.

## 3. Vincoli

- Sola lettura sul portale, richieste moderate (circa 20 schede per richiesta, pausa tra richieste).
- Niente .dmg; l'app resta un file singolo.
- Italiano con accenti.
- Il portale è un'anteprima in bozza e può cambiare: ogni fotografia porta la data.

## 4. Approcci considerati

| | Descrizione | Costo |
|---|---|---|
| A | Prima il normalizzatore, poi la schedatura copiandone le regole | Due copie delle regole che divergono |
| **B** | **Nucleo condiviso, due applicazioni sopra** | Serve l'anagrafe, ma serve comunque alla previsione |
| C | Prima la schedatura | Contro l'ordine voluto; i fogli già compilati restano senza strumento |

**Scelta di Stefano: B.** `src/core` è già indipendente dall'interfaccia.

## 5. Il disegno

### 5.1 Fotografia del portale
Uno script legge `getNode(id)` per ogni scheda (campi, entità collegate con ruolo, percorso, immagini) e `getTreeOfItems` per l'albero. Salva un insieme di file JSON con data, versione e conteggi. Indipendente dall'app. Circa 11.400 nodi, un quarto d'ora.

### 5.2 Ricostruzione portale → Tab
Mappa campo → colonna: `numerazione_index` e percorso → segnatura; `intitolazione` → titolo; `estremo_remoto/recente`; tipologie e supporto; consistenza e numerazione; `descrizione_interna` (senza HTML) → regesto; ruoli delle entità → persone, luoghi (conservazione, produzione, citati), soggetti, soggettario; `lingua`; immagini. **Perdite note**: l'ordine nelle celle (il portale ordina alfabeticamente), la differenza tra «Persone citate» e «Personaggi indicizzati», foglio e riga di origine.

### 5.3 Controprova
Per i quattro archivi con file: confronto cella per cella tra il file e il Tab ricostruito, per colonna. Ogni differenza ha una causa classificata (spazi, separatori, fusioni di schede, HTML, modifiche successive del ricercatore o di Hyperborea). L'esito dice **quali parti dell'import sappiamo prevedere**. Dove la concordanza è bassa, la previsione corrispondente non viene presentata come attendibile.

### 5.4 Riconciliazione delle entità
Ogni nome del file (persona, luogo, organizzazione, materia) riceve una classe: **identico** a un'entità esistente; **uguale a meno di** spazi, maiuscole o accenti; **simile** (distanza piccola); **nuovo**. Regola per le divergenze tra portale e Guida, per categoria:
- errore di compilazione (spazi, separatori, refusi nei vocabolari): si corregge;
- forma divergente ma già presente nel portale (es. «Tribunale dell'Inquisizione di Bologna»): **si segnala, non si riscrive**, finché non c'è una decisione per quella categoria;
- forma storica anomala: si segnala.

La forma più frequente nel portale non conta come prova di correttezza.

### 5.5 Previsione d'impatto
Per ogni file: schede nuove; entità che si collegano a esistenti; entità nuove (elenco); quasi-doppioni di esistenti (coppie); segnature già presenti nel portale; voci fuori vocabolario. Ogni numero indica se la parte dell'import da cui dipende è stata verificata dalla controprova.

### 5.6 Uscite
- **Archivio nuovo**: Excel pulito + previsione.
- **Archivio già online**: Hyperborea correggerebbe dal gestionale, non con un nuovo import (da confermare, punto 5 della bozza email). Quindi: elenco di correzioni per scheda (link, campo, valore attuale, valore proposto, tipo: correzione di campo o unione di entità).

### 5.7 Requisiti per la schedatura (non costruita ora)
Anagrafe interrogabile per suggerimenti; albero archivio > busta > fascicolo letto dal portale; validatore per singola riga; niente dipendenze dall'interfaccia.

## 6. Cosa non sappiamo
- Cosa fa Hyperborea con un archivio già online (sostituisce, aggiunge, aggiorna).
- Se la versione sul portale è più recente dei nostri file o corretta da Hyperborea (es. «Zakynthos (Zante; Zacinto)»).
- Le intestazioni esatte del CSV.
- Se il confronto per nome vale anche per le materie (due «Clero» identici dicono di no).

## 7. Ordine di lavoro
1. Fotografia del portale e ricostruzione.
2. Controprova sui quattro archivi: relazione con cosa sappiamo prevedere.
3. Anagrafe nel nucleo, riconciliazione e previsione in Tabor Limae.
4. Elenco correzioni per Hyperborea.

## 8. Lasciato al costruttore
Formato dei file della fotografia; metrica di «simile»; interfaccia delle nuove schermate; dove tenere la fotografia (non nel repository se pesante).
