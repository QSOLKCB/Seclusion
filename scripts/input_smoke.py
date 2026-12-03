"""Actual lock and separately controlled late/denied browser requests."""
import json
from city_browser import OUT, campaign_browser


with campaign_browser(viewport={"width": 1050, "height": 800}) as (page, url):
    page.goto(url)
    page.click("#play")
    page.wait_for_function("document.pointerLockElement?.dataset.captured === 'true'")
    live = "document.querySelector('#state').dataset"
    assert page.locator("#state").get_attribute("data-shots") == "0"
    page.evaluate("window.relativeEvents=0; document.addEventListener('mousemove', e=>{if(e.isTrusted&&(e.movementX||e.movementY))relativeEvents++})")
    page.mouse.move(135, 80, steps=2)
    page.wait_for_function("relativeEvents>0")
    # Headless CDP can emit an equal reverse warp within the same tick.
    page.evaluate("document.querySelector('#view').dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX:27,movementY:-11}))")
    page.wait_for_function(f"Number({live}.yaw)!==0 || Number({live}.pitch)!==0")
    page.mouse.down()
    page.wait_for_function(f"Number({live}.shots)>0")
    page.evaluate("window.dispatchEvent(new PointerEvent('pointercancel',{pointerType:'mouse',pointerId:1}))")
    shots = page.locator("#state").get_attribute("data-shots")
    since = int(page.locator("#state").get_attribute("data-tick"))
    page.wait_for_function(f"Number({live}.tick)>{since + 14}")
    assert page.locator("#state").get_attribute("data-shots") == shots
    page.mouse.up()
    # A quick click must survive down/up within the same simulation interval.
    before = int(page.locator("#state").get_attribute("data-shots"))
    tick = int(page.locator("#state").get_attribute("data-tick"))
    page.wait_for_function(f"Number({live}.tick)>{tick+15}")
    page.mouse.click(135, 80)
    page.wait_for_function(f"Number({live}.shots)>{before}")
    before = int(page.locator("#state").get_attribute("data-shots"))
    tick = int(page.locator("#state").get_attribute("data-tick"))
    page.wait_for_function(f"Number({live}.tick)>{tick+15}")
    page.mouse.down(button="right")
    try:
        page.mouse.down(button="left")
        try:
            page.wait_for_function(f"Number({live}.shots)>{before}")
        finally:
            page.mouse.up(button="left")
    finally:
        page.mouse.up(button="right")
    page.keyboard.press("Escape")
    page.wait_for_function("!document.pointerLockElement && document.querySelector('#state').textContent.startsWith('Paused')")
    page.click("#play")
    page.wait_for_function("document.pointerLockElement?.dataset.captured === 'true'")
    page.evaluate("document.exitPointerLock()")
    page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
    page.evaluate("""() => { HTMLCanvasElement.prototype.requestPointerLock = () => Promise.reject(Error('denied')); }""")
    page.click("#play")
    page.wait_for_function("document.querySelector('#status').textContent.includes('denied')")
    page.keyboard.press("Escape")
    page.evaluate("""() => {
      let owner=null;
      Object.defineProperty(document,'pointerLockElement',{configurable:true,get:()=>owner});
      document.exitPointerLock=()=>{owner=null;document.dispatchEvent(new Event('pointerlockchange'));};
      HTMLCanvasElement.prototype.requestPointerLock=function(){
        return new Promise(resolve=>{window.late=()=>{owner=this;document.dispatchEvent(new Event('pointerlockchange'));resolve();};});
      };
    }""")
    page.click("#play")
    page.keyboard.press("Escape")
    page.locator("#play").press("Enter")
    page.evaluate("late()")
    assert page.evaluate("document.pointerLockElement===null")
    page.keyboard.down("w")
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    page.keyboard.up("w")
    page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
    page.locator("#game").screenshot(path=OUT / "city-controls.png")
    (OUT / "city-input.json").write_text(json.dumps({"browser": page.context.browser.version,
        "native": ["acquire", "movement", "fire", "quick click", "chorded fire", "escape", "resume", "release"],
        "injected": ["relative delta through locked canvas", "pointercancel", "denied", "late completion after resume", "blur"]}, indent=2))
