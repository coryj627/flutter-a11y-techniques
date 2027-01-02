// L3 (tree and pixels) and L4 (TalkBack walk) for V04 Inverted colours on
// Android. Spec: docs/specs/V04-inverted-colours.md.
//
// Colour inversion is turned on and off while an example is open, through the
// device's own setting, as V12 does it, and put back to whatever the test
// found (kept). A watcher in the device's shell puts it back if the test's
// process is ended before it can: the emulator is shared. If the watcher is
// gone too, the next test here does it. So is night mode, for the one test
// that needs the dark theme.
//
// What these tests read is what the app draws, and not what the display
// shows. Android inverts the colours when it puts the display together, and
// UiAutomation.takeScreenshot does not have that in it: each test checks it,
// by the page, which the app leaves as it is and which stays as it is in the
// screenshot. What the display shows was read from the emulator's own
// screenshot, taken on the host, which a test on the device cannot ask for:
// docs/evidence/probes/v04/README.md.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow

private const val INVERSION_KEY = "secure accessibility_display_inversion_enabled"

/**
 * A setting of the device: the shell command that reads it, every answer that
 * can be put back, and the command that sets it to one of them.
 */
private class DeviceSetting(val name: String, val read: String, val values: Set<String>, val write: (String) -> String) {
    /** What the names of its marker files begin with ([V04InvertedColoursTest]). */
    val family = "v04-put-back-$name-"
}

private val INVERSION = DeviceSetting("inversion", "settings get $INVERSION_KEY", setOf("null", "0", "1")) {
    if (it == "null") "settings delete $INVERSION_KEY" else "settings put $INVERSION_KEY $it"
}
private const val NIGHT_SAYS = "Night mode: "
private val NIGHT = DeviceSetting(
    "night", "cmd uimode night", setOf("yes", "no", "auto", "custom_schedule", "custom_bedtime").map { NIGHT_SAYS + it }.toSet(),
) { "cmd uimode night ${it.removePrefix(NIGHT_SAYS)}" }

/** In the device's shell's own folder, which outlives the app and its files. */
private const val MARKERS = "/data/local/tmp"
private const val PHOTO = "Sunrise over two hills"
private const val CAPTION = "The view from the hut at six."

private val v04Titles = linkedMapOf(
    "good-photo" to "Photo in an Image",
    "good-background" to "Photo as a background",
    "good-one-colour" to "One-colour icon",
    "bad-background" to "Background not told",
    "bad-one-colour" to "Icon inverted twice",
)

/**
 * What one screenshot has of an example: its picture's pixels, a grid of 16 by
 * 16; which of them are [flat], the same colour 6 pixels away on each side;
 * the page beside it; and every colour that is anywhere in the picture.
 */
private class Seen(val picture: List<Int>, val flat: List<Boolean>, val page: Int, val every: Set<Int>)

private fun channels(c: Int) = listOf((c shr 16) and 255, (c shr 8) and 255, c and 255)

private fun hex(c: Int) = "%06x".format(c and 0xffffff)

/** The largest difference in a channel between [a] and [b]. */
private fun apart(a: Int, b: Int) = channels(a).zip(channels(b)).maxOf { (x, y) -> abs(x - y) }

private fun inverted(c: Int) = c.inv() and 0xffffff

private fun luminance(c: Int): Double {
    val (r, g, b) = channels(c).map { v -> (v / 255.0).let { if (it <= 0.04045) it / 12.92 else ((it + 0.055) / 1.055).pow(2.4) } }
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

private fun contrast(a: Int, b: Int): Double {
    val x = luminance(a) + 0.05
    val y = luminance(b) + 0.05
    return max(x, y) / min(x, y)
}

@RunWith(AndroidJUnit4::class)
class V04InvertedColoursTest : TechniqueTest("V04") {
    private fun open(slug: String) = openExample(slug, By.desc(v04Titles.getValue(slug)), settleMillis = 500)

    private fun shell(command: String): String = device.executeShellCommand(command).trim()

    /**
     * Runs [body], and afterwards puts [setting] back to what it was, however
     * [body] ends, and fails if it does not read so.
     *
     * Each call has a marker file, which holds what the setting was, and a
     * watcher of its own, in the device's shell. While the marker is there and
     * this process runs, the watcher waits. If the process is gone and the
     * marker is not, it puts the setting back, again until it reads so, sixty
     * times at most. The marker is taken away, by whoever put the setting
     * back, only after the setting was read and found right; that ends the
     * watcher. A marker that no watcher has any more, since the device was
     * restarted or the watcher gave up, is the next test's
     * ([putBackWhatAnEarlierTestLeft]).
     */
    private fun kept(setting: DeviceSetting, body: () -> Unit) {
        val original = shell(setting.read)
        assertTrue("${setting.name} reads \"$original\", which cannot be put back", original in setting.values)
        val putBack = setting.write(original)
        val id = "${setting.family}${android.os.Process.myPid()}-${System.nanoTime()}"
        val marker = "$MARKERS/$id"
        val script = File(inst.targetContext.getExternalFilesDir(null), "$id.sh")
        script.writeText(
            """
            (
              echo "$original" > $marker
              while [ -f $marker ] && grep -q ${inst.targetContext.packageName} /proc/${android.os.Process.myPid()}/cmdline; do sleep 1; done
              n=0
              while [ -f $marker ] && [ ${'$'}n -lt 60 ]; do
                $putBack
                if [ "${'$'}(${setting.read})" = "$original" ]; then rm $marker; else n=${'$'}((n+1)); sleep 1; fi
              done
            ) </dev/null >/dev/null 2>&1 &
            """.trimIndent() + "\n")
        // Its output is not read: reading would wait for as long as the watcher runs.
        automation.executeShellCommand("setsid sh $script").close()
        // Nothing is changed before the watcher is there and its marker is
        // whole and on the disk: takeOver counts on it.
        assertTrue("the watcher of ${setting.name} started", waitUpTo(10_000) { id in markers(setting.family) && shell("cat $marker") == original })
        shell("fsync $marker")
        script.delete()

        var failure: Throwable? = null
        try {
            body()
        } catch (t: Throwable) {
            failure = t
            throw t
        } finally {
            val back = waitUpTo(10_000) {
                shell(putBack)
                shell(setting.read) == original
            }
            // If it is not back the marker stays, and the watcher goes on with it when this process ends.
            if (back) shell("rm $marker")
            val ended = back && waitUpTo(10_000) { shell("pgrep -f $id").isEmpty() }
            val problem = when {
                !back -> "${setting.name} not put back to $original: ${shell(setting.read)}"
                !ended -> "the watcher $id did not end"
                else -> null
            }
            Log.i("V04", "${setting.name} put back to ${shell(setting.read)} (was $original), watcher ended: $ended")
            if (problem != null) AssertionError(problem).let { failure?.addSuppressed(it) ?: throw it }
        }
    }

    /**
     * Before every test, for both settings and not only for the one it uses:
     * a device left dark would fail a test that never looks at night mode.
     */
    @Before
    fun putBackWhatAnEarlierTestLeft() {
        for (setting in listOf(INVERSION, NIGHT)) takeOver(setting)
    }

    /** The markers whose names begin with [family], the oldest first. */
    private fun markers(family: String) = shell("ls -tr $MARKERS").lines().filter { it.startsWith(family) }

    /**
     * Sees to it that no marker and no watcher of an earlier call is left, so
     * that what is read next is the user's own setting.
     *
     * A watcher that is still there is waited for, for longer than its sixty
     * tries take. Nothing starts one meanwhile: only this process does, and
     * the device runs one process of this app. After that a marker is an
     * orphan, and its value is put back here. The value is used only if the
     * setting can have it. Should there be several, the oldest counts: the
     * others were written while its setting was still to be put back. They are
     * taken away the newest first, so that a call ended in the middle leaves
     * the oldest. An empty marker is one whose call was ended before it had
     * changed anything (kept), so it says nothing. Anything else in one was
     * not written here: the test fails and leaves it to a person.
     */
    private fun takeOver(setting: DeviceSetting) {
        val family = setting.family
        assertTrue("a watcher of an earlier call is still there", waitUpTo(120_000) { shell("pgrep -f $family").isEmpty() })
        val orphans = markers(family)
        if (orphans.isEmpty()) return
        val saved = orphans.filter { shell("stat -c %s $MARKERS/$it") != "0" }.associateWith { shell("cat $MARKERS/$it") }
        val unknown = saved.filterValues { it !in setting.values }
        assertTrue(
            "$MARKERS has $unknown, which is not a value of ${setting.name}: set it by hand (it reads \"${shell(setting.read)}\") and remove the file",
            unknown.isEmpty())
        saved.values.firstOrNull()?.let { value ->
            val back = waitUpTo(10_000) {
                shell(setting.write(value))
                shell(setting.read) == value
            }
            assertTrue("${setting.name} not put back to $value, as $orphans has it: ${shell(setting.read)}", back)
        }
        for (orphan in orphans.reversed()) shell("rm $MARKERS/$orphan")
        assertEquals("markers that could not be removed", emptyList<String>(), markers(family))
        Log.i("V04", "${setting.name} put back from $saved, left by an earlier call; it reads ${shell(setting.read)}")
    }

    /** Whether [done] came true within [millis]; asked at least once. */
    private fun waitUpTo(millis: Long, done: () -> Boolean): Boolean {
        val end = System.currentTimeMillis() + millis
        while (!done()) {
            if (System.currentTimeMillis() > end) return false
            Thread.sleep(300)
        }
        return true
    }

    /** Runs [body] with colour inversion off to begin with, and puts it back ([kept]). */
    private fun withInversionOff(body: () -> Unit) = kept(INVERSION) {
        invert(false)
        body()
    }

    /** Turns colour inversion on or off and checks that the setting reads so. */
    private fun invert(on: Boolean) {
        val value = if (on) "1" else "0"
        shell(INVERSION.write(value))
        assertEquals("the setting", value, shell(INVERSION.read))
    }

    /** Waits up to 8 seconds for the example to say that it was told the setting is [on]. */
    private fun expectTold(slug: String, on: Boolean) {
        val want = "Inverted colours: ${if (on) "on" else "off"}"
        val end = System.currentTimeMillis() + 8_000
        var said = ""
        while (said != want && System.currentTimeMillis() < end) {
            said = try { node("v04-$slug-setting").name() } catch (e: AssertionError) { "(${e.message})" }
            if (said != want) Thread.sleep(200)
        }
        assertEquals(slug, want, said)
        // The frame with the picture is the one with the text.
        Thread.sleep(500)
    }

    /** What the app has drawn of [slug] now. */
    private fun look(slug: String): Seen {
        val at = Rect().also { node("v04-$slug-picture").getBoundsInScreen(it) }
        val shot = automation.takeScreenshot()
        val readable = if (shot.config == Bitmap.Config.HARDWARE) shot.copy(Bitmap.Config.ARGB_8888, false) else shot
        try {
            val points = (0 until 256).map {
                Pair(at.left + at.width() * (2 * (it % 16) + 1) / 32, at.top + at.height() * (2 * (it / 16) + 1) / 32)
            }
            val grid = points.map { (x, y) -> readable.getPixel(x, y) }
            val flat = points.mapIndexed { i, (x, y) ->
                listOf(-6 to 0, 6 to 0, 0 to -6, 0 to 6).all { (dx, dy) -> apart(readable.getPixel(x + dx, y + dy), grid[i]) <= 12 }
            }
            // Right of the picture, at its middle: nothing but the page.
            val all = IntArray(at.width() * at.height())
            readable.getPixels(all, 0, at.width(), at.left, at.top, at.width(), at.height())
            return Seen(grid, flat, readable.getPixel(readable.width - readable.width / 20, at.centerY()), all.toSet())
        } finally {
            if (readable !== shot) readable.recycle()
            shot.recycle()
        }
    }

    /** Opens [slug] with the setting off, and turns it on and off again; what was drawn each time. */
    private fun offOnOff(slug: String, dark: Boolean = false): List<Seen> {
        open(slug)
        return listOf(false, true, false).map {
            invert(it)
            expectTold(slug, it)
            look(slug)
        }.also { (off, on, again) ->
            // The control. The app draws its page the same in all three, so a
            // screenshot with the system's inversion in it would differ here.
            assertEquals("$slug: the page with the setting on", hex(off.page), hex(on.page))
            assertEquals("$slug: the page with the setting off again", hex(off.page), hex(again.page))
            val light = luminance(off.page)
            assertTrue("$slug: a ${if (dark) "dark" else "light"} page, ${hex(off.page)}", if (dark) light < 0.05 else light > 0.8)
        }
    }

    /**
     * The largest difference in a channel between [a]'s pixels, each taken
     * through [by] first, and [b]'s, where [a] is flat. At the edges in the
     * picture the two are not alike: Android draws the enlarged photo with
     * smoothed edges, and without them while it inverts it (FL-964).
     */
    private fun furthest(a: Seen, b: Seen, by: (Int) -> Int = { it }): Int {
        val at = a.picture.indices.filter { a.flat[it] }
        assertTrue("${at.size} of 256 points are not at an edge", at.size > 150)
        return at.maxOf { apart(by(a.picture[it]), b.picture[it]) }
    }

    /** That [seen] is the photo and no flat colour, so that the checks on it can fail. */
    private fun expectPhoto(slug: String, seen: Seen) {
        val lights = seen.picture.map { luminance(it) }
        assertTrue("$slug: a picture with light and dark in it", lights.max() - lights.min() > 0.4)
    }

    @Test
    fun whatIsInTheTreeIsTheSameWithTheSettingOnAndOff() = withInversionOff {
        for (slug in v04Titles.keys) {
            open(slug)
            for (on in listOf(false, true, false)) {
                invert(on)
                expectTold(slug, on)
                val icon = slug.endsWith("one-colour")
                val picture = node("v04-$slug-picture")
                assertEquals(slug, if (icon) "Uploaded" else PHOTO, picture.name())
                // ImageIcon leaves its picture out of the tree and gives the name alone.
                assertEquals(slug, if (icon) "android.view.View" else "android.widget.ImageView", picture.type())
                val said = all().map { it.name() }.filter { it.isNotEmpty() }
                assertEquals(
                    slug,
                    listOf(picture.name(), if (icon) "holiday.zip" else CAPTION, "Inverted colours: ${if (on) "on" else "off"}"),
                    said.drop(said.indexOf("Example") + 1).map { it.replace("\n", " ") })
            }
        }
    }

    @Test
    fun goodPhotosAreDrawnInvertedWhileTheSettingIsOn() = withInversionOff {
        for (slug in listOf("good-photo", "good-background")) {
            val (off, on, again) = offOnOff(slug)
            expectPhoto(slug, off)
            assertTrue("$slug: every channel turned round, off by ${furthest(off, on, ::inverted)}", furthest(off, on, ::inverted) <= 3)
            assertTrue("$slug: and back, off by ${furthest(off, again)}", furthest(off, again) <= 3)
        }
    }

    /**
     * FL-964: the edges in an enlarged photo are smoothed, and are not while it
     * is inverted. The screenshots with the setting off, before and after, are
     * the control: their edges are alike.
     */
    @Test
    fun theEdgesInAnEnlargedPhotoAreNotSmoothedWhileItIsInverted() = withInversionOff {
        val (off, on, again) = offOnOff("good-photo")
        fun unlike(seen: Seen, by: (Int) -> Int) =
            off.picture.indices.count { !off.flat[it] && apart(by(off.picture[it]), seen.picture[it]) > 15 }
        assertEquals("edge points unlike with the setting off again", 0, unlike(again) { it })
        assertTrue("edge points unlike with it on: ${unlike(on, ::inverted)}", unlike(on, ::inverted) >= 5)
    }

    /** The defect: the photo is drawn as before, so the system's inversion makes a negative of it. */
    @Test
    fun badBackgroundIsDrawnTheSameWhileTheSettingIsOn() = withInversionOff {
        val (off, on, _) = offOnOff("bad-background")
        expectPhoto("bad-background", off)
        assertTrue("the same, off by ${furthest(off, on)}", furthest(off, on) <= 3)
    }

    /**
     * The contrasts with the page, in [seen], of the points where the icon is
     * solid in [off]: those with more than 13:1 there. Its soft edges are left
     * out: while it is inverted they are drawn wrong (FL-963).
     */
    private fun solid(off: Seen, seen: Seen): List<Double> {
        val at = off.picture.indices.filter { contrast(off.picture[it], off.page) > 13 }
        assertTrue("an icon is there: ${at.size} points", at.size > 20)
        return at.map { contrast(seen.picture[it], seen.page) }
    }

    @Test
    fun goodIconIsDrawnInItsOwnColourWhileTheSettingIsOn() = withInversionOff {
        val shots = offOnOff("good-one-colour")
        for (seen in shots) assertTrue("${solid(shots[0], seen).min()}:1", solid(shots[0], seen).min() > 13)
    }

    /**
     * The defect: the icon is turned round and the page is not, so that it is
     * drawn in nearly the page's own colour. In the light theme its soft edge
     * is left as a thin dark line (FL-963), which is not looked at here.
     */
    @Test
    fun badIconIsDrawnInNearlyThePagesColourWhileTheSettingIsOn() = withInversionOff {
        val (off, on, again) = offOnOff("bad-one-colour")
        assertTrue("on: ${solid(off, on).max()}:1", solid(off, on).max() < 1.5)
        assertTrue("off again: ${solid(off, again).min()}:1", solid(off, again).min() > 13)
    }

    /**
     * The same in the dark theme, where no edge is left either: no point of
     * the picture has 3:1 with the page (1.4.11). The good icon is the control.
     */
    @Test
    fun inTheDarkThemeNothingOfTheBadIconHas3To1WhileTheSettingIsOn() = kept(NIGHT) {
        shell("cmd uimode night yes")
        assertTrue("night mode took", waitUpTo(5_000) { shell(NIGHT.read) == "Night mode: yes" })
        withInversionOff {
            val (off, on, again) = offOnOff("bad-one-colour", dark = true)
            fun highest(seen: Seen) = seen.every.maxOf { contrast(it, seen.page) }
            assertTrue("off: ${solid(off, off).min()}:1", solid(off, off).min() > 13)
            assertTrue("on: ${solid(off, on).max()}:1 where it is solid, ${highest(on)}:1 at most", highest(on) < 1.5)
            assertTrue("off again: ${solid(off, again).min()}:1", solid(off, again).min() > 13)
            val good = offOnOff("good-one-colour", dark = true)
            for (seen in good) assertTrue("good: ${solid(good[0], seen).min()}:1", solid(good[0], seen).min() > 13)
        }
    }

    /** The setting on before the app starts: no change while it runs is needed. */
    @Test
    fun anExampleOpenedWithTheSettingOnIsDrawnForIt() = withInversionOff {
        open("good-photo")
        expectTold("good-photo", false)
        val off = look("good-photo")
        expectPhoto("good-photo", off)
        invert(true)
        open("good-photo")
        expectTold("good-photo", true)
        val on = look("good-photo")
        assertEquals("the page", hex(off.page), hex(on.page))
        assertTrue("turned round, off by ${furthest(off, on, ::inverted)}", furthest(off, on, ::inverted) <= 3)
    }

    /**
     * L4. TalkBack is on before each example opens, and colour inversion off:
     * the words are the same with it on but for the last line
     * (whatIsInTheTreeIsTheSameWithTheSettingOnAndOff). Skips unless TalkBack
     * is running.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        withInversionOff {
            talkBackWalk(
                v04Titles.keys.map { slug ->
                    slug to listOf("picture", "setting").map { part -> Stop("v04-$slug-$part") { node("v04-$slug-$part") } }
                },
                open = { slug -> open(slug) },
                dwellMillis = { 5_000 },
            )
        }
    }
}
