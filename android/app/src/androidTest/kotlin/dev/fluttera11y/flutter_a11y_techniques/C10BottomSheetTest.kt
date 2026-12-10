// L3 (tree, keyboard and Back) and L4 (TalkBack) for C10 Bottom sheet on
// Android.
// Spec: docs/specs/C10-bottom-sheet.md.
//
// Every keyboard stop in the sheet is named: after each key the test names
// the one node that reports isFocused, which follows Flutter's keyboard
// focus (docs/evidence/probes/i01/README.md). A control behind a modal
// sheet has no node while the sheet is open, so a stop there is named by
// what Space does: each button of the example adds its name to the line
// "Pressed: ...", read once the sheet is closed. Tab and Escape are sent
// with `input keyevent`; Shift+Tab as four key events through
// Instrumentation.sendKeySync (docs/evidence/probes/i02/README.md); Back is
// the Back key and the global Back action, the call TalkBack's Back gesture
// makes.
//
// Every read of the screen goes through screen(), which reads the app's own
// window and fails unless that read holds a node of this example; so a read
// that found nothing can never pass for "the screen behind is gone". The
// sheet is positively identified by its two buttons, the example's screen
// by its count.
//
// Flutter's sheets are drawn in the app's own window: opening one does not
// move window focus (the NO_WINDOW_FOCUS check of TechniqueTest holds).
package dev.fluttera11y.flutter_a11y_techniques

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
import android.os.SystemClock
import android.util.Log
import android.view.InputDevice
import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"

private val ALL = listOf("good-material", "good-cupertino", "bad-unnamed", "bad-not-dismissible", "bad-persistent")

// The examples whose sheet is modal: a route with a barrier.
private val MODAL = listOf("good-material", "good-cupertino", "bad-unnamed", "bad-not-dismissible")

// The examples whose sheet is named by its title.
private val NAMED = listOf("good-material", "good-cupertino", "bad-not-dismissible")

// The examples whose sheet Escape closes.
private val ESCAPES = listOf("good-material", "good-cupertino", "bad-unnamed")

// The examples with Material's drag handle, a button named "Dismiss".
private val HANDLED = listOf("good-material", "bad-unnamed", "bad-not-dismissible", "bad-persistent")
private const val PERSISTENT = "bad-persistent"

private const val TITLE = "Sort trails"

// How long the walk listens after a step, and the last interval of it, in
// which TalkBack's focus must stay put.
private const val SPEECH_MILLIS = 6_000L
private const val STEADY_MILLIS = 2_000L

@RunWith(AndroidJUnit4::class)
class C10BottomSheetTest : TechniqueTest("C10") {
    override val countName: String get() = "closed count"

    private fun open(slug: String) = openExample(slug, By.res("c10-$slug-count"))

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
     * a node of this example (one of its identifiers). Fails, after five
     * seconds of trying, when none does.
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("c10-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun ids(nodes: List<AccessibilityNodeInfo>) = nodes.mapNotNull { it.viewIdResourceName }

    /**
     * What one read shows: "sheet" (its two buttons), "screen" (the count and
     * no sheet), or "other".
     */
    private fun showing(slug: String): String {
        val ids = ids(screen(slug))
        return when {
            "c10-$slug-distance" in ids && "c10-$slug-length" in ids -> "sheet"
            "c10-$slug-count" in ids && "c10-$slug-distance" !in ids -> "screen"
            else -> "other: ${ids.filter { it.startsWith("c10-") }}"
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

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun shiftTab() {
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

    /**
     * The control with keyboard focus, from one read of the screen: "back",
     * a part of the example by the last part of its identifier, or "none"
     * when no node has it (the sheet's own scope, or a control behind the
     * sheet, which has no node). Fails if two nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("c10-$slug-")) id.removePrefix("c10-$slug-") else "other: $id ${node.name()}"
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

    private fun tabTo(slug: String, part: String, max: Int = 4): Boolean {
        for (i in 0 until max) {
            if (stop(slug) == part) return true
            key("TAB")
        }
        return stop(slug) == part
    }

    /**
     * Presses once for each stop in [expected] and reads where focus is, up
     * to three seconds after each press: every walk here is a move that must
     * happen. On the CI emulator (API 35) focus reached a Cupertino popup's
     * first button after [key]'s 700 ms. A step that skips or repeats still
     * fails, since each press is read before the next.
     */
    private fun walkTo(slug: String, expected: List<String>, press: () -> Unit): List<String> =
        expected.map { press(); stopWhen(slug, it) }

    /** The line [part] once it says [expected], or the last read after three seconds. */
    private fun lineWhen(slug: String, part: String, expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        var last = line(slug, part)
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = line(slug, part)
        }
        return last
    }

    private fun line(slug: String, part: String): String =
        screen(slug).first { it.viewIdResourceName == "c10-$slug-$part" }
            .let { it.name().ifEmpty { it.text?.toString().orEmpty() } }

    private fun click(slug: String, part: String) =
        assertTrue("$slug: click $part",
            screen(slug).first { it.viewIdResourceName == "c10-$slug-$part" }.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** Opens [slug], tabs to Change order (Back first), and presses Enter. */
    private fun showByKeyboard(slug: String) {
        open(slug)
        // The app's window must be the active one: a key sent to another
        // window acts there.
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
        revealed("c10-$slug-open")
        assertTrue("$slug: Tab reaches Change order", tabTo(slug, "open"))
        key("ENTER")
        assertEquals("$slug: Enter shows the sheet", "sheet", showingWhen(slug, "sheet"))
    }

    /** Expects the sheet closed on the example's screen, with focus back on Change order. */
    private fun expectClosed(slug: String, how: String, closed: Int = 1, focusBack: Boolean = true) {
        assertEquals("$slug: after $how", "screen", showingWhen(slug, "screen"))
        waitForCount(slug, closed)
        if (focusBack) assertEquals("$slug: focus after $how", "open", stopWhen(slug, "open"))
    }

    /** The drag handle: the button named "Dismiss", in one read. */
    private fun handles(slug: String) =
        screen(slug).filter { it.name() == "Dismiss" && it.type() == BUTTON }

    @Test
    fun everyExampleHasItsButtonsAndSheet() {
        for (slug in ALL) {
            open(slug)
            for ((part, name) in listOf("open" to "Change order", "filter" to "Filter")) {
                val button = revealed("c10-$slug-$part")
                assertEquals("$slug $part", name, button.name())
                assertEquals("$slug $part", BUTTON, button.type())
            }
            assertEquals(slug, 0, count(slug))
            assertEquals(slug, "Sorted by distance", lineWhen(slug, "order", "Sorted by distance"))
            assertEquals(slug, "Pressed: none", line(slug, "pressed"))
            click(slug, "open")
            assertEquals(slug, "sheet", showingWhen(slug, "sheet"))
            val nodes = screen(slug)
            fun byId(part: String) = nodes.first { it.viewIdResourceName == "c10-$slug-$part" }
            for ((part, name) in listOf("distance" to "By distance", "length" to "By length")) {
                assertEquals("$slug $part", name, byId(part).name())
                assertEquals("$slug $part", BUTTON, byId(part).type())
            }
            val title = byId("title")
            assertEquals(slug, TITLE, title.name().ifEmpty { title.text?.toString().orEmpty() })
            assertTrue("$slug: the title is a heading", title.isHeading)
            val behind = ids(nodes).filter { it in listOf("open", "filter", "count", "order", "pressed").map { p -> "c10-$slug-$p" } }
            if (slug in MODAL) {
                // The screen behind is not in the same read.
                assertEquals("$slug: the screen behind the sheet", emptyList<String>(), behind)
                assertFalse(slug, nodes.any { it.name() == "Filter" || it.text?.toString() == "Filter" })
            } else {
                // The defect of bad-persistent: the screen behind is there.
                assertEquals("$slug: the screen behind the sheet", 5, behind.size)
            }
            click(slug, "length")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
            assertEquals(slug, "Sorted by length", lineWhen(slug, "order", "Sorted by length"))
            assertEquals(slug, "Pressed: By length", line(slug, "pressed"))
        }
    }

    /**
     * The pane titles in one read of the app's window: Flutter gives the
     * name of the route on top to the window's root view as its pane title,
     * which TalkBack reads when it changes (C08's probe).
     */
    private fun paneTitles(slug: String): List<String> =
        screen(slug).mapNotNull { it.paneTitle?.toString() }

    // The sheet's name: the pane title is the title in the named examples;
    // "Dialog", the Material sheet's own name, in bad-unnamed (FL-740); and
    // in bad-persistent, which pushes no route, the screen's own, as it was
    // before the sheet opened.
    @Test
    fun theSheetsPaneTitle() {
        for (slug in ALL) {
            open(slug)
            val before = paneTitles(slug)
            click(slug, "open")
            assertEquals(slug, "sheet", showingWhen(slug, "sheet"))
            Thread.sleep(500)
            val titles = paneTitles(slug)
            Log.i("C10TREE", "$slug | pane titles before: $before, with the sheet: $titles")
            when (slug) {
                in NAMED -> assertEquals(slug, listOf(TITLE), titles)
                "bad-unnamed" -> assertEquals(slug, listOf("Dialog"), titles)
                else -> {
                    assertEquals(slug, before, titles)
                    assertFalse(slug, TITLE in titles)
                }
            }
        }
    }

    // The drag handle: a button named "Dismiss", at least 48 by 48 dp,
    // whose click action closes the sheet. The Cupertino popup has none.
    @Test
    fun theDragHandleIsAButtonThatClosesTheSheet() {
        val density = inst.targetContext.resources.displayMetrics.density
        for (slug in ALL) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "sheet", showingWhen(slug, "sheet"))
            Thread.sleep(500)
            val found = handles(slug)
            if (slug !in HANDLED) {
                assertEquals("$slug: drag handles", 0, found.size)
                click(slug, "distance")
                assertEquals(slug, "screen", showingWhen(slug, "screen"))
                continue
            }
            assertEquals("$slug: drag handles", 1, found.size)
            val bounds = Rect().also { found.single().getBoundsInScreen(it) }
            Log.i("C10TREE", "$slug | drag handle: ${bounds.width()} by ${bounds.height()} px at density $density")
            assertTrue("$slug: handle width ${bounds.width()}", bounds.width() >= (48 * density).toInt() - 1)
            assertTrue("$slug: handle height ${bounds.height()}", bounds.height() >= (48 * density).toInt() - 1)
            assertTrue("$slug: click the handle", found.single().performAction(AccessibilityNodeInfo.ACTION_CLICK))
            assertEquals("$slug: after a click on the handle", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
        }
    }

    // A screen reader's Dismiss action: on the scrim of the dismissible
    // Material sheets, a node named "Scrim"; none in bad-not-dismissible,
    // where the defect is asserted, and the handle then closes the sheet.
    @Test
    fun theScrimsDismissAction() {
        for (slug in listOf("good-material", "bad-unnamed", "bad-not-dismissible")) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "sheet", showingWhen(slug, "sheet"))
            Thread.sleep(500)
            val dismissers = screen(slug).filter { n ->
                n.actionList.any { it.id == AccessibilityNodeInfo.ACTION_DISMISS }
            }
            Log.i("C10TREE", "$slug | dismiss action on: ${dismissers.map { it.name() }}")
            if (slug == "bad-not-dismissible") {
                assertEquals("$slug: nodes with the dismiss action", emptyList<String>(), dismissers.map { it.name() })
                assertTrue(handles(slug).single().performAction(AccessibilityNodeInfo.ACTION_CLICK))
            } else {
                assertEquals("$slug: nodes with the dismiss action", listOf("Scrim"), dismissers.map { it.name() })
                assertTrue(dismissers.single().performAction(AccessibilityNodeInfo.ACTION_DISMISS))
            }
            assertEquals("$slug: after dismissing", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
        }
    }

    @Test
    fun focusGoesIntoTheSheetAndTabStaysInIt() {
        for (slug in MODAL) {
            showByKeyboard(slug)
            assertEquals("$slug: after Enter", "none", stopWhen(slug, "none"))
            assertEquals(slug, listOf("distance", "length", "distance", "length"), walkTo(slug, listOf("distance", "length", "distance", "length")) { key("TAB") })
            assertEquals(slug, listOf("distance", "length", "distance", "length"), walkTo(slug, listOf("distance", "length", "distance", "length")) { shiftTab() })
        }
    }

    @Test
    fun escapeClosesTheSheet() {
        for (slug in ESCAPES) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("distance"), walkTo(slug, listOf("distance")) { key("TAB") })
            key("ESCAPE")
            expectClosed(slug, "Escape")
            assertEquals(slug, "Pressed: none", line(slug, "pressed"))
        }
    }

    @Test
    fun enterOnAChoiceClosesTheSheet() {
        for (slug in MODAL) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("distance", "length"), walkTo(slug, listOf("distance", "length")) { key("TAB") })
            key("ENTER")
            expectClosed(slug, "Enter on By length")
            assertEquals(slug, "Sorted by length", lineWhen(slug, "order", "Sorted by length"))
        }
    }

    // The defect of bad-not-dismissible: Escape does nothing; a second later
    // the sheet is still shown and focus where it was. Then the positive
    // control, in the same launch: Enter on By distance closes it.
    @Test
    fun escapeDoesNothingInBadNotDismissible() {
        val slug = "bad-not-dismissible"
        showByKeyboard(slug)
        assertEquals(slug, listOf("distance"), walkTo(slug, listOf("distance")) { key("TAB") })
        key("ESCAPE")
        Thread.sleep(1_000)
        assertEquals("$slug: after Escape", "sheet", showing(slug))
        assertEquals("$slug: after Escape", "distance", stop(slug))
        key("ENTER")
        expectClosed(slug, "Enter on By distance")
    }

    // The defect of bad-persistent: focus stays on Change order; Tab goes on
    // to Filter, behind the sheet, and Space presses it while the sheet stays
    // shown; Escape does nothing. Then the positive control: a click on By
    // distance closes the sheet, and the line says Filter was pressed first.
    @Test
    fun focusStaysOnTheScreenInBadPersistent() {
        val slug = "bad-persistent"
        showByKeyboard(slug)
        assertEquals("$slug: after Enter", "open", stopWhen(slug, "open"))
        assertEquals(slug, listOf("filter"), walkTo(slug, listOf("filter")) { key("TAB") })
        key("SPACE")
        key("ESCAPE")
        Thread.sleep(1_000)
        assertEquals("$slug: after Space and Escape", "sheet", showing(slug))
        assertEquals("$slug: after Escape", "filter", stop(slug))
        click(slug, "distance")
        assertEquals(slug, "screen", showingWhen(slug, "screen"))
        waitForCount(slug, 1)
        assertEquals(slug, "Pressed: Filter, By distance", line(slug, "pressed"))
    }

    @Test
    fun backClosesTheSheet() {
        for (slug in ALL) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "sheet", showingWhen(slug, "sheet"))
            key("BACK")
            assertEquals("$slug: after Back", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
        }
    }

    // As TalkBack's Back gesture does it, without TalkBack.
    @Test
    fun globalBackClosesTheSheet() {
        for (slug in ALL) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "sheet", showingWhen(slug, "sheet"))
            assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            assertEquals("$slug: after the global Back action", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
        }
    }

    /** TalkBack's focus: the identifier or name of the node that has it, or "none". */
    private fun talkBackOn(): String {
        val n = automation.findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY) ?: return "none"
        return n.viewIdResourceName?.ifEmpty { null }
            ?: n.name().ifEmpty { n.text?.toString().orEmpty() }.ifEmpty { "(${n.type()})" }
    }

    /** Where TalkBack's focus was, in order and without repeats, over the next [ms]. */
    private fun talkBackOver(ms: Long): List<String> {
        val seen = mutableListOf<String>()
        val end = System.currentTimeMillis() + ms
        while (System.currentTimeMillis() < end) {
            val now = talkBackOn()
            if (seen.lastOrNull() != now) seen.add(now)
            Thread.sleep(200)
        }
        return seen
    }

    /**
     * L4. Skips unless TalkBack is running. In each example TalkBack's
     * focus is put on Change order, which is activated with the click
     * action as a double tap does; what TalkBack says as the sheet opens is
     * the `-opened` row. Then TalkBack's focus is put on each of the sheet's
     * buttons, the drag handle where there is one, and the title, in turn:
     * the buttons first, because TalkBack may go to the title by itself as
     * the sheet opens, and a node that already has its focus says nothing
     * when focus is put on it again. Then TalkBack's Back gesture (the
     * global Back action): the sheet closes and TalkBack's focus must be on
     * Change order for the last interval.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun check(ok: Boolean, message: String) { if (!ok) failures += message }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c10-$slug-count" }
            Thread.sleep(8_000)
            val opener = "c10-$slug-open"
            Log.i(talkBackTag, "FOCUS $opener")
            talkBackFocus(opener) { nodeInAnyWindow(opener) }
            Thread.sleep(3_000)
            Log.i(talkBackTag, "FOCUS c10-$slug-opened")
            assertTrue("click $opener", nodeInAnyWindow(opener).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(SPEECH_MILLIS)
            val opened = talkBackOver(STEADY_MILLIS)
            Log.i("C10FOCUS", "$slug | when the sheet opens: $opened")
            // By length first: good-cupertino's TalkBack goes to By distance
            // by itself as the sheet opens, and a node that has TalkBack's
            // focus says nothing when focus is put on it again.
            for (part in listOf("length", "distance")) {
                val id = "c10-$slug-$part"
                Log.i(talkBackTag, "FOCUS $id")
                talkBackFocus(id) { nodeInAnyWindow(id) }
                Thread.sleep(3_000)
            }
            if (slug in HANDLED) {
                Log.i(talkBackTag, "FOCUS c10-$slug-handle")
                talkBackFocus("the drag handle") { handles(slug).single() }
                Thread.sleep(3_000)
            }
            val title = "c10-$slug-title"
            Log.i(talkBackTag, "FOCUS $title")
            talkBackFocus(title) { nodeInAnyWindow(title) }
            Thread.sleep(3_000)
            Log.i(talkBackTag, "FOCUS c10-$slug-back")
            assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            Thread.sleep(SPEECH_MILLIS)
            val last = talkBackOver(STEADY_MILLIS)
            Log.i(talkBackTag, "END $slug")
            Log.i("C10FOCUS", "$slug | after closing: $last")
            if (slug == PERSISTENT) {
                // The persistent sheet gives no focus back: TalkBack's focus,
                // which was on the sheet's title, goes to the screen's first
                // element, its Back button, and not to Change order.
                check(last == listOf("Back"), "$slug: TalkBack's focus over the last interval after closing: $last")
            } else {
                check(last == listOf(opener), "$slug: TalkBack's focus over the last interval after closing: $last")
            }
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
