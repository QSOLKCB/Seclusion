// SPDX-License-Identifier: Apache-2.0
// Paired with the Chromium campaign gate. The only exchange format is an
// ordinary exported player replay, verified by the production restore path.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {freeCityPlaythrough} from '../src/lab/free-city-fixtures.js';
import {restoreRun} from '../src/city/state.js';

assert.equal(Bun.version, '1.4.5');
const [operation, faction] = process.argv.slice(2);
if (operation === 'generate' && ['guild', 'circuit'].includes(faction)) {
  const {run} = freeCityPlaythrough({faction});
  process.stdout.write(run.exportRun());
} else if (operation === 'verify' && faction === undefined) {
  const replay = readFileSync(0, 'utf8');
  assert.equal(restoreRun(replay).exportRun(), replay);
  process.stdout.write(JSON.stringify({
    bun: Bun.revision, engine: 'JavaScriptCore',
    sha256: createHash('sha256').update(replay).digest('hex')
  }));
} else {
  throw Error('Expected generate guild|circuit, or verify with replay on stdin');
}
