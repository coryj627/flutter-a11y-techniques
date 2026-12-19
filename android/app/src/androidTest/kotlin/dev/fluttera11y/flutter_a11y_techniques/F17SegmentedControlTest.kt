// L3 (tree and keyboard) and L4 (TalkBack) for F17 Segmented control on
// Android. Spec: docs/specs/F17-segmented-control.md.
//
// A segment of a SegmentedButton is found by the identifier inside its label
// or icon, which joins the segment's node; the segments of
// CupertinoSlidingSegmentedControl and ToggleButtons by their names (an
// identifier inside them would split the name off, FL-007).
//
// Every keyboard stop is named: after each key the test names the one node
// that reports isFocused, which follows Flutter's keyboard focus
// (docs/evidence/probes/i01/README.md). Tab, the arrow keys, Enter and
// Space are sent with `input keyevent`. The line "Chosen: ..." on the
// screen says what a key or a click chose.
package dev.fluttera11y.flutter_a11y_techniques

import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"
private const val CHECKBOX = "android.widget.CheckBox"
private const val RADIO_GROUP = "android.widget.RadioGroup"

private val ALL = listOf(
    "good-material", "good-multi", "good-cupertino", "bad-icons-unnamed", "bad-group-unnamed", "bad-toggle-buttons")
private val VIEW_BUTTONS = listOf("good-material", "bad-group-unnamed")
private val STYLE_BUTTONS = listOf("good-multi", "bad-icons-unnamed")

private val VIEWS = listOf("day" to "Day", "week" to "Week", "month" to "Month", "year" to "Year")
private val STYLES = listOf("bold" to "Bold", "italic" to "Italic", "underline" to "Underline")

private fun options(slug: String) = when (slug) {
    in STYLE_BUTTONS -> STYLES
    "bad-toggle-buttons" -> VIEWS.take(3)
    else -> VIEWS
}

private fun hasIds(slug: String) = slug in VIEW_BUTTONS || slug in STYLE_BUTTONS

private fun groupLabel(slug: String) = if (slug in STYLE_BUTTONS) "Text style" else "Calendar view"

@RunWith(AndroidJUnit4::class)
class F17SegmentedControlTest : TechniqueTest("F17") {

    private fun open(slug: String) = openExample(slug, By.res("f17-$slug-chosen"))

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
                if (nodes.any { it.viewIdResourceName?.startsWith("f17-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    /** The segment [value] of [slug]: by its identifier, or by its name. */
    private fun segment(slug: String, value: String): AccessibilityNodeInfo {
        val nodes = screen(slug)
        if (hasIds(slug)) return nodes.first { it.viewIdResourceName == "f17-$slug-$value" }
        val name = options(slug).first { it.first == value }.second
        val found = nodes.filter { it.name() == name && it.viewIdResourceName.isNullOrEmpty() }
        assertEquals("$slug: nodes named $name", 1, found.size)
        return found.single()
    }

    private fun byId(slug: String, part: String) =
        screen(slug).first { it.viewIdResourceName == "f17-$slug-$part" }

    private fun chosenLine(slug: String): String =
        byId(slug, "chosen").let { it.name().ifEmpty { it.text?.toString().orEmpty() } }

    private fun waitForChosen(slug: String, expected: String) {
        val end = System.currentTimeMillis() + 3_000
        while (chosenLine(slug) != expected && System.currentTimeMillis() < end) Thread.sleep(200)
        assertEquals(slug, expected, chosenLine(slug))
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /**
     * The control with keyboard focus, from one read of the screen: "back",
     * a segment's value, or "none". Fails if two nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        if (id.startsWith("f17-$slug-")) return id.removePrefix("f17-$slug-")
        options(slug).firstOrNull { it.second == node.name() }?.let { return it.first }
        return "other: $id ${node.name()}"
    }

    /**
     * Waits up to three seconds for keyboard focus to be on [expected]
     * (API 35 on CI is slower than the local emulator, wave 7), and returns
     * where it is.
     */
    private fun stopAfterMove(slug: String, expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        var now = stop(slug)
        while (now != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            now = stop(slug)
        }
        return now
    }

    /** Presses [key] once for each of [expected] and names where focus went. */
    private fun moves(slug: String, key: String, expected: List<String>): List<String> =
        expected.map { key(key); stopAfterMove(slug, it) }

    /** Presses Tab until [part] has focus, at most [max] times. */
    private fun tabTo(slug: String, part: String, max: Int = 6): Boolean {
        for (i in 0 until max) {
            if (stop(slug) == part) return true
            key("TAB")
        }
        return stopAfterMove(slug, part) == part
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

    private fun describe(n: AccessibilityNodeInfo) =
        "${n.type()} id=${n.viewIdResourceName} name=${n.name()} text=${n.text} checkable=${n.isCheckable} " +
            "checked=${n.isChecked} selected=${n.isSelected} enabled=${n.isEnabled} focusable=${n.isFocusable} " +
            "clickable=${n.hasClickAction()} children=${n.childCount}"

    // The group: the label and the control in Semantics(container: true),
    // one node named by the label, no button, with the segments inside it.
    // good-cupertino's own radio group is a RadioGroup inside it with no
    // name (FL-046). bad-group-unnamed's label is a node of its own, with
    // nothing inside it (its defect).
    @Test
    fun theGroupIsNamedByItsLabelAndHoldsTheSegments() {
        for (slug in ALL) {
            open(slug)
            val nodes = screen(slug)
            for (n in nodes) if (n.viewIdResourceName?.startsWith("f17-") == true || n.name().isNotEmpty()) {
                Log.i("F17TREE", "$slug | ${describe(n)}")
            }
            val label = groupLabel(slug)
            val named = nodes.filter { it.name() == label || it.text?.toString() == label }
            assertEquals("$slug: nodes named $label", 1, named.size)
            val group = named.single()
            assertFalse("$slug: the group is no button", group.type() == BUTTON)
            val inside = nodesOf(group).drop(1)
            val segments = options(slug).map { (value, name) ->
                if (hasIds(slug)) "f17-$slug-$value" else name
            }
            val found = inside.mapNotNull { n ->
                when {
                    n.type() == RADIO_GROUP -> "radio group: ${n.name()}"
                    n.viewIdResourceName?.startsWith("f17-$slug-") == true -> n.viewIdResourceName
                    n.type() == BUTTON || n.type() == CHECKBOX -> n.name()
                    else -> null
                }
            }
            if (slug == "bad-group-unnamed") {
                assertEquals("$slug: inside the label", emptyList<String>(), found)
                assertTrue("$slug: the label's id is ${group.viewIdResourceName}", group.viewIdResourceName.isNullOrEmpty())
            } else {
                assertEquals("$slug: the group's id", "f17-$slug-group", group.viewIdResourceName)
                val expected = (if (slug == "good-cupertino") listOf("radio group: ") else emptyList()) + segments
                assertEquals("$slug: inside the group", expected, found)
            }
        }
    }

    // A segment chosen one at a time: a Button, selected or not, not
    // checkable; never a RadioButton (FL-680). good-cupertino's are the same.
    // Several at once (good-multi, bad-icons-unnamed): the same (FL-201).
    // Written to fail when a segment becomes checkable or another class.
    @Test
    fun eachSegmentIsAButtonSelectedOrNot() {
        for (slug in ALL.filter { it != "bad-toggle-buttons" }) {
            open(slug)
            val on = if (slug in STYLE_BUTTONS) "italic" else "week"
            for ((value, name) in options(slug)) {
                val n = segment(slug, value)
                assertEquals("$slug $value", BUTTON, n.type())
                // The defect of bad-icons-unnamed: no name, in neither the
                // content description nor the text. Written to fail when a
                // segment gets one.
                assertEquals("$slug $value", if (slug == "bad-icons-unnamed") "" else name, n.name())
                assertEquals("$slug $value text", "", n.text?.toString().orEmpty())
                assertEquals("$slug $value selected", value == on, n.isSelected)
                assertFalse("$slug $value checkable", n.isCheckable)
            }
        }
    }

    // The defect of bad-toggle-buttons: each segment is a CheckBox, the role
    // of a choice of several, for a choice of one.
    @Test
    fun badToggleButtonsSegmentsAreCheckBoxes() {
        val slug = "bad-toggle-buttons"
        open(slug)
        for ((value, name) in options(slug)) {
            val n = segment(slug, value)
            assertEquals(value, CHECKBOX, n.type())
            assertEquals(value, name, n.name())
            assertTrue(value, n.isCheckable)
            assertEquals(value, value == "week", n.isChecked)
        }
    }

    @Test
    fun aClickChoosesASegment() {
        for (slug in ALL) {
            open(slug)
            if (slug in STYLE_BUTTONS) {
                assertTrue("$slug click bold", segment(slug, "bold").performAction(AccessibilityNodeInfo.ACTION_CLICK))
                waitForChosen(slug, "Chosen: Bold, Italic")
                assertTrue("$slug: bold selected", segment(slug, "bold").isSelected)
            } else {
                assertTrue("$slug click day", segment(slug, "day").performAction(AccessibilityNodeInfo.ACTION_CLICK))
                waitForChosen(slug, "Chosen: Day")
                val day = segment(slug, "day")
                assertTrue("$slug: day chosen", if (slug == "bad-toggle-buttons") day.isChecked else day.isSelected)
            }
        }
    }

    // Year. In good-material (ButtonSegment.enabled false) it is not enabled.
    // In good-cupertino (disabledChildren) it is reported enabled and
    // clickable, and a click does nothing (FL-682); written to fail when it
    // is reported disabled. Then the positive control: a click on Month.
    @Test
    fun aDisabledSegment() {
        open("good-material")
        val material = segment("good-material", "year")
        // Android reports it focusable all the same (probe, p08); the widget
        // tests show it takes no keyboard focus.
        assertFalse("good-material: Year enabled", material.isEnabled)
        assertFalse("good-material: Year clickable", material.hasClickAction())

        val slug = "good-cupertino"
        open(slug)
        val year = segment(slug, "year")
        assertTrue("$slug: Year enabled", year.isEnabled)
        assertTrue("$slug: Year clickable", year.hasClickAction())
        year.performAction(AccessibilityNodeInfo.ACTION_CLICK)
        Thread.sleep(1_000)
        assertEquals(slug, "Chosen: Week", chosenLine(slug))
        assertTrue("$slug click month", segment(slug, "month").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForChosen(slug, "Chosen: Month")
    }

    // A SegmentedButton: each enabled segment a Tab stop; the arrow keys
    // move focus and choose nothing (FL-681); Space and Enter choose.
    @Test
    fun segmentedButtonTabStopsAndArrowKeys() {
        for (slug in VIEW_BUTTONS + STYLE_BUTTONS) {
            val multi = slug in STYLE_BUTTONS
            val order = if (multi) listOf("bold", "italic", "underline") else listOf("day", "week", "month")
            openForKeys(slug)
            val before = chosenLine(slug)
            assertTrue("$slug: Tab reaches ${order[0]}", tabTo(slug, order[0]))
            assertEquals("$slug Tab", order.drop(1), moves(slug, "TAB", order.drop(1)))
            assertEquals("$slug Left", listOf(order[1], order[0]), moves(slug, "DPAD_LEFT", listOf(order[1], order[0])))
            assertEquals("$slug: the arrow keys chose", before, chosenLine(slug))
            key("SPACE")
            waitForChosen(slug, if (multi) "Chosen: Bold, Italic" else "Chosen: Day")
            assertEquals("$slug Right", listOf(order[1], order[2]), moves(slug, "DPAD_RIGHT", listOf(order[1], order[2])))
            key("ENTER")
            waitForChosen(slug, if (multi) "Chosen: Bold, Italic, Underline" else "Chosen: Month")
        }
    }

    // good-cupertino: one Tab stop, on the chosen segment; the arrow keys
    // choose and go round, past Year; Space and Enter on the chosen one
    // change nothing; Tab leaves.
    @Test
    fun cupertinoIsOneTabStopAndTheArrowKeysChoose() {
        val slug = "good-cupertino"
        openForKeys(slug)
        assertTrue("$slug: Tab reaches Week", tabTo(slug, "week"))
        assertEquals("Right", listOf("month"), moves(slug, "DPAD_RIGHT", listOf("month")))
        waitForChosen(slug, "Chosen: Month")
        assertEquals("Right round", listOf("day"), moves(slug, "DPAD_RIGHT", listOf("day")))
        waitForChosen(slug, "Chosen: Day")
        assertEquals("Left round", listOf("month"), moves(slug, "DPAD_LEFT", listOf("month")))
        waitForChosen(slug, "Chosen: Month")
        key("SPACE")
        key("ENTER")
        assertEquals(slug, "Chosen: Month", chosenLine(slug))
        key("TAB")
        val after = stop(slug)
        assertFalse("$slug: Tab stayed in the control: $after", after in listOf("day", "week", "month", "year"))
    }

    @Test
    fun badToggleButtonsTabStopsAndSpace() {
        val slug = "bad-toggle-buttons"
        openForKeys(slug)
        assertTrue("$slug: Tab reaches Day", tabTo(slug, "day"))
        assertEquals("Tab", listOf("week", "month"), moves(slug, "TAB", listOf("week", "month")))
        key("SPACE")
        waitForChosen(slug, "Chosen: Month")
    }

    /** The node of [slug] that [find] picks, in any window. */
    private fun inAnyWindow(slug: String, what: String, find: (List<AccessibilityNodeInfo>) -> AccessibilityNodeInfo?): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 8_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.none { it.viewIdResourceName?.startsWith("f17-$slug-") == true }) continue
                find(nodes)?.let { return it }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no $what in $slug")
            Thread.sleep(250)
        }
    }

    private fun segmentInAnyWindow(slug: String, value: String) = inAnyWindow(slug, value) { nodes ->
        if (hasIds(slug)) nodes.firstOrNull { it.viewIdResourceName == "f17-$slug-$value" }
        else options(slug).first { it.first == value }.second.let { name ->
            nodes.firstOrNull { it.name() == name && it.viewIdResourceName.isNullOrEmpty() }
        }
    }

    /**
     * L4. Skips unless TalkBack is running. In each example TalkBack's focus
     * is put on the group (on bad-group-unnamed's label), then on each
     * segment in turn; a marker is logged before each, and what TalkBack
     * says next is credited to it. Then focus goes back to the first
     * segment, which is not chosen ("<slug>-refocus"), and with TalkBack's
     * focus left there a marker "<slug>-change" is logged
     * and the segment is clicked: what TalkBack says then is what the change
     * gives without focus moving.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f17-$slug-chosen" }
            Thread.sleep(8_000)
            val label = groupLabel(slug)
            Log.i(talkBackTag, "FOCUS f17-$slug-group")
            talkBackFocus("f17-$slug-group") {
                inAnyWindow(slug, "group") { nodes -> nodes.firstOrNull { it.name() == label || it.text?.toString() == label } }
            }
            Thread.sleep(4_000)
            for ((value, _) in options(slug)) {
                Log.i(talkBackTag, "FOCUS f17-$slug-$value")
                talkBackFocus("f17-$slug-$value") { segmentInAnyWindow(slug, value) }
                Thread.sleep(4_000)
            }
            val first = options(slug).first().first
            Log.i(talkBackTag, "FOCUS f17-$slug-refocus")
            talkBackFocus("f17-$slug-$first") { segmentInAnyWindow(slug, first) }
            Thread.sleep(4_000)
            Log.i(talkBackTag, "FOCUS f17-$slug-change")
            assertTrue("$slug: click $first", segmentInAnyWindow(slug, first).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(4_000)
            Log.i(talkBackTag, "END $slug")
        }
    }
}
