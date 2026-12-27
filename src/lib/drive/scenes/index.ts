// Every ending of every junction, as data.
import type { Scripts } from "../types";
import { AMBER } from "./amber";
import { AMBULANCE } from "./ambulance";
import { CROSSING } from "./crossing";
import { CROSSROADS } from "./crossroads";
import { RED_RIGHT } from "./red-right";
import { ROUNDABOUT } from "./roundabout";

export const SCRIPTS: Scripts = {
  ...AMBER,
  ...RED_RIGHT,
  ...CROSSROADS,
  ...ROUNDABOUT,
  ...CROSSING,
  ...AMBULANCE,
};
