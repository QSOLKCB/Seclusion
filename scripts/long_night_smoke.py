"""Play the public Long Night arrival and clinic route, then verify both campaign endings."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import time

from city_browser import ROOT, OUT, campaign_browser
from evidence_identity import source_identity

def digest(data):
    return hashlib.sha256(data).hexdigest()

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--campaign',type=Path,default=OUT/'sec-208/campaign')
    cli.add_argument('--out',type=Path,default=OUT/'sec-208/player')
    args=cli.parse_args();folder=args.out;folder.mkdir(parents=True,exist_ok=False)
    package=Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    corpus=json.loads((args.campaign/'manifest.json').read_text());assert corpus['status']=='pass'
    receipt={'workload':'long-night-public-departure.v1','source':source_identity(),'status':'running',
             'packageManifest':digest((package/'PACKAGE-MANIFEST.json').read_bytes()),'actions':[],'peers':[]}
    def write():(folder/'manifest.json').write_text(json.dumps(receipt,indent=2)+'\n')
    def action(text):receipt['actions'].append(text);write()
    try:
        with campaign_browser(package,viewport={'width':1280,'height':900},accept_downloads=True) as (page,base):
            receipt['chromium']=page.context.browser.version
            page.goto(base);page.locator('#load-save').set_input_files(args.campaign/'crashed-source.json')
            page.wait_for_function("document.querySelector('#status').textContent.includes('Campaign restored')")
            page.click('#night-depart');page.wait_for_function("document.querySelector('#status').textContent.includes('surviving courier and aircraft')")
            assert page.url==base
            action('A city with a resolved finale and a wrecked aircraft stayed open at departure refusal.')
            page.locator('#load-save').set_input_files(args.campaign/'guild-source.json')
            page.wait_for_function("document.querySelector('#status').textContent.includes('Campaign restored')")
            old=page.evaluate('Object.fromEntries(Object.entries(localStorage))')
            page.click('#night-depart');page.wait_for_url('**/long-night/?departure=*')
            page.locator('#dispatch').wait_for();assert '651 CR' in page.locator('#ledger').inner_text()
            assert 'tern' in page.locator('#hold').text_content()
            page.screenshot(path=folder/'dispatch.png')
            action('Departed from the imported v7 city vault through the public city button with equipped Tern, original base and eight completed city jobs.')
            button=page.locator('[data-operation="lamp-nine"]');arrival=time.monotonic();button.click()
            dlg=page.locator('.chapter-player');dlg.wait_for()
            def live():return dlg.evaluate('el=>({...el.dataset})')
            def walk_step(key,axis,direction,target):
                page.keyboard.down(key)
                try:page.wait_for_function("""([axis,direction,target])=> {
                  const d=document.querySelector('.chapter-player').dataset;
                  return Number(d[axis])*direction >= target*direction-.10;
                }""",arg=[axis,direction,target],timeout=10000)
                finally:page.keyboard.up(key)
            for step in range(12):
                d=live();node=d['node']
                route=page.evaluate("""async node=>{
                   const {compileChapter,scopeDistricts}=await import('../src/foundry/chapter.js');
                   const pack=await (await fetch('./campaign.json')).json(),op=pack.operations.find(o=>o.id==='lamp-nine');
                   const c=scopeDistricts(compileChapter(pack.chapters.find(c=>c.id===op.chapter)),op.access);
                   const d=document.querySelector('.chapter-player').dataset,n=c.nodes[node],target=c.sites[n.site].position;
                   const start=[+d.x,+d.z],park=[{position:[+d.roadX,+d.roadZ],radius:2},{position:[+d.airX,+d.airZ],radius:1.45}];
                   const clear=(a,b)=>c.geometry.clearGround(a,b,.38,park),near=p=>Math.hypot(p[0]-target[0],p[1]-target[1])<.5;
                   const key=p=>p.join(','),begin=start.map(v=>Math.floor(v/2)*2+1),queue=[begin],prior=new Map([[key(begin),null]]);
                   let end=null;
                   for(let i=0;i<queue.length;i++){
                     const p=queue[i];if(near(p)){end=p;break;}
                     for(const [x,z] of [[2,0],[-2,0],[0,2],[0,-2]]){
                       const q=[p[0]+x,p[1]+z];if(prior.has(key(q))||!clear(p,q))continue;
                       prior.set(key(q),p);queue.push(q);
                     }
                   }
                   if(!end)throw Error('No keyboard route to '+node);
                   const path=[];for(let q=end;prior.get(key(q));q=prior.get(key(q)))path.unshift(q);
                   const turns=[];let prev=begin,dir='';
                   for(const p of path){
                     const delta=[p[0]-prev[0],p[1]-prev[1]],k=key(delta);
                     if(k===dir)turns[turns.length-1]=p;else turns.push(p);dir=k;prev=p;
                   }
                   return {turns,op:n.op,next:n.next};
                }""",node)
                for x,z in route['turns']:
                    if live()['node']!=node:break
                    for axis,target,pos_key,neg_key in [('x',x,'d','a'),('z',z,'s','w')]:
                        diff=target-float(live()[axis])
                        if abs(diff)>.29:walk_step(pos_key if diff>0 else neg_key,axis,1 if diff>0 else -1,target)
                if node=='record-nine':dlg.screenshot(path=folder/'clinic-checkpoint.png')
                if live()['node']==node and route['op']!='reach':page.keyboard.press('e')
                if route['op']=='complete':
                    page.wait_for_function("document.querySelector('#history').textContent.includes('A Lamp for Number Nine')")
                    break
                page.wait_for_function("expected=>document.querySelector('.chapter-player').dataset.node===expected",arg=route['next'],timeout=5000)
                if route['op']=='checkpoint':
                    dlg.locator('[data-save]').click();dlg.locator('[data-message]').filter(has_text='saved').wait_for()
                    saved_tick=int(live()['tick']);dlg.locator('[data-return]').click()
                    page.goto(base+'long-night/');page.click('#resume');page.locator('#play').click()
                    assert int(live()['tick'])>=saved_tick
                    action('Saved after the real clinic checkpoint, reopened the page and resumed the verified pending operation.')
            else:raise AssertionError('Clinic did not debrief')
            receipt['automatedKeyboardClinicSeconds']=round(time.monotonic()-arrival,3)
            with page.expect_download() as event:page.click('#export')
            exported=folder/'chromium-clinic.json';event.value.save_as(exported)
            peer=subprocess.run(['bun','run','scripts/long_night_campaign.mjs','verify',str(exported.resolve())],cwd=ROOT,
                                check=True,timeout=150,text=True,capture_output=True)
            receipt['peers'].append({'from':'V8','to':'JSC',**json.loads(peer.stdout)})
            assert receipt['peers'][-1]['completed']==['lamp-nine']
            for f in corpus['factions']:
                for item in f['peers']:
                    data=(args.campaign/item['name']).read_bytes();assert digest(data)==item['sha256']
                    proof=page.evaluate("""async text=>{
                      const {restoreLongNight}=await import('../src/long-night/campaign.js');
                      const session=await restoreLongNight(text);
                      return {exact:await session.export()===text,ending:session.state.ending,completed:session.state.completed,credits:session.state.credits};
                    }""",data.decode());assert proof['exact']
                    receipt['peers'].append({'from':'JSC','to':'V8','sha256':item['sha256'],**proof});write()
            assert all(page.evaluate('key=>localStorage.getItem(key)',k)==v for k,v in old.items())
            for actor in (row for row in corpus['actors'] if row['faction']=='guild'):
                path=args.campaign/actor['progress'];assert digest(path.read_bytes())==actor['progressSha256']
                page.locator('#night-file').set_input_files(path)
                page.wait_for_function("document.querySelector('#notice').textContent==='Verified courier record opened.'")
                page.click('#play');dlg.wait_for()
                page.wait_for_function("kind=>document.querySelector('.chapter-player').dataset.actor===kind",arg=actor['kind'])
                initial=live()
                dlg.screenshot(path=folder/(actor['kind']+'-engagement.png'))
                page.keyboard.down('f')
                try:
                    page.wait_for_function("""([node,hp])=>{
                      const d=document.querySelector('.chapter-player').dataset;
                      return d.node!==node||Number(d.actorHp)<hp;
                    }""",arg=[initial['node'],int(initial['actorHp'])],timeout=4000)
                finally:page.keyboard.up('f')
                dlg.locator('[data-return]').click()
                action('Public fire input hit the '+actor['kind']+' in '+initial['mode']+' mode from its verified live campaign checkpoint.')
            before=page.locator('#history').text_content()
            page.locator('#night-file').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"format":"invalid"}'})
            page.wait_for_function("document.querySelector('#notice').dataset.error==='true'")
            assert page.locator('#history').text_content()==before
            with page.expect_download() as event:page.click('#original')
            original=folder/'original-city.json';event.value.save_as(original)
            assert original.read_bytes()==(args.campaign/'guild-source.json').read_bytes()
            page.click('#return-city');page.wait_for_url('**/?nightReturn=*')
            page.wait_for_function("document.querySelector('#status').textContent.includes('Campaign restored')")
            page.locator('#vault').evaluate('el=>el.open=true')
            with page.expect_download() as event:page.click('#export-save')
            returned=folder/'returned-city.json';event.value.save_as(returned)
            assert returned.read_bytes()==original.read_bytes()
            page.click('#night-journal');page.wait_for_url('**/long-night/?resumeTicket=*')
            page.locator('#dispatch').wait_for();assert page.locator('#history').text_content()==before
            action('Returned to the identical original city and reopened the most recent live Long Night journal.')
            action('Completed and exported the public optional contract. Verified both faction endings across V8 and JavaScriptCore; an invalid import preserved the live journal.')
        receipt['status']='pass'
    except BaseException as e:receipt.update(status='failed',error=repr(e));raise
    finally:write()

if __name__=='__main__':run()
