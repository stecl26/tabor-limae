#!/usr/bin/env python3
"""Prova nel browser come un utente alla prima visita, senza finestra visibile (WebKit).

Uso: npm run build && python3 scripts/prova-utente.py
Genera da sé i file xlsx di prova (con exceljs) in una cartella temporanea. Esce con 1 se c'è un DIFETTO.
Pensato per il PC: telefono e VoiceOver non sono coperti.
"""
import os, re, subprocess, sys, tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright

RADICE = Path(__file__).resolve().parent.parent
PAGINA = (RADICE / 'dist' / 'index.html').as_uri()
difetti = []


def verifica(nome, ok, dettaglio=''):
    print(('OK       ' if ok else 'DIFETTO  ') + nome + ('' if ok else f'  → {dettaglio}'))
    if not ok:
        difetti.append(nome)


GENERA = r"""
const ExcelJS = require('exceljs'); const fs = require('fs');
const H = ['Segnatura','Altra segnatura','Titolo','Estremo remoto','Estremo recente','definizione.tipologia','Supporto (materiale)','dimensioni/altezza','dimensioni/larghezza','tipo di numerazione','Numerazione','epoca numerazione','consistenza.quantità','consistenza.unitàMisura','Tipologia documentaria','Regesto o descrizione sintetica ','Persone citate o indicizzate','Luogo di conservazione','Luogo di produzione (data topica)','Luoghi citati o indicizzati','Soggetto produttore','Soggetti citati o indicizzati','Soggettario','Eventi','Note libere','Lingua','Manifest IIIF','Identificativo immagine o cartella'];
const r = (o) => H.map((h) => o[h] ?? '');
(async () => {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Tab'); ws.addRow(H);
  [r({Segnatura:'b. 1',Titolo:'Processo','Estremo remoto':'09/01/1625','Estremo recente':'1626',Lingua:'Italiano|Latino',Soggettario:'Amminisrazione','Luogo di conservazione':'Archivio di Stato di Modena','Persone citate o indicizzate':'Rossi, Mario ; Narro , Giovanni'}),
   r({Segnatura:'b. 2',Titolo:'Atti','Estremo remoto':'Marzo 1644','Luogo di conservazione':'Archivio di Stato di Modena','Luoghi citati o indicizzati':'Fiorenza; Modena'}),
   r({Segnatura:'b. 3',Titolo:'Atti','Estremo remoto':'XVII sec.'}),
   r({Segnatura:'b. 4',Titolo:' Lettere ','Estremo remoto':'1644-1650','Soggetto produttore':'Inquisizione di bologna'}),
   r({Segnatura:'',Titolo:'Senza segnatura','Estremo remoto':'31/02/1650'}),
   r({Segnatura:'b. 6',Titolo:'X','Estremo remoto':'boh','Estremo recente':'1600'})].forEach((x) => ws.addRow(x));
  await wb.xlsx.writeFile(process.argv[1] + '/buono.xlsx');
})();
"""
GENERA_IN_PARTE = r"""
const ExcelJS = require('exceljs'); const fs = require('fs');
const H = ['Segnatura','Titolo','Estremo remoto'];
(async () => {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Tab'); ws.addRow(H);
  for (const s of ['B. 1, fasc. 1','B. 1, fasc. 2','B. 2, fasc. 1','B. 2, fasc. 2']) ws.addRow([s, 'Atti', 'XVII sec.']);
  await wb.xlsx.writeFile(process.argv[1] + '/in-parte.xlsx');
})();
"""

LEGGI = r"""
const ExcelJS = require('exceljs');
(async () => { const wb = new ExcelJS.Workbook(); await wb.xlsx.readFile(process.argv[1]);
  const ws = wb.worksheets[0]; const out = [];
  ws.eachRow((row, n) => { if (n > 1) out.push([row.getCell(1).text, row.getCell(4).text, row.getCell(5).text]); });
  console.log(JSON.stringify(out)); })();
"""


def node(codice, *arg):
    return subprocess.run(['node', '-e', codice, *arg], cwd=RADICE, capture_output=True, text=True, check=True).stdout


def nuova(p, w=1280, h=900):
    b = p.webkit.launch()
    pg = b.new_page(viewport={'width': w, 'height': h}, accept_downloads=True)
    pg.errori = []
    pg.on('pageerror', lambda e: pg.errori.append(str(e)[:200]))
    pg.on('console', lambda m: pg.errori.append(m.text[:200]) if m.type == 'error' else None)
    pg.goto(PAGINA)
    pg.wait_for_timeout(600)
    return b, pg


def analizza(pg, file, *altri):
    pg.set_input_files('#file-tab', [str(file), *map(str, altri)])
    pg.get_by_role('button', name='Analizza').click()
    pg.wait_for_selector('[data-passo=previsione]', state='attached', timeout=120000)
    pg.wait_for_timeout(300)


def passo(pg, nome):
    pg.locator(f'[data-passo={nome}]').first.click()
    pg.wait_for_timeout(350)


def decisi(pg):
    m = re.search(r'(\d+) di (\d+) casi? decisi?', pg.inner_text('body'))
    return (int(m.group(1)), int(m.group(2))) if m else None


with tempfile.TemporaryDirectory() as cartella:
    node(GENERA, cartella)
    buono = Path(cartella) / 'buono.xlsx'
    with sync_playwright() as p:
        # 1. «Per busta»: con segnature in minuscolo la griglia mostra le buste con casi
        b, pg = nuova(p)
        analizza(pg, buono)
        passo(pg, 'buste')
        buste = pg.locator('.rev-busta').count()
        verifica('«Per busta» mostra le buste con casi (b. 1, b. 4, b. 6 e «senza busta»)', buste >= 4, f'ne mostra {buste}')
        verifica('la barra laterale e la pagina concordano (nessuna busta «senza casi» che ne abbia)',
                 'buste senza casi' not in pg.inner_text('body') or buste >= 4)
        b.close()

        # 2. «Esempi» in «Per tipo»
        b, pg = nuova(p)
        analizza(pg, buono)
        passo(pg, 'tipi')
        prima = len(pg.inner_text('body'))
        pg.get_by_text('Esempi').first.click()
        pg.wait_for_timeout(300)
        verifica('«Esempi» si apre e aggiunge del testo', len(pg.inner_text('body')) > prima)

        # 3. «Seleziona tutti» + «Accetta i selezionati» (primo tipo con casi)
        pg.get_by_role('button', name='Apri').first.click()
        pg.wait_for_timeout(300)
        prima_dec = decisi(pg)
        pg.get_by_role('button', name='Seleziona tutti', exact=True).click()
        pg.get_by_role('button', name='Accetta i selezionati').click()
        pg.wait_for_timeout(400)
        dopo = decisi(pg)
        verifica('«Seleziona tutti» e «Accetta i selezionati» fanno salire i casi decisi',
                 prima_dec is not None and dopo is not None and dopo[0] > prima_dec[0], f'{prima_dec} → {dopo}')
        verifica('nessun errore di pagina durante le scelte', not pg.errori, str(pg.errori))
        b.close()

        # 4. i tre file del menu «Altri file da scaricare» e il file corretto
        b, pg = nuova(p)
        analizza(pg, buono)
        passo(pg, 'scarico')
        for etichetta, estensione in [('Con le correzioni evidenziate', '.xlsx'), ('Rapporto completo', '.xlsx'), ('Elenco delle località', '.csv')]:
            voce = pg.locator('button', has_text=re.compile(etichetta)).first
            if not voce.is_visible():
                pg.get_by_role('button', name='Altri file da scaricare').click()
            with pg.expect_download() as d:
                voce.click()
            f = Path(cartella) / ('scarico-' + re.sub(r'\W', '', etichetta) + estensione)
            d.value.save_as(f)
            verifica(f'«{etichetta}» scarica un file {estensione} non vuoto', f.stat().st_size > (20 if estensione == '.csv' else 200) and d.value.suggested_filename.endswith(estensione), d.value.suggested_filename)
            if estensione == '.csv':
                verifica('il CSV delle località ha l’intestazione e le righe', len(f.read_text(encoding='utf-8-sig').strip().splitlines()) >= 2)
        with pg.expect_download() as d:
            pg.get_by_role('button', name='Scarica il file corretto').click()
        corretto = Path(cartella) / 'corretto.xlsx'
        d.value.save_as(corretto)
        import json
        righe = json.loads(node(LEGGI, str(corretto)))
        verifica('il file corretto ha la segnatura «B. 1» (non «b. 1»)', righe and righe[0][0] == 'B. 1', str(righe[:1]))
        verifica('il file corretto ha la data «1625-01-09» (da 09/01/1625)', righe and righe[0][1] == '1625-01-09', str(righe[:1]))
        verifica('l’intervallo 1644-1650 è distribuito in 1644 e 1650', len(righe) > 3 and righe[3][1:] == ['1644', '1650'], str(righe[3:4]))
        b.close()

        # 5. bozza: «accetta» sull'intervallo e ripresa
        b, pg = nuova(p)
        analizza(pg, buono)
        passo(pg, 'tipi')
        riga = pg.locator('li', has_text='Intervallo di anni').first
        riga.get_by_role('button', name='Apri').click()
        pg.wait_for_timeout(300)
        pg.get_by_role('button', name='Seleziona tutti', exact=True).click()
        pg.get_by_role('button', name='Accetta i selezionati').click()
        pg.wait_for_timeout(400)
        passo(pg, 'scarico')
        with pg.expect_download() as d:
            pg.get_by_role('button', name='Salva bozza').click()
        bozza = Path(cartella) / 'prova.bozza.xlsx'
        d.value.save_as(bozza)
        b.close()
        b, pg = nuova(p)
        analizza(pg, buono, bozza)
        passo(pg, 'tipi')
        verifica('ripresa dalla bozza: «Intervallo di anni» non torna tra i casi da decidere',
                 pg.locator('li', has_text='Intervallo di anni').locator('text=da decidere').count() == 0)
        b.close()

        # 6. «Solo controllo»: il testo non dice «già nel file»
        b, pg = nuova(p)
        pg.set_input_files('#file-tab', str(buono))
        pg.locator('#solo-controllo').check()
        pg.get_by_role('button', name='Analizza').click()
        pg.wait_for_selector('[data-passo=previsione]', state='attached', timeout=120000)
        verifica('«Solo controllo»: la Panoramica dice «da applicare», non «già nel file»',
                 'da applicare' in pg.inner_text('body').split('Scegli come lavorare')[0] and 'sicure già nel file' not in pg.inner_text('body').split('Scegli come lavorare')[0])
        b.close()

        # 7. «in parte (N di M)»: l'etichetta non va a capo una parola per riga (schermo largo: la regola vale da 62 rem)
        from_xlsx = Path(cartella) / 'in-parte.xlsx'
        node(GENERA_IN_PARTE, cartella)
        for larghezza in (1280, 1440):
            b, pg = nuova(p, larghezza)
            analizza(pg, from_xlsx)
            passo(pg, 'buste')
            pg.locator("[data-fuoco='busta|\"B. 1\"']").click()
            pg.wait_for_timeout(300)
            pg.locator('[data-fuoco=seleziona-tutti]').click()
            pg.locator('[data-fuoco="sel|accetta"]').click()
            pg.wait_for_timeout(400)
            e = pg.locator('.stato.in-parte').first
            alt = e.bounding_box()['height'] if e.count() else None
            verifica(f'«in parte» sta su una riga a {larghezza} px', alt is not None and alt < 40, f'altezza {alt}')
            b.close()

        # 8. File non validi: un messaggio chiaro, nessuna revisione, e poi un file buono riparte
        b, pg = nuova(p)
        for nome, contenuto, atteso in [('a.txt', b'ciao', 'deve essere un .xlsx'), ('vuoto.xlsx', b'', 'vuoto'),
                                        ('rotto.xlsx', b'PK\x03\x04garbage' * 50, 'Non riesco a leggere'), ('vecchio.xls', b'\xd0\xcf\x11\xe0' + b'0' * 200, 'deve essere un .xlsx')]:
            f = Path(cartella) / nome
            f.write_bytes(contenuto)
            pg.set_input_files('#file-tab', str(f))
            pg.wait_for_timeout(300)
            if not pg.get_by_role('button', name='Analizza').is_disabled():
                pg.get_by_role('button', name='Analizza').click()
                pg.wait_for_timeout(1500)
            verifica(f'file non valido «{nome}»: messaggio chiaro e nessuna revisione',
                     atteso in pg.inner_text('#stato') and pg.locator('.rev-guscio').count() == 0, pg.inner_text('#stato')[:80])
        analizza(pg, buono)
        verifica('dopo i file non validi, un file buono riparte', decisi(pg) is not None)
        verifica('nessun errore di pagina con i file non validi', not pg.errori, str(pg.errori[:1]))
        b.close()

        # 9. Inglese: nessun passo della revisione conserva testo italiano
        b, pg = nuova(p)
        pg.get_by_role('button', name='EN', exact=True).click()
        pg.set_input_files('#file-tab', str(buono))
        pg.locator('button.primario').first.click()
        pg.wait_for_selector('[data-passo=previsione]', state='attached', timeout=120000)
        IT = re.compile(r'\b(della|delle|nel|nella|casi|caso|decidere|scegli|tutti|nessun|ancora|dopo|prima|sotto)\b', re.I)
        residui = set()
        for passo_ in ('panoramica', 'luogo', 'tipi', 'buste', 'previsione', 'scarico'):
            passo(pg, passo_)
            residui |= {m.lower() for m in IT.findall(re.sub(r'«[^»]*»', '', pg.inner_text('.rev-guscio')))}
        verifica('inglese: nessuna parola italiana nei passi della revisione', not residui, str(sorted(residui)))
        b.close()

print()
print('TUTTO OK' if not difetti else f'{len(difetti)} DIFETTI: ' + '; '.join(difetti))
sys.exit(1 if difetti else 0)
