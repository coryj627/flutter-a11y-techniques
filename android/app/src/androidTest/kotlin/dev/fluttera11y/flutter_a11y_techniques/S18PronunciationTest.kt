// L3 (tree) and L4 (TalkBack walk) for S18 Pronunciation on Android. Spec:
// docs/specs/S18-pronunciation.md.
//
// A part marked with TextSpan(spellOut: true) reaches Android as a TtsSpan
// of type verbatim over its range of the node's content description. That
// shows what TalkBack is given, not how it sounds: what TalkBack then gave
// the speech engine, and the sound the engine made of it, was measured in
// docs/evidence/probes/s18/, with an engine that records.
package dev.fluttera11y.flutter_a11y_techniques

import android.text.Spanned
import android.text.style.TtsSpan
import android.view.accessibility.AccessibilityNodeInfo
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.uiautomator.By
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

private const val CODE = "Your code is 2525."
private const val TILE = "Payment card\nEnding in 2525"

@RunWith(AndroidJUnit4::class)
class S18PronunciationTest : TechniqueTest("S18") {
    private fun open(slug: String) = openExample(slug, By.desc(s18Titles.getValue(slug)), settleMillis = 300)

    /** Every node of the active window, in tree order. */
    private fun tree(): List<AccessibilityNodeInfo> {
        val out = mutableListOf<AccessibilityNodeInfo>()
        fun walk(n: AccessibilityNodeInfo?) {
            if (n == null) return
            out.add(n)
            for (i in 0 until n.childCount) walk(n.getChild(i))
        }
        walk(automation.rootInActiveWindow)
        return out
    }

    /** The TtsSpans of [n]'s content description, as "verbatim[13-17]", by where they start. */
    private fun marks(n: AccessibilityNodeInfo): List<String> {
        val d = n.contentDescription as? Spanned ?: return emptyList()
        return d.getSpans(0, d.length, TtsSpan::class.java).sortedBy { d.getSpanStart(it) }
            .map { "${it.type.substringAfterLast('.')}[${d.getSpanStart(it)}-${d.getSpanEnd(it)}]" }
    }

    /**
     * The nodes with a name after the "Example" heading, to the end of the
     * screen: class, name, whether it can be clicked, and its marks.
     */
    private fun exampleNodes(): List<String> {
        scrollToEnd()
        val all = tree()
        val start = all.indexOfFirst { it.name() == "Example" }
        assertTrue("the Example heading", start >= 0)
        return all.drop(start + 1).filter { it.name().isNotEmpty() }.map { n ->
            (listOf(n.type().substringAfterLast('.'), "\"${n.name()}\"") +
                listOfNotNull("clickable".takeIf { n.isClickable }) + marks(n)).joinToString(" ")
        }
    }

    @Test
    fun goodSpelledCodeIsMarkedOverTheCodeAlone() {
        open("good-spelled-code")
        assertEquals(listOf("View \"$CODE\" verbatim[13-17]"), exampleNodes())
    }

    @Test
    fun goodCardTileIsOneTextWithTheDigitsMarked() {
        open("good-card-tile")
        assertEquals(listOf("View \"$TILE\" verbatim[23-27]"), exampleNodes())
    }

    @Test
    fun goodPronunciationIsInTheText() {
        open("good-pronunciation")
        assertEquals(listOf("View \"Bass (pronounced “base”) workshop\""), exampleNodes())
    }

    @Test
    fun badUnmarkedHasTheSameWordsAndNoMark() {
        open("bad-unmarked")
        assertEquals(listOf("View \"$CODE\""), exampleNodes())
    }

    @Test
    fun badRespelledIsGivenTheRespellingAndNotTheWord() {
        open("bad-respelled")
        assertEquals(listOf("View \"The file is in Jason format.\""), exampleNodes())
    }

    @Test
    fun badAmbiguousHasNoPronunciation() {
        open("bad-ambiguous")
        assertEquals(listOf("View \"Bass workshop\""), exampleNodes())
    }

    /**
     * L4. TalkBack focus moved to each example's text; tool/talkback.py
     * reads what TalkBack says, in words: good-spelled-code and bad-unmarked
     * say the same ones. Skips unless TalkBack is running.
     */
    @Test
    fun talkBackWalk() {
        val walk = s18Texts.map { (slug, text) ->
            slug to listOf(Stop("s18-$slug-text") { all().single { it.name() == text } })
        }
        talkBackWalk(walk, open = { slug -> open(slug); scrollToEnd() }, dwellMillis = { 5_000 })
    }
}

/** Each example's title, as the app shows it in the app bar. */
private val s18Titles = mapOf(
    "good-spelled-code" to "Code read by character",
    "good-card-tile" to "Card number in a list tile",
    "good-pronunciation" to "Pronunciation after the word",
    "bad-unmarked" to "Code not marked",
    "bad-respelled" to "Word respelled for speech",
    "bad-ambiguous" to "Pronunciation not given",
)

/** Each example's one text, as Android is given it. */
private val s18Texts = listOf(
    "good-spelled-code" to CODE,
    "good-card-tile" to TILE,
    "good-pronunciation" to "Bass (pronounced “base”) workshop",
    "bad-unmarked" to CODE,
    "bad-respelled" to "The file is in Jason format.",
    "bad-ambiguous" to "Bass workshop",
)
