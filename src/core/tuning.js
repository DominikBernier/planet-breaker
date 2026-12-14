// ---------- tuning: the numbers that decide how the game FEELS, in one place.
// Units: metres, seconds, metres/second; damage in hit points (the hero has 150).
// Gameplay reads these when it uses them (TUNE.move.run, not a copy), so a change applies at once:
// press ` (the key left of 1) in `npm run dev` for a slider panel. The panel keeps your edits in this
// browser (localStorage) until you reset them; "Copy changes" puts them on the clipboard so you can
// paste the new values here. Enemy hit points apply to enemies spawned after the change.
// Not here yet: the Rival's attacks (src/enemies/rival.js), gravity G (core/constants.js), item bonuses.
const TUNE={
 move:{
  run:9,             // ground speed (x1.15 per Boots item)
  groundAccel:14,    // how fast ground speed reaches what you press (higher = snappier)
  airAccel:5,        //   the same while jumping or falling
  jump:14,           // jump launch speed
  jumps:2,           // jumps in a row before landing (2 = double jump)
  flyDelay:.22,      // hold Space this long in the air to take off
  fly:16,            // flight speed near the ground; grows with altitude, up to x9 high above
  flyAccel:3.5,      // how fast flight speed follows the stick
 },
 dash:{
  speed:26,          // on the ground
  flySpeed:46,       // in flight (also grows with altitude)
  time:.18,          // length of one tap
  cost:.12,          // stamina per dash (the bar is 0..1)
  holdDrain:.42,     // stamina per second while you keep holding dash
  regen:.4,          // stamina per second after...
  regenDelay:.6,     //   ...this long without dashing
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
  soldier:{hp:20,spd:5.5},
  sniper:{hp:20,spd:0},
  tank:{hp:260,spd:2.6},   // the heavy soldier
  armor:{hp:420,spd:3.2},  // the tank vehicle
  jet:{hp:120,spd:0},      // jets fly by their own rules (src/enemies/jets.js)
  boss:{hp:1800,spd:3},    // the Warden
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
