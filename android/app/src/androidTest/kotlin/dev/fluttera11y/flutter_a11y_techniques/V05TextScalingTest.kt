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
// to descender. The sampler refuses a pixel or a rectangle outside the
// screenshot.
//
// The scale each part is drawn at (scalesOf): its ink widths added up over
// the same at 1.0, for each text, the tile's title and subtitle apart, each
// of good-rich's two spans apart, and the button's label inside its fill.
// Each part's band at 2.0 (ANDROID_BANDS) is calibrated from captures: its
// edges halfway to the scale measured at the neighbouring step, 1.8, whose
// real capture of every part, judged as 2.0, must fall outside it
// (assertScales); the scales are logged beside the platform's own
// (platformScale: Android's converter, TypedValue.applyDimension for sp in
// a context of that font scale, not Flutter's; Android's curve is not
// linear, 14 to 26 and 17 to 29 at 2.0).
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

/**
 * A screenshot's pixels. [at] and [check] refuse what lies outside it. A
 * screenshot [kept] to a box holds that box's pixels alone (a capture keeps
 * only its text's: a whole screen at 420 dpi is 10 MB, and a test of
 * neighbouring scales holds a dozen captures), and [at] refuses any pixel
 * outside the box.
 */
internal class V05Shot(
    val width: Int,
    val height: Int,
    private val px: IntArray,
    private val region: Rect = Rect(0, 0, width, height),
) {
    init {
        require(px.size == region.width() * region.height()) { "pixels ${px.size} for $region" }
    }

    fun at(x: Int, y: Int): Int {
        if (x < 0 || y < 0 || x >= width || y >= height) {
            throw IndexOutOfBoundsException("pixel ($x, $y) is outside the $width by $height screenshot")
        }
        if (!region.contains(x, y)) {
            throw IndexOutOfBoundsException("pixel ($x, $y) is outside the part kept, $region")
        }
        return px[(y - region.top) * region.width() + (x - region.left)] and 0xFFFFFF
    }

    /** This screenshot with only [box]'s pixels kept; see the class. */
    fun kept(box: Rect): V05Shot {
        val r = check(box)
        val out = IntArray(r.width() * r.height())
        for (y in r.top until r.bottom) for (x in r.left until r.right) {
            out[(y - r.top) * r.width() + (x - r.left)] = at(x, y) or (0xFF shl 24)
        }
        return V05Shot(width, height, out, Rect(r))
    }

    /**
     * This screenshot with the rows [from] until [to] inside [box] painted
     * [colour]: a line of ink there taken away, or the part of it in those
     * rows. Refuses rows outside the box, or none.
     */
    fun erased(box: Rect, from: Int, to: Int, colour: Int): V05Shot {
        val r = check(box)
        if (from < r.top || to > r.bottom || from >= to) {
            throw IndexOutOfBoundsException("rows $from until $to are not inside ${r.top} until ${r.bottom}")
        }
        if (!region.contains(r)) throw IndexOutOfBoundsException("$r is outside the part kept, $region")
        val out = px.copyOf()
        for (y in from until to) for (x in r.left until r.right) {
            out[(y - region.top) * region.width() + (x - region.left)] = colour or (0xFF shl 24)
        }
        return V05Shot(width, height, out, Rect(region))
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
internal class V05Ink(
    val runs: List<Int>,
    val widths: List<Int> = runs.map { 0 },
    /** Each run's first row in the screenshot. */
    val tops: List<Int> = runs.map { 0 },
    /** The page's colour, the commonest in the box. */
    val page: Int = 0,
) {
    val tallest get() = runs.maxOrNull() ?: 0
    val width get() = widths.sum()

    /** The screenshot and the box this was read from, for [whole]'s controls. */
    var shot: V05Shot? = null
    var box: Rect? = null

    override fun toString() = "runs $runs, widths $widths"
}

/**
 * A text, or a tile's title or subtitle, to be found whole in a capture:
 * its tallest run [h0] and its ink width [w0] where it is one line, the
 * scale it is drawn at now, from [lo] to [hi] (one value but for a text of
 * two font sizes on the platform's curve), and how low a line of it may be,
 * a part of [h0] times the scale: [minLine], and [lastMin] for its last
 * line.
 */
internal data class V05Part(
    val name: String,
    val h0: Int,
    val w0: Int,
    val lo: Double,
    val hi: Double = lo,
    val minLine: Double = 0.65,
    val lastMin: Double = minLine,
)

/**
 * Whether [now] holds each of [parts] whole, in order: the runs split
 * among the parts, one run or more each, so that each part's widths add up
 * to 0.88 to 1.1 times its w0 times its scale and each of its runs is at
 * least minLine (its last lastMin) and at most 1.15 times its h0 times its
 * scale. A line lost takes its width with it (a word or more, an eighth of
 * the text or more here); a line cut takes its height (the lowest whole
 * line here, one without a descender, is about 0.8 of h0; good-rich's line
 * of its smaller span alone about 0.5). Null if some split holds, else
 * what the last split tried lacked. The web's whole() and iOS's tileWhole
 * are the same check.
 */
internal fun whole(now: V05Ink, parts: List<V05Part>): String? {
    val n = now.runs.size
    val splits = mutableListOf<List<IntRange>>()
    fun split(from: Int, i: Int, acc: List<IntRange>) {
        if (i == parts.size - 1) {
            if (from < n) splits.add(acc + listOf(from until n))
            return
        }
        for (to in from + 1 until n) split(to, i + 1, acc + listOf(from until to))
    }
    split(0, 0, emptyList())
    if (splits.isEmpty()) return "$n runs for ${parts.size} parts: $now"
    var why = ""
    for (groups in splits) {
        val wrong = groups.mapIndexedNotNull { i, g ->
            val p = parts[i]
            val width = g.sumOf { now.widths[it] }
            if (width < 0.88 * p.lo * p.w0 || width > 1.1 * p.hi * p.w0) {
                return@mapIndexedNotNull "${p.name}: ink $width wide against ${p.w0} at one line times ${p.lo}..${p.hi}"
            }
            for (k in g) {
                val least = (if (k == g.last) p.lastMin else p.minLine) * p.lo * p.h0
                if (now.runs[k] < least || now.runs[k] > 1.15 * p.hi * p.h0) {
                    return@mapIndexedNotNull "${p.name}: a line ${now.runs[k]} high against ${p.h0} at one line " +
                        "times ${p.lo}..${p.hi} (at least $least)"
                }
            }
            null
        }
        if (wrong.isEmpty()) return null
        why = wrong.joinToString("; ") + " ($now)"
    }
    return why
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
    return runsOf(rows, page)
}

/**
 * The rows with ink, each (y, leftmost, rightmost), top to bottom, joined
 * into runs across gaps of at most 3 rows: each run's height, width and
 * first row.
 */
internal fun runsOf(rows: List<Triple<Int, Int, Int>>, page: Int): V05Ink {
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
    val tops = mutableListOf<Int>()
    var prev = -1
    for ((y, _, _) in rows) {
        if (prev < 0 || y - prev > 4) tops.add(y)
        prev = y
    }
    return V05Ink(runs, widths, tops, page)
}

// --- The scale each part is drawn at, against the neighbouring scales --------

/** The columns of [s] with ink in the rows [top] until [top] + [h] of [box], against [page], left to right. */
internal fun inkColumns(s: V05Shot, box: Rect, top: Int, h: Int, page: Int): List<Int> {
    val r = s.check(box)
    return (r.left until r.right).filter { x -> (top until top + h).any { y -> diff(s.at(x, y), page) > 40 } }
}

/** [cols] (inkColumns) split at their widest gap: the ink widths left of it and right of it. */
internal fun splitAtWidestGap(cols: List<Int>): Pair<Int, Int> {
    var at = -1
    var widest = 0
    for (i in 1 until cols.size) {
        val gap = cols[i] - cols[i - 1] - 1
        if (gap > widest) {
            widest = gap
            at = i
        }
    }
    if (at < 0) throw IllegalArgumentException("no gap in ${cols.size} columns of ink")
    return (cols[at - 1] - cols[0] + 1) to (cols.last() - cols[at] + 1)
}

/**
 * The ink widths of good-rich's two spans, "Arrives " at 14 and "Tuesday"
 * at 22, in a capture of the arrival line: one line split at its widest
 * gap (the space between them; no gap between letters is as wide), or two
 * lines, a span each.
 */
internal fun spanWidths(c: V05Ink): Pair<Int, Int> = when (c.runs.size) {
    2 -> c.widths[0] to c.widths[1]
    1 -> splitAtWidestGap(inkColumns(c.shot!!, c.box!!, c.tops[0], c.runs[0], c.page))
    else -> throw IllegalArgumentException("the arrival line in ${c.runs.size} lines: $c")
}

/**
 * A filled button's label, from a capture of the button's node (whose
 * commonest colour, its page, is the button's fill): in each row, the
 * pixels more than 40 from the fill between the row's first and last pixel
 * of fill, so that the page round the button's round ends, and the edge
 * between them, are not read; the rows joined into runs as inkOf joins
 * them. (The button's side padding shrinks as the text grows, Material's
 * scaledPadding, so the label reaches into the round ends at large sizes.)
 */
internal fun labelInk(c: V05Ink): V05Ink {
    val s = c.shot!!
    val r = s.check(c.box!!)
    val fill = c.page
    fun isFill(x: Int, y: Int) = diff(s.at(x, y), fill) <= 40
    val rows = (r.top until r.bottom).mapNotNull { y ->
        val filled = (r.left until r.right).filter { x -> isFill(x, y) }
        if (filled.isEmpty()) return@mapNotNull null
        val label = (filled.first() + 1 until filled.last()).filter { x -> !isFill(x, y) }
        if (label.isEmpty()) null else Triple(y, label.first(), label.last())
    }
    if (rows.isEmpty()) throw IllegalArgumentException("no label inside a fill in $r")
    return runsOf(rows, fill)
}

/**
 * A tile's title and subtitle scales in [now] against [base], where each
 * was one line: the runs split between the two where the title's scale
 * over the subtitle's is nearest [ratio] (the platform's for 17 sp over
 * 12 sp at the scale captured), each the part's ink widths added up over
 * its width at one line. A wrong split moves a whole line from one to the
 * other, a third or more of either.
 */
internal fun tileScales(base: V05Ink, now: V05Ink, ratio: Double): Pair<Double, Double> {
    require(base.runs.size == 2) { "the tile at 1.0 in ${base.runs.size} lines, not 2: $base" }
    var best: Triple<Double, Double, Double>? = null
    for (k in 1 until now.runs.size) {
        val title = now.widths.subList(0, k).sum().toDouble() / base.widths[0]
        val subtitle = now.widths.subList(k, now.runs.size).sum().toDouble() / base.widths[1]
        val off = kotlin.math.abs(kotlin.math.ln(title / subtitle / ratio))
        if (best == null || off < best.first) best = Triple(off, title, subtitle)
    }
    requireNotNull(best) { "the tile in ${now.runs.size} lines: $now" }
    return best.second to best.third
}

/**
 * [v], refused (an AssertionError) unless it is a finite number above 0: a
 * scale that is NaN, infinite, 0 or less is a measure that failed, not a
 * measurement, and lies outside every band, so a control judged on it
 * would pass.
 */
internal fun measured(v: Double?, what: String): Double {
    if (v == null || !v.isFinite() || v <= 0.0) throw AssertionError("$what: not measured ($v)")
    return v
}

/**
 * Asserts each part of [scales] at [target] (by font scale, each part's
 * scale) in its band of [bands], and, the negative controls, each part at
 * each of [neighbours] outside it. Every scale, at [target] and at each
 * neighbour, must first be [measured]: a part missing at a neighbour, or
 * one whose measure failed, fails the test.
 */
internal fun judgeScales(
    slug: String,
    target: Double,
    neighbours: List<Double>,
    scales: Map<Double, Map<String, Double>>,
    bands: Map<String, Pair<Double, Double>>,
) {
    val mine = scales[target] ?: throw AssertionError("$slug: no scales at $target")
    if (mine.isEmpty()) throw AssertionError("$slug: no part measured at $target")
    for ((part, raw) in mine) {
        val (lo, hi) = bands["$slug $part"] ?: throw AssertionError("$slug $part: no band at $target")
        val m = measured(raw, "$slug $part at $target")
        assertTrue("$slug $part at $target: $m in $lo..$hi", m in lo..hi)
        for (s in neighbours) {
            val n = measured(scales[s]?.get(part), "$slug $part at $s, judged as $target")
            assertFalse("$slug $part at $s, judged as $target: $n must be outside $lo..$hi", n in lo..hi)
        }
    }
}

/**
 * Each part's band of scales at font scale 2.0, from the captures of the
 * probe (docs/evidence/probes/v05/neighbours_android.txt), on both screens
 * (the emulator's own, 2.625, and 320 by 640 at 1.0): each edge halfway
 * between the scale measured at 2.0 and the one measured at its neighbour,
 * 1.8 below (Android has no step above 2.0, so the top edge is as far
 * above as the bottom is below). For bad-clamped's clamp at 1.3, the
 * platform's steps on either side: 1.15 (bad-clamped's own note, below
 * its clamp) and 1.5 (good-material's, the same texts unclamped). For
 * bad-fitted, only a top edge, halfway to good-rich's arrival line at
 * 1.15, the first step up. The spec, section 6, lists each band and its
 * margin.
 */
internal val ANDROID_BANDS = mapOf(
    "good-material title" to (1.671 to 1.797),
    "good-material detail" to (1.731 to 1.839),
    "good-material count" to (1.759 to 1.870),
    "good-material button" to (1.787 to 1.899),
    "good-cupertino title" to (1.671 to 1.811),
    "good-cupertino subtitle" to (1.953 to 2.132),
    "good-rich Arrives" to (1.767 to 1.879),
    "good-rich Tuesday" to (1.507 to 1.646),
    "bad-clamped title" to (1.213 to 1.365),
    "bad-clamped detail" to (1.212 to 1.385),
    "bad-clamped count" to (1.227 to 1.409),
    "bad-clamped button" to (1.234 to 1.429),
    "bad-fitted arrival" to (0.0 to 1.086),
)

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
        // A reading whose measure failed is refused, not "not this size".
        measured(ems(now).toDouble(), "the description's ems in $now")
        measured(ems(base).toDouble(), "the description's ems at 1.0 in $base")
        if (scale == 1.0) return ems(now) in 0.93..1.07 && kotlin.math.abs(now.tallest - base.tallest) <= 0.05 * base.tallest
        val want = platformScale(16f, scale.toFloat())
        val drawn = measured(drawnScale(now, base, spacing), "the description's drawn scale in $now against $base")
        return ems(now) in 0.9 * want..1.1 * want && kotlin.math.abs(drawn - want) <= 0.035 * want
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
            // A node's bounds are cut to the scrolling view's: a text that
            // runs past its edge reports only the part inside it, and its
            // ink would be short. One that meets an edge the view can
            // scroll past is scrolled a quarter of the screen, and read
            // again; so is one partly outside the screenshot, which is
            // never sampled.
            val view = all().firstOrNull { it.isScrollable }
            val vp = view?.let { boundsOf(it) }
            fun can(action: AccessibilityNodeInfo.AccessibilityAction) = view?.actionList?.contains(action) == true
            val below = r.bottom > s.height || (vp != null && r.bottom >= vp.bottom - 1 &&
                can(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_FORWARD))
            val above = r.top < 0 || (vp != null && r.top <= vp.top + 1 &&
                can(AccessibilityNodeInfo.AccessibilityAction.ACTION_SCROLL_BACKWARD))
            if (r.isEmpty || below || above) {
                val x = s.width / 2
                val quarter = s.height / 4
                if (below || r.isEmpty) device.swipe(x, s.height / 2 + quarter / 2, x, s.height / 2 - quarter / 2, 20)
                else device.swipe(x, s.height / 2 - quarter / 2, x, s.height / 2 + quarter / 2, 20)
                Log.i(TAG, "android $id: bounds $r against the view's $vp; scrolled")
                now = null
                false
            } else {
                now = inkOf(s, r).also { it.shot = s.kept(r); it.box = r }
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
        val two = V05Shot(6, 14, px)
        val all = Rect(0, 0, 6, 14)
        val ink = inkOf(two, all)
        assertEquals(listOf(listOf(3, 4), listOf(1, 9), listOf(1, 1)), listOf(ink.runs, ink.tops, ink.widths))
        // A screenshot kept to a box: the box reads as before, and a pixel or
        // a box outside it, inside the screenshot, is refused.
        val kept = two.kept(Rect(1, 8, 4, 13))
        assertEquals(listOf(listOf(4), listOf(9), listOf(1)), inkOf(kept, Rect(1, 8, 4, 13)).let { listOf(it.runs, it.tops, it.widths) })
        assertEquals(0, kept.at(2, 9))
        for ((x, y) in listOf(0 to 9, 4 to 9, 2 to 7, 2 to 13, 2 to 1)) {
            assertThrows("kept ($x, $y)", IndexOutOfBoundsException::class.java) { kept.at(x, y) }
        }
        assertThrows("kept, all", IndexOutOfBoundsException::class.java) { inkOf(kept, all) }
        assertThrows("kept, erased outside", IndexOutOfBoundsException::class.java) { kept.erased(all, 1, 4, 0xFFFFFF) }
        assertEquals(emptyList<Int>(), inkOf(kept.erased(Rect(1, 8, 4, 13), 9, 13, 0xFFFFFF), Rect(1, 8, 4, 13)).runs)
        // A line taken away, and the lower half of one, through the same
        // measure; rows outside the box, or none, are refused.
        assertEquals(listOf(3), inkOf(two.erased(all, 9, 13, ink.page), all).runs)
        assertEquals(listOf(3, 2), inkOf(two.erased(all, 11, 13, ink.page), all).runs)
        for ((from, to) in listOf(12 to 15, -1 to 2, 3 to 3)) {
            assertThrows("$from until $to", IndexOutOfBoundsException::class.java) { two.erased(all, from, to, ink.page) }
        }
    }

    /** The whole check on made-up inks, as the web's and iOS's. */
    @Test
    fun theWholeCheckRefusesALostOrCutLine() {
        val title = V05Part("title", 12, 112, 1.7)
        val subtitle = V05Part("subtitle", 13, 183, 2.0)
        val tile = V05Ink(listOf(22, 23, 18), listOf(195, 234, 140))
        assertEquals(null, whole(tile, listOf(title, subtitle)))
        for ((what, ink) in listOf(
            "no subtitle" to V05Ink(listOf(22), listOf(195)),
            "the subtitle's last line lost" to V05Ink(listOf(22, 23), listOf(195, 234)),
            "the subtitle's last line cut to half" to V05Ink(listOf(22, 23, 9), listOf(195, 234, 140)),
            "the title lost" to V05Ink(listOf(23, 18), listOf(234, 140)),
            "the title cut to half" to V05Ink(listOf(11, 23, 18), listOf(195, 234, 140)),
        )) {
            assertTrue(what, whole(ink, listOf(title, subtitle)) != null)
        }
    }

    /**
     * The part measures on made-up screenshots, as the web's and iOS's: a
     * line of two words split at its widest gap; a button's label read
     * inside its fill, where reading the whole box against the fill reads
     * the page round the button too (the control); a tile's runs split
     * where its title's and subtitle's scales agree.
     */
    @Test
    fun thePartMeasuresSplitALineReadALabelAndSplitATile() {
        val w = 30
        val h = 10
        fun shotOf(f: (Int, Int) -> Int) = V05Shot(w, h, IntArray(w * h) { f(it % w, it / w) })
        val box = Rect(0, 0, w, h)
        // Two words with a one-column seam inside each: x 2 to 7 and 12 to 19.
        val line = shotOf { x, y ->
            if ((x in 2..7 && x != 4 && y in 2..7) || (x in 12..19 && x != 15 && y in 1..8)) 0 else 0xFFFFFF
        }
        val c = inkOf(line, box).also { it.shot = line; it.box = box }
        assertEquals(6 to 8, spanWidths(c))
        assertEquals(40 to 50, spanWidths(V05Ink(listOf(5, 6), listOf(40, 50))))
        assertThrows(IllegalArgumentException::class.java) { spanWidths(V05Ink(listOf(5, 6, 7), listOf(1, 2, 3))) }
        assertThrows(IllegalArgumentException::class.java) { splitAtWidestGap(listOf(3, 4, 5)) }
        // A button: its fill rows 1 to 8, round at rows 1, 2, 7 and 8, and a
        // white label at x 3 to 26, rows 3 to 6, reaching into the round ends.
        val span = mapOf(1 to 4..25, 8 to 4..25, 2 to 2..27, 7 to 2..27) + (3..6).associateWith { 1..28 }
        val button = shotOf { x, y ->
            when {
                y in 3..6 && x in 3..26 -> 0xFFFFFF
                span[y]?.contains(x) == true -> 0x515B92
                else -> 0xFDF8FF
            }
        }
        val b = inkOf(button, box).also { it.shot = button; it.box = box }
        assertEquals(0x515B92, b.page)
        assertEquals(listOf(listOf(4), listOf(24)), labelInk(b).let { listOf(it.runs, it.widths) })
        assertEquals(listOf(listOf(10), listOf(30)), listOf(b.runs, b.widths))
        // A tile: one line of title, two of subtitle, each at 2; the other
        // split would give 4.5 and 0.75.
        assertEquals(2.0 to 2.0, tileScales(V05Ink(listOf(10, 10), listOf(100, 200)), V05Ink(listOf(20, 20, 20), listOf(200, 250, 150)), 1.0))
    }

    /**
     * No control passes because a measure failed. A valid capture at the
     * size claimed, with a neighbour's capture whose part cannot be
     * measured (a button whose label cannot be read), fails the scale
     * check, through the same path as the device tests (assertScales); the
     * same neighbour with a readable label passes it (the positive
     * control). And each value a failed measure could leave (NaN, 0, less
     * than 0, infinite, none) fails it, at the neighbour and at the size
     * claimed.
     */
    @Test
    fun aNeighbourWhosePartCannotBeMeasuredFailsTheScaleCheck() {
        val w = 30
        val h = 10
        val box = Rect(0, 0, w, h)
        // good-material's button as in the test above, its fill rows 1 to 8,
        // its white label at x [labelFrom] to [labelTo], rows 3 to 6, or none.
        val span = mapOf(1 to 4..25, 8 to 4..25, 2 to 2..27, 7 to 2..27) + (3..6).associateWith { 1..28 }
        fun button(label: IntRange?): V05Ink {
            val s = V05Shot(w, h, IntArray(w * h) { i ->
                val x = i % w
                val y = i / w
                when {
                    label != null && y in 3..6 && x in label -> 0xFFFFFF
                    span[y]?.contains(x) == true -> 0x515B92
                    else -> 0xFDF8FF
                }
            })
            return inkOf(s, box).also { it.shot = s; it.box = box }
        }
        val whole = button(3..26)
        val narrow = button(9..20)
        val blank = button(null)
        assertThrows(IllegalArgumentException::class.java) { labelInk(blank) }
        val bands = mapOf("good-material button" to (0.9 to 1.1))
        fun caps(neighbour: V05Ink) = mapOf(
            1.0 to mapOf("button" to whole),
            2.0 to mapOf("button" to whole),
            1.8 to mapOf("button" to neighbour),
        )
        // The positive control: the label read at both, 24 and 12 wide.
        assertScales("good-material", caps(narrow), 2.0, listOf(1.8), bands = bands, madeUp = true)
        // The neighbour's label cannot be read: the check fails.
        val e = assertThrows(AssertionError::class.java) {
            assertScales("good-material", caps(blank), 2.0, listOf(1.8), bands = bands, madeUp = true)
        }
        assertTrue("${e.message}", e.message!!.contains("cannot be read"))
        // Every value a failed measure could leave, at the neighbour and at
        // the size claimed, fails; a measured one outside the band passes.
        for (bad in listOf(Double.NaN, 0.0, -0.5, Double.POSITIVE_INFINITY, Double.NEGATIVE_INFINITY)) {
            for (scales in listOf(
                mapOf(2.0 to mapOf("button" to 1.0), 1.8 to mapOf("button" to bad)),
                mapOf(2.0 to mapOf("button" to bad), 1.8 to mapOf("button" to 0.5)),
            )) {
                assertThrows("$bad in $scales", AssertionError::class.java) {
                    judgeScales("good-material", 2.0, listOf(1.8), scales, bands)
                }
            }
        }
        assertThrows("missing at the neighbour", AssertionError::class.java) {
            judgeScales("good-material", 2.0, listOf(1.8), mapOf(2.0 to mapOf("button" to 1.0), 1.8 to emptyMap()), bands)
        }
        assertThrows("no band", AssertionError::class.java) {
            judgeScales("good-material", 2.0, listOf(1.8), mapOf(2.0 to mapOf("title" to 1.0), 1.8 to mapOf("title" to 0.5)), bands)
        }
        judgeScales("good-material", 2.0, listOf(1.8), mapOf(2.0 to mapOf("button" to 1.0), 1.8 to mapOf("button" to 0.5)), bands)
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

    // --- Pixels: what each text is drawn at, against the neighbouring scales ----

    /**
     * Opens [slug] at 1.0 and reads the ink of each of [parts], then sets
     * each font scale of [scales] in turn while it is open (each witnessed)
     * and reads them again: captures by scale, 1.0 among them, each by part.
     */
    private fun atScales(slug: String, parts: List<String>, scales: List<Double>): Map<Double, Map<String, V05Ink>> {
        fontScale("1.0")
        val base = openAtBaseline(slug)
        val out = linkedMapOf(1.0 to parts.associateWith { ink("v05-$slug-$it") })
        for (scale in scales) {
            fontScale(scale.toString())
            witness(base, scale)
            out[scale] = parts.associateWith { ink("v05-$slug-$it") }
        }
        for (p in parts) Log.i(TAG, "android $slug $p: " + out.entries.joinToString("; ") { "${it.value.getValue(p)} at ${it.key}" })
        return out
    }

    /** [atScales] at 1.0 and 2.0: (ink at 1.0, ink at 2.0) by part. */
    private fun grown(slug: String, parts: List<String>): Map<String, Pair<V05Ink, V05Ink>> {
        val caps = atScales(slug, parts, listOf(2.0))
        return parts.associateWith { caps.getValue(1.0).getValue(it) to caps.getValue(2.0).getValue(it) }
    }

    /**
     * The scale each of [slug]'s parts is drawn at in [now] against [base]
     * (captures by part, at 1.0 and at [scale]): its ink widths added up
     * over the same at 1.0. A width is hundreds of pixels on either screen,
     * where a height is a dozen at 160 dpi (a pixel 5 to 8%; 1.8 and 2.0 are
     * 7.7% apart for 16 sp). Width counts each line's ink from its first
     * pixel to its last: a space lost where a line wraps, and letter
     * spacing, which the text scale does not scale, make it a few percent
     * less than the scale; the bands are calibrated from captures, so that
     * holds the same at each scale judged.
     */
    private fun scalesOf(slug: String, base: Map<String, V05Ink>, now: Map<String, V05Ink>, scale: Double): Map<String, Double> {
        fun ratio(p: String) = now.getValue(p).width.toDouble() / base.getValue(p).width
        return when (slug) {
            "good-cupertino", "bad-tile" -> {
                val (t, s) = tileScales(
                    base.getValue("tile"), now.getValue("tile"),
                    platformScale(17f, scale.toFloat()) / platformScale(12f, scale.toFloat()),
                )
                mapOf("title" to t, "subtitle" to s)
            }
            "good-rich" -> {
                val (a0, t0) = spanWidths(base.getValue("arrival"))
                val (a, t) = spanWidths(now.getValue("arrival"))
                mapOf("Arrives" to a.toDouble() / a0, "Tuesday" to t.toDouble() / t0)
            }
            "bad-fitted" -> mapOf("arrival" to ratio("arrival"))
            else -> listOf("title", "detail", "count").filter { it in now }.associateWith { ratio(it) } +
                (if ("button" in now) mapOf("button" to labelScale(base.getValue("button"), now.getValue("button"))) else emptyMap())
        }
    }

    /**
     * The button's label's ink width in [now] over the same in [base]. A
     * capture whose label cannot be read fails the test: a measure that
     * failed is not a scale, and no control may pass on one.
     */
    private fun labelScale(base: V05Ink, now: V05Ink): Double {
        val (a, b) = try {
            labelInk(base) to labelInk(now)
        } catch (e: IllegalArgumentException) {
            throw AssertionError("the button's label cannot be read: ${e.message} ($base, $now)", e)
        }
        Log.i(TAG, "android button label: $a, then $b")
        return b.width.toDouble() / a.width
    }

    /**
     * Logs every scale of [slug]'s parts in [caps] (by font scale, 1.0 the
     * base), then asserts each part in its band at [target], and, the
     * negative controls, each part of each capture at [neighbours] outside
     * it, judged as [target] ([from] gives another example's captures for a
     * scale, read through [slug]'s own measure).
     */
    private fun assertScales(
        slug: String,
        caps: Map<Double, Map<String, V05Ink>>,
        target: Double,
        neighbours: List<Double>,
        from: Map<Double, Map<Double, Map<String, V05Ink>>> = emptyMap(),
        bands: Map<String, Pair<Double, Double>> = ANDROID_BANDS,
        // Made-up captures log under another name, kept out of the probe's
        // scale lines (bands.py.txt reads "android scale").
        madeUp: Boolean = false,
    ) {
        val scales = (listOf(target) + neighbours).associateWith { s ->
            val c = from[s] ?: caps
            scalesOf(slug, c.getValue(1.0), c.getValue(s), s)
        }
        for (part in scales.getValue(target).keys) {
            Log.i(
                TAG,
                (if (madeUp) "android made-up scale" else "android scale") + " $slug $part: " + scales.entries.joinToString(", ") { (s, m) ->
                    "${m[part]} at $s" + (if (s in from) " (another example)" else "")
                } + "; the platform's ${platformScale(16f, target.toFloat())} for 16 sp; band at $target ${bands["$slug $part"]}",
            )
        }
        judgeScales(slug, target, neighbours, scales, bands)
    }

    /**
     * Asserts [now] whole for [parts], and, as its negative controls, not
     * whole with each of its lines in turn painted out, or its lower half
     * painted out, in the same screenshot, through the same measure.
     */
    private fun assertWholeAndControls(what: String, now: V05Ink, parts: List<V05Part>) {
        assertEquals("$what: whole", null, whole(now, parts))
        val s = now.shot!!
        val box = now.box!!
        for (i in now.runs.indices) {
            val top = now.tops[i]
            val h = now.runs[i]
            for ((how, from) in listOf("taken away" to top, "cut to its upper half" to top + (h + 1) / 2)) {
                val cut = inkOf(s.erased(box, from, top + h, now.page), box)
                val why = whole(cut, parts)
                Log.i(TAG, "android whole $what, line ${i + 1} $how: ${why ?: "passed"}")
                assertTrue("$what, line ${i + 1} $how, must not be whole: $cut", why != null)
            }
        }
    }

    /** The part of a text whose ink was [base] where it was one line, at [lo] to [hi]. */
    private fun onePart(name: String, base: V05Ink, lo: Double, hi: Double = lo, minLine: Double = 0.65, lastMin: Double = minLine): List<V05Part> {
        assertEquals("$name: one line to measure against: $base", 1, base.runs.size)
        return listOf(V05Part(name, base.runs[0], base.widths[0], lo, hi, minLine, lastMin))
    }

    private val note = listOf("title", "detail", "button", "count")

    /**
     * Each good example: every part drawn at 2.0's scale and whole there;
     * the negative controls are its real captures at 1.8, each part judged
     * as 2.0 (outside its band), and its capture at 2.0 with each line
     * painted out, or its lower half (not whole).
     */
    @Test
    fun goodMaterialEachPartDrawnAt2NotAt1_8AndWhole() = withBaseline {
        val caps = atScales("good-material", note, listOf(1.8, 2.0))
        assertScales("good-material", caps, 2.0, listOf(1.8))
        val at1 = caps.getValue(1.0)
        val at2 = caps.getValue(2.0)
        assertTrue("the detail wraps: ${at2.getValue("detail")}", at2.getValue("detail").runs.size >= 2)
        assertWholeAndControls("good-material title", at2.getValue("title"), onePart("title", at1.getValue("title"), platformScale(16f, 2f)))
        assertWholeAndControls("good-material detail", at2.getValue("detail"), onePart("detail", at1.getValue("detail"), platformScale(14f, 2f)))
    }

    @Test
    fun goodCupertinoTitleAndSubtitleDrawnAt2NotAt1_8AndWhole() = withBaseline {
        val caps = atScales("good-cupertino", listOf("tile"), listOf(1.8, 2.0))
        assertScales("good-cupertino", caps, 2.0, listOf(1.8))
        val at1 = caps.getValue(1.0).getValue("tile")
        val at2 = caps.getValue(2.0).getValue("tile")
        assertEquals("one line each at 1.0", 2, at1.runs.size)
        assertTrue("the subtitle wraps at 2.0: $at2", at2.runs.size >= 3)
        // The title's and subtitle's line limits are 10 and 20: six lines of
        // ink in all leaves each at most five, half the title's limit or
        // less (the spec, section 5, Decisions).
        assertTrue("at most six lines in all at 2.0: $at2", at2.runs.size <= 6)
        // The title is 17 and the subtitle 12 (CupertinoListTile's own sizes).
        val parts = listOf(
            V05Part("title", at1.runs[0], at1.widths[0], platformScale(17f, 2f)),
            V05Part("subtitle", at1.runs[1], at1.widths[1], platformScale(12f, 2f)),
        )
        assertWholeAndControls("good-cupertino tile", at2, parts)
    }

    @Test
    fun goodRichEachSpanDrawnAt2NotAt1_8AndWhole() = withBaseline {
        val caps = atScales("good-rich", listOf("arrival"), listOf(1.8, 2.0))
        assertScales("good-rich", caps, 2.0, listOf(1.8))
        // Two sizes: "Arrives " at 14 and "Tuesday" at 22, each on its own
        // point of the platform's curve; a line of the smaller alone is
        // about half the line's height, but the last holds the larger.
        val t = platformScale(22f, 2f)
        val lo = minOf(t, platformScale(14f, 2f))
        val hi = maxOf(t, platformScale(14f, 2f))
        val at1 = caps.getValue(1.0).getValue("arrival")
        assertWholeAndControls("good-rich arrival", caps.getValue(2.0).getValue("arrival"), onePart("arrival", at1, lo, hi, minLine = 0.4, lastMin = 0.65))
    }

    /**
     * The clamp at 1.3: each part drawn at 1.3 at 2.0. Its neighbours are
     * the platform's steps on either side, 1.15 (bad-clamped's own note,
     * below its clamp) and 1.5 (good-material's, the same texts unclamped;
     * bad-clamped's is clamped there).
     */
    @Test
    fun badClampedEachPartStopsAt1_3NotAt1_15Or1_5() = withBaseline {
        val caps = atScales("bad-clamped", note, listOf(1.15, 2.0))
        val good = atScales("good-material", note, listOf(1.5))
        assertScales("bad-clamped", caps, 2.0, listOf(1.15, 1.5), mapOf(1.5 to good))
    }

    /**
     * Not growing: its line at most the top of its band at 2.0; the negative
     * control is good-rich's arrival line at 1.15, the first step up,
     * through the same measure.
     */
    @Test
    fun badFittedDoesNotGrowWhereGoodRichDoesAt1_15() = withBaseline {
        val caps = atScales("bad-fitted", listOf("arrival"), listOf(2.0))
        val rich = atScales("good-rich", listOf("arrival"), listOf(1.15))
        assertScales("bad-fitted", caps, 2.0, listOf(1.15), mapOf(1.15 to rich))
    }

    /**
     * The cut examples, each against its good counterpart through the same
     * measure (the positive control): the counterpart's line wraps at 2.0,
     * this one's is one run. Drawn at the larger size: its line as high as
     * the counterpart's first line at 2.0, within 5%; its own at 1.0 is not.
     */
    @Test
    fun badOneLineTheDetailIsOneLineAt200Percent() = withBaseline {
        val good = grown("good-material", listOf("detail")).values.single()
        assertTrue("good-material's detail wraps: ${good.second}", good.second.runs.size >= 2)
        val bad = grown("bad-one-line", listOf("detail")).values.single()
        assertEquals("one line at 1.0", 1, bad.first.runs.size)
        assertEquals("one line at 2.0: ${bad.second}", 1, bad.second.runs.size)
        fun large(i: V05Ink) = i.tallest >= 0.95 * good.second.runs.first()
        assertTrue("drawn at the larger size: ${bad.second} against ${good.second}", large(bad.second))
        assertFalse("its line at 1.0 is not: ${bad.first}", large(bad.first))
    }

    /**
     * Clipped: one run, lower than a whole line at 2.0, in a box 20 dp
     * high; drawn at 2.0, its first line's ink as wide as good-material's
     * first line there (the same words), within 1%. Its own line at 1.0,
     * unclipped and one line, passes the height check but not the width.
     */
    @Test
    fun badFixedHeightTheDetailIsClippedAt200Percent() = withBaseline {
        val good = grown("good-material", listOf("detail")).values.single()
        val bad = grown("bad-fixed-height", listOf("detail")).values.single()
        assertEquals("one line at 1.0", 1, bad.first.runs.size)
        assertEquals("one run at 2.0: ${bad.second}", 1, bad.second.runs.size)
        assertTrue(
            "clipped: ${bad.second.tallest} under a whole line's ${good.second.runs.first()}",
            bad.second.tallest < 0.9 * good.second.runs.first(),
        )
        fun as2(i: V05Ink) = kotlin.math.abs(i.widths[0] - good.second.widths[0]) <= 0.01 * good.second.widths[0]
        assertTrue("drawn at 2.0: ${bad.second} against ${good.second}", as2(bad.second))
        assertFalse("its line at 1.0 is not: ${bad.first}", as2(bad.first))
        val box = boundsOf(node("v05-bad-fixed-height-detail")).height()
        assertTrue("its box is 20 dp: $box", kotlin.math.abs(box - 20 * density) <= 2)
        // good-material's detail's node at 2.0, which grows with its text, is not.
        val goodBox = good.second.box!!.height()
        assertFalse("good-material's detail's node at 2.0: $goodBox", kotlin.math.abs(goodBox - 20 * density) <= 2)
    }

    /**
     * Cut: the title and the subtitle one line each at 2.0. Drawn at 2.0:
     * its title in good-cupertino's title band (whose neighbour fails it in
     * good-cupertino's test); its own tile at 1.0, also two lines, is not.
     */
    @Test
    fun badTileTheSubtitleIsOneLineAt200Percent() = withBaseline {
        val good = grown("good-cupertino", listOf("tile")).values.single()
        assertTrue("good-cupertino wraps: ${good.second}", good.second.runs.size >= 3)
        val bad = grown("bad-tile", listOf("tile")).values.single()
        assertEquals("title and subtitle, one line each at 2.0: ${bad.second}", 2, bad.second.runs.size)
        val (lo, hi) = ANDROID_BANDS.getValue("good-cupertino title")
        fun title(i: V05Ink) = measured(i.widths[0].toDouble() / bad.first.widths[0], "bad-tile's title in $i")
        assertTrue("its title drawn at 2.0: ${title(bad.second)} in $lo..$hi", title(bad.second) in lo..hi)
        assertFalse("its title at 1.0 is not", title(bad.first) in lo..hi)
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
