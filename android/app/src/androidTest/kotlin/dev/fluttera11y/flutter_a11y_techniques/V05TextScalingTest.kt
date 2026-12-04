// L3 (tree and pixels) and L4 (TalkBack walk) for V05 Text scaling on
// Android. Spec: docs/specs/V05-text-scaling.md, section 6.
//
// The text size is the device's own setting, `settings put system
// font_scale` from the test's shell, which the engine passes to the app as
// its text scaler. Every test reads the font scale and the three animation
// scales first, sets each to its baseline (1.0) and checks it, and puts each
// back afterwards, whatever happens, and checks it (withBaseline); the
// accessibility services are read before and checked unchanged after. CI's
// emulator starts with the three animation scales at 0, so the baseline is
// set here and not assumed.
//
// The witness that a font scale reached the screen is the screen's own
// description line, outside the example ("Good example for Text scaling.
// Material."), in a screenshot. At 1.0: the tallest run of its ink, 0.93 to
// 1.07 ems of its 16 point font, and within 5% of its ink when opened at
// 1.0. At another scale: the scale it is drawn at, its lines' ink widths
// added up, less its letter spacing (which the text scale does not scale),
// over the same at 1.0, within 3.5% of what the platform's own converter
// gives 16 sp at that scale (1.75 at 2.0, 16 to 28 on its curve; 1.625 at
// 1.8), and its tallest run within 10% of that in ems (witness). The
// negative controls are real captures at the neighbouring scales: 0.85,
// 1.15 and 2.0 fail 1.0; 1.8 and 1.5 fail 2.0; 2.0 fails 1.8
// (theWitnessFailsForAScaleThatWasNotSet).
//
// What a text is drawn at is read from screenshots (UiAutomation's, at the
// emulator's own density, each bitmap recycled once its pixels are
// copied): its node's rectangle; the page, the commonest colour in it; the
// ink, every pixel more than 40 from the page in some channel; the ink's
// rows joined into runs across gaps of at most 3 rows. A text drawn as N
// lines shows N runs, and the tallest run is a whole line's ink, ascender
// to descender. Each text's tallest run at 2.0 over the same at 1.0 is the
// size it grew by, compared with what the platform itself scales that font
// size to at 2.0 (platformScale: Android's own converter,
// TypedValue.applyDimension for sp in a context whose font scale is 2.0,
// not Flutter's): Android's curve is not linear (14 to 26, 17 to 29).
// The sampler refuses a pixel or a rectangle outside the screenshot.
package dev.fluttera11y.flutter_a11y_techniques

import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log
import android.util.TypedValue
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val TAG = "V05"

/** Each example's title, as the app shows it in the app bar. */
private val TITLES = mapOf(
    "good-material" to "Text that follows the text size",
    "good-cupertino" to "List tile whose lines wrap",
    "good-rich" to "Rich text in two sizes",
    "bad-clamped" to "Text scale clamped",
    "bad-one-line" to "Line limited to one line",
    "bad-fixed-height" to "Text in a box of fixed height",
    "bad-fitted" to "Text shrunk to fit",
    "bad-tile" to "List tile at its defaults",
)

private const val DETAIL = "Left with the neighbour at number 12."
private val NOTE = listOf(
    "title" to "Parcel delivered", "detail" to DETAIL, "button" to "Track parcel", "count" to "Tracked: 0",
)

/**
 * Each example's parts after its "Example" heading, in order: the part's
 * name in its test identifier, and its name as the node gives it.
 */
private val PARTS = mapOf(
    "good-material" to NOTE,
    "good-cupertino" to listOf("tile" to "Parcel delivered\n$DETAIL"),
    "good-rich" to listOf("arrival" to "Arrives Tuesday"),
    "bad-clamped" to NOTE,
    "bad-one-line" to NOTE,
    "bad-fixed-height" to NOTE,
    "bad-fitted" to listOf("arrival" to "Arrives Tuesday"),
    "bad-tile" to listOf("tile" to "Parcel delivered\n$DETAIL"),
)

private const val FONT_SCALE = "system font_scale"
private val ANIMATION_SCALES = listOf(
    "global transition_animation_scale", "global window_animation_scale", "global animator_duration_scale",
)
private val ACCESSIBILITY = listOf("secure enabled_accessibility_services", "secure accessibility_enabled")
private val BASELINE = linkedMapOf(FONT_SCALE to "1.0") + ANIMATION_SCALES.associateWith { "1.0" }

private fun diff(a: Int, b: Int) = maxOf(
    kotlin.math.abs(((a shr 16) and 255) - ((b shr 16) and 255)),
    kotlin.math.abs(((a shr 8) and 255) - ((b shr 8) and 255)),
    kotlin.math.abs((a and 255) - (b and 255)),
)

/** A screenshot's pixels. [at] and [check] refuse what lies outside it. */
internal class V05Shot(val width: Int, val height: Int, private val px: IntArray) {
    init {
        require(px.size == width * height) { "pixels ${px.size} for $width by $height" }
    }

    fun at(x: Int, y: Int): Int {
        if (x < 0 || y < 0 || x >= width || y >= height) {
            throw IndexOutOfBoundsException("pixel ($x, $y) is outside the $width by $height screenshot")
        }
        return px[y * width + x] and 0xFFFFFF
    }

    /**
     * [r], checked to hold at least one pixel and to lie wholly inside the
     * screenshot: an empty or inverted box, or one clipped by any edge, is
     * refused.
     */
    fun check(r: Rect): Rect {
        if (r.isEmpty || r.left < 0 || r.top < 0 || r.right > width || r.bottom > height) {
            throw IndexOutOfBoundsException("$r is not inside the $width by $height screenshot")
        }
        return r
    }
}

/**
 * The ink of a text's rectangle: each run's height, top to bottom, and its
 * ink width, leftmost to rightmost pixel; [width] is the widths added up, a
 * text's whole length of ink however it wraps.
 */
internal class V05Ink(val runs: List<Int>, val widths: List<Int> = runs.map { 0 }) {
    val tallest get() = runs.maxOrNull() ?: 0
    val width get() = widths.sum()
    override fun toString() = "runs $runs, widths $widths"
}

/** The ink in [box] of [s]; see the header. */
internal fun inkOf(s: V05Shot, box: Rect): V05Ink {
    val r = s.check(box)
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    val page = counts.maxByOrNull { it.value }!!.key
    // Each row with ink: its index, and its leftmost and rightmost ink pixel.
    val rows = (r.top until r.bottom).mapNotNull { y ->
        val inked = (r.left until r.right).filter { x -> diff(s.at(x, y), page) > 40 }
        if (inked.isEmpty()) null else Triple(y, inked.first(), inked.last())
    }
    val runs = mutableListOf<Int>()
    val widths = mutableListOf<Int>()
    var start = -1
    var last = -1
    var left = Int.MAX_VALUE
    var right = Int.MIN_VALUE
    for ((y, from, to) in rows) {
        if (last >= 0 && y - last > 4) {
            runs.add(last - start + 1)
            widths.add(right - left + 1)
            start = y
            left = Int.MAX_VALUE
            right = Int.MIN_VALUE
        }
        if (start < 0) start = y
        last = y
        left = minOf(left, from)
        right = maxOf(right, to)
    }
    if (last >= 0) {
        runs.add(last - start + 1)
        widths.add(right - left + 1)
    }
    return V05Ink(runs, widths)
}

@RunWith(AndroidJUnit4::class)
class V05TextScalingTest : TechniqueTest("V05") {
    private fun open(slug: String) {
        openExample(slug, By.desc(TITLES.getValue(slug)), settleMillis = 800)
    }

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    private fun get(key: String) = shell("settings get $key")

    /**
     * Waits up to [millis] for [ok]. A lookup that misses (node() and
     * revealed() throw an AssertionError) counts as not yet.
     */
    private fun waitFor(what: String, millis: Long = 8_000, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + millis
        var miss: String? = null
        while (System.currentTimeMillis() < end) {
            try {
                if (ok()) return
                miss = null
            } catch (e: AssertionError) {
                miss = e.message
            }
            Thread.sleep(200)
        }
        throw AssertionError("timed out waiting for $what" + (miss?.let { ": $it" } ?: ""))
    }

    /** Sets [key] to [value] and checks that it reads so. */
    private fun put(key: String, value: String) {
        shell("settings put $key $value")
        assertEquals("$key set", value, get(key))
    }

    /**
     * Runs [body] from a checked baseline: the font scale and the three
     * animation scales read and kept, each set to 1.0 and checked; the
     * accessibility services read. Afterwards, however [body] ends, each is
     * put back (deleted where it was not set) and checked, and the services
     * checked unchanged; a failure to put back is added to the test's own
     * failure, not lost.
     */
    private fun withBaseline(body: () -> Unit) {
        val original = BASELINE.keys.associateWith { get(it) }
        val services = ACCESSIBILITY.associateWith { get(it) }
        Log.i(TAG, "android settings before: $original $services")
        // The screen the test runs on, as the device reports it to this
        // process: the witness of a run's size and density (1080 by 2424 at
        // 2.625 at the emulator's own; 320 by 640 at 1.0 in CI's).
        val m = inst.targetContext.resources.displayMetrics
        Log.i(TAG, "android screen: ${m.widthPixels}x${m.heightPixels} px at density ${m.density}")
        var failure: Throwable? = null
        try {
            for ((key, value) in BASELINE) put(key, value)
            body()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            val back = try {
                for ((key, value) in original) {
                    if (value == "null") shell("settings delete $key") else shell("settings put $key $value")
                }
                for ((key, value) in original) assertEquals("$key put back", value, get(key))
                for ((key, value) in services) assertEquals("$key unchanged", value, get(key))
                null
            } catch (e: AssertionError) {
                e
            }
            Log.i(TAG, "android settings after: ${BASELINE.keys.associateWith { get(it) }}")
            if (back != null) {
                val f = failure
                if (f == null) throw back else f.addSuppressed(back)
            }
        }
    }

    /** Sets the font scale to [value], checked on the setting itself. */
    private fun fontScale(value: String) = put(FONT_SCALE, value)

    // --- Screenshots and the witness -----------------------------------------

    private fun shot(): V05Shot {
        val bitmap: Bitmap = automation.takeScreenshot()
        try {
            val px = IntArray(bitmap.width * bitmap.height)
            bitmap.getPixels(px, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
            return V05Shot(bitmap.width, bitmap.height, px)
        } finally {
            bitmap.recycle()
        }
    }

    private fun boundsOf(n: AccessibilityNodeInfo) = Rect().also { n.getBoundsInScreen(it) }

    /** The screen's description line, outside the example. */
    private fun description(): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitFor("the description line") {
            found = all().firstOrNull { Regex("^(Good|Bad) example for Text scaling\\.").containsMatchIn(it.name()) }
            found != null
        }
        return found!!
    }

    /** The description's ink now, once two readings 400 ms apart agree. */
    private fun descriptionInk(): V05Ink {
        var before: V05Ink? = null
        var now: V05Ink? = null
        waitFor("the description to settle") {
            before = now
            Thread.sleep(400)
            now = inkOf(shot(), boundsOf(description()))
            now!!.tallest > 0 && now!!.runs == before?.runs && now!!.widths == before?.widths
        }
        return now!!
    }

    private val density get() = inst.targetContext.resources.displayMetrics.density

    /**
     * The description's ink [now] in ems of its 16 point font at 1.0 on this
     * screen: a line's ink, ascender to descender, is about 1.2 ems at 1.0
     * and 2 at 2.0 (16 to 28 on this platform's curve).
     */
    private fun ems(now: V05Ink) = now.tallest / (16 * density)

    /**
     * The part of the description's ink width that is letter spacing:
     * Material's bodyLarge, its style, puts 0.5 dp between letters, and
     * the text scale does not scale it (Flutter scales a style's font size,
     * not its letter spacing; measured on the web, where a 304 pixel line
     * at 16 px is 588 at 32 px, 2 * (304 - 19.5) + 19.5).
     */
    private fun spacing() = (description().name().length - 1) * 0.5 * density

    /**
     * The scale the description is drawn at in [now] against [base]: its
     * ink width less letter spacing, over the same at 1.0. A line's ink is
     * hundreds of pixels wide, so a pixel at each end is under 1%; a space
     * lost where the line wraps, about 2%.
     */
    private fun drawnScale(now: V05Ink, base: V05Ink, spacing: Double) = (now.width - spacing) / (base.width - spacing)

    /**
     * Whether the description's ink [now] says [scale]. At 1.0: its tallest
     * run between 0.93 and 1.07 ems (1.0 measured, at 420 and at 160 dpi;
     * 1.15, the next size up, gives 1.15) and within 5% of [base], its ink
     * when opened at 1.0. Elsewhere: the scale it is drawn at (drawnScale)
     * within 3.5% of the platform's own scale for 16 sp at [scale], and its
     * tallest run within 10% of it in ems. The platform gives 16 sp 1.75 at
     * 2.0 and 1.625 at 1.8, 7.7% apart, so the two bands do not meet (1.689
     * and 1.682 at their nearest).
     */
    private fun witnessSays(now: V05Ink, base: V05Ink, scale: Double, spacing: Double = spacing()): Boolean {
        if (scale == 1.0) return ems(now) in 0.93..1.07 && kotlin.math.abs(now.tallest - base.tallest) <= 0.05 * base.tallest
        val want = platformScale(16f, scale.toFloat())
        return ems(now) in 0.9 * want..1.1 * want && kotlin.math.abs(drawnScale(now, base, spacing) - want) <= 0.035 * want
    }

    /** The witness that [scale] reached the screen; see the header. */
    private fun witness(base: V05Ink, scale: Double) {
        var now: V05Ink? = null
        val spacing = spacing()
        waitFor("the description drawn at font scale $scale ($now against $base at 1.0)") {
            now = descriptionInk()
            witnessSays(now!!, base, scale, spacing)
        }
        Log.i(
            TAG,
            "android witness: description $now at $scale, $base at 1.0; drawn at " +
                "${drawnScale(now!!, base, spacing)}, the platform's ${platformScale(16f, scale.toFloat())}",
        )
    }

    /** What the platform itself scales [sp] to at font scale [scale], over [sp]. */
    private fun platformScale(sp: Float, scale: Float): Double {
        val conf = Configuration(inst.targetContext.resources.configuration).apply { fontScale = scale }
        val metrics = inst.targetContext.createConfigurationContext(conf).resources.displayMetrics
        return TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, sp, metrics) / metrics.density / sp.toDouble()
    }

    /** The ink of the node [id] now, once two readings 400 ms apart agree. */
    private fun ink(id: String): V05Ink {
        var before: List<Int>? = null
        var now: V05Ink? = null
        waitFor("$id to settle, whole on the screen") {
            before = now?.runs
            Thread.sleep(400)
            val s = shot()
            val r = boundsOf(node(id))
            if (r.top < 0 || r.bottom > s.height || r.isEmpty) {
                // Partly below the view: scrolled into it, and read again.
                // A rectangle outside the screenshot is never sampled.
                all().firstOrNull { it.isScrollable }?.performAction(
                    if (r.bottom > s.height) AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
                    else AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD,
                )
                now = null
                false
            } else {
                now = inkOf(s, r)
                now!!.runs == before && now!!.runs.isNotEmpty()
            }
        }
        return now!!
    }

    /** Opens [slug] at the baseline, 1.0, and returns the description's ink there. */
    private fun openAtBaseline(slug: String): V05Ink {
        assertEquals("font scale", "1.0", get(FONT_SCALE))
        open(slug)
        return descriptionInk()
    }

    // --- The measure and the witness on their own ------------------------------

    @Test
    fun theSamplerRefusesWhatLiesOutsideTheScreenshot() {
        val s = V05Shot(4, 3, IntArray(12) { 0xFFFFFF })
        assertEquals(0xFFFFFF, s.at(3, 2))
        for ((x, y) in listOf(4 to 0, -1 to 0, 0 to 3, 0 to -1, 4 to 2)) {
            assertThrows("($x, $y)", IndexOutOfBoundsException::class.java) { s.at(x, y) }
        }
        // Positive controls: the whole screenshot, a box inside it, one pixel.
        for (r in listOf(Rect(0, 0, 4, 3), Rect(1, 1, 3, 2), Rect(3, 2, 4, 3))) {
            assertEquals("$r", emptyList<Int>(), inkOf(s, r).runs)
        }
        for (r in listOf(
            // Clipped by each edge: right, left, bottom, top.
            Rect(0, 0, 5, 3), Rect(-1, 0, 2, 2), Rect(0, 0, 4, 4), Rect(0, -1, 2, 2),
            // Wholly beyond each edge.
            Rect(5, 0, 7, 2), Rect(-3, 0, -1, 2), Rect(0, 4, 2, 6), Rect(0, -3, 2, -1),
            // Empty: no width, no height, inverted.
            Rect(1, 1, 1, 2), Rect(1, 1, 2, 1), Rect(2, 2, 1, 1),
        )) {
            assertThrows("$r", IndexOutOfBoundsException::class.java) { inkOf(s, r) }
        }
        // Two lines of ink, rows 1 to 3 and 9 to 12, in a white 6 by 14 box.
        val px = IntArray(84) { 0xFFFFFF }
        for (y in listOf(1, 2, 3, 9, 10, 11, 12)) px[y * 6 + 2] = 0
        assertEquals(listOf(3, 4), inkOf(V05Shot(6, 14, px), Rect(0, 0, 6, 14)).runs)
    }

    /**
     * Each control is a real capture at a neighbouring scale, so that only
     * the rendered check can fail it: were the check deleted, the control
     * would pass and this test fail. 0.85 and 1.15 are the sizes next to
     * 1.0; 1.8 the size below 2.0, and 1.5 below that.
     */
    @Test
    fun theWitnessFailsForAScaleThatWasNotSet() = withBaseline {
        val base = openAtBaseline("good-material")
        val spacing = spacing()
        val at1 = descriptionInk()
        assertTrue("at 1.0 the witness says 1.0 ($at1, $base)", witnessSays(at1, base, 1.0, spacing))
        assertFalse("at 1.0 the witness does not say 2.0 ($at1, $base)", witnessSays(at1, base, 2.0, spacing))
        val seen = mutableMapOf("1.0" to at1)
        for (scale in listOf("0.85", "1.15", "1.5", "1.8", "2.0")) {
            fontScale(scale)
            witness(base, scale.toDouble())
            seen[scale] = descriptionInk()
        }
        fun says(at: String, scale: Double) = witnessSays(seen.getValue(at), base, scale, spacing)
        fun what(at: String) =
            "$at: ${seen.getValue(at)}, ems ${ems(seen.getValue(at))}, drawn at ${drawnScale(seen.getValue(at), base, spacing)}"
        assertFalse("0.85 is not 1.0: ${what("0.85")}", says("0.85", 1.0))
        assertFalse("1.15 is not 1.0: ${what("1.15")}", says("1.15", 1.0))
        assertFalse("2.0 is not 1.0: ${what("2.0")}", says("2.0", 1.0))
        assertFalse("1.8 is not 2.0: ${what("1.8")}", says("1.8", 2.0))
        assertFalse("1.5 is not 2.0: ${what("1.5")}", says("1.5", 2.0))
        assertFalse("2.0 is not 1.8: ${what("2.0")}", says("2.0", 1.8))
        // Nor with the capture at 2.0 taken as its own base: the ems alone fail 1.0.
        val at2 = seen.getValue("2.0")
        assertFalse("at 2.0 the ems do not say 1.0 (${ems(at2)})", witnessSays(at2, at2, 1.0, spacing))
        Log.i(
            TAG,
            "android witness: " + seen.keys.joinToString("; ") { what(it) } +
                "; the platform's 16 sp: ${platformScale(16f, 1.8f)} at 1.8, ${platformScale(16f, 2f)} at 2.0",
        )
    }

    // --- The tree ---------------------------------------------------------------

    /** Each example's parts, in order, with their names, at 1.0 and at 2.0. */
    @Test
    fun eachExampleHasItsNodesAtBothScales() = withBaseline {
        for ((slug, parts) in PARTS) {
            for (scale in listOf("1.0", "2.0")) {
                fontScale("1.0")
                val base = openAtBaseline(slug)
                if (scale == "2.0") {
                    fontScale(scale)
                    witness(base, 2.0)
                }
                if (scale == "1.0") {
                    // At 1.0 every example is on the screen whole: its
                    // parts in order, and no other. At 2.0 an example can
                    // run below the screen, so each part is looked up,
                    // scrolled to if need be.
                    val ids = all().mapNotNull { it.viewIdResourceName }.filter { it.startsWith("v05-$slug-") }
                    assertEquals("$slug: the parts in order", parts.map { "v05-$slug-${it.first}" }, ids)
                }
                for ((part, name) in parts) {
                    assertEquals("$slug $part at $scale", name, node("v05-$slug-$part").name())
                }
            }
        }
    }

    // --- Pixels: what each text grows by ----------------------------------------

    /**
     * Opens [slug] at 1.0, reads the ink of each of [ids], sets 2.0 while it
     * is open (witnessed), reads them again, and gives each id's (ink at
     * 1.0, ink at 2.0).
     */
    private fun grown(slug: String, ids: List<String>): Map<String, Pair<V05Ink, V05Ink>> {
        fontScale("1.0")
        val base = openAtBaseline(slug)
        val at1 = ids.associateWith { ink(it) }
        fontScale("2.0")
        witness(base, 2.0)
        val at2 = ids.associateWith { ink(it) }
        val out = ids.associateWith { at1.getValue(it) to at2.getValue(it) }
        for ((id, v) in out) Log.i(TAG, "android $slug $id: ${v.first} at 1.0, ${v.second} at 2.0")
        return out
    }

    private fun ratio(v: Pair<V05Ink, V05Ink>) = v.second.tallest.toDouble() / v.first.tallest

    /**
     * That a text grew by [r], within 8% below and 10% above [t], what the
     * platform scales its font size to. Heights are tens of pixels at 160
     * dpi, so a pixel is up to 8%. Below is bad-clamped's 1.3; above, a
     * text scaled by 2.0 in a straight line and not on the platform's curve
     * (2.0 for 16 sp is 14% above the platform's 1.75; 17 sp's, 17%).
     */
    private fun follows(what: String, r: Double, t: Double) {
        assertTrue("$what grew $r against the platform's $t: not under ${0.92 * t}", r >= 0.92 * t)
        assertTrue("$what grew $r against the platform's $t: not over ${1.1 * t}", r <= 1.1 * t)
    }

    @Test
    fun goodMaterialEachTextGrowsAsThePlatformScalesIt() = withBaseline {
        val g = grown("good-material", listOf("v05-good-material-title", "v05-good-material-detail"))
        val title = g.getValue("v05-good-material-title")
        val detail = g.getValue("v05-good-material-detail")
        val t = platformScale(16f, 2f)
        val d = platformScale(14f, 2f)
        follows("title", ratio(title), t)
        follows("detail", ratio(detail), d)
        assertTrue("the detail wraps: $detail", detail.second.runs.size >= 2)
    }

    @Test
    fun goodCupertinoTheTileGrowsAndItsSubtitleWraps() = withBaseline {
        val (at1, at2) = grown("good-cupertino", listOf("v05-good-cupertino-tile")).values.single()
        val t = platformScale(17f, 2f)
        follows("the tile, $at1 to $at2,", at2.tallest.toDouble() / at1.tallest, t)
        assertEquals("one line each at 1.0", 2, at1.runs.size)
        assertTrue("the subtitle wraps at 2.0: $at2", at2.runs.size >= 3)
        // The title's and subtitle's line limits are 10 and 20: six lines of
        // ink in all leaves each at most five, half the title's limit or
        // less (the spec, section 5, Decisions).
        assertTrue("at most six lines in all at 2.0: $at2", at2.runs.size <= 6)
    }

    @Test
    fun goodRichGrowsAsThePlatformScalesItsLargerSpan() = withBaseline {
        val v = grown("good-rich", listOf("v05-good-rich-arrival")).values.single()
        val t = platformScale(22f, 2f)
        follows("the arrival line, 22 sp,", ratio(v), t)
    }

    @Test
    fun badClampedEachTextStopsAt130Percent() = withBaseline {
        val g = grown("bad-clamped", listOf("v05-bad-clamped-title", "v05-bad-clamped-detail"))
        for ((id, v) in g) {
            assertTrue("$id grew ${ratio(v)}: not past 1.4", ratio(v) <= 1.4)
            assertTrue("$id grew ${ratio(v)}: to about 1.3", ratio(v) >= 1.2)
        }
    }

    @Test
    fun badFittedDoesNotGrow() = withBaseline {
        val v = grown("bad-fitted", listOf("v05-bad-fitted-arrival")).values.single()
        assertTrue("grew ${ratio(v)}: not past 1.15", ratio(v) <= 1.15)
    }

    /**
     * The cut examples, each against its good counterpart through the same
     * measure (the positive control): the counterpart's line wraps at 2.0,
     * this one's is one run.
     */
    @Test
    fun badOneLineTheDetailIsOneLineAt200Percent() = withBaseline {
        val good = grown("good-material", listOf("v05-good-material-detail")).values.single()
        assertTrue("good-material's detail wraps: ${good.second}", good.second.runs.size >= 2)
        val bad = grown("bad-one-line", listOf("v05-bad-one-line-detail")).values.single()
        assertEquals("one line at 1.0", 1, bad.first.runs.size)
        assertEquals("one line at 2.0: ${bad.second}", 1, bad.second.runs.size)
        assertTrue("drawn at the larger size", bad.second.tallest >= 0.95 * good.second.runs.first())
    }

    @Test
    fun badFixedHeightTheDetailIsClippedAt200Percent() = withBaseline {
        val good = grown("good-material", listOf("v05-good-material-detail")).values.single()
        val bad = grown("bad-fixed-height", listOf("v05-bad-fixed-height-detail")).values.single()
        assertEquals("one line at 1.0", 1, bad.first.runs.size)
        assertEquals("one run at 2.0: ${bad.second}", 1, bad.second.runs.size)
        assertTrue(
            "clipped: ${bad.second.tallest} under a whole line's ${good.second.runs.first()}",
            bad.second.tallest < 0.9 * good.second.runs.first(),
        )
        val box = boundsOf(node("v05-bad-fixed-height-detail")).height()
        assertTrue("its box is 20 dp: $box", kotlin.math.abs(box - 20 * density) <= 2)
    }

    @Test
    fun badTileTheSubtitleIsOneLineAt200Percent() = withBaseline {
        val good = grown("good-cupertino", listOf("v05-good-cupertino-tile")).values.single()
        assertTrue("good-cupertino wraps: ${good.second}", good.second.runs.size >= 3)
        val bad = grown("bad-tile", listOf("v05-bad-tile-tile")).values.single()
        assertEquals("title and subtitle, one line each at 2.0: ${bad.second}", 2, bad.second.runs.size)
    }

    // --- The button at 200% -----------------------------------------------------

    @Test
    fun theButtonCountsAt200Percent() = withBaseline {
        for (slug in listOf("good-material", "bad-clamped")) {
            fontScale("1.0")
            val base = openAtBaseline(slug)
            fontScale("2.0")
            witness(base, 2.0)
            assertEquals(0, count(slug))
            assertTrue("click", node("v05-$slug-button").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            waitForCount(slug, 1)
        }
    }

    /**
     * L4. TalkBack focus on each part of each example in turn, five seconds
     * each, at the baseline font scale 1.0, set and witnessed before the
     * walk and put back after (withBaseline). The rows are in
     * tool/techniques/v05_text_scaling.py.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        withBaseline {
            val walk: List<Pair<String, List<Stop>>> = PARTS.map { (slug, parts) ->
                slug to parts.map { (part, _) -> Stop("v05-$slug-$part") { node("v05-$slug-$part") } }
            }
            talkBackWalk(walk, open = { slug ->
                open(slug)
                val base = descriptionInk()
                // The witness of 1.0: the font scale reads 1.0, and the
                // description's ink holds still at what it is there.
                assertEquals("font scale", "1.0", get(FONT_SCALE))
                witness(base, 1.0)
            }, dwellMillis = { 5_000 })
        }
    }
}
