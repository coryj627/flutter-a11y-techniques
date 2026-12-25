// L3 (tree, keyboard) and L4 (TalkBack) for I15 Navigation structure on
// Android. Spec: docs/specs/I15-navigation-structure.md.
//
// Each example is a button that opens an app of three screens, Home, Orders
// and Account. The tests open it, go to each screen, and read the nodes in
// the order of the tree. Every reading after an action waits in a bounded
// loop for the state it expects.
package dev.fluttera11y.flutter_a11y_techniques

import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val NAMES = listOf("Home", "Orders", "Account")
private val TEXTS = listOf("Two parcels are on their way.", "Three orders in the last 30 days.", "Signed in as Sam Fern.")
private val ACTIONS = listOf("Track parcels", "Reorder tea", "Change address")

private val i15Titles = linkedMapOf(
    "good-navigation-bar" to "Navigation bar",
    "bad-order-changes" to "Destinations that change order",
    "bad-no-current" to "Navigation of plain buttons",
    "bad-no-bypass" to "Navigation before every page",
)

@RunWith(AndroidJUnit4::class)
class I15NavigationStructureTest : TechniqueTest("I15") {
    private fun openId(slug: String) = "i15-$slug-open"

    /** Every node of the app's windows, depth first; the status bar's are left out. */
    private fun everywhere(): List<AccessibilityNodeInfo> {
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun collect(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) collect(n.getChild(i))
        }
        for (w in automation.windows) if (w.type == AccessibilityWindowInfo.TYPE_APPLICATION) collect(w.root)
        return out
    }

    private fun label(n: AccessibilityNodeInfo) =
        n.name().ifEmpty { n.text?.toString().orEmpty() }.replace("\n", " ")

    /** The nodes with a name, in the tree's order: class, name, and whether it is selected or a heading. */
    private fun screen(): List<String> = everywhere().filter { label(it).isNotEmpty() }.map {
        listOfNotNull(
            it.type().substringAfterLast('.'), label(it),
            "selected".takeIf { _ -> it.isSelected }, "heading".takeIf { _ -> it.isHeading },
        ).joinToString(" | ")
    }

    /** Waits up to [ms] for [check] to be true, reading every 100 ms; a miss is caught, not thrown. */
    private fun waitFor(ms: Long, check: () -> Boolean): Boolean {
        val end = System.currentTimeMillis() + ms
        while (System.currentTimeMillis() < end) {
            try {
                if (check()) return true
            } catch (e: Throwable) {
                // A node can go away while it is read.
            }
            Thread.sleep(100)
        }
        return try { check() } catch (e: Throwable) { false }
    }

    private fun shows(i: Int) = everywhere().any { label(it) == TEXTS[i] }

    private fun waitForPage(what: String, i: Int) =
        assertTrue("$what: the ${NAMES[i]} page opened", waitFor(5_000) { shows(i) })

    /** Opens the example and its app, on Home. */
    private fun openApp(slug: String) {
        openExample(slug, By.desc(i15Titles.getValue(slug)), settleMillis = 500)
        assertTrue("click on ${openId(slug)}", node(openId(slug)).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForPage(slug, 0)
        Thread.sleep(500)
    }

    /**
     * The destination [name]: the button whose name is it, alone or with the
     * bar's "Tab 1 of 3" after it. No other button of the app has the name.
     */
    private fun destination(name: String): AccessibilityNodeInfo =
        everywhere().first { it.isClickable && (label(it) == name || label(it).startsWith("$name Tab ")) }

    private fun choose(slug: String, i: Int) {
        assertTrue("$slug: click on ${NAMES[i]}", destination(NAMES[i]).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForPage(slug, i)
    }

    private fun page(i: Int) = listOf("View | ${TEXTS[i]}", "Button | ${ACTIONS[i]}", "View | Activations: 0")

    /** The bar's destinations in [order], [current] selected. */
    private fun bar(order: List<Int>, current: Int) = order.mapIndexed { place, i ->
        "Button | ${NAMES[i]} Tab ${place + 1} of 3" + if (i == current) " | selected" else ""
    }

    private fun expected(slug: String, i: Int): List<String> {
        val back = listOf("Button | Back")
        val title = listOf("View | ${NAMES[i]} | heading")
        return when (slug) {
            "good-navigation-bar" -> back + title + page(i) + bar(listOf(0, 1, 2), i)
            // The defect: the current one is first.
            "bad-order-changes" -> back + title + page(i) + bar(listOf(i) + listOf(0, 1, 2).filter { it != i }, i)
            // The defect: none is selected.
            "bad-no-current" -> back + title + page(i) + NAMES.map { "Button | $it" }
            // The defect: the destinations first, and no heading after them.
            else -> back + bar(listOf(0, 1, 2), i) + "View | ${NAMES[i]}" + page(i)
        }
    }

    @Test
    fun eachScreenInTheTreesOrder() {
        for (slug in i15Titles.keys) {
            openApp(slug)
            for (i in 0..2) {
                if (i > 0) choose(slug, i)
                waitFor(3_000) { screen() == expected(slug, i) }
                assertEquals("$slug, ${NAMES[i]}", expected(slug, i), screen())
            }
        }
    }

    private fun key(name: String) = device.executeShellCommand("input keyevent KEYCODE_$name")

    /** The names of the nodes with keyboard focus in one read of the screen. */
    private fun focused(): List<String> =
        everywhere().filter { it.isFocused && label(it).isNotEmpty() }.map { label(it) }

    /** The one name in [focused], or "(none)". Fails if two nodes have focus. */
    private fun only(what: String, focused: List<String>): String {
        assertTrue("$what: nodes with focus: $focused", focused.size <= 1)
        return focused.singleOrNull() ?: "(none)"
    }

    /**
     * Where focus is after a key that must move it from [from] to [to], as
     * C14's test reads it. A read takes the nodes one by one, so one made
     * during the move can find focus on both (seen on the CI emulator, API
     * 35). That pair, and no other, is read again; if it is still there
     * after [ms], both really have focus, and it fails.
     */
    private fun afterMove(
        what: String, from: String, to: String, ms: Long = 3_000, read: () -> List<String> = ::focused,
    ): String {
        val end = System.currentTimeMillis() + ms
        while (true) {
            val late = System.currentTimeMillis() >= end
            val focused = read()
            val moving = focused.size == 2 && focused.toSet() == setOf(from, to)
            if (late || !moving) {
                val now = only(what, focused)
                if (late || now == to) return now
            }
            Thread.sleep(100)
        }
    }

    /**
     * Where focus is after a page opened, which must not move it. Its place
     * can get another name ([to]) a little later than the page its text, so
     * it is waited for; two nodes with focus fail at once.
     */
    private fun afterStay(
        what: String, to: String, ms: Long = 3_000, read: () -> List<String> = ::focused,
    ): String {
        val end = System.currentTimeMillis() + ms
        while (true) {
            val late = System.currentTimeMillis() >= end
            val now = only(what, read())
            if (late || now == to) return now
            Thread.sleep(100)
        }
    }

    /** What the two above make of reads that were made up; the last one stays. */
    @Test
    fun howFocusIsRead() {
        fun reads(vararg all: List<String>): () -> List<String> {
            var i = 0
            return { all[minOf(i++, all.size - 1)] }
        }
        fun fails(what: String, run: () -> String) {
            val got = try { run() } catch (e: AssertionError) { return }
            throw AssertionError("$what was taken for \"$got\"")
        }
        val a = listOf("A"); val b = listOf("B"); val c = listOf("C"); val none = listOf<String>()
        fun move(vararg all: List<String>) = afterMove("move", "A", "B", 500, reads(*all))
        fun stay(vararg all: List<String>) = afterStay("stay", "B", 500, reads(*all))
        assertEquals("B", move(b))
        assertEquals("B", move(a, a + b, b + a, b))
        assertEquals("B", move(none, b))
        assertEquals("a key that did nothing", "A", move(a))
        assertEquals("a key that went elsewhere", "C", move(a, c))
        assertEquals("(none)", move(none))
        fails("focus on both for good") { move(a + b) }
        fails("focus on the new one and a third, then right") { move(b + c, b) }
        fails("focus on the old one and a third, then right") { move(a + c, b) }
        fails("three nodes, then right") { move(a + b + c, b) }
        fails("two of the same name, then right") { move(b + b, b) }
        assertEquals("B", stay(b))
        assertEquals("the place's name follows", "B", stay(a, b))
        assertEquals("A", stay(a))
        fails("two for a moment, where focus stays") { stay(a + b, b) }
    }

    /** Presses [name], which must move focus to [expected]. */
    private fun press(what: String, name: String, expected: String) {
        val from = only(what, focused())
        key(name)
        assertEquals("$what: $name", expected, afterMove("$what: $name", from, expected))
    }

    /**
     * From the opened app to Back, the first stop. The first Tab can be taken
     * by the window (the probe), so Tab is pressed at most three times, each
     * given 3 seconds: one pressed too soon would go past Back.
     */
    private fun tabToBack(slug: String) {
        var now = only(slug, focused())
        var pressed = 0
        while (now != "Back" && pressed < 3) {
            key("TAB")
            pressed++
            now = afterMove("$slug: Tab", now, "Back")
        }
        Log.i("I15", "$slug: Back had focus after $pressed Tab")
        assertEquals("$slug: Tab", "Back", now)
    }

    private fun stops(slug: String) =
        if (slug == "bad-no-current") NAMES else NAMES.mapIndexed { i, n -> "$n Tab ${i + 1} of 3" }

    @Test
    fun tabReachesEveryDestinationInOrderAndEnterAndSpaceOpenThem() {
        for (slug in i15Titles.keys) {
            openApp(slug)
            val stops = stops(slug)
            val first = if (slug == "bad-no-bypass") listOf("Back") else listOf("Back", ACTIONS[0])
            tabToBack(slug)
            for (stop in (first + stops).drop(1).takeWhile { it != stops[2] }) press(slug, "TAB", stop)
            // On Orders: Enter opens it, and focus stays where it was.
            key("ENTER")
            waitForPage("$slug, Enter", 1)
            val after = if (slug == "bad-order-changes") "Home Tab 2 of 3" else stops[1]
            assertEquals("$slug: focus after Enter", after, afterStay("$slug: Enter", after))
            press("$slug, Orders", "TAB", stops[2])
            key("SPACE")
            waitForPage("$slug, Space", 2)
            // On round to Back: nothing else on the screen is a stop.
            val account = if (slug == "bad-order-changes") "Orders Tab 3 of 3" else stops[2]
            assertEquals("$slug: focus after Space", account, afterStay("$slug: Space", account))
            if (slug == "bad-no-bypass") press("$slug, Account", "TAB", ACTIONS[2])
            press("$slug, Account", "TAB", "Back")
        }
    }

    @Test
    fun theArrowKeysMoveBetweenTheDestinationsWithoutOpeningOne() {
        openApp("good-navigation-bar")
        val stops = stops("good-navigation-bar")
        tabToBack("good-navigation-bar")
        press("arrows", "TAB", ACTIONS[0])
        press("arrows", "TAB", stops[0])
        press("arrows", "DPAD_RIGHT", stops[1])
        press("arrows", "DPAD_RIGHT", stops[2])
        press("arrows", "DPAD_LEFT", stops[1])
        assertTrue("still on Home", shows(0))
        // The control: a key that opens a destination, sent the same way.
        key("ENTER")
        waitForPage("Enter on Orders", 1)
    }

    private fun talkBackOn(): String =
        everywhere().firstOrNull { it.isAccessibilityFocused }?.let { label(it) } ?: "(none)"

    private fun mark(slug: String, part: String) = Log.i(talkBackTag, "FOCUS i15-$slug-$part")

    /**
     * L4. For each example's app, on Home: TalkBack focus on the page's title
     * (`-title`) and on each destination (`-home`, `-orders`, `-account`);
     * then focus on Orders again and Orders pressed with the click action,
     * the marker logged first, and everything TalkBack says for six seconds
     * (`-orders-opened`); then the title of the new screen
     * (`-orders-title`). tool/talkback.py judges the speech between the
     * markers, the whole walk at once.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        for (slug in i15Titles.keys) {
            openExampleInAnyWindow(slug) { it.name() == i15Titles.getValue(slug) }
            Thread.sleep(5_000)
            assertTrue(nodeInAnyWindow(openId(slug)).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            waitForPage(slug, 0)
            Thread.sleep(8_000)
            fun title(name: String) = everywhere().first { !it.isClickable && label(it) == name }
            mark(slug, "title")
            talkBackFocus("$slug title") { title("Home") }
            Thread.sleep(5_000)
            for (name in listOf("Home", "Account", "Orders")) {
                mark(slug, name.lowercase())
                talkBackFocus("$slug $name") { destination(name) }
                Thread.sleep(5_000)
            }
            val on = talkBackOn()
            mark(slug, "orders-opened")
            assertTrue(destination("Orders").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(6_000)
            waitForPage(slug, 1)
            Log.i("I15", "$slug: TalkBack focus on \"$on\" before Orders was opened, on \"${talkBackOn()}\" after")
            // Focus stays in its place in the bar, which is another
            // destination's in bad-order-changes.
            assertEquals("$slug: TalkBack focus after opening Orders",
                if (slug == "bad-order-changes") "Home Tab 2 of 3" else stops(slug)[1], talkBackOn())
            mark(slug, "orders-title")
            talkBackFocus("$slug Orders title") { title("Orders") }
            Thread.sleep(5_000)
            Log.i(talkBackTag, "END $slug")
        }
    }
}
