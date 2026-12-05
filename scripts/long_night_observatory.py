"""Measure matched full-scene transforms on the six verified operation poses."""
import argparse
import hashlib
import importlib.metadata
import json
import math
import os
from pathlib import Path

import city_browser
from city_browser import OUT, ROOT, campaign_browser
from evidence_identity import source_identity
from free_city_observatory import distribution, runtime_identity, verify_renderer

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def run():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--backend',choices=['software','native'],default='software')
    cli.add_argument('--campaign',type=Path,default=OUT/'sec-208/campaign')
    cli.add_argument('--out',type=Path)
    args=cli.parse_args()
    out=args.out or OUT/('sec-208/render-'+args.backend)
    out.mkdir(parents=True,exist_ok=False)
    package=Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    campaign_manifest=args.campaign/'manifest.json'
    if args.backend=='native':
        city_browser.FLAGS=['--use-gl=angle','--enable-gpu','--use-angle=vulkan','--enable-features=Vulkan','--disable-vulkan-surface']
    report={'workload':'long-night-linked-encounter-render.v3','source':source_identity(),'backend':args.backend,'trials':[],
            'launchFlags':list(city_browser.FLAGS),'playwright':importlib.metadata.version('playwright'),
            'driverSha256':sha(Path(__file__)),'warmup':4,'samples':24,'orders':[[False,True],[True,False]],
            'retentionGate':'Exact frame+state hashes and draw counts, fewer uploads in each matched pair, complete teardown.',
            'timing':'Draw submission and separate one-pixel readback-complete wall time in milliseconds. Timings are descriptive.','status':'running'}
    target=out/'manifest.json'
    def write():
        tmp=target.with_suffix('.tmp')
        tmp.write_text(json.dumps(report,indent=2)+'\n')
        tmp.replace(target)
    write()
    try:
        campaign=json.loads(campaign_manifest.read_text())
        assert campaign['status']=='pass','Campaign fixture evidence incomplete'
        expected={(f,k) for f in ('guild','circuit') for k in ('sentry','patrol','interceptor')}
        actors=campaign['actors']
        assert {(a['faction'],a['kind']) for a in actors}==expected and len(actors)==len(expected)
        report.update(campaignManifest=sha(campaign_manifest),packageManifest=sha(package/'PACKAGE-MANIFEST.json'),
                      runtimeSha256=runtime_identity(package)['sha256'])
        assert report['runtimeSha256']==runtime_identity(ROOT)['sha256'],'Build does not match runtime'
        for path in ('long-night/index.html','long-night/dispatch.css','long-night/campaign.json','long-night/encounters.json','src/foundry/chapter-player.css'):
            assert sha(ROOT/path)==sha(package/path),'Packaged player or content mismatch: '+path
        for dpr in (1,2):
            with campaign_browser(package,viewport={'width':1520,'height':880},device_scale_factor=dpr) as (page,base):
                page.goto(base+'long-night/')
                page.wait_for_selector('#source-file',state='attached')
                report['browser']=page.context.browser.version
                cdp=page.context.browser.new_browser_cdp_session()
                report['gpuDevices']=cdp.send('SystemInfo.getInfo')['gpu']['devices']
                cdp.detach()
                for actor in actors:
                    filename=args.campaign/actor['name']
                    assert sha(filename)==actor['sha256']
                    tape=filename.read_text()
                    for width in (960,1440):
                        baseline=None
                        for order in report['orders']:
                            pair={}
                            for retain in order:
                                report['pending']={key:actor[key] for key in ('faction','operation','kind')}
                                report['pending'].update(dpr=dpr,width=width,order=order,retain=retain)
                                write()
                                opts={'width':width,'height':480,'retain':retain,'tape':tape,'samples':report['samples']}
                                result=page.evaluate("async arg=>(await import('../src/lab/long-night-performance.js')).nightRenderTrial(arg)",opts)
                                assert result['kind']==actor['kind'] and result['dpr']==dpr
                                if args.backend=='native':assert 'vulkan' in result['renderer'].lower(),'Expected native Vulkan'
                                assert result['buffer']==[width*dpr,480*dpr] and result['created']==result['deleted']>0
                                assert len(result['times'])==report['samples'] and all(math.isfinite(t) and t>=0 for t in result['times'])
                                visual=(result['after'],result['frames'],result['draws'])
                                if baseline is None:baseline=visual
                                assert visual==baseline and result['draws']>0
                                result.update(rendererClass=verify_renderer(args.backend,result['renderer']),order=order,
                                              faction=actor['faction'],operation=actor['operation'],frameMs=distribution(result['times']),submitMs=distribution(result['submitTimes']),inputSha256=actor['sha256'])
                                report['trials'].append(result);pair[retain]=result;write()
                            assert pair[True]['uploads']<pair[False]['uploads']
        assert len(report['trials'])==96
        assert report['campaignManifest']==sha(campaign_manifest) and report['packageManifest']==sha(package/'PACKAGE-MANIFEST.json')
        assert report['runtimeSha256']==runtime_identity(package)['sha256']
        assert report['driverSha256']==sha(Path(__file__))
        if not report['source']['worktreeStatus']:
            assert source_identity()==report['source'],'Frozen source changed during measurement'
        report['totalUploads']={str(v):sum(r['uploads'] for r in report['trials'] if r['retain']==v) for v in (False,True)}
        report['frameMsByVariant']={str(v):distribution([t for r in report['trials'] if r['retain']==v for t in r['times']]) for v in (False,True)}
        report['submitMsByVariant']={str(v):distribution([t for r in report['trials'] if r['retain']==v for t in r['submitTimes']]) for v in (False,True)}
        report['status']='pass'
        del report['pending']
    except BaseException as error:
        report.update(status='failed',error=repr(error));raise
    finally:
        write()
        print(json.dumps({'status':report['status'],'backend':args.backend,'rows':len(report['trials']),'output':str(target)}),flush=True)

if __name__=='__main__':run()
