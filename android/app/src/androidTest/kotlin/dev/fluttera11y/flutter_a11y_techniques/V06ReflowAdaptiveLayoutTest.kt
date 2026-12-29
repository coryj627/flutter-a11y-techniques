// L3 (tree and pixels) and L4 (TalkBack walk) for V06 Reflow and adaptive
// layout on Android. Spec: docs/specs/V06-reflow-adaptive-layout.md,
// section 6.
//
// Every test of an example runs at 320 by 640 dp, WCAG 1.4.10's width, but
// goodScrollingTableHasNoButtonsWhereItFits, at 480 by 640: the screen is set
// to 320 by 640 pixels at 160 dpi from the test's shell (`wm size`, `wm
// density`), whatever the emulator's own size, as CI's emulator already is.
// The size and density overrides are read first; each change is asserted
// to have taken, by the window manager's own reading (its override, or its
// physical value where it keeps none: it keeps none when the value asked
// for is the screen's own, as on CI) and by the app's (the screen's width
// the device reports, 320 pixels, at a density of 1.0); and the overrides
// read are put back afterwards, whatever happens, and asserted to be back,
// also when the test failed (the failure then carries it) (`narrow`).
//
// What each test reads:
// - The tree: each node's test identifier, name, class, and bounds on the
//   screen, which the app's layout sets.
// - Pixels: `UiAutomation.takeScreenshot`, each bitmap recycled once its
//   pixels are copied. The one pixel measure, `inkAtRightEdge`, counts the
//   pixels of the screen's last two columns, over a band of rows, that
//   differ from the page's colour by more than 12 in a channel: something
//   drawn up to the edge and cut there. The emulator's screenshots have a
//   green frame two pixels wide round the whole screen, drawn over the app;
//   the columns just inside it are measured (`frameAtRight`, which finds it
//   in a band of rows below the example where only the page is drawn). The band and the columns are checked
//   to lie inside the screenshot first, and a read outside it throws.
//
// No Android setting changes text spacing (V12 measured the overrides null
// on Android), so the 1.4.12 examples are shown here at the platform's
// spacing only: both paragraphs whole.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val TAG = "V06"

/** Each example's title, as the app shows it in the app bar. */
private val TITLES = mapOf(
    "good-wrap" to "Tags that wrap",
    "good-expanded" to "Line that wraps beside an icon",
    "good-scrolling-table" to "Table that scrolls sideways",
    "good-navigation-by-width" to "Navigation chosen by width",
    "good-text-spacing" to "Paragraph that grows",
    "bad-scroll-row" to "Tags in a sideways scroll",
    "bad-fixed-width" to "Line with a fixed width",
    "bad-extended-rail" to "Rail that is always wide",
    "bad-fixed-height" to "Paragraph of fixed height",
)

private val TAGS = listOf("Vegan", "No nuts", "Organic", "Low salt", "Low fat")
private const val LINE = "Your order ships on Monday and arrives in three days."
private val PAGES = listOf(
    "Home: your recent orders and the items you saved.",
    "Search: find a product by its name or number.",
    "Profile: your address and your payment details.",
)
private val DESTINATIONS = listOf("Home", "Search", "Profile")
private const val PARAGRAPH = "Delivery is free on orders over 20 pounds. Orders placed by noon ship today."
private val HEADERS = listOf("Item", "Qty", "Price", "Total")
private val ROWS = listOf(listOf("Apples", "3", "0.50", "1.50"), listOf("Pears", "2", "0.75", "1.50"))

/** The buttons under the table where it does not fit: the part, and its name. */
private val SCROLL_BUTTONS = listOf("scroll-left" to "Scroll left", "scroll-right" to "Scroll right")

/** A destination's name on Android: its label and its place ("Home\nTab 1 of 3"). */
private fun destination(i: Int) = "${DESTINATIONS[i]}\nTab ${i + 1} of 3"

/**
 * Each example's parts with a test identifier, in order: the part's name in
 * its identifier, and its name as the node gives it.
 */
private val PARTS: Map<String, List<Pair<String, String>>> = mapOf(
    "good-wrap" to TAGS.mapIndexed { i, t -> "tag-${i + 1}" to t },
    "bad-scroll-row" to TAGS.mapIndexed { i, t -> "tag-${i + 1}" to t },
    "good-expanded" to listOf("line" to LINE),
    "bad-fixed-width" to listOf("line" to LINE),
    "good-scrolling-table" to HEADERS.mapIndexed { c, h -> "h${c + 1}" to h } +
        ROWS.flatMapIndexed { r, row -> row.mapIndexed { c, v -> "r${r + 1}c${c + 1}" to v } } + SCROLL_BUTTONS,
    "good-navigation-by-width" to listOf("page" to PAGES[0]),
    "bad-extended-rail" to listOf("page" to PAGES[0]),
    "good-text-spacing" to listOf("paragraph" to PARAGRAPH),
    "bad-fixed-height" to listOf("paragraph" to PARAGRAPH),
)

// --- Pixels -----------------------------------------------------------------

/** The largest difference between two colours in any channel. */
private fun diff(a: Int, b: Int) = maxOf(
    Math.abs(((a shr 16) and 255) - ((b shr 16) and 255)),
    Math.abs(((a shr 8) and 255) - ((b shr 8) and 255)),
    Math.abs((a and 255) - (b and 255)))

private fun hex(c: Int) = String.format("#%06X", c and 0xFFFFFF)

/** A screenshot's pixels as 0xRRGGBB. A read outside it throws. */
internal class V06Shot(val width: Int, val height: Int, private val px: IntArray) {
    init {
        require(width > 0 && height > 0 && px.size == width * height) { "a screenshot of ${width}x$height with ${px.size} pixels" }
    }

    fun at(x: Int, y: Int): Int {
        if (x < 0 || y < 0 || x >= width || y >= height) {
            throw IllegalArgumentException("pixel ($x, $y) is outside the ${width}x$height screenshot")
        }
        return px[y * width + x] and 0xFFFFFF
    }

    /**
     * Whether [other] has the same size and every pixel the same, but in a
     * margin of 4 round the edge, where the emulator draws its frame over
     * the app (its shade may change; the app's own pixels must not).
     */
    fun same(other: V06Shot): Boolean {
        if (width != other.width || height != other.height) return false
        for (y in 4 until height - 4) for (x in 4 until width - 4) if (px[y * width + x] != other.px[y * width + x]) return false
        return true
    }

    companion object {
        /**
         * The pixels of [b], which must be ARGB_8888 (a hardware bitmap is
         * copied to it first, by the caller): any other config throws,
         * never read another way.
         */
        fun of(b: Bitmap): V06Shot {
            require(b.config == Bitmap.Config.ARGB_8888) { "a screenshot bitmap of config ${b.config}, not ARGB_8888" }
            return V06Shot(b.width, b.height, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })
        }
    }
}

/** The commonest colour of [r], which must lie inside the screenshot and not be empty: one that does not is refused, never clipped. */
private fun commonest(s: V06Shot, r: Rect): Int {
    require(r.left >= 0 && r.top >= 0 && r.right <= s.width && r.bottom <= s.height && r.left < r.right && r.top < r.bottom) { "rect $r is outside the ${s.width}x${s.height} screenshot, or empty" }
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most || (n == most && c < colour)) { colour = c; most = n }
    return colour
}

/** The app's page colour in light appearance (Material 3's surface for the app's seed). */
private const val LIGHT_PAGE = 0xFBF8FF

/**
 * A `wm size` or `wm density` reading: its physical value and its
 * override, each null where the output has no such line.
 */
private data class V06Wm(val physical: String?, val override: String?) {
    /**
     * What the screen is now: the override where there is one, else the
     * physical value; null if neither was read, which no witness passes.
     * Android keeps no override when the one asked for equals the physical
     * value (measured: on an emulator of 1080x2424 at 420, `wm size
     * 1080x2424` and `wm density 420` leave only the "Physical" lines), as
     * on CI's emulator, 320x640 at 160 already; so an override alone is no
     * reading of the screen.
     */
    val effective: String? get() = override ?: physical
}

/** [V06Wm] from the output of `wm size` or `wm density`. */
private fun v06WmReading(output: String): V06Wm {
    val lines = output.lines().map { it.trim() }
    fun value(prefix: String) = lines.firstOrNull { it.startsWith(prefix) }?.substringAfter(":")?.trim()?.takeIf { it.isNotEmpty() }
    return V06Wm(value("Physical"), value("Override"))
}

/**
 * The reading of `wm size` or `wm density` ([what]) taken before anything
 * is changed, which the put-back rests on: valid only with a "Physical"
 * line (alone, or with an "Override" line). Any other reply is unreadable
 * and throws IllegalStateException, so nothing is changed: an empty one
 * (`wm`'s errors go to stderr with status 255, measured on V07, and
 * `UiDevice.executeShellCommand` returns only stdout, so an error reads as
 * empty), error text, or a "Physical" line with no value. Taken as no
 * override, such a reply would have the put-back reset, and lose, an
 * override that was there.
 */
private fun v06WmSnapshot(what: String, output: String): V06Wm {
    val r = v06WmReading(output)
    check(r.physical != null) {
        "wm $what is unreadable (${if (output.isBlank()) "an empty reply" else "\"${output.trim()}\""}): the screen is left as it is"
    }
    return r
}

/**
 * How a clean-up ends, given the test's [failure] (null if it passed) and
 * the clean-up's own failures ([cleanup]), called last in a `finally`:
 * - no clean-up failure: it returns, and the test's failure, if any, goes
 *   on as it was;
 * - the test passed: the first clean-up failure is thrown, the rest
 *   suppressed in it;
 * - the test failed: the clean-up failures are added to its failure, which
 *   goes on, so the original is never replaced; but where it is an
 *   assumption, which JUnit reports as a skip, ignoring what is suppressed
 *   in it, the clean-up failure is thrown as a failure instead, with the
 *   assumption and the rest suppressed in it.
 */
private fun v06Surface(failure: Throwable?, cleanup: List<Throwable>) {
    if (cleanup.isEmpty()) return
    when (failure) {
        null -> throw cleanup.first().also { e -> cleanup.drop(1).forEach(e::addSuppressed) }
        // Both named for the reader; the first is a subclass of the second, so either alone matches the same.
        is org.junit.AssumptionViolatedException, is org.junit.internal.AssumptionViolatedException ->
            throw AssertionError("the clean-up failed after an assumption skipped the test (${failure.message}): ${cleanup.first().message}", cleanup.first())
                .also { e -> e.addSuppressed(failure); cleanup.drop(1).forEach(e::addSuppressed) }
        else -> cleanup.forEach(failure::addSuppressed)
    }
}

/**
 * Whether the screen is the one the tests claim, 320 by 640 dp at a density
 * of 1.0: `wm`'s effective size and density ([V06Wm.effective]) read 320x640
 * and 160, and the display the device reports is 320 by 640 pixels and 320
 * by 640 dp. The controls refuse the neighbouring states (375 wide, the
 * emulator's own size and density, 160 dpi with another size, nothing
 * read).
 */
private fun screenIs320x640(size: String?, density: String?, px: Pair<Int, Int>, dp: Pair<Int, Int>) =
    size == "320x640" && density == "160" && px == (320 to 640) && dp == (320 to 640)

/**
 * How many of the screenshot's last columns, at most four, are a frame
 * drawn over the app, not by it: columns unlike [page] (by more than 12 in
 * some channel) in every row of a reference band, [refTop] to [refBottom]
 * (exclusive), where the app draws only the page. On the emulator a green
 * frame two pixels wide is drawn round the whole screen in the tests'
 * screenshots (`docs/evidence/probes/v06/android_*.png`); its shade varies
 * along its length, so it is found by its unlikeness to the page, not by
 * one colour. The band must lie inside the screenshot.
 */
private fun frameAtRight(s: V06Shot, page: Int, refTop: Int, refBottom: Int): Int {
    require(refTop >= 0 && refBottom <= s.height && refTop < refBottom) { "reference band $refTop..$refBottom is outside the ${s.width}x${s.height} screenshot, or empty" }
    var n = 0
    while (n < 4) {
        val x = s.width - 1 - n
        if ((refTop until refBottom).any { diff(s.at(x, it), page) <= 12 }) break
        n++
    }
    return n
}

/**
 * The pixels of the screenshot's last two columns inside the frame
 * ([frameAtRight], over the reference band [refTop] to [refBottom]), over
 * the rows [top] to [bottom] (exclusive), that differ from [page] by more
 * than 12 in some channel: something drawn up to the screen's right edge.
 * Both bands must lie inside the screenshot.
 */
private fun inkAtRightEdge(s: V06Shot, top: Int, bottom: Int, page: Int, refTop: Int, refBottom: Int): Int {
    require(top >= 0 && bottom <= s.height && top < bottom) { "band $top..$bottom is outside the ${s.width}x${s.height} screenshot, or empty" }
    val right = s.width - frameAtRight(s, page, refTop, refBottom)
    var n = 0
    for (y in top until bottom) for (x in right - 2 until right) if (diff(s.at(x, y), page) > 12) n++
    return n
}

@RunWith(AndroidJUnit4::class)
class V06ReflowAdaptiveLayoutTest : TechniqueTest("V06") {

    // --- The screen's size --------------------------------------------------

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    /** What `wm` reports for "size" or "density", through [run]: its physical value and its override. */
    private fun wm(what: String, run: (String) -> String = ::shell): V06Wm = v06WmReading(run("wm $what"))

    /**
     * What the screen reads now: `wm`'s effective size and density (the
     * override, or the physical value where there is none), its overrides,
     * and the display's size in pixels and in dp.
     */
    private data class Screen(
        val size: String?, val density: String?,
        val sizeOverride: String?, val densityOverride: String?,
        val px: Pair<Int, Int>, val dp: Pair<Int, Int>,
    )

    private fun screenNow(run: (String) -> String = ::shell): Screen {
        val dp = device.displaySizeDp
        val size = wm("size", run)
        val density = wm("density", run)
        return Screen(size.effective, density.effective, size.override, density.override, device.displayWidth to device.displayHeight, dp.x to dp.y)
    }

    private fun waitFor(what: String, millis: Long = 10_000, ok: () -> Boolean) {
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

    /**
     * Runs [block] with the screen at 320 by 640 pixels at 160 dpi, 320 by
     * 640 dp ([screenIs320x640], on `wm`'s effective values: where the
     * screen is that size already, as CI's emulator is, Android keeps no
     * override, and the physical values are the reading).
     */
    private fun narrow(block: () -> Unit) =
        atScreen("320x640", "160", { screenIs320x640(it.size, it.density, it.px, it.dp) }, block = block)

    /**
     * Runs [block] with `wm`'s size and density set to [size] and
     * [density]. The size and density are read first, and each must be
     * readable ([v06WmSnapshot]): if either is not, it throws before any
     * change, and nothing is put back. The change is asserted to have taken
     * by [taken], on the screen read again until it passes (a reading of
     * nothing never passes); and the overrides read are put back
     * afterwards, whatever happens ("reset" where there was none), the size
     * and the density each on its own with its own read-back (so a throw
     * putting one back still leaves the other put back), and asserted to
     * be back, with the effective values they give. Every clean-up failure
     * is collected and surfaced by [v06Surface]: added to the test's
     * failure, never replacing it, and thrown as a failure where the test
     * passed or an assumption skipped it. Every `wm` command goes through [run], the device's shell but
     * in the controls, which give it replies and record what ran.
     */
    private fun atScreen(size: String, density: String, taken: (Screen) -> Boolean, run: (String) -> String = ::shell, block: () -> Unit) {
        val size0 = v06WmSnapshot("size", run("wm size")).override
        val density0 = v06WmSnapshot("density", run("wm density")).override
        val before = screenNow(run)
        Log.i(TAG, "android screen before: $before")
        var failure: Throwable? = null
        try {
            run("wm size $size")
            run("wm density $density")
            waitFor("the screen at $size, $density dpi") {
                val now = screenNow(run)
                assertTrue("the screen read $now", taken(now))
                true
            }
            Log.i(TAG, "android screen set: ${screenNow(run)}")
            block()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            // The size and the density are put back each on its own, each
            // with its own read-back, so a throw in one still leaves the
            // other put back; every clean-up failure is collected.
            val cleanup = mutableListOf<Throwable>()
            fun guarded(what: String, step: () -> Unit) {
                try {
                    step()
                } catch (t: Throwable) {
                    cleanup += AssertionError("putting the screen's $what back failed: $t", t)
                }
            }
            fun putBack(what: String, override0: String?, effective0: String?) = guarded(what) {
                run(if (override0 == null) "wm $what reset" else "wm $what $override0")
                waitFor("the $what put back to override $override0, reading $effective0") {
                    val now = wm(what, run)
                    now.override == override0 && now.effective != null && now.effective == effective0
                }
            }
            putBack("size", size0, before.size)
            putBack("density", density0, before.density)
            guarded("reading after the put-back") { Log.i(TAG, "android screen put back: ${screenNow(run)} (was $before)") }
            v06Surface(failure, cleanup)
        }
    }

    // --- Opening and reading -------------------------------------------------

    /**
     * The app's nodes, depth first, from the app's own window. With TalkBack
     * running, a system dialog ("Allow Android Accessibility Suite to send
     * you notifications?", seen in the first walk and in S09's probe) can be
     * the active window over the app, so the active window is not where to
     * look. Nothing answers the dialog.
     */
    private fun app(): List<AccessibilityNodeInfo> {
        val pkg = inst.targetContext.packageName
        val root = automation.windows.mapNotNull { it.root }.firstOrNull { it.packageName == pkg }
            ?: automation.rootInActiveWindow
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun collect(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) collect(n.getChild(i))
        }
        collect(root)
        return out
    }

    /**
     * The page's own scroll view: the app's vertical scroll view. The base
     * class's `scrollToEnd` scrolls the first scrollable node, which on an
     * example screen that fits is the example's own sideways scroll view;
     * here only the page is scrolled.
     */
    private fun page() = app().firstOrNull { it.isScrollable && it.type() == "android.widget.ScrollView" }

    /**
     * Opens the example [slug], waiting for its title in any window, and
     * scrolls the page (only the page) to its end, as a person scrolls down
     * to the example.
     */
    private fun open(slug: String) {
        try {
            openExampleInAnyWindow(slug) { it.name() == TITLES.getValue(slug) }
        } catch (e: AssertionError) {
            // With TalkBack on, its notification dialog's task came to the
            // front just after the app's (the first walks' logcat): the
            // windows are logged and the example started once more.
            val windows = automation.windows.map { w ->
                val r = w.root
                "\"${w.title}\" type ${w.type} layer ${w.layer} active ${w.isActive} package ${r?.packageName} children ${r?.childCount}"
            }
            val names = app().map { it.name() }.filter { it.isNotEmpty() }.take(12)
            Log.i(TAG, "android $slug not open; in front: ${device.currentPackageName}; windows: $windows; the app's names: $names")
            openExampleInAnyWindow(slug) { it.name() == TITLES.getValue(slug) }
        }
        Thread.sleep(500)
        for (i in 0 until 8) {
            val p = page() ?: break
            if (!p.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
        }
        device.waitForIdle()
    }

    /**
     * The app's node with the test identifier [id], waiting up to five
     * seconds, and scrolling the page (only the page) to it, forward and
     * then back, if it is not in the tree.
     */
    private fun nodeNow(id: String): AccessibilityNodeInfo {
        fun find() = app().firstOrNull { it.viewIdResourceName == id }
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end) {
            find()?.let { return it }
            Thread.sleep(200)
        }
        for (action in listOf(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD, AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)) {
            for (i in 0 until 8) {
                val p = page() ?: break
                if (!p.performAction(action)) break
                Thread.sleep(500)
                find()?.let { return it }
            }
        }
        throw AssertionError("no node with id $id, even after scrolling the page")
    }

    private fun bounds(n: AccessibilityNodeInfo): Rect = Rect().also { n.getBoundsInScreen(it) }

    private fun bounds(id: String): Rect = bounds(nodeNow(id))

    /** The app's nodes whose name is [name]. */
    private fun allNamed(name: String, all: List<AccessibilityNodeInfo> = app()) = all.filter { it.name() == name }

    /** The app's sideways scroll views: nodes of class HorizontalScrollView. */
    private fun sideways() = app().filter { it.type() == "android.widget.HorizontalScrollView" }

    /**
     * The node of [id] with some width on the screen. A part past the edge
     * of a sideways scroll view is not in the tree, or is there with no
     * width (the probe, at 320 dp): the sideways scroll view is scrolled
     * forward until it is, at most six times; a part below the screen is
     * scrolled to as `node` does.
     */
    private fun part(id: String): AccessibilityNodeInfo {
        fun find() = app().firstOrNull { it.viewIdResourceName == id && bounds(it).width() > 0 }
        find()?.let { return it }
        for (i in 0 until 6) {
            val row = sideways().firstOrNull() ?: break
            if (!row.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
            find()?.let { return it }
        }
        return nodeNow(id)
    }

    /**
     * A screenshot's pixels; the bitmap is recycled once they are copied.
     * With [name], the screenshot is also kept as `v06/<name>.png` in the
     * app's files folder, for the evidence.
     */
    private fun shotNow(name: String? = null): V06Shot {
        val b = automation.takeScreenshot()!!
        val readable = if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
        try {
            if (name != null) {
                val dir = java.io.File(inst.targetContext.filesDir, "v06").also { it.mkdirs() }
                java.io.FileOutputStream(java.io.File(dir, "$name.png")).use { readable.compress(Bitmap.CompressFormat.PNG, 100, it) }
            }
            return V06Shot.of(readable)
        } finally {
            if (readable !== b) readable.recycle()
            b.recycle()
        }
    }

    /** The page's colour level with [band]: the commonest of the 8 pixels at the screen's left edge. */
    private fun pageColour(s: V06Shot, band: Rect) = commonest(s, Rect(0, band.top, 8, band.bottom))

    /**
     * A screenshot of a drawn, settled frame: screenshots are taken until two
     * in a row are the same, pixel for pixel, and the page's colour level
     * with [band] is the light page's ([LIGHT_PAGE]); a screen not drawn yet
     * (CI's emulator gave V02 a black one before the first frame) or still
     * moving is waited for, up to ten seconds, and the test fails with the
     * colour last read. The screenshot is the screen the tests claim, 320
     * by 640 pixels. Kept as [name].
     */
    private fun settledShot(name: String, band: Rect): V06Shot {
        val end = System.currentTimeMillis() + 10_000
        var last: V06Shot? = null
        var colour = -1
        while (System.currentTimeMillis() < end) {
            val s = shotNow()
            assertEquals("the screenshot is the screen, 320 by 640 pixels", 320 to 640, s.width to s.height)
            colour = pageColour(s, band)
            if (colour == LIGHT_PAGE && last?.same(s) == true) {
                val kept = shotNow(name)
                if (kept.same(s)) return kept
            }
            last = s
            Thread.sleep(250)
        }
        throw AssertionError("$name: no settled frame with the light page ${hex(LIGHT_PAGE)} in ten seconds; the page colour last read ${hex(colour)}")
    }

    /**
     * [inkAtRightEdge] over the rows of [band], against the page's colour
     * level with it, on a settled frame ([settledShot]), with a reference
     * band for the frame 40 to 140 pixels below [band], where every example
     * draws only the page (the kept screenshots). Logs the screenshot's
     * size, the frame, and the colours of the two columns measured, the
     * commonest first; keeps the screenshot as [name].
     */
    private fun edgeInk(name: String, band: Rect): Int {
        val s = settledShot(name, band)
        val page = pageColour(s, band)
        val refTop = band.bottom + 40
        val refBottom = band.bottom + 140
        val n = inkAtRightEdge(s, band.top, band.bottom, page, refTop, refBottom)
        val frame = frameAtRight(s, page, refTop, refBottom)
        val colours = HashMap<Int, Int>()
        for (y in band.top until band.bottom) for (x in s.width - frame - 2 until s.width - frame) colours.merge(s.at(x, y), 1, Int::plus)
        val listed = colours.entries.sortedByDescending { it.value }.take(4).joinToString { "${hex(it.key)} x${it.value}" }
        Log.i(TAG, "android $name: screenshot ${s.width}x${s.height}, a frame of $frame columns at the right (rows $refTop to $refBottom); ink at the right edge inside it over $band: $n pixels unlike the page ${hex(page)}; colours there $listed")
        return n
    }

    private fun onScreen(what: String, r: Rect) =
        assertTrue("$what is wholly on the screen: $r",
            r.left >= 0 && r.top >= 0 && r.right <= device.displayWidth && r.bottom <= device.displayHeight)

    // --- Tests ---------------------------------------------------------------

    @Test
    fun theEdgeMeasureFindsInkAtTheEdgeAndRefusesABandOutsideTheScreenshot() {
        // Rows 0 to 3 are the band measured, rows 4 to 7 the reference band.
        val w = 10; val h = 8
        val white = 0xFFFFFF
        val px = IntArray(w * h) { white }
        px[1 * w + 9] = 0x000000
        val s = V06Shot(w, h, px)
        assertEquals("no frame on a plain page", 0, frameAtRight(s, white, 4, 8))
        assertEquals(1, inkAtRightEdge(s, 0, 4, white, 4, 8))
        assertEquals(0, inkAtRightEdge(s, 2, 4, white, 4, 8))
        // A frame two columns wide, its shade varying: it is not ink, and the
        // two columns inside it are measured.
        val framed = IntArray(w * h) { if (it % w >= w - 2) 0xA7D326 + (it / w) else white }
        val f = V06Shot(w, h, framed)
        assertEquals(2, frameAtRight(f, white, 4, 8))
        assertEquals("the frame alone is no ink", 0, inkAtRightEdge(f, 0, 4, white, 4, 8))
        framed[2 * w + 7] = 0x000000
        assertEquals("ink just inside the frame", 1, inkAtRightEdge(V06Shot(w, h, framed), 0, 4, white, 4, 8))
        // Ink at the edge in the band only, not in the reference band, is ink.
        val inked = IntArray(w * h) { if (it % w >= w - 2 && it / w < 4) 0x000000 else white }
        assertEquals(0, frameAtRight(V06Shot(w, h, inked), white, 4, 8))
        assertEquals(8, inkAtRightEdge(V06Shot(w, h, inked), 0, 4, white, 4, 8))
        // A last column like the page in one reference row is not a frame.
        framed[5 * w + 9] = white
        assertEquals(0, frameAtRight(V06Shot(w, h, framed), white, 4, 8))

        // Each control names the guard that must refuse it (its message's
        // start): a band by the band's own check, before any pixel is read,
        // so that losing that check fails here even though a pixel read
        // would refuse it later; a pixel by the accessor's.
        val outside = " is outside the ${w}x$h screenshot"
        for ((what, top, bottom) in listOf(
            Triple("past the bottom", 0, h + 1), Triple("above the top", -1, 2),
            Triple("empty", 2, 2), Triple("upside down", 3, 1),
        )) {
            refused("a band $what", "band $top..$bottom$outside, or empty") { inkAtRightEdge(s, top, bottom, white, 4, 8) }
            refused("a reference band $what", "reference band $top..$bottom$outside, or empty") { frameAtRight(s, white, top, bottom) }
        }
        for ((what, r) in listOf(
            "past the left edge" to Rect(-1, 0, 2, 2), "past the right edge" to Rect(8, 0, w + 1, 2),
            "above the top" to Rect(0, -1, 2, 2), "past the bottom" to Rect(0, 6, 2, h + 1),
            "empty" to Rect(2, 2, 2, 4), "upside down" to Rect(4, 2, 2, 4),
        )) {
            refused("a rect $what", "rect $r$outside, or empty") { commonest(s, r) }
        }
        for ((what, xy) in listOf(
            "past the right edge, which flat indexing would wrap into the next row" to (w to 0),
            "past the left edge" to (-1 to 1), "above the top" to (0 to -1), "past the bottom" to (0 to h),
        )) {
            refused("a read $what", "pixel (${xy.first}, ${xy.second})$outside") { s.at(xy.first, xy.second) }
        }
        // A screenshot narrower than the measure's columns reads past its
        // left edge, and is refused there.
        refused("a screenshot one pixel wide", "pixel (-1, 0) is outside the 1x8 screenshot") {
            inkAtRightEdge(V06Shot(1, h, IntArray(h) { white }), 0, 4, white, 4, 8)
        }
        refused("pixels that are not the size given", "a screenshot of 2x2 with 3 pixels") { V06Shot(2, 2, IntArray(3)) }
        // The bitmap's config: ARGB_8888 is read; any other is refused, never
        // read another way.
        val argb = Bitmap.createBitmap(2, 2, Bitmap.Config.ARGB_8888).apply { eraseColor(0xFF102030.toInt()) }
        assertEquals(0x102030, V06Shot.of(argb).at(1, 1))
        argb.recycle()
        val rgb565 = Bitmap.createBitmap(2, 2, Bitmap.Config.RGB_565)
        refused("a bitmap of another config", "a screenshot bitmap of config RGB_565, not ARGB_8888") { V06Shot.of(rgb565) }
        rgb565.recycle()
    }

    /**
     * The witness of the screen's size refuses the neighbouring states: 375
     * wide (the narrowest iPhone), the emulator's own size and density, 320
     * by 640 at another density, a display in dp that is not 320 by 640, and
     * nothing read from `wm`.
     */
    @Test
    fun theScreenWitnessRefusesTheNeighbouringSizes() {
        assertTrue(screenIs320x640("320x640", "160", 320 to 640, 320 to 640))
        for ((what, args) in listOf(
            "375 wide" to listOf("375x640", "160", 375 to 640, 375 to 640),
            "321 wide" to listOf("321x640", "160", 321 to 640, 321 to 640),
            "the emulator's own" to listOf("1080x2424", "420", 1080 to 2424, 411 to 923),
            "320 by 640 pixels at 320 dpi" to listOf("320x640", "320", 320 to 640, 160 to 320),
            "the overrides read, the display not changed yet" to listOf("320x640", "160", 1080 to 2424, 411 to 923),
            "nothing read from wm, the display 320 by 640" to listOf(null, null, 320 to 640, 320 to 640),
            "no size read from wm" to listOf(null, "160", 320 to 640, 320 to 640),
        )) {
            @Suppress("UNCHECKED_CAST")
            assertTrue(what, !screenIs320x640(args[0] as String?, args[1] as String?, args[2] as Pair<Int, Int>, args[3] as Pair<Int, Int>))
        }
    }

    /**
     * `wm`'s reading: the override where there is one, else the physical
     * value (CI's emulator, asked for its own 320x640 and 160, shows only
     * the "Physical" lines), and nothing where neither line is there.
     */
    @Test
    fun theWmReadingIsTheOverrideElseThePhysicalValue() {
        assertEquals(V06Wm("320x640", null), v06WmReading("Physical size: 320x640"))
        assertEquals("320x640", v06WmReading("Physical size: 320x640\n").effective)
        assertEquals("160", v06WmReading("Physical density: 160").effective)
        assertEquals(V06Wm("1080x2424", "320x640"), v06WmReading("Physical size: 1080x2424\nOverride size: 320x640"))
        assertEquals("320x640", v06WmReading("Physical size: 1080x2424\r\nOverride size: 320x640\r\n").effective)
        assertEquals("160", v06WmReading("Physical density: 420\nOverride density: 160").effective)
        assertEquals("1080x2424", v06WmReading("Physical size: 1080x2424").effective)
        for (nothing in listOf("", "\n", "Error: no display", "Physical size:", "Override size: ")) {
            assertEquals("no reading from \"$nothing\"", null, v06WmReading(nothing).effective)
        }
    }

    /**
     * CI's case, made on any emulator: the size and density asked for are
     * the screen's own (read from `wm`'s physical values), so Android keeps
     * no override. The wait still sees the screen taken, by the physical
     * values; no override is left while it is; and the put-back, from no
     * override or from the one there was, leaves the overrides as found
     * (asserted inside [atScreen]).
     */
    @Test
    fun theScreenWaitSeesTheScreensOwnSizeWithNoOverrideKept() {
        val size = requireNotNull(wm("size").physical) { "wm size read no physical size: ${wm("size")}" }
        val density = requireNotNull(wm("density").physical) { "wm density read no physical density: ${wm("density")}" }
        var seen: Screen? = null
        atScreen(size, density, { it.size == size && it.density == density }) { seen = screenNow() }
        Log.i(TAG, "android screen at its own $size, $density: $seen")
        assertEquals("no size override kept for the screen's own size: $seen", null, seen?.sizeOverride)
        assertEquals("no density override kept for the screen's own density: $seen", null, seen?.densityOverride)
    }

    /**
     * An unreadable first reading of the size or the density (an empty
     * reply, as `wm`'s errors give through the test's shell, or error text)
     * stops [atScreen] before any change: it throws, saying which, and runs
     * no write and no reset (which would lose an override that was there),
     * nor the test's block. The replies are given through [atScreen]'s
     * shell seam, which records every command; the device's settings are
     * not touched. The control: a readable reply with only "Physical" lines
     * goes on to set the screen, run the block, and put back with "reset".
     */
    @Test
    fun theScreenIsLeftAsItIsWhenWmCannotBeReadFirst() {
        val reads = setOf("wm size", "wm density")
        data class Case(val what: String, val size: String, val density: String, val unreadable: String)
        for (c in listOf(
            Case("an empty size reply", "", "Physical density: 420", "wm size"),
            Case("an error for the size", "Error: Unknown option", "Physical density: 420", "wm size"),
            Case("an empty density reply", "Physical size: 1080x2424\nOverride size: 320x640", "", "wm density"),
            Case("an error for the density", "Physical size: 1080x2424", "Error: Unknown option", "wm density"),
        )) {
            val ran = mutableListOf<String>()
            val fake = { command: String -> ran += command; when (command) { "wm size" -> c.size; "wm density" -> c.density; else -> "" } }
            var blockRan = false
            val e = try {
                atScreen("320x640", "160", { true }, fake) { blockRan = true }
                null
            } catch (t: IllegalStateException) { t }
            Log.i(TAG, "android screen, ${c.what}: ran $ran; ${e?.message}")
            assertTrue("${c.what}: refused, naming ${c.unreadable}: ${e?.message}", e?.message?.startsWith("${c.unreadable} is unreadable") == true)
            assertEquals("${c.what}: no write and no reset ran", emptyList<String>(), ran.filterNot { it in reads })
            assertTrue("${c.what}: the block did not run", !blockRan)
        }
        val ran = mutableListOf<String>()
        val fake = { command: String ->
            ran += command
            when (command) { "wm size" -> "Physical size: 320x640"; "wm density" -> "Physical density: 160"; else -> "" }
        }
        var blockRan = false
        atScreen("320x640", "160", { true }, fake) { blockRan = true }
        Log.i(TAG, "android screen, physical lines only: ran $ran")
        assertTrue("physical lines only: the block ran", blockRan)
        assertEquals("physical lines only: set, then put back with reset",
            listOf("wm size 320x640", "wm density 160", "wm size reset", "wm density reset"), ran.filterNot { it in reads })
    }

    /**
     * A throw while putting the size back still leaves the density put
     * back and read back, and the other way round; the test's own failure
     * is what is thrown, with the clean-up's failure suppressed in it; where
     * the test passed, the clean-up's failure is thrown; and where an
     * assumption skipped the test, the clean-up's failure is thrown as a
     * failure (JUnit would report the assumption as a skip, ignoring what
     * is suppressed in it), with the assumption suppressed in it. Through
     * [atScreen]'s shell seam, which throws on the one command and records
     * every command; the device's settings are not touched.
     */
    @Test
    fun theScreenIsPutBackPartByPartAndTheTestsFailureKept() {
        val reads = setOf("wm size", "wm density")
        for (broken in listOf("wm size reset", "wm density reset")) {
            val other = if (broken == "wm size reset") "wm density reset" else "wm size reset"
            for (outcome in listOf("failed", "passed", "assumed")) {
                val what = "$broken throws, the test $outcome"
                val ran = mutableListOf<String>()
                val fake = { command: String ->
                    ran += command
                    when (command) {
                        "wm size" -> "Physical size: 320x640"
                        "wm density" -> "Physical density: 160"
                        broken -> throw IllegalStateException("injected: $broken")
                        else -> ""
                    }
                }
                val original: Throwable? = when (outcome) {
                    "failed" -> AssertionError("the test's own failure")
                    "assumed" -> org.junit.AssumptionViolatedException("the test's own assumption")
                    else -> null
                }
                val thrown = try {
                    atScreen("320x640", "160", { true }, fake) { if (original != null) throw original }
                    null
                } catch (t: Throwable) { t }
                Log.i(TAG, "android screen, $what: ran ${ran.filterNot { it in reads }}; thrown $thrown, suppressed ${thrown?.suppressed?.toList()}")
                val writes = ran.filterNot { it in reads }
                assertTrue("$what: $other still ran: $writes", other in writes)
                assertTrue("$what: and was read back after it: $ran", ran.lastIndexOf(other) < ran.size - 1 &&
                    ran.subList(ran.lastIndexOf(other) + 1, ran.size).contains(if (other == "wm size reset") "wm size" else "wm density"))
                assertTrue("$what: something was thrown", thrown != null)
                fun mentionsBroken(t: Throwable) = (t.message ?: "").contains("injected: $broken")
                when (outcome) {
                    "failed" -> {
                        assertTrue("$what: the test's own failure is what is thrown: $thrown", thrown === original)
                        assertTrue("$what: the clean-up's failure suppressed in it", thrown!!.suppressed.any(::mentionsBroken))
                    }
                    "passed" -> assertTrue("$what: the clean-up's failure thrown: $thrown", thrown is AssertionError && mentionsBroken(thrown))
                    "assumed" -> {
                        assertTrue("$what: a failure, not a skip: $thrown", thrown is AssertionError && mentionsBroken(thrown))
                        assertTrue("$what: the assumption suppressed in it", thrown!!.suppressed.any { it === original })
                    }
                }
            }
        }
    }

    /**
     * Runs [block] and passes only if it throws IllegalArgumentException
     * whose message is exactly [message]: any other outcome, no throw, or
     * another throw (another guard's included), fails, with what happened.
     */
    private fun refused(what: String, message: String, block: () -> Any?) {
        val result = try {
            block()
        } catch (e: IllegalArgumentException) {
            assertEquals("$what: refused by its own guard", message, e.message)
            return
        }
        throw AssertionError("$what: not refused; it gave $result")
    }

    /**
     * Each example's parts with a test identifier, in order, with their names
     * and classes, at 320 dp; the navigation examples' destinations by name.
     */
    @Test
    fun everyExampleHasItsNodes() = narrow {
        for ((slug, parts) in PARTS) {
            open(slug)
            // The table and the row of tags scroll sideways: their parts out
            // of view are scrolled to, so every one is read.
            val seen = LinkedHashMap<String, AccessibilityNodeInfo>()
            for ((p, _) in parts) seen["v06-$slug-$p"] = part("v06-$slug-$p")
            open(slug)
            val order = app().mapNotNull { it.viewIdResourceName }.filter { it.startsWith("v06-$slug-") }
            assertEquals("$slug: the parts in the tree at the start, in order", seen.keys.filter { it in order }, order)
            for ((part, name) in parts) {
                val n = seen.getValue("v06-$slug-$part")
                Log.i(TAG, "android $slug $part: ${n.type()} \"${n.name()}\" ${bounds(n)}")
                assertEquals("$slug $part's name", name, n.name())
                if (part to name in SCROLL_BUTTONS) {
                    assertEquals("$slug $part's class", "android.widget.Button", n.type())
                    assertTrue("$slug $part can be clicked, and is enabled", n.hasClickAction() && n.isEnabled)
                } else {
                    assertTrue("$slug $part is not clickable", !n.isClickable && !n.hasClickAction())
                }
            }
            if (slug == "good-navigation-by-width" || slug == "bad-extended-rail") {
                val tree = app()
                for (i in DESTINATIONS.indices) {
                    val d = allNamed(destination(i), tree)
                    assertEquals("$slug: one destination named ${destination(i)}", 1, d.size)
                    assertTrue("$slug: ${DESTINATIONS[i]} can be clicked", d.single().hasClickAction())
                    assertEquals("$slug: ${DESTINATIONS[i]} selected", i == 0, d.single().isSelected)
                }
            }
        }
    }

    @Test
    fun goodWrapEveryTagOnTheScreenInMoreThanOneRow() = narrow {
        open("good-wrap")
        val rects = TAGS.indices.map { bounds("v06-good-wrap-tag-${it + 1}") }
        rects.forEachIndexed { i, r -> onScreen("tag ${i + 1}", r) }
        assertTrue("the tags are in more than one row: $rects", rects.map { it.top }.toSet().size > 1)
        assertTrue("nothing scrolls sideways", sideways().isEmpty())
        val band = Rect(0, rects.minOf { it.top }, device.displayWidth, rects.maxOf { it.bottom })
        assertEquals("nothing drawn up to the right edge", 0, edgeInk("good-wrap", band))
    }

    @Test
    fun badScrollRowTheTagsScrollSideways() = narrow {
        open("bad-scroll-row")
        val rows = sideways()
        assertEquals("one sideways scroll view: ${rows.map { bounds(it) }}", 1, rows.size)
        val row = rows.single()
        assertTrue("it scrolls forward", row.actionList.any { it.id == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD })
        val firstTop = bounds("v06-bad-scroll-row-tag-1").top
        // The last tag is not wholly on the screen until the row is scrolled.
        fun lastShown(): Boolean {
            val n = app().firstOrNull { it.viewIdResourceName == "v06-bad-scroll-row-tag-5" } ?: return false
            val r = bounds(n)
            return n.isVisibleToUser && r.right <= device.displayWidth && r.left >= 0 && r.width() > 0
        }
        assertTrue("the last tag is not wholly on the screen before the row is scrolled", !lastShown())
        assertTrue("the row scrolls", row.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        waitFor("the last tag scrolled onto the screen") {
            if (!lastShown()) sideways().firstOrNull()
                ?.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
            lastShown()
        }
        assertEquals("the tags are in one row", firstTop, bounds("v06-bad-scroll-row-tag-5").top)
    }

    @Test
    fun goodExpandedTheLineWrapsOnTheScreen() = narrow {
        open("good-expanded")
        val line = bounds("v06-good-expanded-line")
        onScreen("the line", line)
        assertTrue("the line wraps: it is taller than one line of 20 dp: $line", line.height() > 30)
        assertEquals("nothing drawn up to the right edge", 0, edgeInk("good-expanded", line))
    }

    @Test
    fun badFixedWidthTheLineIsCutOffAtTheEdge() = narrow {
        open("bad-fixed-width")
        val line = bounds("v06-bad-fixed-width-line")
        Log.i(TAG, "android bad-fixed-width line $line on a screen ${device.displayWidth} wide")
        assertTrue("the line reaches the right edge: $line", line.right >= device.displayWidth)
        assertTrue("the line is one line high: $line", line.height() < 30)
        assertTrue("its text is drawn up to the edge and cut there", edgeInk("bad-fixed-width", line) > 0)
    }

    @Test
    fun goodScrollingTableOnlyTheTableScrollsSideways() = narrow {
        open("good-scrolling-table")
        val rows = sideways()
        assertEquals("one sideways scroll view, the table's", 1, rows.size)
        val table = bounds(rows.single())
        val first = bounds("v06-good-scrolling-table-h1")
        assertTrue("the first header is inside the table's scroll view", table.contains(first))
        // Every cell is reached: the scroll view scrolls to the last column.
        val last = part("v06-good-scrolling-table-r2c4")
        assertEquals("1.50", last.name())
    }

    /** Presses a key on the emulator's keyboard and gives Flutter time to act. */
    private fun key(name: String) {
        shell("input keyevent KEYCODE_$name")
        Thread.sleep(600)
    }

    /** What has keyboard focus: a part of the table example, "Back", or "none". Fails if two nodes have it. */
    private fun stop(): String {
        val focused = app().filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        // A Flutter node with no identifier has an empty resource name, not null.
        fun id(n: AccessibilityNodeInfo) = n.viewIdResourceName?.takeIf { it.isNotEmpty() }
        assertTrue("one node with focus at most: ${focused.map { id(it) ?: it.name() }}", focused.size <= 1)
        val n = focused.singleOrNull() ?: return "none"
        return id(n)?.removePrefix("v06-good-scrolling-table-") ?: n.name()
    }

    /** The stop once it is [expected], or the last one read after three seconds. */
    private fun stopWhen(expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        var last = stop()
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = stop()
        }
        return last
    }

    /**
     * Where the table is in its scroll view, in dp from the view's left
     * edge: a header that is wholly in view at both ends (Qty), and whether
     * the table's own left or right end is in view, by its first and last
     * headers and a `DataTable`'s margin of 24 outside them. Android gives
     * a node's bounds cut to what is in view, so a header partly out of
     * view reads as narrower and never at its margin.
     */
    private data class TableAt(val qty: Int, val leftEnd: Boolean, val rightEnd: Boolean, val view: Int)

    private fun tableAt(): TableAt {
        val nodes = app()
        val view = bounds(nodes.single { it.type() == "android.widget.HorizontalScrollView" })
        fun header(i: Int) = nodes.firstOrNull { it.viewIdResourceName == "v06-good-scrolling-table-h$i" }?.let { bounds(it) }
        val first = header(1)
        val last = header(4)
        return TableAt(
            header(2)!!.left - view.left,
            first != null && first.width() > 0 && Math.abs(first.left - view.left - 24) <= 1,
            last != null && last.width() > 0 && Math.abs(view.right - last.right - 24) <= 1,
            view.width())
    }

    /**
     * 2.1.1. The keyboard alone, at 320 by 640 dp: nothing in the table
     * takes focus, and Tab goes from Back to the two buttons under it. One
     * press of Scroll right goes from the table's left end to its right
     * end, and it moves by less than what is visible, so every pixel was in
     * view before or after; Scroll left goes back. At each end one more
     * press moves nothing, and the button keeps focus.
     */
    @Test
    fun goodScrollingTableAKeyboardBringsAllOfItIntoView() = narrow {
        for (press in listOf("ENTER", "SPACE")) {
            // Not open(): keys need the app's window to have input focus,
            // which only openExample checks. The page has nothing to scroll,
            // so the helper may scroll the table instead.
            openExample("good-scrolling-table", By.desc(TITLES.getValue("good-scrolling-table")), settleMillis = 500)
            // The helper scrolls the first scrollable view, here the table,
            // if the screen came up late.
            if (!tableAt().leftEnd) {
                sideways().single().performAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
                waitFor("the table back at its left end", 3_000) { tableAt().leftEnd }
                Thread.sleep(500)
            }
            val start = tableAt()
            Log.i(TAG, "android table at the start: $start")
            assertTrue("it starts at its left end, its right end out of view: $start", start.leftEnd && !start.rightEnd)
            // The first Tab can be used up leaving touch mode.
            var tabs = 0
            while (stop() != "Back" && tabs < 3) {
                key("TAB")
                tabs++
                if (stopWhen("Back") == "Back") break
            }
            assertEquals("Tab reaches Back", "Back", stop())
            key("TAB")
            assertEquals("after Back, Scroll left", "scroll-left", stopWhen("scroll-left"))
            key("TAB")
            assertEquals("then Scroll right", "scroll-right", stopWhen("scroll-right"))
            assertEquals("Tab moved nothing", start, tableAt())
            key(press)
            waitFor("$press on Scroll right to bring the right end into view", 3_000) { tableAt().rightEnd }
            val end = tableAt()
            Log.i(TAG, "android table after $press on Scroll right: $end")
            assertTrue("it moved by less than what is visible: $start, $end", start.qty - end.qty in 1 until start.view)
            assertEquals("focus stays on the button", "scroll-right", stop())
            key(press)
            Thread.sleep(2_400)
            assertEquals("nothing moves at the end", end, tableAt())
            assertEquals("focus stays on the button at the end", "scroll-right", stop())
            // On round the screen to Scroll left.
            key("TAB")
            assertEquals("after Scroll right, Back", "Back", stopWhen("Back"))
            key("TAB")
            assertEquals("then Scroll left again", "scroll-left", stopWhen("scroll-left"))
            key(press)
            waitFor("$press on Scroll left to bring the left end into view", 3_000) { tableAt().leftEnd }
            assertEquals("back as it was", start, tableAt())
            key(press)
            Thread.sleep(2_400)
            assertEquals("nothing moves at the start", start, tableAt())
            assertEquals("focus stays on the button at the start", "scroll-left", stop())
        }
    }

    /** Where the table fits, at 480 by 640 dp, there is nothing to scroll and no button. */
    /**
     * What TalkBack sends for a double tap on a button: ACTION_CLICK on its
     * node, with no touch and no key. Each button once from the table's far
     * end, and once more at its own end, where nothing moves.
     */
    @Test
    fun goodScrollingTableEachButtonsClickActionMovesTheTable() = narrow {
        open("good-scrolling-table")
        val start = tableAt()
        Log.i(TAG, "android table before ACTION_CLICK: $start")
        assertTrue("it starts at its left end, its right end out of view: $start", start.leftEnd && !start.rightEnd)
        fun click(button: String) =
            assertTrue("$button takes ACTION_CLICK", nodeNow("v06-good-scrolling-table-$button").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        click("scroll-right")
        waitFor("ACTION_CLICK on Scroll right to bring the right end into view", 3_000) { tableAt().rightEnd }
        val end = tableAt()
        Log.i(TAG, "android table after ACTION_CLICK on Scroll right: $end")
        assertTrue("it moved by less than what is visible: $start, $end", start.qty - end.qty in 1 until start.view)
        click("scroll-right")
        Thread.sleep(2_400)
        assertEquals("nothing moves at the end", end, tableAt())
        click("scroll-left")
        waitFor("ACTION_CLICK on Scroll left to bring the left end into view", 3_000) { tableAt().leftEnd }
        assertEquals("back as it was", start, tableAt())
        click("scroll-left")
        Thread.sleep(2_400)
        assertEquals("nothing moves at the start", start, tableAt())
    }

    @Test
    fun goodScrollingTableHasNoButtonsWhereItFits() =
        atScreen("480x640", "160", { it.size == "480x640" && it.density == "160" && it.px == (480 to 640) && it.dp == (480 to 640) }) {
            open("good-scrolling-table")
            val first = bounds("v06-good-scrolling-table-h1")
            val last = bounds("v06-good-scrolling-table-h4")
            Log.i(TAG, "android table at 480 dp: first header $first, last header $last")
            // The page's padding of 16, and the table's own margin of 24.
            assertTrue("its left end in view: $first", Math.abs(first.left - 40) <= 1)
            assertTrue("its right end in view: $last", last.width() > 25 && last.right + 40 <= device.displayWidth)
            assertTrue("nothing to scroll", sideways().none { it.isScrollable })
            for ((part, name) in SCROLL_BUTTONS) {
                assertTrue("no $name", app().none { it.viewIdResourceName == "v06-good-scrolling-table-$part" || it.name() == name })
            }
        }

    @Test
    fun goodNavigationByWidthABarUnderThePageAndEachDestinationSelectsItsPage() = narrow {
        open("good-navigation-by-width")
        val page = bounds("v06-good-navigation-by-width-page")
        onScreen("the page", page)
        val dests = DESTINATIONS.indices.map { bounds(allNamed(destination(it)).single()) }
        dests.forEachIndexed { i, r -> onScreen(DESTINATIONS[i], r) }
        assertEquals("a bar: the destinations side by side: $dests", 1, dests.map { it.top }.toSet().size)
        assertTrue("under the page", dests.all { it.top >= page.bottom })
        assertTrue("the page's text is not squeezed: $page", page.width() > 200)
        for (i in listOf(1, 2, 0)) {
            assertTrue("${DESTINATIONS[i]} clicked", allNamed(destination(i)).single().performAction(AccessibilityNodeInfo.ACTION_CLICK))
            waitFor("${DESTINATIONS[i]}'s page") { nodeNow("v06-good-navigation-by-width-page").name() == PAGES[i] }
            waitFor("${DESTINATIONS[i]} selected") { allNamed(destination(i)).single().isSelected }
        }
    }

    @Test
    fun badExtendedRailThePageIsSqueezedIntoAStrip() = narrow {
        open("bad-extended-rail")
        val page = bounds("v06-bad-extended-rail-page")
        val dests = DESTINATIONS.indices.map { bounds(allNamed(destination(it)).single()) }
        val rail = Rect(dests.minOf { it.left }, dests.minOf { it.top }, dests.maxOf { it.right }, dests.maxOf { it.bottom })
        Log.i(TAG, "android bad-extended-rail rail $rail, page $page")
        assertTrue("the destinations are one above the other: $dests", dests.map { it.top }.toSet().size == 3)
        assertTrue("the rail is extended, over 200 dp wide: $rail", rail.width() > 200)
        assertTrue("the page is a strip under 48 dp wide: $page", page.width() < 48)
        assertTrue("the page fills its 240 dp box: its lines need all of it: $page", page.height() >= 238)
    }

    /**
     * 1.4.12 has no setting on Android: both paragraphs are shown at the
     * platform's spacing, whole. The good paragraph is the control: the bad
     * one's fixed box is at least as tall as it, so holds its lines.
     */
    @Test
    fun theTextSpacingParagraphsAreWholeAtThePlatformsSpacing() = narrow {
        open("good-text-spacing")
        val good = bounds("v06-good-text-spacing-paragraph")
        open("bad-fixed-height")
        val bad = bounds("v06-bad-fixed-height-paragraph")
        Log.i(TAG, "android good-text-spacing $good, bad-fixed-height $bad")
        assertTrue("the good paragraph is two lines: $good", good.height() in 38..42)
        // The bad paragraph's box is 41 dp high, fixed: at the platform's
        // spacing it holds the two lines the good paragraph needs.
        assertTrue("the bad paragraph's box holds the good one's lines: $bad, $good", bad.height() >= good.height())
    }

    /**
     * L4. TalkBack focus on each part of each example in turn, five seconds
     * each, at 320 by 640 dp, set and put back ([narrow]). The rows are in
     * tool/techniques/v06_reflow_adaptive_layout.py.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val walk: List<Pair<String, List<Stop>>> = PARTS.map { (slug, parts) ->
            val stops = parts.map { (p, _) -> Stop("v06-$slug-$p") { part("v06-$slug-$p") } }
            val dests = DESTINATIONS.indices.map { i -> Stop("v06-$slug-destination-${i + 1}") { allNamed(destination(i)).single() } }
            slug to when (slug) {
                "good-navigation-by-width" -> stops + dests
                "bad-extended-rail" -> dests + stops
                else -> stops
            }
        }
        narrow {
            // The size change came just before TalkBack's notification
            // dialog's task moved to the front over the app just started
            // (the first walks): it is given time to settle first.
            Thread.sleep(5_000)
            talkBackWalk(walk, open = { slug -> open(slug) }, dwellMillis = { 5_000 })
        }
    }
}
