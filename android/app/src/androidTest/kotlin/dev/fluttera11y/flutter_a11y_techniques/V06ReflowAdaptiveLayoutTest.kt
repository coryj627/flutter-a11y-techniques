// L3 (tree and pixels) and L4 (TalkBack walk) for V06 Reflow and adaptive
// layout on Android. Spec: docs/specs/V06-reflow-adaptive-layout.md,
// section 6.
//
// Every test runs at 320 by 640 dp, WCAG 1.4.10's width: the screen is set
// to 320 by 640 pixels at 160 dpi from the test's shell (`wm size`, `wm
// density`), whatever the emulator's own size, as CI's emulator already is.
// The size and density are read first; each change is asserted to have
// taken, by the window manager's own reading and by the app's (the screen's
// width the device reports, 320 pixels, at a density of 1.0); and what was
// read is put back afterwards, whatever happens, and asserted to be back,
// also when the test failed (the failure then carries it) (`narrow`).
//
// What each test reads:
// - The tree: each node's test identifier, name, class, and bounds on the
//   screen, which the app's layout sets.
// - Pixels: `UiAutomation.takeScreenshot`, each bitmap recycled once its
//   pixels are copied. The one pixel measure, `inkAtRightEdge`, counts the
//   pixels of the screen's last two columns, over a band of rows, that
//   differ from the page's colour by more than 12 in a channel: something
//   drawn up to the edge and cut there. The band and the columns are checked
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
        ROWS.flatMapIndexed { r, row -> row.mapIndexed { c, v -> "r${r + 1}c${c + 1}" to v } },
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
    constructor(b: Bitmap) : this(b.width, b.height, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })

    fun at(x: Int, y: Int): Int {
        if (x < 0 || y < 0 || x >= width || y >= height) {
            throw IllegalArgumentException("pixel ($x, $y) is outside the ${width}x$height screenshot")
        }
        return px[y * width + x] and 0xFFFFFF
    }
}

/** The commonest colour of [r], which must lie inside the screenshot. */
internal fun commonest(s: V06Shot, r: Rect): Int {
    require(r.left >= 0 && r.top >= 0 && r.right <= s.width && r.bottom <= s.height && !r.isEmpty) { "rect $r outside the ${s.width}x${s.height} screenshot" }
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most || (n == most && c < colour)) { colour = c; most = n }
    return colour
}

/**
 * The pixels of the screenshot's last two columns, over the rows [top] to
 * [bottom] (exclusive), that differ from [page] by more than 12 in some
 * channel: something drawn up to the screen's right edge. The band must lie
 * inside the screenshot.
 */
internal fun inkAtRightEdge(s: V06Shot, top: Int, bottom: Int, page: Int): Int {
    require(top >= 0 && bottom <= s.height && top < bottom) { "band $top..$bottom outside the ${s.width}x${s.height} screenshot" }
    var n = 0
    for (y in top until bottom) for (x in s.width - 2 until s.width) if (diff(s.at(x, y), page) > 12) n++
    return n
}

@RunWith(AndroidJUnit4::class)
class V06ReflowAdaptiveLayoutTest : TechniqueTest("V06") {

    // --- The screen's size --------------------------------------------------

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    /** The override `wm` reports for "size" or "density", or null if there is none. */
    private fun override(what: String): String? =
        shell("wm $what").lines().firstOrNull { it.startsWith("Override") }?.substringAfter(":")?.trim()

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
     * 640 dp. The size and density overrides are read first; the change is
     * asserted to have taken, by `wm` and by the display the device reports;
     * and what was read is put back afterwards, whatever happens, and
     * asserted to be back. Should that fail after the test failed, it is
     * added to the test's failure, not lost.
     */
    private fun narrow(block: () -> Unit) {
        val size0 = override("size")
        val density0 = override("density")
        Log.i(TAG, "android screen before: size override $size0, density override $density0, ${device.displayWidth}x${device.displayHeight}")
        var failure: Throwable? = null
        try {
            shell("wm size 320x640")
            shell("wm density 160")
            waitFor("the screen at 320x640, 160 dpi") {
                override("size") == "320x640" && override("density") == "160" &&
                    device.displayWidth == 320 && device.displayHeight == 640
            }
            block()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            if (size0 == null) shell("wm size reset") else shell("wm size $size0")
            if (density0 == null) shell("wm density reset") else shell("wm density $density0")
            val back = try {
                waitFor("the screen put back") { override("size") == size0 && override("density") == density0 }
                null
            } catch (e: AssertionError) { e }
            Log.i(TAG, "android screen put back: size override ${override("size")}, density override ${override("density")} (were $size0, $density0)")
            if (back != null) {
                val f = failure
                if (f == null) throw back else f.addSuppressed(back)
            }
        }
    }

    // --- Opening and reading -------------------------------------------------

    private fun open(slug: String) {
        openExample(slug, By.desc(TITLES.getValue(slug)), settleMillis = 500)
        scrollToEnd()
    }

    private fun nodeNow(id: String): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitFor("node $id", 5_000) { found = node(id); true }
        return found!!
    }

    private fun bounds(n: AccessibilityNodeInfo): Rect = Rect().also { n.getBoundsInScreen(it) }

    private fun bounds(id: String): Rect = bounds(nodeNow(id))

    /** The app's nodes whose name is [name]. */
    private fun allNamed(name: String, all: List<AccessibilityNodeInfo> = all()) = all.filter { it.name() == name }

    /** The app's sideways scroll views: nodes of class HorizontalScrollView. */
    private fun sideways() = all().filter { it.type() == "android.widget.HorizontalScrollView" }

    /**
     * The node of [id] with some width on the screen. A part past the edge
     * of a sideways scroll view is not in the tree, or is there with no
     * width (the probe, at 320 dp): the sideways scroll view is scrolled
     * forward until it is, at most six times; a part below the screen is
     * scrolled to as `node` does.
     */
    private fun part(id: String): AccessibilityNodeInfo {
        fun find() = all().firstOrNull { it.viewIdResourceName == id && bounds(it).width() > 0 }
        find()?.let { return it }
        for (i in 0 until 6) {
            val row = sideways().firstOrNull() ?: break
            if (!row.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
            find()?.let { return it }
        }
        return nodeNow(id)
    }

    /** A screenshot's pixels; the bitmap is recycled once they are copied. */
    private fun shotNow(): V06Shot {
        val b = automation.takeScreenshot()!!
        val readable = if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
        try {
            return V06Shot(readable)
        } finally {
            if (readable !== b) readable.recycle()
            b.recycle()
        }
    }

    /** The page's colour level with [band]: the commonest of the 8 pixels at the screen's left edge. */
    private fun pageColour(s: V06Shot, band: Rect) = commonest(s, Rect(0, band.top, 8, band.bottom))

    /** [inkAtRightEdge] over the rows of [band], against the page's colour level with it. */
    private fun edgeInk(band: Rect): Int {
        val s = shotNow()
        val page = pageColour(s, band)
        val n = inkAtRightEdge(s, band.top, band.bottom, page)
        Log.i(TAG, "android ink at the right edge over $band: $n pixels unlike the page ${hex(page)}")
        return n
    }

    private fun onScreen(what: String, r: Rect) =
        assertTrue("$what is wholly on the screen: $r",
            r.left >= 0 && r.top >= 0 && r.right <= device.displayWidth && r.bottom <= device.displayHeight)

    // --- Tests ---------------------------------------------------------------

    @Test
    fun theEdgeMeasureFindsInkAtTheEdgeAndRefusesABandOutsideTheScreenshot() {
        val w = 10; val h = 4
        val px = IntArray(w * h) { 0xFFFFFF }
        px[1 * w + 9] = 0x000000
        val s = V06Shot(w, h, px)
        assertEquals(1, inkAtRightEdge(s, 0, h, 0xFFFFFF))
        assertEquals(0, inkAtRightEdge(s, 2, h, 0xFFFFFF))
        var threw = false
        try { inkAtRightEdge(s, 0, h + 1, 0xFFFFFF) } catch (e: IllegalArgumentException) { threw = true }
        assertTrue("a band past the bottom throws", threw)
        threw = false
        try { s.at(w, 0) } catch (e: IllegalArgumentException) { threw = true }
        assertTrue("a read past the right edge throws, never wraps into the next row", threw)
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
            val order = all().mapNotNull { it.viewIdResourceName }.filter { it.startsWith("v06-$slug-") }
            assertEquals("$slug: the parts in the tree at the start, in order", seen.keys.filter { it in order }, order)
            for ((part, name) in parts) {
                val n = seen.getValue("v06-$slug-$part")
                Log.i(TAG, "android $slug $part: ${n.type()} \"${n.name()}\" ${bounds(n)}")
                assertEquals("$slug $part's name", name, n.name())
                assertTrue("$slug $part is not clickable", !n.isClickable && !n.hasClickAction())
            }
            if (slug == "good-navigation-by-width" || slug == "bad-extended-rail") {
                val tree = all()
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
        assertEquals("nothing drawn up to the right edge", 0, edgeInk(band))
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
            val n = all().firstOrNull { it.viewIdResourceName == "v06-bad-scroll-row-tag-5" } ?: return false
            val r = bounds(n)
            return n.isVisibleToUser && r.right <= device.displayWidth && r.left >= 0 && r.width() > 0
        }
        assertTrue("the last tag is not wholly on the screen before the row is scrolled", !lastShown())
        assertTrue("the row scrolls", row.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        waitFor("the last tag scrolled onto the screen") {
            if (!lastShown()) all().firstOrNull { it.type() == "android.widget.HorizontalScrollView" }
                ?.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
            lastShown()
        }
        assertEquals("the tags are in one row", firstTop, bounds("v06-bad-scroll-row-tag-5").top)
        // And the page itself scrolls down: two directions.
        assertTrue("the page is a vertical scroll view", all().any { it.type() == "android.widget.ScrollView" && it.isScrollable })
    }

    @Test
    fun goodExpandedTheLineWrapsOnTheScreen() = narrow {
        open("good-expanded")
        val line = bounds("v06-good-expanded-line")
        onScreen("the line", line)
        assertTrue("the line wraps: it is taller than one line of 20 dp: $line", line.height() > 30)
        assertEquals("nothing drawn up to the right edge", 0, edgeInk(line))
    }

    @Test
    fun badFixedWidthTheLineIsCutOffAtTheEdge() = narrow {
        open("bad-fixed-width")
        val line = bounds("v06-bad-fixed-width-line")
        Log.i(TAG, "android bad-fixed-width line $line on a screen ${device.displayWidth} wide")
        assertTrue("the line reaches the right edge: $line", line.right >= device.displayWidth)
        assertTrue("the line is one line high: $line", line.height() < 30)
        assertTrue("its text is drawn up to the edge and cut there", edgeInk(line) > 0)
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
        assertTrue("the page is a vertical scroll view", all().any { it.type() == "android.widget.ScrollView" && it.isScrollable })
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
     * one is as tall as it, so its box holds its lines.
     */
    @Test
    fun theTextSpacingParagraphsAreWholeAtThePlatformsSpacing() = narrow {
        open("good-text-spacing")
        val good = bounds("v06-good-text-spacing-paragraph")
        open("bad-fixed-height")
        val bad = bounds("v06-bad-fixed-height-paragraph")
        Log.i(TAG, "android good-text-spacing $good, bad-fixed-height $bad")
        assertTrue("the good paragraph is two lines: $good", good.height() in 38..42)
        assertEquals("the bad paragraph's box holds the same lines", good.height(), bad.height())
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
            talkBackWalk(walk, open = { slug -> open(slug) }, dwellMillis = { 5_000 })
        }
    }
}
