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
import android.os.SystemClock
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import java.io.ByteArrayOutputStream
import java.io.Closeable
import java.io.FilterInputStream
import java.io.IOException
import java.io.InputStream
import java.io.OutputStream
import java.util.Collections
import java.util.WeakHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit
import androidx.test.ext.junit.runners.AndroidJUnit4
import org.junit.AssumptionViolatedException
import org.junit.internal.AssumptionViolatedException as JUnitAssumption
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.Description
import org.junit.runner.JUnitCore
import org.junit.runner.Request
import org.junit.runner.RunWith
import org.junit.runner.notification.RunNotifier
import org.junit.runners.ParentRunner
import org.junit.runners.model.Statement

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

/** How many times a clean-up step is tried when an interrupt stops it; every step can be repeated. */
private const val V07_CLEANUP_TRIES = 3

/**
 * Runs every clean-up step in order, each whatever the steps before it did,
 * and returns their failures, each named by its step. The clean-up owns
 * interruption: an interrupt of the caller found on entry, or raised by a
 * step (thrown, as [v07Shell] and a pause throw it, or left in the flag),
 * is noted and the flag cleared, so the steps after it still run their
 * shell commands; a step an interrupt stopped is tried again, up to
 * [V07_CLEANUP_TRIES] in all, and then fails by name. If there was any
 * interrupt, an InterruptedException saying so comes first in the
 * failures, and the flag stays clear until [v07ThrowAfterCleanup] sets it
 * again as it reports them.
 */
private fun v07Cleanup(vararg steps: Pair<String, () -> Unit>): List<Throwable> {
    var interrupts = if (Thread.interrupted()) 1 else 0
    val failures = mutableListOf<Throwable>()
    for ((what, step) in steps) {
        var tries = 0
        while (true) {
            tries++
            val thrown = try {
                step()
                null
            } catch (t: Throwable) {
                t
            }
            val raised = Thread.interrupted()  // noted and cleared, thrown or left in the flag
            val stopped = thrown is InterruptedException || (raised && thrown != null)
            if (raised || thrown is InterruptedException) interrupts++
            if (stopped && tries < V07_CLEANUP_TRIES) continue
            when {
                stopped -> failures += AssertionError("$what: interrupted on each of its $V07_CLEANUP_TRIES tries: ${thrown!!.message}", thrown)
                thrown != null -> failures += AssertionError("$what: ${thrown.message}", thrown)
            }
            break
        }
    }
    if (interrupts > 0) {
        failures.add(0, InterruptedException("the clean-up was interrupted $interrupts time(s); every step was still tried"))
    }
    return failures
}

/** Whether [t] is an assumption that did not hold, which JUnit reports as a skip whatever is added to it. */
private fun v07IsAssumption(t: Throwable) = t is AssumptionViolatedException || t is JUnitAssumption

/**
 * After clean-up: with the test's own [failure], each clean-up failure is
 * added to it, which stays the one thrown; with none, the first clean-up
 * failure is thrown, the others added to it. Where the test's own is an
 * assumption that did not hold ([v07IsAssumption]), JUnit would report it
 * as a skip, so a clean-up that failed or was interrupted is thrown
 * instead, the assumption added to it; with a clean clean-up the
 * assumption stays a skip. Where the clean-up was interrupted
 * ([v07Cleanup]), the caller's interrupt flag is set again here, as the
 * interruption is reported.
 */
private fun v07ThrowAfterCleanup(failure: Throwable?, cleanup: List<Throwable>) {
    if (cleanup.isEmpty()) return
    if (cleanup.any { it is InterruptedException }) Thread.currentThread().interrupt()
    if (failure != null && !v07IsAssumption(failure)) {
        cleanup.forEach { failure.addSuppressed(it) }
        return
    }
    val first = cleanup.first()
    cleanup.drop(1).forEach { first.addSuppressed(it) }
    failure?.let { first.addSuppressed(it) }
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
private const val V07_PID = "v07-pid="

/**
 * A command's run from what `sh` printed: [stdout] starts with the line
 * "v07-pid=N" and ends with the line "v07-status=N" that [v07Shell] has
 * `sh` print before and after the command; both are taken off, and the
 * second read as the status. With no status line the status is null,
 * which no check accepts.
 */
private fun v07Split(stdout: String, stderr: String): V07Run {
    var lines = stdout.trimEnd().lines()
    if (lines.firstOrNull()?.startsWith(V07_PID) == true) lines = lines.drop(1)
    val status = lines.lastOrNull()?.takeIf { it.startsWith(V07_STATUS) }?.removePrefix(V07_STATUS)?.trim()?.toIntOrNull()
    val out = (if (status == null) lines else lines.dropLast(1)).joinToString("\n")
    return V07Run(out, stderr, status)
}

/** The three descriptors of a started `sh`. */
private class V07Pipes(val stdout: InputStream, val stdin: OutputStream, val stderr: InputStream) {
    /** Closes all three, each whatever the others did, and returns what failed. */
    fun close(): List<Throwable> = listOf<Closeable>(stdin, stdout, stderr).mapNotNull { runCatching { it.close() }.exceptionOrNull() }
}

/**
 * What [v07Shell] runs on: starting `sh` with its three descriptors, and
 * ending a shell and what it started. The test passes the device's
 * ([V07RealTransport]); the transport's control passes made-up streams
 * ([V07FakeTransport]).
 */
private interface V07Transport {
    fun open(): V07Pipes
    fun kill(pid: Int)
}

/**
 * How long one shell command may take, from starting `sh` to its last
 * byte. The slowest shell command of the V07 suite on the local emulator
 * took 70 ms (`wm density 160`; six runs of 2026-12-05, each command
 * timed and the slowest logged, [v07Timed]). The deadline is about seventy
 * times that, for a slower runner, and half the 10 seconds the
 * test's waits allow, so a stalled command fails its own step and the wait
 * or clean-up step after it still has time to run.
 */
private const val V07_SHELL_MILLIS = 5_000L

/** How long ending a stalled shell may take. */
private const val V07_KILL_MILLIS = 3_000L

/**
 * How many times ending a shell is tried when the caller is interrupted
 * while it runs: an interrupt is noted and the kill tried again, so it
 * cannot skip the kill; any other failure of the kill is not retried.
 */
private const val V07_KILL_TRIES = 3

/** How long the readers and the writer may take to finish once the descriptors are closed. */
private const val V07_JOIN_MILLIS = 2_000L

/**
 * Starts of `sh` that never came back, by transport. A platform call that
 * blocks cannot be cancelled from the test, so such a thread cannot be
 * reclaimed: it is named in the failure, and later commands on the same
 * transport fail at once with the same cause rather than each leaving one
 * more blocked thread behind.
 */
private val V07_STUCK: MutableMap<V07Transport, Thread> = Collections.synchronizedMap(WeakHashMap())

/** The pid `sh` printed as its first line of [stdout], once the whole line is there. */
private fun v07PidIn(stdout: String): Int? {
    if (!stdout.contains('\n')) return null
    return stdout.lineSequence().first().takeIf { it.startsWith(V07_PID) }?.removePrefix(V07_PID)?.trim()?.toIntOrNull()
}

/**
 * Runs [command] through `sh` on [transport] within one deadline,
 * [limitMillis], as one lifecycle: acquire, run, and one `finally` that
 * releases everything.
 *
 * Acquire: `sh` is started on a thread of its own (the opener), so a start
 * that does not return cannot hold the caller. Run: stdout and stderr are
 * read, and stdin written, each on a thread of its own; `sh` is first
 * given `echo v07-pid=$$`, and the command (its own stdin closed, then
 * `echo v07-status=$?`) is written only once that pid has been read, so
 * the shell that runs the command is known whatever happens to stdout
 * afterwards, and with no pid the command is never written. The caller
 * waits for the opener, then for the three, until the deadline.
 *
 * Release, in the one `finally`, whatever ended the run (it returned, a
 * thread threw, the deadline passed, the caller was interrupted), each
 * step guarded so that none can skip the next, an interrupt in any of them
 * noted and the step kept up: (1) the pipes taken, or the start abandoned,
 * so a start that returns late closes its own; (2) all three descriptors
 * closed, which ends a blocked read; (3) every thread interrupted and
 * waited for, up to [V07_JOIN_MILLIS], the opener too unless the start has
 * not returned; (4) a start that has not returned registered in
 * [V07_STUCK]; (5) on any end that is not a success, the shell and what it
 * started ended ([V07Transport.kill], when [endOnFailure]; an interrupt
 * during it noted and the kill tried again, up to [V07_KILL_TRIES] in all).
 * Then every
 * problem goes into one failure, named; if the caller was interrupted,
 * its interrupt flag is set again and an InterruptedException carrying
 * that failure is thrown.
 */
private fun v07Shell(
    transport: V07Transport,
    command: String,
    limitMillis: Long = V07_SHELL_MILLIS,
    endOnFailure: Boolean = true,
): V07Run {
    V07_STUCK[transport]?.let { stuck ->
        if (stuck.isAlive) {
            throw AssertionError(
                "$command: not run: an earlier start of sh on this transport is still blocked in the platform call " +
                    "(thread ${stuck.name}), which the test cannot cancel or reclaim",
            )
        }
        V07_STUCK.remove(transport)
    }
    val start = System.nanoTime()
    fun left() = limitMillis - (System.nanoTime() - start) / 1_000_000
    val problems = Collections.synchronizedList(mutableListOf<Throwable>())  // from the threads
    val released = mutableListOf<Throwable>()  // from the release
    var interrupted: InterruptedException? = null
    val out = ByteArrayOutputStream()
    val err = ByteArrayOutputStream()
    val threads = mutableListOf<Thread>()
    fun worker(name: String, body: () -> Unit) = Thread({
        try {
            body()
        } catch (t: Throwable) {
            problems.add(AssertionError("$name: $t", t))
        }
    }, "v07-shell-$name").also { it.isDaemon = true; threads.add(it); it.start() }
    fun await(ts: List<Thread>) {
        while (left() > 0 && problems.isEmpty()) {
            // A thread can end between two looks, so one look, and none alive ends the wait.
            val running = ts.firstOrNull { it.isAlive } ?: break
            running.join(minOf(left(), 20L).coerceAtLeast(1L))
        }
    }
    fun noteInterrupt(e: InterruptedException) {
        if (interrupted == null) interrupted = e
        Thread.interrupted()  // cleared until the release is done; set again at the end
    }
    fun guard(step: String, body: () -> Unit) {
        try {
            body()
        } catch (e: InterruptedException) {
            noteInterrupt(e)
            released += AssertionError("$step: interrupted", e)
        } catch (t: Throwable) {
            released += AssertionError("$step: ${t.message}", t)
        }
    }

    val lock = Any()
    var pipes: V07Pipes? = null
    var abandoned = false
    var opener: Thread? = null
    var unfinished = emptyList<String>()
    var timedOut = false
    var stuck = false
    var ended = ""
    try {
        // Acquire.
        opener = worker("open") {
            val p = transport.open()
            val late = synchronized(lock) { abandoned.also { if (!it) pipes = p } }
            if (late) p.close()  // that sh was given no command; the end of its stdin ends it
        }
        await(listOf(opener))
        // Run.
        val p = synchronized(lock) { pipes }
        if (p != null) {
            worker("stdout") { p.stdout.copyTo(out) }
            worker("stderr") { p.stderr.copyTo(err) }
            worker("stdin") {
                p.stdin.use { stdin ->
                    stdin.write("echo $V07_PID\$\$\n".toByteArray())
                    stdin.flush()
                    while (v07PidIn(String(out.toByteArray())) == null) {
                        if (left() <= 0 || problems.isNotEmpty()) throw AssertionError("no pid from sh; the command not written")
                        Thread.sleep(5)
                    }
                    stdin.write("$command </dev/null\necho $V07_STATUS\$?\n".toByteArray())
                }
            }
            await(threads)
        }
        timedOut = threads.any { it.isAlive } && left() <= 0
    } catch (e: InterruptedException) {
        noteInterrupt(e)
    } catch (t: Throwable) {
        problems.add(t)
    } finally {
        unfinished = threads.filter { it.isAlive }.map { it.name }
        // (1) The pipes taken, or the start abandoned.
        var p: V07Pipes? = null
        guard("taking the pipes") { p = synchronized(lock) { pipes.also { if (it == null) abandoned = true } } }
        // (2) The descriptors closed.
        guard("closing the descriptors") { p?.let { released += it.close() } }
        // (3) The threads interrupted and waited for, an interrupt of the caller noted and the wait kept up.
        val end = System.nanoTime() + V07_JOIN_MILLIS * 1_000_000
        for (t in threads.toList()) {
            if (t === opener && p == null) continue  // the start: (4)
            guard("waiting for ${t.name}") {
                t.interrupt()
                while (t.isAlive && System.nanoTime() < end) {
                    try {
                        t.join(((end - System.nanoTime()) / 1_000_000).coerceAtLeast(1L))
                    } catch (e: InterruptedException) {
                        noteInterrupt(e)
                    }
                }
            }
        }
        // (4) A start that has not returned, registered.
        guard("registering the start") {
            stuck = p == null && opener?.isAlive == true
            if (stuck) V07_STUCK[transport] = opener!!
        }
        // (5) The shell ended, on any end that is not a success.
        val failed = interrupted != null || unfinished.isNotEmpty() || problems.isNotEmpty() || released.isNotEmpty() ||
            threads.any { it.isAlive }
        if (failed) {
            val pid = v07PidIn(String(out.toByteArray()))
            ended = when {
                stuck -> ", starting sh has not returned: its thread is still blocked in the platform call, which the test " +
                    "cannot cancel or reclaim; should it return, its descriptors are closed and that sh, given no command, ends"
                pid == null -> ", no pid from sh, so the command was never written"
                !endOnFailure -> ", the shell $pid not asked to end"
                else -> {
                    // An interrupt of the caller during the kill is noted and the kill tried again.
                    var killed = false
                    var tries = 0
                    while (!killed && tries < V07_KILL_TRIES) {
                        tries++
                        try {
                            transport.kill(pid)
                            killed = true
                        } catch (e: InterruptedException) {
                            noteInterrupt(e)
                            released += AssertionError("ending the shell $pid: interrupted on try $tries of $V07_KILL_TRIES", e)
                        } catch (t: Throwable) {
                            released += AssertionError("ending the shell $pid: ${t.message}", t)
                            break
                        }
                    }
                    if (killed) ", the shell $pid ended" else ", the shell $pid NOT ended"
                }
            }
        }
    }

    val stdout = String(out.toByteArray())
    val stderr = String(err.toByteArray())
    val alive = threads.filter { it.isAlive }.map { it.name }
    val clean = interrupted == null && unfinished.isEmpty() && problems.isEmpty() && released.isEmpty() && alive.isEmpty()
    if (clean) return v07Split(stdout, stderr)
    val what = when {
        interrupted != null -> "interrupted"
        timedOut -> "timed out after $limitMillis ms"
        else -> "failed"
    }
    val failure = AssertionError(
        "$command: $what$ended (not finished: $unfinished; still running after the close: $alive; " +
            "stdout so far \"${stdout.trim()}\", stderr so far \"${stderr.trim()}\")",
    )
    (problems.toList() + released).forEach { failure.addSuppressed(it) }
    interrupted?.let {
        Thread.currentThread().interrupt()
        throw InterruptedException(failure.message).apply { initCause(failure) }
    }
    throw failure
}

/**
 * The `sh` function that lists [pid] and every process under it, one a
 * line: each process's children found with `pgrep -P` (`pkill -9 -P` ended
 * nothing on the local emulator, though `pgrep -P` found the child: the
 * probe of 2026-12-05). Each `pgrep` status is kept: 0 (found) and 1 (none,
 * as documented) go on; any other fails the call, says so on stderr, and
 * is passed up through every call above it, so the list is never short
 * without failing. [pid] is a pid or a shell word that gives one (the
 * control passes `$$`, and defines a stand-in `pgrep` function before it).
 */
private fun v07TreeScript(pid: String) =
    "v07tree() { echo \$1; local k s c; k=\$(pgrep -P \$1); s=\$?; " +
        "if [ \$s -gt 1 ]; then echo \"v07-find-failed \$1 status \$s\" >&2; return 1; fi; " +
        "for c in \$k; do v07tree \$c || return 1; done; }; v07tree $pid"

/**
 * Ends the process [pid] and every process under it, and checks that they
 * are gone. They are found first ([v07TreeScript]); a find that fails, or
 * that does not list [pid] itself, fails. Then `kill -9` on them all; and
 * then `ps` reads them again, a few times over a second, until none is
 * running (a zombie, ended and waiting to be reaped, counts as gone). So a
 * process that had exited already, which `kill` reports as "No such
 * process", passes, and one the kill did not end fails, with what `kill`
 * said.
 */
private fun v07End(shell: (String) -> V07Run, pid: Int, pause: (Long) -> Unit = { Thread.sleep(it) }) {
    val find = v07TreeScript("$pid")
    val found = shell(find)
    val pids = found.out.lines().map { it.trim() }.filter { it.isNotEmpty() }
    if (!found.clean || pids.firstOrNull() != "$pid" || pids.any { it.toIntOrNull() == null }) {
        throw AssertionError("finding what $pid started: ${found.said("v07tree $pid")}")
    }
    val kill = shell("kill -9 ${pids.joinToString(" ")}")
    val read = "ps -o PID,STAT -p ${pids.joinToString(",")}"
    var running = pids
    repeat(10) {
        val ps = shell(read)
        if (ps.err.isNotBlank() || (ps.status != 0 && ps.status != 1)) throw AssertionError("reading $pids after the kill: ${ps.said(read)}")
        running = ps.out.lines().map { it.trim().split(Regex("\\s+")) }
            .filter { it.size >= 2 && it[0] in pids && !it[1].startsWith("Z") }.map { it[0] }
        if (running.isEmpty()) return
        pause(100)
    }
    throw AssertionError("still running after kill -9: $running (${kill.said("kill -9 ${pids.joinToString(" ")}")})")
}

/**
 * The device's shell: `sh` started with UiAutomation.executeShellCommandRwe
 * (API 31 and later; CI's emulator is API 35, the local one 37), which
 * hands back stdout, stdin and stderr apart. UiDevice.executeShellCommand
 * returns stdout only, so a refused write read as success; and
 * executeShellCommandRwe splits its argument at spaces, so the command is
 * written to sh's stdin rather than passed as a quoted `sh -c '...'`. A
 * shell is ended by [v07End], through shells of its own, each bounded and
 * not itself ended on failure.
 */
private class V07RealTransport(private val automation: UiAutomation) : V07Transport {
    override fun open(): V07Pipes {
        val (stdout, stdin, stderr) = automation.executeShellCommandRwe("sh")
        return V07Pipes(
            ParcelFileDescriptor.AutoCloseInputStream(stdout),
            ParcelFileDescriptor.AutoCloseOutputStream(stdin),
            ParcelFileDescriptor.AutoCloseInputStream(stderr),
        )
    }

    override fun kill(pid: Int) = v07End({ v07Shell(this, it, V07_KILL_MILLIS, endOnFailure = false) }, pid)
}

/** The slowest shell command so far in this test process, for the deadline's measurement. */
private object V07ShellTimes {
    var slowest = -1L
}

/** Notes a shell command's time, and logs it when it is the slowest so far. */
private fun v07Timed(command: String, millis: Long) {
    if (millis <= V07ShellTimes.slowest) return
    V07ShellTimes.slowest = millis
    Log.i(V07_TAG, "android shell, slowest so far: $millis ms: $command")
}

/**
 * A made-up descriptor to read: gives what it is [feed]-ed, as a real one
 * gives what is there; blocks where nothing is; ends only once [end] is
 * called. Closing it ends a blocked read with an IOException, as closing a
 * descriptor does on Android, [closeLagMillis] after the close; a read is
 * not ended by interrupting its thread, as a real one is not.
 * [closeThrows] makes the close throw, the descriptor closed all the same;
 * [failRead] makes every read throw.
 */
private class V07Gate(private val closeLagMillis: Long = 0, private val closeThrows: Boolean = false) : InputStream() {
    private val bytes = LinkedBlockingQueue<Int>()
    @Volatile var closed = false
        private set
    @Volatile private var closedAt = 0L
    @Volatile var failRead = false

    fun feed(text: String) = text.toByteArray().forEach { bytes.put(it.toInt() and 0xff) }
    fun end() = bytes.put(-1)

    private fun next(wait: Boolean): Int? {
        while (true) {
            if (closed && System.nanoTime() >= closedAt + closeLagMillis * 1_000_000) throw IOException("closed")
            if (failRead) throw IOException("the read failed")
            val b = try {
                if (wait) bytes.poll(20, TimeUnit.MILLISECONDS) else bytes.poll()
            } catch (e: InterruptedException) {
                null  // not ended by an interrupt
            }
            if (b == null) {
                if (wait) continue else return null
            }
            if (b == -1) bytes.put(-1)
            return b
        }
    }

    override fun read(): Int = next(true)!!

    override fun read(b: ByteArray, off: Int, len: Int): Int {
        if (len == 0) return 0
        val first = next(true)!!
        if (first == -1) return -1
        b[off] = first.toByte()
        var n = 1
        while (n < len) {
            val c = next(false) ?: break
            if (c == -1) break
            b[off + n++] = c.toByte()
        }
        return n
    }

    override fun close() {
        closedAt = System.nanoTime()
        closed = true
        if (closeThrows) throw IOException("the close failed")
    }
}

/**
 * A made-up stdin: keeps what is written, hands each write to [onWrite] and
 * the whole to [onClose]; [throwsOn] makes a write throw.
 */
private class V07FakeStdin(
    private val throwsOn: (String) -> Boolean,
    private val onWrite: (String) -> Unit,
    private val onClose: (String) -> Unit,
) : OutputStream() {
    private val written = ByteArrayOutputStream()
    @Volatile var closed = false
        private set

    override fun write(b: Int) = write(byteArrayOf(b.toByte()), 0, 1)

    override fun write(b: ByteArray, off: Int, len: Int) {
        if (throwsOn(String(b, off, len))) throw IOException("the write failed")
        written.write(b, off, len)
        onWrite(String(b, off, len))
    }

    override fun close() {
        if (closed) return
        closed = true
        if (written.size() > 0) onClose(String(written.toByteArray()))
    }
}

/** How [V07FakeTransport] fails the command it is told to. */
private enum class V07Stall { STDOUT_NEVER_ENDS, STDERR_NEVER_ENDS, READ_THROWS, WRITE_THROWS }

/**
 * A made-up transport for [v07Shell]'s control: each `sh` it starts prints
 * "v07-pid=4242" when asked, reads the command written to its stdin, and
 * answers it as [device] does, stdout, stderr and status; but for the
 * command [stallOn] it fails as [stall] says. Starting `sh` waits for
 * [openGate], where there is one. Its stderr ends a read [closeLagMillis]
 * after it is closed, and its close throws where [closeThrows]. Asked to
 * end a shell it notes the pid in [killed], takes [killMillis] (a wait an
 * interrupt ends), fails where [killFails], and otherwise notes the pid in
 * [ended]. Every descriptor it hands out is kept.
 */
private class V07FakeTransport(
    private val device: V07Device,
    private val stallOn: String? = null,
    private val stall: V07Stall = V07Stall.STDOUT_NEVER_ENDS,
    private val openGate: CountDownLatch? = null,
    private val killFails: Boolean = false,
    private val closeLagMillis: Long = 0,
    private val closeThrows: Boolean = false,
    private val killMillis: Long = 0,
) : V07Transport {
    val opened = Collections.synchronizedList(mutableListOf<Triple<V07Gate, V07FakeStdin, V07Gate>>())
    val killed = Collections.synchronizedList(mutableListOf<Int>())
    val ended = Collections.synchronizedList(mutableListOf<Int>())

    override fun open(): V07Pipes {
        openGate?.await()
        val out = V07Gate()
        val err = V07Gate(closeLagMillis, closeThrows)
        val failing = { text: String -> stall == V07Stall.WRITE_THROWS && stallOn != null && text.startsWith("$stallOn </dev/null\n") }
        val pidAsked = { text: String -> if (text.startsWith("echo $V07_PID")) out.feed("${V07_PID}4242\n") }
        val stdin = V07FakeStdin(failing, pidAsked) { script ->
            val command = script.lines().getOrNull(1)?.removeSuffix(" </dev/null") ?: ""
            if (command.isEmpty()) {
                // No command was written: this sh, as a real one, just ends.
            } else if (command == stallOn) {
                when (stall) {
                    V07Stall.STDOUT_NEVER_ENDS, V07Stall.WRITE_THROWS -> {}
                    V07Stall.STDERR_NEVER_ENDS -> { out.feed("$V07_STATUS" + "0\n"); out.end() }
                    V07Stall.READ_THROWS -> out.failRead = true
                }
            } else {
                val run = device.shell(command)
                out.feed(run.out + "\n" + V07_STATUS + (run.status?.toString() ?: "") + "\n")
                out.end()
                err.feed(run.err)
                err.end()
            }
        }
        opened.add(Triple(out, stdin, err))
        return V07Pipes(out, stdin, err)
    }

    override fun kill(pid: Int) {
        killed.add(pid)
        if (killMillis > 0) Thread.sleep(killMillis)
        if (killFails) throw AssertionError("still running after kill -9: [$pid]")
        ended.add(pid)
    }

    /** Whether every descriptor handed out is closed. */
    fun allClosed() = synchronized(opened) { opened.all { (o, i, e) -> o.closed && i.closed && e.closed } }
}

/**
 * The device's transport, but each stdout gives what it has until sh's pid
 * line is through, and then, a second later, fails: a read failing while
 * the command still runs.
 */
private class V07ReadFailsLater(private val real: V07Transport) : V07Transport by real {
    override fun open(): V07Pipes {
        val p = real.open()
        val stdout = object : FilterInputStream(p.stdout) {
            var lineThrough = false

            override fun read(b: ByteArray, off: Int, len: Int): Int {
                if (!lineThrough) {
                    val n = super.read(b, off, len)
                    if (n > 0 && (off until off + n).any { b[it] == '\n'.code.toByte() }) lineThrough = true
                    return n
                }
                Thread.sleep(1_000)
                throw IOException("the read failed (made to)")
            }
        }
        return V07Pipes(stdout, p.stdin, p.stderr)
    }
}

/**
 * [inner], with its shell commands run through [v07Shell] on [transport]
 * within [limitMillis]; its clock is [inner]'s and the real time since it
 * was made, so a command that takes real time moves it.
 */
private class V07PipeDevice(private val inner: V07Device, val transport: V07Transport, private val limitMillis: Long) : V07Device by inner {
    private val made = System.nanoTime()
    override fun shell(command: String): V07Run = v07Shell(transport, command, limitMillis)
    override fun millis() = inner.millis() + (System.nanoTime() - made) / 1_000_000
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
 * status are checked; a wait for a condition; a pause; a clock, in
 * milliseconds; and a line for the log. The test passes the real device;
 * the clean-up's control passes a made-up one that fails where it is told
 * to, and whose clock moves only by its pauses.
 */
private interface V07Device {
    fun home(): Boolean
    fun shell(command: String): V07Run
    fun waitFor(what: String, ok: () -> Boolean)
    fun sleep(millis: Long)
    fun millis(): Long
    fun note(line: String)
}

/** The size and density overrides and the rotation settings read before a test; null where none. */
private data class V07Found(val size: String?, val density: String?, val auto: String?, val user: String?)

/** How often a rotation setting is read while it is held ([v07Hold]). */
private const val V07_HOLD_READ_MILLIS = 250L

/**
 * How long a rotation setting must read the value put, read after read,
 * from its last put, to count as held ([v07Hold]). After a change of size
 * or density the window manager writes its own rotation settings over ones
 * put since, and late: the one late write seen (a clean-up of 2026-12-05,
 * under load) landed after a put made 2.1 seconds after the reset and
 * before the read 2 seconds later, so between about 2 and 4.3 seconds
 * after it; two runs of the suite with the device and then the host
 * loaded did not bring it about again (spec section 7). The window, from
 * the last put, made just after the reset, is longer than that, so a late
 * write lands inside it and is seen.
 */
private const val V07_HOLD_STABLE_MILLIS = 6_000L

/** How long holding a rotation setting may take in all, re-puts included. */
private const val V07_HOLD_BOUND_MILLIS = 20_000L

/**
 * The times of [v07Hold]: how often it reads, how long the value must hold,
 * and the bound. Shorter only in a control whose every put takes a second.
 */
private data class V07HoldTimes(
    val readMillis: Long = V07_HOLD_READ_MILLIS,
    val stableMillis: Long = V07_HOLD_STABLE_MILLIS,
    val boundMillis: Long = V07_HOLD_BOUND_MILLIS,
)

/** Puts the system setting [name] to [value], or deletes it where [value] is null; the reply checked ([v07Write]). */
private fun v07PutSetting(d: V07Device, name: String, value: String?) =
    v07Write(d::shell, if (value == null) "settings delete system $name" else "settings put system $name $value")

/**
 * Holds the system setting [name] at [value], once it has been put: reads
 * it every [V07_HOLD_READ_MILLIS] and requires it to read [value] on every
 * read for [V07_HOLD_STABLE_MILLIS] ([times]). A read of another value is a later
 * write over it (the window manager's, after a change of size or density):
 * the value is put again, the re-put noted with its time since [since]
 * (when the size or density was changed), and the window starts again. A
 * read that fails counts as not held, and starts the window again too.
 * Fails, with the last read and the re-puts, if the value is not held by
 * [V07_HOLD_BOUND_MILLIS]. Returns the re-puts' times since [since].
 */
private fun v07Hold(d: V07Device, name: String, value: String?, since: Long, times: V07HoldTimes = V07HoldTimes()): List<Long> {
    val start = d.millis()
    var heldFrom: Long? = null
    var last = "nothing read"
    val reputs = mutableListOf<Long>()
    while (true) {
        val now = d.millis()
        val read = try {
            Result.success(v07Setting(d::shell, name))
        } catch (e: AssertionError) {
            Result.failure(e)
        }
        if (read.isSuccess && read.getOrNull() == value) {
            val from = heldFrom ?: now.also { heldFrom = it }
            if (now - from >= times.stableMillis) return reputs
        } else {
            heldFrom = null
            last = read.exceptionOrNull()?.let { "a read that failed: ${it.message}" } ?: "read ${read.getOrNull()}"
            if (read.isSuccess) {
                reputs += now - since
                d.note("$name read ${read.getOrNull()} where $value was put, ${now - since} ms after the size or density changed: put again")
                try {
                    v07PutSetting(d, name, value)
                } catch (e: AssertionError) {
                    last += "; putting it again failed: ${e.message}"
                }
            }
        }
        if (d.millis() - start >= times.boundMillis) {
            throw AssertionError(
                "$name not held at $value for ${times.stableMillis} ms within ${times.boundMillis} ms: last $last; " +
                    "put again at ${reputs.map { "$it ms" }} after the size or density changed",
            )
        }
        d.sleep(times.readMillis)
    }
}

/**
 * Puts back what was [found], one operation at a time, each its own step
 * of [v07Cleanup], so each is tried whatever the others did: the home key;
 * the size; the density; the size and the density read back; auto-rotate;
 * the user rotation; and each held ([v07Hold]), as a change of size or
 * density can write the window manager's rotation over settings put after
 * it, and late. Returns every failure, in order. What the read backs
 * found is kept in [seen], for the log, so the log needs no command of its
 * own.
 */
private fun v07PutBack(
    d: V07Device,
    found: V07Found,
    hold: V07HoldTimes = V07HoldTimes(),
    seen: MutableMap<String, String> = linkedMapOf(),
): List<Throwable> {
    var changed = d.millis()
    fun override(what: String): String? = v07Override(d::shell, what).also { seen["$what override"] = "$it" }
    fun held(name: String, value: String?) {
        seen[name] = "not held"
        val reputs = v07Hold(d, name, value, changed, hold)
        seen[name] = "$value, held" + (if (reputs.isEmpty()) "" else " (put again at ${reputs.joinToString { "$it ms" }})")
    }
    return v07Cleanup(
        "the home screen" to { if (!d.home()) throw AssertionError("pressHome() returned false") },
        "the size put back" to {
            changed = d.millis()
            v07Write(d::shell, if (found.size == null) "wm size reset" else "wm size ${found.size}")
        },
        "the density put back" to { v07Write(d::shell, if (found.density == null) "wm density reset" else "wm density ${found.density}") },
        "the size read back" to { d.waitFor("the size override ${found.size}") { override("size") == found.size } },
        "the density read back" to { d.waitFor("the density override ${found.density}") { override("density") == found.density } },
        "auto-rotate put back" to { v07PutSetting(d, "accelerometer_rotation", found.auto) },
        "the user rotation put back" to { v07PutSetting(d, "user_rotation", found.user) },
        "auto-rotate read back" to { held("accelerometer_rotation", found.auto) },
        "the user rotation read back" to { held("user_rotation", found.user) },
    )
}

/**
 * Runs [body] (the set-up and the test) and then, whatever happened, the
 * clean-up ([v07PutBack]) to what was [found]; logs what the clean-up's own
 * read backs found, with no command of its own; and reports the clean-up's
 * failures ([v07ThrowAfterCleanup]), the test's own failure staying the
 * one thrown. An interrupt that arrives after the clean-up's last step is
 * reported too: the flag noted and cleared once the log is written, and an
 * InterruptedException added to the failures, so a test that passed fails
 * with the interruption, the flag set again.
 */
private fun v07WithCleanup(d: V07Device, found: V07Found, hold: V07HoldTimes = V07HoldTimes(), body: () -> Unit) {
    var failure: Throwable? = null
    try {
        body()
    } catch (t: Throwable) {
        failure = t
        throw t
    } finally {
        val seen = linkedMapOf<String, String>()
        val cleanup = v07PutBack(d, found, hold, seen)
        d.note("put back: $seen (were $found); clean-up failures ${cleanup.map { it.message }}")
        val late = Thread.interrupted()
        val all = if (late && cleanup.none { it is InterruptedException }) {
            listOf(InterruptedException("interrupted after the clean-up's last step")) + cleanup
        } else {
            cleanup
        }
        v07ThrowAfterCleanup(failure, all)
    }
}

/**
 * What [block] throws, or null; but an InterruptedException is not taken as
 * the failure asked for: it is thrown on, the caller's flag as the thrower
 * left it, so an interrupt fails the test as an interruption.
 */
private fun v07Thrown(block: () -> Unit): Throwable? =
    try {
        block()
        null
    } catch (e: InterruptedException) {
        throw e
    } catch (t: Throwable) {
        t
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
 * are kept apart, as [v07Shell] reports them. The screen's own size
 * and density are [physical]; as on a real device, `wm` asked for them
 * keeps no override and prints no "Override" line. A wait is tried once.
 * Its clock moves only by its pauses, and its log lines are kept in
 * [notes]. Where [lateWrite] names a setting, the device writes
 * [lateValue] over it after a put, as the window manager does late after a
 * change of size or density: at the first read after each of the first
 * [lateTimes] puts. Where [interruptOn] names the home key or a shell
 * command, its first [interruptTimes] calls are interrupted as [v07Shell]
 * reports one: the caller's flag set, an InterruptedException thrown, and
 * nothing done.
 */
private class V07FakeDevice(
    private val failOn: String?,
    private val how: V07Fail = V07Fail.THROWS,
    start: Map<String, String> = V07_SET,
    private val physical: Map<String, String> = mapOf("size" to "1080x2424", "density" to "420"),
    private val lateWrite: String? = null,
    private val lateValue: String = "0",
    private var lateTimes: Int = 0,
    private val interruptOn: String? = null,
    private var interruptTimes: Int = 0,
) : V07Device {
    val calls = mutableListOf<String>()
    val state = start.toMutableMap()
    val notes = mutableListOf<String>()
    private var clock = 0L
    private var lateDue = false

    private fun interrupted(call: String) {
        if (call != interruptOn || interruptTimes <= 0) return
        interruptTimes--
        calls.add("interrupted: $call")
        Thread.currentThread().interrupt()
        throw InterruptedException("$call: interrupted")
    }

    override fun home(): Boolean {
        interrupted("home")
        calls.add("home")
        if (failOn != "home") return true
        if (how == V07Fail.THROWS) throw AssertionError("the home key failed")
        return false
    }

    override fun shell(command: String): V07Run {
        interrupted(command)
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
            command.startsWith("settings put system ") -> {
                state[w[3]] = w[4]
                if (w[3] == lateWrite && lateTimes > 0) { lateTimes--; lateDue = true }
                ok()
            }
            command.startsWith("settings delete system ") -> { state.remove(w[3]); ok("Deleted 1 rows") }
            command.startsWith("settings get system ") -> {
                if (w[3] == lateWrite && lateDue) {
                    lateDue = false
                    state[w[3]] = lateValue
                    calls.add("late write: ${w[3]} $lateValue")
                }
                ok(state[w[3]] ?: "null")
            }
            else -> throw AssertionError("unexpected command $command")
        }
    }

    override fun waitFor(what: String, ok: () -> Boolean) {
        calls.add("wait: $what")
        if (!ok()) throw AssertionError("timed out waiting for $what")
    }

    override fun sleep(millis: Long) {
        calls.add("sleep $millis")
        clock += millis
    }

    override fun millis() = clock

    override fun note(line: String) {
        notes.add(line)
        if (interruptOn == "note" && interruptTimes > 0) {
            interruptTimes--
            Thread.currentThread().interrupt()  // an interrupt that arrives while the log is written
        }
    }
}

@RunWith(AndroidJUnit4::class)
class V07DeviceOrientationTest : TechniqueTest("V07") {

    override val countName: String get() = "stops added"

    // --- The screen's size and rotation -------------------------------------

    private val transport by lazy { V07RealTransport(automation) }

    /** A shell command's stdout, stderr and status, within its deadline ([v07Shell]); its time noted ([v07Timed]). */
    private fun shell(command: String): V07Run {
        val start = System.nanoTime()
        try {
            return v07Shell(transport, command)
        } finally {
            v07Timed(command, (System.nanoTime() - start) / 1_000_000)
        }
    }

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
        override fun millis() = SystemClock.elapsedRealtime()
        override fun note(line: String) {
            Log.i(V07_TAG, "android $line")
        }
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
        // Each restore and each read back is its own step (v07PutBack): one
        // that fails does not stop the others, so a size that will not go
        // back cannot leave the shared emulator with auto-rotate off. Every
        // failure is kept, an interrupt included; the test's own stays first
        // (v07WithCleanup).
        v07WithCleanup(realDevice, V07Found(size0, density0, auto0, user0)) {
            // The size and density first, then the rotation settings, each
            // held (v07Hold): a change of size or density was seen to write
            // the window manager's own earlier rotation over settings put
            // after it, and late (the evidence run of 2026-12-04, and the
            // clean-up of 2026-12-05; spec section 7).
            val changed = SystemClock.elapsedRealtime()
            v07SetScreen(realDevice)
            putRotationSettings("0", "0", changed)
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
        }
    }

    /**
     * Puts auto-rotate and the user rotation, and holds each at the value put
     * ([v07Hold]), put again should a late write change it; [changed] is when
     * the size or density was changed.
     */
    private fun putRotationSettings(auto: String?, user: String?, changed: Long) {
        putSetting("accelerometer_rotation", auto)
        putSetting("user_rotation", user)
        v07Hold(realDevice, "accelerometer_rotation", auto, changed)
        v07Hold(realDevice, "user_rotation", user, changed)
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
        // A setting not held is put again (v07Hold), so a restore can repeat: each restore's first time, in order.
        fun restoresIn(calls: List<String>) = calls.filter { it in restores }.distinct()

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
            val thrown = v07Thrown { v07Write({ run }, command) }
            assertTrue("$command with $run fails", thrown is AssertionError)
        }
        // A read: the same status and stderr, and its own stdout.
        assertEquals(null, v07Override({ ok("Physical size: 1080x2424") }, "size"))
        assertEquals("320x640", v07Override({ ok("Physical size: 1080x2424\nOverride size: 320x640") }, "size"))
        for (run in listOf(ok("Error: no display"), V07Run("Physical size: 1080x2424", "a warning", 0), V07Run("Physical size: 1080x2424", "", 255))) {
            assertTrue("wm size with $run fails", (v07Thrown { v07Override({ run }, "size") } != null))
        }
        assertEquals(null, v07Setting({ ok("null") }, "user_rotation"))
        assertEquals("0", v07Setting({ ok("0") }, "user_rotation"))
        for (run in listOf(ok("Error: no such setting"), V07Run("", "Bad arguments", 255), V07Run("0", "", null))) {
            assertTrue("settings get with $run fails", (v07Thrown { v07Setting({ run }, "user_rotation") } != null))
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
     * The hold of the rotation settings ([v07Hold], in [v07PutBack]) on
     * made-up devices whose clock moves only by their pauses, with no
     * device touched. A late write over auto-rotate, and over the user
     * rotation, once after the first put: the clean-up puts the value
     * again, notes when, holds it for the whole window after the re-put,
     * and ends at the value found, with no failure. A late write after
     * every put: the read back fails by name, with the last read and every
     * re-put, within the bound, and the user rotation is still put back and
     * held. A read that fails is not held: it fails by name, saying so.
     */
    @Test
    fun theRotationSettingsAreHeldPastALateWrite() {
        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val asFound = mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")
        val reads = (V07_HOLD_STABLE_MILLIS / V07_HOLD_READ_MILLIS + 1).toInt()

        for ((name, late) in listOf("accelerometer_rotation" to "0", "user_rotation" to "1")) {
            val value = asFound.getValue(name)
            val put = "settings put system $name $value"
            val get = "settings get system $name"
            val once = V07FakeDevice(null, lateWrite = name, lateValue = late, lateTimes = 1)
            assertEquals("$name written over once: no failure", emptyList<String?>(), v07PutBack(once, found).map { it.message })
            assertEquals("$name written over once: the device as found", asFound, once.state.toMap())
            assertEquals("$name written over once: the late write seen", 1, once.calls.count { it == "late write: $name $late" })
            assertEquals("$name written over once: put again once", 2, once.calls.count { it == put })
            assertEquals("$name written over once: the re-put noted", 1, once.notes.size)
            assertTrue(
                "$name written over once: noted with its time: ${once.notes}",
                once.notes[0].matches(Regex("$name read $late where $value was put, \\d+ ms after the size or density changed: put again")),
            )
            val readsAfter = once.calls.drop(once.calls.lastIndexOf(put) + 1).count { it == get }
            assertTrue("$name written over once: held for the window after the re-put: $readsAfter reads", readsAfter >= reads)

            val always = V07FakeDevice(null, lateWrite = name, lateValue = late, lateTimes = Int.MAX_VALUE)
            val failures = v07PutBack(always, found)
            val step = if (name == "accelerometer_rotation") "auto-rotate read back" else "the user rotation read back"
            assertEquals("$name written over after every put: its read back fails by name", listOf(step), failures.map { it.message!!.substringBefore(":") })
            assertTrue(
                "$name written over after every put: the last read and the re-puts said: ${failures[0].message}",
                failures[0].message!!.contains("$name not held at $value for $V07_HOLD_STABLE_MILLIS ms within $V07_HOLD_BOUND_MILLIS ms: last read $late; put again at ["),
            )
            assertTrue("$name written over after every put: put again until the bound", always.calls.count { it == put } > 10)
            assertTrue("$name written over after every put: within the bound", always.millis() <= 2 * V07_HOLD_BOUND_MILLIS)
            for ((other, v) in asFound - name) assertEquals("$name written over after every put: $other still put back and held", v, always.state[other])
        }

        val unread = V07FakeDevice("settings get system accelerometer_rotation")
        val failures = v07PutBack(unread, found)
        assertEquals("a read that fails: not held, by name", listOf("auto-rotate read back"), failures.map { it.message!!.substringBefore(":") })
        assertTrue("a read that fails: said: ${failures[0].message}", failures[0].message!!.contains("last a read that failed"))
        assertEquals("a read that fails: nothing put again", 1, unread.calls.count { it == "settings put system accelerometer_rotation 1" })
    }

    /**
     * The clean-up owns interruption ([v07Cleanup]), on made-up devices,
     * with no device touched. The caller interrupted during the first
     * restore of the screen, during a middle restore (auto-rotate), during
     * a hold (the user rotation's), and before the clean-up began: each
     * stopped step is tried again, every restore runs, every setting ends
     * at the value found, the interruption comes first among the failures
     * with no other failure, and the caller's flag is clear until
     * [v07ThrowAfterCleanup] reports it, which sets it again and throws it
     * (or adds it to the test's own failure). Interrupts that keep coming
     * on one restore fail that step by name after its tries, and every
     * other step still runs and holds.
     */
    @Test
    fun theCleanUpOwnsAnInterrupt() {
        try {
            cleanUpOwnsAnInterrupt()
        } finally {
            Thread.interrupted()  // this thread never left interrupted for the next test
        }
    }

    private fun cleanUpOwnsAnInterrupt() {
        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val asFound = mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")
        val restores = listOf(
            "home", "wm size reset", "wm density reset",
            "settings put system accelerometer_rotation 1", "settings put system user_rotation 0",
        )
        assertFalse("this thread not interrupted to begin with", Thread.interrupted())

        for (on in listOf("wm size reset", "settings put system accelerometer_rotation 1", "settings get system user_rotation")) {
            val d = V07FakeDevice(null, interruptOn = on, interruptTimes = 1)
            val failures = v07PutBack(d, found)
            assertFalse("$on interrupted: the flag clear while the clean-up runs and until it is reported", Thread.currentThread().isInterrupted)
            assertEquals("$on interrupted: interrupted once", 1, d.calls.count { it == "interrupted: $on" })
            assertEquals("$on interrupted: every restore run, in order", restores, d.calls.filter { it in restores }.distinct())
            assertEquals("$on interrupted: every setting as found", asFound, d.state.toMap())
            assertTrue("$on interrupted: the interruption first: ${failures.map { it.message }}", failures.firstOrNull() is InterruptedException)
            assertEquals("$on interrupted: no other failure", 1, failures.size)
            val reported = runCatching { v07ThrowAfterCleanup(null, failures) }.exceptionOrNull()
            assertTrue("$on interrupted: reported as an InterruptedException: $reported", reported is InterruptedException)
            assertTrue("$on interrupted: the flag set again as it is reported", Thread.interrupted())
        }

        // Interrupted before the clean-up began: noted, cleared, every step run; added to the test's own failure.
        Thread.currentThread().interrupt()
        val early = V07FakeDevice(null)
        val earlyFailures = v07PutBack(early, found)
        assertFalse("interrupted before: the flag clear while the clean-up runs", Thread.currentThread().isInterrupted)
        assertEquals("interrupted before: every restore run", restores, early.calls.filter { it in restores }.distinct())
        assertEquals("interrupted before: every setting as found", asFound, early.state.toMap())
        assertTrue("interrupted before: the interruption first", earlyFailures.singleOrNull() is InterruptedException)
        val own = AssertionError("the test's own failure")
        v07ThrowAfterCleanup(own, earlyFailures)
        assertTrue("interrupted before: added to the test's own failure", own.suppressed.single() is InterruptedException)
        assertTrue("interrupted before: the flag set again", Thread.interrupted())

        // Interrupts that keep coming on one restore: that step fails by name after its tries; the others run and hold.
        val always = V07FakeDevice(null, interruptOn = "wm density reset", interruptTimes = Int.MAX_VALUE)
        val alwaysFailures = v07PutBack(always, found)
        assertFalse("interrupts that keep coming: the flag clear while the clean-up runs", Thread.currentThread().isInterrupted)
        assertEquals("interrupts that keep coming: tried $V07_CLEANUP_TRIES times", V07_CLEANUP_TRIES, always.calls.count { it == "interrupted: wm density reset" })
        assertTrue("interrupts that keep coming: the interruption first", alwaysFailures.first() is InterruptedException)
        assertEquals(
            "interrupts that keep coming: the density's steps fail by name: ${alwaysFailures.map { it.message }}",
            listOf("the density put back", "the density read back"), alwaysFailures.drop(1).map { it.message!!.substringBefore(":") },
        )
        assertTrue("interrupts that keep coming: said: ${alwaysFailures[1].message}", alwaysFailures[1].message!!.contains("interrupted on each of its $V07_CLEANUP_TRIES tries"))
        assertEquals("interrupts that keep coming: every other restore run", restores - "wm density reset", always.calls.filter { it in restores }.distinct())
        assertEquals("interrupts that keep coming: the rotation settings as found", asFound, always.state.filterKeys { it in asFound })
        assertFalse("interrupts that keep coming: the size put back", "size" in always.state)
        assertTrue("interrupts that keep coming: reported", runCatching { v07ThrowAfterCleanup(null, alwaysFailures) }.exceptionOrNull() is InterruptedException)
        assertTrue("interrupts that keep coming: the flag set again", Thread.interrupted())
    }

    /**
     * The frame every turning test runs in ([v07WithCleanup], from
     * [turnable]) on made-up devices, with no device touched. A test that
     * passes, nothing interrupted: no failure, the flag clear, the device as
     * found, and the log made from the clean-up's own read backs, with no
     * command after the last of them. A passing test with an interrupt that
     * arrives after its put-back, while the log is written: the test fails
     * with the interruption, the flag set, the device as found. A passing
     * test with an interrupt during the last read back (the user rotation's
     * hold): the same. A test that fails, with an interrupt during the
     * clean-up: the test's own failure is thrown, the interruption added to
     * it, the flag set, the device as found.
     */
    @Test
    fun theTestFailsWithAnInterruptAfterItsPutBack() {
        try {
            testFailsWithAnInterruptAfterItsPutBack()
        } finally {
            Thread.interrupted()  // this thread never left interrupted for the next test
        }
    }

    private fun testFailsWithAnInterruptAfterItsPutBack() {
        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val asFound = mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")
        fun run(d: V07FakeDevice, body: () -> Unit): Throwable? =
            try {
                v07WithCleanup(d, found, body = body)
                null
            } catch (t: Throwable) {
                t
            }
        assertFalse("this thread not interrupted to begin with", Thread.interrupted())

        val plain = V07FakeDevice(null)
        assertEquals("nothing interrupted: no failure", null, run(plain) {})
        assertFalse("nothing interrupted: the flag clear", Thread.currentThread().isInterrupted)
        assertEquals("nothing interrupted: as found", asFound, plain.state.toMap())
        assertEquals(
            "nothing interrupted: the log from the read backs",
            "put back: {size override=null, density override=null, accelerometer_rotation=1, held, user_rotation=0, held} (were $found); clean-up failures []",
            plain.notes.last(),
        )
        assertEquals("nothing interrupted: no command after the last read back", "settings get system user_rotation", plain.calls.last())

        val late = V07FakeDevice(null, interruptOn = "note", interruptTimes = 1)
        val lateThrown = run(late) {}
        assertTrue(
            "interrupted after the put-back: the test fails with the interruption: $lateThrown",
            lateThrown is InterruptedException && lateThrown.message!!.contains("after the clean-up's last step"),
        )
        assertTrue("interrupted after the put-back: the flag set", Thread.interrupted())
        assertEquals("interrupted after the put-back: as found", asFound, late.state.toMap())

        val hold = V07FakeDevice(null, interruptOn = "settings get system user_rotation", interruptTimes = 1)
        val holdThrown = run(hold) {}
        assertTrue(
            "interrupted in the last hold: the test fails with the interruption: $holdThrown",
            holdThrown is InterruptedException && holdThrown.message!!.startsWith("the clean-up was interrupted"),
        )
        assertTrue("interrupted in the last hold: the flag set", Thread.interrupted())
        assertEquals("interrupted in the last hold: as found", asFound, hold.state.toMap())

        val own = AssertionError("the test's own failure")
        val both = V07FakeDevice(null, interruptOn = "wm size reset", interruptTimes = 1)
        val bothThrown = run(both) { throw own }
        assertTrue("a failing test, interrupted in the clean-up: its own failure thrown: $bothThrown", bothThrown === own)
        assertTrue("a failing test, interrupted in the clean-up: the interruption added", own.suppressed.singleOrNull() is InterruptedException)
        assertTrue("a failing test, interrupted in the clean-up: the flag set", Thread.interrupted())
        assertEquals("a failing test, interrupted in the clean-up: as found", asFound, both.state.toMap())
    }

    /**
     * Runs [test] as JUnit runs a test: through ParentRunner.runLeaf, which
     * every test of every class goes through, under a JUnitCore of its own
     * (not reported to the instrumentation's listener), and returns JUnit's
     * result. Built from a runner with one child, not a class with @Test,
     * which the test runner would find and run on its own.
     */
    private fun junitRun(name: String, test: () -> Unit): org.junit.runner.Result {
        val description = Description.createTestDescription("V07CleanUpControl", name)
        val runner = object : ParentRunner<String>(Any::class.java) {
            override fun getChildren(): MutableList<String> = mutableListOf(name)
            override fun describeChild(child: String): Description = description
            override fun runChild(child: String, notifier: RunNotifier) =
                runLeaf(object : Statement() { override fun evaluate() = test() }, description, notifier)
        }
        return JUnitCore().run(Request.runner(runner))
    }

    /**
     * A test stopped by an assumption (as the shared TalkBack walk checks
     * TalkBack again inside [turnable], once the screen is set) whose
     * clean-up then fails or is interrupted, in the frame every turning test
     * runs in ([v07WithCleanup]) on made-up devices, with no device touched.
     * The clean-up's failure is thrown, the assumption added to it; an
     * interruption is thrown as one, the flag set; with a clean clean-up the
     * assumption itself is thrown. Then JUnit's own classification of each,
     * through [junitRun]: a failure, not a skip, where the clean-up failed
     * or was interrupted, and a skip where it was clean. Both kinds of
     * assumption are matched.
     */
    @Test
    fun anAssumptionWithAFailedCleanUpIsAFailure() {
        try {
            assumptionWithAFailedCleanUp()
        } finally {
            Thread.interrupted()  // this thread never left interrupted for the next test
        }
    }

    private fun assumptionWithAFailedCleanUp() {
        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val asFound = mapOf("accelerometer_rotation" to "1", "user_rotation" to "0")
        fun skip(): () -> Unit = { throw AssumptionViolatedException("injected: TalkBack is not enabled") }
        fun run(d: V07FakeDevice, body: () -> Unit): Throwable? =
            try {
                v07WithCleanup(d, found, body = body)
                null
            } catch (t: Throwable) {
                t
            }
        assertFalse("this thread not interrupted to begin with", Thread.interrupted())

        val failed = V07FakeDevice("wm size reset")
        val failedThrown = run(failed, skip())
        assertTrue(
            "a skip, the clean-up failed: the clean-up's failure thrown: $failedThrown",
            failedThrown is AssertionError && failedThrown.message!!.startsWith("the size put back"),
        )
        assertTrue("a skip, the clean-up failed: the assumption added", failedThrown!!.suppressed.any { v07IsAssumption(it) })
        assertEquals("a skip, the clean-up failed: the rotation settings still as found", asFound, failed.state.filterKeys { it in asFound })

        val interrupted = V07FakeDevice(null, interruptOn = "wm size reset", interruptTimes = 1)
        val interruptedThrown = run(interrupted, skip())
        assertTrue("a skip, the clean-up interrupted: the interruption thrown: $interruptedThrown", interruptedThrown is InterruptedException)
        assertTrue("a skip, the clean-up interrupted: the assumption added", interruptedThrown!!.suppressed.any { v07IsAssumption(it) })
        assertTrue("a skip, the clean-up interrupted: the flag set", Thread.interrupted())
        assertEquals("a skip, the clean-up interrupted: as found", asFound, interrupted.state.toMap())

        val clean = V07FakeDevice(null)
        val cleanThrown = run(clean, skip())
        assertTrue("a skip, the clean-up clean: the assumption itself: $cleanThrown", cleanThrown is AssumptionViolatedException)
        assertEquals("a skip, the clean-up clean: as found", asFound, clean.state.toMap())

        val internal = run(V07FakeDevice("wm size reset")) { throw JUnitAssumption("injected: the older assumption") }
        assertTrue("the older kind of assumption, the clean-up failed: the clean-up's failure thrown: $internal", internal is AssertionError)

        // JUnit's own classification.
        val failedRun = junitRun("assumption, clean-up failed") { v07WithCleanup(V07FakeDevice("wm size reset"), found, body = skip()) }
        assertEquals("JUnit, the clean-up failed: run", 1, failedRun.runCount)
        assertEquals("JUnit, the clean-up failed: a failure", 1, failedRun.failureCount)
        assertEquals("JUnit, the clean-up failed: not a skip", 0, failedRun.assumptionFailureCount)
        assertTrue("JUnit, the clean-up failed: the clean-up's failure", failedRun.failures.single().exception is AssertionError)

        val interruptedRun = junitRun("assumption, clean-up interrupted") {
            v07WithCleanup(V07FakeDevice(null, interruptOn = "wm size reset", interruptTimes = 1), found, body = skip())
        }
        Thread.interrupted()  // the interruption's flag, set as it was reported, cleared for what follows
        assertEquals("JUnit, the clean-up interrupted: a failure", 1, interruptedRun.failureCount)
        assertEquals("JUnit, the clean-up interrupted: not a skip", 0, interruptedRun.assumptionFailureCount)
        assertTrue("JUnit, the clean-up interrupted: the interruption", interruptedRun.failures.single().exception is InterruptedException)

        val cleanRun = junitRun("assumption, clean-up clean") { v07WithCleanup(V07FakeDevice(null), found, body = skip()) }
        assertEquals("JUnit, the clean-up clean: no failure", 0, cleanRun.failureCount)
        assertEquals("JUnit, the clean-up clean: a skip", 1, cleanRun.assumptionFailureCount)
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
                assertTrue("$failOn $how on ${physical["size"]}: the set-up fails", (v07Thrown { v07SetScreen(d) } != null))
            }
        }
        // A write that reports success and changes nothing: the screen is
        // left at the emulator's own size, and the set-up fails.
        val base = V07FakeDevice(null, start = asFound)
        val unchanged = object : V07Device by base {
            override fun shell(command: String) = if (command == "wm size $V07_SIZE") V07Run("", "", 0) else base.shell(command)
        }
        assertTrue("a size that did not take: the set-up fails", (v07Thrown { v07SetScreen(unchanged) } != null))

        fun ok(out: String) = V07Run(out, "", 0)
        assertEquals(V07_SIZE, v07Effective({ ok("Physical size: 320x640") }, "size"))
        assertEquals(V07_SIZE, v07Effective({ ok("Physical size: 1080x2424\nOverride size: 320x640") }, "size"))
        assertEquals("1080x2424", v07Effective({ ok("Physical size: 1080x2424") }, "size"))
        for (run in listOf(ok(""), ok("Override size: 320x640"), ok("Physical size:"), V07Run("Physical size: 320x640", "Error", 0), V07Run("Physical size: 320x640", "", 255))) {
            assertTrue("wm size with $run fails", (v07Thrown { v07Effective({ run }, "size") } != null))
        }
    }

    /**
     * The real shell ([v07Shell] on [V07RealTransport]) on this device keeps stdout, stderr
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
        val refused = v07Thrown { write("wm size abc") }
        Log.i(V07_TAG, "android refused write: ${refused?.message}")
        assertTrue("wm size abc fails v07Write: $refused", refused is AssertionError && refused.message!!.contains("bad size"))
        assertEquals("the size override as read before", size0, override("size"))
    }

    /**
     * The shell's transport ([v07Shell]) on made-up streams
     * ([V07FakeTransport]), with no device touched. A command that ends
     * gives its stdout, stderr and status, with every descriptor closed.
     * Then stdout that never ends, stderr that never ends, a read that
     * throws, and a write to stdin that throws: each fails, named, within
     * the deadline and the time the readers get once closed; every
     * descriptor is closed and no reader or writer is left running; the
     * shell is ended in each case; and a read or write that threw is kept
     * in the failure. Each of them on a command of the clean-up
     * ([v07PutBack]) is its step's failure, and every later restore still
     * runs, in order. A kill that fails is the command's failure too, the
     * shell named as not ended. A start of `sh` that does not return is
     * named, its thread among those still running; a later command on the
     * same transport fails at once with that cause and starts no other;
     * once the start returns, late, its descriptors are closed and the
     * transport works again. Last, [v07End] on its own: the processes
     * gone, a zombie, a process that had already exited, a kill that did
     * not end one, a find that fails, and a read after the kill that fails.
     */
    @Test
    fun theShellEndsWithinItsDeadlineWhateverItsStreamsDo() {
        fun shellThreads() = Thread.getAllStackTraces().keys.filter { it.isAlive && it.name.startsWith("v07-shell-") }.map { it.name }
        // A second: a command of the made-up device takes a few ms, but the emulator can pause for hundreds under load.
        val limit = 1_000L
        val bound = limit + V07_JOIN_MILLIS + 1_000

        val plain = V07FakeTransport(V07FakeDevice(null))
        assertEquals(V07Run("Physical size: 1080x2424\nOverride size: 320x640", "", 0), v07Shell(plain, "wm size", limit))
        assertTrue("a command that ends: every descriptor closed", plain.allClosed())
        assertEquals("a command that ends: no shell ended", emptyList<Int>(), plain.killed.toList())
        assertEquals("a command that ends: no reader left", emptyList<String>(), shellThreads())

        fun words(stall: V07Stall) = when (stall) {
            V07Stall.STDOUT_NEVER_ENDS, V07Stall.STDERR_NEVER_ENDS -> "timed out after $limit ms, the shell 4242 ended"
            V07Stall.READ_THROWS, V07Stall.WRITE_THROWS -> "failed, the shell 4242 ended"
        }
        for (stall in V07Stall.values()) {
            val t = V07FakeTransport(V07FakeDevice(null), stallOn = "wm size", stall = stall)
            val start = System.nanoTime()
            val thrown = v07Thrown { v07Shell(t, "wm size", limit) }
            val took = (System.nanoTime() - start) / 1_000_000
            assertTrue("$stall: fails, named: $thrown", thrown is AssertionError && thrown.message!!.startsWith("wm size: ${words(stall)}"))
            assertTrue("$stall: within $bound ms: $took", took < bound)
            assertTrue("$stall: every descriptor closed", t.allClosed())
            assertEquals("$stall: no reader or writer left", emptyList<String>(), shellThreads())
            assertEquals("$stall: the shell ended", listOf(4242), t.killed.toList())
            val kept = when (stall) {
                V07Stall.READ_THROWS -> "the read failed"
                V07Stall.WRITE_THROWS -> "the write failed"
                else -> null
            }
            if (kept != null) assertTrue("$stall: the problem kept", thrown!!.suppressed.any { it.message!!.contains(kept) })
        }

        val found = V07Found(size = null, density = null, auto = "1", user = "0")
        val restores = listOf(
            "home", "wm size reset", "wm density reset",
            "settings put system accelerometer_rotation 1", "settings put system user_rotation 0",
        )
        for (stall in V07Stall.values()) {
            for ((command, steps) in listOf(
                "wm size reset" to listOf("the size put back", "the size read back"),
                "settings put system accelerometer_rotation 1" to listOf("auto-rotate put back", "auto-rotate read back"),
            )) {
                val inner = V07FakeDevice(null)
                val t = V07FakeTransport(inner, stallOn = command, stall = stall)
                val start = System.nanoTime()
                // Holding a setting whose every put stalls puts it again, each taking a second: shorter hold times.
                val failures = v07PutBack(V07PipeDevice(inner, t, limit), found, V07HoldTimes(stableMillis = 500, boundMillis = 1_500))
                val took = (System.nanoTime() - start) / 1_000_000
                assertEquals("$command $stall: its step's failure, and its read back's: ${failures.map { it.message }}", steps, failures.map { it.message!!.substringBefore(":") })
                assertTrue("$command $stall: named: ${failures[0].message}", failures[0].message!!.contains("$command: ${words(stall)}"))
                assertEquals("$command $stall: every later restore still run, in order", restores - command, inner.calls.filter { it in restores })
                assertTrue("$command $stall: within $bound ms: $took", took < bound + 1_000)
                assertTrue("$command $stall: every descriptor closed", t.allClosed())
                assertEquals("$command $stall: no reader or writer left", emptyList<String>(), shellThreads())
                assertTrue("$command $stall: the shell ended: ${t.killed}", t.killed.isNotEmpty() && t.killed.all { it == 4242 })
            }
        }

        // A kill that fails.
        val killFails = V07FakeTransport(V07FakeDevice(null), stallOn = "wm size", stall = V07Stall.READ_THROWS, killFails = true)
        val notEnded = v07Thrown { v07Shell(killFails, "wm size", limit) }
        assertTrue("a failing kill: named: $notEnded", notEnded is AssertionError && notEnded.message!!.startsWith("wm size: failed, the shell 4242 NOT ended"))
        assertTrue("a failing kill: kept", notEnded!!.suppressed.any { it.message!!.contains("ending the shell 4242: still running") })
        assertEquals("a failing kill: no reader or writer left", emptyList<String>(), shellThreads())

        // A start of sh that does not return, and later does.
        val gate = CountDownLatch(1)
        val late = V07FakeTransport(V07FakeDevice(null), openGate = gate)
        val start = System.nanoTime()
        val blocked = v07Thrown { v07Shell(late, "wm size", limit) }
        assertTrue("a start that does not return: within $bound ms", (System.nanoTime() - start) / 1_000_000 < bound)
        assertTrue(
            "a start that does not return: named, its thread still running: $blocked",
            blocked is AssertionError && blocked.message!!.startsWith("wm size: timed out after $limit ms, starting sh has not returned") &&
                blocked.message!!.contains("still running after the close: [v07-shell-open]"),
        )
        val again = System.nanoTime()
        val refused = v07Thrown { v07Shell(late, "wm density", limit) }
        assertTrue("a later command: at once", (System.nanoTime() - again) / 1_000_000 < 100)
        assertTrue(
            "a later command: refused with the same cause: $refused",
            refused is AssertionError && refused.message!!.startsWith("wm density: not run: an earlier start of sh on this transport is still blocked"),
        )
        assertEquals("a later command: no other start", listOf("v07-shell-open"), shellThreads())
        gate.countDown()
        val until = System.nanoTime() + 2_000_000_000L
        while (shellThreads().isNotEmpty() && System.nanoTime() < until) Thread.sleep(20)
        assertEquals("the late start: its thread done", emptyList<String>(), shellThreads())
        assertEquals("the late start: one sh, its descriptors closed", 1, late.opened.size)
        assertTrue("the late start: its descriptors closed", late.allClosed())
        assertEquals("the transport works again", V07Run("Physical size: 1080x2424\nOverride size: 320x640", "", 0), v07Shell(late, "wm size", limit))

        // v07End on its own, on scripted replies.
        fun ok(out: String) = V07Run(out, "", 0)
        fun endWith(vararg replies: Pair<String, V07Run>) =
            v07Thrown { v07End({ c -> replies.first { c.startsWith(it.first) }.second }, 4242, pause = {}) }
        val tree = "v07tree" to ok("4242\n4250")
        val killed = "kill -9" to ok("")
        assertEquals("gone", null, endWith(tree, killed, "ps" to ok("PID STAT")))
        assertEquals("a zombie counts as gone", null, endWith(tree, killed, "ps" to ok("PID STAT\n4242 Z")))
        assertEquals("already exited", null, endWith(tree, "kill -9" to V07Run("", "kill: 4250: No such process", 1), "ps" to ok("PID STAT")))
        val stillThere = endWith(tree, "kill -9" to V07Run("", "kill: 4250: Operation not permitted", 1), "ps" to ok("PID STAT\n4250 S"))
        assertTrue(
            "a kill that did not end one: $stillThere",
            stillThere is AssertionError && stillThere.message!!.startsWith("still running after kill -9: [4250]") &&
                stillThere.message!!.contains("Operation not permitted"),
        )
        for ((what, find) in listOf(
            "a find that fails" to V07Run("", "pgrep: bad", 2),
            "a find without the pid" to ok("4250"),
            "a find that read nothing" to ok(""),
        )) {
            val thrown = endWith("v07tree" to find, killed, "ps" to ok("PID STAT"))
            assertTrue("$what: $thrown", thrown is AssertionError && thrown.message!!.startsWith("finding what 4242 started"))
        }
        val unread = endWith(tree, killed, "ps" to V07Run("", "ps: bad", 1))
        assertTrue("a read after the kill that fails: $unread", unread is AssertionError && unread.message!!.startsWith("reading [4242, 4250] after the kill"))
    }

    /**
     * Runs [block] on a caller thread of its own, interrupts that thread
     * after [afterMillis], and returns what [block] threw, whether the
     * caller's interrupt flag was set once it returned, and how long it
     * took.
     */
    private fun interruptedRun(afterMillis: Long, block: () -> Unit): Triple<Throwable?, Boolean, Long> {
        var thrown: Throwable? = null
        var flag = false
        var took = 0L
        val caller = Thread({
            val start = System.nanoTime()
            try {
                block()
            } catch (t: Throwable) {
                thrown = t
            }
            flag = Thread.currentThread().isInterrupted
            took = (System.nanoTime() - start) / 1_000_000
        }, "v07-caller")
        caller.start()
        Thread.sleep(afterMillis)
        caller.interrupt()
        caller.join(20_000)
        assertFalse("the caller ended", caller.isAlive)
        return Triple(thrown, flag, took)
    }

    /**
     * The one release of [v07Shell] on the exits the other controls do not
     * reach, on made-up streams ([V07FakeTransport]). The caller interrupted
     * while `sh` is starting: it gets an InterruptedException, its flag set
     * again; the start is named as not returned and registered, so the next
     * command fails at once; once it returns, its descriptors are closed.
     * The caller interrupted while the command runs: the descriptors are
     * closed, the shell ended, the threads waited for, then the interrupt.
     * The caller interrupted during the release itself (a read that ends
     * only some time after its descriptor is closed): the wait is kept up,
     * the shell ended, then the interrupt. The caller interrupted while the
     * shell is being ended: the kill is tried again and completes, then the
     * interrupt. A close that throws: the command fails, the close's failure
     * kept, and the shell is ended.
     */
    @Test
    fun theShellReleasesEverythingOnEveryExit() {
        fun shellThreads() = Thread.getAllStackTraces().keys.filter { it.isAlive && it.name.startsWith("v07-shell-") }.map { it.name }
        fun waitForNoShellThreads() {
            val until = System.nanoTime() + 3_000_000_000L
            while (shellThreads().isNotEmpty() && System.nanoTime() < until) Thread.sleep(20)
        }

        // Interrupted while sh is starting.
        val gate = CountDownLatch(1)
        val opening = V07FakeTransport(V07FakeDevice(null), openGate = gate)
        val (o, oFlag, oTook) = interruptedRun(100) { v07Shell(opening, "wm size", 5_000) }
        assertTrue("opening: an InterruptedException: $o", o is InterruptedException)
        assertTrue("opening: named: ${o?.message}", o!!.message!!.startsWith("wm size: interrupted, starting sh has not returned"))
        assertTrue("opening: the flag set again", oFlag)
        assertTrue("opening: at once: $oTook ms", oTook < 1_000)
        assertEquals("opening: no shell to end", emptyList<Int>(), opening.killed.toList())
        val refused = v07Thrown { v07Shell(opening, "wm density", 5_000) }
        assertTrue("opening: registered, the next command refused: $refused", refused?.message?.contains("not run: an earlier start of sh") == true)
        gate.countDown()
        waitForNoShellThreads()
        assertTrue("opening: the late descriptors closed", opening.allClosed())
        assertEquals("opening: the transport works again", V07Run("Physical size: 1080x2424\nOverride size: 320x640", "", 0), v07Shell(opening, "wm size", 1_000))

        // Interrupted while the command runs.
        val running = V07FakeTransport(V07FakeDevice(null), stallOn = "wm size", stall = V07Stall.STDOUT_NEVER_ENDS)
        val (r, rFlag, rTook) = interruptedRun(300) { v07Shell(running, "wm size", 10_000) }
        assertTrue("running: an InterruptedException: $r", r is InterruptedException)
        assertTrue("running: named: ${r?.message}", r!!.message!!.startsWith("wm size: interrupted, the shell 4242 ended"))
        assertTrue("running: the flag set again", rFlag)
        assertTrue("running: within the bound: $rTook ms", rTook < 300 + V07_JOIN_MILLIS + 1_000)
        assertEquals("running: the shell ended", listOf(4242), running.killed.toList())
        assertTrue("running: every descriptor closed", running.allClosed())
        assertEquals("running: no reader or writer left", emptyList<String>(), shellThreads())

        // Interrupted during the release: stderr's read ends 800 ms after its close.
        val releasing = V07FakeTransport(V07FakeDevice(null), stallOn = "wm size", stall = V07Stall.STDOUT_NEVER_ENDS, closeLagMillis = 800)
        val (l, lFlag, lTook) = interruptedRun(500) { v07Shell(releasing, "wm size", 200) }
        assertTrue("releasing: an InterruptedException: $l", l is InterruptedException)
        assertTrue("releasing: named: ${l?.message}", l!!.message!!.startsWith("wm size: interrupted, the shell 4242 ended"))
        assertTrue("releasing: the flag set again", lFlag)
        assertTrue("releasing: the wait kept up past the interrupt: $lTook ms", lTook >= 900)
        assertEquals("releasing: the shell ended", listOf(4242), releasing.killed.toList())
        assertTrue("releasing: every descriptor closed", releasing.allClosed())
        assertEquals("releasing: no reader or writer left", emptyList<String>(), shellThreads())

        // Interrupted while the shell is being ended: the read fails at once, and the kill takes 600 ms.
        val ending = V07FakeTransport(V07FakeDevice(null), stallOn = "wm size", stall = V07Stall.READ_THROWS, killMillis = 600)
        val (k, kFlag, kTook) = interruptedRun(300) { v07Shell(ending, "wm size", 5_000) }
        assertTrue("ending: an InterruptedException: $k", k is InterruptedException)
        assertTrue("ending: named: ${k?.message}", k!!.message!!.startsWith("wm size: interrupted, the shell 4242 ended"))
        assertTrue("ending: the interrupted try kept", (k.cause as AssertionError).suppressed.any { it.message!!.contains("ending the shell 4242: interrupted on try 1 of $V07_KILL_TRIES") })
        assertTrue("ending: the flag set again", kFlag)
        assertEquals("ending: the kill tried again", listOf(4242, 4242), ending.killed.toList())
        assertEquals("ending: the kill completed", listOf(4242), ending.ended.toList())
        assertTrue("ending: the second try waited for: $kTook ms", kTook >= 800)
        assertTrue("ending: every descriptor closed", ending.allClosed())
        assertEquals("ending: no reader or writer left", emptyList<String>(), shellThreads())

        // A close that throws.
        val closing = V07FakeTransport(V07FakeDevice(null), closeThrows = true)
        val c = v07Thrown { v07Shell(closing, "wm size", 1_000) }
        assertTrue("a close that throws: named: $c", c is AssertionError && c.message!!.startsWith("wm size: failed, the shell 4242 ended"))
        assertTrue("a close that throws: kept", c!!.suppressed.any { it.message!!.contains("the close failed") })
        assertEquals("a close that throws: the shell ended", listOf(4242), closing.killed.toList())
        assertEquals("a close that throws: no reader or writer left", emptyList<String>(), shellThreads())
        assertFalse("this thread not interrupted", Thread.currentThread().isInterrupted)
    }

    /**
     * The real shell on this device, its caller interrupted while `sleep 41`
     * runs: an InterruptedException, the caller's flag set again, no reader
     * or writer left, and the shell and its `sleep` gone. Nothing on the
     * device is changed.
     */
    @Test
    fun theRealShellEndsAnInterruptedCommand() {
        val (thrown, flag, took) = interruptedRun(1_000) { v07Shell(transport, "sleep 41", 10_000) }
        Log.i(V07_TAG, "android interrupted command: ${thrown?.message} (took $took ms, flag $flag)")
        assertTrue("an InterruptedException: $thrown", thrown is InterruptedException)
        assertTrue("the flag set again", flag)
        assertTrue("within the bound: $took ms", took < 1_000 + V07_JOIN_MILLIS + V07_KILL_MILLIS + 1_000)
        assertEquals("no reader or writer left", emptyList<String>(), Thread.getAllStackTraces().keys.filter { it.isAlive && it.name.startsWith("v07-shell-") }.map { it.name })
        val pid = Regex("the shell (\\d+) ended").find(thrown!!.message!!)?.groupValues?.get(1)
        assertTrue("the shell's pid read and the shell ended: ${thrown.message}", pid != null)
        val sh = shell("kill -0 $pid")
        val sleep = shell("pgrep -f \"sleep 41\"")
        Log.i(V07_TAG, "android after the interrupt: ${sh.said("kill -0 $pid")}; ${sleep.said("pgrep -f sleep 41")}")
        assertTrue("the shell gone: $sh", sh.status != 0)
        assertTrue("its sleep gone: $sleep", sleep.status == 1 && sleep.out.isBlank())
    }

    /**
     * The generated tree function ([v07TreeScript]) itself, run in the real
     * shell on this device, over that shell and a `sleep 43` it starts (and
     * ends again in the same command). With the real `pgrep` it lists both
     * and succeeds. With a stand-in `pgrep`, a shell function that returns
     * 2 and prints nothing, for the root, and then for the `sleep`, the
     * function fails, status 1, and says on stderr which find failed with
     * what status: the failure is passed up, not a short list.
     */
    @Test
    fun theTreeFindPassesUpEveryPgrepFailure() {
        fun tree(standIn: String): Pair<V07Run, Map<String, String>> {
            val command = "$standIn sleep 43 >/dev/null 2>&1 & v07c=\$!; echo \"v07-child \$v07c\"; echo \"v07-root \$\$\"; " +
                "${v07TreeScript("\$\$")}; v07s=\$?; kill -9 \$v07c; echo \"v07-tree-status \$v07s\""
            val run = shell(command)
            val marks = run.out.lines().map { it.trim() }.filter { it.startsWith("v07-") }
                .associate { it.substringBefore(" ") to it.substringAfter(" ") }
            Log.i(V07_TAG, "android tree find ${standIn.take(40)}: ${run.said("v07tree")}")
            return run to marks
        }
        val (whole, w) = tree("")
        assertEquals("the real pgrep: status 0", "0", w["v07-tree-status"])
        assertTrue("the real pgrep: nothing on stderr: $whole", whole.err.isBlank())
        val listed = whole.out.lines().map { it.trim() }
        assertTrue("the real pgrep: the root and its sleep listed: $whole", w["v07-root"] in listed && w["v07-child"] in listed)

        val (atRoot, r) = tree("pgrep() { if [ \"\$2\" = \"\$\$\" ]; then return 2; fi; command pgrep \"\$@\"; };")
        assertEquals("failing at the root: status 1", "1", r["v07-tree-status"])
        assertTrue("failing at the root: said: $atRoot", atRoot.err.contains("v07-find-failed ${r["v07-root"]} status 2"))

        val (below, b) = tree("pgrep() { if [ \"\$2\" = \"\$v07c\" ]; then return 2; fi; command pgrep \"\$@\"; };")
        assertEquals("failing below the root: status 1", "1", b["v07-tree-status"])
        assertTrue("failing below the root: said: $below", below.err.contains("v07-find-failed ${b["v07-child"]} status 2"))

        assertEquals("no sleep 43 left", 1, shell("pgrep -f \"sleep 43\"").status)
    }

    /**
     * The real shell on this device ends a command that stalls: `sleep 37`
     * with a deadline of 2 seconds fails, named, within the deadline, the
     * time the readers get once closed, and the time ending the shell may
     * take; no reader or writer is left running; and the shell and its
     * `sleep` are gone. Nothing on the device is changed.
     */
    @Test
    fun theRealShellEndsACommandThatStalls() {
        val start = System.nanoTime()
        val thrown = v07Thrown { v07Shell(transport, "sleep 37", 2_000) }
        val took = (System.nanoTime() - start) / 1_000_000
        Log.i(V07_TAG, "android stalled command: ${thrown?.message} (took $took ms)")
        assertTrue("sleep 37 times out: $thrown", thrown is AssertionError && thrown.message!!.startsWith("sleep 37: timed out after 2000 ms, the shell "))
        assertTrue("within the bound: $took ms", took < 2_000 + V07_JOIN_MILLIS + V07_KILL_MILLIS + 1_000)
        assertEquals("no reader or writer left", emptyList<String>(), Thread.getAllStackTraces().keys.filter { it.isAlive && it.name.startsWith("v07-shell-") }.map { it.name })
        val pid = Regex("the shell (\\d+) ended").find(thrown!!.message!!)?.groupValues?.get(1)
        assertTrue("the shell's pid read and the shell ended: ${thrown.message}", pid != null)
        waitFor("the shell $pid and its sleep gone") {
            val sh = shell("kill -0 $pid")
            val sleep = shell("pgrep -f \"sleep 37\"")
            Log.i(V07_TAG, "android after the stall: ${sh.said("kill -0 $pid")}; ${sleep.said("pgrep -f sleep 37")}")
            sh.status != 0 && sleep.status == 1 && sleep.out.isBlank()
        }
    }

    /**
     * The real shell on this device ends a command whose read fails while
     * it is still running: stdout gives sh's pid and then, a second later,
     * fails ([V07ReadFailsLater]), with `sleep 39` running. The command
     * fails, named, the read's failure kept; no reader or writer is left
     * running; and the shell and its `sleep` are gone. Nothing on the
     * device is changed.
     */
    @Test
    fun theRealShellEndsACommandWhoseReadFails() {
        val thrown = v07Thrown { v07Shell(V07ReadFailsLater(transport), "sleep 39", 10_000) }
        Log.i(V07_TAG, "android read failed: ${thrown?.message}")
        assertTrue("sleep 39 fails: $thrown", thrown is AssertionError && thrown.message!!.startsWith("sleep 39: failed, the shell "))
        assertTrue("the read's failure kept", thrown!!.suppressed.any { it.message!!.contains("the read failed (made to)") })
        assertEquals("no reader or writer left", emptyList<String>(), Thread.getAllStackTraces().keys.filter { it.isAlive && it.name.startsWith("v07-shell-") }.map { it.name })
        val pid = Regex("the shell (\\d+) ended").find(thrown.message!!)?.groupValues?.get(1)
        assertTrue("the shell's pid read and the shell ended: ${thrown.message}", pid != null)
        val sh = shell("kill -0 $pid")
        val sleep = shell("pgrep -f \"sleep 39\"")
        Log.i(V07_TAG, "android after the failed read: ${sh.said("kill -0 $pid")}; ${sleep.said("pgrep -f sleep 39")}")
        assertTrue("the shell gone: $sh", sh.status != 0)
        assertTrue("its sleep gone: $sleep", sleep.status == 1 && sleep.out.isBlank())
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
