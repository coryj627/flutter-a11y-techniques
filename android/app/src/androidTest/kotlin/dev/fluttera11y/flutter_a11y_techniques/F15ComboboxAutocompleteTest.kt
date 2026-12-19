// L3 (tree, keyboard, Back) and L4 (TalkBack) for F15 Combobox and
// autocomplete on Android. Spec: docs/specs/F15-combobox-autocomplete.md.
//
// As F13's: every keyboard stop is named by the one node of the app that
// reports isFocused; keys are sent with `input keyevent`; letters are typed
// with sendStringSync, and every check that a key did nothing reads the
// screen again after a second, with something in the same launch shown to
// act. Every read of the screen goes through screen(), which looks only at
// the app's own windows (the soft keyboard's suggestion strip has nodes
// named London too) and fails unless the read holds this example or the
// technique's own screen.
package dev.fluttera11y.flutter_a11y_techniques

import android.accessibilityservice.AccessibilityService
import android.graphics.Point
import android.graphics.Rect
import android.os.Build
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"
private const val VIEW = "android.view.View"
private const val EDIT_TEXT = "android.widget.EditText"

private val PLACES = listOf("Lisbon", "London", "Lyon", "Madrid", "Paris", "Prague", "Rome", "Vienna")

// What "l" suggests.
private val FOR_L = listOf("Lisbon", "London", "Lyon")

private val ALL = listOf("good-autocomplete", "good-dropdown-menu", "bad-no-label")

// The examples built on Autocomplete.
private val AUTOCOMPLETES = listOf("good-autocomplete", "bad-no-label")

private const val DROPDOWN = "good-dropdown-menu"

// The technique's own screen, by its title in the app bar.
private const val TECHNIQUE_SCREEN = "Combobox and autocomplete"

// How long the walk listens after a step.
private const val STEP_MILLIS = 6_000L

@RunWith(AndroidJUnit4::class)
class F15ComboboxAutocompleteTest : TechniqueTest("F15") {
    private fun open(slug: String) = openExample(slug, By.res("f15-$slug-status"))

    private val appPackage: String get() = inst.targetContext.packageName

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
     * One read of the app's own window: every node, depth first. Of the
     * app's windows, the active one first, it is the one that holds a node
     * of this example or the technique's own screen. Fails, after five
     * seconds of trying, when none does.
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = (listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root })
                .filter { it.packageName?.toString() == appPackage }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("f15-$slug-") == true || isTechniqueScreen(it) }) {
                    return nodes
                }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window of the app holds the example $slug")
            Thread.sleep(250)
        }
    }

    /** "example" (its status line is there), "technique" (the technique's screen, no status), or "other". */
    private fun showing(slug: String): String {
        val nodes = screen(slug)
        return when {
            nodes.any { it.viewIdResourceName == "f15-$slug-status" } -> "example"
            nodes.any(::isTechniqueScreen) -> "technique"
            else -> "other"
        }
    }

    /** The example's one text field: the one editable node. */
    private fun field(slug: String, nodes: List<AccessibilityNodeInfo> = screen(slug)): AccessibilityNodeInfo {
        val fields = nodes.filter { it.isEditable }
        assertEquals("$slug: editable nodes", 1, fields.size)
        return fields.single()
    }

    /** The field's text; an empty EditText reports its hint as its text. */
    private fun text(slug: String): String = field(slug).let {
        if (it.isShowingHintText) "" else it.text?.toString().orEmpty()
    }

    private fun isSuggestion(n: AccessibilityNodeInfo) = n.name() in PLACES && !n.isEditable

    /** The suggestions shown, in order, from one read. */
    private fun suggestions(slug: String): List<AccessibilityNodeInfo> = screen(slug).filter(::isSuggestion)

    private fun shown(slug: String): List<String> = suggestions(slug).map { it.name() }

    private fun suggestion(slug: String, name: String): AccessibilityNodeInfo =
        suggestions(slug).firstOrNull { it.name() == name } ?: throw AssertionError("$slug: no suggestion $name")

    /** Waits up to five seconds for the suggestions shown to be [expected]; returns the last read. */
    private fun shownWhen(slug: String, expected: List<String>): List<String> {
        val end = System.currentTimeMillis() + 5_000
        var last = shown(slug)
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = shown(slug)
        }
        return last
    }

    /** What the status line says is chosen ("not chosen" or a place), waiting up to three seconds for [expected]. */
    private fun goingTo(slug: String, expected: String? = null): String {
        fun read() = screen(slug).first { it.viewIdResourceName == "f15-$slug-status" }.let {
            "${it.name()}${it.text ?: ""}"
        }.substringAfter("Going to: ")
        val end = System.currentTimeMillis() + 3_000
        var to = read()
        while (expected != null && to != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            to = read()
        }
        return to
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /** Whether the soft keyboard is on the screen: a window of the input method. */
    private fun keyboardUp(): Boolean = automation.windows.any { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD }

    private fun globalBack() {
        assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
        Thread.sleep(700)
    }

    /**
     * The control with keyboard focus, from one read of the screen: "field",
     * "back", "next" (Search), the name of a suggestion, or "none". Fails if
     * two nodes have it.
     */
    private fun stop(slug: String): String {
        // The app's own window view (a FrameLayout with no name, text or id)
        // reports the Android view focus too; it is no control.
        val focused = screen(slug).filter {
            it.isFocused && (it.isEditable || !it.viewIdResourceName.isNullOrEmpty() || it.name().isNotEmpty() ||
                !it.text.isNullOrEmpty())
        }
        if (focused.isEmpty()) return "none"
        // The field and the node that carries its test identifier can both
        // report focus; they are one stop.
        val stops = focused.map { node ->
            when {
                node.isEditable || node.viewIdResourceName == "f15-$slug-field" -> "field"
                node.name() == "Back" -> "back"
                node.viewIdResourceName == "f15-$slug-next" -> "next"
                isSuggestion(node) -> node.name()
                else -> "other: ${node.type()} ${node.viewIdResourceName} ${node.name()}"
            }
        }.distinct()
        assertEquals("$slug: stops with focus: $stops", 1, stops.size)
        return stops.single()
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

    /** What expandedState must say on this device: [state], or null before Android 16. */
    private fun onThisDevice(state: String): String? = if (Build.VERSION.SDK_INT < 36) null else state

    /**
     * Room for the list in the TalkBack walk (see roomForTheList), where a
     * one-finger drag is TalkBack's own gesture: the screen is scrolled to
     * its end with the scroll action, as TalkBack's scrolling does. Right
     * on a screen as tall as the local emulator's; the walk does not run
     * on CI.
     */
    private fun roomForTheListWithTalkBack() {
        Thread.sleep(1_500)
        scrollToEnd()
    }

    /**
     * Once the soft keyboard is up, drags the screen up from the status
     * line, the text just above the field, until that line is at the top
     * of the scrolling view, so that the field is near the top and the room
     * for the list under it is in view: the field brings itself into view
     * at the keyboard's edge, with its list below it, out of view and so
     * out of the tree. Scrolling to the end does the same on a tall screen,
     * but on CI's 320 by 640 emulator it carried the field itself out of
     * view, and so out of the tree. The drag holds still at its end, so that
     * it does not fling. Moves no focus; a drag that cannot go so far stops
     * at the end of the screen.
     */
    private fun roomForTheList(slug: String) {
        Thread.sleep(1_500)
        val nodes = screen(slug)
        val view = nodes.firstOrNull { it.isScrollable } ?: return
        val status = nodes.firstOrNull { it.viewIdResourceName == "f15-$slug-status" } ?: return
        val v = Rect().also { view.getBoundsInScreen(it) }
        val s = Rect().also { status.getBoundsInScreen(it) }
        val to = v.top + s.height() / 2 + 1
        if (s.centerY() > to) {
            val from = Point(s.centerX(), s.centerY())
            val end = Point(s.centerX(), to)
            device.swipe(arrayOf(from, end, end, end, end), 40)
        }
        device.waitForIdle()
        Thread.sleep(500)
        Log.i("F15Room", "$slug: room for the list: status line from ${s.top} to the view's top ${v.top}")
    }

    /**
     * Focuses the field with the click action, as a tap does, and types
     * [text] key by key; fails unless the field has focus and the text.
     */
    private fun typeIn(slug: String, text: String) {
        revealed("f15-$slug-field")
        assertTrue("$slug: click on the field", field(slug).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        assertEquals("$slug: the field takes focus", "field", stopWhen(slug, "field"))
        roomForTheList(slug)
        inst.sendStringSync(text)
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && text(slug) != text) Thread.sleep(100)
        assertEquals("$slug: typed", text, text(slug))
        Thread.sleep(1_000)
    }

    // What the field and its suggestions are (4.1.2). What no widget gives
    // is pinned, so that the test fails when Flutter gives it: the field is
    // a plain EditText that says it opens no popup (FL-660); Autocomplete's
    // field has no expanded state (FL-661); no suggestion is selected or
    // has a state, and nothing is a live region (FL-662, FL-663).
    @Test
    fun eachFieldIsATextFieldAndItsSuggestionsHaveNoState() {
        for (slug in ALL) {
            open(slug)
            val field = field(slug)
            assertEquals(slug, EDIT_TEXT, field.type())
            assertEquals("$slug: its name", "", field.name())
            assertEquals("$slug: its label, as its hint", if (slug == "bad-no-label") "" else "Destination",
                field.hintText?.toString().orEmpty())
            assertFalse("$slug: the field says it opens a popup (FL-660)", field.canOpenPopup())
            assertEquals("$slug closed", onThisDevice(if (slug == DROPDOWN) "collapsed" else "undefined"), expandedState(field))
            if (slug == "bad-no-label") {
                assertTrue("$slug: the label is a node of its own",
                    screen(slug).any { it.name() == "Destination" && !it.isEditable && !it.hasClickAction() })
            }
            typeIn(slug, "l")
            assertEquals("$slug: suggestions for l", FOR_L, shownWhen(slug, FOR_L))
            val nodes = screen(slug)
            assertEquals("$slug open", onThisDevice(if (slug == DROPDOWN) "full" else "undefined"), expandedState(field(slug, nodes)))
            assertTrue("$slug: a live region (FL-663)", nodes.none { it.liveRegion != 0 })
            for (s in nodes.filter(::isSuggestion)) {
                assertEquals("$slug ${s.name()}", if (slug == DROPDOWN) VIEW else BUTTON, s.type())
                assertTrue("$slug ${s.name()}: clickable", s.hasClickAction())
                assertFalse("$slug ${s.name()}: checkable", s.isCheckable)
                assertFalse("$slug ${s.name()}: selected (FL-662)", s.isSelected)
                assertEquals("$slug ${s.name()}: state", "", s.stateDescription?.toString().orEmpty())
            }
            // A click on London, as a tap does, chooses it.
            assertTrue("$slug: click on London", suggestion(slug, "London").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            assertEquals("$slug: London clicked", "London", goingTo(slug, "London"))
            assertEquals("$slug: the field after the click", "London", text(slug))
            assertEquals("$slug: the list closes", emptyList<String>(), shownWhen(slug, emptyList()))
            assertEquals("$slug: closed again", onThisDevice(if (slug == DROPDOWN) "collapsed" else "undefined"),
                expandedState(field(slug)))
        }
    }

    // In Autocomplete Down moves a highlight that only the eye sees: focus
    // stays on the field, its text stays "l", and no suggestion is focused
    // or selected (FL-662); Enter then chooses London, the suggestion Down
    // reached, which shows that Down arrived. With onEditingComplete given,
    // focus stays on the field after Enter: Tab goes on to Search.
    @Test
    fun inAutocompleteDownMovesNoFocusAndEnterChooses() {
        for (slug in AUTOCOMPLETES) {
            open(slug)
            typeIn(slug, "l")
            key("DPAD_DOWN")
            Thread.sleep(1_000)
            assertEquals("$slug: focus after Down", "field", stop(slug))
            assertEquals("$slug: the text after Down", "l", text(slug))
            val nodes = screen(slug)
            assertEquals("$slug: still shown", FOR_L, nodes.filter(::isSuggestion).map { it.name() })
            for (s in nodes.filter(::isSuggestion)) {
                assertFalse("$slug ${s.name()}: focused after Down", s.isFocused)
                assertFalse("$slug ${s.name()}: selected after Down (FL-662)", s.isSelected)
            }
            assertEquals("$slug: nothing chosen by Down", "not chosen", goingTo(slug))
            key("ENTER")
            assertEquals("$slug: Enter after Down", "London", goingTo(slug, "London"))
            assertEquals("$slug: the field after Enter", "London", text(slug))
            assertEquals("$slug: the list closes", emptyList<String>(), shownWhen(slug, emptyList()))
            key("TAB")
            assertEquals("$slug: Tab after Enter goes on from the field", "next", stopWhen(slug, "next"))
        }
    }

    // In the DropdownMenu Down writes the entry it reaches into the field;
    // Enter chooses it and closes the list, and keyboard focus goes to no
    // control: the next Tab goes to Back, the first control (FL-461). The
    // positive control, good-autocomplete in the same test, goes on to
    // Search.
    @Test
    fun inTheDropdownMenuDownFillsTheFieldAndEnterGivesUpFocus() {
        open(DROPDOWN)
        typeIn(DROPDOWN, "l")
        key("DPAD_DOWN")
        assertEquals("Down writes the entry into the field", "London", run {
            val end = System.currentTimeMillis() + 3_000
            while (text(DROPDOWN) != "London" && System.currentTimeMillis() < end) Thread.sleep(200)
            text(DROPDOWN)
        })
        assertEquals("focus after Down", "field", stop(DROPDOWN))
        assertEquals("nothing chosen by Down", "not chosen", goingTo(DROPDOWN))
        assertEquals("open after Down", onThisDevice("full"), expandedState(field(DROPDOWN)))
        key("ENTER")
        assertEquals("Enter after Down", "London", goingTo(DROPDOWN, "London"))
        assertEquals("closed after Enter", onThisDevice("collapsed"), expandedState(field(DROPDOWN)))
        key("TAB")
        assertEquals("Tab after Enter starts again from the top (FL-461)", "back", stopWhen(DROPDOWN, "back"))

        open("good-autocomplete")
        typeIn("good-autocomplete", "l")
        key("DPAD_DOWN")
        key("ENTER")
        assertEquals("good-autocomplete: Enter after Down", "London", goingTo("good-autocomplete", "London"))
        key("TAB")
        assertEquals("good-autocomplete: Tab after Enter", "next", stopWhen("good-autocomplete", "next"))
    }

    // Escape closes the list with nothing chosen and leaves focus and the
    // text in the field; a letter typed next lands in the field. Where the
    // soft keyboard is up, it may take the first Escape and hide itself,
    // as it does Back: on CI's Android 15 emulator the list was still open
    // after it, fewer suggestions in view as after Back, while on the local
    // Android 17 emulator one Escape closes the list. So whether the first
    // Escape hid the keyboard is read, and checked against what each of
    // those devices does; where it did, the list must still be open and a
    // second Escape must close it.
    @Test
    fun escapeClosesTheList() {
        for (slug in ALL) {
            open(slug)
            typeIn(slug, "l")
            assertEquals("$slug: suggestions for l", FOR_L, shownWhen(slug, FOR_L))
            assertTrue("$slug: the soft keyboard is up before Escape", keyboardUp())
            key("ESCAPE")
            val first = shownWhen(slug, emptyList())
            val keyboardTookIt = !keyboardUp()
            Log.i("F15Escape", "$slug: Android ${Build.VERSION.SDK_INT}: after the first Escape the list shows $first, the keyboard ${if (keyboardTookIt) "hidden" else "up"}")
            val expected = when {
                Build.VERSION.SDK_INT == 35 -> true
                Build.VERSION.SDK_INT >= 37 -> false
                else -> keyboardTookIt
            }
            assertEquals("$slug: the first Escape hid the soft keyboard (list after it: $first)", expected, keyboardTookIt)
            if (keyboardTookIt) {
                assertTrue("$slug: the list is still open after the Escape that hid the keyboard: $first",
                    first.isNotEmpty() && FOR_L.take(first.size) == first)
                assertEquals("$slug: nothing chosen by the first Escape", "not chosen", goingTo(slug))
                key("ESCAPE")
            }
            assertEquals("$slug: Escape closes the list", emptyList<String>(), shownWhen(slug, emptyList()))
            Thread.sleep(1_000)
            assertEquals("$slug: still closed a second later", emptyList<String>(), shown(slug))
            assertEquals("$slug: the text after Escape", "l", text(slug))
            assertEquals("$slug: nothing chosen by Escape", "not chosen", goingTo(slug))
            assertEquals("$slug: focus after Escape", "field", stop(slug))
            if (slug == DROPDOWN) {
                assertEquals("$slug: closed after Escape", onThisDevice("collapsed"), expandedState(field(slug)))
            }
            inst.sendStringSync("o")
            val end = System.currentTimeMillis() + 3_000
            while (text(slug) != "lo" && System.currentTimeMillis() < end) Thread.sleep(200)
            assertEquals("$slug: a letter after Escape", "lo", text(slug))
        }
    }

    // No Back closes the list (FL-481): the Back key, and the global Back
    // that TalkBack's gesture makes, hide the soft keyboard where it is
    // up, with the list still open, and then leave the screen with the
    // list open. Escape closes it, in escapeClosesTheList.
    @Test
    fun backNeverClosesTheListAndLeavesTheScreen() {
        for (slug in ALL) {
            for (how in listOf("key", "global")) {
                open(slug)
                typeIn(slug, "l")
                assertEquals("$slug: suggestions for l", FOR_L, shownWhen(slug, FOR_L))
                var left = false
                for (press in 1..2) {
                    if (how == "key") key("BACK") else globalBack()
                    Thread.sleep(1_000)
                    if (showing(slug) != "example") {
                        left = true
                        break
                    }
                    // Still open: the suggestions in view are the first of
                    // them, in order. With the keyboard down the screen
                    // grows and its scroll position may move the field
                    // down, so on a short screen (CI's, 320 by 640) the
                    // last suggestion can be below its end; a closed list
                    // shows none.
                    val now = shown(slug)
                    assertTrue("$slug: Back ($how) $press left the screen with the list closed: $now",
                        now.isNotEmpty() && FOR_L.take(now.size) == now)
                    assertEquals("$slug: Back ($how) $press chose", "not chosen", goingTo(slug))
                }
                assertTrue("$slug: two Backs ($how) left the screen", left)
                assertEquals("$slug: after Back ($how)", "technique", showing(slug))
            }
        }
    }

    // L4. Each step is a row: a marker is logged, the step is made, and
    // TalkBack is given six seconds. TalkBack's focus is put on the field
    // (`field`), which is clicked, as a double tap does, and the screen is
    // scrolled to its end so that the list will be in view (`editing`); "l",
    // "o", "x" are typed and the x deleted (`typed`, `narrowed`, `emptied`,
    // `refilled`): the list opens, narrows to London, empties and comes
    // back. TalkBack's focus is put on London (`option`), which is clicked
    // (`chosen`). Then where TalkBack's focus went is checked: Back, not
    // the field (FL-668).
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f15-$slug-status" }
            Thread.sleep(8_000)
            fun step(row: String, act: () -> Unit) {
                Log.i(talkBackTag, "FOCUS f15-$slug-$row")
                act()
                Thread.sleep(STEP_MILLIS)
            }
            step("field") { talkBackFocus("$slug field") { field(slug) } }
            step("editing") {
                assertTrue("$slug: click on the field", field(slug).performAction(AccessibilityNodeInfo.ACTION_CLICK))
                roomForTheListWithTalkBack()
            }
            step("typed") { inst.sendStringSync("l") }
            assertEquals("$slug: typed", "l", text(slug))
            assertEquals("$slug: suggestions for l", FOR_L, shown(slug))
            step("narrowed") { inst.sendStringSync("o") }
            assertEquals("$slug: narrowed", listOf("London"), shown(slug))
            step("emptied") { inst.sendStringSync("x") }
            assertEquals("$slug: emptied", emptyList<String>(), shown(slug))
            step("refilled") { key("DEL") }
            assertEquals("$slug: refilled", "lo", text(slug))
            assertEquals("$slug: refilled", listOf("London"), shown(slug))
            step("option") { talkBackFocus("$slug London") { suggestion(slug, "London") } }
            step("chosen") {
                assertTrue("$slug: click on London",
                    suggestion(slug, "London").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            }
            Log.i(talkBackTag, "END $slug")
            assertEquals("$slug: London chosen", "London", goingTo(slug, "London"))
            val focused = screen(slug).filter { it.isAccessibilityFocused }.map { if (it.isEditable) "field" else it.name() }
            Log.i("F15TBFOCUS", "$slug after the choice: $focused")
            assertEquals("$slug: TalkBack's focus after the choice (FL-668)", listOf("Back"), focused)
        }
    }
}
