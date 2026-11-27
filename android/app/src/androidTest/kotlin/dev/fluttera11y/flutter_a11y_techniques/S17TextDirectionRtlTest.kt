// L3 (tree) and L4 (TalkBack walk) for S17 Text direction and RTL layout on
// Android. Spec: docs/specs/S17-text-direction-rtl.md.
//
// The order TalkBack moves in is the order of the nodes in the tree, which
// Flutter writes in its own reading order (S11's probe measured TalkBack
// following it, and S17's probe did again in a right-to-left layout). The
// steps and the number are found by their names, the buttons by their test
// identifiers. Keys come from a keyboard registered with the shell's
// `uinput` tool, as in V14 and S11, so that Shift+Tab is a real Shift and
// Tab, and TalkBack's own "next" (Search and Right) can be pressed.
package dev.fluttera11y.flutter_a11y_techniques

import android.app.UiAutomation
import android.graphics.Rect
import android.os.ParcelFileDescriptor
import android.text.Spanned
import android.text.style.LocaleSpan
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/**
 * A USB keyboard registered with the shell's `uinput` tool for as long as
 * the session is open, as V14's and S11's tests register one: its keys
 * reach the app through the kernel, as a real keyboard's do. Closing it
 * removes the device.
 */
private class S17Keyboard(automation: UiAutomation, dumpsys: () -> String) : AutoCloseable {
    private val fds: Array<ParcelFileDescriptor> = automation.executeShellCommandRw("uinput -")
    private val stdin = ParcelFileDescriptor.AutoCloseOutputStream(fds[1])

    init {
        send("""{"id":1,"command":"register","name":"$NAME","vid":4660,"pid":22161,"bus":"usb",""" +
            """"configuration":[{"type":"UI_SET_EVBIT","data":["EV_KEY","EV_SYN"]},""" +
            """{"type":"UI_SET_KEYBIT","data":["KEY_TAB","KEY_SPACE","KEY_ENTER","KEY_LEFTSHIFT",""" +
            """"KEY_LEFTMETA","KEY_RIGHT","KEY_LEFT"]}]}""")
        // Android has to have configured the device before its keys count.
        val end = System.currentTimeMillis() + 10_000
        while (!dumpsys().contains(NAME)) {
            if (System.currentTimeMillis() > end) throw AssertionError("the uinput keyboard was not registered")
            Thread.sleep(200)
        }
        Thread.sleep(1_000)
    }

    private fun send(json: String) {
        stdin.write((json + "\n").toByteArray())
        stdin.flush()
    }

    /** Presses [keys] down in order, then lets them go in reverse order: KEY_LEFTSHIFT, KEY_TAB. */
    fun press(vararg keys: String) {
        val down = keys.joinToString(",") { "\"EV_KEY\",\"$it\",1,\"EV_SYN\",\"SYN_REPORT\",0" }
        val up = keys.reversed().joinToString(",") { "\"EV_KEY\",\"$it\",0,\"EV_SYN\",\"SYN_REPORT\",0" }
        send("""{"id":1,"command":"inject","events":[$down,$up]}""")
    }

    override fun close() {
        stdin.close()
        ParcelFileDescriptor.AutoCloseInputStream(fds[0]).use { it.readBytes() }
    }

    companion object {
        const val NAME = "S17 test keyboard"
    }
}

/** 1 choose, 2 pay, 3 collect: meant to be read in this order. */
private val STEPS = listOf("١ اختر", "٢ ادفع", "٣ استلم")
private const val PREVIOUS = "السابق"
private const val NEXT = "التالي"
private const val HELP_TEXT = "للمساعدة اتصل على"
private const val PHONE = "+1 555 0100"
private val COUNTS = listOf("Previous: 0", "Next: 0")

/** The note above every example with the Arabic override (FL-360, S16). */
private const val NOTE = "Once opened, the app is marked as Arabic until restarted."

/** The order meant: the steps 1, 2, 3, "Previous", "Next", then the counts. */
private val MEANT = STEPS + listOf("$PREVIOUS | button", "$NEXT | button") + COUNTS

private val PAGERS = listOf("good-locale", "bad-directionality-only", "bad-fixed-direction")

/**
 * The orders measured on the local emulator and at CI's size, the same at
 * both. Every example with the Arabic override starts with its note;
 * bad-directionality-only has none.
 */
private val ORDERS = mapOf(
    "good-locale" to listOf(NOTE) + MEANT,
    "bad-directionality-only" to STEPS.reversed() + listOf("$NEXT | button", "$PREVIOUS | button") + COUNTS,
    "bad-fixed-direction" to listOf(NOTE) + STEPS.reversed() + listOf("$PREVIOUS | button", "$NEXT | button") + COUNTS,
    "good-number" to listOf(NOTE, HELP_TEXT, PHONE),
    "bad-number-mixed" to listOf(NOTE, "$HELP_TEXT $PHONE"),
)

@RunWith(AndroidJUnit4::class)
class S17TextDirectionRtlTest : TechniqueTest("S17") {
    private var keyboard: S17Keyboard? = null

    private fun keys(): S17Keyboard =
        keyboard ?: S17Keyboard(automation) { device.executeShellCommand("dumpsys input") }.also { keyboard = it }

    @After
    fun removeKeyboard() {
        keyboard?.close()
        keyboard = null
    }

    /** Waits for the example's own title. */
    private fun open(slug: String) = openExample(slug, By.desc(s17Titles.getValue(slug)), settleMillis = 500)

    private fun id(slug: String, name: String) = "s17-$slug-$name"

    private fun describe(n: AccessibilityNodeInfo): String = listOfNotNull(
        n.name(),
        if (n.type() == "android.widget.Button") "button" else null,
    ).joinToString(" | ")

    /**
     * The example's named nodes after the "Example" heading, in the tree's
     * order, to the end of the screen: the order TalkBack moves in. A node
     * out of view is not in the tree, so the screen is read from the top and
     * then scrolled a step at a time until [last] is in the tree; each node
     * is kept once, in the order first seen. Two nodes with the same name,
     * class, and identifier would count as one; no example has two.
     */
    private fun readingOrder(last: (AccessibilityNodeInfo) -> Boolean): List<String> {
        val nodes = mutableListOf<AccessibilityNodeInfo>()
        val seen = mutableSetOf<String>()
        for (step in 0 until 8) {
            for (n in all()) {
                if (seen.add("${n.name()}|${n.type()}|${n.viewIdResourceName}")) nodes.add(n)
            }
            if (nodes.any(last)) break
            val view = all().firstOrNull { it.isScrollable } ?: break
            if (!view.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
        }
        val start = nodes.indexOfFirst { it.name() == "Example" }
        assertTrue("the Example heading", start >= 0)
        assertTrue("the end of the example", nodes.any(last))
        return nodes.subList(start + 1, nodes.size).filter { it.name().isNotEmpty() }.map(::describe)
    }

    private fun pagerOrder(slug: String) = readingOrder { it.viewIdResourceName == id(slug, "next-count") }

    private fun left(name: String): Int = Rect().also { named(name).getBoundsInScreen(it) }.left

    /**
     * The control with keyboard focus: "back", "previous", "next", or "none".
     * A focused node with neither a name nor an identifier is not a control
     * and is left out; Flutter gives some nodes an empty identifier (S06),
     * which counts as none. At CI's 320 by 640 one such node was focused
     * beside the button (docs/evidence/probes/s17/android_320x640_round2_fail.txt).
     */
    private fun stop(slug: String): String {
        val focused = all().filter { it.isFocused && (!it.viewIdResourceName.isNullOrEmpty() || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val nodeId = node.viewIdResourceName.orEmpty()
        return if (nodeId.startsWith("s17-$slug-")) nodeId.removePrefix("s17-$slug-") else "other: $nodeId ${node.name()}"
    }

    /**
     * Presses Tab (or Shift+Tab) once and waits up to 3 seconds for focus to
     * settle on a stop other than [from]; the key is sent once and never
     * again.
     */
    private fun tab(slug: String, from: String, shift: Boolean = false): String {
        if (shift) keys().press("KEY_LEFTSHIFT", "KEY_TAB") else keys().press("KEY_TAB")
        val end = System.currentTimeMillis() + 3_000
        var now = stop(slug)
        while (now == from && System.currentTimeMillis() < end) {
            Thread.sleep(100)
            now = stop(slug)
        }
        return now
    }

    private fun walk(slug: String, n: Int, shift: Boolean = false): List<String> {
        val stops = mutableListOf<String>()
        var at = stop(slug)
        for (i in 0 until n) {
            at = tab(slug, at, shift)
            stops.add(at)
        }
        return stops
    }

    /** The number a count shows: 2 for "Next: 2". */
    private fun countOf(slug: String, name: String): Int = revealed(id(slug, name)).name().substringAfter(": ").toInt()

    private fun counts(slug: String) =
        mapOf("previous" to countOf(slug, "previous-count"), "next" to countOf(slug, "next-count"))

    /** Waits up to 5 seconds for the counts to be [expected]. */
    private fun waitForCounts(what: String, slug: String, expected: Map<String, Int>) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && counts(slug) != expected) Thread.sleep(100)
        assertEquals(what, expected, counts(slug))
    }

    /** The locales of the LocaleSpans on a node's name, "none" for none. */
    private fun locales(n: AccessibilityNodeInfo): String {
        val text = n.contentDescription
        if (text !is Spanned) return "none"
        val spans = text.getSpans(0, text.length, LocaleSpan::class.java)
        return if (spans.isEmpty()) "none" else spans.joinToString(",") { it.locales.toLanguageTags() }
    }

    @Test
    fun goodLocaleIsMirroredAndReadRightToLeft() {
        open("good-locale")
        assertEquals(ORDERS.getValue("good-locale"), pagerOrder("good-locale"))
        assertTrue("step 1 right of step 2", left(STEPS[0]) > left(STEPS[1]))
        assertTrue("step 2 right of step 3", left(STEPS[1]) > left(STEPS[2]))
        assertTrue("Previous right of Next", left(PREVIOUS) > left(NEXT))
    }

    /** FL-370: mirrored, but read from the left. */
    @Test
    fun badDirectionalityOnlyIsMirroredButReadLeftToRight() {
        open("bad-directionality-only")
        val read = pagerOrder("bad-directionality-only")
        assertEquals(ORDERS.getValue("bad-directionality-only"), read)
        assertNotEquals(MEANT, read)
        assertTrue("step 1 right of step 2", left(STEPS[0]) > left(STEPS[1]))
        assertTrue("Previous right of Next", left(PREVIOUS) > left(NEXT))
    }

    @Test
    fun badFixedDirectionDrawsStepOneOnTheLeftAndReadsItLast() {
        open("bad-fixed-direction")
        assertEquals(ORDERS.getValue("bad-fixed-direction"), pagerOrder("bad-fixed-direction"))
        assertTrue("step 1 left of step 2", left(STEPS[0]) < left(STEPS[1]))
        assertTrue("step 2 left of step 3", left(STEPS[1]) < left(STEPS[2]))
        assertTrue("Previous right of Next", left(PREVIOUS) > left(NEXT))
    }

    /**
     * The tree holds the text in its logical order; how it is drawn is not
     * in the tree (the widget tests and the probe's screenshots show it).
     */
    @Test
    fun theNumberIsANodeOfItsOwnInGoodNumberAndPartOfTheTextInBadNumberMixed() {
        open("good-number")
        assertEquals(ORDERS.getValue("good-number"), readingOrder { it.name() == PHONE })
        assertTrue("the number right after the text", left(PHONE) < left(HELP_TEXT))
        open("bad-number-mixed")
        assertEquals(ORDERS.getValue("bad-number-mixed"), readingOrder { it.name() == "$HELP_TEXT $PHONE" })
        assertTrue("no node is the number alone", all().none { it.name() == PHONE })
    }

    /**
     * The Arabic part of good-locale is given its locale, and (S16's FL-360) so is
     * the English text of the screen round it: the "Example" heading. The
     * control, a fresh launch of bad-directionality-only, which has no
     * override, gives the heading no Arabic.
     */
    @Test
    fun theOverrideGivesItsLocaleToTheWholeScreen() {
        open("bad-directionality-only")
        val englishFirst = locales(all().first { it.name() == "Example" })
        assertTrue("before any override, the Example heading: $englishFirst", !englishFirst.contains("ar"))
        open("good-locale")
        assertEquals("a step", "ar", locales(named(STEPS[0])))
        assertEquals("the Example heading, English text", "ar", locales(all().first { it.name() == "Example" }))
    }

    /**
     * Tab from the screen as it opens, round to Back, and Shift+Tab the same
     * backwards: in every pager the buttons are reached "Previous" first, which
     * in bad-directionality-only is the other way round from its reading
     * order (FL-370). The first key can be taken leaving touch mode, so the
     * walk starts by reaching Back.
     */
    @Test
    fun tabGoesRightToLeftInEveryPagerAndShiftTabGoesBack() {
        for (slug in PAGERS) {
            open(slug)
            var at = stop(slug)
            for (i in 0 until 3) {
                if (at == "back") break
                at = tab(slug, at)
            }
            assertEquals("$slug: Tab reaches Back first", "back", at)
            assertEquals(slug, listOf("previous", "next", "back"), walk(slug, 3))
            assertEquals("$slug Shift+Tab", listOf("next", "previous", "back"), walk(slug, 3, shift = true))
        }
    }

    @Test
    fun eachButtonIsActivatedAloneByTheClickActionATapAndTabThenEnterOrSpace() {
        for (slug in PAGERS) {
            for ((name, other) in listOf("previous" to "next", "next" to "previous")) {
                val one = mapOf(name to 1, other to 0)
                // The click action: what TalkBack's double tap performs.
                open(slug)
                waitForCounts("$slug before", slug, mapOf("previous" to 0, "next" to 0))
                assertTrue("$slug $name click", node(id(slug, name)).performAction(AccessibilityNodeInfo.ACTION_CLICK))
                waitForCounts("$slug: the click action on $name", slug, one)
                // A tap at its centre.
                open(slug)
                val r = Rect().also { node(id(slug, name)).getBoundsInScreen(it) }
                device.click(r.centerX(), r.centerY())
                waitForCounts("$slug: a tap on $name", slug, one)
                // Tab to it, then Enter, then (from a fresh open) Space.
                for (key in listOf("KEY_ENTER", "KEY_SPACE")) {
                    open(slug)
                    var at = stop(slug)
                    for (i in 0 until 6) {
                        if (at == name) break
                        at = tab(slug, at)
                    }
                    assertEquals("$slug: Tab reaches $name", name, at)
                    keys().press(key)
                    waitForCounts("$slug: Tab then $key on $name", slug, one)
                }
            }
        }
    }

    /**
     * L4. Puts TalkBack's focus on the "Example" heading and moves it with
     * TalkBack's own "next" key, Search (Meta) and Right on the registered
     * keyboard, logging a marker before each move, to the end of the
     * example; tool/talkback.py reads what was said after each marker, and
     * so the order TalkBack moved in. Skipped unless TalkBack is running.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        keys()
        for ((slug, stops) in TALKBACK_STOPS) {
            open(slug)
            // Let TalkBack finish announcing the new screen first.
            Thread.sleep(8_000)
            talkBackFocus("the Example heading of $slug") { all().first { it.name() == "Example" } }
            Thread.sleep(3_000)
            for (n in 1..stops) {
                android.util.Log.i(talkBackTag, "FOCUS s17-$slug-$n")
                keys().press("KEY_LEFTMETA", "KEY_RIGHT")
                // Long enough for TalkBack's usage hint after a button,
                // which it gives a moment after the button's name.
                Thread.sleep(5_000)
            }
            android.util.Log.i(talkBackTag, "END $slug")
        }
    }
}

/**
 * How many presses of "next" each TalkBack walk makes after the Example
 * heading, one per part; tool/techniques/s17_text_direction_rtl.py says
 * what each must be.
 */
private val TALKBACK_STOPS = mapOf(
    "good-locale" to 8,
    "good-number" to 3,
    "bad-directionality-only" to 7,
    "bad-fixed-direction" to 8,
    "bad-number-mixed" to 2,
)

/** Each example's title, as the app shows it in the app bar. */
private val s17Titles = mapOf(
    "good-locale" to "Steps in an Arabic locale",
    "good-number" to "A number kept left to right",
    "bad-directionality-only" to "Right to left with Directionality alone",
    "bad-fixed-direction" to "Steps fixed left to right",
    "bad-number-mixed" to "A number inside Arabic text",
)
