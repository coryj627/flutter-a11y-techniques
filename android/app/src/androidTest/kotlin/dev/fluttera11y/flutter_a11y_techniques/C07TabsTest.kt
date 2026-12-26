// L3 (tree and keyboard) and L4 (TalkBack) for C07 Tabs on Android.
// Spec: docs/specs/C07-tabs.md.
//
// A tab of a TabBar and of a CupertinoTabBar is found by its name, which
// starts with the section's; so is a panel. An identifier inside either is a
// node of its own (FL-007). The text buttons of bad-no-selected-state have
// identifiers.
//
// Every keyboard stop is named: after each key the test names the one node
// that reports isFocused, which follows Flutter's keyboard focus
// (docs/evidence/probes/i01/README.md). Keys are sent with `input
// keyevent`. The line "Showing: ..." says which panel a key or a click
// opened.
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
/** The class of a node Flutter gives no role: it gives Android most roles by class name. */
private const val PLAIN = "android.view.View"
/** The class of a bar whose tabs do not fit: that it scrolls, not that it is a tab bar. */
private const val SCROLLS = "android.widget.HorizontalScrollView"

private const val CUPERTINO = "bad-cupertino-tab-bar"
private const val NO_STATE = "bad-no-selected-state"
private const val MERGED = "bad-panel-merged"
private const val ICONS = "good-scrollable-icons"

private val TAB_BARS = listOf("good-material", ICONS, MERGED)
private val ALL = TAB_BARS + NO_STATE + CUPERTINO

/** A section: its id, its tab's name, its panel's heading, two texts and button. */
private class Section(val id: String, val tab: String, val heading: String, val first: String, val second: String, val action: String) {
    val name get() = tab.substringBefore(',')
}

private val OVERVIEW = Section("overview", "Overview", "About Fern", "A shared garden diary.", "Next meeting: 14 May.", "Follow Fern")
private val ACTIVITY = Section("activity", "Activity", "This week", "Two beds were planted.", "One tap was mended.", "Add a note")
private val FILES = Section("files", "Files", "Shared files", "Garden plan, 2 pages.", "Seed list, 1 page.", "Upload a file")
private val MESSAGES = Section("messages", "Messages, 3 new", "New messages", "Three are not read yet.", "The newest is from Robin.", "Write a message")
private val PEOPLE = Section("people", "People", "Members", "Six people garden here.", "Robin keeps the keys.", "Invite someone")

private fun sections(slug: String) =
    if (slug == ICONS) listOf(OVERVIEW, MESSAGES, ACTIVITY, FILES, PEOPLE) else listOf(OVERVIEW, ACTIVITY, FILES)

@RunWith(AndroidJUnit4::class)
class C07TabsTest : TechniqueTest("C07") {

    private fun open(slug: String) = openExample(slug, By.res("c07-$slug-count"))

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
     * Every node, depth first, of the window that holds this example. Fails,
     * after five seconds of trying, when none does, so an empty read never
     * passes for "no node has focus".
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("c07-$slug-") == true }) return nodes
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun AccessibilityNodeInfo.says() = name().ifEmpty { text?.toString().orEmpty() }

    /** Whether [n] is the tab of [s]: its name, then "Tab 1 of 3". */
    private fun isTab(slug: String, n: AccessibilityNodeInfo, s: Section) = when (slug) {
        NO_STATE -> n.viewIdResourceName == "c07-$slug-${s.id}"
        // Here "Tab 1 of 3" is the hint, which Flutter puts after the name.
        CUPERTINO -> n.name().startsWith("${s.tab}, Tab ")
        else -> n.name().startsWith("${s.tab}\nTab ")
    }

    /** The node of [slug] that [match] accepts, scrolling the screen to it if it is not in the tree. */
    private fun find(slug: String, what: String, match: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo {
        screen(slug).firstOrNull(match)?.let { return it }
        for (action in listOf(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD, AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) {
            for (i in 0 until 6) {
                val view = screen(slug).firstOrNull { it.isScrollable } ?: break
                if (!view.performAction(action)) break
                Thread.sleep(500)
                screen(slug).firstOrNull(match)?.let { return it }
            }
        }
        throw AssertionError("$slug: no $what; on screen: ${screen(slug).map { it.says() }.filter { it.isNotEmpty() }}")
    }

    private fun tab(slug: String, s: Section) = find(slug, "tab ${s.id}") { isTab(slug, it, s) }

    private fun showing(slug: String): String = node("c07-$slug-showing").says()

    private fun waitForShowing(slug: String, s: Section) {
        val end = System.currentTimeMillis() + 3_000
        while (showing(slug) != "Showing: ${s.name}" && System.currentTimeMillis() < end) Thread.sleep(200)
        assertEquals(slug, "Showing: ${s.name}", showing(slug))
    }

    /** Opens the panel of [s] with the tab's own click action. */
    private fun choose(slug: String, s: Section) {
        assertTrue("$slug: click ${s.id}", tab(slug, s).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForShowing(slug, s)
        // The bar and the page slide for 300 ms.
        Thread.sleep(600)
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    /** The control with keyboard focus: "back", a section's id, "action" (the panel's button) or "none". */
    private fun stop(slug: String): String {
        val focused = screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        sections(slug).firstOrNull { isTab(slug, node, it) }?.let { return it.id }
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("c07-$slug-")) id.removePrefix("c07-$slug-") else "other: $id ${node.name()}"
    }

    /** Waits up to three seconds for keyboard focus to be on [expected], and returns where it is. */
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

    private fun tabTo(slug: String, part: String, max: Int = 4): Boolean {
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
        "${n.type()} id=${n.viewIdResourceName} name=${n.name().replace("\n", "\\n")} text=${n.text} role=${n.roleDescription()} " +
            "selected=${n.isSelected} heading=${n.isHeading} clickable=${n.hasClickAction()} focusable=${n.isFocusable} " +
            "list=${n.collectionInfo != null} item=${n.collectionItemInfo != null} children=${n.childCount}"

    /** What a native tab gives as its role, "Tab": the key AndroidX's setRoleDescription writes. */
    private fun AccessibilityNodeInfo.roleDescription(): String? =
        extras.getCharSequence("AccessibilityNodeInfo.roleDescription")?.toString()

    // A tab of a TabBar or a CupertinoTabBar has its name, "Tab 1 of 3" and
    // its selected state, and no role: no role description, and the class of
    // a node with none (FL-850, FL-854). No ancestor is a list, and what
    // holds a TabBar's tab, the bar, its scroll view and the group "Project
    // Fern", has no role either (FL-850): SemanticsRole.list is a class, with
    // no collection. Written to fail when Flutter gives a role or a list.
    @Test
    fun eachTabHasItsNameAndStateButNoRole() {
        for (slug in TAB_BARS + CUPERTINO) {
            open(slug)
            for (n in screen(slug)) if (n.says().isNotEmpty()) Log.i("C07TREE", "$slug | ${describe(n)}")
            for (on in sections(slug).take(2)) {
                choose(slug, on)
                for ((i, s) in sections(slug).withIndex()) {
                    // A tab scrolled out of the bar's view may not be in the tree.
                    val n = screen(slug).firstOrNull { isTab(slug, it, s) }
                    if (n == null && slug == ICONS && i > 1) continue
                    assertTrue("$slug: no tab ${s.id}", n != null)
                    val place = "Tab ${i + 1} of ${sections(slug).size}"
                    assertEquals("$slug ${s.id}", if (slug == CUPERTINO) "${s.tab}, $place" else "${s.tab}\n$place", n!!.name())
                    assertEquals("$slug ${s.id} selected", s == on, n.isSelected)
                    assertNull("$slug ${s.id} role description", n.roleDescription())
                    assertEquals("$slug ${s.id} class", PLAIN, n.type())
                    assertTrue("$slug ${s.id} clickable", n.hasClickAction())
                    var up = n.parent
                    var bar = 0
                    var inGroup = slug != CUPERTINO
                    while (up != null) {
                        assertNull("$slug ${s.id}: an ancestor is a list: ${describe(up)}", up.collectionInfo)
                        assertNull("$slug ${s.id}: an ancestor has a role: ${describe(up)}", up.roleDescription())
                        if (inGroup) {
                            bar++
                            assertTrue("$slug ${s.id}: the bar has a class of its own: ${describe(up)}", up.type() in listOf(PLAIN, SCROLLS))
                        }
                        if (up.says() == "Project Fern") inGroup = false
                        up = up.parent
                    }
                    if (slug != CUPERTINO) {
                        assertFalse("$slug ${s.id}: not in the group", inGroup)
                        assertTrue("$slug ${s.id}: no bar between it and the group", bar > 1)
                    }
                }
            }
        }
    }

    // The defect of bad-no-selected-state: three buttons, none selected,
    // whichever panel is open. Written to fail when one gets a state.
    @Test
    fun badNoSelectedStateSaysNothingAboutTheOpenPanel() {
        open(NO_STATE)
        for (on in sections(NO_STATE)) {
            choose(NO_STATE, on)
            for (s in sections(NO_STATE)) {
                val n = tab(NO_STATE, s)
                assertEquals(s.id, BUTTON, n.type())
                assertEquals(s.id, s.tab, n.name())
                assertFalse("${s.id} selected", n.isSelected)
                assertFalse("${s.id} checkable", n.isCheckable)
            }
        }
    }

    // The visible label names the group that holds the tabs.
    @Test
    fun theGroupIsNamedByTheVisibleLabel() {
        for (slug in TAB_BARS + NO_STATE) {
            open(slug)
            val group = find(slug, "group") { it.says() == "Project Fern" }
            val inside = nodesOf(group).drop(1)
            for (s in sections(slug).take(2)) {
                assertTrue("$slug: ${s.id} is inside the group", inside.any { isTab(slug, it, s) })
            }
        }
    }

    /** Neither a role description nor a class that says what the panel is (FL-850). */
    private fun assertNoRole(what: String, n: AccessibilityNodeInfo) {
        assertNull("$what: a role: ${describe(n)}", n.roleDescription())
        assertEquals("$what: the class: ${describe(n)}", PLAIN, n.type())
    }

    // A panel is named by its tab, and its heading, texts and button are
    // nodes of their own, the heading a heading. The panel has no role
    // (FL-850). Written to fail when Flutter gives it one.
    @Test
    fun aPanelIsNamedAndKeepsItsStructure() {
        for (slug in ALL - MERGED) {
            open(slug)
            for (s in sections(slug).take(2)) {
                choose(slug, s)
                val panel = find(slug, "panel ${s.id}") { it.says() == s.name && it.childCount > 0 && !it.hasClickAction() }
                assertNoRole("$slug ${s.id} panel", panel)
                val inside = nodesOf(panel).drop(1).filter { it.says().isNotEmpty() }
                val expected = listOf(s.heading, s.first, s.second, s.action)
                assertEquals("$slug ${s.id}", expected, inside.map { it.says() }.filter { it in expected })
                assertEquals("$slug ${s.id} headings", listOf(s.heading), inside.filter { it.isHeading }.map { it.says() })
            }
        }
    }

    // The defect of bad-panel-merged: one node holds the heading and both
    // texts, and is a heading. Written to fail when they are apart.
    @Test
    fun badPanelMergedIsOneHeading() {
        open(MERGED)
        for (s in sections(MERGED)) {
            choose(MERGED, s)
            val all = "${s.heading}\n${s.first}\n${s.second}"
            val merged = find(MERGED, "merged panel") { it.says() == all }
            assertTrue(s.id, merged.isHeading)
            assertNoRole("${s.id} panel", merged)
            for (alone in listOf(s.heading, s.first, s.second)) {
                assertTrue("${s.id}: $alone on its own", screen(MERGED).none { it.says() == alone })
            }
            // The positive control: the panel's button is a node of its own.
            assertEquals(s.id, BUTTON, node("c07-$MERGED-action").type())
        }
    }

    @Test
    fun aClickOpensThePanelAndItsButtonWorks() {
        for (slug in ALL) {
            open(slug)
            choose(slug, sections(slug)[1])
            choose(slug, sections(slug)[0])
            assertTrue("$slug: click the button",
                node("c07-$slug-action").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            waitForCount(slug, 1)
        }
    }

    // Each tab is a Tab stop; the arrow keys move focus and open nothing;
    // Right on the last tab and Left on the first stay there, since on a
    // phone no control lies further that way (the widget tests drive a
    // window where one does); Home and End do nothing (FL-852). After the
    // extra arrow at an end the opposite one is pressed, and moves: the keys
    // do arrive there. Then Space and Enter open the tab with focus, and Tab
    // goes on into the panel.
    @Test
    fun tabStopsAndArrowKeys() {
        for (slug in TAB_BARS + NO_STATE) {
            openForKeys(slug)
            val ids = sections(slug).map { it.id }
            assertTrue("$slug: Tab reaches ${ids[0]}", tabTo(slug, ids[0]))
            assertEquals("$slug Tab", ids.drop(1), moves(slug, "TAB", ids.drop(1)))
            // MOVE_HOME and MOVE_END are the Home and End keys; HOME is Android's own.
            key("MOVE_HOME")
            assertEquals("$slug Home", ids.last(), stop(slug))
            assertEquals("$slug: Right on the last tab", listOf(ids.last()), moves(slug, "DPAD_RIGHT", listOf(ids.last())))
            val back = ids.reversed().drop(1) + ids.first()
            assertEquals("$slug: Left from the last tab, and on the first", back, moves(slug, "DPAD_LEFT", back))
            assertEquals("$slug: Right after Left on the first tab", listOf(ids[1]), moves(slug, "DPAD_RIGHT", listOf(ids[1])))
            assertEquals("$slug Left", listOf(ids[0]), moves(slug, "DPAD_LEFT", listOf(ids[0])))
            key("MOVE_END")
            assertEquals("$slug End", ids.first(), stop(slug))
            assertEquals("$slug: the arrow keys opened a panel", "Showing: Overview", showing(slug))
            assertEquals("$slug Right", listOf(ids[1]), moves(slug, "DPAD_RIGHT", listOf(ids[1])))
            key("SPACE")
            waitForShowing(slug, sections(slug)[1])
            assertEquals("$slug: focus after Space", ids[1], stopAfterMove(slug, ids[1]))
            assertEquals("$slug Right", listOf(ids[2]), moves(slug, "DPAD_RIGHT", listOf(ids[2])))
            key("ENTER")
            waitForShowing(slug, sections(slug)[2])
            assertEquals("$slug: focus after Enter", ids[2], stopAfterMove(slug, ids[2]))
            val rest = ids.drop(3) + "action"
            assertEquals("$slug: Tab into the panel", rest, moves(slug, "TAB", rest))
        }
    }

    // The defect of bad-cupertino-tab-bar (FL-854): Tab goes from Back to
    // the panel's button and round again, never to a tab. The button, a
    // stop, is the positive control. Written to fail when a tab takes focus.
    @Test
    fun badCupertinoTabBarIsNeverReachedByTab() {
        openForKeys(CUPERTINO)
        assertTrue("Tab reaches the panel's button", tabTo(CUPERTINO, "action"))
        val round = listOf("back", "action", "back", "action", "back")
        assertEquals("Tab stops", round, moves(CUPERTINO, "TAB", round))
        assertEquals("Showing: Overview", showing(CUPERTINO))
    }

    /** The node of [slug], in any window, that [match] accepts. */
    private fun inAnyWindow(slug: String, what: String, match: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 8_000
        while (true) {
            screen(slug).firstOrNull(match)?.let { return it }
            if (System.currentTimeMillis() > end) throw AssertionError("no $what in $slug")
            Thread.sleep(250)
        }
    }

    /**
     * L4. Skips unless TalkBack is running. In each example TalkBack's focus
     * is put on the group, on each of the first three tabs, and on what the
     * panel holds; a marker is logged before each, and what TalkBack says
     * next is credited to it. Then the second tab, which is not open, is
     * given focus again ("<slug>-refocus"), and with TalkBack's focus left
     * there it is clicked ("<slug>-change"). Then the screen's line must name
     * the second tab's section, and TalkBack reads it ("<slug>-showing"):
     * where the change says nothing, a click that did nothing would sound the
     * same, and this shows that the tab opened and that speech was still
     * captured. Last, the first tab, no longer open ("<slug>-after").
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c07-$slug-showing" }
            Thread.sleep(8_000)
            fun read(part: String, dwell: Long = 4_000, match: (AccessibilityNodeInfo) -> Boolean) {
                Log.i(talkBackTag, "FOCUS c07-$slug-$part")
                talkBackFocus("c07-$slug-$part") { inAnyWindow(slug, part, match) }
                Thread.sleep(dwell)
            }
            if (slug != CUPERTINO) read("group") { it.says() == "Project Fern" }
            for (s in sections(slug).take(3)) read(s.id) { isTab(slug, it, s) }
            if (slug == MERGED) {
                // Three texts in one take TalkBack more than four seconds, and
                // its role comes after them.
                read("panel", dwell = 9_000) { it.says().startsWith("${OVERVIEW.heading}\n") }
            } else {
                read("panel") { it.says() == OVERVIEW.name && it.childCount > 0 && !it.hasClickAction() }
                read("heading") { it.says() == OVERVIEW.heading }
                read("first") { it.says() == OVERVIEW.first }
            }
            val second = sections(slug)[1]
            read("refocus") { isTab(slug, it, second) }
            Log.i(talkBackTag, "FOCUS c07-$slug-change")
            assertTrue("$slug: click ${second.id}",
                inAnyWindow(slug, second.id) { isTab(slug, it, second) }.performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(4_000)
            // Where the same click leaves TalkBack's focus: on the tab, but in
            // bad-cupertino-tab-bar, whose tab's node is replaced, not (FL-854).
            // Written to fail when that focus is kept, or a TabBar's is lost.
            val focused = screen(slug).filter { it.isAccessibilityFocused }
            Log.i("C07TREE", "$slug | TalkBack focus after the click: ${focused.map { it.says() }}")
            assertEquals("$slug: TalkBack's focus stays on the tab, but is on ${focused.map { it.says() }}",
                slug != CUPERTINO, focused.any { isTab(slug, it, second) })
            // The change's speech is over: the line now, whatever was said.
            val line = inAnyWindow(slug, "line naming ${second.name}") {
                it.viewIdResourceName == "c07-$slug-showing" && it.says() == "Showing: ${second.name}"
            }.says()
            Log.i("C07TREE", "$slug | after the click: $line")
            read("showing") { it.viewIdResourceName == "c07-$slug-showing" }
            read("after") { isTab(slug, it, sections(slug)[0]) }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
