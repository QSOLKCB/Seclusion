"""Exercise native Foundry II authoring controls and measure its packaged high-DPI view."""
import argparse
import hashlib
import json
import os
from pathlib import Path

import city_browser
from city_browser import ROOT, OUT, campaign_browser
from evidence_identity import source_identity
from free_city_observatory import runtime_identity, verify_renderer, distribution

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=OUT/'sec-207/scene')
    parser.add_argument('--backend',choices=['software','native'],default='software')
    args=parser.parse_args()
    if args.backend=='native':
        city_browser.FLAGS=['--enable-gpu','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface']
    package=Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    runtime=runtime_identity(package)
    if runtime!=runtime_identity(ROOT):
        raise ValueError('Studio runtime differs from checkout')
    files=['foundry/studio.html','foundry/studio.css','foundry/scene-editor.css']
    def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()
    if any(digest(ROOT/path)!=digest(package/path) for path in files):
        raise ValueError('Extracted studio page or stylesheet differs')
    folder=args.out;folder.mkdir(parents=True,exist_ok=True)
    report={'workload':'sec-207-scene-editor-ui.v2','status':'running','source':source_identity(),
            'packageRuntimeSha256':runtime['sha256'],'studio':{f:digest(package/f) for f in files},
            'driverSha256':digest(Path(__file__)),'backend':args.backend,'dpr':2,'actions':[]}
    manifest=folder/'manifest.json'
    with manifest.open('x') as stream: json.dump(report,stream)
    def write():
        tmp=manifest.with_suffix('.tmp');tmp.write_text(json.dumps(report,indent=2)+'\n');tmp.replace(manifest)
    def passed(label): report['actions'].append(label);write()
    try:
        with campaign_browser(viewport={'width':1280,'height':960},device_scale_factor=2,accept_downloads=True) as (page,url):
            page.add_init_script("""(() => {
              const P=WebGLRenderingContext.prototype, met=new WeakMap;
              window.sceneGLMetrics=canvas=>met.get(canvas.getContext('webgl'));
              for(const key of ['createBuffer','deleteBuffer','drawArrays','bufferData','bufferSubData']){
                const old=P[key];P[key]=function(...args){
                  let counts=met.get(this);if(!counts){counts={created:0,deleted:0,draws:0,uploads:0};met.set(this,counts);}
                  if(key==='createBuffer')counts.created++;else if(key==='deleteBuffer')counts.deleted++;
                  else if(key==='drawArrays')counts.draws++;else counts.uploads++;
                  return old.apply(this,args);
                };
              }
            })()""")
            page.goto(url+'foundry/studio.html');page.locator('#scene-canvas').wait_for()
            report['browser']=page.context.browser.version
            def sel(id,value): page.select_option('#'+id,value)
            def click(id): page.click('#'+id)
            def fill(id,value): page.fill('#'+id,str(value))
            def value(id): return page.input_value('#'+id)
            def object_id(collection,id): sel('scene-objects',collection+'/'+id)
            def cursor(x,z):
                fill('scene-cursor-x',x);fill('scene-cursor-z',z);page.locator('#scene-cursor-z').press('Tab')
            def checked(id,text): assert text.lower() in page.locator('#'+id).inner_text().lower()
            def screenshot(id,name): page.locator('#'+id).screenshot(path=folder/name)
            page.locator('#scene-district-editor summary').click()
            fill('scene-city-id','bay-city');fill('scene-city-title','Bay City');click('scene-city-apply')
            sel('scene-district','furnace');fill('scene-district-id','basin');fill('scene-district-name','Lifting Basin');click('scene-district-rename')
            sel('scene-split-axis','x');fill('scene-split-cell',14);fill('scene-split-id','wharf');fill('scene-split-name','Clock Wharf');click('scene-split')
            assert value('scene-district')=='wharf'
            click('undo');assert not page.locator('#scene-district option[value="wharf"]').count()
            click('redo');sel('scene-district','wharf')
            sel('scene-join-other','basin');click('scene-join');assert not page.locator('#scene-district option[value="basin"]').count()
            click('undo');assert page.locator('#scene-district option[value="basin"]').count()
            passed('Public city/district naming, partition, access rewrites and reversible join')
            # Template, editable component and a placement in one of the starter's vacant cells.
            sel('scene-preset','prop/doorway');fill('scene-new-asset-id','test-door');click('scene-new-asset')
            assert value('scene-objects')=='assets/test-door'
            sel('scene-box-material','cyan');click('scene-box-apply')
            assert value('scene-box-material')=='cyan'
            cursor(6,20);click('scene-place-asset');assert value('scene-objects')=='placements/placed-test-door-1'
            click('scene-rotate');assert value('scene-turn')=='1'
            click('undo');assert value('scene-turn')=='0'
            click('redo');assert value('scene-turn')=='1'
            passed('Local Y-axis rotation and material edits survive undo and redo')
            # The drag takes place in CSS coordinates while the backing buffer is 2x.
            canvas=page.locator('#scene-canvas');canvas.scroll_into_view_if_needed()
            rect=canvas.bounding_box()
            size=min((rect['width']-44)/24,(rect['height']-42)/24)
            ox=rect['x']+(rect['width']-24*size)/2;oz=rect['y']+(rect['height']-24*size)/2
            pt=lambda x,z:(ox+x*size,oz+z*size)
            # Doorway's left post rotates along +Z in turn 1.
            page.mouse.move(*pt(6.5,21.55));page.mouse.down();page.mouse.move(*pt(7.5,22.55),steps=4);page.mouse.up()
            assert (value('scene-x'),value('scene-z'))==('7','21')
            click('undo');assert (value('scene-x'),value('scene-z'))==('6','20')
            cursor(16,4);sel('scene-kind','site/waypoint');fill('scene-new-object-id','north-beacon');click('scene-create')
            fill('scene-altitude',9);click('scene-apply');assert value('scene-altitude')=='9'
            cursor(12,6);sel('scene-kind','road');fill('scene-new-object-id','supply-lane');click('scene-create')
            fill('scene-width',2);fill('scene-depth',3);click('scene-apply')
            assert (value('scene-width'),value('scene-depth'))==('2','3')
            page.check('#scene-layer-collision');screenshot('scene-canvas','district-plan.png')
            passed('DPR-2 pointer transform, elevated navigation site and sized road segment')
            # Invalid import and over-budget files leave the selected draft intact.
            before=value('scene-objects')
            page.set_input_files('#scene-import-asset',{'name':'oversize.json','mimeType':'application/json','buffer':b' '*(16*1024+1)})
            page.wait_for_function("document.querySelector('#scene-message').textContent.includes('16 KiB')")
            assert value('scene-objects')==before
            local={'id':'local-crate','label':'Imported cache','kind':'prop','boxes':[{'center':[0,.5,0],'size':[1,1,1],'material':'steel'}]}
            page.set_input_files('#scene-import-asset',{'name':'crate.json','mimeType':'application/json','buffer':json.dumps(local).encode()})
            page.wait_for_function("document.querySelector('#scene-objects').value==='assets/local-crate'")
            passed('Bounded local inert asset imported explicitly; oversized input preserves selection')
            object_id('assets','yard-car');sel('scene-slot-paint','jade')
            assert value('scene-slot-paint')=='jade'
            click('scene-bench-start');page.locator('.machine-course[open]').wait_for()
            page.locator('.machine-course [data-return]').click();assert not page.locator('.machine-course').is_visible()
            object_id('assets','shift-kit');sel('scene-slot-optic','lens');click('scene-bench-start');click('scene-bench-fire')
            checked('scene-bench-score','1/1 hits');report['equipmentBench']=page.inner_text('#scene-bench-score')
            passed('Configured machine course opened/returned and configured equipment hit target in verified ephemeral range')
            sel('scene-view','space');space=page.locator('#scene-perspective');space.wait_for()
            def metrics(): return space.evaluate('el=>({...window.sceneGLMetrics(el)})')
            screen=space.evaluate("""el=>{const g=el.getContext('webgl'),ext=g.getExtension('WEBGL_debug_renderer_info');
                return {renderer:g.getParameter(ext.UNMASKED_RENDERER_WEBGL),width:el.width,height:el.height,
                  cssWidth:el.getBoundingClientRect().width,cssHeight:el.getBoundingClientRect().height};}""")
            report['renderer']=screen;report['observedBackend']=verify_renderer(args.backend,screen['renderer'])
            assert screen['width']==int(screen['cssWidth']*2) and screen['height']==int(screen['cssHeight']*2)
            first=metrics();space.focus();space.press('ArrowLeft');space.press('+')
            after=metrics();assert after['created']==first['created']==2 and after['uploads']==first['uploads'] and after['draws']==first['draws']+4
            for i in range(8):
                object_id('sites','north-beacon');fill('scene-altitude',9+i%2);click('scene-apply')
            last=metrics();assert last['created']==2 and last['deleted']==0 and last['uploads']>after['uploads']
            report['buffers']={'beforeOrbit':first,'afterOrbit':after,'afterEdits':last}
            screenshot('scene-perspective','district-perspective.png')
            active=value('scene-objects')
            space.evaluate("""c=>{const gl=c.getContext('webgl'),ext=gl.getExtension('WEBGL_lose_context');
              if(!ext)throw Error('WEBGL_lose_context unavailable');window.sceneRestore=()=>ext.restoreContext();
              c.addEventListener('webglcontextlost',e=>{window.sceneLossPrevented=e.defaultPrevented;},{once:true});ext.loseContext();}""")
            page.wait_for_function("window.sceneLossPrevented && document.querySelector('#scene-view').value==='plan'")
            checked('scene-message','context lost');assert value('scene-objects')==active
            fill('scene-altitude',11);click('scene-apply')
            page.evaluate("async()=>{await new Promise(r=>setTimeout(r,150));window.sceneRestore();}")
            page.wait_for_function("document.querySelector('#scene-message').textContent.includes('restored') && document.querySelector('#scene-view').value==='space'")
            assert value('scene-altitude')=='11' and value('scene-objects')==active
            report['restoredBuffers']=metrics()
            assert report['restoredBuffers']['created']-report['restoredBuffers']['deleted']==2
            passed('Real Chromium context loss restored two buffers, the selected object and the edit made in plan during recovery')
            passed('Two owned GPU buffers across two camera changes and eight altitude edits; camera-only input performs zero geometry uploads')
            click('validate');assert page.locator('#status').get_attribute('data-error')!='true',page.inner_text('#status')
            with page.expect_download() as dl: click('export-pack')
            path=folder/'authored-campaign.json';dl.value.save_as(path);draft=json.loads(path.read_text());chapter=draft['chapters'][0]
            assert chapter['city']['id']=='bay-city' and chapter['city']['title']=='Bay City'
            assert {d['id'] for d in chapter['city']['districts']}=={'basin','wharf','siding'}
            assert 'wharf' in draft['operations'][0]['access'] and 'furnace' not in draft['operations'][0]['access']
            assert any(s['id']=='north-beacon' and s['altitude']==11 for s in chapter['sites'])
            assert any(a['id']=='test-door' and a['boxes'][0]['material']=='cyan' for a in chapter['assets'])
            assert any(a['id']=='supply-lane' and a['w']==2 and a['h']==3 for a in chapter['city']['roads'])
            report['authoredSha256']=digest(path);passed('Edited chapter physically validates and exports through the studio toolbar')
            # Photograph a real authored surface from the same first-person spawn in both finishes.
            object_id('assets','local-crate');cursor(9,17);click('scene-place-asset')
            photos={}
            for material in ('amber','cyan'):
                object_id('assets','local-crate');sel('scene-box-material',material);click('scene-box-apply')
                page.click('[data-tab="play"]');click('test-chapter')
                view=page.locator('.chapter-player[open] canvas[data-view]');view.wait_for()
                pause=page.locator('.chapter-player [data-play]')
                if pause.inner_text()=='Pause':pause.click()
                filename=folder/('playtest-'+material+'.png');view.screenshot(path=filename)
                photos[material]=digest(filename)
                page.locator('.chapter-player [data-return]').click();page.click('[data-tab="scene"]')
            assert photos['amber']!=photos['cyan']
            report['playtestFinishes']=photos;passed('Two selected authored finishes produce distinct packaged player images from the same spawn')
            # Independently exercise the public mount/dispose API inside the same packaged page.
            report['teardown']=page.evaluate("""async()=>{
              const {mountSceneEditor}=await import('../src/foundry/scene-editor.js');
              const {starterChapter}=await import('../src/foundry/chapter.js');
              const host=document.createElement('div');document.body.append(host);
              try{
                const chapter=starterChapter(),widget=mountSceneEditor(host,{getChapter:()=>chapter,getSelection:()=>null,onChange(){},onSelect(){}});
                const control=host.querySelector('#scene-view'),c=host.querySelector('#scene-perspective');
                control.value='space';control.dispatchEvent(new Event('change'));widget.dispose();
                return {...window.sceneGLMetrics(c)};
              }finally{host.remove();}
            }""")
            assert report['teardown']['created']==report['teardown']['deleted']==2
            report['trials']=[];pixels={}
            trial="""async input=>(await import('../src/lab/foundry-performance.js')).foundrySceneTrial(input)"""
            for width in (960,1440):
                for order in ([False,True],[True,False]):
                    for retain in order:
                        row=page.evaluate(trial,dict(width=width,retain=retain))
                        assert row['dpr']==2 and row['drawingBuffer']==[width*2,round(width*.55)*2]
                        assert row['remainingBuffers']==0 and row['created']==row['deleted']==2
                        assert row['hashes'][0]!=row['hashes'][1] and row['hashes']==pixels.setdefault(width,row['hashes'])
                        assert row['draws']==24 and row['uploads']==(2 if retain else 24)
                        row['rendererClass']=verify_renderer(args.backend,row['renderer'])
                        row['order']=order;row['frameMs']=distribution(row['times']);report['trials'].append(row);write()
            passed('Eight A/B trials at DPR 2 across two resolutions and both orders with matching before/after GPU samples.')
        if runtime_identity(package)!=runtime or any(digest(package/f)!=report['studio'][f] for f in files):
            raise ValueError('Served package changed during the trial')
        if not report['source']['worktreeStatus'] and source_identity()!=report['source']:
            raise ValueError('Frozen source changed during the trial')
        report['status']='pass'
    except BaseException as exc:
        report['status']='fail';report['error']=repr(exc);raise
    finally: write()
    print('pass · packaged Foundry II scene · '+str(manifest))
if __name__=='__main__': main()
