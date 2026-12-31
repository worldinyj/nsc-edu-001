"""Local browser smoke, requires Python playwright and installed Chromium."""
import os, socket, subprocess, time, urllib.request
from playwright.sync_api import sync_playwright
from pathlib import Path

root = Path(__file__).resolve().parents[1]
key = 'local-browser-fixture-key-123456'
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
base = f'http://127.0.0.1:{port}'
env = dict(os.environ, NODE_ENV='test', RELEASE_PROFILE='local', STORAGE_MODE='memory', CATALOG_MODE='snapshot', ENABLE_CONTENT_ADMIN='false', TEACHER_KEY=key, PUBLIC_ORIGIN=base, PORT=str(port), ALLOW_FIREBASE_CLOUD='false')
child = subprocess.Popen(['node', 'src/server.mjs'], cwd=root, env=env, stdout=subprocess.DEVNULL)
try:
    for i in range(100):
        try:
            with urllib.request.urlopen(base+'/healthz', timeout=.5) as r:
                if r.status == 200: break
        except OSError: time.sleep(.1)
    else: raise RuntimeError('Server not ready')
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), args=['--no-sandbox'])
        teacher = browser.new_page(viewport={'width':1280,'height':800})
        guest = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True)
        errors=[]
        for page in [teacher,guest]: page.on('pageerror', lambda e: errors.append(str(e)))
        teacher.goto(base); teacher.get_by_label('강사 키').fill(key)
        teacher.locator('select option').first.wait_for(state='attached')
        teacher.get_by_role('button',name='시연 세션 만들기').click()
        teacher.get_by_role('button',name='질문 열기').wait_for()
        code=teacher.locator('a',has_text='참가 링크 열기').get_attribute('href').split('code=')[1]
        teacher.get_by_role('button',name='투사 화면 열기').click()
        href=teacher.locator('a',has_text='전용 투사 화면 열기').get_attribute('href')
        projector=browser.new_page(viewport={'width':1280,'height':720}); projector.on('pageerror',lambda e:errors.append(str(e)))
        projector.goto(base+href); projector.get_by_text('참가 코드 '+code,exact=False).wait_for()
        guest.goto(base+'/?code='+code); guest.get_by_role('button',name='안내에 동의하고 입장').click()
        guest.get_by_text('참가 코드 '+code,exact=False).wait_for()
        teacher.get_by_role('button',name='질문 열기').click()
        guest.locator('button.option').first.click(); guest.get_by_role('button',name='선택 제출').click()
        guest.get_by_text('접수 완료: A').wait_for()
        teacher.get_by_role('button',name='투표 마감').click(); teacher.get_by_role('button',name='결과 공개').click()
        projector.get_by_text('1차 결과 · 1명').wait_for()
        assert guest.evaluate('document.documentElement.scrollWidth <= innerWidth')
        assert projector.evaluate('document.documentElement.scrollWidth <= innerWidth')
        guest.goto(base+'/coverage'); guest.get_by_label('집계 JSON 파일',exact=False).wait_for()
        assert not errors, errors
        print('PASS: teacher, mobile guest vote, projector result, coverage label, viewport and JS errors')
        browser.close()
finally:
    child.terminate()
    try: child.wait(timeout=8)
    except subprocess.TimeoutExpired: child.kill(); child.wait()
