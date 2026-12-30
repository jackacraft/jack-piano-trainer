"""Plays the whole app with a simulated USB piano: every lesson, then several days of practice on one piece.

    npm start                                          (in another terminal)
    pip install playwright && playwright install chromium
    python3 tests/browser/run.py [http://localhost:8000/] [piece id] [days]
"""
import datetime, pathlib, sys
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8000/'
PIECE = sys.argv[2] if len(sys.argv) > 2 else 'moonlight'
DAYS = int(sys.argv[3]) if len(sys.argv) > 3 else 2
CHROME = '/usr/bin/google-chrome' if pathlib.Path('/usr/bin/google-chrome').exists() else None
PIANO = '''(() => { const inp = {id: '1', name: 'Simulated piano', state: 'connected', onmidimessage: null}, acc = {inputs: new Map([['1', inp]]), outputs: new Map(), onstatechange: null};
window.__inp = inp; navigator.requestMIDIAccess = async () => acc; window.__send = (b, t) => inp.onmidimessage?.({data: new Uint8Array(b), timeStamp: t || performance.now()});
window.__note = (m, t) => { __send([0x90, m, 80], t); setTimeout(() => __send([0x80, m, 0]), 60); }; })()'''

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required'])
    page = browser.new_page(viewport={'width': 390, 'height': 780}); errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script(PIANO); page.add_init_script(pathlib.Path(__file__).with_name('bot.js').read_text())
    start = datetime.datetime(2027, 1, 4, 9); page.clock.install(time=start); page.goto(URL); page.wait_for_selector('.choose')
    page.evaluate('id => { pianoTrainer.input.midi.start(); pianoTrainer.setGoal(id); }', PIECE)
    for d in range(DAYS):
        page.clock.set_system_time(start + datetime.timedelta(days=d)); page.evaluate("pianoTrainer.go('today')"); page.wait_for_timeout(150)
        print(f'Day {d + 1}:', page.inner_text('.plan ol').replace('\n', ' / ')); page.click('button.big'); page.wait_for_timeout(100); cards = page.evaluate('bot(15000)')
        if not page.query_selector('.summary'): page.click('.icon >> nth=0'); page.wait_for_timeout(100)
        print(f'   {len(cards)} steps.', page.inner_text('.summary').replace('\n', ' ')); page.click('text=Done')
    ids = page.evaluate("import(new URL('js/data/course.js', location.href)).then(m => m.LESSONS.map(l => l.id))"); done = []
    for i in ids:
        page.evaluate(f'delete pianoTrainer.store.data.lessons[{i}]; pianoTrainer.openLesson({i})'); page.wait_for_timeout(80); page.evaluate('bot(25000)')
        if page.evaluate(f'pianoTrainer.store.data.lessons[{i}]?.skipped === undefined && !!pianoTrainer.store.data.lessons[{i}]'): done.append(i)
        else: page.click('.lesson .icon')
    print(f'{len(done)} of {len(ids)} lessons finished by playing them.', 'Missing: ' + str(sorted(set(ids) - set(done))) if len(done) < len(ids) else '')
    print('Page errors:', errors or 'none'); browser.close(); sys.exit(bool(errors) or len(done) < len(ids))
