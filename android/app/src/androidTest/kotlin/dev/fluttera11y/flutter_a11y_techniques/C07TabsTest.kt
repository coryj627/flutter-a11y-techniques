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
// (docs/evidence/probes/i01/README.md), and no key is sent before the one
// before it has been seen to move focus, or watched to move nothing
// (TabKeys). Keys are sent with `input keyevent`. The line "Showing: ..."
// says which panel a key or a click opened.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.os.Build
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

/** How long a key that must move focus is given to do it. */
private const val MOVE_MS = 3_000L

/** How long a panel is given to open and stand still, its key included. */
private const val PANEL_MS = 10_000L

/** How long the screen must be the same to stand still: more than a slow emulator's time between two frames. */
private const val STILL_MS = 1_500L

/**
 * Sends keys and says where keyboard focus goes. [read] names every control
 * that reports focus now, and [send] sends a key.
 *
 * On a slow emulator a move can be drawn after any fixed pause. One read
 * after a pause then finds focus where it was, and a Tab pressed again for
 * that goes past the stop that is looked for. So after a key that must move
 * focus the reads go on until focus is on another stop, and one that must
 * move nothing is read all through the time that the slowest move took.
 * Between two keys focus must stay too: before each key a read must still
 * find it where the last key left it. Every failure names each stop that
 * was read.
 */
private class TabKeys(private val what: String, private val read: () -> List<String>, private val send: (String) -> Unit) {
    /** The stop with focus, "none" before the first key. */
    private var at = shown(read())
    private val trail = mutableListOf(at)

    /** The longest a key took to move focus, in ms. */
    private var longest = 1_500L

    private fun shown(on: List<String>) = on.joinToString(" and ").ifEmpty { "none" }

    private fun fail(why: String): Nothing =
        throw AssertionError("$what: $why; stops read: ${trail.joinToString(", ")}")

    /** Sends [key], if focus is still where the last key left it. */
    private fun press(key: String) {
        val on = shown(read())
        if (on != at) {
            trail += "before $key $on"
            fail("before $key focus is on $on, and not still on $at")
        }
        send(key)
    }

    /**
     * Sends [key] and waits until focus has left the stop it was on for one
     * other stop, which is [at] then. A read takes the nodes one by one, so
     * one made during the move can find focus on both stops, or on neither:
     * it is taken again. Any other pair fails at once ([to] is the stop to
     * come, if it is known). With [first], a key that moves nothing before
     * any control has focus is no failure.
     */
    private fun move(key: String, to: String? = null, first: Boolean = false) {
        val from = at
        val start = System.currentTimeMillis()
        press(key)
        val end = System.currentTimeMillis() + MOVE_MS
        while (true) {
            val late = System.currentTimeMillis() >= end
            val on = read()
            if (on.size == 1 && on.single() != from) {
                at = on.single()
                trail += "$key $at"
                longest = maxOf(longest, System.currentTimeMillis() - start)
                return
            }
            val moving = on.size < 2 || on.size == 2 && from in on && (to == null || to in on)
            if (late || !moving) {
                trail += "$key ${shown(on)}"
                if (first && from == "none" && on.isEmpty()) return
                fail(when {
                    shown(on) == from -> "$key moved nothing in $MOVE_MS ms, focus is still on $from"
                    late -> "$MOVE_MS ms after $key on $from focus is on ${shown(on)}"
                    else -> "after $key on $from focus is on ${shown(on)}"
                })
            }
            Thread.sleep(50)
        }
    }

    /**
     * Presses Tab until focus is on [part], [most] times at most. A Tab that
     * moves nothing fails, but for one before any control has focus, which
     * counts as a press: the window can take the first Tab (I15's probe).
     */
    fun tabTo(part: String, most: Int = 4) {
        var presses = 0
        while (at != part) {
            if (presses++ == most) fail("$most presses of Tab do not reach $part")
            move("TAB", first = true)
        }
    }

    /** Presses [key] once for each stop of [to], which it must go to in order. */
    fun walk(key: String, to: List<String>) {
        for (next in to) {
            val from = at
            move(key, next)
            if (at != next) fail("$key goes from $from to $at, not to $next")
        }
    }

    /**
     * Presses [key], which must leave focus where it is, and reads all
     * through as long as the slowest move took, and until what the key
     * started is [over]: one read that differs fails, even if the next is as
     * before again.
     */
    fun stays(key: String, over: () -> Boolean = { true }) {
        press(key)
        val start = System.currentTimeMillis()
        do {
            val since = System.currentTimeMillis() - start
            val on = shown(read())
            if (on != at) {
                trail += "$key $on"
                fail("$since ms after $key focus is on $on, and not still on $at")
            }
            val done = over()
            Thread.sleep(50)
        } while (since < longest || !done)
        trail += "$key $at"
    }

    override fun toString() = "slowest move $longest ms or less; ${trail.joinToString(", ")}"
}

/**
 * Made-up readings for [TabKeys]: [does] gives for each key in turn what is
 * read after it, each reading with the ms from the key on which it starts.
 */
private class MadeUpKeys(private vararg val does: List<Pair<Long, List<String>>>) {
    private val readings = mutableListOf(0L to emptyList<String>())
    var sent = 0

    fun send(@Suppress("UNUSED_PARAMETER") key: String) {
        val now = System.currentTimeMillis()
        does.getOrNull(sent++)?.forEach { (ms, on) -> readings += now + ms to on }
    }

    fun read(): List<String> {
        val now = System.currentTimeMillis()
        return readings.filter { it.first <= now }.maxBy { it.first }.second
    }
}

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

    /** Every node of [slug] now, not as UiAutomation has kept it: an event that says it changed can be late. */
    private fun fresh(slug: String): List<AccessibilityNodeInfo> {
        if (Build.VERSION.SDK_INT >= 34) automation.clearCache()
        return screen(slug)
    }

    /** The line "Showing: ..." of [nodes], where it is: nothing is scrolled to it, which could take focus out of view. */
    private fun lineIn(slug: String, nodes: List<AccessibilityNodeInfo>) =
        nodes.firstOrNull { it.viewIdResourceName == "c07-$slug-showing" }?.says() ?: "(the line is not in view)"

    /**
     * Says, each time it is asked, whether the panel of [s] is open and the
     * panels stand still; fails when they do not in [PANEL_MS]. They slide
     * for 300 ms, longer on a slow emulator, and a Tab meanwhile goes to the
     * button of the panel that is leaving.
     */
    private fun panelAtRest(slug: String, s: Section): () -> Boolean {
        val end = System.currentTimeMillis() + PANEL_MS
        var last = emptyList<Pair<String, Rect>>()
        var since = 0L
        return {
            val nodes = fresh(slug)
            val places = nodes.map { n -> n.says() to Rect().also { n.getBoundsInScreen(it) } }
            val now = System.currentTimeMillis()
            if (places != last) {
                last = places
                since = now
            }
            val line = lineIn(slug, nodes)
            val atRest = line == "Showing: ${s.name}" && now - since >= STILL_MS
            assertTrue("$slug: the panel of ${s.id} is not open and at rest in $PANEL_MS ms; $line", atRest || now < end)
            atRest
        }
    }

    /** Opens the panel of [s] with the tab's own click action. */
    private fun choose(slug: String, s: Section) {
        assertTrue("$slug: click ${s.id}", tab(slug, s).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForShowing(slug, s)
        // The bar and the page slide for 300 ms.
        Thread.sleep(600)
    }

    /**
     * The controls with keyboard focus, one unless the read was made during
     * a move: "back", a section's id or "action" (the panel's button).
     */
    private fun focused(slug: String): List<String> =
        fresh(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }.map { node ->
            val id = node.viewIdResourceName.orEmpty()
            when {
                node.name() == "Back" -> "back"
                else -> sections(slug).firstOrNull { isTab(slug, node, it) }?.id
                    ?: if (id.startsWith("c07-$slug-")) id.removePrefix("c07-$slug-") else "other: $id ${node.name()}"
            }
        }

    /** Opens [slug] and waits for the app's window to be the active one: a key sent to another acts there. */
    private fun openForKeys(slug: String): TabKeys {
        open(slug)
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
        return TabKeys(slug, { focused(slug) }, { device.executeShellCommand("input keyevent KEYCODE_$it") })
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
    //
    // One test for each example, since a test is stopped after 180 seconds.
    // The slowest that the limits let pass is good-scrollable-icons, with
    // five tabs: 4 Tabs at most to the first tab and 15 moves after it, 3
    // seconds each, 57; 4 keys that move nothing, watched for 3 seconds, 12;
    // 2 panels, 10 seconds each, 20; 89 in all. Opening the example has 56
    // at most: 20 to open, and 11 more where its last look, of 1 second, also
    // waits for the app to be idle; 10 for the window's focus, 10 to be idle, 5 to be
    // the active window. That is 145, and leaves 35 seconds for what has no
    // limit here: the reads, and 25 `input` commands, the slowest of them 4
    // times more (a key that moves nothing is watched as long as the slowest
    // move took, its command included), so 1.2 seconds for each at most. A
    // slower run is stopped and fails; it never passes for that.
    private fun tabStopsAndArrowKeys(slug: String) {
        val keys = openForKeys(slug)
        val ids = sections(slug).map { it.id }
        keys.tabTo(ids[0])
        keys.walk("TAB", ids.drop(1))
        // MOVE_HOME and MOVE_END are the Home and End keys; HOME is Android's own.
        keys.stays("MOVE_HOME")
        // Right on the last tab, and Left on the first.
        keys.stays("DPAD_RIGHT")
        keys.walk("DPAD_LEFT", ids.reversed().drop(1))
        keys.stays("DPAD_LEFT")
        keys.walk("DPAD_RIGHT", listOf(ids[1]))
        keys.walk("DPAD_LEFT", listOf(ids[0]))
        keys.stays("MOVE_END")
        assertEquals("$slug: the arrow keys opened a panel", "Showing: Overview", lineIn(slug, fresh(slug)))
        keys.walk("DPAD_RIGHT", listOf(ids[1]))
        keys.stays("SPACE", panelAtRest(slug, sections(slug)[1]))
        keys.walk("DPAD_RIGHT", listOf(ids[2]))
        keys.stays("ENTER", panelAtRest(slug, sections(slug)[2]))
        // Into the panel.
        keys.walk("TAB", ids.drop(3) + "action")
        Log.i("C07KEYS", "$slug | $keys")
    }

    @Test
    fun tabStopsAndArrowKeysInGoodMaterial() = tabStopsAndArrowKeys("good-material")

    @Test
    fun tabStopsAndArrowKeysInGoodScrollableIcons() = tabStopsAndArrowKeys(ICONS)

    @Test
    fun tabStopsAndArrowKeysInBadPanelMerged() = tabStopsAndArrowKeys(MERGED)

    @Test
    fun tabStopsAndArrowKeysInBadNoSelectedState() = tabStopsAndArrowKeys(NO_STATE)

    // The defect of bad-cupertino-tab-bar (FL-854): Tab goes from Back to
    // the panel's button and round again, never to a tab. The button, a
    // stop, is the positive control. Written to fail when a tab takes focus.
    @Test
    fun badCupertinoTabBarIsNeverReachedByTab() {
        val keys = openForKeys(CUPERTINO)
        keys.tabTo("action")
        keys.walk("TAB", listOf("back", "action", "back", "action", "back"))
        assertEquals("Showing: Overview", lineIn(CUPERTINO, fresh(CUPERTINO)))
        Log.i("C07KEYS", "$CUPERTINO | $keys")
    }

    // TabKeys on made-up readings: a move that is read late is waited for
    // and never makes a second press, and what goes wrong fails in plain
    // words, with every stop that was read.
    @Test
    fun aKeyIsNotSentBeforeTheMoveBeforeItIsOver() {
        fun on(vararg stops: String) = stops.toList()
        fun after(ms: Long, vararg stops: String) = listOf(ms to stops.toList())
        /** What [check] fails with on the readings of [app], or "no failure". */
        fun said(app: MadeUpKeys, check: TabKeys.() -> Unit) =
            try { TabKeys("made up", app::read, app::send).check(); "no failure" } catch (e: AssertionError) { e.message.orEmpty() }
        val four = arrayOf(after(100, "back"), after(100, "overview"), after(100, "activity"), after(100, "files"))

        // The second Tab's move is read late, with one of these before it.
        for (between in listOf(on("back"), on(), on("back", "overview"))) {
            val late = MadeUpKeys(four[0], listOf(1_200L to between, 2_000L to on("overview")), four[2], four[3])
            assertEquals("late, $between between", "no failure", said(late) { tabTo("overview"); walk("TAB", on("activity")) })
            assertEquals("late, $between between: presses", 3, late.sent)
        }
        // The window takes the first Tab.
        val taken = MadeUpKeys(emptyList(), four[0], four[1])
        assertEquals("the first Tab taken", "no failure", said(taken) { tabTo("overview") })
        assertEquals("the first Tab taken: presses", 3, taken.sent)
        for ((says, app, check) in listOf<Triple<String, MadeUpKeys, TabKeys.() -> Unit>>(
            Triple("TAB moved nothing in 3000 ms, focus is still on back; stops read: none, TAB back, TAB back",
                MadeUpKeys(four[0])) { tabTo("overview") },
            Triple("4 presses of Tab do not reach people; stops read: none, TAB back, TAB overview, TAB activity, TAB files",
                MadeUpKeys(*four)) { tabTo("people") },
            Triple("3000 ms after TAB on back focus is on none; stops read: none, TAB back, TAB none",
                MadeUpKeys(four[0], after(100))) { tabTo("overview") },
            Triple("3000 ms after TAB on back focus is on back and overview; stops read: none, TAB back, TAB back and overview",
                MadeUpKeys(four[0], after(100, "back", "overview"))) { tabTo("overview") },
            Triple("after TAB on back focus is on activity and overview; stops read: none, TAB back, TAB activity and overview",
                MadeUpKeys(four[0], after(100, "activity", "overview"))) { tabTo("overview") },
            Triple("after TAB on back focus is on back and activity; stops read: none, TAB back, TAB back and activity",
                MadeUpKeys(four[0], after(100, "back", "activity"))) { walk("TAB", on("back", "overview")) },
            Triple("TAB goes from back to activity, not to overview; stops read: none, TAB back, TAB activity",
                MadeUpKeys(four[0], four[2])) { walk("TAB", on("back", "overview")) },
        )) assertEquals("made up: $says", said(app, check))

        val stay: TabKeys.() -> Unit = { walk("TAB", on("back")); stays("END") }
        assertEquals("stays", "no failure", said(MadeUpKeys(four[0]), stay))
        for (away in listOf(on("overview"), on(), on("back", "overview"))) {
            val back = said(MadeUpKeys(four[0], listOf(600L to away, 900L to on("back"))), stay)
            assertTrue("away and back: $back", Regex("made up: \\d+ ms after END focus is on .*, and not still on back; .*").matches(back))
            assertTrue("away late", said(MadeUpKeys(four[0], listOf(1_300L to away)), stay) != "no failure")
        }
        // After a slow move, a key that must move nothing is watched as long.
        assertTrue("away later still", said(MadeUpKeys(after(2_500, "back"), after(2_000, "overview")), stay) != "no failure")

        // While what a key started goes on, a panel here for 2.5 seconds, focus
        // is read all through: also where it goes away late and comes back.
        fun opens(vararg enter: Pair<Long, List<String>>) = said(MadeUpKeys(four[0], enter.toList(), four[1])) {
            walk("TAB", on("back"))
            var asked = 0L
            stays("ENTER") {
                if (asked == 0L) asked = System.currentTimeMillis()
                System.currentTimeMillis() - asked >= 2_500
            }
            walk("TAB", on("overview"))
        }
        assertEquals("opens", "no failure", opens())
        for (away in listOf(opens(2_000L to on("overview")), opens(2_000L to on("overview"), 2_300L to on("back")))) {
            assertTrue("away while it opens: $away", Regex("made up: \\d+ ms after ENTER focus is on overview, and not still on back; .*").matches(away))
        }

        // Between two keys: Enter moves focus once nobody watches, and the
        // Tab after it does nothing.
        fun between(enter: List<Pair<Long, List<String>>>, tab: List<Pair<Long, List<String>>>, check: TabKeys.() -> Unit) =
            said(MadeUpKeys(four[0], enter, tab)) { walk("TAB", on("back")); stays("ENTER"); Thread.sleep(1_000); check() }
        val next: TabKeys.() -> Unit = { walk("TAB", on("overview")) }
        assertEquals("between", "no failure", between(emptyList(), four[1], next))
        assertEquals("away between, Tab does nothing",
            "made up: before TAB focus is on overview, and not still on back; stops read: none, TAB back, ENTER back, before TAB overview",
            between(after(2_000, "overview"), emptyList(), next))
        assertTrue("away between, before a key that stays", between(after(2_000, "overview"), emptyList()) { stays("END") } != "no failure")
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
