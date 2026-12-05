"""Measure packed machine geometry, refit and buffer disposal in actual Chromium."""
import argparse
import hashlib
import json
import os
from pathlib import Path

import city_browser
from city_browser import ROOT, OUT, campaign_browser
from evidence_identity import source_identity, environment
from free_city_observatory import distribution, runtime_identity, verify_renderer


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=OUT / 'sec-206/observatory')
    parser.add_argument('--backend', choices=['software', 'native'], default='software')
    parser.add_argument('--native-vulkan', action='store_true')
    args = parser.parse_args()
    if args.native_vulkan and args.backend != 'native':
        parser.error('--native-vulkan requires --backend native')
    if args.backend == 'native':
        city_browser.FLAGS = ['--enable-gpu']
        if args.native_vulkan:
            city_browser.FLAGS += ['--use-angle=vulkan', '--enable-features=Vulkan', '--disable-vulkan-surface']
    source = source_identity()
    package = Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    identity = runtime_identity(package)
    if identity != runtime_identity(ROOT):
        raise ValueError('Extracted runtime differs from source')
    args.out.mkdir(parents=True, exist_ok=True)
    manifest = args.out / 'manifest.json'
    report = {'format': 'seclusion.machine-observatory.v1', 'workload': 'sec-206-refit-motion.v1',
              'source': source, 'driverSha256': hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
              'packageRuntimeSha256': identity['sha256'], 'environment': environment(), 'backend': args.backend,
              'flags': city_browser.FLAGS, 'warmup': 4, 'samples': 16, 'dpr': 1, 'status': 'running',
              'trials': [], 'limitation': 'Isolated whole-machine render and refit. No optimization promoted.'}
    with manifest.open('x') as output:
        json.dump(report, output)
    def save():
        temporary = manifest.with_suffix('.tmp')
        temporary.write_text(json.dumps(report, indent=2)+'\n')
        temporary.replace(manifest)
    try:
        with campaign_browser(viewport={'width': 1980, 'height': 1180}, device_scale_factor=1) as (page, url):
            page.goto(url)
            page.wait_for_function("!document.querySelector('#play').disabled")
            report['browser'] = page.context.browser.version
            session = page.context.new_cdp_session(page)
            keys = {}
            trial = """async input => (await import('./src/lab/machine-performance.js')).machineTrial(input)"""
            for frame in ('dray', 'tern'):
                for width in (960, 1920):
                    for order in ([False, True], [True, False]):
                        for retain in order:
                            opts = dict(frame=frame,width=width,retain=retain,warmup=report['warmup'],samples=report['samples'])
                            report['pending'] = opts
                            save()
                            row = page.evaluate(trial, opts)
                            row['order'] = order
                            row['observedBackend'] = verify_renderer(args.backend,row['renderer'])
                            row['frameMs'] = distribution(row['samples'])
                            assert row['remainingBuffers'] == 0
                            assert row['pixelSha256'] == keys.setdefault((frame,width),row['pixelSha256'])
                            expected = report['samples']
                            if retain:
                                assert 0 < row['uploadsDuringTrials'] < expected
                            else:
                                assert row['uploadsDuringTrials'] == expected
                            report['trials'].append(row)
                            save()
            # Profile allocation separately from timing. Retain V8's sampled call tree.
            session.send('HeapProfiler.startSampling', {'samplingInterval': 8192})
            for frame in ('dray','tern'):
                page.evaluate(trial,dict(frame=frame,width=960,retain=True,warmup=4,samples=16))
            profile = session.send('HeapProfiler.stopSampling')['profile']
            path = args.out / 'allocation.json'
            path.write_text(json.dumps(profile)+'\n')
            report['allocation'] = {'path': path.name, 'samplingInterval':8192, 'sha256':hashlib.sha256(path.read_bytes()).hexdigest()}
            session.detach()
        if source != source_identity() or identity != runtime_identity(package):
            raise ValueError('Source or served runtime changed')
        report.pop('pending',None)
        report['status'] = 'pass'
    except BaseException as error:
        report.update(status='fail',error=str(error))
        raise
    finally:
        save()
        print(f"{report['status']} · {len(report['trials'])} machine trials · {manifest}")


if __name__ == '__main__':
    main()
