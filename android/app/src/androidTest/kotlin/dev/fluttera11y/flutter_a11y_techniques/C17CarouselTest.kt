// L3 (tree, swipe and keyboard) and L4 (TalkBack) for C17 Carousel on
// Android. Spec: docs/specs/C17-carousel.md.
//
// Which slide is shown is read from the slides' own nodes and from the line
// "Slide 2 of 5", and the two must agree. Every keyboard stop is named:
// after each key the test names the one node that reports isFocused, which
// follows Flutter's keyboard focus (docs/evidence/probes/i01/README.md).
// Keys are sent with `input`.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.util.Log
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val SLIDES = listOf(
    "Lentil soup" to "Red lentils and cumin. Ready in 30 minutes.",
    "Herb omelette" to "Three eggs and chives. Ready in 10 minutes.",
    "Bean chilli" to "Black beans and smoked paprika. Ready in 45 minutes.",
    "Tomato pasta" to "Cherry tomatoes and basil. Ready in 20 minutes.",
    "Apple crumble" to "Baked apples and oats. Ready in 50 minutes.",
)
private val GOOD = listOf("good-widgets", "good-material")

// How long TalkBack is given after each step of the walk.
private const val STEP_MILLIS = 6_000L

@RunWith(AndroidJUnit4::class)
class C17CarouselTest : TechniqueTest("C17") {

    /**
     * Opens [slug] and scrolls the page to its end, and not the slides: on
     * CI's 320 by 640 screen the carousel starts near the bottom. Then puts
     * the first slide back: when an example takes more than a second to come
     * up, [openExample] scrolls the first view that scrolls, which on a page
     * that fits is the carousel. How long it took, and the slide found, go to
     * the log under C17Start.
     */
    private fun open(slug: String) {
        val launched = System.currentTimeMillis()
        openExample(slug, By.res("c17-$slug-carousel"), settleMillis = 1_000)
        val opened = System.currentTimeMillis() - launched - 1_000
        for (i in 0 until 8) {
            val page = all().firstOrNull { it.isScrollable && holds(it, "c17-$slug-carousel") } ?: break
            if (!page.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
        }
        device.waitForIdle()
        if (slug == "bad-no-stop") return // Its slides change by themselves.
        fun first() = labels().any { it.startsWith(SLIDES[0].first) }
        val found = labels().filter { l -> SLIDES.any { l.startsWith(it.first) } || l.startsWith("Slide ") }
        Log.i("C17Start", "$slug: ${if (first()) "on its first slide" else "PUT BACK"}, found $found, open after $opened ms")
        for (i in 0 until 4) {
            if (first()) break
            nodesUnder(node("c17-$slug-carousel")).drop(1).first { it.isScrollable }
                .performAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)
            Thread.sleep(1_500)
        }
        assertTrue("$slug: opened on its first slide: ${labels()}", first())
    }

    private fun nodesUnder(root: AccessibilityNodeInfo?): List<AccessibilityNodeInfo> =
        if (root == null) emptyList() else listOf(root) + (0 until root.childCount).flatMap { nodesUnder(root.getChild(it)) }

    private fun holds(node: AccessibilityNodeInfo, id: String) =
        nodesUnder(node).drop(1).any { it.viewIdResourceName == id }

    private fun AccessibilityNodeInfo.label(): String =
        name().ifEmpty { text?.toString().orEmpty() }.ifEmpty { tooltipText?.toString().orEmpty() }

    private fun AccessibilityNodeInfo.bounds() = Rect().also { getBoundsInScreen(it) }

    private fun labels() = all().map { it.label() }.filter { it.isNotEmpty() }

    /** The one node with the label [text]. */
    private fun one(text: String): AccessibilityNodeInfo {
        val found = all().filter { it.label() == text }
        assertEquals("nodes labelled \"$text\"", 1, found.size)
        return found.single()
    }

    /** The names of the slides of which the tree has anything: the name, the text or the button. */
    private fun slides(): List<String> = labels().let { all ->
        SLIDES.filter { (name, text) -> all.any { it.startsWith(name) || it == text || it == "Save $name" } }.map { it.first }
    }

    private fun waitFor(what: String, expected: String, read: () -> String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && read() != expected) Thread.sleep(100)
        assertEquals(what, expected, read())
    }

    /** Slide [n] is in the tree, alone, and the line says so. */
    private fun expectSlide(what: String, slug: String, n: Int) {
        waitFor("$what: the slides in the tree", SLIDES[n - 1].first) { slides().joinToString() }
        waitFor("$what: the position", "Slide $n of 5") { node("c17-$slug-position").label() }
    }

    private fun press(name: String) {
        assertTrue("click $name", one(name).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        Thread.sleep(700)
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun focused() = all().filter { it.isFocused }.map { it.label() }.filter { it.isNotEmpty() }

    /** The label of the one node with keyboard focus, or "none". */
    private fun stop(): String {
        val on = focused()
        assertTrue("nodes with focus: $on", on.size <= 1)
        return on.firstOrNull() ?: "none"
    }

    /**
     * Presses Tab and returns the stop it goes to, waiting up to three
     * seconds for focus to leave the one it is on. The nodes are read one by
     * one, so a read made during the move can find focus on both: only that
     * pair is read again, and focus must then be on its second.
     */
    private fun tab(): String {
        val from = stop()
        key("TAB")
        val end = System.currentTimeMillis() + 3_000
        var to: String? = null
        while (true) {
            val on = focused()
            val late = System.currentTimeMillis() >= end
            if (on.size > 1) {
                val other = (on - from).singleOrNull()
                assertTrue("nodes with focus after Tab from $from: $on", !late && on.size == 2 && other != null && (to == null || to == other))
                to = other
            } else {
                val now = on.firstOrNull() ?: "none"
                if (to != null) assertEquals("focus after Tab from $from", to, now)
                // The first Tab can be used up leaving touch mode.
                if (now != from || late || from == "none") return now
            }
            Thread.sleep(200)
        }
    }

    private fun tabTo(name: String, max: Int = 10) {
        for (i in 0 until max) {
            if (stop() == name) return
            tab()
        }
        assertEquals("Tab to $name", name, stop())
    }

    /** One finger over 0.6 of the carousel's width, along the shown slide [n]'s title; [by] 1 to the next slide, -1 to the one before. */
    private fun swipe(n: Int, by: Int) {
        val y = one(SLIDES[n - 1].first).bounds().top + 20
        val w = device.displayWidth
        val (from, to) = if (by > 0) w * 8 / 10 to w * 2 / 10 else w * 2 / 10 to w * 8 / 10
        device.swipe(from, y, to, y, 20)
        Thread.sleep(1_500)
    }

    @Test
    fun theCarouselIsNamed_andHoldsTheButtonsThePositionAndOneNamedSlide() {
        for (slug in GOOD) {
            open(slug)
            val root = node("c17-$slug-carousel")
            assertEquals("$slug: the carousel's name", "Recipes of the week", root.label())
            val inside = nodesUnder(root).drop(1)
            for (name in listOf("Previous slide", "Next slide", "Save Lentil soup")) {
                assertEquals("$slug: $name", "android.widget.Button", inside.single { it.label() == name }.type())
            }
            assertEquals("$slug: live", View.ACCESSIBILITY_LIVE_REGION_POLITE, node("c17-$slug-position").liveRegion)
            val slide = inside.single { it.label() == SLIDES[0].first }
            fun said(nodes: List<AccessibilityNodeInfo>) = nodes.map { it.label() }.filter { it.isNotEmpty() }
            val held = listOf(SLIDES[0].second, "Save Lentil soup")
            assertEquals("$slug: in the slide", held, said(nodesUnder(slide).drop(1)))
            assertEquals("$slug: in the carousel",
                listOf("Previous slide", "Next slide", "Slide 1 of 5", SLIDES[0].first) + held, said(inside))
            // What has no label is no control.
            val unnamed = inside.filter { it.label().isEmpty() && (it.isClickable || it.isCheckable) }
            assertEquals("$slug: controls with no label", emptyList<String>(), unnamed.map { it.type() })
            assertFalse("$slug: the slide is a control", slide.isClickable)
            // FL-860. Written to fail when a role description is there.
            for (n in listOf(root, slide)) {
                val role = n.extras.getCharSequence("AccessibilityNodeInfo.roleDescription")
                assertEquals("$slug \"${n.label()}\": role description (FL-860)", null, role?.toString())
            }
            expectSlide(slug, slug, 1)
        }
    }

    @Test
    fun theButtonsGoThroughTheSlidesAndRound_andBack() {
        for (slug in GOOD) {
            open(slug)
            for (n in listOf(2, 3, 4, 5, 1, 2)) {
                press("Next slide")
                expectSlide("$slug: Next", slug, n)
            }
            for (n in listOf(1, 5, 4, 3, 2, 1, 5)) {
                press("Previous slide")
                expectSlide("$slug: Previous", slug, n)
            }
            press("Save Apple crumble")
            waitFor("$slug: saved", "Saved: Apple crumble") { node("c17-$slug-saved").label() }
        }
    }

    @Test
    fun aSwipeChangesTheSlide_toTheLast() {
        for (slug in GOOD + "bad-swipe-only") {
            open(slug)
            for (n in 1..4) {
                swipe(n, 1)
                expectSlide("$slug: swipe from $n", slug, n + 1)
            }
            swipe(5, -1)
            expectSlide("$slug: swipe back", slug, 4)
        }
    }

    /** The scroll actions of the slides' node. */
    @Test
    fun aScreenReadersScrollChangesTheSlide() {
        for (slug in GOOD) {
            open(slug)
            // A slide's own scroll view, deeper, has nothing to scroll here.
            fun view() = nodesUnder(node("c17-$slug-carousel")).drop(1).first { it.isScrollable }
            assertTrue("$slug: scroll", view().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
            Thread.sleep(1_500)
            expectSlide("$slug: scrolled forward", slug, 2)
            assertTrue("$slug: scroll back", view().performAction(AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD))
            Thread.sleep(1_500)
            expectSlide("$slug: scrolled back", slug, 1)
        }
    }

    @Test
    fun tabReachesTheButtonsAndTheShownSlide_andEnterKeepsFocus() {
        for (slug in GOOD) {
            open(slug)
            // The whole round, each stop by its name: no slide out of view.
            tabTo("Back")
            assertEquals("$slug: after Back", "Previous slide", tab())
            assertEquals("$slug: after Previous", "Next slide", tab())
            for (n in listOf(2, 3)) {
                key("ENTER")
                expectSlide("$slug: Enter", slug, n)
                assertEquals("$slug: focus after Enter", "Next slide", stop())
            }
            assertEquals("$slug: after Next", "Save Bean chilli", tab())
            key("ENTER")
            waitFor("$slug: saved", "Saved: Bean chilli") { node("c17-$slug-saved").label() }
            tab()
            waitFor("$slug: after Save", "Back") { stop() }
            expectSlide("$slug: after the round", slug, 3)
        }
    }

    private fun shell(command: String) = device.executeShellCommand(command).trim()

    /**
     * Runs [body] with the device's transitions on, and puts the setting
     * back. CI's emulator turns them off, which tells the app to reduce
     * motion, and the example then stands still.
     */
    private fun withTransitions(body: () -> Unit) {
        val scale = "global transition_animation_scale"
        val before = shell("settings get $scale")
        try {
            shell("settings put $scale 1.0")
            assertEquals("transitions on", "1.0", shell("settings get $scale"))
            body()
        } finally {
            shell(if (before == "null") "settings delete $scale" else "settings put $scale $before")
            assertEquals("transitions put back", before, shell("settings get $scale"))
        }
    }

    @Test
    fun badNoStop_theSlideChangesWithFocusOnAButton() {
        val slug = "bad-no-stop"
        withTransitions {
            open(slug)
            tabTo("Next slide")
            val seen = mutableSetOf<String>()
            val end = System.currentTimeMillis() + 13_000
            while (System.currentTimeMillis() < end) {
                seen += node("c17-$slug-position").label()
                Thread.sleep(500)
            }
            assertTrue("positions seen: $seen", seen.size >= 3)
            assertEquals("focus", "Next slide", stop())
            open("good-widgets")
            Thread.sleep(9_000)
            expectSlide("the control", "good-widgets", 1)
        }
    }

    @Test
    fun badSwipeOnly_noButtonAndNoKeyChangesTheSlide() {
        val slug = "bad-swipe-only"
        open(slug)
        assertEquals(listOf("Save Lentil soup"), buttons().map { it.label() })
        tabTo("Save Lentil soup")
        for (k in listOf("DPAD_RIGHT", "DPAD_DOWN", "PAGE_DOWN", "MOVE_END")) {
            key(k)
            expectSlide("$slug: $k", slug, 1)
        }
    }

    @Test
    fun badDotsOnly_nothingSaysWhichSlide() {
        open("bad-dots-only")
        for (n in 1..3) {
            waitFor("the slide", SLIDES[n - 1].first) { slides().joinToString() }
            assertTrue("labels: ${labels()}", labels().none { Regex("\\d of \\d|Slide \\d|Tab \\d").containsMatchIn(it) })
            press("Next slide")
        }
    }

    @Test
    fun badTappableSlides_theSlideHasAClickActionThatDoesNothing() {
        open("bad-tappable-slides")
        val slide = all().single { it.label().startsWith("Lentil soup") }
        assertTrue("click action", slide.hasClickAction())
        tabTo(slide.label())
        val before = labels()
        assertTrue(slide.performAction(AccessibilityNodeInfo.ACTION_CLICK))
        // A slide is changed, and said, within a second: nothing comes late.
        Thread.sleep(3_000)
        assertEquals("after the click", before, labels())
        // The control: the same action on Next slide changes the slide.
        press("Next slide")
        waitFor("after Next: the position", "Slide 2 of 5") { node("c17-bad-tappable-slides-position").label() }
        waitFor("after Next: the slide", "true") { "${labels().any { it.startsWith("Herb omelette") }}" }
        open("good-material")
        assertFalse("good-material: click action", one("Lentil soup").hasClickAction())
    }

    // ---- L4 ----

    /** The one node [match] accepts, in whichever window holds the example: with TalkBack on, the active window can be another. */
    private fun anywhere(what: String, match: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            for (root in listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }) {
                nodesUnder(root).firstOrNull(match)?.let { return it }
            }
            if (System.currentTimeMillis() > end) throw AssertionError("no window has \"$what\"")
            Thread.sleep(200)
        }
    }

    private fun labelled(text: String) = anywhere(text) { it.label() == text }

    /** The label of the node with TalkBack's focus, or "none". */
    private fun talkBackOn(): String =
        automation.windows.flatMap { nodesUnder(it.root) }.firstOrNull { it.isAccessibilityFocused }?.label() ?: "none"

    /**
     * L4. TalkBack's focus is put on the carousel and on Next slide; its
     * click action is performed, as a double tap does, with TalkBack's focus
     * left there; then TalkBack's focus is put on the new slide and what it
     * holds. Every step is recorded before anything fails.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val failures = mutableListOf<String>()
        fun step(marker: String, action: () -> Unit) {
            Log.i(talkBackTag, "FOCUS c17-$marker")
            action()
            Thread.sleep(STEP_MILLIS)
        }
        fun check(what: String, expected: String, actual: String) {
            if (expected != actual) failures += "$what: expected \"$expected\", was \"$actual\""
        }
        val (name, text) = SLIDES[1]
        for (slug in GOOD + listOf("bad-dots-only", "bad-swipe-only", "bad-tappable-slides")) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "c17-$slug-carousel" }
            Thread.sleep(8_000)
            fun on(what: String, find: () -> AccessibilityNodeInfo) = step("$slug-$what") { talkBackFocus(what, find) }
            if (slug in GOOD) on("carousel") { nodeInAnyWindow("c17-$slug-carousel") }
            if (slug == "bad-swipe-only") {
                on("position") { nodeInAnyWindow("c17-$slug-position") }
                on("slide") { labelled(SLIDES[0].first) }
            } else {
                on("next") { labelled("Next slide") }
            }
            if (slug in GOOD || slug == "bad-dots-only") {
                step("$slug-click") {
                    assertTrue("click Next slide", labelled("Next slide").performAction(AccessibilityNodeInfo.ACTION_CLICK))
                }
                check("$slug: TalkBack's focus after the click", "Next slide", talkBackOn())
                on("slide") { labelled(name) }
            }
            if (slug in GOOD) {
                check("$slug: the position", "Slide 2 of 5", nodeInAnyWindow("c17-$slug-position").label())
                on("text") { labelled(text) }
                on("save") { labelled("Save $name") }
            }
            if (slug == "bad-tappable-slides") {
                on("slide") { anywhere("Lentil soup") { it.label().startsWith("Lentil soup") } }
            }
            Log.i(talkBackTag, "END $slug")
        }
        assertTrue(failures.joinToString("\n"), failures.isEmpty())
    }
}
