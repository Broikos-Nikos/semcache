# The audits

Commit messages here cite identifiers like `SPRESS-F1`. This is what they refer to.

Two audit passes and one workspace sweep. The passes were run by a separate agent
against one assigned perspective, with no write access to this project.

**5 findings, 5 closed, 0 open**, across the 3 perspectives that produced them.

Held to the workspace queue this project is built from by
`tools/check-audit-status.mjs`, which fails if a row here says anything the queue
does not. The list exists because `tools/check-citations.mjs` found five ids in
this repository's commit log that resolved nowhere: the findings were recorded in
the workspace and never published, so a reader holding a commit message could not
check what it claimed to answer.

## `methodologist` and `attacker`, the two assigned passes

Is the threshold chosen on the same requests it is reported on, is the saving
real, and can a question be made to collide with a cached answer that does not
answer it.

0 findings, 0 closed.

Both passes ran and neither produced one. The selection and measurement sets were
already separate, which is the defect those perspectives exist to find here, and
it had been designed out before they looked.

## `auditor`, rounds 2, 3 and 15

The auditor reading the gates rather than the page: does the gate measure what it
says it measures.

4 findings, 4 closed.

| id | severity | status | finding |
|---|---|---|---|
| `SPRESS-F1` | medium | fixed, tick 257 | The tap target gate read the box and called it the target. The same finding as `EPRESS-F1` and `CPRESS-F1`. The gate presses now rather than reading the box, and both have to hold. Four controls prove it, each failing on its own: `pointer-events: none` on the slider gives 0 of a press at a box of 24, a negative z-index behind its own panel gives the same, the link padding removed takes it to 16.27, and narrowing the selector to `textarea` fails the guard that the slider and the link must both be among what the gate found. One line in the gate is a workaround and says so: tsx compiles it with esbuild's `keep-names`, whose `__name` helper is not in scope inside the page, so the gate died on a ReferenceError before measuring anything. A string handed to `evaluate` is not compiled and defines the helper in the page. |
| `SPRESS-F2` | low | fixed, tick 259 | The gate hit tested the control and called that a press. `elementFromPoint` answers with what a press would reach, which is not what a press does: with `preventDefault` on pointerdown and mousedown the hit test is unchanged at 24.98 and the control does not move. Proved on evalkit by injecting exactly that into the built page, where `check:targets` stayed green at all three widths while a real click moved nothing. Range inputs get a real press now: the value is set to its minimum, the mouse is clicked three quarters along at half a pixel inside the top edge and again inside the bottom edge, and the value has to move both times. The same injection now fails at all three widths, naming the edge. Links do not get a real press, because a press on a link navigates and a gate that leaves the page cannot go on measuring it; for them the hit test and the box are the measure, which is what WCAG 2.5.8 is about. The esbuild helper moved from a `page.evaluate` to a `page.addInitScript`, which runs before any of the page's own scripts and survives a navigation. |
| `SLINK-F1` | low | fixed, tick 257 | `inline-block` on the repository link moved the footer, under a comment saying it did not. Measured at tick 257: the footer goes from 39.66 to 49.25 at 390 and from 21.77 to 32.30 at 1280, and the text drops about five pixels. "inline-block so the padding applies" was wrong as well: padding applies to an inline box too, it is simply not added to the line box, which is exactly the property the fix needs. With display left at inline the press reaches 24.59 at 390 and 26.53 at 1280, the footer keeps 39.66 and 21.77, and the link text keeps its exact position, 21.83 from the top of the footer and 15 tall at both widths. The only pixels that change in a screenshot of the footer are the subpixel fringes of the link's own glyphs. |
| `SSOL-F1` | low | fixed, tick 276 | A stray solidus inside a tag, introduced by `7571a19` on 24 December 2026. `index.html` line 59 read `spellcheck="false" / dir="auto"`, and every build printed the parse5 warning `unexpected-solidus-in-tag` for it with nobody reading it. The finding said "pre-existing since `7b97226`" until the auditor checked it on 29 December: `git log -S` names `7571a19` as the commit that brought the slash in, and `7b97226` reads `/>` correctly, so the three days it existed were three days and not three months. Browsers ignore the slash, so nothing on the page moved and no measurement changed. Fixed at tick 276 in `aaddd15`: the tag reads `spellcheck="false" dir="auto" />`, the form every other void element in this file uses, and the warning is gone from the build. The point worth keeping is that a build warning nobody reads is a gate nobody has. |

## `self`, swept from elsewhere (not an audit pass)

Not a perspective and not an agent. A finding raised against this project while a
class found somewhere else in the workspace was being swept across all of them,
kept here because commit messages cite it like any other.

1 finding, 1 closed.

| id | severity | status | finding |
|---|---|---|---|
| `STAP-F1` | low | fixed, tick 256 | Controls shorter than 24 pixels at a phone width, swept from the same class in promptcost, evalkit and chunkline. Two controls under 24 by 24 at every width: `input#tau` at 324 by 16 at 390, and the link to the repository at 247.5 by 15, which is the line box of its text at 0.8rem. The slider carries the page's whole argument, which is what the readout does as the threshold moves. Fixed with height on the input rather than on the thumb, measured either side with `scripts/range-ink.mjs` at 16 rows and 2,644 pixels of ink both times, and with vertical padding on the link, which moves no line. `tools/check-targets.ts` measures every visible control at three widths and refuses if the slider or the link is missing from what it found. Three breaks fail it: the slider back at 16, the link padding removed, and the selector narrowed to `textarea`. The note left open here said `public/card.png` and `docs/semcache.png` had gone stale by eight pixels and were queued for a re-take: both were re-taken on 29 December 2026 and came out byte for byte the files already committed, sha256 `da054df6e591a936` for the card, so the pictures were never stale and that half of the note was wrong. |
