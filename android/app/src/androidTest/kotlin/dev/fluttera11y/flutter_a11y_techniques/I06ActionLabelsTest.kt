// L3 (tree, touch and keyboard) and L4 (TalkBack walk) for I06 Action labels
// on Android. Spec: docs/specs/I06-action-labels.md.
//
// A label is the label of the node's ACTION_CLICK or ACTION_LONG_CLICK.
// TalkBack says it after "Double-tap to" and "Double-tap and hold to"; an
// action without one it calls "activate" and "long press". A label that the
// code changes alone is not sent (FL-280), so the label is read from the
// tree after every action, not taken from the code.
//
// The count is waited for before a label is read. A label that must not have
// changed is read three seconds later, with the state's own text, sent in
// the same frame, as the positive control.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"
private const val CLICK = AccessibilityNodeInfo.ACTION_CLICK
private const val HOLD = AccessibilityNodeInfo.ACTION_LONG_CLICK

/** What a node has when an action is there with no label, and when there is no action. */
private const val NO_LABEL = "(no label)"
private const val NO_ACTION = "(no action)"

private const val MESSAGE = "Ana Ruiz\nLunch on Friday?"

/** An example's control: its identifier's last part, its name, its labels, and what its tap does. */
private class Control(val part: String?, val name: String, val click: String, val hold: String, val did: String)

private val CONTROLS = mapOf(
    "good-button" to Control("order", "Order 1042", "show order details", NO_ACTION, "order details shown"),
    "good-long-press" to Control("message", MESSAGE, "open message", "pin message", "message opened"),
    "good-state" to Control("downloads", "Downloads\nPaused", "resume downloads", NO_ACTION, "downloads resumed"),
    "good-cupertino" to Control("card", "Visa ending 4242", "change payment card", NO_ACTION, "payment card changed"),
    // The defect: no label, though the code gives one (FL-040). No
    // identifier: a TestId would merge the label onto the button.
    "bad-label-lost" to Control(null, "Order 1042", NO_LABEL, NO_ACTION, "order details shown"),
    // The defects of the next two are the words.
    "bad-gesture-in-label" to
        Control("order", "Order 1042", "double-tap to show order details", NO_ACTION, "order details shown"),
    "bad-sentence-label" to
        Control("order", "Order 1042", "Shows the order details.", NO_ACTION, "order details shown"),
    "bad-stale-label" to Control("downloads", "Downloads", "resume downloads", NO_ACTION, "downloads resumed"),
    // The defect: a long press with no label.
    "bad-long-press-unlabelled" to Control("message", MESSAGE, "open message", NO_LABEL, "message opened"),
)

@RunWith(AndroidJUnit4::class)
class I06ActionLabelsTest : TechniqueTest("I06") {
    private fun open(slug: String) = openExample(slug, By.res("i06-$slug-count"))

    override val countName = "action count"

    private fun control(slug: String): AccessibilityNodeInfo = CONTROLS.getValue(slug).let {
        if (it.part == null) named(it.name) else node("i06-$slug-${it.part}")
    }

    private fun AccessibilityNodeInfo.label(action: Int): String {
        val found = actionList.firstOrNull { it.id == action } ?: return NO_ACTION
        return found.label?.toString() ?: NO_LABEL
    }

    private fun last(slug: String) = node("i06-$slug-last").name()

    /** Waits for the count, and then for what the last action was. */
    private fun waitForAction(slug: String, count: Int, did: String) {
        waitForCount(slug, count)
        waitFor("$slug: last action", "Last action: $did") { last(slug) }
    }

    private fun waitFor(what: String, expected: String, read: () -> String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && read() != expected) Thread.sleep(100)
        assertEquals(what, expected, read())
    }

    private fun act(slug: String, action: Int) =
        assertTrue("$slug: the action is taken", control(slug).performAction(action))

    @Test
    fun everyControlIsAButtonWithItsNameAndItsLabels() {
        for ((slug, expected) in CONTROLS) {
            open(slug)
            val node = control(slug)
            assertEquals(slug, BUTTON, node.type())
            assertEquals(slug, expected.name, node.name())
            assertTrue(slug, node.isEnabled)
            assertEquals("$slug: click label", expected.click, node.label(CLICK))
            assertEquals("$slug: long click label", expected.hold, node.label(HOLD))
            // The labels are in no name, hint or tooltip, and on no other node.
            assertTrue(slug, node.tooltipText.isNullOrEmpty())
            assertTrue(slug, node.hintText.isNullOrEmpty())
            val labelled = all().filter { n ->
                listOf(CLICK, HOLD).any { n.label(it) !in listOf(NO_LABEL, NO_ACTION) }
            }
            assertEquals("$slug: nodes with a label", if (slug == "bad-label-lost") 0 else 1, labelled.size)
        }
    }

    @Test
    fun eachActionDoesWhatItsLabelSays() {
        for ((slug, expected) in CONTROLS) {
            open(slug)
            act(slug, CLICK)
            waitForAction(slug, 1, expected.did)
            if (expected.hold == NO_ACTION) continue
            act(slug, HOLD)
            waitForAction(slug, 2, "message pinned")
            // The button under the row does the same as the long press.
            assertEquals(slug, "Unpin message", node("i06-$slug-pin").name())
            assertTrue(slug, node("i06-$slug-pin").performAction(CLICK))
            waitForAction(slug, 3, "message unpinned")
        }
    }

    @Test
    fun goodState_theClickLabelFollowsTheState() {
        val slug = "good-state"
        open(slug)
        for ((n, state, label) in listOf(Triple(1, "Running", "pause downloads"), Triple(2, "Paused", "resume downloads"))) {
            act(slug, CLICK)
            waitForCount(slug, n)
            waitFor("$slug: name", "Downloads\n$state") { control(slug).name() }
            waitFor("$slug: click label", label) { control(slug).label(CLICK) }
        }
    }

    @Test
    fun goodLongPress_theLongClickLabelFollowsTheState() {
        val slug = "good-long-press"
        open(slug)
        for ((n, name, label) in listOf(Triple(1, "$MESSAGE Pinned", "unpin message"), Triple(2, MESSAGE, "pin message"))) {
            act(slug, HOLD)
            waitForCount(slug, n)
            waitFor("$slug: name", name) { control(slug).name() }
            waitFor("$slug: long click label", label) { control(slug).label(HOLD) }
            assertEquals("$slug: click label", "open message", control(slug).label(CLICK))
        }
    }

    /**
     * FL-280, by the action TalkBack sends and by touch. Written to fail when
     * Flutter sends a label that changes alone.
     */
    @Test
    fun badStaleLabel_theLabelStaysResumeDownloadsWithDownloadsRunning() {
        val slug = "bad-stale-label"
        for (touch in listOf(false, true)) {
            open(slug)
            for ((n, state, did) in listOf(Triple(1, "Running", "downloads resumed"), Triple(2, "Paused", "downloads paused"),
                Triple(3, "Running", "downloads resumed"))) {
                if (touch) {
                    val box = Rect().also { control(slug).getBoundsInScreen(it) }
                    device.click(box.centerX(), box.centerY())
                } else act(slug, CLICK)
                waitForAction(slug, n, did)
                waitFor("$slug: the state", state) { node("i06-$slug-state").name() }
                Thread.sleep(3_000)
                assertEquals("$slug: click label while $state, touch=$touch (FL-280)", "resume downloads",
                    control(slug).label(CLICK))
            }
        }
    }

    @Test
    fun aLongPressByTouchPinsTheMessage() {
        for (slug in listOf("good-long-press", "bad-long-press-unlabelled")) {
            open(slug)
            val box = Rect().also { control(slug).getBoundsInScreen(it) }
            // 200 steps of 5 ms with no movement: held for a second.
            device.swipe(box.centerX(), box.centerY(), box.centerX(), box.centerY(), 200)
            waitForAction(slug, 1, "message pinned")
        }
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /** The nodes with an identifier or a name that report keyboard focus, or "none". */
    private fun stop(): String = all().filter { it.isFocused }
        .map { it.viewIdResourceName.orEmpty().ifEmpty { it.name() } }.filter { it.isNotEmpty() }
        .joinToString().ifEmpty { "none" }

    /**
     * Opens [slug] and tabs to [id]: Back first, then the controls in order.
     * The first Tab of a run can be used up leaving touch mode, so Back is
     * tabbed to until it reports focus.
     */
    private fun tabTo(slug: String, id: String) {
        open(slug)
        val active = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < active) Thread.sleep(250)
        for (n in 1..3) {
            key("TAB")
            val end = System.currentTimeMillis() + 3_000
            while (System.currentTimeMillis() < end && stop() == "none") Thread.sleep(100)
            if (stop() != "none") break
        }
        waitFor("$slug: the first stop", "Back") { stop() }
        for (next in listOf("i06-$slug-${CONTROLS.getValue(slug).part}", id).distinct()) {
            key("TAB")
            waitFor("$slug: the next stop", next) { stop() }
        }
    }

    @Test
    fun theKeyboardReachesEachGoodControlAndActs() {
        for (slug in CONTROLS.keys.filter { it.startsWith("good-") }) {
            val expected = CONTROLS.getValue(slug)
            tabTo(slug, "i06-$slug-${expected.part}")
            key("SPACE")
            waitForAction(slug, 1, expected.did)
            key("ENTER")
            waitForCount(slug, 2)
        }
        // What the long press does, by the button under the row.
        tabTo("good-long-press", "i06-good-long-press-pin")
        key("SPACE")
        waitForAction("good-long-press", 1, "message pinned")
    }

    /**
     * L4. Moves TalkBack focus to each stop and logs markers;
     * tool/talkback.py reads the speech from logcat. Skipped unless TalkBack
     * is running.
     *
     * Each control is read as it opens. Where a label changes with the state
     * the action is then performed, the count read, and the control read
     * again ("-again"). The count, plain text, is the walk's liveness
     * control. TalkBack says an action's label after a pause, so each stop
     * is listened to for eight seconds.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        fun focus(marker: String, find: () -> AccessibilityNodeInfo) {
            Log.i(talkBackTag, "FOCUS $marker")
            talkBackFocus(marker, find)
            Thread.sleep(8_000)
        }
        for (slug in CONTROLS.keys) {
            open(slug)
            // Let TalkBack finish announcing the new screen first.
            Thread.sleep(8_000)
            val what = CONTROLS.getValue(slug).part ?: "order"
            // The state before the row, as on the screen: TalkBack's focus must
            // be on the row when it acts, or the state, focused, would not be
            // read again after the change.
            if (slug == "bad-stale-label") focus("i06-$slug-state") { node("i06-$slug-state") }
            focus("i06-$slug-$what") { control(slug) }
            val action = when (slug) {
                "good-long-press" -> HOLD
                "good-state", "bad-stale-label" -> CLICK
                else -> null
            }
            if (action != null) {
                val before = count(slug)
                act(slug, action)
                waitForCount(slug, before + 1)
                // What the change makes TalkBack say is no stop's.
                Thread.sleep(3_000)
                if (slug == "bad-stale-label") focus("i06-$slug-state-again") { node("i06-$slug-state") }
                else focus("i06-$slug-last") { node("i06-$slug-last") }
                focus("i06-$slug-$what-again") { control(slug) }
            }
            focus("i06-$slug-count") { node("i06-$slug-count") }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
