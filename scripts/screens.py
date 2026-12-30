from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os
base=Path(__file__).resolve().parent.parent
out=base/'UI-UX'/'screens'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    page=browser.new_page(viewport={'width':1440,'height':960},device_scale_factor=1)
    page.set_default_timeout(4000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.goto((base/'Relay.html').as_uri())
    page.wait_for_timeout(180)
    assert not errors,errors
    def click(sel):
        page.locator(sel).first.click()
        if sel.startswith('[data-page='):
            # The view transition replaces the navigation and the panels asynchronously.
            page.locator('nav '+sel+'[aria-current="page"]').wait_for(state='visible')
            page.evaluate("Promise.allSettled(document.getAnimations().map(a=>a.finished))")
    def snap(name):
        page.mouse.move(0,0)
        page.evaluate("document.fonts.ready")
        page.wait_for_timeout(630)
        page.screenshot(path=str(out/(name+'.png')),full_page=True)
    assert page.locator('.row').count()==9
    snap('inbox')
    click('#mode')
    snap('setup')
    click('#close')
    click('[data-filter="review"]')
    assert page.locator('.row').count()==4
    click('#json')
    assert sorted(json.loads(page.locator("pre").inner_text()))==['category','confidence','reason']
    click('[data-id="sample-3"]')
    assert not page.locator('#category').input_value()
    assert page.locator('.warning').is_visible()
    snap('safety')
    click('[data-id="sample-2"]')
    page.select_option('#category','Requests')
    click('#decision summary')
    page.fill('#note','Direct question without a deadline.')
    click('#mode')
    click('#configure .primary')
    assert page.input_value('#category')=='Requests' and page.input_value('#note')=='Direct question without a deadline.'
    click('#decision .primary')
    assert page.locator('.row').count()==3
    page.reload()
    click('[data-page="activity"]')
    assert 'Updates → Requests' in page.locator('.log').inner_text()
    snap('activity')
    click('#replay')
    assert '10 duplicate' in page.locator('#notice').inner_text()
    click('[data-page="inbox"]')
    click('[data-filter="labeled"]')
    assert page.locator('.row').count()==6
    click('[data-id="sample-5"]')
    click('#edit')
    page.select_option('#category','Updates')
    click('#decision .primary')
    assert page.locator('.saved').inner_text().startswith('Updates')
    assert '99.9%' not in page.locator('.row:has([data-id="sample-5"])').inner_text()
    click('[data-page="activity"]')
    assert 'Important → Updates' in page.locator('.log').inner_text()
    click('#reset')
    click('#try')
    page.select_option('#runmode','manual')
    click('#sample button')
    assert not page.locator('#json').count()
    page.select_option('#category','Important')
    click('#decision .primary')
    assert page.locator('.row').count()==10
    for mode,count in [('assisted',9),('manual',9),('automatic',4)]:
        click('#mode')
        click('[name=mode][value='+mode+']')
        click('#configure .primary')
        click('#reset')
        click('[data-filter="review"]')
        assert page.locator('.row').count()==count
    page.reload()
    page.focus('[data-filter="review"]')
    page.keyboard.press('Enter')
    assert page.evaluate("document.activeElement.dataset.filter")== 'review'
    page.focus('.openMail[data-id="sample-1"]')
    page.keyboard.press('Enter')
    assert page.evaluate('document.activeElement.id')=='category'
    click('[data-filter="all"]')
    for w in (1366,1100,980,835,768,390,360):
        page.set_viewport_size({'width':w,'height':844})
        for p in ('alerts','activity','inbox'):
            click('[data-page="'+p+'"]')
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),(w,p)
        if w==390:
            snap('mobile-inbox')
            click('[data-id="sample-1"]')
            snap('mobile-review')
            click('#back')
            click('[data-id="sample-9"]')
            click('#back')
            assert page.evaluate('document.activeElement.dataset.id')=='sample-9'
    assert not errors,errors
    browser.close()
    print('All mail, review, saved label edits, manual and assisted modes, reset, replay, injection and mobile checks passed.')
