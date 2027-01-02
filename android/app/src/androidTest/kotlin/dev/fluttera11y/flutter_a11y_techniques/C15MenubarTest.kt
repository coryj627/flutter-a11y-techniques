// L3 (tree, keyboard, Back) and L4 (TalkBack) for C15 Menubar on Android.
// Spec: docs/specs/C15-menubar.md.
//
// Keys are sent with `input keyevent`, and Alt with a letter as key events
// of their own, Alt held first, as a hand does it: Flutter gives the letters
// their shortcuts in the frame after Alt goes down. No check is made on one
// read of focus: a move that must happen is waited for, and after a key that
// must do nothing the screen is read again for a second and a half, with
// another key shown to act in the same launch.
package dev.fluttera11y.flutter_a11y_techniques

import android.accessibilityservice.AccessibilityService
import android.os.Build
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

private const val VIEW = "android.view.View"
private const val CHECK_BOX = "android.widget.CheckBox"
private const val RADIO_BUTTON = "android.widget.RadioButton"
private const val MENU = "android.widget.Spinner"
private const val MENU_ITEM = "android.view.MenuItem"

private val GOOD = listOf("good-shortcut", "good-accelerators")
private val ALL = GOOD + listOf("bad-no-shortcut", "bad-accelerators-only")

// The technique's own screen, by its title in the app bar.
private const val TECHNIQUE_SCREEN = "Menubar"

// How long the walk listens after a step.
private const val STEP_MILLIS = 5_000L

@RunWith(AndroidJUnit4::class)
class C15MenubarTest : TechniqueTest("C15") {
    private fun id(slug: String, part: String) = "c15-$slug-$part"

    /**
     * Opens [slug] out of touch mode. In touch mode Flutter's view can be
     * without input focus, and then no key but Tab gets to the app
     * (docs/evidence/probes/c15/android-tree-round4.txt).
     */
    private fun open(slug: String) {
        inst.setInTouchMode(false)
        openExample(slug, By.res(id(slug, "status")))
        revealed(id(slug, "file"))
    }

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
     * One read of the app's window: every node of the first window that
     * holds a node of this example, or the technique's own screen. Fails
     * after five seconds when none does, so that a read that found nothing
     * never passes for a menu that is closed.
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            for (root in listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith(id(slug, "")) == true || it.name() == TECHNIQUE_SCREEN }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun parts(nodes: List<AccessibilityNodeInfo>, slug: String) =
        nodes.mapNotNull { it.viewIdResourceName }.filter { it.startsWith(id(slug, "")) }.map { it.removePrefix(id(slug, "")) }

    /**
     * What one read of the screen shows: the control with keyboard focus
     * ("back", a part of the example, "none", or both of two found in the
     * middle of a move) and the open menus, by an item of each; or
     * "technique" once the example is gone.
     */
    private fun state(slug: String): String {
        val nodes = screen(slug)
        val here = parts(nodes, slug)
        if (here.isEmpty()) return "technique"
        val focus = nodes.filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
            .map { if (it.name() == "Back") "back" else parts(listOf(it), slug).firstOrNull() ?: it.name() }
        val menus = listOf("file" to "new", "export" to "pdf", "view" to "grid").filter { it.second in here }.map { it.first }
        return "${focus.joinToString("+").ifEmpty { "none" }} $menus"
    }

    /** Waits up to five seconds for [state] to be [expected], and asserts it. */
    private fun expect(slug: String, what: String, expected: String) {
        val end = System.currentTimeMillis() + 5_000
        var last = state(slug)
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = state(slug)
        }
        assertEquals("$slug: after $what", expected, last)
    }

    /** What the status line says was last chosen, waited for. */
    private fun expectLast(slug: String, command: String) {
        fun last() = screen(slug).first { it.viewIdResourceName == id(slug, "status") }.name().substringAfter(": ")
        val end = System.currentTimeMillis() + 5_000
        while (last() != command && System.currentTimeMillis() < end) Thread.sleep(200)
        assertEquals("$slug: last command", command, last())
    }

    private fun key(name: String) {
        if (!name.startsWith("ALT+")) {
            device.executeShellCommand("input keyevent KEYCODE_$name")
            Thread.sleep(300)
            return
        }
        val down = SystemClock.uptimeMillis()
        fun send(action: Int, code: Int, meta: Int) = assertTrue("key event", automation.injectInputEvent(
            KeyEvent(down, SystemClock.uptimeMillis(), action, code, 0, meta, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, 0,
                InputDevice.SOURCE_KEYBOARD), true))
        val alt = KeyEvent.META_ALT_ON or KeyEvent.META_ALT_LEFT_ON
        val letter = KeyEvent.keyCodeFromString("KEYCODE_${name.removePrefix("ALT+")}")
        send(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_ALT_LEFT, alt)
        Thread.sleep(300)
        send(KeyEvent.ACTION_DOWN, letter, alt)
        send(KeyEvent.ACTION_UP, letter, alt)
        send(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_ALT_LEFT, 0)
        Thread.sleep(300)
    }

    /** Presses each key and waits for the state given with it. */
    private fun walk(slug: String, vararg steps: Pair<String, String>) {
        for ((key, expected) in steps) {
            key(key)
            expect(slug, key, expected)
        }
    }

    /** The screen stays as [expected] for a second and a half after [key]. */
    private fun nothing(slug: String, key: String, expected: String) {
        key(key)
        for (i in 0 until 5) {
            assertEquals("$slug: after $key", expected, state(slug))
            Thread.sleep(300)
        }
    }

    /**
     * Opens [slug] and tabs to Share. Back is the only stop before it, so
     * the closed bar is no Tab stop (FL-945). The first Tab after the app
     * opens is sometimes lost (docs/evidence/probes/i01/README.md).
     */
    private fun onShare(slug: String) {
        open(slug)
        val seen = mutableListOf<String>()
        for (i in 0 until 5) {
            key("TAB")
            Thread.sleep(500)
            val now = state(slug)
            if (now != seen.lastOrNull() && '+' !in now) seen.add(now)
            if (now == "next []") break
        }
        assertEquals("$slug: Tab stops up to Share", listOf("back []", "next []"), seen.filter { it != "none []" })
    }

    private fun byF10(slug: String) {
        onShare(slug)
        walk(slug, "F10" to "file [file]")
    }

    private fun click(slug: String, part: String) =
        assertTrue("$slug: click $part", nodeInAnyWindow(id(slug, part)).performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** "collapsed", "full", "undefined" or "other" on Android 16 and later; null before (FL-261). */
    private fun expandedState(node: AccessibilityNodeInfo): String? {
        if (Build.VERSION.SDK_INT < 36) return null
        return when (node.javaClass.getMethod("getExpandedState").invoke(node) as Int) {
            1 -> "collapsed"
            3 -> "full"
            0 -> "undefined"
            else -> "other"
        }
    }

    // What the bar, its buttons and its items are (4.1.2). What Flutter does
    // not give is pinned, so that the test fails when it does: no role on a
    // button or an item (FL-023), no node that is a menu or says it opens
    // one (FL-775, FL-776). The checkbox and radio items have theirs.
    @Test
    fun everyExampleExposesItsBarButtonsAndItems() {
        val states = Build.VERSION.SDK_INT >= 36
        for (slug in ALL) {
            open(slug)
            fun node(part: String) = nodeInAnyWindow(id(slug, part))
            fun noMenus() = assertTrue("$slug: no menu node", screen(slug).none {
                it.type() == MENU || it.type() == MENU_ITEM || it.canOpenPopup()
            })
            assertEquals("Plan menus", node("bar").name())
            assertEquals(VIEW, node("bar").type())
            assertFalse(node("bar").hasClickAction())
            for ((part, name) in listOf("file" to "File", "view" to "View")) {
                assertEquals("$slug $part", name, node(part).name())
                assertEquals("$slug $part", VIEW, node(part).type())
                assertTrue("$slug $part", node(part).hasClickAction())
                assertEquals("$slug $part", if (states) "collapsed" else null, expandedState(node(part)))
            }
            noMenus()
            click(slug, "file")
            expect(slug, "a click on File", "file [file]")
            assertEquals("$slug file", if (states) "full" else null, expandedState(node("file")))
            for ((part, name) in listOf("new" to "New", "export" to "Export", "print" to "Print", "close" to "Close")) {
                assertEquals("$slug $part", name, node(part).name())
                assertEquals("$slug $part", VIEW, node(part).type())
                assertEquals("$slug $part", part != "close", node(part).hasClickAction())
                assertEquals("$slug $part", part != "close", node(part).isEnabled)
            }
            // A menu is not modal: the page behind it is in the tree.
            assertEquals("Share", node("next").name())
            noMenus()
            click(slug, "view")
            expect(slug, "a click on View", "view [view]")
            assertEquals(CHECK_BOX, node("grid").type())
            assertFalse("$slug grid", node("grid").isChecked)
            for ((part, checked) in listOf("small" to true, "large" to false)) {
                assertEquals("$slug $part", RADIO_BUTTON, node(part).type())
                assertEquals("$slug $part", checked, node(part).isChecked)
            }
            noMenus()
        }
    }

    // 2.1.1, the good examples: F10 opens the bar and closes it, also before
    // anything on the screen has focus.
    @Test
    fun f10OpensTheBarAndClosesIt() {
        for (slug in GOOD) {
            byF10(slug)
            walk(slug, "F10" to "next []")
            open(slug)
            walk(slug, "F10" to "file [file]", "DPAD_DOWN" to "new [file]")
        }
    }

    // Accelerators do nothing on Android (FL-952): with Alt held a letter
    // key has no character, and Flutter looks for the character. Written to
    // fail when that changes. So bad-accelerators-only has its defect here:
    // no key opens its bar. A click does, and then the keys act.
    @Test
    fun altAndALetterOpenNothing() {
        onShare("good-accelerators")
        nothing("good-accelerators", "ALT+V", "next []")
        walk("good-accelerators", "F10" to "file [file]")
        onShare("bad-accelerators-only")
        nothing("bad-accelerators-only", "ALT+F", "next []")
        nothing("bad-accelerators-only", "F10", "next []")
        click("bad-accelerators-only", "file")
        expect("bad-accelerators-only", "a click on File", "file [file]")
        walk("bad-accelerators-only", "DPAD_DOWN" to "new [file]")
    }

    // From Share, Tab goes round: Back, and Share again. The closed bar is
    // no stop on the way in any example (FL-945).
    @Test
    fun tabGoesRoundPastTheClosedBar() {
        for (slug in GOOD + listOf("bad-no-shortcut", "bad-accelerators-only")) {
            onShare(slug)
            val stops = mutableListOf<String>()
            for (i in 0 until 6) {
                key("TAB")
                var now = state(slug)
                for (read in 0 until 10) {
                    Thread.sleep(300)
                    val again = state(slug)
                    if (again == now && read > 0) break
                    now = again
                }
                stops.add(now)
                if (now == "next []") break
            }
            assertEquals("$slug: Tab stops after Share", listOf("back []", "next []"), stops.filter { it != "none []" })
        }
    }

    // The defect of bad-no-shortcut: no key opens the bar. Shift and Tab
    // shows that keys arrive, and a click opens the menus.
    @Test
    fun noKeyOpensTheBarOfBadNoShortcut() {
        val slug = "bad-no-shortcut"
        onShare(slug)
        nothing(slug, "F10", "next []")
        nothing(slug, "ALT+F", "next []")
        click(slug, "file")
        expect(slug, "a click on File", "file [file]")
        walk(slug, "DPAD_DOWN" to "new [file]", "ESCAPE" to "next []")
    }

    // The arrow keys in the open bar, past the disabled Close (FL-949).
    @Test
    fun arrowKeysGoThroughTheBarAndItsMenus() {
        for (slug in GOOD) {
            byF10(slug)
            walk(slug,
                "DPAD_RIGHT" to "view [view]", "DPAD_RIGHT" to "file [file]", "DPAD_LEFT" to "view [view]", "DPAD_LEFT" to "file [file]",
                "DPAD_DOWN" to "new [file]", "DPAD_DOWN" to "export [file, export]", "DPAD_DOWN" to "print [file]")
            nothing(slug, "DPAD_DOWN", "print [file]")
            walk(slug,
                "DPAD_UP" to "export [file, export]", "DPAD_RIGHT" to "pdf [file, export]", "DPAD_DOWN" to "text [file, export]",
                "DPAD_LEFT" to "export [file, export]", "DPAD_UP" to "new [file]", "DPAD_RIGHT" to "view [view]")
        }
    }

    @Test
    fun enterAndSpaceChooseAndFocusGoesBack() {
        for (slug in GOOD) for (press in listOf("ENTER", "SPACE")) {
            byF10(slug)
            walk(slug, "DPAD_DOWN" to "new [file]", press to "next []")
            expectLast(slug, "New")
            walk(slug, "F10" to "file [file]", "DPAD_RIGHT" to "view [view]", "DPAD_DOWN" to "grid [view]", press to "next []")
            expectLast(slug, "Grid on")
            walk(slug, "F10" to "file [file]", "DPAD_RIGHT" to "view [view]", "DPAD_UP" to "large [view]", press to "next []")
            expectLast(slug, "Large")
        }
    }

    // Escape closes every menu at once (FL-948); Tab stays in the bar and in
    // a menu (FL-781); Home and End do nothing (FL-782).
    @Test
    fun escapeTabHomeAndEnd() {
        for (slug in GOOD) {
            byF10(slug)
            walk(slug, "TAB" to "view [view]", "TAB" to "file [file]", "DPAD_DOWN" to "new [file]",
                "TAB" to "export [file, export]", "TAB" to "print [file]", "TAB" to "new [file]")
            nothing(slug, "MOVE_END", "new [file]")
            nothing(slug, "MOVE_HOME", "new [file]")
            walk(slug, "DPAD_DOWN" to "export [file, export]", "DPAD_RIGHT" to "pdf [file, export]", "ESCAPE" to "next []")
            expectLast(slug, "none")
        }
    }

    // Back with a menu open leaves the screen (FL-481): the Back key and the
    // global Back action, the call TalkBack's Back gesture makes.
    @Test
    fun backLeavesTheScreenWithAMenuOpen() {
        for (slug in ALL) {
            for (back in listOf({ key("BACK") }, { automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK) })) {
                open(slug)
                click(slug, "file")
                expect(slug, "a click on File", "file [file]")
                back()
                expect(slug, "Back", "technique")
            }
        }
    }

    /**
     * L4. Skips unless TalkBack is running. TalkBack's focus is put on the
     * line that names the key (good examples), the bar, and File, which is
     * activated with the click action, as a double tap does ("-opened"); then
     * on each item of File, on View, which is activated in the same way, and
     * on its items. In the bad examples, whose defect is of the keyboard and
     * not heard, only the bar and File.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == id(slug, "status") }
            Thread.sleep(8_000)
            fun step(row: String, action: () -> Unit) {
                Log.i(talkBackTag, "FOCUS c15-$slug-$row")
                action()
                Thread.sleep(STEP_MILLIS)
            }
            fun focusOn(part: String) = step(part) { talkBackFocus(id(slug, part)) { nodeInAnyWindow(id(slug, part)) } }
            fun activate(part: String) {
                step("$part-opened") { click(slug, part) }
                val on = automation.findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY)?.viewIdResourceName
                assertEquals("$slug: TalkBack's focus once $part is open", id(slug, part), on)
            }
            if (slug in GOOD) focusOn("hint")
            focusOn("bar")
            focusOn("file")
            activate("file")
            if (slug in GOOD) {
                for (part in listOf("new", "export", "print", "close")) focusOn(part)
                focusOn("view")
                activate("view")
                for (part in listOf("grid", "small", "large")) focusOn(part)
            }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
