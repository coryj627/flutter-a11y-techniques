// L3 (tree and pixels) and L4 (TalkBack walk) for V09 Reduced motion and
// animation control on Android. Spec: docs/specs/V09-reduced-motion.md.
//
// Motion is judged from screenshots over time, never from one: a region's
// pixels (the van's track, or the light's status row) are fingerprinted in
// a series of screenshots spaced irregularly, so that a cycle cannot alias
// with the spacing; "moves" needs several different fingerprints, "still"
// needs every one the same for longer than a whole cycle of the van. Before
// any screenshot is read, the page's own colour (the light theme's surface,
// #FBF8FF) is waited for beside the region, so a frame not drawn yet is
// never read; a region that is not wholly inside the screenshot is refused,
// never clipped; every screenshot's bitmap is recycled.
//
// Android asks for less motion through its three animation scales: "Remove
// animations" sets all three to 0 (V12's probe), and the engine reports
// disableAnimations when the transition scale is 0 (V09's probe,
// docs/evidence/probes/v09/). CI's runner sets all three to 0, so every
// test here starts from its own baseline: each scale and night mode read
// first, set to 1.0 and "no" and checked, and put back afterwards, checked,
// whatever the test found (withV09Baseline). A scale changed inside a test
// is set from the shell and read back. That the app was told is witnessed
// on the same screen by good-pause's button, which is named for what it
// will do ("Play animation" when paused), and by the motion itself.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val V09_TAG = "V09TEST"

/** The three animation scales that Android's "Remove animations" sets to 0. */
private val V09_SCALES = listOf("transition_animation_scale", "window_animation_scale", "animator_duration_scale")

/** The app's page colour in light appearance (Material 3's surface for the app's seed). */
private const val V09_LIGHT_PAGE = 0xFBF8FF

/** Each example's title, as the app shows it in the app bar. */
private val V09_TITLES = mapOf(
    "good-pause" to "Animation with a pause button",
    "good-blink" to "Light that blinks once a second",
    "bad-no-pause" to "Animation with no pause",
    "bad-ignores-setting" to "Animation that ignores the setting",
    "bad-fast-flash" to "Light that flashes fast",
)

/** The examples whose motion is a van on a track; the rest are blinking lights. */
private val V09_VANS = listOf("good-pause", "bad-no-pause", "bad-ignores-setting")

/** The examples that stop for the platform's request for less motion. */
private val V09_FOLLOWING = listOf("good-pause", "good-blink", "bad-no-pause", "bad-fast-flash")

/** The region whose pixels show [slug]'s motion: its track, or its status row with the light. */
private fun v09Region(slug: String) = if (slug in V09_VANS) "v09-$slug-track" else "v09-$slug-status"

/** What [slug]'s button pauses: the van's animation or the light's blinking. */
private fun v09What(slug: String) = if (slug in V09_VANS) "animation" else "blinking"

/**
 * The gaps between screenshots, in milliseconds, used in turn: irregular,
 * so that neither the van's cycle (4 s) nor a light's (1 s, 250 ms) can
 * line up with them and look still. A screenshot itself takes more time.
 */
private val V09_GAPS = longArrayOf(170, 230, 150, 210, 190, 260, 140, 200, 180, 240)

/** A screenshot's pixels as 0xRRGGBB. A read outside it throws. */
internal class V09Shot(val width: Int, val height: Int, private val px: IntArray) {
    init {
        require(width > 0 && height > 0 && px.size == width * height) { "a screenshot of ${width}x$height with ${px.size} pixels" }
    }

    fun at(x: Int, y: Int): Int {
        if (x < 0 || y < 0 || x >= width || y >= height) {
            throw IllegalArgumentException("pixel ($x, $y) is outside the ${width}x$height screenshot")
        }
        return px[y * width + x] and 0xFFFFFF
    }

    companion object {
        /** The pixels of [b], which must be ARGB_8888: any other config throws, never read another way. */
        fun of(b: Bitmap): V09Shot {
            require(b.config == Bitmap.Config.ARGB_8888) { "a screenshot bitmap of config ${b.config}, not ARGB_8888" }
            return V09Shot(b.width, b.height, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })
        }
    }
}

/** Refuses [r] unless it lies wholly inside [s] and is not empty: never clipped. */
private fun v09Inside(s: V09Shot, r: Rect) =
    require(r.left >= 0 && r.top >= 0 && r.right <= s.width && r.bottom <= s.height && r.left < r.right && r.top < r.bottom) {
        "rect $r is outside the ${s.width}x${s.height} screenshot, or empty"
    }

/** A fingerprint of every pixel of [r], which must lie inside the screenshot. */
private fun v09Fingerprint(s: V09Shot, r: Rect): Long {
    v09Inside(s, r)
    var h = 1125899906842597L
    for (y in r.top until r.bottom) for (x in r.left until r.right) h = 31 * h + s.at(x, y)
    return h
}

/** The commonest colour of [r], which must lie inside the screenshot. */
private fun v09Commonest(s: V09Shot, r: Rect): Int {
    v09Inside(s, r)
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most || (n == most && c < colour)) { colour = c; most = n }
    return colour
}

/** How many fingerprints of [prints] differ from the one before. */
private fun v09Changes(prints: List<Long>) = prints.zipWithNext().count { (a, b) -> a != b }

/**
 * Whether [prints] show motion: at least three different fingerprints, and
 * at least half of the steps a change. A light that blinks is the same at
 * its two ends, and the fast light's cycle (250 ms) is close to the
 * screenshots' spacing, so that ten screenshots of it gave only three
 * different prints in a Chromium run (2026-12-04): different fingerprints
 * alone are not asked to be many.
 */
private fun v09Moves(prints: List<Long>) = prints.toSet().size >= 3 && v09Changes(prints) * 2 >= prints.size - 1

private fun v09Hex(c: Int) = String.format("#%06X", c and 0xFFFFFF)

@RunWith(AndroidJUnit4::class)
class V09ReducedMotionTest : TechniqueTest("V09") {
    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    /** Sets the global setting [name] to [value] and checks it reads so. */
    private fun put(name: String, value: String) {
        shell("settings put global $name $value")
        assertEquals("$name set", value, shell("settings get global $name"))
    }

    private fun scales(value: String) {
        for (s in V09_SCALES) put(s, value)
    }

    /**
     * Runs [body] from a checked baseline: the three animation scales and
     * night mode read and kept first, then set to 1.0 and "no" and checked.
     * Afterwards, however [body] ends, each is put back to what it was
     * (deleted if it was not set) and checked; a failure there is added to
     * the test's own failure, not lost.
     */
    private fun withV09Baseline(body: () -> Unit) {
        val original = V09_SCALES.associateWith { shell("settings get global $it") }
        val night = shell("cmd uimode night").substringAfter(":").trim()
        Log.i(V09_TAG, "android settings before: $original, night $night")
        var failure: Throwable? = null
        try {
            scales("1.0")
            shell("cmd uimode night no")
            assertEquals("night mode set", "Night mode: no", shell("cmd uimode night"))
            body()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            val back = try {
                for ((name, value) in original) {
                    if (value == "null") shell("settings delete global $name") else shell("settings put global $name $value")
                }
                shell("cmd uimode night $night")
                for ((name, value) in original) assertEquals("$name put back", value, shell("settings get global $name"))
                assertEquals("night mode put back", "Night mode: $night", shell("cmd uimode night"))
                Log.i(V09_TAG, "android settings put back: ${V09_SCALES.associateWith { shell("settings get global $it") }}")
                null
            } catch (e: Throwable) { e }
            if (back != null) {
                val f = failure
                if (f == null) throw back else f.addSuppressed(back)
            }
        }
    }

    // --- Opening and reading ---------------------------------------------------

    /**
     * The app's nodes, depth first, from the app's own window: with TalkBack
     * running, a system dialog can be the active window over the app.
     */
    private fun app(): List<AccessibilityNodeInfo> {
        val pkg = inst.targetContext.packageName
        val root = automation.windows.mapNotNull { it.root }.firstOrNull { it.packageName == pkg }
            ?: automation.rootInActiveWindow
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun collect(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) collect(n.getChild(i))
        }
        collect(root)
        return out
    }

    /**
     * Opens the example [slug], waiting for its title in any window, and
     * scrolls the page to its end, as a person scrolls down to the example.
     * The example moves and never settles, so the app is not waited on to
     * be idle; it is given a second to draw.
     */
    private fun open(slug: String) {
        openExampleInAnyWindow(slug) { it.name() == V09_TITLES.getValue(slug) }
        Thread.sleep(500)
        for (i in 0 until 8) {
            val p = app().firstOrNull { it.isScrollable } ?: break
            if (!p.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD)) break
            Thread.sleep(500)
        }
        Thread.sleep(1_000)
    }

    /** The app's node with the test identifier [id], waiting up to five seconds. */
    private fun nodeNow(id: String): AccessibilityNodeInfo {
        val end = System.currentTimeMillis() + 5_000
        while (true) {
            app().firstOrNull { it.viewIdResourceName == id }?.let { return it }
            if (System.currentTimeMillis() > end) return node(id)
            Thread.sleep(200)
        }
    }

    private fun bounds(id: String): Rect = Rect().also { nodeNow(id).getBoundsInScreen(it) }

    /** The name of [slug]'s button: "Pause animation", "Play blinking". */
    private fun buttonName(slug: String) = nodeNow("v09-$slug-button").name()

    /** Waits up to eight seconds for [slug]'s button to be named [want]. */
    private fun expectButton(slug: String, want: String) {
        val end = System.currentTimeMillis() + 8_000
        var seen = ""
        while (System.currentTimeMillis() < end) {
            seen = try { buttonName(slug) } catch (e: AssertionError) { "(no node: ${e.message})" }
            if (seen == want) return
            Thread.sleep(200)
        }
        assertEquals("$slug's button", want, seen)
    }

    private fun press(slug: String) =
        assertTrue("$slug's button pressed", nodeNow("v09-$slug-button").performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** A screenshot's pixels; the bitmap is recycled once they are copied. */
    private fun shotNow(): V09Shot {
        val b = automation.takeScreenshot()!!
        val readable = if (b.config == Bitmap.Config.HARDWARE) b.copy(Bitmap.Config.ARGB_8888, false) else b
        try {
            return V09Shot.of(readable)
        } finally {
            if (readable !== b) readable.recycle()
            b.recycle()
        }
    }

    /**
     * The page's colour beside [r]: the commonest of the 8 columns at the
     * screen's left edge over [r]'s rows, where the app draws only its page.
     */
    private fun pageBeside(s: V09Shot, r: Rect) = v09Commonest(s, Rect(0, r.top, 8, r.bottom))

    /**
     * Waits up to ten seconds for a screenshot with the light page beside
     * [r], so that no frame not drawn yet (black, on CI's emulator) is read.
     */
    private fun waitForPage(r: Rect) {
        val end = System.currentTimeMillis() + 10_000
        var colour = -1
        while (System.currentTimeMillis() < end) {
            colour = pageBeside(shotNow(), r)
            if (colour == V09_LIGHT_PAGE) return
            Thread.sleep(250)
        }
        throw AssertionError("no frame with the light page ${v09Hex(V09_LIGHT_PAGE)} beside $r in ten seconds; last read ${v09Hex(colour)}")
    }

    /**
     * Fingerprints of [slug]'s region in screenshots taken one gap of
     * [V09_GAPS] apart, for at least [millis] and at least [count] of them;
     * the page's colour is checked beside the region in every one.
     */
    private fun samples(slug: String, millis: Long, count: Int): List<Long> {
        val r = bounds(v09Region(slug))
        waitForPage(r)
        val prints = mutableListOf<Long>()
        val start = System.currentTimeMillis()
        var i = 0
        while (prints.size < count || System.currentTimeMillis() - start < millis) {
            val s = shotNow()
            assertEquals("$slug: the page beside the region", v09Hex(V09_LIGHT_PAGE), v09Hex(pageBeside(s, r)))
            prints.add(v09Fingerprint(s, r))
            Thread.sleep(V09_GAPS[i++ % V09_GAPS.size])
        }
        Log.i(V09_TAG, "android $slug over ${System.currentTimeMillis() - start} ms: ${prints.size} screenshots of $r, ${prints.toSet().size} different, ${v09Changes(prints)} changes")
        return prints
    }

    /** [slug] moves: ten screenshots over at least two seconds. */
    private fun expectMoves(slug: String) {
        val prints = samples(slug, 2_000, 10)
        assertTrue("$slug moves: ${prints.toSet().size} different of ${prints.size}, ${v09Changes(prints)} changes", v09Moves(prints))
    }

    /**
     * [slug] is still: every screenshot the same for 5.5 s, longer than the
     * van's whole cycle. The first is taken a second after the call, so the
     * frame that a press or a setting asked for has been drawn; motion that
     * goes on is still seen, for the 5.5 s after.
     */
    private fun expectStill(slug: String) {
        Thread.sleep(1_000)
        val prints = samples(slug, 5_500, 20)
        val at = prints.zipWithNext().withIndex().filter { (_, p) -> p.first != p.second }.map { it.index + 1 }
        assertEquals("$slug is still: changes over ${prints.size} screenshots (at screenshots $at)", 0, v09Changes(prints))
    }

    // --- The measure -------------------------------------------------------------

    @Test
    fun theMotionMeasureSeesMotionAndRefusesARegionOutsideTheScreenshot() {
        val w = 6; val h = 4
        val r = Rect(1, 1, 5, 3)
        val base = IntArray(w * h) { 0xFBF8FF }
        val a = V09Shot(w, h, base)
        assertEquals("the same pixels, the same print", v09Fingerprint(a, r), v09Fingerprint(V09Shot(w, h, base.copyOf()), r))
        // One pixel inside the region changed, in each corner: another print.
        for ((x, y) in listOf(1 to 1, 4 to 1, 1 to 2, 4 to 2)) {
            val px = base.copyOf().also { it[y * w + x] = 0xFBF8FE }
            assertTrue("($x, $y) changed", v09Fingerprint(a, r) != v09Fingerprint(V09Shot(w, h, px), r))
        }
        // A pixel just outside the region changed: the same print.
        for ((x, y) in listOf(0 to 1, 5 to 1, 1 to 0, 1 to 3)) {
            val px = base.copyOf().also { it[y * w + x] = 0x000000 }
            assertEquals("($x, $y) is outside", v09Fingerprint(a, r), v09Fingerprint(V09Shot(w, h, px), r))
        }
        // Moves: three different and half the steps changes; still, and a
        // light that only alternates between two, are not.
        assertTrue(v09Moves(listOf(1L, 2, 3, 4, 5, 6, 7, 8, 9, 10)))
        assertTrue(v09Moves(listOf(1L, 2, 3, 4, 1, 2, 3, 4, 1, 2)))
        assertTrue("still", !v09Moves(List(10) { 7L }))
        assertTrue("two states", !v09Moves(listOf(1L, 2, 1, 2, 1, 2, 1, 2, 1, 2)))
        assertTrue("three prints, eight changes: the fast light aliased", v09Moves(listOf(1L, 2, 3, 1, 2, 1, 3, 2, 1, 1)))
        assertTrue("three prints, four changes", !v09Moves(listOf(1L, 2, 3, 3, 3, 3, 3, 3, 2, 1)))
        assertTrue("one jump", !v09Moves(listOf(1L, 1, 1, 1, 1, 2, 3, 4, 4, 4)))
        assertEquals(0, v09Changes(List(5) { 3L }))
        assertEquals(4, v09Changes(listOf(1L, 2, 1, 2, 1)))

        // Each control is refused by its own guard, with its own message.
        val outside = " is outside the ${w}x$h screenshot"
        for ((what, rect) in listOf(
            "past the left edge" to Rect(-1, 0, 2, 2), "past the right edge" to Rect(4, 0, w + 1, 2),
            "above the top" to Rect(0, -1, 2, 2), "past the bottom" to Rect(0, 2, 2, h + 1),
            "empty" to Rect(2, 2, 2, 3), "upside down" to Rect(4, 2, 2, 3),
        )) {
            v09Refused("a region $what", "rect $rect$outside, or empty") { v09Fingerprint(a, rect) }
            v09Refused("a page band $what", "rect $rect$outside, or empty") { v09Commonest(a, rect) }
        }
        for ((what, xy) in listOf(
            "past the right edge, which flat indexing would wrap into the next row" to (w to 0),
            "past the left edge" to (-1 to 1), "above the top" to (0 to -1), "past the bottom" to (0 to h),
        )) {
            v09Refused("a read $what", "pixel (${xy.first}, ${xy.second})$outside") { a.at(xy.first, xy.second) }
        }
        v09Refused("pixels that are not the size given", "a screenshot of 2x2 with 3 pixels") { V09Shot(2, 2, IntArray(3)) }
        val argb = Bitmap.createBitmap(2, 2, Bitmap.Config.ARGB_8888).apply { eraseColor(0xFF102030.toInt()) }
        assertEquals(0x102030, V09Shot.of(argb).at(1, 1))
        argb.recycle()
        val rgb565 = Bitmap.createBitmap(2, 2, Bitmap.Config.RGB_565)
        v09Refused("a bitmap of another config", "a screenshot bitmap of config RGB_565, not ARGB_8888") { V09Shot.of(rgb565) }
        rgb565.recycle()
    }

    /**
     * Runs [block] and passes only if it throws IllegalArgumentException
     * whose message is exactly [message]; any other outcome fails.
     */
    private fun v09Refused(what: String, message: String, block: () -> Any?) {
        val result = try {
            block()
        } catch (e: IllegalArgumentException) {
            assertEquals("$what: refused by its own guard", message, e.message)
            return
        }
        throw AssertionError("$what: not refused; it gave $result")
    }

    // --- The examples' nodes -----------------------------------------------------

    @Test
    fun everyExampleHasItsNodes() = withV09Baseline {
        for ((slug, _) in V09_TITLES) {
            open(slug)
            val region = nodeNow(v09Region(slug)).name()
            assertEquals("$slug's region", if (slug in V09_VANS) "Delivery van" else "Live: the match has started.", region)
            val buttons = app().filter { it.viewIdResourceName == "v09-$slug-button" }
            if (slug == "bad-no-pause") {
                assertEquals("bad-no-pause has no button", 0, buttons.size)
                assertEquals("no button named for pausing", 0, app().count { it.name().startsWith("Pause ") || it.name().startsWith("Play ") })
            } else {
                assertEquals("$slug's button", listOf("Pause ${v09What(slug)}"), buttons.map { it.name() })
                assertEquals("$slug's button is a button", "android.widget.Button", buttons.single().type())
            }
        }
    }

    // --- WCAG 2.2.2: it moves, and a button pauses it ----------------------------

    @Test
    fun everyExampleMovesAtTheBaseline() = withV09Baseline {
        for (slug in V09_TITLES.keys) {
            open(slug)
            expectMoves(slug)
        }
    }

    /**
     * The button pauses the motion and plays it again; its name says what it
     * will do next. Stillness is held for 5.5 s, and the same example moving
     * before and after is the measure's control.
     */
    @Test
    fun eachButtonPausesAndPlaysItsMotion() = withV09Baseline {
        for (slug in listOf("good-pause", "good-blink", "bad-ignores-setting", "bad-fast-flash")) {
            open(slug)
            expectButton(slug, "Pause ${v09What(slug)}")
            expectMoves(slug)
            press(slug)
            expectButton(slug, "Play ${v09What(slug)}")
            expectStill(slug)
            press(slug)
            expectButton(slug, "Pause ${v09What(slug)}")
            expectMoves(slug)
        }
    }

    /** bad-no-pause has no control, and still moves after more than five seconds. */
    @Test
    fun badNoPauseStillMovesAfterFiveSeconds() = withV09Baseline {
        open("bad-no-pause")
        assertEquals("no button", 0, app().count { it.viewIdResourceName == "v09-bad-no-pause-button" })
        Thread.sleep(5_500)
        expectMoves("bad-no-pause")
    }

    // --- Less motion ---------------------------------------------------------------

    /**
     * All three scales 0, as Remove animations sets them, before each example
     * opens: the examples that follow the request open still, good-pause's
     * button saying it will play; bad-ignores-setting moves on the same
     * screen state, which is also the control that the measure sees motion
     * there.
     */
    @Test
    fun removeAnimationsBeforeTheExampleOpens() = withV09Baseline {
        scales("0")
        for (slug in V09_FOLLOWING) {
            open(slug)
            if (slug != "bad-no-pause") expectButton(slug, "Play ${v09What(slug)}")
            expectStill(slug)
        }
        open("bad-ignores-setting")
        expectButton("bad-ignores-setting", "Pause animation")
        expectMoves("bad-ignores-setting")
        // The control that the request still reached the app: good-pause,
        // opened again at the same scales, starts paused.
        open("good-pause")
        expectButton("good-pause", "Play animation")
    }

    /**
     * The scales changed while the example is open: good-pause stops and its
     * button says it will play; back at 1.0 it moves again. bad-ignores-
     * setting moves throughout, with good-pause opened after it at the same
     * scales as the witness that the request reached the app.
     */
    @Test
    fun removeAnimationsWhileTheExampleIsOpen() = withV09Baseline {
        open("good-pause")
        expectButton("good-pause", "Pause animation")
        expectMoves("good-pause")
        scales("0")
        expectButton("good-pause", "Play animation")
        expectStill("good-pause")
        scales("1.0")
        expectButton("good-pause", "Pause animation")
        expectMoves("good-pause")

        open("bad-ignores-setting")
        expectMoves("bad-ignores-setting")
        scales("0")
        Thread.sleep(2_000)
        expectButton("bad-ignores-setting", "Pause animation")
        expectMoves("bad-ignores-setting")
        open("good-pause")
        expectButton("good-pause", "Play animation")
    }

    /**
     * The user's own choice holds: with the scales at 0, good-pause opens
     * paused, its button plays it, and it moves.
     */
    @Test
    fun theButtonPlaysTheMotionWhenRemoveAnimationsIsOn() = withV09Baseline {
        scales("0")
        open("good-pause")
        expectButton("good-pause", "Play animation")
        expectStill("good-pause")
        press("good-pause")
        expectButton("good-pause", "Pause animation")
        expectMoves("good-pause")
    }

    /**
     * The probe found that only the transition scale sets disableAnimations
     * (docs/evidence/probes/v09/): the animator duration scale at 0 alone
     * leaves good-pause moving. The control on the same screen is the
     * transition scale at 0 alone, which stops it.
     */
    @Test
    fun theAnimatorDurationScaleAloneLeavesTheVanMoving() = withV09Baseline {
        put("animator_duration_scale", "0")
        open("good-pause")
        expectButton("good-pause", "Pause animation")
        expectMoves("good-pause")
        put("animator_duration_scale", "1.0")
        put("transition_animation_scale", "0")
        expectButton("good-pause", "Play animation")
        expectStill("good-pause")
    }

    // --- L4 ----------------------------------------------------------------------

    /**
     * TalkBack is on before each example opens; focus is moved to the moving
     * region and then the button, and tool/talkback.py reads what TalkBack
     * says. Skips unless TalkBack is running. The scales are the baseline's.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        withV09Baseline {
            val byId = { id: String -> Stop(id) { nodeNow(id) } }
            val walk = V09_TITLES.keys.map { slug ->
                slug to listOfNotNull(
                    byId(v09Region(slug)),
                    if (slug == "bad-no-pause") null else byId("v09-$slug-button"),
                )
            }
            talkBackWalk(walk, open = { slug -> open(slug) }, dwellMillis = { 5_000 })
        }
    }
}
