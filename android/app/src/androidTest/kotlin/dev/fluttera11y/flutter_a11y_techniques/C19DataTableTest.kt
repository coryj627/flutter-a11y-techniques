// L3 (tree, keyboard) and L4 (TalkBack) for C19 Data table on Android.
// Spec: docs/specs/C19-data-table.md.
//
// A table and its name are one node with everything else of the table under
// it. The tests read that node's subtree, in the order of the tree, and every
// reading after an action waits in a bounded loop for what it expects.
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

private val c19Titles = linkedMapOf(
    "good-data-table" to "DataTable with headings in words",
    "good-table" to "Plain Table with marked headings",
    "good-sort-buttons" to "Headings with sort buttons",
    "good-checkboxes" to "Checkboxes named by their row",
    "bad-values-alone" to "Values without their headings",
    "bad-no-headings" to "Headings that are only bold",
    "bad-sort-arrow-only" to "Sort shown by an arrow alone",
    "bad-sort-not-a-button" to "Sort heading that is not a button",
    "bad-checkboxes-no-name" to "Checkboxes with no name",
)

private val PRICE = mapOf("Apples" to "$2.00", "Plums" to "$10.00", "Pears" to "$0.75")
private val LEFT = mapOf("Apples" to "12", "Plums" to "40", "Pears" to "3")
private val BY_NAME = listOf("Apples", "Pears", "Plums")

// By the number: as text, $10.00 would come before $2.00.
private val BY_PRICE = listOf("Pears", "Apples", "Plums")

@RunWith(AndroidJUnit4::class)
class C19DataTableTest : TechniqueTest("C19") {
    private fun isSort(slug: String) = "sort" in slug
    private fun isCheckboxes(slug: String) = "checkboxes" in slug

    private fun tableTitle(slug: String) = when {
        isSort(slug) -> "Fruit prices"
        isCheckboxes(slug) -> "Fruit to buy"
        else -> "Fruit in stock"
    }

    private fun label(n: AccessibilityNodeInfo) =
        n.name().ifEmpty { n.text?.toString().orEmpty() }.replace("\n", " ")

    private fun under(n: AccessibilityNodeInfo?, out: MutableList<AccessibilityNodeInfo>) {
        if (n == null) return
        out.add(n)
        for (i in 0 until n.childCount) under(n.getChild(i), out)
    }

    /** Every node of the app's windows, depth first; the status bar's are left out. */
    private fun everywhere(): List<AccessibilityNodeInfo> = mutableListOf<AccessibilityNodeInfo>().also { out ->
        for (w in automation.windows) if (w.type == AccessibilityWindowInfo.TYPE_APPLICATION) under(w.root, out)
    }

    /** The node with the table's name, and all that is under it. */
    private fun table(slug: String): List<AccessibilityNodeInfo> = mutableListOf<AccessibilityNodeInfo>().also { out ->
        under(everywhere().first { label(it) == tableTitle(slug) && it.childCount > 0 }, out)
    }

    /**
     * What the nodes under the table's name say: class, name, and whether it
     * can be checked or clicked. Left out: a plain view that says nothing,
     * which is what the table, its rows and its empty cells are. A node that
     * said it is a collection, an item of one or a heading would be a line.
     */
    private fun lines(slug: String): List<String> = table(slug).mapNotNull {
        val says = listOfNotNull(
            label(it).ifEmpty { null },
            it.collectionInfo?.let { c -> "collection ${c.rowCount} by ${c.columnCount}" },
            it.collectionItemInfo?.let { c -> "item ${c.rowIndex}, ${c.columnIndex}" },
            "heading".takeIf { _ -> it.isHeading },
            "checkable".takeIf { _ -> it.isCheckable },
            "clickable".takeIf { _ -> it.isClickable },
        )
        val type = it.type().substringAfterLast('.')
        if (type == "View" && says.isEmpty()) null else (listOf(type) + says).joinToString(" | ")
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

    private fun open(slug: String) {
        openExample(slug, By.desc(c19Titles.getValue(slug)), settleMillis = 500)
        // On CI's small screen the last rows can be below the view, and so in
        // no tree.
        scrollToEnd()
    }

    private fun click(what: String, n: AccessibilityNodeInfo) =
        assertTrue("click on $what", n.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    /** The lines of [slug] sorted by [column] in the [order] given: the sort examples only. */
    private fun expectedSort(slug: String, column: String, order: String, fruits: List<String>): List<String> {
        val type = if (slug == "bad-sort-not-a-button") "View" else "Button"
        fun heading(name: String): String {
            val words = if (name == column && slug != "bad-sort-arrow-only") "$name sorted $order" else name
            return "$type | $words | clickable"
        }
        return listOf("View | Fruit prices", heading("Fruit"), heading("Price")) +
            fruits.flatMap { listOf("View | $it", "View | Price, $it, ${PRICE[it]}") }
    }

    private fun expected(slug: String): List<String> {
        if (isSort(slug)) return expectedSort(slug, "Fruit", "ascending", BY_NAME)
        fun value(column: String, fruit: String, shown: String?) =
            "View | " + if (slug == "bad-values-alone") shown else "$column, $fruit, $shown"
        val third = if (isCheckboxes(slug)) "Buy" else "Left"
        return listOf(tableTitle(slug), "Fruit", "Price", third).map { "View | $it" } + PRICE.keys.flatMap {
            val last = when (slug) {
                "good-checkboxes" -> "CheckBox | Buy $it | checkable | clickable"
                "bad-checkboxes-no-name" -> "CheckBox | checkable | clickable"
                else -> value("Left", it, LEFT[it])
            }
            listOf("View | $it", value("Price", it, PRICE[it]), last)
        }
    }

    /**
     * No node says that it is a collection, an item of one or a heading
     * (FL-024): written to fail when Flutter gives Android one of them. So the
     * defect of bad-no-headings is not in this tree, and what is read of it is
     * what is read of good-table.
     */
    @Test
    fun eachTableInTheTreesOrder() {
        val read = c19Titles.keys.associateWith { slug ->
            open(slug)
            waitFor(3_000) { lines(slug) == expected(slug) }
            lines(slug).also { assertEquals(slug, expected(slug), it) }
        }
        assertEquals(read["good-table"], read["bad-no-headings"])
    }

    private fun price(slug: String) = table(slug).first { it.isClickable && label(it).startsWith("Price") }

    private fun assertSorted(what: String, slug: String, order: String, fruits: List<String>) {
        val want = expectedSort(slug, "Price", order, fruits)
        waitFor(5_000) { lines(slug) == want }
        assertEquals(what, want, lines(slug))
    }

    @Test
    fun aPressOnAHeadingSortsAndItsWordsFollow() {
        for (slug in c19Titles.keys.filter { isSort(it) }) {
            open(slug)
            click("$slug, Price", price(slug))
            assertSorted("$slug: sorted by Price", slug, "ascending", BY_PRICE)
            click("$slug, Price again", price(slug))
            assertSorted("$slug: the other way round", slug, "descending", BY_PRICE.reversed())
        }
    }

    private fun key(name: String) = device.executeShellCommand("input keyevent KEYCODE_$name")

    /**
     * What has keyboard focus: its name, or its identifier where it has none,
     * or "(none)". A stop with neither is "(none)" too, and fails the press
     * that came to it: each press of Tab has one place it must come to.
     */
    private fun focus(): String = everywhere()
        .firstOrNull { it.isFocused && (label(it).isNotEmpty() || it.viewIdResourceName?.startsWith("c19") == true) }
        ?.let { label(it).ifEmpty { it.viewIdResourceName } } ?: "(none)"

    /** Presses [name] and waits up to 3 seconds for focus on [expected]. */
    private fun press(what: String, name: String, expected: String) {
        key(name)
        var seen = "(not read)"
        waitFor(3_000) { focus().also { seen = it } == expected }
        assertEquals("$what: $name", expected, seen)
    }

    /** Presses Tab until Back has focus: the window can take the first one (I15's probe). Three at most. */
    private fun tabToBack(slug: String) {
        var pressed = 0
        while (focus() != "Back" && pressed < 3) {
            key("TAB")
            pressed++
            waitFor(1_500) { focus() == "Back" }
        }
        Log.i("C19", "$slug: Back had focus after $pressed Tab")
        assertEquals("$slug: Tab", "Back", focus())
    }

    /** Tab stops on each control in the table and on nothing else, and Enter and Space work the one with focus. */
    @Test
    fun tabStopsOnTheControlsAndEnterAndSpaceWorkThem() {
        for (slug in c19Titles.keys) {
            open(slug)
            tabToBack(slug)
            val sorted = if (slug == "bad-sort-arrow-only") "" else " sorted ascending"
            val stops = when {
                isSort(slug) -> listOf("Fruit$sorted", "Price")
                slug == "good-checkboxes" -> PRICE.keys.map { "Buy $it" }
                isCheckboxes(slug) -> PRICE.keys.map { "c19-$slug-${it.lowercase()}" }
                else -> emptyList()
            }
            for (stop in stops + "Back") press(slug, "TAB", stop)
            if (stops.isEmpty()) continue
            for (stop in stops.take(2)) press(slug, "TAB", stop)
            if (isSort(slug)) {
                key("ENTER")
                assertSorted("$slug: Enter on Price", slug, "ascending", BY_PRICE)
                key("SPACE")
                assertSorted("$slug: Space on Price", slug, "descending", BY_PRICE.reversed())
            } else {
                key("SPACE")
                assertChecked("$slug: Space on the second", slug, listOf(false, true, false))
            }
        }
    }

    private fun checked(slug: String) = PRICE.keys.map { node("c19-$slug-${it.lowercase()}").isChecked }

    private fun assertChecked(what: String, slug: String, want: List<Boolean>) {
        waitFor(5_000) { checked(slug) == want }
        assertEquals(what, want, checked(slug))
    }

    @Test
    fun aClickChecksTheBoxOfItsRow() {
        for (slug in c19Titles.keys.filter { isCheckboxes(it) }) {
            open(slug)
            assertChecked("$slug: as it opens", slug, listOf(false, false, false))
            click("$slug, pears", node("c19-$slug-pears"))
            assertChecked("$slug: after a click on Pears'", slug, listOf(false, false, true))
        }
    }

    /**
     * L4. TalkBack focus on the table's name, each heading and each cell. In
     * the tables that sort: on the name and the two headings, and then on both
     * again once Price has been pressed. tool/talkback.py judges the speech
     * between the markers, the whole walk at once.
     */
    @Test
    fun talkBackWalk() {
        /** The stops of a table, as read now: the nodes of [lines], in order. */
        fun spoken(slug: String) = table(slug).filter { label(it).isNotEmpty() || it.isCheckable }
        val walk = c19Titles.keys.map { slug ->
            fun stop(part: String, before: () -> Unit = {}, find: () -> AccessibilityNodeInfo) =
                Stop("c19-$slug-$part", before, find)
            slug to if (isSort(slug)) listOf(
                stop("title") { spoken(slug)[0] },
                stop("heading-1") { spoken(slug)[1] },
                stop("heading-2") { spoken(slug)[2] },
                // Fruit first: Price has TalkBack's focus from the stop before,
                // and a node that has it says nothing when it is put there.
                stop("after-heading-1", before = {
                    click("$slug, Price", price(slug))
                    assertSorted("$slug: sorted by Price", slug, "ascending", BY_PRICE)
                    // What TalkBack says by itself of the change is over first.
                    // It is in the row of the stop before, "heading-2".
                    Thread.sleep(4_000)
                }) { spoken(slug)[1] },
                stop("after-heading-2") { spoken(slug)[2] },
            ) else (listOf("title", "heading-1", "heading-2", "heading-3") +
                PRICE.keys.flatMap { f -> (1..3).map { "${f.lowercase()}-$it" } })
                .mapIndexed { i, part -> stop(part) { spoken(slug).also { assertEquals("$slug: stops", 13, it.size) }[i] } }
        }
        talkBackWalk(
            walk,
            open = { slug ->
                openExampleInAnyWindow(slug) { it.name() == c19Titles.getValue(slug) }
                scrollToEnd()
            },
            dwellMillis = { 5_000 },
        )
    }
}
