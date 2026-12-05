"""Reproduce the original Long Night campaign through the packaged Foundry forms."""
import argparse
import hashlib
import json
import os
from pathlib import Path
from city_browser import ROOT,OUT,campaign_browser
from evidence_identity import source_identity
from foundry_authoring import Studio
from long_night_inputs import CAMPAIGN,CONTACTS,ENCOUNTERS,INTERIORS,OPS,design,slug

def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()

class Author(Studio):
    def select(self,collection,id):self.choose('scene-objects',collection+'/'+id)
    def form_values(self,values):
        for key,value in values.items():self.fill(key,value)
    def selected(self,collection,id):
        assert self.page.input_value('#scene-objects')==collection+'/'+id,self.page.inner_text('#scene-message')

    def add_object(self,kind,id,x,z,properties=None):
        self.cursor(x,z);self.choose('scene-kind',kind);self.fill('scene-new-object-id',id);self.click('scene-create')
        group={'building':'city.buildings','road':'city.roads'}.get(kind,'sites');self.selected(group,id)
        if properties:
            self.form_values(properties);self.click('scene-apply')

    def geography(self,key):
        cfg,sites,roads=design(key);city_id=key+'-city'
        self.tab('scene');self.page.locator('#scene-district-editor').evaluate('el=>el.open=true')
        self.form_values({'scene-city-id':city_id,'scene-city-title':cfg['city']});self.click('scene-city-apply')
        for old,name in zip(('furnace','siding'),cfg['districts']):
            self.choose('scene-district',old);self.form_values({'scene-district-id':slug(name),'scene-district-name':name})
            self.click('scene-district-rename');assert self.page.input_value('#scene-district')==slug(name)
        for group in ('sites','city.roads','city.buildings'):
            ids=self.page.locator('#scene-objects option').evaluate_all('(rows,prefix)=>rows.map(r=>r.value).filter(v=>v.startsWith(prefix)).map(v=>v.split("/")[1])',group+'/')
            for id in ids:self.select(group,id);self.click('scene-delete')
        self.select('placements','yard-workroom');self.click('scene-delete')
        self.select('assets','relay-room');self.click('scene-delete')
        for id,x,z,w,h in roads:
            self.add_object('road',key+'-'+id,x,z,{'scene-width':w,'scene-depth':h})
        for id,x,z,w,h,height,material in cfg['buildings']:
            self.add_object('building',id,x,z,{'scene-width':w,'scene-depth':h,'scene-height':height})
            self.choose('scene-material',material);self.click('scene-apply')
        for role,s in sites.items():
            self.create_site(s['id'],s['kind'],s['label'],s['x'],s['z'],s['altitude'] if s['kind']=='waypoint' else None)
            self.selected('sites',s['id'])
        for ident,preset,x,z,turn in cfg['props']:
            self.place_prop(ident,preset,x,z);self.selected('placements','placed-'+ident+'-1')
            self.choose('scene-turn',str(turn));self.click('scene-apply');self.click('scene-inspect-asset')
            self.choose('scene-box-material',cfg['finish']);self.click('scene-box-apply')
            if preset=='room':self.furnish(key)
        for id,role in [('courier-at-yard','garage'),('shuttle-at-apron','pad'),('kit-at-bunk','spawn')]:
            self.select('placements',id);s=sites[role];self.form_values({'scene-x':s['x'],'scene-z':s['z']});self.click('scene-apply')
        for id,frame in zip(('yard-car','signal-shuttle'),cfg['body']):
            self.select('assets',id);self.choose('scene-asset-frame',frame)
            self.choose('scene-slot-paint','jade' if cfg['finish']=='cyan' else 'flare' if cfg['finish']=='amber' else 'graphite')
        self.select('assets','shift-kit');self.choose('scene-slot-optic','lens')
        sx,nz,sz,west,east=cfg['layout']
        for id,x,z in [('legacy-start',sx,sz),('legacy-signal',sx,12),('legacy-exit',sx,nz)]:
            self.select('city.markers',id);self.form_values({'scene-x':x,'scene-z':z});self.click('scene-apply')
        return sites,cfg

    def furnish(self,key):
        scale,furniture=INTERIORS[key]
        def box(center,size,material=None):
            for prop,vec in [('center',center),('size',size)]:
                for axis,value in zip('xyz',vec):self.fill('scene-box-'+prop+'-'+axis,round(value,4))
            if material:self.choose('scene-box-material',material)
            self.click('scene-box-apply')
        count=self.page.locator('#scene-box option').count()
        for i in range(count):
            self.choose('scene-box',str(i))
            def resized(prop):return [float(self.page.input_value('#scene-box-'+prop+'-'+axis))*factor for axis,factor in zip('xyz',scale)]
            box(resized('center'),resized('size'))
        for center,size,material in furniture:
            self.click('scene-box-add');box(center,size,material)
        assert self.page.locator('#scene-box option').count()==count+len(furniture)

    def operation(self,op,index):
        key=op['key'];chapter_id=key+'-chapter'
        if index:self.add_chapter(chapter_id,op['title'])
        else:
            self.tab('campaign');self.fill('chapter-id',chapter_id);self.fill('chapter-title',op['title']);self.click('rename-chapter')
        sites,cfg=self.geography(key);nodes=[]
        for i,src in enumerate(op['nodes']):
            row=dict(src)
            if 'site' in row:row['site']=sites[row['site']]['id']
            if row['op'] not in ('branch','choice','complete') and 'next' not in row:row['next']=op['nodes'][i+1]['id']
            nodes.append(row)
        self.graph(nodes)
        self.assignment(key,op['title'],op['contact'],op['briefing'],op['debrief'],op['requires'],
            endings=op.get('endings',{}),optional=op.get('optional',False),new=True)
        if key=='lamp-nine':
            self.fill('op-access',slug(cfg['districts'][1]));self.click('save-operation')
        if index==0:self.choose('operation-choice','first-dispatch');self.click('delete-operation')
        return chapter_id

    def actors(self,path):
        self.tab('campaign');self.page.locator('#encounter-editor').evaluate('el=>el.open=true');self.click('encounter-open')
        for key,(node,kind) in ENCOUNTERS.items():
            self.choose('encounter-op',key);self.choose('encounter-node',node);self.choose('encounter-kind',kind)
        with self.page.expect_download() as transfer:self.click('encounter-export')
        transfer.value.save_as(path)

def check_edit_link(page,base,folder):
    page.goto(base+'long-night/')
    page.get_by_role('link',name='Edit this campaign in Foundry II').click()
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Opened Long Night and its encounter actors')")
    page.locator('#encounter-editor summary').click()
    def choose(key,value):page.select_option('#'+key,value)
    def check_actors():
        for op,(node,kind) in ENCOUNTERS.items():
            choose('encounter-op',op);choose('encounter-node',node)
            assert page.input_value('#encounter-kind')==kind
    def download(id,name):
        with page.expect_download() as transfer:page.click('#'+id)
        target=folder/name;transfer.value.save_as(target);return target
    check_actors()
    original=download('encounter-export','opened-actors.json')
    pack=download('export-pack','opened-campaign.json')
    assert sha(original)==sha(folder/'encounters.json') and sha(pack)==sha(folder/'campaign.json')
    page.fill('#campaign-title','Night dispatch working copy');page.click('#save-meta');page.click('#encounter-open')
    check_actors()
    choose('encounter-op','printed-shift');choose('encounter-kind','patrol')
    edited=download('encounter-export','edited-actors.json')
    assert sha(edited)!=sha(original)
    page.click('#encounter-play')
    dialog=page.locator('dialog.chapter-player[open]');dialog.wait_for()
    with page.expect_download() as recording:dialog.locator('[data-save]').click()
    partial=folder/'custom-actor-prefix.json';recording.value.save_as(partial)
    dialog.locator('[data-return]').click()
    completed=page.evaluate('''async text=>{
      const {restoreLinkedChapter}=await import('../src/foundry/linked-chapter.js');
      const {finishNightOperation}=await import('../src/lab/long-night-route.js');
      const run=restoreLinkedChapter(text);let kind=null;
      finishNightOperation(run,'guild',(n,r,stage)=>{if(stage==='engaged')kind=r.state.actor.kind;});
      if(kind!=='patrol'||run.state.phase!=='clear')throw Error('Authored actor was not playable.');
      return run.exportRun();
    }''',partial.read_text())
    finished=folder/'custom-actor-complete.json';finished.write_text(completed)
    page.click('[data-tab="campaign"]');page.set_input_files('#encounter-replay',finished)
    dialog.wait_for()
    assert dialog.get_attribute('data-phase')=='clear'
    dialog.locator('[data-return]').click();page.click('[data-tab="campaign"]')
    assert not page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('seclusion.campaign.v8'))")
    page.set_input_files('#encounter-import',original)
    page.wait_for_function("document.querySelector('#status').textContent.startsWith('Imported validated encounter actors')")
    check_actors();page.locator('#encounter-editor').screenshot(path=folder/'opened-actor-editor.png')
    return {'downloadedCampaign':sha(pack),'downloadedActors':sha(original),'editedActors':sha(edited),'restored':len(ENCOUNTERS),'customPatrolPlaytest':sha(finished)}

def run():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=OUT/'sec-208/authorship')
    parser.add_argument('--resume',type=Path,help='A prior validated checkpoint produced by this same authoring recipe')
    parser.add_argument('--publish-inputs',action='store_true',help='Install both validated downloads into the checkout’s long-night directory if absent')
    parser.add_argument('--replace-from',type=Path,help='Previous preserved browser exports that the installed identical copies may be revised from')
    args=parser.parse_args();args.out.mkdir(parents=True,exist_ok=False)
    package=Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve();inventory=package/'PACKAGE-MANIFEST.json'
    for row in json.loads(inventory.read_text())['files']:
        if row['path'].startswith(('src/foundry/','foundry/')) and sha(package/row['path'])!=row['sha256']:raise ValueError('Package integrity')
    receipt=args.out/'manifest.json'
    report={'workload':'sec-208-foundry-public-author.v1','packageSha256':sha(inventory),'inputs':sha(Path(__file__).with_name('long_night_inputs.py')),
        'driver':sha(Path(__file__)),'helpers':{name:sha(Path(__file__).with_name(name)) for name in ('foundry_authoring.py','city_browser.py')},'source':source_identity(),'status':'running','operations':[]}
    def save():receipt.write_text(json.dumps(report,indent=2)+'\n')
    save()
    try:
        with campaign_browser(package,viewport={'width':1340,'height':900},accept_downloads=True) as (page,base):
            studio=Author(page,base);report['browser']=page.context.browser.version
            page.set_default_timeout(7000);start=0
            if args.resume:
                proof=json.loads(args.resume.read_text());start=len(proof['operations'])
                evidence=json.loads((args.resume.parent/'manifest.json').read_text())
                prior=evidence['operations'][:start]
                if (not 1<=start<=len(OPS) or evidence['inputs']!=report['inputs'] or len(prior)!=start or
                    prior[-1]['checkpoint']!=sha(args.resume) or [o['id'] for o in proof['operations']]!=[o['key'] for o in OPS[:start]]):
                    raise ValueError('Checkpoint does not match this authoring recipe and its recorded download')
                report['operations']=prior
                page.set_input_files('#import-pack',args.resume);page.wait_for_function("document.querySelector('#status').textContent.startsWith('Imported and validated')")
                report['resumeSha256']=sha(args.resume)
            else:
                studio.identity(*CAMPAIGN)
                for row in CONTACTS:studio.contact(*row)
            for idx,op in enumerate(OPS):
                if idx<start:continue
                key=op['key'];report['editing']=key;save()
                page.context.tracing.start(screenshots=False,snapshots=False,sources=False)
                try:
                    chapter=studio.operation(op,idx)
                    # Until the sixth mandatory assignment exists, keep the most recent
                    # mandatory one temporarily eligible for both endings so a real
                    # validated browser download can survive a process interruption.
                    if idx<6:
                        studio.tab('campaign')
                        if idx:
                            studio.choose('operation-choice',OPS[idx-1]['key'])
                            for f in ('guild','circuit'):studio.fill('op-ending-'+f,'')
                            studio.click('save-operation')
                        if idx<5:
                            studio.choose('operation-choice',key)
                            for f in ('guild','circuit'):studio.fill('op-ending-'+f,'Shift checkpoint.')
                            studio.click('save-operation')
                    checkpoint=args.out/('checkpoint-'+str(idx+1)+'.json')
                    studio.export(checkpoint);doc=json.loads(checkpoint.read_text())
                    authored=next(c for c in doc['chapters'] if c['id']==chapter)
                    assert len(authored['nodes'])==len(op['nodes'])
                    studio.tab('scene');studio.choose('scene-view','plan');studio.select('sites',key+'-interior')
                    page.locator('#scene-canvas').screenshot(path=args.out/(key+'-district.png'))
                    studio.choose('scene-view','space');page.locator('#scene-perspective').screenshot(path=args.out/(key+'-perspective.png'))
                    studio.choose('scene-view','plan')
                    report['operations'].append({'id':key,'chapter':chapter,'checkpoint':sha(checkpoint),'objectives':len(authored['nodes'])});save()
                finally:page.context.tracing.stop(path=args.out/(key+'-trace.zip'))
            campaign=args.out/'campaign.json';encounters=args.out/'encounters.json';studio.export(campaign);studio.actors(encounters)
            report['exports']={f.name:sha(f) for f in [campaign,encounters]}
            exports=[(f,ROOT/'long-night'/f.name) for f in (campaign,encounters)]
            for f,target in exports:
                if target.exists() and target.read_bytes()!=f.read_bytes():
                    if not (args.publish_inputs and args.replace_from and (args.replace_from/f.name).read_bytes()==target.read_bytes()):
                        raise ValueError('Existing official export differs: '+str(target))
            if args.publish_inputs:
                for f,target in exports:
                    if target.exists() and target.read_bytes()==f.read_bytes():continue
                    temp=target.with_suffix('.pending');temp.write_bytes(f.read_bytes());temp.replace(target)
            if all((package/'long-night'/f.name).exists() and sha(package/'long-night'/f.name)==sha(f) for f,_ in exports):
                report['editLink']=check_edit_link(page,base,args.out)
            elif not args.publish_inputs:raise ValueError('Packaged official content differs from Foundry exports')
            if not report['source']['worktreeStatus'] and source_identity()!=report['source']:raise ValueError('Frozen creator source changed')
            report['files']={p.name:sha(p) for p in sorted(args.out.glob('*')) if p.is_file() and p!=receipt}
            report.pop('editing',None);report['status']='pass'
    except BaseException as exc:report['status']='fail';report['error']=repr(exc);raise
    finally:save()
    print(json.dumps(report['exports']))
if __name__=='__main__':run()
