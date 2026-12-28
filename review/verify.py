"""Run with existing Python Playwright + Chromium. No server or backend required."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright

root = Path(__file__).parent
source = (root / 'index.html').read_text()
shots = []
errors = []
requests = []

def view(width,height=844):
    page.set_viewport_size({"width":width, "height":height})
    page.set_content(source)
    check()

def check():
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), page.viewport_size
    assert page.evaluate("""[...document.querySelectorAll('button, .check')].every(el =>
        !el.offsetWidth || (el.offsetHeight>=44 && el.offsetWidth>=44 && el.scrollWidth<=el.offsetWidth+1))""")

def click(action, key=None):
    selector = f'[data-do="{action}"]' + (f'[data-key="{key}"]' if key is not None else '')
    page.locator(selector).first.click()
    check()

def capture(panel):
    # Keep measured mobile frames in memory, then render side by side.
    page.wait_for_timeout(370)
    shots.append(page.locator('#'+panel).evaluate("""el=>{
      const copy=el.cloneNode(true)
      copy.querySelectorAll("textarea").forEach(t=>t.textContent=el.querySelector("#"+t.id).value)
      copy.querySelectorAll("input").forEach(t=>t.toggleAttribute("checked",el.querySelector("#"+t.id).checked))
      copy.querySelectorAll(".in").forEach(t=>t.classList.remove("in"))
      return copy.outerHTML
    }"""))

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page(offline=True,has_touch=True)
    page.set_default_timeout(3000)
    page.on("pageerror",lambda err:errors.append(str(err)))
    page.on("console",lambda msg:errors.append(msg.text) if msg.type=="error" else None)
    page.on("request",lambda req:requests.append(req.url))
    view(1380,920)
    page.screenshot(path=root/'figures/directions.png',full_page=True)
    click('choose',0)
    click('sample')
    click('save')
    click('ask')
    assert "two moments" in page.locator('#timeline').inner_text()
    click('pin')
    assert page.is_checked("#includeOld")
    click('inspect')
    click('allow')
    assert not page.is_checked('#includeFile')
    page.check('#includeFile')
    click('inspect')
    click('revoke')
    assert not page.locator('#includeFile').count()
    click('import')
    click('load')
    click('files')
    page.wait_for_timeout(770)
    assert page.locator('[data-do=inspect]').count()
    page.emulate_media(reduced_motion="reduce")
    for width in [320,360,390,430,768,1050,1051,1280,1600]:
        view(width)
        click('choose',1)
        click('save')
        assert page.locator('#validation').inner_text()
        page.fill('#note','<i>synthetic</i>'+'x'*145)
        click('save')
        assert not page.locator('i').count()
        page.fill('#question','')
        click('present')
        assert page.locator('#qerror').inner_text()
        page.fill('#question','Which detail matters?')
        click('present')
        assert 'synthetic' not in page.locator('#presentation').inner_text()
        page.keyboard.press('Escape')
        assert page.evaluate('document.activeElement.dataset.do==="present"')
        page.check('#includeNew')
        click('present')
        assert 'synthetic' in page.locator('#presentation').inner_text()
        click('close')
        click('home')
        click('edit')
        click('feeling',2)
        click('sample')
        click('save')
        assert not page.is_checked('#includeNew')
        click('home')
        click('remove')
        if width<=1050: click('tab',1)
        click('ask')
        assert 'one stair note' in page.locator('#timeline').inner_text()
        if width<=1050: click('tab',2)
        click('inspect')
        click('forget')
        click('import')
        click('files')
        click('reset')
        print(f'{width}px passed')
    view(390)
    click("tab",2)
    for test in ['fail','offline']:
        click('import')
        click(test)
        page.wait_for_timeout(770)
        assert 'No changes made' in page.locator('#files').inner_text()
        click('files')
    click('import')
    click('load')
    page.wait_for_timeout(770)
    click('allow')
    assert page.locator('#includeFile').is_visible()
    page.check('#includeFile')
    click('present')
    assert 'Selected excerpt' in page.locator('#presentation').inner_text()
    click('close')
    click('reset')
    page.emulate_media(reduced_motion='reduce')
    page.locator('[data-do=choose]').first.focus()
    page.keyboard.press("Enter")
    assert page.locator('#note').is_visible()
    assert page.evaluate('document.getAnimations().length==0')
    click('home')
    page.emulate_media(reduced_motion='no-preference')
    page.locator('[data-do=choose]').first.tap()
    click('sample')
    capture('brief')
    click('save')
    page.check('#includeOld')
    page.check('#includeNew')
    capture('brief')
    click('present')
    capture('presentation')
    click('close')
    click('outcome')
    click('answered')
    assert 'marked answered' in page.locator('#brief').inner_text()
    click('outcome')
    click('outcome')
    click('open')
    assert 'Kept open' in page.locator('#brief').inner_text()
    page.emulate_media(reduced_motion="reduce")
    view(1230,800)
    page.locator('body').evaluate("""(body,shots)=>{
      const symbol=body.querySelector('svg').outerHTML;
      body.innerHTML=symbol+'<div class="sheet">'+shots.map((s,i)=>
        '<div><h3>'+['01　Capture','02　Choose','03　Preview'][i]+'</h3>'+s+'</div>').join('')+'</div>'
      }""",shots)
    page.add_style_tag(content="""
      body {padding:24px 0}.sheet{display:flex;justify-content:center;gap:32px}
      .sheet>div{width:362px}.sheet .panel,.sheet .solo{margin:0;min-height:665px}
      .sheet h2{font-size:35px}.sheet .pad{padding:20px 22px 23px}
      .sheet .bar{padding-left:22px;padding-right:22px}.sheet h3{margin:0 0 14px}
      .sheet .solo{padding:22px}.sheet input{pointer-events:none}
    """)
    page.screenshot(path=root/'figures/visit.png',full_page=True)
    assert not errors,errors
    assert not requests,requests
    print('Keyboard, touch, privacy, offline, retry, cancellation, follow-up passed. No requests or console errors.')
    browser.close()
