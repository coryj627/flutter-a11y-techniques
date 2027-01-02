// L3 (tree, keyboard) and L4 (TalkBack) for S07 Landmarks and regions on
// Android. Spec: docs/specs/S07-landmarks-regions.md.
//
// Each example is a button that opens a page. Android has no landmarks
// (FL-019): a landmark's role is nowhere in the tree, and its name is a node
// of its own (FL-320). The banner, a container with the header flag round the
// app bar, is a node with no name (FL-900). So good-page and
// bad-no-landmarks are the same here, and bad-main-round-all differs from them
// only by what its page leaves out.
// Those defects can be seen on the web alone, and the tests are written to
// fail when Android is given a landmark. The pages fit on CI's 320 by 640
// screen: a node out of view is not in the tree.
package dev.fluttera11y.flutter_a11y_techniques

import android.os.Build
import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val s07Titles = linkedMapOf(
    "good-page" to "Page in five landmarks",
    "good-named-regions" to "Regions named by their headings",
    "good-form" to "Form with a name",
    "bad-no-landmarks" to "Page with no landmarks",
    "bad-main-round-all" to "Main landmark round the whole screen",
    "bad-same-name" to "Two regions with one name",
    "bad-form-no-name" to "Form with no name",
)

private val NAVIGATION = listOf("Button | Events | clickable", "Button | Contact | clickable")
private val BOOKS = listOf(
    "View | New books | heading", "View | Three new books came in this week.",
    "Button | Reserve a book | clickable", "View | Reserved: 0",
)
private val HOURS = listOf("View | Opening hours | heading", "View | Monday to Friday, 9 to 5.")
private val WAY = listOf("View | Getting here | heading", "View | Bus 12 stops at the door.")
private val FORM = listOf(
    "View | Suggest a book | heading", "EditText | Title | clickable", "EditText | Author | clickable",
    "Button | Send | clickable", "View | Sent: 0",
)
private const val FOOTER = "View | Fern Library, founded in 1921."

@RunWith(AndroidJUnit4::class)
class S07LandmarksRegionsTest : TechniqueTest("S07") {
    private fun openId(slug: String) = "s07-$slug-open"

    /** Every node of the app's windows, depth first; the status bar's are left out. */
    private fun everywhere(): List<AccessibilityNodeInfo> {
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun collect(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) collect(n.getChild(i))
        }
        for (w in automation.windows) if (w.type == AccessibilityWindowInfo.TYPE_APPLICATION) collect(w.root)
        return out
    }

    /** What names a node: its description, or for a field its hint, which is where Flutter puts a label. */
    private fun label(n: AccessibilityNodeInfo) = n.name()
        .ifEmpty { n.hintText?.toString().orEmpty() }.ifEmpty { n.text?.toString().orEmpty() }.replace("\n", " ")

    /** The nodes with a name in the tree's order: class, name, and whether it is a heading or clickable. */
    private fun screen(): List<String> = everywhere().filter { label(it).isNotEmpty() }.map {
        listOfNotNull(
            it.type().substringAfterLast('.'), label(it),
            "heading".takeIf { _ -> it.isHeading }, "clickable".takeIf { _ -> it.isClickable },
        ).joinToString(" | ")
    }

    private fun titleOf(slug: String) = when (slug) {
        "good-page", "bad-no-landmarks", "bad-main-round-all" -> "Fern Library"
        "good-named-regions", "bad-same-name" -> "Visit us"
        else -> "Suggestions"
    }

    private fun expected(slug: String): List<String> =
        listOf("Button | Back | clickable", "View | ${titleOf(slug)} | heading") + when (slug) {
            // The defect of bad-no-landmarks is not in this tree: Android has no landmarks.
            "good-page", "bad-no-landmarks" -> NAVIGATION + BOOKS + HOURS + FOOTER
            // Nor is that of bad-main-round-all.
            "bad-main-round-all" -> NAVIGATION + BOOKS
            "good-named-regions" -> listOf("View | Opening hours") + HOURS + "View | Getting here" + WAY
            // The defect: one name for both.
            "bad-same-name" -> listOf("View | Details") + HOURS + "View | Details" + WAY
            "good-form" -> listOf("View | Suggest a book") + FORM
            // The defect: the form's name is nowhere.
            else -> FORM
        }

    /** Waits up to [ms] for [check] to be true, reading every 100 ms; a miss is caught, not thrown. */
    private fun waitFor(ms: Long, check: () -> Boolean): Boolean {
        val end = System.currentTimeMillis() + ms
        while (System.currentTimeMillis() < end) {
            try {
                if (check()) return true
            } catch (e: Throwable) {
                // A node can go away while it is read.
            }
            Thread.sleep(100)
        }
        return try { check() } catch (e: Throwable) { false }
    }

    private fun waitForTitle(title: String) {
        assertTrue("$title is shown", waitFor(5_000) { everywhere().any { it.isHeading && label(it) == title } })
        // The page's own animation.
        Thread.sleep(500)
    }

    private fun click(what: String, n: AccessibilityNodeInfo) =
        assertTrue("click on $what", n.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    private fun openPage(slug: String) {
        openExample(slug, By.desc(s07Titles.getValue(slug)), settleMillis = 500)
        click(openId(slug), node(openId(slug)))
        waitForTitle(titleOf(slug))
    }

    @Test
    fun eachPageInTheTreesOrder() {
        for (slug in s07Titles.keys) {
            openPage(slug)
            waitFor(3_000) { screen() == expected(slug) }
            assertEquals(slug, expected(slug), screen())
        }
    }

    /** What could say that a node is a landmark, or name the group it is: a role, a pane or a container title. */
    private fun saysWhatItIs(n: AccessibilityNodeInfo): String? = listOfNotNull(
        n.extras?.getCharSequence("AccessibilityNodeInfo.roleDescription")?.let { "role $it" },
        n.containerTitleOrNull()?.let { "container $it" },
    ).joinToString().ifEmpty { null }

    private fun AccessibilityNodeInfo.containerTitleOrNull(): CharSequence? =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) containerTitle else null

    /** FL-019 and FL-320: written to fail when Flutter gives a landmark a role or a group its name. */
    @Test
    fun nothingSaysThatASectionIsALandmark() {
        for (slug in s07Titles.keys) {
            openPage(slug)
            waitFor(3_000) { screen() == expected(slug) }
            val nodes = everywhere()
            assertEquals("$slug: a role or a container title", emptyList<String>(), nodes.mapNotNull { saysWhatItIs(it) })
            // The only pane is the route's: no section is one.
            val panes = nodes.mapNotNull { it.paneTitle?.toString()?.trim() }.filter { it.isNotEmpty() }
            Log.i("S07", "$slug panes: $panes")
            assertTrue("$slug: panes $panes", panes.size <= 1)
            // A landmark's name is on a plain View that cannot be pressed.
            for (name in listOf("Opening hours", "Getting here", "Details", "Suggest a book")) {
                for (n in nodes.filter { label(it) == name && !it.isHeading }) {
                    assertEquals("$slug $name", "android.view.View", n.type())
                    assertTrue("$slug $name is no control", !n.isClickable)
                }
            }
        }
    }

    @Test
    fun theNavigationOpensAPageAndBackReturns() {
        for (slug in listOf("good-page", "bad-no-landmarks", "bad-main-round-all")) {
            openPage(slug)
            for (name in listOf("Events", "Contact")) {
                click("$slug $name", everywhere().first { it.isClickable && label(it) == name })
                waitForTitle(name)
                val page = listOf("Button | Back | clickable", "View | $name | heading", "View | The page $name.")
                waitFor(3_000) { screen() == page }
                assertEquals("$slug $name", page, screen())
                click("$slug Back", everywhere().first { it.isClickable && label(it) == "Back" })
                waitForTitle("Fern Library")
            }
        }
    }

    private fun key(name: String) = device.executeShellCommand("input keyevent KEYCODE_$name")

    /** The names of everything that has keyboard focus. A read during a move can find two, or none. */
    private fun focus(): List<String> = everywhere().filter { it.isFocused && label(it).isNotEmpty() }.map { label(it) }

    /**
     * What has keyboard focus once it has left [from] and two reads in a row,
     * 100 ms apart, agree on one control; after 3 seconds, what the last read
     * found. So no single read decides, and the next key is not sent
     * before this one's move was seen.
     */
    private fun focusAfter(from: List<String>): List<String> {
        var last: List<String>? = null
        waitFor(3_000) {
            val now = focus()
            val settled = now.size == 1 && now != from && now == last
            last = now
            settled
        }
        return last.orEmpty()
    }

    private fun keyboardUp(): Boolean =
        automation.windows.any { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD }

    private fun press(name: String): List<String> {
        val from = focus()
        key(name)
        return focusAfter(from)
    }

    @Test
    fun tabStopsOnEachControlAndOnNoLandmark() {
        for (slug in s07Titles.keys.filter { titleOf(it) != "Visit us" }) {
            openPage(slug)
            val form = titleOf(slug) == "Suggestions"
            val stops = if (form) listOf("Title", "Author", "Send") else listOf("Events", "Contact", "Reserve a book")
            // The window can take the first Tab (I15's probe). Once round at most.
            var at = emptyList<String>()
            for (i in 0..stops.size + 1) {
                if (at == listOf("Back")) break
                at = press("TAB")
            }
            assertEquals("$slug: Tab to Back", listOf("Back"), at)
            for (stop in stops) assertEquals("$slug: Tab", listOf(stop), press("TAB"))
            // Tab out of a text field: for some 300 ms the input method still has
            // the field, and a Space sent then is its own and not the button's
            // (six failed runs of six, seen in the log). Its window goes with it.
            assertTrue("$slug: the keyboard goes away", waitFor(5_000) { !keyboardUp() })
            val count = if (form) "Sent" else "Reserved"
            for ((i, name) in listOf("ENTER", "SPACE").withIndex()) {
                key(name)
                val shown = waitFor(3_000) { everywhere().any { label(it) == "$count: ${i + 1}" } }
                assertTrue("$slug: $name; focus ${focus()}, page ${screen()}", shown)
            }
        }
    }

    /**
     * L4. On each example's page: TalkBack focus on every node with a name
     * but Back, the page's text and count left out, in the order of the tree.
     * tool/talkback.py judges the speech between the markers.
     */
    @Test
    fun talkBackWalk() {
        fun stop(slug: String, part: String, name: String, which: Int = 0, heading: Boolean? = null) =
            Stop("s07-$slug-$part") {
                everywhere().filter { label(it) == name && (heading == null || it.isHeading == heading) }[which]
            }
        val walk = s07Titles.keys.map { slug ->
            slug to listOf(stop(slug, "title", titleOf(slug))) + when (titleOf(slug)) {
                "Fern Library" -> listOfNotNull(
                    stop(slug, "events", "Events"),
                    stop(slug, "contact", "Contact"),
                    stop(slug, "books", "New books"),
                    stop(slug, "reserve", "Reserve a book"),
                    stop(slug, "hours", "Opening hours").takeIf { slug != "bad-main-round-all" },
                    stop(slug, "footer", FOOTER.substringAfter("| ")).takeIf { slug != "bad-main-round-all" },
                )
                "Visit us" -> {
                    val same = slug == "bad-same-name"
                    listOf(
                        stop(slug, "hours-name", if (same) "Details" else "Opening hours", heading = false),
                        stop(slug, "hours", "Opening hours", heading = true),
                        stop(slug, "hours-text", "Monday to Friday, 9 to 5."),
                        stop(slug, "way-name", if (same) "Details" else "Getting here", if (same) 1 else 0, heading = false),
                        stop(slug, "way", "Getting here", heading = true),
                        stop(slug, "way-text", "Bus 12 stops at the door."),
                    )
                }
                else -> listOfNotNull(
                    // No node has the name in bad-form-no-name (eachPageInTheTreesOrder).
                    stop(slug, "form-name", "Suggest a book", heading = false).takeIf { slug == "good-form" },
                    stop(slug, "form", "Suggest a book", heading = true),
                    stop(slug, "field", "Title"),
                    stop(slug, "send", "Send"),
                )
            }
        }
        talkBackWalk(
            walk,
            open = { slug ->
                openExampleInAnyWindow(slug) { it.name() == s07Titles.getValue(slug) }
                Thread.sleep(5_000)
                click(openId(slug), nodeInAnyWindow(openId(slug)))
                waitForTitle(titleOf(slug))
            },
            dwellMillis = { 5_000 },
        )
    }
}
