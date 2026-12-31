"""Local Chromium smoke test. Requires Python playwright and Chromium executable."""
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
PORT = 19383
BASE = f'http://127.0.0.1:{PORT}'
KEY = 'local-browser-test-key-123'

def main():
    proc = subprocess.Popen(['node','src/server.mjs'], cwd=ROOT, env={**os.environ,'STORAGE_MODE':'memory','PORT':str(PORT),'PUBLIC_ORIGIN':BASE,'TEACHER_KEY':KEY}, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(100):
            try:
                with urllib.request.urlopen(BASE, timeout=1):
                    break
            except OSError:
                time.sleep(.1)
        else:
            raise RuntimeError('Server failed to start')
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'), headless=True, args=['--no-sandbox'])
            try:
                tc = browser.new_context(accept_downloads=True)
                teacher = tc.new_page()
                teacher.goto(BASE)
                teacher.get_by_label('강사 키').fill(KEY)
                teacher.get_by_role('button',name='시연 세션 만들기').click()
                expect(teacher.get_by_role('button',name='질문 열기')).to_be_visible(timeout=15000)
                link = teacher.get_by_role('link',name='참가 링크 열기').get_attribute('href')
                expect(teacher.get_by_alt_text('참가 QR 코드')).to_be_visible()
                teacher.get_by_role('button',name='투사 화면 열기').click()
                proj_link = teacher.get_by_role('link',name='전용 투사 화면 열기').get_attribute('href')
                proj = browser.new_context().new_page()
                proj.goto(BASE+proj_link)
                expect(proj.get_by_alt_text('참가 QR 코드')).to_be_visible()
                expect(proj.get_by_role('button',name='질문 열기')).to_have_count(0)
                guests = []
                for _ in range(3):
                    gc = browser.new_context(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
                    page = gc.new_page()
                    page.goto(link)
                    page.get_by_role('button',name='안내에 동의하고 입장').click()
                    expect(page.get_by_role('button',name='이 기기에서 나가기')).to_be_visible()
                    guests.append((gc,page))
                teacher.get_by_role('button',name='질문 열기').click()
                for gc,page in guests:
                    choice = page.locator('button.option').nth(1)
                    expect(choice).to_be_visible(timeout=10000)
                    choice.click()
                    page.get_by_role('button',name='선택 제출').click()
                    expect(page.get_by_text('접수 완료: B')).to_be_visible()
                gc,page = guests[0]
                page.reload()
                expect(page.get_by_text('접수 완료: B')).to_be_visible()
                gc.set_offline(True)
                expect(page.get_by_text('연결 복구 중',exact=False)).to_be_visible(timeout=10000)
                gc.set_offline(False)
                expect(page.locator('#notice')).to_have_text('',timeout=10000)
                expect(page.get_by_text('접수 완료: B')).to_be_visible()
                teacher.get_by_role('button',name='투표 마감').click()
                teacher.get_by_role('button',name='결과 공개').click()
                expect(proj.get_by_text('B · 3명 · 100%')).to_be_visible(timeout=10000)
                with teacher.expect_download() as info:
                    teacher.get_by_role('button',name='익명 결과 CSV 저장').click()
                download = info.value
                assert '1,1,3,0,3,0' in Path(download.path()).read_text(encoding='utf-8-sig')
                teacher.get_by_role('button',name='해설 공개').click()
                expect(proj.get_by_role('heading',name='해설 및 토론')).to_be_visible(timeout=10000)
                teacher.get_by_role('button',name='재투표').click()
                expect(guests[0][1].locator('button.option').first).to_be_visible(timeout=10000)
                print('PASS: Chromium teacher + projector + 3 mobile viewport guests; QR element, vote, reload, offline/online recovery, result publication, CSV download, explanation, repeat.')
            finally:
                browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=10)

if __name__ == '__main__':
    main()
