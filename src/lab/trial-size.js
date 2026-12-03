// SPDX-License-Identifier: Apache-2.0
// Match the pinned Renderer.begin() DPR cap without changing vendor code.
// Quarter-CSS-pixel rounding is exact in Chromium layout. Choose a point
// strictly inside [pixels, pixels+1) so floor() cannot lose an edge to drift.
export function trialSize(width,dpr){
 if(![960,1920].includes(width)||!Number.isFinite(dpr)||dpr<=0)throw RangeError('Invalid trial dimensions or DPR');
 const scale=Math.min(dpr,2);
 const css=pixels=>Math.ceil((pixels+.25)/scale*4)/4;
 return {width,height:width*9/16,dpr,scale,cssWidth:css(width),cssHeight:css(width*9/16)};
}
export function sizeTrialCanvas(canvas,width,dpr=globalThis.devicePixelRatio||1){
 const size=trialSize(width,dpr);
 canvas.style.width=size.cssWidth+'px';canvas.style.height=size.cssHeight+'px';
 const rect=canvas.getBoundingClientRect();
 if(Math.floor(rect.width*size.scale)!==size.width||Math.floor(rect.height*size.scale)!==size.height)throw Error('Trial CSS layout cannot produce requested drawing buffer');
 return size;
}
