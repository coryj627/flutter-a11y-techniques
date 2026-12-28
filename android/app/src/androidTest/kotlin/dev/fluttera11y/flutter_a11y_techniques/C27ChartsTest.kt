// L3 (tree and pixels) and L4 (TalkBack walk) for C27 Charts on Android.
// Spec: docs/specs/C27-charts.md.
//
// Each painted point carries an identifier of its own, and so do each
// example's title and its last text. Android gives a node one name, in
// which the value comes before the label (docs/flutter-limitations.md,
// FL-039): "Q1, 20 orders, below target".
//
// What is drawn is read from UiAutomation.takeScreenshot, in whichever of
// light and dark the emulator is in. Both are read in the widget tests and
// in Chromium.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Bitmap
import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

private const val VIEW = "android.view.View"
private const val LEGEND = "The dashed line is the target, 40 orders. Red, hatched bars are below it."

/** Without the target's number, in bad-colour-in-alternative alone. */
private const val LEGEND_WITHOUT_NUMBER = "The dashed line is the target. Red, hatched bars are below it."
private const val SWITCH = "Show the other year | Button | clickable"
private val QUARTERS = listOf("Q1", "Q2", "Q3", "Q4")
private val POINTS_2025 =
    listOf("Q1, 20 orders, below target", "Q2, 35 orders, below target", "Q3, 50 orders", "Q4, 80 orders")
private val POINTS_2024 =
    listOf("Q1, 45 orders", "Q2, 15 orders, below target", "Q3, 60 orders", "Q4, 30 orders, below target")
private val LINE_POINTS = listOf(
    "Q1, this year 20, last year 45 orders", "Q2, this year 35, last year 15 orders",
    "Q3, this year 50, last year 60 orders", "Q4, this year 80, last year 30 orders",
)
private val TOP_2025 = listOf("Orders in 2025", "Q4 had the most orders.")
private val TOP_2024 = listOf("Orders in 2024", "Q3 had the most orders.")
private val THIS_YEAR = listOf(20, 35, 50, 80)
private val LAST_YEAR = listOf(45, 15, 60, 30)
private const val TARGET = 40
private const val MOST = 80

/** The app's page colour, light and dark. */
private val PAGES = listOf(0xFBF8FF, 0x121318)

@RunWith(AndroidJUnit4::class)
class C27ChartsTest : TechniqueTest("C27") {
    /** Waits for the example's own title. */
    private fun open(slug: String) = openExample(slug, By.desc(c27Titles.getValue(slug)), settleMillis = 300)

    private fun texts(names: List<String>) = names.map { "$it | View" }

    private fun point(slug: String, quarter: String) = node("c27-$slug-point-$quarter")

    private fun switchOf(slug: String) = node("c27-$slug-switch")

    /** Presses a key on the emulator's keyboard and gives Flutter time to act (as in I01). */
    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(600)
    }

    /**
     * Reads [read] every 200 ms for up to three seconds until it is
     * [wanted], and gives the last reading. After a key it is the wanted
     * stop that is waited for, and not a change: the first Tab can be used
     * up leaving touch mode, and changes nothing.
     */
    private fun <T> waitFor(wanted: T, read: () -> T): T {
        val end = System.currentTimeMillis() + 3_000
        var last = read()
        while (last != wanted && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = read()
        }
        return last
    }

    /** Tab until [id] has keyboard focus. */
    private fun tabTo(id: String) {
        for (i in 0 until 8) {
            key("TAB")
            if (waitFor(true) { revealed(id).isFocused }) return
        }
        throw AssertionError("Tab did not reach $id")
    }

    private fun describe(n: AccessibilityNodeInfo): String = listOfNotNull(
        n.name(),
        n.type().substringAfterLast('.'),
        if (n.isClickable) "clickable" else null,
    ).joinToString(" | ")

    /** Scrolls the screen back to its top. */
    private fun scrollToTop() {
        for (i in 0 until 8) {
            val view = all().firstOrNull { it.isScrollable } ?: break
            if (!view.performAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)) break
            Thread.sleep(500)
        }
        device.waitForIdle()
    }

    /**
     * Every named node after the "Example" heading to the end of the screen,
     * in the tree's order: what TalkBack moves through. The screen is read
     * from its top and scrolled a step at a time to its end, each node kept
     * once, in the order first seen (as in S10): on CI's 320 by 640 emulator
     * the example's end is below the view.
     */
    private fun exampleNodes(): List<String> {
        scrollToTop()
        val nodes = mutableListOf<String>()
        val keys = mutableSetOf<String>()
        for (step in 0 until 8) {
            var added = false
            for (n in all()) {
                if (keys.add("${n.name()}|${n.type()}|${n.viewIdResourceName}") && n.name().isNotEmpty()) {
                    nodes.add(describe(n))
                    added = true
                }
            }
            val view = all().firstOrNull { it.isScrollable } ?: break
            if (!view.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD) && !added) break
            Thread.sleep(500)
        }
        val start = nodes.indexOfFirst { it.startsWith("Example | ") }
        assertTrue("the Example heading in $nodes", start >= 0)
        return nodes.subList(start + 1, nodes.size)
    }

    /** Waits up to five seconds for the title of [slug] to be [title]. */
    private fun waitForTitle(slug: String, title: String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end) {
            if (runCatching { node("c27-$slug-title").name() }.getOrNull() == title) break
            Thread.sleep(100)
        }
        assertEquals("$slug's title", title, node("c27-$slug-title").name())
        Thread.sleep(500)
    }

    @Test
    fun goodDataPointsIsOneTextForEachBarBetweenTheTextsRoundIt() {
        open("good-data-points")
        assertEquals(texts(TOP_2025 + POINTS_2025 + LEGEND) + SWITCH, exampleNodes())
        for ((i, q) in QUARTERS.withIndex()) {
            val p = point("good-data-points", q)
            assertEquals(q, POINTS_2025[i], p.name())
            assertEquals("$q: no role", VIEW, p.type())
            assertNull("$q: no range", p.rangeInfo)
            assertFalse("$q: not clickable", p.isClickable)
            assertFalse("$q: no click action", p.hasClickAction())
        }
    }

    /**
     * Where Tab goes from Back, once round: Back, the button, and Back
     * again, so to no point. A node's `isFocusable` proves nothing here:
     * every text's is true.
     */
    @Test
    fun tabGoesRoundBackAndTheButtonAndToNoPoint() {
        open("good-data-points")
        val focused = { all().filter { it.isFocused && it.name().isNotEmpty() }.map { it.name() } }
        val back = listOf("Back")
        val button = listOf("Show the other year")
        // The first Tab can be used up leaving touch mode.
        var tabs = 0
        while (focused() != back && tabs++ < 3) {
            key("TAB")
            waitFor(back, focused)
        }
        assertEquals("the first stop", back, focused())
        val round = listOf(button, back).map {
            key("TAB")
            waitFor(it, focused)
        }
        assertEquals(listOf(button, back), round)
    }

    @Test
    fun goodSeriesShapesIsOneTextForEachQuarterWithBothSeriesNamed() {
        open("good-series-shapes")
        assertEquals(
            texts(listOf("Orders, this year and last year") + LINE_POINTS + listOf("This year", "Last year")),
            exampleNodes(),
        )
    }

    @Test
    fun thePointsFollowTheOtherYearAfterTheClickActionATapAndTabThenEnter() {
        val slug = "good-data-points"
        val button = "c27-$slug-switch"
        for (how in listOf("click action", "tap", "Tab then Enter")) {
            open(slug)
            assertEquals(POINTS_2025[0], point(slug, "Q1").name())
            when (how) {
                // The click action: what TalkBack's double tap performs.
                "click action" -> assertTrue(node(button).performAction(AccessibilityNodeInfo.ACTION_CLICK))
                "tap" -> {
                    scrollToEnd()
                    val r = Rect().also { node(button).getBoundsInScreen(it) }
                    device.click(r.centerX(), r.centerY())
                }
                else -> {
                    tabTo(button)
                    key("ENTER")
                }
            }
            waitForTitle(slug, "Orders in 2024")
            assertEquals("after the $how", texts(TOP_2024 + POINTS_2024 + LEGEND) + SWITCH, exampleNodes())
        }
    }

    @Test
    fun badNothingExposedHasNoNodeBetweenTheTextsRoundTheChart() {
        open("bad-nothing-exposed")
        assertEquals(texts(TOP_2025 + LEGEND), exampleNodes())
    }

    @Test
    fun badBareValuesIsFourNumbersWithNoQuarter() {
        open("bad-bare-values")
        assertEquals(
            texts(TOP_2025 + listOf("20 orders, below target", "35 orders, below target", "50 orders", "80 orders") + LEGEND),
            exampleNodes(),
        )
    }

    @Test
    fun badColourInAlternativeNamesTheColourAndNeverTheBarsThatHaveIt() {
        open("bad-colour-in-alternative")
        assertEquals(
            texts(TOP_2025 + listOf("Q1, 20 orders", "Q2, 35 orders", "Q3, 50 orders", "Q4, 80 orders") + LEGEND_WITHOUT_NUMBER),
            exampleNodes(),
        )
    }

    @Test
    fun badStalePointsKeepsTheFirstYearsPointsUnderTheOtherYearsBars() {
        val slug = "bad-stale-points"
        open(slug)
        assertEquals(texts(TOP_2025 + POINTS_2025 + LEGEND) + SWITCH, exampleNodes())
        expectBars(slug, THIS_YEAR)
        assertTrue(switchOf(slug).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForTitle(slug, "Orders in 2024")
        expectBars(slug, LAST_YEAR)
        assertEquals(texts(TOP_2024 + POINTS_2025 + LEGEND) + SWITCH, exampleNodes())
        // Positive control: good-data-points draws the same bars after the
        // same action, and its points follow.
        val good = "good-data-points"
        open(good)
        expectBars(good, THIS_YEAR)
        assertTrue(switchOf(good).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForTitle(good, "Orders in 2024")
        expectBars(good, LAST_YEAR)
        assertEquals(texts(TOP_2024 + POINTS_2024 + LEGEND) + SWITCH, exampleNodes())
    }

    // --- Pixels -------------------------------------------------------------

    /** A screenshot, in pixels, with the chart of an example on it. */
    private inner class Shot(slug: String) {
        private val bitmap: Bitmap
        val chart: Rect
        val dp = inst.targetContext.resources.displayMetrics.density

        /** The page's colour, which must be one of the app's two. */
        val page: Int

        init {
            scrollToEnd()
            val first = Rect().also { point(slug, "Q1").getBoundsInScreen(it) }
            val last = Rect().also { point(slug, "Q4").getBoundsInScreen(it) }
            chart = Rect(first.left, first.top, last.right, last.bottom)
            Thread.sleep(300)
            val b = automation.takeScreenshot()!!
            bitmap = if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
            // Left of the example, inside the screen's padding.
            page = at(3f * dp, chart.exactCenterY())
            assertTrue("%06X is the app's page colour".format(page), PAGES.any { near(it, page) })
        }

        /** The colour at a pixel; one off the screenshot throws (Bitmap). */
        fun at(x: Float, y: Float): Int = bitmap.getPixel(x.toInt(), y.toInt()) and 0xFFFFFF
    }

    /** Whether two colours differ by 12 or less in every channel. */
    private fun near(a: Int, b: Int) = listOf(16, 8, 0).all { abs(((a shr it) and 255) - ((b shr it) and 255)) <= 12 }

    private fun ratio(a: Int, b: Int): Double {
        fun luminance(c: Int): Double {
            fun lin(v: Int): Double {
                val s = v / 255.0
                return if (s <= 0.04045) s / 12.92 else ((s + 0.055) / 1.055).pow(2.4)
            }
            return 0.2126 * lin((c shr 16) and 255) + 0.7152 * lin((c shr 8) and 255) + 0.0722 * lin(c and 255)
        }
        val (x, y) = luminance(a) to luminance(b)
        return (max(x, y) + 0.05) / (min(x, y) + 0.05)
    }

    /**
     * Checks the height of each bar of [slug] on the screen, in orders, to
     * within 2, which is 3 dp. A bar's top is the highest row of pixels, as
     * wide as the bar, that is drawn from side to side: a hatched bar's
     * outline is such a row, and its hatching is not, nor are the target's
     * dashes.
     */
    private fun expectBars(slug: String, orders: List<Int>) {
        val shot = Shot(slug)
        val c = shot.chart
        val slot = c.width() / 4f
        val drawn = QUARTERS.indices.map { i ->
            val xs = (c.left + slot * i + 11 * shot.dp).toInt()..(c.left + slot * (i + 1) - 11 * shot.dp).toInt()
            val top = (c.top until c.bottom).firstOrNull { y ->
                xs.all { x -> !near(shot.at(x.toFloat(), y.toFloat()), shot.page) }
            } ?: c.bottom
            (c.bottom - top) * MOST.toFloat() / c.height()
        }
        assertTrue(
            "$slug: bars as tall as $drawn orders, expected $orders",
            drawn.zip(orders).all { (d, o) -> abs(d - o) <= 2 },
        )
    }

    /** What the two lines of [slug] look like. */
    private fun checkLines(slug: String, shapes: Boolean) {
        open(slug)
        val shot = Shot(slug)
        val dp = shot.dp
        val c = shot.chart
        fun marks(orders: List<Int>) = orders.mapIndexed { i, o ->
            (c.left + c.width() * (i + 0.5f) / 4) to
                (c.top + 8 * dp + (c.height() - 16 * dp) * (1 - o.toFloat() / MOST))
        }
        fun square(p: Pair<Float, Float>, colour: Int) = listOf(-1, 1).all { sx ->
            listOf(-1, 1).all { sy -> near(shot.at(p.first + sx * 4.8f * dp, p.second + sy * 4.8f * dp), colour) }
        }
        /** The share of the line from [a] to [b], clear of its markers, that has [colour]. */
        fun drawn(a: Pair<Float, Float>, b: Pair<Float, Float>, colour: Int): Double {
            val length = hypot(b.first - a.first, b.second - a.second)
            var on = 0
            var all = 0
            var d = 12 * dp
            while (d < length - 12 * dp) {
                all++
                val x = a.first + (b.first - a.first) * d / length
                val y = a.second + (b.second - a.second) * d / length
                if (near(shot.at(x, y), colour)) on++
                d += 0.5f
            }
            assertTrue("$slug: enough of the line to read ($all)", all > 40)
            return on.toDouble() / all
        }
        val now = marks(THIS_YEAR)
        val then = marks(LAST_YEAR)
        val red = shot.at(now[0].first, now[0].second)
        val green = shot.at(then[0].first, then[0].second)
        val what = "$slug, page %06X, this year %06X, last year %06X".format(shot.page, red, green)
        for (p in now) {
            assertTrue(what, near(shot.at(p.first, p.second), red))
            assertFalse("$what: this year's markers are round", square(p, red))
        }
        for (p in then) {
            assertTrue(what, near(shot.at(p.first, p.second), green))
            assertEquals("$what: last year's markers are square", shapes, square(p, green))
        }
        assertTrue("$what: 3:1 on the page", ratio(red, shot.page) >= 3 && ratio(green, shot.page) >= 3)
        assertFalse("$what: two colours", near(red, green))
        assertTrue("$what: under 3:1 apart", ratio(red, green) < 3)
        assertTrue("$what: this year's line is solid", drawn(now[0], now[1], red) > 0.85)
        val dashes = drawn(then[0], then[1], green)
        if (shapes) {
            assertTrue("$what: last year's line is dashed, $dashes drawn", dashes in 0.3..0.8)
        } else {
            assertTrue("$what: last year's line is solid, $dashes drawn", dashes > 0.85)
        }
    }

    @Test
    fun goodSeriesShapesDrawsOneSolidLineWithRoundMarkersAndOneDashedWithSquareOnes() {
        checkLines("good-series-shapes", shapes = true)
    }

    @Test
    fun badColourOnlyDrawsBothLinesAlikeInRedAndGreen() {
        checkLines("bad-colour-only", shapes = false)
        // Its points are as good-series-shapes has them: colour is the one defect.
        assertEquals(
            texts(listOf("Orders, this year and last year") + LINE_POINTS + listOf("This year", "Last year")),
            exampleNodes(),
        )
    }

    @Test
    fun goodDataPointsHatchesTheBarsBelowTheTargetAndNoOther() {
        open("good-data-points")
        val shot = Shot("good-data-points")
        val dp = shot.dp
        val c = shot.chart
        val slot = c.width() / 4f
        for ((i, orders) in THIS_YEAR.withIndex()) {
            val counts = mutableMapOf<Int, Int>()
            var all = 0
            var gaps = 0
            // Inside the bar's outline, and under the target line.
            var y = max(c.top + c.height() * (1 - orders.toFloat() / MOST), c.exactCenterY()) + 5 * dp
            while (y < c.bottom - 5 * dp) {
                var x = c.left + slot * i + 13 * dp
                while (x < c.left + slot * (i + 1) - 13 * dp) {
                    val p = shot.at(x, y)
                    all++
                    if (near(p, shot.page)) gaps++ else counts[p] = (counts[p] ?: 0) + 1
                    x += 1
                }
                y += 1
            }
            assertTrue("Q${i + 1}: enough of the bar to read ($all)", all > 200)
            val colour = counts.maxByOrNull { it.value }!!.key
            assertTrue("Q${i + 1}: %06X is 3:1 on the page".format(colour), ratio(colour, shot.page) >= 3)
            val share = gaps.toDouble() / all
            if (orders < TARGET) {
                assertTrue("Q${i + 1} is hatched, $share gaps", share in 0.2..0.8)
            } else {
                assertEquals("Q${i + 1} is solid", 0.0, share, 0.0)
                assertTrue("Q${i + 1} is one colour", counts.keys.all { near(it, colour) })
            }
        }
    }

    /**
     * L4. Moves TalkBack focus to each node of each example and logs
     * markers; tool/talkback.py reads the speech from logcat and judges each
     * walk whole. Skipped unless TalkBack is running.
     */
    @Test
    fun talkBackWalk() {
        val points = { slug: String, before: String ->
            QUARTERS.map { q -> Stop("c27-$slug-$before${q.lowercase()}") { node("c27-$slug-point-$q") } }
        }
        val title = { slug: String -> Stop("c27-$slug-title") { node("c27-$slug-title") } }
        val legend = { slug: String -> Stop("c27-$slug-legend") { node("c27-$slug-legend") } }
        /** The button, then, after its click action, the title and the points again. */
        val switched = { slug: String ->
            listOf(
                Stop("c27-$slug-switch") { switchOf(slug) },
                Stop("c27-$slug-after-title", before = {
                    assertTrue(switchOf(slug).performAction(AccessibilityNodeInfo.ACTION_CLICK))
                    waitForTitle(slug, "Orders in 2024")
                }) { node("c27-$slug-title") },
            ) + points(slug, "after-")
        }
        val walk: List<Pair<String, List<Stop>>> = listOf(
            "good-data-points" to listOf(title("good-data-points")) + points("good-data-points", "") +
                legend("good-data-points") + switched("good-data-points"),
            "good-series-shapes" to listOf(title("good-series-shapes")) + points("good-series-shapes", ""),
            "bad-nothing-exposed" to listOf(title("bad-nothing-exposed"), legend("bad-nothing-exposed")),
            "bad-bare-values" to points("bad-bare-values", ""),
            "bad-colour-in-alternative" to points("bad-colour-in-alternative", "") + legend("bad-colour-in-alternative"),
            "bad-stale-points" to points("bad-stale-points", "") + switched("bad-stale-points"),
        )
        talkBackWalk(walk, open = ::open, dwellMillis = { 5_000 })
    }
}

/** Each example's title, as the app shows it in the app bar. */
private val c27Titles = mapOf(
    "good-data-points" to "Bar chart with a node for each bar",
    "good-series-shapes" to "Two lines told apart by shape",
    "bad-nothing-exposed" to "Drawn chart with no data points exposed",
    "bad-bare-values" to "Data points with no names",
    "bad-colour-only" to "Two lines told apart by colour alone",
    "bad-colour-in-alternative" to "Words that say a colour and not what it means",
    "bad-stale-points" to "Data points left at the old numbers",
)
