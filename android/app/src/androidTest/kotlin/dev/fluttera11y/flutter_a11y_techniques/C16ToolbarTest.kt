// L3 (tree and keyboard) and L4 (TalkBack) for C16 Toolbar on Android.
// Spec: docs/specs/C16-toolbar.md.
//
// Every keyboard stop is named: after each key the test names the one node
// that reports isFocused, which follows Flutter's keyboard focus
// (docs/evidence/probes/i01/README.md). Tab, the arrow keys, Enter and
// Space are sent with `input keyevent`. Each button of the example adds its
// name to the line "Pressed: ..." on the screen, which says which button a
// key or a click pressed.
//
// Nothing here opens a window: the toolbar is drawn in the app's own
// window, so window focus never moves (the NO_WINDOW_FOCUS check of
// TechniqueTest holds).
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

private val ALL = listOf("good-material", "good-widgets", "bad-unnamed", "bad-no-keyboard")

// The examples whose buttons take keyboard focus.
private val KEYBOARD = listOf("good-material", "good-widgets", "bad-unnamed")

// The toolbar's buttons, in order, and their names.
private val BUTTONS = listOf("copy" to "Copy", "share" to "Share", "print" to "Print")

private const val TOOLBAR = "Note actions"

@RunWith(AndroidJUnit4::class)
class C16ToolbarTest : TechniqueTest("C16") {

    private fun open(slug: String) = openExample(slug, By.res("c16-$slug-pressed"))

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
                if (nodes.any { it.viewIdResourceName?.startsWith("c16-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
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
        return if (id.startsWith("c16-$slug-")) id.removePrefix("c16-$slug-") else "other: $id ${node.name()}"
    }

    private fun walk(slug: String, n: Int, press: () -> Unit): List<String> =
        (0 until n).map { press(); stop(slug) }

    /** Presses Tab until [part] has focus, at most [max] times. */
    private fun tabTo(slug: String, part: String, max: Int = 6): Boolean {
        for (i in 0 until max) {
            if (stop(slug) == part) return true
            key("TAB")
        }
        return stop(slug) == part
    }

    private fun pressedLine(slug: String): String =
        screen(slug).first { it.viewIdResourceName == "c16-$slug-pressed" }
            .let { it.name().ifEmpty { it.text?.toString().orEmpty() } }

    private fun byId(slug: String, part: String) =
        screen(slug).first { it.viewIdResourceName == "c16-$slug-$part" }

    /** Opens [slug] and waits for the app's window to be the active one: a key sent to another acts there. */
    private fun openForKeys(slug: String) {
        open(slug)
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
    }

    @Test
    fun everyButtonIsANamedButtonThatAClickPresses() {
        for (slug in ALL) {
            open(slug)
            assertEquals(slug, "Pressed: none", pressedLine(slug))
            for ((part, name) in BUTTONS) {
                val button = byId(slug, part)
                assertEquals("$slug $part", BUTTON, button.type())
                // The defect of bad-unnamed: Print has no name at all, in
                // neither its content description nor its text. Written to
                // fail when it gets one.
                val expected = if (slug == "bad-unnamed" && part == "print") "" else name
                assertEquals("$slug $part", expected, button.name())
                assertEquals("$slug $part", "", button.text?.toString().orEmpty())
                assertTrue("$slug click $part", button.performAction(AccessibilityNodeInfo.ACTION_CLICK))
                Thread.sleep(300)
            }
            assertEquals(slug, "Pressed: Copy, Share, Print", pressedLine(slug))
        }
    }

    // The toolbar's name: a node of its own before the buttons, the AppBar's
    // title in good-material and the group's label in good-widgets, with no
    // role (FL-790: Flutter has no toolbar role; Android has none either).
    @Test
    fun theToolbarsNameComesBeforeItsButtons() {
        for (slug in listOf("good-material", "good-widgets")) {
            open(slug)
            val nodes = screen(slug)
            val name = nodes.indexOfFirst { it.name() == TOOLBAR }
            assertTrue("$slug: a node named $TOOLBAR", name >= 0)
            assertFalse("$slug: the name is no button", nodes[name].type() == BUTTON)
            assertFalse("$slug: the name is no heading", nodes[name].isHeading)
            val copy = nodes.indexOfFirst { it.viewIdResourceName == "c16-$slug-copy" }
            assertTrue("$slug: the name comes before Copy", name in 0 until copy)
            Log.i("C16TREE", "$slug | $TOOLBAR: ${nodes[name].type()} ${nodes[name].viewIdResourceName}")
        }
    }

    @Test
    fun tabReachesEachButtonInTurn() {
        for (slug in KEYBOARD) {
            openForKeys(slug)
            assertTrue("$slug: Tab reaches Copy", tabTo(slug, "copy"))
            assertEquals(slug, listOf("share", "print", "save"), walk(slug, 3) { key("TAB") })
        }
    }

    // On Android the app's default shortcuts map the arrow keys to
    // DirectionalFocusIntent, so they move between the buttons in every
    // example whose buttons take focus. Right at the last button stays
    // there.
    @Test
    fun theArrowKeysMoveBetweenTheButtonsAndEnterAndSpacePressThem() {
        for (slug in KEYBOARD) {
            openForKeys(slug)
            assertTrue("$slug: Tab reaches Copy", tabTo(slug, "copy"))
            assertEquals(slug, listOf("share", "print", "print"), walk(slug, 3) { key("DPAD_RIGHT") })
            key("ENTER")
            assertEquals(slug, listOf("share", "copy"), walk(slug, 2) { key("DPAD_LEFT") })
            key("SPACE")
            assertEquals(slug, "Pressed: Print, Copy", pressedLine(slug))
        }
    }

    // Left from the first button: DirectionalFocusIntent looks for the
    // nearest control to the left anywhere on the screen, not only in the
    // toolbar (FL-792). In good-material's app bar it leaves the toolbar.
    // In good-widgets, on this device, nothing on the screen is wholly to
    // Copy's left, and focus stays on Copy; the widget test, on a wider
    // screen, saw it go to Back. Either way it never wraps to Print.
    @Test
    fun leftFromTheFirstButtonLeavesTheToolbarOrStays() {
        val expected = mapOf(
            "good-material" to listOf("back", "save"),
            "good-widgets" to listOf("back", "save", "copy"),
        )
        for ((slug, allowed) in expected) {
            openForKeys(slug)
            assertTrue("$slug: Tab reaches Copy", tabTo(slug, "copy"))
            val after = walk(slug, 1) { key("DPAD_LEFT") }.single()
            Log.i("C16TREE", "$slug | Left from Copy: $after")
            assertTrue("$slug: Left from Copy went to $after", after in allowed)
        }
    }

    // The defect: no button of the toolbar takes keyboard focus. Tab goes
    // from Back to Save and round, the arrow keys never reach the toolbar,
    // and no key presses a button. Then the positive control, in the same
    // launch: a click presses Copy.
    @Test
    fun theKeyboardNeverReachesBadNoKeyboard() {
        val slug = "bad-no-keyboard"
        openForKeys(slug)
        val stops = walk(slug, 4) { key("TAB") } +
            walk(slug, 2) { key("DPAD_UP") } +
            walk(slug, 2) { key("DPAD_RIGHT") } +
            walk(slug, 2) { key("DPAD_LEFT") }
        assertTrue("$slug: stops $stops", stops.all { it in listOf("back", "save", "none") })
        assertTrue("$slug: Tab reached Save: $stops", "save" in stops)
        for ((part, _) in BUTTONS) assertFalse("$slug: $part has focus", byId(slug, part).isFocused)
        assertTrue("click copy", byId(slug, "copy").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        Thread.sleep(300)
        assertEquals(slug, "Pressed: Copy", pressedLine(slug))
    }

    /** The node named [name] of the example [slug], in any window. */
    private fun namedInAnyWindow(slug: String, name: String): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 8_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.none { it.viewIdResourceName?.startsWith("c16-$slug-") == true }) continue
                nodes.firstOrNull { it.name() == name }?.let { return it }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no node named $name in $slug")
            Thread.sleep(250)
        }
    }

    /**
     * L4. Skips unless TalkBack is running. In each example TalkBack's focus
     * is put on the toolbar's name, where it has one, and on each of its
     * buttons in turn; a marker is logged before each, and what TalkBack
     * says next is credited to it.
     */
    @Test
    fun talkBackWalk() {
        val walk = ALL.map { slug ->
            val stops = mutableListOf<Stop>()
            if (slug == "good-widgets") {
                stops += Stop("c16-$slug-toolbar") { nodeInAnyWindow("c16-$slug-toolbar") }
            } else if (slug != "bad-no-keyboard") {
                stops += Stop("c16-$slug-name") { namedInAnyWindow(slug, TOOLBAR) }
            }
            for ((part, _) in BUTTONS) stops += Stop("c16-$slug-$part") { nodeInAnyWindow("c16-$slug-$part") }
            slug to stops.toList()
        }
        talkBackWalk(
            walk,
            open = { slug -> openExampleInAnyWindow(slug) { it.viewIdResourceName == "c16-$slug-pressed" } },
            dwellMillis = { 4_000L },
        )
    }
}
