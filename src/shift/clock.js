// SPDX-License-Identifier: Apache-2.0
import {GroundClock} from '../../vendor/fpsjs/modules/sdk/index.js';
import {invariant} from '../city/invariants.js';

// Match GroundClock's tolerance for floating point slice arithmetic.
const TIME_EPSILON=1e-12;

// Keep at most two seconds of debt, including the incoming frame.
// 4 ticks per slice stay inside GroundClock's five-step catch-up budget
// even when a previous frame ended partway through a tick.
export class ShiftClock {
  #clock=new GroundClock();
  #debt=0;
  #last=null;

  reset(){
    this.#clock.reset();
    this.#last=null;
    this.#debt=0;
  }

  advance(now,update) {
    const dt=(now-(this.#last??now))/1000;
    if(!Number.isFinite(dt)||dt<0||dt+this.#debt>2+TIME_EPSILON)return false;
    this.#last=now;
    this.#debt+=dt;
    for(let i=0;i<15 && this.#debt>0;i++){
      const slice=Math.min(this.#debt,4/60);
      const result=this.#clock.advance(slice,update);
      invariant(result.dropped===0,'SHIFT-CLOCK','Unexpected dropped time');
      this.#debt-=slice;
    }
    return true;
  }
}
