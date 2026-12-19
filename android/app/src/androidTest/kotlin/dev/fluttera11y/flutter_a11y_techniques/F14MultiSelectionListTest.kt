// L3 (tree, keys) and L4 (TalkBack walk) for F14 Multi-selection list on
// Android. Spec: docs/specs/F14-multi-selection-list.md.
package dev.fluttera11y.flutter_a11y_techniques

import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"
private const val CHECK_BOX = "android.widget.CheckBox"
private const val LIST_VIEW = "android.widget.ListView"
private const val LABEL = "Toppings, choose any"
private val TOPPINGS = listOf("Cheese", "Olives", "Peppers")
private val ALL = listOf("good-checkbox-list", "bad-selected-tiles", "bad-check-mark-only")

@RunWith(AndroidJUnit4::class)
class F14MultiSelectionListTest : TechniqueTest("F14") {
    private fun open(slug: String) = openExample(slug, By.res("f14-$slug-status"))

    private fun id(slug: String, part: String) = "f14-$slug-$part"

    private fun item(slug: String, name: String) = node(id(slug, name.lowercase()))

    private fun chosen(slug: String) = node(id(slug, "status")).name().substringAfter("Chosen: ")

    /** Waits up to 5 seconds for the status line of [slug] to say [expected]. */
    private fun waitForChosen(slug: String, expected: String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && chosen(slug) != expected) Thread.sleep(100)
        assertEquals("chosen in $slug", expected, chosen(slug))
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
    }

    /** The item of [slug] that has keyboard focus, waiting up to 3 seconds for [expected]. */
    private fun waitForFocus(slug: String, expected: String): String {
        var found = ""
        val end = System.currentTimeMillis() + 3_000
        do {
            // The Flutter view itself has input focus too, with no name: the
            // node wanted is the focused one with a name (as C06).
            found = all().firstOrNull { it.isFocused && it.name().isNotEmpty() }?.let { n ->
                when {
                    n.viewIdResourceName == id(slug, "next") -> "next"
                    n.name() == "Back" -> "back"
                    else -> TOPPINGS.firstOrNull { n.viewIdResourceName == id(slug, it.lowercase()) } ?: "other: ${n.name()}"
                }
            } ?: "none"
            if (found == expected) return found
            Thread.sleep(100)
        } while (System.currentTimeMillis() < end)
        return found
    }

    @Test
    fun eachListIsAListViewNamedByItsLabelWithNoCollectionInformation() {
        for (slug in ALL) {
            open(slug)
            val list = node(id(slug, "list"))
            assertEquals(slug, LIST_VIEW, list.type())
            assertEquals(slug, LABEL, list.name())
            // No number of items, no place, and no selection mode: nothing
            // says that several items can be chosen (FL-650, FL-311).
            assertNull(slug, list.collectionInfo)
            for (name in TOPPINGS) assertNull("$slug $name", item(slug, name).collectionItemInfo)
            // The visible label is not a second node.
            assertEquals(slug, 1, all().count { it.name().contains(LABEL) })
        }
    }

    @Test
    fun goodCheckboxListHasCheckBoxesCheckedOrNot() {
        val slug = "good-checkbox-list"
        open(slug)
        fun expectChecked(want: Map<String, Boolean>) {
            for ((name, on) in want) {
                val n = item(slug, name)
                assertEquals(name, CHECK_BOX, n.type())
                assertEquals(name, name, n.name())
                assertTrue(name, n.isCheckable)
                @Suppress("DEPRECATION")
                assertEquals(name, on, n.isChecked)
                assertFalse(name, n.isSelected)
                assertTrue(name, n.stateDescription.isNullOrEmpty())
            }
        }
        expectChecked(mapOf("Cheese" to true, "Olives" to false, "Peppers" to false))
        assertTrue(item(slug, "Olives").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForChosen(slug, "Cheese, Olives")
        expectChecked(mapOf("Cheese" to true, "Olives" to true, "Peppers" to false))
    }

    @Test
    fun badSelectedTilesAreButtonsSelectedOrNotSelected() {
        val slug = "bad-selected-tiles"
        open(slug)
        fun expectSelected(want: Map<String, Boolean>) {
            for ((name, on) in want) {
                val n = item(slug, name)
                assertEquals(name, BUTTON, n.type())
                assertEquals(name, on, n.isSelected)
                assertFalse(name, n.isCheckable)
                // The value comes first in the description.
                assertEquals(name, if (on) name else "Not selected, $name", n.name())
            }
        }
        expectSelected(mapOf("Cheese" to true, "Olives" to false, "Peppers" to false))
        assertTrue(item(slug, "Olives").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForChosen(slug, "Cheese, Olives")
        expectSelected(mapOf("Cheese" to true, "Olives" to true, "Peppers" to false))
    }

    @Test
    fun badCheckMarkOnlyHasButtonsThatSayNothingOfTheChoice() {
        val slug = "bad-check-mark-only"
        open(slug)
        fun expectNoState() {
            for (name in TOPPINGS) {
                val n = item(slug, name)
                assertEquals(name, BUTTON, n.type())
                assertEquals(name, name, n.name())
                assertFalse(name, n.isCheckable)
                // A chosen item too is not selected.
                assertFalse(name, n.isSelected)
                assertTrue(name, n.stateDescription.isNullOrEmpty())
            }
        }
        expectNoState()
        assertEquals("Cheese", chosen(slug))
        assertTrue(item(slug, "Olives").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        waitForChosen(slug, "Cheese, Olives")
        expectNoState()
    }

    @Test
    fun keysMoveAndChooseEachItemIsAStop() {
        for (slug in ALL) {
            open(slug)
            // The first Tab can be used up leaving touch mode.
            val stops = mutableListOf<String>()
            for (i in 0 until 10) {
                key("TAB")
                stops.add(waitForFocus(slug, "Cheese"))
                if (stops.last() == "Cheese") break
            }
            assertEquals("$slug: Tab reaches Cheese; stops $stops", "Cheese", stops.last())
            key("SPACE")
            waitForChosen(slug, "none")
            key("DPAD_DOWN")
            assertEquals(slug, "Olives", waitForFocus(slug, "Olives"))
            // Moving chose nothing.
            assertEquals(slug, "none", chosen(slug))
            key("SPACE")
            waitForChosen(slug, "Olives")
            key("TAB")
            assertEquals(slug, "Peppers", waitForFocus(slug, "Peppers"))
            key("ENTER")
            waitForChosen(slug, "Olives, Peppers")
            // Tab leaves the list only after its last item (FL-791).
            key("TAB")
            assertEquals(slug, "next", waitForFocus(slug, "next"))
        }
    }

    /**
     * L4. For each example: TalkBack focus on the list (`list`), on Cheese
     * (`cheese`) and on Olives (`olives`); then, with TalkBack's focus left
     * on Olives, the click action, as a double tap does, and what TalkBack
     * says after it (`toggled`); then focus on the status line (`status`) and
     * back on Olives, read with its new state (`again`); then on Order, after the
     * list (`out`). Skipped unless TalkBack is running.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        fun mark(marker: String) = android.util.Log.i(talkBackTag, "FOCUS $marker")
        for (slug in ALL) {
            open(slug)
            // Let TalkBack finish announcing the new screen first.
            Thread.sleep(8_000)
            for (part in listOf("list", "cheese", "olives")) {
                mark(id(slug, part))
                talkBackFocus("$slug $part") { node(id(slug, part)) }
                Thread.sleep(6_000)
            }
            mark(id(slug, "toggled"))
            assertTrue("$slug click", item(slug, "Olives").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(6_000)
            waitForChosen(slug, "Cheese, Olives")
            // Focus is taken off Olives first, to the status line, so that
            // what is logged next is what TalkBack reads on arriving.
            mark(id(slug, "status"))
            talkBackFocus("$slug status") { node(id(slug, "status")) }
            Thread.sleep(6_000)
            mark(id(slug, "again"))
            talkBackFocus("$slug Olives again") { item(slug, "Olives") }
            Thread.sleep(6_000)
            mark(id(slug, "out"))
            talkBackFocus("$slug Order") { node(id(slug, "next")) }
            Thread.sleep(6_000)
            android.util.Log.i(talkBackTag, "END $slug")
        }
    }
}
