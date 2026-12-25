/**
 * Everything a reader can press is big enough to press.
 *
 *   npm run check:targets     (inside npm run verify, which starts the server)
 *
 * Two controls on this page were under the 24 by 24 that WCAG 2.5.8 AA asks
 * for, measured at tick 256 at 390 by 844:
 *
 *     input#tau   324 x 16   the similarity threshold
 *     a           247.5 x 15  github.com/Broikos-Nikos/semcache
 *
 * Two different reasons for the same kind of failure. A range input is 16 tall
 * because that is the track the user agent draws, and the track is the target:
 * a press anywhere along it moves the thumb. An inline link is 15 tall because
 * that is the line box of its text at 0.8rem and it has no height of its own.
 *
 * The slider is the one that matters most here, because the whole argument of
 * this page is what happens as the threshold moves, and a reader on a phone was
 * being asked to drag a 16 pixel band to see it. The height goes on the input
 * rather than on the thumb, and the link keeps `display: inline` and takes
 * vertical padding, which is painted and hit tested without entering the line
 * box. So neither control is drawn differently and no line on the page shifts:
 * the footer stays 39.66 tall at 390 and 21.77 at 1280 and the link text keeps
 * its exact position, while a press on the link reaches 24.59 and 26.53.
 * Measured either side of the slider change with `scripts/range-ink.mjs` in the
 * workspace: 16 rows of ink and 2,644 pixels of it before and after.
 *
 * BH3-A2: `display: inline-block` was the first answer and it was wrong. It
 * reaches 24, and it grows the footer to 49.25 and 32.30 and pushes the text
 * down about five pixels, under a comment claiming it moved no line.
 *
 * ## It presses, it does not read the box
 *
 * BH3-A1. The first version of this gate read `getBoundingClientRect().height`
 * and called that the target, which is the mistake this workspace spent an
 * evening on in `tokenlab`: a number that stands next to the thing it claims to
 * measure is not a measurement of it. Proved on this page rather than argued.
 * With `pointer-events: none` on the control the box is still 24 and a press
 * reaches 0 of it, and with something drawn over it the box is still 24 and a
 * press reaches about 20. Both passed the first version.
 *
 * So the figure printed on a green run is a press: from a point the control
 * answers for, `elementFromPoint` is binary searched up and down for the exact
 * y where the answer stops being the control. The box has to be 24 as well,
 * because hit testing snaps to device pixels and a 24 pixel box measures 24.98
 * of press, which would leave about a pixel of slack if the press were the
 * only rule.
 *
 * ## What it asserts
 *
 * Every visible interactive element is at least 24 by 24, at three widths,
 * because a target shrinks with its container and the link was 16 tall on a
 * laptop and 15 on a phone. And the slider and the link are both among what it
 * found, by name, so a selector that matched nothing cannot pass in silence.
 */
import { chromium } from 'playwright'

const url = process.env.SEMCACHE_URL
if (!url) {
  console.error('SEMCACHE_URL is not set: run this through `npm run verify`')
  process.exit(1)
}

const SIZES = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 360, height: 640 },
]

/* WCAG 2.5.8 AA. 44 is the AAA figure, and nothing on this page was built for
   a finding the way agentscope's 648 marks were, so 24 is the rule here. */
const MIN = 24

const CONTROLS = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="radio"], [role="button"]'

let failed = 0
const fail = (what: string, detail?: string) => {
  failed++
  console.error(`FAIL  ${what}`)
  if (detail) console.error(`      ${detail}`)
}

const browser = await chromium.launch()
try {
  for (const viewport of SIZES) {
    const page = await browser.newPage({ viewport })
    /*
     * tsx compiles this file with esbuild's keep-names on, which rewrites every
     * function in it into a call to an `__name` helper esbuild defines at the
     * top of the module. The bodies below are serialised and run inside the
     * page, where that helper is not in scope, so this gate died on
     * `ReferenceError: __name is not defined` before it measured anything.
     *
     * A string is handed over verbatim rather than compiled, and an init script
     * runs before any of the page's own and survives a navigation, so the
     * helper is there whatever the page does. The other two copies of this gate
     * are plain .mjs, are not compiled, and do not need it.
     */
    await page.addInitScript('globalThis.__name = globalThis.__name || function (f) { return f }')
    await page.goto(url, { waitUntil: 'networkidle' })
    /* main.ts writes every figure, and the controls sit beside what it writes,
       so a measurement before the readout exists is of a page still moving. */
    await page.waitForSelector('#readout .stat', { timeout: 60_000 })

    const seen = await page.evaluate(
      ([selector, min]: [string, number]) => {
        /*
         * BH3-A1. The box is not the target. A control can be 24 pixels tall
         * and take a press on none of them: `pointer-events: none` leaves the
         * box exactly where it was, and so does anything drawn over it with a
         * negative margin. A gate that reads `getBoundingClientRect().height`
         * passes both, which is this project's own argument against reading a
         * number that only stands next to the thing it claims to measure.
         *
         * So this presses. `elementFromPoint` answers with what a press would
         * reach, which is why it looks through `pointer-events: none` and
         * returns whatever is in front. From a point in the middle that the
         * control does answer for, it binary searches up and down for the
         * exact y where the answer stops being the control, and reports the
         * distance between those two edges. A span, not a count of rows:
         * WCAG asks for 24 CSS pixels and a control whose box starts at a half
         * pixel has 24 of them across 25 rows.
         *
         * Three columns, a quarter, a half and three quarters across, so a
         * link whose text does not reach the middle of its own box is not
         * reported as unpressable.
         *
         * Both measures have to hold: the box at least 24 and the press at
         * least 24. The press alone would be a shade too generous, because hit
         * testing snaps to device pixels and a 24 pixel box measures about
         * 24.98 of press. The box alone is what this note begins by refusing.
         *
         * The control is scrolled to the middle of the viewport first, because
         * these are viewport coordinates and a control below the fold is at a
         * point no press can reach. A control taller than the viewport returns
         * -1 and is reported as unmeasured rather than quietly passed.
         */
        /*
         * Function declarations rather than arrow constants, because one of
         * these three gates is TypeScript and tsx compiles a named arrow into
         * a call to an esbuild helper that does not exist in the browser the
         * body is serialised into. The failure is `__name is not defined` at
         * the first evaluate, which is a gate that cannot run rather than one
         * that passes wrongly, but the three files are kept the same shape.
         */
        function pressSpan(el: Element): number {
          el.scrollIntoView({ block: 'center', inline: 'center' })
          const r = el.getBoundingClientRect()
          if (r.top < 0 || r.bottom > innerHeight) return -1
          function takes(y: number): boolean {
            return [0.25, 0.5, 0.75].some((f) => {
              const hit = document.elementFromPoint(r.left + r.width * f, y)
              return !!hit && (hit === el || el.contains(hit))
            })
          }
          const mid = (r.top + r.bottom) / 2
          if (!takes(mid)) return 0
          /* A point outside the target, found rather than assumed: the padded
             inline link's target is its padding box, and a thumb's may be
             larger than the box the layout gives it. */
          function outside(dir: number): number {
            let d = 2
            while (d < 96 && takes(mid + dir * (r.height / 2 + d))) d *= 2
            return mid + dir * (r.height / 2 + d)
          }
          function edge(to: number): number {
            let a = mid
            let b = to
            for (let i = 0; i < 24; i++) {
              const m = (a + b) / 2
              if (takes(m)) a = m
              else b = m
            }
            return a
          }
          return Math.round((edge(outside(1)) - edge(outside(-1))) * 100) / 100
        }
        return [...document.querySelectorAll(selector)]
          .map((e) => {
            const r = e.getBoundingClientRect()
            const data = e.getAttributeNames().find((a) => a.startsWith('data-'))
            return {
              what: e.tagName.toLowerCase() + (e.id ? '#' + e.id : data ? '[' + data + ']' : ''),
              text: (e.textContent || '').trim().slice(0, 40),
              w: Math.round(r.width * 10) / 10,
              h: Math.round(r.height * 10) / 10,
              span: r.width > 0 && r.height > 0 ? pressSpan(e) : 0,
              isRange: e.tagName === 'INPUT' && (e as HTMLInputElement).type === 'range',
              isLink: e.tagName === 'A',
            }
          })
          .filter((x) => x.w > 0 && x.h > 0)
          .map((x) => ({ ...x, small: x.w < min || x.h < min || x.span < min }))
      },
      [CONTROLS, MIN] as [string, number],
    )

    const missing = [
      !seen.some((x) => x.isRange) && 'the threshold slider',
      !seen.some((x) => x.isLink) && 'the link to the repository',
    ].filter(Boolean)
    if (missing.length > 0) {
      fail(
        `at ${viewport.width}x${viewport.height} this gate did not find ${missing.join(' or ')}`,
        `It found ${seen.length} controls. Both of those have to be among them, or this gate is reading the wrong page, and a gate that measures nothing passes.`,
      )
      await page.close()
      continue
    }

    const small = seen.filter((x) => x.small)
    if (small.length > 0) {
      fail(
        `at ${viewport.width}x${viewport.height}, ${small.length} of ${seen.length} controls are under ${MIN} by ${MIN}`,
        small
          .map((x) =>
            x.span === -1
              ? `${x.what} is taller than the viewport, so this gate cannot find the edges of its target`
              : `${x.what} ${x.w} wide and a press reaches it across ${x.span} of its ${x.h} pixels ${JSON.stringify(x.text)}`,
          )
          .join('; '),
      )
    } else {
      const smallest = seen.reduce((a, b) => (Math.min(b.w, b.span) < Math.min(a.w, a.span) ? b : a))
      console.log(
        `  ok      ${viewport.width}x${viewport.height}  ${seen.length} control${seen.length === 1 ? '' : 's'}, the smallest ${smallest.what} at ${smallest.w} wide and ${smallest.span} of press`,
      )
    }

    /*
     * BH3-B1. Everything above hit tests: it asks the document what is at a
     * point, which is what a press would reach. That is not the same as a
     * press. `preventDefault` on `pointerdown` and `mousedown` leaves every
     * hit test exactly as it was and stops the control moving, and the gate
     * above passes it at 24.98 while a real press moves nothing.
     *
     * So the range inputs, which are the controls this page is about, get a
     * real one: the value is set to its minimum, the mouse is clicked three
     * quarters of the way along at half a pixel inside the top edge and again
     * inside the bottom edge, and the value has to move both times. The two
     * edges rather than every row, because this is a real click and the rows
     * are already covered by the span above.
     *
     * Links do not get one. A real press on a link navigates, and a gate that
     * leaves the page cannot go on measuring it; their target is the hit test
     * and the size of the box, which is what WCAG 2.5.8 is about.
     */
    const ranges = page.locator("input[type='range']")
    const rangeCount = await ranges.count()
    for (let i = 0; i < rangeCount; i++) {
      const el = ranges.nth(i)
      await el.scrollIntoViewIfNeeded()
      const box = await el.boundingBox()
      if (!box) {
        fail(`at ${viewport.width}x${viewport.height} the range input has no box to press`)
        continue
      }
      const name = await el.evaluate((n) => n.id || n.getAttributeNames().find((a) => a.startsWith('data-')) || 'the range input')
      const moves = async (dy: number) => {
        await el.evaluate((n) => {
          const input = n as HTMLInputElement
          input.value = input.min || '0'
          input.dispatchEvent(new Event('input', { bubbles: true }))
        })
        const before = await el.inputValue()
        await page.mouse.click(box.x + box.width * 0.75, box.y + dy)
        return (await el.inputValue()) !== before
      }
      const top = await moves(0.5)
      const bottom = await moves(box.height - 0.5)
      if (!top || !bottom) {
        fail(
          `at ${viewport.width}x${viewport.height}, a real press on ${name} does nothing at the ${top ? 'bottom' : 'top'} edge`,
          'The hit test says the control is there and the press says it is not, which is what preventDefault on pointerdown looks like.',
        )
      } else {
        console.log(`  ok      ${viewport.width}x${viewport.height}  a real press on ${name} moves it at both edges of the box`)
      }
    }
    await page.close()
  }
} finally {
  await browser.close()
}

if (failed > 0) {
  console.error('\nA control a thumb cannot hit is a control the page does not have on a phone.')
  process.exit(1)
}

console.log(`targets: every control is at least ${MIN} by ${MIN} at ${SIZES.length} widths`)
