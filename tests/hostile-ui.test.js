import {test,expect} from 'bun:test';
import {Seclusion,HOSTILE_RULES,PLAYABILITY_RULES} from '../src/city/state.js';
import {combatReadiness} from '../src/hostile/ui.js';
import {weaponStatus} from '../src/playability/resources.js';
test('current readiness uses the actual handheld and mounted heat cost; history retains its labels',()=>{
 const s=new Seclusion(2096,HOSTILE_RULES).state;
 expect(combatReadiness(s)).toBe('Ready');
 const heavy={...s,gear:{...s.gear,equipped:{...s.gear.equipped,frame:'heavy'},heat:67}};
 expect(combatReadiness(heavy)).toContain('Overheated');
 expect(combatReadiness({...heavy,gear:{...heavy.gear,heat:66}})).toBe('Ready');
 const road={...s,mode:'street',hostile:{...s.hostile,rigs:{...s.hostile.rigs,road:'road-projector'}},playability:{...s.playability,mounted:{...s.playability.mounted,road:{...s.playability.mounted.road,heat:72}}}};
 expect(combatReadiness(road)).toContain('Overheated');
 expect(combatReadiness({...s,gear:{...s.gear,reloadLeft:30}})).toBe('Reloading · 0.5 s');
 expect(combatReadiness({...s,weapon:{...s.weapon,mag:0}})).toContain('R to reload');
 expect(combatReadiness({...s,weapon:{...s.weapon,mag:0,reserve:0}})).toContain('No reserve');
 expect(combatReadiness({...s,phase:'dead'})).toBe('Weapon unavailable');
 const old=new Seclusion(2096,PLAYABILITY_RULES).state;
 expect(combatReadiness(old)).toBe(weaponStatus(old));
});
