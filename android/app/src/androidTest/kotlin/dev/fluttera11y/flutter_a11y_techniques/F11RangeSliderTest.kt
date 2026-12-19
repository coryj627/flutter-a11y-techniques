// L3 (tree) and L4 (TalkBack walk) for F11 Multi-thumb (range) slider on
// Android. Spec: docs/specs/F11-range-slider.md.
//
// A Flutter RangeSlider is one android.widget.SeekBar per thumb, inside the
// node of the Semantics container that holds the label "Price". Each
// thumb's description is its value alone, with no name (FL-620); Flutter's
// increase and decrease actions are scroll forward and backward.
//
// The keyboard is asserted in the widget tests and on the web, and was
// measured on this emulator in the F11 probe (docs/evidence/probes/f11/).
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val SEEK_BAR = "android.widget.SeekBar"

@RunWith(AndroidJUnit4::class)
class F11RangeSliderTest : TechniqueTest("F11") {
    private fun open(slug: String) = openExample(slug, By.res("f11-$slug-count"))

    override val countName = "change count"

    private fun rangeId(slug: String) = "f11-$slug-range"

    /** The SeekBars on the screen, in the tree's order: the start thumb first. */
    private fun thumbs(): List<AccessibilityNodeInfo> = all().filter { it.type() == SEEK_BAR }

    private fun thumb(i: Int) = thumbs()[i]

    private fun names() = thumbs().map { it.name() }

    private fun waitForNames(slug: String, expected: List<String>) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && names() != expected) Thread.sleep(100)
        assertEquals("thumbs of $slug", expected, names())
    }

    private fun act(i: Int, action: Int) = assertTrue("thumb $i", thumb(i).performAction(action))

    private fun bounds(node: AccessibilityNodeInfo) = Rect().also { node.getBoundsInScreen(it) }

    /**
     * Where a tap reaches the track, at [along] of the range slider's width,
     * once the screen has stopped moving: the width of the label's node and
     * the height of a thumb.
     */
    private fun trackPoint(slug: String, along: Double): Pair<Int, Int> {
        var r = bounds(node(rangeId(slug)))
        val end = System.currentTimeMillis() + 5_000
        var settled = false
        while (!settled && System.currentTimeMillis() < end) {
            Thread.sleep(250)
            val next = bounds(node(rangeId(slug)))
            settled = next == r
            r = next
        }
        if (!settled) throw AssertionError("$slug: the range slider was still moving after 5 seconds, last at $r")
        return Pair(r.left + (r.width() * along).toInt(), bounds(thumb(0)).centerY())
    }

    // slug -> each thumb's description at the start, one step up, and one
    // step down.
    private val twoThumbs = linkedMapOf(
        "good-material" to listOf(Triple("\$200", "\$250", "\$150"), Triple("\$600", "\$650", "\$550")),
        "bad-percent-value" to listOf(Triple("20%", "25%", "15%"), Triple("60%", "65%", "55%")),
    )

    @Test
    fun eachThumbIsASeekBarWithItsValueAndNoName() {
        for ((slug, expected) in twoThumbs) {
            open(slug)
            assertEquals(slug, 2, thumbs().size)
            val range = node(rangeId(slug))
            assertEquals(slug, "Price", range.name())
            for ((i, t) in thumbs().withIndex()) {
                // FL-620: the description is the value alone. Written to
                // fail when Flutter gives the thumbs a name.
                assertEquals("$slug thumb $i", expected[i].first, t.name())
                assertTrue("$slug thumb $i", t.text.isNullOrEmpty())
                assertTrue("$slug thumb $i", t.stateDescription.isNullOrEmpty())
                assertNull("$slug thumb $i", t.rangeInfo)
                assertTrue("$slug thumb $i", t.isEnabled)
                assertTrue("$slug thumb $i", t.isFocusable)
                // Each thumb is inside the label's node.
                var parent = t.parent
                while (parent != null && parent.viewIdResourceName != rangeId(slug)) parent = parent.parent
                assertEquals("$slug thumb $i is under the label", rangeId(slug), parent?.viewIdResourceName)
            }
            // Each thumb moves by its own actions, and the other stays.
            val (s, e) = expected
            act(0, AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
            waitForCount(slug, 1)
            waitForNames(slug, listOf(s.second, e.first))
            act(1, AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
            waitForCount(slug, 2)
            waitForNames(slug, listOf(s.second, e.third))
            act(0, AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
            waitForCount(slug, 3)
            waitForNames(slug, listOf(s.first, e.third))
        }
    }

    @Test
    fun aTapOnTheTrackMovesTheNearerThumb() {
        open("good-material")
        val (x, y) = trackPoint("good-material", 0.97)
        assertTrue(device.click(x, y))
        waitForCount("good-material", 1)
        waitForNames("good-material", listOf("\$200", "\$1000"))
        val (x0, y0) = trackPoint("good-material", 0.03)
        assertTrue(device.click(x0, y0))
        waitForCount("good-material", 2)
        waitForNames("good-material", listOf("\$0", "\$1000"))
    }

    // Each bad example is asserted to have its named defect.

    @Test
    fun badMergedIsOneSeekBarWithTheStartValue() {
        open("bad-merged")
        assertEquals(1, thumbs().size)
        val merged = node(rangeId("bad-merged"))
        assertEquals(SEEK_BAR, merged.type())
        assertTrue("\"${merged.name()}\"", merged.name().startsWith("\$200"))
        assertTrue("\"${merged.name()}\"", merged.name().contains("Price"))
        assertTrue(all().none { it.name().contains("\$600") })
        assertTrue(merged.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        waitForCount("bad-merged", 1)
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && !node(rangeId("bad-merged")).name().startsWith("\$250")) Thread.sleep(100)
        assertTrue(node(rangeId("bad-merged")).name().startsWith("\$250"))
        // The end thumb is there: a tap moves it, and no node reads it.
        // The slider is the bottom 48 logical pixels of the merged node.
        val r = bounds(node(rangeId("bad-merged")))
        val y = r.bottom - (24 * inst.targetContext.resources.displayMetrics.density).toInt()
        assertTrue(device.click(r.left + (r.width() * 0.97).toInt(), y))
        waitForCount("bad-merged", 2)
        assertTrue(all().none { it.name().contains("\$1000") })
        assertTrue(node(rangeId("bad-merged")).name().startsWith("\$250"))
    }

    @Test
    fun badPercentValueReadsPercentages() {
        open("bad-percent-value")
        assertEquals(listOf("20%", "60%"), names())
    }

    /**
     * L4. Moves TalkBack focus to the label's node and to each thumb, and
     * logs markers; tool/talkback.py reads the speech from logcat. To hear
     * what each thumb says after a change, focus goes to the count, the
     * thumb is increased with its scroll forward action, which TalkBack's
     * swipe up sends, and focus comes back to it. Skipped unless
     * TalkBack is running.
     */
    @Test
    fun talkBackWalk() {
        // The count is a stop of its own before each increase: the increase
        // runs in the next stop's `before`, so the live region's "Changes:
        // N+1" it causes is credited to the count's row, and the thumb's row
        // after it has only what TalkBack says on the thumb.
        fun count(slug: String, i: Int) =
            Stop("f11-$slug-count$i") { node("f11-$slug-count") }
        fun afterIncrease(slug: String, i: Int, find: () -> AccessibilityNodeInfo) =
            Stop("f11-$slug-thumb$i-changed", {
                find().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
                Thread.sleep(3_000)
            }, find)
        fun walk(slug: String) = slug to listOf(
            Stop(rangeId(slug)) { node(rangeId(slug)) },
            Stop("f11-$slug-thumb0") { thumb(0) },
            Stop("f11-$slug-thumb1") { thumb(1) },
            count(slug, 0),
            afterIncrease(slug, 0) { thumb(0) },
            count(slug, 1),
            afterIncrease(slug, 1) { thumb(1) },
        )
        val walk: List<Pair<String, List<Stop>>> = listOf(
            walk("good-material"),
            "bad-merged" to listOf(
                Stop(rangeId("bad-merged")) { node(rangeId("bad-merged")) },
                count("bad-merged", 0),
                Stop("f11-bad-merged-range-changed", {
                    node(rangeId("bad-merged")).performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
                    Thread.sleep(3_000)
                }) { node(rangeId("bad-merged")) },
            ),
            walk("bad-percent-value"),
        )
        talkBackWalk(walk, open = ::open, dwellMillis = { 6_000 })
    }
}
