"""Verifica che dist/index.html funzioni aperto da file:// (doppio clic), senza server.
Uso: python3 scripts/verifica-doppio-clic.py <file.xlsx di prova> [cartella di uscita]
Apre la pagina in WebKit senza finestra, carica il file (modalità «Correggi», quella di default), scarica il risultato e
controlla che non ci siano errori di pagina."""
import sys, pathlib
from playwright.sync_api import sync_playwright

xlsx = sys.argv[1]
uscita = pathlib.Path(sys.argv[2] if len(sys.argv) > 2 else '/tmp')
pagina = pathlib.Path(__file__).resolve().parent.parent / 'dist' / 'index.html'
assert pagina.exists(), 'manca dist/index.html: esegui npm run build'
with sync_playwright() as p:
    b = p.webkit.launch()
    pg = b.new_page(viewport={'width': 1280, 'height': 900})
    errori = []
    pg.on('pageerror', lambda e: errori.append(str(e)))
    pg.on('console', lambda m: errori.append(m.text) if m.type == 'error' else None)
    pg.goto(pagina.as_uri())
    pg.set_input_files('input[type=file] >> nth=0', xlsx)
    pg.get_by_role('button', name='Analizza').click()
    pg.wait_for_selector('[data-passo=previsione]', state='attached', timeout=180000)
    pg.locator('summary', has_text='Dettagli').first.click()  # la riga di copertura sta nel riquadro, chiuso di default
    testo = pg.inner_text('body')
    assert 'campi senza alcun controllo' in testo.lower(), 'manca la riga di copertura nella pagina'
    pg.locator("[data-fuoco='passo|scarico']").click()  # il download sta nell'ultimo passo della revisione
    with pg.expect_download(timeout=120000) as d:
        pg.get_by_role('button', name='Scarica il file corretto').click()
    d.value.save_as(uscita / 'corretto-da-file.xlsx')
    print('OK scaricato', d.value.suggested_filename, '| errori:', errori)
    b.close()
    sys.exit(1 if errori else 0)
