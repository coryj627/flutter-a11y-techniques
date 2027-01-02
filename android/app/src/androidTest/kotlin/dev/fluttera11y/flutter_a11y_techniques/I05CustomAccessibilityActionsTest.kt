// L3 (tree, touch and keyboard) and L4 (TalkBack) for I05 Custom
// accessibility actions on Android.
// Spec: docs/specs/I05-custom-accessibility-actions.md.
//
// What was done to a trail is read from the status line and from the trail's
// own text, and a keyboard stop is named by the node with focus and by what
// Enter does there. Keys are sent with `input`.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.util.Log
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityNodeInfo.AccessibilityAction
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val TRAILS = listOf("Lake loop", "Mill path", "Fern walk")
private const val NOTHING = "Nothing changed yet"
private const val AS_IT_WAS = "Not walked, not saved"

/** The examples whose rows are one node with a name and the two actions. */
private val NAMED = listOf("good-material", "good-cupertino", "bad-actions-only")
private val WITH_BUTTONS = listOf("good-material", "good-cupertino", "bad-unnamed-stop")
private val ALL = WITH_BUTTONS + listOf("bad-swipe-only", "bad-actions-only")
private val OFFERED = listOf("Mark as walked", "Save")
private val SCROLLS = listOf(AccessibilityAction.ACTION_SCROLL_FORWARD, AccessibilityAction.ACTION_SCROLL_BACKWARD)

// How long TalkBack is given after each step of the walk.
private const val STEP_MILLIS = 6_000L

@RunWith(AndroidJUnit4::class)
class I05CustomAccessibilityActionsTest : TechniqueTest("I05") {

    /**
     * Opens [slug] and scrolls the page to its end: on CI's 320 by 640 screen
     * the example is below the view, and fits it. Not with scrollToEnd(),
     * which scrolls the first scrollable node there is: on a page that fits
     * the screen that is a row, and a scroll does what its swipe does
     * (FL-920). The page's own node is the scrollable one with no name.
     */
    private fun open(slug: String) {
        openExample(slug, By.res("i05-$slug-status"), settleMillis = 1_000)
        for (i in 0 until 8) {
            val page = all().firstOrNull { it.isScrollable && it.label().isEmpty() } ?: break
            if (!page.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
        }
        device.waitForIdle()
        assertEquals("$slug: nothing was done by scrolling to it", NOTHING, status(slug))
    }

    private fun AccessibilityNodeInfo.label(): String =
        name().ifEmpty { text?.toString().orEmpty() }.ifEmpty { tooltipText?.toString().orEmpty() }

    /** The names of the actions that the app named, in alphabetical order. */
    private fun AccessibilityNodeInfo.ownActions(): List<String> =
        actionList.mapNotNull { it.label?.toString() }.filter { it.startsWith("Mark as") || it in listOf("Save", "Do not save") }.sorted()

    private fun AccessibilityNodeInfo.scrolls() = SCROLLS.filter { it in actionList }

    private fun AccessibilityNodeInfo.bounds() = Rect().also { getBoundsInScreen(it) }

    /** The one node that says the name of [trail] first. */
    private fun row(trail: String): AccessibilityNodeInfo {
        val found = all().filter { it.label().substringBefore("\n") == trail }
        assertEquals("nodes that say \"$trail\" first", 1, found.size)
        return found.single()
    }

    private fun one(text: String): AccessibilityNodeInfo {
        val found = all().filter { it.label() == text }
        assertEquals("nodes labelled \"$text\"", 1, found.size)
        return found.single()
    }

    private fun status(slug: String) = node("i05-$slug-status").label()

    private fun waitStatus(slug: String, expected: String, what: String = "the status line") {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && status(slug) != expected) Thread.sleep(100)
        assertEquals("$slug: $what", expected, status(slug))
    }

    private fun press(at: Rect) {
        assertTrue("tap at $at", device.click(at.centerX(), at.centerY()))
        Thread.sleep(700)
    }

    /** Performs [node]'s own action [action], as TalkBack's actions menu does. */
    private fun own(node: AccessibilityNodeInfo, action: String) {
        val id = node.actionList.firstOrNull { it.label?.toString() == action }?.id
            ?: throw AssertionError("\"${node.label()}\" has no action \"$action\": ${node.ownActions()}")
        assertTrue(action, node.performAction(id))
        Thread.sleep(700)
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun focused(): List<String> = all().filter { it.isFocused && it.label().isNotEmpty() }.map { it.label() }

    /** The label with keyboard focus, read again for up to three seconds until it is [expected]. */
    private fun focusedWithin(expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        while (System.currentTimeMillis() < end && focused() != listOf(expected)) Thread.sleep(150)
        return focused().joinToString()
    }

    /**
     * Tab until focus is on Back, three times at most: the first key after a
     * launch can be spent on leaving touch mode and move nothing (the I05
     * probe, p11).
     */
    private fun tabToBack(slug: String) {
        for (i in 1..3) {
            key("TAB")
            if (focusedWithin("Back") == "Back") return
        }
        throw AssertionError("$slug: three Tabs did not reach Back; focus is on \"${focused()}\"")
    }

    /** A finger drawn over most of the row of [trail], from right to left. */
    private fun swipe(trail: String) {
        val at = row(trail).bounds()
        device.swipe(at.left + at.width() * 6 / 10, at.centerY(), at.left + 5, at.centerY(), 20)
        Thread.sleep(1_500)
    }

    @Test
    fun eachRowIsOneNode_withTheTrailsNameAndItsNamedActions() {
        for (slug in NAMED) {
            open(slug)
            for (trail in TRAILS) {
                val node = row(trail)
                assertEquals("$slug: the row's text", "$trail\n$AS_IT_WAS", node.label())
                assertEquals("$slug $trail: named actions", OFFERED, node.ownActions())
                // FL-920: the swipe is two scroll actions that no one names.
                assertEquals("$slug $trail: scroll actions", SCROLLS, node.scrolls())
            }
            assertEquals("$slug: nodes with named actions", 3, all().count { it.ownActions().isNotEmpty() })
            assertEquals("$slug: status line", View.ACCESSIBILITY_LIVE_REGION_POLITE, node("i05-$slug-status").liveRegion)
        }
    }

    @Test
    fun theButtonsAreNodesOfTheirOwn() {
        for (slug in ALL) {
            open(slug)
            val buttons = all().filter { it.type() == "android.widget.Button" && it.label() != "Back" }.map { it.label() }
            val expected = if (slug in WITH_BUTTONS) TRAILS.flatMap { listOf("Mark $it as walked", "Save $it") } else emptyList()
            assertEquals("$slug: buttons", expected, buttons)
        }
    }

    @Test
    fun eachNamedActionDoesWhatItSays_andItsNameFollowsTheTrail() {
        for (slug in NAMED) {
            open(slug)
            for ((action, now, details) in listOf(
                Triple("Mark as walked", "walked", "Walked, not saved"),
                Triple("Save", "saved", "Walked, saved"),
                Triple("Mark as not walked", "not walked", "Not walked, saved"),
                Triple("Do not save", "not saved", AS_IT_WAS),
            )) {
                own(row("Mill path"), action)
                waitStatus(slug, "Mill path is now $now", action)
                assertEquals("$slug: after $action", "Mill path\n$details", row("Mill path").label())
                assertEquals("$slug: after $action", "Lake loop\n$AS_IT_WAS", row("Lake loop").label())
            }
        }
    }

    @Test
    fun theButtonsDoItAllByATap() {
        for (slug in WITH_BUTTONS) {
            open(slug)
            for ((name, now) in listOf(
                "Mark Mill path as walked" to "walked", "Save Mill path" to "saved",
                "Mark Mill path as not walked" to "not walked", "Do not save Mill path" to "not saved",
            )) {
                press(one(name).bounds())
                waitStatus(slug, "Mill path is now $now", name)
            }
        }
    }

    @Test
    fun theKeyboardReachesEveryButtonInOrder_andFocusStaysOnIt() {
        for (slug in WITH_BUTTONS) {
            open(slug)
            tabToBack(slug)
            for (trail in TRAILS) for (what in listOf("walked", "saved")) {
                key("TAB")
                val stop = if (what == "walked") "Mark $trail as walked" else "Save $trail"
                assertEquals("$slug: the next stop", stop, focusedWithin(stop))
                key("ENTER")
                waitStatus(slug, "$trail is now $what", "Enter on the next stop")
                // Focus is still there: the same key takes it back.
                key("ENTER")
                waitStatus(slug, "$trail is now not $what", "Enter again")
            }
        }
    }

    @Test
    fun noTapAndNoKeyDoesIt_whereThereIsNoControl() {
        for (slug in listOf("bad-swipe-only", "bad-actions-only")) {
            open(slug)
            tabToBack(slug)
            // The whole round: Back, and nothing else.
            for (i in 1..3) {
                key("TAB")
                assertEquals("$slug: Tab stop $i after Back", "Back", focusedWithin("Back"))
            }
            for (k in listOf("FORWARD_DEL", "DPAD_LEFT", "DPAD_RIGHT")) key(k)
            press(row("Mill path").bounds())
            assertEquals("$slug: nothing did anything", NOTHING, status(slug))
            swipe("Mill path")
            waitStatus(slug, if (slug == "bad-swipe-only") "Mill path was removed" else "Mill path is now walked", "a swipe")
        }
    }

    @Test
    fun aSwipeAndEachScrollActionMarkTheTrail_whichStays() {
        for (slug in NAMED) {
            open(slug)
            swipe("Mill path")
            waitStatus(slug, "Mill path is now walked", "a swipe")
            for ((scroll, now) in SCROLLS.zip(listOf("not walked", "walked"))) {
                assertTrue("$slug: $scroll", row("Mill path").performAction(scroll.id))
                waitStatus(slug, "Mill path is now $now", "$scroll (FL-920)")
                Thread.sleep(700)
            }
            row("Mill path")
        }
    }

    /** FL-920. Written to fail when Flutter names what the swipe does, or stops doing it on a scroll. */
    @Test
    fun badSwipeOnly_nothingNamesTheSwipe_andAScrollActionRemovesTheTrail() {
        for (scroll in SCROLLS) {
            open("bad-swipe-only")
            for (trail in TRAILS) {
                val node = row(trail)
                assertEquals("its text", trail, node.label())
                assertEquals("actions with a name", emptyList<String>(), node.actionList.mapNotNull { it.label?.toString() })
                assertEquals("its scroll actions", SCROLLS, node.scrolls())
                assertFalse("the system's dismiss action", AccessibilityAction.ACTION_DISMISS in node.actionList)
                assertFalse("a control", node.hasClickAction())
            }
            assertTrue("$scroll", row("Mill path").performAction(scroll.id))
            waitStatus("bad-swipe-only", "Mill path was removed", "$scroll")
            assertEquals("the trails left", listOf("Lake loop", "Fern walk"), all().map { it.label() }.filter { it in TRAILS })
        }
    }

    /** FL-811. Written to fail when the actions are on the trail's own node. */
    @Test
    fun badUnnamedStop_theActionsAreOnANodeWithNoName() {
        open("bad-unnamed-stop")
        val offering = all().filter { it.ownActions().isNotEmpty() }
        assertEquals("nodes with the actions", 3, offering.size)
        for ((node, trail) in offering.zip(TRAILS)) {
            assertEquals("its name", "", node.label())
            assertEquals("its actions", OFFERED, node.ownActions())
            val inner = row(trail)
            assertEquals("the trail's text", "$trail\n$AS_IT_WAS", inner.label())
            assertEquals("the trail's actions", emptyList<String>(), inner.ownActions())
            assertTrue("$trail is inside it", node.bounds().contains(inner.bounds()))
        }
        // Nothing else is wrong with them: they work.
        own(offering[1], "Save")
        waitStatus("bad-unnamed-stop", "Mill path is now saved")
    }

    private fun nodesUnder(root: AccessibilityNodeInfo?): List<AccessibilityNodeInfo> =
        if (root == null) emptyList() else listOf(root) + (0 until root.childCount).flatMap { nodesUnder(root.getChild(it)) }

    /** The first node that [match] accepts, in whichever window holds it: with TalkBack on, the active window can be another. */
    private fun anywhere(what: String, match: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            for (root in listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }) {
                nodesUnder(root).firstOrNull(match)?.let { return it }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window has $what")
            Thread.sleep(200)
        }
    }

    private fun rowAnywhere(trail: String) = anywhere(trail) { it.label().substringBefore("\n") == trail }

    /** The first line of the node with TalkBack's focus, or "none". */
    private fun talkBackOn(): String =
        automation.windows.flatMap { nodesUnder(it.root) }.firstOrNull { it.isAccessibilityFocused }?.label()?.substringBefore("\n") ?: "none"

    /** Waits up to five seconds for TalkBack's focus to be on [expected], and returns where it is then. */
    private fun talkBackOnWithin(expected: String): String {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && talkBackOn() != expected) Thread.sleep(200)
        return talkBackOn()
    }

    /**
     * L4. TalkBack's focus is put on the trail Mill path, and one of its own
     * actions is performed with the focus left there, as TalkBack's Actions
     * menu does; then, where there are buttons for it, on the trail's first
     * button. Every step is recorded before anything fails.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS i05-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        fun check(what: String, expected: String, actual: String) {
            if (expected != actual) failures += "$what: expected \"$expected\", was \"$actual\""
        }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "i05-$slug-status" }
            Thread.sleep(8_000)
            fun changed(status: String, focus: String) {
                check("$slug: the status line", status, nodeInAnyWindow("i05-$slug-status").label())
                check("$slug: TalkBack's focus after \"$status\"", focus, talkBackOnWithin(focus))
            }
            step("$slug-row") { talkBackFocus("Mill path") { rowAnywhere("Mill path") } }
            if (slug in NAMED) {
                step("$slug-save") {
                    val row = rowAnywhere("Mill path")
                    assertTrue("$slug: Save", row.performAction(row.actionList.first { it.label?.toString() == "Save" }.id))
                }
                changed("Mill path is now saved", "Mill path")
            }
            if (slug == "good-material") {
                step("$slug-scroll") {
                    assertTrue("$slug: scroll", rowAnywhere("Mill path").performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
                }
                changed("Mill path is now walked", "Mill path")
            }
            if (slug in listOf("good-material", "good-cupertino")) {
                val name = if (slug == "good-material") "Mark Mill path as not walked" else "Mark Mill path as walked"
                step("$slug-button") { talkBackFocus(name) { anywhere(name) { it.label() == name } } }
            }
            Log.i(talkBackTag, "END $slug")
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
