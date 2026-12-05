// L3 (tree and pixels) and L4 (TalkBack walk) for V02 High contrast
// preference on Android. Spec: docs/specs/V02-high-contrast.md, section 6.
//
// The request for more contrast is Android's contrast level (Settings,
// Display, Contrast; Android 14 and later), the secure setting
// `contrast_level`, set from the test's shell: "0.0" standard, "1.0" high.
// The engine reads it as MediaQueryData.highContrast (V12's FL-504, and the
// engine's AccessibilityBridge.setHighContrastFlag, read: any level above
// 0.0 is high contrast). A change of it while the app runs starts the app
// again (FL-504), so every level is set, and read back, before the example
// is opened, never while it is.
//
// Every contrast here is read from UiAutomation.takeScreenshot, at the
// emulator's own pixel ratio, never from the theme, with V01's measures,
// copied whole from V01's Android test (V01ColourContrastTest.kt on V01's
// branch): textContrast, edge, pieces, the settled screenshot, and the
// uinput keyboard. Their lengths are in logical pixels (dp) times the
// emulator's density. Where a text has no node of its own (a field's label,
// hint and error, a button's text), its box is found from the pixels of the
// control at rest, as V01's test does (materialField, cupertinoField), and
// kept for the other presentations, moved with its control's node.
//
// Every presentation is proven before a pixel is read, by a witness that is
// not the measured text: the device's setting read back (`settings get
// secure contrast_level`, `cmd uimode night`), the page's colour for the
// mode, the tree (no control has keyboard focus at rest; with focus, the
// node's focused flag). That the app was told of the contrast level is
// shown, for a good example, by its colours changing; for a bad one, whose
// colours must not change, by the good example of its kind opened in the
// same test at the same level, whose colours do.
//
// Each test reads the contrast level and "High contrast text" first, sets
// them to their baselines (0.0 and off) and checks them, and afterwards,
// however it ends, puts both back as they were (deleted where they were
// not set) and checks them (withBaseline). Night mode is set, read back,
// and put back by inNight, V01's. The animation scales are not changed:
// nothing measured here animates at rest, and a screenshot is read only
// once the screen has settled; the suite was run once with the three
// scales at 0, as CI's emulator starts (the spec, section 7).
//
// Not measured here: hover (the emulator has no mouse the test can drive),
// so bad-hovered-error's defect is measured in the widget tests and on the
// web only; a press; a contrast level changed while the example is open
// (the app starts again, FL-504).
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Bitmap
import android.graphics.Rect
import android.os.ParcelFileDescriptor
import android.app.Activity
import android.app.UiAutomation
import android.util.Log
import android.view.InputDevice
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.By
import kotlin.math.roundToInt
import java.io.IOException
import org.junit.After
import org.junit.AssumptionViolatedException
import org.junit.internal.AssumptionViolatedException as JUnitAssumption
import org.junit.runner.Description
import org.junit.runner.JUnitCore
import org.junit.runner.Request
import org.junit.runner.Result
import org.junit.runner.notification.RunNotifier
import org.junit.runners.ParentRunner
import org.junit.runners.model.Statement
import org.junit.Assume.assumeTrue
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val TAG = "V02"
private const val EDIT_TEXT = "android.widget.EditText"
private const val BUTTON = "android.widget.Button"
private const val VIEW = "android.view.View"
private const val BODY = "We reply within two days."

/** The app's page in light mode and in dark, as every example draws it at both contrast levels. */
private const val PAGE_LIGHT = 0xFBF8FF
private const val PAGE_DARK = 0x121318

/** Whether [c] is one of the app's two page colours: the witness that a frame of the app is drawn. */
private fun isPage(c: Int) = c == PAGE_LIGHT || c == PAGE_DARK

/** Each example's title, as the app shows it in the app bar. */
private val TITLES = mapOf(
    "good-material" to "Theme with more contrast on request",
    "good-cupertino" to "Cupertino grey with a contrast variant",
    "bad-ignores-preference" to "Theme that ignores the request",
    "bad-hovered-error" to "Field in error under the contrast theme",
    "bad-no-contrast-variant" to "Cupertino grey with no contrast variant",
)

private val MATERIAL = listOf("good-material", "bad-ignores-preference", "bad-hovered-error")

private fun luminance(c: Int): Double {
    fun lin(v: Int): Double { val s = v / 255.0; return if (s <= 0.04045) s / 12.92 else Math.pow((s + 0.055) / 1.055, 2.4) }
    return 0.2126 * lin((c shr 16) and 255) + 0.7152 * lin((c shr 8) and 255) + 0.0722 * lin(c and 255)
}

/** WCAG's contrast ratio between two colours (0xRRGGBB). */
private fun ratio(a: Int, b: Int): Double {
    val x = luminance(a); val y = luminance(b)
    return (maxOf(x, y) + 0.05) / (minOf(x, y) + 0.05)
}

/** The largest difference between two colours in any channel. */
private fun diff(a: Int, b: Int) = maxOf(
    Math.abs(((a shr 16) and 255) - ((b shr 16) and 255)),
    Math.abs(((a shr 8) and 255) - ((b shr 8) and 255)),
    Math.abs((a and 255) - (b and 255)))

private fun hex(c: Int) = String.format("#%06X", c and 0xFFFFFF)

private fun f2(d: Double) = "%.2f".format(d)

/** A screenshot's pixels as 0xRRGGBB. */
private class V02Shot(val width: Int, val height: Int, private val px: IntArray) {
    constructor(b: Bitmap) : this(b.width, b.height, IntArray(b.width * b.height).also { b.getPixels(it, 0, b.width, 0, 0, b.width, b.height) })
    /** The pixel at ([x], [y]); throws for one outside the capture, which flat indexing would read from another row. */
    fun at(x: Int, y: Int): Int {
        require(x in 0 until width && y in 0 until height) { "pixel ($x, $y) is outside the $width by $height capture" }
        return px[y * width + x] and 0xFFFFFF
    }

    /** Throws unless [r] lies wholly inside the capture. */
    fun contains(r: Rect, what: String) {
        require(r.left >= 0 && r.top >= 0 && r.right <= width && r.bottom <= height) { "$what, $r, is not inside the $width by $height capture" }
    }
}

/** What the text measure found. */
private class V02Text(val colour: Int, val lowest: Double, val under: Int, val textPixels: Int, val core: Int, val solid: Int) {
    override fun toString() =
        "text ${hex(colour)}, lowest ${f2(lowest)}:1 over ${hex(under)} ($core of $textPixels pixels the text colour, $solid solid)"
}

/**
 * The text measure (the spec, section 6, item 1; the widget tests'
 * _textContrast). [box] is the text's box in screenshot pixels. For each
 * column the colours round the text are the pixels 6 above the box and 6
 * below it; a pixel of the box that differs from both by more than 12 in
 * some channel is a text pixel; the text's colour is the commonest text pixel
 * (exact colour); and the contrast is the lowest, over every column with a
 * pixel of exactly that colour, of the text's colour against either colour
 * round it there. More than 20 text pixels are required.
 */
private fun textContrast(s: V02Shot, box: Rect): V02Text {
    val l = box.left; val r = box.right - 1; val t = box.top; val b = box.bottom - 1
    val above = t - 6; val below = b + 6
    s.contains(Rect(l, above, r + 1, below + 1), "the text box with the rows 6 above and below it")
    val counts = LinkedHashMap<Int, Int>()
    var textPixels = 0
    for (x in l..r) {
        val up = s.at(x, above); val down = s.at(x, below)
        for (y in t..b) {
            val c = s.at(x, y)
            if (diff(c, up) > 12 && diff(c, down) > 12) {
                textPixels++
                counts[c] = (counts[c] ?: 0) + 1
            }
        }
    }
    assertTrue("no text found in $box: $textPixels text pixels", textPixels > 20)
    // As the widget tests' reduce: on a tie the colour met first is kept.
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most) { colour = c; most = n }
    var lowest = Double.POSITIVE_INFINITY; var under = 0
    for (x in l..r) {
        var has = false
        var y = t
        while (y <= b && !has) { has = s.at(x, y) == colour; y++ }
        if (!has) continue
        for (c in listOf(s.at(x, above), s.at(x, below))) {
            val q = ratio(colour, c)
            if (q < lowest) { lowest = q; under = c }
        }
    }
    // Pixels of the text's colour whose four neighbours are that colour too:
    // the inside of a stroke (the web tree spec's rule, 2026-11-28). At CI's
    // 160 dpi a 12 sp text can be drawn with no such pixel, and the
    // commonest colour is then an anti-aliased one (2026-12-03): such a
    // text is logged and not judged there (judgedAtLeast).
    var solid = 0
    for (x in l + 1 until r) for (y in t + 1 until b) {
        if (s.at(x, y) == colour && s.at(x - 1, y) == colour && s.at(x + 1, y) == colour &&
            s.at(x, y - 1) == colour && s.at(x, y + 1) == colour) solid++
    }
    return V02Text(colour, lowest, under, textPixels, most, solid)
}

/** What the edge measure found. */
private class V02Edge(val start: Int, val edge: Int, val end: Int) {
    /** The edge against where the walk began (outside the control) and where it ended (inside). */
    val outside get() = ratio(edge, start)
    val inside get() = ratio(edge, end)
    override fun toString() = "edge ${hex(edge)}: ${f2(outside)}:1 against ${hex(start)}, ${f2(inside)}:1 against ${hex(end)}"
}

/**
 * The edge measure (section 6, item 2; _edge): from ([x0], [y0]), a pixel
 * outside the control, [steps] pixels in the direction ([dx], [dy]); the edge
 * is the pixel on the way that contrasts most with the first, taken against
 * the first and against the last.
 */
private fun edge(s: V02Shot, x0: Int, y0: Int, dx: Int, dy: Int, steps: Int): V02Edge {
    s.at(x0 + dx * steps, y0 + dy * steps) // the walk's far end, inside
    val start = s.at(x0, y0)
    var e = start
    for (i in 1..steps) {
        val c = s.at(x0 + dx * i, y0 + dy * i)
        if (ratio(c, start) > ratio(e, start)) e = c
    }
    return V02Edge(start, e, s.at(x0 + dx * steps, y0 + dy * steps))
}

/** The commonest colour of [r]. */
private fun commonest(s: V02Shot, r: Rect): Int {
    val counts = HashMap<Int, Int>()
    for (y in r.top until r.bottom) for (x in r.left until r.right) counts.merge(s.at(x, y), 1, Int::plus)
    var colour = 0; var most = -1
    for ((c, n) in counts) if (n > most || (n == most && c < colour)) { colour = c; most = n }
    return colour
}

/**
 * What is drawn in [region]: the bounding boxes of the pixels that differ
 * from [bg] by more than [threshold] in some channel, split where [gap] or
 * more columns in a row have none, left to right. With [lineOver], a pixel in
 * a run of such pixels along a row that long or longer, or in a run that
 * reaches the region's left or right side, is left out first: a control's
 * edge, not a letter.
 */
private fun pieces(s: V02Shot, region: Rect, bg: Int, gap: Int, threshold: Int = 12, lineOver: Int? = null): List<Rect> {
    val w = region.width(); val h = region.height()
    val on = BooleanArray(w * h)
    for (y in 0 until h) for (x in 0 until w) on[y * w + x] = diff(s.at(region.left + x, region.top + y), bg) > threshold
    if (lineOver != null) {
        for (y in 0 until h) {
            var x = 0
            while (x < w) {
                if (!on[y * w + x]) { x++; continue }
                var e = x
                while (e < w && on[y * w + e]) e++
                if (e - x >= lineOver || x == 0 || e == w) for (k in x until e) on[y * w + k] = false
                x = e
            }
        }
    }
    val columns = (0 until w).map { x -> (0 until h).any { y -> on[y * w + x] } }
    val out = mutableListOf<Rect>()
    var x = 0
    while (x < w) {
        if (!columns[x]) { x++; continue }
        var end = x; var empty = 0; var k = x
        while (k < w && empty < gap) {
            if (columns[k]) { end = k; empty = 0 } else empty++
            k++
        }
        var top = h; var bottom = -1
        for (cx in x..end) for (y in 0 until h) if (on[y * w + cx]) { top = minOf(top, y); bottom = maxOf(bottom, y) }
        out.add(Rect(region.left + x, region.top + top, region.left + end + 1, region.top + bottom + 1))
        x = end + 1
    }
    return out
}

private fun Rect.grown(n: Int) = Rect(left - n, top - n, right + n, bottom + n)
private fun Rect.shrunk(dx: Int, dy: Int) = Rect(left + dx, top + dy, right - dx, bottom - dy)

/**
 * A USB keyboard registered with the shell's `uinput` tool for as long as
 * the session is open (V14's and V01's). Its keys reach the app
 * through the kernel, as a real keyboard's do, and turn Flutter's focus
 * highlights on, which keys from the virtual keyboard do not (FL-433).
 * Closing the session removes the device ([attached] says whether it is
 * still there). One left by an earlier run would make the wait for the
 * registration pass at once, so none may be there before it.
 *
 * Once the session is open, whatever the registration meets (a failed
 * device read, an interrupt in a wait, a timeout) closes both of its
 * descriptors before the constructor gives up: the caller never gets the
 * keyboard, so nothing else could close it. The original failure escapes,
 * with any failure to close added to it, and the interrupt status is kept.
 * [pause] is the waits, a seam for the fault controls.
 */
private class V02Keyboard(
    automation: UiAutomation,
    dumpsys: () -> String,
    pause: (Long) -> Unit = { Thread.sleep(it) },
) : AutoCloseable {
    init {
        assertTrue("a \"$NAME\" is already attached, left by an earlier run", !attached())
    }

    private val fds: Array<ParcelFileDescriptor> = automation.executeShellCommandRw("uinput -")
    private val stdin = try {
        ParcelFileDescriptor.AutoCloseOutputStream(fds[1])
    } catch (t: Throwable) {
        throw failed(t, listOf({ fds[1].close() }, { fds[0].close() }))
    }

    init {
        try {
            send("""{"id":1,"command":"register","name":"$NAME","vid":4660,"pid":22137,"bus":"usb",""" +
                """"configuration":[{"type":"UI_SET_EVBIT","data":["EV_KEY","EV_SYN"]},""" +
                """{"type":"UI_SET_KEYBIT","data":["KEY_TAB","KEY_SPACE","KEY_ENTER","KEY_LEFTSHIFT","KEY_DOWN","KEY_UP"]}]}""")
            // Android has to have configured the device before its keys count.
            val end = System.currentTimeMillis() + 10_000
            while (!dumpsys().contains(NAME)) {
                if (System.currentTimeMillis() > end) throw AssertionError("the uinput keyboard was not registered")
                pause(POLL_MILLIS)
            }
            pause(SETTLE_MILLIS)
        } catch (t: Throwable) {
            throw failed(t, closing())
        }
    }

    /**
     * The steps that end the session, each run whatever the one before did:
     * the end of stdin (uinput exits, which removes the device, and its
     * descriptor closes), then stdout read to its end and closed.
     */
    private fun closing(): List<() -> Unit> = listOf(
        { stdin.close() },
        { ParcelFileDescriptor.AutoCloseInputStream(fds[0]).use { it.readBytes() } },
    )

    private fun send(json: String) {
        stdin.write((json + "\n").toByteArray())
        stdin.flush()
    }

    /** Presses and releases [key], a Linux key name such as KEY_TAB. */
    fun press(key: String) = send(
        """{"id":1,"command":"inject","events":["EV_KEY","$key",1,"EV_SYN","SYN_REPORT",0,""" +
            """"EV_KEY","$key",0,"EV_SYN","SYN_REPORT",0]}""")

    /** Ends the session: every step is run; the first failure is thrown, with the rest added. */
    override fun close() {
        val problems = runEach(closing())
        if (problems.isNotEmpty()) throw problems.first().also { first -> problems.drop(1).forEach(first::addSuppressed) }
    }

    companion object {
        const val NAME = "V02 test keyboard"
        const val POLL_MILLIS = 200L
        const val SETTLE_MILLIS = 1_000L

        /** Runs every step, whatever the others throw, and returns what they threw. */
        private fun runEach(steps: List<() -> Unit>): List<Throwable> = steps.mapNotNull { step ->
            try {
                step(); null
            } catch (t: Throwable) {
                t
            }
        }

        /**
         * [t], once [steps] have closed what the session holds, with their
         * failures added to it. The interrupt status is cleared while they
         * run and set again after, also when [t] is the interrupt.
         */
        private fun failed(t: Throwable, steps: List<() -> Unit>): Throwable {
            val interrupted = Thread.interrupted() || t is InterruptedException
            runEach(steps).forEach(t::addSuppressed)
            if (interrupted) Thread.currentThread().interrupt()
            return t
        }

        /** Whether an input device of this name is attached to the device now. */
        fun attached(): Boolean = InputDevice.getDeviceIds().any { InputDevice.getDevice(it)?.name == NAME }
    }
}

@RunWith(AndroidJUnit4::class)
class V02HighContrastTest : TechniqueTest("V02") {
    private val density = inst.targetContext.resources.displayMetrics.density

    /** [n] logical pixels in screenshot pixels. */
    private fun dp(n: Number) = (n.toDouble() * density).roundToInt()

    /**
     * Whether [t] is [min]:1 or more, where it is judged: a text with a
     * solid stroke (6 pixels or more inside its strokes). Below 2 pixels a
     * dp (CI's 160 dpi) a text with no solid stroke is logged and passes;
     * at the emulator's own density every text must have one, or the test
     * fails.
     */
    private fun judgedAtLeast(t: V02Text, min: Double, what: String): Boolean {
        if (t.solid >= 6) return t.lowest >= min
        assertTrue("$what: no solid stroke at ${density * 160} dpi: $t", density < 2)
        Log.i(TAG, "android not judged (no solid stroke): $what: $t")
        return true
    }

    private var keyboard: V02Keyboard? = null

    /**
     * Removes the test's keyboard, if it registered one, and asserts it is
     * gone. The wait runs even if the close throws; the interrupt status is
     * cleared while they run, so the wait can, and set again after.
     */
    @After
    fun removeKeyboard() {
        val k = keyboard ?: return
        keyboard = null
        val interrupted = Thread.interrupted()
        var failure: Throwable? = null
        try {
            k.close()
        } catch (t: Throwable) {
            failure = t
        }
        try {
            waitFor("the uinput keyboard removed", 10_000) { !V02Keyboard.attached() }
        } catch (t: Throwable) {
            val first = failure
            if (first == null) failure = t else first.addSuppressed(t)
        }
        if (interrupted) Thread.currentThread().interrupt()
        failure?.let { throw it }
    }

    // --- Opening, waiting, and the device's settings ---------------------

    /** Opens [slug] and scrolls to its end; with [keys], registers the keyboard first. */
    private fun open(slug: String, keys: Boolean = false) {
        if (keys && keyboard == null) keyboard = V02Keyboard(automation, dumpsys = { device.executeShellCommand("dumpsys input") })
        openExample(slug, By.desc(TITLES.getValue(slug)), settleMillis = 500)
        scrollToEnd()
    }

    /**
     * Waits up to [millis] for [ok]. A lookup that misses (node() and
     * revealed() throw an AssertionError) counts as not yet, and is tried
     * again; the last miss is reported if time runs out.
     */
    private fun waitFor(what: String, millis: Long = 5_000, ok: () -> Boolean) {
        val end = System.currentTimeMillis() + millis
        var miss: String? = null
        while (System.currentTimeMillis() < end) {
            try {
                if (ok()) return
                miss = null
            } catch (e: AssertionError) {
                miss = e.message
            }
            Thread.sleep(150)
        }
        throw AssertionError("timed out waiting for $what" + (miss?.let { ": $it" } ?: ""))
    }

    private fun nodeNow(id: String): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitFor("node $id") { found = node(id); true }
        return found!!
    }

    private fun bounds(id: String): Rect = Rect().also { nodeNow(id).getBoundsInScreen(it) }

    private fun namedNow(name: String): AccessibilityNodeInfo {
        var found: AccessibilityNodeInfo? = null
        waitFor("one node named \"$name\"") {
            val all = all().filter { it.name() == name }
            if (all.size == 1) found = all.single()
            all.size == 1
        }
        return found!!
    }

    private fun boundsNamed(name: String): Rect = Rect().also { namedNow(name).getBoundsInScreen(it) }

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    private fun nightMode(): String = shell("cmd uimode night").removePrefix("Night mode:").trim()

    private fun setNight(value: String) {
        shell("cmd uimode night $value")
        waitFor("night mode $value") { nightMode() == value }
    }

    /**
     * V01's: runs [block] once for each night mode of [values], set by the
     * device's own setting, each asserted to have taken; the value read
     * first is put back afterwards, whatever happens, and asserted back.
     * The putting back is guarded as putBack's is (the eighth review of
     * pull request 226, which asked for every clean-up in the file): an
     * interrupt is cleared while it runs and set again after, anything it
     * throws is reported with the test's own failure (cleanUpReport), not
     * in place of it.
     */
    private fun inNight(values: List<String>, block: (String) -> Unit) {
        val original = nightMode()
        assertTrue("night mode is one the test can put back: $original", original in listOf("yes", "no", "auto"))
        guarded({
            for (value in values) {
                setNight(value)
                assertEquals("night mode took", value, nightMode())
                block(value)
            }
        }) { failure ->
            val problems = mutableListOf<Throwable>()
            var interrupted = Thread.interrupted()
            try {
                shell("cmd uimode night $original")
                waitFor("night mode back to $original") { nightMode() == original }
            } catch (t: Throwable) {
                if (t is InterruptedException || Thread.interrupted()) interrupted = true
                problems += t
            }
            Log.i(TAG, "android night mode put back to ${runCatching { nightMode() }.getOrElse { "unread: $it" }} (was $original)")
            if (interrupted) Thread.currentThread().interrupt()
            cleanUpReport(failure, problems)
        }
    }

    private fun mode(dark: Boolean) = if (dark) "dark" else "light"

    /** A secure setting as `settings get` reads it: "null" when it is not set. */
    private fun secure(key: String): String = shell("settings get secure $key")

    /** The contrast level now, "0.0" when it is not set. */
    private fun contrast(): String = secure("contrast_level").let { if (it == "null") "0.0" else it }

    /** The app's activities that are not yet destroyed (read on the main thread). */
    private fun liveActivities(): List<Activity> {
        var live = emptyList<Activity>()
        inst.runOnMainSync {
            val monitor = ActivityLifecycleMonitorRegistry.getInstance()
            live = Stage.values().filter { it != Stage.DESTROYED }.flatMap { monitor.getActivitiesInStage(it) }
        }
        return live
    }

    /**
     * Closes the app before the contrast level is changed: finishes each of
     * its activities and waits until the lifecycle monitor has none left
     * that is not destroyed (the witness), failing with what is left.
     *
     * A change of the level gives a running activity a new start (FL-504).
     * On CI's emulator that new activity was still drawing its first frame
     * when the next example's start, or the end of the test, took it down,
     * and the emulator logged "bad color buffer handle" each time; after
     * it, screenshots of the app read #000000 across the page for 15 s and
     * more, in three tests running (about 70 s) in run 47498989319, and in
     * three earlier runs on this branch, where V12, V13 and V14 failed
     * after V02 (runs 47385602775 and 47349612444). No other class's batch
     * logged the error. With no activity running at the change there is no
     * new start to take down.
     */
    private fun closeApp() {
        inst.runOnMainSync {
            val monitor = ActivityLifecycleMonitorRegistry.getInstance()
            Stage.values().filter { it != Stage.DESTROYED }
                .flatMap { monitor.getActivitiesInStage(it) }
                .forEach { it.finish() }
        }
        waitFor("every activity of the app destroyed before the contrast level changes", 10_000) {
            val live = liveActivities()
            if (live.isNotEmpty()) throw AssertionError("still live: $live")
            true
        }
    }

    /**
     * Sets the contrast level to [level], with the app closed first
     * ([close], closeApp but for the fault-injection tests), and waits
     * until it reads so; then still waits 2 s, the wait kept from before
     * the app was closed first, past the new start the change gives an app
     * that is running (FL-504): the app's process, which the test shares,
     * takes the change too. If the close throws, whatever it throws, the
     * level is not written: nothing is left half changed, and the caller's
     * clean-up (putBack) puts back what was changed before.
     */
    private fun setContrast(level: String, close: () -> Unit = ::closeApp) {
        close()
        shell("settings put secure contrast_level $level")
        // A device on which the level cannot be set (before Android 14 it
        // does not exist) skips the test, with the reason: nothing is
        // measured at a level that did not take.
        val took = try {
            waitFor("contrast level $level") { contrast().toDouble() == level.toDouble() }
            true
        } catch (e: AssertionError) {
            Log.i(TAG, "android contrast level $level did not take: ${e.message}")
            false
        }
        assumeTrue("the contrast level $level could not be set on this device (it reads ${contrast()})", took)
        Thread.sleep(2_000)
    }

    /** The two settings withBaseline sets and puts back. */
    private val baselineKeys = listOf("contrast_level", "high_text_contrast_enabled")

    /**
     * withBaseline's clean-up: closes the app ([close], closeApp but for
     * the fault-injection tests), then puts each setting of [saved] back
     * (deleted where it was not set) and reads it back, each in its own
     * guarded step, whatever the close or the other setting did. Every
     * failure is collected, a close that throws anything included (the
     * seventh review of pull request 226, Codex: a runtime exception from
     * runOnMainSync, or an InterruptedException from the close's polling,
     * left before the settings were put back). An interrupt is cleared
     * while the settings are put back, so that the shell commands run, and
     * set again afterwards if one was caught or pending. Returns what the
     * caller throws, by cleanUpReport.
     */
    private fun putBack(saved: Map<String, String>, testFailure: Throwable?, close: () -> Unit): Throwable? {
        val problems = mutableListOf<Throwable>()
        var interrupted = false
        try {
            close()
        } catch (t: Throwable) {
            if (t is InterruptedException) interrupted = true
            problems += t
        }
        val (restoring, interruptedRestoring) = putEach(saved)
        problems += restoring
        if (interruptedRestoring) interrupted = true
        val after = saved.keys.associateWith { k -> runCatching { secure(k) }.getOrElse { "unread: $it" } }
        Log.i(TAG, "android settings after the test: $after")
        if (interrupted) Thread.currentThread().interrupt()
        return cleanUpReport(testFailure, problems)
    }

    /** Puts the secure setting [k] back to [v], as `settings get` read it: deleted where it read "null". */
    private fun putSetting(k: String, v: String) {
        if (v == "null") shell("settings delete secure $k") else shell("settings put secure $k $v")
    }

    /**
     * Puts each setting of [saved] back with [put] (putSetting but for the
     * fault-injection test) and reads it back, each setting in its own
     * guarded step, so that a put or a read that throws (an IOException
     * from UiDevice.executeShellCommand, say) does not keep the next
     * setting from being put back. An interrupt pending at the start is
     * cleared, so that the shell commands run. Returns every failure, and
     * whether an interrupt was pending or met, for the caller to set again.
     */
    private fun putEach(saved: Map<String, String>, put: (String, String) -> Unit = ::putSetting): Pair<List<Throwable>, Boolean> {
        val problems = mutableListOf<Throwable>()
        var interrupted = Thread.interrupted()
        for ((k, v) in saved) {
            try {
                put(k, v)
                val now = secure(k)
                if (now != v) problems += AssertionError("$k not put back: before the test $v, after $now")
            } catch (t: Throwable) {
                if (t is InterruptedException) interrupted = true
                if (Thread.interrupted()) interrupted = true
                problems += AssertionError("$k not put back", t)
            }
        }
        return problems to interrupted
    }

    /**
     * What a test ends with, from its own failure [testFailure] (null if
     * it passed) and its clean-up's [problems]. With no problem, the
     * test's own end. After a test that failed, its failure, with every
     * problem added to it. After a test that passed, the first problem,
     * with the rest added to it. After a test that stopped on an
     * assumption, which JUnit 4 reports as skipped without looking at what
     * was added to it (the eighth review of pull request 226, Codex: a
     * level that did not take, then a failed clean-up, showed as a skip
     * with the device left changed), an AssertionError with the
     * assumption as its cause and every problem added: a failure.
     */
    private fun cleanUpReport(testFailure: Throwable?, problems: List<Throwable>): Throwable? {
        if (problems.isEmpty()) return testFailure
        if (testFailure is JUnitAssumption) {
            val e = AssertionError("the clean-up failed after the test stopped on an assumption (${testFailure.message}): ${problems.first().message}", testFailure)
            problems.forEach { e.addSuppressed(it) }
            return e
        }
        if (testFailure != null) {
            problems.forEach { testFailure.addSuppressed(it) }
            return testFailure
        }
        val first = problems.first()
        problems.drop(1).forEach { first.addSuppressed(it) }
        return first
    }

    /**
     * Runs [body], then, however it ended, [cleanUp] with the body's
     * failure (null if it passed). Throws what cleanUp returns when that is
     * not the body's own failure; the body's failure is thrown as it is
     * otherwise. withBaseline's shape, and the runner-level control's.
     */
    private fun guarded(body: () -> Unit, cleanUp: (Throwable?) -> Throwable?) {
        var failure: Throwable? = null
        try {
            body()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            val report = cleanUp(failure)
            if (report != null && report !== failure) throw report
        }
    }

    /**
     * Runs [block] from a checked baseline: reads the contrast level and
     * "High contrast text" (high_text_contrast_enabled) first, sets them
     * to 0.0 and 0 and checks them, and afterwards, however it ends, puts
     * each back as it was (deleted where it was not set) and checks it. A
     * failed restore is reported as cleanUpReport says.
     */
    private fun withBaseline(block: () -> Unit) {
        val saved = baselineKeys.associateWith { secure(it) }
        Log.i(TAG, "android settings before the test: $saved")
        // The app is closed before the level is put back, as before any
        // change of it (closeApp); each setting is put back whatever the
        // close did (putBack).
        guarded({
            // The text size and bold text, asserted at their defaults, not
            // assumed (the coordinator, 2026-12-03, after another
            // technique left the simulator's text size enlarged): a wrong
            // starting size fails instead of being measured.
            val scale = shell("settings get system font_scale")
            assertTrue("the font scale is the default 1.0: $scale", scale == "null" || scale.toDouble() == 1.0)
            val bold = secure("font_weight_adjustment")
            assertTrue("bold text is off: $bold", bold == "null" || bold == "0")
            setContrast("0.0")
            shell("settings put secure high_text_contrast_enabled 0")
            assertEquals("the baseline contrast level", 0.0, contrast().toDouble(), 0.0)
            assertEquals("\"High contrast text\" off", "0", secure("high_text_contrast_enabled"))
            block()
        }) { failure -> putBack(saved, failure, ::closeApp) }
    }

    // --- Screenshots -------------------------------------------------------

    /**
     * A screenshot's pixels. The screenshot, and the copy a hardware bitmap
     * needs before its pixels can be read, are recycled before it returns,
     * whatever the copy or the read throws.
     */
    private fun shot(): V02Shot {
        val taken = automation.takeScreenshot() ?: throw AssertionError("UiAutomation took no screenshot")
        var copy: Bitmap? = null
        try {
            val readable = if (taken.config != Bitmap.Config.HARDWARE) taken else
                (taken.copy(Bitmap.Config.ARGB_8888, false) ?: throw AssertionError("the screenshot could not be copied")).also { copy = it }
            return V02Shot(readable)
        } finally {
            copy?.recycle()
            taken.recycle()
        }
    }

    /** The most pixels a field's caret covers: 3 dp by 30 dp. */
    private fun caret() = dp(3) * dp(30)

    /** V01's: a screenshot once [region] has stopped changing (two, 300 ms apart, differing in no more than a caret). */
    private fun settled(region: Rect): V02Shot {
        var last = shot()
        var changed = -1
        repeat(20) {
            Thread.sleep(300)
            val next = shot()
            val a = last; val b = next
            changed = 0
            val r = Rect(region).apply { intersect(0, 0, b.width, b.height) }
            for (y in r.top until r.bottom) for (x in r.left until r.right) if (diff(a.at(x, y), b.at(x, y)) > 12) changed++
            last = next
            if (changed <= caret()) return b
        }
        throw AssertionError("the screen did not settle in $region: $changed pixels changed in the last 300 ms")
    }

    private fun screenRegion(): Rect {
        val h = device.displayHeight
        return Rect(0, h / 25, device.displayWidth, h - h / 25)
    }

    /** The page's colour in the 8 dp strip at the screen's left edge, level with [near]. */
    private fun pageBeside(s: V02Shot, near: Rect) = commonest(s, Rect(0, near.top, dp(8), near.bottom))

    /**
     * A settled screenshot of [region] once the app has drawn a frame:
     * polls, settled screenshot by settled screenshot, until the page
     * beside the node [id] reads one of the app's two page colours
     * ([PAGE_LIGHT] or [PAGE_DARK], the same at both contrast levels), and
     * fails with the colour read if in 15 s it never does. On CI's
     * emulator (API 35, 320 by 640 at 160 dpi) a screenshot taken about a
     * second after an example opened read #000000 across the screen: the
     * example's nodes were in the tree, and a settled screenshot taken,
     * before a frame of the new activity was drawn (2026-12-04, run
     * 47349612444). Returns the screenshot and the node's bounds read
     * once the frame is drawn.
     */
    private fun drawn(region: Rect, id: String): Pair<V02Shot, Rect> {
        val end = System.currentTimeMillis() + 15_000
        var read = -1
        while (true) {
            val f = bounds(id)
            val s = settled(region)
            read = pageBeside(s, f)
            if (isPage(read)) return s to f
            Log.i(TAG, "android no frame drawn yet beside $id: the page reads ${hex(read)}")
            if (System.currentTimeMillis() >= end) break
        }
        throw AssertionError("no frame of the app drawn in 15 s: the page beside $id reads ${hex(read)}, " +
            "not ${hex(PAGE_LIGHT)} or ${hex(PAGE_DARK)}")
    }

    /** The page's colour beside [near]: [PAGE_DARK] in dark mode and [PAGE_LIGHT] in light, the mode's witness. */
    private fun page(s: V02Shot, near: Rect, dark: Boolean): Int {
        val p = pageBeside(s, near)
        assertEquals("the page in ${mode(dark)} mode", hex(if (dark) PAGE_DARK else PAGE_LIGHT), hex(p))
        return p
    }

    private fun imeTop(): Int {
        val ime = automation.windows.firstOrNull { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD }
            ?: return device.displayHeight
        return Rect().also { ime.getBoundsInScreen(it) }.top
    }

    private fun onScreen(what: String, r: Rect) {
        val bottom = imeTop()
        assertTrue("$what is wholly on the screen and above the soft keyboard (top $bottom): $r",
            r.top >= 0 && r.left >= 0 && r.right <= device.displayWidth && r.bottom <= bottom)
    }

    private fun measured(s: V02Shot, what: String, box: Rect): V02Text {
        onScreen(what, box.grown(7))
        val m = textContrast(s, box)
        Log.i(TAG, "android $what: $m")
        return m
    }

    private fun measuredEdge(s: V02Shot, what: String, page: Int, x0: Int, y0: Int, dx: Int, dy: Int, steps: Int): V02Edge {
        val e = edge(s, x0, y0, dx, dy, steps)
        Log.i(TAG, "android $what: $e")
        assertTrue("$what: the walk starts on the page (${hex(page)}), not ${hex(e.start)}: $e", diff(e.start, page) <= 2)
        return e
    }

    // --- Where each text is ----------------------------------------------

    /** A box found at rest, kept relative to its control's node so that it moves with it. */
    private inner class Box(val id: String?, val name: String?, rest: Rect, at: Rect) {
        private val dx = rest.left - at.left
        private val dy = rest.top - at.top
        private val w = rest.width()
        private val h = rest.height()
        private val size = Pair(at.width(), at.height())

        fun now(): Rect {
            val at = if (id != null) bounds(id) else boundsNamed(name!!)
            assertEquals("${id ?: name} kept its size", size, Pair(at.width(), at.height()))
            return Rect(at.left + dx, at.top + dy, at.left + dx + w, at.top + dy + h)
        }
    }

    private fun boxOf(id: String, rest: Rect) = Box(id, null, rest, bounds(id))

    private fun ownText(name: String) = Box(null, name, boundsNamed(name), boundsNamed(name))

    private fun pieceOf(s: V02Shot, region: Rect, what: String): Rect {
        val ps = pieces(s, region, commonest(s, region), dp(8))
        Log.i(TAG, "android $what pieces in $region: $ps")
        assertEquals("$what: pieces drawn in $region: $ps", 1, ps.size)
        return ps.single()
    }

    /**
     * V01's materialField, with the outlined box's own height: the label is
     * what is drawn on the field's top edge (the row with the most pixels
     * off the page near the node's top), the edge left out; the hint is
     * what is drawn inside the 48 dp box below that band; and, with
     * [error], the error is what is drawn in the 20 dp below the box.
     */
    private inner class MaterialField(s: V02Shot, val id: String, page: Int, what: String, error: Boolean) {
        val label: Box
        val hint: Box
        val error: Box?
        val edgeY: Int

        init {
            val f = bounds(id)
            val l = f.left + dp(6); val r = f.right - dp(6)
            var top = -1; var most = -1
            for (y in f.top - dp(4) until minOf(f.bottom, f.top + dp(24))) {
                var n = 0
                for (x in l until r) if (diff(s.at(x, y), page) > 12) n++
                if (n > most) { most = n; top = y }
            }
            assertTrue("$what: the field's top edge is a line across it: $most of ${r - l} pixels", most > (r - l) / 2)
            edgeY = top
            val band = Rect(l, top - dp(12), r, top + dp(12))
            val all = pieces(s, band, page, dp(8), lineOver = dp(12))
            val labels = all.filter { it.height() >= dp(4) }
            Log.i(TAG, "android $what field $f, top edge at $top; pieces in $band: $all")
            assertEquals("$what: one label is drawn on the field's top edge: $all", 1, labels.size)
            label = boxOf(id, labels.single().grown(2))
            val inside = Rect(l, band.bottom + dp(1), r, top + dp(42))
            hint = boxOf(id, pieceOf(s, inside, "$what hint").grown(2))
            this.error = if (!error) null else {
                // The box's bottom edge, found as its top edge is (the row
                // with the most pixels off the page, 40 to 64 dp below the
                // top edge), and the error in the 20 dp below it: at CI's
                // 320 by 640 at 160 dpi a fixed band from the top edge took
                // in the bottom edge as well (2026-12-03).
                var bottom = -1; var across = -1
                for (y in top + dp(40) until minOf(s.height, top + dp(64))) {
                    var n = 0
                    for (x in l until r) if (diff(s.at(x, y), page) > 12) n++
                    if (n > across) { across = n; bottom = y }
                }
                assertTrue("$what: the box's bottom edge is a line across it: $across of ${r - l} pixels", across > (r - l) / 2)
                val below = Rect(f.left + dp(2), bottom + dp(3), f.right - dp(2), bottom + dp(23))
                Log.i(TAG, "android $what field bottom edge at $bottom")
                boxOf(id, pieceOf(s, below, "$what error").grown(2))
            }
        }
    }

    /** The label above a Cupertino field and the placeholder inside it, at rest (V01's cupertinoField). */
    private fun cupertinoField(s: V02Shot, id: String, what: String): Pair<Box, Box> {
        val f = bounds(id)
        val above = Rect(f.left, f.top - dp(30), f.right, f.top - dp(1))
        val label = pieces(s, above, commonest(s, above), dp(8))
        Log.i(TAG, "android $what label pieces in $above: $label")
        assertTrue("$what: a label above the field: $label", label.isNotEmpty())
        val placeholder = pieceOf(s, f.shrunk(dp(3), dp(3)), "$what placeholder")
        return boxOf(id, label.first().grown(2)) to boxOf(id, placeholder.grown(2))
    }

    /** What is measured on one example, at rest: each text and each edge. */
    private class Measures(val texts: Map<String, V02Text>, val edges: Map<String, V02Edge>) {
        val colours get() = texts.values.map { it.colour } + edges.values.map { it.edge }
        override fun toString() = texts.entries.joinToString("; ") { "\"${it.key}\" ${it.value}" } +
            "; " + edges.entries.joinToString("; ") { "${it.key} ${it.value}" }
    }

    /** Where [slug]'s texts are, found at rest. */
    private inner class Layout(val slug: String, s: V02Shot, page: Int) {
        val boxes = LinkedHashMap<String, Box>()
        val field = "v02-$slug-email"

        init {
            if (slug in MATERIAL) {
                boxes["body"] = ownText(BODY)
                val m = MaterialField(s, field, page, slug, error = slug == "bad-hovered-error")
                boxes["label"] = m.label
                boxes["hint"] = m.hint
                m.error?.let { boxes["error"] = it }
                val b = bounds("v02-$slug-send")
                boxes["send"] = boxOf("v02-$slug-send", pieceOf(s, b.shrunk(dp(20), dp(8)), "$slug send").grown(2))
            } else {
                val (label, placeholder) = cupertinoField(s, field, slug)
                boxes["label"] = label
                boxes["placeholder"] = placeholder
            }
        }

        fun measure(s: V02Shot, page: Int, what: String): Measures {
            val texts = boxes.mapValues { (k, b) -> measured(s, "$what $k", b.now()) }
            val f = bounds(field)
            val edges = LinkedHashMap<String, V02Edge>()
            if (slug in MATERIAL) {
                val mid = f.top + dp(24)
                edges["field edge"] = measuredEdge(s, "$what field edge", page, f.left - dp(4), mid, 1, 0, dp(10))
                val send = bounds("v02-$slug-send")
                edges["button outline"] = measuredEdge(s, "$what button outline", page, send.left - dp(2), send.centerY(), 1, 0, dp(10))
            } else {
                edges["field edge"] = measuredEdge(s, "$what field edge", page, f.left - dp(2), f.centerY(), 1, 0, dp(6))
            }
            return Measures(texts, edges)
        }
    }

    /** No control of [slug] has keyboard focus: the state at rest, in the tree. */
    private fun atRest(slug: String) = waitFor("$slug: no control has keyboard focus at rest") { stop(slug) == "none" }

    /**
     * Opens [slug] at contrast level [level] and night mode [dark] (both
     * set already), finds its texts, and measures them.
     */
    private fun measuredAt(slug: String, level: String, dark: Boolean): Measures {
        assertEquals("the contrast level reads $level before $slug opens", level.toDouble(), contrast().toDouble(), 0.0)
        open(slug)
        atRest(slug)
        val (s, f) = drawn(screenRegion(), "v02-$slug-email")
        val page = page(s, f, dark)
        val what = "$slug ${mode(dark)} contrast $level"
        val m = Layout(slug, s, page).measure(s, page, what)
        Log.i(TAG, "android $what: $m")
        return m
    }

    // --- Keyboard focus --------------------------------------------------

    private fun key(name: String) {
        val k = keyboard ?: throw AssertionError("no keyboard registered")
        k.press("KEY_$name")
        Thread.sleep(500)
    }

    /** The control with keyboard focus: its identifier's last part, "back", or "none". */
    private fun stop(slug: String): String {
        val focused = all().filter { it.isFocused && (it.viewIdResourceName != null || it.name().isNotEmpty()) }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map { it.viewIdResourceName ?: it.name() }}", 1, focused.size)
        val node = focused.single()
        if (node.name() == "Back") return "back"
        val id = node.viewIdResourceName.orEmpty()
        return if (id.startsWith("v02-$slug-")) id.removePrefix("v02-$slug-") else "other: $id ${node.name()}"
    }

    private fun tabTo(slug: String, c: String, max: Int = 6) {
        for (i in 0 until max) {
            key("TAB")
            val end = System.currentTimeMillis() + 3_000
            while (System.currentTimeMillis() < end) {
                if (stop(slug) == c) return
                Thread.sleep(200)
            }
        }
        throw AssertionError("$slug: Tab did not reach $c; focus is on ${stop(slug)}")
    }

    // --- Tests ------------------------------------------------------------

    @Test
    fun theMeasureGivesWcagsRatiosForKnownPairs() {
        assertEquals(21.0, ratio(0x000000, 0xFFFFFF), 0.01)
        assertEquals(4.54, ratio(0x767676, 0xFFFFFF), 0.01)
        assertEquals(3.03, ratio(0x949494, 0xFFFFFF), 0.01)
        assertEquals(1.0, ratio(0xFFFFFF, 0xFFFFFF), 0.0)
    }

    private fun fieldName(n: AccessibilityNodeInfo) = n.name().ifEmpty { n.hintText?.toString().orEmpty() }

    /** Each example's nodes at [level]: a field whose name starts "Email", one such node, and the form's text and button. */
    private fun nodesAt(level: String) = withBaseline {
        setContrast(level)
        for (slug in TITLES.keys) {
            open(slug)
            val field = nodeNow("v02-$slug-email")
            assertEquals("$slug $level", EDIT_TEXT, field.type())
            assertTrue("$slug $level: the field's name starts with Email: ${fieldName(field)}", fieldName(field).startsWith("Email"))
            assertEquals("$slug $level: one node named Email", 1, all().count { fieldName(it).startsWith("Email") })
            if (slug in MATERIAL) {
                assertEquals(VIEW, namedNow(BODY).type())
                nodeNow("v02-$slug-send").let { assertEquals(BUTTON, it.type()); assertEquals("Send", it.name()) }
            }
            Log.i(TAG, "android tree $slug $level: field desc=\"${field.name()}\" hint=\"${field.hintText}\" text=\"${field.text}\"")
        }
    }

    @Test
    fun everyExampleHasItsNodesAtTheStandardLevel() = nodesAt("0.0")

    @Test
    fun everyExampleHasItsNodesAtTheHighLevel() = nodesAt("1.0")

    /**
     * A good example in light or dark mode: at the standard level every
     * text 4.5:1 or more and every edge 3:1 or more; at the high level every
     * text 7:1 or more and every edge 3:1 or more, none weaker than at the
     * standard level, every edge and the field's own texts changed (the
     * witness that the app was told).
     */
    private fun goodAnswers(slug: String, night: String) = withBaseline {
        inNight(listOf(night)) {
            val dark = night == "yes"
            setContrast("0.0")
            val off = measuredAt(slug, "0.0", dark)
            setContrast("1.0")
            val on = measuredAt(slug, "1.0", dark)
            val what = "$slug ${mode(dark)}"
            for ((k, t) in off.texts) assertTrue("1.4.3, 4.5:1 or more at the standard level: $what $k: $t", judgedAtLeast(t, 4.5, "$what $k"))
            for ((k, e) in off.edges) assertTrue("1.4.11, 3:1 or more at the standard level: $what $k: $e", e.outside >= 3)
            for ((k, t) in on.texts) {
                assertTrue("7:1 or more at the high level: $what $k: $t", judgedAtLeast(t, 7.0, "$what $k"))
                val was = off.texts.getValue(k)
                assertTrue("$what $k: no weaker at the high level: $t, was $was",
                    t.solid < 6 || was.solid < 6 || t.lowest >= was.lowest - 0.05)
            }
            for ((k, e) in on.edges) {
                assertTrue("1.4.11, 3:1 or more at the high level: $what $k: $e", e.outside >= 3)
                assertTrue("$what $k changed at the high level: $e, was ${off.edges[k]}", diff(e.edge, off.edges.getValue(k).edge) > 2)
            }
            val own = if (slug == "good-material") listOf("label", "hint", "send") else listOf("placeholder")
            for (k in own) {
                assertTrue("$what $k changed at the high level: ${on.texts[k]}, was ${off.texts[k]}",
                    diff(on.texts.getValue(k).colour, off.texts.getValue(k).colour) > 2)
            }
        }
    }

    @Test
    fun goodMaterialAnswersTheContrastLevelInLightMode() = goodAnswers("good-material", "no")

    @Test
    fun goodMaterialAnswersTheContrastLevelInDarkMode() = goodAnswers("good-material", "yes")

    @Test
    fun goodCupertinoAnswersTheContrastLevelInLightMode() = goodAnswers("good-cupertino", "no")

    @Test
    fun goodCupertinoAnswersTheContrastLevelInDarkMode() = goodAnswers("good-cupertino", "yes")

    /**
     * A bad example that ignores the request, in light or dark mode: at the
     * high level every colour as at the standard level (within 2 in each
     * channel), every text still 4.5:1 or more; and [good], the good
     * example of the same kind, opened at the same level in the same test,
     * changes: the witness that the level reached the app.
     */
    private fun badIgnores(bad: String, good: String, night: String) = withBaseline {
        inNight(listOf(night)) {
            val dark = night == "yes"
            setContrast("0.0")
            val off = measuredAt(bad, "0.0", dark)
            val goodOff = measuredAt(good, "0.0", dark)
            setContrast("1.0")
            val on = measuredAt(bad, "1.0", dark)
            val goodOn = measuredAt(good, "1.0", dark)
            val what = "$bad ${mode(dark)}"
            // Defect: the high level changes nothing drawn.
            assertEquals("$what: as many colours", off.colours.size, on.colours.size)
            for ((a, b) in off.colours.zip(on.colours)) {
                assertTrue("$what: a colour changed at the high level: ${hex(a)} to ${hex(b)}; $on", diff(a, b) <= 2)
            }
            for ((k, t) in on.texts) assertTrue("1.4.3, 4.5:1 or more: $what $k: $t", judgedAtLeast(t, 4.5, "$what $k"))
            assertTrue("$good, the witness, changes at the same level: $goodOff / $goodOn",
                goodOff.colours.zip(goodOn.colours).any { (a, b) -> diff(a, b) > 2 })
        }
    }

    @Test
    fun badIgnoresPreferenceDrawsTheSameColoursInLightMode() = badIgnores("bad-ignores-preference", "good-material", "no")

    @Test
    fun badIgnoresPreferenceDrawsTheSameColoursInDarkMode() = badIgnores("bad-ignores-preference", "good-material", "yes")

    @Test
    fun badNoContrastVariantDrawsTheSameColoursInLightMode() = badIgnores("bad-no-contrast-variant", "good-cupertino", "no")

    @Test
    fun badNoContrastVariantDrawsTheSameColoursInDarkMode() = badIgnores("bad-no-contrast-variant", "good-cupertino", "yes")

    /**
     * bad-hovered-error at rest, light and dark, at both levels: every text
     * 4.5:1 or more, and at the high level the label, the error, and the
     * edge 7:1 or more. Its defect needs a pointer over the field, which
     * the emulator does not have: it is measured in the widget tests and on
     * the web (the spec, section 6).
     */
    @Test
    fun badHoveredErrorAtRestBothLevels() = withBaseline {
        inNight(listOf("no", "yes")) { night ->
            val dark = night == "yes"
            for (level in listOf("0.0", "1.0")) {
                setContrast(level)
                val m = measuredAt("bad-hovered-error", level, dark)
                val what = "bad-hovered-error ${mode(dark)} contrast $level"
                for ((k, t) in m.texts) assertTrue("1.4.3, 4.5:1 or more: $what $k: $t", judgedAtLeast(t, 4.5, "$what $k"))
                if (level == "1.0") {
                    for (k in listOf("label", "error")) assertTrue("7:1 or more: $what $k: ${m.texts[k]}", judgedAtLeast(m.texts.getValue(k), 7.0, "$what $k"))
                    assertTrue("7:1 or more: $what field edge: ${m.edges["field edge"]}", m.edges.getValue("field edge").outside >= 7)
                }
            }
        }
    }

    /**
     * A good example at the high level, in light or dark mode, with keyboard
     * focus on each control in turn from the registered keyboard (V01's):
     * each control's text 7:1 or more, and the focused field's edge 3:1 or
     * more. The witness of focus is the node's focused flag.
     */
    private fun goodFocused(slug: String, night: String) = withBaseline {
        setContrast("1.0")
        inNight(listOf(night)) {
            val dark = night == "yes"
            open(slug, keys = true)
            atRest(slug)
            val (s, f) = drawn(screenRegion(), "v02-$slug-email")
            val page = page(s, f, dark)
            val layout = Layout(slug, s, page)
            val what = "$slug ${mode(dark)} contrast 1.0 focused"
            tabTo(slug, "back")
            val controls = if (slug == "good-material") {
                listOf("email" to listOf("label", "hint"), "send" to listOf("send"))
            } else {
                listOf("email" to listOf("label", "placeholder"))
            }
            for ((c, texts) in controls) {
                tabTo(slug, c, 1)
                val shot = settled(bounds("v02-$slug-$c").grown(dp(8)))
                for (k in texts) {
                    val m = measured(shot, "$what $c $k", layout.boxes.getValue(k).now())
                    assertTrue("7:1 or more with focus: $what $c $k: $m", judgedAtLeast(m, 7.0, "$what $c $k"))
                }
                if (c == "email") {
                    val fb = bounds("v02-$slug-email")
                    val e = if (slug == "good-material") {
                        measuredEdge(shot, "$what field edge", page, fb.left - dp(4), fb.top + dp(24), 1, 0, dp(10))
                    } else {
                        measuredEdge(shot, "$what field edge", page, fb.left - dp(2), fb.centerY(), 1, 0, dp(6))
                    }
                    assertTrue("1.4.11, 3:1 or more with focus: $what field edge: $e", e.outside >= 3)
                }
            }
        }
    }

    @Test
    fun goodMaterialWithKeyboardFocusAtTheHighLevelInLightMode() = goodFocused("good-material", "no")

    @Test
    fun goodMaterialWithKeyboardFocusAtTheHighLevelInDarkMode() = goodFocused("good-material", "yes")

    @Test
    fun goodCupertinoWithKeyboardFocusAtTheHighLevelInLightMode() = goodFocused("good-cupertino", "no")

    @Test
    fun goodCupertinoWithKeyboardFocusAtTheHighLevelInDarkMode() = goodFocused("good-cupertino", "yes")

    /**
     * L4. Skips unless TalkBack is running (tool/talkback.py turns it on).
     * At the standard level and in light mode, set and checked: each text
     * and control of each example in turn. What TalkBack says does not
     * change with the contrast level, which is drawn, not spoken.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val byName = { marker: String, name: String -> Stop(marker) { all().single { it.name() == name } } }
        val byId = { id: String -> Stop(id) { node(id) } }
        val form = { slug: String ->
            slug to listOf(byName("v02-$slug-body", BODY), byId("v02-$slug-email"), byId("v02-$slug-send"))
        }
        val walk: List<Pair<String, List<Stop>>> = listOf(
            form("good-material"),
            "good-cupertino" to listOf(byId("v02-good-cupertino-email")),
            form("bad-ignores-preference"),
            form("bad-hovered-error"),
            "bad-no-contrast-variant" to listOf(byId("v02-bad-no-contrast-variant-email")),
        )
        withBaseline {
            inNight(listOf("no")) {
                // The appearance and the level the walk claims, witnessed on
                // the rendered page before TalkBack starts (the reviews of
                // V01 and V03, 2026-12-03): good-material drawn on the light
                // page with its standard field label; and, the negative
                // control, the same witness fails at the high level.
                setContrast("1.0")
                val high = measuredAt("good-material", "1.0", false)
                val refused = try { standardLight(high); false } catch (e: AssertionError) { true }
                assertTrue("the witness refuses the high level's page: $high", refused)
                setContrast("0.0")
                standardLight(measuredAt("good-material", "0.0", false))
                talkBackWalk(walk, open = { slug -> open(slug) }, dwellMillis = { 5_000 })
            }
        }
    }

    /**
     * The pixel accessor's bounds (the reviews of V01 and V03, 2026-12-03):
     * a pixel or a rectangle outside the capture is refused, where flat
     * indexing would read it from another row.
     */
    @Test
    fun thePixelAccessorRefusesAPixelOutsideTheCapture() {
        val s = V02Shot(3, 2, IntArray(6) { it })
        assertEquals(5, s.at(2, 1))
        for ((x, y) in listOf(-1 to 0, 3 to 0, 0 to 2, 0 to -1)) {
            val refused = try { s.at(x, y); false } catch (e: IllegalArgumentException) { true }
            assertTrue("($x, $y) refused", refused)
        }
        s.contains(Rect(0, 0, 3, 2), "the whole capture")
        val out = try { s.contains(Rect(1, 0, 4, 2), "one column out"); false } catch (e: IllegalArgumentException) { true }
        assertTrue("a rectangle one column out refused", out)
    }

    /**
     * The drawn-frame witness and the mode's page (CI, 2026-12-04): a
     * screen of #000000, as CI read before a frame of the app was drawn, is
     * not a page, nor is white, in either mode; each mode's page is
     * accepted, and refused as the other mode's.
     */
    @Test
    fun theDrawnFrameWitnessRefusesAnUndrawnScreen() {
        val near = Rect(0, 0, 1, 4)
        fun filled(c: Int) = V02Shot(dp(8), 4, IntArray(dp(8) * 4) { c })
        fun refused(c: Int, dark: Boolean) = try { page(filled(c), near, dark); false } catch (e: AssertionError) { true }
        for (c in listOf(0x000000, 0xFFFFFF)) {
            assertTrue("${hex(c)} is not a page", !isPage(pageBeside(filled(c), near)))
            for (dark in listOf(false, true)) assertTrue("${hex(c)} refused as the ${mode(dark)} page", refused(c, dark))
        }
        for ((c, dark) in listOf(PAGE_LIGHT to false, PAGE_DARK to true)) {
            assertTrue("${hex(c)} is a page", isPage(pageBeside(filled(c), near)))
            assertEquals("${hex(c)} accepted as the ${mode(dark)} page", c, page(filled(c), near, dark))
            assertTrue("${hex(c)} refused as the ${mode(!dark)} page", refused(c, !dark))
        }
    }

    /**
     * closeApp's witness, the lifecycle monitor's list, sees an example
     * that is open, and none once closeApp has returned. Nothing is
     * changed on the device.
     */
    @Test
    fun theClosedAppWitnessSeesAnOpenExampleAndNoneAfterClosing() {
        open("good-material")
        assertTrue("an open example is a live activity", liveActivities().isNotEmpty())
        closeApp()
        assertEquals("no live activity after closeApp", emptyList<Activity>(), liveActivities())
    }

    /**
     * putBack's fault-injection control for [fault], a close that throws:
     * with both settings changed from what was read, putBack puts both
     * back, read back, and reports the fault, added to the test's own
     * failure after a failing test and as the failure after a passing one;
     * after an interrupted close the thread's interrupt is set again.
     * Whatever happens, the settings read first are put back at the end
     * (fallback).
     */
    private fun cleanUpFault(fault: Throwable) {
        val saved = baselineKeys.associateWith { secure(it) }
        Log.i(TAG, "android fault ${fault.javaClass.simpleName}: settings before the test: $saved")
        guarded({
            closeApp()
            fun change() {
                shell("settings put secure contrast_level 1.0")
                shell("settings put secure high_text_contrast_enabled 1")
                assertEquals("changed for the control", mapOf("contrast_level" to "1.0", "high_text_contrast_enabled" to "1"),
                    baselineKeys.associateWith { secure(it) })
            }
            val interrupt = fault is InterruptedException
            // After a test that failed: its own failure is what is
            // reported, with the fault added to it.
            change()
            val own = AssertionError("the test's own failure")
            val reported = putBack(saved, own) { throw fault }
            val interruptedAfter = Thread.interrupted()
            assertEquals("both settings put back after a failed close", saved, baselineKeys.associateWith { secure(it) })
            assertTrue("the test's own failure is reported", reported === own)
            assertTrue("the close's fault is added to it: ${own.suppressed.toList()}", own.suppressed.any { it === fault })
            assertEquals("the interrupt set again after the close", interrupt, interruptedAfter)
            // After a test that passed: the fault is the failure.
            change()
            val alone = putBack(saved, null) { throw fault }
            val interruptedAlone = Thread.interrupted()
            assertEquals("both settings put back after a failed close, the test passing", saved, baselineKeys.associateWith { secure(it) })
            assertTrue("the close's fault is the failure: $alone", alone === fault)
            assertEquals("the interrupt set again after the close, the test passing", interrupt, interruptedAlone)
            // And with a close that works and nothing wrong, nothing is reported.
            change()
            assertEquals("nothing reported when nothing failed", null, putBack(saved, null) {})
            assertEquals("both settings put back", saved, baselineKeys.associateWith { secure(it) })
        }) { failure -> fallback(saved, failure, "fault ${fault.javaClass.simpleName}") }
    }

    /**
     * The fault-injection tests' own clean-up: puts each setting of [saved]
     * back and reads it back, each in its own guarded step (putEach), keeps
     * an interrupt that was pending or met, and reports every failure with
     * the test's own [failure] (cleanUpReport). Before the eighth review it
     * put the settings back in one unguarded loop, so that a put that threw
     * kept the next setting from being put back and replaced the test's
     * failure.
     */
    private fun fallback(saved: Map<String, String>, failure: Throwable?, what: String): Throwable? {
        val (problems, interrupted) = putEach(saved)
        val after = saved.keys.associateWith { k -> runCatching { secure(k) }.getOrElse { "unread: $it" } }
        Log.i(TAG, "android $what: settings after the test: $after")
        if (interrupted) Thread.currentThread().interrupt()
        return cleanUpReport(failure, problems)
    }

    /**
     * putEach's control: with both settings changed, the put of the first,
     * contrast_level, made to throw an IOException, as
     * UiDevice.executeShellCommand can. The second, high_text_contrast_enabled,
     * is still put back and read back; the first is still changed, and its
     * failure is the one reported, naming it, with the IOException as its
     * cause. Then the fallback puts both back.
     */
    @Test
    fun aFailedFirstRestoreStillPutsTheSecondBack() {
        val saved = baselineKeys.associateWith { secure(it) }
        Log.i(TAG, "android first restore failing: settings before the test: $saved")
        guarded({
            closeApp()
            shell("settings put secure contrast_level 1.0")
            shell("settings put secure high_text_contrast_enabled 1")
            assertEquals("changed for the control", mapOf("contrast_level" to "1.0", "high_text_contrast_enabled" to "1"),
                baselineKeys.associateWith { secure(it) })
            val injected = IOException("injected: the first put failed")
            val (problems, interrupted) = putEach(saved) { k, v -> if (k == "contrast_level") throw injected else putSetting(k, v) }
            assertEquals("the second setting put back after the first failed", saved.getValue("high_text_contrast_enabled"), secure("high_text_contrast_enabled"))
            assertEquals("the first setting not put back: the failure was real", "1.0", secure("contrast_level"))
            assertEquals("one failure: $problems", 1, problems.size)
            assertTrue("it names contrast_level: ${problems.single().message}", problems.single().message.orEmpty().startsWith("contrast_level"))
            assertTrue("its cause is the injected IOException", problems.single().cause === injected)
            assertTrue("no interrupt", !interrupted)
        }) { failure -> fallback(saved, failure, "first restore failing") }
    }

    /**
     * The keyboard's control: a registration that fails after the device is
     * attached leaves nothing behind. First the device read is made to throw
     * an IOException, as UiDevice.executeShellCommand can, once it lists the
     * keyboard; then the thread is interrupted in the wait that follows the
     * registration. Each time the keyboard is seen attached before the
     * fault, the fault is what escapes (the interrupt with its status kept),
     * and the input device is then gone. Then another keyboard registers,
     * and is removed.
     */
    @Test
    fun aKeyboardThatFailsAfterRegisteringIsRemoved() {
        val dumpsys = { device.executeShellCommand("dumpsys input") }
        fun seenAttached(): Boolean {
            val end = System.currentTimeMillis() + 5_000
            while (System.currentTimeMillis() < end) {
                if (V02Keyboard.attached()) return true
                Thread.sleep(100)
            }
            return false
        }

        val readFault = IOException("injected: dumpsys input failed")
        var attachedAtRead = false
        val readThrown = try {
            keyboard = V02Keyboard(automation, dumpsys = {
                val d = dumpsys()
                if (d.contains(V02Keyboard.NAME)) {
                    attachedAtRead = seenAttached()
                    throw readFault
                }
                d
            })
            null
        } catch (t: Throwable) {
            t
        }
        assertTrue("the device read's own IOException escapes: $readThrown", readThrown === readFault)
        assertTrue("the keyboard was attached when the read failed", attachedAtRead)
        assertEquals("the session closed cleanly", listOf<Throwable>(), readFault.suppressed.toList())
        waitFor("the keyboard removed after the failed read", 10_000) { !V02Keyboard.attached() }
        Log.i(TAG, "android keyboard fault: failed read: attached before, removed after")

        var attachedAtWait = false
        val waitThrown = try {
            keyboard = V02Keyboard(automation, dumpsys, pause = { ms ->
                if (ms == V02Keyboard.SETTLE_MILLIS) {
                    attachedAtWait = seenAttached()
                    Thread.currentThread().interrupt()
                }
                Thread.sleep(ms)
            })
            null
        } catch (t: Throwable) {
            t
        }
        val statusKept = Thread.interrupted() // read, and cleared for the waits below
        assertTrue("the interrupt escapes: $waitThrown", waitThrown is InterruptedException)
        assertTrue("the interrupt status is kept", statusKept)
        assertTrue("the keyboard was attached when the wait was interrupted", attachedAtWait)
        assertEquals("the session closed cleanly", listOf<Throwable>(), waitThrown!!.suppressed.toList())
        waitFor("the keyboard removed after the interrupt", 10_000) { !V02Keyboard.attached() }
        Log.i(TAG, "android keyboard fault: interrupted wait: attached before, removed after")

        keyboard = V02Keyboard(automation, dumpsys)
        waitFor("another keyboard attached") { V02Keyboard.attached() }
        removeKeyboard()
        Log.i(TAG, "android keyboard fault: another keyboard registered and removed")
    }

    /**
     * Runs [test] as JUnit runs a test: through ParentRunner.runLeaf, which
     * every test of every class goes through, under a JUnitCore of its own
     * (not reported to the instrumentation's listener), and returns JUnit's
     * result. Built from a runner with one child, not an inner class with
     * @Test, which the test runner would find and run on its own.
     */
    private fun junitRun(name: String, test: () -> Unit): Result {
        val description = Description.createTestDescription("V02CleanUpControl", name)
        val runner = object : ParentRunner<String>(Any::class.java) {
            override fun getChildren(): MutableList<String> = mutableListOf(name)
            override fun describeChild(child: String): Description = description
            override fun runChild(child: String, notifier: RunNotifier) =
                runLeaf(object : Statement() { override fun evaluate() = test() }, description, notifier)
        }
        return JUnitCore().run(Request.runner(runner))
    }

    /**
     * The runner-level control of cleanUpReport, with guarded, as
     * withBaseline uses them, and no device setting touched: JUnit's own
     * classification of each end. A test stopped by an assumption whose
     * clean-up failed is a failure, carrying the assumption as its cause
     * and the clean-up's failure; with a clean clean-up it is still a skip.
     * A passing test whose clean-up failed fails with that failure; a
     * failing test keeps its own failure, with the clean-up's added; a
     * passing test with a clean clean-up passes.
     */
    @Test
    fun junitReportsACleanUpFailureAfterAnAssumptionAsAFailure() {
        fun case(name: String, body: () -> Unit, problems: List<Throwable>) =
            junitRun(name) { guarded(body) { failure -> cleanUpReport(failure, problems) } }
        val skip = { throw AssumptionViolatedException("injected: the level did not take") }

        val restore = AssertionError("injected: contrast_level not put back")
        val skippedDirty = case("assumption, clean-up failed", skip, listOf(restore))
        assertEquals("run", 1, skippedDirty.runCount)
        assertEquals("reported as a failure", 1, skippedDirty.failureCount)
        assertEquals("not as a skip", 0, skippedDirty.assumptionFailureCount)
        val e = skippedDirty.failures.single().exception
        assertTrue("an AssertionError: $e", e is AssertionError)
        assertTrue("the assumption is its cause: ${e.cause}", e.cause is JUnitAssumption)
        assertTrue("the clean-up's failure is added: ${e.suppressed.toList()}", e.suppressed.any { it === restore })

        val skippedClean = case("assumption, clean-up clean", skip, emptyList())
        assertEquals("no failure", 0, skippedClean.failureCount)
        assertEquals("a skip", 1, skippedClean.assumptionFailureCount)

        val restore2 = AssertionError("injected: high_text_contrast_enabled not put back")
        val passedDirty = case("passed, clean-up failed", {}, listOf(restore2))
        assertEquals("a passing test with a failed clean-up fails", 1, passedDirty.failureCount)
        assertTrue("with the clean-up's failure", passedDirty.failures.single().exception === restore2)

        val own = AssertionError("injected: the test's own failure")
        val restore3 = AssertionError("injected: contrast_level not put back")
        val failedDirty = case("failed, clean-up failed", { throw own }, listOf(restore3))
        assertEquals("one failure", 1, failedDirty.failureCount)
        assertTrue("the test's own failure", failedDirty.failures.single().exception === own)
        assertTrue("with the clean-up's added", own.suppressed.any { it === restore3 })

        val passedClean = case("passed, clean-up clean", {}, emptyList())
        assertEquals("passes", 0, passedClean.failureCount + passedClean.assumptionFailureCount)
        assertEquals("ran", 1, passedClean.runCount)
    }

    @Test
    fun theCleanUpPutsBothSettingsBackWhenTheCloseThrows() = cleanUpFault(IllegalStateException("injected: runOnMainSync failed"))

    @Test
    fun theCleanUpPutsBothSettingsBackWhenTheCloseIsInterrupted() = cleanUpFault(InterruptedException("injected: the close's wait interrupted"))

    /**
     * A close that fails before a change of the level, by a runtime
     * exception or an interrupt, leaves the level as it was: setContrast
     * throws the close's failure and writes nothing. Inside withBaseline,
     * which puts the settings back.
     */
    @Test
    fun aFailedCloseBeforeALevelChangeLeavesTheLevelAsItWas() = withBaseline {
        for (fault in listOf(IllegalStateException("injected"), InterruptedException("injected"))) {
            val before = secure("contrast_level")
            val thrown = try { setContrast("1.0") { throw fault }; null } catch (t: Throwable) { t }
            assertTrue("setContrast throws the close's ${fault.javaClass.simpleName}: $thrown", thrown === fault)
            assertEquals("the level as it was after a failed close", before, secure("contrast_level"))
            assertTrue("no interrupt left set", !Thread.interrupted())
        }
    }

    /**
     * The witness of light mode at the standard contrast level, from what
     * was drawn: the page #FBF8FF and good-material's field label in the
     * standard scheme's #46464F (at the high level it is #000000).
     */
    private fun standardLight(m: Measures) {
        val label = m.texts.getValue("label")
        assertEquals("the page drawn light: $m", "#FBF8FF", hex(label.under))
        assertEquals("good-material's label drawn at the standard level: $m", "#46464F", hex(label.colour))
        Log.i(TAG, "android TalkBack walk's witness: page ${hex(label.under)}, label ${hex(label.colour)}")
    }
}
