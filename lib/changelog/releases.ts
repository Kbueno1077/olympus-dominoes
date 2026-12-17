/**
 * Curated release notes for the web app.
 *
 * Written for players: features, UI, and feel — not implementation detail.
 * Reconstructed from version bumps and merged work on master; powers `/changelog`.
 */

export type ChangelogRelease = {
  /** Semver, or `unreleased` for work not yet version-bumped. */
  version: string;
  /** ISO date (YYYY-MM-DD) when the version landed, if known. */
  date: string | null;
  /** CSV schema this release treated as current, when known. */
  schema?: number;
  /** One-line summary. */
  summary: string;
  /** Bullet highlights shown on the changelog page. */
  highlights: string[];
};

export const CHANGELOG: ChangelogRelease[] = [
  {
    version: "4.13.0",
    date: "2026-12-17",
    schema: 25,
    summary:
      "Play with Bots 3D, pictures on the home buttons, and a red name when someone passes.",
    highlights: [
      "Play with Bots 3D: a walnut table with ivory tiles. Switch between a seated view and an overhead view, and drag the corners to tilt the table.",
      "Sounds on the 3D table can be turned off in settings. Playing your last tile to win slams it down.",
      "A cover stays up while the 3D table starts, so the flat board does not flash. If 3D cannot start, the same game continues flat.",
      "The 3D setup, menus, and dialogs use the darker wood. Your 3D match is saved apart from the classic table.",
      "Home shows a picture on Play with Bots, Play with Bots 3D, and the score notepad. An open match says Now playing.",
      "When someone passes, their name grows and turns red on both bot tables, the same way it grows when it becomes their turn.",
      "On a narrow phone, tiles on the 3D table start a little smaller, and the table eases out when the train reaches the edge.",
      "One tap turns a tile in your hand. A second tap plays it. Drag along the rack to reorder, or drag to L or R to play.",
    ],
  },
  {
    version: "4.12.0",
    date: "2026-12-07",
    schema: 25,
    summary:
      "A wide table can hide the other hands, and the phone buttons stay within reach.",
    highlights: [
      "On a wide screen, Settings can hide the other hands so the table has more room. Your hand stays.",
      "On a phone, the table buttons are smaller. Pass and the hand tools stay in the middle. The scorepad, settings, and leave stay on the right.",
      "The Android app you install from this site is the newer build.",
    ],
  },
  {
    version: "4.11.0",
    date: "2026-11-29",
    schema: 25,
    summary:
      "Play with bots can wait for you, setup uses the same words as the phone, and the bar and side panels look like frosted paper.",
    highlights: [
      "Home lists Table, Play, and Record in three columns.",
      "Play with bots: Slow, Normal, or Fast for how long the bots think and how the tiles move.",
      "Leave a bot table and end it, or close it without ending. Home offers to continue while that table is still open.",
      "The score notepad and Play with bots use the same words as the phone: Players, Tiles, Format, and Race to.",
      "The Phone and Web cards on the home page no longer open a See how list.",
      "The top bar and the side panels look like frosted paper, and the pixels shift slowly.",
      "The side panels share the same light card.",
      "When a hand ends, you can look at the table before you open the scorepad or deal the next hand.",
      "When your team opens, you can organize your tiles before you choose who leads.",
    ],
  },
  {
    version: "4.10.0",
    date: "2026-10-28",
    schema: 25,
    summary:
      "F-lab seasons follow the active save, plus a chart of Jose’s Coefficient over time.",
    highlights: [
      "F-lab builds its real seasons from the active dataset, so its results stay in step with the games you have saved.",
      "New chart: Jose’s Coefficient over time, on Stats and in F-lab.",
    ],
  },
  {
    version: "4.9.0",
    date: "2026-09-11",
    schema: 25,
    summary:
      "A Cuban score notepad, live watch from the phone QR, and Podium that shares first when it is a tie.",
    highlights: [
      "Score notepad reads as paper: handwritten initials, a pencil fold between the teams, and full names on the standing.",
      "Match setup drops the You seat. Random names fills the chairs, and Race to Other lets you type a target without it snapping back to 100.",
      "Delete a hand that had already gone over the race-to and the pad unlocks, so you can keep scoring.",
      "Scan the QR on the phone scorepad to follow the game here. Pick a name or skip for a nickname, and see who else is in the room.",
      "This Match, This night, and Style points update for the people at that table. Stop watching anytime. From Tools you can see who is on a share and kick them off.",
      "On a phone, Stats, History, Tools, and Watch keep the pad full-width — the side rails become a button.",
      "Podium: tied players share 1st. New trophies — The Floor, Human ATM, Is That Your Big Hand?, and Seasonal Menu. Got Nothing is gone. Keeps Coming Back favors people who kept showing up to lose, not a two-game wipeout.",
      "Compare now shows style points for both sides of a matchup.",
      "Android: install the APK from the home Phone card (button or QR). Not Google Play.",
    ],
  },
  {
    version: "4.8.0",
    date: "2026-09-02",
    schema: 25,
    summary:
      "Play setup matches the score notepad, Style points track the wildest datas, Jose ranking uses KJ, a date range on Stats and History, and Tools for the save.",
    highlights: [
      "Play vs bots setup uses the same choice pills as the score notepad.",
      "Style points: biggest and smallest single datas, and fewest or most datas to win or lose a game. They do not change Jose.",
      "Those extremes show on Stats, on a History night, and as extra Podium trophies.",
      "Jose’s Coefficient on Stats, Compare, Leaderboard, and Podium uses the KJ ranking.",
      "Stats, Compare, and History share a start/end date filter.",
      "Home and How to use follow the phone app: accordions, optional CSV import, and store / QR on the Phone and Web cards.",
      "Tools: hide or restore players, fold duplicate nights, extract a slice into a new dataset, and repair a save.",
      "History match detail has This night — only the people who sat that match, with numbers from that session.",
      "Mode and Format always list every option (55 tiles, 28 tiles, 1 vs 1, 2 vs 2, 2 vs 1, FFA), even when the save has no games there yet.",
      "Those Mode and Format names and icons match the phone app on the score notepad, Play, History cards, and the stats pages.",
    ],
  },
  {
    version: "4.7.0",
    date: "2026-08-18",
    schema: 24,
    summary:
      "Jose matches the phone app, schema 24 imports, open tables, and How to use.",
    highlights: [
      "Jose’s Coefficient matches the phone app.",
      "Phone-app schema 24 exports import here. A web export writes schema 24.",
      "Players you removed on the phone who still have games stay in the file as hidden. Restore them from Tools so they show on the roster and leaderboard again.",
      "Compare → This matchup: A and B are partners on that side. Any means either team, so you can pick more than four people and still count those games.",
      "Import rotating / open-table matches from the app. Every game stays under one History match, and each game shows who sat.",
      "History labels Closed match vs Open table. Compare seating stays on closed matches, where the lineup does not change.",
      "Added: How to use — a short companion-site guide from the home footer.",
      "Play vs bots: Normal and Better (Better is the default). Easy is gone.",
      "App Store button is back on the home screen.",
    ],
  },
  {
    version: "4.6.0",
    date: "2026-08-10",
    summary: "Double-six sets, plus an internal Play vs bots table.",
    highlights: [
      "Added: choose Double nine (55 tiles) or Double six (28 tiles) when you set up a match.",
      "The table picture matches the set you picked (7 tiles dealt for double six).",
      "Play vs bots is available from the home screen and the nav menu.",
    ],
  },
  {
    version: "4.5.0",
    date: "2026-08-09",
    summary: "Clearer home screen, quieter Privacy, and first store review.",
    highlights: [
      "Home explains App vs Web in a short, fold-away note — easier to scan.",
      "Version line lives on Privacy now, instead of crowding the header.",
      "Experimental merge tools stay off the public site for now — internal use, and may come to a release later.",
      "First build submitted for Apple App Store and Google Play review.",
    ],
  },
  {
    version: "4.4.0",
    date: "2026-08-08",
    summary: "A small brand touch and early merge experiments.",
    highlights: [
      "Header shows a light kbueno version signature beside the tagline.",
      "Early tools to combine datasets (for trying out merges across your exports).",
    ],
  },
  {
    version: "4.3.0",
    date: "2026-08-08",
    summary: "Matches stay recognizable when you import again.",
    highlights: [
      "Importing the same match from another export no longer treats it like a brand-new game.",
      "History and stats stay consistent when you move data between the app and the web.",
    ],
  },
  {
    version: "4.2.1",
    date: "2026-08-07",
    summary: "Smoother imports for named datasets.",
    highlights: [
      "Imported leagues and datasets keep their identity more reliably after you bring a file in.",
    ],
  },
  {
    version: "4.2.0",
    date: "2026-08-07",
    summary: "Leaderboard, cleaner History, and simpler imports.",
    highlights: [
      "Added: Leaderboard page to rank players at a glance.",
      "Players line up better with the mobile app when you share names across devices.",
      "Removed: SQL file import — bring data in with CSV only.",
      "History and the main dashboard look cleaner and easier to read.",
    ],
  },
  {
    version: "4.1.0",
    date: "2026-08-06",
    summary: "Podium awards and a clearer menu.",
    highlights: [
      "Added: Podium — fun awards and punchlines for how you play.",
      "Navigation shows icons, with Compare sitting next to Podium.",
    ],
  },
];

/** Newest numbered release (skips `unreleased`). */
export function latestReleasedVersion(): string {
  const released = CHANGELOG.find((entry) => entry.version !== "unreleased");
  return released?.version ?? "0.0.0";
}
