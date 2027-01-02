// L3 (tree) and L4 (TalkBack walk) for S19 Inline text semantics on Android.
// Spec: docs/specs/S19-inline-text-semantics.md.
//
// A Flutter text is a View with a content description. What a style could
// have added to it is a span on that description, a role, or a word, so each
// node below the "Example" heading is read with all three. The control, that
// this reading finds a span that is there, is a native TextView with a line
// through a part of its text.
package dev.fluttera11y.flutter_a11y_techniques

import android.text.SpannableString
import android.text.Spanned
import android.text.style.LocaleSpan
import android.text.style.StrikethroughSpan
import android.view.ViewGroup
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.TextView
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.runner.lifecycle.ActivityLifecycleMonitorRegistry
import androidx.test.runner.lifecycle.Stage
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val INGREDIENTS = "Ingredients: wheat flour, sugar, milk, salt."

@RunWith(AndroidJUnit4::class)
class S19InlineTextSemanticsTest : TechniqueTest("S19") {
    /** An example: its title in the app bar, and the description of each of its texts. */
    private class Example(val title: String, vararg val texts: String)

    private val examples = mapOf(
        "good-words" to Example("Prices with words", "Was \$20, now \$15"),
        "good-label" to Example("Prices with a label", "Was \$20, now \$15"),
        "good-span-label" to Example("Power with a label", "The sample held 10 to the power of 6 cells."),
        "good-allergens" to Example("Allergens named", INGREDIENTS, "Allergens: wheat and milk."),
        // The defects (FL-021): equal to the letters, and nothing else. Each
        // is written to fail if Flutter adds anything for the style.
        "bad-line-through" to Example("Old price by a line only", "\$20 \$15"),
        "bad-bold" to Example("Allergens by bold only", INGREDIENTS, "Allergens are in bold."),
        "bad-raised" to Example("Power by its place only", "The sample held 10\n6\n cells."),
    )

    private fun open(slug: String) {
        openExample(slug, By.desc(examples.getValue(slug).title), settleMillis = 300)
        scrollToEnd()
    }

    /** What a node says: its class, its words, and every span on them but the app's language. */
    private fun line(n: AccessibilityNodeInfo): String {
        val words = n.contentDescription ?: n.text ?: ""
        val spans = if (words !is Spanned) emptyList() else
            words.getSpans(0, words.length, Any::class.java)
                .filter { it is android.text.style.CharacterStyle && it !is LocaleSpan || it is android.text.style.TtsSpan }
                .map { "${it.javaClass.simpleName}[${words.getSpanStart(it)}-${words.getSpanEnd(it)}]" }
        return listOf(n.type().substringAfterLast('.'), "\"$words\"", *spans.toTypedArray()).joinToString(" ")
    }

    /** The nodes with words after the "Example" heading, to the end of the screen. */
    private fun content(): List<AccessibilityNodeInfo> {
        val nodes = all()
        val heading = nodes.indexOfFirst { it.name() == "Example" }
        assertTrue("the Example heading", heading >= 0)
        return nodes.drop(heading + 1).filter { it.name().isNotEmpty() || !it.text.isNullOrEmpty() }
    }

    @Test
    fun eachTextIsItsWordsAndNothingOfItsStyle() {
        for ((slug, example) in examples) {
            open(slug)
            assertEquals(slug, example.texts.map { "View \"$it\"" }, content().map { line(it) })
            for (n in content()) {
                assertEquals("$slug state", "", n.stateDescription?.toString().orEmpty())
                assertEquals("$slug hint", "", n.hintText?.toString().orEmpty())
                assertEquals("$slug tooltip", "", n.tooltipText?.toString().orEmpty())
                assertEquals("$slug role", "", n.extras.getCharSequence("AccessibilityNodeInfo.roleDescription")?.toString().orEmpty())
            }
        }
    }

    @Test
    fun theControlANativeTextKeepsItsStrikethrough() {
        open("bad-line-through")
        lateinit var view: TextView
        inst.runOnMainSync {
            val activity = ActivityLifecycleMonitorRegistry.getInstance().getActivitiesInStage(Stage.RESUMED).single()
            view = TextView(activity).apply {
                val styled = SpannableString("\$20 \$15")
                styled.setSpan(StrikethroughSpan(), 0, 3, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
                setText(styled, TextView.BufferType.SPANNABLE)
                textSize = 24f
            }
            activity.addContentView(view, ViewGroup.LayoutParams(-2, -2))
        }
        val end = System.currentTimeMillis() + 10_000
        var found: List<String> = emptyList()
        while (found.isEmpty() && System.currentTimeMillis() < end) {
            Thread.sleep(250)
            found = all().filter { it.type() == "android.widget.TextView" }.map { line(it) }
        }
        assertEquals(listOf("TextView \"\$20 \$15\" StrikethroughSpan[0-3]"), found)
    }

    /**
     * L4. TalkBack focus moved to each text of each example, in order;
     * tool/talkback.py reads what TalkBack says. Skips unless TalkBack is
     * running.
     */
    @Test
    fun talkBackWalk() {
        talkBackWalk(
            examples.map { (slug, example) ->
                slug to example.texts.mapIndexed { i, text ->
                    Stop("s19-$slug-${i + 1}") { all().single { it.name() == text } }
                }
            },
            open = { slug -> open(slug) },
            dwellMillis = { 5_000 },
        )
    }
}
