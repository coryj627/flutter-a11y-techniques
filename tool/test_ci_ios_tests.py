"""Tests for tool/ci_ios_tests.py."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "ci_ios_tests.py"
sys.path.insert(0, str(SCRIPT.parent))

import ci_ios_tests  # noqa: E402


def class_names(count):
    """`count` class names whose name order is their number order."""
    return [f"C{number:03d}UITests" for number in range(count)]


def enumeration(tests, errors=(), disabled=()):
    """xcodebuild's flat JSON test enumeration of `tests`, (class, test)
    pairs, as -enumerate-tests writes it."""
    return {"errors": list(errors), "values": [{
        "testPlan": "Runner",
        "enabledTests": [{"identifier": f"RunnerUITests/{c}/{t}"} for c, t in tests],
        "disabledTests": [{"identifier": d} for d in disabled]}]}


def tests_of(classes, per_class=2):
    return [(c, f"test{n}()") for c in classes for n in range(per_class)]


def results(tests, bundle="RunnerUITests", outcome="Passed", outcomes=None, messages=None):
    """xcresulttool's test results for a run of `tests`, each with result
    `outcome` unless `outcomes` gives one for its (class, test) pair: one
    result, or a list of them for a test that ran more than once.
    `messages` gives the failure messages of a pair."""
    suites = {}
    for c, t in tests:
        given = (outcomes or {}).get((c, t), outcome)
        for result in given if isinstance(given, list) else [given]:
            case = {"name": t, "nodeIdentifier": f"{c}/{t}", "nodeType": "Test Case",
                    "result": result}
            if (c, t) in (messages or {}):
                case["children"] = [{"name": m, "nodeType": "Failure Message"}
                                    for m in messages[c, t]]
            suites.setdefault(c, []).append(case)
    return {"devices": [], "testPlanConfigurations": [], "testNodes": [{
        "name": "Runner", "nodeType": "Test Plan", "result": outcome, "children": [{
            "name": bundle, "nodeType": "UI test bundle", "result": outcome, "children": [
                {"name": c, "nodeType": "Test Suite", "result": outcome, "children": cases}
                for c, cases in suites.items()]}]}]}


class Base(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.folder = Path(folder.name)

    def write(self, name, data):
        path = self.folder / name
        path.write_text(data if isinstance(data, str) else json.dumps(data))
        return str(path)

    def run_script(self, *args):
        result = subprocess.run([sys.executable, str(SCRIPT), *args],
                                capture_output=True, text=True, timeout=30)
        return result.returncode, result.stdout, result.stderr

    def listed(self, data, shard=None, shards=None):
        args = ["classes", self.write("tests.json", data)]
        if shard is not None:
            args += ["--shard", shard]
        if shards is not None:
            args += ["--shards", shards]
        code, out, err = self.run_script(*args)
        return code, out.split(), err


class ClassesTest(Base):
    def assert_split(self, names, shards):
        """Every shard of `shards` lists its classes; together they are the
        whole list, each class in exactly one shard, sizes within one."""
        data = enumeration(tests_of(reversed(names)))
        parts = []
        for shard in range(1, shards + 1):
            code, listed, err = self.listed(data, str(shard), str(shards))
            self.assertEqual(code, 0, err)
            parts.append(listed)
        everything = [name for part in parts for name in part]
        self.assertEqual(sorted(everything), sorted(names), parts)
        self.assertEqual(len(everything), len(set(everything)), parts)
        self.assertLessEqual(max(map(len, parts)) - min(map(len, parts)), 1, parts)
        for part in parts:
            self.assertEqual(part, sorted(part))
        return parts

    def test_takes_the_classes_in_turn_in_name_order(self):
        names = class_names(7)
        self.assertEqual(self.assert_split(names, 3),
                         [[names[0], names[3], names[6]],
                          [names[1], names[4]],
                          [names[2], names[5]]])

    def test_the_default_is_one_shard_of_every_class(self):
        names = class_names(5)
        data = enumeration(tests_of(names))
        self.assertEqual(self.listed(data)[:2], (0, names))
        self.assertEqual(self.listed(data, "1", "1")[:2], (0, names))

    def test_the_shards_hold_every_class_once_for_any_count(self):
        for count in (1, 2, 3, 4, 5, 7, 13, 51):
            for shards in (1, 2, 3, 4, 5):
                if shards <= count:
                    with self.subTest(classes=count, shards=shards):
                        self.assert_split(class_names(count), shards)

    def test_a_new_class_moves_only_the_classes_after_it(self):
        names = [f"C{number:02d}UITests" for number in range(0, 20, 2)]
        before = self.assert_split(names, 4)
        after = self.assert_split(sorted(names + ["C09UITests"]), 4)
        old, new = ({name: shard for shard, part in enumerate(parts) for name in part}
                    for parts in (before, after))
        self.assertEqual([n for n in names if old[n] != new[n]],
                         [n for n in names if n > "C09UITests"])

    def test_says_how_many_classes_and_tests_the_shard_has(self):
        data = enumeration(tests_of(class_names(5), per_class=3))
        code, listed, err = self.listed(data, "2", "2")
        self.assertEqual(code, 0, err)
        self.assertIn("shard 2 of 2: 2 of the 5 test classes, 6 of the 15 tests", err)

    def test_a_class_is_listed_once_however_many_tests_it_has(self):
        data = enumeration([("C01UITests", "testA()"), ("C01UITests", "testB()"),
                            ("C02UITests", "testA()")])
        self.assertEqual(self.listed(data)[:2], (0, ["C01UITests", "C02UITests"]))

    def test_names_the_tests_the_test_plan_disables(self):
        data = enumeration(tests_of(class_names(2)),
                           disabled=["RunnerUITests/C009UITests/testOff()"])
        code, listed, err = self.listed(data)
        self.assertEqual(code, 0, err)
        self.assertIn("disabled in the test plan, so not run: "
                      "RunnerUITests/C009UITests/testOff()", err)

    def test_refuses_a_shard_that_is_not_one_of_the_shards(self):
        data = enumeration(tests_of(class_names(5)))
        for shard, shards in (("0", "3"), ("4", "3"), ("2", "1"), ("1", "0"), ("x", "3"),
                              ("1", ""), ("", "3"), ("-1", "3"), ("01", "3"), ("1", "1000")):
            with self.subTest(shard=shard, shards=shards):
                code, listed, err = self.listed(data, shard, shards)
                self.assertEqual((code, listed), (1, []))
                self.assertIn("must be whole numbers from 1 to 999", err)
                self.assertIn(f"--shard '{shard}', --shards '{shards}'", err)

    def test_refuses_a_shard_with_no_class(self):
        data = enumeration(tests_of(class_names(2)))
        code, listed, err = self.listed(data, "3", "3")
        self.assertEqual((code, listed), (1, []))
        self.assertIn("shard 3 of 3 has no class: there are only 2 test classes", err)

    def test_fails_when_xcodebuild_could_not_list_the_tests(self):
        # What a destination that is not a concrete device gives, with
        # xcodebuild's exit code 0.
        data = {"errors": ["Cannot test target “RunnerUITests” on “Any iOS Simulator "
                           "Device”: Tests must be run on a concrete device"],
                "values": [{"disabledTests": [], "enabledTests": [{"identifier": "RunnerUITests"}],
                            "testPlan": "Runner"}]}
        code, listed, err = self.listed(data)
        self.assertEqual((code, listed), (1, []))
        self.assertIn("xcodebuild could not list the tests: Cannot test target", err)

    def test_fails_when_the_enumeration_does_not_list_single_tests(self):
        for identifier in ("RunnerUITests", "RunnerUITests/C01UITests",
                           "RunnerTests/C01Tests/testA()", "RunnerUITests/C01UITests/a/b"):
            with self.subTest(identifier=identifier):
                data = {"errors": [], "values": [{"enabledTests": [
                    {"identifier": "RunnerUITests/C00UITests/testA()"},
                    {"identifier": identifier}]}]}
                code, listed, err = self.listed(data)
                self.assertEqual((code, listed), (1, []))
                self.assertIn(f"lists '{identifier}', not one test of RunnerUITests", err)

    def test_fails_when_there_are_no_tests(self):
        for data in (enumeration([]), {"errors": [], "values": []}):
            with self.subTest(data=data):
                code, listed, err = self.listed(data)
                self.assertEqual((code, listed), (1, []))
                self.assertIn("lists no test of RunnerUITests", err)

    def test_fails_on_an_enumeration_it_cannot_read(self):
        for text, message in (("{not json", "is not JSON"), ("[]", "has no list of values"),
                              ('{"errors": []}', "has no list of values")):
            with self.subTest(text=text):
                code, listed, err = self.listed(text)
                self.assertEqual((code, listed), (1, []))
                self.assertIn(message, err)
        code, out, err = self.run_script("classes", str(self.folder / "gone.json"))
        self.assertEqual(code, 1)
        self.assertIn("gone.json", err)


class CheckTest(Base):
    def setUp(self):
        super().setUp()
        self.names = class_names(4)
        self.tests = tests_of(self.names, per_class=3)
        self.mine = [pair for pair in self.tests if pair[0] in (self.names[1], self.names[3])]

    def check(self, ran, shard="2", shards="2", data=None):
        return self.run_script(
            "check", self.write("tests.json", enumeration(self.tests)),
            self.write("results.json", ran if data is None else data),
            "--shard", shard, "--shards", shards)

    def test_passes_when_every_test_of_the_shard_ran(self):
        for outcome in ("Passed", "Failed", "Expected Failure"):
            with self.subTest(outcome=outcome):
                code, out, err = self.check(results(self.mine, outcome=outcome))
                self.assertEqual(code, 0, out + err)
                self.assertIn("6 of the shard's 6 tests ran, in 2 classes: 6 executed", out)

    # A skipped test is in the results, but checked nothing.

    def test_fails_when_every_test_of_the_shard_was_skipped(self):
        code, out, err = self.check(results(self.mine, outcome="Skipped"))
        self.assertEqual(code, 1)
        self.assertIn("0 executed (0 of them failed), 6 skipped or with no result", out)
        self.assertIn("::error::ci_ios_tests: every test was skipped or has no result, so nothing "
                      f"was checked, in {self.names[1]}, {self.names[3]}", out)
        self.assertNotIn("did not run", out)

    def test_fails_when_every_test_of_one_class_was_skipped(self):
        skipped = {pair: "Skipped" for pair in self.mine if pair[0] == self.names[3]}
        code, out, err = self.check(results(self.mine, outcomes=skipped))
        self.assertEqual(code, 1)
        self.assertIn("every test was skipped or has no result, so nothing was checked, in "
                      f"{self.names[3]}", out)
        self.assertNotIn(self.names[1] + ",", out.split("every test was skipped")[1])

    def test_a_skipped_test_in_a_class_that_ran_others_is_allowed(self):
        # As most classes' VoiceOver test is, before Xcode 27.
        skipped = {(c, "test2()"): "Skipped" for c in (self.names[1], self.names[3])}
        code, out, err = self.check(results(self.mine, outcomes=skipped))
        self.assertEqual(code, 0, out + err)
        self.assertIn("4 executed (0 of them failed), 2 skipped or with no result", out)

    def test_a_failed_test_counts_as_run_not_missing(self):
        failed = {(self.names[1], "test0()"): "Failed",
                  (self.names[3], "test0()"): "Failed", (self.names[3], "test1()"): "Skipped",
                  (self.names[3], "test2()"): "Skipped"}
        code, out, err = self.check(results(self.mine, outcomes=failed))
        self.assertEqual(code, 0, out + err)
        self.assertIn("6 of the shard's 6 tests ran, in 2 classes: 4 executed "
                      "(2 of them failed), 2 skipped or with no result", out)
        self.assertNotIn("did not run", out)

    def test_a_test_with_no_result_is_not_executed(self):
        unknown = {pair: "unknown" for pair in self.mine if pair[0] == self.names[1]}
        code, out, err = self.check(results(self.mine, outcomes=unknown))
        self.assertEqual(code, 1)
        self.assertIn("3 executed (0 of them failed), 3 skipped or with no result", out)
        self.assertIn(f"so nothing was checked, in {self.names[1]}", out)

    def test_a_test_skipped_once_and_then_run_counts_as_executed(self):
        retried = {pair: ["Skipped", "Passed"] for pair in self.mine}
        code, out, err = self.check(results(self.mine, outcome="Skipped", outcomes=retried))
        self.assertEqual(code, 0, out + err)
        self.assertIn("6 executed", out)

    def test_fails_when_a_test_of_the_shard_did_not_run(self):
        code, out, err = self.check(results(self.mine[1:]))
        self.assertEqual(code, 1)
        self.assertIn("::error::ci_ios_tests: 1 of the shard's 6 tests did not run: "
                      f"{self.names[1]}/test0()", out)

    def test_fails_when_a_class_of_the_shard_did_not_run(self):
        ran = [pair for pair in self.mine if pair[0] != self.names[3]]
        code, out, err = self.check(results(ran))
        self.assertEqual(code, 1)
        self.assertIn(f"no test ran in {self.names[3]}", out)
        self.assertIn("3 of the shard's 6 tests did not run", out)

    def test_fails_when_a_test_outside_the_shard_ran(self):
        code, out, err = self.check(results(self.mine + [(self.names[0], "test0()")]))
        self.assertEqual(code, 1)
        self.assertIn(f"1 tests outside the shard's classes ran: {self.names[0]}/test0()", out)

    def test_fails_when_a_test_the_enumeration_did_not_list_ran(self):
        code, out, err = self.check(results(self.mine + [("Z99UITests", "testNew()")]))
        self.assertEqual(code, 1)
        self.assertIn("tests outside the shard's classes ran: Z99UITests/testNew()", out)

    def test_fails_when_a_test_of_another_bundle_ran(self):
        data = results(self.mine)
        data["testNodes"][0]["children"].append(
            results([("RunnerTests", "testA()")], bundle="RunnerTests")["testNodes"][0]["children"][0])
        code, out, err = self.check(None, data=data)
        self.assertEqual(code, 1)
        self.assertIn("tests outside RunnerUITests ran: RunnerTests/RunnerTests/testA()", out)

    def test_fails_when_nothing_ran(self):
        code, out, err = self.check(None, data={"testNodes": []})
        self.assertEqual(code, 1)
        self.assertIn("6 of the shard's 6 tests did not run", out)

    def test_fails_on_results_it_cannot_read(self):
        for data, message in (("{not json", "are not JSON"), ({"devices": []}, "no list of test nodes")):
            with self.subTest(data=data):
                code, out, err = self.check(None, data=data)
                self.assertEqual(code, 1)
                self.assertIn(message, err)

    def test_one_shard_of_one_needs_every_test(self):
        code, out, err = self.check(results(self.tests), shard="1", shards="1")
        self.assertEqual(code, 0, out + err)
        code, out, err = self.check(results(self.mine), shard="1", shards="1")
        self.assertEqual(code, 1)


class RetryTest(Base):
    """Which test is run again: the only failed one, or none."""

    def setUp(self):
        super().setUp()
        self.names = class_names(4)
        self.tests = tests_of(self.names, per_class=3)
        self.mine = [pair for pair in self.tests if pair[0] in (self.names[1], self.names[3])]
        self.failed = (self.names[3], "test1()")

    def retry(self, ran=None, ended="65", shard="2", shards="2", data=None, tests=None):
        ran = self.mine if ran is None else ran
        if data is None:
            data = results(ran, outcomes={self.failed: "Failed"})
        return self.run_script(
            "retry", self.write("tests.json", tests or enumeration(self.tests)),
            self.write("results.json", data), "--ended", ended,
            "--shard", shard, "--shards", shards)

    def assert_none(self, given, reason):
        """No name is printed, and one line says why."""
        code, out, err = given
        self.assertEqual((code, out), (1, ""), err)
        self.assertEqual(len(err.splitlines()), 1, err)
        self.assertIn("::error::ci_ios_tests: no test is run again: ", err)
        self.assertIn(reason, err)

    def test_gives_the_only_failed_test_as_only_testing_names_it(self):
        self.assertEqual(self.retry(), (0, f"{self.names[3]}/test1\n", ""))

    def test_skips_and_expected_failures_beside_it_are_no_failures(self):
        data = results(self.mine, outcomes={
            self.failed: "Failed", (self.names[1], "test2()"): "Skipped",
            (self.names[3], "test2()"): "Expected Failure"},
            messages={(self.names[1], "test2()"): ["Test skipped"]})
        self.assertEqual(self.retry(data=data), (0, f"{self.names[3]}/test1\n", ""))

    def test_none_when_xcodebuild_did_not_end_with_65(self):
        for ended in ("0", "1", "64", "66", "70", "134"):
            with self.subTest(ended=ended):
                self.assert_none(self.retry(ended=ended),
                                 f"xcodebuild ended with {ended}, not with 65")

    def test_none_when_more_than_one_test_failed(self):
        for other in ((self.names[3], "test2()"), (self.names[1], "test1()")):
            with self.subTest(other=other):
                self.assert_none(
                    self.retry(data=results(
                        self.mine, outcomes={self.failed: "Failed", other: "Failed"})),
                    "2 tests failed, and only a single one is run again: " + ", ".join(
                        sorted(f"{c}/{t}" for c, t in (self.failed, other))))

    def test_none_when_no_test_failed(self):
        self.assert_none(self.retry(data=results(self.mine)), "no test failed in the results")

    def test_none_when_the_check_finds_a_problem(self):
        self.assert_none(self.retry(ran=self.mine[1:]),
                         f"1 of the shard's 6 tests did not run: {self.names[1]}/test0()")
        self.assert_none(self.retry(ran=self.mine + [(self.names[0], "test0()")]),
                         "1 tests outside the shard's classes ran")
        skipped = {pair: "Skipped" for pair in self.mine if pair[0] == self.names[1]}
        self.assert_none(
            self.retry(data=results(self.mine, outcomes={self.failed: "Failed", **skipped})),
            f"nothing was checked, in {self.names[1]}")

    def test_none_when_another_test_has_no_result(self):
        data = results(self.mine, outcomes={self.failed: "Failed",
                                            (self.names[1], "test0()"): "unknown"})
        self.assert_none(self.retry(data=data), f"tests with no result: {self.names[1]}/test0()")

    # The second run would run neither of these again.

    def test_none_when_a_failure_belongs_to_no_test(self):
        # In the class before the failed test's, and after the failed test.
        for suite in (0, 1):
            with self.subTest(suite=suite):
                data = results(self.mine, outcomes={self.failed: "Failed"})
                suites = data["testNodes"][0]["children"][0]["children"]
                suites[suite]["children"].append({"name": "tearDown failed\n::warning::no",
                                                  "nodeType": "Failure Message"})
                self.assert_none(self.retry(data=data),
                                 "a failure that is no test's: tearDown failed%0A::warning::no")

    def test_none_when_a_class_failed_with_no_failed_test(self):
        # The class before the failed test's, and the one after it.
        for failed, other in ((self.failed, self.names[1]),
                              ((self.names[1], "test1()"), self.names[3])):
            with self.subTest(other=other):
                data = results(self.mine, outcomes={failed: "Failed"})
                plan = data["testNodes"][0]
                bundle = plan["children"][0]
                for node in (plan, bundle, *bundle["children"]):
                    node["result"] = "Failed"
                self.assert_none(self.retry(data=data),
                                 f"no test's: {other} failed, with no failed test in it")

    def test_none_when_the_name_is_not_a_plain_one(self):
        for name in ("test 1()", "test\n::warning::1()", "test-1()", "test1(size:)"):
            with self.subTest(name=name):
                pair = (self.names[3], name)
                self.assert_none(
                    self.retry(data=results(self.mine + [pair], outcomes={pair: "Failed"}),
                               tests=enumeration(self.tests + [pair])),
                    "-only-testing cannot be given the name")

    def test_none_on_input_it_cannot_use(self):
        self.assert_none(self.retry(data="{not json"), "the test results are not JSON")
        self.assert_none(self.retry(data={"devices": []}), "no list of test nodes")
        self.assert_none(self.retry(tests="[]"), "has no list of values")
        self.assert_none(self.retry(shard="3"), "must be whole numbers")


class RetriedTest(Base):
    """Whether the test that was run again passed."""

    TEST = "C03UITests/testTap"
    PAIR = ("C03UITests", "testTap()")
    OTHER = ("C03UITests", "testTapTwice()")

    def retried(self, retry, ended="0", messages=("the tap was lost", "a second"), test=TEST):
        first = results([self.OTHER, self.PAIR], outcomes={self.PAIR: "Failed"},
                        messages={self.PAIR: list(messages), self.OTHER: ["not this one"]})
        code, out, err = self.run_script(
            "retried", self.write("results.json", first), self.write("retry.json", retry),
            test, "--ended", ended)
        self.assertEqual(len((out + err).splitlines()), 1, out + err)
        return code, out + err

    def assert_not_passed(self, given, reason):
        code, said = given
        self.assertEqual(code, 1, said)
        self.assertTrue(said.startswith("::error"), said)
        self.assertIn(self.TEST, said)
        self.assertIn(reason, said)

    def test_a_test_that_passed_gives_a_warning_with_its_first_failure(self):
        for outcome in ("Passed", "Expected Failure"):
            with self.subTest(outcome=outcome):
                code, said = self.retried(results([self.PAIR], outcome=outcome))
                self.assertEqual(code, 0, said)
                self.assertTrue(said.startswith(
                    "::warning title=A failed iOS test passed when run again::"
                    f"{self.TEST} failed, and passed when it was run once more."), said)
                self.assertTrue(said.endswith("Its first failure: the tap was lost\n"), said)

    def test_a_failure_without_a_message_still_gives_the_warning(self):
        code, said = self.retried(results([self.PAIR]), messages=())
        self.assertEqual(code, 0, said)
        self.assertIn(f"::{self.TEST} failed, and passed", said)
        self.assertIn("(the results give no message)", said)

    def test_a_test_that_failed_again_failed_twice(self):
        again = results([self.PAIR], outcome="Failed", messages={self.PAIR: ["still lost"]})
        for ended in ("65", "0"):
            with self.subTest(ended=ended):
                given = self.retried(again, ended=ended)
                self.assert_not_passed(given, f"{self.TEST} failed twice")
                self.assertTrue(given[1].startswith("::error title=An iOS test failed twice::"),
                                given[1])
                self.assertIn("The first time: the tap was lost. The second time: still lost",
                              given[1])

    def test_a_second_run_that_does_not_show_a_pass_is_an_error(self):
        for retry, ended, reason in (
                ({"testNodes": []}, "0", "it did not run"),
                (results([self.OTHER]), "0", "other tests ran: C03UITests/testTapTwice()"),
                (results([self.OTHER, self.PAIR]), "0", "other tests ran: "),
                (results([self.OTHER, self.PAIR], outcomes={self.OTHER: "Skipped"}), "0",
                 "other tests ran: C03UITests/testTapTwice()"),
                (results([self.PAIR], bundle="RunnerTests"), "0", "other tests ran: RunnerTests/"),
                (results([self.PAIR], outcome="Skipped"), "0", "its result is 'Skipped'"),
                (results([self.PAIR], outcome="unknown"), "0", "its result is 'unknown'"),
                (results([self.PAIR], outcomes={self.PAIR: ["Passed", "Passed"]}), "0",
                 "it ran 2 times, not once"),
                (results([self.PAIR]), "65", "its result is 'Passed', but xcodebuild ended with 65"),
                (results([self.PAIR]), "70", "but xcodebuild ended with 70")):
            with self.subTest(reason=reason):
                given = self.retried(retry, ended=ended)
                self.assert_not_passed(given, reason)
                self.assertTrue(given[1].startswith(
                    "::error title=A failed iOS test did not pass::"), given[1])
                self.assertTrue(given[1].endswith("Its first failure: the tap was lost\n"),
                                given[1])

    def test_a_second_run_with_results_it_cannot_use_is_an_error(self):
        for retry, reason in (("{not json", "the test results are not JSON"),
                              ({"devices": []}, "no list of test nodes")):
            with self.subTest(reason=reason):
                self.assert_not_passed(self.retried(retry), reason)

    def test_a_test_that_did_not_fail_in_the_first_run_is_an_error(self):
        for test in ("C03UITests/testTapTwice", "C03UITests/testGone", ""):
            with self.subTest(test=test):
                code, said = self.retried(results([self.PAIR]), test=test)
                self.assertEqual(code, 1)
                self.assertIn(f"{test} is not a test that failed in the first run", said)

    def test_a_message_stays_in_its_line_whatever_is_in_it(self):
        text = "50% of it,\r\n::error::no\r::stop-commands::x\n%0A"
        code, said = self.retried(results([self.PAIR]), messages=[text])
        self.assertEqual(code, 0)
        self.assertTrue(said.endswith("Its first failure: 50%25 of it,%0D%0A::error::no%0D"
                                      "::stop-commands::x%0A%250A\n"), said)
        again = results([self.PAIR], outcome="Failed", messages={self.PAIR: [text]})
        self.assert_not_passed(self.retried(again, ended="65", messages=[text]),
                               "The second time: 50%25 of it,%0D%0A::error::no%0D")


class AnnotationTest(unittest.TestCase):
    def test_escapes_a_title_more_than_the_text(self):
        # What GitHub's own toolkit escapes in a command's data and in its
        # properties.
        self.assertEqual(ci_ios_tests.annotation("warning", "a%b:c,d\r\ne", title="a%b:c,d\r\ne"),
                         "::warning title=a%25b%3Ac%2Cd%0D%0Ae::a%25b:c,d%0D%0Ae")
        self.assertEqual(ci_ios_tests.annotation("error", "a"), "::error::a")


def runtime(major, minor):
    return f"com.apple.CoreSimulator.SimRuntime.iOS-{major}-{minor}"


def device(name, udid, available=True):
    return {"name": name, "udid": udid, "isAvailable": available, "state": "Shutdown"}


class SimulatorTest(Base):
    def pick(self, devices, sdk="26.5"):
        result = subprocess.run([sys.executable, str(SCRIPT), "simulator", sdk],
                                input=devices if isinstance(devices, str) else json.dumps(devices),
                                capture_output=True, text=True, timeout=30)
        return result.returncode, result.stdout.strip(), result.stderr

    def test_takes_an_iphone_on_the_newest_ios_the_sdk_can_run(self):
        devices = {"devices": {
            runtime(18, 6): [device("iPhone 16", "A")],
            runtime(26, 5): [device("iPhone 17 Pro", "B"), device("iPhone 17", "C"),
                             device("iPad Air", "D")],
            runtime(27, 0): [device("iPhone 18", "E")],
            "com.apple.CoreSimulator.SimRuntime.watchOS-26-0": [device("Apple Watch", "F")]}}
        code, udid, err = self.pick(devices, "26.5")
        self.assertEqual((code, udid), (0, "C"), err)
        self.assertIn("using simulator iPhone 17, iOS 26.5, C", err)
        self.assertEqual(self.pick(devices, "27.2")[1], "E")
        self.assertEqual(self.pick(devices, "26.4")[1], "A")

    def test_passes_over_a_runtime_with_no_iphone_and_unavailable_ones(self):
        devices = {"devices": {
            runtime(26, 0): [device("iPhone 17", "A")],
            runtime(26, 5): [device("iPad Pro", "B"), device("iPhone 17", "C", available=False)]}}
        self.assertEqual(self.pick(devices)[:2], (0, "A"))

    def test_fails_when_no_iphone_can_run(self):
        for devices in ({"devices": {runtime(27, 0): [device("iPhone 18", "A")]}},
                        {"devices": {}}):
            with self.subTest(devices=devices):
                code, udid, err = self.pick(devices)
                self.assertEqual((code, udid), (1, ""))
                self.assertIn("no iPhone simulator for an iOS that SDK 26.5 can run", err)

    def test_fails_on_input_it_cannot_use(self):
        for devices, sdk, message in (("{not json", "26.5", "is not JSON"),
                                      ({"runtimes": []}, "26.5", "has no devices"),
                                      ({"devices": {}}, "", "is not a simulator SDK version"),
                                      ({"devices": {}}, "iOS 26", "is not a simulator SDK version")):
            with self.subTest(devices=devices, sdk=sdk):
                code, udid, err = self.pick(devices, sdk)
                self.assertEqual((code, udid), (1, ""))
                self.assertIn(message, err)


if __name__ == "__main__":
    unittest.main()
