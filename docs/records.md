# Records, the title and the voices of The Last Ferry (#115)

## Records

`web/records.mjs` holds the rules and touches neither the page nor the C state. The record is kept in
`localStorage` under `lift-pilot.records.v1`. It only grows. The flight, the practice and the language are still
not saved. A damaged or missing value starts from 0%, and without storage the records last as long as the page.

| Shelf | Items | Opens when |
|---|---|---|
| Strips and ways | 5 strips + 2 ways | the hop to that strip ends (flown or by trailer); the way is chosen at Weir Strip |
| Scenes | 6 scenes + 2 endings | the last line of the scene is on screen |
| Good flying | 3 | a hop without an outlanding, the whole ferry flown, a ferry with every hop first try |
| Laboratory notes | 5 | the practice, a landing, the two demonstrations, the pitch laboratory |

- The percent is rounded down, so 100% means everything. `make records-check` proves 0%, 100% and that any one
  item left out is below 100%.
- A closed card is black, says `???` and gives one clue. Its name, note and picture are not handed to the page.
- Two ways and two endings exclude each other, so 100% takes two ferries.

## Title

The stage is the furthest strip ever reached (0 to 5). It never goes back.

| Stage | Reached | Look |
|---|---|---|
| 0 | nothing yet | before sunrise, the glider on the grass |
| 1 | Weir Strip | sunrise, climbing |
| 2 | Orchard Strip | clear day, high |
| 3 | Mill Strip | overcast |
| 4 | Ferry Point | red evening, low and close |
| 5 | the coast | gold light, no glider |

All six are the same painting, the same sprite and light drawn in CSS, so the title adds 0 B of pictures. The page
does not explain the stage in words.

## Voices

One line is on screen at a time. The words of the story are unchanged.

| Voice | Look |
|---|---|
| Joost, Ros | name tag (ochre, green) and a cream bubble |
| narration | no tag, no bubble, words straight on the picture |
| the hop's record, what changes next | a plate with a coloured edge, or a cream note |

"Next" moves one line and "Skip to the answer" goes to the last one. Neither picks an answer. The numbers of the hop
come with the first line, and the table of the whole ferry is the last page of the ending.

## Check

`make records-check`, `make smoke`, and `node scripts/records-shots.cjs` after `make web` (pictures in
`build/records-shots/`; it fails on words under 14 px, targets under 44 px and scenes that do not fit).
