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
// which are those in view.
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

    /** Where the parts of the example in view are: it changes when they scroll. */
    private fun places(slug: String, names: List<String> = PARTS + MORE_PARTS): Map<String, String> =
        names.mapNotNull { name -> find(id(slug, name))?.let { name to rect(it).toShortString() } }.toMap()

    /** The longest a key took to move something, in this test. */
    private var longest = 1_500L

    /** Runs [act] and waits up to 3 seconds for [read] to change; whether it did. */
    private fun moves(read: () -> Any, act: () -> Unit): Boolean {
        val before = read()
        val start = System.currentTimeMillis()
        act()
        while (System.currentTimeMillis() - start < 3_000) {
            if (read() != before) {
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

    /** All of the button [id] is in view: what is on the screen of a node is cut to its scroll view. */
    private fun wholeButton(id: String) = find(id)?.let { rect(it).height() >= dp(40) } ?: false

    private fun scrollsToTheEndAndBack(slug: String, where: String) {
        val start = places(slug)
        val seen = start.keys.toMutableSet()
        var presses = 0
        while (moves({ places(slug) }) { pageDown() }) { presses++; seen += places(slug).keys }
        assertTrue("$slug, focus on $where: Page Down moves the text", presses > 0)
        assertEquals("$slug, focus on $where: every part comes into view", (PARTS + MORE_PARTS).toSet(), seen)
        // The last part has 8 dp of room under it: cut off, it would end
        // where its scroll view ends.
        val last = rect(node(id(slug, "contact"))).bottom
        val end = rect(scrollers("ScrollView").last()).bottom
        assertTrue("$slug, focus on $where: all of the last part is in view: $last of $end", last <= end - dp(4))
        while (places(slug) != start && moves({ places(slug) }) { pageUp() }) Unit
        assertEquals("$slug, focus on $where: Page Up goes back to the start", start, places(slug))
        say("KEYS $slug, $where: Page Down $presses times to the end")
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
        tabTo("Back")
        val start = places(slug)
        for (part in PARTS) {
            tabTo(id(slug, "save-$part"))
            assertTrue("all of save-$part is in view", wholeButton(id(slug, "save-$part")))
        }
        assertNotEquals("Tab scrolled the box", start, places(slug))
        tabTo(id(slug, "continue"))
        // A new launch, focus on the box's first button: the scroll keys.
        open(slug, keys = true)
        tabTo("Back")
        tabTo(id(slug, "save-booking"))
        val seen = places(slug).keys.toMutableSet()
        val outside = { rect(node(id(slug, "continue"))).toShortString() }
        var presses = 0
        while (moves({ places(slug) }) { pageDown() }) { presses++; seen += places(slug).keys }
        assertTrue("Page Down moves the box", presses > 0)
        assertEquals("every part comes into view", PARTS.toSet(), seen)
        assertTrue("the end of the last part is in view", wholeButton(id(slug, "save-refunds")))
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
            assertTrue("the control: the page, with focus on Continue", moves(outside) { pageDown() })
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
        while (moves({ places(slug) }) { pageDown() }) Unit
        assertTrue("the button with focus is scrolled away", find(id(slug, "save-booking")) == null)
        for (part in PARTS.drop(1)) {
            tabTo(id(slug, "save-$part"))
            assertTrue("Tab: all of save-$part is in view", wholeButton(id(slug, "save-$part")))
        }
    }

    @Test
    fun shiftTabInTheBoxShowsWhatItReachesAfterTheScrollKeys() {
        val slug = "good-controls-inside"
        open(slug, keys = true)
        tabTo("Back")
        for (part in PARTS) tabTo(id(slug, "save-$part"))
        while (moves({ places(slug) }) { pageUp() }) Unit
        assertTrue("the button with focus is scrolled away", find(id(slug, "save-refunds")) == null)
        for (part in PARTS.reversed().drop(1)) {
            shiftTabTo(id(slug, "save-$part"))
            assertTrue("Shift+Tab: all of save-$part is in view", wholeButton(id(slug, "save-$part")))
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
        fun whole(boat: String) = find(id(CARDS, boat))?.let { Math.abs(rect(it).width() - dp(200)) <= dp(2) } ?: false
        val y = rect(node(id(CARDS, "alder"))).bottom + dp(40 - 8)
        assertTrue("the track is on the screen", y < device.displayHeight)
        tabTo("Back")
        val boats = if (back) BOATS.reversed() else BOATS
        for (boat in if (back) BOATS else BOATS.take(1)) tabTo(id(CARDS, boat))
        for (taps in 1..9) if (!moves(read) { device.click(if (back) row().left + dp(6) else row().right - dp(6), y) }) break
        assertTrue("the card with focus is scrolled away", find(id(CARDS, boats.first())) == null)
        // The first key after a touch only leaves touch mode.
        leaveTouchMode()
        for (boat in boats.drop(1)) {
            if (back) shiftTabTo(id(CARDS, boat)) else tabTo(id(CARDS, boat))
            assertTrue("${if (back) "Shift+Tab" else "Tab"}: all of $boat is in view", whole(boat))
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
            val card = rect(node(id(CARDS, boat)))
            assertTrue("$boat is wholly in view: $card", Math.abs(card.width() - dp(200)) <= dp(2))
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
        assertTrue("$taps taps reach the last card", find(id(CARDS, "hazel")) != null)
        val back = generateSequence(0) { it + 1 }.takeWhile { it < 9 && moves(read) { device.click(row().left + dp(6), y) } }.count()
        assertTrue("$back taps go back to the first card", find(id(CARDS, "alder")) != null)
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
