// L3 (tree and pixels) and L4 (TalkBack walk) for V03 Dark and light themes
// on Android. Spec: docs/specs/V03-dark-light-themes.md, section 6.
//
// Light and dark are the device's own setting, `cmd uimode night yes/no`
// from the test's shell, which the app's MaterialApp follows with
// `themeMode` at its default (inNight): the setting is read first, each
// change is asserted to have taken before anything is read, and the value
// read is put back afterwards, whatever happens, and asserted to be back,
// also when the test failed (the failure then carries it). A change while
// the example is open is the same setting changed with the example on the
// screen; the witness that the app was told is the page's colour turning to
// the mode's, which is not what is measured, and then the screen settling.
//
// Every contrast is read from UiAutomation.takeScreenshot, at the
// emulator's own pixel ratio, never from the theme, with V01's text measure
// (textContrast, copied from V01ColourContrastTest.kt on the V01 branch,
// with the threshold the widget tests have) and the widget tests' picture
// measure (pictureContrast). Lengths the widget tests give in physical
// pixels at a pixel ratio of 3 are given here in logical pixels (dp) and
// multiplied by the emulator's density.
//
// Where this file departs from the widget tests:
//
// - A text that is a node of its own (every text here but the Cupertino
//   tiles' titles) is measured on the node's bounds, the paragraph's
//   rectangle, as in the widget tests. A tile's title is merged into the
//   tile's node, so its box is what is drawn in the tile (pieces, V01's):
//   the one piece, 2 pixels larger on every side.
// - A section's colour is the pixel 4 dp above its text and 2 dp right of
//   the text's left edge, inside the section's 12 dp of padding (the widget
//   tests take 2 dp inside the section's own rectangle, which has no node).
// - Colours the widget tests compare exactly are compared within 2 in each
//   channel.
// - A screenshot is read once two screenshots 300 ms apart are the same, by
//   12 in every channel, in the example's part of the screen: the theme's
//   change is animated (200 ms), and no V03 example has anything that moves.
// - The TalkBack walk is made in light mode, set and put back as above.
//
// Each assertion names the criterion and the threshold it applies: 1.4.3,
// 4.5:1 for text (no text here is large); 1.4.11, 3:1 for the picture,
// which is the only thing that shows the file was uploaded.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import kotlin.math.roundToInt
import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val TAG = "V03"

/** Each example's title, as the app shows it in the app bar. */
private val TITLES = mapOf(
    "good-material" to "Text in the theme's colours",
    "good-cupertino" to "Cupertino colour resolved",
    "good-tinted-image" to "Picture in the theme's colour",
    "good-section-theme" to "Section theme that keeps the mode",
    "bad-hard-coded" to "Text in a fixed colour",
    "bad-unresolved" to "Cupertino colour not resolved",
    "bad-image" to "Picture drawn for a light page",
    "bad-forced-light" to "Section theme fixed to light",
    "bad-half-theme" to "Section theme Cupertino ignores",
)

/**
 * Each example's parts after its "Example" heading, in order: the part's
 * name in its test identifier, and its name as the node gives it.
 */
private val PARTS = mapOf(
    "good-material" to listOf("status" to "Your files are backed up.", "time" to "Last backup: today"),
    "bad-hard-coded" to listOf("status" to "Your files are backed up.", "time" to "Last backup: today"),
    "good-cupertino" to listOf("tile" to "Wi-Fi", "line" to "Connected to Home."),
    "bad-unresolved" to listOf("tile" to "Wi-Fi", "line" to "Connected to Home."),
    "good-tinted-image" to listOf("picture" to "Uploaded", "file" to "report.pdf"),
    "bad-image" to listOf("picture" to "Uploaded", "file" to "report.pdf"),
    "good-section-theme" to listOf("text" to "Teal section", "tile" to "Wi-Fi"),
    "bad-forced-light" to listOf("text" to "Teal section"),
    "bad-half-theme" to listOf("text" to "Teal section", "tile" to "Wi-Fi"),
)

// --- Pixels (V01's) ---------------------------------------------------------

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

/** A screenshot's pixels as 0xRRGGBB, row by row. */
private class V03Shot(val width: Int, val height: Int, private val px: IntArray) {
    constructor(b: Bitmap) : this(b.width, b.height, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })

    /**
     * The pixel at ([x], [y]); throws for one outside the screenshot: the
     * pixels are one flat array, so an x past the right edge would otherwise
     * read the next row's pixel.
     */
    fun at(x: Int, y: Int): Int {
        require(x in 0 until width && y in 0 until height) { "the pixel ($x, $y) is outside the $width by $height screenshot" }
        return px[y * width + x] and 0xFFFFFF
    }

    /**
     * Throws unless the rectangle from ([l], [t]) to ([r], [b]), both corners
     * included, is not empty and wholly inside the screenshot: checked before
     * a measure reads any of it.
     */
    fun requireInside(l: Int, t: Int, r: Int, b: Int, what: String) =
        require(l <= r && t <= b && l >= 0 && t >= 0 && r < width && b < height) {
            "$what, ($l, $t) to ($r, $b), is not inside the $width by $height screenshot"
        }
}

/** What the text or picture measure found. */
private class V03Text(val colour: Int, val lowest: Double, val under: Int, val textPixels: Int, val core: Int) {
    override fun toString() =
        "${hex(colour)}, lowest ${f2(lowest)}:1 over ${hex(under)} ($core of $textPixels pixels that colour)"
}

/**
 * V01's text measure (the widget tests' _textContrast). [box] is the text's
 * box in screenshot pixels. For each column the colours round the text are
 * the pixels 6 above the box and 6 below it; a pixel of the box that differs
 * from both by more than [over] (12) in some channel is a text pixel; the
 * text's colour is the commonest text pixel (exact colour); and the
 * contrast is the lowest, over every column with a pixel of exactly that
 * colour, of the text's colour against either colour round it there. More
 * than 20 text pixels are required. bad-half-theme's white title, 11 from
 * its light section in a channel, is measured with [over] at 2 (the spec,
 * section 6).
 */
private fun textContrast(s: V03Shot, box: Rect, over: Int = 12): V03Text {
    val l = box.left; val r = box.right - 1; val t = box.top; val b = box.bottom - 1
    val above = t - 6; val below = b + 6
    // The whole box and the rows round it, every column, before any read.
    s.requireInside(l, above, r, below, "the text box $box with the rows 6 above and below it")
    val counts = LinkedHashMap<Int, Int>()
    var textPixels = 0
    for (x in l..r) {
        val up = s.at(x, above); val down = s.at(x, below)
        for (y in t..b) {
            val c = s.at(x, y)
            if (diff(c, up) > over && diff(c, down) > over) {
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
    return V03Text(colour, lowest, under, textPixels, most)
}

/**
 * The widget tests' picture measure (_picture): the picture's colour is the
 * commonest colour in [box] that differs by more than 12 in some channel
 * from the colour round it, the pixel 6 to its left at its vertical middle;
 * its contrast is against that colour. More than 20 such pixels are
 * required.
 */
private fun pictureContrast(s: V03Shot, box: Rect): V03Text {
    // The pixel round the picture and the whole box, before any read.
    val rx = box.left - 6; val ry = box.centerY()
    s.requireInside(rx, ry, rx, ry, "the pixel round the picture")
    s.requireInside(box.left, box.top, box.right - 1, box.bottom - 1, "the picture box $box")
    val round = s.at(rx, ry)
    val counts = LinkedHashMap<Int, Int>()
    var n = 0
    for (y in box.top until box.bottom) for (x in box.left until box.right) {
        val c = s.at(x, y)
        if (diff(c, round) > 12) { n++; counts[c] = (counts[c] ?: 0) + 1 }
    }
    assertTrue("no picture found in $box: $n pixels", n > 20)
    var colour = 0; var most = -1
    for ((c, k) in counts) if (k > most) { colour = c; most = k }
    return V03Text(colour, ratio(colour, round), round, n, most)
}

/** The commonest colour of [r]. */
private fun commonest(s: V03Shot, r: Rect): Int {
    s.requireInside(r.left, r.top, r.right - 1, r.bottom - 1, "the region $r whose commonest colour is taken")
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most || (n == most && c < colour)) { colour = c; most = n }
    return colour
}

/**
 * V01's pieces: the bounding boxes of the pixels of [region] that differ
 * from [bg] by more than [threshold] in some channel, split where [gap] or
 * more columns in a row have none, left to right.
 */
private fun pieces(s: V03Shot, region: Rect, bg: Int, gap: Int, threshold: Int = 12): List<Rect> {
    s.requireInside(region.left, region.top, region.right - 1, region.bottom - 1, "the region $region searched for pieces")
    val w = region.width(); val h = region.height()
    val on = BooleanArray(w * h)
    for (y in 0 until h) for (x in 0 until w) on[y * w + x] = diff(s.at(region.left + x, region.top + y), bg) > threshold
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

/** The ways each pixel test puts its example in its mode. */
private enum class When(val dark: Boolean) {
    LIGHT(false), DARK(true), TURNED_DARK(true), TURNED_BACK(false);

    val label get() = name.lowercase().replace('_', ' ')
}

@RunWith(AndroidJUnit4::class)
class V03DarkLightThemesTest : TechniqueTest("V03") {
    private val density = inst.targetContext.resources.displayMetrics.density

    /** [n] logical pixels in screenshot pixels. */
    private fun dp(n: Number) = (n.toDouble() * density).roundToInt()

    // --- Opening, waiting, and the device's setting ------------------------

    private fun open(slug: String) {
        openExample(slug, By.desc(TITLES.getValue(slug)), settleMillis = 500)
        scrollToEnd()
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

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    private fun nightMode(): String = shell("cmd uimode night").removePrefix("Night mode:").trim()

    private fun setNight(value: String) {
        shell("cmd uimode night $value")
        waitFor("night mode $value") { nightMode() == value }
    }

    /**
     * Runs [block] with night mode set to [value] first, by the device's own
     * setting. The setting is read first; the change is asserted to have
     * taken before anything is read; the value read is put back afterwards,
     * whatever happens, and asserted to be back. Should that fail after the
     * test failed, it is added to the test's failure, not lost. [block] may
     * change night mode itself ([setNight]): it is put back all the same.
     */
    private fun inNight(value: String, block: () -> Unit) {
        val original = nightMode()
        assertTrue("night mode is one the test can put back: $original", original in listOf("yes", "no", "auto"))
        var failure: Throwable? = null
        try {
            setNight(value)
            assertEquals("night mode took", value, nightMode())
            block()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            shell("cmd uimode night $original")
            val back = try { waitFor("night mode back to $original") { nightMode() == original }; null } catch (e: AssertionError) { e }
            Log.i(TAG, "android night mode put back to ${nightMode()} (was $original)")
            if (back != null) {
                val f = failure
                if (f == null) throw back else f.addSuppressed(back)
            }
        }
    }

    private fun mode(dark: Boolean) = if (dark) "dark" else "light"

    // --- Screenshots -------------------------------------------------------

    /**
     * A screenshot's pixels. Each bitmap is recycled once its pixels are
     * copied (the polling loops below take many: a reviewer of V12 flagged
     * screenshots left to the collector for the emulator's memory).
     */
    private fun shotNow(): V03Shot {
        val b = automation.takeScreenshot()!!
        val readable = if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
        try {
            return V03Shot(readable)
        } finally {
            if (readable !== b) readable.recycle()
            b.recycle()
        }
    }

    /**
     * The "Example" heading's bounds, waiting for it as [waitFor] does: while
     * the theme changes the tree is rebuilt, and a lookup can miss for a
     * moment (the first run: a NoSuchElementException there).
     */
    private fun headingBounds(): Rect {
        var found: Rect? = null
        waitFor("the Example heading") {
            val n = all().firstOrNull { it.name() == "Example" } ?: throw AssertionError("no Example heading in the tree")
            found = Rect().also { n.getBoundsInScreen(it) }
            true
        }
        return found!!
    }

    /** The screen from the "Example" heading down, less the bottom 4%, the system's bar. */
    private fun exampleRegion(): Rect {
        val heading = headingBounds()
        val h = device.displayHeight
        return Rect(0, heading.top, device.displayWidth, h - h / 25)
    }

    /**
     * A screenshot once the example has stopped changing: two screenshots
     * 300 ms apart the same, within 12 in every channel, in [exampleRegion].
     */
    private fun settled(): V03Shot {
        val region = exampleRegion()
        var last = shotNow()
        var changed = -1
        repeat(20) {
            Thread.sleep(300)
            val next = shotNow()
            changed = 0
            // The region whole, not cut to the screenshot: one past its edge is refused.
            val r = region
            next.requireInside(r.left, r.top, r.right - 1, r.bottom - 1, "the example's region")
            for (y in r.top until r.bottom) for (x in r.left until r.right) if (diff(last.at(x, y), next.at(x, y)) > 12) changed++
            last = next
            if (changed == 0) return next
        }
        throw AssertionError("the screen did not settle in $region: $changed pixels changed in the last 300 ms")
    }

    /**
     * The page's colour: the commonest colour of the 8 dp at the screen's
     * left edge level with the "Example" heading, where nothing is drawn.
     */
    private fun pageColour(s: V03Shot): Int {
        val heading = headingBounds()
        return commonest(s, Rect(0, heading.top, dp(8), heading.bottom))
    }

    /**
     * Waits, at most 10 s, for the page to be light ([dark] false) or dark,
     * and then for the screen to settle: the witness that the app was told,
     * which is not what is measured.
     */
    private fun showing(dark: Boolean): V03Shot {
        waitFor("the page drawn ${mode(dark)}", 10_000) {
            val l = luminance(pageColour(shotNow()))
            if (dark) l < 0.05 else l > 0.8
        }
        val s = settled()
        Log.i(TAG, "android page in ${mode(dark)} mode: ${hex(pageColour(s))}")
        return s
    }

    /**
     * Opens [slug] and puts it in [w], inside [inNight]: opened light or
     * dark, or opened light and night mode turned on while it is open (and
     * off again). Returns a settled screenshot of the mode measured.
     */
    private fun inWhen(slug: String, w: When, block: (V03Shot) -> Unit) {
        inNight(if (w == When.DARK) "yes" else "no") {
            open(slug)
            var s = showing(w == When.DARK)
            if (w == When.TURNED_DARK || w == When.TURNED_BACK) {
                setNight("yes")
                assertEquals("night mode took", "yes", nightMode())
                s = showing(true)
            }
            if (w == When.TURNED_BACK) {
                setNight("no")
                assertEquals("night mode took", "no", nightMode())
                s = showing(false)
            }
            block(s)
        }
    }

    private fun forEachWhen(block: (When) -> Unit) {
        for (w in When.values()) block(w)
    }

    /** Fails unless [r] is wholly on the screen. */
    private fun onScreen(what: String, r: Rect) =
        assertTrue("$what is wholly on the screen: $r",
            r.top >= 0 && r.left >= 0 && r.right <= device.displayWidth && r.bottom <= device.displayHeight)

    /** The text measure on the node [id]'s bounds, logged. */
    private fun textOf(s: V03Shot, slug: String, w: When, id: String, over: Int = 12): V03Text {
        val box = bounds(id)
        onScreen(id, box.grown(7))
        val m = textContrast(s, box, over)
        Log.i(TAG, "android $slug ${w.label} $id: text $m")
        return m
    }

    /** The text measure on the one piece drawn in the tile [id], 2 pixels larger on every side. */
    private fun tileTitle(s: V03Shot, slug: String, w: When, id: String, over: Int = 12): V03Text {
        val tile = bounds(id)
        val inside = Rect(tile.left + dp(2), tile.top + dp(2), tile.right - dp(2), tile.bottom - dp(2))
        val ps = pieces(s, inside, commonest(s, inside), dp(8), threshold = over)
        assertEquals("$id: one piece drawn in the tile: $ps", 1, ps.size)
        val box = ps.single().grown(2)
        onScreen(id, box.grown(7))
        val m = textContrast(s, box, over)
        Log.i(TAG, "android $slug ${w.label} $id title: text $m")
        return m
    }

    private fun assertText(what: String, m: V03Text) =
        assertTrue("1.4.3, text 4.5:1 or more: $what: $m", m.lowest >= 4.5)

    private fun assertTextFails(what: String, m: V03Text) {
        assertTrue("1.4.3, under 4.5:1: $what: $m", m.lowest < 4.5)
        assertTrue("$what is drawn: $m", m.lowest > 1.0)
    }

    /** A section's colour: 4 dp above its text [id] and 2 dp right of the text's left edge. */
    private fun sectionColour(s: V03Shot, id: String): Int {
        val text = bounds(id)
        return s.at(text.left + dp(2), text.top - dp(4))
    }

    // --- Tests -------------------------------------------------------------

    @Test
    fun theMeasureGivesWcagsRatiosForKnownPairs() {
        assertEquals(21.0, ratio(0x000000, 0xFFFFFF), 0.01)
        assertEquals(4.54, ratio(0x767676, 0xFFFFFF), 0.01)
        assertEquals(3.03, ratio(0x949494, 0xFFFFFF), 0.01)
        assertEquals(1.0, ratio(0xFFFFFF, 0xFFFFFF), 0.0)
    }

    /**
     * The first Codex review of pull request 225 (on the web's measures; the
     * same shape here): the pixels are one flat array, so a box past the
     * right edge would read the next row's pixels. Every read and every box
     * is checked.
     */
    @Test
    fun noMeasureReadsOutsideTheScreenshot() {
        // 60 by 40: white, black at the start of every row (what a wrapped
        // read would find), and a black bar inside (x 20 to 39, y 15 to 24).
        val w = 60; val h = 40
        val px = IntArray(w * h) { 0xFFFFFF }
        for (y in 0 until h) for (x in 0 until 12) px[y * w + x] = 0x000000
        for (y in 15 until 25) for (x in 20 until 40) px[y * w + x] = 0x000000
        val s = V03Shot(w, h, px)
        for ((x, y) in listOf(-1 to 0, 0 to -1, w to 0, 0 to h, 60 to 12)) {
            assertThrows("at($x, $y)", IllegalArgumentException::class.java) { s.at(x, y) }
        }
        assertEquals(0x000000, s.at(0, 0))
        assertEquals(0xFFFFFF, s.at(w - 1, h - 1))
        val cases = linkedMapOf<String, () -> Any>(
            "a picture box wrapping past the right edge" to { pictureContrast(s, Rect(55, 12, 70, 18)) },
            "a text box wholly past the right edge" to { textContrast(s, Rect(65, 15, 80, 25)) },
            "a text box one past the right edge" to { textContrast(s, Rect(18, 13, w + 1, 27)) },
            "a text box one past the left edge" to { textContrast(s, Rect(-1, 13, 42, 27)) },
            "a text box whose row above is above the top" to { textContrast(s, Rect(18, 5, 42, 27)) },
            "a text box whose row below is below the bottom" to { textContrast(s, Rect(18, 13, 42, 35)) },
            "a picture box one past the right edge" to { pictureContrast(s, Rect(18, 13, w + 1, 27)) },
            "a picture box one past the bottom" to { pictureContrast(s, Rect(18, 13, 42, h + 1)) },
            "a picture box above the top" to { pictureContrast(s, Rect(18, -1, 42, 27)) },
            "a picture whose pixel round it is left of the screenshot" to { pictureContrast(s, Rect(5, 13, 42, 27)) },
            "the commonest colour past the right edge" to { commonest(s, Rect(50, 10, w + 1, 20)) },
            "pieces past the bottom" to { pieces(s, Rect(10, 30, 50, h + 1), 0xFFFFFF, 8) },
            "an empty box" to { textContrast(s, Rect(30, 15, 20, 25)) },
        )
        for ((what, measure) in cases) {
            assertThrows(what, IllegalArgumentException::class.java) { measure() }
        }
        assertEquals(21.0, textContrast(s, Rect(18, 13, 42, 27)).lowest, 0.01)
        assertEquals(21.0, pictureContrast(s, Rect(18, 13, 42, 27)).lowest, 0.01)
    }

    /**
     * Each example's parts after its "Example" heading, in order, light and
     * dark: one node each with its test identifier, its name, and its
     * class, none clickable; the same in both modes. A colour is not in the
     * tree.
     */
    @Test
    fun everyExampleHasItsNodesInBothModes() {
        for (dark in listOf(false, true)) {
            inNight(if (dark) "yes" else "no") {
                for ((slug, parts) in PARTS) {
                    open(slug)
                    showing(dark)
                    val ids = all().mapNotNull { it.viewIdResourceName }.filter { it.startsWith("v03-$slug-") }
                    assertEquals("$slug (${mode(dark)}): the parts, in order", parts.map { "v03-$slug-${it.first}" }, ids)
                    for ((part, name) in parts) {
                        val n = nodeNow("v03-$slug-$part")
                        Log.i(TAG, "android ${mode(dark)} $slug $part: ${n.type()} \"${n.name()}\" clickable=${n.isClickable}")
                        assertEquals("$slug $part's name", name, n.name())
                        val want = if (part == "picture") "android.widget.ImageView" else "android.view.View"
                        assertEquals("$slug $part's class", want, n.type())
                        assertTrue("$slug $part is not clickable", !n.isClickable && !n.hasClickAction())
                    }
                }
            }
        }
    }

    @Test
    fun goodMaterialBothLinesAt45To1InEveryMode() = forEachWhen { w ->
        val slug = "good-material"
        inWhen(slug, w) { s ->
            for (part in listOf("status", "time")) assertText(part, textOf(s, slug, w, "v03-$slug-$part"))
        }
    }

    @Test
    fun badHardCodedTheFirstLineIsUnder45To1InDarkMode() = forEachWhen { w ->
        val slug = "bad-hard-coded"
        inWhen(slug, w) { s ->
            val status = textOf(s, slug, w, "v03-$slug-status")
            if (w.dark) assertTextFails("status", status) else assertText("status", status)
            assertTrue("the line is dark in both modes: $status", luminance(status.colour) < 0.02)
            assertText("time", textOf(s, slug, w, "v03-$slug-time"))
        }
    }

    @Test
    fun goodCupertinoTheTileAndTheLineAt45To1InEveryMode() = forEachWhen { w ->
        val slug = "good-cupertino"
        inWhen(slug, w) { s ->
            assertText("tile", tileTitle(s, slug, w, "v03-$slug-tile"))
            assertText("line", textOf(s, slug, w, "v03-$slug-line"))
        }
    }

    @Test
    fun badUnresolvedTheLineIsUnder45To1InDarkMode() = forEachWhen { w ->
        val slug = "bad-unresolved"
        inWhen(slug, w) { s ->
            val line = textOf(s, slug, w, "v03-$slug-line")
            assertTrue("label's light colour, black: $line", diff(line.colour, 0x000000) <= 2)
            if (w.dark) assertTextFails("line", line) else assertText("line", line)
            assertText("tile", tileTitle(s, slug, w, "v03-$slug-tile"))
        }
    }

    @Test
    fun goodTintedImageThePictureAt3To1InEveryMode() = forEachWhen { w ->
        val slug = "good-tinted-image"
        inWhen(slug, w) { s ->
            val p = pictureContrast(s, bounds("v03-$slug-picture"))
            Log.i(TAG, "android $slug ${w.label} picture: $p")
            assertTrue("1.4.11, 3:1 or more: the picture: $p", p.lowest >= 3)
            assertText("file", textOf(s, slug, w, "v03-$slug-file"))
        }
    }

    @Test
    fun badImageThePictureIsUnder3To1InDarkMode() = forEachWhen { w ->
        val slug = "bad-image"
        inWhen(slug, w) { s ->
            val p = pictureContrast(s, bounds("v03-$slug-picture"))
            Log.i(TAG, "android $slug ${w.label} picture: $p")
            assertTrue("the picture's own black: $p", diff(p.colour, 0x000000) <= 2)
            if (w.dark) assertTrue("1.4.11, under 3:1: the picture: $p", p.lowest < 3)
            else assertTrue("1.4.11, 3:1 or more: the picture: $p", p.lowest >= 3)
            assertText("file", textOf(s, slug, w, "v03-$slug-file"))
        }
    }

    @Test
    fun goodSectionThemeTheSectionFollowsTheMode() = forEachWhen { w ->
        val slug = "good-section-theme"
        inWhen(slug, w) { s ->
            val section = sectionColour(s, "v03-$slug-text")
            Log.i(TAG, "android $slug ${w.label} section ${hex(section)}")
            assertEquals("the section is ${hex(section)}", w.dark, luminance(section) < 0.05)
            val text = textOf(s, slug, w, "v03-$slug-text")
            assertTrue("measured on the section: $text", diff(text.under, section) <= 2)
            assertText("text", text)
            val tile = tileTitle(s, slug, w, "v03-$slug-tile")
            assertTrue("measured on the section: $tile", diff(tile.under, section) <= 2)
            assertText("tile", tile)
        }
    }

    @Test
    fun badForcedLightTheSectionStaysLight() = forEachWhen { w ->
        val slug = "bad-forced-light"
        inWhen(slug, w) { s ->
            val section = sectionColour(s, "v03-$slug-text")
            Log.i(TAG, "android $slug ${w.label} section ${hex(section)}")
            assertTrue("the section is light: ${hex(section)}", luminance(section) > 0.8)
            val text = textOf(s, slug, w, "v03-$slug-text")
            assertTrue("measured on the section: $text", diff(text.under, section) <= 2)
            assertText("text", text)
        }
    }

    @Test
    fun badHalfThemeTheTileIsWhiteOnTheLightSectionInDarkMode() = forEachWhen { w ->
        val slug = "bad-half-theme"
        inWhen(slug, w) { s ->
            val section = sectionColour(s, "v03-$slug-text")
            assertTrue("the section is light: ${hex(section)}", luminance(section) > 0.8)
            val tile = tileTitle(s, slug, w, "v03-$slug-tile", over = 2)
            assertTrue("measured on the section: $tile", diff(tile.under, section) <= 2)
            if (w.dark) {
                assertTrue("label's dark colour, white: $tile", diff(tile.colour, 0xFFFFFF) <= 2)
                assertTextFails("tile", tile)
            } else {
                assertText("tile", tile)
            }
            assertText("text", textOf(s, slug, w, "v03-$slug-text"))
        }
    }

    /**
     * L4. TalkBack focus on each part of each example in turn, five seconds
     * each, in light mode throughout, as the method in tool/techniques says:
     * set, asserted, and put back ([inNight]). The rows are in
     * tool/techniques/v03_dark_light_themes.py.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val walk: List<Pair<String, List<Stop>>> = PARTS.map { (slug, parts) ->
            slug to parts.map { (part, _) -> Stop("v03-$slug-$part") { node("v03-$slug-$part") } }
        }
        // Night mode set no and read back (inNight), and each example shown
        // light by the rendered page (showing(false), a witness other than the
        // setting) before TalkBack is moved over it, so that the transcript's
        // "light mode" is what the app drew.
        inNight("no") {
            talkBackWalk(walk, open = { slug -> open(slug); showing(false) }, dwellMillis = { 5_000 })
        }
    }

    /**
     * The negative control of the light witness the TalkBack walk uses: with
     * night mode on, the page is drawn dark, and showing(false) fails; with
     * it off, it holds. So a walk of an app drawn dark could not be
     * transcribed as light.
     */
    @Test
    fun theLightWitnessFailsOnAPageDrawnDark() {
        inNight("yes") {
            open("good-material")
            showing(true)
            val wrong = try { showing(false); null } catch (e: AssertionError) { e }
            assertTrue("showing(false) fails on a page drawn dark", wrong != null)
            Log.i(TAG, "android light witness on a dark page: ${wrong?.message}")
        }
        inNight("no") {
            open("good-material")
            showing(false)
        }
    }
}
