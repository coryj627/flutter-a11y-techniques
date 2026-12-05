// L3 (tree) and L4 (TalkBack walk) for V07 Device orientation on Android.
// Spec: docs/specs/V07-device-orientation.md, section 6.
//
// Every test runs at 320 by 640 dp, CI's size, with the device turned from
// the test's shell, as the probe did (docs/evidence/probes/v07/): auto-rotate
// off (`settings put system accelerometer_rotation 0`) and the user rotation
// set, 0 for portrait and 1 for landscape (`settings put system
// user_rotation`). The size, the density, auto-rotate and the user rotation
// are read first; each change is asserted to have taken; and what was read
// is put back afterwards, whatever happens, and asserted to be back, also
// when the test failed (the failure then carries it) (`turnable`).
//
// A turn is witnessed by the display, not by the setting: the rotation the
// device reports and the display's size in pixels, 320 by 640 at rotation 0
// and 640 by 320 at rotation 1 (`v07ScreenIs`, whose controls refuse the
// neighbouring states). A screen locked to portrait is shown by the setting
// asking for rotation 1 while the display stays at 0; its control, in the
// same test, is the display turning once the example is closed.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val V07_TAG = "V07"

/** Each example's title, as the app shows it in the app bar. */
private val V07_TITLES = mapOf(
    "good-follows-device" to "Layout that follows the device",
    "bad-locked-portrait" to "Screen locked to portrait",
    "bad-rotated" to "Layout turned on its side",
    "bad-portrait-message" to "Message in landscape",
)

private const val V07_LINE = "Your route has four stops and takes twelve minutes."
private const val V07_MAP = "Map of the route"
private const val V07_MESSAGE = "Turn your device to portrait to see your route."

/** A card's parts with a test identifier, in order, and their names with [count] stops added. */
private fun v07Card(count: Int = 0) = listOf(
    "map" to V07_MAP,
    "line" to V07_LINE,
    "count" to "Stops added: $count",
    "add" to "Add a stop",
)

/**
 * Whether the screen is the one claimed: `wm`'s overrides read 320x640 and
 * 160, the display reports [rotation], and its size in pixels is 320 by 640
 * at rotation 0 and 640 by 320 at rotation 1. Only 0 and 1 are claimed.
 */
private fun v07ScreenIs(rotation: Int, size: String?, density: String?, displayRotation: Int, px: Pair<Int, Int>) =
    rotation in 0..1 && size == "320x640" && density == "160" && displayRotation == rotation &&
        px == (if (rotation == 0) 320 to 640 else 640 to 320)

/**
 * Runs every clean-up step in order, each whatever the steps before it did,
 * and returns their failures, each named by its step.
 */
private fun v07Cleanup(vararg steps: Pair<String, () -> Unit>): List<Throwable> =
    steps.mapNotNull { (what, step) ->
        try {
            step()
            null
        } catch (t: Throwable) {
            AssertionError("$what: ${t.message}", t)
        }
    }

/**
 * After clean-up: with the test's own [failure], each clean-up failure is
 * added to it, which stays the one thrown; with none, the first clean-up
 * failure is thrown, the others added to it.
 */
private fun v07ThrowAfterCleanup(failure: Throwable?, cleanup: List<Throwable>) {
    if (cleanup.isEmpty()) return
    if (failure != null) {
        cleanup.forEach { failure.addSuppressed(it) }
        return
    }
    val first = cleanup.first()
    cleanup.drop(1).forEach { first.addSuppressed(it) }
    throw first
}

@RunWith(AndroidJUnit4::class)
class V07DeviceOrientationTest : TechniqueTest("V07") {

    override val countName: String get() = "stops added"

    // --- The screen's size and rotation -------------------------------------

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    /** The override `wm` reports for "size" or "density", or null if there is none. */
    private fun override(what: String): String? =
        shell("wm $what").lines().firstOrNull { it.startsWith("Override") }?.substringAfter(":")?.trim()

    /** A system setting, or null where it is not set ("null"). */
    private fun setting(name: String): String? = shell("settings get system $name").takeUnless { it == "null" }

    private fun putSetting(name: String, value: String?) {
        if (value == null) shell("settings delete system $name") else shell("settings put system $name $value")
    }

    private data class Screen(val size: String?, val density: String?, val rotation: Int, val px: Pair<Int, Int>)

    private fun screenNow() = Screen(override("size"), override("density"), device.displayRotation, device.displayWidth to device.displayHeight)

    private fun screenIs(rotation: Int, s: Screen = screenNow()) = v07ScreenIs(rotation, s.size, s.density, s.rotation, s.px)

    private fun waitFor(what: String, millis: Long = 10_000, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + millis
        var miss: String? = null
        while (System.currentTimeMillis() < end) {
            try {
                if (ok()) return
                miss = null
            } catch (e: AssertionError) {
                miss = e.message
            }
            Thread.sleep(200)
        }
        throw AssertionError("timed out waiting for $what" + (miss?.let { ": $it" } ?: ""))
    }

    /**
     * Runs [block] with the screen at 320 by 640 pixels at 160 dpi,
     * auto-rotate off and the user rotation 0, the display at rotation 0.
     * The size and density overrides, auto-rotate and the user rotation are
     * read first; the change is asserted to have taken, by `wm`, the
     * settings and the display; and what was read is put back afterwards,
     * whatever happens, and asserted to be back. Should that fail after the
     * test failed, it is added to the test's failure, not lost.
     */
    private fun turnable(block: () -> Unit) {
        val size0 = override("size")
        val density0 = override("density")
        val auto0 = setting("accelerometer_rotation")
        val user0 = setting("user_rotation")
        Log.i(V07_TAG, "android before: size override $size0, density override $density0, accelerometer_rotation $auto0, user_rotation $user0, rotation ${device.displayRotation}")
        var failure: Throwable? = null
        try {
            // The size and density first, then the rotation settings: a
            // change of size or density made just after the settings were
            // put was seen to write the window manager's own earlier rotation
            // back over them (the evidence run of 2026-12-04, where the put
            // back read auto-rotate 0 and user rotation 1 where 1 and 0 had
            // been put).
            shell("wm size 320x640")
            shell("wm density 160")
            waitFor("the overrides 320x640 and 160") { override("size") == "320x640" && override("density") == "160" }
            Thread.sleep(2_000)
            putRotationSettings("0", "0")
            waitFor("the screen at 320x640, 160 dpi, rotation 0") {
                assertEquals("auto-rotate", "0", setting("accelerometer_rotation"))
                assertEquals("user rotation", "0", setting("user_rotation"))
                val now = screenNow()
                assertTrue("the screen read $now", screenIs(0, now))
                true
            }
            // In the probe the launcher came to the front over the app for
            // the first minute or two after the change of size and density
            // (docs/evidence/probes/v07/): it is given time, and the test
            // starts from the home screen.
            Thread.sleep(15_000)
            device.pressHome()
            device.waitForIdle()
            Log.i(V07_TAG, "android set: ${screenNow()}")
            block()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            // Each step is tried whatever the steps before it did (v07Cleanup):
            // a size or density that will not go back must not leave the
            // shared emulator with auto-rotate off. Every failure is kept;
            // the test's own stays first (v07ThrowAfterCleanup).
            val cleanup = v07Cleanup(
                "the home screen" to { device.pressHome() },
                "the size and density put back" to {
                    if (size0 == null) shell("wm size reset") else shell("wm size $size0")
                    if (density0 == null) shell("wm density reset") else shell("wm density $density0")
                    waitFor("the overrides put back") { override("size") == size0 && override("density") == density0 }
                    Thread.sleep(2_000)
                },
                "the rotation settings put back" to { putRotationSettings(auto0, user0) },
                "everything read back" to {
                    waitFor("the screen and the rotation put back") {
                        override("size") == size0 && override("density") == density0 &&
                            setting("accelerometer_rotation") == auto0 && setting("user_rotation") == user0
                    }
                },
            )
            Log.i(V07_TAG, "android put back: size override ${override("size")}, density override ${override("density")}, accelerometer_rotation ${setting("accelerometer_rotation")}, user_rotation ${setting("user_rotation")} (were $size0, $density0, $auto0, $user0); clean-up failures ${cleanup.map { it.message }}")
            v07ThrowAfterCleanup(failure, cleanup)
        }
    }

    /**
     * Puts auto-rotate and the user rotation, and waits until both read back
     * as put and still do two seconds later.
     */
    private fun putRotationSettings(auto: String?, user: String?) {
        putSetting("accelerometer_rotation", auto)
        putSetting("user_rotation", user)
        fun held() = setting("accelerometer_rotation") == auto && setting("user_rotation") == user
        waitFor("auto-rotate $auto and the user rotation $user") {
            if (!held()) return@waitFor false
            Thread.sleep(2_000)
            held()
        }
    }

    /** Asks for [rotation] through the user rotation and waits for the display to be at it. */
    private fun turn(rotation: Int) {
        putSetting("user_rotation", "$rotation")
        waitFor("the display at rotation $rotation") {
            val now = screenNow()
            assertTrue("the screen read $now", screenIs(rotation, now))
            true
        }
        Thread.sleep(1_500)
        device.waitForIdle()
        Log.i(V07_TAG, "android turned to $rotation: ${screenNow()}")
    }

    // --- Opening and reading -------------------------------------------------

    /** The app's nodes, depth first, from the app's own window. */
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

    /** The page's own scroll view. */
    private fun page() = app().firstOrNull { it.isScrollable && it.type() == "android.widget.ScrollView" }

    /** Opens the example [slug] in portrait, waiting for its title in any window. */
    private fun open(slug: String) {
        if (!screenIs(0)) turn(0)
        try {
            openExampleInAnyWindow(slug) { it.name() == V07_TITLES.getValue(slug) }
        } catch (e: AssertionError) {
            Log.i(V07_TAG, "android $slug not open; in front: ${device.currentPackageName}")
            openExampleInAnyWindow(slug) { it.name() == V07_TITLES.getValue(slug) }
        }
        Thread.sleep(500)
        device.waitForIdle()
        // In the run at CI's animation scales (2026-12-04) the display turned
        // to rotation 1 as the app opened, the user rotation still 0 and
        // auto-rotate off, each time after a test whose app had last been in
        // landscape; the app's window was 640 by 320. So the display is
        // witnessed again once the example is open, and put back, and the
        // app's window must be portrait's.
        if (!screenIs(0)) {
            Log.i(V07_TAG, "android $slug opened with the display at ${screenNow()}; turned back to 0")
            turn(0)
        }
        waitFor("$slug: the app's window portrait's") {
            val r = appWindow()
            assertTrue("the app's window $r", r != null && r.width() < r.height())
            true
        }
    }

    /** The bounds of the app's own window, or null if it has none. */
    private fun appWindow(): Rect? {
        val pkg = inst.targetContext.packageName
        val w = automation.windows.firstOrNull { it.root?.packageName == pkg } ?: return null
        return Rect().also { w.getBoundsInScreen(it) }
    }

    /**
     * The app's node with the test identifier [id], waiting up to five
     * seconds, and scrolling the page to it, forward and then back, if it is
     * not in the tree.
     */
    private fun nodeNow(id: String): AccessibilityNodeInfo {
        fun find() = app().firstOrNull { it.viewIdResourceName == id }
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end) {
            find()?.let { return it }
            Thread.sleep(200)
        }
        for (action in listOf(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD, AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD)) {
            for (i in 0 until 8) {
                val p = page() ?: break
                if (!p.performAction(action)) break
                Thread.sleep(500)
                find()?.let { return it }
            }
        }
        throw AssertionError("no node with id $id, even after scrolling the page")
    }

    private fun bounds(id: String): Rect = Rect().also { nodeNow(id).getBoundsInScreen(it) }

    /** Whether any node of the app is named [name]. */
    private fun anyNamed(name: String) = app().any { it.name() == name }

    private fun stops(slug: String) = nodeNow("v07-$slug-count").name()

    /** Presses the example's button [n] times by its click action, and waits for the count. */
    private fun add(slug: String, n: Int) {
        repeat(n) { assertTrue("$slug: click", nodeNow("v07-$slug-add").performAction(AccessibilityNodeInfo.ACTION_CLICK)) }
        waitFor("$slug: $n stops added") { stops(slug) == "Stops added: $n" }
    }

    /** Tab until the example's button has keyboard focus; the first Tab can be used up leaving touch mode. */
    private fun tabToAdd(slug: String) {
        for (i in 0 until 8) {
            shell("input keyevent KEYCODE_TAB")
            Thread.sleep(600)
            if (nodeNow("v07-$slug-add").isFocused) return
        }
        throw AssertionError("Tab did not reach $slug's button")
    }

    /** The picture above the text (portrait's layout), or beside it (landscape's). */
    private fun below(slug: String): Boolean {
        val map = bounds("v07-$slug-map")
        val line = bounds("v07-$slug-line")
        Log.i(V07_TAG, "android $slug map $map line $line")
        return line.top >= map.bottom
    }

    private fun beside(slug: String): Boolean {
        val map = bounds("v07-$slug-map")
        val line = bounds("v07-$slug-line")
        Log.i(V07_TAG, "android $slug map $map line $line")
        return line.left >= map.right && line.top < map.bottom
    }

    // --- Tests ---------------------------------------------------------------

    /**
     * The witness of a turn refuses the neighbouring states: the other
     * rotation, the setting changed and the display not yet, upside down, the
     * display at the emulator's own size, and the overrides at another size or
     * density.
     */
    @Test
    fun theTurnWitnessRefusesTheNeighbouringStates() {
        assertTrue(v07ScreenIs(0, "320x640", "160", 0, 320 to 640))
        assertTrue(v07ScreenIs(1, "320x640", "160", 1, 640 to 320))
        for ((what, args) in listOf(
            "rotation 1 claimed, the display at 0" to listOf(1, "320x640", "160", 0, 320 to 640),
            "rotation 0 claimed, the display at 1" to listOf(0, "320x640", "160", 1, 640 to 320),
            "rotation 1 reported, the size not turned yet" to listOf(1, "320x640", "160", 1, 320 to 640),
            "upside down" to listOf(2, "320x640", "160", 2, 320 to 640),
            "the emulator's own size" to listOf(0, null, null, 0, 1080 to 2424),
            "another density" to listOf(0, "320x640", "320", 0, 320 to 640),
            "another size" to listOf(0, "375x640", "160", 0, 375 to 640),
        )) {
            @Suppress("UNCHECKED_CAST")
            assertFalse(what, v07ScreenIs(args[0] as Int, args[1] as String?, args[2] as String?, args[3] as Int, args[4] as Pair<Int, Int>))
        }
    }

    /** Each example's parts in portrait: their names, in order in the tree. */
    @Test
    fun everyExampleHasItsNodesInPortrait() = turnable {
        for (slug in V07_TITLES.keys) {
            open(slug)
            val card = v07Card()
            for ((part, name) in card) assertEquals("$slug $part's name", name, nodeNow("v07-$slug-$part").name())
            val order = app().mapNotNull { it.viewIdResourceName }.filter { it.startsWith("v07-$slug-") }
            assertEquals("$slug: the parts in the tree, in order", card.map { "v07-$slug-${it.first}" }, order)
            assertTrue("$slug: the button can be clicked", nodeNow("v07-$slug-add").hasClickAction())
        }
    }

    /**
     * good-follows-device turns with the device and lays itself out for each
     * orientation; the stops added and the button's keyboard focus are kept
     * through every turn.
     */
    @Test
    fun goodFollowsDeviceTurnsAndKeepsItsState() = turnable {
        val slug = "good-follows-device"
        open(slug)
        assertTrue("portrait: the picture above the line", below(slug))
        add(slug, 2)
        tabToAdd(slug)
        for (rotation in listOf(1, 0, 1)) {
            turn(rotation)
            if (rotation == 1) assertTrue("landscape: the picture beside the line", beside(slug))
            else assertTrue("portrait: the picture above the line", below(slug))
            assertEquals("the stops added at rotation $rotation", "Stops added: 2", stops(slug))
            waitFor("the button keeps keyboard focus at rotation $rotation") { nodeNow("v07-$slug-add").isFocused }
        }
        // The button still works from the keyboard.
        shell("input keyevent KEYCODE_SPACE")
        waitFor("Space presses it") { stops(slug) == "Stops added: 3" }
    }

    /**
     * bad-locked-portrait: the user rotation asks for landscape and the
     * display stays in portrait while the example is open. The control, in
     * the same test: Back closes it, and the display turns to the rotation
     * asked for.
     */
    @Test
    fun badLockedPortraitTheScreenDoesNotTurnUntilItIsClosed() = turnable {
        val slug = "bad-locked-portrait"
        open(slug)
        add(slug, 2)
        putSetting("user_rotation", "1")
        assertEquals("the setting asks for landscape", "1", setting("user_rotation"))
        // Five seconds: good-follows-device turned in under two in the probe.
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end) {
            assertTrue("the display stays in portrait: ${screenNow()}", screenIs(0))
            Thread.sleep(250)
        }
        assertTrue("its layout is portrait's", below(slug))
        assertEquals("Stops added: 2", stops(slug))
        device.pressBack()
        waitFor("the example closed, the display turned to landscape") {
            !anyNamed(V07_TITLES.getValue(slug)) && screenIs(1)
        }
        Log.i(V07_TAG, "android bad-locked-portrait closed: ${screenNow()}")
    }

    /**
     * bad-rotated: in portrait the line is on its side, taller than it is
     * wide; in landscape (the control) wider than tall. good-follows-device's
     * line, in portrait, is the second control.
     */
    @Test
    fun badRotatedIsOnItsSideInPortrait() = turnable {
        open("good-follows-device")
        val good = bounds("v07-good-follows-device-line")
        assertTrue("good-follows-device's line is wider than tall: $good", good.width() > good.height())
        val slug = "bad-rotated"
        open(slug)
        val portrait = bounds("v07-$slug-line")
        val button = bounds("v07-$slug-add")
        Log.i(V07_TAG, "android bad-rotated portrait line $portrait button $button")
        assertTrue("portrait: the line on its side: $portrait", portrait.height() > portrait.width())
        assertTrue("portrait: the button on its side: $button", button.height() > button.width())
        turn(1)
        val landscape = bounds("v07-$slug-line")
        Log.i(V07_TAG, "android bad-rotated landscape line $landscape")
        assertTrue("landscape: the line upright: $landscape", landscape.width() > landscape.height())
    }

    /**
     * bad-portrait-message: in landscape the card is gone and the message is
     * there; turned back, the card is there with its stops, and the button
     * has lost its keyboard focus. good-follows-device keeps it (above).
     */
    @Test
    fun badPortraitMessageReplacesTheContentAndLosesFocus() = turnable {
        val slug = "bad-portrait-message"
        open(slug)
        add(slug, 2)
        tabToAdd(slug)
        turn(1)
        assertEquals("the message", V07_MESSAGE, nodeNow("v07-$slug-message").name())
        for ((part, _) in v07Card()) assertTrue("no $part in landscape", app().none { it.viewIdResourceName == "v07-$slug-$part" })
        assertFalse("no button to press", anyNamed("Add a stop"))
        turn(0)
        assertEquals("the stops kept", "Stops added: 2", stops(slug))
        assertFalse("the message gone", app().any { it.viewIdResourceName == "v07-$slug-message" })
        assertFalse("the button's keyboard focus lost", nodeNow("v07-$slug-add").isFocused)
    }

    /**
     * The clean-up's control, with failures injected and no device touched:
     * the size and density step times out, and the rotation step after it
     * still runs; every failure is kept, named; the test's own failure
     * stays the one thrown, with the clean-up's added to it; with no test
     * failure, the first clean-up failure is thrown with the rest added.
     */
    @Test
    fun theCleanUpRunsEveryStepWhateverFailsBeforeIt() {
        val ran = mutableListOf<String>()
        val failures = v07Cleanup(
            "the size and density put back" to {
                ran.add("size and density")
                throw AssertionError("timed out waiting for the overrides put back")
            },
            "the rotation settings put back" to { ran.add("rotation") },
            "everything read back" to {
                ran.add("read back")
                throw AssertionError("timed out waiting for the screen and the rotation put back")
            },
        )
        assertEquals("every step ran", listOf("size and density", "rotation", "read back"), ran)
        assertEquals(
            listOf(
                "the size and density put back: timed out waiting for the overrides put back",
                "everything read back: timed out waiting for the screen and the rotation put back",
            ),
            failures.map { it.message },
        )
        val own = AssertionError("the test's own failure")
        v07ThrowAfterCleanup(own, failures)
        assertEquals("the clean-up's failures added to the test's own", failures, own.suppressed.toList())
        val thrown = try {
            v07ThrowAfterCleanup(null, failures)
            null
        } catch (t: Throwable) { t }
        assertSame("the first clean-up failure thrown", failures[0], thrown)
        assertTrue("the second added to it", failures[0].suppressed.contains(failures[1]))
        assertTrue("no step failed: nothing", v07Cleanup("a step" to {}).isEmpty())
        v07ThrowAfterCleanup(null, emptyList())
    }

    /**
     * L4. TalkBack focus on each part of each example in turn, five seconds
     * each, in portrait; then good-follows-device's parts and
     * bad-portrait-message's message in landscape. The rows are in
     * tool/techniques/v07_device_orientation.py.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val portrait: List<Pair<String, List<Stop>>> = V07_TITLES.keys.map { slug ->
            slug to v07Card().map { (p, _) -> Stop("v07-$slug-$p") { nodeNow("v07-$slug-$p") } }
        }
        val landscape: List<Pair<String, List<Stop>>> = listOf(
            "good-follows-device@landscape" to v07Card().map { (p, _) ->
                Stop("v07-good-follows-device-$p-landscape") { nodeNow("v07-good-follows-device-$p") }
            },
            "bad-portrait-message@landscape" to listOf(
                Stop("v07-bad-portrait-message-message-landscape") { nodeNow("v07-bad-portrait-message-message") },
            ),
        )
        turnable {
            talkBackWalk(portrait + landscape, open = { key ->
                open(key.substringBefore("@"))
                if (key.endsWith("@landscape")) turn(1)
            }, dwellMillis = { 5_000 })
        }
    }
}
