"""Play the Machine Garage in the extracted offline build under its Pages prefix."""
import hashlib
import json
import os
from pathlib import Path

from city_browser import OUT, ROOT, campaign_browser
from evidence_identity import source_identity
from free_city_observatory import runtime_identity


def run():
    folder = OUT / 'sec-206/workshop'
    folder.mkdir(parents=True, exist_ok=True)
    source = source_identity()
    package = Path(os.environ['SECLUSION_PACKAGE_ROOT'])
    identity = runtime_identity(package)
    if identity != runtime_identity(ROOT):
        raise ValueError('Packaged runtime differs from source')
    report = {'workload':'sec-206-workshop-player.v1','status':'running','source':source,
              'packageRuntimeSha256':identity['sha256'],
              'driverSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'routes':[]}
    receipt = folder / 'manifest.json'
    with receipt.open('x') as f:
        json.dump(report,f)
    try:
        with campaign_browser(viewport={'width':1280,'height':960},accept_downloads=True) as (page,url):
            page.goto(url)
            page.wait_for_function("!document.querySelector('#play').disabled")
            report['browser'] = page.context.browser.version
            dataset = "document.querySelector('#state').dataset"
            def export_replay(name):
                page.locator('#vault').evaluate("el=>el.open=true")
                with page.expect_download() as transfer:
                    page.click('#export')
                target = folder / name
                transfer.value.save_as(target)
                return target.read_text()

            def install(text):
                page.locator('#load-save').set_input_files({'name':'checkpoint.json','mimeType':'application/json','buffer':text.encode()})
                page.wait_for_function("document.querySelector('#status').textContent.startsWith('Campaign restored')")

            def workshop():
                page.click('#workshop-link')
                page.wait_for_function("document.querySelector('#workshop').open")

            def act(op,expected):
                page.click('#machine-'+op)
                assert page.locator('#machine-message').inner_text().startswith(expected)

            for kind,body in [('road','dray'),('air','tern')]:
                # All fixture travel, funding and parking use public campaign commands.
                original = page.evaluate("""async kind => (await import('./src/lab/machine-fixtures.js'))
                    .machinesReady(kind).exportRun()""",kind)
                install(original)
                workshop()
                page.click('#machine-continue')
                page.wait_for_function("document.querySelector('#machine-edition').textContent.includes('Machine Garage campaign')")
                frame = page.locator('#machine-frame')
                frame.select_option(body)
                stock = page.locator('#machine-preview').evaluate("el=>el.toDataURL()")
                act('buy','Machine purchased')
                page.select_option('#machine-paint','flare')
                page.select_option('#machine-hull','plated')
                page.select_option('#machine-instruments','scope')
                page.locator('#machine-angle').fill('94')
                assert page.locator('#machine-preview').evaluate("el=>el.toDataURL()") != stock
                page.click('#machine-preset-save')
                frame.select_option('courier')
                page.click('#machine-preset-load')
                assert frame.input_value()==body and page.locator('#machine-instruments').input_value()=='scope'
                act('refit','Configuration purchased')
                before = export_replay(kind+'-before-practice.json')
                workshop()
                page.locator('#workshop').screenshot(path=folder/(kind+'-workshop.png'))
                cards=[]
                if kind=='air':
                    for attempt in range(2):
                        if attempt:
                            page.select_option('#machine-power','vector')
                        page.select_option('#machine-course','landing')
                        page.click('#machine-test')
                        dialog = page.locator('#machine-practice dialog[open]')
                        dialog.wait_for()
                        page.keyboard.down('q')
                        try:
                            page.wait_for_function("document.querySelector('#machine-practice dialog').dataset.stage==='1'")
                        finally:
                            page.keyboard.up('q')
                        page.keyboard.down('z')
                        try:
                            page.wait_for_function("document.querySelector('#machine-practice dialog').dataset.phase==='clear'")
                        finally:
                            page.keyboard.up('z')
                        cards.append(dialog.locator('[data-score]').inner_text())
                        if attempt:
                            assert 'Previous, same course and seed' in cards[-1]
                            dialog.screenshot(path=folder/'comparison.png')
                        dialog.locator('[data-return]').click()
                    page.click('#machine-preset-load')
                else:
                    page.click('#machine-test')
                    dialog=page.locator('#machine-practice dialog[open]')
                    page.keyboard.down('w')
                    try:
                        page.wait_for_function("Number(document.querySelector('#machine-practice dialog').dataset.z)<15")
                    finally:
                        page.keyboard.up('w')
                    dialog.screenshot(path=folder/'road-test.png')
                    dialog.locator('[data-return]').click()
                assert export_replay(kind+'-after-practice.json') == before
                workshop()
                act('equip','Machine equipped')
                page.locator('#vault').evaluate("el=>el.open=true")
                page.click('#save-local')
                page.select_option('#stored-slot','seclusion.campaign.v7')
                page.click('#load-stored')
                configured = export_replay(kind+'-equipped.json')
                record = json.loads(configured)['result']
                assert record['machines']['active'][kind]==body
                assert record['machines']['assets'][body]['equipped']['paint']=='flare'
                # The game fixture walks from the service desk to the legal boarding
                # point. Every step stays in the same verified campaign journal.
                positioned=page.evaluate("""async ({kind,tape}) => {
                    const {restoreRun}=await import('./src/city/state.js');
                    const {boardCar,walkTo}=await import('./src/lab/free-city-fixtures.js');
                    const {PAD_EXIT}=await import('./src/city/scene.js');
                    const r=restoreRun(tape);
                    if(kind==='air')walkTo(r,PAD_EXIT);
                    else {
                      boardCar(r);
                      const t=JSON.parse(r.exportRun());
                      // Replay the verified checkout up to (excluding) the public use input.
                      const base=restoreRun(tape);
                      for(const c of t.commands.slice(JSON.parse(tape).commands.length,-1))base.step(c);
                      return base.exportRun();
                    }
                    return r.exportRun();
                }""",{'kind':kind,'tape':configured})
                install(positioned)
                page.locator('#play').press('Enter')
                page.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")
                page.keyboard.press('e')
                mode='street' if kind=='road' else 'air'
                page.wait_for_function(f"{dataset}.mode==='{mode}'")
                if kind=='air':
                    page.keyboard.down('q')
                    try:
                        page.wait_for_function(f"Number({dataset}.altitude)>2")
                    finally:
                        page.keyboard.up('q')
                page.keyboard.down('w')
                try:
                    page.wait_for_function(f"Number({dataset}.speed)>1")
                finally:
                    page.keyboard.up('w')
                page.keyboard.down('Space')
                try:
                    page.wait_for_function(f"Number({dataset}.speed)===0")
                finally:
                    page.keyboard.up('Space')
                page.keyboard.press('Escape')
                page.locator('.viewport').screenshot(path=folder/(kind+'-cockpit.png'))
                page.locator('#play').press('Enter')
                if kind=='air':
                    page.keyboard.down('z')
                    try:
                        page.wait_for_function(f"Number({dataset}.altitude)<=1.3")
                    finally:
                        page.keyboard.up('z')
                page.keyboard.press('e')
                page.wait_for_function(f"{dataset}.mode==='ground'")
                page.keyboard.press('Escape')
                final = json.loads(export_replay(kind+'-parked.json'))['result']
                asset = final['vehicle' if kind=='road' else 'aircraft']
                assert asset['driver' if kind=='road' else 'pilot'] is None and asset['speed']==0
                assert final['credits']==record['credits']
                report['routes'].append({'kind':kind,'frame':body,'parked':asset['id'],'credits':final['credits'],
                                         'practiceCampaignParity':True,'scorecards':cards})
                receipt.write_text(json.dumps(report,indent=2)+'\n')
        assert source_identity()==source and runtime_identity(package)==identity
        report['status']='pass'
    except BaseException as error:
        report.update(status='fail',error=str(error))
        raise
    finally:
        receipt.write_text(json.dumps(report,indent=2)+'\n')
        print(f"{report['status']} · {len(report['routes'])} workshop routes · {receipt}")


if __name__=='__main__':
    run()
