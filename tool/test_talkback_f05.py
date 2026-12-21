"""F05's TalkBack rows (tool/techniques/f05_redundant_entry.py) through
tool/talkback.py's judge: every row is a whole utterance, so a filled field
read with its label (FL-015 fixed), a name inside other speech, or a missing
part does not pass; and the bad example's empty field is not the good
example's filled one."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import talkback as tb  # noqa: E402

HINT = "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"
TITLE = "Step 2 of 2: Confirm your return"
COUNT = "Changes: 12"


def problems(ident, fragments):
    return tb.problems(ident, fragments)


class F05Rows(unittest.TestCase):
    def test_f05_is_strict_and_every_row_is_whole(self):
        self.assertIn("F05", tb.STRICT)
        rows = {k: v for k, v in tb.EXPECT.items() if k.startswith("f05-")}
        self.assertEqual(len(rows), 10)
        for ident, (must, _) in rows.items():
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)

    def test_the_recorded_speech_passes(self):
        # As the first recording heard them (docs/evidence/F05/talkback-android.md).
        self.assertEqual(problems("f05-good-steps-confirm-order", ["ORD-0042", "Edit box", HINT]), [])
        self.assertEqual(problems("f05-bad-asks-again-confirm-order", ["Order number", "Edit box", HINT]), [])
        self.assertEqual(problems("f05-good-same-as-shipping-bill-street", ["12 Test Lane", "Edit box", HINT]), [])
        self.assertEqual(problems("f05-good-same-as-shipping-same-ticked", ["checked"]), [])

    def test_the_label_spoken_on_a_filled_field_fails(self):
        # Written to fail when FL-015 is fixed.
        self.assertNotEqual(problems("f05-good-steps-confirm-order",
                                     ["Order number", "ORD-0042", "Edit box", HINT]), [])
        self.assertNotEqual(problems("f05-good-same-as-shipping-bill-street",
                                     ["Billing street address", "12 Test Lane", "Edit box", HINT]), [])

    def test_the_bad_and_good_fields_are_not_each_other(self):
        self.assertNotEqual(problems("f05-good-steps-confirm-order", ["Order number", "Edit box", HINT]), [])
        self.assertNotEqual(problems("f05-bad-asks-again-confirm-order", ["ORD-0042", "Edit box", HINT]), [])

    def test_parts_missing_or_inside_other_speech_fail(self):
        self.assertNotEqual(problems("f05-good-steps-confirm-order", ["ORD-0042", "Edit box"]), [])
        self.assertNotEqual(problems("f05-good-steps-confirm-order", [TITLE, "ORD-0042", "Edit box", HINT]), [])
        self.assertNotEqual(problems("f05-good-same-as-shipping-count", ["Changes: 12 Changes: 12"]), [])
        # Speech left over from typing, or a reading cut by the press, fails.
        self.assertNotEqual(problems("f05-good-same-as-shipping-same",
                                     [COUNT, "keyboard hidden", "Billing address same as shipping address"]), [])
        self.assertNotEqual(problems("f05-good-same-as-shipping-same-ticked",
                                     ["Check box", "Double-tap to toggle", "checked"]), [])
        self.assertNotEqual(problems("f05-good-same-as-shipping-same-ticked", ["not checked"]), [])


if __name__ == "__main__":
    unittest.main()
