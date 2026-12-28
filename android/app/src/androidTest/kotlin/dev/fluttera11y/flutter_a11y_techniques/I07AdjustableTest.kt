// L3 (tree and keyboard) and L4 (TalkBack walk) for I07 Adjustable on
// Android. Spec: docs/specs/I07-adjustable.md.
//
// A node with an increase or decrease action is an android.widget.SeekBar
// with the scroll forward and backward actions, which are what TalkBack's
// swipe up and down send. Its description is the value and then the name,
// "Medium, Text size". Straight after an action the bridge puts the node's
// next value there before the app has answered (FL-038), so a test that
// waits for the description cannot tell that the app acted: the count of
// changes is waited for first. bad-next-value's wrong next value is in the
// tree for some 30 milliseconds only after a step that changes the size
// (docs/evidence/probes/i07/android-tree.txt), which a tree test would race:
// that is asserted in the widget test and in what TalkBack says. After a
// step past the end, which changes nothing, it stays, and is asserted here.
//
// Keys are sent with `input keyevent`. The node that reports isFocused
// follows Flutter's keyboard focus, except on a Material slider (FL-692).
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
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
private const val FORWARD = AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
private const val BACKWARD = AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD

private val SLIDERS = listOf("good-material", "good-cupertino", "bad-stuck-step", "bad-next-value")
private val MOVED = listOf("good-material", "good-cupertino", "bad-next-value")
private val CUPERTINO = listOf("good-cupertino", "bad-no-adjust", "bad-next-value")

@RunWith(AndroidJUnit4::class)
class I07AdjustableTest : TechniqueTest("I07") {
    private fun open(slug: String) = openExample(slug, By.res("i07-$slug-count"))

    override val countName = "change count"

    private fun control(slug: String) = node("i07-$slug-size")

    private fun AccessibilityNodeInfo.has(action: Int) = actionList.any { it.id == action }

    private fun waitForText(slug: String, expected: String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && control(slug).name() != expected) Thread.sleep(100)
        assertEquals("description of $slug", expected, control(slug).name())
    }

    /** Three seconds, as long as a positive move is waited for, with nothing changed. */
    private fun assertNothingChanges(slug: String, what: String, count: Int, text: String) {
        Thread.sleep(3_000)
        assertEquals("$slug: changes after $what", count, count(slug))
        assertEquals("$slug: description after $what", text, control(slug).name())
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /** The nodes with an identifier or a name that report keyboard focus. */
    private fun stop(): String {
        val focused = all().filter { it.isFocused }.map { it.viewIdResourceName.orEmpty().ifEmpty { it.name() } }
            .filter { it.isNotEmpty() }
        assertTrue("nodes with focus: $focused", focused.size <= 1)
        return focused.firstOrNull() ?: "none"
    }

    private fun waitForStop(expected: String, what: String) {
        val end = System.currentTimeMillis() + 3_000
        while (System.currentTimeMillis() < end && stop() != expected) Thread.sleep(100)
        assertEquals(what, expected, stop())
    }

    /**
     * Tab until Back, the first stop of an example, has focus. The first
     * Tab of a run can be used up leaving touch mode, as other techniques'
     * tests found; then no node reports focus and the next one goes to Back.
     */
    private fun tabToBack(slug: String) {
        for (n in 1..3) {
            key("TAB")
            val end = System.currentTimeMillis() + 3_000
            while (System.currentTimeMillis() < end && stop() == "none") Thread.sleep(100)
            if (stop() != "none") break
        }
        assertEquals("$slug: the first stop", "Back", stop())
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

    @Test
    fun everySliderIsASeekBarReadingMediumTextSize() {
        for (slug in SLIDERS) {
            open(slug)
            assertEquals(slug, 1, all().count { it.type() == SEEK_BAR })
            val node = control(slug)
            assertEquals(slug, SEEK_BAR, node.type())
            assertEquals(slug, "Medium, Text size", node.name())
            assertTrue(slug, node.isEnabled)
            assertTrue(slug, node.has(FORWARD))
            assertTrue(slug, node.has(BACKWARD))
            // The value is only in the description, as for F10's sliders.
            assertNull(slug, node.rangeInfo)
            assertTrue(slug, node.stateDescription.isNullOrEmpty())
            // The visible value is not a node of its own.
            assertEquals(slug, 1, all().count { it.name().contains("Medium") && !it.name().startsWith("Defect") &&
                !it.name().contains("swipe", ignoreCase = true) && !it.name().contains("Swiping") })
        }
    }

    @Test
    fun eachAdjustActionMovesItOneSizeAndItStopsAtTheEnds() {
        for (slug in MOVED) {
            open(slug)
            var changes = 0
            for ((action, size) in listOf(FORWARD to "Large", FORWARD to "Extra large", BACKWARD to "Large",
                BACKWARD to "Medium", BACKWARD to "Small")) {
                assertTrue("$slug to $size", control(slug).performAction(action))
                waitForCount(slug, ++changes)
                waitForText(slug, "$size, Text size")
                // Past an end the size stays. The app then has nothing to
                // send, so what the bridge put in stays too (FL-038): in
                // bad-next-value, its defect, "100%" while the screen says
                // "Extra large", and "0%" at "Small". The step back that
                // follows is the positive control.
                val percent = mapOf("Extra large" to "100%", "Small" to "0%")[size] ?: continue
                assertTrue("$slug past $size", control(slug).performAction(action))
                assertNothingChanges(slug, "a step past $size", changes,
                    "${if (slug == "bad-next-value") percent else size}, Text size")
            }
            assertTrue(slug, control(slug).performAction(FORWARD))
            waitForCount(slug, changes + 1)
            waitForText(slug, "Medium, Text size")
        }
    }

    /**
     * Two Tabs, Back and then the slider, shown by what the arrow keys do
     * after them: the node that reports keyboard focus is still Back
     * (FL-692), asserted so that the test fails when Flutter reports it.
     */
    @Test
    fun goodMaterial_tabReachesTheSliderAndEachArrowKeyIsOneSize() {
        val slug = "good-material"
        openForKeys(slug)
        tabToBack(slug)
        key("TAB")
        var changes = 0
        for ((name, size) in listOf("DPAD_RIGHT" to "Large", "DPAD_LEFT" to "Medium", "DPAD_UP" to "Large",
            "DPAD_DOWN" to "Medium", "DPAD_DOWN" to "Small")) {
            key(name)
            waitForCount(slug, ++changes)
            waitForText(slug, "$size, Text size")
        }
        assertEquals("$slug: the node reported focused with the slider's focus (FL-692)", "Back", stop())
    }

    @Test
    fun cupertino_tabGoesPastTheSliderToTheButtonsAndSpaceMovesTheSize() {
        for (slug in CUPERTINO) {
            openForKeys(slug)
            tabToBack(slug)
            // The slider is between Back and Smaller, and takes no focus (FL-120).
            key("TAB")
            waitForStop("i07-$slug-smaller", "$slug: the second Tab")
            key("TAB")
            waitForStop("i07-$slug-larger", "$slug: the third Tab")
            key("SPACE")
            waitForCount(slug, 1)
            waitForText(slug, "Large, Text size")
            assertEquals("$slug: focus stays below the end", "i07-$slug-larger", stop())
            if (slug != "good-cupertino") continue
            // At Extra large, Larger is disabled, and focus goes to the
            // control focused before it (FL-633), which the next Space
            // presses. Written to fail when focus stays.
            key("SPACE")
            waitForCount(slug, 2)
            waitForText(slug, "Extra large, Text size")
            waitForStop("i07-$slug-smaller", "$slug: focus at the end (FL-633)")
            // FL-001: Larger, disabled, is still enabled with its click
            // action. Written to fail when a CupertinoButton says so.
            val larger = node("i07-$slug-larger")
            assertTrue("$slug: Larger enabled at Extra large (FL-001)", larger.isEnabled)
            assertTrue("$slug: Larger's click action at Extra large (FL-001)", larger.hasClickAction())
            key("SPACE")
            waitForCount(slug, 3)
            waitForText(slug, "Large, Text size")
        }
    }

    // Each bad example is asserted to have its named defect.

    @Test
    fun badStuckStep_noAdjustActionAndNoArrowKeyMovesIt_aTapDoes() {
        val slug = "bad-stuck-step"
        openForKeys(slug)
        // Two Tabs reach the slider, as in good-material, the same screen
        // but for the step.
        tabToBack(slug)
        key("TAB")
        for (name in listOf("DPAD_RIGHT", "DPAD_RIGHT", "DPAD_LEFT", "DPAD_UP", "DPAD_DOWN")) {
            key(name)
            assertNothingChanges(slug, name, 0, "Medium, Text size")
        }
        // The positive control for the keys. Tab goes from the slider, the
        // last stop, round to Back; Down from Back to the slider; Tab to
        // Back again, whose Space closes the example. Without the Down,
        // Tab would go on to the slider, and Space there does nothing. So
        // an arrow key arrives by this path in this launch, and focus was
        // on the slider; not that each of the five above arrived.
        key("TAB")
        key("DPAD_DOWN")
        key("TAB")
        key("SPACE")
        val end = System.currentTimeMillis() + 5_000
        val isOpen = { all().any { it.viewIdResourceName == "i07-$slug-count" } }
        while (isOpen() && System.currentTimeMillis() < end) Thread.sleep(100)
        assertFalse("$slug: Tab, Down, Tab end on Back, and Space there closes the example", isOpen())
        open(slug)
        for (action in listOf(FORWARD, FORWARD, BACKWARD, BACKWARD)) {
            assertTrue("the slider takes the action", control(slug).performAction(action))
            assertNothingChanges(slug, "an adjust action", 0, "Medium, Text size")
        }
        // The positive control: a tap near the end of the track, which is
        // halfway down the node, between the text and the value.
        scrollToEnd()
        val box = Rect().also { control(slug).getBoundsInScreen(it) }
        device.click(box.right - box.width() / 50, box.centerY())
        waitForCount(slug, 1)
        waitForText(slug, "Extra large, Text size")
    }

    @Test
    fun badNoAdjust_isAPlainViewWithNoAdjustAction_theButtonsMoveIt() {
        val slug = "bad-no-adjust"
        open(slug)
        assertEquals(0, all().count { it.type() == SEEK_BAR })
        val node = control(slug)
        assertEquals("android.view.View", node.type())
        assertEquals("Medium, Text size", node.name())
        assertTrue(node.stateDescription.isNullOrEmpty())
        for (action in listOf(FORWARD, BACKWARD)) {
            assertFalse(node.has(action))
            assertFalse(control(slug).performAction(action))
        }
        assertNothingChanges(slug, "the adjust actions", 0, "Medium, Text size")
        // The positive control: the setting works, by its button.
        assertTrue(node("i07-$slug-larger").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForCount(slug, 1)
        waitForText(slug, "Large, Text size")
    }

    /**
     * L4. Moves TalkBack focus to each element and logs markers;
     * tool/talkback.py reads the speech from logcat. Skipped unless
     * TalkBack is running.
     *
     * A step is made with TalkBack's focus kept on the control: the marker
     * is logged, the action TalkBack's swipe sends is performed on the
     * focused node, and what TalkBack says next is that row; its focus is
     * then checked to be still there. bad-no-adjust refuses the actions, so
     * its size is changed by its button and the control read again. The
     * count, a stop of its own, is the walk's liveness control.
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
        for (slug in SLIDERS + "bad-no-adjust") {
            open(slug)
            // Let TalkBack finish announcing the new screen first.
            Thread.sleep(8_000)
            focus("i07-$slug-size") { control(slug) }
            if (slug == "bad-no-adjust") {
                // Both actions in one row, which must be silent.
                mark("i07-$slug-size-adjust")
                for (action in listOf(FORWARD, BACKWARD)) assertFalse("$slug: the action is refused", control(slug).performAction(action))
                Thread.sleep(6_000)
                waitForCount(slug, 0)
                assertTrue("$slug: TalkBack's focus stays on the control", control(slug).isAccessibilityFocused)
            } else {
                for ((name, action) in listOf("up" to FORWARD, "down" to BACKWARD)) {
                    val before = count(slug)
                    mark("i07-$slug-size-$name")
                    assertTrue("$slug $name: the action is taken", control(slug).performAction(action))
                    Thread.sleep(6_000)
                    waitForCount(slug, if (slug in MOVED) before + 1 else before)
                    assertTrue("$slug $name: TalkBack's focus stays on the control", control(slug).isAccessibilityFocused)
                }
            }
            if (slug in CUPERTINO) {
                focus("i07-$slug-larger") { node("i07-$slug-larger") }
                val before = count(slug)
                // What the button's double-tap sends. TalkBack says nothing
                // of the change: the size is read on going back to it.
                mark("i07-$slug-larger-pressed")
                assertTrue(node("i07-$slug-larger").performAction(AccessibilityNodeInfo.ACTION_CLICK))
                Thread.sleep(6_000)
                waitForCount(slug, before + 1)
                focus("i07-$slug-size-again") { control(slug) }
            }
            focus("i07-$slug-count") { node("i07-$slug-count") }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
