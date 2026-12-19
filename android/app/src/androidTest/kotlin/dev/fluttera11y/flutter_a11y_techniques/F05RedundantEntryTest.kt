// L3 (tree) and L4 (TalkBack walk) for F05 Redundant entry on Android.
// Spec: docs/specs/F05-redundant-entry.md.
//
// What the user typed is carried forward, or copied on request, as the
// value of a later field: the field node's text. Typing goes through the
// field as a person's does (click, then keys); the box, the switch and the
// buttons are pressed with their click action.
package dev.fluttera11y.flutter_a11y_techniques

import android.util.Log
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val EDIT_TEXT = "android.widget.EditText"
private const val STREET = "12 Test Lane"
private const val POSTAL = "TE1 1ST"
private const val ORDER = "ORD-0042"
private const val SAME = "Billing address same as shipping address"
private const val STEP_TITLE = "Step 2 of 2: Confirm your return"

@RunWith(AndroidJUnit4::class)
class F05RedundantEntryTest : TechniqueTest("F05") {
    override val countName: String get() = "change count"

    private fun open(slug: String) = openExample(slug, By.res("f05-$slug-count"))

    private fun click(id: String) {
        assertTrue("$id click", node(id).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        Thread.sleep(1_000)
    }

    /** Puts the keyboard away, if it is up, with Back. */
    private fun closeKeyboard() {
        if (automation.windows.none { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD }) return
        device.pressBack()
        Thread.sleep(1_500)
    }

    /** The checked state of the box or the switch. */
    private fun checked(id: String): Boolean = node(id).isChecked

    private fun waitForValue(id: String, expected: String) {
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && value(id) != expected) Thread.sleep(100)
        assertEquals("value of $id", expected, value(id))
    }

    /** The label a field gives Android: its hint text, which holds the label (FL-015). */
    private fun label(id: String): String = node(id).hintText?.toString().orEmpty()

    private fun typeShipping(slug: String) {
        type("f05-$slug-ship-street", STREET)
        type("f05-$slug-ship-postal", POSTAL)
        closeKeyboard()
    }

    private val addresses = listOf("good-same-as-shipping", "good-cupertino")

    @Test
    fun addressFieldsAreNamedEmptyFieldsAndTheControlIsOff() {
        for (slug in addresses) {
            open(slug)
            for ((part, name) in listOf(
                "ship-street" to "Shipping street address",
                "ship-postal" to "Shipping postal code",
                "bill-street" to "Billing street address",
                "bill-postal" to "Billing postal code",
            )) {
                val id = "f05-$slug-$part"
                val n = node(id)
                assertEquals("$id class", EDIT_TEXT, n.type())
                assertFalse("$id password", n.isPassword)
                assertTrue("$id label in its hint text: ${n.hintText}", label(id).startsWith(name))
                assertEquals("$id value", "", value(id))
            }
            val same = node("f05-$slug-same")
            assertTrue("$slug control checkable", same.isCheckable)
            assertFalse("$slug control checked", same.isChecked)
            assertTrue("$slug control named: ${same.name()} / ${same.text}",
                same.name().contains(SAME) || same.text?.toString().orEmpty().contains(SAME))
        }
    }

    @Test
    fun tickingCopiesTheTypedShippingAddressIntoTheBillingFields() {
        for (slug in addresses) {
            open(slug)
            typeShipping(slug)
            val typed = count(slug)
            // The control: nothing copied before the tick.
            assertEquals("", value("f05-$slug-bill-street"))
            assertEquals("", value("f05-$slug-bill-postal"))
            click("f05-$slug-same")
            assertTrue("$slug ticked", checked("f05-$slug-same"))
            waitForValue("f05-$slug-bill-street", STREET)
            waitForValue("f05-$slug-bill-postal", POSTAL)
            // The fields keep their labels in their hint text.
            assertTrue(label("f05-$slug-bill-street").startsWith("Billing street address"))
            assertEquals("the copy is not counted as typing", typed, count(slug))
            // Unticking leaves the values.
            click("f05-$slug-same")
            assertFalse("$slug unticked", checked("f05-$slug-same"))
            assertEquals(STREET, value("f05-$slug-bill-street"))
        }
    }

    private fun toStepTwo(slug: String) {
        type("f05-$slug-order", ORDER)
        closeKeyboard()
        click("f05-$slug-next")
        assertTrue("step 2 opened", device.wait(androidx.test.uiautomator.Until.hasObject(By.desc(STEP_TITLE)), 5_000) ||
            all().any { it.name() == STEP_TITLE || it.text?.toString() == STEP_TITLE })
        Thread.sleep(1_000)
    }

    @Test
    fun theSecondStepCarriesTheOrderNumberAndTheBadOneAsksForItAgain() {
        // The control and the defect, through the same steps in one launch
        // of the test.
        for ((slug, carried) in listOf("good-steps" to ORDER, "bad-asks-again" to "")) {
            open(slug)
            toStepTwo(slug)
            val id = "f05-$slug-confirm-order"
            assertEquals("$id class", EDIT_TEXT, node(id).type())
            assertTrue("$id label: ${node(id).hintText}", label(id).startsWith("Order number"))
            assertEquals("$id value", carried, value(id))
            assertEquals("", value("f05-$slug-reason"))
            // Nothing else on the step holds the number, on the bad one.
            if (carried.isEmpty()) {
                assertFalse("the number is nowhere on the second step", all().any {
                    it.text?.toString().orEmpty().contains(ORDER) || it.name().contains(ORDER)
                })
            }
            // Back: the first step, with the number kept.
            device.pressBack()
            Thread.sleep(1_500)
            assertEquals(ORDER, value("f05-$slug-order"))
        }
    }

    @Test
    fun theCarriedNumberCanBeCorrectedAndSent() {
        open("good-steps")
        toStepTwo("good-steps")
        val id = "f05-good-steps-confirm-order"
        assertTrue(node(id).performAction(AccessibilityNodeInfo.ACTION_SET_TEXT,
            android.os.Bundle().apply {
                putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "ORD-0043")
            }))
        waitForValue(id, "ORD-0043")
        closeKeyboard()
        click("f05-good-steps-send")
        assertTrue(node("f05-good-steps-sent").name().endsWith("1") ||
            node("f05-good-steps-sent").text?.toString().orEmpty().endsWith("1"))
    }

    // L4. What TalkBack says on each filled field, and on the box. Typing
    // and pressing are done before each marker, with the keyboard put away;
    // only the last field is typed into before TalkBack's focus moves, as
    // F02 found a walk went wrong after a second field had been typed into.
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        fun at(id: String, before: () -> Unit = {}) {
            before()
            Log.i(talkBackTag, "FOCUS $id")
            talkBackFocus(id) { nodeInAnyWindow(id) }
            Thread.sleep(6_000)
        }
        // The change count is a live region: TalkBack reads it after the
        // keys, then "keyboard hidden"; both are let finish before the next
        // marker (the first recording heard them at the box).
        fun typeOne(id: String, text: String) {
            assertTrue("$id click", nodeInAnyWindow(id).performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(1_500)
            inst.sendStringSync(text)
            Thread.sleep(1_500)
            closeKeyboard()
            Thread.sleep(8_000)
        }
        for (slug in addresses) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f05-$slug-count" }
            Thread.sleep(8_000)
            // The box before the tick; then ticked; then the copied field.
            at("f05-$slug-same") { typeOne("f05-$slug-ship-street", STREET) }
            Log.i(talkBackTag, "FOCUS f05-$slug-same-ticked")
            assertTrue(nodeInAnyWindow("f05-$slug-same").performAction(AccessibilityNodeInfo.ACTION_CLICK))
            Thread.sleep(5_000)
            at("f05-$slug-bill-street")
            at("f05-$slug-count")
            Log.i(talkBackTag, "END $slug")
        }
        for (slug in listOf("good-steps", "bad-asks-again")) {
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f05-$slug-count" }
            Thread.sleep(8_000)
            // Next is pressed before the marker: what TalkBack says as the
            // second step opens is not credited to the field.
            at("f05-$slug-confirm-order") {
                typeOne("f05-$slug-order", ORDER)
                assertTrue(nodeInAnyWindow("f05-$slug-next").performAction(AccessibilityNodeInfo.ACTION_CLICK))
                Thread.sleep(8_000)
            }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
