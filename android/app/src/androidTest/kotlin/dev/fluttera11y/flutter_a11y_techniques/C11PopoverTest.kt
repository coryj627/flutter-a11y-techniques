// L3 (tree, keyboard, Back, the dismiss action, a tap outside) and L4
// (TalkBack) for C11 Popover on Android.
// Spec: docs/specs/C11-popover.md.
//
// As I08's: every keyboard stop is named, by the one node that reports
// isFocused; Tab, Enter, and Escape are sent with `input keyevent`, Shift+Tab
// as four key events; Back is the Back key and the global Back action, the
// call TalkBack's Back gesture makes. Every read of the screen goes through
// screen(), which fails unless the read holds this example or the
// technique's own screen, so a read that found nothing never passes for
// "the popover is still shown" or "the screen left". Every check that a key
// did nothing reads the screen again after a second, and in the same launch
// something else is shown to act.
package dev.fluttera11y.flutter_a11y_techniques

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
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
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"

private val GOOD = listOf("good-material", "good-widgets")
private val ALL = GOOD + listOf("bad-no-state", "bad-tab-skips", "bad-back-leaves")

// The examples whose popover takes keyboard focus when it opens.
private val FOCUS_MOVES = ALL - "bad-tab-skips"
private val BACK_CLOSES = ALL - "bad-back-leaves"

// The technique's own screen, by its title in the app bar.
private const val TECHNIQUE_SCREEN = "Popover"

// How long the walk listens after a step, and the last interval of it, in
// which TalkBack's focus must stay put.
private const val STEP_MILLIS = 6_000L
private const val STEADY_MILLIS = 2_000L

// What orderProblems is given for a reading stop: its part of the example,
// or "other:" and its name in quotes.
private val PARTS = listOf("count", "next", "open", "heading", "text", "close")

/**
 * What is wrong with [stops], the labels of every reading stop of the
 * window in TalkBack's order with the popover open (stopLabel). Empty when
 * nothing is. Each part of the example is there once; the card's count and
 * Directions, then Difficulty and the popover's heading, text and Close,
 * read in a row with nothing between, the popover right after Difficulty
 * or right before it (FL-760). [popoverFirst] pins which, where the
 * geometry decides it (popoverFirst()); null takes either.
 */
internal fun orderProblems(stops: List<String>, popoverFirst: Boolean?): List<String> {
    val problems = PARTS.filter { part -> stops.count { it == part } != 1 }
        .map { part -> "$part is there ${stops.count { it == part }} times" }
    if (problems.isNotEmpty()) return problems
    val start = stops.indexOf("count")
    val run = stops.subList(start, minOf(stops.size, start + PARTS.size))
    val after = listOf("count", "next", "open", "heading", "text", "close")
    val before = listOf("count", "next", "heading", "text", "close", "open")
    return when {
        popoverFirst != true && run == after -> emptyList()
        popoverFirst != false && run == before -> emptyList()
        run == after || run == before ->
            listOf("the popover is read ${if (run == after) "after" else "before"} Difficulty, " +
                "where the geometry puts it ${if (popoverFirst == true) "before" else "after"}")
        else -> listOf("from the count on: $run")
    }
}

/**
 * Whether the framework reads the popover before Difficulty (FL-760): the
 * overlay's node covers the app's window, and the framework puts it first
 * when the direction from its centre to Difficulty's is within 45 degrees
 * of right-and-down, the sum of the two offsets positive
 * (`sortedWithinKnot`). Null where Difficulty is within a twentieth of the
 * window's height of the line where the order turns, as the window's
 * bounds and the overlay's may differ by the system's bars.
 */
internal fun popoverFirst(window: AccessibilityNodeInfo, button: AccessibilityNodeInfo): Boolean? {
    val w = Rect().also { window.getBoundsInScreen(it) }
    val b = Rect().also { button.getBoundsInScreen(it) }
    val sum = (b.exactCenterX() - w.exactCenterX()) + (b.exactCenterY() - w.exactCenterY())
    return if (kotlin.math.abs(sum) < w.height() / 20f) null else sum > 0
}

@RunWith(AndroidJUnit4::class)
class C11PopoverTest : TechniqueTest("C11") {
    override val countName: String get() = "closed count"

    private fun open(slug: String) = openExample(slug, By.res("c11-$slug-count"))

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
     * Whether TalkBack stops on [n]: it has a name or text, or an action
     * of its own (a click or a long click), or says it is one.
     */
    private fun isStop(n: AccessibilityNodeInfo): Boolean =
        n.name().isNotEmpty() || !n.text.isNullOrEmpty() || n.isClickable || n.isLongClickable ||
            (Build.VERSION.SDK_INT >= 28 && n.isScreenReaderFocusable)

    /** The label orderProblems gives the stop [n] of [slug]'s window. */
    private fun stopLabel(slug: String, n: AccessibilityNodeInfo): String = when {
        n.viewIdResourceName?.startsWith("c11-$slug-") == true -> n.viewIdResourceName.removePrefix("c11-$slug-")
        n.name() == "Moderate" -> "heading"
        n.name() == "300 m of climbing." -> "text"
        else -> "other:\"${n.name().ifEmpty { n.text?.toString().orEmpty() }}\""
    }

    private fun isTechniqueScreen(n: AccessibilityNodeInfo) =
        n.name() == TECHNIQUE_SCREEN || n.text?.toString() == TECHNIQUE_SCREEN

    /**
     * One read of the app's own window: every node, depth first, in the
     * order TalkBack moves through them. Of all the windows, the active one
     * first, it is the one that holds a node of this example or the
     * technique's own screen. Fails, after five seconds of trying, when none
     * does.
     */
    private fun screen(slug: String): List<AccessibilityNodeInfo> {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots) {
                val nodes = nodesOf(root)
                if (nodes.any { it.viewIdResourceName?.startsWith("c11-$slug-") == true || isTechniqueScreen(it) }) {
                    return nodes
                }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window holds the example $slug")
            Thread.sleep(250)
        }
    }

    private fun ids(nodes: List<AccessibilityNodeInfo>) = nodes.mapNotNull { it.viewIdResourceName }

    /** What one read shows: "popover" (its Close button), "screen" (the count and no popover), "technique", or "other". */
    private fun showing(slug: String): String {
        val nodes = screen(slug)
        val ids = ids(nodes)
        return when {
            "c11-$slug-close" in ids && "c11-$slug-popover" in ids -> "popover"
            "c11-$slug-count" in ids && ids.none { it == "c11-$slug-close" || it == "c11-$slug-popover" } -> "screen"
            nodes.any(::isTechniqueScreen) && ids.none { it.startsWith("c11-$slug-") } -> "technique"
            else -> "other: ${ids.filter { it.startsWith("c11-") }}"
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

    private fun globalBack() {
        assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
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
        return if (id.startsWith("c11-$slug-")) id.removePrefix("c11-$slug-") else "other: $id ${node.name()}"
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

    /** Waits for the app's window to be the active one: a key sent to another window acts there. */
    private fun appInFront(slug: String) {
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app; windows: ${automation.windows.map { "${it.title} (${it.type})" }}",
            inst.targetContext.packageName, automation.rootInActiveWindow?.packageName?.toString())
    }

    /**
     * Opens [slug], tabs to Difficulty (Back and Directions first), and
     * presses Enter; the popover must show, with keyboard focus on its Close
     * button, or on Difficulty in bad-tab-skips.
     */
    private fun showByKeyboard(slug: String) {
        open(slug)
        appInFront(slug)
        revealed("c11-$slug-open")
        assertTrue("$slug: Tab reaches Difficulty", tabTo(slug, "open"))
        key("ENTER")
        assertEquals("$slug: Enter shows the popover", "popover", showingWhen(slug, "popover"))
        val expected = if (slug in FOCUS_MOVES) "close" else "open"
        assertEquals("$slug: focus once it opens", expected, stopWhen(slug, expected))
    }

    /** Expects the popover closed on the example's screen, with focus back on Difficulty. */
    private fun expectClosed(slug: String, how: String, closed: Int = 1, focus: String? = "open") {
        assertEquals("$slug: after $how", "screen", showingWhen(slug, "screen"))
        waitForCount(slug, closed)
        if (focus != null) assertEquals("$slug: focus after $how", focus, stopWhen(slug, focus))
    }

    /** Expects the popover still shown a second later, with focus still on [part]. */
    private fun expectStillShown(slug: String, part: String, how: String) {
        Thread.sleep(1_000)
        assertEquals("$slug: after $how", "popover", showing(slug))
        assertEquals("$slug: focus after $how", part, stop(slug))
        assertEquals("$slug: count after $how", 0, count(slug))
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

    /** The expanded state Difficulty must show on this device. */
    private fun expectedState(slug: String, open: Boolean): String? = when {
        Build.VERSION.SDK_INT < 36 -> null
        slug == "bad-no-state" -> "undefined"
        open -> "full"
        else -> "collapsed"
    }

    private fun clickOn(slug: String, part: String) {
        assertTrue("$slug: click $part", revealed("c11-$slug-$part").performAction(AccessibilityNodeInfo.ACTION_CLICK))
    }

    // The button and what the popover holds, in TalkBack's order: every
    // reading stop of the window, none left out (orderProblems).
    @Test
    fun everyExampleHasItsButtonAndPopover() {
        for (slug in ALL) {
            open(slug)
            val button = revealed("c11-$slug-open")
            assertEquals(slug, "Difficulty", button.name())
            assertEquals(slug, BUTTON, button.type())
            assertTrue(slug, button.hasClickAction())
            assertEquals("$slug closed", expectedState(slug, false), expandedState(button))
            assertEquals(slug, 0, count(slug))
            clickOn(slug, "open")
            assertEquals(slug, "popover", showingWhen(slug, "popover"))
            val nodes = screen(slug)
            val stops = nodes.filter(::isStop).map { stopLabel(slug, it) }
            val first = popoverFirst(nodes.first(), nodes.first { it.viewIdResourceName == "c11-$slug-open" })
            Log.i("C11ORDER", "$slug | popover first by the geometry: $first | $stops")
            val problems = orderProblems(stops, first)
            assertTrue("$slug: ${problems.joinToString("; ")}: $stops", problems.isEmpty())
            val heading = nodes.first { it.name() == "Moderate" }
            assertTrue("$slug: Moderate is a heading", heading.isHeading)
            val close = nodes.first { it.viewIdResourceName == "c11-$slug-close" }
            assertEquals(slug, "Close", close.name())
            assertEquals(slug, BUTTON, close.type())
            assertEquals("$slug open", expectedState(slug, true),
                expandedState(nodes.first { it.viewIdResourceName == "c11-$slug-open" }))
            clickOn(slug, "close")
            expectClosed(slug, "a click on Close", focus = null)
            assertEquals("$slug closed again", expectedState(slug, false), expandedState(revealed("c11-$slug-open")))
        }
    }

    // The order judge on made-up readings: what it must refuse, and the
    // orders it must take.
    @Test
    fun theOrderJudgeRefusesAnInterruptedOrMisplacedPopover() {
        val before = listOf("other:\"Ridge loop\"", "count", "next")
        val popover = listOf("heading", "text", "close")
        val after = before + "open" + popover
        val first = before + popover + "open"
        // The positive controls.
        assertEquals(emptyList<String>(), orderProblems(after, false))
        assertEquals(emptyList<String>(), orderProblems(first, true))
        assertEquals(emptyList<String>(), orderProblems(after, null))
        assertEquals(emptyList<String>(), orderProblems(first, null))
        assertEquals(emptyList<String>(), orderProblems(after + "other:\"Directions\"", false))
        // The wrong side for where Difficulty is.
        assertTrue(orderProblems(after, true).isNotEmpty())
        assertTrue(orderProblems(first, false).isNotEmpty())
        // Something between the popover's stops, or between it and Difficulty.
        for (between in listOf("next", "other:\"\"", "other:\"Back\"", "count")) {
            assertTrue(between, orderProblems(before + "open" + "heading" + between + "text" + "close", null).isNotEmpty())
            assertTrue(between, orderProblems(before + "open" + between + popover, null).isNotEmpty())
            assertTrue(between, orderProblems(before + popover + between + "open", null).isNotEmpty())
        }
        // Directions dropped, or the card's stops out of their order.
        assertTrue(orderProblems(listOf("count", "open") + popover, null).isNotEmpty())
        assertTrue(orderProblems(listOf("next", "count", "open") + popover, null).isNotEmpty())
        // A stop missing, twice, or out of its order.
        assertTrue(orderProblems(before + "open" + "heading" + "text", null).isNotEmpty())
        assertTrue(orderProblems(after + "close", null).isNotEmpty())
        assertTrue(orderProblems(after + "open", null).isNotEmpty())
        assertTrue(orderProblems(before + "open" + "text" + "heading" + "close", null).isNotEmpty())
        assertTrue(orderProblems(popover + before + "open", null).isNotEmpty())
        assertTrue(orderProblems(emptyList(), null).isNotEmpty())
    }

    @Test
    fun enterMovesFocusIntoThePopoverAndTabStaysThere() {
        for (slug in FOCUS_MOVES) {
            showByKeyboard(slug)
            assertEquals(slug, listOf("close", "close"), walk(slug, 2) { key("TAB") })
            assertEquals(slug, listOf("close", "close"), walk(slug, 2) { shiftTab() })
            key("ENTER")
            expectClosed(slug, "Enter on Close")
        }
    }

    @Test
    fun escapeClosesThePopover() {
        for (slug in ALL) {
            showByKeyboard(slug)
            key("ESCAPE")
            expectClosed(slug, "Escape")
        }
    }

    // The defect. Focus stays on Difficulty; ten Tabs go round the screen and
    // never reach the popover; Escape from Directions does nothing. Then, in
    // the same launch, the positive control: Escape from Difficulty closes
    // it. Written to fail when Tab reaches the popover.
    @Test
    fun badTabSkipsTabNeverReachesThePopover() {
        val slug = "bad-tab-skips"
        showByKeyboard(slug)
        val stops = walk(slug, 10) { key("TAB") }
        Log.i("C11KEYS", "$slug | ten Tabs: $stops")
        assertTrue("$slug: $stops", stops.none { it == "close" })
        assertTrue("$slug: $stops", "next" in stops)
        assertEquals(slug, "popover", showing(slug))
        assertTrue("$slug: Tab reaches Directions", tabTo(slug, "next"))
        key("ESCAPE")
        expectStillShown(slug, "next", "Escape on Directions")
        assertTrue("$slug: Tab reaches Difficulty", tabTo(slug, "open"))
        key("ESCAPE")
        expectClosed(slug, "Escape on Difficulty")
    }

    @Test
    fun backClosesThePopover() {
        for (slug in BACK_CLOSES) {
            showByKeyboard(slug)
            key("BACK")
            expectClosed(slug, "Back")
        }
    }

    // As TalkBack's Back gesture does it, without TalkBack.
    @Test
    fun globalBackClosesThePopover() {
        for (slug in BACK_CLOSES) {
            showByKeyboard(slug)
            globalBack()
            expectClosed(slug, "the global Back action")
        }
    }

    // The defect. First the positive control, in the same launch: Escape
    // closes the popover on the example's screen. Then Back with the popover
    // shown leaves the screen: the technique's own screen is read, and the
    // app is still in front. Written to fail when Back closes the popover.
    @Test
    fun badBackLeavesTheScreen() {
        val slug = "bad-back-leaves"
        for (back in listOf({ key("BACK") }, { globalBack() })) {
            showByKeyboard(slug)
            key("ESCAPE")
            expectClosed(slug, "Escape")
            key("ENTER")
            assertEquals(slug, "popover", showingWhen(slug, "popover"))
            back()
            assertEquals(slug, "technique", showingWhen(slug, "technique"))
            assertEquals("the app is in front", inst.targetContext.packageName, device.currentPackageName)
        }
    }

    @Test
    fun theDismissActionClosesThePopover() {
        for (slug in ALL) {
            open(slug)
            clickOn(slug, "open")
            assertEquals(slug, "popover", showingWhen(slug, "popover"))
            val nodes = screen(slug).filter { n -> n.actionList.any { it.id == AccessibilityNodeInfo.ACTION_DISMISS } }
            assertEquals(slug, listOf("c11-$slug-popover"), nodes.map { it.viewIdResourceName })
            assertTrue("$slug: dismiss", nodes.single().performAction(AccessibilityNodeInfo.ACTION_DISMISS))
            expectClosed(slug, "the dismiss action", focus = null)
        }
    }

    // A tap beside Difficulty, right of it and on no control: outside the
    // popover, which is over or under the button. A tap on the popover's
    // text first, which must keep it.
    @Test
    fun aTapOutsideClosesThePopover() {
        for (slug in ALL) {
            open(slug)
            clickOn(slug, "open")
            assertEquals(slug, "popover", showingWhen(slug, "popover"))
            val text = Rect().also { r -> screen(slug).first { it.name() == "300 m of climbing." }.getBoundsInScreen(r) }
            device.click(text.centerX(), text.centerY())
            Thread.sleep(1_000)
            assertEquals("$slug: after a tap on the popover's text", "popover", showing(slug))
            val button = Rect().also { revealed("c11-$slug-open").getBoundsInScreen(it) }
            device.click(device.displayWidth - 8, button.centerY())
            expectClosed(slug, "a tap outside", focus = null)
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

    /** The node named [name] in any window, waiting a few seconds. */
    private fun namedInAnyWindow(name: String): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 8_000
        while (true) {
            for (root in listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }) {
                nodesOf(root).firstOrNull { it.name() == name }?.let { return it }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no node named $name")
            Thread.sleep(250)
        }
    }

    /**
     * L4. Skips unless TalkBack is running. Every step is a row of the
     * transcript, with a marker logged before it, and TalkBack is given
     * [STEP_MILLIS] after each, so that its usage hint is spoken in the row
     * of the element it is for. In each example TalkBack's focus is put on
     * Difficulty (`closed`), which is activated with the click action, as a
     * double tap does (`opened`; where TalkBack's focus ends is also read:
     * on Close where keyboard focus moves there, on Difficulty in
     * bad-tab-skips); then on the heading, the text, Close, and Difficulty
     * in turn (`heading`, `text`, `close`, `open`); then on Close again
     * (`again`), and TalkBack's Back gesture is made from there (the global
     * Back action, `back`). After Back, over the last interval: TalkBack on
     * Difficulty, the example still shown and its count at 1, in the
     * examples whose keyboard focus moved into the popover; in bad-tab-skips
     * the same, but TalkBack on the app bar's Back, as keyboard focus never
     * left Difficulty and nothing brings TalkBack back to it (the defect's
     * consequence, spec section 5); in bad-back-leaves the technique's own
     * screen, with TalkBack on its Back.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun check(ok: Boolean, message: String) { if (!ok) failures += message }
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS c11-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        for (slug in ALL) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c11-$slug-count" }
            Thread.sleep(8_000)
            val opener = "c11-$slug-open"
            val close = "c11-$slug-close"
            step("$slug-closed") { talkBackFocus(opener) { nodeInAnyWindow(opener) } }
            step("$slug-opened") {
                assertTrue("click $opener", nodeInAnyWindow(opener).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            }
            val opened = talkBackOver(STEADY_MILLIS)
            Log.i("C11FOCUS", "$slug | when the popover opens: $opened")
            check(opened == listOf(if (slug in FOCUS_MOVES) close else opener),
                "$slug: TalkBack's focus once the popover opened: $opened")
            step("$slug-heading") { talkBackFocus("heading") { namedInAnyWindow("Moderate") } }
            step("$slug-text") { talkBackFocus("text") { namedInAnyWindow("300 m of climbing.") } }
            step("$slug-close") { talkBackFocus("close") { nodeInAnyWindow(close) } }
            step("$slug-open") { talkBackFocus("open") { nodeInAnyWindow(opener) } }
            // Back from inside the popover, so that TalkBack's way back to
            // Difficulty is the app's.
            step("$slug-again") { talkBackFocus("close") { nodeInAnyWindow(close) } }
            step("$slug-back") {
                assertTrue("global Back", automation.performGlobalAction(AccessibilityService.GLOBAL_ACTION_BACK))
            }
            val last = talkBackOver(STEADY_MILLIS)
            Log.i(talkBackTag, "END $slug")
            Log.i("C11FOCUS", "$slug | after Back: $last")
            if (slug == "bad-back-leaves") {
                check(nodesOf(automation.rootInActiveWindow).any(::isTechniqueScreen),
                    "$slug: Back did not leave for the technique's screen")
                check(nodeInAnyWindowOrNull("c11-$slug-count") == null, "$slug: the example is still shown")
                check(last == listOf("Back"), "$slug: TalkBack's focus over the last interval: $last")
            } else {
                val count = nodeInAnyWindowOrNull("c11-$slug-count")?.name()
                check(count == "Closed: 1", "$slug: the example's count after Back: $count")
                check(nodeInAnyWindowOrNull(close) == null, "$slug: the popover is still shown")
                val expected = if (slug == "bad-tab-skips") "Back" else opener
                check(last == listOf(expected), "$slug: TalkBack's focus over the last interval: $last")
            }
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
