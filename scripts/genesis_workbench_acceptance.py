"""Packaged Chromium acceptance for actual GENESIS workbench controls.

Generation, geometry editing, export/import, preview and playtest use the public
UI. Read-only world serialization independently compares Chromium V8 and Bun.
No campaign state or simulation commands are injected into the live application.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import subprocess
import time
from city_browser import campaign_browser, ROOT
from evidence_identity import source_identity, environment


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package', type=Path, default=Path(os.environ.get('SECLUSION_PACKAGE_ROOT', '.')))
    cli.add_argument('--out', type=Path, required=True)
    args = cli.parse_args()
    package, out = args.package.resolve(), args.out.resolve()
    out.mkdir(parents=True, exist_ok=False)
    digest = lambda data: hashlib.sha256(data).hexdigest()
    manifest = json.loads((package / 'PACKAGE-MANIFEST.json').read_text())
    assert all(digest((package / p['path']).read_bytes()) == p['sha256'] for p in manifest['files']), 'Packaged bytes differ'
    report = {'format':'seclusion.genesis-workbench-acceptance.v1', 'status':'running',
              'source':source_identity(), 'environment':environment(), 'playwright':importlib.metadata.version('playwright'),
              'packageManifestSha256':digest((package / 'PACKAGE-MANIFEST.json').read_bytes()),
              'driverSha256':digest(Path(__file__).read_bytes()), 'checks':[],
              'limitations':['SwiftShader observations do not establish native GPU performance.',
                             'Workbench and short playtest controls do not establish city traversal, mission duration or owner enjoyment.',
                             'Cross-runtime serialization is a separate read-only generation experiment, not player input.']}
    runtime = [p for p in manifest['files'] if p['path'].startswith(('src/', 'vendor/', 'foundry/')) or p['path'] in ('index.html','style.css')]
    report['runtimeFiles'] = runtime
    report['servedMatchesSourceAtStart'] = all((ROOT / p['path']).exists() and digest((ROOT / p['path']).read_bytes()) == p['sha256'] for p in runtime)
    def write():
        (out / 'manifest.json').write_text(json.dumps(report, indent=2) + '\n')
    def check(name, **evidence):
        report['checks'].append({'name':name, **evidence}); write()
    write()
    began = time.monotonic()
    try:
        with campaign_browser(package, viewport={'width':1440,'height':1000}, accept_downloads=True,
                              record_video_dir=str(out/'video'), record_video_size={'width':1440,'height':1000}) as (page, base):
            report['chromium'] = page.context.browser.version
            page.goto(base + 'foundry/genesis.html')
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted')")
            def identity():
                return page.locator('#identity').text_content()
            def exported(name):
                with page.expect_download() as got:
                    page.locator('#export').click()
                destination = out / name
                got.value.save_as(destination)
                return json.loads(destination.read_text())
            baseline = exported('initial-spec.json')
            baseline_id = identity()
            assert baseline['spec']['size'] == 1024 and baseline['spec']['districts'] == 4
            check('initial four-district preview is admitted', report=page.locator('#report').inner_text(), identity=identity())
            page.locator('#seed').fill('17')
            page.locator('#roadDensity').select_option('3')
            page.locator('#interiorDensity').select_option('3')
            page.locator('#resourceDensity').select_option('3')
            page.locator('#settings button[type=submit]').click()
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted') && document.querySelector('#identity').textContent.includes('\"seed\":17')")
            page.locator('#collision').check()
            page.locator('#roads').uncheck();page.locator('#roads').check()
            page.locator('#map').click(position={'x':450,'y':170})
            for slider in ['heading','altitude','pitch']:
                page.locator('#'+slider).focus()
                for _ in range(3):
                    page.keyboard.press('ArrowRight')
            check('generation fields and map/perspective controls', report=page.locator('#report').inner_text(), preview=page.locator('#preview-info').inner_text())
            box_id = page.locator('#box').input_value()
            old_x = float(page.locator('#bx').input_value())
            old_width = float(page.locator('#bw').input_value())
            page.locator('#bx').fill(str(old_x + .5))
            page.locator('#bw').fill(str(old_width + 1))
            page.locator('#color').fill('#bb7755')
            page.locator('#edit').click()
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted') && document.querySelector('#identity').textContent.includes('\"edits\":[{')")
            edited_id = identity()
            edited = exported('edited-spec.json')
            assert len(edited['spec']['edits']) == 1 and edited['spec']['edits'][0]['id'] == box_id
            assert edited['spec']['edits'][0]['center'][0] == old_x + .5
            assert edited['spec']['edits'][0]['size'][0] == old_width + 1
            check('position, size and colour form edit retained in export', edit=edited['spec']['edits'][0], identity=edited_id)
            # A user form attempts to move the selected box into the reserved
            # original city. Rejection must preserve the last accepted draft.
            for field, value in {'bx':'0','by':'1','bz':'0','bw':'2','bh':'2','bd':'2'}.items():
                page.locator('#'+field).fill(value)
            page.locator('#edit').click()
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('Rejected:')")
            assert identity() == edited_id
            assert exported('after-rejected-edit.json') == edited
            check('blocked manual geometry rejected without replacing accepted world', notice=page.locator('#status').inner_text())
            malformed=json.loads(json.dumps(edited));malformed['spec']['edits'].append(malformed['spec']['edits'][0])
            page.locator('#import').set_input_files({'name':'duplicate-edits.json','mimeType':'application/json','buffer':json.dumps(malformed).encode()})
            page.wait_for_function("document.querySelector('#status').textContent.includes('duplicate')")
            assert identity() == edited_id
            check('malformed imported edits rejected without replacing accepted world', notice=page.locator('#status').inner_text())
            page.locator('#revert').click()
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('World accepted') && document.querySelector('#identity').textContent.includes('\"edits\":[]')")
            assert identity() != edited_id
            page.locator('#import').set_input_files(out/'edited-spec.json')
            page.wait_for_function('(expected)=>document.querySelector("#identity").textContent===expected', arg=edited_id)
            assert exported('roundtrip-spec.json') == edited
            check('restore generated box then import recreates edited world', identity=identity())
            # Controlled browser I/O scheduling makes the async import race
            # reproducible. It delays File.text only; simulation is untouched.
            page.evaluate("""()=>{window.originalFileText=File.prototype.text;File.prototype.text=function(){if(this.name==='delayed.json')return new Promise((resolve,reject)=>{window.releaseImport=()=>originalFileText.call(this).then(resolve,reject)});return originalFileText.call(this);};}""")
            page.locator('#import').set_input_files({'name':'delayed.json','mimeType':'application/json','buffer':json.dumps(baseline).encode()})
            page.wait_for_function("typeof window.releaseImport==='function'")
            page.locator('#revert').click()
            reverted_id=identity();assert reverted_id!=edited_id
            page.evaluate('async()=>{await releaseImport();window.releaseImport=null}')
            page.wait_for_timeout(30)
            assert identity()==reverted_id, 'Stale import replaced a newer accepted edit'
            page.locator('#import').set_input_files({'name':'delayed.json','mimeType':'application/json','buffer':json.dumps(baseline).encode()})
            page.wait_for_function("typeof window.releaseImport==='function'")
            page.locator('#heading').focus();page.keyboard.press('ArrowRight')
            page.evaluate('async()=>{await releaseImport();window.releaseImport=null}')
            page.wait_for_function('(expected)=>document.querySelector("#identity").textContent===expected',arg=baseline_id)
            page.evaluate('()=>{File.prototype.text=window.originalFileText;}')
            page.locator('#import').set_input_files(out/'edited-spec.json')
            page.wait_for_function('(expected)=>document.querySelector("#identity").textContent===expected',arg=edited_id)
            check('controlled delayed import rejects stale publication while camera controls remain independent')
            page.locator('.world-previews').screenshot(path=out/'generated-city-preview.png')
            report['graphics'] = page.locator('#perspective').evaluate("""canvas=>{const gl=canvas.getContext('webgl'),ext=gl.getExtension('WEBGL_debug_renderer_info');return {width:canvas.width,height:canvas.height,dpr:devicePixelRatio,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),vendor:gl.getParameter(ext?ext.UNMASKED_VENDOR_WEBGL:gl.VENDOR),heapBytes:performance.memory?.usedJSHeapSize??null};}""")
            specs=[{'seed':0,'roadDensity':1,'interiorDensity':1}, {'seed':2096}, {'seed':4294967295,'roadDensity':3,'interiorDensity':3,'resourceDensity':3}]
            peer=subprocess.run(['bun','-e',"const {generateCity}=await import(process.argv[1]);process.stdout.write(JSON.stringify(JSON.parse(process.argv[2]).map(spec=>JSON.stringify(generateCity(spec)))));",(package/'src/genesis/generator.js').as_uri(),json.dumps(specs)],capture_output=True,text=True,timeout=60,check=False)
            (out/'bun-peer.stderr').write_text(peer.stderr)
            assert peer.returncode==0,peer.stderr
            expected=json.loads(peer.stdout)
            actual=page.evaluate("""async specs=>{const {generateCity}=await import('../src/genesis/generator.js');return specs.map(spec=>JSON.stringify(generateCity(spec)));}""",specs)
            for i,(left,right) in enumerate(zip(expected,actual)):
                (out/f'world-{i}-bun.json').write_text(left)
                (out/f'world-{i}-chromium.json').write_text(right)
                assert left==right, 'Cross-runtime generated geometry differs'
            check('three complete generated worlds are byte-identical in Bun and Chromium', worlds=[{'spec':spec,'bytes':len(actual[i].encode()),'sha256':digest(actual[i].encode())} for i,spec in enumerate(specs)])
            # Public playtest navigation must use the edited specification and
            # a fresh versioned campaign. The preview never writes a save.
            assert page.evaluate('localStorage.length')==0
            page.locator('#playtest').click()
            page.wait_for_url('**/?genesis=preview')
            page.wait_for_function('(expected)=>document.querySelector("#state").dataset.world===expected', arg=edited_id)
            state=lambda:page.locator('#state').evaluate('e=>({...e.dataset})')
            initial=state()
            assert initial['tick']=='0' and initial['mag']=='6' and initial['reserve']=='48'
            assert page.evaluate('localStorage.length')==0
            page.locator('#play').click()
            tick=int(state()['tick']);page.keyboard.down('w')
            page.wait_for_function('(tick)=>Number(document.querySelector("#state").dataset.tick)>=tick+12',arg=tick)
            page.keyboard.up('w')
            moved=state();assert (moved['x'],moved['z'])!=(initial['x'],initial['z'])
            page.keyboard.down('f')
            try:
                page.wait_for_function('Number(document.querySelector("#state").dataset.shots)>0',timeout=5000)
            finally:
                page.keyboard.up('f')
            page.keyboard.press('Escape')
            page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
            played=state();assert played['world']==edited_id and played['phase']=='running'
            check('edited world launches actual movement and weapon input with original ready supplies', initial=initial, after=played)
            page.locator('#game').screenshot(path=out/'edited-world-playtest.png')
            page.locator('#menu-load').click()
            page.locator('#save-local').click()
            saved=page.evaluate("localStorage.getItem('seclusion.campaign.v11')")
            assert saved and json.loads(saved)['version']==11
            (out/'playtest-save.json').write_text(saved)
            peer=subprocess.run(['bun','-e',"const {decodeSave,encodeSave}=await import(process.argv[1]);const text=await Bun.file(process.argv[2]).text();if(encodeSave(decodeSave(text))!==text)throw Error('Edited-world V8 save differs after Bun verification');",(package/'src/city/save.js').as_uri(),str(out/'playtest-save.json')],capture_output=True,text=True,timeout=60,check=False)
            (out/'save-peer.stdout').write_text(peer.stdout);(out/'save-peer.stderr').write_text(peer.stderr)
            assert peer.returncode==0,peer.stderr
            page.reload();page.locator('#continue-game').click()
            page.wait_for_function('(tick)=>document.querySelector("#state").dataset.tick===tick',arg=played['tick'])
            restored=state()
            for key in ['world','tick','x','z','mag','reserve','shots','layer','elevation']:
                assert restored[key]==played[key],key
            check('edited world save verifies exactly in Bun and resumes with exact resources and pose', after=restored, saveSha256=digest(saved.encode()))
            page.locator('#menu-load').click()
            page.locator('#reset').click()
            restarted=state()
            assert restarted['world']==edited_id and restarted['tick']=='0'
            assert restarted['mag']=='6' and restarted['reserve']=='48' and restarted['shots']=='0'
            assert (restarted['x'],restarted['z'])==(initial['x'],initial['z'])
            with page.expect_download() as got:
                page.locator('#export-save').click()
            got.value.save_as(out/'restarted-edited-save.json')
            assert json.loads((out/'restarted-edited-save.json').read_text())['replay']['worldSpec']==edited['spec']
            assert page.evaluate("localStorage.getItem('seclusion.campaign.v11')")==saved
            check('restart preserves the edited city specification with fresh supplies and keeps the prior explicit save', after=restarted)
            report['status']='passed'
    except BaseException as error:
        report['status']='failed';report['error']=repr(error)
        raise
    finally:
        report['elapsedSeconds']=round(time.monotonic()-began,3)
        report['files']=[{'path':str(p.relative_to(out)),'sha256':digest(p.read_bytes())} for p in sorted(out.rglob('*')) if p.is_file() and p.name!='manifest.json']
        write()


if __name__=='__main__':
    main()
