"""Offline UI checks for the decision inspector, insights and timed comparison."""
from pathlib import Path
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parent.parent
screens = root / 'UI-UX' / 'screens'
with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport={'width': 1280, 'height': 900}, reduced_motion='reduce')
    page.set_default_timeout(6000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto((root / 'Relay.html').as_uri())
    page.locator('#try').click()
    page.fill('#subject', 'Payment status')
    page.fill('#excerpt', 'Your payment was not received.')
    page.click('#sample button[type=submit]')
    page.click('.inspector summary')
    assert 'Unconfirmed transaction' in page.inner_text('.inspector')
    assert page.input_value('#category') == ''
    page.mouse.move(0, 0)
    page.screenshot(path=str(screens/'decision-inspector.png'), full_page=True)
    page.select_option('#category', 'Updates')
    page.click('#decision button[type=submit]')
    page.click('nav [data-page=insights]')
    assert '1 suggestion reviewed' in page.inner_text('.insights')
    assert '0 inference attempts' in page.inner_text('.insights')
    page.click('.traceExample summary')
    assert 'Agent requested review' in page.inner_text('.traceExample')
    page.mouse.move(0, 0)
    page.locator('#notice.show').wait_for(state='hidden')
    page.screenshot(path=str(screens/'insights.png'), full_page=True)
    for width in (1440, 1024, 900, 800, 768, 412, 375, 320):
        page.set_viewport_size({'width':width,'height':844})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
        assert page.evaluate('document.querySelector("nav").getBoundingClientRect().right<=innerWidth'), width
    page.goto((root / 'Timing-study.html').as_uri())
    page.click('#start')
    page.click('#pause')
    page.click('#actions button')
    assert page.inner_text('#progress') == 'Message 1 of 100'
    # UI-only dry run in ephemeral browser storage. No observations exported.
    for i in range(100):
        page.locator('#actions button').first.click()
    assert 'Observed review times' in page.inner_text('#heading')
    assert '/50 correct' in page.inner_text('#result')
    assert not errors, errors
    browser.close()
print('Inspector, insights, responsive widths and timed study passed in an isolated profile.')
