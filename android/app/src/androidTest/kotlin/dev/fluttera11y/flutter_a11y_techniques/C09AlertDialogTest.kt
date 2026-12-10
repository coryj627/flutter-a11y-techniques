// L3 (tree, keyboard and Back) and L4 (TalkBack) for C09 Alert and
// confirmation dialog on Android.
// Spec: docs/specs/C09-alert-dialog.md.
//
// Every keyboard stop in the alert is named: after each key the test names
// the one node that reports isFocused, which follows Flutter's keyboard
// focus (docs/evidence/probes/i01/README.md); "none" when no node has it,
// which in an open alert is the alert's own scope. Tab, Enter, Space and
// Escape are sent with `input keyevent`; Shift+Tab as four key events
// through Instrumentation.sendKeySync (docs/evidence/probes/i02/README.md);
// Back is the Back key and the global Back action, the call TalkBack's Back
// gesture makes. What a key did is read from the two counts on the
// example's screen, "Deleted: n" and "Cancelled: n", once the alert is
// closed: they are behind it, out of the tree, while it is shown.
//
// Every read of the screen goes through screen(), which reads the app's own
// window and fails unless that read holds a node of this example; so a read
// that found nothing can never pass for "the screen behind is gone". The
// alert is positively identified by its two buttons, the example's screen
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

private val ALL = listOf("good-material", "bad-unnamed", "bad-focus-on-delete", "bad-dialog-role", "bad-cupertino")

// The examples whose alert puts keyboard focus on Cancel as it opens.
private val FOCUS_ON_CANCEL = listOf("good-material", "bad-unnamed", "bad-dialog-role")

// The examples whose alert is Material's and answers the keyboard.
private val MATERIAL = FOCUS_ON_CANCEL + "bad-focus-on-delete"

// The examples whose alert is named by its title.
private val NAMED = listOf("good-material", "bad-focus-on-delete", "bad-dialog-role")

private const val TITLE = "Delete 3 photos?"
private const val MESSAGE = "They will be removed from Ridge loop and cannot be restored."

// How long the walk listens after a step, and the last interval of it, in
// which TalkBack's focus must stay put.
private const val SPEECH_MILLIS = 6_000L
private const val STEADY_MILLIS = 2_000L

@RunWith(AndroidJUnit4::class)
class C09AlertDialogTest : TechniqueTest("C09") {
    override val countName: String get() = "deleted count"

    private fun open(slug: String) = openExample(slug, By.res("c09-$slug-count"))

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
                if (nodes.any { it.viewIdResourceName?.startsWith("c09-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun ids(nodes: List<AccessibilityNodeInfo>) = nodes.mapNotNull { it.viewIdResourceName }

    /** What one read shows: "alert" (its two buttons), "screen" (the count and no alert), or "other". */
    private fun showing(slug: String): String {
        val ids = ids(screen(slug))
        return when {
            "c09-$slug-cancel" in ids && "c09-$slug-delete" in ids -> "alert"
            "c09-$slug-count" in ids && "c09-$slug-cancel" !in ids -> "screen"
            else -> "other: ${ids.filter { it.startsWith("c09-") }}"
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
     * when no node has it (in an open alert, its own scope). Fails if two
     * nodes have it.
     */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("c09-$slug-")) id.removePrefix("c09-$slug-") else "other: $id ${node.name()}"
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

    private fun text(node: AccessibilityNodeInfo) = node.name().ifEmpty { node.text?.toString().orEmpty() }

    /** The line of cancellations, "Cancelled: n", from the example's screen. */
    private fun cancelledLine(slug: String): String =
        text(screen(slug).first { it.viewIdResourceName == "c09-$slug-cancelled" })

    private fun click(slug: String, part: String) =
        assertTrue("$slug: click $part",
            screen(slug).first { it.viewIdResourceName == "c09-$slug-$part" }.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** Opens [slug], tabs to Delete photos (Back first), and presses Enter. */
    private fun showByKeyboard(slug: String) {
        open(slug)
        // The app's window must be the active one: a key sent to another
        // window acts there.
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
        revealed("c09-$slug-open")
        assertTrue("$slug: Tab reaches Delete photos", tabTo(slug, "open"))
        key("ENTER")
        assertEquals("$slug: Enter shows the alert", "alert", showingWhen(slug, "alert"))
    }

    /**
     * Expects the alert closed on the example's screen with the counts at
     * [deleted] and [cancelled], and keyboard focus back on Delete photos.
     */
    private fun expectClosed(slug: String, how: String, deleted: Int, cancelled: Int) {
        assertEquals("$slug: after $how", "screen", showingWhen(slug, "screen"))
        waitForCount(slug, deleted)
        assertEquals("$slug: after $how", "Cancelled: $cancelled", cancelledLine(slug))
        assertEquals("$slug: focus after $how", "open", stopWhen(slug, "open"))
    }

    @Test
    fun everyExampleHasItsButtonAndAlert() {
        for (slug in ALL) {
            open(slug)
            val opener = revealed("c09-$slug-open")
            assertEquals(slug, "Delete photos", opener.name())
            assertEquals(slug, BUTTON, opener.type())
            assertEquals(slug, 0, count(slug))
            assertEquals(slug, "Cancelled: 0", cancelledLine(slug))
            click(slug, "open")
            assertEquals(slug, "alert", showingWhen(slug, "alert"))
            val nodes = screen(slug)
            fun byId(part: String) = nodes.first { it.viewIdResourceName == "c09-$slug-$part" }
            for ((part, name) in listOf("cancel" to "Cancel", "delete" to "Delete")) {
                assertEquals("$slug $part", name, byId(part).name())
                assertEquals("$slug $part", BUTTON, byId(part).type())
            }
            assertEquals(slug, TITLE, text(byId("title")))
            assertTrue("$slug: the title is a heading", byId("title").isHeading)
            assertEquals(slug, MESSAGE, text(byId("message")))
            // The screen behind is not in the same read.
            val behind = ids(nodes).filter { it in listOf("open", "count", "cancelled").map { p -> "c09-$slug-$p" } }
            assertEquals("$slug: the screen behind the alert", emptyList<String>(), behind)
            assertFalse(slug, nodes.any { text(it) == "Ridge loop photos" })
            click(slug, "delete")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
            assertEquals(slug, "Cancelled: 0", cancelledLine(slug))
            click(slug, "open")
            assertEquals(slug, "alert", showingWhen(slug, "alert"))
            click(slug, "cancel")
            assertEquals(slug, "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 1)
            assertEquals(slug, "Cancelled: 1", cancelledLine(slug))
        }
    }

    /**
     * The pane titles in one read of the app's window: Flutter gives the
     * name of the route on top to the window's root view as its pane title,
     * which TalkBack reads when it changes (the probe,
     * docs/evidence/probes/c09/android-tree.txt).
     */
    private fun paneTitles(slug: String): List<String> =
        screen(slug).mapNotNull { it.paneTitle?.toString() }

    // The alert's name: the pane title is the title in the named examples;
    // "Alert" in bad-unnamed and bad-cupertino, AlertDialog's and
    // CupertinoAlertDialog's own name for an alert (FL-700). Written to fail
    // when Flutter names either by its title.
    @Test
    fun theAlertsPaneTitle() {
        for (slug in ALL) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "alert", showingWhen(slug, "alert"))
            val titles = paneTitles(slug)
            Log.i("C09TREE", "$slug | pane titles with the alert: $titles")
            if (slug in NAMED) {
                assertEquals(slug, listOf(TITLE), titles)
            } else {
                assertEquals(slug, listOf("Alert"), titles)
            }
        }
    }

    // APG: focus goes to the least destructive choice. Enter on Delete
    // photos puts it on Cancel; Tab and Shift+Tab go round the two buttons.
    @Test
    fun focusGoesToCancelAndTabStaysInTheAlert() {
        for (slug in FOCUS_ON_CANCEL) {
            showByKeyboard(slug)
            assertEquals("$slug: after Enter", "cancel", stopWhen(slug, "cancel"))
            assertEquals(slug, listOf("delete", "cancel", "delete", "cancel"), walk(slug, 4) { key("TAB") })
            assertEquals(slug, listOf("delete", "cancel", "delete", "cancel"), walk(slug, 4) { shiftTab() })
            key("SPACE")
            expectClosed(slug, "Space on Cancel", deleted = 0, cancelled = 1)
        }
    }

    // The defect: focus starts on Delete, and Enter at once deletes. Written
    // to fail if focus starts anywhere else. Then the positive control:
    // Shift+Tab reaches Cancel, which keeps them.
    @Test
    fun focusStartsOnDeleteInBadFocusOnDelete() {
        val slug = "bad-focus-on-delete"
        showByKeyboard(slug)
        assertEquals("$slug: after Enter", "delete", stopWhen(slug, "delete"))
        key("ENTER")
        expectClosed(slug, "Enter at once", deleted = 1, cancelled = 0)
        key("ENTER")
        assertEquals(slug, "alert", showingWhen(slug, "alert"))
        assertEquals(slug, listOf("cancel"), walk(slug, 1) { shiftTab() })
        key("ENTER")
        expectClosed(slug, "Enter on Cancel", deleted = 1, cancelled = 1)
    }

    @Test
    fun escapeClosesTheAlertAsCancel() {
        for (slug in MATERIAL) {
            showByKeyboard(slug)
            key("ESCAPE")
            expectClosed(slug, "Escape", deleted = 0, cancelled = 1)
        }
    }

    // The defect (FL-440): keyboard focus is on the alert's scope, Tab
    // reaches no button, and Enter, Space and Escape do nothing; a second
    // later the alert is still shown. Then the positive control, in the same
    // launch: a click on Cancel answers it, and nothing was deleted.
    @Test
    fun noKeyAnswersTheCupertinoAlert() {
        val slug = "bad-cupertino"
        showByKeyboard(slug)
        assertEquals("$slug: after Enter", "none", stop(slug))
        assertEquals(slug, listOf("none", "none", "none"), walk(slug, 3) { key("TAB") })
        for (name in listOf("ENTER", "SPACE", "ESCAPE")) {
            key(name)
            Thread.sleep(1_000)
            assertEquals("$slug: after $name", "alert", showing(slug))
            assertEquals("$slug: after $name", "none", stop(slug))
        }
        click(slug, "cancel")
        expectClosed(slug, "a click on Cancel", deleted = 0, cancelled = 1)
    }

    @Test
    fun backClosesTheAlertAsCancel() {
        for (slug in ALL) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "alert", showingWhen(slug, "alert"))
            key("BACK")
            assertEquals("$slug: after Back", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 0)
            assertEquals(slug, "Cancelled: 1", cancelledLine(slug))
        }
    }

    // As TalkBack's Back gesture does it, without TalkBack.
    @Test
    fun globalBackClosesTheAlertAsCancel() {
        for (slug in ALL) {
            open(slug)
            click(slug, "open")
            assertEquals(slug, "alert", showingWhen(slug, "alert"))
            assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            assertEquals("$slug: after the global Back action", "screen", showingWhen(slug, "screen"))
            waitForCount(slug, 0)
            assertEquals(slug, "Cancelled: 1", cancelledLine(slug))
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
     * focus is put on Delete photos, which is activated with the click
     * action as a double tap does; what TalkBack says as the alert opens is
     * the `-opened` row. Then TalkBack's focus is put on each of the alert's
     * parts in turn, ending on the one TalkBack went to by itself (a node
     * that already has its focus says nothing when focus is put on it
     * again). Then TalkBack's Back gesture (the global Back action): the
     * alert closes as Cancel, and TalkBack's focus must be on Delete photos
     * for the last interval.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun check(ok: Boolean, message: String) { if (!ok) failures += message }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c09-$slug-count" }
            Thread.sleep(8_000)
            val opener = "c09-$slug-open"
            Log.i(talkBackTag, "FOCUS $opener")
            talkBackFocus(opener) { nodeInAnyWindow(opener) }
            Thread.sleep(3_000)
            Log.i(talkBackTag, "FOCUS c09-$slug-opened")
            assertTrue("click $opener", nodeInAnyWindow(opener).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(SPEECH_MILLIS)
            val opened = talkBackOver(STEADY_MILLIS)
            Log.i("C09FOCUS", "$slug | when the alert opens: $opened")
            for (part in listOf("cancel", "delete", "title", "message")) {
                val id = "c09-$slug-$part"
                Log.i(talkBackTag, "FOCUS $id")
                talkBackFocus(id) { nodeInAnyWindow(id) }
                Thread.sleep(3_000)
            }
            Log.i(talkBackTag, "FOCUS c09-$slug-back")
            assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            Thread.sleep(SPEECH_MILLIS)
            val last = talkBackOver(STEADY_MILLIS)
            Log.i(talkBackTag, "END $slug")
            Log.i("C09FOCUS", "$slug | after closing: $last")
            check(last == listOf(opener), "$slug: TalkBack's focus over the last interval after closing: $last")
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
