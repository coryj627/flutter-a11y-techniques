// L3 (tree, keyboard, and touch) and L4 (TalkBack walk) for I14 Scrolling
// regions on Android. Spec: docs/specs/I14-scrolling-regions.md.
//
// Keys come from a keyboard the test registers with the shell's `uinput`
// tool, as in V14 and S11, so that they arrive as a hardware keyboard's.
// Every keyboard test opens its example with the app's key log
// (`?keylog=1`), and a key counts as pressed only once the log names it: a
// key that does nothing is then one that arrived and was not used, not one
// that was lost.
//
// What has scrolled is read from the bounds of the parts Android is given,
// which are those in view, each cut to what is in view. So a piece of a
// control has a rectangle inside its view as the whole of it has: what says
// that all of it is in view is its full size, both ways, from the table
// here (`isWhole`).
package dev.fluttera11y.flutter_a11y_techniques

import android.app.UiAutomation
import android.graphics.Rect
import android.os.ParcelFileDescriptor
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val PARTS = listOf("booking", "boarding", "luggage", "animals", "weather", "refunds")
private val BOATS = listOf("alder", "birch", "cedar", "elm", "fern", "hazel")

// #region sight
/** A rectangle on the screen, in dp. */
private data class Box(val left: Double, val top: Double, val right: Double, val bottom: Double) {
    val width get() = right - left
    val height get() = bottom - top
}

/** How far from its full size a control may be: rounding to pixels, and a little. */
private const val NEAR = 2.0

/** What of [part] is inside every one of [clips]: nothing, if its width or height is not above 0. */
private fun inside(part: Box, clips: List<Box>) = clips.fold(part) { a, b ->
    Box(maxOf(a.left, b.left), maxOf(a.top, b.top), minOf(a.right, b.right), minOf(a.bottom, b.bottom))
}

/** Whether [part] is as large as the whole control, [full], and all of it inside every one of [clips]. */
private fun isWhole(part: Box, full: Pair<Double, Double>, clips: List<Box>): Boolean {
    val seen = inside(part, clips)
    return Math.abs(part.width - full.first) <= NEAR && Math.abs(part.height - full.second) <= NEAR &&
        seen.width >= full.first - NEAR && seen.height >= full.second - NEAR
}

/**
 * A Save button is a `TextButton`: Material draws it 40 dp high
 * (`TextButton`'s `minimumSize`) and gives it a touch target of 48
 * (`MaterialTapTargetSize.padded`), which is its node. So there are 4 dp
 * above what is drawn, and 4 below, with nothing in them.
 */
private const val TARGET = 48.0

/**
 * Whether all that is drawn of a Save button [width] wide is in view: what
 * takes focus and has the ring round it. Up to 4 dp of the empty room may be
 * out of [view], past its upper edge or its lower one, not both, and past no
 * other edge. Nothing more is allowed for but half a dp, about one pixel.
 */
private fun isDrawnWhole(part: Box, width: Double, view: Box, clips: List<Box>): Boolean {
    val seen = inside(part, clips + view)
    if (Math.abs(part.width - width) > NEAR || seen.width < width - NEAR || part.height > TARGET + 0.5) return false
    if (seen.height >= TARGET - 0.5) return true
    val atTop = Math.abs(seen.top - view.top) <= 0.5
    val atBottom = Math.abs(seen.bottom - view.bottom) <= 0.5
    return seen.height >= TARGET - 4 - 0.5 && atTop != atBottom
}

/** The same as [isWhole] for the last part of a text, with some of the 8 dp of room under it in its [view] too. */
private fun isWholeAtTheEnd(part: Box, full: Pair<Double, Double>, view: Box, clips: List<Box>) =
    isWhole(part, full, clips + view) && part.bottom <= view.bottom - 4

/**
 * Whether [part] (null: not in the tree) is out of [view] because the view
 * was scrolled: the view is all inside [clips], so nothing is out of sight
 * by an edge round it, and the part has no piece in it.
 */
private fun isScrolledAway(part: Box?, view: Box, clips: List<Box>): Boolean {
    if (!isWhole(view, view.width to view.height, clips)) return false
    val seen = inside(part ?: return true, listOf(view))
    return seen.width <= 0 || seen.height <= 0
}

/**
 * How much of a part of the text is in view, from its top, in dp: a part cut
 * by the upper edge shows its lower end, and one cut by the lower edge its
 * upper end. Null if it is cut at a side, or shorter with no edge to say why.
 */
private fun shownOf(part: Box, full: Pair<Double, Double>, clips: List<Box>): Pair<Double, Double>? {
    val seen = inside(part, clips)
    if (Math.abs(seen.width - full.first) > NEAR || seen.height <= 0) return null
    if (Math.abs(seen.height - full.second) <= NEAR) return 0.0 to full.second
    val above = seen.top <= clips.maxOf { it.top } + 1
    val below = seen.bottom >= clips.minOf { it.bottom } - 1
    return if (above == below) null else if (above) full.second - seen.height to full.second else 0.0 to seen.height
}

/** Whether [pieces] of a part, together, are all of its [height]. */
private fun coverAll(pieces: List<Pair<Double, Double>>, height: Double): Boolean {
    var reach = 0.0
    for ((from, to) in pieces.sortedBy { it.first }) if (from <= reach + NEAR) reach = maxOf(reach, to)
    return reach >= height - NEAR
}

/** A name, whether it is right, and what the check says of it. */
private fun sightCases(): List<Triple<String, Boolean, Boolean>> {
    fun at(left: Int, top: Int, width: Number, height: Number) = Box(left.toDouble(), top.toDouble(), left + width.toDouble(), top + height.toDouble())
    val screen = at(0, 0, 320, 640)
    val view = at(16, 248, 288, 240)
    val round = listOf(view, at(0, 108, 320, 508), screen)
    val out = mutableListOf<Triple<String, Boolean, Boolean>>()
    for ((what, full) in listOf("card" to (200.0 to 96.0), "button" to (111.0 to 48.0))) {
        val (w, h) = full
        fun case(why: String, right: Boolean, part: Box, clips: List<Box> = round) { out += Triple("$what $why", right, isWhole(part, full, clips)) }
        case("whole", true, at(28, 300, w, h))
        case("whole, to the pixel", true, at(28, 300, w - 1, h + 1))
        case("whole, at the view's corner", true, at(16, 248, w, h))
        // Cut, as Android gives it.
        case("cut from the left", false, at(16, 300, w - 30, h))
        case("cut from the right", false, Box(304 - w + 30, 300.0, 304.0, 300 + h))
        case("cut from above", false, at(28, 248, w, 10))
        case("cut from below", false, at(28, 478, w, 10))
        // The whole of it, past an edge of its view, of the page round it, and of the screen.
        for ((side, dx, dy) in listOf(Triple("left", -20, 0), Triple("right", 304, 0), Triple("top", 0, -20), Triple("bottom", 0, 240))) {
            val part = Box(16.0 + dx - if (dx > 0) w - 20 else 0.0, 248.0 + dy - if (dy > 0) h - 20 else 0.0, 0.0, 0.0).let { it.copy(right = it.left + w, bottom = it.top + h) }
            case("past the view's $side", false, part)
            case("past the page's $side", false, part, listOf(at(-900, -900, 3000, 3000), view, at(-900, -900, 3000, 3000)))
            case("past the screen's $side", false, part, listOf(at(-900, -900, 3000, 3000), view))
        }
        case("off the screen, in a view that is", false, at(28, 700, w, h), listOf(at(16, 700, 288, 240), screen))
        case("larger than the table has it, across", false, at(28, 300, w + 10, h))
        case("larger than the table has it, down", false, at(28, 300, w, h + 10))
    }
    // A Save button in the box, which is 248 to 488.
    fun drawn(why: String, right: Boolean, top: Int, height: Int, left: Int = 28, width: Int = 111, box: Box = view, page: Box = at(0, 108, 320, 508)) {
        out += Triple("drawn button $why", right, isDrawnWhole(at(left, top, width, height), 111.0, box, listOf(page, screen)))
    }
    drawn("and its target whole", true, 300, 48)
    drawn("whole, its target cut by 4 at the top", true, 248, 44)
    drawn("whole, its target cut by 4 at the bottom", true, 444, 44)
    drawn("whole, its target 4 past the top", true, 244, 48)
    drawn("whole, its target 4 past the bottom", true, 444, 48)
    drawn("cut by 6 at the top", false, 248, 42)
    drawn("cut by 6 at the bottom", false, 446, 42)
    drawn("6 past the top", false, 242, 48)
    drawn("6 past the bottom", false, 446, 48)
    drawn("cut by 5 at the top", false, 248, 43)
    drawn("cut by 4 at both edges", false, 300, 40, box = at(16, 300, 288, 40))
    drawn("cut by 2 at both edges", false, 300, 44, box = at(16, 300, 288, 44))
    drawn("cut by 4 with no edge there", false, 300, 44)
    drawn("cut by 4 at the page's edge, not the box's", false, 260, 44, page = at(0, 260, 320, 356))
    drawn("4 past the page's edge, not the box's", false, 256, 48, page = at(0, 260, 320, 356))
    drawn("in a box below the screen", false, 750, 48, box = at(16, 700, 288, 240), page = at(0, 108, 320, 2000))
    drawn("4 off one side", false, 300, 48, width = 107)
    drawn("4 past the box's side", false, 300, 48, left = 12)
    drawn("higher than its target", false, 300, 50)
    val text = 264.0 to 96.0
    fun last(why: String, right: Boolean, part: Box) { out += Triple("last part $why", right, isWholeAtTheEnd(part, text, view, round.drop(1))) }
    last("whole", true, at(28, 384, 264, 96))
    last("without its room", false, at(28, 392, 264, 96))
    last("cut from above, its room in view", false, at(28, 440, 264, 40))
    last("cut from the side", false, at(28, 384, 200, 96))
    fun away(why: String, right: Boolean, part: Box?, of: Box = view) { out += Triple("scrolled away: $why", right, isScrolledAway(part, of, round.drop(1))) }
    away("not in the tree", true, null)
    away("above", true, at(28, 100, 111, 48))
    away("below", true, at(28, 500, 111, 48))
    away("to the left", true, at(-200, 300, 200, 96))
    away("to the right", true, at(304, 300, 200, 96))
    away("a piece is in view", false, at(28, 248, 111, 1))
    away("in view", false, at(28, 300, 111, 48))
    away("not in the tree, and the view off the screen", false, null, at(16, 700, 288, 240))
    away("not in the tree, and the view half off the page", false, null, at(16, 500, 288, 240))
    fun shown(why: String, right: Pair<Double, Double>?, part: Box) { out += Triple("piece: $why", true, shownOf(part, text, round) == right) }
    shown("whole", 0.0 to 96.0, at(28, 300, 264, 96))
    shown("cut from above", 72.0 to 96.0, at(28, 248, 264, 24))
    shown("cut from below", 0.0 to 72.0, at(28, 416, 264, 72))
    shown("cut from the side", null, at(28, 300, 200, 96))
    shown("short, with no edge to say why", null, at(28, 300, 264, 40))
    shown("out of view", null, at(28, 500, 264, 96))
    out += Triple("pieces that meet", true, coverAll(listOf(72.0 to 96.0, 0.0 to 72.0), 96.0))
    out += Triple("pieces with a gap", false, coverAll(listOf(0.0 to 40.0, 72.0 to 96.0), 96.0))
    out += Triple("the upper end alone", false, coverAll(listOf(0.0 to 72.0), 96.0))
    out += Triple("the lower end alone", false, coverAll(listOf(24.0 to 96.0), 96.0))
    out += Triple("no piece", false, coverAll(emptyList(), 96.0))
    return out
}
// #endregion

/**
 * Full sizes in dp at the default text size, measured on the emulator
 * (Pixel 10a, 411 dp wide, and 320 by 640 as CI's) where each control was
 * clear of every edge. A control that changed size fails too.
 */
private val CARD = 200.0 to 96.0
private val SAVES = mapOf("booking" to 110.1, "boarding" to 115.0, "luggage" to 112.8, "animals" to 109.7, "weather" to 110.9, "refunds" to 110.9)
    .mapValues { it.value to TARGET }

/** A part of the text, on a screen of its own or in a box, in a window [window] dp wide. */
private fun textSize(name: String, window: Int, inBox: Boolean) = when (window) {
    411 -> if (inBox) 355.0 to (if (name == "animals" || name == "weather") 96.0 else 72.0) else 387.4 to 72.0
    320 -> (if (inBox) 264.0 else 296.0) to 96.0
    else -> throw AssertionError("no full size for $name in a window $window dp wide")
}

/** A hardware keyboard, registered through the shell's `uinput` tool (V14). */
private class RegionKeys(automation: UiAutomation, dumpsys: () -> String) : AutoCloseable {
    private val fds: Array<ParcelFileDescriptor> = automation.executeShellCommandRw("uinput -")
    private val stdin = ParcelFileDescriptor.AutoCloseOutputStream(fds[1])

    init {
        send("""{"id":1,"command":"register","name":"$NAME","vid":4660,"pid":22138,"bus":"usb",""" +
            """"configuration":[{"type":"UI_SET_EVBIT","data":["EV_KEY","EV_SYN"]},""" +
            """{"type":"UI_SET_KEYBIT","data":["KEY_TAB","KEY_ENTER","KEY_LEFTSHIFT","KEY_LEFTCTRL",""" +
            """"KEY_RIGHT","KEY_LEFT","KEY_DOWN","KEY_UP","KEY_PAGEUP","KEY_PAGEDOWN"]}]}""")
        val end = System.currentTimeMillis() + 10_000
        while (!dumpsys().contains(NAME)) {
            if (System.currentTimeMillis() > end) throw AssertionError("the uinput keyboard was not registered")
            Thread.sleep(200)
        }
        Thread.sleep(1_000)
    }

    private fun send(json: String) { stdin.write((json + "\n").toByteArray()); stdin.flush() }

    /** Presses the keys together, the first down first. */
    fun chord(vararg keys: String) {
        val down = keys.joinToString(",") { "\"EV_KEY\",\"$it\",1,\"EV_SYN\",\"SYN_REPORT\",0" }
        val up = keys.reversed().joinToString(",") { "\"EV_KEY\",\"$it\",0,\"EV_SYN\",\"SYN_REPORT\",0" }
        send("""{"id":1,"command":"inject","events":[$down,$up]}""")
    }

    override fun close() {
        stdin.close()
        ParcelFileDescriptor.AutoCloseInputStream(fds[0]).use { it.readBytes() }
    }

    companion object { const val NAME = "I14 test keyboard" }
}

@RunWith(AndroidJUnit4::class)
class I14ScrollingRegionsTest : TechniqueTest("I14") {
    private var keyboard: RegionKeys? = null

    @After
    fun removeKeyboard() { keyboard?.close(); keyboard = null }

    private fun say(line: String) = Log.i("I14", line)

    private fun id(slug: String, name: String) = "i14-$slug-$name"

    private fun rect(n: AccessibilityNodeInfo) = Rect().also { n.getBoundsInScreen(it) }

    private fun dp(n: Int) = (n * inst.targetContext.resources.displayMetrics.density).toInt()

    /** The node with the identifier, if it is on the screen; nothing is scrolled to find it. */
    private fun find(id: String) = all().firstOrNull { it.viewIdResourceName == id && it.isVisibleToUser }

    /** Opens the example, on its own screen where it has one, with the key log if [keys]. */
    private fun open(slug: String, keys: Boolean = false) {
        val first = if (slug in SCREENS) id(slug, "open") else id(slug, if (slug == CARDS) "alder" else "booking")
        if (keys && keyboard == null) {
            keyboard = RegionKeys(automation) { device.executeShellCommand("dumpsys input") }
        }
        openExample(if (keys) "$slug?keylog=1" else slug, By.res(first), settleMillis = 1_000)
        if (slug in SCREENS) {
            assertTrue(node(first).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            waitFor("$slug's own screen") { find(id(slug, "booking")) != null }
            Thread.sleep(1_500)
        }
        if (keys) leaveTouchMode()
    }

    /**
     * Android uses up the first key after a touch to leave touch mode, and
     * the app never gets it. Page Up, which moves nothing in an example just
     * opened, is pressed until one arrives.
     */
    private fun leaveTouchMode() {
        for (i in 1..4) {
            keyboard!!.chord("KEY_PAGEUP")
            val end = System.currentTimeMillis() + 2_000
            while (System.currentTimeMillis() < end) {
                if (log().contains("Last key: Page Up,")) return
                Thread.sleep(50)
            }
        }
        throw AssertionError("no key arrived in the app: ${log()}")
    }

    private fun waitFor(what: String, millis: Long = 5_000, done: () -> Boolean) {
        val end = System.currentTimeMillis() + millis
        while (!done()) {
            assertTrue("waited for $what", System.currentTimeMillis() < end)
            Thread.sleep(100)
        }
    }

    private fun log() = all().firstOrNull { it.viewIdResourceName == "key-log" }?.name().orEmpty()

    /**
     * Presses [chord] and waits until the key log names its last key,
     * [arrives]. The key before it must have been another one, or the log
     * would name it already: Shift is pressed between two of the same.
     */
    private fun press(arrives: String, vararg chord: String) {
        if (log().contains("Last key: $arrives,")) {
            keyboard!!.chord("KEY_LEFTSHIFT")
            waitFor("Shift to arrive") { !log().contains("Last key: $arrives,") }
        }
        keyboard!!.chord(*chord)
        waitFor("$arrives to arrive (${log()})") { log().contains("Last key: $arrives,") }
    }

    private fun pageDown() = press("Page Down", "KEY_PAGEDOWN")
    private fun pageUp() = press("Page Up", "KEY_PAGEUP")
    private fun lineDown() = press("Arrow Down", "KEY_LEFTCTRL", "KEY_DOWN")

    /**
     * What has input focus: its test identifier, or its name, or the name
     * inside it: Cupertino's Back is a named button in one with no name, and
     * the outer one takes focus (FL-303).
     */
    private fun focused(): String {
        val n = all().firstOrNull { it.isFocused && it.isFocusable && it.type() != "android.widget.FrameLayout" } ?: return "(none)"
        return n.viewIdResourceName?.takeIf { it.startsWith("i14-") }
            ?: nameInside(n) ?: "(focused, no name)"
    }

    private fun nameInside(n: AccessibilityNodeInfo): String? =
        n.name().ifEmpty { null } ?: (0 until n.childCount).firstNotNullOfOrNull { i -> n.getChild(i)?.let(::nameInside) }

    /** Presses Tab and waits up to 3 seconds for focus to be on [expected]. */
    private fun tabTo(expected: String) = focusMovesTo(expected, "KEY_TAB")

    /** The same with Shift+Tab. */
    private fun shiftTabTo(expected: String) = focusMovesTo(expected, "KEY_LEFTSHIFT", "KEY_TAB")

    private fun focusMovesTo(expected: String, vararg chord: String) {
        press("Tab", *chord)
        val end = System.currentTimeMillis() + 3_000
        while (focused() != expected && System.currentTimeMillis() < end) Thread.sleep(100)
        assertEquals("after ${chord.joinToString("+")}", expected, focused())
        // Tab scrolls what it reaches into view.
        Thread.sleep(500)
    }

    private fun box(n: AccessibilityNodeInfo) = rect(n).let { r ->
        val d = inst.targetContext.resources.displayMetrics.density.toDouble()
        Box(r.left / d, r.top / d, r.right / d, r.bottom / d)
    }

    private fun screen() = inst.targetContext.resources.displayMetrics.density.toDouble()
        .let { Box(0.0, 0.0, device.displayWidth / it, device.displayHeight / it) }

    /** The scroll views round the node, the nearest first. */
    private fun viewsRound(n: AccessibilityNodeInfo) =
        generateSequence(n.parent) { it.parent }.filter { it.type().endsWith("ScrollView") }.toList()

    /** Everything that clips the node: the scroll views round it, and the screen. */
    private fun clips(n: AccessibilityNodeInfo) = viewsRound(n).map(::box) + screen()

    private fun fullSize(slug: String, name: String) = when {
        slug == CARDS -> CARD
        name.startsWith("save-") -> SAVES.getValue(name.removePrefix("save-"))
        else -> textSize(name, Math.round(screen().width).toInt(), slug !in SCREENS)
    }

    /**
     * Whether all of the part or card (`isWhole`), or all that is drawn of
     * the Save button (`isDrawnWhole`), is in view; nothing is scrolled to
     * find it.
     */
    private fun whole(slug: String, name: String): Boolean {
        val n = find(id(slug, name)) ?: return false
        val full = fullSize(slug, name)
        if (!name.startsWith("save-")) return isWhole(box(n), full, clips(n))
        val view = viewsRound(n).firstOrNull() ?: return false
        return isDrawnWhole(box(n), full.first, box(view), clips(view))
    }

    private fun assertWhole(why: String, slug: String, name: String) {
        val n = find(id(slug, name))
        if (name.startsWith("save-")) say("SEEN $why, $name: ${n?.let(::box)?.run { "%.1f to %.1f, %.1f high".format(top, bottom, height) }}")
        assertTrue("$why: all of $name is in view: ${n?.let(::box)}, full size ${fullSize(slug, name)}", whole(slug, name))
    }

    /**
     * Whether [name] is scrolled out of its view (`isScrolledAway`), which is
     * found by another part that is still in it. A screen that has gone has
     * none, and fails.
     */
    private fun assertScrolledAway(slug: String, name: String) {
        val there = (PARTS + MORE_PARTS + BOATS).firstNotNullOfOrNull { find(id(slug, it)) }
        val view = there?.let(::viewsRound)?.firstOrNull() ?: throw AssertionError("$slug: no part is in view")
        val part = find(id(slug, name))?.let(::box)
        assertTrue("$name is scrolled away: $part of ${box(view)}", isScrolledAway(part, box(view), clips(view)))
    }

    /** What of each part of the text has been in view, at one stop or another. */
    private inner class Shown(private val slug: String, private val names: List<String>) {
        private val pieces = mutableMapOf<String, MutableList<Pair<Double, Double>>>()

        fun look() {
            for (name in names) {
                val n = find(id(slug, name)) ?: continue
                shownOf(box(n), fullSize(slug, name), clips(n))?.let { pieces.getOrPut(name) { mutableListOf() } += it }
            }
        }

        fun assertAll(why: String) {
            for (name in names) assertTrue("$why: all of $name comes into view: ${pieces[name]}", coverAll(pieces[name].orEmpty(), fullSize(slug, name).second))
        }
    }

    /** Where the parts of the example in view are: it changes when they scroll. */
    private fun places(slug: String, names: List<String> = PARTS + MORE_PARTS): Map<String, String> =
        names.mapNotNull { name -> find(id(slug, name))?.let { name to rect(it).toShortString() } }.toMap()

    /** The longest a key took to move something, in this test. */
    private var longest = 1_500L

    /**
     * Runs [act] and waits up to 3 seconds for [read] to change; whether it
     * did. Nothing left to read is no movement: the screen may have gone.
     */
    private fun moves(read: () -> Any, act: () -> Unit): Boolean {
        val before = read()
        val start = System.currentTimeMillis()
        act()
        while (System.currentTimeMillis() - start < 3_000) {
            val now = read()
            if (now != before && !(now is Map<*, *> && now.isEmpty())) {
                longest = maxOf(longest, System.currentTimeMillis() - start)
                Thread.sleep(500)
                return true
            }
            Thread.sleep(50)
        }
        return false
    }

    /** Runs [act], which is to move nothing: waits as long as the slowest move took. */
    private fun assertStays(what: String, read: () -> Any, act: () -> Unit) {
        val before = read()
        act()
        Thread.sleep(longest)
        assertEquals(what, before, read())
    }

    private fun scrollers(kind: String) = all().filter { it.type() == "android.widget.$kind" }

    /** A finger's swipe up on the node, by [by] dp. */
    private fun swipeUp(n: AccessibilityNodeInfo, by: Int) {
        val r = rect(n)
        device.swipe(r.centerX(), r.centerY(), r.centerX(), maxOf(r.centerY() - dp(by), 1), 20)
    }

    private fun scrollsToTheEndAndBack(slug: String, where: String) {
        val start = places(slug)
        assertWhole("$slug, focus on $where, before", slug, "booking")
        assertScrolledAway(slug, "contact")
        val seen = Shown(slug, PARTS + MORE_PARTS).apply { look() }
        var presses = 0
        while (moves({ places(slug) }) { pageDown() }) { presses++; seen.look() }
        assertTrue("$slug, focus on $where: Page Down moves the text", presses > 0)
        seen.assertAll("$slug, focus on $where")
        val last = find(id(slug, "contact")) ?: throw AssertionError("$slug, focus on $where: the last part is not in view")
        val view = viewsRound(last).first()
        assertTrue("$slug, focus on $where: all of the last part is in view: ${box(last)} of ${box(view)}",
            isWholeAtTheEnd(box(last), fullSize(slug, "contact"), box(view), clips(last)))
        while (places(slug) != start && moves({ places(slug) }) { pageUp() }) Unit
        assertEquals("$slug, focus on $where: Page Up goes back to the start", start, places(slug))
        say("KEYS $slug, $where: Page Down $presses times to the end")
    }

    /** The checks of what is in view, on rectangles: a piece of a control, and what an edge round it cuts, are refused. */
    @Test
    fun aPieceOfAControlIsNotAllOfIt() {
        val wrong = sightCases().filter { (_, right, said) -> right != said }.map { it.first }
        assertEquals("cases the checks have wrong", emptyList<String>(), wrong)
    }

    private fun goodScreen(slug: String) {
        open(slug, keys = true)
        scrollsToTheEndAndBack(slug, "nothing")
        assertTrue("$slug: Control+Down moves the text", moves({ places(slug) }) { lineDown() })
        pageUp(); Thread.sleep(700)
        tabTo("Back")
        scrollsToTheEndAndBack(slug, "Back")
        tabTo(id(slug, "done"))
        scrollsToTheEndAndBack(slug, "Done")
    }

    @Test fun goodMaterialTextMovesWithTheScrollKeys() = goodScreen("good-material")

    @Test fun goodCupertinoTextMovesWithTheScrollKeys() = goodScreen("good-cupertino")

    /** The defect: no scroll key moves the text. The controls: the same key on good-material, and a finger. */
    @Test
    fun badOwnControllerTextDoesNotMoveWithTheScrollKeys() {
        open("good-material", keys = true)
        assertTrue("the control: Page Down on good-material", moves({ places("good-material") }) { pageDown() })
        val slug = "bad-own-controller"
        open(slug, keys = true)
        for (stop in listOf("nothing", "Back", id(slug, "done"))) {
            if (stop != "nothing") tabTo(stop)
            assertStays("Page Down with focus on $stop", { places(slug) }) { pageDown() }
            assertStays("Control+Down with focus on $stop", { places(slug) }) { lineDown() }
        }
        assertTrue("a finger scrolls it", moves({ places(slug) }) { swipeUp(node(id(slug, "luggage")), 200) })
    }

    @Test
    fun goodControlsInsideIsScrolledByTabAndByTheScrollKeys() {
        val slug = "good-controls-inside"
        open(slug, keys = true)
        // Clear of every edge as the example opens: its touch target is all there.
        assertEquals("an uncut Save button's node", TARGET, box(find(id(slug, "save-booking"))!!).height, 0.5)
        tabTo("Back")
        val start = places(slug)
        for (part in PARTS) {
            tabTo(id(slug, "save-$part"))
            assertWhole("Tab", slug, "save-$part")
        }
        assertNotEquals("Tab scrolled the box", start, places(slug))
        tabTo(id(slug, "continue"))
        // A new launch, focus on the box's first button: the scroll keys.
        open(slug, keys = true)
        tabTo("Back")
        tabTo(id(slug, "save-booking"))
        val seen = Shown(slug, PARTS).apply { look() }
        // Found, not scrolled to: `node` would move the page itself.
        val outside = { find(id(slug, "continue"))?.let { rect(it).toShortString() } ?: "(out of view)" }
        assertScrolledAway(slug, "save-refunds")
        var presses = 0
        while (moves({ places(slug) }) { pageDown() }) { presses++; seen.look() }
        assertTrue("Page Down moves the box", presses > 0)
        seen.assertAll("Page Down in the box")
        assertWhole("the end of the last part", slug, "save-refunds")
        // FL-821: at the box's end Page Down does not go on to the page.
        // Only on a screen where the page has room to scroll is that seen;
        // the control is the same key with focus on Continue.
        val room = scrollers("ScrollView").first().actionList.any { it.id == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD }
        say("KEYS $slug: Page Down $presses times to the end; the page has room to scroll: $room")
        if (room && find(id(slug, "continue")) != null) {
            assertStays("the page, at the end of the box", outside) { pageDown() }
            for (part in PARTS.drop(1)) tabTo(id(slug, "save-$part"))
            tabTo(id(slug, "continue"))
            // From the top of the page there is room for Page Down.
            pageUp()
            Thread.sleep(700)
            assertTrue("the control: the page, with focus on Continue", moves(outside) { pageDown() } && outside() != "(out of view)")
            say("KEYS $slug: at the end of the box Page Down did not move the page (FL-821); with focus on Continue it did")
        } else {
            say("KEYS $slug: FL-821 was not checked here: ${if (room) "Continue is out of view" else "the page has no room to scroll"}")
        }
    }

    /**
     * FL-826: Tab scrolls only on, and Shift+Tab only back, by default. After
     * the scroll keys have taken the box away from focus, each brings what it
     * reaches wholly into view. One test for each, so that each is seen to
     * fail on its own.
     */
    @Test
    fun tabInTheBoxShowsWhatItReachesAfterTheScrollKeys() {
        val slug = "good-controls-inside"
        open(slug, keys = true)
        tabTo("Back")
        tabTo(id(slug, "save-booking"))
        assertWhole("before", slug, "save-booking")
        while (moves({ places(slug) }) { pageDown() }) Unit
        assertWhole("at the end", slug, "save-refunds")
        assertScrolledAway(slug, "save-booking")
        for (part in PARTS.drop(1)) {
            tabTo(id(slug, "save-$part"))
            assertWhole("Tab", slug, "save-$part")
        }
    }

    @Test
    fun shiftTabInTheBoxShowsWhatItReachesAfterTheScrollKeys() {
        val slug = "good-controls-inside"
        open(slug, keys = true)
        tabTo("Back")
        for (part in PARTS) tabTo(id(slug, "save-$part"))
        assertWhole("before", slug, "save-refunds")
        while (moves({ places(slug) }) { pageUp() }) Unit
        assertWhole("at the start", slug, "save-booking")
        assertScrolledAway(slug, "save-refunds")
        for (part in PARTS.reversed().drop(1)) {
            shiftTabTo(id(slug, "save-$part"))
            assertWhole("Shift+Tab", slug, "save-$part")
        }
    }

    /** The same for the row (FL-826), scrolled away from focus by taps on its track. */
    @Test
    fun tabInTheRowShowsWhatItReachesAfterTheTrack() = cardsAfterTheTrack(back = false)

    @Test
    fun shiftTabInTheRowShowsWhatItReachesAfterTheTrack() = cardsAfterTheTrack(back = true)

    private fun cardsAfterTheTrack(back: Boolean) {
        open(CARDS, keys = true)
        val row = { rect(scrollers("HorizontalScrollView").last()) }
        val read = { BOATS.mapNotNull { b -> find(id(CARDS, b))?.let { b to rect(it).left } }.toMap() }
        val y = rect(node(id(CARDS, "alder"))).bottom + dp(40 - 8)
        val view = scrollers("HorizontalScrollView").last()
        assertTrue("the row and its track are on the screen", isWhole(box(view), box(view).run { width to height }, clips(view)) && y < rect(view).bottom)
        tabTo("Back")
        val boats = if (back) BOATS.reversed() else BOATS
        for (boat in if (back) BOATS else BOATS.take(1)) tabTo(id(CARDS, boat))
        assertWhole("before the track", CARDS, boats.first())
        for (taps in 1..9) if (!moves(read) { device.click(if (back) row().left + dp(6) else row().right - dp(6), y) }) break
        assertWhole("the track's end", CARDS, boats.last())
        assertScrolledAway(CARDS, boats.first())
        // The first key after a touch only leaves touch mode.
        leaveTouchMode()
        for (boat in boats.drop(1)) {
            if (back) shiftTabTo(id(CARDS, boat)) else tabTo(id(CARDS, boat))
            assertWhole(if (back) "Shift+Tab" else "Tab", CARDS, boat)
        }
    }

    /** The defect (FL-820): Tab goes past the box and no key moves it. The controls: good-controls-inside, and a finger. */
    @Test
    fun badTextBoxIsPassedByTabAndMovedByNoKey() {
        val good = "good-controls-inside"
        open(good, keys = true)
        tabTo("Back")
        tabTo(id(good, "save-booking"))
        assertTrue("the control: Page Down in good-controls-inside", moves({ places(good) }) { pageDown() })
        val slug = "bad-text-box"
        open(slug, keys = true)
        // The page itself may scroll, and the box with it, so what is
        // compared is which parts are in view and where in the box they are.
        val inBox = {
            val top = scrollers("ScrollView").last().let { rect(it).top }
            PARTS.mapNotNull { p -> find(id(slug, p))?.let { p to rect(it).top - top } }.toMap()
        }
        assertStays("Page Down with focus on nothing", inBox) { pageDown() }
        pageUp()
        tabTo("Back")
        assertStays("Page Down with focus on Back", inBox) { pageDown() }
        pageUp()
        tabTo(id(slug, "continue"))
        assertStays("Page Down with focus on Continue", inBox) { pageDown() }
        assertStays("Control+Down with focus on Continue", inBox) { lineDown() }
        // The whole round: after Continue comes Back again, and no other stop.
        tabTo("Back")
        tabTo(id(slug, "continue"))
        pageUp()
        Thread.sleep(700)
        assertTrue("a finger scrolls it", moves(inBox) { swipeUp(scrollers("ScrollView").last(), 100) })
    }

    @Test
    fun sidewaysCardsAreReachedByTab() {
        open(CARDS, keys = true)
        tabTo("Back")
        for (boat in BOATS) {
            tabTo(id(CARDS, boat))
            assertWhole("Tab", CARDS, boat)
        }
    }

    /** R4: one tap on the scrollbar's track moves the row on, and one at its other end back. */
    @Test
    fun sidewaysCardsMoveWithATapOnTheTrack() {
        open(CARDS)
        scrollToEnd()
        val row = { rect(scrollers("HorizontalScrollView").last()) }
        val read = { BOATS.mapNotNull { b -> find(id(CARDS, b))?.let { b to rect(it).left } }.toMap() }
        // The bar is the last 16 of the 40 dp under the cards.
        val y = rect(node(id(CARDS, "alder"))).bottom + dp(40 - 8)
        var taps = 0
        while (taps < 9 && moves(read) { device.click(row().right - dp(6), y) }) taps++
        assertTrue("a tap on the track moves the row", taps > 0)
        assertWhole("$taps taps reach the last card", CARDS, "hazel")
        val back = generateSequence(0) { it + 1 }.takeWhile { it < 9 && moves(read) { device.click(row().left + dp(6), y) } }.count()
        assertWhole("$back taps go back to the first card", CARDS, "alder")
        say("TRACK $taps taps on, $back back")
        assertEquals("no card took a tap", "Chosen boat: none", node(id(CARDS, "chosen")).name())
        assertTrue(device.click(rect(node(id(CARDS, "alder"))).centerX(), rect(node(id(CARDS, "alder"))).centerY()))
        waitFor("the card to be chosen") { node(id(CARDS, "chosen")).name() == "Chosen boat: Alder" }
    }

    /** What Android is told of each part of the screen that scrolls: its kind and its actions, and no name. */
    @Test
    fun eachScrollingPartIsAScrollViewWithAnAction() {
        for ((slug, kind) in listOf("good-controls-inside" to "ScrollView", "bad-text-box" to "ScrollView", CARDS to "HorizontalScrollView",
            "good-material" to "ScrollView", "good-cupertino" to "ScrollView", "bad-own-controller" to "ScrollView")) {
            open(slug)
            val view = scrollers(kind).last()
            assertTrue("$slug is scrollable", view.isScrollable)
            assertEquals("$slug has no name", "", view.name())
            // It says it can take input focus, and Tab never stops on it
            // (FL-820; badTextBoxIsPassedByTabAndMovedByNoKey).
            assertTrue("$slug says it is focusable", view.isFocusable)
            assertTrue("$slug scrolls forward", view.actionList.any { it.id == AccessibilityNodeInfo.ACTION_SCROLL_FORWARD })
            val read = { places(slug, PARTS + BOATS + "contact") }
            assertTrue("$slug: the action scrolls it", moves(read) { view.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD) })
        }
    }

    @Test
    fun talkBackWalk() {
        fun stop(slug: String, name: String, before: () -> Unit = {}) =
            Stop(id(slug, name), before) { nodeInAnyWindow(id(slug, name)) }
        /** Presses the example's button before the stop, and lets TalkBack finish with the screen. */
        fun opened(slug: String, name: String) = stop(slug, name) {
            assertTrue(nodeInAnyWindow(id(slug, "open")).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(8_000)
        }
        val walk = SCREENS.map { slug -> slug to listOf(stop(slug, "open"), opened(slug, "booking"), stop(slug, "boarding"), stop(slug, "done")) } +
            listOf(
                "good-controls-inside" to listOf("booking", "save-booking", "continue"),
                CARDS to listOf("alder", "chosen"),
                "bad-text-box" to listOf("booking", "continue"),
            ).map { (slug, names) -> slug to names.map { stop(slug, it) } }
        talkBackWalk(
            walk,
            open = { slug ->
                val first = if (slug in SCREENS) "open" else if (slug == CARDS) "alder" else "booking"
                openExampleInAnyWindow(slug) { it.viewIdResourceName == id(slug, first) }
            },
            dwellMillis = { 11_000 },
        )
    }

    private companion object {
        const val CARDS = "good-sideways-cards"
        val MORE_PARTS = listOf("vehicles", "food", "lost", "safety", "groups", "contact")
        val SCREENS = listOf("good-material", "good-cupertino", "bad-own-controller")
    }
}
