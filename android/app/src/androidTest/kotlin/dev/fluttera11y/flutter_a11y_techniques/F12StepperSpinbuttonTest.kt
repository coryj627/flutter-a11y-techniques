// L3 (tree and keyboard) and L4 (TalkBack) for F12 Stepper / spinbutton on
// Android. Spec: docs/specs/F12-stepper-spinbutton.md.
//
// Flutter has no stepper or spin button widget (FL-630). Each example is a
// value between two step buttons: a number field (an EditText) or a value
// text. The tests assert what each gives and, written to fail when Flutter
// changes it, what none gives: one control with a range (no node has a
// RangeInfo, none is a SeekBar), keys that step the value (FL-631), and
// keyboard focus kept on a step button disabled at its limit (FL-633).
//
// Every keyboard stop is named: after each key the test names the one node
// that reports isFocused, which follows Flutter's keyboard focus
// (docs/evidence/probes/i01/README.md). Keys are sent with `input
// keyevent`. Every example starts at 4, one step below its maximum, 5.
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

private const val BUTTON = "android.widget.Button"
private const val EDIT_TEXT = "android.widget.EditText"

private val ALL = listOf("good-material", "good-cupertino", "good-live-value", "bad-unnamed-buttons", "bad-silent-value")
private val FIELDS = listOf("good-material", "good-cupertino", "bad-unnamed-buttons")
private val VALUES = listOf("good-live-value", "bad-silent-value")

// The step buttons' names. bad-unnamed-buttons' have none (its defect).
private val NAMES = mapOf(
    "good-material" to ("Decrease quantity" to "Increase quantity"),
    "good-cupertino" to ("Decrease quantity" to "Increase quantity"),
    "good-live-value" to ("Decrease tickets" to "Increase tickets"),
    "bad-unnamed-buttons" to ("" to ""),
    "bad-silent-value" to ("Decrease tickets" to "Increase tickets"),
)

// How long TalkBack is given after each step of the walk.
private const val STEP_MILLIS = 5_000L

@RunWith(AndroidJUnit4::class)
class F12StepperSpinbuttonTest : TechniqueTest("F12") {

    private fun open(slug: String) = openExample(slug, By.res("f12-$slug-up"))

    private fun nodesOf(root: AccessibilityNodeInfo?): List<AccessibilityNodeInfo> {
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun visit(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) visit(n.getChild(i))
        }
        visit(root)
        return out
    }

    /**
     * One read of the app's own window: every node, depth first. Of all the
     * windows on the screen, the active one first, it is the one that holds
     * a node of this example. Fails, after five seconds of trying, when none
     * does, so an empty read never passes for "no node has focus".
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("f12-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun byId(slug: String, part: String) =
        screen(slug).first { it.viewIdResourceName == "f12-$slug-$part" }

    /** The value the example holds: the field's text, or the number in "Tickets: N". */
    private fun shown(slug: String): String {
        if (slug in VALUES) {
            val node = byId(slug, "value")
            return node.name().ifEmpty { node.text?.toString().orEmpty() }.removePrefix("Tickets: ")
        }
        return byId(slug, "field").text?.toString().orEmpty()
    }

    private fun waitShown(slug: String, expected: String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && shown(slug) != expected) Thread.sleep(100)
        assertEquals("$slug: the value", expected, shown(slug))
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /**
     * The control with keyboard focus, from one read of the screen: "back",
     * a part of the example by the last part of its identifier, or "none".
     * Fails if two nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("f12-$slug-")) id.removePrefix("f12-$slug-") else "other: $id ${node.name()}"
    }

    private fun tabTo(slug: String, part: String, max: Int = 6) {
        for (i in 0 until max) {
            if (stop(slug) == part) return
            key("TAB")
        }
        assertEquals("$slug: Tab to $part", part, stop(slug))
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

    private fun click(slug: String, part: String) {
        assertTrue("$slug: click $part", byId(slug, part).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        Thread.sleep(800)
    }

    @Test
    fun eachExampleIsTwoButtonsAndAFieldOrText_noRangeNoSlider() {
        for (slug in ALL) {
            open(slug)
            val (down, up) = NAMES.getValue(slug)
            for ((part, name) in listOf("down" to down, "up" to up)) {
                val node = byId(slug, part)
                assertEquals("$slug $part class", BUTTON, node.type())
                // bad-unnamed-buttons' defect: no name at all. Written to
                // fail when the buttons get one.
                assertEquals("$slug $part name", name, node.name())
                if (name.isEmpty()) {
                    assertTrue("$slug $part text", node.text.isNullOrEmpty())
                    assertTrue("$slug $part tooltip", node.tooltipText.isNullOrEmpty())
                }
                assertTrue("$slug $part enabled", node.isEnabled)
                assertTrue("$slug $part click action", node.hasClickAction())
            }
            if (slug in FIELDS) {
                val field = byId(slug, "field")
                assertEquals("$slug field class", EDIT_TEXT, field.type())
                assertEquals("$slug field text", "4", field.text?.toString())
                // The label is the field's hint only, which TalkBack does not
                // say once the field has a value (FL-015).
                assertEquals("$slug field hint", "Quantity", field.hintText?.toString())
            } else {
                assertEquals("$slug value", "4", shown(slug))
                assertFalse("$slug value is no button", byId(slug, "value").hasClickAction())
            }
            // FL-630, FL-631: no node is one control with a range.
            for (node in screen(slug)) {
                assertNull("$slug ${node.viewIdResourceName}: range", node.rangeInfo)
                assertFalse("$slug ${node.viewIdResourceName}: SeekBar", node.type().contains("SeekBar"))
                assertFalse("$slug: a scroll-forward (adjust) action",
                    node.actionList.any { it.id == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD } &&
                        node.viewIdResourceName?.startsWith("f12-$slug-") == true)
            }
        }
    }

    @Test
    fun theClickActionStepsTheValue_andTheButtonAtTheLimitIsDisabled() {
        for (slug in ALL) {
            open(slug)
            click(slug, "down")
            waitShown(slug, "3")
            click(slug, "up")
            click(slug, "up")
            waitShown(slug, "5")
            val up = byId(slug, "up")
            if (slug == "good-cupertino") {
                // FL-001: a disabled CupertinoButton is enabled, with its
                // click action, which does nothing.
                assertTrue("$slug up enabled at the maximum (FL-001)", up.isEnabled)
                assertTrue("$slug up click action at the maximum (FL-001)", up.hasClickAction())
                up.performAction(AccessibilityNodeInfo.ACTION_CLICK)
                Thread.sleep(800)
                assertEquals("$slug value after a click at the maximum", "5", shown(slug))
            } else {
                assertFalse("$slug up enabled at the maximum", up.isEnabled)
                assertTrue("$slug down enabled", byId(slug, "down").isEnabled)
            }
            if (slug in VALUES) {
                // good-live-value's value is a live region, bad-silent-value's not.
                val expected = if (slug == "good-live-value") android.view.View.ACCESSIBILITY_LIVE_REGION_POLITE else 0
                assertEquals("$slug value live region", expected, byId(slug, "value").liveRegion)
            }
        }
    }

    @Test
    fun tabStopsAtEachPart_threeStopsNotOne() {
        for (slug in ALL) {
            openForKeys(slug)
            // The first Tab can be used up leaving touch mode (C03 to C14):
            // Tab until Back has focus, then name every stop after it.
            tabTo(slug, "back", max = 3)
            val order = if (slug in FIELDS) listOf("down", "field", "up") else listOf("down", "up")
            val stops = order.map { key("TAB"); stop(slug) }
            assertEquals("$slug: Tab order after Back", order, stops)
        }
    }

    /**
     * FL-633: Enter on Increase reaches the maximum and disables it; focus
     * goes to the control focused before it, the field or Decrease, and in
     * the examples with no field the next Enter presses Decrease. Written to
     * fail when focus stays. The positive control is the first Enter, which
     * steps with focus left on Increase. good-cupertino is the exception:
     * its CupertinoButton is never disabled in the tree, but Flutter's
     * focus still moves (the widget tests).
     */
    @Test
    fun enterAtTheLimitHandsFocusToTheControlBefore() {
        for (slug in ALL) {
            openForKeys(slug)
            click(slug, "down")
            waitShown(slug, "3")
            tabTo(slug, "up")
            key("ENTER")
            waitShown(slug, "4")
            assertEquals("$slug: focus after the first Enter", "up", stop(slug))
            key("ENTER")
            waitShown(slug, "5")
            if (slug in FIELDS) {
                assertEquals("$slug: focus at the maximum (FL-633)", "field", stop(slug))
            } else {
                assertEquals("$slug: focus at the maximum (FL-633)", "down", stop(slug))
                key("ENTER")
                waitShown(slug, "4")
                assertEquals("$slug: focus after the next Enter", "down", stop(slug))
            }
        }
    }

    /**
     * FL-631: in the field the arrow keys, Home, End, Page Up and Page Down
     * do not step the value. The positive control, in the same launch:
     * typing a digit sets it.
     */
    @Test
    fun inTheFieldNoKeyStepsTheValue_typingSetsIt() {
        for (slug in listOf("good-material", "good-cupertino")) {
            openForKeys(slug)
            tabTo(slug, "field")
            for (k in listOf("DPAD_UP", "DPAD_DOWN", "MOVE_HOME", "MOVE_END", "PAGE_UP", "PAGE_DOWN")) {
                key(k)
                assertEquals("$slug: value after $k", "4", shown(slug))
                assertEquals("$slug: focus after $k", "field", stop(slug))
            }
            key("MOVE_END")
            key("DEL")
            inst.sendStringSync("2")
            waitShown(slug, "2")
            click(slug, "down")
            waitShown(slug, "1")
        }
    }

    /**
     * A value typed beyond a limit: the step out past it is disabled (a
     * click on it, which good-cupertino's keeps, FL-001, leaves the value),
     * and the step back goes to the limit, so no button moves the value
     * against its name (Codex, F12 round 1, finding 2). Both directions.
     */
    @Test
    fun aValueTypedBeyondALimit_theStepOutIsDisabled_theStepInGoesToTheLimit() {
        for (slug in FIELDS) {
            for ((typed, outward, inward, after) in listOf(
                listOf("49", "up", "down", "5"), listOf("0", "down", "up", "1"))) {
                openForKeys(slug)
                tabTo(slug, "field")
                key("MOVE_END")
                key("DEL")
                inst.sendStringSync(typed)
                waitShown(slug, typed)
                if (slug != "good-cupertino") {
                    assertFalse("$slug typed $typed: $outward enabled", byId(slug, outward).isEnabled)
                }
                assertTrue("$slug typed $typed: $inward enabled", byId(slug, inward).isEnabled)
                byId(slug, outward).performAction(AccessibilityNodeInfo.ACTION_CLICK)
                Thread.sleep(800)
                assertEquals("$slug typed $typed: after the step out", typed, shown(slug))
                click(slug, inward)
                waitShown(slug, after)
            }
        }
    }

    /**
     * L4. Skips unless TalkBack is running. In each example TalkBack's focus
     * is put on Decrease, the field or the value, and Increase; then the
     * click action on Increase, as a double tap does, with TalkBack's focus
     * left there (`click`), which takes the value to its maximum; then
     * TalkBack's focus is put on the field or the value again (`after`),
     * which is also the liveness control of a silent `click` row. A marker
     * is logged before each step, and what TalkBack says next is credited
     * to it (tool/techniques/f12_stepper_spinbutton.py).
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS f12-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f12-$slug-up" }
            Thread.sleep(8_000)
            val middle = if (slug in FIELDS) "field" else "value"
            val id = { part: String -> "f12-$slug-$part" }
            step("$slug-down") { talkBackFocus("down") { nodeInAnyWindow(id("down")) } }
            step("$slug-$middle") { talkBackFocus(middle) { nodeInAnyWindow(id(middle)) } }
            step("$slug-up") { talkBackFocus("up") { nodeInAnyWindow(id("up")) } }
            step("$slug-click") {
                assertTrue("click up", nodeInAnyWindow(id("up")).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            }
            // TalkBack's focus stays on Increase, disabled at the maximum.
            val focusedAfter = screen(slug).firstOrNull { it.isAccessibilityFocused }?.viewIdResourceName
            if (focusedAfter != id("up")) failures += "$slug: TalkBack's focus after the click was on $focusedAfter"
            if (shown(slug) != "5") failures += "$slug: the value after the click was ${shown(slug)}"
            step("$slug-after") { talkBackFocus("$middle again") { nodeInAnyWindow(id(middle)) } }
            Log.i(talkBackTag, "END $slug")
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
