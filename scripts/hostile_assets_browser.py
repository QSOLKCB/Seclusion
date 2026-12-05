"""Render the seven original native opponent assets for visual inspection.

This is explicitly an asset display, not a gameplay playthrough. The packaged
native renderer draws the same models used by HostileView. No game state is
created or modified. Public gameplay browser acceptance is a separate gate.
"""
import argparse
import hashlib
import importlib.metadata
import json
import os
from pathlib import Path
import time
from city_browser import campaign_browser
from evidence_identity import source_identity, environment


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--package',type=Path,default=Path(os.environ.get('SECLUSION_PACKAGE_ROOT','.')))
    cli.add_argument('--out',type=Path,required=True)
    args=cli.parse_args();package=args.package.resolve();out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    sha=lambda data:hashlib.sha256(data).hexdigest()
    manifest=json.loads((package/'PACKAGE-MANIFEST.json').read_text())
    assert all(sha((package/r['path']).read_bytes())==r['sha256'] for r in manifest['files'])
    report={'format':'seclusion.hostile-native-assets.v1','status':'running','source':source_identity(),'environment':environment(),
            'playwright':importlib.metadata.version('playwright'),'packageManifestSha256':sha((package/'PACKAGE-MANIFEST.json').read_bytes()),
            'driverSha256':sha(Path(__file__).read_bytes()),'limitations':['Asset display only; no gameplay acceptance is claimed.','SwiftShader is not native owner hardware.']}
    start=time.monotonic()
    def write():
        (out/'manifest.json').write_text(json.dumps(report,indent=2)+'\n')
    write()
    try:
        with campaign_browser(package,viewport={'width':1480,'height':1040},device_scale_factor=1) as (page,base):
            report['chromium']=page.context.browser.version
            # A static text page establishes the packaged origin without
            # starting any campaign or injecting state into an application.
            page.goto(base+'PACKAGE-MANIFEST.json')
            report['assets']=page.evaluate("""async base=>{
             const {Renderer,boxVertices}=await import(base+'vendor/fpsjs/vendor/vanillajs/modules/render-webgl/index.js');
             const {orientation}=await import(base+'vendor/fpsjs/modules/sdk/index.js');
             const {RigidMesh}=await import(base+'src/city/rigid-mesh.js');
             const {CLASSES,CLASS_IDS}=await import(base+'src/hostile/catalogue.js');
             const {hostileModel}=await import(base+'src/hostile/models.js');
             document.title='Seclusion original opponent asset inspection';
             document.head.innerHTML='<style>*{box-sizing:border-box}body{margin:0;padding:18px;background:#101c25;color:#e6efe9;font:15px monospace}h1{font-size:24px;margin:0 0 8px}p{margin:0 0 12px;color:#bcd1d5}main{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}article{background:#172d36;border:1px solid #47606a;padding:10px}h2{font-size:15px;margin:0 0 6px}canvas{display:block;width:100%;height:320px}footer{font-size:12px;padding-top:8px;color:#b9d0ce}</style>';
             document.body.innerHTML='<h1>SECLUSION · Original native opponents</h1><p>Actual packaged renderer · seven procedural silhouettes · asset inspection, not gameplay</p><main></main>';
             window.assetViews=[];const records=[];
             for(const id of CLASS_IDS){
              const spec=CLASSES[id],article=document.createElement('article'),title=document.createElement('h2'),canvas=document.createElement('canvas'),footer=document.createElement('footer');
              title.textContent=spec.label;footer.textContent=spec.half.map(v=>(v*2).toFixed(2)).join(' × ')+' m body · '+spec.hp+' integrity';article.append(title,canvas,footer);document.querySelector('main').append(article);
              const renderer=new Renderer(canvas),model=hostileModel(id),body=new RigidMesh(renderer,model.body,{retain:true}),detail=new RigidMesh(renderer,model.detail,{retain:true});
              const size=Math.max(...spec.half),ground=renderer.mesh(boxVertices([0,-spec.half[1]-.04,0],[size*4,.06,size*4],[.23,.30,.32]));
              const d=size*3,eye=[-d*.50,spec.half[1]*.55,-d*.87],yaw=Math.atan2(eye[0],eye[2]),pitch=-Math.atan2(eye[1],Math.hypot(eye[0],eye[2]));
              const draw=(damaged=false)=>{const m=hostileModel(id,{hp:damaged?1:spec.hp});body.replaceModel(m.body);detail.replaceModel(m.detail);renderer.gl.clearColor(.07,.12,.16,1);renderer.begin(eye,orientation(yaw,pitch),{fog:.004,fov:.86});renderer.draw(ground);body.draw(0,0,0,.35);detail.draw(0,0,0,id==='drone'?1.1:.35);};draw();
              const gl=renderer.gl,ext=gl.getExtension('WEBGL_debug_renderer_info');
              records.push({id,label:spec.label,half:spec.half,hp:spec.hp,vertices:body.mesh.count+detail.mesh.count,width:canvas.width,height:canvas.height,dpr:devicePixelRatio,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),buffers:renderer.meshes.size});
              window.assetViews.push({renderer,draw});
             }return records;
            }""",base)
            page.screenshot(path=out/'original-opponents.png',full_page=True)
            page.evaluate('()=>assetViews.forEach(v=>v.draw(true))')
            page.screenshot(path=out/'damaged-opponents.png',full_page=True)
            report['teardown']=page.evaluate('()=>assetViews.map(v=>{v.renderer.dispose();return v.renderer.meshes.size;})')
            assert report['teardown']==[0]*7
            report['status']='passed'
    except BaseException as error:
        report['status']='failed';report['error']=repr(error);raise
    finally:
        report['seconds']=round(time.monotonic()-start,3)
        report['files']=[{'path':p.name,'sha256':sha(p.read_bytes())} for p in sorted(out.iterdir()) if p.is_file() and p.name!='manifest.json']
        write()


if __name__=='__main__':
    main()
