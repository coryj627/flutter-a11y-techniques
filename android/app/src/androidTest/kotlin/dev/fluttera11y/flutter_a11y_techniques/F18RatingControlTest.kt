// L3 (tree) and L4 (TalkBack walk) for F18 Rating control on Android.
// Spec: docs/specs/F18-rating-control.md.
//
// Flutter has no rating widget (FL-690). The good examples are a Material
// slider whose value is worded in stars, an android.widget.SeekBar whose
// content description is "3 of 5 stars, Rating", and a RadioGroup of five
// RadioListTiles. bad-no-value is the same slider with an empty value.
//
// The keyboard: keys are sent with `input keyevent`, as F12's. Every
// keyboard stop is named by the one node that reports isFocused, which
// follows Flutter's keyboard focus (docs/evidence/probes/i01/README.md).
// The count of changes is the positive control for each key: it shows the
// key reached the app.
package dev.fluttera11y.flutter_a11y_techniques

import android.util.Log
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
        "bad-no-value" to Triple("Rating", "Rating", "Rating"),
    )

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /**
     * The node with keyboard focus, from one read of the screen: the last
     * part of an F18 identifier, "none", or "other: ...". Fails if two
     * nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = all().filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val id = focused.single().viewIdResourceName.orEmpty()
        return if (id.startsWith("f18-$slug-")) id.removePrefix("f18-$slug-") else "other: $id ${focused.single().name()}"
    }

    private fun tabTo(slug: String, part: String, max: Int = 8) {
        val seen = mutableListOf<String>()
        for (i in 0 until max) {
            val at = stop(slug)
            seen += at
            if (at == part) return
            key("TAB")
        }
        assertEquals("$slug: Tab to $part, through $seen", part, stop(slug))
    }

    /** Opens [slug] and waits for the app's window to be the active one: a key sent to another acts there. */
    private fun openForKeys(slug: String) {
        open(slug)
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
    }

    /**
     * Opens [slug] afresh, presses Tab n times and then the Right arrow,
     * for n = 1 to 5, until the count shows the rating changed. Returns n
     * and the node that reported keyboard focus just before the Right
     * arrow, or null if no number of Tabs reached the control.
     */
    private fun tabsToTheControl(slug: String): Pair<Int, String>? {
        for (n in 1..5) {
            openForKeys(slug)
            repeat(n) { key("TAB") }
            val at = stop(slug)
            key("DPAD_RIGHT")
            Thread.sleep(500)
            val count = node("f18-$slug-count")
            if (count.name().ifEmpty { count.text?.toString().orEmpty() } == "Changes: 1") return n to at
        }
        return null
    }

    /**
     * Tab's reach is shown by the key path, as on iOS: the Right arrow
     * after n Tabs changes the rating. Two Tabs, Back and then the slider,
     * as on iOS. The node that reports keyboard focus then is still Back,
     * not the slider (FL-692): asserted, so that the test fails when
     * Flutter reports the slider's focus.
     */
    @Test
    fun tabReachesEachSliderAndTheArrowKeysMoveItAStar() {
        for ((slug, descriptions) in sliders) {
            val (_, up, down) = descriptions
            val reached = tabsToTheControl(slug)
            assertTrue("$slug: Tab reaches the slider", reached != null)
            val (tabs, focused) = reached!!
            assertEquals("$slug: Tabs to the slider", 2, tabs)
            assertEquals("$slug: the node reported focused with the slider's keyboard focus (FL-692)", "other:  Back", focused)
            waitFor("$slug after Tab and Right", up) { slider(slug).name() }
            key("DPAD_LEFT")
            waitForCount(slug, 2)
            waitFor("$slug after Left", down) { slider(slug).name() }
            key("DPAD_UP")
            waitForCount(slug, 3)
            waitFor("$slug after Up", up) { slider(slug).name() }
            key("DPAD_DOWN")
            waitForCount(slug, 4)
            waitFor("$slug after Down", down) { slider(slug).name() }
        }
    }

    @Test
    fun tabReachesTheCheckedRadioButtonAndTheArrowKeysMoveTheRating() {
        openForKeys("good-radio")
        tabTo("good-radio", "3")
        var changes = 0
        for ((name, expected) in listOf("DPAD_RIGHT" to 4, "DPAD_RIGHT" to 5, "DPAD_LEFT" to 4, "DPAD_UP" to 3, "DPAD_DOWN" to 4)) {
            key(name)
            waitForCount("good-radio", ++changes)
            waitForChecked(expected)
            assertEquals("good-radio: focus follows the rating after $name", "$expected", stop("good-radio"))
        }
    }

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
    fun badNoValueSaysNoRatingBeforeOrAfterAChange() {
        open("bad-no-value")
        fun check(moment: String) {
            assertEquals(moment, "Rating", slider("bad-no-value").name())
            assertTrue(moment, slider("bad-no-value").stateDescription.isNullOrEmpty())
            // Every node but the defect text, which quotes the stars.
            assertEquals(moment, 0, all().count { it.name().contains("star") && !it.name().startsWith("Defect") })
        }
        check("before")
        // The positive control: the adjust action reaches the app and
        // changes the rating, which the count shows; the tree still says
        // none.
        assertTrue(slider("bad-no-value").performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        waitForCount("bad-no-value", 1)
        check("after")
    }

    /**
     * L4. Moves TalkBack focus to each element and logs markers;
     * tool/talkback.py reads the speech from logcat. Skipped unless
     * TalkBack is running.
     *
     * A change is made with TalkBack's focus kept on the control: the
     * marker is logged, the adjust action TalkBack's swipe sends (or, on a
     * radio button, the click its double-tap sends) is performed on the
     * focused node, and what TalkBack says next is that row. TalkBack's
     * focus is then checked to be still on the control, and the count is
     * the change's positive control. The count is then a stop of its own,
     * the walk's liveness control.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        fun mark(marker: String) = Log.i(talkBackTag, "FOCUS $marker")
        fun focus(marker: String, find: () -> AccessibilityNodeInfo) {
            mark(marker)
            talkBackFocus(marker, find)
            Thread.sleep(6_000)
        }
        fun kept(slug: String, marker: String, action: Int, count: Int, find: () -> AccessibilityNodeInfo) {
            mark(marker)
            assertTrue(marker, find().performAction(action))
            Thread.sleep(6_000)
            waitForCount(slug, count)
            assertTrue("$marker: TalkBack's focus stays on the control", find().isAccessibilityFocused)
        }
        fun option(n: Int) = node("f18-good-radio-$n")
        for (slug in listOf("good-slider", "bad-percent", "bad-unlabelled", "bad-no-value", "good-radio")) {
            open(slug)
            // Let TalkBack finish announcing the new screen first.
            Thread.sleep(8_000)
            if (slug == "good-radio") {
                focus("f18-good-radio-3") { option(3) }
                focus("f18-good-radio-4") { option(4) }
                kept(slug, "f18-good-radio-4-activated", AccessibilityNodeInfo.ACTION_CLICK, 1) { option(4) }
                waitForChecked(4)
            } else {
                if (slug == "bad-unlabelled") focus("f18-bad-unlabelled-text") { named("Rating") }
                focus("f18-$slug-rating") { slider(slug) }
                kept(slug, "f18-$slug-rating-up", AccessibilityNodeInfo.ACTION_SCROLL_FORWARD, 1) { slider(slug) }
                kept(slug, "f18-$slug-rating-down", AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD, 2) { slider(slug) }
            }
            focus("f18-$slug-count") { node("f18-$slug-count") }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
