// L3 (tree, drag and keyboard) and L4 (TalkBack) for I13 Drag and drop
// alternatives on Android. Spec: docs/specs/I13-drag-and-drop-alternatives.md.
//
// Every move is read from where the trails are on the screen, and from the
// status line. Every keyboard stop is named: after each key the test names
// the one node that reports isFocused, which follows Flutter's keyboard
// focus (docs/evidence/probes/i01/README.md). Keys are sent with `input`.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.os.SystemClock
import android.util.Log
import android.view.InputDevice
import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val TRAILS = listOf("Lake loop", "Mill path", "Fern walk", "Ridge way")
private const val START = "Lake loop, Mill path, Fern walk, Ridge way"
private const val LISTS = "Lake loop, Mill path, Fern walk | Ridge way"
private val ONE_LIST = listOf("good-material", "good-cupertino")
private val ALL = listOf("good-material", "good-cupertino", "good-widgets", "bad-actions-only", "bad-drag-only", "bad-focus-lost")

// The list's own actions, on a trail that can go both ways.
private val UP = listOf("Move to the start", "Move up")
private val DOWN = listOf("Move down", "Move to the end")

// How long TalkBack is given after each step of the walk.
private const val STEP_MILLIS = 6_000L

@RunWith(AndroidJUnit4::class)
class I13DragAndDropAlternativesTest : TechniqueTest("I13") {

    /** Opens [slug] and scrolls to its end: on CI's 320 by 640 screen the example is below the view, and fits it. */
    private fun open(slug: String) {
        openExample(slug, By.res("i13-$slug-status"), settleMillis = 1_000)
        scrollToEnd()
    }

    private fun AccessibilityNodeInfo.label(): String =
        name().ifEmpty { text?.toString().orEmpty() }.ifEmpty { tooltipText?.toString().orEmpty() }

    private fun AccessibilityNodeInfo.ownActions(): List<String> =
        actionList.mapNotNull { it.label?.toString() }.filter { it.startsWith("Move") }.sorted()

    private fun AccessibilityNodeInfo.bounds() = Rect().also { getBoundsInScreen(it) }

    /** The one node with the label [text]. */
    private fun one(text: String): AccessibilityNodeInfo {
        val found = all().filter { it.label() == text }
        assertEquals("nodes labelled \"$text\"", 1, found.size)
        return found.single()
    }

    /** The trails from top to bottom; "|" where the heading Saturday comes between two. */
    private fun order(): String {
        val nodes = all()
        fun top(text: String) = nodes.firstOrNull { it.label() == text }?.bounds()?.centerY()
        val byTop = TRAILS.mapNotNull { t -> top(t)?.let { t to it } }.sortedBy { it.second }
        val line = top("Saturday") ?: return byTop.joinToString(", ") { it.first }
        return byTop.filter { it.second < line }.joinToString(", ") { it.first } + " | " +
            byTop.filter { it.second > line }.joinToString(", ") { it.first }
    }

    private fun status(slug: String) = node("i13-$slug-status").label()

    private fun waitFor(what: String, expected: String, read: () -> String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && read() != expected) Thread.sleep(100)
        assertEquals(what, expected, read())
    }

    private fun waitStatus(slug: String, expected: String) = waitFor("$slug: the status line", expected) { status(slug) }
    private fun waitOrder(what: String, expected: String) = waitFor(what, expected) { order() }

    private fun press(name: String) {
        assertTrue("click $name", one(name).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        Thread.sleep(700)
    }

    /** Performs the row's own action [action], as TalkBack's actions menu does. */
    private fun own(trail: String, action: String) {
        val node = one(trail)
        val id = node.actionList.firstOrNull { it.label?.toString() == action }?.id
            ?: throw AssertionError("$trail has no action \"$action\": ${node.ownActions()}")
        assertTrue("$trail: $action", node.performAction(id))
        Thread.sleep(700)
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun shiftTab() {
        // As I03 sends it: `input keycombination` reached Flutter as a plain
        // Tab (first run, 2026-12-24).
        val t = SystemClock.uptimeMillis()
        val shift = KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON
        fun event(time: Long, action: Int, code: Int, meta: Int) = KeyEvent(
            time, time, action, code, 0, meta, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, 0,
            InputDevice.SOURCE_KEYBOARD)
        inst.sendKeySync(event(t, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_SHIFT_LEFT, shift))
        inst.sendKeySync(event(t + 10, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_TAB, shift))
        inst.sendKeySync(event(t + 20, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_TAB, shift))
        inst.sendKeySync(event(t + 30, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_SHIFT_LEFT, 0))
        Thread.sleep(700)
    }

    /** The label of the one node with keyboard focus, or "none". */
    private fun stop(): String {
        val focused = all().filter { it.isFocused && it.label().isNotEmpty() }
        assertTrue("nodes with focus: ${focused.map { it.label() }}", focused.size <= 1)
        return focused.firstOrNull()?.label() ?: "none"
    }

    /** Tab until [name] has focus. */
    private fun tabTo(name: String, max: Int = 14) {
        for (i in 0 until max) {
            if (stop() == name) return
            key("TAB")
        }
        assertEquals("Tab to $name", name, stop())
    }

    @Test
    fun eachTrailIsOneNode_nameRoleStateAndTheListsOwnActions() {
        for (slug in ALL) {
            open(slug)
            for ((i, trail) in TRAILS.withIndex()) {
                val node = one(trail)
                val list = slug != "good-widgets" && slug != "bad-drag-only"
                val expected = if (!list) emptyList() else
                    (if (i < 3) DOWN else emptyList()) + (if (i > 0) UP else emptyList())
                assertEquals("$slug $trail: the list's own actions", expected.sorted(), node.ownActions())
                val radio = slug.startsWith("good")
                assertEquals("$slug $trail: checkable", radio, node.isCheckable)
                assertEquals("$slug $trail: click action", radio, node.hasClickAction())
                if (radio) {
                    assertEquals("$slug $trail: class", "android.widget.RadioButton", node.type())
                    assertEquals("$slug $trail: checked", trail == "Lake loop", node.isChecked)
                }
            }
            // The list's actions are on no other node, and no radio button
            // is without a name.
            for (node in all()) if (node.ownActions().isNotEmpty() || node.type() == "android.widget.RadioButton") {
                assertTrue("$slug: \"${node.label()}\"", node.label() in TRAILS)
            }
            assertEquals("$slug: status line", View.ACCESSIBILITY_LIVE_REGION_POLITE, node("i13-$slug-status").liveRegion)
        }
    }

    @Test
    fun theListsOwnActionsMoveATrail() {
        for (slug in ONE_LIST + "bad-actions-only") {
            open(slug)
            for ((action, order, place) in listOf(
                Triple("Move down", "Mill path, Lake loop, Fern walk, Ridge way", 2),
                Triple("Move to the end", "Mill path, Fern walk, Ridge way, Lake loop", 4),
                Triple("Move up", "Mill path, Fern walk, Lake loop, Ridge way", 3),
                Triple("Move to the start", START, 1),
            )) {
                own("Lake loop", action)
                waitStatus(slug, "Lake loop is now $place of 4")
                waitOrder("$slug: $action", order)
            }
        }
    }

    @Test
    fun theButtonsMoveATrailToBothEnds_whereTheyAreDisabled() {
        for (slug in ONE_LIST) {
            open(slug)
            // FL-001: a disabled CupertinoButton is reported enabled.
            val off = slug == "good-cupertino"
            fun ends(place: Int) {
                assertEquals("$slug up at $place", if (place == 1) off else true, one("Move Lake loop up").isEnabled)
                assertEquals("$slug down at $place", if (place == 4) off else true, one("Move Lake loop down").isEnabled)
            }
            ends(1)
            for ((way, order, place) in listOf(
                Triple("down", "Mill path, Lake loop, Fern walk, Ridge way", 2),
                Triple("down", "Mill path, Fern walk, Lake loop, Ridge way", 3),
                Triple("down", "Mill path, Fern walk, Ridge way, Lake loop", 4),
                Triple("up", "Mill path, Fern walk, Lake loop, Ridge way", 3),
                Triple("up", "Mill path, Lake loop, Fern walk, Ridge way", 2),
                Triple("up", START, 1),
            )) {
                press("Move Lake loop $way")
                waitStatus(slug, "Lake loop is now $place of 4")
                waitOrder("$slug: $way", order)
                ends(place)
            }
        }
        open("good-widgets")
        press("Move Lake loop to Saturday")
        waitOrder("good-widgets: to Saturday", "Mill path, Fern walk | Ridge way, Lake loop")
        press("Move Lake loop to Ideas")
        waitOrder("good-widgets: to Ideas", "Mill path, Fern walk, Lake loop | Ridge way")
        waitStatus("good-widgets", "Lake loop is now in Ideas")
    }

    @Test
    fun aTapOnATrailsNameChoosesIt() {
        for (slug in ONE_LIST + "good-widgets") {
            open(slug)
            val row = one("Mill path").bounds()
            // The name, not the radio button at the start of the row.
            device.click(row.left + row.width() * 2 / 5, row.centerY())
            waitFor("$slug: Mill path checked", "true") { one("Mill path").isChecked.toString() }
            one(if (slug == "good-widgets") "Move Mill path to Saturday" else "Move Mill path up")
            assertEquals("$slug: nothing moved", "Nothing moved yet", status(slug))
        }
    }

    @Test
    fun theDragMovesATrail_fromItsHandleOnly() {
        val density = inst.targetContext.resources.displayMetrics.density
        val inset = (24 * density).toInt()
        for (slug in ONE_LIST + "bad-focus-lost") {
            open(slug)
            fun drag(hold: Boolean, x: (Rect) -> Int) {
                // Where the row is now: on a small screen the page scrolls
                // under a drag that moves no trail.
                scrollToEnd()
                val row = one("Lake loop").bounds()
                val by = one("Mill path").bounds().centerY() - row.centerY()
                val x = x(row)
                val to = row.centerY() + by * 4 / 3
                if (hold) device.drag(x, row.centerY(), x, to, 60) else device.swipe(x, row.centerY(), x, to, 60)
                Thread.sleep(1_500)
            }
            drag(hold = true) { it.centerX() }
            assertEquals("$slug: a long press and drag on the name", START, order())
            drag(hold = false) { if (slug == "bad-focus-lost") it.left + inset else it.right - inset }
            waitOrder("$slug: a drag from the handle", "Mill path, Lake loop, Fern walk, Ridge way")
            waitStatus(slug, "Lake loop is now 2 of 4")
        }
        open("bad-actions-only")
        val row = one("Lake loop").bounds()
        val by = one("Mill path").bounds().centerY() - row.centerY()
        device.drag(row.centerX(), row.centerY(), row.centerX(), row.centerY() + by * 4 / 3, 60)
        waitOrder("bad-actions-only: a long press and drag", "Mill path, Lake loop, Fern walk, Ridge way")
        for (slug in listOf("good-widgets", "bad-drag-only")) {
            open(slug)
            val from = one("Lake loop").bounds()
            val to = one("Ridge way").bounds()
            device.swipe(from.centerX(), from.centerY(), from.centerX(), to.centerY(), 60)
            Thread.sleep(1_500)
            // On a small screen that drag scrolled the page.
            scrollToEnd()
            assertEquals("$slug: a drag from the name", LISTS, order())
            device.swipe(from.right - inset, one("Lake loop").bounds().centerY(), from.centerX(), one("Ridge way").bounds().centerY(), 60)
            waitOrder("$slug: a drag from the handle", "Mill path, Fern walk | Ridge way, Lake loop")
        }
    }

    @Test
    fun tabReachesTheChosenTrailAndTheButtons_andNothingInTheBadExamples() {
        for (slug in ONE_LIST + "good-widgets") {
            open(slug)
            tabTo("Back", max = 3)
            key("TAB")
            assertEquals("$slug: after Back", "Lake loop", stop())
            key("TAB")
            assertEquals("$slug: after the trail", if (slug == "good-widgets") "Move Lake loop to Saturday" else "Move Lake loop down", stop())
        }
        for (slug in listOf("bad-actions-only", "bad-drag-only")) {
            open(slug)
            tabTo("Back", max = 3)
            val stops = (1..4).map { key("TAB"); stop() }
            // The whole round: Tab comes back to Back and nothing else.
            assertTrue("$slug: Tab stops $stops", stops.all { it == "Back" || it == "none" } )
        }
    }

    @Test
    fun enterOnMoveDownKeepsFocusUntilTheEnd() {
        for (slug in ONE_LIST) {
            open(slug)
            tabTo("Move Lake loop down")
            for (place in 2..3) {
                key("ENTER")
                waitStatus(slug, "Lake loop is now $place of 4")
                assertEquals("$slug: focus at $place", "Move Lake loop down", stop())
            }
            // FL-633: at the end focus goes to the control before, here the
            // trail's own radio button, where the next Enter moves nothing.
            key("ENTER")
            waitStatus(slug, "Lake loop is now 4 of 4")
            assertEquals("$slug: focus at the end (FL-633)", "Lake loop", stop())
            key("ENTER")
            assertEquals("$slug: the next Enter", "Mill path, Fern walk, Ridge way, Lake loop", order())
        }
        open("good-widgets")
        tabTo("Move Lake loop to Saturday")
        for ((list, name) in listOf("Saturday" to "Move Lake loop to Ideas", "Ideas" to "Move Lake loop to Saturday")) {
            key("ENTER")
            waitStatus("good-widgets", "Lake loop is now in $list")
            assertEquals("good-widgets: focus", name, stop())
        }
    }

    /** FL-633, the other way there. Written to fail when focus stays. */
    @Test
    fun atTheStartMoveUpHandsFocusToMoveDown_whichTheNextEnterPresses() {
        for (slug in ONE_LIST) {
            open(slug)
            tabTo("Move Lake loop down")
            key("ENTER")
            waitStatus(slug, "Lake loop is now 2 of 4")
            shiftTab()
            assertEquals("$slug: Shift+Tab", "Move Lake loop up", stop())
            key("ENTER")
            waitStatus(slug, "Lake loop is now 1 of 4")
            // Waited for: read once, focus was still on Move up in one run at
            // 320 by 640 (2026-12-25), and in none of the six after it.
            waitFor("$slug: focus at the start (FL-633)", "Move Lake loop down") { stop() }
            key("ENTER")
            waitStatus(slug, "Lake loop is now 2 of 4")
        }
    }

    /** FL-813. Written to fail when focus stays on the button pressed. */
    @Test
    fun badFocusLost_theNextEnterMovesAnotherTrail() {
        open("bad-focus-lost")
        tabTo("Move Fern walk up")
        key("ENTER")
        waitOrder("the first Enter", "Lake loop, Fern walk, Mill path, Ridge way")
        assertEquals("focus after the first Enter", "Move Lake loop down", stop())
        key("ENTER")
        waitOrder("the second Enter", "Fern walk, Lake loop, Mill path, Ridge way")
        waitStatus("bad-focus-lost", "Lake loop is now 2 of 4")
    }

    // ---- L4 ----

    /** The one node labelled [text] in whichever window holds the example: with TalkBack on, the active window can be another. */
    private fun anywhere(text: String): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            for (root in listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }) {
                nodesUnder(root).firstOrNull { it.label() == text }?.let { return it }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window has \"$text\"")
            Thread.sleep(200)
        }
    }

    private fun nodesUnder(root: AccessibilityNodeInfo?): List<AccessibilityNodeInfo> =
        if (root == null) emptyList() else listOf(root) + (0 until root.childCount).flatMap { nodesUnder(root.getChild(it)) }

    /** The label of the node with TalkBack's focus, or "none". */
    private fun talkBackOn(): String =
        automation.windows.flatMap { nodesUnder(it.root) }.firstOrNull { it.isAccessibilityFocused }?.label() ?: "none"

    /**
     * L4. TalkBack's focus is put on the chosen trail and on a move button;
     * the button's click action is performed, as a double tap does, with
     * TalkBack's focus left there; and, where the list gives a trail its own
     * actions, Move down is performed on a trail that has TalkBack's focus,
     * as TalkBack's actions menu does. Every step is recorded before
     * anything fails.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS i13-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        fun check(what: String, expected: String, actual: String) {
            if (expected != actual) failures += "$what: expected \"$expected\", was \"$actual\""
        }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "i13-$slug-status" }
            Thread.sleep(8_000)
            fun says(expected: String) = check("$slug: the status line", expected, nodeInAnyWindow("i13-$slug-status").label())
            step("$slug-trail") { talkBackFocus("Lake loop") { anywhere("Lake loop") } }
            val button = when (slug) {
                in ONE_LIST -> "Move Lake loop down"
                "good-widgets" -> "Move Lake loop to Saturday"
                "bad-focus-lost" -> "Move Fern walk up"
                else -> null
            }
            if (button != null) {
                step("$slug-button") { talkBackFocus(button) { anywhere(button) } }
                step("$slug-click") {
                    assertTrue("click $button", anywhere(button).performAction(AccessibilityNodeInfo.ACTION_CLICK))
                }
                says(when (slug) {
                    "good-widgets" -> "Lake loop is now in Saturday"
                    "bad-focus-lost" -> "Fern walk is now 2 of 4"
                    else -> "Lake loop is now 2 of 4"
                })
                Log.i(talkBackTag, "NOTE $slug: after the click TalkBack's focus is on \"${talkBackOn()}\"")
                // On a button that stays where it is, TalkBack's focus stays;
                // in bad-focus-lost it goes to the first node, Back.
                check("$slug: TalkBack's focus after the click", when (slug) {
                    "good-widgets" -> "Move Lake loop to Ideas"
                    "bad-focus-lost" -> "Back"
                    else -> button
                }, talkBackOn())
            }
            if (slug in ONE_LIST || slug == "bad-actions-only") {
                step("$slug-row") { talkBackFocus("Mill path") { anywhere("Mill path") } }
                val row = anywhere("Mill path")
                val down = row.actionList.first { it.label?.toString() == "Move down" }.id
                step("$slug-own") { assertTrue("$slug: Move down", row.performAction(down)) }
                // Mill path is first where the button was pressed, and second in bad-actions-only.
                says(if (slug in ONE_LIST) "Mill path is now 2 of 4" else "Mill path is now 3 of 4")
                Log.i(talkBackTag, "NOTE $slug: after its own action TalkBack's focus is on \"${talkBackOn()}\"")
                // FL-814. Written to fail when TalkBack's focus stays on the trail.
                check("$slug: TalkBack's focus after the list's own action (FL-814)", "Back", talkBackOn())
            }
            Log.i(talkBackTag, "END $slug")
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
