// Three.js from npm (pinned in package.json). Everything imports THREE from here, never from 'three' directly,
// so the settings below apply before any colour or material is made.
import * as T from 'three';
// Keep the r128 look: r128 did no colour-space conversion (hex colours and textures were used as-is, output
// written straight to the screen). Since r152 three converts sRGB <-> linear by default; switching that off
// here, together with renderer.outputColorSpace = LinearSRGBColorSpace (core/renderer.js), renders exactly
// as before. Light intensities are multiplied by PI in core/renderer.js for the same reason (the old
// lighting model, removed in r165, multiplied by PI internally).
T.ColorManagement.enabled = false;
// inline export on purpose: tools/relink.cjs keeps it as written (it would drop a bare re-export of an import)
export const THREE = T;
