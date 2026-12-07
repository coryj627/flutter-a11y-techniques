// L3 (tree and pixels) and L4 (TalkBack walk) for V01 Colour contrast on
// Android. Spec: docs/specs/V01-colour-contrast.md, section 6.
//
// Every contrast here is read from UiAutomation.takeScreenshot, at the
// emulator's own pixel ratio, never from the theme. The measures are the
// widget tests' (test/techniques/v01_colour_contrast_test.dart), step for
// step: textContrast is _textContrast, edge is _edge, marks is _marks. Their
// lengths, given there in physical pixels at a pixel ratio of 3, are given
// here in logical pixels (dp) and multiplied by the emulator's density.
//
// Each assertion names the criterion and the threshold it applies: 1.4.3,
// 4.5:1 for text (no text here is large, and none is disabled); 1.4.11, 3:1
// for a control's boundary and for a mark that shows its state; 1.4.1, a
// 3:1 difference for a state shown by colour (bad-colour-only).
//
// Where this file departs from the widget tests (section 6 of the spec lists
// what the measures themselves leave out):
//
// - Where a text is a node of its own (the body text, the captions) its box
//   is the node's bounds, which are the paragraph's rectangle, as in the
//   widget tests. Where a text is merged into its control's node (a field's
//   label and hint, a tile's title, a button's text), Android's tree has no
//   rectangle for it, so its box is found from the pixels of the control at
//   rest (pieces, below): the bounding box of the pixels that differ from
//   the commonest colour there by more than 12 in some channel, split where
//   8 dp of columns or more have none, 2 pixels larger on every side. The
//   box found at rest is used for every other state of the same control,
//   moved with the control's node, which must keep its size. A Material
//   outlined field's label is drawn on the field's top edge, half above its
//   node, so it is found in a band round that edge with the edge left out
//   (materialField). A Cupertino field's label is the first piece in the
//   30 dp above the field (cupertinoField).
// - The checkbox's square and each radio button's ring have no node of
//   their own either: each is the tile's other piece, found the same way.
//   The checkbox's edge walk starts 2 dp right of that square and walks 8 dp
//   left; a ring's starts 2 dp left of the ring and walks to its middle. The
//   widget tests start 1 dp inside the Checkbox's or the Radio's rectangle.
// - bad-caption's bar has no node: the picture's dark end is taken 2 dp in
//   from where the page's colour starts again along the caption's middle
//   row (the widget tests: 4 physical pixels in from the GridTileBar's
//   right).
// - Colours the widget tests compare exactly (bad-colour-only's title
//   colours before and after the tap) are compared within 2 in every
//   channel.
// - A screenshot is read once what it measures has stopped changing
//   (settled): two screenshots 300 ms apart that differ, by more than 12 in
//   a channel, in no more pixels than a field's caret covers (it blinks, and
//   a Cupertino field's fades).
// - Every state is proven before a pixel is read, by a witness that is not
//   the text measured: at rest, no control has keyboard focus and each
//   toggle is as the example opens (the tree); dark or light, the device's
//   setting read back, the system's own configuration, and the page's
//   colour (modeVerdict); keyboard focus, the node's focused flag (stopOf);
//   a placeholder or hint shown, the field empty in the tree
//   (emptyFieldVerdict); checked or chosen, the tree, and where a tap, a
//   click or an arrow key set it, the transition: the state read just
//   before the input is not the one expected and the state after is
//   (transitionVerdict), so a tap that missed or did nothing fails before
//   any capture; a press, what it draws outside the text and the rows the
//   text measure reads that is gone once the finger is lifted
//   (pressVerdict).
// - The checked and chosen states are witnessed in the pixels as well,
//   apart from the measures: the checkbox's inside, the square less 3 dp
//   on every side, is one colour over more than half of it, the page's
//   colour at rest (hollow) and, checked, not the page's and the colour the
//   edge walk took for the fill (checkboxVerdict). Without it an unchecked
//   box passes the checked measures: the walk takes the outline for the
//   fill and the hollow middle counts as a mark. A radio button's dot is in
//   the chosen ring only (dotVerdict); bad-colour-only's chosen colour
//   moves to the title tapped (colourMovedVerdict).
// - Light and dark are the device's own setting, `cmd uimode night yes/no`
//   from the test's shell (inNight): the setting is read first, asserted to
//   have taken, put back to the value read in a finally, and asserted to be
//   back, also when the test failed (the failure then carries it). The
//   witness outside the app is the system's own configuration, `cmd
//   activity get-config`, whose qualifiers say night or notnight: the
//   configuration the system gives every app, not the setting stored. Both
//   must say the mode before a pixel is read. The page must then be the
//   theme's page colour for the mode, #FBF8FF light or #121318 dark (the
//   spec, section 7), within 2 in each channel: the other mode's colour, or
//   any other, fails. Nothing is skipped: the emulator draws dark when its
//   configuration is night, so a page that does not follow is the app's
//   fault.
// - Each change of night mode, and the put-back, is made with the app
//   closed (closeApp: every activity finished, the lifecycle monitor the
//   witness), and the home app, which the change creates again, is then
//   waited on until it is the active window and idle (homeSettled). The
//   put-back (putNightBack) runs each step guarded, so that a close that
//   throws or is interrupted, or a read of the mode before the put-back
//   that fails, still leaves the mode put back; it keeps the test's own
//   failure, reports a failed clean-up after an assumption as a failure,
//   and sets an interrupt again afterwards
//   (anInterruptedCloseStillPutsNightModeBack, aFailedReadStillPutsNightModeBack). On
//   CI's emulator, the app finished just after a change, as that new
//   launcher stopped, left every later screenshot black and input lost, for
//   the rest of the run (docs/evidence/probes/v01/android_ci_black_page.txt).
//   Before an example opens the device must be awake and unlocked
//   (screenReady: woken or the keyguard dismissed if needed, and logged);
//   once it is open, a screenshot must show one of the two page colours at
//   the screen's left edge within 10 s (appDrawn, drawnVerdict), or the
//   test fails there with the colour read and the screen's state. Which of
//   the two it must be is still modeVerdict's.
// - Keyboard focus comes from a keyboard the test registers with the
//   shell's `uinput` tool, as V14 does (V01Keyboard, below): keys from the
//   virtual keyboard do not turn Flutter's focus highlights on (FL-433). It
//   must not be there before it is registered, and after each test it is
//   removed and asserted gone from the device's input devices.
// - A press is a finger held down with UiAutomation.injectInputEvent until
//   the control stops changing (pressed). InkSparkle's ripple runs 617 ms
//   from the tap down, which Flutter gives 100 ms after the finger; a
//   pressed highlight fades in over 200 ms; a CupertinoButton fades over
//   120 ms. From 180 ms on, screenshots are taken until two in a row, the
//   first at 750 ms or later (the ripple over), are the same in the control:
//   those two are the captures, the second the reading. Those taken before
//   are measured and logged, not judged. The widget tests take
//   theirs at 300 ms, where their clock stops; on a device that moment is
//   inside the ripple, and one screenshot of it cannot be repeated. The
//   controls held so have no onLongPress, so no long-press recognizer is in
//   the gesture arena: holding past Flutter's 500 ms long-press time changes
//   nothing, and the lift is a tap. Once the finger is lifted the screen is
//   settled again (the control after the lift). The press's witness, at
//   each of the two captures, is the pixels of the control outside the text
//   and the rows its measure reads that differ both from the control at
//   rest and from it after the lift (pressDrawn): the pressed highlight, or
//   the faded button, which the lift removes. What a tap leaves (a box
//   checked, a dot moved) is there after the lift as well, so it is no
//   witness: a completed tap in place of the held press, a press that was
//   missed, and a highlight the lift does not remove all fail. A Material
//   field draws nothing for a press, and a long press on it selects: it is
//   given one try, two screenshots from 180 ms, both the same as the one at
//   rest just before but for a caret, the finger lifted under 500 ms; the
//   field after the lift must differ from both outside the text (its
//   focused edge), so a tap completed before the captures would have shown
//   in them, and the tree must then say it has focus. A button whose tap
//   does nothing must also be back to its pixels at rest after the lift.
//   The decisions are tested on made-up readings
//   (thePressWitnessDecidesOnMadeUpReadings, theModeWitnessDecidesOnMadeUpReadings,
//   theCheckboxWitnessDecidesOnMadeUpReadings, theStateWitnessesDecideOnMadeUpReadings,
//   theDrawnWitnessDecidesOnMadeUpReadings).
// - The TalkBack walk is made in light mode, set and put back as above.
// - Not measured: hover (the emulator has no mouse pointer the tests can
//   drive), and a press on the Cupertino field (the widget tests do not
//   press it either: a tap focuses a field and can bring up the soft
//   keyboard over the example).
// - Measured here, not in the widget tests: good-selection's titles with
//   keyboard focus and while pressed, good-cupertino's label and
//   placeholder with keyboard focus, Month's dot after the tap on Day, and
//   that each bad-colour-only tile's corner is the page's colour.
package dev.fluttera11y.flutter_a11y_techniques

import android.app.Activity
import android.app.KeyguardManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Rect
import android.os.ParcelFileDescriptor
import android.os.PowerManager
import android.os.SystemClock
import android.app.UiAutomation
import android.util.Log
import android.view.InputDevice
import android.view.MotionEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.By
import java.io.ByteArrayOutputStream
import java.util.concurrent.TimeoutException
import kotlin.math.roundToInt
import org.junit.After
import org.junit.AssumptionViolatedException
import org.junit.internal.AssumptionViolatedException as JUnitAssumption
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val TAG = "V01"
private const val EDIT_TEXT = "android.widget.EditText"
private const val CHECKBOX = "android.widget.CheckBox"
private const val BUTTON = "android.widget.Button"
private const val RADIO = "android.widget.RadioButton"
private const val VIEW = "android.view.View"
private const val BODY = "We reply within two days."
private const val CAPTION = "Harbour"
private const val CALENDAR = "Calendar view"
private val VIEWS = listOf("Day", "Week", "Month")

/** Flutter's long-press time (kLongPressTimeout); a press on a field must end before it. */
private const val LONG_PRESS_MILLIS = 500L

/** How long a press is held before the first screenshot: past Flutter's 100 ms press timeout. */
private const val HOLD_MILLIS = 180L

/** How long a press on a control with ink is held, at most, for it to stop changing. */
private const val HOLD_MAX_MILLIS = 2_500L

/**
 * When InkSparkle's ripple is over, after the finger went down: the tap down
 * comes at Flutter's 100 ms press timeout and the ripple runs 617 ms
 * (ink_sparkle.dart, read in the source). Two screenshots that agree before
 * this are not taken as steady: the screen may only have missed a frame.
 */
private const val INK_DONE_MILLIS = 750L

/** How many times a press is made, at most, when a try misses what is measured ([pressed]). */
private const val PRESS_TRIES = 3

/** Each example's title, as the app shows it in the app bar. */
private val TITLES = mapOf(
    "good-material" to "Material form at the theme's defaults",
    "good-cupertino" to "Cupertino field with stronger greys",
    "good-caption" to "Caption on a bar of its own",
    "good-selection" to "Choice shown by a shape",
    "bad-cupertino-placeholder" to "Default Cupertino placeholder",
    "bad-caption" to "Caption straight on the picture",
    "bad-colour-only" to "Choice shown by colour alone",
    "bad-faint-edge" to "Field with a faint edge",
)

// --- Pixels -----------------------------------------------------------------

private fun luminance(c: Int): Double {
    fun lin(v: Int): Double { val s = v / 255.0; return if (s <= 0.04045) s / 12.92 else Math.pow((s + 0.055) / 1.055, 2.4) }
    return 0.2126 * lin((c shr 16) and 255) + 0.7152 * lin((c shr 8) and 255) + 0.0722 * lin(c and 255)
}

/** WCAG's contrast ratio between two colours (0xRRGGBB). */
private fun ratio(a: Int, b: Int): Double {
    val x = luminance(a); val y = luminance(b)
    return (maxOf(x, y) + 0.05) / (minOf(x, y) + 0.05)
}

/** The largest difference between two colours in any channel. */
private fun diff(a: Int, b: Int) = maxOf(
    Math.abs(((a shr 16) and 255) - ((b shr 16) and 255)),
    Math.abs(((a shr 8) and 255) - ((b shr 8) and 255)),
    Math.abs((a and 255) - (b and 255)))

private fun hex(c: Int) = String.format("#%06X", c and 0xFFFFFF)

private fun f2(d: Double) = "%.2f".format(d)

/** A screenshot's pixels as 0xRRGGBB. */
private class V01Shot(val width: Int, val height: Int, private val px: IntArray) {
    constructor(b: Bitmap) : this(b.width, b.height, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })
    /**
     * The colour at ([x], [y]); it throws off the screenshot. An array read
     * at a column past the right edge gives the next row's pixel, which
     * would be measured as if it were the control's.
     */
    fun at(x: Int, y: Int): Int {
        if (x < 0 || y < 0 || x >= width || y >= height) {
            throw IndexOutOfBoundsException("pixel ($x, $y) is not on the $width by $height screenshot")
        }
        return px[y * width + x] and 0xFFFFFF
    }
}

/**
 * Checks that [r] (left and top in, right and bottom out) is not empty and
 * is wholly on [s]: it throws otherwise, never clipped to what is on it (a
 * region clipped to nothing would count nothing changed, and one clipped in
 * part would measure less than it names). Returns [r].
 */
private fun onShot(s: V01Shot, r: Rect, what: String): Rect {
    if (r.right <= r.left || r.bottom <= r.top) throw IndexOutOfBoundsException("$what $r: empty")
    if (r.left < 0 || r.top < 0 || r.right > s.width || r.bottom > s.height) {
        throw IndexOutOfBoundsException("$what $r: not wholly on the ${s.width} by ${s.height} screenshot")
    }
    return r
}

/** Two screenshots to compare pixel for pixel: the same size, or it throws. */
private fun sameSize(a: V01Shot, b: V01Shot) {
    if (a.width != b.width || a.height != b.height) {
        throw IndexOutOfBoundsException("screenshots of different sizes: ${a.width} by ${a.height} and ${b.width} by ${b.height}")
    }
}

/** [r] moved by ([dx], [dy]). */
private fun moved(r: Rect, dx: Int, dy: Int) = Rect(r.left + dx, r.top + dy, r.right + dx, r.bottom + dy)

/** What the text measure found. */
private class V01Text(val colour: Int, val lowest: Double, val under: Int, val textPixels: Int, val core: Int) {
    override fun toString() =
        "text ${hex(colour)}, lowest ${f2(lowest)}:1 over ${hex(under)} ($core of $textPixels pixels the text colour)"
}

/**
 * The text measure (the spec, section 6, item 1; the widget tests'
 * _textContrast). [box] is the text's box in screenshot pixels. For each
 * column the colours round the text are the pixels 6 above the box and 6
 * below it; a pixel of the box that differs from both by more than 12 in
 * some channel is a text pixel; the text's colour is the commonest text pixel
 * (exact colour); and the contrast is the lowest, over every column with a
 * pixel of exactly that colour, of the text's colour against either colour
 * round it there. More than 20 text pixels are required.
 */
private fun textContrast(s: V01Shot, box: Rect): V01Text {
    val l = box.left; val r = box.right - 1; val t = box.top; val b = box.bottom - 1
    val above = t - 6; val below = b + 6
    // The box and the rows 6 above and below it, all on the screenshot.
    onShot(s, Rect(l, above, r + 1, below + 1), "the text box $box with the rows round it")
    val counts = LinkedHashMap<Int, Int>()
    var textPixels = 0
    for (x in l..r) {
        val up = s.at(x, above); val down = s.at(x, below)
        for (y in t..b) {
            val c = s.at(x, y)
            if (diff(c, up) > 12 && diff(c, down) > 12) {
                textPixels++
                counts[c] = (counts[c] ?: 0) + 1
            }
        }
    }
    assertTrue("no text found in $box: $textPixels text pixels", textPixels > 20)
    // As the widget tests' reduce: on a tie the colour met first is kept.
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most) { colour = c; most = n }
    var lowest = Double.POSITIVE_INFINITY; var under = 0
    for (x in l..r) {
        var has = false
        var y = t
        while (y <= b && !has) { has = s.at(x, y) == colour; y++ }
        if (!has) continue
        for (c in listOf(s.at(x, above), s.at(x, below))) {
            val q = ratio(colour, c)
            if (q < lowest) { lowest = q; under = c }
        }
    }
    return V01Text(colour, lowest, under, textPixels, most)
}

/** What the edge measure found. */
private class V01Edge(val start: Int, val edge: Int, val end: Int) {
    /** The edge against where the walk began (outside the control) and where it ended (inside). */
    val outside get() = ratio(edge, start)
    val inside get() = ratio(edge, end)
    override fun toString() = "edge ${hex(edge)}: ${f2(outside)}:1 against ${hex(start)}, ${f2(inside)}:1 against ${hex(end)}"
}

/**
 * The edge measure (section 6, item 2; _edge): from ([x0], [y0]), a pixel
 * outside the control, [steps] pixels in the direction ([dx], [dy]); the edge
 * is the pixel on the way that contrasts most with the first, taken against
 * the first and against the last.
 */
private fun edge(s: V01Shot, x0: Int, y0: Int, dx: Int, dy: Int, steps: Int): V01Edge {
    if (steps < 1 || Math.abs(dx) + Math.abs(dy) != 1) throw IndexOutOfBoundsException("an edge walk of $steps steps by ($dx, $dy)")
    // A straight walk: its first and last pixels on the screenshot, every one between is.
    val x1 = x0 + dx * steps; val y1 = y0 + dy * steps
    onShot(s, Rect(minOf(x0, x1), minOf(y0, y1), maxOf(x0, x1) + 1, maxOf(y0, y1) + 1), "the edge walk from ($x0, $y0)")
    val start = s.at(x0, y0)
    var e = start
    for (i in 1..steps) {
        val c = s.at(x0 + dx * i, y0 + dy * i)
        if (ratio(c, start) > ratio(e, start)) e = c
    }
    return V01Edge(start, e, s.at(x0 + dx * steps, y0 + dy * steps))
}

/** The pixels of [area] that are 3:1 or more against [against] (section 6, item 3; _marks). */
private fun marks(s: V01Shot, area: Rect, against: Int): Int {
    onShot(s, area, "the area searched for marks")
    var n = 0
    for (y in area.top until area.bottom) for (x in area.left until area.right) {
        if (ratio(s.at(x, y), against) >= 3) n++
    }
    return n
}

/** The commonest colour of [r]. */
private fun commonest(s: V01Shot, r: Rect): Int {
    onShot(s, r, "the region whose commonest colour is taken")
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most || (n == most && c < colour)) { colour = c; most = n }
    return colour
}

/**
 * What is drawn in [region]: the bounding boxes of the pixels that differ
 * from [bg] by more than [threshold] in some channel, split where [gap] or
 * more columns in a row have none, left to right. With [lineOver], a pixel in
 * a run of such pixels along a row that long or longer, or in a run that
 * reaches the region's left or right side, is left out first: a control's
 * edge, not a letter.
 */
private fun pieces(s: V01Shot, region: Rect, bg: Int, gap: Int, threshold: Int = 12, lineOver: Int? = null): List<Rect> {
    onShot(s, region, "the region searched for what is drawn")
    val w = region.width(); val h = region.height()
    val on = BooleanArray(w * h)
    for (y in 0 until h) for (x in 0 until w) on[y * w + x] = diff(s.at(region.left + x, region.top + y), bg) > threshold
    if (lineOver != null) {
        for (y in 0 until h) {
            var x = 0
            while (x < w) {
                if (!on[y * w + x]) { x++; continue }
                var e = x
                while (e < w && on[y * w + e]) e++
                if (e - x >= lineOver || x == 0 || e == w) for (k in x until e) on[y * w + k] = false
                x = e
            }
        }
    }
    val columns = (0 until w).map { x -> (0 until h).any { y -> on[y * w + x] } }
    val out = mutableListOf<Rect>()
    var x = 0
    while (x < w) {
        if (!columns[x]) { x++; continue }
        var end = x; var empty = 0; var k = x
        while (k < w && empty < gap) {
            if (columns[k]) { end = k; empty = 0 } else empty++
            k++
        }
        var top = h; var bottom = -1
        for (cx in x..end) for (y in 0 until h) if (on[y * w + cx]) { top = minOf(top, y); bottom = maxOf(bottom, y) }
        out.add(Rect(region.left + x, region.top + top, region.left + end + 1, region.top + bottom + 1))
        x = end + 1
    }
    return out
}

private fun Rect.grown(n: Int) = Rect(left - n, top - n, right + n, bottom + n)
private fun Rect.shrunk(dx: Int, dy: Int) = Rect(left + dx, top + dy, right - dx, bottom - dy)

// --- The witnesses' decisions (tested on made-up readings) ---------------

/** The page's colour in light mode and in dark mode: the theme's surface (the spec, section 7). */
private const val LIGHT_PAGE = 0xFBF8FF
private const val DARK_PAGE = 0x121318

/**
 * Whether the system's configuration, as `cmd activity get-config` prints
 * it, is night: its "config:" line's qualifiers hold "night" (true) or
 * "notnight" (false); null when neither is there.
 */
private fun nightIn(config: String): Boolean? {
    val line = config.lineSequence().map { it.trim() }.firstOrNull { it.startsWith("config:") } ?: return null
    val parts = line.removePrefix("config:").trim().split("-")
    return when {
        "night" in parts -> true
        "notnight" in parts -> false
        else -> null
    }
}

private fun nightName(system: Boolean?) = when (system) {
    true -> "night"
    false -> "notnight"
    null -> "neither night nor notnight"
}

/**
 * The verdict on a mode's witnesses: null when they agree that the device
 * is in [dark] mode and the app follows it, otherwise why not, with every
 * reading. [setting] is the night mode setting read back ("yes" or "no");
 * [system] the system's own configuration (nightIn), the witness outside
 * the app; [page] the page's colour read from the app's pixels. The
 * setting must have taken and the system must be in that mode; the page
 * must then be that mode's page colour within 2 in each channel. The other
 * mode's page colour fails (the system draws the mode and the app does
 * not), and so does any other colour. Nothing here is a skip.
 */
private fun modeVerdict(dark: Boolean, setting: String, system: Boolean?, page: Int): String? {
    val mode = if (dark) "dark" else "light"
    val other = if (dark) "light" else "dark"
    val readings = "night mode reads back \"$setting\", the system's configuration is ${nightName(system)}, " +
        "the page is ${hex(page)}"
    modeTook(dark, setting, system)?.let { return "$it, the page is ${hex(page)}" }
    if (diff(page, if (dark) DARK_PAGE else LIGHT_PAGE) <= 2) return null
    if (diff(page, if (dark) LIGHT_PAGE else DARK_PAGE) <= 2) {
        return "$mode mode: the system is in $mode mode and the app's page is the $other page colour: $readings"
    }
    return "$mode mode: the page is neither the light page colour ${hex(LIGHT_PAGE)} nor the dark " +
        "${hex(DARK_PAGE)}: $readings"
}

/** How many pixels of [r] differ by more than 2 between [a] and [b]. */
private fun changed(a: V01Shot, b: V01Shot, r: Rect): Int {
    sameSize(a, b)
    onShot(a, r, "the region compared")
    var n = 0
    for (y in r.top until r.bottom) for (x in r.left until r.right) if (diff(a.at(x, y), b.at(x, y)) > 2) n++
    return n
}

/**
 * How many pixels of [r] outside [except] differ by more than 2 between [a]
 * and [b], each pixel of [b] read [dx], [dy] away (where the control has
 * moved to in [b]). [r] must be wholly on [a], and moved, wholly on [b]:
 * otherwise it throws, rather than leave out what is off a screenshot.
 */
private fun changedOutside(a: V01Shot, b: V01Shot, r: Rect, except: Rect, dx: Int = 0, dy: Int = 0): Int {
    onShot(a, r, "the region compared")
    onShot(b, moved(r, dx, dy), "the region compared, where the control has moved to")
    var n = 0
    for (y in r.top until r.bottom) for (x in r.left until r.right) {
        if (except.contains(x, y)) continue
        if (diff(a.at(x, y), b.at(x + dx, y + dy)) > 2) n++
    }
    return n
}

/**
 * The press-specific witness in [held], a capture made while the finger
 * was down: the pixels of [control] outside [read] (the text's box and the
 * rows its measure reads) that differ by more than 2 both from [rest], the
 * control settled just before the finger went down, and from [after], the
 * control settled once the finger was lifted, read [dx], [dy] away. A
 * highlight drawn for the press (or a button faded by it) is in both
 * differences. What the tap leaves (a box checked, a dot moved) is in
 * [after] as well, so it drops out: a completed tap in place of a held
 * press has no witness, nor has a press that was missed, nor a highlight
 * the lift did not remove.
 */
private fun pressDrawn(rest: V01Shot, held: V01Shot, after: V01Shot, control: Rect, read: Rect, dx: Int = 0, dy: Int = 0): Int {
    sameSize(rest, held)
    onShot(held, control, "the control compared")
    onShot(after, moved(control, dx, dy), "the control compared, where it has moved to")
    var n = 0
    for (y in control.top until control.bottom) for (x in control.left until control.right) {
        if (read.contains(x, y)) continue
        val c = held.at(x, y)
        if (diff(c, rest.at(x, y)) > 2 && diff(c, after.at(x + dx, y + dy)) > 2) n++
    }
    return n
}

/**
 * The verdict on a press from its captures: null when they are a reading,
 * otherwise why not. [held] is the two captures made while the finger was
 * down, [rest] the control just before, [after] the control once the finger
 * was lifted and the screen settled, its pixels read [dx], [dy] away.
 *
 * With [drawn] (a control that draws a press): the two captures agree in
 * every pixel of [area] (the press had stopped changing), and each has more
 * than [drawn] pixels of the press-specific witness (pressDrawn).
 *
 * With no [drawn] (a field, which draws nothing for a press): each capture
 * is the same as [rest] in [area] but for [caret] pixels, and [after]
 * differs from each, in [control] outside [read], in more than [tapDraws]
 * pixels: what the tap draws (the focused field) shows only after the
 * lift, so a tap completed before the captures would have been in them.
 */
private fun pressVerdict(
    rest: V01Shot, held: List<V01Shot>, after: V01Shot, area: Rect, control: Rect, read: Rect,
    drawn: Int?, tapDraws: Int, caret: Int, dx: Int = 0, dy: Int = 0,
): String? {
    if (held.size != 2) return "${held.size} captures while held, not 2"
    if (drawn != null) {
        val moved = changed(held[0], held[1], area)
        if (moved > 0) return "the two captures while held differ in $moved pixels: the press was still changing"
        for ((k, s) in held.withIndex()) {
            val w = pressDrawn(rest, s, after, control, read, dx, dy)
            if (w <= drawn) {
                return "capture ${k + 1} while held: $w pixels of the control outside the text differ both from " +
                    "the control at rest and from it after the lift, not more than $drawn: no press drawn, " +
                    "a tap already completed, or a press the lift did not remove"
            }
        }
        return null
    }
    for ((k, s) in held.withIndex()) {
        val moved = changed(rest, s, area)
        if (moved > caret) {
            return "capture ${k + 1} while held: $moved pixels differ from the field at rest, more than a " +
                "caret's $caret: the field changed while held, or the tap had already completed"
        }
    }
    for ((k, s) in held.withIndex()) {
        val tap = changedOutside(s, after, control, read, dx, dy)
        if (tap <= tapDraws) {
            return "capture ${k + 1} while held: the field after the lift differs from it in $tap pixels outside " +
                "the text, not more than $tapDraws: the tap drew nothing, or had drawn it before the capture"
        }
    }
    return null
}

/**
 * Whether the device's mode has taken, outside the app: null when [setting]
 * (the night mode setting read back, "yes" or "no") is [dark]'s and the
 * system's own configuration [system] (nightIn) is in that mode, otherwise
 * why not. modeVerdict begins with it, and setNight waits on it (the
 * TalkBack walk's light mode has no page colour to read).
 */
private fun modeTook(dark: Boolean, setting: String, system: Boolean?): String? {
    val mode = if (dark) "dark" else "light"
    val readings = "night mode reads back \"$setting\", the system's configuration is ${nightName(system)}"
    if (setting != (if (dark) "yes" else "no")) return "$mode mode: the setting did not take: $readings"
    if (system != dark) return "$mode mode: the system is not in $mode mode though the setting reads back " +
        "\"$setting\": $readings"
    return null
}

/**
 * The verdict on whether a screenshot shows the app's page at all: null
 * when [edge], the commonest colour of the 8 dp at the screen's left edge
 * (the example's padding), is the light or the dark page colour within 2 in
 * each channel, otherwise why not, with the colour read. Which of the two
 * it must be is modeVerdict's, read later by page(); this is the witness,
 * just after an example opens, that what the screenshots read is the app.
 * On CI's emulator a black screen (#000000) followed the app being finished
 * as the launcher, recreated by a change of night mode, stopped
 * (docs/evidence/probes/v01/android_ci_black_page.txt).
 */
private fun drawnVerdict(edge: Int): String? {
    if (diff(edge, LIGHT_PAGE) <= 2 || diff(edge, DARK_PAGE) <= 2) return null
    val black = if ((edge and 0xFFFFFF) == 0) ": the screenshot is black where the app's page should be" else ""
    return "the screen's left edge is ${hex(edge)}, neither the light page colour ${hex(LIGHT_PAGE)} nor the " +
        "dark ${hex(DARK_PAGE)}$black"
}

/**
 * The home app's package from `cmd package resolve-activity --brief` for
 * the home intent, whose last line is the activity as package/class; null
 * when there is no such line.
 */
private fun homeIn(resolved: String): String? =
    resolved.lines().map { it.trim() }.lastOrNull { it.isNotEmpty() }?.takeIf { "/" in it }?.substringBefore("/")

/**
 * The control with keyboard focus, from the nodes that have it, each as its
 * resource name and its name: "none" when there is none, "back" for the
 * Back button, the identifier's last part for one of [slug]'s controls,
 * otherwise "other: ...". Two nodes with focus fail. The witness of keyboard
 * focus, and (as "none") of a screen at rest.
 */
private fun stopOf(slug: String, focused: List<Pair<String?, String>>): String {
    if (focused.isEmpty()) return "none"
    assertEquals("nodes with focus: ${focused.map { it.first ?: it.second }}", 1, focused.size)
    val (id, name) = focused.single()
    if (name == "Back") return "back"
    val i = id.orEmpty()
    return if (i.startsWith("v01-$slug-")) i.removePrefix("v01-$slug-") else "other: $i $name"
}

/**
 * The witness that a field's placeholder or hint is shown: the field is
 * empty in the tree, its node's text empty. Flutter's bridge puts the
 * field's value in the node's text (and its hint in the hint text) and
 * never sets "showing hint text", so that flag is not taken as a witness: a
 * node flagged as showing its hint while it holds text fails too. null when
 * empty, otherwise what it holds: a field holding text shows no
 * placeholder, so measuring "the placeholder" there would measure the text.
 */
private fun emptyFieldVerdict(showingHint: Boolean, text: CharSequence?): String? =
    if (text.isNullOrEmpty()) null
    else "the field holds \"$text\"${if (showingHint) " (flagged as showing its hint)" else ""}: no placeholder is drawn"

/** null when the tree's states [actual] (a control's identifier to checked or selected) are [expected]. */
private fun stateVerdict(actual: Map<String, Boolean>, expected: Map<String, Boolean>): String? =
    if (actual == expected) null else "the tree reads $actual, not $expected"

/**
 * The verdict on a state set by an input (a tap, a click, an arrow key), in
 * the tree: null when [before], read just before the input, is not yet
 * [expected] and [after], read after it, is. A state already there before
 * the input fails (the input could not be shown to have set it), and so does
 * an input that did nothing (a tap that missed or a no-op tap leaves [after]
 * as [before]), and one that set another state.
 */
private fun transitionVerdict(before: Map<String, Boolean>, after: Map<String, Boolean>, expected: Map<String, Boolean>): String? {
    if (before.keys != expected.keys || after.keys != expected.keys) {
        return "the readings name ${before.keys} and ${after.keys}, not ${expected.keys}"
    }
    if (before == expected) return "the tree read $expected before the input already: the input cannot be shown to set it"
    if (after == before) return "the tree reads $after after the input, as before it: the input did nothing"
    return stateVerdict(after, expected)?.let { "after the input: $it" }
}

/**
 * The pixel witness of a chosen radio button, independent of the tree: null
 * when [chosen]'s ring has more than [least] pixels 3:1 or more against the
 * page in its middle (a dot) and every other ring none, otherwise why not.
 * A tap that did nothing leaves the dot where it was, which fails for the
 * radio button tapped.
 */
private fun dotVerdict(dots: Map<String, Int>, chosen: String, least: Int): String? {
    val n = dots[chosen] ?: return "no reading for $chosen: $dots"
    if (n <= least) return "no dot in $chosen's ring: $n pixels 3:1 or more against the page, not more than $least: $dots"
    for ((v, k) in dots) if (v != chosen && k != 0) return "a dot in $v's ring, which is not chosen: $dots"
    return null
}

/**
 * The pixel witness that bad-colour-only's choice moved from [from] to [to]
 * with a tap: null when [to]'s title colour before differs from [from]'s
 * (the chosen colour) by more than 2 in some channel, and after the tap
 * [to] has the chosen colour and [from] [to]'s old one, each within 2. A tap
 * that did nothing leaves [to] in its old colour, which fails.
 */
private fun colourMovedVerdict(before: Map<String, Int>, after: Map<String, Int>, from: String, to: String): String? {
    val chosen = before.getValue(from); val was = before.getValue(to)
    if (diff(was, chosen) <= 2) {
        return "before the tap $to's colour ${hex(was)} is $from's ${hex(chosen)} already: the colour cannot be seen to move"
    }
    val nowTo = after.getValue(to); val nowFrom = after.getValue(from)
    if (diff(nowTo, chosen) > 2) {
        return "after the tap $to is ${hex(nowTo)}, not the chosen colour ${hex(chosen)}: the colour did not move"
    }
    if (diff(nowFrom, was) > 2) return "after the tap $from is ${hex(nowFrom)}, not ${hex(was)}, $to's colour before"
    return null
}

/**
 * The pixel witness of a checkbox's state, independent of the tree and of
 * the measures (edge, marks): its [interior] (the square less its outline
 * and its rounded corners). One colour must cover more than half of it,
 * within 2 in each channel. With [checked], that colour is the fill: not the
 * page's (more than 12 off it in some channel), and within 2 of [edge], the
 * colour the edge walk took, so the walk found the fill and not an outline.
 * Not [checked], it is the page's colour within 2: the box is hollow.
 *
 * Without it, an unchecked box passes the checked measures: the walk takes
 * its outline for the fill (3:1 against the page), and its hollow middle,
 * the page's colour, is 3:1 against the outline, so it is counted as a check
 * mark. A tap that missed, or one that did nothing, fails here.
 */
private fun checkboxVerdict(s: V01Shot, interior: Rect, page: Int, edge: Int, checked: Boolean): String? {
    val c = commonest(s, interior)
    onShot(s, interior, "the box's inside")
    var n = 0
    for (y in interior.top until interior.bottom) for (x in interior.left until interior.right) if (diff(s.at(x, y), c) <= 2) n++
    val all = interior.width() * interior.height()
    val read = "the box's inside is ${hex(c)} in $n of $all pixels; the page ${hex(page)}, the edge walk's colour ${hex(edge)}"
    if (n * 2 <= all) return "no colour fills more than half the box's inside: $read"
    if (!checked) return if (diff(c, page) <= 2) null else "unchecked, the box is not hollow: $read"
    if (diff(c, page) <= 12) return "checked, the box is hollow (the page's colour inside): a tap that missed or did nothing: $read"
    if (diff(c, edge) > 2) return "checked, the fill is not what the edge walk took: the walk found an outline: $read"
    return null
}

/**
 * A USB keyboard registered with the shell's `uinput` tool for as long as
 * the session is open (V14's, with the arrow keys). Its keys reach the app
 * through the kernel, as a real keyboard's do, and turn Flutter's focus
 * highlights on, which keys from the virtual keyboard do not (FL-433).
 * Closing the session removes the device ([attached] says whether it is
 * still there). One left by an earlier run would make the wait for the
 * registration pass at once, so none may be there before it.
 */
private class V01Keyboard(automation: UiAutomation, dumpsys: () -> String) : AutoCloseable {
    init {
        assertTrue("a \"$NAME\" is already attached, left by an earlier run", !attached())
    }

    private val fds: Array<ParcelFileDescriptor> = automation.executeShellCommandRw("uinput -")
    private val stdin = ParcelFileDescriptor.AutoCloseOutputStream(fds[1])

    init {
        send("""{"id":1,"command":"register","name":"$NAME","vid":4660,"pid":22137,"bus":"usb",""" +
            """"configuration":[{"type":"UI_SET_EVBIT","data":["EV_KEY","EV_SYN"]},""" +
            """{"type":"UI_SET_KEYBIT","data":["KEY_TAB","KEY_SPACE","KEY_ENTER","KEY_LEFTSHIFT","KEY_DOWN","KEY_UP"]}]}""")
        // Android has to have configured the device before its keys count.
        val end = System.currentTimeMillis() + 10_000
        while (!dumpsys().contains(NAME)) {
            if (System.currentTimeMillis() > end) throw AssertionError("the uinput keyboard was not registered")
            Thread.sleep(200)
        }
        Thread.sleep(1_000)
    }

    private fun send(json: String) {
        stdin.write((json + "\n").toByteArray())
        stdin.flush()
    }

    /** Presses and releases [key], a Linux key name such as KEY_TAB. */
    fun press(key: String) = send(
        """{"id":1,"command":"inject","events":["EV_KEY","$key",1,"EV_SYN","SYN_REPORT",0,""" +
            """"EV_KEY","$key",0,"EV_SYN","SYN_REPORT",0]}""")

    override fun close() {
        stdin.close()
        ParcelFileDescriptor.AutoCloseInputStream(fds[0]).use { it.readBytes() }
    }

    companion object {
        const val NAME = "V01 test keyboard"

        /** Whether an input device of this name is attached to the device now. */
        fun attached(): Boolean = InputDevice.getDeviceIds().any { InputDevice.getDevice(it)?.name == NAME }
    }
}

@RunWith(AndroidJUnit4::class)
class V01ColourContrastTest : TechniqueTest("V01") {
    private val density = inst.targetContext.resources.displayMetrics.density

    /** [n] logical pixels in screenshot pixels. */
    private fun dp(n: Number) = (n.toDouble() * density).roundToInt()

    /** An area of [n] physical pixels at the widget tests' pixel ratio of 3, in screenshot pixels. */
    private fun area3(n: Int) = (n / 9.0 * density * density).roundToInt()

    private var keyboard: V01Keyboard? = null

    /** Removes the test's keyboard, if it registered one, and asserts it is gone. */
    @After
    fun removeKeyboard() {
        val k = keyboard ?: return
        keyboard = null
        k.close()
        waitFor("the uinput keyboard removed", 10_000) { !V01Keyboard.attached() }
    }

    // --- Opening, waiting, and the device's settings ---------------------

    /**
     * Opens [slug] and scrolls to its end. With [keys], the keyboard is
     * registered first, so that the screen is measured with it in place.
     * The screen must be awake and unlocked first (screenReady), and the
     * app's page must be on the screenshots once it is open (appDrawn).
     */
    private fun open(slug: String, keys: Boolean = false) {
        if (keys && keyboard == null) keyboard = V01Keyboard(automation) { device.executeShellCommand("dumpsys input") }
        screenReady()
        openExample(slug, By.desc(TITLES.getValue(slug)), settleMillis = 500)
        appDrawn(slug)
        scrollToEnd()
    }

    private val power = inst.targetContext.getSystemService(Context.POWER_SERVICE) as PowerManager
    private val keyguard = inst.targetContext.getSystemService(Context.KEYGUARD_SERVICE) as KeyguardManager

    /**
     * What the screen is, for a failure's message: whether the device is
     * awake and its keyguard locked, the package of the window with input
     * focus, and each window's title and type.
     */
    private fun screenState(): String {
        val windows = try {
            automation.windows.joinToString { "${it.title} (type ${it.type}${if (it.isFocused) ", focused" else ""})" }
        } catch (e: RuntimeException) {
            "unread: $e"
        }
        return "awake ${power.isInteractive}, keyguard locked ${keyguard.isKeyguardLocked}, " +
            "active window ${automation.rootInActiveWindow?.packageName}, windows: $windows"
    }

    /**
     * Wakes the device and dismisses its keyguard if either is needed, then
     * waits up to 10 s until it is awake and unlocked, failing with the
     * screen's state otherwise. Either one is logged, so that a run that
     * needed it shows it.
     */
    private fun screenReady() {
        if (!power.isInteractive) {
            Log.w(TAG, "android the device was asleep before an example opened: waking it")
            shell("input keyevent KEYCODE_WAKEUP")
        }
        if (keyguard.isKeyguardLocked) {
            Log.w(TAG, "android the keyguard was locked before an example opened: dismissing it")
            shell("wm dismiss-keyguard")
        }
        try {
            waitFor("the device awake and unlocked", 10_000) { power.isInteractive && !keyguard.isKeyguardLocked }
        } catch (e: AssertionError) {
            throw AssertionError("${e.message}: ${screenState()}", e)
        }
    }

    /**
     * The witness that the screenshots show the app once [slug] has opened:
     * the commonest colour of the 8 dp at the screen's left edge, less the
     * system's bars, is one of the page colours (drawnVerdict). Screenshots
     * are read for up to 10 s, until one is; otherwise it fails with the
     * colour last read and the screen's state. Which page colour it must be
     * is page()'s, later: one of the right mode's is not asked here.
     */
    private fun appDrawn(slug: String) {
        val h = device.displayHeight
        val strip = Rect(0, h / 25, dp(8), h - h / 25)
        val end = SystemClock.uptimeMillis() + 10_000
        var verdict: String?
        do {
            verdict = drawnVerdict(commonest(V01Shot(bitmap()), strip))
            if (verdict == null) return
            Thread.sleep(200)
        } while (SystemClock.uptimeMillis() < end)
        throw AssertionError("$slug opened, but no screenshot in 10 s shows the app's page: $verdict; ${screenState()}")
    }

    /** The app's activities that are not yet destroyed (read on the main thread). */
    private fun liveActivities(): List<Activity> {
        var live = emptyList<Activity>()
        inst.runOnMainSync {
            val monitor = ActivityLifecycleMonitorRegistry.getInstance()
            live = Stage.values().filter { it != Stage.DESTROYED }.flatMap { monitor.getActivitiesInStage(it) }
        }
        return live
    }

    /**
     * Closes the app before night mode is changed: finishes each of its
     * activities and waits until the lifecycle monitor has none left that
     * is not destroyed (the witness), failing with what is left.
     *
     * A change of night mode creates the launcher again behind the app. On
     * CI's emulator, when the app was finished (at the end of a test, just
     * after the mode was put back) as that new launcher stopped, the system
     * logged "Set visible without transition" for the launcher, and from
     * then on every screenshot of the app read #000000 and input did not
     * reach it, through the rest of V01 and the classes after it (runs
     * 47658547361 and 47688305949;
     * docs/evidence/probes/v01/android_ci_black_page.txt). With the app
     * closed, the launcher is created again in front, and nothing of the
     * app is finished afterwards. [live] is the witness, liveActivities
     * but for the interrupted-close test, which holds the wait open.
     */
    private fun closeApp(live: () -> List<Any> = { liveActivities() }) {
        inst.runOnMainSync {
            val monitor = ActivityLifecycleMonitorRegistry.getInstance()
            Stage.values().filter { it != Stage.DESTROYED }
                .flatMap { monitor.getActivitiesInStage(it) }
                .forEach { it.finish() }
        }
        waitFor("every activity of the app destroyed before night mode changes", 10_000) {
            val live = live()
            if (live.isNotEmpty()) throw AssertionError("still live: $live")
            true
        }
    }

    /**
     * Waits, once night mode has changed with the app closed, for the home
     * app (the launcher, created again by the change) to be the active
     * window and then idle, so that nothing of the change is still under
     * way when an example next opens. [what] names the change.
     */
    private fun homeSettled(what: String) {
        val resolved = shell("cmd package resolve-activity --brief -a android.intent.action.MAIN -c android.intent.category.HOME")
        val home = homeIn(resolved) ?: throw AssertionError("no home app resolved after $what: $resolved")
        try {
            waitFor("the home app $home the active window after $what", 10_000) {
                automation.rootInActiveWindow?.packageName?.toString() == home
            }
        } catch (e: AssertionError) {
            throw AssertionError("${e.message}: ${screenState()}", e)
        }
        try {
            automation.waitForIdle(1_000, 10_000)
        } catch (e: TimeoutException) {
            throw AssertionError("the home app $home not idle 10 s after $what: ${screenState()}", e)
        }
    }

    /**
     * Waits up to [millis] for [ok]. A lookup that misses (node() and
     * revealed() throw an AssertionError) counts as not yet, and is tried
     * again; the last miss is reported if time runs out.
     */
    private fun waitFor(what: String, millis: Long = 5_000, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + millis
        var miss: String? = null
        while (System.currentTimeMillis() < end) {
            try {
                if (ok()) return
                miss = null
            } catch (e: AssertionError) {
                miss = e.message
            }
            Thread.sleep(150)
        }
        throw AssertionError("timed out waiting for $what" + (miss?.let { ": $it" } ?: ""))
    }

    /** The node of [id], waiting for it as [waitFor] does. */
    private fun nodeNow(id: String): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitFor("node $id") { found = node(id); true }
        return found!!
    }

    private fun bounds(id: String): Rect = Rect().also { nodeNow(id).getBoundsInScreen(it) }

    /** The one node named [name], waiting for it. */
    private fun namedNow(name: String): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitFor("one node named \"$name\"") {
            val all = all().filter { it.name() == name }
            if (all.size == 1) found = all.single()
            all.size == 1
        }
        return found!!
    }

    private fun boundsNamed(name: String): Rect = Rect().also { namedNow(name).getBoundsInScreen(it) }

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    private fun nightMode(): String = shell("cmd uimode night").removePrefix("Night mode:").trim()

    /** The system's own configuration, the witness outside the app: night, notnight, or null for neither. */
    private fun systemNight(): Boolean? = nightIn(shell("cmd activity get-config"))

    /**
     * Sets night mode to [value] ("yes" or "no") and waits for the setting
     * to read back and the system's own configuration to follow it. Where
     * the setting is to change, the app is closed first (closeApp) and the
     * home app waited on after (homeSettled); where it already reads
     * [value], nothing changes and nothing is closed.
     */
    private fun setNight(value: String) {
        if (nightMode() != value) {
            closeApp()
            shell("cmd uimode night $value")
            tookNight(value)
            homeSettled("night mode set to $value")
        } else {
            tookNight(value)
        }
    }

    /** Waits for night mode to read back [value] and the system's configuration to follow it. */
    private fun tookNight(value: String) {
        var seen: String? = ""
        try {
            waitFor("night mode $value, the system's configuration ${nightName(value == "yes")}") {
                seen = modeTook(value == "yes", nightMode(), systemNight())
                seen == null
            }
        } catch (e: AssertionError) {
            throw AssertionError("${e.message}: $seen", e)
        }
    }

    /**
     * Runs [block] once for each night mode setting of [values], in order,
     * set by the device's own setting. The setting is read first; each
     * change is made with the app closed and asserted to have taken before
     * anything is read (setNight); the value read is put back afterwards,
     * whatever happens, with the app closed first, and asserted to be back,
     * and the home app is then waited on (putNightBack). What the test ends
     * with is cleanUpReport's.
     */
    private fun inNight(values: List<String>, block: (String) -> Unit) {
        val original = nightMode()
        assertTrue("night mode is one the test can put back: $original", original in listOf("yes", "no", "auto"))
        withNightPutBack(original) {
            for (value in values) {
                setNight(value)
                assertEquals("night mode took", value, nightMode())
                block(value)
            }
        }
    }

    /**
     * Runs [body], then, however it ended, puts night mode back to
     * [original] (putNightBack) with the body's failure. Throws what that
     * returns when it is not the body's own failure; the body's failure is
     * thrown as it is otherwise.
     */
    private fun withNightPutBack(original: String, body: () -> Unit) {
        var failure: Throwable? = null
        try {
            body()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            val report = putNightBack(original, failure)
            if (report != null && report !== failure) throw report
        }
    }

    /**
     * inNight's clean-up: closes the app ([close], closeApp but for the
     * interrupted-close test); reads night mode now ([read], nightMode but
     * for the failed-read test), to know whether the put-back changes it;
     * puts it back to [original] and waits for it to read back; and, where
     * that changed the mode or the read failed, waits on the home app
     * (homeSettled). Each step is guarded, so that whatever one throws (an
     * InterruptedException from the close's wait, a read that fails)
     * the next still runs and the mode is always put back. Every failure
     * is collected. An interrupt pending at the start, or met in a step, is
     * cleared so that the shell commands and the waits run, and set again
     * at the end. Returns what the test ends with, from [testFailure] (the
     * test's own, null if it passed) and the problems, by cleanUpReport.
     */
    private fun putNightBack(
        original: String, testFailure: Throwable?,
        close: () -> Unit = { closeApp() }, read: () -> String = { nightMode() },
    ): Throwable? {
        val problems = mutableListOf<Throwable>()
        var interrupted = Thread.interrupted()
        fun step(what: String, body: () -> Unit) {
            try {
                body()
            } catch (t: Throwable) {
                if (t is InterruptedException) interrupted = true
                problems += if (t is AssertionError || t is InterruptedException) t else AssertionError("$what: $t", t)
            }
            if (Thread.interrupted()) interrupted = true
        }
        step("closing the app") { close() }
        // A read that fails counts as a change: the home app is waited on.
        var change = true
        step("reading night mode before putting it back") { change = read() != original }
        step("putting night mode back to $original") {
            shell("cmd uimode night $original")
            waitFor("night mode back to $original") { nightMode() == original }
        }
        Log.i(TAG, "android night mode put back to ${runCatching { nightMode() }.getOrElse { "unread: $it" }} (was $original)")
        if (change) step("waiting on the home app") { homeSettled("night mode put back to $original") }
        if (interrupted) Thread.currentThread().interrupt()
        return cleanUpReport(testFailure, problems)
    }

    /**
     * What a test ends with, from its own failure [testFailure] (null if
     * it passed) and its clean-up's [problems], as V02's: with no problem,
     * the test's own end. After a test that failed, its failure, with
     * every problem added to it. After a test that passed, the first
     * problem, with the rest added to it. After a test that stopped on an
     * assumption, which JUnit 4 reports as skipped without looking at what
     * was added to it, an AssertionError with the assumption as its cause
     * and every problem added: a failure.
     */
    private fun cleanUpReport(testFailure: Throwable?, problems: List<Throwable>): Throwable? {
        if (problems.isEmpty()) return testFailure
        // The public AssumptionViolatedException is a subclass of the internal one; both are named for the reader.
        if (testFailure is JUnitAssumption || testFailure is AssumptionViolatedException) {
            val e = AssertionError("the clean-up failed after the test stopped on an assumption " +
                "(${testFailure.message}): ${problems.first().message}", testFailure)
            problems.forEach { e.addSuppressed(it) }
            return e
        }
        if (testFailure != null) {
            problems.forEach { testFailure.addSuppressed(it) }
            return testFailure
        }
        val first = problems.first()
        problems.drop(1).forEach { first.addSuppressed(it) }
        return first
    }

    /** Runs [block] in light mode, then in dark mode ([inNight]). */
    private fun inModes(block: (dark: Boolean) -> Unit) = inNight(listOf("no", "yes")) { block(it == "yes") }

    private fun mode(dark: Boolean) = if (dark) "dark" else "light"

    // --- Screenshots -------------------------------------------------------

    private fun bitmap(): Bitmap {
        val b = automation.takeScreenshot()!!
        return if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
    }

    /** The most pixels a field's caret covers: 3 dp by 30 dp. */
    private fun caret() = dp(3) * dp(30)

    /**
     * A screenshot once [region] has stopped changing: two screenshots 300 ms
     * apart that differ, by more than 12 in some channel, in no more pixels
     * than a caret covers ([caret]: a field's caret blinks, and a Cupertino
     * field's fades). A ripple, a highlight fading, or a transition changes
     * far more.
     */
    private fun settled(region: Rect, name: String? = null): V01Shot {
        var last = bitmap()
        var changed = -1
        repeat(20) {
            Thread.sleep(300)
            val next = bitmap()
            val a = V01Shot(last); val b = V01Shot(next)
            changed = 0
            sameSize(a, b)
            val r = onShot(b, Rect(region), "the region waited on to settle")
            for (y in r.top until r.bottom) for (x in r.left until r.right) if (diff(a.at(x, y), b.at(x, y)) > 12) changed++
            last = next
            if (changed <= caret()) {
                if (name != null) keep(next, name)
                return b
            }
        }
        throw AssertionError("the screen did not settle in $region: $changed pixels changed in the last 300 ms")
    }

    private var keptFolder = false

    /**
     * Saves [b] as /data/local/tmp/v01/<name>.png on the device, for the
     * probe folder (the run that pulls them deletes the folder). The shell
     * command is split at spaces and run with no shell, so the bytes go to
     * `dd`'s input.
     */
    private fun keep(b: Bitmap, name: String) {
        try {
            val png = ByteArrayOutputStream().also { b.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
            if (!keptFolder) { shell("mkdir -p /data/local/tmp/v01"); keptFolder = true }
            val fds = automation.executeShellCommandRw("dd of=/data/local/tmp/v01/$name.png")
            ParcelFileDescriptor.AutoCloseOutputStream(fds[1]).use { it.write(png) }
            ParcelFileDescriptor.AutoCloseInputStream(fds[0]).use { it.readBytes() }
        } catch (e: Exception) {
            Log.w(TAG, "could not keep $name: $e")
        }
    }

    /** The whole screen, less its top and bottom 4%, the system's bars. */
    private fun screenRegion(): Rect {
        val h = device.displayHeight
        return Rect(0, h / 25, device.displayWidth, h - h / 25)
    }

    /**
     * The page's colour beside [near]: the commonest colour of the 8 dp at the
     * screen's left edge level with it, where the example's padding is. With
     * the setting read back and the system's configuration read again, it
     * must be the mode's page colour (modeVerdict): the witness that the app
     * follows the system.
     */
    private fun page(s: V01Shot, near: Rect, dark: Boolean): Int {
        val p = commonest(s, Rect(0, near.top, dp(8), near.bottom))
        val setting = nightMode()
        val system = systemNight()
        Log.i(TAG, "android ${mode(dark)} mode: night mode \"$setting\", system ${nightName(system)}, page ${hex(p)}")
        modeVerdict(dark, setting, system, p)?.let { throw AssertionError(it) }
        return p
    }

    /** The top of the soft keyboard's window, or the screen's bottom if none is shown. */
    private fun imeTop(): Int {
        val ime = automation.windows.firstOrNull { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD }
            ?: return device.displayHeight
        return Rect().also { ime.getBoundsInScreen(it) }.top
    }

    /**
     * The state at rest, proven in the tree before a pixel is read: no
     * control of [slug] has keyboard focus. Each test opens the example
     * afresh, so a state an earlier test or mode left is not carried over.
     */
    private fun atRest(slug: String) =
        waitFor("$slug: no control has keyboard focus at rest") { stop(slug) == "none" }

    /** Each of [ids]' state in the tree, by [on] (checked or selected). */
    private fun states(ids: List<String>, on: (AccessibilityNodeInfo) -> Boolean): Map<String, Boolean> =
        ids.associateWith { on(nodeNow(it)) }

    /** The radio buttons' or tiles' identifiers of [slug], Day, Week and Month. */
    private fun choiceIds(slug: String) = VIEWS.map { "v01-$slug-${it.lowercase()}" }

    /** Only [v] of Day, Week and Month on, for [slug]'s identifiers. */
    private fun only(slug: String, v: String) = choiceIds(slug).associateWith { it == "v01-$slug-${v.lowercase()}" }

    /** Waits up to 5 s for the tree's states of [expected]'s controls, by [on], to be [expected] (stateVerdict). */
    private fun inState(what: String, expected: Map<String, Boolean>, on: (AccessibilityNodeInfo) -> Boolean) {
        var why: String? = null
        try {
            waitFor(what) { why = stateVerdict(states(expected.keys.toList(), on), expected); why == null }
        } catch (e: AssertionError) {
            throw AssertionError("${e.message}: $why", e)
        }
    }

    /**
     * Waits up to 5 s for an input's transition in the tree (transitionVerdict):
     * [before] was read just before the input; the states, by [on], must come
     * to be [expected]. A no-op input fails.
     */
    private fun transition(what: String, before: Map<String, Boolean>, expected: Map<String, Boolean>, on: (AccessibilityNodeInfo) -> Boolean) {
        var why: String? = null
        try {
            waitFor(what) { why = transitionVerdict(before, states(expected.keys.toList(), on), expected); why == null }
        } catch (e: AssertionError) {
            throw AssertionError("${e.message}: $why", e)
        }
        Log.i(TAG, "android $what: the tree went from $before to $expected")
    }

    /** The witness, in the tree, that [id]'s placeholder or hint is shown: the field is empty (emptyFieldVerdict). */
    private fun showsPlaceholder(id: String, what: String) {
        val n = nodeNow(id)
        emptyFieldVerdict(n.isShowingHintText, n.text)?.let { throw AssertionError("$what: $it") }
    }

    /** Fails unless [r] is wholly on the screen and above any soft keyboard. */
    private fun onScreen(what: String, r: Rect) {
        val bottom = imeTop()
        assertTrue("$what is wholly on the screen and above the soft keyboard (top $bottom): $r",
            r.top >= 0 && r.left >= 0 && r.right <= device.displayWidth && r.bottom <= bottom)
    }

    /** A text's measure, logged. */
    private fun measured(s: V01Shot, what: String, box: Rect): V01Text {
        onScreen(what, box.grown(7))
        val m = textContrast(s, box)
        Log.i(TAG, "android $what: $m")
        return m
    }

    /**
     * A text's measure, logged and held to 1.4.3's 4.5:1: no text of V01 is
     * large text, and none is part of an inactive control.
     */
    private fun assertText(s: V01Shot, what: String, box: Rect): V01Text {
        val m = measured(s, what, box)
        assertTrue("1.4.3, text 4.5:1 or more: $what: $m", m.lowest >= 4.5)
        return m
    }

    /** A text's measure on a screenshot that is not a reading: logged, not judged, and never failing. */
    private fun logOnly(s: V01Shot, what: String, box: Rect) {
        val m = try { textContrast(s, box).toString() } catch (e: AssertionError) { "not measured: ${e.message}" }
        Log.i(TAG, "android $what (logged, not judged): $m")
    }

    /** 1.4.11: [e], a control's boundary or the fill that shows its state, 3:1 or more against the page. */
    private fun assertEdge(what: String, e: V01Edge) =
        assertTrue("1.4.11, 3:1 or more against the page: $what: $e", e.outside >= 3)

    /** An edge's measure, logged; its first pixel must be the page's colour. */
    private fun measuredEdge(s: V01Shot, what: String, page: Int, x0: Int, y0: Int, dx: Int, dy: Int, steps: Int): V01Edge {
        onScreen(what, Rect(minOf(x0, x0 + dx * steps), minOf(y0, y0 + dy * steps), maxOf(x0, x0 + dx * steps) + 1, maxOf(y0, y0 + dy * steps) + 1))
        val e = edge(s, x0, y0, dx, dy, steps)
        Log.i(TAG, "android $what: $e")
        assertTrue("$what: the walk starts on the page (${hex(page)}), not ${hex(e.start)}: $e", diff(e.start, page) <= 2)
        return e
    }

    // --- Where each text is ----------------------------------------------

    /** A box found at rest, kept relative to its control's node so that it moves with it. */
    private inner class Box(val id: String?, val name: String?, rest: Rect, at: Rect) {
        private val dx = rest.left - at.left
        private val dy = rest.top - at.top
        private val w = rest.width()
        private val h = rest.height()
        private val size = Pair(at.width(), at.height())

        /** Where it is now. */
        fun now(): Rect {
            val at = if (id != null) bounds(id) else boundsNamed(name!!)
            assertEquals("${id ?: name} kept its size", size, Pair(at.width(), at.height()))
            return Rect(at.left + dx, at.top + dy, at.left + dx + w, at.top + dy + h)
        }
    }

    private fun boxOf(id: String, rest: Rect) = Box(id, null, rest, bounds(id))

    /** A text that is a node of its own: its box is the node's, the paragraph's rectangle. */
    private fun ownText(name: String) = Box(null, name, boundsNamed(name), boundsNamed(name))

    /**
     * The one piece drawn in [region] of [id]'s node at rest, 2 pixels larger
     * on every side: the text there. Fails unless there is exactly [count]
     * pieces, and returns piece [index].
     */
    private fun pieceOf(s: V01Shot, id: String, region: Rect, what: String, count: Int = 1, index: Int = 0, lineOver: Int? = null): Rect {
        val ps = pieces(s, region, commonest(s, region), dp(8), lineOver = lineOver)
        Log.i(TAG, "android $what pieces in $region: $ps")
        assertEquals("$what: pieces drawn in $region: $ps", count, ps.size)
        return ps[index]
    }

    /**
     * The label and the hint of a Material outlined field at rest. The
     * field's node begins at its top edge, and the floating label is drawn
     * centred on that edge, in a gap in it, half above the node (as the
     * test's screenshots show). The edge is the row with the most pixels off
     * the page from 4 dp above the node's top to 24 dp below it, between the
     * field's rounded corners; the label is what is drawn in the band 12 dp
     * either side of that row once the edge is left out (runs 12 dp long or
     * longer, and the stubs that reach the band's sides). The hint is what
     * is drawn inside the field below that band.
     */
    private fun materialField(s: V01Shot, id: String, page: Int, what: String, hint: Boolean): Pair<Rect, Rect?> {
        val f = bounds(id)
        val l = f.left + dp(6); val r = f.right - dp(6)
        var edgeY = -1; var most = -1
        for (y in f.top - dp(4) until minOf(f.bottom, f.top + dp(24))) {
            var n = 0
            for (x in l until r) if (diff(s.at(x, y), page) > 12) n++
            if (n > most) { most = n; edgeY = y }
        }
        assertTrue("$what: the field's top edge is a line across it: $most of ${r - l} pixels", most > (r - l) / 2)
        val band = Rect(l, edgeY - dp(12), r, edgeY + dp(12))
        // A piece 4 dp tall or more is a letter, not what is left of the edge.
        val all = pieces(s, band, page, dp(8), lineOver = dp(12))
        val label = all.filter { it.height() >= dp(4) }
        Log.i(TAG, "android $what field $f, top edge at $edgeY; pieces in $band: $all")
        assertEquals("$what: one label is drawn on the field's top edge: $all", 1, label.size)
        if (!hint) return label.first().grown(2) to null
        val inside = Rect(l, band.bottom + dp(1), r, f.bottom - dp(4))
        val hints = pieces(s, inside, commonest(s, inside), dp(8))
        Log.i(TAG, "android $what hint pieces in $inside: $hints")
        assertEquals("$what: the hint is the one thing drawn inside the field: $hints", 1, hints.size)
        return label.first().grown(2) to hints.single().grown(2)
    }

    // --- Input ---------------------------------------------------------------

    private fun key(name: String) {
        val k = keyboard ?: throw AssertionError("no keyboard registered")
        k.press("KEY_$name")
        Thread.sleep(500)
    }

    /** The control with keyboard focus: its identifier's last part, "back", or "none". */
    private fun stop(slug: String): String = stopOf(slug,
        all().filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
            .map { it.viewIdResourceName to it.name() })

    /** Presses Tab until [c] has focus, at most [max] times, waiting up to 3 s each time. */
    private fun tabTo(slug: String, c: String, max: Int = 6) {
        for (i in 0 until max) {
            key("TAB")
            val end = System.currentTimeMillis() + 3_000
            while (System.currentTimeMillis() < end) {
                if (stop(slug) == c) return
                Thread.sleep(200)
            }
        }
        throw AssertionError("$slug: Tab did not reach $c; focus is on ${stop(slug)}")
    }

    /** Presses [k] once and waits up to 3 s for [c] to have focus. */
    private fun keyTo(slug: String, k: String, c: String) {
        key(k)
        val end = System.currentTimeMillis() + 3_000
        while (System.currentTimeMillis() < end) {
            if (stop(slug) == c) return
            Thread.sleep(200)
        }
        throw AssertionError("$slug: $k did not move focus to $c; focus is on ${stop(slug)}")
    }

    private fun touch(action: Int, down: Long, x: Int, y: Int) {
        val e = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x.toFloat(), y.toFloat(), 0)
        e.source = InputDevice.SOURCE_TOUCHSCREEN
        try {
            assertTrue("the touch event was injected", automation.injectInputEvent(e, true))
        } finally {
            e.recycle()
        }
    }

    /**
     * A press held by [pressed]: [shot] is the reading; [rest] is the
     * control at rest just before the finger went down, over [area].
     */
    private class V01Press(val shot: V01Shot, val rest: V01Shot, val area: Rect)

    /** How many presses (each a tap once lifted) the last [pressed] made. */
    private var presses = 0

    /**
     * Holds a finger down at the centre of [id] and returns the screenshot
     * to measure; [text] is the box of the text the caller measures on it,
     * named [what] in the log.
     *
     * Before each try the control and 4 dp round it (with the text's box and
     * the rows the text measure reads), its area, are screenshotted at rest
     * once they have stopped changing ([settled]): the ink of an earlier
     * press is gone. The finger goes down, two captures are made while it is
     * held (below), and it is lifted; the screen is then settled again, and
     * the control after the lift is read where its node is then. The
     * captures are judged by [pressVerdict] against the control at rest and
     * after the lift.
     *
     * With [drawn] (a control that draws a press), screenshots are taken
     * from [HOLD_MILLIS] on until two in a row, the first at
     * [INK_DONE_MILLIS] or later, are the same in the area (no pixel differs
     * by more than 2), or [HOLD_MAX_MILLIS] has passed: those two are the
     * captures, and the second is the reading. Each one before them is of a
     * press still changing (a ripple, a fade): its text is measured and
     * logged, not judged. Each capture must have more than [drawn] pixels of
     * the control, outside the text and the rows the text measure reads,
     * that differ both from the control at rest and from it after the lift:
     * the witness, other than the text, that the press is drawn while held
     * and removed by the lift (pressDrawn). These controls have no
     * onLongPress, so holding past the long-press time changes nothing and
     * the lift is a tap.
     *
     * With no [drawn] (a field, which draws nothing for a press and selects
     * on a long press), the field must not have focus before the press; two
     * screenshots are taken from [HOLD_MILLIS], one after the other, each
     * the same as the one at rest in the area but for a caret, and the
     * finger is lifted before Flutter's long-press time. The field after the
     * lift (focused by the tap) must differ from both outside the text. A
     * field keeps the focus its tap gives it, so a second try would press a
     * focused field: it has one try.
     *
     * A try that found no reading missed what is measured: the press is made
     * again, at most [PRESS_TRIES] times in all, every try logged; [presses]
     * counts them.
     */
    private fun pressed(id: String, name: String, what: String, text: Rect, drawn: Int?): V01Press {
        val r = bounds(id)
        onScreen(id, r)
        // What the text measure reads: the box and the rows 6 above and below it.
        val read = Rect(text.left, text.top - 6, text.right, text.bottom + 6)
        val area = Rect(r.left - dp(4), r.top - dp(4), r.right + dp(4), r.bottom + dp(4)).apply { union(read) }
        // Wholly on the screen, or the press is not measured: not clipped.
        assertTrue(
            "$what: the area compared, the control 4 dp round and what its text measure reads, $area, " +
                "is not wholly on the ${device.displayWidth} by ${device.displayHeight} screen",
            area.left >= 0 && area.top >= 0 && area.right <= device.displayWidth && area.bottom <= device.displayHeight)
        val tries = if (drawn == null) 1 else PRESS_TRIES
        presses = 0
        var result: V01Press? = null
        var reading: Bitmap? = null
        var why = ""
        for (attempt in 1..tries) {
            if (attempt > 1) Thread.sleep(1_000)
            if (drawn == null) waitFor("$id: the field not focused before the press") { !nodeNow(id).isFocused }
            val rest = settled(area)
            val captures = mutableListOf<Bitmap>()
            var note = ""
            var shots = 0
            val down = SystemClock.uptimeMillis()
            touch(MotionEvent.ACTION_DOWN, down, r.centerX(), r.centerY())
            presses++
            try {
                Thread.sleep(HOLD_MILLIS)
                if (drawn == null) {
                    // Nothing between them: both well before the long-press time.
                    captures += bitmap()
                    captures += bitmap()
                    shots = 2
                } else {
                    var last: Bitmap? = null
                    var lastAt = 0L
                    while (true) {
                        val at = SystemClock.uptimeMillis() - down
                        val b = bitmap(); shots++
                        if (last != null && lastAt >= INK_DONE_MILLIS && changed(V01Shot(last), V01Shot(b), area) == 0) {
                            captures += last
                            captures += b
                            note = "steady from $lastAt ms"
                            break
                        }
                        if (last != null) logOnly(V01Shot(last), "$what at $lastAt ms, before the reading", text)
                        last = b; lastAt = at
                        if (SystemClock.uptimeMillis() - down >= HOLD_MAX_MILLIS) { note = "never steady"; break }
                        Thread.sleep(100)
                    }
                }
            } finally {
                touch(MotionEvent.ACTION_UP, down, r.centerX(), r.centerY())
            }
            val held = SystemClock.uptimeMillis() - down
            // The control after the lift, read where its node is now (a
            // field's soft keyboard may move it).
            val after = settled(screenRegion(), "$name-after-lift-$attempt")
            val now = bounds(id)
            onScreen("$id after the lift", now)
            val shotsHeld = captures.map { V01Shot(it) }
            why = when {
                captures.size < 2 -> "no two captures agreed while held ($note)"
                drawn == null && held >= LONG_PRESS_MILLIS -> "held $held ms, past the long-press time"
                else -> pressVerdict(rest, shotsHeld, after, area, r, read, drawn, dp(10) * dp(2), caret(),
                    now.left - r.left, now.top - r.top) ?: ""
            }
            if (why.isEmpty()) {
                result = V01Press(shotsHeld[1], rest, area)
                reading = captures[1]
            }
            Log.i(TAG, "android $name: try $attempt held $held ms, $shots screenshots, $note; " +
                (if (why.isEmpty()) "the reading" else "no reading: $why"))
            if (result != null) break
        }
        assertTrue("$id: no press gave a reading in $tries tries: $why (the log has each)", result != null)
        keep(reading!!, name)
        return result!!
    }

    /**
     * The press undone: once the finger is lifted, [p]'s control is back to
     * its pixels at rest. For a button whose tap does nothing.
     */
    private fun undone(p: V01Press, what: String) {
        var left = -1
        waitFor("$what back to its pixels at rest after the lift") {
            left = changed(p.rest, settled(p.area), p.area)
            left == 0
        }
        Log.i(TAG, "android $what after the lift: $left pixels differ from the screenshot at rest")
    }

    // --- Tests ------------------------------------------------------------

    @Test
    fun theMeasureGivesWcagsRatiosForKnownPairs() {
        assertEquals(21.0, ratio(0x000000, 0xFFFFFF), 0.01)
        assertEquals(4.54, ratio(0x767676, 0xFFFFFF), 0.01)
        assertEquals(3.03, ratio(0x949494, 0xFFFFFF), 0.01)
        assertEquals(1.0, ratio(0xFFFFFF, 0xFFFFFF), 0.0)
    }

    /**
     * A made-up screenshot, 180 by 120, white, with a block of #767676
     * (4.54:1) at 60 to 120 across and 45 to 72 down. Moved past each edge,
     * every pixel read, text measure, edge walk, mark count, region search,
     * and comparison throws, where an array read would have measured the
     * next row; no region is clipped to what is on the screenshot.
     */
    @Test
    fun pixelReadsOffTheScreenshotThrow() {
        val w = 180; val h = 120
        fun picture(changed: Boolean = false): V01Shot {
            val p = IntArray(w * h) { 0xFFFFFF }
            for (y in 45 until 72) for (x in 60 until 120) p[y * w + x] = 0x767676
            if (changed) p[10 * w + 10] = 0
            return V01Shot(w, h, p)
        }
        fun off(what: String, block: () -> Unit) {
            try {
                block()
            } catch (e: IndexOutOfBoundsException) {
                // The checks' own errors only: an array read past its end
                // throws ArrayIndexOutOfBoundsException, which would pass a
                // check that had been lost; a read past the right edge
                // throws nothing at all.
                if (e !is ArrayIndexOutOfBoundsException &&
                    Regex("is not on the|not wholly on the|: empty|of different sizes|an edge walk of").containsMatchIn(e.message ?: "")
                ) return
                throw AssertionError("$what: not the bounds checks' error: $e")
            }
            throw AssertionError("$what: read off the screenshot without throwing")
        }
        val s = picture()
        val b = picture(changed = true)
        val text = Rect(60, 45, 120, 72)
        for ((x, y) in listOf(-1 to 10, w to 10, 10 to -1, 10 to h, w + 5 to 0)) off("pixel ($x, $y)") { s.at(x, y) }
        assertEquals(4.54, textContrast(s, text).lowest, 0.01)
        for ((name, box) in listOf(
            "wholly past the right edge" to Rect(w + 60, 45, w + 120, 72),
            "across the right edge" to Rect(w - 20, 45, w + 20, 72),
            "past the left edge" to Rect(-40, 45, -1, 72),
            "its row above off the top" to Rect(60, 3, 120, 30),
            "its row below off the bottom" to Rect(60, 90, 120, h - 3),
            "wholly below" to Rect(60, h + 45, 120, h + 72),
            "empty" to Rect(60, 45, 60, 72),
        )) off("text box $name") { textContrast(s, box) }
        assertEquals(0xFFFFFF, edge(s, 30, 40, 0, 1, 10).edge)
        for ((name, walk) in listOf(
            "ends past the right" to listOf(w - 3, 50, 1, 0),
            "starts past the right" to listOf(w + 2, 50, -1, 0),
            "ends past the left" to listOf(3, 50, -1, 0),
            "starts past the left" to listOf(-2, 50, 1, 0),
            "ends past the top" to listOf(30, 3, 0, -1),
            "starts past the top" to listOf(30, -2, 0, 1),
            "ends past the bottom" to listOf(30, h - 3, 0, 1),
            "starts past the bottom" to listOf(30, h + 2, 0, -1),
        )) off("edge walk $name") { edge(s, walk[0], walk[1], walk[2], walk[3], 6) }
        off("a walk of no steps") { edge(s, 30, 6, 0, 1, 0) }
        off("a diagonal walk") { edge(s, 30, 6, 1, 1, 6) }
        assertEquals(60 * 27, marks(s, text, 0xFFFFFF))
        val whole = Rect(0, 0, w, h)
        assertEquals(1, changed(s, b, whole))
        for ((name, r) in listOf(
            "right" to Rect(170, 10, w + 1, 20),
            "left" to Rect(-1, 10, 5, 20),
            "top" to Rect(10, -1, 20, 5),
            "bottom" to Rect(10, 115, 20, h + 1),
            "wholly below" to Rect(10, h + 10, 20, h + 20),
            "empty" to Rect(10, 10, 20, 10),
        )) {
            off("marks $name") { marks(s, r, 0xFFFFFF) }
            off("commonest $name") { commonest(s, r) }
            off("pieces $name") { pieces(s, r, 0xFFFFFF, 3) }
            off("changed $name") { changed(s, b, r) }
            off("changedOutside $name") { changedOutside(s, b, r, Rect()) }
            off("pressDrawn $name") { pressDrawn(s, b, s, r, Rect()) }
            off("checkboxVerdict $name") { checkboxVerdict(s, r, 0xFFFFFF, 0x767676, true) }
        }
        // Where the control has moved to in the capture after: a region on
        // the first screenshot but, moved, off the second throws, where the
        // pixels off it were left out of the count before.
        off("changedOutside moved off the right") { changedOutside(s, b, Rect(150, 10, 170, 20), Rect(), dx = 20) }
        off("pressDrawn moved off the bottom") { pressDrawn(s, b, s, Rect(10, 100, 20, 110), Rect(), dy = 15) }
        val small = V01Shot(w - 3, h, IntArray((w - 3) * h) { 0xFFFFFF })
        off("two sizes") { changed(s, small, Rect(0, 0, 5, 5)) }
        off("two sizes, the press") { pressDrawn(s, small, s, Rect(0, 0, 5, 5), Rect()) }
    }

    /**
     * The mode's witnesses (modeVerdict, nightIn) on made-up readings: the
     * system in dark mode with the app's page light fails; the system not in
     * dark mode though the setting reads back dark fails (on Android there is
     * no skip); a page of neither page colour fails.
     */
    @Test
    fun theModeWitnessDecidesOnMadeUpReadings() {
        assertEquals(null, modeVerdict(true, "yes", true, DARK_PAGE))
        assertEquals(null, modeVerdict(false, "no", false, LIGHT_PAGE))
        assertEquals(null, modeVerdict(true, "yes", true, DARK_PAGE + 0x010201))
        val cases = mapOf(
            "the system dark, the app's page light" to modeVerdict(true, "yes", true, LIGHT_PAGE),
            "the system light, the app's page dark" to modeVerdict(false, "no", false, DARK_PAGE),
            "the system not dark though the setting reads back dark" to modeVerdict(true, "yes", false, LIGHT_PAGE),
            "the system not dark, the page dark all the same" to modeVerdict(true, "yes", false, DARK_PAGE),
            "the system's mode unread" to modeVerdict(true, "yes", null, DARK_PAGE),
            "the setting not taken" to modeVerdict(true, "no", true, DARK_PAGE),
            "a dark page of another colour" to modeVerdict(true, "yes", true, 0x000000),
            "a light page of another colour" to modeVerdict(false, "no", false, 0xFFFFFF),
            "a colour 3 off the dark page" to modeVerdict(true, "yes", true, DARK_PAGE + 3),
        )
        for ((what, verdict) in cases) assertTrue("$what must fail", verdict != null)
        // Each failure gives the colours and settings actually read.
        val light = cases.getValue("the system dark, the app's page light")!!
        assertTrue(light, light.contains("light page colour") && light.contains(hex(LIGHT_PAGE)) && light.contains("night"))
        val other = cases.getValue("a dark page of another colour")!!
        assertTrue(other, other.contains("neither") && other.contains("#000000"))

        // The forced-light negative control: an app that forced the light
        // theme would draw the light page with the system dark; that fails
        // (above, "the system dark, the app's page light"), as does every
        // dark test's page, read by page() before any pixel is measured.

        // The mode's witnesses outside the app alone (modeTook), which the
        // TalkBack walk's light mode waits on (setNight).
        assertEquals(null, modeTook(true, "yes", true))
        assertEquals(null, modeTook(false, "no", false))
        val took = mapOf(
            "light asked, the system night" to modeTook(false, "no", true),
            "dark asked, the system notnight" to modeTook(true, "yes", false),
            "light asked, the setting reads back yes" to modeTook(false, "yes", false),
            "light asked, the setting reads back auto" to modeTook(false, "auto", false),
            "light asked, the system's mode unread" to modeTook(false, "no", null),
        )
        for ((what, verdict) in took) assertTrue("$what must fail", verdict != null)

        assertEquals(true, nightIn("config: en-rUS-ldltr-sw411dp-w411dp-h890dp-normal-long-notround-port-night-420dpi-finger-v36\nabi: arm64-v8a"))
        assertEquals(false, nightIn("config: en-rUS-ldltr-sw411dp-w411dp-h890dp-normal-long-notround-port-notnight-420dpi-finger-v36"))
        assertEquals(null, nightIn("config: en-rUS-ldltr-sw411dp-port-420dpi"))
        assertEquals(null, nightIn("Night mode: yes"))
    }

    /**
     * The witness that a screenshot shows the app's page (drawnVerdict) on
     * made-up readings: either page colour, within 2 in each channel,
     * passes; black (as on CI), white, and a colour 3 off a page colour
     * fail, each with the colour read. And the home app's package read from
     * resolve-activity (homeIn).
     */
    @Test
    fun theDrawnWitnessDecidesOnMadeUpReadings() {
        assertEquals(null, drawnVerdict(LIGHT_PAGE))
        assertEquals(null, drawnVerdict(DARK_PAGE))
        assertEquals(null, drawnVerdict(DARK_PAGE + 0x020202))
        assertEquals(null, drawnVerdict(0xFF000000.toInt() or LIGHT_PAGE))
        val cases = mapOf(
            "black" to (0x000000 to drawnVerdict(0x000000)),
            "opaque black" to (0x000000 to drawnVerdict(0xFF000000.toInt())),
            "white" to (0xFFFFFF to drawnVerdict(0xFFFFFF)),
            "3 off the light page" to (LIGHT_PAGE - 3 to drawnVerdict(LIGHT_PAGE - 3)),
            "3 off the dark page" to (DARK_PAGE + 0x030000 to drawnVerdict(DARK_PAGE + 0x030000)),
        )
        for ((what, case) in cases) {
            val (colour, verdict) = case
            assertTrue("$what must fail", verdict != null)
            assertTrue("$what: $verdict", verdict!!.contains(hex(colour)) && verdict.contains("neither"))
        }
        assertTrue(cases.getValue("black").second!!.contains("black"))
        assertTrue(!cases.getValue("white").second!!.contains("black"))

        assertEquals("com.google.android.apps.nexuslauncher", homeIn(
            "priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=false\n" +
                "com.google.android.apps.nexuslauncher/.NexusLauncherActivity\n"))
        assertEquals("com.android.launcher3", homeIn("com.android.launcher3/.Launcher"))
        assertEquals(null, homeIn("No activity found"))
        assertEquals(null, homeIn(""))
    }

    /**
     * closeApp's witness (the lifecycle monitor) sees an open example as a
     * live activity and none once the app is closed; and an example opened
     * after the close is drawn (appDrawn, in open).
     */
    @Test
    fun theClosedAppWitnessSeesAnOpenExampleAndNoneAfterClosing() {
        open("good-material")
        assertTrue("an open example is a live activity", liveActivities().isNotEmpty())
        closeApp()
        assertEquals("no live activity after closeApp", emptyList<Activity>(), liveActivities())
        open("good-material")
        assertTrue("the example opened again is a live activity", liveActivities().isNotEmpty())
    }

    /**
     * putNightBack's control for a close interrupted in its wait for the
     * activities to be destroyed: closeApp with a witness that always has
     * an activity live, so its wait runs, and another thread interrupting
     * this one 500 ms in. With night mode changed from what was read, the
     * mode is still put back and read back, the InterruptedException is
     * reported (added to the test's own failure after a failing test; the
     * failure after a passing one; a failure, not a skip, after an
     * assumption), and the thread's interrupt is set again. A close that
     * works with nothing wrong reports nothing. Whatever happens, the mode
     * read first is put back at the end (withNightPutBack).
     */
    @Test
    fun anInterruptedCloseStillPutsNightModeBack() {
        val original = nightMode()
        assertTrue("night mode is one the test can put back: $original", original in listOf("yes", "no", "auto"))
        val other = if (original == "yes") "no" else "yes"
        val me = Thread.currentThread()
        /** closeApp, its wait held open and interrupted from another thread. */
        fun interruptedClose() {
            val interrupter = Thread { SystemClock.sleep(500); me.interrupt() }
            interrupter.start()
            try {
                closeApp { listOf("an activity that stays live") }
            } finally {
                // The interrupt is cleared while the interrupter is waited
                // for, and set again as it was.
                var was = Thread.interrupted()
                while (interrupter.isAlive) SystemClock.sleep(50)
                if (Thread.interrupted()) was = true
                if (was) me.interrupt()
            }
        }
        withNightPutBack(original) {
            // After a test that failed: its own failure is reported, with
            // the interrupt added to it.
            setNight(other)
            val own = AssertionError("the test's own failure")
            val reported = putNightBack(original, own, close = { interruptedClose() })
            val interruptedAfter = Thread.interrupted()
            assertEquals("night mode put back after an interrupted close", original, nightMode())
            assertTrue("the test's own failure is reported", reported === own)
            assertTrue("the interrupt is added to it: ${own.suppressed.toList()}",
                own.suppressed.any { it is InterruptedException })
            assertTrue("the interrupt set again after the clean-up", interruptedAfter)
            // After a test that passed: the interrupt is the failure.
            setNight(other)
            val alone = putNightBack(original, null, close = { interruptedClose() })
            val interruptedAlone = Thread.interrupted()
            assertEquals("night mode put back after an interrupted close, the test passing", original, nightMode())
            assertTrue("the interrupt is the failure: $alone", alone is InterruptedException)
            assertTrue("the interrupt set again, the test passing", interruptedAlone)
            // After a test that stopped on an assumption: a failure, with
            // the assumption as its cause.
            setNight(other)
            val assumption = AssumptionViolatedException("a made-up assumption")
            val skipped = putNightBack(original, assumption, close = { interruptedClose() })
            val interruptedSkipped = Thread.interrupted()
            assertEquals("night mode put back after an interrupted close, the test skipped", original, nightMode())
            assertTrue("a failure, not a skip: $skipped", skipped is AssertionError && skipped.cause === assumption)
            assertTrue("the interrupt is added to it", skipped!!.suppressed.any { it is InterruptedException })
            assertTrue("the interrupt set again, the test skipped", interruptedSkipped)
            // A close that works, nothing wrong: nothing reported.
            setNight(other)
            assertEquals("nothing reported when nothing failed", null, putNightBack(original, null))
            assertEquals("night mode put back", original, nightMode())
            assertTrue("no interrupt", !Thread.interrupted())
        }
    }

    /**
     * putNightBack's control for a read of night mode that fails before the
     * put-back (an IOException, as UiDevice.executeShellCommand can throw),
     * the put-back itself working: with night mode changed from what was
     * read, the mode is still put back and reads back, and the read's
     * failure is reported, naming the step, with the IOException as its
     * cause (added to the test's own failure after a failing test; the
     * failure after a passing one). Whatever happens, the mode read first
     * is put back at the end (withNightPutBack).
     */
    @Test
    fun aFailedReadStillPutsNightModeBack() {
        val original = nightMode()
        assertTrue("night mode is one the test can put back: $original", original in listOf("yes", "no", "auto"))
        val other = if (original == "yes") "no" else "yes"
        val made: () -> String = { throw java.io.IOException("a made-up failed read of night mode") }
        fun readFailure(t: Throwable) = t is AssertionError && t.cause is java.io.IOException &&
            t.message.orEmpty().contains("reading night mode")
        withNightPutBack(original) {
            // After a test that failed: its own failure is reported, with
            // the read's failure added to it.
            setNight(other)
            val own = AssertionError("the test's own failure")
            val reported = putNightBack(original, own, read = made)
            assertEquals("night mode put back after a failed read", original, nightMode())
            assertTrue("the test's own failure is reported", reported === own)
            assertTrue("the read's failure is added to it: ${own.suppressed.toList()}", own.suppressed.any(::readFailure))
            assertTrue("no other problem: ${own.suppressed.toList()}", own.suppressed.size == 1)
            // After a test that passed: the read's failure is the failure.
            setNight(other)
            val alone = putNightBack(original, null, read = made)
            assertEquals("night mode put back after a failed read, the test passing", original, nightMode())
            assertTrue("the read's failure is the failure: $alone", alone != null && readFailure(alone))
            assertTrue("no interrupt", !Thread.interrupted())
        }
    }

    /**
     * The press's witness (pressVerdict) on made-up readings, a control 32
     * by 16 pixels with a text in it. A press held and drawn passes, with or
     * without a tap that leaves something (a box checked); a completed tap in
     * place of the held press, a missed press, a press still changing, a
     * highlight the lift does not remove, and a highlight in the text's rows
     * only all fail. For a field: two captures the same as at rest and a
     * focused field after the lift pass; a tap completed before the captures,
     * a field that changed while held, and a tap that drew nothing fail.
     */
    @Test
    fun thePressWitnessDecidesOnMadeUpReadings() {
        val w = 40; val h = 24
        fun shot(vararg fills: Pair<Rect, Int>): V01Shot {
            val px = IntArray(w * h) { LIGHT_PAGE }
            for ((r, c) in fills) for (y in r.top until r.bottom) for (x in r.left until r.right) px[y * w + x] = c
            return V01Shot(w, h, px)
        }
        val control = Rect(4, 4, 36, 20)
        val text = Rect(8, 10, 16, 14)
        val read = Rect(text.left, text.top - 6, text.right, text.bottom + 6)
        val area = Rect(2, 2, 38, 22)
        val ink = 0x1D1B20
        val highlight = 0xEAE6EE
        val rest = shot(text to ink)
        val held = shot(control to highlight, text to ink)
        val box = Rect(26, 9, 32, 15)
        val checked = shot(text to ink, box to 0x65558F)
        val fading = shot(control to 0xF3EFF7, text to ink)
        val inTextRows = shot(read to highlight, text to ink)
        fun verdict(captures: List<V01Shot>, after: V01Shot) =
            pressVerdict(rest, captures, after, area, control, read, 10, 10, 3)

        assertEquals("a button held: drawn while held, gone after the lift", null, verdict(listOf(held, held), rest))
        assertEquals("a checkbox held: the box checked after the lift", null, verdict(listOf(held, held), checked))
        val failing = mapOf(
            "a completed tap in place of the held press (the box checked)" to verdict(listOf(checked, checked), checked),
            "a completed tap in place of the held press (a button)" to verdict(listOf(rest, rest), rest),
            "a missed press" to verdict(listOf(rest, rest), rest),
            "a press still changing" to verdict(listOf(fading, held), rest),
            "the second capture only drawn" to verdict(listOf(rest, held), rest),
            "a highlight the lift does not remove" to verdict(listOf(held, held), held),
            "a highlight in the text's rows only" to verdict(listOf(inTextRows, inTextRows), rest),
            "one capture" to verdict(listOf(held), rest),
        )
        for ((what, v) in failing) assertTrue("$what must fail", v != null)

        // A field: what the tap draws is its focused edge, outside the text.
        val edge = 0x65558F
        val focused = shot(Rect(4, 4, 36, 6) to edge, Rect(4, 18, 36, 20) to edge, text to ink)
        val caretOnly = shot(text to ink, Rect(20, 10, 21, 13) to ink)
        fun field(captures: List<V01Shot>, after: V01Shot, dx: Int = 0, dy: Int = 0) =
            pressVerdict(rest, captures, after, area, control, read, null, 10, 3, dx, dy)
        assertEquals("a field held, focused after the lift", null, field(listOf(rest, rest), focused))
        assertEquals("a field held, a caret's pixels changed", null, field(listOf(rest, caretOnly), focused))
        val moved = shot(Rect(4, 6, 36, 8) to edge, Rect(4, 20, 36, 22) to edge, Rect(8, 12, 16, 16) to ink)
        assertEquals("a field moved by the soft keyboard after the lift", null, field(listOf(rest, rest), moved, 0, 2))
        val fieldFailing = mapOf(
            "a tap completed before the captures" to field(listOf(focused, focused), focused),
            "the second capture after the tap" to field(listOf(rest, focused), focused),
            "a tap that drew nothing" to field(listOf(rest, rest), rest),
        )
        for ((what, v) in fieldFailing) assertTrue("field: $what must fail", v != null)
    }

    /**
     * The checkbox's pixel witness (checkboxVerdict) on made-up readings, a
     * box 18 pixels square with a 2-pixel outline, in light and dark. The
     * regression: an unchecked box captured as "checked" (a tap that missed
     * or did nothing) passes the checked measures, the fill 3:1 against the
     * page and a mark 3:1 against it, as Codex found; the witness fails it.
     * A checked box passes, and fails as "unchecked"; a fill other than the
     * edge walk's colour fails.
     */
    @Test
    fun theCheckboxWitnessDecidesOnMadeUpReadings() {
        val w = 30; val h = 30
        val square = Rect(5, 5, 23, 23)
        val inside = square.shrunk(2, 2)
        val interior = square.shrunk(3, 3)
        // The checked measures' rectangle, 10 of 18 across the square's middle.
        val inner = Rect(9, 9, 19, 19)
        // page, outline (unchecked), fill and mark (checked): the colours the
        // emulator's runs read (android_tests_native.txt).
        for ((page, outline, fill, mark) in listOf(
            listOf(LIGHT_PAGE, 0x46464F, 0x515B92, 0xFFFFFF),
            listOf(DARK_PAGE, 0xC7C5D0, 0xBAC3FF, 0x222C61),
        )) {
            fun shot(vararg fills: Pair<Rect, Int>): V01Shot {
                val px = IntArray(w * h) { page }
                for ((r, c) in fills) for (y in r.top until r.bottom) for (x in r.left until r.right) px[y * w + x] = c
                return V01Shot(w, h, px)
            }
            val unchecked = shot(square to outline, inside to page)
            val checked = shot(square to fill, Rect(9, 13, 19, 15) to mark, Rect(15, 9, 17, 13) to mark)
            val m = hex(page)

            // The regression: the measures alone take the unchecked box for a
            // checked one.
            val walk = edge(unchecked, square.right + 2, square.centerY(), -1, 0, 8)
            assertTrue("$m: the walk takes the outline for the fill: $walk", walk.edge == outline && walk.outside >= 3)
            assertTrue("$m: the hollow middle counts as a mark", marks(unchecked, inner, walk.edge) > 30)
            val noOp = checkboxVerdict(unchecked, interior, page, walk.edge, checked = true)
            assertTrue("$m: an unchecked box as checked (a no-op tap) must fail", noOp != null)
            assertTrue(noOp!!, noOp.contains("hollow"))

            val filled = edge(checked, square.right + 2, square.centerY(), -1, 0, 8)
            assertEquals("$m: the walk finds the fill", fill, filled.edge)
            assertEquals("$m: a checked box passes", null, checkboxVerdict(checked, interior, page, filled.edge, checked = true))
            assertEquals("$m: an unchecked box at rest passes", null, checkboxVerdict(unchecked, interior, page, walk.edge, checked = false))
            assertTrue("$m: a checked box at rest must fail", checkboxVerdict(checked, interior, page, filled.edge, checked = false) != null)
            assertTrue("$m: a fill the walk did not take must fail", checkboxVerdict(checked, interior, page, outline, checked = true) != null)
            // Half the inside the mark's colour, half the fill's.
            val speckled = shot(square to fill, Rect(8, 8, 20, 14) to mark)
            assertTrue("$m: an inside no colour fills half of must fail",
                checkboxVerdict(speckled, interior, page, fill, checked = true) != null)
        }
    }

    /**
     * The tree's state witnesses and the choice's pixel witnesses on made-up
     * readings. A tap's transition (transitionVerdict) passes when the state
     * was not there before and is after; a no-op tap, a state already there,
     * and a tap that chose another fail. The dot (dotVerdict) and the
     * colour (colourMovedVerdict) of a choice fail when the tap did nothing.
     * Keyboard focus (stopOf) is "none" only when no node has it; a field
     * holding text shows no placeholder (emptyFieldVerdict).
     */
    @Test
    fun theStateWitnessesDecideOnMadeUpReadings() {
        // A checkbox checked by a tap.
        val u = "v01-good-material-updates"
        assertEquals(null, transitionVerdict(mapOf(u to false), mapOf(u to true), mapOf(u to true)))
        val box = mapOf(
            "a no-op tap" to transitionVerdict(mapOf(u to false), mapOf(u to false), mapOf(u to true)),
            "checked before the tap" to transitionVerdict(mapOf(u to true), mapOf(u to true), mapOf(u to true)),
            "another control's reading" to transitionVerdict(mapOf("x" to false), mapOf("x" to true), mapOf(u to true)),
        )
        for ((what, v) in box) assertTrue("checkbox: $what must fail", v != null)

        // A choice moved from Week to Day by a tap (radio buttons or tiles).
        fun on(vararg vs: String) = VIEWS.associate { "v01-good-selection-${it.lowercase()}" to (it in vs) }
        assertEquals(null, stateVerdict(on("Week"), on("Week")))
        assertTrue("Day chosen at rest must fail", stateVerdict(on("Day"), on("Week")) != null)
        assertEquals(null, transitionVerdict(on("Week"), on("Day"), on("Day")))
        val choice = mapOf(
            "a no-op tap" to transitionVerdict(on("Week"), on("Week"), on("Day")),
            "Day chosen before the tap" to transitionVerdict(on("Day"), on("Day"), on("Day")),
            "the tap chose Month" to transitionVerdict(on("Week"), on("Month"), on("Day")),
            "Day and Week both chosen" to transitionVerdict(on("Week"), on("Day", "Week"), on("Day")),
        )
        for ((what, v) in choice) assertTrue("choice: $what must fail", v != null)

        // The dot, in the pixels (the emulator's readings).
        val week = mapOf("Day" to 0, "Week" to 407, "Month" to 0)
        val day = mapOf("Day" to 407, "Week" to 0, "Month" to 0)
        assertEquals(null, dotVerdict(week, "Week", 100))
        assertEquals(null, dotVerdict(day, "Day", 100))
        val dot = mapOf(
            "a no-op tap (the dot still in Week)" to dotVerdict(week, "Day", 100),
            "a dot in two rings" to dotVerdict(mapOf("Day" to 407, "Week" to 407, "Month" to 0), "Day", 100),
            "a faint dot" to dotVerdict(mapOf("Day" to 60, "Week" to 0, "Month" to 0), "Day", 100),
            "no reading for the ring" to dotVerdict(mapOf("Week" to 0, "Month" to 0), "Day", 100),
        )
        for ((what, v) in dot) assertTrue("dot: $what must fail", v != null)

        // bad-colour-only's colour, in the pixels.
        val chosen = 0x6750A4; val plain = 0x49454F
        val before = mapOf("Day" to plain, "Week" to chosen, "Month" to plain)
        val moved = mapOf("Day" to chosen, "Week" to plain, "Month" to plain)
        assertEquals(null, colourMovedVerdict(before, moved, "Week", "Day"))
        val colour = mapOf(
            "a no-op tap" to colourMovedVerdict(before, before, "Week", "Day"),
            "Day already the chosen colour" to colourMovedVerdict(moved, moved, "Week", "Day"),
            "both the chosen colour after" to colourMovedVerdict(before, mapOf("Day" to chosen, "Week" to chosen, "Month" to plain), "Week", "Day"),
        )
        for ((what, v) in colour) assertTrue("colour: $what must fail", v != null)

        // Keyboard focus and rest.
        val slug = "good-material"
        assertEquals("none", stopOf(slug, emptyList()))
        assertEquals("email", stopOf(slug, listOf("v01-good-material-email" to "")))
        assertEquals("back", stopOf(slug, listOf(null to "Back")))
        assertTrue(stopOf(slug, listOf("v01-other-email" to "")).startsWith("other"))
        assertTrue("a focused field is not at rest", stopOf(slug, listOf("v01-good-material-email" to "")) != "none")
        val two = try { stopOf(slug, listOf("v01-good-material-email" to "", "v01-good-material-send" to "Send")); null } catch (e: AssertionError) { e }
        assertTrue("two nodes with focus must fail", two != null)

        // The placeholder shown.
        assertEquals(null, emptyFieldVerdict(false, null))
        assertEquals(null, emptyFieldVerdict(false, ""))
        assertEquals(null, emptyFieldVerdict(true, ""))
        assertTrue("a field flagged as showing its hint while it holds text must fail", emptyFieldVerdict(true, "Email") != null)
        assertTrue("a field holding text must fail", emptyFieldVerdict(false, "someone@example.com") != null)
    }

    /** The example's named nodes after the "Example" heading, one line each, for the log. */
    private fun describe(): List<String> {
        val nodes = all()
        val start = nodes.indexOfFirst { it.name() == "Example" }
        return nodes.drop(start + 1).filter { it.name().isNotEmpty() || it.viewIdResourceName != null || !it.hintText.isNullOrEmpty() }
            .map {
                "${it.type().substringAfterLast('.')} id=${it.viewIdResourceName} desc=\"${it.name()}\" " +
                    "hint=\"${it.hintText}\" text=\"${it.text}\" checkable=${it.isCheckable} checked=${it.isChecked} " +
                    "selected=${it.isSelected} focusable=${it.isFocusable} clickable=${it.isClickable}"
            }
    }

    /** A field's name for a screen reader: its content description or, as Flutter gives a field's label, its hint text. */
    private fun fieldName(n: AccessibilityNodeInfo) = n.name().ifEmpty { n.hintText?.toString().orEmpty() }

    @Test
    fun everyExampleHasItsNodes() {
        for (slug in TITLES.keys) {
            open(slug)
            Log.i(TAG, "android tree $slug:\n" + describe().joinToString("\n"))
        }
        open("good-material")
        assertEquals(VIEW, namedNow(BODY).type())
        nodeNow("v01-good-material-email").let {
            assertEquals(EDIT_TEXT, it.type())
            assertTrue("the field's name starts with Email: ${fieldName(it)}", fieldName(it).startsWith("Email"))
        }
        nodeNow("v01-good-material-updates").let {
            assertEquals(CHECKBOX, it.type()); assertEquals("Send me updates", it.name()); assertTrue(!it.isChecked)
        }
        nodeNow("v01-good-material-send").let { assertEquals(BUTTON, it.type()); assertEquals("Send", it.name()) }

        for (slug in listOf("good-cupertino", "bad-cupertino-placeholder")) {
            open(slug)
            val field = nodeNow("v01-$slug-email")
            assertEquals(slug, EDIT_TEXT, field.type())
            assertTrue("$slug: the field's name starts with Email: ${fieldName(field)}", fieldName(field).startsWith("Email"))
            // The label above the field is not a node of its own.
            assertEquals(slug, 1, all().count { fieldName(it).startsWith("Email") })
        }
        open("good-cupertino")
        nodeNow("v01-good-cupertino-send").let { assertEquals(BUTTON, it.type()); assertEquals("Send", it.name()) }

        for (slug in listOf("good-caption", "bad-caption")) {
            open(slug)
            assertEquals(slug, 1, all().count { it.name() == CAPTION })
        }

        open("good-selection")
        for ((v, on) in VIEWS.zip(listOf(false, true, false))) {
            val n = nodeNow("v01-good-selection-${v.lowercase()}")
            assertEquals(v, RADIO, n.type()); assertEquals(v, n.name()); assertEquals(v, on, n.isChecked)
        }
        val checked = states(choiceIds("good-selection")) { it.isChecked }
        assertTrue("tap Day", device.click(bounds("v01-good-selection-day").centerX(), bounds("v01-good-selection-day").centerY()))
        transition("good-selection the tap on Day", checked, only("good-selection", "Day")) { it.isChecked }

        open("bad-colour-only")
        for ((v, on) in VIEWS.zip(listOf(false, true, false))) {
            val n = nodeNow("v01-bad-colour-only-${v.lowercase()}")
            assertEquals(v, BUTTON, n.type()); assertEquals(v, n.name()); assertEquals(v, on, n.isSelected)
        }
        val selected = states(choiceIds("bad-colour-only")) { it.isSelected }
        assertTrue("tap Day", device.click(bounds("v01-bad-colour-only-day").centerX(), bounds("v01-bad-colour-only-day").centerY()))
        transition("bad-colour-only the tap on Day", selected, only("bad-colour-only", "Day")) { it.isSelected }

        open("bad-faint-edge")
        nodeNow("v01-bad-faint-edge-email").let {
            assertEquals(EDIT_TEXT, it.type())
            assertTrue("the field's name starts with Email: ${fieldName(it)}", fieldName(it).startsWith("Email"))
        }
    }

    /** good-material's texts at rest, as boxes that move with their controls. */
    private inner class MaterialForm(s: V01Shot, page: Int) {
        val body = ownText(BODY)
        val label: Box
        val hint: Box
        val updates: Box
        val square: Rect
        val send: Box
        private val tile = bounds("v01-good-material-updates")

        /** The checkbox's square where it is now, moved with the tile's node, which must keep its size. */
        fun squareNow(): Rect {
            val t = bounds("v01-good-material-updates")
            assertEquals("the checkbox's tile kept its size", Pair(tile.width(), tile.height()), Pair(t.width(), t.height()))
            return Rect(square).apply { offset(t.left - tile.left, t.top - tile.top) }
        }

        /** The checkbox's inside: the square [sq] less 3 dp on every side, its outline and rounded corners. */
        fun interior(sq: Rect) = sq.shrunk(dp(3), dp(3))

        init {
            val (l, h) = materialField(s, "v01-good-material-email", page, "good-material email", hint = true)
            label = boxOf("v01-good-material-email", l)
            hint = boxOf("v01-good-material-email", h!!)
            val ps = pieces(s, tile.shrunk(dp(1), dp(1)), commonest(s, tile), dp(8))
            Log.i(TAG, "android good-material updates pieces: $ps")
            assertEquals("the tile draws its title and its checkbox: $ps", 2, ps.size)
            updates = boxOf("v01-good-material-updates", ps[0].grown(2))
            square = ps[1]
            assertTrue("the checkbox is about 18 dp square: $square",
                square.width() in dp(14)..dp(24) && square.height() in dp(14)..dp(24))
            val b = bounds("v01-good-material-send")
            send = boxOf("v01-good-material-send",
                pieceOf(s, "v01-good-material-send", b.shrunk(dp(20), dp(8)), "good-material send").grown(2))
        }
    }

    /** good-material as it opens, in the tree: no control focused, the checkbox not checked. */
    private fun materialAtRest() {
        atRest("good-material")
        waitFor("good-material: the checkbox not checked as the example opens") {
            !nodeNow("v01-good-material-updates").isChecked
        }
    }

    /**
     * [slug]'s choice as it opens, in the tree: Week chosen, Day and Month
     * not, by [on] (checked for radio buttons, selected for tiles).
     */
    private fun weekChosenAtRest(slug: String, on: (AccessibilityNodeInfo) -> Boolean) =
        inState("$slug: Week chosen, Day and Month not, as the example opens", only(slug, "Week"), on)

    @Test
    fun goodMaterialEveryTextAndEdgeAtRestAndWithKeyboardFocus() = inModes { dark ->
        val m = mode(dark)
        open("good-material", keys = true)
        materialAtRest()
        val field = bounds("v01-good-material-email")
        val s = settled(screenRegion(), "good-material-$m-rest")
        val page = page(s, field, dark)
        Log.i(TAG, "android good-material $m: page ${hex(page)}, density $density")
        val form = MaterialForm(s, page)
        // The hint is shown: the field is empty in the tree.
        showsPlaceholder("v01-good-material-email", "good-material $m rest hint")
        assertText(s, "good-material $m rest body", form.body.now())
        assertText(s, "good-material $m rest label", form.label.now())
        assertText(s, "good-material $m rest hint", form.hint.now())
        assertText(s, "good-material $m rest updates", form.updates.now())
        assertText(s, "good-material $m rest send", form.send.now())
        assertEdge("good-material $m field edge",
            measuredEdge(s, "good-material $m field edge", page, field.left - dp(4), field.centerY(), 1, 0, dp(10)))
        val sq = form.square
        val box = measuredEdge(s, "good-material $m checkbox edge", page, sq.right + dp(2), sq.centerY(), -1, 0, dp(8))
        // Unchecked in the pixels as well as the tree (materialAtRest): the box is hollow.
        checkboxVerdict(s, form.interior(sq), page, box.edge, checked = false)
            ?.let { throw AssertionError("good-material $m checkbox at rest: $it") }
        assertEdge("good-material $m checkbox edge", box)
        val send = bounds("v01-good-material-send")
        assertEdge("good-material $m button outline",
            measuredEdge(s, "good-material $m button outline", page, send.left - dp(2), send.centerY(), 1, 0, dp(10)))

        // With keyboard focus on each control in turn, from the keyboard;
        // the witness is the node's focused flag, read before the screenshot.
        tabTo("good-material", "back")
        for ((c, boxes) in listOf(
            "email" to listOf("label" to form.label, "hint" to form.hint),
            "updates" to listOf("updates" to form.updates),
            "send" to listOf("send" to form.send),
        )) {
            tabTo("good-material", c, 1)
            if (c == "email") showsPlaceholder("v01-good-material-email", "good-material $m focused hint")
            val f = settled(bounds("v01-good-material-$c").grown(dp(8)), "good-material-$m-focused-$c")
            for ((what, box) in boxes) assertText(f, "good-material $m focused $c $what", box.now())
        }
    }

    @Test
    fun goodMaterialEachTextWhilePressedAndTheCheckboxChecked() = inModes { dark ->
        val m = mode(dark)
        open("good-material")
        materialAtRest()
        val field = bounds("v01-good-material-email")
        val s = settled(screenRegion(), "good-material-$m-rest-2")
        val page = page(s, field, dark)
        val form = MaterialForm(s, page)

        // Send: the witness that the press is held is what it draws outside
        // the text at both captures, gone after the lift (pressed). Its tap
        // does nothing, so once the finger is lifted the button must also be
        // back to its pixels at rest.
        val sendBox = form.send.now()
        val send = pressed("v01-good-material-send", "good-material-$m-pressed-send",
            "good-material $m pressed send", sendBox, dp(10) * dp(10))
        assertText(send.shot, "good-material $m pressed send", sendBox)
        undone(send, "good-material $m send")

        // The checkbox tile: the witness is what it draws outside the title
        // at both captures while held and not after the lift (the box
        // checked by the tap is not counted), and the box checked once the
        // finger is lifted.
        val updatesId = "v01-good-material-updates"
        val updatesBox = form.updates.now()
        // Unchecked before the press, in the tree and in the pixels (hollow).
        val unchecked = states(listOf(updatesId)) { it.isChecked }
        stateVerdict(unchecked, mapOf(updatesId to false))?.let { throw AssertionError("before the press: $it") }
        val rest = form.square
        val restEdge = edge(s, rest.right + dp(2), rest.centerY(), -1, 0, dp(8))
        checkboxVerdict(s, form.interior(rest), page, restEdge.edge, checked = false)
            ?.let { throw AssertionError("good-material $m checkbox before the press: $it") }
        val updates = pressed(updatesId, "good-material-$m-pressed-updates",
            "good-material $m pressed updates", updatesBox, dp(10) * dp(10))
        assertText(updates.shot, "good-material $m pressed updates", updatesBox)
        // Each press is a tap once lifted: an odd number of them checks the
        // box. Should a try have been made again (pressed), an even number
        // leaves it unchecked, and a click checks it for what follows.
        val odd = presses % 2 == 1
        waitFor("the checkbox ${if (odd) "checked" else "unchecked"} after $presses presses") {
            nodeNow(updatesId).isChecked == odd
        }
        if (!odd) {
            assertTrue("click the checkbox", nodeNow(updatesId).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        }
        // The transition, in the tree, before the capture: unchecked before
        // the press, checked now (a tap that missed or did nothing fails).
        transition("good-material $m the checkbox checked", unchecked, mapOf(updatesId to true)) { it.isChecked }

        // Checked (the tree, above), once the ripple has gone: the fill 3:1
        // against the page and the mark 3:1 against the fill. The fill is
        // witnessed in the pixels first, apart from the measures: the box's
        // inside is one colour, not the page's, and the edge walk's colour
        // (checkboxVerdict), so an unchecked box's outline and hollow middle
        // cannot pass for the fill and the mark.
        val tile = bounds(updatesId)
        Thread.sleep(1_000)
        val c = settled(tile.grown(dp(4)), "good-material-$m-checked")
        val sq = form.squareNow()
        val fill = measuredEdge(c, "good-material $m checked fill", page, sq.right + dp(2), sq.centerY(), -1, 0, dp(8))
        checkboxVerdict(c, form.interior(sq), page, fill.edge, checked = true)
            ?.let { throw AssertionError("good-material $m checked: $it") }
        assertEdge("good-material $m checked fill", fill)
        val inner = Rect(sq.centerX() - dp(5), sq.centerY() - dp(5), sq.centerX() + dp(5), sq.centerY() + dp(5))
        val mark = marks(c, inner, fill.edge)
        Log.i(TAG, "android good-material $m checked mark: $mark pixels 3:1 or more against ${hex(fill.edge)}")
        assertTrue("1.4.11, a check mark 3:1 or more against the fill: $mark pixels", mark > area3(30))
        assertText(c, "good-material $m checked updates", form.updates.now())

        // The field, last: it draws nothing for a press, so both captures
        // while held are the same as at rest; lifting the finger is a tap,
        // which focuses it: its focused edge after the lift, not in the
        // captures (pressed), and the tree's focused flag.
        val labelBox = form.label.now()
        val email = pressed("v01-good-material-email", "good-material-$m-pressed-email",
            "good-material $m pressed label", labelBox, null)
        assertText(email.shot, "good-material $m pressed label", labelBox)
        waitFor("the field focused by the tap") { nodeNow("v01-good-material-email").isFocused }
    }

    /** The label above a Cupertino field and the placeholder inside it, at rest. */
    private fun cupertinoField(s: V01Shot, id: String, what: String): Pair<Box, Box> {
        val f = bounds(id)
        val above = Rect(f.left, f.top - dp(30), f.right, f.top - dp(1))
        val label = pieces(s, above, commonest(s, above), dp(8))
        Log.i(TAG, "android $what label pieces in $above: $label")
        assertTrue("$what: a label above the field: $label", label.isNotEmpty())
        val placeholder = pieceOf(s, id, f.shrunk(dp(3), dp(3)), "$what placeholder")
        return boxOf(id, label.first().grown(2)) to boxOf(id, placeholder.grown(2))
    }

    /** A Cupertino field's edge, 1.4.11's 3:1 against the page and against the field's fill. */
    private fun cupertinoEdge(s: V01Shot, what: String, page: Int, field: Rect) {
        val e = measuredEdge(s, what, page, field.left - dp(2), field.centerY(), 1, 0, dp(6))
        assertEdge(what, e)
        assertTrue("1.4.11, 3:1 or more against the field's fill: $what: $e", e.inside >= 3)
    }

    @Test
    fun goodCupertinoEveryTextAndTheFieldsEdgeAtRestAndWithKeyboardFocus() = inModes { dark ->
        val m = mode(dark)
        open("good-cupertino", keys = true)
        atRest("good-cupertino")
        val id = "v01-good-cupertino-email"
        val field = bounds(id)
        val s = settled(screenRegion(), "good-cupertino-$m-rest")
        val page = page(s, field, dark)
        val (label, placeholder) = cupertinoField(s, id, "good-cupertino $m")
        val b = bounds("v01-good-cupertino-send")
        val send = boxOf("v01-good-cupertino-send",
            pieceOf(s, "v01-good-cupertino-send", b.shrunk(dp(8), dp(4)), "good-cupertino send").grown(2))
        // The placeholder is shown: the field is empty in the tree.
        showsPlaceholder(id, "good-cupertino $m rest placeholder")
        assertText(s, "good-cupertino $m rest label", label.now())
        assertText(s, "good-cupertino $m rest placeholder", placeholder.now())
        assertText(s, "good-cupertino $m rest send", send.now())
        cupertinoEdge(s, "good-cupertino $m field edge", page, field)

        // Keyboard focus: the witness is the node's focused flag.
        tabTo("good-cupertino", "back")
        tabTo("good-cupertino", "email", 1)
        showsPlaceholder(id, "good-cupertino $m focused placeholder")
        val f = settled(field.grown(dp(8)), "good-cupertino-$m-focused-email")
        assertText(f, "good-cupertino $m focused label", label.now())
        assertText(f, "good-cupertino $m focused placeholder", placeholder.now())
        tabTo("good-cupertino", "send", 1)
        val g = settled(bounds("v01-good-cupertino-send").grown(dp(8)), "good-cupertino-$m-focused-send")
        assertText(g, "good-cupertino $m focused send", send.now())
    }

    @Test
    fun goodCupertinoTheButtonsTextWhilePressed() = inModes { dark ->
        val m = mode(dark)
        open("good-cupertino")
        atRest("good-cupertino")
        val s = settled(screenRegion(), "good-cupertino-$m-rest-2")
        page(s, bounds("v01-good-cupertino-email"), dark)
        val b = bounds("v01-good-cupertino-send")
        val send = boxOf("v01-good-cupertino-send",
            pieceOf(s, "v01-good-cupertino-send", b.shrunk(dp(8), dp(4)), "good-cupertino send").grown(2))
        // The witness: pressedOpacity fades the whole button while it is
        // held, its fill outside the text as well, at both captures, and the
        // lift undoes it (pressed). Its tap does nothing, so once the finger
        // is lifted it must be back to its pixels at rest.
        val box = send.now()
        val held = pressed("v01-good-cupertino-send", "good-cupertino-$m-pressed-send",
            "good-cupertino $m pressed send", box, dp(10) * dp(10))
        assertText(held.shot, "good-cupertino $m pressed send", box)
        undone(held, "good-cupertino $m send")
    }

    @Test
    fun goodCaptionIs45To1OverTheWholePicture() = inModes { dark ->
        val m = mode(dark)
        open("good-caption")
        val box = boundsNamed(CAPTION)
        val s = settled(screenRegion(), "good-caption-$m")
        page(s, box, dark)
        assertText(s, "good-caption $m caption", box)
    }

    /** The radio rings and titles of good-selection at rest. */
    private fun radios(s: V01Shot): Map<String, Pair<Rect, Box>> = VIEWS.associate { v ->
        val id = "v01-good-selection-${v.lowercase()}"
        val tile = bounds(id)
        val ps = pieces(s, tile.shrunk(dp(1), dp(1)), commonest(s, tile), dp(8))
        Log.i(TAG, "android good-selection $v pieces: $ps")
        assertEquals("$v: the tile draws its radio button and its title: $ps", 2, ps.size)
        val ring = ps[0]
        assertTrue("$v: the ring is about 20 dp across: $ring", ring.width() in dp(16)..dp(24) && ring.height() in dp(16)..dp(24))
        v to (ring to boxOf(id, ps[1].grown(2)))
    }

    /** Each ring's edge and each title at [s], and the pixels 3:1 against the page in each ring's middle. */
    private fun dots(s: V01Shot, page: Int, rings: Map<String, Pair<Rect, Box>>, what: String): Map<String, Int> =
        rings.mapValues { (v, p) ->
            val (ring, title) = p
            assertEdge("$what $v ring",
                measuredEdge(s, "$what $v ring", page, ring.left - dp(2), ring.centerY(), 1, 0, ring.width() / 2 + dp(2)))
            assertText(s, "$what $v title", title.now())
            marks(s, Rect(ring.centerX() - dp(4), ring.centerY() - dp(4), ring.centerX() + dp(4), ring.centerY() + dp(4)), page)
        }

    /**
     * 1.4.11: a dot 3:1 or more against the page in [chosen]'s ring only
     * (dotVerdict), the pixel witness of the choice apart from the tree.
     */
    private fun assertDot(dots: Map<String, Int>, chosen: String) =
        dotVerdict(dots, chosen, area3(100))?.let { throw AssertionError("1.4.11, a dot in $chosen's ring only: $it") }

    @Test
    fun goodSelectionTitlesRingsAndTheDotAtRestAfterATapAndWithKeyboardFocus() = inModes { dark ->
        val m = mode(dark)
        open("good-selection", keys = true)
        atRest("good-selection")
        weekChosenAtRest("good-selection") { it.isChecked }
        val s = settled(screenRegion(), "good-selection-$m-rest")
        val page = page(s, bounds("v01-good-selection-day"), dark)
        val rings = radios(s)
        val before = dots(s, page, rings, "good-selection $m rest")
        Log.i(TAG, "android good-selection $m dots before: $before")
        assertDot(before, "Week")

        // The tap's transition, in the tree, before the capture: Week chosen
        // just before it, Day after (a tap that missed or did nothing
        // fails); then in the pixels, the dot moved (assertDot on both).
        val chosenBefore = states(choiceIds("good-selection")) { it.isChecked }
        val day = bounds("v01-good-selection-day")
        assertTrue("tap Day", device.click(day.centerX(), day.centerY()))
        transition("good-selection $m the tap on Day", chosenBefore, only("good-selection", "Day")) { it.isChecked }
        Thread.sleep(1_000)
        val t = settled(screenRegion(), "good-selection-$m-after-tap")
        val after = dots(t, page, rings, "good-selection $m after the tap")
        Log.i(TAG, "android good-selection $m dots after the tap on Day: $after")
        assertDot(after, "Day")

        // Keyboard focus: Tab goes into the group at the chosen radio button
        // (Day, now), and each arrow moves the choice and the focus on. The
        // witnesses are the focused flag and the checked state, each arrow's
        // move asserted as a transition in the tree.
        tabTo("good-selection", "day")
        for ((v, next) in listOf("Day" to null, "Week" to "DOWN", "Month" to "DOWN")) {
            val c = v.lowercase()
            if (next != null) {
                val was = states(choiceIds("good-selection")) { it.isChecked }
                keyTo("good-selection", next, c)
                transition("good-selection $m $next to $v", was, only("good-selection", v)) { it.isChecked }
            } else {
                inState("good-selection $m $v checked", only("good-selection", v)) { it.isChecked }
            }
            val f = settled(bounds("v01-good-selection-$c").grown(dp(8)), "good-selection-$m-focused-$c")
            assertText(f, "good-selection $m focused $v title", rings.getValue(v).second.now())
        }
    }

    @Test
    fun goodSelectionEachTitleWhilePressed() = inModes { dark ->
        val m = mode(dark)
        open("good-selection")
        atRest("good-selection")
        weekChosenAtRest("good-selection") { it.isChecked }
        val s = settled(screenRegion(), "good-selection-$m-rest-2")
        page(s, bounds("v01-good-selection-day"), dark)
        val rings = radios(s)
        // Day and Month first, then Week. The witness while held is what the
        // tile draws outside the title at both captures and not after the
        // lift (the dot the tap moves is not counted); each press chooses
        // its radio button once the finger is lifted, the witness that the
        // tap took.
        for (v in listOf("Day", "Month", "Week")) {
            val c = v.lowercase()
            val box = rings.getValue(v).second.now()
            val was = states(choiceIds("good-selection")) { it.isChecked }
            val held = pressed("v01-good-selection-$c", "good-selection-$m-pressed-$c",
                "good-selection $m pressed $v title", box, dp(10) * dp(10))
            assertText(held.shot, "good-selection $m pressed $v title", box)
            transition("good-selection $m $v chosen by its press", was, only("good-selection", v)) { it.isChecked }
        }
    }

    @Test
    fun badCupertinoPlaceholderIsUnder45To1() = inModes { dark ->
        val m = mode(dark)
        val id = "v01-bad-cupertino-placeholder-email"
        open("bad-cupertino-placeholder")
        atRest("bad-cupertino-placeholder")
        val field = bounds(id)
        val s = settled(screenRegion(), "bad-cupertino-placeholder-$m")
        val page = page(s, field, dark)
        val (label, placeholder) = cupertinoField(s, id, "bad-cupertino-placeholder $m")
        showsPlaceholder(id, "bad-cupertino-placeholder $m placeholder")
        val p = measured(s, "bad-cupertino-placeholder $m placeholder", placeholder.now())
        // 1.4.3 fails: written to fail if Flutter's default placeholder
        // colour reaches 4.5:1 (FL-510).
        assertTrue("1.4.3, the default placeholder under 4.5:1 (FL-510): $p", p.lowest < 4.5)
        assertTrue("the placeholder is drawn and found: $p", p.lowest > 1.2)
        assertText(s, "bad-cupertino-placeholder $m label", label.now())
        assertEdge("bad-cupertino-placeholder $m field edge",
            measuredEdge(s, "bad-cupertino-placeholder $m field edge", page, field.left - dp(2), field.centerY(), 1, 0, dp(6)))
    }

    @Test
    fun badCaptionIsUnder45To1OverThePalePartOfThePicture() = inModes { dark ->
        val m = mode(dark)
        open("bad-caption")
        val box = boundsNamed(CAPTION)
        val s = settled(screenRegion(), "bad-caption-$m")
        val page = page(s, box, dark)
        val whole = measured(s, "bad-caption $m caption", box)
        // 1.4.3 fails: written to fail if the caption reaches 4.5:1 where it
        // is drawn (FL-512).
        assertTrue("1.4.3, the caption under 4.5:1 over the picture (FL-512): $whole", whole.lowest < 4.5)
        assertTrue("the caption is drawn and found: $whole", whole.lowest > 1)
        // The caption's colour would be 4.5:1 or more over the dark end of
        // the picture, at the right of the same bar: what fails is where it
        // is drawn. The bar's right end is where the page starts again along
        // the caption's middle row.
        val y = box.centerY()
        var x = box.right
        while (x < s.width - 1 && diff(s.at(x, y), page) > 2) x++
        assertTrue("the picture runs on past the caption: ends at $x, the caption at ${box.right}", x > box.right + dp(4))
        val dark2 = s.at(x - dp(2), y)
        assertTrue("the bar's end is not the page: ${hex(dark2)}", diff(dark2, page) > 2)
        val q = ratio(whole.colour, dark2)
        Log.i(TAG, "android bad-caption $m: the caption's colour ${hex(whole.colour)} against the picture's dark end ${hex(dark2)}: ${f2(q)}:1")
        assertTrue("1.4.3's 4.5:1, the positive control: the caption's colour against the picture's dark end: ${f2(q)}", q >= 4.5)
    }

    @Test
    fun badColourOnlyTheChosenTitleDiffersByColourAloneUnder3To1() = inModes { dark ->
        val m = mode(dark)
        open("bad-colour-only")
        atRest("bad-colour-only")
        weekChosenAtRest("bad-colour-only") { it.isSelected }
        val s0 = settled(screenRegion(), "bad-colour-only-$m-before")
        val pagec = page(s0, bounds("v01-bad-colour-only-day"), dark)
        val boxes = VIEWS.associateWith { v ->
            val id = "v01-bad-colour-only-${v.lowercase()}"
            val tile = bounds(id)
            boxOf(id, pieceOf(s0, id, tile.shrunk(dp(1), dp(1)), "bad-colour-only $v").grown(2))
        }

        fun titles(s: V01Shot, what: String): Map<String, V01Text> = VIEWS.associateWith { v ->
            val box = boxes.getValue(v).now()
            val t = assertText(s, "bad-colour-only $m $what $v", box)
            // Nothing but the title is drawn on the tile: every pixel of the
            // tile outside the title's box is the page's colour.
            val tile = bounds("v01-bad-colour-only-${v.lowercase()}")
            val page = s.at(tile.left + 1, tile.top + 1)
            assertTrue("$v: the tile's corner is the page (${hex(pagec)}), not ${hex(page)}", diff(page, pagec) <= 2)
            onShot(s, tile, "$v's tile")
            var other = 0
            for (y in tile.top until tile.bottom) for (x in tile.left until tile.right) {
                if (!box.contains(x, y) && diff(s.at(x, y), page) > 2) other++
            }
            assertEquals("1.4.1: nothing but the colour marks the choice: $v has $other pixels besides the title", 0, other)
            t
        }

        val before = titles(s0, "before")
        val chosen = before.getValue("Week").colour
        for (v in listOf("Day", "Month")) {
            val q = ratio(chosen, before.getValue(v).colour)
            Log.i(TAG, "android bad-colour-only $m: Week ${hex(chosen)} against $v ${hex(before.getValue(v).colour)} ${f2(q)}:1")
            assertTrue("the chosen title's colour is drawn and found: $v is not Week's colour", diff(before.getValue(v).colour, chosen) > 2)
            // 1.4.1 fails: written to fail if the chosen title comes to
            // stand out from the others at 3:1 (FL-513).
            assertTrue("1.4.1, Week's colour under 3:1 against $v's (FL-513): ${f2(q)}", q < 3)
        }
        // The tap's transition, in the tree, before the capture: Week
        // selected just before it, Day after (a tap that missed or did
        // nothing fails); then in the pixels, the colour moved.
        val was = states(choiceIds("bad-colour-only")) { it.isSelected }
        val day = bounds("v01-bad-colour-only-day")
        assertTrue("tap Day", device.click(day.centerX(), day.centerY()))
        transition("bad-colour-only $m the tap on Day", was, only("bad-colour-only", "Day")) { it.isSelected }
        Thread.sleep(1_000)
        val after = titles(settled(screenRegion(), "bad-colour-only-$m-after-tap"), "after the tap")
        Log.i(TAG, "android bad-colour-only $m after the tap on Day: Day ${hex(after.getValue("Day").colour)}, Week ${hex(after.getValue("Week").colour)}")
        colourMovedVerdict(before.mapValues { it.value.colour }, after.mapValues { it.value.colour }, "Week", "Day")
            ?.let { throw AssertionError("bad-colour-only $m, the positive control: $it") }
    }

    @Test
    fun badFaintEdgeIsUnder3To1AtRestAndThe3To1EdgeWithFocus() = inModes { dark ->
        val m = mode(dark)
        val id = "v01-bad-faint-edge-email"
        open("bad-faint-edge", keys = true)
        atRest("bad-faint-edge")
        val field = bounds(id)
        val s = settled(screenRegion(), "bad-faint-edge-$m-rest")
        val page = page(s, field, dark)
        val rest = measuredEdge(s, "bad-faint-edge $m rest edge", page, field.left - dp(4), field.centerY(), 1, 0, dp(10))
        // 1.4.11 fails: written to fail if the edge reaches 3:1.
        assertTrue("1.4.11, the field's edge under 3:1 against the page at rest: $rest", rest.outside < 3)
        assertTrue("the edge is drawn and found: $rest", rest.outside > 1.2)
        val (label, _) = materialField(s, id, page, "bad-faint-edge $m", hint = false)
        assertText(s, "bad-faint-edge $m label", label)
        // The positive control, through the same measure: with keyboard
        // focus (the node's focused flag) the edge is the scheme's primary.
        tabTo("bad-faint-edge", "back")
        tabTo("bad-faint-edge", "email", 1)
        val now = bounds(id)
        val f = settled(now.grown(dp(8)), "bad-faint-edge-$m-focused")
        assertEdge("bad-faint-edge $m focused edge",
            measuredEdge(f, "bad-faint-edge $m focused edge", page, now.left - dp(4), now.centerY(), 1, 0, dp(10)))
    }

    /**
     * L4. TalkBack focus moved to each text and control of each example, in
     * order; tool/talkback.py reads what TalkBack says. Skips unless TalkBack
     * is running. A colour is not spoken: the walk records what each part is
     * to TalkBack, the good examples and the bad alike. The device is in
     * light mode throughout, as the method in tool/techniques says: set,
     * asserted, and put back ([inNight]).
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val byName = { marker: String, name: String -> Stop(marker) { all().single { it.name() == name } } }
        val byId = { id: String -> Stop(id) { node(id) } }
        val choice = { slug: String ->
            slug to listOf(byName("v01-$slug-label", CALENDAR)) + VIEWS.map { byId("v01-$slug-${it.lowercase()}") }
        }
        val walk: List<Pair<String, List<Stop>>> = listOf(
            "good-material" to listOf(
                byName("v01-good-material-body", BODY),
                byId("v01-good-material-email"),
                byId("v01-good-material-updates"),
                byId("v01-good-material-send"),
            ),
            "good-cupertino" to listOf(byId("v01-good-cupertino-email"), byId("v01-good-cupertino-send")),
            "good-caption" to listOf(byName("v01-good-caption-caption", CAPTION)),
            choice("good-selection"),
            "bad-cupertino-placeholder" to listOf(byId("v01-bad-cupertino-placeholder-email")),
            "bad-caption" to listOf(byName("v01-bad-caption-caption", CAPTION)),
            choice("bad-colour-only"),
            "bad-faint-edge" to listOf(byId("v01-bad-faint-edge-email")),
        )
        inNight(listOf("no")) {
            talkBackWalk(walk, open = { slug -> open(slug) }, dwellMillis = { 5_000 })
        }
    }
}
