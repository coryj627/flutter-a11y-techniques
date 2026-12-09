// L3 (tree, keyboard and Back) and L4 (TalkBack) for C08 Modal dialog on
// Android.
// Spec: docs/specs/C08-modal-dialog.md.
//
// Every keyboard stop in the dialog is named: after each key the test names
// the one node that reports isFocused, which follows Flutter's keyboard
// focus (docs/evidence/probes/i01/README.md). A control behind the dialog
// has no node while the dialog is open, so a stop there is named by what
// Space does: each button of the example adds its name to the line
// "Pressed: ..." on the example's screen, read once the dialog is closed.
// Tab and Escape are sent with `input keyevent`; Shift+Tab as four key
// events through Instrumentation.sendKeySync
// (docs/evidence/probes/i02/README.md); Back is the Back key and the global
// Back action, the call TalkBack's Back gesture makes.
//
// Every read of the screen goes through screen(), which reads the app's own
// window and fails unless that read holds a node of this example; so a read
// that found nothing can never pass for "the screen behind is gone". The
// dialog is positively identified by its two buttons, the example's screen
// by its count.
//
// Flutter's dialogs are drawn in the app's own window: opening one does not
// move window focus (the NO_WINDOW_FOCUS check of TechniqueTest holds).
package dev.fluttera11y.flutter_a11y_techniques

import android.accessibilityservice.AccessibilityService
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

private val ALL = listOf("good-material", "bad-unnamed", "bad-focus-left-behind", "bad-overlay")

// The examples whose dialog is a route.
private val ROUTES = listOf("good-material", "bad-unnamed", "bad-focus-left-behind")

// The examples where keyboard focus goes into the dialog.
private val FOCUS_IN = listOf("good-material", "bad-unnamed")

private const val TITLE = "Share Ridge loop"
private const val MESSAGE = "Anyone with the link can see the route and the campsites."

// How long the walk listens after a step, and the last interval of it, in
// which TalkBack's focus must stay put.
private const val SPEECH_MILLIS = 6_000L
private const val STEADY_MILLIS = 2_000L

@RunWith(AndroidJUnit4::class)
class C08ModalDialogTest : TechniqueTest("C08") {
    override val countName: String get() = "closed count"

    private fun open(slug: String) = openExample(slug, By.res("c08-$slug-count"))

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
                if (nodes.any { it.viewIdResourceName?.startsWith("c08-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun ids(nodes: List<AccessibilityNodeInfo>) = nodes.mapNotNull { it.viewIdResourceName }

    /** What one read shows: "dialog" (its two buttons), "screen" (the count and no dialog), or "other". */
    private fun showing(slug: String): String {
        val ids = ids(screen(slug))
        return when {
            "c08-$slug-cancel" in ids && "c08-$slug-copy" in ids -> "dialog"
            "c08-$slug-count" in ids && "c08-$slug-cancel" !in ids -> "screen"
            else -> "other: ${ids.filter { it.startsWith("c08-") }}"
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
     * when no node has it (the dialog's own scope, or a control behind the
     * dialog, which has no node). Fails if two nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("c08-$slug-")) id.removePrefix("c08-$slug-") else "other: $id ${node.name()}"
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

    private fun walk(slug: String, n: Int, press: () -> Unit): List<String> =
        (0 until n).map { press(); stop(slug) }

    private fun pressedLine(slug: String): String =
        screen(slug).first { it.viewIdResourceName == "c08-$slug-pressed" }.let { it.name().ifEmpty { it.text?.toString().orEmpty() } }

    private fun click(slug: String, part: String) =
        assertTrue("$slug: click $part",
            screen(slug).first { it.viewIdResourceName == "c08-$slug-$part" }.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** Opens [slug], tabs to Share trip (Back first), and presses Enter. */
    private fun showByKeyboard(slug: String) {
        open(slug)
        // The app's window must be the active one: a key sent to another
        // window acts there.
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
        revealed("c08-$slug-open")
        assertTrue("$slug: Tab reaches Share trip", tabTo(slug, "open"))
        key("ENTER")
        assertEquals("$slug: Enter shows the dialog", "dialog", showingWhen(slug, "dialog"))
    }

    /** Expects the dialog closed on the example's screen, with focus back on Share trip. */
    private fun expectClosed(slug: String, how: String, closed: Int = 1) {
        assertEquals("$slug: after $how", "screen", showingWhen(slug, "screen"))
        waitForCount(slug, closed)
        assertEquals("$slug: focus after $how", "open", stopWhen(slug, "open"))
    }

    @Test
    fun everyExampleHasItsButtonsAndDialog() {
        for (slug in ALL) {
            open(slug)
            for ((part, name) in listOf("open" to "Share trip", "edit" to "Edit trip")) {
                val button = revealed("c08-$slug-$part")
                assertEquals("$slug $part", name, button.name())
                assertEquals("$slug $part", BUTTON, button.type())
            }
            assertEquals(slug, 0, count(slug))
            assertEquals(slug, "Pressed: none", pressedLine(slug))
            click(slug, "open")
            assertEquals(slug, "dialog", showingWhen(slug, "dialog"))
            val nodes = screen(slug)
            fun byId(part: String) = nodes.first { it.viewIdResourceName == "c08-$slug-$part" }
            for ((part, name) in listOf("cancel" to "Cancel", "copy" to "Copy link")) {
                assertEquals("$slug $part", name, byId(part).name())
                assertEquals("$slug $part", BUTTON, byId(part).type())
            }
            val title = byId("title")
            assertEquals(slug, TITLE, title.name().ifEmpty { title.text?.toString().orEmpty() })
            assertTrue("$slug: the title is a heading", title.isHeading)
            val message = byId("message")
            assertEquals(slug, MESSAGE, message.name().ifEmpty { message.text?.toString().orEmpty() })
            // The screen behind is not in the same read.
            val behind = ids(nodes).filter { it in listOf("open", "edit", "count", "pressed").map { p -> "c08-$slug-$p" } }
            assertEquals("$slug: the screen behind the dialog", emptyList<String>(), behind)
            assertFalse(slug, nodes.any { it.name() == "Edit trip" || it.text?.toString() == "Edit trip" })
            click(slug, "copy")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
            assertEquals(slug, "Pressed: Copy link", pressedLine(slug))
        }
    }

    /**
     * The pane titles in one read of the app's window: Flutter gives the
     * name of the route on top to the window's root view as its pane title,
     * which TalkBack reads when it changes (the probe,
     * docs/evidence/probes/c08/android-tree.txt).
     */
    private fun paneTitles(slug: String): List<String> =
        screen(slug).mapNotNull { it.paneTitle?.toString() }

    // The dialog's name: the pane title is the title in good-material and
    // bad-focus-left-behind; blank in bad-unnamed, a route with no name;
    // and in bad-overlay, which pushes no route, the screen's own, as it
    // was before the dialog opened.
    @Test
    fun theDialogsPaneTitle() {
        for (slug in ALL) {
            open(slug)
            val before = paneTitles(slug)
            click(slug, "open")
            assertEquals(slug, "dialog", showingWhen(slug, "dialog"))
            val titles = paneTitles(slug)
            Log.i("C08TREE", "$slug | pane titles before: $before, with the dialog: $titles")
            when (slug) {
                "good-material", "bad-focus-left-behind" -> assertEquals(slug, listOf(TITLE), titles)
                "bad-unnamed" -> {
                    assertEquals(slug, 1, titles.size)
                    assertTrue("$slug: ${titles}", titles.single().isBlank())
                }
                else -> {
                    assertEquals(slug, before, titles)
                    assertFalse(slug, TITLE in titles)
                }
            }
        }
    }

    @Test
    fun focusGoesIntoTheDialogAndTabStaysInIt() {
        for (slug in FOCUS_IN) {
            showByKeyboard(slug)
            assertEquals("$slug: after Enter", "none", stopWhen(slug, "none"))
            assertEquals(slug, listOf("cancel", "copy", "cancel", "copy"), walk(slug, 4) { key("TAB") })
            assertEquals(slug, listOf("cancel", "copy", "cancel", "copy"), walk(slug, 4) { shiftTab() })
        }
    }

    @Test
    fun escapeClosesTheDialog() {
        for (slug in FOCUS_IN) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("cancel"), walk(slug, 1) { key("TAB") })
            key("ESCAPE")
            expectClosed(slug, "Escape")
            assertEquals(slug, "Pressed: none", pressedLine(slug))
        }
    }

    @Test
    fun enterOnCancelClosesTheDialog() {
        for (slug in FOCUS_IN) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("cancel"), walk(slug, 1) { key("TAB") })
            key("ENTER")
            expectClosed(slug, "Enter on Cancel")
            assertEquals(slug, "Pressed: Cancel", pressedLine(slug))
        }
    }

    // The defects: keyboard focus stays behind the dialog. After Enter no
    // node of the dialog has focus; Tab moves to Edit trip, behind it, and
    // Space presses Edit trip while the dialog stays open; Escape does
    // nothing. Then the positive control, in the same launch: a click on
    // Cancel closes the dialog, and the line says Edit trip was pressed
    // before Cancel.
    @Test
    fun focusStaysBehindTheDialogInTheBadExamples() {
        for (slug in listOf("bad-focus-left-behind", "bad-overlay")) {
            showByKeyboard(slug)
            assertEquals("$slug: after Enter", "none", stop(slug))
            key("ESCAPE")
            Thread.sleep(1_000)
            assertEquals("$slug: after Escape", "dialog", showing(slug))
            key("TAB")
            assertEquals("$slug: after Tab", "none", stop(slug))
            key("SPACE")
            Thread.sleep(500)
            assertEquals("$slug: after Space", "dialog", showing(slug))
            click(slug, "cancel")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            assertEquals(slug, "Pressed: Edit trip, Cancel", pressedLine(slug))
        }
    }

    @Test
    fun backClosesTheDialog() {
        for (slug in ROUTES) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "dialog", showingWhen(slug, "dialog"))
            key("BACK")
            assertEquals("$slug: after Back", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
        }
    }

    // As TalkBack's Back gesture does it, without TalkBack.
    @Test
    fun globalBackClosesTheDialog() {
        for (slug in ROUTES) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "dialog", showingWhen(slug, "dialog"))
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
     * focus is put on Share trip, which is activated with the click action
     * as a double tap does; what TalkBack says as the dialog opens is the
     * `-opened` row. Then TalkBack's focus is put on each button, the title
     * and the message in turn: the buttons first, because TalkBack goes to
     * the title or the message by itself as the dialog opens, and a node
     * that already has its focus says nothing when focus is put on it
     * again. Then, for the routes, TalkBack's Back
     * gesture (the global Back action): the dialog closes and TalkBack's
     * focus must be on Share trip for the last interval; bad-overlay is
     * closed with its Cancel button, and TalkBack's focus must be steady
     * somewhere other than Share trip: nothing sends it back.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun check(ok: Boolean, message: String) { if (!ok) failures += message }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c08-$slug-count" }
            Thread.sleep(8_000)
            val opener = "c08-$slug-open"
            Log.i(talkBackTag, "FOCUS $opener")
            talkBackFocus(opener) { nodeInAnyWindow(opener) }
            Thread.sleep(3_000)
            Log.i(talkBackTag, "FOCUS c08-$slug-opened")
            assertTrue("click $opener", nodeInAnyWindow(opener).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(SPEECH_MILLIS)
            val opened = talkBackOver(STEADY_MILLIS)
            Log.i("C08FOCUS", "$slug | when the dialog opens: $opened")
            for (part in listOf("cancel", "copy", "title", "message")) {
                val id = "c08-$slug-$part"
                Log.i(talkBackTag, "FOCUS $id")
                talkBackFocus(id) { nodeInAnyWindow(id) }
                Thread.sleep(3_000)
            }
            if (slug in ROUTES) {
                Log.i(talkBackTag, "FOCUS c08-$slug-back")
                assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            } else {
                Log.i(talkBackTag, "FOCUS c08-$slug-closed")
                assertTrue("click Cancel",
                    nodeInAnyWindow("c08-$slug-cancel").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            }
            Thread.sleep(SPEECH_MILLIS)
            val last = talkBackOver(STEADY_MILLIS)
            Log.i(talkBackTag, "END $slug")
            Log.i("C08FOCUS", "$slug | after closing: $last")
            if (slug in ROUTES) {
                check(last == listOf(opener), "$slug: TalkBack's focus over the last interval after closing: $last")
            } else {
                // The defect: with no route, nothing sends TalkBack back to
                // Share trip (measured: it went to the app bar's Back).
                check(last.size == 1 && last.single() != opener && last.single() != "none",
                    "$slug: TalkBack's focus over the last interval after closing: $last")
            }
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
