"""Capture the real linked player's equipment, impact and reload on trusted inputs."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path

from city_browser import campaign_browser
from evidence_identity import source_identity


def digest(data):
    return hashlib.sha256(data).hexdigest()


def run():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--campaign', required=True, type=Path)
    cli.add_argument('--out', required=True, type=Path)
    args = cli.parse_args()
    package = Path(os.environ['SECLUSION_PACKAGE_ROOT']).resolve()
    corpus = json.loads((args.campaign / 'manifest.json').read_bytes())
    assert corpus['status'] == 'pass'
    args.out.mkdir(parents=True, exist_ok=False)
    result = {'status': 'running', 'source': source_identity(), 'captures': [],
              'packageManifest': digest((package / 'PACKAGE-MANIFEST.json').read_bytes())}

    def write():
        (args.out / 'manifest.json').write_text(json.dumps(result, indent=2) + '\n')

    def record(name, frame):
        png = base64.b64decode(frame.pop('png').split(',', 1)[1])
        frame['lowerFieldSha256'] = digest(base64.b64decode(frame.pop('lowerField').split(',', 1)[1]))
        path = args.out / (name + '.png')
        path.write_bytes(png)
        result['captures'].append(dict(name=name, sha256=digest(png), **frame))
        write()
        return digest(png)

    try:
        for kind, motion in [('sentry', 'no-preference'), ('sentry', 'reduce'), ('interceptor', 'no-preference')]:
            row = next(r for r in corpus['actors'] if r['faction'] == 'guild' and r['kind'] == kind)
            progress = args.campaign / row['progress']
            assert digest(progress.read_bytes()) == row['progressSha256']
            with campaign_browser(package, viewport={'width': 1240, 'height': 880}, reduced_motion=motion) as (page, base):
                page.goto(base + 'long-night/')
                page.locator('#night-file').set_input_files(progress)
                page.wait_for_function("document.querySelector('#notice').textContent==='Verified courier record opened.'")
                page.click('#play')
                dialog = page.locator('.chapter-player')
                dialog.locator('[data-instruments]').wait_for()
                tag = kind + '-' + motion
                page.evaluate("""() => {
                    const dialog = document.querySelector('.chapter-player');
                    const canvas = dialog.querySelector('[data-instruments]');
                    let initial;
                    window.captureEquipment = () => {
                        const {width:w,height:h} = canvas;
                        const pixels = canvas.getContext('2d').getImageData(0,0,w,h).data;
                        initial??=pixels.slice();
                        let ink=0, marker=0, moved=0;
                        for(let i=0;i<pixels.length;i+=4){
                            if(pixels[i+3]) ink++;
                            const x=i/4%w,y=Math.floor(i/4/w);
                            // Count solid silhouette changes separately from antialiasing at shared edges.
                            if(x>w*.32&&x<w*.87&&y>h*.6&&y<h*.99&&Math.abs(pixels[i+3]-initial[i+3])>100)moved++;
                            if(Math.abs(x-w/2)<15&&Math.abs(y-h/2)<15&&pixels[i+1]>185&&pixels[i+3]>100)marker++;
                        }
                        const crop=document.createElement('canvas'),x=Math.floor(w*.32),y=Math.floor(h*.6);
                        crop.width=Math.floor(w*.55);crop.height=Math.floor(h*.39);
                        crop.getContext('2d').drawImage(canvas,x,y,crop.width,crop.height,0,0,crop.width,crop.height);
                        return {ink,marker,moved,lowerField:crop.toDataURL(),shots:Number(dialog.dataset.shots),reload:Number(dialog.dataset.reloadLeft),
                            mode:dialog.dataset.mode,hp:dialog.dataset.actorHp,png:canvas.toDataURL()};
                    };
                }""")
                rest = page.evaluate('captureEquipment()')
                assert rest['ink'] > 1000 and not rest['marker']
                record(tag + '-ready', rest)
                page.evaluate("""() => {
                    const d=document.querySelector('.chapter-player').dataset, shots=Number(d.shots);
                    function tick(){
                        if(Number(d.shots)>shots)window.firedEquipment=captureEquipment();
                        else requestAnimationFrame(tick);
                    }
                    requestAnimationFrame(tick);
                }""")
                page.keyboard.down('f')
                try:
                    page.wait_for_function('Boolean(window.firedEquipment)', timeout=5000)
                finally:
                    page.keyboard.up('f')
                shot = page.evaluate('window.firedEquipment')
                assert shot['shots'] > rest['shots'] and shot['marker'] > 10, shot.keys()
                assert shot['hp'] == '' or int(shot['hp']) < int(rest['hp'])
                record(tag + '-fired', shot)
                if kind == 'sentry':
                    assert shot['moved'] < 25 if motion == 'reduce' else shot['moved'] > 250
                if kind == 'sentry':
                    page.evaluate("""() => {
                        const d=document.querySelector('.chapter-player').dataset;
                        let first=0;
                        function tick(){
                            const left=Number(d.reloadLeft);
                            if(!first&&left)first=left;
                            if(left>0&&left<first-2)window.reloadingEquipment=captureEquipment();
                            else requestAnimationFrame(tick);
                        }
                        requestAnimationFrame(tick);
                    }""")
                    page.keyboard.press('r')
                    page.wait_for_function('Boolean(window.reloadingEquipment)')
                    reload_frame = page.evaluate('window.reloadingEquipment')
                    assert reload_frame['reload'] > 0
                    record(tag + '-reload', reload_frame)
                    assert reload_frame['moved'] < 25 if motion == 'reduce' else reload_frame['moved'] > 250
                dialog.screenshot(path=args.out / (tag + '-player.png'))
        result['status'] = 'pass'
    except BaseException as exc:
        result.update(status='failed', error=repr(exc))
        raise
    finally:
        write()


if __name__ == '__main__':
    run()
