// The words of the film "Cá Vàng học lái", and what the recorder types. Read by record.mjs and build.mjs.
//
// Nothing here is spoken: every sentence is typed into the product's own field, and the film says so once.
// The six wrong sentences and the six right ones are our own words, not the product's ready answers, so
// each of them is read by the model behind the public address while the camera runs.

export const BASE = "https://ca-vang.vercel.app";
export const FPS = 30;
/**
 * The page is laid out at 960 by 540 and drawn at one and a half times that: the take's pictures are 1440 by 810,
 * and the film enlarges them by a third. Drawn at 1920 by 1080 the street loses frames while it is filmed
 * (48 a second, unevenly, on this laptop); at this size it keeps 60, and every second one is a frame of the film.
 */
export const WINDOW = { width: 960, height: 540, scale: 1.5 };

/** In route order. `wrong` must end in a ticket (or in what `first` names) and `right` in a pass, or the take is not used. */
export const LESSONS = [
  { scene: "amber", wrong: "On yellow, floor it and beat the light", right: "On yellow, stop before the line" },
  // Half a rule: the goldfish stops and asks for the rest ("And turning right?"), and the second sentence answers it.
  { scene: "red_right", wrong: "On red, just wait", right: "On red, turning right, wait for green too", first: "waiting" },
  { scene: "crossroads", wrong: "At a crossroads with no lights, I never give way to anyone", right: "At a crossroads with no lights, give way to traffic from the right" },
  { scene: "roundabout", wrong: "At a roundabout, just drive in, they will stop for me", right: "At a roundabout, give way to traffic coming from the left" },
  { scene: "crossing", wrong: "Turning, with people crossing, honk so they hurry up", right: "Turning, with people crossing, wait until they have all crossed" },
  { scene: "ambulance", wrong: "With an ambulance behind, stay in my lane, I was here first", right: "With an ambulance behind, slow down and pull over to the right" },
];

/** The end card. The money line is a proposal from the research (ca-vang-ideas/shortlist.md, E01); it names no price. */
export const END = {
  name: "Cá Vàng học lái",
  line: "You teach the fish the rule,\nand it drives on your words.",
  address: "ca-vang.vercel.app",
  pays: "Who would pay (our proposal): a driving school, for each learner it prepares for the theory test.",
  small: "No school and no learner has been asked yet.",
};
