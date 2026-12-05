"""Targeted current Foundry -> Hostile City handoff through ordinary controls.

Frozen GENESIS workbench qualification remains separate. This gate exercises
the changed current edition, edited seed retention, save and restart boundary.
"""
import argparse
import hashlib
import json
from pathlib import Path
import time
from city_browser import campaign_browser, ROOT
from evidence_identity import source_identity, environment


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package',type=Path,required=True)
    cli.add_argument('--out',type=Path,required=True)
    args=cli.parse_args();package=args.package.resolve();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda b:hashlib.sha256(b).hexdigest()
    manifest=json.loads((package/'PACKAGE-MANIFEST.json').read_text())
    assert all(sha((package/r['path']).read_bytes())==r['sha256'] for r in manifest['files'])
    report={'format':'seclusion.hostile-foundry-acceptance.v1','status':'running','source':source_identity(),'environment':environment(),
        'packageManifestSha256':sha((package/'PACKAGE-MANIFEST.json').read_bytes()),'driverSha256':sha(Path(__file__).read_bytes()),'checks':[],
        'limitations':['Targeted current-edition handoff only; original workbench/generation qualification is separate.',
            'SwiftShader and automated correctness do not establish owner hardware performance or enjoyment.']}
    start=time.monotonic()
    def write():(out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    def check(name,**data):report['checks'].append({'name':name,**data});write()
    write()
    try:
        with campaign_browser(package,viewport={'width':1440,'height':1000},accept_downloads=True) as (page,base):
            report['chromium']=page.context.browser.version
            page.goto(base+'foundry/genesis.html');page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted')")
            page.locator('#seed').fill('17');page.locator('#roadDensity').select_option('3');page.locator('#settings button[type=submit]').click()
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted') && document.querySelector('#identity').textContent.includes('\"seed\":17')")
            box=page.locator('#box').input_value();x=float(page.locator('#bx').input_value());page.locator('#bx').fill(str(x+.5));page.locator('#color').fill('#bb7755');page.locator('#edit').click()
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted') && document.querySelector('#identity').textContent.includes('\"edits\":[{')")
            identity=page.locator('#identity').text_content()
            with page.expect_download() as got:page.locator('#export').click()
            got.value.save_as(out/'edited-spec.json');spec=json.loads((out/'edited-spec.json').read_text())['spec']
            assert spec['seed']==17 and len(spec['edits'])==1 and spec['edits'][0]['id']==box
            check('form seed and manual box edit produce admitted current content',spec=spec,identity=identity)
            page.locator('#playtest').click();page.wait_for_url('**/?genesis=preview')
            page.wait_for_function('(id)=>document.querySelector("#state").dataset.world===id',arg=identity)
            state=lambda:page.locator('#state').evaluate('e=>({...e.dataset})')
            s=state();assert s['edition']=='seclusion.hostile-city.v1' and s['mag']=='12' and s['reserve']=='48' and s['tick']=='0'
            assert len(json.loads(s['hostileActors']))>=7
            check('Foundry ordinary playtest admits current loaded campaign with the exact edited world',state=s)
            page.locator('#play').focus();page.keyboard.press('Enter');page.keyboard.down('d')
            try:page.wait_for_function("Number(document.querySelector('#state').dataset.x)>.4")
            finally:page.keyboard.up('d')
            page.keyboard.down('f')
            try:page.wait_for_function("Number(document.querySelector('#state').dataset.shots)>0")
            finally:page.keyboard.up('f')
            page.keyboard.press('Escape');page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
            page.locator('#menu-load').click();page.locator('#save-local').click();page.wait_for_function("document.querySelector('#status').textContent.includes('saved locally')")
            saved=page.evaluate("localStorage.getItem('seclusion.campaign.v12')");(out/'edited-current-save.json').write_text(saved)
            assert json.loads(saved)['version']==12
            # Read-only reconstruction of the exported save, never assigned to
            # the application. The UI's Continue action remains the load gate.
            actual=page.evaluate("async raw=>{const {decodeSave}=await import('./src/city/save.js');const s=decodeSave(raw).state;return {spec:s.genesis.spec,weapon:s.weapon,tick:s.tick};}",saved)
            assert actual['spec']==spec and actual['weapon']['shots']>=1
            played=state();page.reload();page.locator('#continue-game').click();page.wait_for_function('(tick)=>document.querySelector("#state").dataset.tick===tick',arg=played['tick'])
            assert state()['world']==identity and state()['shots']==played['shots']
            check('edited current save and ordinary Continue preserve world and weapon use',state=state(),savedSha256=sha(saved.encode()))
            page.locator('#menu-load').click();page.locator('#reset').click();page.wait_for_function("document.querySelector('#state').dataset.tick==='0'")
            reset=state();assert reset['world']==identity and reset['mag']=='12' and reset['reserve']=='48' and reset['shots']=='0'
            with page.expect_download() as got:page.locator('#export-save').click()
            got.value.save_as(out/'restarted-current-save.json')
            reset_spec=page.evaluate("async raw=>{const {decodeSave}=await import('./src/city/save.js');return decodeSave(raw).state.genesis.spec;}",(out/'restarted-current-save.json').read_text())
            assert reset_spec==spec
            check('Restart preserves edited seed and geometry while resetting current resources',state=reset)
            page.locator('#game').screenshot(path=out/'edited-hostile-city.png')
            report['status']='passed'
    except BaseException as error:report['status']='failed';report['error']=repr(error);raise
    finally:
        report['seconds']=round(time.monotonic()-start,3)
        report['files']=[{'path':p.name,'sha256':sha(p.read_bytes())} for p in sorted(out.iterdir()) if p.is_file() and p.name!='manifest.json'];write()


if __name__=='__main__':main()
