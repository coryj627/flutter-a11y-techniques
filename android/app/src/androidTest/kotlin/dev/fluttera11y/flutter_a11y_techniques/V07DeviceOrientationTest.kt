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

import android.app.UiAutomation
import android.graphics.Rect
import android.os.ParcelFileDescriptor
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
 * Whether the screen is the one claimed: the size and density in effect
 * ([v07Effective]) read 320x640 and 160, the display reports [rotation],
 * and its size in pixels is 320 by 640 at rotation 0 and 640 by 320 at
 * rotation 1. Only 0 and 1 are claimed.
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

/**
 * What a shell command did: its standard output, its standard error, and
 * its exit status, null where none was reported. Android's commands report
 * a refusal on standard error with status 255 and nothing on standard output
 * (`wm size abc`, `settings put system`, `input keyevent`: the probe of
 * 2026-12-05 on Android 17), so all three are kept apart and checked.
 */
private data class V07Run(val out: String, val err: String, val status: Int?) {
    /** The command's run, for a failure's message. */
    fun said(command: String) = "$command: status $status, stdout \"${out.trim()}\", stderr \"${err.trim()}\""

    /** Whether it ended with status 0 and wrote nothing to standard error. */
    val clean get() = status == 0 && err.isBlank()
}

private const val V07_STATUS = "v07-status="

/**
 * A command's run from what `sh` printed: [stdout] ends with the line
 * "v07-status=N" that [v07RealShell] has `sh` print after the command, which
 * is taken off and read as the status; with no such line, the status is
 * null, which no check accepts.
 */
private fun v07Split(stdout: String, stderr: String): V07Run {
    val lines = stdout.trimEnd().lines()
    val status = lines.lastOrNull()?.takeIf { it.startsWith(V07_STATUS) }?.removePrefix(V07_STATUS)?.trim()?.toIntOrNull()
    val out = if (status == null) stdout else lines.dropLast(1).joinToString("\n")
    return V07Run(out, stderr, status)
}

/**
 * Runs [command] on the device as the shell user, and returns its stdout,
 * stderr and exit status. UiDevice.executeShellCommand returns stdout only,
 * so a refused write read as success. Here `sh` is started with
 * UiAutomation.executeShellCommandRwe (API 31 and later; CI's emulator is
 * API 35, the local one 37), which hands back stdout, stdin and stderr
 * apart; the command, its own stdin closed, and then `echo v07-status=$?`
 * are written to sh's stdin, because executeShellCommandRwe splits its
 * argument at spaces and does not take a quoted `sh -c '...'`.
 */
private fun v07RealShell(automation: UiAutomation, command: String): V07Run {
    val (stdout, stdin, stderr) = automation.executeShellCommandRwe("sh")
    ParcelFileDescriptor.AutoCloseOutputStream(stdin).use {
        it.write("$command </dev/null\necho $V07_STATUS\$?\n".toByteArray())
    }
    var err = ""
    val errReader = Thread { err = ParcelFileDescriptor.AutoCloseInputStream(stderr).use { String(it.readBytes()) } }
    errReader.start()
    val out = ParcelFileDescriptor.AutoCloseInputStream(stdout).use { String(it.readBytes()) }
    errReader.join(30_000)
    if (errReader.isAlive) throw AssertionError("$command: its stderr was not closed in 30 seconds")
    return v07Split(out, err)
}

/**
 * A shell command that changes something, checked by its run: `wm size`,
 * `wm density`, `settings put` and `input keyevent` end with status 0 and
 * print nothing when they succeed; `settings delete` prints "Deleted N
 * rows". Any other status, anything on stderr, or any other stdout fails.
 */
private fun v07Write(shell: (String) -> V07Run, command: String) {
    val run = shell(command)
    val out = run.out.trim()
    val ok = run.clean && if (command.startsWith("settings delete ")) Regex("Deleted \\d+ rows?").matches(out) else out.isEmpty()
    if (!ok) throw AssertionError(run.said(command))
}

/**
 * The override `wm size` or `wm density` reports, or null where it reports
 * none. It must end with status 0, nothing on stderr, and the "Physical"
 * line, so an error in its place fails instead of reading as "no override".
 */
private fun v07Override(shell: (String) -> V07Run, what: String): String? = v07Wm(shell, what).second

/**
 * The size or density in effect: the override `wm` reports, or the
 * physical one where it reports none. Asked for the size and density the
 * screen already has, `wm` keeps no override and prints no "Override" line
 * (the probe of 2026-12-05; CI's emulator's screen is 320 by 640), so
 * the screen is witnessed by this, not by the override. The read is
 * checked as [v07Override]'s, so a failed read never passes.
 */
private fun v07Effective(shell: (String) -> V07Run, what: String): String {
    val (physical, override) = v07Wm(shell, what)
    return override ?: physical
}

/** `wm size` or `wm density`: the physical value and the override, null where none; checked. */
private fun v07Wm(shell: (String) -> V07Run, what: String): Pair<String, String?> {
    val run = shell("wm $what")
    val lines = run.out.lines().map { it.trim() }
    fun value(label: String) = lines.firstOrNull { it.startsWith("$label $what:") }?.substringAfter(":")?.trim()
    val physical = value("Physical")?.takeIf { it.isNotEmpty() }
    if (!run.clean || physical == null) throw AssertionError(run.said("wm $what"))
    return physical to value("Override")
}

/** The size and density the tests run at; CI's emulator's screen is that size already. */
private const val V07_SIZE = "320x640"
private const val V07_DENSITY = "160"

/**
 * Asks `wm` for 320 by 640 at 160 dpi and waits until both are in effect
 * ([v07Effective]): on a device whose screen is that already, `wm` keeps no
 * override, and the size and density are witnessed as the physical ones.
 */
private fun v07SetScreen(d: V07Device) {
    v07Write(d::shell, "wm size $V07_SIZE")
    v07Write(d::shell, "wm density $V07_DENSITY")
    d.waitFor("the size $V07_SIZE and density $V07_DENSITY in effect") {
        val size = v07Effective(d::shell, "size")
        val density = v07Effective(d::shell, "density")
        if (size != V07_SIZE || density != V07_DENSITY) throw AssertionError("wm reports size $size and density $density in effect")
        true
    }
}

/**
 * A system setting, or null where it is not set ("null"). It must end with
 * status 0, nothing on stderr, and one word, so an error in its place fails
 * instead of being read as the setting's value.
 */
private fun v07Setting(shell: (String) -> V07Run, name: String): String? {
    val run = shell("settings get system $name")
    val out = run.out.trim()
    if (!run.clean || out.isEmpty() || out.contains(Regex("\\s"))) throw AssertionError(run.said("settings get system $name"))
    return out.takeUnless { it == "null" }
}

/**
 * What V07's clean-up does to the device: the home key, which reports
 * failure by returning false; a shell command, whose stdout, stderr and
 * status are checked; a wait for a condition; and a pause. The test passes
 * the real device; the clean-up's control passes a made-up one that fails
 * where it is told to.
 */
private interface V07Device {
    fun home(): Boolean
    fun shell(command: String): V07Run
    fun waitFor(what: String, ok: () -> Boolean)
    fun sleep(millis: Long)
}

/** The size and density overrides and the rotation settings read before a test; null where none. */
private data class V07Found(val size: String?, val density: String?, val auto: String?, val user: String?)

/**
 * Puts back what was [found], one operation at a time, each its own step
 * of [v07Cleanup], so each is tried whatever the others did: the home key;
 * the size; the density; the size and the density read back; a pause, as
 * a change of size or density can write the window manager's rotation over
 * settings put just before it; auto-rotate; the user rotation; and each
 * read back and still so two seconds later. Returns every failure, in
 * order.
 */
private fun v07PutBack(d: V07Device, found: V07Found): List<Throwable> {
    fun override(what: String): String? = v07Override(d::shell, what)
    fun setting(name: String): String? = v07Setting(d::shell, name)
    fun put(name: String, value: String?) =
        v07Write(d::shell, if (value == null) "settings delete system $name" else "settings put system $name $value")
    fun held(name: String, value: String?) {
        d.waitFor("$name $value, and still two seconds later") {
            if (setting(name) != value) return@waitFor false
            d.sleep(2_000)
            setting(name) == value
        }
    }
    return v07Cleanup(
        "the home screen" to { if (!d.home()) throw AssertionError("pressHome() returned false") },
        "the size put back" to { v07Write(d::shell, if (found.size == null) "wm size reset" else "wm size ${found.size}") },
        "the density put back" to { v07Write(d::shell, if (found.density == null) "wm density reset" else "wm density ${found.density}") },
        "the size read back" to { d.waitFor("the size override ${found.size}") { override("size") == found.size } },
        "the density read back" to { d.waitFor("the density override ${found.density}") { override("density") == found.density } },
        "the pause after the size and density" to { d.sleep(2_000) },
        "auto-rotate put back" to { put("accelerometer_rotation", found.auto) },
        "the user rotation put back" to { put("user_rotation", found.user) },
        "auto-rotate read back" to { held("accelerometer_rotation", found.auto) },
        "the user rotation read back" to { held("user_rotation", found.user) },
    )
}

/**
 * How [V07FakeDevice] fails its one operation: by throwing; the home key by
 * returning false; a shell command, changing nothing, by printing an error
 * on stdout with status 0, by printing it on stderr only with status 255
 * (as `wm` and `settings` do on Android 17), or by its status alone.
 */
private enum class V07Fail { THROWS, RETURNS_FALSE, PRINTS_AN_ERROR, ERROR_ON_STDERR, STATUS_ONLY }

/** The fake's state when a test has set the screen: the overrides, auto-rotate off, rotation 1. */
private val V07_SET = mapOf("size" to "320x640", "density" to "160", "accelerometer_rotation" to "0", "user_rotation" to "1")

/**
 * A made-up device for the clean-up's control: `wm` and the system
 * settings kept in a map, from [start], every call recorded in order, and
 * [failOn] (the home key, or one exact shell command) failing each time it
 * is called, as [how] says. A shell command's stdout, stderr and status
 * are kept apart, as [v07RealShell] reports them. The screen's own size
 * and density are [physical]; as on a real device, `wm` asked for them
 * keeps no override and prints no "Override" line. A wait is tried once.
 */
private class V07FakeDevice(
    private val failOn: String?,
    private val how: V07Fail = V07Fail.THROWS,
    start: Map<String, String> = V07_SET,
    private val physical: Map<String, String> = mapOf("size" to "1080x2424", "density" to "420"),
) : V07Device {
    val calls = mutableListOf<String>()
    val state = start.toMutableMap()

    override fun home(): Boolean {
        calls.add("home")
        if (failOn != "home") return true
        if (how == V07Fail.THROWS) throw AssertionError("the home key failed")
        return false
    }

    override fun shell(command: String): V07Run {
        calls.add(command)
        if (command == failOn) {
            return when (how) {
                V07Fail.THROWS -> throw AssertionError("$command failed")
                V07Fail.PRINTS_AN_ERROR -> V07Run("Error: $command could not be done", "", 0)
                V07Fail.ERROR_ON_STDERR -> V07Run("", "Error: $command could not be done", 255)
                V07Fail.STATUS_ONLY -> V07Run("", "", 1)
                V07Fail.RETURNS_FALSE -> throw AssertionError("a shell command cannot return false")
            }
        }
        val w = command.split(" ")
        fun ok(out: String = "") = V07Run(out, "", 0)
        return when {
            w[0] == "wm" && w.size == 3 && w[2] == "reset" -> { state.remove(w[1]); ok() }
            w[0] == "wm" && w.size == 3 && w[2] == physical[w[1]] -> { state.remove(w[1]); ok() }
            w[0] == "wm" && w.size == 3 -> { state[w[1]] = w[2]; ok() }
            w[0] == "wm" && w.size == 2 -> ok("Physical ${w[1]}: ${physical[w[1]]}" + (state[w[1]]?.let { "\nOverride ${w[1]}: $it" } ?: ""))
            command.startsWith("settings put system ") -> { state[w[3]] = w[4]; ok() }
            command.startsWith("settings delete system ") -> { state.remove(w[3]); ok("Deleted 1 rows") }
            command.startsWith("settings get system ") -> ok(state[w[3]] ?: "null")
            else -> throw AssertionError("unexpected command $command")
        }
    }

    override fun waitFor(what: String, ok: () -> Boolean) {
        calls.add("wait: $what")
        if (!ok()) throw AssertionError("timed out waiting for $what")
    }

    override fun sleep(millis: Long) {
        calls.add("sleep $millis")
    }
}

@RunWith(AndroidJUnit4::class)
class V07DeviceOrientationTest : TechniqueTest("V07") {

    override val countName: String get() = "stops added"

    // --- The screen's size and rotation -------------------------------------

    /** A shell command's stdout, stderr and status ([v07RealShell]). */
    private fun shell(command: String): V07Run = v07RealShell(automation, command)

    /** The override `wm` reports for "size" or "density", or null if there is none; the reply checked (v07Override). */
    private fun override(what: String): String? = v07Override(::shell, what)

    /** A system setting, or null where it is not set ("null"); the reply checked (v07Setting). */
    private fun setting(name: String): String? = v07Setting(::shell, name)

    /** A shell command that changes something, its reply checked (v07Write). */
    private fun write(command: String) = v07Write(::shell, command)

    private fun putSetting(name: String, value: String?) =
        write(if (value == null) "settings delete system $name" else "settings put system $name $value")

    /** The home key, which reports failure by returning false. */
    private fun home() = assertTrue("pressHome() returned true", device.pressHome())

    private data class Screen(val size: String?, val density: String?, val rotation: Int, val px: Pair<Int, Int>)

    private fun screenNow() = Screen(
        v07Effective(::shell, "size"), v07Effective(::shell, "density"), device.displayRotation, device.displayWidth to device.displayHeight,
    )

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

    /** The real device, for [v07PutBack]. */
    private val realDevice = object : V07Device {
        override fun home(): Boolean = device.pressHome()
        override fun shell(command: String): V07Run = this@V07DeviceOrientationTest.shell(command)
        override fun waitFor(what: String, ok: () -> Boolean) = this@V07DeviceOrientationTest.waitFor(what) { ok() }
        override fun sleep(millis: Long) = Thread.sleep(millis)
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
            v07SetScreen(realDevice)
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
            home()
            device.waitForIdle()
            Log.i(V07_TAG, "android set: ${screenNow()}")
            block()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            // Each restore and each read back is its own step (v07PutBack):
            // one that fails does not stop the others, so a size that will
            // not go back cannot leave the shared emulator with auto-rotate
            // off. Every failure is kept; the test's own stays first
            // (v07ThrowAfterCleanup).
            val cleanup = v07PutBack(realDevice, V07Found(size0, density0, auto0, user0))
            val now = runCatching {
                "size override ${override("size")}, density override ${override("density")}, accelerometer_rotation ${setting("accelerometer_rotation")}, user_rotation ${setting("user_rotation")}"
            }.getOrElse { "not read: ${it.message}" }
            Log.i(V07_TAG, "android put back: $now (were $size0, $density0, $auto0, $user0); clean-up failures ${cleanup.map { it.message }}")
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
            write("input keyevent KEYCODE_TAB")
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
            "the emulator's own size" to listOf(0, "1080x2424", "420", 0, 1080 to 2424),
            "nothing read" to listOf(0, null, null, 0, 320 to 640),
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
        write("input keyevent KEYCODE_SPACE")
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
     * The clean-up's control: the real orchestration ([v07PutBack]) on a
     * made-up device ([V07FakeDevice]), with no device touched. With
     * nothing failing, every restore runs in order, every read back holds,
     * and the device is as found. Then each operation fails in turn (the
     * home key, the size, the density, auto-rotate and the user rotation,
     * and each read): every other restore still runs, in the same order;
     * the failure is kept, named by its step; and a restore that failed is
     * also caught by its read back. The same where the failure is reported
     * by the home key returning false, or by a command's stdout, stderr or
     * status; and a write refused on stderr or by its status is its step's
     * failure also where the value already is the one to put back, so the
     * read back holds. Then the checks on their own, and the status line
     * of the real shell. Last, how the failures are thrown: the
     * test's own stays the one thrown, with the clean-up's added; with none,
     * the first clean-up failure, with the rest added.
     */
    @Test
    fun theCleanUpTriesEveryRestoreWhateverFailsBeforeIt() {
        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val restores = listOf(
            "home", "wm size reset", "wm density reset",
            "settings put system accelerometer_rotation 1", "settings put system user_rotation 0",
        )
        fun restoresIn(calls: List<String>) = calls.filter { it in restores }

        val clean = V07FakeDevice(failOn = null)
        assertEquals("nothing failing: no failure", emptyList<String?>(), v07PutBack(clean, found).map { it.message })
        assertEquals("nothing failing: every restore, in order", restores, restoresIn(clean.calls))
        assertEquals(
            "nothing failing: the device as found",
            mapOf("accelerometer_rotation" to "1", "user_rotation" to "0"), clean.state.toMap(),
        )

        // Each operation failing in turn: its step, and the read back that
        // then finds the value not put back, if any.
        val cases = listOf(
            "home" to listOf("the home screen"),
            "wm size reset" to listOf("the size put back", "the size read back"),
            "wm density reset" to listOf("the density put back", "the density read back"),
            "settings put system accelerometer_rotation 1" to listOf("auto-rotate put back", "auto-rotate read back"),
            "settings put system user_rotation 0" to listOf("the user rotation put back", "the user rotation read back"),
            "wm size" to listOf("the size read back"),
            "wm density" to listOf("the density read back"),
            "settings get system accelerometer_rotation" to listOf("auto-rotate read back"),
            "settings get system user_rotation" to listOf("the user rotation read back"),
        )
        for ((failOn, steps) in cases) {
            val d = V07FakeDevice(failOn)
            val failures = v07PutBack(d, found)
            assertEquals("$failOn failing: every restore still tried, in order", restores, restoresIn(d.calls))
            assertEquals("$failOn failing: the failures kept, each named by its step", steps, failures.map { it.message!!.substringBefore(":") })
            for ((name, value) in mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")) {
                if (!failOn.endsWith("$name ${value}")) assertEquals("$failOn failing: $name still put back", value, d.state[name])
            }
            if (failOn != "wm size reset") assertFalse("$failOn failing: the size still put back", "size" in d.state)
            if (failOn != "wm density reset") assertFalse("$failOn failing: the density still put back", "density" in d.state)
        }

        // Failures reported by a return value or a reply, not by throwing:
        // the home key returning false; and each write and read changing
        // nothing and saying so on stdout (status 0), on stderr only (status
        // 255, as Android 17 does), or by its status alone.
        assertEquals(listOf("the home screen"), v07PutBack(V07FakeDevice("home", V07Fail.RETURNS_FALSE), found).map { it.message!!.substringBefore(":") })
        for (how in listOf(V07Fail.PRINTS_AN_ERROR, V07Fail.ERROR_ON_STDERR, V07Fail.STATUS_ONLY)) {
            for ((failOn, steps) in cases.filter { it.first != "home" }) {
                val d = V07FakeDevice(failOn, how)
                val failures = v07PutBack(d, found)
                assertEquals("$failOn $how: every restore still tried, in order", restores, restoresIn(d.calls))
                assertEquals("$failOn $how: the failures kept, each named by its step", steps, failures.map { it.message!!.substringBefore(":") })
            }
        }
        // A write refused on stderr or by its status where the value is
        // already the one to put back: the read back holds, and the refused
        // write is still its step's failure, the only one.
        val asFound = mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")
        val alreadyMatching = listOf(
            "wm size reset" to "the size put back",
            "wm density reset" to "the density put back",
            "settings put system accelerometer_rotation 1" to "auto-rotate put back",
            "settings put system user_rotation 0" to "the user rotation put back",
        )
        for (how in listOf(V07Fail.ERROR_ON_STDERR, V07Fail.STATUS_ONLY)) {
            for ((failOn, step) in alreadyMatching) {
                val d = V07FakeDevice(failOn, how, start = asFound)
                val failures = v07PutBack(d, found)
                assertEquals("$failOn $how, already as found: every restore still tried, in order", restores, restoresIn(d.calls))
                assertEquals("$failOn $how, already as found: the refused write alone", listOf(step), failures.map { it.message!!.substringBefore(":") })
                assertEquals("$failOn $how, already as found: the device as found", asFound, d.state.toMap())
            }
            // The same for a setting put back by deleting it.
            val unset = found.copy(user = null)
            val d = V07FakeDevice("settings delete system user_rotation", how, start = mapOf("accelerometer_rotation" to "1"))
            assertEquals(
                "settings delete $how, already unset: the refused delete alone",
                listOf("the user rotation put back"), v07PutBack(d, unset).map { it.message!!.substringBefore(":") },
            )
        }
        // The home key returning false, kept beside the test's own failure.
        val homeFalse = v07PutBack(V07FakeDevice("home", V07Fail.RETURNS_FALSE), found)
        assertEquals(listOf("the home screen: pressHome() returned false"), homeFalse.map { it.message })
        val ownAndHome = AssertionError("the test's own failure")
        v07ThrowAfterCleanup(ownAndHome, homeFalse)
        assertEquals("the home key's failure added to the test's own", homeFalse, ownAndHome.suppressed.toList())
        // The checks on their own. A write passes with status 0, nothing on
        // stderr, and an empty stdout ("Deleted 1 rows" for a delete); any
        // other stdout, anything on stderr, or another or no status fails.
        fun ok(out: String) = V07Run(out, "", 0)
        v07Write({ ok("") }, "wm size reset")
        v07Write({ ok("Deleted 1 rows") }, "settings delete system user_rotation")
        for ((run, command) in listOf(
            ok("Error: bad size") to "wm size reset",
            ok("") to "settings delete system user_rotation",
            V07Run("", "Error: bad size abc", 255) to "wm size reset",
            V07Run("", "Bad arguments", 0) to "settings put system user_rotation 0",
            V07Run("", "", 255) to "settings put system user_rotation 0",
            V07Run("Deleted 1 rows", "", 1) to "settings delete system user_rotation",
            V07Run("", "", null) to "input keyevent KEYCODE_TAB",
        )) {
            val thrown = runCatching { v07Write({ run }, command) }.exceptionOrNull()
            assertTrue("$command with $run fails", thrown is AssertionError)
        }
        // A read: the same status and stderr, and its own stdout.
        assertEquals(null, v07Override({ ok("Physical size: 1080x2424") }, "size"))
        assertEquals("320x640", v07Override({ ok("Physical size: 1080x2424\nOverride size: 320x640") }, "size"))
        for (run in listOf(ok("Error: no display"), V07Run("Physical size: 1080x2424", "a warning", 0), V07Run("Physical size: 1080x2424", "", 255))) {
            assertTrue("wm size with $run fails", runCatching { v07Override({ run }, "size") }.isFailure)
        }
        assertEquals(null, v07Setting({ ok("null") }, "user_rotation"))
        assertEquals("0", v07Setting({ ok("0") }, "user_rotation"))
        for (run in listOf(ok("Error: no such setting"), V07Run("", "Bad arguments", 255), V07Run("0", "", null))) {
            assertTrue("settings get with $run fails", runCatching { v07Setting({ run }, "user_rotation") }.isFailure)
        }
        // The status line the real shell has sh print, taken off stdout.
        assertEquals(V07Run("Physical size: 1080x2424", "", 0), v07Split("Physical size: 1080x2424\nv07-status=0\n", ""))
        assertEquals(V07Run("", "Error: bad size abc\n", 255), v07Split("v07-status=255\n", "Error: bad size abc\n"))
        assertEquals("no status line: no status", null, v07Split("Physical size: 1080x2424\n", "").status)

        // How the failures are thrown.
        val failures = v07PutBack(V07FakeDevice("wm size reset"), found)
        val own = AssertionError("the test's own failure")
        v07ThrowAfterCleanup(own, failures)
        assertEquals("the clean-up's failures added to the test's own", failures, own.suppressed.toList())
        val thrown = try {
            v07ThrowAfterCleanup(null, failures)
            null
        } catch (t: Throwable) { t }
        assertSame("the first clean-up failure thrown", failures[0], thrown)
        assertTrue("the second added to it", failures[0].suppressed.contains(failures[1]))
        v07ThrowAfterCleanup(null, emptyList())
    }

    /**
     * The set-up's screen ([v07SetScreen]) on made-up devices, with no
     * device touched. On one whose screen is 320 by 640 at 160 dpi already
     * (CI's emulator's is 320 by 640), `wm` keeps no override: the size and density are
     * witnessed in effect as the physical ones, and the clean-up then puts
     * back "no override" with no failure, the device as found. On one with
     * another screen, as the local emulator, they are witnessed as the
     * overrides. Its neighbours fail: a write refused, a read refused, and
     * a screen left at another size or density. The read on its own takes
     * the override where there is one and the physical value where not,
     * and fails with no "Physical" line, on stderr, or on a status.
     */
    @Test
    fun theSetUpWitnessesTheScreenInEffect() {
        val asFound = mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")
        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val ci = mapOf("size" to V07_SIZE, "density" to V07_DENSITY)

        val onCi = V07FakeDevice(null, start = asFound, physical = ci)
        v07SetScreen(onCi)
        assertEquals("CI's screen: no override kept", asFound, onCi.state.toMap())
        assertEquals("CI's screen: the clean-up has no failure", emptyList<String?>(), v07PutBack(onCi, found).map { it.message })
        assertEquals("CI's screen: the device as found", asFound, onCi.state.toMap())

        val local = V07FakeDevice(null, start = asFound)
        v07SetScreen(local)
        assertEquals("another screen: the overrides", mapOf("size" to V07_SIZE, "density" to V07_DENSITY) + asFound, local.state.toMap())
        assertEquals("another screen: the clean-up has no failure", emptyList<String?>(), v07PutBack(local, found).map { it.message })
        assertEquals("another screen: the device as found", asFound, local.state.toMap())

        // CI's screen only in part: its size, another density.
        val half = V07FakeDevice(null, start = asFound, physical = mapOf("size" to V07_SIZE, "density" to "420"))
        v07SetScreen(half)
        assertEquals("CI's size, another density: the density's override alone", mapOf("density" to V07_DENSITY) + asFound, half.state.toMap())

        for ((physical, failOn) in listOf(
            ci to "wm size $V07_SIZE", ci to "wm density $V07_DENSITY", ci to "wm size", ci to "wm density",
            mapOf("size" to "1080x2424", "density" to "420") to "wm size $V07_SIZE",
        )) {
            for (how in listOf(V07Fail.ERROR_ON_STDERR, V07Fail.STATUS_ONLY, V07Fail.PRINTS_AN_ERROR)) {
                val d = V07FakeDevice(failOn, how, start = asFound, physical = physical)
                assertTrue("$failOn $how on ${physical["size"]}: the set-up fails", runCatching { v07SetScreen(d) }.isFailure)
            }
        }
        // A write that reports success and changes nothing: the screen is
        // left at the emulator's own size, and the set-up fails.
        val base = V07FakeDevice(null, start = asFound)
        val unchanged = object : V07Device by base {
            override fun shell(command: String) = if (command == "wm size $V07_SIZE") V07Run("", "", 0) else base.shell(command)
        }
        assertTrue("a size that did not take: the set-up fails", runCatching { v07SetScreen(unchanged) }.isFailure)

        fun ok(out: String) = V07Run(out, "", 0)
        assertEquals(V07_SIZE, v07Effective({ ok("Physical size: 320x640") }, "size"))
        assertEquals(V07_SIZE, v07Effective({ ok("Physical size: 1080x2424\nOverride size: 320x640") }, "size"))
        assertEquals("1080x2424", v07Effective({ ok("Physical size: 1080x2424") }, "size"))
        for (run in listOf(ok(""), ok("Override size: 320x640"), ok("Physical size:"), V07Run("Physical size: 320x640", "Error", 0), V07Run("Physical size: 320x640", "", 255))) {
            assertTrue("wm size with $run fails", runCatching { v07Effective({ run }, "size") }.isFailure)
        }
    }

    /**
     * The real shell ([v07RealShell]) on this device keeps stdout, stderr
     * and the status apart, and a write the device refuses fails
     * [v07Write]. The refused write is `wm size abc`, which changes nothing
     * (the probe of 2026-12-05): the size override is read before and must
     * read the same after.
     */
    @Test
    fun theRealShellReportsStderrAndTheStatus() {
        val size0 = override("size")
        assertEquals("a command that succeeds", V07Run("v07", "", 0), shell("echo v07").let { it.copy(out = it.out.trim()) })
        val missing = shell("ls /v07-no-such-path")
        Log.i(V07_TAG, "android real shell: ${missing.said("ls /v07-no-such-path")}")
        assertTrue("a failing command: its status: $missing", missing.status != null && missing.status != 0)
        assertTrue("a failing command: its stderr: $missing", missing.err.isNotBlank())
        val refused = runCatching { write("wm size abc") }.exceptionOrNull()
        Log.i(V07_TAG, "android refused write: ${refused?.message}")
        assertTrue("wm size abc fails v07Write: $refused", refused is AssertionError && refused.message!!.contains("bad size"))
        assertEquals("the size override as read before", size0, override("size"))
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
