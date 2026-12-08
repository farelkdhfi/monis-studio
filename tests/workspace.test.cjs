const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'monis-domain-'));
for (const file of ['types.ts', 'catalog.ts', 'lib/setup.ts', 'lib/rental.ts', 'scene/room-layout.ts', 'scene/model-bounds.ts', 'scene/design-layout.ts']) {
  const input = fs.readFileSync(path.join(root, 'features/workspace', file), 'utf8');
  const { outputText } = ts.transpileModule(input, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const output = path.join(temp, file.replace(/\.ts$/, '.js'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, outputText);
}
const { CATALOG, ACCESSORIES, LIMITS, PRESETS } = require(path.join(temp, 'catalog.js'));
const { normalizeSetup, freshSetup, getTotals, getModelKeys, setupSignature } = require(path.join(temp, 'lib/setup.js'));
const { canWalkTo, obstaclesFor, WALK_START } = require(path.join(temp, 'scene/room-layout.js'));
after(() => fs.rmSync(temp, { recursive: true, force: true }));

test('every product and preset has a local visual asset', () => {
  assert.equal(Object.keys(CATALOG).length, 31);
  for (const product of Object.values(CATALOG)) {
    assert.ok(fs.existsSync(path.join(root, 'public', product.image)));
    assert.ok(fs.existsSync(path.join(root, 'public/workspace/models', `${product.id}.glb`)));
  }
  for (const preset of PRESETS) {
    assert.ok(fs.existsSync(path.join(root, 'public', preset.image)));
    for (const model of getModelKeys(preset.setup)) {
      assert.ok(fs.existsSync(path.join(root, 'public/workspace/models', `${model}.glb`)));
    }
  }
});
test('legacy keyboard bundle migrates to two independent selections', () => {
  const migrated = normalizeSetup({ extras: { keyboard: 1, monitor: 9 } }, true);
  assert.equal(migrated.extras.keyboard, 1);
  assert.equal(migrated.extras.mouse, 1);
  assert.equal(migrated.extras.monitor, 2);
  const independent = normalizeSetup({ extras: { keyboard: 1, mouse: 0 } });
  assert.equal(independent.extras.mouse, 0);
  assert.ok(getModelKeys(independent).includes('keyboard'));
  assert.ok(!getModelKeys(independent).includes('mouse'));
});
test('pricing and quantities match the selected products', () => {
  const setup = normalizeSetup({ desk: 'cloud', chair: 'lounge', months: 3, extras: { keyboard: 1, mouse: 1, monitor: 2 } });
  assert.equal(getTotals(setup).monthly, 1_755_000);
  assert.equal(getTotals(setup).total, 5_265_000);
  assert.equal(getTotals(setup).count, 6);
  assert.ok(getModelKeys(setup).includes('monitor-dual'));
  assert.equal(setupSignature(setup), setupSignature({ ...setup, months: 6 }));
});
test('all maximum quantities are valid and independently represented', () => {
  const setup = { ...freshSetup(), extras: Object.fromEntries(ACCESSORIES.map(id => [id, LIMITS[id]])) };
  assert.equal(getTotals(setup).count, 28);
  assert.equal(getModelKeys(setup).length, 32);
  for (const model of getModelKeys(setup)) assert.ok(fs.existsSync(path.join(root, 'public/workspace/models', `${model}.glb`)));
});
test('first-person bounds and furniture collision checks', () => {
  const empty = obstaclesFor(freshSetup());
  assert.ok(canWalkTo(WALK_START[0], WALK_START[2], empty));
  assert.ok(!canWalkTo(0, -.34, empty));
  assert.ok(!canWalkTo(4, 0, empty));
  assert.ok(canWalkTo(-2.5, 3.98, empty));
  assert.ok(!canWalkTo(-2.5, 3.98, obstaclesFor(PRESETS[1].setup)));
});

const { DEFAULT_DESIGN, normalizeDesign, getSceneKeys, centerFor, canPlace, withinSurface, defaultPose, resizeDesign, spawnPoint, canWalk, footprint, editable, assetKey, SCALE } = require(path.join(temp, 'scene/design-layout.js'));
const close = (a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} != ${b}`);
const design = () => normalizeDesign(DEFAULT_DESIGN);
test('two monitors are independently positioned with one shared model asset',()=>{
  const keys=getSceneKeys(normalizeSetup({extras:{monitor:2}}));
  assert.ok(keys.includes('monitor'));assert.ok(keys.includes('monitor:2'));assert.ok(!keys.includes('monitor-dual'));
  assert.equal(assetKey('monitor:2'),'monitor');
  const a=centerFor('monitor',design(),keys),b=centerFor('monitor:2',design(),keys);assert.ok(b.x-a.x>.56);
  const changed={...design(),poses:{'monitor:2':{x:0,z:.1,angle:0}}};close(centerFor('monitor',changed,keys).x,a.x);close(centerFor('monitor:2',changed,keys).z,b.z+.1);
});
test('moving and rotating the desk carries its desktop accessories',()=>{
  const keys=getSceneKeys(normalizeSetup({extras:{monitor:1,keyboard:1,mouse:1}}));
  const before=design(),base=centerFor('oak',before,keys),keyboard=centerFor('keyboard',before,keys);
  const next={...before,poses:{desk:{x:1,z:1,angle:Math.PI/2}}};const moved=centerFor('oak',next,keys),k=centerFor('keyboard',next,keys);
  close(moved.x,base.x+1);close(moved.z,base.z+1);close(k.x-moved.x,keyboard.z-base.z);close(k.z-moved.z,-(keyboard.x-base.x));close(k.angle,Math.PI/2);close(k.y,keyboard.y);
});
test('desk and chair substitutions keep their independent layout offsets',()=>{
  const d={...design(),poses:{desk:{x:.5,z:1,angle:.5},chair:{x:-.2,z:.5,angle:.25}}};
  for(const [desk,chair] of [['oak','mesh'],['walnut','executive'],['cloud','lounge']]){
    const keys=getSceneKeys(normalizeSetup({desk,chair,extras:{}}));const base=centerFor(desk,design(),keys),current=centerFor(desk,d,keys);close(current.x-base.x,.5);close(current.z-base.z,1);close(current.angle,.5);close(centerFor(chair,d,keys).angle,.25);
  }
});
test('placement keeps furniture inside the room and accessories on their support surfaces',()=>{
  const keys=getSceneKeys(normalizeSetup({extras:{keyboard:1,mouse:1,espresso:1}}));const d=design();
  assert.ok(canPlace('oak',{x:0,z:-.1,angle:0},d,keys));assert.ok(!canPlace('oak',{x:20,z:0,angle:0},d,keys));
  assert.ok(canPlace('keyboard',{x:0,z:-.05,angle:0},d,keys));assert.ok(!canPlace('keyboard',{x:0,z:2,angle:0},d,keys));
  assert.ok(!canPlace('espresso',{x:5,z:0,angle:0},d,keys));assert.ok(!editable('room'));assert.ok(!editable('clock'));
});
test('placement rejects new floor overlaps while allowing deliberate rug placement',()=>{
  const keys=getSceneKeys(normalizeSetup({extras:{sofa:1,rug:1}}));const d=design();
  const chair=centerFor('mesh',d,keys),sofa=centerFor('sofa',d,keys);
  assert.ok(!canPlace('mesh',{x:sofa.x-chair.x,z:sofa.z-chair.z,angle:0},d,keys));
  assert.ok(canPlace('rug',{x:.1,z:0,angle:0},d,keys));
});
test('room resizing preserves product dimensions and rejects out-of-bounds edits',()=>{
  const keys=getSceneKeys(freshSetup()),d=design();const large=resizeDesign(d,'large',keys);assert.ok(large);assert.equal(large.size,'large');
  close(footprint('oak',d,keys).halfX,footprint('oak',large,keys).halfX);
  const expanded={...large,poses:{desk:{x:3.4,z:0,angle:0}}};assert.equal(resizeDesign(expanded,'compact',keys),null);
  for(const size of Object.keys(SCALE)){const room={...d,size};const point=spawnPoint(room,keys);assert.ok(point);assert.ok(canWalk(point[0],point[2],room,keys));assert.ok(!canWalk(100,0,room,keys));}
});
test('explore collision follows the edited furniture instead of its original slot',()=>{
  const keys=getSceneKeys(freshSetup()),d={...design(),poses:{desk:{x:1.5,z:1.7,angle:.35}}};const p=centerFor('oak',d,keys);assert.ok(!canWalk(p.x,p.z,d,keys));assert.ok(spawnPoint(d,keys));
});
test('persisted room settings are validated and non-finite positions discarded',()=>{
  const d=normalizeDesign({size:'invalid',wall:'sage',floor:'concrete',quality:'ultra',light:'night',view:'coast',lamps:false,snap:false,poses:{desk:{x:2,z:3,angle:Math.PI*4+.5},chair:{x:Infinity,z:0,angle:0},unknown:{x:2,z:0,angle:0}}});
  assert.equal(d.size,'studio');assert.equal(d.wall,'sage');assert.equal(d.floor,'concrete');assert.equal(d.quality,'ultra');assert.equal(d.light,'night');assert.equal(d.view,'coast');assert.equal(d.lamps,false);assert.equal(d.snap,false);close(d.poses.desk.angle,.5);assert.ok(!d.poses.chair);assert.ok(!d.poses.unknown);
});
test('every selectable model has measured dimensions and every default catalog fits a supported room size',()=>{
  const keys=getSceneKeys({...freshSetup(),extras:Object.fromEntries(ACCESSORIES.map(id=>[id,LIMITS[id]]))});
  for(const key of keys){assert.ok(fs.existsSync(path.join(root,'public/workspace/models',`${assetKey(key)}.glb`)));if(editable(key)){const f=footprint(key,design(),keys);assert.ok(f.halfX>0&&f.halfZ>0);}}
});

const {addMonths,validStart,rentalQuote,createBooking,bookingReceipt}=require(path.join(temp,'lib/rental.js'));
test('rental dates handle short months and leap years',()=>{assert.equal(addMonths('2027-01-31',1),'2027-02-28');assert.equal(addMonths('2028-01-31',1),'2028-02-29');assert.equal(addMonths('2026-12-31',3),'2027-03-31');assert.ok(!validStart('2026-02-31','2026-01-01'));assert.ok(!validStart('2026-01-01','2026-12-08'));assert.ok(validStart('2026-12-08','2026-12-08'));});
test('delivery fee is added once, pickup is free',()=>{const setup={...freshSetup(),months:3};const details={start:'2026-12-09',area:'ubud',method:'delivery'};const q=rentalQuote(setup,details);assert.equal(q.grandTotal,getTotals(setup).total+250000);assert.equal(rentalQuote(setup,{...details,method:'pickup'}).grandTotal,getTotals(setup).total);});
test('booking captures an immutable item and price snapshot',()=>{const setup=freshSetup();const details={start:'2026-12-09',area:'canggu',method:'delivery'};const b=createBooking(setup,details,'MON-TEST','2026-12-08T00:00:00Z');const total=b.total;setup.months=6;details.start='2027-01-01';assert.equal(b.total,total);assert.equal(b.details.start,'2026-12-09');assert.ok(bookingReceipt(b).includes('Simulation only'));assert.ok(bookingReceipt(b).includes('MON-TEST'));});

test('new workspace defaults to night with both rental lamps selected',()=>{
  const setup=freshSetup(),d=normalizeDesign(undefined);
  assert.equal(d.light,'night');assert.equal(d.lamps,true);
  assert.equal(setup.extras.lamp,1);assert.equal(setup.extras.floorlamp,1);
  assert.ok(getModelKeys(setup).includes('lamp'));assert.ok(getModelKeys(setup).includes('floorlamp'));
  assert.equal(getTotals(setup).monthly,1325000);
});
test('saved daylight and removed lamps remain unchanged',()=>{
  const setup=normalizeSetup({desk:'oak',chair:'mesh',extras:{monitor:1,lamp:0,floorlamp:0},months:1});
  const d=normalizeDesign({light:'day',lamps:false});
  assert.equal(d.light,'day');assert.equal(d.lamps,false);
  assert.equal(setup.extras.lamp,0);assert.equal(setup.extras.floorlamp,0);
});
