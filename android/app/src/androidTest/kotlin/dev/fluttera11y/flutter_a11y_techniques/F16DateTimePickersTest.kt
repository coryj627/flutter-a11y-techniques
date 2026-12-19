// L3 (tree, keyboard) and L4 (TalkBack) for F16 Date and time pickers on
// Android.
// Spec: docs/specs/F16-date-time-pickers.md.
//
// The pickers are Flutter's own, so their parts have no test identifiers:
// a part is found by its name, which is the content description, or for a
// button named only by its tooltip (Previous month, Switch to input) the
// tooltip text, or for a text field its text. Every read is of the app's
// own window (the one whose root is the app's package), and fails unless
// that read holds what positively identifies the screen: the picker's OK
// button, or the example's own identifiers; so a read that found nothing
// can never pass for "nothing changed".
//
// Keyboard focus is the one node that reports isFocused, which follows
// Flutter's keyboard focus (docs/evidence/probes/i01/README.md). Keys are
// sent with `input keyevent` (Tab, Enter, Space, the arrows as the D-pad's,
// Home, End, Page Up, Page Down, Escape); Shift with Page Up or Page Down
// as four key events through Instrumentation.sendKeySync
// (docs/evidence/probes/i02/README.md). Every check that a key did nothing
// presses it alone, reads again a second later, and is followed in the same
// test by a key or an action that does act there.
//
// The dates are fixed: the examples give the pickers their own today,
// Tuesday, January 12, 2027.
package dev.fluttera11y.flutter_a11y_techniques

import android.graphics.Rect
import android.os.SystemClock
import android.util.Log
import android.view.InputDevice
import android.view.KeyCharacterMap
import android.view.KeyEvent
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val BUTTON = "android.widget.Button"
private const val SEEK_BAR = "android.widget.SeekBar"
private const val RADIO = "android.widget.RadioButton"
private const val EDIT_TEXT = "android.widget.EditText"

private const val DATE_TITLE = "Select departure date"
private const val TIME_TITLE = "Select departure time"
private const val JAN15 = "15, Friday, January 15, 2027"
private const val JAN12 = "12, Tuesday, January 12, 2027, Today"
private const val JAN20 = "20, Wednesday, January 20, 2027"

// How long the walk listens after a step.
private const val SPEECH_MILLIS = 4_000L

@RunWith(AndroidJUnit4::class)
class F16DateTimePickersTest : TechniqueTest("F16") {
    private fun open(slug: String) = openExample(slug, By.res(firstId(slug)))

    /** An identifier every screen of [slug] has. */
    private fun firstId(slug: String) = when (slug) {
        "bad-read-only-field" -> "f16-$slug-field"
        "bad-cupertino-wheel" -> "f16-$slug-chosen"
        else -> "f16-$slug-open"
    }

    private fun nodesOf(root: AccessibilityNodeInfo?): List<AccessibilityNodeInfo> {
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun visit(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) visit(n.getChild(i))
        }
        visit(root)
        return out
    }

    /** What a node is called: its description, else its tooltip, else its text. */
    private fun label(n: AccessibilityNodeInfo): String =
        n.name().ifEmpty { n.tooltipText?.toString().orEmpty() }.ifEmpty { n.text?.toString().orEmpty() }

    /**
     * One read of the app's own window, every node depth first; it must
     * hold a node that [identifies] accepts. Fails after five seconds.
     */
    private fun screen(identifies: (List<AccessibilityNodeInfo>) -> Boolean): List<AccessibilityNodeInfo> {
        val pkg = inst.targetContext.packageName
        val end = System.currentTimeMillis() + 5_000
        var seen = emptyList<String>()
        while (true) {
            val roots = listOfNotNull(automation.rootInActiveWindow) + automation.windows.mapNotNull { it.root }
            for (root in roots.filter { it.packageName?.toString() == pkg }) {
                val nodes = nodesOf(root)
                if (identifies(nodes)) return nodes
                seen = nodes.map(::label).filter { it.isNotEmpty() }.take(30)
            }
            if (System.currentTimeMillis() > end) throw AssertionError("not the expected screen; saw $seen")
            Thread.sleep(250)
        }
    }

    /** A read with the picker open: its OK and Cancel buttons are there. */
    private fun picker(): List<AccessibilityNodeInfo> =
        screen { nodes -> nodes.any { label(it) == "OK" } && nodes.any { label(it) == "Cancel" } }

    /** A read of the example's screen, the picker closed. */
    private fun example(slug: String): List<AccessibilityNodeInfo> =
        screen { nodes -> nodes.any { it.viewIdResourceName == firstId(slug) } && nodes.none { label(it) == "OK" } }

    /** Whether the picker is shown, from one read of whichever screen is up. */
    private fun pickerShown(slug: String): Boolean {
        val nodes = screen { n -> n.any { label(it) == "OK" } || n.any { it.viewIdResourceName == firstId(slug) } }
        return nodes.any { label(it) == "OK" }
    }

    private fun waitPicker(slug: String, shown: Boolean): Boolean {
        val end = System.currentTimeMillis() + 5_000
        while (pickerShown(slug) != shown && System.currentTimeMillis() < end) Thread.sleep(200)
        return pickerShown(slug)
    }

    private fun one(nodes: List<AccessibilityNodeInfo>, name: String): AccessibilityNodeInfo {
        val found = nodes.filter { label(it) == name }
        assertEquals("nodes named \"$name\": ${found.size}", 1, found.size)
        return found.single()
    }

    private fun key(name: String) {
        device.executeShellCommand("input keyevent KEYCODE_$name")
        Thread.sleep(700)
    }

    private fun shiftKey(code: Int) {
        val t = SystemClock.uptimeMillis()
        val shift = KeyEvent.META_SHIFT_ON or KeyEvent.META_SHIFT_LEFT_ON
        fun event(time: Long, action: Int, c: Int, meta: Int) = KeyEvent(
            time, time, action, c, 0, meta, KeyCharacterMap.VIRTUAL_KEYBOARD, 0, 0, InputDevice.SOURCE_KEYBOARD)
        inst.sendKeySync(event(t, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_SHIFT_LEFT, shift))
        inst.sendKeySync(event(t + 10, KeyEvent.ACTION_DOWN, code, shift))
        inst.sendKeySync(event(t + 20, KeyEvent.ACTION_UP, code, shift))
        inst.sendKeySync(event(t + 30, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_SHIFT_LEFT, 0))
        Thread.sleep(700)
    }

    /**
     * The name of the node with keyboard focus in [nodes], or "none". Fails
     * if two nodes have it.
     */
    private fun stopIn(nodes: List<AccessibilityNodeInfo>): String {
        val focused = nodes.filter { it.isFocused && label(it).isNotEmpty() }
        if (focused.isEmpty()) return "none"
        assertEquals("nodes with focus: ${focused.map(::label)}", 1, focused.size)
        return label(focused.single())
    }

    /** The stop with the picker open. */
    private fun pickerStop(): String = stopIn(picker())

    /** The picker's stop once it is [expected], or the last one read after three seconds. */
    private fun pickerStopWhen(expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        var last = pickerStop()
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = pickerStop()
        }
        return last
    }

    /** The example's stop once it is [expected], or the last one after three seconds. */
    private fun exampleStopWhen(slug: String, expected: String): String {
        val end = System.currentTimeMillis() + 3_000
        var last = stopIn(example(slug))
        while (last != expected && System.currentTimeMillis() < end) {
            Thread.sleep(200)
            last = stopIn(example(slug))
        }
        return last
    }

    private fun pickerTabTo(name: String, max: Int = 10): Boolean {
        for (i in 0 until max) {
            if (pickerStop() == name) return true
            key("TAB")
        }
        return pickerStop() == name
    }

    /** Waits for the app's window to be the active one: a key sent to another window acts there. */
    private fun awaitActiveWindow(slug: String) {
        val end = System.currentTimeMillis() + 5_000
        while (automation.rootInActiveWindow?.packageName?.toString() != inst.targetContext.packageName &&
            System.currentTimeMillis() < end) Thread.sleep(250)
        assertEquals("$slug: the active window's app", inst.targetContext.packageName,
            automation.rootInActiveWindow?.packageName?.toString())
    }

    /** Opens [slug], tabs to its button and presses Enter: the picker shows. */
    private fun showByKeyboard(slug: String) {
        open(slug)
        awaitActiveWindow(slug)
        val id = "f16-$slug-open"
        revealed(id)
        var reached = false
        for (i in 0 until 6) {
            if (stopIn(example(slug)) == label(node(id))) { reached = true; break }
            key("TAB")
        }
        assertTrue("$slug: Tab reaches the button", reached)
        key("ENTER")
        assertTrue("$slug: Enter shows the picker", waitPicker(slug, true))
    }

    private fun click(n: AccessibilityNodeInfo, what: String) =
        assertTrue("click $what", n.performAction(AccessibilityNodeInfo.ACTION_CLICK))

    private fun line(slug: String, part: String): String =
        example(slug).first { it.viewIdResourceName == "f16-$slug-$part" }.let(::label)

    // The button's name says what it sets and the value chosen.
    @Test
    fun eachButtonIsNamedByWhatItSetsAndItsValue() {
        for ((slug, name) in listOf(
            "good-date" to "Departure date: Friday, January 15, 2027",
            "good-time" to "Departure time: 9:30 AM",
            "bad-dial-only" to "Departure time: 9:30 AM",
        )) {
            open(slug)
            val button = node("f16-$slug-open")
            assertEquals(slug, name, button.name())
            assertEquals(slug, BUTTON, button.type())
        }
    }

    // The picker's name is the pane title of the app's window, which TalkBack
    // reads as it opens; the screen behind is out of the tree.
    @Test
    fun eachPickerIsAPaneNamedByItsTitle() {
        for ((slug, title) in listOf("good-date" to DATE_TITLE, "good-time" to TIME_TITLE, "bad-dial-only" to TIME_TITLE)) {
            open(slug)
            click(node("f16-$slug-open"), "$slug button")
            assertTrue(slug, waitPicker(slug, true))
            val nodes = picker()
            val titles = nodes.mapNotNull { it.paneTitle?.toString() }
            Log.i("F16TREE", "$slug | pane titles: $titles")
            assertEquals(slug, listOf(title), titles)
            assertFalse("$slug: the screen behind", nodes.any { it.viewIdResourceName?.startsWith("f16-") == true })
            assertFalse("$slug: the screen behind", nodes.any { label(it) == "Ferry to Brier Island" })
        }
    }

    @Test
    fun theCalendarsDaysAreButtonsNamedByTheirDate() {
        open("good-date")
        click(node("f16-good-date-open"), "good-date button")
        assertTrue(waitPicker("good-date", true))
        val nodes = picker()
        Log.i("F16TREE", "good-date | " + nodes.filter { label(it).isNotEmpty() }
            .joinToString(" | ") { "${it.type().substringAfterLast('.')} \"${label(it)}\"" +
                (if (it.isSelected) " selected" else "") + (if (!it.isEnabled) " disabled" else "") +
                (if (it.isHeading) " heading" else "") + (if (it.hasClickAction()) " click" else "") })
        val days = nodes.filter { Regex("""^\d+, \w+day, January \d+, 2027""").containsMatchIn(it.name()) }
        assertEquals(31, days.size)
        for (d in days) assertEquals(d.name(), BUTTON, d.type())
        val chosen = one(nodes, JAN15)
        assertTrue("the chosen day is selected", chosen.isSelected)
        assertEquals("selected days", listOf(JAN15), days.filter { it.isSelected }.map { it.name() })
        assertTrue(one(nodes, JAN12).isEnabled)
        val none = one(nodes, JAN20)
        assertFalse("the 20th is disabled", none.isEnabled)
        assertFalse("the 20th has no click", none.hasClickAction())
        // FL-670: the weekday letters over the columns are not in the tree.
        for (letter in listOf("S", "M", "T", "W", "F")) {
            assertFalse(letter, nodes.any { label(it) == letter })
        }
        for (name in listOf("Previous month", "Next month", "Switch to input")) {
            assertTrue(name, one(nodes, name).hasClickAction())
        }
        assertTrue(one(nodes, "Select year\nJanuary 2027").hasClickAction())
    }

    @Test
    fun theKeyboardChoosesADate() {
        val slug = "good-date"
        showByKeyboard(slug)
        val stops = (0 until 5).map { key("TAB"); pickerStop() }
        assertEquals(listOf("Switch to input", "Select year\nJanuary 2027", "Previous month", "Next month", JAN15), stops)
        key("DPAD_RIGHT")
        assertEquals("16, Saturday, January 16, 2027", pickerStopWhen("16, Saturday, January 16, 2027"))
        key("DPAD_DOWN")
        assertEquals("23, Saturday, January 23, 2027", pickerStopWhen("23, Saturday, January 23, 2027"))
        key("DPAD_LEFT")
        assertEquals("22, Friday, January 22, 2027", pickerStopWhen("22, Friday, January 22, 2027"))
        key("SPACE")
        val end = System.currentTimeMillis() + 3_000
        while (!one(picker(), "22, Friday, January 22, 2027").isSelected && System.currentTimeMillis() < end) Thread.sleep(200)
        assertTrue("Space chose the 22nd", one(picker(), "22, Friday, January 22, 2027").isSelected)
        assertTrue("Tab reaches OK", pickerTabTo("OK"))
        key("ENTER")
        assertTrue("Enter on OK closes it", !waitPicker(slug, false))
        val name = "Departure date: Friday, January 22, 2027"
        assertEquals(name, exampleStopWhen(slug, name))
    }

    // FL-671: of the APG date picker's keys only the arrows move. Each key
    // alone, read a second later; then an arrow key moves.
    @Test
    fun homeEndAndPageKeysMoveNothingInTheCalendar() {
        showByKeyboard("good-date")
        assertTrue(pickerTabTo(JAN15))
        val keys = listOf<Pair<String, () -> Unit>>(
            "Home" to { key("MOVE_HOME") },
            "End" to { key("MOVE_END") },
            "Page Up" to { key("PAGE_UP") },
            "Page Down" to { key("PAGE_DOWN") },
            "Shift+Page Up" to { shiftKey(KeyEvent.KEYCODE_PAGE_UP) },
            "Shift+Page Down" to { shiftKey(KeyEvent.KEYCODE_PAGE_DOWN) },
        )
        for ((what, press) in keys) {
            press()
            Thread.sleep(1_000)
            assertEquals(what, JAN15, pickerStop())
            assertEquals(what, 1, picker().count { label(it) == "Select year\nJanuary 2027" })
        }
        key("DPAD_LEFT")
        assertEquals("14, Thursday, January 14, 2027", pickerStopWhen("14, Thursday, January 14, 2027"))
    }

    @Test
    fun escapeClosesThePickerWithFocusBackOnTheButton() {
        for ((slug, name) in listOf(
            "good-date" to "Departure date: Friday, January 15, 2027",
            "good-time" to "Departure time: 9:30 AM",
        )) {
            showByKeyboard(slug)
            key("TAB")
            key("ESCAPE")
            assertFalse("$slug: Escape closes it", waitPicker(slug, false))
            assertEquals(slug, name, exampleStopWhen(slug, name))
        }
    }

    @Test
    fun theDateCanBeTyped() {
        val slug = "good-date"
        showByKeyboard(slug)
        assertTrue(pickerTabTo("Switch to input"))
        key("ENTER")
        val end = System.currentTimeMillis() + 5_000
        while (picker().none { it.type() == EDIT_TEXT } && System.currentTimeMillis() < end) Thread.sleep(200)
        val field = picker().single { it.type() == EDIT_TEXT }
        Log.i("F16TREE", "$slug input | field: desc \"${field.name()}\" text \"${field.text}\" hint \"${field.hintText}\"")
        assertTrue("the field's label gives the format: ${field.name()} / ${field.hintText}",
            field.name().contains("Departure date (mm/dd/yyyy)") || field.hintText?.toString()?.contains("Departure date (mm/dd/yyyy)") == true)
        assertEquals("01/15/2027", field.text?.toString())
    }

    @Test
    fun theTimePickersHourAndMinuteAreAdjustable() {
        val slug = "good-time"
        open(slug)
        click(node("f16-$slug-open"), "$slug button")
        assertTrue(waitPicker(slug, true))
        val nodes = picker()
        Log.i("F16TREE", "$slug | " + nodes.filter { label(it).isNotEmpty() }
            .joinToString(" | ") { "${it.type().substringAfterLast('.')} \"${label(it)}\"" +
                (if (it.isChecked) " checked" else "") + (if (it.isSelected) " selected" else "") })
        val bars = nodes.filter { it.type() == SEEK_BAR }
        assertEquals(listOf("Select hours 9", "Select minutes 30"), bars.map { it.name() })
        assertEquals(listOf("AM", "PM"), nodes.filter { it.type() == RADIO }.map(::label))
        assertTrue("AM is checked", one(nodes, "AM").isChecked)
        assertTrue(bars[0].performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        val end = System.currentTimeMillis() + 3_000
        while (picker().none { it.name() == "Select hours 10" } && System.currentTimeMillis() < end) Thread.sleep(200)
        assertTrue("the hour went up", picker().any { it.name() == "Select hours 10" })
        assertEquals(1, picker().count { label(it).startsWith("10:30 AM") })
    }

    @Test
    fun theTimeCanBeTyped() {
        val slug = "good-time"
        showByKeyboard(slug)
        assertTrue(pickerTabTo("Switch to text input mode"))
        key("ENTER")
        val end = System.currentTimeMillis() + 5_000
        while (picker().count { it.type() == EDIT_TEXT } < 2 && System.currentTimeMillis() < end) Thread.sleep(200)
        val fields = picker().filter { it.type() == EDIT_TEXT }
        Log.i("F16TREE", "$slug input | " + fields.joinToString(" | ") { "desc \"${it.name()}\" text \"${it.text}\" hint \"${it.hintText}\"" })
        assertEquals(2, fields.size)
    }

    // FL-672: with dialOnly no key sets the time. On the hour, the arrows,
    // a digit, Page Up and Page Down change nothing; Space on PM does.
    @Test
    fun noKeyChangesTheTimeInTheDialOnlyPicker() {
        val slug = "bad-dial-only"
        showByKeyboard(slug)
        assertFalse(picker().any { label(it) == "Switch to text input mode" })
        assertFalse(picker().any { it.type() == EDIT_TEXT })
        key("TAB")
        for (k in listOf("DPAD_UP", "DPAD_DOWN", "1", "PAGE_UP", "PAGE_DOWN")) {
            key(k)
            Thread.sleep(1_000)
            val nodes = picker()
            assertEquals(k, 1, nodes.count { it.name() == "Select hours 9" })
            assertEquals(k, 1, nodes.count { it.name() == "Select minutes 30" })
            assertTrue(k, one(nodes, "AM").isChecked)
        }
        assertTrue("Tab reaches PM", pickerTabTo("PM"))
        key("SPACE")
        val end = System.currentTimeMillis() + 3_000
        while (!one(picker(), "PM").isChecked && System.currentTimeMillis() < end) Thread.sleep(200)
        assertTrue("Space on PM checks it", one(picker(), "PM").isChecked)
    }

    @Test
    fun theReadOnlyFieldIsATextFieldWithNoClick() {
        val slug = "bad-read-only-field"
        open(slug)
        val field = node("f16-$slug-field")
        Log.i("F16TREE", "$slug | ${field.type()} desc \"${field.name()}\" text \"${field.text}\" hint \"${field.hintText}\" " +
            "editable ${field.isEditable} actions ${field.actionList.map { it.id }}")
        // The engine gives a read-only text field the plain View class,
        // not EditText (BaseRoleConfigurator.configureTextField); its value
        // is its text and its label the hint.
        assertEquals("android.view.View", field.type())
        assertFalse("not editable", field.isEditable)
        assertEquals("Friday, January 15, 2027", field.text?.toString())
        assertEquals("Departure date", field.hintText?.toString())
        assertFalse("no click action", field.hasClickAction())
    }

    // The defect: Enter and Space on the field open nothing. Then the
    // positive control: a tap on the field opens the picker.
    @Test
    fun noKeyOpensThePickerFromTheReadOnlyField() {
        val slug = "bad-read-only-field"
        open(slug)
        awaitActiveWindow(slug)
        val id = "f16-$slug-field"
        fun onField() = example(slug).first { it.viewIdResourceName == id }.isFocused
        for (k in listOf("ENTER", "SPACE")) {
            var reached = onField()
            for (i in 0 until 6) {
                if (reached) break
                key("TAB")
                reached = onField()
            }
            assertTrue("Tab reaches the field", reached)
            key(k)
            Thread.sleep(1_000)
            assertFalse("$k opens no picker", pickerShown(slug))
            assertEquals("Picker shown: no", line(slug, "shown"))
        }
        val r = Rect().also { node(id).getBoundsInScreen(it) }
        device.click(r.centerX(), r.centerY())
        assertTrue("a tap opens the picker", waitPicker(slug, true))
        assertEquals(listOf(DATE_TITLE), picker().mapNotNull { it.paneTitle?.toString() })
    }

    @Test
    fun theWheelsAreSeekBarsWithNoName() {
        val slug = "bad-cupertino-wheel"
        open(slug)
        val bars = example(slug).filter { it.type() == SEEK_BAR }
        assertEquals(listOf("January", "15", "2027"), bars.map { it.name() })
        assertTrue(bars[0].performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        val end = System.currentTimeMillis() + 3_000
        while (line(slug, "chosen") != "Chosen: Monday, February 15, 2027" && System.currentTimeMillis() < end) Thread.sleep(200)
        assertEquals("Chosen: Monday, February 15, 2027", line(slug, "chosen"))
    }

    // The shared rule: no ferry sails on the 20th. The day wheel, turned with
    // the scroll action five times, reaches the 20th, which the picker lets
    // be chosen (FL-677); Book refuses it.
    @Test
    fun theWheelReachesTheTwentiethAndBookRefusesIt() {
        val slug = "bad-cupertino-wheel"
        open(slug)
        fun waitLine(part: String, want: String) {
            val end = System.currentTimeMillis() + 3_000
            while (line(slug, part) != want && System.currentTimeMillis() < end) Thread.sleep(200)
            assertEquals(want, line(slug, part))
        }
        for (day in 16..20) {
            val bar = example(slug).filter { it.type() == SEEK_BAR }[1]
            assertTrue(bar.performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
            waitLine("chosen", "Chosen: ${listOf("Saturday", "Sunday", "Monday", "Tuesday", "Wednesday")[day - 16]}, January $day, 2027")
        }
        click(node("f16-$slug-book"), "Book")
        waitLine("booked", "Booked: no. No ferry sails on Wednesday, January 20, 2027.")
    }

    // FL-673: Tab goes from Back to Book, past the wheels; no key turns one;
    // Space on Book then books the date, the positive control.
    @Test
    fun theKeyboardPassesTheWheels() {
        val slug = "bad-cupertino-wheel"
        open(slug)
        awaitActiveWindow(slug)
        key("TAB")
        assertEquals("Back", exampleStopWhen(slug, "Back"))
        key("TAB")
        assertEquals("Book", exampleStopWhen(slug, "Book"))
        for (k in listOf("DPAD_UP", "DPAD_DOWN", "PAGE_DOWN")) {
            key(k)
            Thread.sleep(1_000)
            assertEquals(k, "Chosen: Friday, January 15, 2027", line(slug, "chosen"))
        }
        // Space books the date: the stop was Book all along.
        key("SPACE")
        val end = System.currentTimeMillis() + 3_000
        while (line(slug, "booked") != "Booked: Friday, January 15, 2027" && System.currentTimeMillis() < end) Thread.sleep(200)
        assertEquals("Booked: Friday, January 15, 2027", line(slug, "booked"))
    }

    /**
     * L4. Skips unless TalkBack is running. In each example TalkBack's focus
     * is put on the control that opens the picker, which is activated with
     * the click action, as a double tap does; what TalkBack says as the
     * picker opens is the `-opened` row. Then TalkBack's focus is put on
     * parts of the picker in turn, and for the adjustable ones the scroll
     * forward action, TalkBack's volume key or swipe, is performed and the
     * new reading is the `-changed` row. The read-only field and the wheels
     * are read where they are.
     */
    @Test
    fun talkBackWalk() {
        assumeTalkBack()
        fun focus(marker: String, find: () -> AccessibilityNodeInfo) {
            Log.i(talkBackTag, "FOCUS $marker")
            talkBackFocus(marker, find)
            Thread.sleep(SPEECH_MILLIS)
        }
        fun inPicker(name: String) = { picker().first { label(it) == name } }
        fun bar(index: Int, nodes: () -> List<AccessibilityNodeInfo>) = { nodes().filter { it.type() == SEEK_BAR }[index] }

        // good-date
        openExampleInAnyWindow("good-date") { it.viewIdResourceName == "f16-good-date-open" }
        Thread.sleep(8_000)
        focus("f16-good-date-open") { nodeInAnyWindow("f16-good-date-open") }
        Log.i(talkBackTag, "FOCUS f16-good-date-opened")
        click(nodeInAnyWindow("f16-good-date-open"), "good-date button")
        Thread.sleep(SPEECH_MILLIS + 2_000)
        focus("f16-good-date-chosen", inPicker(JAN15))
        focus("f16-good-date-today", inPicker(JAN12))
        focus("f16-good-date-unavailable", inPicker(JAN20))
        focus("f16-good-date-next", inPicker("Next month"))
        focus("f16-good-date-header", { picker().first { label(it).startsWith("$DATE_TITLE\n") } })
        Log.i(talkBackTag, "END good-date")

        // good-time
        openExampleInAnyWindow("good-time") { it.viewIdResourceName == "f16-good-time-open" }
        Thread.sleep(8_000)
        focus("f16-good-time-open") { nodeInAnyWindow("f16-good-time-open") }
        Log.i(talkBackTag, "FOCUS f16-good-time-opened")
        click(nodeInAnyWindow("f16-good-time-open"), "good-time button")
        Thread.sleep(SPEECH_MILLIS + 2_000)
        focus("f16-good-time-hour", bar(0, ::picker))
        Log.i(talkBackTag, "FOCUS f16-good-time-hour-changed")
        assertTrue(bar(0, ::picker)().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        Thread.sleep(SPEECH_MILLIS)
        focus("f16-good-time-minute", bar(1, ::picker))
        focus("f16-good-time-am", inPicker("AM"))
        Log.i(talkBackTag, "END good-time")

        // bad-read-only-field
        openExampleInAnyWindow("bad-read-only-field") { it.viewIdResourceName == "f16-bad-read-only-field-field" }
        Thread.sleep(8_000)
        focus("f16-bad-read-only-field-field") { nodeInAnyWindow("f16-bad-read-only-field-field") }
        Log.i(talkBackTag, "END bad-read-only-field")

        // bad-cupertino-wheel
        val wheel = "bad-cupertino-wheel"
        openExampleInAnyWindow(wheel) { it.viewIdResourceName == "f16-$wheel-chosen" }
        Thread.sleep(8_000)
        fun wheels() = example(wheel)
        focus("f16-$wheel-month", bar(0, ::wheels))
        Log.i(talkBackTag, "FOCUS f16-$wheel-month-changed")
        assertTrue(bar(0, ::wheels)().performAction(AccessibilityNodeInfo.ACTION_SCROLL_FORWARD))
        Thread.sleep(SPEECH_MILLIS)
        focus("f16-$wheel-day", bar(1, ::wheels))
        focus("f16-$wheel-year", bar(2, ::wheels))
        Log.i(talkBackTag, "END $wheel")
    }
}
