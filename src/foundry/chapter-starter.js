// SPDX-License-Identifier: Apache-2.0
import {CHAPTER_FORMAT,makeAsset,makeSite} from './chapter-data.js';

export function starterSource() {
  const sites=[
    ['spawn','crew-bunk','Crew bunk',10,19],['garage','motor-yard','Motor yard',12,19],
    ['road','viaduct-turn','Viaduct turn',12,10],['pad','roof-apron','Flight apron',16,10],
    ['waypoint','lantern-mast','Lantern mast',16,5],['contact','shift-office','Shift office',10,17],
    ['cache','parcel-locker','Parcel locker',10,16],['exit','archive-door','Archive door',14,10],
    ['terminal','traffic-feed','Traffic feed',13,10],['encounter','service-court','Service court',8,14],
  ].map(([kind,id,label,x,z])=>({...makeSite(kind,id,x,z),label}));
  const city={format:'seclusion.city.v1',id:'lantern-quarter',title:'Lantern Quarter',grid:{width:24,height:24},
    districts:[{id:'furnace',name:'Furnace Court',x:0,z:0,w:24,h:12},{id:'siding',name:'Siding Yard',x:0,z:12,w:24,h:12}],
    buildings:[{id:'pump-house',district:'furnace',x:2,z:3,w:4,h:4,height:9,material:'steel'},
      {id:'spillway',district:'siding',x:1,z:15,w:4,h:5,height:6,material:'concrete'}],
    roads:[{id:'apron-lane',district:'furnace',x:8,z:0,w:12,h:12},{id:'siding-lane',district:'siding',x:8,z:12,w:12,h:12}],
    markers:[{id:'legacy-start',district:'siding',x:10,z:19},{id:'legacy-signal',district:'siding',x:10,z:16},
      {id:'legacy-exit',district:'furnace',x:14,z:10}],
    mission:{title:'Lantern signal walk',spawn:'legacy-start',relays:['legacy-signal'],exit:'legacy-exit'}};
  const assets=[makeAsset('machine','yard-car','Siding courier','courier'),makeAsset('machine','signal-shuttle','Signal shuttle','shuttle'),
    makeAsset('equipment','shift-kit','Shift service kit'),makeAsset('prop','relay-room','Relay room','room')];
  const placements=[
    {id:'courier-at-yard',asset:'yard-car',x:12,z:19,turn:0},{id:'shuttle-at-apron',asset:'signal-shuttle',x:16,z:10,turn:0},
    {id:'kit-at-bunk',asset:'shift-kit',x:10,z:19,turn:0},{id:'yard-workroom',asset:'relay-room',x:5,z:10,turn:0},
  ];
  const nodes=[
    {id:'briefing',op:'interact',label:'Ask the shift clerk about the outage',site:'shift-office',dialogue:'A relay case survived the blackout. Take it to the survey crew before the line goes quiet.',next:'recover-case'},
    {id:'recover-case',op:'recover',label:'Collect the relay case',site:'parcel-locker',item:'relay-case',next:'board-courier'},
    {id:'board-courier',op:'enter',label:'Board the yard courier',site:'motor-yard',mode:'road',next:'drive-north'},
    {id:'drive-north',op:'reach',label:'Drive to the viaduct turn',site:'viaduct-turn',mode:'road',next:'handoff'},
    {id:'handoff',op:'deliver',label:'Deliver the case to the archive',site:'archive-door',item:'relay-case',next:'save-shift'},
    {id:'save-shift',op:'checkpoint',label:'Record the handoff',site:'archive-door',next:'board-flight'},
    {id:'board-flight',op:'enter',label:'Board the signal shuttle',site:'roof-apron',mode:'air',next:'scan-mast'},
    {id:'scan-mast',op:'air-waypoint',label:'Scan the lantern mast at eight metres',site:'lantern-mast',next:'choose-recipient'},
    {id:'choose-recipient',op:'choice',label:'Choose who receives the transmission',site:'shift-office',guild:'guild-signal',circuit:'circuit-signal'},
    {id:'guild-signal',op:'activate',label:'Open the Guild channel',site:'traffic-feed',next:'guild-ending'},
    {id:'circuit-signal',op:'decode',label:'Decode the Circuit channel',site:'traffic-feed',next:'circuit-ending'},
    {id:'guild-ending',op:'complete',label:'Debrief the Guild courier',site:'archive-door',reward:45},
    {id:'circuit-ending',op:'complete',label:'Debrief the Circuit operator',site:'archive-door',reward:55},
  ];
  return {format:CHAPTER_FORMAT,id:'lantern-shift',title:'The Lantern Shift',city,sites,assets,placements,nodes,start:'briefing'};
}
