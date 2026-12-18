// ---------- flight configuration: every flight number that is not an upgradeable stat, and the speed phases.
// Units: metres, seconds, metres/second. Data only: flight-stats.js, flight-phase.js and the systems that read the
// phases use these; nothing else should hold a phase threshold or a per-phase number.

const FLIGHT_CONFIG={
 // base values of the upgradeable stats (flight-stats.js): items change them through modifiers, never by editing these
 base:{
  maxSpeed:50,        // top speed near the ground (thin air high up adds to it, see flight.js altMul)
  boostSpeed:58,      // how fast a boost (a dash in flight) can carry you, near the ground
  timeToMaxSpeed:4,   // seconds from cruise to top speed (used from step 3 of the flight rework)
  boostRampTime:.6,   // seconds a boost takes to reach boostSpeed (step 3)
  lateralAccel:80,    // turn grip, m/s^2: turn radius = speed^2 / lateralAccel (step 3)
  boostDuration:1.2,  // seconds of faster acceleration after a boost (boosts add up)
  boostCharges:2,     // boost / dash charges
  boostRecharge:3,    // seconds per charge, one at a time
  impactPower:1,      // scales holes, damage and the trench
  hitCost:1,          // scales the share of speed every hit costs (TUNE.cost)
 },
 // how flying feels (hero/flight-controller.js). Not upgradeable: items change the stats above instead
 handling:{
  hoverSpeed:13,      // up to this speed he flies like he walks: straight to it, any direction, stops when you let go
  handling:4.5,       //   how fast he follows the stick there (higher = snappier)
  gripBlend:.6,       //   hover handling fades into momentum between hoverSpeed and hoverSpeed x (1 + this)
  accelEase:.15,      // acceleration eases out over this last share of top speed
  overDecay:1.2,      // above top speed (after a boost), how fast speed settles back (per second)
  coast:.45,          // letting go: speed fades at this rate...
  coastDrag:4,        //   ...plus this many m/s each second
  brake:46,           // m/s^2 when pulling straight against your motion (less for a partial pull)
  turnBleed:.35,      // speed lost in hard turns (0 = none)
  reverseTop:.3,      // top speed while backing away, as a share
  latSmooth:12,       // smoothing of the measured sideways acceleration (bank, overlay)
  thinAirFrom:40,     // thin air: from this height (m) up top speed, acceleration and grip grow...
  thinAirSpan:90,     //   ...over this many metres...
  thinAirMax:3.5,     //   ...up to this many times
 },
 boost:{
  kick:14,            // a dash in flight adds this much speed at once (never past boostSpeed)
  lunge:50,           // and shoves him forward this much on top, without changing his velocity...
  lungeFade:.65,      //   ...easing out over this long
 },
 // how his body lies in the air (views/flight-pose.js) and leans into turns (flight.js updBank)
 orient:{
  cruiseSpeed:24,     // fully horizontal from this speed (upright below hoverSpeed); measured like the phases
  orientSmooth:10,    // how fast tilt and roll follow (per second, slerp)
  aimLean:.25,        // share of the lean kept while punching or aiming
  pivot:1.1,          // tilts and rolls pivot this high up the body (x hero size): the waist
  bankRef:40,         // bank angle = atan(sideways accel / bankRef): lower = leans harder
  bankMax:1.1,        // radians, the most he leans
  bankSmooth:6,       // how fast the bank follows (per second)
 },
 // the air around him (views/flight-aura.js); what each phase looks like is PHASE_CONFIG[i].vfx
 vfx:{
  progressBlend:.35,  // how far the look grows toward the next phase's as progress goes 0..1 (0 = only at the threshold)
  specks:30,          // specks of air rushing past, per second per phase
  embers:180,         // embers per second per phase from phase 3 up
  trailSpacing:2.2,   // the fire streak (phases with vfx.trail): a point of it every half this many metres...
  trailSize:1.1,      //   ...its half-width (x hero size)...
  trailLife:.8,       //   ...and how long each part lasts (s), which sets its length
 },
 // flying into things (hero/flight-impact.js)
 impact:{
  scaleLow:.85,       // hole size and damage just past a phase's threshold...
  scaleHigh:1.15,     //   ...and near the next one
  slamSpeed:12,       // falling faster than this (m/s) onto the ground is a slam
 },
 hysteresis:.08,      // a phase is left only below its threshold x (1 - this), so it does not flicker
 phase4Span:.25,      // phase 4 progress runs from its threshold to threshold x (1 + this)
};

// the speed phases, 0..4. threshold: speed (m/s, near the ground) where the phase starts.
// vfx: the look of the air around the hero (views/flight-aura.js): wind opacity w, share of ribbons n, width ww,
//   radius wr, length wl; fire opacity f, heat h, radius fr, length fl; big outer fire o.
// camera: shake: constant shake while in the phase, pull: metres the camera sits farther back while flying in it.
// destruction: radius/dmg of the hole a ram makes (x0.85 just past the threshold up to x1.15 near the next: FLIGHT_CONFIG.impact), passWalls: goes through instead of bouncing off, kills: kills
//   soldiers and tanks instead of shoving them, carsExplode, ground: what a steep fast landing does
//   (none | crater | blast | meteor | cataclysm), blast: the extra explosion on every smash (toon: size of the cartoon
//   fireball, x blast radius), crash: the cataclysm's radius, damage, ring of fireballs, size of the
//   main fireball (x radius), craterDepth (x radius), seconds his own wreckage cannot hurt him, wave: how far (m) the ring of fire
//   runs out over the ground destroying things, in waveTime seconds, with waveDmg; camPull: metres the camera
//   backs off to show it all, for camHold seconds; cracks: the ground split open out to the wave's reach
//   (how many, half-width and depth in m), debrisImmune: blasts do not hurt him.
// vfx trail: 1 leaves a streak of cartoon fire behind him (FLIGHT_CONFIG.vfx.trail*)
// gameplay: sniperSlow: snipers charge slower, superPunch: punches get the flight bonus, rivalSlam: a held Rival slams harder.
const PHASE_CONFIG=[
 {threshold:0,
  vfx:{w:0,n:.15,ww:.06,wr:1,wl:5, f:0,h:0,fr:1.1,fl:3, o:0, trail:0},
  camera:{shake:0,pull:0},
  destruction:{radius:1.9,dmg:30,passWalls:false,kills:false,carsExplode:false,ground:'none',blast:null,debrisImmune:false},
  gameplay:{sniperSlow:false,superPunch:false,rivalSlam:false}},
 {threshold:21,
  vfx:{w:.9,n:.6,ww:.19,wr:1.05,wl:7, f:0,h:0,fr:1.1,fl:3.5, o:0, trail:0},
  camera:{shake:0,pull:0},
  destruction:{radius:1.9,dmg:30,passWalls:false,kills:false,carsExplode:false,ground:'none',blast:null,debrisImmune:false},
  gameplay:{sniperSlow:false,superPunch:false,rivalSlam:false}},
 {threshold:38,
  vfx:{w:1,n:1,ww:.3,wr:1.25,wl:10, f:0,h:.1,fr:1.15,fl:4, o:0, trail:0},
  camera:{shake:0,pull:0},
  destruction:{radius:2.6,dmg:90,passWalls:true,kills:false,carsExplode:false,ground:'crater',blast:null,debrisImmune:false},
  gameplay:{sniperSlow:true,superPunch:true,rivalSlam:true}},
 {threshold:60,
  vfx:{w:.95,n:1,ww:.28,wr:1.7,wl:12, f:.9,h:.6,fr:1.4,fl:6.5, o:0, trail:0},
  camera:{shake:.05,pull:0},
  destruction:{radius:3.4,dmg:220,passWalls:true,kills:true,carsExplode:true,ground:'blast',blast:null,debrisImmune:true},
  gameplay:{sniperSlow:true,superPunch:true,rivalSlam:true}},
 {threshold:79,
  vfx:{w:.8,n:1,ww:.24,wr:2.9,wl:15, f:.95,h:1,fr:1.75,fl:9, o:.9, trail:1},
  camera:{shake:.1,pull:10},
  destruction:{radius:4.4,dmg:500,passWalls:true,kills:true,carsExplode:true,ground:'cataclysm',blast:{radius:7,dmg:200,toon:1.1},
   crash:{radius:20,craterDepth:.2,dmg:400,ring:14,fireball:.95,safe:6,wave:75,waveTime:1.7,waveDmg:250,camPull:95,camHold:2.6,cracks:{count:8,width:3.4,depth:3.5}},debrisImmune:true},
  gameplay:{sniperSlow:true,superPunch:true,rivalSlam:true}},
];
const TOP_PHASE=PHASE_CONFIG.length-1;
export {FLIGHT_CONFIG,PHASE_CONFIG,TOP_PHASE};
