"""Play the extracted mixed-domain chapter and verify JSC/V8 replay interchange."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
from city_browser import ROOT, OUT, campaign_browser
from evidence_identity import source_identity

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    folder=Path(os.environ.get('SECLUSION_CHAPTER_OUT',OUT/'sec-207/player')).resolve()
    folder.mkdir(parents=True,exist_ok=False)
    package=Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    report={'workload':'foundry-chapter-player.v1','source':source_identity(),
            'packageManifestSha256':sha(package/'PACKAGE-MANIFEST.json'),'stage':'starting','status':'running','interop':[],'screens':[]}
    def persist():
        (folder/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    def stage(name):
        report['stage']=name
        persist()
    persist()
    try:
        subprocess.run(['bun','run','scripts/foundry_chapter_peer.mjs','produce',str(folder)],cwd=ROOT,check=True)
        with campaign_browser(package,viewport={'width':1120,'height':920},accept_downloads=True) as (page,url):
            page.goto(url+'foundry/studio.html')
            page.wait_for_selector('#pack-title:not(:empty)')
            dialog=page.locator('.chapter-player')
            report['browser']=page.context.browser.version
            for path in sorted(folder.glob('*.json')):
                if path.name=='manifest.json':continue
                result=page.evaluate("""async text=>{
                  const {restoreChapter}=await import('../src/foundry/chapter-run.js');
                  const run=restoreChapter(text);return {exact:run.exportRun()===text,tick:run.state.tick,phase:run.state.phase};
                }""",path.read_text())
                assert result['exact']
                report['interop'].append({'from':'JSC','to':'V8','file':path.name,'sha256':sha(path),**result})
            def wait(expr):
                try:
                    page.wait_for_function('() => {const d=document.querySelector(".chapter-player").dataset;return '+expr+'}',timeout=20000)
                except Exception:
                    report['observed']=dialog.evaluate('d=>({...d.dataset,text:d.innerText,focused:document.activeElement.outerHTML.slice(0,100)})')
                    raise
            def hold(key,test):
                page.keyboard.down(key)
                try:wait(test)
                finally:page.keyboard.up(key)
            def act(target,key='e'):
                page.keyboard.press(key)
                wait('d.node==='+json.dumps(target))
            def screen(name):
                path=folder/(name+'.png')
                dialog.screenshot(path=path)
                report['screens'].append({'name':name,'sha256':sha(path),'state':dialog.evaluate('el=>({...el.dataset})')})
            stage('promote starter')
            page.click('#promote')
            page.click('[data-tab="play"]')
            page.click('#start-campaign')
            button=page.locator('[data-operation]').first
            button.click()
            wait("d.mode==='ground' && d.node==='briefing'")
            stage('recover chapter graphics')
            dialog.locator('[data-view]').evaluate('''canvas=>{
                const gl=canvas.getContext('webgl2')||canvas.getContext('webgl');
                window.chapterLoss=gl.getExtension('WEBGL_lose_context');
                window.chapterLoss.loseContext();
            }''')
            page.wait_for_function('document.querySelector(".chapter-player [data-message]").textContent.includes("Graphics lost")')
            paused=dialog.get_attribute('data-tick')
            page.wait_for_timeout(180)
            assert dialog.get_attribute('data-tick')==paused
            page.evaluate('window.chapterLoss.restoreContext()')
            page.wait_for_function('document.querySelector(".chapter-player [data-message]").textContent.includes("Graphics restored")')
            dialog.locator('[data-play]').click()
            report['graphics']='WebGL context loss paused the run; restoration preserved its tick and allowed resume'
            stage('collect case and board courtyard courier')
            hold('w','Number(d.z)<=36')
            act('recover-case')
            hold('w','Number(d.z)<=33.8')
            act('board-courier')
            hold('d','Number(d.x)>=24.6')
            hold('s','Number(d.z)>=35.9')
            act('drive-north')
            screen('road')
            stage('drive viaduct and save handoff checkpoint')
            hold('w','Number(d.z)<=17.2')
            hold('Space',"d.speed==='0'")
            page.keyboard.press('e')
            wait("d.mode==='ground'")
            hold('d','Number(d.x)>=28.7')
            hold('s','Number(d.z)>=20.7')
            act('save-shift')
            act('board-flight')
            dialog.locator('[data-checkpoint]').click()
            dialog.locator('[data-message]').filter(has_text='Checkpoint saved').wait_for()
            dialog.locator('[data-return]').click()
            with page.expect_download() as capture:page.click('#export-progress')
            progress=folder/'checkpoint-progress.json'
            capture.value.save_as(progress)
            segment=json.loads(progress.read_text())['pending']['replay']
            assert segment['result']['checkpoint']=='save-shift' and segment['result']['node']=='board-flight'
            report['checkpointTick']=segment['result']['tick']
            page.reload()
            page.click('[data-tab="play"]')
            page.click('#resume-campaign')
            button.filter(has_text='Resume saved assignment').wait_for()
            button.click()
            wait("d.node==='board-flight' && d.mode==='ground'")
            stage('launch and scan mast')
            hold('d','Number(d.x)>=30')
            act('scan-mast')
            hold('q','Number(d.altitude)>=7.9')
            hold('w','Number(d.z)<=11.8')
            hold('Space',"d.speed==='0'")
            wait("d.node==='choose-recipient'")
            screen('air')
            stage('return to apron')
            hold('s','Number(d.z)>=20.5')
            hold('Space',"d.speed==='0'")
            hold('z','Number(d.altitude)<=1.3')
            page.keyboard.press('e')
            wait("d.mode==='ground'")
            stage('walk to clerk and open Guild channel')
            hold('s','Number(d.z)>=34.7')
            hold('a','Number(d.x)<=21.4')
            act('guild-signal','b')
            hold('w','Number(d.z)<=21.4')
            hold('d','Number(d.x)>=26.6')
            act('guild-ending')
            hold('d','Number(d.x)>=28.6')
            page.keyboard.press('e')
            wait("d.phase==='clear' && d.credits==='45'")
            screen('debrief')
            recording=folder/'chromium-complete.json'
            with page.expect_download() as download:dialog.locator('[data-export]').click()
            download.value.save_as(recording)
            peer=subprocess.run(['bun','run','scripts/foundry_chapter_peer.mjs','verify',str(recording)],cwd=ROOT,check=True,capture_output=True,text=True)
            report['interop'].append({'from':'V8','to':'JSC','file':recording.name,**json.loads(peer.stdout)})
            dialog.locator('[data-return]').click()
            page.locator('#campaign-state').filter(has_text='45 CR').wait_for()
            report['completed']=page.locator('#campaign-state').inner_text()
        report['status']='pass'
    except BaseException as exc:
        report['status']='failed';report['error']=repr(exc);raise
    finally:
        persist()
        print(json.dumps({'status':report['status'],'stage':report['stage'],'out':str(folder)}),flush=True)
if __name__=='__main__':main()
