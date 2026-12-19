// L3 (tree) and L4 (TalkBack walk) for F18 Rating control on Android.
// Spec: docs/specs/F18-rating-control.md.
//
// Flutter has no rating widget (FL-690). The good examples are a Material
// slider whose value is worded in stars, an android.widget.SeekBar whose
// content description is "3 of 5 stars, Rating", and a RadioGroup of five
// RadioListTiles. The keyboard is checked in the widget tests and on the
// web, as for F10.
package dev.fluttera11y.flutter_a11y_techniques

import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val SEEK_BAR = "android.widget.SeekBar"
private const val RADIO_BUTTON = "android.widget.RadioButton"
private const val RADIO_GROUP = "android.widget.RadioGroup"
private const val BUTTON = "android.widget.Button"

@RunWith(AndroidJUnit4::class)
class F18RatingControlTest : TechniqueTest("F18") {
    private fun open(slug: String) = openExample(slug, By.res("f18-$slug-count"))

    override val countName = "change count"

    private fun slider(slug: String) = node("f18-$slug-rating")

    private fun ofType(type: String) = all().filter { it.type() == type }

    private fun stars(n: Int) = if (n == 1) "1 star" else "$n stars"

    private fun waitFor(what: String, expected: String, read: () -> String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && read() != expected) Thread.sleep(100)
        assertEquals(what, expected, read())
    }

    /** The checked option of good-radio, waited for until it is [expected] alone. */
    private fun waitForChecked(expected: Int) {
        val checked = { (1..5).filter { node("f18-good-radio-$it").isChecked } }
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && checked() != listOf(expected)) Thread.sleep(100)
        assertEquals(listOf(expected), checked())
    }

    // slug -> (description at the start, after one increase, after a
    // decrease from there).
    private val sliders = linkedMapOf(
        "good-slider" to Triple("3 of 5 stars, Rating", "4 of 5 stars, Rating", "3 of 5 stars, Rating"),
        "bad-percent" to Triple("60%, Rating", "80%, Rating", "60%, Rating"),
        "bad-unlabelled" to Triple("3 of 5 stars", "4 of 5 stars", "3 of 5 stars"),
    )

    @Test
    fun everySliderIsASeekBarWithItsValueAndTheAdjustActionsChangeIt() {
        for ((slug, descriptions) in sliders) {
            val (start, up, down) = descriptions
            open(slug)
            assertEquals(slug, 1, ofType(SEEK_BAR).size)
            val node = slider(slug)
            assertEquals(slug, SEEK_BAR, node.type())
            assertEquals(slug, start, node.name())
            assertTrue(slug, node.isEnabled)
            assertTrue(slug, node.isFocusable)
            // No RangeInfo, as for F10: the value is only in the description.
            assertNull(slug, node.rangeInfo)
            assertTrue(slug, node.stateDescription.isNullOrEmpty())
            // The adjust actions TalkBack's swipes send.
            assertTrue(slug, node.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
            waitForCount(slug, 1)
            waitFor("description of $slug", up) { slider(slug).name() }
            assertTrue(slug, slider(slug).performAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD))
            waitForCount(slug, 2)
            waitFor("description of $slug", down) { slider(slug).name() }
        }
    }

    @Test
    fun goodSliderShowsTheValueOnceToTalkBack() {
        open("good-slider")
        // The value shown under the slider is excluded: it is not a node
        // of its own beside the slider's.
        assertEquals(1, all().count { it.name().contains("3 of 5 stars") })
    }

    @Test
    fun goodRadioIsARadioGroupNamedRatingOfFiveOptions() {
        open("good-radio")
        val group = ofType(RADIO_GROUP).single()
        assertEquals("Rating", group.name())
        val radios = ofType(RADIO_BUTTON)
        assertEquals(5, radios.size)
        assertTrue(radios.all { it.parent == group })
        for (n in 1..5) {
            val option = node("f18-good-radio-$n")
            assertEquals("option $n", RADIO_BUTTON, option.type())
            assertEquals("option $n", stars(n), option.name())
            assertTrue("option $n", option.isCheckable)
            assertEquals("option $n", n == 3, option.isChecked)
        }
        // ACTION_CLICK, what TalkBack's double-tap sends.
        assertTrue(node("f18-good-radio-4").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForCount("good-radio", 1)
        waitForChecked(4)
    }

    // Each bad example is asserted to have its named defect.

    @Test
    fun badUnlabelledHasTheTextAsANodeOfItsOwn() {
        open("bad-unlabelled")
        assertEquals("3 of 5 stars", slider("bad-unlabelled").name())
        val text = named("Rating")
        assertFalse(text.type() == SEEK_BAR)
        assertEquals(1, all().count { it.name() == "Rating" })
    }

    @Test
    fun badNoValueStarsAreButtonsWithNoStateBeforeAndAfterAClick() {
        open("bad-no-value")
        assertEquals(0, ofType(SEEK_BAR).size + ofType(RADIO_BUTTON).size)
        fun check(moment: String) {
            for (n in 1..5) {
                val star = node("f18-bad-no-value-$n")
                assertEquals("$moment star $n", BUTTON, star.type())
                assertEquals("$moment star $n", stars(n), star.name())
                assertFalse("$moment star $n", star.isCheckable)
                assertFalse("$moment star $n", star.isChecked)
                assertFalse("$moment star $n", star.isSelected)
                assertTrue("$moment star $n", star.stateDescription.isNullOrEmpty())
            }
        }
        check("before")
        // The positive control: the click reaches the app and changes the
        // rating, which the count shows, and the tree still has no state.
        assertTrue(node("f18-bad-no-value-4").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForCount("bad-no-value", 1)
        check("after")
    }

    /**
     * L4. Moves TalkBack focus to each element and logs markers;
     * tool/talkback.py reads the speech from logcat. A `-changed` stop is
     * read after a change made with TalkBack's focus on the count. Skipped
     * unless TalkBack is running.
     */
    @Test
    fun talkBackWalk() {
        // TalkBack's focus goes to the count, a stop of its own, so that
        // what it says there is not credited to the stop before; the
        // change is made with its focus there, and the element is focused
        // again.
        fun changed(slug: String, marker: String, change: () -> Unit, find: () -> AccessibilityNodeInfo) = listOf(
            Stop("f18-$slug-count") { node("f18-$slug-count") },
            Stop("$marker-changed", {
                change()
                Thread.sleep(2_000)
            }, find),
        )
        fun sliderWalk(slug: String) = slug to listOf(
            Stop("f18-$slug-rating") { slider(slug) },
        ) + changed(slug, "f18-$slug-rating", {
            slider(slug).performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)
        }) { slider(slug) }
        fun option(slug: String, n: Int) = node("f18-$slug-$n")
        val walk: List<Pair<String, List<Stop>>> = listOf(
            sliderWalk("good-slider"),
            sliderWalk("bad-percent"),
            "bad-unlabelled" to listOf(
                Stop("f18-bad-unlabelled-text") { named("Rating") },
                Stop("f18-bad-unlabelled-rating") { slider("bad-unlabelled") },
            ),
            "good-radio" to listOf(
                Stop("f18-good-radio-3") { option("good-radio", 3) },
                Stop("f18-good-radio-4") { option("good-radio", 4) },
            ) + changed("good-radio", "f18-good-radio-4", {
                option("good-radio", 4).performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }) { option("good-radio", 4) },
            "bad-no-value" to listOf(
                Stop("f18-bad-no-value-3") { option("bad-no-value", 3) },
                Stop("f18-bad-no-value-4") { option("bad-no-value", 4) },
            ) + changed("bad-no-value", "f18-bad-no-value-4", {
                option("bad-no-value", 4).performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }) { option("bad-no-value", 4) },
        )
        talkBackWalk(walk, open = ::open, dwellMillis = { 6_000 })
    }
}
