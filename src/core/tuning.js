// ---------- tuning: the numbers that decide how the game FEELS, in one place.
// Units: metres, seconds, metres/second; damage in hit points (the hero has 150).
// Gameplay reads these when it uses them (TUNE.move.run, not a copy), so a change applies at once:
// press ` (the key left of 1) in `npm run dev` for a slider panel. The panel keeps your edits in this
// browser (localStorage) until you reset them; "Copy changes" puts them on the clipboard so you can
// paste the new values here. Enemy hit points apply to enemies spawned after the change.
// Not here yet: the Rival's attacks (src/enemies/rival.js), gravity G (core/constants.js), item bonuses.
const TUNE={
 move:{
  run:7.5,             // ground speed (x1.15 per Boots item)
  groundAccel:14,    // how fast ground speed reaches what you press (higher = snappier)
  airAccel:5,        //   the same while jumping or falling
  jump:12.5,           // jump launch speed
  jumps:2,           // jumps in a row before landing (2 = double jump)
  flyDelay:.22,      // hold Space this long in the air to take off
 },
 flight:{            // speed builds up while you fly; the stages are fractions of maxSpeed
  maxSpeed:85,      // top speed near the ground (up to x3.5 high above); +5% per Boots item
  accel:12.5,          // how fast speed builds above cruise (fades near the top)
  cruise:13,         // setting off, up to this speed...
  cruiseAccel:10,    //   ...uses this acceleration (higher = quicker off the mark)
  turn:6,            // steering, radians per second, when slow
  turnMax:1.7,       //   and at top speed
  turnLoss:.35,      // speed lost in hard turns
  coast:.45,         // how fast speed fades when you let go (higher = stops sooner)
  brake:46,          // pulling back against your motion
  stage1:.25,        // a white outline of wind
  stage2:.45,        // stronger wind
  stage3:.7,         // fire starts to form
  stage4:.93,        // a huge aura of fire; smashing through a building explodes
 },
 dash:{
  charges:3,
  recharge:2.5,      // seconds per charge, one at a time
  speed:22,          // on the ground
  time:.25,          //   for this long
  boost:14,          // in flight: speed added at once...
  boostTime:1.2,     //   ...then this long (dashes add up)...
  boostAccel:2.2,    //   ...of acceleration multiplied by this
  lunge:58,          // in flight: extra speed during the dash itself, fading out over `time`
 },
 dig:{               // flying fast and low ploughs a trench; everything grows from from to top speed
  from:.4,           // share of top speed where it starts
  reach:7,           // how close to the ground you must be, at top speed
  width:5,           // half-width of the trench at top speed
  depth:2.8,         //   and its depth
 },
 impact:{            // flying into things, per speed stage. radius: hole; slow: part of your speed lost per wall
  s1:{radius:1.9,dmg:30,slow:.16},
  s2:{radius:2.6,dmg:90,slow:.1},
  s3:{radius:3.4,dmg:220,slow:.06},
  s4:{radius:4.4,dmg:500,slow:.04},
  killStage:3,       // below this stage, flying into soldiers and tanks only shoves them
  shove:.55,         //   at this share of your speed
  blastRadius:7,     // the stage 4 explosion
  blastDmg:200,
  bossMul:.5,        // dmg to the Warden and the Rival
 },
 punch:{
  dmg:20,            // a jab (x1.25 per Knuckles item)
  radius:2.3,        // reach of the hit sphere
  comboWindow:.75,   // time to press again to keep the jab, cross, uppercut, finisher combo going
  jabCooldown:.24,   // between combo hits
  finisherCooldown:.62,
  uppercutMul:1.3,   // damage multiplier of the 3rd hit
  finisherMul:3,     //   and of the 4th
  chargeStart:.22,   // hold the button this long before a punch starts charging
  chargeTime:.8,     //   and this long more to full charge
  chargeMul:3,       // a full charge does dmg x (1 + chargeMul)
  chargedCooldown:3, // before the next charged punch
  chargedRecover:.45,// before you can jab again after one
 },
 throw:{
  speed:46,          // how fast a thrown enemy, car or chunk flies
  blastDmg:250,      // slamming a held thing into the ground or a wall
  bigBlastDmg:400,   //   the same with a big held thing (a building chunk, a tank)
 },
 specials:{
  cooldown:12,       // energy ball (Q) and beam (E)
  chargeTime:1.7,    // hold Q/E this long for full power (releasing under 18% of it fizzles)
  ballSpeed:62,
  laserCooldown:12,  // eye laser (R)
  laserDps:200,      // laser damage per second to soldiers
  laserDpsTank:110,  //   to tanks
  laserDpsBoss:70,   //   to the Warden and the Rival
 },
 enemy:{             // hp: hit points; spd: walking speed
  soldier:{hp:20,spd:4.5},
  sniper:{hp:20,spd:0},
  tank:{hp:260,spd:2.1},   // the heavy soldier
  armor:{hp:420,spd:3.2},  // the tank vehicle
  jet:{hp:120,spd:0},      // jets fly by their own rules (src/enemies/jets.js)
  boss:{hp:1800,spd:2.4},    // the Warden
  rival:{hp:2600,spd:0},
 },
 enemyDmg:{          // damage they do to the hero
  rifle:2.5,         // one soldier bullet
  grenade:16,        // the heavy soldier's lobbed shot
  grenadeBoss:20,    //   the Warden's
  melee:20,          // the heavy soldier's punch
  stomp:22,          // the Warden's ground stomp (if you are on the ground)
  sniper:14,
  artillery:40,      // tank shell: this +8 at the centre of the blast, less further out
  rivalBall:30,      // the Rival's energy ball
 },
};
export {TUNE};
