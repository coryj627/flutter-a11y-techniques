// L3 (tree, keyboard, Back) and L4 (TalkBack) for F13 Select, picker, and
// listbox on Android. Spec: docs/specs/F13-select-picker-listbox.md.
//
// As C14's: every keyboard stop is named, by the one node that reports
// isFocused; keys are sent with `input keyevent`; Back is the Back key and
// the global Back action, the call TalkBack's Back gesture makes. Every read
// of the screen goes through screen(), which fails unless the read holds
// this example or the technique's own screen, so a read that found nothing
// never passes for "the list is still shown" or "the screen left". Every
// check that a key did nothing reads the screen again after a second, and
// in the same launch something else is shown to act.
package dev.fluttera11y.flutter_a11y_techniques

import android.accessibilityservice.AccessibilityService
import android.os.Build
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
private const val VIEW = "android.view.View"
private const val SPINNER = "android.widget.Spinner"
private const val MENU_ITEM = "android.view.MenuItem"
private const val SEEK_BAR = "android.widget.SeekBar"

// The examples whose control is a DropdownButton.
private val DROPDOWNS = listOf("good-form-field", "bad-no-label")

private val VALUES = listOf("Card", "Transfer", "Voucher")

// The technique's own screen, by its title in the app bar.
private const val TECHNIQUE_SCREEN = "Select, picker, and listbox"

// How long the walk listens after a step.
private const val STEP_MILLIS = 6_000L

@RunWith(AndroidJUnit4::class)
class F13SelectPickerListboxTest : TechniqueTest("F13") {
    private fun open(slug: String) = openExample(slug, By.res("f13-$slug-status"))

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

    private fun isTechniqueScreen(n: AccessibilityNodeInfo) =
        n.name() == TECHNIQUE_SCREEN || n.text?.toString() == TECHNIQUE_SCREEN

    /**
     * One read of the app's own window: every node, depth first. Of all the
     * windows, the active one first, it is the one that holds a node of
     * this example, an item of its list, or the technique's own screen.
     * Fails, after five seconds of trying, when none does.
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("f13-$slug-") == true || isTechniqueScreen(it) ||
                        it.type() == SPINNER || it.type() == SEEK_BAR }) {
                    return nodes
                }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    /**
     * The items of the open list, in order: the clickable nodes named by a
     * value, other than the control (`bad-no-label`'s is named "Card").
     */
    private fun isItem(n: AccessibilityNodeInfo) =
        n.name() in VALUES && n.hasClickAction() && n.viewIdResourceName.isNullOrEmpty()

    private fun items(slug: String): List<AccessibilityNodeInfo> = screen(slug).filter(::isItem)

    /** "list" (its three items), "screen" (the status line and no item), "technique", or "other". */
    private fun showing(slug: String): String {
        val nodes = screen(slug)
        val shown = nodes.filter(::isItem).map { it.name() }
        val status = nodes.any { it.viewIdResourceName == "f13-$slug-status" }
        return when {
            shown == VALUES -> "list"
            status && shown.isEmpty() -> "screen"
            nodes.any(::isTechniqueScreen) && !status -> "technique"
            else -> "other: $shown, status $status"
        }
    }

    /** Waits up to five seconds for [showing] to be [expected]; returns the last. */
    private fun showingWhen(slug: String, expected: String): String {
        val end = System.currentTimeMillis() + 5_000
        var last = showing(slug)
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = showing(slug)
        }
        return last
    }

    /** What the status line says is chosen, waiting up to three seconds for [expected]. */
    private fun paidBy(slug: String, expected: String? = null): String {
        fun read() = screen(slug).first { it.viewIdResourceName == "f13-$slug-status" }.name().substringAfter(": ")
        val end = System.currentTimeMillis() + 3_000
        var by = read()
        while (expected != null && by != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            by = read()
        }
        return by
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun globalBack() {
        assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
        Thread.sleep(700)
    }

    /**
     * The control with keyboard focus, from one read of the screen: "back",
     * a part of the example, the name of an item, "field" for a
     * DropdownMenu's text field (hint "Payment type"), or "none". Fails if
     * two nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter {
            it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty() || it.hintText != null)
        }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        if (node.hintText?.toString() == "Payment type") return "field"
        val id = node.viewIdResourceName.orEmpty()
        if (id.startsWith("f13-$slug-")) return id.removePrefix("f13-$slug-")
        if (isItem(node)) return node.name()
        return "other: $id ${node.name()}"
    }

    /** The stop once it is [expected], or the last one read after three seconds. */
    private fun stopWhen(slug: String, expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        var last = stop(slug)
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = stop(slug)
        }
        return last
    }

    /** Presses Tab until [part] has focus, at most [max] times (the first Tab is sometimes lost). */
    private fun tabTo(slug: String, part: String, max: Int = 5): Boolean {
        for (i in 0 until max) {
            if (stop(slug) == part) return true
            key("TAB")
        }
        return stop(slug) == part
    }

    private fun walk(slug: String, n: Int, press: () -> Unit): List<String> =
        (0 until n).map { press(); stop(slug) }

    private fun walkTo(slug: String, expected: List<String>, press: () -> Unit): List<String> =
        expected.map { press(); stopWhen(slug, it) }

    /** Waits for the app's window to be the active one: a key sent to another window acts there. */
    private fun appInFront(slug: String) {
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
    }

    /** "collapsed", "full", or "undefined" on Android 16 and later; null before (FL-261). */
    private fun expandedState(node: AccessibilityNodeInfo): String? {
        if (Build.VERSION.SDK_INT < 36) return null
        return when (node.javaClass.getMethod("getExpandedState").invoke(node) as Int) {
            1 -> "collapsed"
            3 -> "full"
            0 -> "undefined"
            else -> "other"
        }
    }

    private fun hasAction(node: AccessibilityNodeInfo, id: Int) = node.actionList.any { it.id == id }

    /** The picker shown: the one SeekBar on the screen. */
    private fun picker(slug: String): AccessibilityNodeInfo {
        val bars = screen(slug).filter { it.type() == SEEK_BAR }
        assertEquals("$slug: one picker: ${bars.map { it.name() }}", 1, bars.size)
        return bars.single()
    }

    /** Opens [slug] and tabs to its control (Back first), then presses [press]: the menu must show on Card. */
    private fun showByKeyboard(slug: String, press: String = "ENTER") {
        open(slug)
        appInFront(slug)
        revealed("f13-$slug-control")
        assertTrue("$slug: Tab reaches the control", tabTo(slug, "control"))
        key(press)
        assertEquals("$slug: $press shows the menu", "list", showingWhen(slug, "list"))
        assertEquals("$slug: focus once it opens", "Card", stopWhen(slug, "Card"))
    }

    // What each control and list is (4.1.2). What no widget gives is
    // pinned, so that the test fails when Flutter gives it: no control is a
    // Spinner or says it opens a popup, and a DropdownButton's value is in
    // its name (FL-640); no item is checked or selected (FL-641).
    @Test
    fun aDropdownButtonIsAButtonWhoseNameHoldsTheValue() {
        for (slug in DROPDOWNS) {
            open(slug)
            val control = revealed("f13-$slug-control")
            assertEquals(slug, if (slug == "bad-no-label") "Card" else "Payment type\nCard", control.name())
            assertEquals(slug, BUTTON, control.type())
            assertTrue(slug, control.hasClickAction())
            assertFalse("$slug: the control says it opens a popup", control.canOpenPopup())
            assertEquals("$slug: no text, no hint", "", control.text?.toString().orEmpty() + control.hintText?.toString().orEmpty())
            assertEquals("$slug closed", if (Build.VERSION.SDK_INT < 36) null else "collapsed", expandedState(control))
            if (slug == "bad-no-label") {
                assertTrue("$slug: the label is a node of its own",
                    screen(slug).any { it.name() == "Payment type" && it.type() == VIEW && !it.hasClickAction() })
            }
            assertTrue(slug, control.performAction(AccessibilityNodeInfo.ACTION_CLICK))
            assertEquals(slug, "list", showingWhen(slug, "list"))
            val nodes = screen(slug)
            val menus = nodes.filter { it.type() == SPINNER }
            assertEquals("$slug: one menu", 1, menus.size)
            assertTrue("$slug: the menu can open a popup", menus.single().canOpenPopup())
            val shown = items(slug)
            assertEquals(slug, VALUES, shown.map { it.name() })
            for (item in shown) {
                assertEquals("$slug ${item.name()}", MENU_ITEM, item.type())
                assertFalse("$slug ${item.name()}: checkable (FL-641)", item.isCheckable)
                assertFalse("$slug ${item.name()}: checked (FL-641)", item.isChecked)
                assertFalse("$slug ${item.name()}: selected (FL-641)", item.isSelected)
                assertEquals("$slug ${item.name()}: state", "", item.stateDescription?.toString().orEmpty())
            }
            assertTrue("$slug: the control left the tree under the menu",
                nodes.none { it.viewIdResourceName == "f13-$slug-control" })
            assertTrue(slug, shown[1].performAction(AccessibilityNodeInfo.ACTION_CLICK))
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            assertEquals(slug, "Transfer", paidBy(slug, "Transfer"))
            assertEquals(slug, if (slug == "bad-no-label") "Transfer" else "Payment type\nTransfer",
                revealed("f13-$slug-control").name())
        }
    }

    // A CupertinoPicker is a SeekBar whose name is its value and then its
    // label, merged: no role of a list (FL-640). The scroll actions step it.
    @Test
    fun aPickerIsASeekBarThatScrollsThroughTheValues() {
        open("good-picker")
        val bar = picker("good-picker")
        assertEquals("Card, Payment type", bar.name())
        assertEquals(bar.viewIdResourceName, "f13-good-picker-control")
        assertTrue(hasAction(bar, AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        assertFalse(hasAction(bar, AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD))
        assertTrue(bar.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        assertEquals("Transfer", paidBy("good-picker", "Transfer"))
        val moved = picker("good-picker")
        assertEquals("Transfer, Payment type", moved.name())
        assertTrue(moved.performAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD))
        assertEquals("Card", paidBy("good-picker", "Card"))
    }

    @Test
    fun aPopupPickerIsAButtonThatOpensANamedPicker() {
        val slug = "good-popup-picker"
        open(slug)
        val control = revealed("f13-$slug-control")
        assertEquals("Payment type\nCard", control.name())
        assertEquals(BUTTON, control.type())
        assertFalse(control.canOpenPopup())
        assertEquals("$slug: no expanded state", if (Build.VERSION.SDK_INT < 36) null else "undefined", expandedState(control))
        assertTrue(control.performAction(AccessibilityNodeInfo.ACTION_CLICK))
        val end = System.currentTimeMillis() + 5_000
        while (screen(slug).none { it.type() == SEEK_BAR } && System.currentTimeMillis() < end) Thread.sleep(200)
        val bar = picker(slug)
        assertEquals("Card, Payment type", bar.name())
        assertTrue(bar.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        Thread.sleep(700)
        assertEquals("Transfer, Payment type", picker(slug).name())
        globalBack()
        assertEquals("$slug: Back closes the popup", "Transfer", paidBy(slug, "Transfer"))
        assertTrue("$slug: the popup closed", screen(slug).none { it.type() == SEEK_BAR })
        assertEquals("Payment type\nTransfer", revealed("f13-$slug-control").name())
    }

    // Off the web a DropdownMenu with selectOnly has its label (as a hint)
    // and its value (as its text), and opens with the expand action; its
    // items are plain views that say nothing chosen (FL-641).
    @Test
    fun aSelectOnlyMenuIsAButtonWithTheValueAsTextAndTheLabelAsHint() {
        val slug = "bad-select-only-menu"
        open(slug)
        val field = screen(slug).single { it.hintText?.toString() == "Payment type" }
        assertEquals(BUTTON, field.type())
        assertEquals("Card", field.text?.toString())
        assertEquals("", field.name())
        assertFalse(field.isEditable)
        assertFalse(field.canOpenPopup())
        assertEquals(if (Build.VERSION.SDK_INT < 36) null else "collapsed", expandedState(field))
        if (Build.VERSION.SDK_INT >= 36) {
            assertTrue(field.performAction(AccessibilityNodeInfo.ACTION_EXPAND))
            assertEquals(slug, "list", showingWhen(slug, "list"))
            for (item in items(slug)) {
                assertFalse("${item.name()}: checked (FL-641)", item.isChecked)
                assertFalse("${item.name()}: selected (FL-641)", item.isSelected)
                assertTrue("${item.name()}: a menu node", item.type() != MENU_ITEM && item.type() != SPINNER)
            }
            assertTrue(screen(slug).none { it.type() == SPINNER })
            assertTrue(items(slug)[2].performAction(AccessibilityNodeInfo.ACTION_CLICK))
            assertEquals("Voucher", paidBy(slug, "Voucher"))
        }
    }

    @Test
    fun enterOpensTheMenuOnTheChosenItemAndDownAndEnterChoose() {
        for (slug in DROPDOWNS) {
            for (press in listOf("ENTER", "SPACE")) {
                showByKeyboard(slug, press)
                assertEquals(slug, listOf("Transfer", "Voucher"), walkTo(slug, listOf("Transfer", "Voucher")) { key("DPAD_DOWN") })
                assertEquals(slug, listOf("Voucher"), walk(slug, 1) { key("DPAD_DOWN") })
                assertEquals(slug, listOf("Transfer"), walkTo(slug, listOf("Transfer")) { key("DPAD_UP") })
                key(press)
                assertEquals("$slug: $press on Transfer", "screen", showingWhen(slug, "screen"))
                assertEquals(slug, "Transfer", paidBy(slug, "Transfer"))
                assertEquals("$slug: focus after the choice", "control", stopWhen(slug, "control"))
            }
        }
    }

    @Test
    fun escapeClosesTheMenuWithNothingChosen() {
        for (slug in DROPDOWNS) {
            showByKeyboard(slug)
            key("DPAD_DOWN")
            key("ESCAPE")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            assertEquals(slug, "Card", paidBy(slug))
            assertEquals(slug, "control", stopWhen(slug, "control"))
        }
    }

    // Home, End and a letter do nothing (FL-782, FL-645); Tab moves between
    // the items and the menu stays (FL-781). Down shows that keys arrive.
    @Test
    fun homeEndLettersDoNothingAndTabStaysInTheMenu() {
        for (slug in DROPDOWNS) {
            showByKeyboard(slug)
            for (k in listOf("MOVE_END", "V", "T")) {
                key(k)
                Thread.sleep(1_000)
                assertEquals("$slug $k", "Card", stop(slug))
            }
            assertEquals(slug, listOf("Transfer"), walkTo(slug, listOf("Transfer")) { key("DPAD_DOWN") })
            key("MOVE_HOME")
            Thread.sleep(1_000)
            assertEquals("$slug Home", "Transfer", stop(slug))
            assertEquals(slug, listOf("Voucher"), walkTo(slug, listOf("Voucher")) { key("TAB") })
            assertEquals("$slug: Tab", "list", showing(slug))
        }
    }

    // The picker takes no keyboard focus (FL-644): Tab goes from Back to Pay.
    @Test
    fun tabGoesPastThePicker() {
        val slug = "good-picker"
        open(slug)
        appInFront(slug)
        assertTrue("$slug: Tab reaches Back", tabTo(slug, "back"))
        assertEquals(slug, listOf("next"), walkTo(slug, listOf("next")) { key("TAB") })
        assertFalse(picker(slug).isFocusable && picker(slug).isFocused)
    }

    // Enter opens the popup; Down and Tab leave the picker as it was; Escape
    // closes it, back on the button (FL-644).
    @Test
    fun noKeyReachesThePickerInThePopup() {
        val slug = "good-popup-picker"
        open(slug)
        appInFront(slug)
        assertTrue("$slug: Tab reaches the button", tabTo(slug, "control"))
        key("ENTER")
        val end = System.currentTimeMillis() + 5_000
        while (screen(slug).none { it.type() == SEEK_BAR } && System.currentTimeMillis() < end) Thread.sleep(200)
        assertEquals("Card, Payment type", picker(slug).name())
        for (k in listOf("DPAD_DOWN", "TAB", "DPAD_DOWN")) {
            key(k)
            Thread.sleep(1_000)
            assertEquals("$slug $k", "Card, Payment type", picker(slug).name())
        }
        key("ESCAPE")
        val closed = System.currentTimeMillis() + 5_000
        while (screen(slug).any { it.type() == SEEK_BAR } && System.currentTimeMillis() < closed) Thread.sleep(200)
        assertTrue("$slug: Escape closes the popup", screen(slug).none { it.type() == SEEK_BAR })
        assertEquals("Card", paidBy(slug))
        assertEquals("control", stopWhen(slug, "control"))
    }

    @Test
    fun backClosesADropdownButtonsMenu() {
        for (slug in DROPDOWNS) {
            for ((how, back) in listOf<Pair<String, () -> Unit>>("Back" to { key("BACK") }, "the global Back action" to ::globalBack)) {
                showByKeyboard(slug)
                back()
                assertEquals("$slug: after $how", "screen", showingWhen(slug, "screen"))
                assertEquals(slug, "Card", paidBy(slug))
            }
        }
    }

    // A DropdownMenu's list is not a route: Back leaves the screen with the
    // list open (FL-481). First the positive control, in the same launch:
    // Escape closes the list on the example's screen.
    @Test
    fun backLeavesTheScreenWithASelectOnlyMenuOpen() {
        val slug = "bad-select-only-menu"
        for (back in listOf({ key("BACK") }, { globalBack() })) {
            open(slug)
            appInFront(slug)
            assertTrue(tabTo(slug, "back"))
            key("TAB")
            key("ENTER")
            assertEquals(slug, "list", showingWhen(slug, "list"))
            key("ESCAPE")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            key("ENTER")
            assertEquals(slug, "list", showingWhen(slug, "list"))
            back()
            assertEquals(slug, "technique", showingWhen(slug, "technique"))
        }
    }

    // With requestFocusOnTap and no trailing icon, the first stop after Back
    // is the field itself, a node (not FL-643); Enter opens the list, Down
    // moves the highlight, which the field's text says while focus stays on
    // it, and Enter chooses. The list's entries still say nothing chosen
    // (FL-641).
    @Test
    fun aSelectOnlyMenusKeyboardStopIsTheField() {
        val slug = "bad-select-only-menu"
        open(slug)
        appInFront(slug)
        assertTrue(tabTo(slug, "back"))
        key("TAB")
        assertEquals("$slug: Tab from Back", "field", stopWhen(slug, "field"))
        key("ENTER")
        assertEquals("$slug: Enter on the field", "list", showingWhen(slug, "list"))
        key("DPAD_DOWN")
        assertEquals("$slug: focus after Down", "field", stopWhen(slug, "field"))
        val end = System.currentTimeMillis() + 3_000
        var text = field(slug)?.text?.toString()
        while (text != "Transfer" && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            text = field(slug)?.text?.toString()
        }
        assertEquals("$slug: the field says the highlighted entry", "Transfer", text)
        key("ENTER")
        assertEquals(slug, "screen", showingWhen(slug, "screen"))
        assertEquals(slug, "Transfer", paidBy(slug, "Transfer"))
    }

    /** The DropdownMenu's text field: the node whose hint is the label. */
    private fun field(slug: String): AccessibilityNodeInfo? =
        screen(slug).firstOrNull { it.hintText?.toString() == "Payment type" }

    /**
     * L4. Skips unless TalkBack is running. Every step is a row of the
     * transcript, with a marker logged before it, and TalkBack is given
     * [STEP_MILLIS] after each: TalkBack's focus on the control (`control`),
     * its click action as a double tap does (`opened`), focus on Transfer in
     * a DropdownButton's menu and its click action (`transfer`, `chosen`);
     * on a picker's SeekBar, TalkBack's focus and its scroll forward action,
     * as a swipe up does (`picker`, `changed`); in the popup TalkBack's
     * focus goes to the picker as it opens, and only the action is made.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS f13-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        fun seekBar() = (listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root })
            .flatMap { nodesOf(it) }.first { it.type() == SEEK_BAR }
        fun item(name: String) = (listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root })
            .flatMap { nodesOf(it) }.first { it.name() == name && isItem(it) }
        for (slug in listOf("good-form-field", "good-picker", "good-popup-picker", "bad-no-label", "bad-select-only-menu")) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f13-$slug-status" }
            Thread.sleep(8_000)
            val id = "f13-$slug-control"
            fun field() = (listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root })
                .flatMap { nodesOf(it) }.first { it.hintText?.toString() == "Payment type" }
            when (slug) {
                in DROPDOWNS -> {
                    step("$slug-control") { talkBackFocus("control") { nodeInAnyWindow(id) } }
                    step("$slug-opened") { assertTrue(nodeInAnyWindow(id).performAction(AccessibilityNodeInfo.ACTION_CLICK)) }
                    step("$slug-transfer") { talkBackFocus("Transfer") { item("Transfer") } }
                    step("$slug-chosen") { assertTrue(item("Transfer").performAction(AccessibilityNodeInfo.ACTION_CLICK)) }
                }
                "good-picker" -> {
                    step("$slug-picker") { talkBackFocus("picker") { seekBar() } }
                    step("$slug-changed") { assertTrue(seekBar().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) }
                }
                // TalkBack goes into the popup's picker by itself as it
                // opens, so its focus is not put there.
                "good-popup-picker" -> {
                    step("$slug-control") { talkBackFocus("control") { nodeInAnyWindow(id) } }
                    step("$slug-opened") { assertTrue(nodeInAnyWindow(id).performAction(AccessibilityNodeInfo.ACTION_CLICK)) }
                    step("$slug-changed") { assertTrue(seekBar().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) }
                }
                "bad-select-only-menu" -> {
                    step("$slug-control") { talkBackFocus("control") { field() } }
                }
            }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
