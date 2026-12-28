// The film, shot by shot: which seconds of the take, and the words over them. Read by build.mjs.
//
// A time is [event of the take, seconds after it]; the events are the ones record.mjs writes down.
// `cut: true` puts the word "Cut" on the first second of a piece that does not follow on from the one before.
// A caption stays until the next one, or until one with no text.

/**
 * Under the school's board. The class on it is made up, and the page says so on screen for the whole shot;
 * the film says it again, and that a learner's drive does not reach the board yet.
 */
const SCHOOL = {
  text: "For a driving school, a class board: the rules to teach again first, in the learners' words.",
  small: "The class shown is a made-up sample. A learner's drive is not sent to the board yet.",
};

/** Longest wait for the model that the opening shows whole; a longer one is cut in the middle, and says so. */
const READING = 3.1;

export function shots(t, has = () => false) {
  const first = [];
  const reading = t("amber.wrong ride") - t("amber.wrong sent");
  const whole = reading <= READING;
  const live = "Cá Vàng học lái, live at ca-vang.vercel.app";
  const take = whole ? "One unbroken take so far. The model reads each sentence as it is sent." : "The model reads each sentence as it is sent.";
  const opening = [
    { at: 0, text: "You teach the fish the rule. It drives on your words.", small: live },
    { at: ["amber.wrong ride", -0.1], text: "It was told to beat the yellow light. So it does.", small: live },
    { at: ["amber.wrong ticket", 0.3], text: "The ticket quotes you, with the fine.", small: "Every sentence in this film is typed. Nobody speaks." },
    { at: ["amber.wrong why", 0.1], text: "On its back, the article of Vietnam's road traffic law.", small: "Every sentence in this film is typed. Nobody speaks." },
    { at: ["amber.wrong again", 0], text: "So you teach it again, in your own words.", small: take },
    { at: ["amber.right ride", -0.1], text: "Same junction, new sentence. Now it stops at the line.", small: take },
  ];
  if (whole) {
    first.push({ id: "1 yellow light: wrong rule, ticket, taught again, pass (one take)", from: ["amber.wrong typed", -0.5], to: ["amber.right pass", 2.6], captions: opening });
  } else {
    // The wait for the model was long in this take: its middle is left out, and the film says "Cut".
    first.push({ id: "1a yellow light: the wrong rule is sent", from: ["amber.wrong typed", -0.5], to: ["amber.wrong sent", 1.3], captions: opening.slice(0, 1) });
    first.push({ id: "1b yellow light: the drive, ticket, taught again, pass", cut: true, from: ["amber.wrong ride", -1.1], to: ["amber.right pass", 2.6], captions: opening.slice(1) });
  }
  return [
    ...first,
    {
      id: "2a red light: half a rule is sent",
      cut: true,
      from: ["red_right.wrong typed", -0.9],
      to: ["red_right.wrong sent", 1.0],
      captions: [{ at: 0, text: "Half a rule: “On red, just wait.”" }],
    },
    {
      id: "2b red light: it stops and asks for the rest",
      cut: true,
      from: ["red_right.wrong waiting", -0.6],
      to: ["red_right.wrong waiting", 2.9],
      captions: [{ at: 0.5, text: "It stops and asks about the part you left out." }],
    },
    {
      id: "3 crossroads: wrong rule",
      cut: true,
      from: ["crossroads.wrong ticket", -3.3],
      to: ["crossroads.wrong ticket", 2.3],
      captions: [{ at: 0, text: "Six junctions, each with its rule from Vietnam's road law." }],
    },
    {
      id: "4 roundabout: wrong rule",
      cut: true,
      from: ["roundabout.wrong ticket", -3.5],
      to: ["roundabout.wrong ticket", 2.3],
      captions: [{ at: 0, text: "A wrong rule plays out on the road and comes back as a ticket." }],
    },
    {
      id: "5 people crossing: wrong rule",
      cut: true,
      from: ["crossing.wrong ticket", -3.5],
      to: ["crossing.wrong ticket", 2.3],
      captions: [{ at: 0, text: "Each ticket quotes the sentence that caused it." }],
    },
    {
      id: "6 ambulance: wrong rule",
      cut: true,
      from: ["ambulance.wrong ticket", -3.3],
      to: ["ambulance.wrong ticket", 2.3],
      captions: [{ at: 0, text: "You teach each one again until the fish drives it right." }],
    },
    {
      id: "7 mock test: the examiner gets in, the first junction",
      cut: true,
      from: ["state boarding", 0.4],
      to: ["state exam", 5.6],
      captions: [
        { at: 0, text: "Then the mock test. An examiner gets in the back seat." },
        { at: ["state exam", 0.2], text: "No prompting now. It drives all six on what you taught it." },
      ],
    },
    {
      id: "7b mock test: the fourth junction",
      cut: true,
      from: ["state exam", 16.3],
      to: ["state exam", 21.2],
      captions: [{ at: 0, text: "The note on the dashboard is the sentence it is driving on." }],
    },
    {
      // The words stand over the last junction of the test and go when the sheet comes: it fills the picture.
      id: "8 the last junction of the test, and the result sheet",
      cut: true,
      // The product falls silent under its sheet: from here the film's own quiet bed.
      bed: ["sheet", -0.7],
      from: ["sheet", -4.3],
      to: ["sheet read", -0.2],
      captions: [
        { at: 0, text: "Then the result sheet: each junction, with the sentence it was driven on." },
        { at: ["sheet", -0.05], text: "" },
      ],
    },
    // The driving school's board, once its sample class is at the public address (record-board.mjs). Without that take the film goes from the sheet to the end card.
    ...(has("school")
      ? [
          {
            // Filmed in a lower window, so that these words stand under the page and cover none of it.
            id: "9 the driving school's board with its sample class",
            take: "school",
            cut: true,
            quiet: true,
            from: ["start", 0.3],
            to: ["end", -0.2],
            captions: [{ at: 0, text: SCHOOL.text, small: SCHOOL.small, pos: "bottom" }],
          },
        ]
      : []),
    { id: "10 end card", end: 8.5 },
  ];
}
