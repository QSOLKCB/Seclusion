"""Play both mounted encounters from Garage 09 using the packaged game controls."""
import hashlib
import json
import os
from pathlib import Path

from city_browser import OUT, ROOT, campaign_browser
from evidence_identity import source_identity
from free_city_observatory import runtime_identity


def main():
    package = Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    package_hash = runtime_identity(package)['sha256']
    assert package_hash == runtime_identity(ROOT)['sha256']
    folder = Path(os.environ.get('SECLUSION_SORTIES_OUT', OUT / 'sec-206/sorties'))
    folder.mkdir(parents=True, exist_ok=False)
    report = {'format':'seclusion.machine-sorties.browser.v1', 'status':'running',
              'source':source_identity(), 'packageRuntimeSha256':package_hash,
              'driverSha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
              'route':[]}
    def persist():
        (folder / 'manifest.json').write_text(json.dumps(report, indent=2)+'\n')
    persist()
    try:
        with campaign_browser(package,viewport={'width':1000,'height':850},accept_downloads=True) as (page, url):
            page.goto(url)
            state = page.locator('#state')
            def snapshot():
                return state.evaluate('el=>({...el.dataset, label:el.textContent, status:document.querySelector("#status").textContent})')
            def wait(predicate):
                try:
                    page.wait_for_function('() => {const s=document.querySelector("#state").dataset;return '+predicate+'}',timeout=45000)
                except Exception:
                    report.update(predicate=predicate, observed=snapshot())
                    raise
            def hold(key, predicate):
                page.keyboard.down(key)
                try:
                    wait(predicate)
                finally:
                    page.keyboard.up(key)
            def interact(predicate):
                page.keyboard.press('e')
                wait(predicate)
            def checkpoint(label):
                report['route'].append({'event':label, 'state':snapshot()})
                persist()

            page.wait_for_function("!document.querySelector('#play').disabled")
            page.click('#workshop-link')
            page.click('#machine-continue')
            wait("s.roadJammer==='3' && s.airJammer==='3' && s.tick==='0'")
            page.click('#workshop > summary')
            page.locator('#play').press('Enter')
            interact("s.contract==='carrying'")
            hold('w', 'Number(s.z)<=21.7')
            interact("s.mode==='street'")
            hold('f', "s.roadJammer==='0'")
            checkpoint('Checkpoint jammer disabled from parked courier with F')
            assert state.get_attribute('data-credits')=='0'
            page.keyboard.press('r')
            wait("s.mag==='6'")
            hold('w','Number(s.z)<=-19.6')
            hold('Space',"s.speed==='0'")
            interact("s.contract==='delivered'")
            interact("s.mode==='ground'")
            hold('w','Number(s.z)<=-25.8')
            interact("s.annex==='breach'")
            hold('w','Number(s.z)<=-28')
            hold('f',"s.guard==='0'")
            page.keyboard.press('r')
            wait("s.mag==='6'")
            hold('w','Number(s.z)<=-30.8')
            interact("s.annex==='recovered'")
            hold('s','Number(s.z)>=Number(s.carZ)-1')
            interact("s.mode==='street' && s.annex==='returned'")
            interact("s.mode==='ground'")
            hold('w','Number(s.z)<=-22.8')
            interact("s.mode==='air'")
            checkpoint('Dispatch and annex completed, shuttle boarded')
            hold('q','Number(s.altitude)>=9.6')
            # Capture the view with the first click. The following held button fires.
            page.evaluate('''() => {
                window.sortieInputEvidence=[];
                for(const name of ['mousedown','mouseup','pointercancel','pointerlockchange']){
                    window.addEventListener(name,e=>{
                        if(window.sortieInputEvidence.length<24)window.sortieInputEvidence.push({
                            name,button:e.button,trusted:e.isTrusted,touch:e.sourceCapabilities?.firesTouchEvents,
                            target:e.target.id,captured:document.pointerLockElement?.dataset.captured,
                            focused:document.activeElement.id
                        });
                    },true);
                }
            }''')
            before_shots=state.get_attribute('data-shots')
            page.locator('#view').click(position={'x':100,'y':120})
            page.wait_for_function("document.pointerLockElement?.dataset.captured==='true'")
            assert state.get_attribute('data-shots')==before_shots
            page.mouse.down()
            try:
                wait("s.airJammer==='0'")
            finally:
                page.mouse.up()
                report['mouseEvents']=page.evaluate('window.sortieInputEvidence')
            checkpoint('Pad interceptor disabled from shuttle with captured primary mouse')
            assert state.get_attribute('data-credits')=='150'
            page.keyboard.press('Escape')
            page.wait_for_function('document.querySelector("#state").textContent.startsWith("Paused")')
            page.click('#vault > summary')
            recording=folder/'mounted-run.json'
            with page.expect_download() as transfer:
                page.click('#export')
            transfer.value.save_as(recording)
            record=json.loads(recording.read_text())
            final=record['result']
            assert all(final['sorties'][kind]=={'hp':0,'cooldown':0} for kind in ('road','air'))
            assert final['weapon']['mag']+final['weapon']['reserve']+final['weapon']['shots']==18
            assert final['economy']['earned']==final['credits']==150 and final['economy']['spent']==0
            assert final['aircraft']['pilot']==final['player'] and final['vehicle']['driver'] is None
            page.locator('#import').set_input_files(recording)
            page.wait_for_function('document.querySelector("#status").textContent.startsWith("Verified ")')
            report.update(browser=page.context.browser.version, replaySha256=hashlib.sha256(recording.read_bytes()).hexdigest(),
                          replayVerified=page.locator('#status').inner_text(), ticks=final['tick'], weapon=final['weapon'])
        report['status']='pass'
    except BaseException as error:
        report.update(status='failed',error=repr(error))
        raise
    finally:
        persist()
        print(json.dumps({'status':report['status'],'events':len(report['route']),'out':str(folder)}),flush=True)


if __name__=='__main__':
    main()
