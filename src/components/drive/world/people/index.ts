// The puppet guild's door. Everything the rest of the world needs from this folder comes through here,
// under the names it already uses.
//
//   traffic.ts        sitting, standing (the same calls as its own), child, bust, walker, rider
//   street.ts         perched for the stalls' stools, Folk for whoever stands on the pavement
//   city/places.ts    person with reach, wave, watch and float, for the few who are placed by hand:
//                     the policeman, the bread seller, the pupils and who sees them across, the nurse
export { CAST, HAWKER, P, PASSERS, RIDERS, passer, rider } from "./paint";
export { baton, bunch, bust, child, figure, flag, perched, sitting, standing, yoke, type Cut, type Hat, type Locks, type Mien, type Plain, type Ride, type Seated, type Who } from "./figure";
export { during, faces, float, heed, hop, person, reach, round, stride, walker, watch, wave, type Person } from "./person";
export { Folk } from "./folk";
