"""Tests for tool/ci_ios_tests.py."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parent / "ci_ios_tests.py"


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


def results(tests, bundle="RunnerUITests", outcome="Passed", outcomes=None):
    """xcresulttool's test results for a run of `tests`, each with result
    `outcome` unless `outcomes` gives one for its (class, test) pair: one
    result, or a list of them for a test that ran more than once."""
    suites = {}
    for c, t in tests:
        given = (outcomes or {}).get((c, t), outcome)
        for result in given if isinstance(given, list) else [given]:
            suites.setdefault(c, []).append(
                {"name": t, "nodeIdentifier": f"{c}/{t}", "nodeType": "Test Case",
                 "result": result})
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


# What Namespace's macOS Tahoe image has (nsc github base-image list).
TAHOE = ["/Applications/Xcode_16.4.app", "/Applications/Xcode_26.0.app",
         "/Applications/Xcode_26.0.1.app", "/Applications/Xcode_26.1.app",
         "/Applications/Xcode_26.1.1.app", "/Applications/Xcode_26.2.app",
         "/Applications/Xcode_26.3.app"]


class XcodeTest(Base):
    def pick(self, paths, major="26", want="26.6"):
        result = subprocess.run([sys.executable, str(SCRIPT), "xcode", major, "--want", want],
                                input="\n".join(paths) + "\n", capture_output=True, text=True,
                                timeout=30)
        return result.returncode, result.stdout.strip(), result.stderr

    def test_takes_the_newest_released_xcode_of_the_major(self):
        paths = TAHOE + ["/Applications/Xcode_26.6.app", "/Applications/Xcode_27.2.app",
                         "/Applications/Xcode_26.10.app/", "/Applications/Xcode.app"]
        code, path, err = self.pick(paths)
        self.assertEqual((code, path), (0, "/Applications/Xcode_26.10.app"), err)
        self.assertIn("using Xcode 26.10, /Applications/Xcode_26.10.app", err)
        self.assertNotIn("::warning::", err)

    def test_the_hosted_xcode_is_picked_with_no_warning(self):
        code, path, err = self.pick(TAHOE + ["/Applications/Xcode_26.6.app"])
        self.assertEqual((code, path), (0, "/Applications/Xcode_26.6.app"), err)
        self.assertNotIn("::warning::", err)

    def test_warns_when_the_newest_is_older_than_the_hosted_one(self):
        code, path, err = self.pick(TAHOE)
        self.assertEqual((code, path), (0, "/Applications/Xcode_26.3.app"), err)
        self.assertIn("::warning::ci_ios_tests: this image's newest Xcode 26 is 26.3, older than "
                      "the 26.6 the hosted runner has", err)

    def test_a_patch_release_is_newer_than_its_minor(self):
        code, path, err = self.pick(["/Applications/Xcode_26.1.app", "/Applications/Xcode_26.1.1.app"])
        self.assertEqual(path, "/Applications/Xcode_26.1.1.app", err)
        self.assertIn("using Xcode 26.1.1", err)

    def test_passes_over_betas_and_release_candidates(self):
        paths = ["/Applications/Xcode_26.3.app", "/Applications/Xcode_26.4-Beta.app",
                 "/Applications/Xcode_26.4_beta.app", "/Applications/Xcode_26.3-RC2.app"]
        self.assertEqual(self.pick(paths)[1], "/Applications/Xcode_26.3.app")

    def test_fails_with_no_released_xcode_of_the_major(self):
        for paths in (["/Applications/Xcode_27.2.app", "/Applications/Xcode_26.4-Beta.app"], []):
            with self.subTest(paths=paths):
                code, path, err = self.pick(paths)
                self.assertEqual((code, path), (1, ""))
                self.assertIn("::error::ci_ios_tests: no released Xcode 26", err)

    def test_fails_on_a_wanted_version_it_cannot_read(self):
        code, path, err = self.pick(TAHOE, want="latest")
        self.assertEqual((code, path), (1, ""))
        self.assertIn("'latest' is not a version", err)


if __name__ == "__main__":
    unittest.main()
