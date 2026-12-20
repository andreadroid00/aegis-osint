// satellite.js's package entry also pulls in an optional WASM/worker build (top-level await) that bundlers choke on.
// We only need SGP4 + coordinate transforms, so import those modules directly.
export { twoline2satrec } from '../../node_modules/satellite.js/dist/io.js';
export { propagate, gstime } from '../../node_modules/satellite.js/dist/propagation.js';
export { eciToGeodetic, eciToEcf, ecfToLookAngles, degreesLong, degreesLat } from '../../node_modules/satellite.js/dist/transforms.js';
