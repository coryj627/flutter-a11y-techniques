"""Tests of tool/python_tests.py, on small folders of tests made for them."""
import contextlib
import io
import os
import subprocess
import sys
import tempfile
import textwrap
import unittest

import python_tests

HERE = os.path.dirname(os.path.abspath(__file__))
GOOD = """
    import unittest
    class A(unittest.TestCase):
        def test_one(self): pass
        def test_two(self): pass
    class B(unittest.TestCase):
        @unittest.skip("no")
        def test_skipped(self): pass
"""


class RunTest(unittest.TestCase):
    def run_on(self, **modules):
        """(exit code, output) of the tool on a folder of `modules`, in a process of its own."""
        with tempfile.TemporaryDirectory() as folder:
            for name, code in modules.items():
                with open(os.path.join(folder, name + ".py"), "w") as file:
                    file.write(textwrap.dedent(code))
            done = subprocess.run(
                [sys.executable, "-c", f"import sys, python_tests; sys.exit(python_tests.main({folder!r}, 2))"],
                cwd=HERE,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                universal_newlines=True,
            )
            return done.returncode, done.stdout

    def test_all_pass(self):
        code, output = self.run_on(test_good=GOOD, test_voiceover_web_x01=GOOD, test_evidence=GOOD)
        self.assertEqual(code, 0, output)
        self.assertIn("Ran 9 of 9 tests", output)
        self.assertIn("3 skipped", output)

    def test_a_failure_fails_and_is_shown(self):
        for name in ("test_bad", "test_voiceover_web_x01", "test_device_lock"):
            with self.subTest(name):
                bad = "import unittest\nclass C(unittest.TestCase):\n    def test_no(self): self.assertEqual(1, 2)\n"
                code, output = self.run_on(test_good=GOOD, **{name: bad})
                self.assertEqual(code, 1, output)
                self.assertIn(f"FAILED: {name}.C", output)
                self.assertIn("AssertionError: 1 != 2", output)

    def test_a_process_that_ends_early_with_0_fails(self):
        early = "import os, unittest\nclass C(unittest.TestCase):\n    def test_no(self): os._exit(0)\n"
        code, output = self.run_on(test_good=GOOD, test_early=early)
        self.assertEqual(code, 1, output)
        self.assertIn("Not every test ran.", output)

    def test_a_module_that_does_not_load_fails(self):
        code, output = self.run_on(test_good=GOOD, test_broken="import no_such_module\n")
        self.assertNotEqual(code, 0, output)
        self.assertIn("no_such_module", output)

    def test_no_tests_fails(self):
        self.assertEqual(self.run_on(other="x = 1\n")[0], 1)


class EveryTestIsRunTest(unittest.TestCase):
    def test_the_parts_hold_every_test_of_this_folder_once(self):
        with contextlib.redirect_stderr(io.StringIO()):
            classes = python_tests.found(HERE)
        one, rest = python_tests.parts(classes)
        names = [name for part, _ in one + rest for name in part]
        self.assertEqual(len(names), len(set(names)))
        ran = []
        for name in names:
            ran += [name] if name.count(".") == 2 else [f"{name}.{test}" for test in classes[name]]
        self.assertEqual(sorted(ran), sorted(f"{name}.{test}" for name, tests in classes.items() for test in tests))
        self.assertEqual(sum(count for _, count in one + rest), len(ran))
        self.assertEqual({name.split(".")[0] for name in one[0][0]}, set(python_tests.ONE_LANE))


if __name__ == "__main__":
    unittest.main()
