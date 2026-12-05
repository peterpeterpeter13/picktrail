# PickTrail interface decisions

Design for a person outdoors asking “Where has someone seen pawpaw near Belmont?” A successful first visit ends with a sighting the visitor can locate, date, and trace to its source.

## Search and results

| Moment | Interface decision | Acceptance check |
| --- | --- | --- |
| Start | Give Plant and Town or ZIP persistent labels. Use a single primary button, “Find sightings.” Offer current location as an optional shortcut. | Someone who declines location permission can complete the same search by typing a town. |
| Choose | Show common and scientific names together in plant suggestions. Include the state in each town suggestion. | Keyboard users can choose a suggestion or dismiss it with Escape without losing their text. |
| Search | Keep the chosen plant, town, and radius visible. Show progress and announce completion through a status region. | Changing a search before it finishes never lets an older response replace newer results. |
| Compare | Pair the map with a list. Show observation date, distance from the search center, and source on each result. Put soil details in the selected sighting. | Visitors can open the same sighting from the list or map. Returning to results preserves the search. |
| Recover | For zero matches, offer to widen the radius. For a provider failure, offer Retry and preserve the inputs. | A failed request never displays as zero sightings. Missing soil data leaves the sighting usable. |
| Use outdoors | Keep primary controls at least 44 CSS pixels tall as a project target. Provide visible keyboard focus and text labels for key actions. | At 320 CSS pixels wide, the entire search and list workflow works without horizontal scrolling. |

## Review a change

Ask a first-time visitor to find a pawpaw sighting near Belmont, identify when it was recorded, and open its source. Observe without coaching. Record completion, where they hesitated, and what they expected to happen. Repeat on a phone and with the keyboard. Treat these checks as proposed acceptance criteria until tested with a working build.

## Research behind the decisions

- Nielsen Norman Group, [10 Usability Heuristics](https://www.nngroup.com/articles/ten-usability-heuristics/). The design applies familiar language, visible status, recognition, control, and error recovery.
- W3C WAI, [Labeling Controls](https://www.w3.org/WAI/tutorials/forms/labels/). Associate visible field labels with their controls so names remain available while typing and to assistive technology.
- W3C WAI, [Target Size (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). WCAG 2.2 specifies a 24 by 24 CSS pixel minimum with exceptions. PickTrail chooses a larger primary-control target for field use.
