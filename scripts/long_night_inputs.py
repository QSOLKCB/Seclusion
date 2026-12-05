"""Original Long Night creator inputs. Each row operates a public Foundry field."""
CAMPAIGN=('long-night','Long Night','The Northern Exchange reopened the evacuation corridor. Below it, WARDEN-09’s discarded instructions are still running the night shift. Follow the copies from a printing office to the morning registry.')
CONTACTS=[
('dispatcher','Mara Vale','Free Haulers dispatcher','Vale carried the Stillwater evidence out of the Exchange. With the corridor open she can finally ask who is still waiting on the other side.'),
('iona-pell','Iona Pell','Night press mechanic','Pell knows a clock by the dents its teeth leave on paper. She has kept both impressions of the last shift.'),
('yusuf-vale','Yusuf Vale','Basin pump keeper','Yusuf’s lift station waters two street levels. Its intake gauge disagrees with the meter in the clinic cellar.'),
('tavi-ren','Tavi Ren','Address archivist','Ren counts households that share a municipal meter, including those who cannot safely sign a public register.'),
('nera-saye','Nera Saye','Quay dispatcher','Saye wears the ferry hook’s old number on her coat. She can settle a cargo dispute by reading the counterweight.'),
('fen-akari','Fen Akari','Signal rigger','Akari built a manual ratchet into the east bell. It has held the morning transmission open one tooth at a time.'),
('rook','Engineer I. Rook','Relay engineer','Rook signed the original annex maintenance note. The courier can now bring the surviving schedule back for retirement.'),
('ada-noll','Ada Noll','Clinic runner','Noll’s evening route ends at a number painted inside a stairwell. It never appeared on the evacuation map.'),
('eli-fair','Eli Fair','Ferry survey pilot','Fair records the wind off the east stacks before accepting passengers on an empty return trip.'),
]
# Site role names are reusable form addresses; every operation gives them district-local IDs and positions.
# Road rectangles use cells. The two districts partition north/south at z=12. Width is sufficient for moving and parked machines.
# Topography tuples give spine X / north cross-street Z / south cross-street Z / east-west service bounds.
MAPS={
'printed-shift':dict(city='Carbon Stairs',districts=('Bindery Ward','Carbon Stairs'),layout=(11,6,16,4,21),finish='amber',body=('courier','shuttle'),
 buildings=[('press-stack',1,2,3,5,11,'amber'),('type-cabinet',20,13,3,2,6,'steel')],
 props=[('print-works','room',5,10,0),('proof-counter','window',7,18,1),('bindery-step','floor',6,19,0)],
 labels=('Pell’s night desk','Proof locker','Press feed','Archive loading turn','Mara’s dispatch window','Flywheel sentry'),encounter=(6,13)),
'waterline':dict(city='Lifting Basin',districts=('Silt Arcade','Lifting Basin'),layout=(9,4,18,3,21),finish='cyan',body=('dray','tern'),
 buildings=[('head-tank',1,1,2,3,13,'concrete'),('sluice-tower',17,13,4,4,8,'cyan')],
 props=[('lift-room','room',18,9,2),('screen-rack','window',5,14,1),('spill-channel','floor',6,15,0)],
 labels=('Yusuf’s gauge desk','Collar cabinet','High-water panel','Basin service turn','Valve docket bench','Arcade watcher'),encounter=(15,13)),
'glass-names':dict(city='Mirror Exchange',districts=('Wire Attic','Mirror Exchange'),layout=(12,7,15,4,21),finish='steel',body=('courier','tern'),
 buildings=[('mirror-spine',2,1,4,6,16,'steel'),('double-meter',20,19,2,3,9,'cyan')],
 props=[('mirror-office','room',5,11,1),('open-frame','doorway',8,12,1),('glass-window','window',17,20,0)],
 labels=('Ren’s address counter','Duplicate meter file','Mirror reader','Freight elevator turn','Two-name registry','Glass carrier'),encounter=(16,5)),
'quiet-crane':dict(city='Bell Quay',districts=('Counterweight Yard','Bell Quay'),layout=(10,5,18,3,22),finish='concrete',body=('dray','shuttle'),
 buildings=[('gantry-west',1,1,2,4,15,'steel'),('ballast-silo',19,12,3,4,12,'concrete')],
 props=[('ballast-room','room',5,10,0),('quay-window','window',16,15,1),('crane-foot','crate',6,16,0)],
 labels=('Saye’s hook desk','Ballast docket','Counterweight reader','Ferry loading turn','Passenger return berth','Gantry watcher'),encounter=(14,13)),
'minute-open':dict(city='Mooring Crown',districts=('East Bell','Mooring Crown'),layout=(8,6,16,2,21),finish='cyan',body=('courier','tern'),
 buildings=[('east-bell-tower',18,1,3,4,18,'amber'),('cable-spool',2,20,3,3,8,'steel')],
 props=[('cable-room','room',17,12,0),('crown-door','doorway',5,12,0),('east-insulator','crate',15,17,0)],
 labels=('Akari’s ratchet bench','Bell timing sleeve','Cable-room terminal','Mooring service turn','East bell handoff','Mooring carrier'),encounter=(14,5)),
'keeps-dawn':dict(city='Dawn Registry',districts=('Dawn Registry','Warmhouse Row'),layout=(11,5,17,3,22),finish='amber',body=('dray','shuttle'),
 buildings=[('registry-clock',2,2,3,3,17,'amber'),('warmhouse-glass',19,13,3,3,8,'cyan')],
 props=[('registry-hall','room',5,10,0),('vestibule','doorway',7,15,1),('public-desk','window',17,19,0)],
 labels=('Rook’s clock bench','Sealed master clock','Morning receiver','Ledger transfer turn','Vale’s morning desk','Clock gate'),encounter=(7,13)),
'lamp-nine':dict(city='Number Nine Stair',districts=('Infirmary Roof','Number Nine Stair'),layout=(10,5,16,3,21),finish='amber',body=('courier','shuttle'),
 buildings=[('stair-tower',3,2,3,3,9,'amber'),('clinic-chimney',18,20,2,3,7,'steel')],
 props=[('clinic-annex','room',5,17,0),('triage-window','window',15,21,1),('stair-landing','floor',6,21,0)],
 labels=('Noll’s night rounds','Lamp shelf','Cellar switch','Night cart turn','Clinic attendant','Empty loading apron'),encounter=(4,13)),
'soundings-book':dict(city='Windward Stacks',districts=('Stack Soundings','Ferry Pilots Row'),layout=(12,4,17,4,20),finish='concrete',body=('courier','tern'),
 buildings=[('west-stack',2,2,2,3,14,'concrete'),('east-stack',19,12,2,3,18,'steel')],
 props=[('pilot-hut','room',5,11,2),('anemometer','crate',16,11,0),('pilot-window','window',7,19,0)],
 labels=('Fair’s dispatch desk','Gauge locker','Soundings reader','Ferry access turn','Pilot charter desk','Old radio post'),encounter=(7,14)),
}
# Node rows use id, opcode, role, player instruction, then operation-specific data. Edges default to the following row.
# Named single-letter references below are site roles. The form driver expands them into stable district-local IDs.
def n(key,op,site,label,**values):return dict(id=key,op=op,site=site,label=label,**values)
def fork(key,yes,no,label):return dict(id=key,op='branch',label=label,faction='guild',yes=yes,no=no)
def finish(key,site,label,reward):return n(key,'complete',site,label,reward=reward)
OPS=[
dict(key='printed-shift',title='The Last Printed Shift',contact='iona-pell',requires=[],reward=54,
 briefing='Mara Vale already opened the Stillwater corridor. A Carbon Stairs loading door is still sealing itself at last night’s hour. Bring press mechanic Iona Pell a legible proof before the remaining instructions roll off the drum.',
 debrief='Pell hangs the corrected proof beside her clock. The next carrier no longer waits under a closing door.',
 nodes=[
 n('ask-press','interact','contact','Ask Pell which drum stamped the order.',dialogue='Two copies, same minute, different tooth mark. Rook closed this press before the Exchange reopened. One of these clocks kept running.'),
 n('enter-bindery','reach','interior','Walk through the bindery doorway to the proof table.',mode='ground'),
 n('inspect-feed','decode','terminal','Read the duplicate time on the press feed.'),
 n('press-interlock','defeat','encounter','Silence the jammed relay sentry at the press exit.',hits=1),
 n('recover-proof','recover','cache','Collect the sheet with the chipped minute mark.',item='clock-proof'),
 n('hold-proof','checkpoint','cache','Record the proof and the stopped press.'),
 n('board-van','enter','garage','Board the courier at the print depot.',mode='road'),
 n('drive-proof','reach','road','Drive the proof to the bindery loading turn.',mode='road'),
 n('handover','deliver','exit','Park and give Vale the marked copy.',item='clock-proof'),
 fork('trace-holders','public-mark','blind-mark','Trace the archive holder’s copy.'),
 n('public-mark','activate','terminal','Open the public log for the signed impression.',next='report-proof'),
 n('blind-mark','decode','private','Strip the household list from the private rubbing.',next='report-proof'),
 n('report-proof','return','contact','Return to Pell with the clock discrepancy.'),
 finish('proof-pay','exit','Report to Vale for the press dispatch fee.',54)]),
dict(key='waterline',title='Water Above the Line',contact='yusuf-vale',requires=['printed-shift'],
 briefing='The forged schedule leaves the upper clinic dry while the street reads full. Yusuf Vale will restart the lift when a courier brings him the collar bearing both pressure marks.',
 debrief='The upper gauge rises. Yusuf puts his own name on the shift book instead of leaving the old automatic signature.',
 nodes=[
 n('ask-lift','interact','contact','Meet Yusuf at the pressure gauge.',dialogue='Street glass says full. My cellar says empty. Take the dray to Silt Arcade and bring me the collar with both scratches.'),
 n('take-dray','enter','garage','Board the basin service vehicle.',mode='road'),
 n('to-arcade','reach','road','Follow the main line to Silt Arcade.',mode='road'),
 n('basin-watch','defeat','encounter','Disarm the roaming arcade relay.',hits=2),
 n('read-pump','reach','interior','Enter the pump chamber and read the high-water line.',mode='ground'),
 n('take-collar','recover','cache','Remove the two-mark pressure collar.',item='pressure-collar'),
 n('stamp-gauge','checkpoint','cache','Record the collar’s high and low readings.'),
 n('return-collar','deliver','contact','Bring the collar back to Yusuf.',item='pressure-collar'),
 fork('pump-order','upper-feed','hidden-feed','Choose the pressure circuit inherited at the Exchange.'),
 n('upper-feed','activate','terminal','Restore the clinic from the published feeder schedule.',next='gauge-return'),
 n('hidden-feed','decode','private','Route the reserve through the unlisted cellar feeder.',next='gauge-return'),
 n('gauge-return','return','contact','Show Yusuf the live readings from both ends.'),
 finish('basin-pay','exit','Countersign the pump docket at the valve bench.',62)]),
dict(key='glass-names',title='Two Names on the Glass',contact='tavi-ren',requires=['waterline'],
 briefing='Two households share one meter in the Mirror Exchange. Tavi Ren needs an independent roof reading before deciding which version of the address file can safely leave the building.',
 debrief='Ren binds a red thread around both names. The address register now pays for two households even when it prints a single meter.',
 nodes=[
 n('hear-ren','interact','contact','Ask Ren about the doubled address.',dialogue='The meter is honest. The register has room for one name. Read the glass carrier from above before you decide which names go on paper.'),
 n('inside-register','reach','interior','Step inside the mirrored records office.',mode='ground'),
 n('mirror-read','decode','terminal','Decode Rook’s duplicate meter timestamp.'),
 n('raise-carrier','enter','pad','Take the shuttle from the Exchange apron.',mode='air'),
 n('scan-glass','air-waypoint','waypoint','Fly to the upper glass listening mark.'),
 n('glass-carrier','defeat','encounter','Break the false carrier above the exchange.',hits=2),
 n('west-reading','air-waypoint','high','Take a second reading west of the stacks.'),
 n('secure-file','checkpoint','contact','Land, disembark and log the two independent readings.'),
 n('collect-file','recover','cache','Take Ren’s paired meter file.',item='meter-twin'),
 fork('name-policy','signed-counter','covered-counter','Use the archive holder’s disclosure policy.'),
 n('signed-counter','deliver','exit','Deliver the file at the open registry window.',item='meter-twin',next='settle-register'),
 n('covered-counter','deliver','contact','Return the sealed file to Ren in person.',item='meter-twin',next='settle-register'),
 finish('settle-register','exit','Close the corrected double-meter account.',68)]),
dict(key='quiet-crane',title='The Quiet Crane',contact='nera-saye',requires=['glass-names'],
 briefing='An empty ferry hook still registers a full passenger load. Nera Saye kept the original counterweight receipt. Deliver it before the night pilot sends another empty boat away.',
 debrief='Saye strikes the false ballast weight off the docket. The first boarding party hears the hook ring once, then settle.',
 nodes=[
 n('hear-saye','interact','contact','Read the crane docket with Nera Saye.',dialogue='The hook is empty. The office swears it weighs sixteen passengers. Find the test weight and I will put the ferry back under a human hand.'),
 n('crane-board','enter','garage','Board the quay works vehicle.',mode='road'),
 n('cross-quay','reach','road','Drive to the counterweight service turn.',mode='road'),
 n('crane-watch','defeat','encounter','Clear the gantry’s roaming relay.',hits=2),
 n('inspect-ballast','reach','interior','Enter the windowed ballast office.',mode='ground'),
 n('copy-weight','recover','cache','Recover the inspector’s counterweight token.',item='weight-token'),
 n('save-weight','checkpoint','cache','Stamp the ballast reading into the shift book.'),
 n('return-weight','deliver','exit','Return the token to the ferry loading desk.',item='weight-token'),
 fork('crane-permit','union-key','quiet-key','Honor the berth operator’s inherited arrangement.'),
 n('union-key','activate','terminal','Set the public hook scale to its inspected weight.',next='crane-report'),
 n('quiet-key','decode','private','Free the unlisted ferry from the false weight queue.',next='crane-report'),
 n('crane-report','return','contact','Tell Saye the hook is balanced.'),
 finish('berth-pay','exit','Collect the charter docket at the passenger berth.',74)]),
dict(key='minute-open',title='A Minute Held Open',contact='fen-akari',requires=['quiet-crane'],
 briefing='Fen Akari has wedged the East Bell one tooth short of its morning chime. Reach both transmitters while he holds the ratchet and bring a physical timing sleeve back to the cable room.',
 debrief='Akari releases the ratchet. The bell loses one minute and the residents gain a full morning to leave.',
 nodes=[
 n('hear-akari','interact','contact','Speak to Akari at the ratchet bench.',dialogue='Don’t race the bell. I can hold this tooth all night. What I need is a second reading where the old mooring lamp used to hang.'),
 n('moor-board','enter','pad','Board the mooring shuttle.',mode='air'),
 n('east-reading','air-waypoint','waypoint','Read the east-bell carrier from the roof mark.'),
 n('moor-carrier','defeat','encounter','Clear the interfering mooring carrier.',hits=2),
 n('reserve-reading','air-waypoint','high','Survey the reserve transmitter above the cable room.'),
 n('hold-window','checkpoint','contact','Land and give Akari the measured phase.'),
 n('open-cable','reach','interior','Walk into the open cable-room doorway.',mode='ground'),
 n('fetch-sleeve','recover','cache','Recover the original bell timing sleeve.',item='bell-sleeve'),
 n('deliver-sleeve','deliver','exit','Deliver the sleeve to the east bell handoff.',item='bell-sleeve'),
 fork('signal-policy','pump-signal','night-signal','Carry the archive holder’s signal into the reserve channel.'),
 n('pump-signal','activate','terminal','Keep the public reserve pump on the morning channel.',next='crown-report'),
 n('night-signal','decode','private','Keep the private night channel on the reserve circuit.',next='crown-report'),
 n('crown-report','return','contact','Tell Akari the old schedule has lost its final minute.'),
 finish('bell-pay','exit','Close the mooring dispatch at the east bell.',86)]),
dict(key='keeps-dawn',title='Who Keeps the Dawn',contact='rook',requires=['minute-open'],
 briefing='The forged Stillwater order is already public evidence or protected Circuit property. Its last working copy is a clock in the Dawn Registry. Rook will retire it if the courier verifies the street, the rooftop and the return desk.',
 debrief='The obsolete schedule stops at the same minute on both copies. Whoever holds the proof now has to answer when the morning desk opens.',
 endings={'guild':'Mara Vale posts the original clock, the corrected feeder rota and the names of paid district stewards. The Guild’s open evacuation corridor now has somebody on watch when the pumps fail.',
          'circuit':'The Circuit retires WARDEN-09’s key and passes local emergency keys to the warmhouses. Households may cross without signing the public register. Rook leaves the corrected clock where every ward can inspect it.'},
 nodes=[
 n('hear-rook','interact','contact','Meet Engineer Rook at the sealed clock bench.',dialogue='I signed the note that led you to the Exchange. The order was false; the clocks obeying it are real. Put this last copy on a route that actually exists.'),
 n('open-registry','reach','interior','Enter the receiver hall through the registry door.',mode='ground'),
 n('recover-clock','recover','cache','Take the master clock off the sealed shelf.',item='master-clock'),
 n('clock-gate','defeat','encounter','Silence the clock gate’s last synthetic sentry.',hits=3),
 n('vestibule-log','checkpoint','cache','Log the recovered clock from the vestibule.'),
 n('drive-clock','enter','garage','Board the registry road vehicle.',mode='road'),
 n('ledger-turn','reach','road','Carry the clock to the ledger transfer turn.',mode='road'),
 n('deliver-clock','deliver','exit','Park and put the clock on Vale’s inspection desk.',item='master-clock'),
 n('verify-roof','enter','pad','Board the inspection shuttle.',mode='air'),
 n('dawn-mark','air-waypoint','waypoint','Verify the morning address above the warmhouse roofs.'),
 n('land-dawn','checkpoint','contact','Land and confirm the last transmitted minute with Rook.'),
 fork('dawn-policy','guild-book','circuit-keys','Resolve the surviving order under the original Exchange ending.'),
 n('guild-book','activate','terminal','Put the restored pump rota on the public morning ledger.',next='guild-pay'),
 finish('guild-pay','exit','Ask Vale to appoint the first public watch.',100),
 n('circuit-keys','decode','private','Retire the forged key and copy the local emergency keys.',next='circuit-pay'),
 finish('circuit-pay','protected','Deliver the household keys to Vale’s protected desk.',96)]),
dict(key='lamp-nine',title='A Lamp for Number Nine',contact='ada-noll',optional=True,requires=[],
 briefing='Noll has a replacement lamp for the unmarked Number Nine stair. The clinic route is open on foot; no rounds, credit deposit or vehicle are needed.',
 debrief='A rectangle of light appears inside the unnumbered stair. Noll can find the return landing without calling out the household’s name.',
 nodes=[
 n('hear-noll','interact','contact','Meet Noll at the night rounds desk.',dialogue='There’s no nine on the outside wall. Come through the waiting room and count the hooks. The lamp goes on the ninth.'),
 n('collect-lamp','recover','cache','Pick up the boxed stair lamp.',item='stair-lamp'),
 n('walk-nine','reach','interior','Walk into the Number Nine waiting room.',mode='ground'),
 n('record-nine','checkpoint','interior','Mark the door so a relief runner can find it.'),
 n('deliver-lamp','deliver','exit','Give the boxed lamp to the clinic attendant.',item='stair-lamp'),
 n('switch-nine','activate','terminal','Switch on the repaired stair light.'),
 n('return-nine','return','contact','Tell Noll the landing is lit.'),
 finish('clinic-pay','exit','Sign for the clinic walking fee.',48)]),
dict(key='soundings-book',title='The Soundings Book',contact='eli-fair',optional=True,requires=['quiet-crane'],
 briefing='Ferry pilot Eli Fair has a return charter and no current wind readings. Fly a two-point sounding from the cold stack to the high warm exhaust, then give the pilot a physical gauge to sign.',
 debrief='Fair enters both readings in ink. The empty ferry will sail on a measured wind, and its return trip can take people home.',
 nodes=[
 n('hear-fair','interact','contact','Meet the ferry pilot at the charter desk.',dialogue='One mark tells me where the wind was. Two tell me which way it went. Take the gauge up before I commit a passenger list.'),
 n('take-gauge','recover','cache','Take Fair’s crosswind gauge.',item='wind-gauge'),
 n('board-ferry','enter','pad','Board the survey shuttle.',mode='air'),
 n('cold-stack','air-waypoint','waypoint','Take the first sounding at the cold stack.'),
 n('warm-stack','air-waypoint','high','Take the high reading at the warm exhaust.'),
 n('record-wind','checkpoint','contact','Land and record the pair of soundings.'),
 n('wind-read','decode','terminal','Compare the cold and warm readings at the reader.'),
 n('give-gauge','deliver','contact','Return the signed gauge to Fair.',item='wind-gauge'),
 finish('ferry-pay','exit','Collect the measured return-charter fee.',59)]),
]

ENCOUNTERS={
 'printed-shift':('press-interlock','sentry'),'waterline':('basin-watch','patrol'),'glass-names':('glass-carrier','interceptor'),
 'quiet-crane':('crane-watch','patrol'),'minute-open':('moor-carrier','interceptor'),'keeps-dawn':('clock-gate','sentry'),
}
def slug(text):
    return '-'.join(''.join(c.lower() if c.isascii() and c.isalnum() else ' ' for c in text).split())
def design(key):
    cfg=MAPS[key];sx,nz,sz,west,east=cfg['layout'];cx=sx+1
    contact,cache,terminal,road,exit_label,encounter=cfg['labels'];room=cfg['props'][0]
    interior=(room[2],room[3]);g=(cx,sz+1);pad=(east-2,nz+1)
    # Three assignments turn off the spine into a western loading lane.
    turn_x=west+3 if key in ('waterline','quiet-crane','keeps-dawn') else cx
    coords=dict(spawn=(sx-1,sz+3),contact=(sx-2,sz+1),cache=(sx-1,nz+2),terminal=(sx+5,nz+1),
        exit=(sx+3,nz+2),road=(turn_x,nz+1),garage=g,pad=pad,waypoint=(cx,nz),high=(cx,12),encounter=cfg['encounter'],interior=interior)
    if key=='lamp-nine':
        coords.update(contact=(9,20),cache=(7,21),terminal=(7,15),exit=(9,14),spawn=(10,20))
    # The two airborne interceptions are surveyed at eight metres and have two metres of horizontal clearance on each side.
    if key in ('glass-names','minute-open'):coords['waypoint']=(cfg['encounter'][0],cfg['encounter'][1]+3)
    coords.update(private=(cx-4,sz-2),protected=(cx-2,sz-1))
    names={'private':('terminal','Unlisted service terminal'),'protected':('exit','Protected household desk'),'spawn':('spawn','Courier arrival'),'contact':('contact',contact),'cache':('cache',cache),'terminal':('terminal',terminal),
        'road':('road',road),'exit':('exit',exit_label),'garage':('garage','Road service bay'),'pad':('pad','Flight apron'),
        'waypoint':('waypoint','District listening mark'),'high':('waypoint','Reserve roof mark'),'encounter':('encounter',encounter),
        'interior':('contact',room[0].replace('-',' ').title())}
    sites={role:dict(id=key+'-'+role,kind=k,label=title,x=coords[role][0],z=coords[role][1],altitude=(8 if role=='waypoint' else 12) if k=='waypoint' else 0)
           for role,(k,title) in names.items()}
    roads=[('north-spine',sx,0,4,12),('south-spine',sx,12,4,12),('north-crosser',west,nz,east-west,3),('south-crosser',west,sz,east-west,3)]
    # Additional connected spurs follow the function of each district rather than duplicating the main route.
    spurs={'printed-shift':('press-slip',6,7,2,4),'waterline':('pump-feeder',15,1,3,5),
      'glass-names':('attic-court',6,5,3,4),'quiet-crane':('quay-return',16,15,3,6),
      'minute-open':('crown-loop',13,15,3,6),'keeps-dawn':('registry-close',6,3,3,4),
      'lamp-nine':('clinic-ambulance',7,17,3,5),'soundings-book':('pilot-quay',16,15,2,6)}
    roads.append(spurs[key])
    return cfg,sites,roads

# Local metre measurements for each hollow room. Alter the original shell through
# the box inspector, keep a clear center aisle, and add purpose-built furniture.
# The last field is a material ID from City Foundry v1.
INTERIORS={
 'printed-shift':((1.20,1.05,1.05),[([-1.9,.47,-.7],[.95,.94,2.4],'steel'),([-1.9,1.08,-1.2],[.83,.28,.55],'amber')]),
 'waterline':((1.15,1.20,1.15),[([2.05,.45,-1.1],[1.0,.9,1.7],'cyan'),([2.05,1.2,-1.1],[.32,.6,.42],'steel')]),
 'glass-names':((1.30,1.30,1.0),[([-2.5,1.05,-.9],[.5,2.1,1.4],'cyan'),([2.5,1.05,-.9],[.5,2.1,1.4],'steel')]),
 'quiet-crane':((1.05,1.1,1.26),[([2.05,.55,-.8],[.84,1.1,2.7],'concrete'),([2.05,1.21,-1.2],[.70,.22,.7],'amber')]),
 'minute-open':((1.0,1.42,1.12),[([-2.1,1.05,-.8],[.58,2.1,1.3],'steel'),([-2.1,2.65,-.8],[.8,.8,.8],'cyan')]),
 'keeps-dawn':((1.32,1.24,1.12),[([-2.45,.55,-1.05],[1.7,1.1,.85],'amber'),([2.45,.55,-1.05],[1.7,1.1,.85],'cyan')]),
 'lamp-nine':((1.18,1.0,1.18),[([-2.08,.32,-.8],[.68,.64,2.4],'concrete'),([2.08,.32,-.8],[.68,.64,2.4],'amber')]),
 'soundings-book':((1.03,1.03,1.32),[([1.9,.48,-.9],[1.12,.96,1.85],'steel'),([1.9,1.05,-.9],[.9,.18,1.5],'cyan')]),
}
