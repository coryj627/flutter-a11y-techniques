// L3 (tree, keyboard) and L4 (TalkBack) for I16 Breadcrumb on Android.
// Spec: docs/specs/I16-breadcrumb.md.
//
// Each example is a button that opens a shop of three pages at the deepest
// one, Watering cans, with Garden and Home under it. The tests open it, go up
// by the crumbs, and read the nodes in the order of the tree. Every reading
// after an action waits in a bounded loop for the state it expects.
package dev.fluttera11y.flutter_a11y_techniques

import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private val PAGES = listOf("Home", "Garden", "Watering cans")
private val PAGE_TEXTS = listOf("Everything for a small garden.", "Tools, pots and seeds.", "Three cans are in stock.")

private const val LIST = "android.widget.ListView"

private val i16Titles = linkedMapOf(
    "good-material" to "Trail of text buttons",
    "good-cupertino" to "Trail of Cupertino buttons",
    "bad-current-looks-only" to "Current page as one more crumb",
    "bad-no-landmark" to "Crumbs with no landmark or name",
)

@RunWith(AndroidJUnit4::class)
class I16BreadcrumbTest : TechniqueTest("I16") {
    private fun openId(slug: String) = "i16-$slug-open"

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

    private fun label(n: AccessibilityNodeInfo) =
        n.name().ifEmpty { n.text?.toString().orEmpty() }.replace("\n", " ")

    /**
     * The nodes with a name, and each list, which has none, in the tree's
     * order: class, name if any, and whether it is selected, a heading or
     * clickable.
     */
    private fun screen(): List<String> = everywhere().filter { label(it).isNotEmpty() || it.type() == LIST }.map {
        listOfNotNull(
            it.type().substringAfterLast('.'), label(it).ifEmpty { null },
            "selected".takeIf { _ -> it.isSelected }, "heading".takeIf { _ -> it.isHeading },
            "clickable".takeIf { _ -> it.isClickable },
        ).joinToString(" | ")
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

    /** Whether the page [i] of the shop is shown, and no other. */
    private fun shows(i: Int): Boolean {
        val names = everywhere().map { label(it) }
        return PAGE_TEXTS.indices.all { (PAGE_TEXTS[it] in names) == (it == i) }
    }

    private fun waitForPage(what: String, i: Int) {
        assertTrue("$what: ${PAGES[i]} is shown", waitFor(5_000) { shows(i) })
        // The page's own animation.
        Thread.sleep(500)
    }

    private fun click(what: String, n: AccessibilityNodeInfo) =
        assertTrue("click on $what", n.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** Opens the example and its shop, at the deepest page. */
    private fun openShop(slug: String) {
        openExample(slug, By.desc(i16Titles.getValue(slug)), settleMillis = 500)
        click(openId(slug), node(openId(slug)))
        waitForPage(slug, 2)
    }

    /** The crumb with the name of the page [i]: the title of a page is not clickable. */
    private fun crumb(i: Int) = everywhere().first { it.isClickable && label(it) == PAGES[i] }

    private fun expected(slug: String, i: Int): List<String> {
        val current = if (slug == "bad-current-looks-only") "Button | ${PAGES[i]} | clickable" else "View | ${PAGES[i]}"
        // Separators are not in the tree. The top page has no trail.
        val trail = if (i == 0) emptyList() else
            // The defect of bad-no-landmark: the name is nowhere.
            (if (slug == "bad-no-landmark") emptyList() else listOf("View | Breadcrumb")) + "ListView" +
                PAGES.take(i).map { "Button | $it | clickable" } + current
        return listOf("Button | Back | clickable", "View | ${PAGES[i]} | heading") + trail + "View | ${PAGE_TEXTS[i]}"
    }

    @Test
    fun eachPageInTheTreesOrder() {
        for (slug in i16Titles.keys) {
            openShop(slug)
            for (i in 2 downTo 0) {
                if (i < 2) {
                    click("$slug, ${PAGES[i]}", crumb(i))
                    waitForPage(slug, i)
                }
                waitFor(3_000) { screen() == expected(slug, i) }
                assertEquals("$slug, ${PAGES[i]}", expected(slug, i), screen())
            }
        }
    }

    private fun back(what: String) = click("$what: Back", everywhere().first { it.isClickable && label(it) == "Back" })

    /** Whether the example's own screen, with its button, is shown again. */
    private fun exampleIsBack(slug: String) =
        waitFor(5_000) { everywhere().any { it.viewIdResourceName == openId(slug) } }

    /** Opens the shop again from the example's own screen. */
    private fun reopenShop(slug: String) {
        // The screen's own animation.
        Thread.sleep(500)
        click(openId(slug), node(openId(slug)))
        waitForPage(slug, 2)
    }

    /** A crumb opens a page once: Back then goes to the one above it, not to a second copy. */
    @Test
    fun backAfterACrumbGoesUpTheTrail() {
        for (slug in i16Titles.keys) {
            openShop(slug)
            click("$slug, Garden", crumb(1))
            waitForPage("$slug, Garden", 1)
            back(slug)
            waitForPage("$slug, Back from Garden", 0)
            back(slug)
            assertTrue("$slug: Back leaves the shop", exampleIsBack(slug))
            // From the deepest page straight to the top.
            reopenShop(slug)
            click("$slug, Home", crumb(0))
            waitForPage("$slug, Home", 0)
            back(slug)
            assertTrue("$slug: Back from Home leaves the shop", exampleIsBack(slug))
        }
    }

    @Test
    fun theCurrentPagesCrumbOpensNothing() {
        val slug = "bad-current-looks-only"
        openShop(slug)
        click("Watering cans", crumb(2))
        Thread.sleep(1_500)
        assertTrue("still on Watering cans", shows(2))
        // Back at once: a second copy of the page would look the same, and
        // any other crumb would close it unseen.
        back(slug)
        waitForPage("Back", 1)
        back(slug)
        waitForPage("Back from Garden", 0)
        back(slug)
        assertTrue("Back leaves the shop", exampleIsBack(slug))
        // The control, in a fresh shop: the same action on another crumb
        // does open its page.
        reopenShop(slug)
        click("Garden", crumb(1))
        waitForPage("Garden", 1)
    }

    private fun key(name: String) = device.executeShellCommand("input keyevent KEYCODE_$name")

    /** The name of what has keyboard focus, or "(none)". */
    private fun focus(): String =
        everywhere().firstOrNull { it.isFocused && label(it).isNotEmpty() }?.let { label(it) } ?: "(none)"

    /** Presses [name] and waits up to 3 seconds for focus on [expected]. */
    private fun press(what: String, name: String, expected: String) {
        key(name)
        waitFor(3_000) { focus() == expected }
        assertEquals("$what: $name", expected, focus())
    }

    /** Presses Tab until Back has focus: the window can take the first one (I15's probe). Three at most. */
    private fun tabToBack(slug: String) {
        var pressed = 0
        while (focus() != "Back" && pressed < 3) {
            key("TAB")
            pressed++
            waitFor(1_500) { focus() == "Back" }
        }
        Log.i("I16", "$slug: Back had focus after $pressed Tab")
        assertEquals("$slug: Tab", "Back", focus())
    }

    @Test
    fun tabStopsOnEachCrumbAndEnterAndSpaceOpenIt() {
        for (slug in i16Titles.keys) {
            openShop(slug)
            tabToBack(slug)
            // The whole round: nothing else on the page is a stop, the
            // landmark, its name and the current page as text included.
            val stops = if (slug == "bad-current-looks-only") PAGES else PAGES.take(2)
            for (stop in stops + "Back") press(slug, "TAB", stop)
            for (stop in stops.take(2)) press(slug, "TAB", stop)
            key("ENTER")
            waitForPage("$slug, Enter on Garden", 1)
            tabToBack("$slug, Garden")
            press("$slug, Garden", "TAB", "Home")
            key("SPACE")
            waitForPage("$slug, Space on Home", 0)
        }
    }

    /**
     * L4. On the deepest page of each example's shop: TalkBack focus on the
     * page's title, the node with the landmark's name, each crumb, the
     * current page at the end of the trail, and the page's text.
     * tool/talkback.py judges the speech between the markers, the whole walk
     * at once.
     */
    @Test
    fun talkBackWalk() {
        val walk = i16Titles.keys.map { slug ->
            fun stop(part: String, find: () -> AccessibilityNodeInfo) = Stop("i16-$slug-$part", find = find)
            fun named(name: String) = everywhere().filter { label(it) == name }
            val landmark = slug != "bad-no-landmark"
            slug to listOfNotNull(
                stop("title") { named(PAGES[2]).first() },
                stop("landmark") { named("Breadcrumb").single() }.takeIf { landmark },
                stop("home") { crumb(0) },
                stop("garden") { crumb(1) },
                // After the title, the only other node with the name.
                stop("current") { named(PAGES[2]).also { assertEquals("$slug: title and crumb", 2, it.size) }.last() },
                stop("text") {
                    assertEquals("$slug: nodes named Breadcrumb", if (landmark) 1 else 0, named("Breadcrumb").size)
                    named(PAGE_TEXTS[2]).single()
                },
            )
        }
        talkBackWalk(
            walk,
            open = { slug ->
                openExampleInAnyWindow(slug) { it.name() == i16Titles.getValue(slug) }
                Thread.sleep(5_000)
                click(openId(slug), nodeInAnyWindow(openId(slug)))
                waitForPage(slug, 2)
            },
            dwellMillis = { 5_000 },
        )
    }
}
