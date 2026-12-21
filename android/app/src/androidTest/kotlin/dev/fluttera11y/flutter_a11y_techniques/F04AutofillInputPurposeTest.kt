// L3 (tree and autofill) and L4 (TalkBack walk) for F04 Autofill and input
// purpose on Android. Spec: docs/specs/F04-autofill-input-purpose.md.
//
// A field's purpose is not in the accessibility tree: Android gives it to
// the autofill framework, as the hints of the field's node in the autofill
// structure. A Flutter field is a virtual child of the FlutterView there,
// given by `TextInputPlugin.onProvideAutofillVirtualStructure` while the
// field is being edited. This test runs in the app's process, so it asks the
// FlutterView for that structure with F03's recording ViewStructure
// (AutofillRecorder in F03KeyboardTypesTest.kt), as the autofill framework
// would when a session starts. What a real autofill service then does with
// it (offering values, saving) is not observed: no service is driven here.
package dev.fluttera11y.flutter_a11y_techniques

import android.os.ParcelFileDescriptor
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.By
import io.flutter.embedding.android.FlutterView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val EDIT_TEXT = "android.widget.EditText"

/**
 * One field: its label, the Android autofill hints the engine gives for its
 * Flutter hint (TextInputChannel.translateAutofillHint, checked here against
 * what the structure holds), and whether it is obscured.
 */
private data class Field(val slug: String, val id: String, val label: String, val hints: List<String>, val password: Boolean = false)

private val FIELDS = listOf(
    Field("good-address", "f04-good-address-name", "Full name", listOf("personName")),
    Field("good-address", "f04-good-address-street", "Street address", listOf("streetAddress")),
    Field("good-address", "f04-good-address-city", "City", listOf("addressLocality")),
    Field("good-address", "f04-good-address-region", "State or region", listOf("addressRegion")),
    Field("good-address", "f04-good-address-postal", "Postal code", listOf("postalCode")),
    Field("good-new-account", "f04-good-new-account-email", "Email", listOf("emailAddress")),
    Field("good-new-account", "f04-good-new-account-password", "New password", listOf("newPassword"), password = true),
    Field("good-one-time-code", "f04-good-one-time-code-code", "Verification code", listOf("smsOTPCode")),
    Field("good-cupertino", "f04-good-cupertino-given", "Given name", listOf("personGivenName")),
    Field("good-cupertino", "f04-good-cupertino-family", "Family name", listOf("personFamilyName")),
    // bad-wrong-hint: the defect is the full name's hint on a family name.
    Field("bad-wrong-hint", "f04-bad-wrong-hint-family", "Family name", listOf("personName")),
    // bad-no-group: each field still names its purpose (the group is
    // checked below).
    Field("bad-no-group", "f04-bad-no-group-email", "Email", listOf("emailAddress")),
    Field("bad-no-group", "f04-bad-no-group-password", "New password", listOf("newPassword"), password = true),
)

/** Whether an example's fields are one autofill group. */
private val GROUPED = mapOf(
    "good-address" to true, "good-new-account" to true, "good-one-time-code" to false,
    "good-cupertino" to true, "bad-wrong-hint" to false, "bad-no-group" to false,
)

@RunWith(AndroidJUnit4::class)
class F04AutofillInputPurposeTest : TechniqueTest("F04") {
    override val countName: String get() = "change count"

    private fun open(slug: String) = openExample(slug, By.res("f04-$slug-count"))

    private fun shell(command: String): String =
        ParcelFileDescriptor.AutoCloseInputStream(automation.executeShellCommand(command))
            .bufferedReader().readText()

    private fun flutterView(): FlutterView {
        var found: FlutterView? = null
        inst.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).first()
            fun find(v: View) {
                if (v is FlutterView) found = v
                if (v is ViewGroup) for (i in 0 until v.childCount) find(v.getChildAt(i))
            }
            find(activity.window.decorView)
        }
        return found ?: throw AssertionError("no FlutterView")
    }

    /** What the autofill framework is given now, one entry per field. */
    private fun autofill(): List<AutofillEntry> {
        val view = flutterView()
        val root = AutofillRecorder(view.autofillId)
        inst.runOnMainSync { view.onProvideAutofillVirtualStructure(root, 0) }
        return root.entries()
    }

    private fun keyboardWindow(): AccessibilityWindowInfo? =
        automation.windows.firstOrNull { it.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD }

    /**
     * Puts the keyboard away if it is up. Back with no keyboard up would
     * leave the app, so it is pressed only while the keyboard's window is
     * there.
     */
    private fun closeKeyboard() {
        if (keyboardWindow() == null) return
        device.pressBack()
        val end = System.currentTimeMillis() + 5_000
        while (keyboardWindow() != null && System.currentTimeMillis() < end) Thread.sleep(200)
        assertTrue("the keyboard went away", keyboardWindow() == null)
    }

    /**
     * Clicks the field and waits until it has input focus and the autofill
     * structure has a field being edited, or until [expectEntry] is false
     * and focus alone has come; returns the structure. On CI the keyboard
     * and focus can come late (F03), so the wait is up to 20 seconds; the
     * click is made once more if nothing has come after six.
     */
    private fun startEditing(id: String, expectEntry: Boolean = true): List<AutofillEntry> {
        assertTrue("$id click", node(id).performAction(AccessibilityNodeInfo.ACTION_CLICK))
        val start = System.currentTimeMillis()
        var askedAgain = false
        var fill = autofill()
        while (System.currentTimeMillis() < start + 20_000 &&
            (!node(id).isFocused || (expectEntry && fill.none { it.current }))) {
            if (!askedAgain && System.currentTimeMillis() - start > 6_000) {
                askedAgain = true
                node(id).performAction(AccessibilityNodeInfo.ACTION_CLICK)
            }
            Thread.sleep(250)
            fill = autofill()
        }
        if (!expectEntry) {
            // Nothing is awaited for a field with no entry, so give the
            // engine the time a field with one takes before reading.
            Thread.sleep(1_500)
            fill = autofill()
        }
        Log.i("F04", "EDITING $id focused=${node(id).isFocused} autofill=$fill")
        assertTrue("$id has input focus", node(id).isFocused)
        return fill
    }

    @Test
    fun everyFieldNamesItsPurposeToTheAutofillFramework() {
        for ((slug, fields) in FIELDS.groupBy { it.slug }) {
            open(slug)
            // Before any field is edited the structure is empty: the hints
            // are given only for the field being edited and its group, as
            // the autofill framework asks for them when editing starts.
            assertEquals("$slug before editing", emptyList<AutofillEntry>(), autofill())
            for (f in fields) {
                val field = node(f.id)
                assertEquals(f.id, EDIT_TEXT, field.type())
                assertTrue(f.id, field.isEditable)
                // Flutter puts a field's label in its hint text (FL-015).
                assertEquals(f.id, f.label, field.hintText?.toString())
                assertEquals("${f.id} password", f.password, field.isPassword)
                val fill = startEditing(f.id)
                val current = fill.filter { it.current }
                assertEquals("${f.id} autofill entries $fill", 1, current.size)
                assertEquals("${f.id} autofill hints", f.hints, current.single().hints)
                val group = FIELDS.filter { it.slug == slug }
                if (GROUPED.getValue(slug)) {
                    // Every field of the example is given, as one group.
                    assertEquals("${f.id} group $fill", group.map { it.hints }.sortedBy { it.toString() },
                        fill.map { it.hints }.sortedBy { it.toString() })
                } else {
                    assertEquals("${f.id} alone $fill", 1, fill.size)
                }
                closeKeyboard()
            }
        }
    }

    @Test
    fun theFlutterViewIsImportantForAutofill() {
        open("good-address")
        val view = flutterView()
        var important = -1
        var isImportant = false
        inst.runOnMainSync {
            important = view.importantForAutofill
            isImportant = view.isImportantForAutofill
        }
        Log.i("F04", "FlutterView importantForAutofill=$important isImportantForAutofill=$isImportant " +
            "autofill_service=${shell("settings get secure autofill_service").trim()}")
        assertEquals(View.IMPORTANT_FOR_AUTOFILL_YES, important)
        assertTrue(isImportant)
    }

    @Test
    fun badAutofillOffGivesTheFrameworkNothing() {
        // The control first, through the same path in the same launch: the
        // good example's postal code, edited, is given with its hint.
        open("good-address")
        val good = startEditing("f04-good-address-postal")
        assertEquals("control $good", listOf("postalCode"), good.single { it.current }.hints)
        closeKeyboard()
        // The defect: the field is being edited, and the structure has no
        // entry for it at all. Written to fail if one appears.
        open("bad-autofill-off")
        val id = "f04-bad-autofill-off-postal"
        assertEquals(EDIT_TEXT, node(id).type())
        assertEquals("Postal code", node(id).hintText?.toString())
        val fill = startEditing(id, expectEntry = false)
        assertEquals("$id autofill $fill", emptyList<AutofillEntry>(), fill)
        closeKeyboard()
    }

    @Test
    fun badNoGroupGivesEachFieldAlone() {
        // The control: in good-new-account the email is given with the new
        // password.
        open("good-new-account")
        val good = startEditing("f04-good-new-account-email")
        assertEquals("control $good", 2, good.size)
        closeKeyboard()
        // The defect: the same two fields with no group are given one at a
        // time, so a service filling or saving one cannot see the other.
        open("bad-no-group")
        for ((id, hints) in listOf("f04-bad-no-group-email" to listOf("emailAddress"),
            "f04-bad-no-group-password" to listOf("newPassword"))) {
            val fill = startEditing(id)
            assertEquals("$id alone $fill", listOf(AutofillEntry(hints, true)), fill)
            closeKeyboard()
        }
    }

    @Test
    fun createAccountActs() {
        open("good-new-account")
        // Nothing is typed first: no value is offered to the autofill
        // service to save.
        assertTrue(node("f04-good-new-account-create").performAction(AccessibilityNodeInfo.ACTION_CLICK))
        val end = System.currentTimeMillis() + 5_000
        while (System.currentTimeMillis() < end && node("f04-good-new-account-created").name() != "Accounts created: 1") {
            Thread.sleep(200)
        }
        assertEquals("Accounts created: 1", node("f04-good-new-account-created").name())
    }

    /**
     * L4. Moves TalkBack focus to every field and logs markers;
     * tool/talkback.py reads the speech from logcat. Skipped unless
     * TalkBack is running. Nothing is typed: the purpose is not heard, and
     * F02 and F03 found that typing into a field upsets later steps.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        val walk = listOf(
            "good-address" to listOf("name", "street", "city", "region", "postal"),
            "good-new-account" to listOf("email", "password"),
            "good-one-time-code" to listOf("code"),
            "good-cupertino" to listOf("given", "family"),
            "bad-autofill-off" to listOf("postal"),
            "bad-wrong-hint" to listOf("family"),
            "bad-no-group" to listOf("email", "password"),
        )
        for ((slug, parts) in walk) {
            // With TalkBack on, the keyboard or a system window can be the
            // active window while the example opens behind it.
            openExampleInAnyWindow(slug) { it.viewIdResourceName == "f04-$slug-count" }
            Thread.sleep(8_000)
            for (part in parts) {
                val id = "f04-$slug-$part"
                Log.i(talkBackTag, "FOCUS $id")
                talkBackFocus(id) { nodeInAnyWindow(id) }
                Thread.sleep(5_000)
            }
            Log.i(talkBackTag, "END $slug")
        }
    }
}
