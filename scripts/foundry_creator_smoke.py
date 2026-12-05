"""Author a playable mixed-domain assignment, then import and promote its export offline."""
import hashlib
import json
import os
from pathlib import Path
from city_browser import campaign_browser,OUT,ROOT
from evidence_identity import source_identity
from foundry_authoring import Studio

def run():
    site=Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    out=Path(os.environ.get('SECLUSION_CREATOR_OUT',OUT/'sec-207/creator'))
    out.mkdir(parents=True,exist_ok=False)
    source=source_identity()
    receipt={'format':'seclusion.creator.acceptance.v1','source':source,'status':'running','actions':[]}
    path=out/'manifest.json'
    def log(action):
        receipt['actions'].append(action);path.write_text(json.dumps(receipt,indent=2)+'\n')
    nodes=[
        dict(id='meet-nia',op='interact',label='Speak to Nia at the bridge desk',site='bridge-desk',dialogue='The crane grid is dark. Carry its inspection band to the bridge apron.',next='take-band'),
        dict(id='take-band',op='recover',label='Take the numbered inspection band',site='parcel-locker',item='inspection-band',next='drive'),
        dict(id='drive',op='enter',label='Board the line truck',site='motor-yard',mode='road',next='reach-crane'),
        dict(id='reach-crane',op='reach',label='Drive to the west crane',site='viaduct-turn',mode='road',next='deliver-band'),
        dict(id='deliver-band',op='deliver',label='Present the band at the gate',site='archive-door',item='inspection-band',next='record'),
        dict(id='record',op='checkpoint',label='Stamp the transfer receipt',site='archive-door',next='launch'),
        dict(id='launch',op='enter',label='Take the inspection shuttle',site='roof-apron',mode='air',next='air-survey'),
        dict(id='air-survey',op='air-waypoint',label='Read the overhead conductor',site='lantern-mast',next='clear-court'),
        dict(id='clear-court',op='defeat',label='Disable the fictional yard sentry',site='service-court',hits=2,next='route-report'),
        dict(id='route-report',op='choice',label='Choose the recipient for the inspection',site='bridge-desk',guild='guild-pay',circuit='circuit-pay'),
        dict(id='guild-pay',op='complete',label='Log the Guild work order',site='archive-door',reward=37),
        dict(id='circuit-pay',op='complete',label='Transmit the Circuit receipt',site='archive-door',reward=42)]
    try:
        with campaign_browser(site,viewport={'width':1280,'height':900},accept_downloads=True) as (page,url):
            s=Studio(page,url);receipt['browser']=page.context.browser.version
            s.identity('bridge-service','Bridge service','A flight inspection with a road handoff and a staffed crane bay.')
            s.contact('nia','Nia Vale','Bridge electrician','Maintains shift records at the bridge desk.')
            s.assignment('first-dispatch','Inspect the conductor','nia','Collect the inspection band and trace the crane fault.',
                         'The transfer receipt carries both signatures.',endings={'guild':'The next shift has a safe route.','circuit':'The power register is public.'})
            s.place_prop('bridge-shelter','room',5,21)
            s.create_site('bridge-desk','contact','Bridge desk',10,18)
            s.graph(nodes);page.locator('#mission-editor').screenshot(path=out/'objectives.png')
            s.tab('campaign');page.locator('#campaign-editor').screenshot(path=out/'campaign.png')
            raw=s.export(out/'bridge-service.json');pack=json.loads(raw)
            assert len(pack['chapters'][0]['nodes'])==len(nodes)
            log('Authored the room, contact, assignment and twelve linked objectives through public controls')
            # A deliberate broken reference is refused and undo restores the exported accepted bytes.
            s.tab('mission');s.click('select-node-take-band');s.click('delete-node');s.click('validate')
            assert page.locator('#status').get_attribute('data-error')=='true'
            page.locator('#status').screenshot(path=out/'rejection.png');s.click('undo')
            assert s.export(out/'after-undo.json')==raw
            log('Rejected broken mission reference and verified byte-identical undo')
        with campaign_browser(site,viewport={'width':1280,'height':900},accept_downloads=True) as (page,url):
            s=Studio(page,url);assert not page.evaluate('localStorage.length')
            page.locator('#import-pack').set_input_files(out/'bridge-service.json')
            page.wait_for_function("document.querySelector('#status').textContent.startsWith('Imported and validated')")
            s.click('promote');assert s.export(out/'reimport.json')==raw
            s.tab('play');s.click('start-campaign');page.locator('[data-operation="first-dispatch"]').click()
            page.locator('dialog.chapter-player[open]').wait_for()
            page.locator('dialog.chapter-player [data-view]').screenshot(path=out/'playtest.png')
            page.locator('dialog.chapter-player [data-return]').click()
            outcomes=page.evaluate("""async raw=>{
              const {ChapterRun,restoreChapter}=await import('../src/foundry/chapter-run.js');
              const {finishChapter}=await import('../src/lab/chapter-fixtures.js');
              const {CampaignProgress}=await import('../src/foundry/campaign-run.js');
              const pack=JSON.parse(raw), chapter=pack.chapters[0], rows=[];
              for(const faction of ['guild','circuit']){
                const m=new CampaignProgress(pack,faction),run=await m.start(pack.operations[0].id);
                const phases=new Set();finishChapter(run,faction,(node,r)=>phases.add(r.state.mode));
                const tape=run.exportRun();if(restoreChapter(tape,chapter).exportRun()!==tape)throw Error('Replay mismatch');
                await m.complete(pack.operations[0].id,tape);await m.save(localStorage);
                rows.push({faction,credits:m.credits,ending:m.ending,ticks:run.state.tick,domains:[...phases]});
              }return rows;}""",raw)
            assert [r['credits'] for r in outcomes]==[37,42]
            assert all(set(r['domains'])=={'road','air','ground'} for r in outcomes)
            assert all(k.startswith('seclusion.foundry.v2.') for k in page.evaluate('Object.keys(localStorage)'))
            receipt['outcomes']=outcomes;log('Clean-profile canonical import, promotion and both reconstructed mixed-domain outcomes')
            live_state=page.locator('#campaign-state').text_content()
            stored=page.evaluate('JSON.stringify(localStorage)')
            # Include a UTF-8 BOM and trailing whitespace to catch reserialization on download.
            original=b'\xef\xbb\xbf'+(ROOT/'tests/fixtures/foundry-v2-clock-progress.json').read_bytes()+b'\r\n'
            page.locator('#import-progress').set_input_files({'name':'historical.json','mimeType':'application/json','buffer':original})
            page.locator('#progress-archive').wait_for()
            assert '0 historical CR' in page.locator('#archive-summary').text_content()
            assert 'saved at tick 1' in page.locator('#archive-assignments').text_content()
            with page.expect_download() as pending:s.click('export-archive')
            download=pending.value
            assert download.suggested_filename=='historical.json' and download.path().read_bytes()==original
            assert page.locator('#campaign-state').text_content()==live_state and page.evaluate('JSON.stringify(localStorage)')==stored
            s.click('close-archive');assert page.locator('#progress-archive').is_hidden()
            receipt['historicalArchiveSha256']=hashlib.sha256(original).hexdigest()
            log('Verified read-only historical progress inspection, exact original download and live campaign isolation')
        receipt['status']='pass';receipt['packSha256']=hashlib.sha256(raw.encode()).hexdigest()
    except BaseException as e:
        receipt.update(status='failed',error=str(e));raise
    finally:path.write_text(json.dumps(receipt,indent=2)+'\n')

if __name__=='__main__':run()
