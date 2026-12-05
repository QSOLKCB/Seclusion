"""Chromium/V8 public-command campaign parity and actual mission combat input.

The full routes use the production Seclusion API; the final encounter uses the
player UI and trusted fire input from an independently verified checkpoint.
"""
import json
import hashlib
import subprocess
from city_browser import OUT, campaign_browser
from evidence_identity import source_identity, environment

def bun_peer(*args, replay=None):
    return subprocess.run(
        ["bun", "run", "scripts/free_city_replay_peer.mjs", *args],
        cwd=OUT.parent, input=replay, text=True, stdout=subprocess.PIPE,
        check=True, timeout=180,
    ).stdout


report = {"format": "seclusion.free-city.browser-campaign.v1", "status": "running", "source":source_identity(), "environment":environment(), "workload":"sec-205-browser-public-campaign.v1", "routes": [],
          "ownerPlaythrough": False, "renderer": "SwiftShader", "controlQualification": "Separate native courier UI gate; full routes admit public simulation commands in Chromium V8"}
try:
    with campaign_browser(viewport={"width": 1280, "height": 960}, accept_downloads=True) as (page, url):
        page.goto(url)
        page.wait_for_function("!document.querySelector('#play').disabled")
        report["browser"] = page.context.browser.version
        for faction in ("guild", "circuit"):
            result = page.evaluate("""async faction => {
                const {freeCityPlaythrough}=await import('./src/lab/free-city-fixtures.js');
                const {restoreRun}=await import('./src/city/state.js');
                const started=performance.now(),{run,ticks,observations}=freeCityPlaythrough({faction});
                const replay=run.exportRun(),restored=restoreRun(replay);
                if(restored.exportRun()!==replay)throw Error('Chromium replay divergence');
                return {faction,ticks,observations,state:run.state,replay,executionMs:performance.now()-started};
            }""", faction)
            replay = result.pop("replay")
            replay_path = OUT / f"free-city-{faction}-campaign-replay.json"
            replay_path.write_text(replay)
            result["chromiumToBun"] = json.loads(bun_peer("verify", replay=replay))
            bun_replay = bun_peer("generate", faction)
            (OUT / f"free-city-{faction}-bun-replay.json").write_text(bun_replay)
            page.evaluate("""async replay => {
                const {restoreRun} = await import('./src/city/state.js');
                if (restoreRun(replay).exportRun() !== replay) throw Error('Bun to Chromium replay divergence');
            }""", bun_replay)
            result["bunToChromiumSha256"] = hashlib.sha256(bun_replay.encode()).hexdigest()
            assert result["state"]["story"]["ending"] == faction
            assert all(c["status"] == "COMPLETED" for c in result["state"]["freeCity"]["contracts"])
            page.locator('#load-save').set_input_files({"name": "verified-route.json", "mimeType": "application/json", "buffer": replay.encode()})
            page.wait_for_function("document.querySelector('#state').dataset.completedContracts==='8'")
            page.click('#free-city-link')
            page.locator('#free-city').screenshot(path=OUT / f"free-city-{faction}-complete.png")
            result["replayFile"] = replay_path.name
            report["routes"].append(result)
            (OUT / 'free-city-browser-campaign.json').write_text(json.dumps(report, indent=2)+'\n')
        fixture = page.evaluate("""async () => {
            const f=await import('./src/lab/free-city-fixtures.js');
            const r=f.prepareCity(f.completedCampaign());f.accept(r,'recovery');f.walkTo(r,[-10,50]);
            // Aim uses admitted bounded mouse-look units. Firing remains native input.
            for(let i=0;i<10;i++){
                const s=r.state,n=s.encounters[0],yaw=Math.atan2(s.position[0]-n.position[0],s.position[1]-n.position[1]);
                const delta=Math.atan2(Math.sin(yaw-s.yaw),Math.cos(yaw-s.yaw));
                r.step([0,0,Math.max(-127,Math.min(127,Math.round(delta/.004))),0,0,0,0,0,0,0]);
            }
            return r.exportRun();
        }""")
        (OUT / 'free-city-combat-initial.json').write_text(fixture)
        page.locator('#load-save').set_input_files({"name": "combat-checkpoint.json", "mimeType": "application/json", "buffer": fixture.encode()})
        page.wait_for_function("document.querySelector('#status').textContent.includes('restored')")
        page.locator('#play').press('Enter')
        page.wait_for_function("document.querySelector('#state').textContent.startsWith('Live')")
        # The guard is visible through the actual open doorway. It may approach;
        # fixed yaw remains aligned along the doorway's central axis.
        page.keyboard.down('f')
        try:
            page.wait_for_function("document.querySelector('#status').textContent.includes('Hostile unit disabled')", timeout=15000)
        finally:
            page.keyboard.up('f')
        page.keyboard.press('Escape')
        page.locator('.viewport').screenshot(path=OUT / 'free-city-hostile-defeated.png')
        page.locator('#vault').evaluate('el=>el.open=true')
        with page.expect_download() as download:
            page.click('#export')
        download.value.save_as(OUT / 'free-city-combat-replay.json')
        combat = json.loads((OUT / 'free-city-combat-replay.json').read_text())
        report['nativeCombatToBun'] = json.loads(bun_peer(
            "verify", replay=(OUT / 'free-city-combat-replay.json').read_text()
        ))
        assert combat['result']['encounters'][0]['status'] == 'defeated'
        assert combat['result']['encounters'][0]['hp'] == 0
        assert combat['result']['weapon']['shots'] > json.loads(fixture)['result']['weapon']['shots']
        report['nativeCombat'] = {"input": "trusted keyboard fire", "hostile": "recovery-guard", "status": "defeated", "replay": "free-city-combat-replay.json"}
        page.locator('#import').set_input_files(OUT / 'free-city-combat-replay.json')
        page.wait_for_function("document.querySelector('#status').textContent.startsWith('Verified')")
    assert source_identity() == report['source'], 'Source changed during browser execution'
    report['status'] = 'pass'
except Exception as error:
    report['status'] = 'fail'
    report['error'] = str(error)
    raise
finally:
    (OUT / 'free-city-browser-campaign.json').write_text(json.dumps(report, indent=2)+'\n')
    print(json.dumps({"status": report['status'], "completedFactionRoutes": len(report['routes']), "report": "free-city-browser-campaign.json"}))
