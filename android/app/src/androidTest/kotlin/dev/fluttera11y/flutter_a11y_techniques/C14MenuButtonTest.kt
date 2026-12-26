// L3 (tree, keyboard, Back) and L4 (TalkBack) for C14 Menu and menu button
// on Android. Spec: docs/specs/C14-menu-button.md.
//
// As C11's: every keyboard stop is named, by the one node that reports
// isFocused; keys are sent with `input keyevent`; Back is the Back key and
// the global Back action, the call TalkBack's Back gesture makes. Every read
// of the screen goes through screen(), which fails unless the read holds
// this example or the technique's own screen, so a read that found nothing
// never passes for "the menu is still shown" or "the screen left". Every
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
private const val MENU = "android.widget.Spinner"
private const val MENU_ITEM = "android.view.MenuItem"

private val ALL = listOf("good-anchor", "good-popup", "good-cupertino", "bad-no-autofocus", "bad-popup-child")

// The examples whose menu is a PopupMenuButton's route.
private val POPUPS = listOf("good-popup", "bad-popup-child")

// The examples whose menu is an anchor's overlay.
private val ANCHORS = ALL - POPUPS

// The examples whose first item takes keyboard focus when the menu opens.
private val AUTOFOCUS = listOf("good-anchor", "good-cupertino")

private val ITEMS = listOf("name", "date", "size")

// The technique's own screen, by its title in the app bar.
private const val TECHNIQUE_SCREEN = "Menu and menu button"

// How long the walk listens after a step, and the last interval of it, in
// which TalkBack's focus must stay put.
private const val STEP_MILLIS = 6_000L
private const val STEADY_MILLIS = 2_000L

@RunWith(AndroidJUnit4::class)
class C14MenuButtonTest : TechniqueTest("C14") {
    private fun open(slug: String) = openExample(slug, By.res("c14-$slug-status"))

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
     * this example or the technique's own screen. Fails, after five seconds
     * of trying, when none does.
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("c14-$slug-") == true || isTechniqueScreen(it) }) {
                    return nodes
                }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun ids(nodes: List<AccessibilityNodeInfo>) = nodes.mapNotNull { it.viewIdResourceName }

    /**
     * What one read shows: "menu" (its three items), "screen" (the status
     * line and no item), "technique", or "other".
     */
    private fun showing(slug: String): String {
        val nodes = screen(slug)
        val ids = ids(nodes)
        val items = ITEMS.map { "c14-$slug-$it" }
        return when {
            ids.containsAll(items) -> "menu"
            "c14-$slug-status" in ids && ids.none { it in items } -> "screen"
            nodes.any(::isTechniqueScreen) && ids.none { it.startsWith("c14-$slug-") } -> "technique"
            else -> "other: ${ids.filter { it.startsWith("c14-") }}"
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

    /** What the status line says the list is sorted by. */
    private fun sortedBy(slug: String): String =
        screen(slug).first { it.viewIdResourceName == "c14-$slug-status" }.name().substringAfter(": ")

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun globalBack() {
        assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
        Thread.sleep(700)
    }

    /** The nodes with keyboard focus in one read of the screen. */
    private fun focusedNodes(slug: String): List<AccessibilityNodeInfo> =
        screen(slug).filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }

    /** What [stop] calls [node]. */
    private fun part(slug: String, node: AccessibilityNodeInfo): String {
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("c14-$slug-")) id.removePrefix("c14-$slug-") else "other: $id ${node.name()}"
    }

    /**
     * The control with keyboard focus, from one read of the screen: "back",
     * a part of the example by the last part of its identifier, or "none".
     * Fails if two nodes have it.
     */
    private fun stop(slug: String, focused: List<AccessibilityNodeInfo> = focusedNodes(slug)): String {
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        return part(slug, focused.single())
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

    /**
     * Presses Tab until [part] has focus, at most [max] times. The first Tab
     * after the app opens is sometimes lost (docs/evidence/probes/i01/
     * README.md), so this allows for one more than the order needs.
     */
    private fun tabTo(slug: String, part: String, max: Int = 5): Boolean {
        for (i in 0 until max) {
            if (stop(slug) == part) return true
            key("TAB")
        }
        return stop(slug) == part
    }

    private fun walk(slug: String, n: Int, press: () -> Unit): List<String> =
        (0 until n).map { press(); stop(slug) }

    /**
     * Presses once for each stop in [expected] and reads where focus is, up
     * to three seconds after each press, for a move that must happen. On the
     * CI emulator (API 35) a move came after [key]'s 700 ms. A check that a
     * key does nothing still uses [walk], which does not wait.
     */
    private fun walkTo(slug: String, expected: List<String>, press: () -> Unit): List<String> {
        var from = stop(slug)
        return expected.map { to ->
            press()
            stopAfterMove(slug, from, to).also { from = it }
        }
    }

    /**
     * [stopWhen] after a key that must move focus from [from] to [to]. A read
     * takes the nodes one by one, so one made during the move can find focus
     * on both (CI, API 35). That pair, and no other, is read again; if it is
     * still there after three seconds, both really have focus, and it fails.
     */
    private fun stopAfterMove(slug: String, from: String, to: String): String {
        val end = System.currentTimeMillis() + 3_000
        while (true) {
            val focused = focusedNodes(slug)
            val late = System.currentTimeMillis() >= end
            val moving = focused.size == 2 && focused.map { part(slug, it) }.toSet() == setOf(from, to)
            if (late || !moving) {
                val now = stop(slug, focused)
                if (late || now == to) return now
            }
            Thread.sleep(200)
        }
    }

    /** Waits for the app's window to be the active one: a key sent to another window acts there. */
    private fun appInFront(slug: String) {
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app; windows: ${automation.windows.map { "${it.title} (${it.type})" }}",
            inst.targetContext.packageName, automation.rootInActiveWindow?.packageName?.toString())
    }

    /**
     * Opens [slug], tabs to Sort (Back and Share first), and presses
     * [press]; the menu must show, with keyboard focus on its first item
     * (AUTOFOCUS), on no item (a PopupMenuButton's, FL-780), or on Sort
     * (bad-no-autofocus, FL-778).
     */
    private fun showByKeyboard(slug: String, press: String = "ENTER") {
        open(slug)
        appInFront(slug)
        revealed("c14-$slug-open")
        assertTrue("$slug: Tab reaches Sort", tabTo(slug, "open"))
        key(press)
        assertEquals("$slug: $press shows the menu", "menu", showingWhen(slug, "menu"))
        val expected = when (slug) {
            in AUTOFOCUS -> "name"
            in POPUPS -> "none"
            else -> "open"
        }
        assertEquals("$slug: focus once it opens", expected, stopWhen(slug, expected))
    }

    /** Expects the menu closed on the example's screen, sorted by [sortedBy], focus back on Sort. */
    private fun expectClosed(slug: String, how: String, sortedBy: String = "Name", focus: String? = "open") {
        assertEquals("$slug: after $how", "screen", showingWhen(slug, "screen"))
        // The status line can follow the close by a frame or more on the CI
        // emulator: wait up to three seconds for it.
        val end = System.currentTimeMillis() + 3_000
        var by = sortedBy(slug)
        while (by != sortedBy && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            by = sortedBy(slug)
        }
        assertEquals("$slug: sorted by, after $how", sortedBy, by)
        if (focus != null) assertEquals("$slug: focus after $how", focus, stopWhen(slug, focus))
    }

    /** Expects the menu still shown a second later, with focus still on [part]. */
    private fun expectStillShown(slug: String, part: String, how: String) {
        Thread.sleep(1_000)
        assertEquals("$slug: after $how", "menu", showing(slug))
        assertEquals("$slug: focus after $how", part, stop(slug))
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

    private fun clickOn(slug: String, part: String) {
        val node = if (part == "open") revealed("c14-$slug-$part") else nodeInAnyWindow("c14-$slug-$part")
        assertTrue("$slug: click $part", node.performAction(AccessibilityNodeInfo.ACTION_CLICK))
    }

    // What each example's Sort, menu and items are (4.1.2). What no widget
    // gives is pinned, so that the test fails when Flutter gives it: no
    // button can open a popup (FL-775); an anchor's button has no expanded
    // state and its items are plain views (FL-776); a PopupMenuButton's
    // button leaves the tree while its menu is open (FL-777); and
    // bad-popup-child's is not a button (FL-401).
    @Test
    fun everyExampleExposesItsButtonMenuAndItems() {
        for (slug in ALL) {
            open(slug)
            val button = revealed("c14-$slug-open")
            assertEquals(slug, "Sort", button.name())
            assertEquals(slug, if (slug == "bad-popup-child") VIEW else BUTTON, button.type())
            assertTrue(slug, button.hasClickAction())
            assertFalse("$slug: Sort says it opens a popup", button.canOpenPopup())
            assertEquals("$slug closed",
                if (Build.VERSION.SDK_INT < 36) null else if (slug in POPUPS) "collapsed" else "undefined",
                expandedState(button))
            if (slug == "bad-popup-child") assertEquals(slug, "Show menu", button.tooltipText?.toString())
            clickOn(slug, "open")
            assertEquals(slug, "menu", showingWhen(slug, "menu"))
            val nodes = screen(slug)
            for (part in ITEMS) {
                val item = nodes.first { it.viewIdResourceName == "c14-$slug-$part" }
                assertEquals("$slug $part", part.replaceFirstChar { it.uppercase() }, item.name())
                assertEquals("$slug $part", if (slug in POPUPS) MENU_ITEM else VIEW, item.type())
                assertTrue("$slug $part", item.hasClickAction())
            }
            if (slug in POPUPS) {
                val menus = nodes.filter { it.type() == MENU }
                assertEquals("$slug: one menu", 1, menus.size)
                assertTrue("$slug: the menu can open a popup", menus.single().canOpenPopup())
                assertTrue("$slug: Sort left the tree (FL-777)", nodes.none { it.viewIdResourceName == "c14-$slug-open" })
            } else {
                assertTrue("$slug: no menu node", nodes.none { it.type() == MENU || it.type() == MENU_ITEM })
                val open = nodes.first { it.viewIdResourceName == "c14-$slug-open" }
                assertEquals("$slug open", if (Build.VERSION.SDK_INT < 36) null else "undefined", expandedState(open))
            }
            clickOn(slug, "date")
            expectClosed(slug, "a click on Date", sortedBy = "Date", focus = null)
        }
    }

    @Test
    fun enterOpensTheMenuAndTheArrowKeysMove() {
        for (slug in AUTOFOCUS) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("date", "size"), walkTo(slug, listOf("date", "size")) { key("DPAD_DOWN") })
            assertEquals(slug, listOf("date", "name"), walkTo(slug, listOf("date", "name")) { key("DPAD_UP") })
            key("ESCAPE")
            expectClosed(slug, "Escape")
        }
        // PopupMenuButton: Enter opens the menu on no item (FL-780), Down
        // goes to the first and on, and Up back.
        for (slug in POPUPS) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("name", "date", "size"), walkTo(slug, listOf("name", "date", "size")) { key("DPAD_DOWN") })
            assertEquals(slug, listOf("date", "name"), walkTo(slug, listOf("date", "name")) { key("DPAD_UP") })
            key("ESCAPE")
            expectClosed(slug, "Escape")
        }
    }

    @Test
    fun spaceOpensTheMenu() {
        for (slug in AUTOFOCUS + POPUPS) {
            showByKeyboard(slug, "SPACE")
            key("ESCAPE")
            expectClosed(slug, "Escape")
        }
    }

    @Test
    fun enterOnAnItemChoosesIt() {
        for (slug in AUTOFOCUS + POPUPS) {
            showByKeyboard(slug)
            key("DPAD_DOWN")
            if (slug in POPUPS) key("DPAD_DOWN")
            assertEquals(slug, "date", stopWhen(slug, "date"))
            key("ENTER")
            expectClosed(slug, "Enter on Date", sortedBy = "Date")
        }
    }

    @Test
    fun spaceOnAnItemChoosesIt() {
        for (slug in AUTOFOCUS + POPUPS) {
            showByKeyboard(slug)
            key("DPAD_DOWN")
            if (slug in POPUPS) key("DPAD_DOWN")
            assertEquals(slug, "date", stopWhen(slug, "date"))
            key("SPACE")
            expectClosed(slug, "Space on Date", sortedBy = "Date")
        }
    }

    // APG: Tab leaves the menu. Here it moves between the items, and the
    // menu stays open (FL-781).
    @Test
    fun tabStaysInTheOpenMenu() {
        for (slug in AUTOFOCUS + POPUPS) {
            showByKeyboard(slug)
            if (slug in POPUPS) key("DPAD_DOWN")
            assertEquals(slug, "name", stopWhen(slug, "name"))
            assertEquals(slug, listOf("date", "size"), walkTo(slug, listOf("date", "size")) { key("TAB") })
            expectStillShown(slug, "size", "Tab")
            key("ESCAPE")
            expectClosed(slug, "Escape")
        }
    }

    // APG: Home and End go to the first and last item. In MenuAnchor's and
    // PopupMenuButton's menus they do nothing (FL-782). The positive
    // control: Down still moves.
    @Test
    fun homeAndEndDoNothing() {
        for (slug in listOf("good-anchor", "good-popup")) {
            showByKeyboard(slug)
            key("DPAD_DOWN")
            if (slug == "good-popup") key("DPAD_DOWN")
            assertEquals(slug, "date", stopWhen(slug, "date"))
            assertEquals(slug, listOf("date"), walk(slug, 1) { key("MOVE_END") })
            assertEquals(slug, listOf("date"), walk(slug, 1) { key("MOVE_HOME") })
            expectStillShown(slug, "date", "Home and End")
            assertEquals(slug, listOf("size"), walkTo(slug, listOf("size")) { key("DPAD_DOWN") })
            key("ESCAPE")
            expectClosed(slug, "Escape")
        }
    }

    // The defect. Enter and Space open the menu and leave focus on Sort,
    // and ten Tabs never enter it (FL-778). Up goes to Share, above Sort,
    // and Escape from there leaves the menu open. Then, in the same launch,
    // the positive control: Escape from Sort closes the menu. Written to
    // fail when focus moves into the menu or Tab reaches an item.
    @Test
    fun badNoAutofocusTabNeverReachesAnItem() {
        val slug = "bad-no-autofocus"
        for (press in listOf("ENTER", "SPACE")) {
            showByKeyboard(slug, press)
            val tabs = walk(slug, 10) { key("TAB") }
            Log.i("C14KEYS", "$slug $press | ten Tabs: $tabs")
            assertTrue("$slug: $tabs", tabs.none { it in ITEMS })
            assertTrue("$slug: $tabs", "open" in tabs)
            assertEquals(slug, "menu", showing(slug))
            assertTrue("$slug: Tab reaches Sort", tabTo(slug, "open", 10))
            assertEquals(slug, listOf("next"), walk(slug, 1) { key("DPAD_UP") })
            key("ESCAPE")
            expectStillShown(slug, "next", "Escape on Share")
            assertTrue("$slug: Tab reaches Sort", tabTo(slug, "open", 10))
            key("ESCAPE")
            expectClosed(slug, "Escape on Sort")
        }
    }

    // The arrow keys go by the screen's geometry, not by the menu: Down
    // from Sort goes to Name only where the menu is what is nearest below
    // Sort, read here from the items' places (FL-778).
    @Test
    fun badNoAutofocusDownGoesByTheScreen() {
        val slug = "bad-no-autofocus"
        showByKeyboard(slug)
        val nodes = screen(slug)
        val sort = android.graphics.Rect().also { r -> nodes.first { it.viewIdResourceName == "c14-$slug-open" }.getBoundsInScreen(r) }
        val name = android.graphics.Rect().also { r -> nodes.first { it.viewIdResourceName == "c14-$slug-name" }.getBoundsInScreen(r) }
        val below = name.top >= sort.centerY()
        val down = walk(slug, 1) { key("DPAD_DOWN") }
        Log.i("C14KEYS", "$slug | Down: $down; Sort $sort; Name $name")
        assertEquals("$slug: $down; Sort $sort; Name $name", below, down.single() == "name")
    }

    // A PopupMenuButton's menu is a route: Back closes it, and the screen
    // stays.
    @Test
    fun backClosesAPopupMenu() {
        for (slug in POPUPS) {
            for ((how, back) in listOf<Pair<String, () -> Unit>>("Back" to { key("BACK") }, "the global Back action" to ::globalBack)) {
                showByKeyboard(slug)
                back()
                expectClosed(slug, how)
            }
        }
    }

    // An anchor's menu is not a route: Back leaves the screen with the menu
    // open (FL-481). First the positive control, in the same launch: Escape
    // closes the menu on the example's screen.
    @Test
    fun backLeavesTheScreenWithAnAnchorsMenuOpen() {
        for (slug in ANCHORS) {
            for (back in listOf({ key("BACK") }, { globalBack() })) {
                showByKeyboard(slug)
                key("ESCAPE")
                expectClosed(slug, "Escape")
                key("ENTER")
                assertEquals(slug, "menu", showingWhen(slug, "menu"))
                back()
                assertEquals(slug, "technique", showingWhen(slug, "technique"))
                assertEquals("the app is in front", inst.targetContext.packageName, device.currentPackageName)
            }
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

    /** The node with the identifier [id] in any window now, or null. */
    private fun nodeInAnyWindowOrNull(id: String): AccessibilityNodeInfo? =
        (listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root })
            .flatMap { nodesOf(it) }.firstOrNull { it.viewIdResourceName == id }

    /**
     * L4. Skips unless TalkBack is running. Every step is a row of the
     * transcript, with a marker logged before it, and TalkBack is given
     * [STEP_MILLIS] after each. In each example TalkBack's focus is put on
     * Sort (`closed`), which is activated with the click action, as a
     * double tap does (`opened`; where TalkBack's focus ends is also read:
     * on Name where keyboard focus moves there and TalkBack follows, on Sort
     * where it does not, FL-783 and FL-778); then on Date and Size
     * (`date`, `size`), and on Sort again where the menu leaves it in the
     * tree (`open`, an anchor's); then TalkBack's Back gesture is made, from
     * Size (the global Back action, `back`). After Back, over the last
     * interval: a PopupMenuButton's menu closed, the example still shown and
     * nothing chosen; an anchor's screen left for the technique's (FL-481).
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun check(ok: Boolean, message: String) { if (!ok) failures += message }
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS c14-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c14-$slug-status" }
            Thread.sleep(8_000)
            val opener = "c14-$slug-open"
            step("$slug-closed") { talkBackFocus(opener) { nodeInAnyWindow(opener) } }
            step("$slug-opened") {
                assertTrue("click $opener", nodeInAnyWindow(opener).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            }
            val opened = talkBackOver(STEADY_MILLIS)
            Log.i("C14FOCUS", "$slug | when the menu opens: $opened")
            val expected = when (slug) {
                "good-anchor" -> "c14-$slug-name"
                in POPUPS -> "c14-$slug-name"
                else -> opener
            }
            check(opened == listOf(expected), "$slug: TalkBack's focus once the menu opened: $opened")
            step("$slug-date") { talkBackFocus("date") { nodeInAnyWindow("c14-$slug-date") } }
            step("$slug-size") { talkBackFocus("size") { nodeInAnyWindow("c14-$slug-size") } }
            if (slug in ANCHORS) {
                step("$slug-open") { talkBackFocus("open") { nodeInAnyWindow(opener) } }
                step("$slug-again") { talkBackFocus("size") { nodeInAnyWindow("c14-$slug-size") } }
            }
            step("$slug-back") {
                assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            }
            val last = talkBackOver(STEADY_MILLIS)
            Log.i(talkBackTag, "END $slug")
            Log.i("C14FOCUS", "$slug | after Back: $last")
            // Where TalkBack's focus settles, the place the Back row's speech
            // ends on (tool/techniques/c14_menu_button.py): in good-popup
            // Sort or the app bar's Back, the two places walks were seen to
            // end; in bad-popup-child Sort, where every walk ended; for an
            // anchor's, the technique screen's Back. Never an item of the
            // closed menu.
            val settled = last.lastOrNull()
            val places = when (slug) {
                "good-popup" -> listOf(opener, "Back")
                "bad-popup-child" -> listOf(opener)
                else -> listOf("Back")
            }
            check(settled in places, "$slug: TalkBack's focus after Back settled on $settled ($last), not one of $places")
            check(last.none { it.removePrefix("c14-$slug-") in ITEMS }, "$slug: TalkBack's focus was on an item after Back: $last")
            if (slug in ANCHORS) {
                check(nodesOf(automation.rootInActiveWindow).any(::isTechniqueScreen),
                    "$slug: Back did not leave for the technique's screen")
                check(nodeInAnyWindowOrNull("c14-$slug-status") == null, "$slug: the example is still shown")
            } else {
                val status = nodeInAnyWindowOrNull("c14-$slug-status")?.name()
                check(status == "Sorted by: Name", "$slug: the example's status after Back: $status")
                // Every item gone: a menu that lost only some is not closed.
                val left = ITEMS.filter { nodeInAnyWindowOrNull("c14-$slug-$it") != null }
                check(left.isEmpty(), "$slug: the menu is still shown, its $left there")
            }
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
