"""Load an exact public-command checkpoint and use ordinary Continue journey."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import time
from city_browser import campaign_browser
from evidence_identity import source_identity, environment


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package',type=Path,required=True)
    cli.add_argument('--save',type=Path,required=True)
    cli.add_argument('--out',type=Path,required=True)
    args=cli.parse_args();package=args.package.resolve();source=args.save.resolve();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda b:hashlib.sha256(b).hexdigest();manifest=json.loads((package/'PACKAGE-MANIFEST.json').read_text())
    assert all(sha((package/r['path']).read_bytes())==r['sha256'] for r in manifest['files'])
    report={'format':'seclusion.hostile-checkpoint-ui.v1','status':'running','source':source_identity(),'environment':environment(),
        'packageManifestSha256':sha((package/'PACKAGE-MANIFEST.json').read_bytes()),'driverSha256':sha(Path(__file__).read_bytes()),
        'inputSaveSha256':sha(source.read_bytes()),'checks':[]}
    start=time.monotonic()
    def write():(out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    def check(name,**data):report['checks'].append({'name':name,**data});write()
    write()
    try:
        with campaign_browser(package,viewport={'width':1440,'height':1000},accept_downloads=True) as (page,base):
            report['chromium']=page.context.browser.version;page.goto(base);page.wait_for_function("!document.querySelector('#play').disabled")
            page.locator('#menu-load').click();page.locator('#load-save').set_input_files(source)
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('Campaign restored')",timeout=120000)
            state=lambda:page.locator('#state').evaluate('e=>({...e.dataset})')
            before=state();assert before['phase']=='checkpoint' and before['tick']=='36000'
            assert page.locator('#play').inner_text()=='Continue journey' and not page.locator('#play').is_disabled()
            check('public checkpoint import exposes enabled ordinary Continue journey',state=before)
            page.locator('#play').focus();page.keyboard.press('Enter')
            page.wait_for_function("Number(document.querySelector('#state').dataset.tick)>36000")
            page.keyboard.press('Escape');page.wait_for_function("document.querySelector('#state').textContent.startsWith('Paused')")
            after=state();assert after['phase']=='running' and after['edition']==before['edition']
            for field in ['mag','reserve','shots','hostileKills','hostileCollected','hostileStage','hostileBranch']:assert after[field]==before[field]
            with page.expect_download() as got:page.locator('#export-save').click()
            got.value.save_as(out/'resumed-checkpoint.json')
            r=subprocess.run(['bun','-e',"const {decodeSave}=await import(process.argv[1]);const prior=decodeSave(await Bun.file(process.argv[2]).text()),next=decodeSave(await Bun.file(process.argv[3]).text());const wire=JSON.parse(next.exportRun());if(JSON.stringify(wire.anchor)!==prior.exportRun())throw Error('Checkpoint prefix changed');process.stdout.write(JSON.stringify({tick:next.state.tick,phase:next.state.phase,segment:wire.segment,anchorTick:wire.anchor.result.tick}));",(package/'src/city/save.js').as_uri(),str(source),str(out/'resumed-checkpoint.json')],capture_output=True,text=True,timeout=120)
            assert r.returncode==0,r.stderr
            check('ordinary Resume advances a new segment with exact source prefix and retained resources',state=after,peer=json.loads(r.stdout))
            page.locator('#game').screenshot(path=out/'resumed-checkpoint.png');report['status']='passed'
    except BaseException as error:report['status']='failed';report['error']=repr(error);raise
    finally:
        report['seconds']=round(time.monotonic()-start,3)
        report['files']=[{'path':p.name,'sha256':sha(p.read_bytes())} for p in sorted(out.iterdir()) if p.is_file() and p.name!='manifest.json'];write()


if __name__=='__main__':main()
