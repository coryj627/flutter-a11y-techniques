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
                path = os.path.join(folder, *name.split("__in__")) + ".py"
                os.makedirs(os.path.dirname(path), exist_ok=True)
                with open(path, "w") as file:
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
        self.assertIn("Started 9 of 9 tests", output)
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
        self.assertIn("Not run: test_early.C.test_no", output)

    def test_a_skip_in_the_set_up_passes_and_is_counted(self):
        # As GuidepupLogsOneRead (test_voiceover_web_f05) where web_tests/ is not installed.
        skip = """
            import unittest
            {module}
            class C(unittest.TestCase):
                @classmethod
                def setUpClass(cls): {body}
                def test_one(self): pass
                def test_two(self): pass
        """
        in_class = skip.format(module="", body='raise unittest.SkipTest("not installed")')
        in_module = skip.format(module='def setUpModule(): raise unittest.SkipTest("not installed")', body="pass")
        for code in (in_class, in_module):
            for name in ("test_plain", "test_voiceover_web_x01"):
                with self.subTest(name, code=code):
                    status, output = self.run_on(test_good=GOOD, **{name: code})
                    self.assertEqual(status, 0, output)
                    self.assertIn("Started 3 of 5 tests", output)
                    self.assertIn("3 skipped", output)

    def test_an_error_in_the_set_up_fails(self):
        error = """
            import unittest
            class C(unittest.TestCase):
                @classmethod
                def setUpClass(cls): 1 / 0
                def test_no(self): pass
        """
        code, output = self.run_on(test_good=GOOD, test_error=error)
        self.assertEqual(code, 1, output)
        self.assertIn("ZeroDivisionError", output)

    def test_a_module_that_does_not_load_fails(self):
        code, output = self.run_on(test_good=GOOD, test_broken="import no_such_module\n")
        self.assertNotEqual(code, 0, output)
        self.assertIn("no_such_module", output)

    def test_load_tests_is_refused_in_a_module_and_in_a_package(self):
        # The test made by load_tests fails; one made from its name would pass.
        case = """
            import unittest
            class C(unittest.TestCase):
                wrong = False
                def test_it(self): self.assertFalse(self.wrong)
        """
        hook = """
            def load_tests(loader, tests, pattern):
                made = C("test_it")
                made.wrong = True
                return unittest.TestSuite([made])
        """
        folders = {
            "test_made": {"test_made": case + hook},
            "package": {
                "package__in____init__": "from package.test_made import C, unittest\n" + textwrap.dedent(hook),
                "package__in__test_made": case,
            },
            "package.test_made": {"package__in____init__": "", "package__in__test_made": case + hook},
        }
        for name, modules in folders.items():
            with self.subTest(name):
                code, output = self.run_on(test_good=GOOD, **modules)
                self.assertNotEqual(code, 0, output)
                self.assertIn(f"{name} has load_tests", output)

    def test_a_module_in_a_package_runs(self):
        code, output = self.run_on(test_good=GOOD, package__in____init__="", package__in__test_more=GOOD)
        self.assertEqual(code, 0, output)
        self.assertIn("Started 6 of 6 tests", output)

    def test_no_tests_fails(self):
        self.assertEqual(self.run_on(other="x = 1\n")[0], 1)


class EveryTestIsRunTest(unittest.TestCase):
    def test_the_parts_hold_every_test_of_this_folder_once(self):
        with contextlib.redirect_stderr(io.StringIO()):
            classes = python_tests.found(HERE)
        one, rest = python_tests.parts(classes)
        every = [f"{name}.{test}" for name, tests in classes.items() for test in tests]
        self.assertEqual(sorted(test for _, tests in one + rest for test in tests), sorted(every))
        for names, tests in one + rest:
            for test in tests:
                self.assertTrue(any(f"{test}.".startswith(f"{name}.") for name in names), test)
        self.assertEqual({name.split(".")[0] for name in one[0][0]}, set(python_tests.ONE_LANE))


if __name__ == "__main__":
    unittest.main()
