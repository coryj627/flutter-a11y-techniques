"""Tests for tool/ci_ios_tests.sh, with stand-ins for xcodebuild and xcrun.

The PATH holds the stand-ins and the few tools the script needs, and nothing
else, so a test cannot reach the real ones.
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from test_ci_ios_tests import enumeration, results  # noqa: E402

SCRIPT = Path(__file__).resolve().parent / "ci_ios_tests.sh"
WORKFLOW = SCRIPT.parents[1] / ".github/workflows/ci.yml"
BASH = shutil.which("bash")
DESTINATION = "platform=iOS Simulator,id=STAND-IN"

# Three classes in two shards: shard 1 has the first and the last.
CLASSES = ("C01UITests", "C03UITests")
TESTS = [(c, t) for c in (CLASSES[0], "C02UITests", CLASSES[1])
         for t in ("testTree()", "testTap()", "testVoiceOverSpeech()")]
MINE = [pair for pair in TESTS if pair[0] in CLASSES]
TAP, TREE = (CLASSES[1], "testTap()"), (CLASSES[1], "testTree()")

# Run n does what run<n>.json says. As the real one, it makes the result
# bundle itself and refuses one that is there already. A run the test did
# not plan is recorded and ends with 99.
XCODEBUILD = """\
import json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
output = os.environ.get("GITHUB_OUTPUT", "")
calls = os.path.join(root, "calls")
with open(calls, "a") as file:
    file.write(json.dumps({"folder": os.getcwd(), "arguments": sys.argv[1:],
                           "output": open(output).read() if os.path.isfile(output) else ""}) + "\\n")
with open(calls) as file:
    number = len(file.readlines())
plan = os.path.join(root, f"run{number}.json")
if not os.path.exists(plan):
    sys.exit(99)
with open(plan) as file:
    run = json.load(file)
bundle = sys.argv[sys.argv.index("-resultBundlePath") + 1]
if run["results"] is not None:
    os.mkdir(bundle)
    with open(os.path.join(bundle, "results.json"), "w") as file:
        file.write(run["results"])
    with open(os.path.join(bundle, "ended"), "w") as file:
        file.write(str(run["read"]))
sys.stdout.write(run["out"])
sys.stdout.flush()
sys.stderr.write(run["err"])
sys.exit(run["ended"])
"""

# xcresulttool, which gives the results in a bundle.
XCRUN = """\
import os, sys
if sys.argv[1:-1] != ["xcresulttool", "get", "test-results", "tests", "--path"]:
    sys.exit(f"the stand-in xcrun does not know {sys.argv[1:]}")
bundle = sys.argv[-1]
if not os.path.isdir(bundle):
    sys.exit(f"no result bundle {bundle}")
with open(os.path.join(bundle, "results.json")) as file:
    sys.stdout.write(file.read())
with open(os.path.join(bundle, "ended")) as file:
    sys.exit(int(file.read()))
"""

# A workflow command in the two forms GitHub's runner reads: at the start of a
# line, and in brackets anywhere in one.
COMMAND = re.compile(r"\s*::([^\s:]+)(?: .*?)?::(.*)|.*?##\[([^\s\]]+)[^\]]*\](.*)")


def failing(*pairs, messages=("the tap was lost",)):
    """The results of a run of the shard in which these tests failed."""
    return results(MINE, outcomes={
        **{(c, "testVoiceOverSpeech()"): "Skipped" for c in CLASSES},
        **{pair: "Failed" for pair in pairs}},
        messages={pair: list(messages) for pair in pairs})


class Base(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name).resolve()
        self.ios, self.ui, self.bin = (self.root / name for name in ("ios", "ui files", "bin"))
        for path in (self.ios, self.ui, self.bin):
            path.mkdir()
        self.output = self.root / "output"
        self.output.write_text("")
        self.tool("xcodebuild", XCODEBUILD)
        self.tool("xcrun", XCRUN)
        # The Python that runs these tests, so that they can be run with
        # each version the script must work with.
        self.tool("python3", "import os, sys\n"
                             f"os.execv({sys.executable!r}, [{sys.executable!r}, *sys.argv[1:]])\n")
        for name in ("tee", "dirname"):
            (self.bin / name).symlink_to(shutil.which(name))
        (self.ui / "tests.json").write_text(json.dumps(enumeration(TESTS)))
        (self.ui / "classes.txt").write_text("".join(f"{name}\n" for name in CLASSES))
        self.planned = 0

    def tool(self, name, text):
        path = self.bin / name
        path.write_text(f"#!{sys.executable}\n{text}")
        path.chmod(0o755)

    def plan(self, ended, given, out="Testing started\n", err="", read=0):
        """What the next run of xcodebuild does: its exit code, the results
        in its bundle (none makes no bundle), and what it writes. `read` is
        xcresulttool's exit code for that bundle."""
        self.planned += 1
        (self.root / f"run{self.planned}.json").write_text(json.dumps({
            "ended": ended, "out": out, "err": err, "read": read,
            "results": given if given is None or isinstance(given, str) else json.dumps(given)}))

    def run_script(self, **env):
        """The script's exit code and its log. An env value of None unsets
        the name."""
        wanted = {"PATH": str(self.bin), "UI": str(self.ui), "DESTINATION": DESTINATION,
                  "SHARD": "1", "SHARDS": "2", "GITHUB_OUTPUT": str(self.output),
                  "PYTHONDONTWRITEBYTECODE": "1", **env}
        result = subprocess.run(
            [BASH, str(SCRIPT)], cwd=self.ios, stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT, encoding="utf-8", timeout=60,
            env={key: value for key, value in wanted.items() if value is not None})
        return result.returncode, result.stdout

    def calls(self):
        path = self.root / "calls"
        return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []

    def files(self):
        return sorted(path.name for path in self.ui.iterdir())

    def commands(self, log):
        """The lines GitHub would take as workflow commands. From
        stop-commands with a token to the command of that name it takes
        none."""
        taken, token = [], None
        for line in re.split(r"[\r\n]+", log):
            match = COMMAND.match(line)
            if not match:
                continue
            name, value = match.group(1) or match.group(3), match.group(2) or match.group(4)
            if token is not None:
                token = None if name == token else token
            elif name == "stop-commands":
                token = value
            else:
                taken.append(line)
        return taken

    def assert_arguments(self, call, bundle, only):
        self.assertEqual(call["folder"], str(self.ios))
        self.assertEqual(call["arguments"], [
            "test-without-building", "-workspace", "Runner.xcworkspace", "-scheme", "Runner",
            "-configuration", "Debug", "-destination", DESTINATION,
            "-derivedDataPath", f"{self.ui}/derived", "-resultBundlePath", f"{self.ui}/{bundle}",
            *(f"-only-testing:RunnerUITests/{name}" for name in only)])

    def assert_not_run_again(self, reason, **env):
        """The shard fails after one run, and the last command says why no
        test was run again."""
        code, log = self.run_script(**env)
        self.assertEqual(code, 1, log)
        self.assertEqual(len(self.calls()), 1, log)
        self.assertEqual(self.output.read_text(), "")
        said = [line for line in self.commands(log) if "no test is run again" in line]
        self.assertEqual(len(said), 1, log)
        self.assertIn(reason, said[0])
        self.assertNotIn("::warning", log)
        self.assertFalse([name for name in self.files() if name.startswith("retry")])
        return log


FIRST_FILES = ["classes.txt", "results.json", "tests.json", "tests.xcresult", "xcodebuild.log"]
RETRY_FILES = ["retry.json", "retry.log", "retry.xcresult"]


class FirstRunTest(Base):
    def test_a_run_that_passes_runs_the_classes_of_the_shard_once(self):
        self.plan(0, failing(), out="Testing started\nall well\n", err="a note\n")
        code, log = self.run_script()
        self.assertEqual(code, 0, log)
        self.assertEqual(len(self.calls()), 1)
        self.assert_arguments(self.calls()[0], "tests.xcresult", CLASSES)
        self.assertIn("6 of the shard's 6 tests ran, in 2 classes", log)
        self.assertIn("all well\n", log)
        self.assertEqual(self.commands(log), [])
        self.assertEqual(self.output.read_text(), "")
        self.assertEqual(self.files(), FIRST_FILES)
        self.assertEqual(sorted((self.ui / "xcodebuild.log").read_text().splitlines()),
                         ["Testing started", "a note", "all well"])
        self.assertEqual(json.loads((self.ui / "results.json").read_text()), failing())

    def test_two_failed_tests_are_not_run_again(self):
        for pairs in ((TAP, TREE), (TAP, (CLASSES[0], "testTap()"))):
            with self.subTest(pairs=pairs):
                self.setUp()
                self.plan(65, failing(*pairs))
                self.assert_not_run_again("2 tests failed, and only a single one is run again")

    def test_another_exit_code_than_65_runs_nothing_again(self):
        for ended in (1, 64, 70, 134):
            with self.subTest(ended=ended):
                self.setUp()
                self.plan(ended, failing(TAP))
                self.assert_not_run_again(f"xcodebuild ended with {ended}, not with 65")

    def test_results_that_cannot_be_read_run_nothing_again(self):
        # No bundle, results that are not JSON, and an xcresulttool that
        # fails though it wrote results.
        for given, read, reason in ((None, 0, "could not read the test results"),
                                    ("{not json", 0, "the test results are not JSON"),
                                    (failing(TAP), 1, "could not read the test results")):
            for ended in (65, 0):
                with self.subTest(reason=reason, read=read, ended=ended):
                    self.setUp()
                    self.plan(ended, given, read=read)
                    self.assert_not_run_again(reason)

    def test_a_test_that_did_not_run_fails_the_shard_and_runs_nothing_again(self):
        ran = [pair for pair in MINE if pair != TREE]
        for ended, outcomes, reason in (
                (0, {}, "xcodebuild ended with 0"),
                (65, {TAP: "Failed"}, f"1 of the shard's 6 tests did not run: {'/'.join(TREE)}")):
            with self.subTest(ended=ended):
                self.setUp()
                self.plan(ended, results(ran, outcomes=outcomes))
                log = self.assert_not_run_again(reason)
                self.assertIn(f"::error::ci_ios_tests: 1 of the shard's 6 tests did not run: "
                              f"{'/'.join(TREE)}", self.commands(log))

    def test_a_class_that_was_skipped_whole_runs_nothing_again(self):
        self.plan(65, results(MINE, outcomes={
            TAP: "Failed", **{pair: "Skipped" for pair in MINE if pair[0] == CLASSES[0]}}))
        self.assert_not_run_again(f"nothing was checked, in {CLASSES[0]}")

    def test_no_failed_test_in_the_results_runs_nothing_again(self):
        self.plan(65, failing())
        self.assert_not_run_again("no test failed in the results")

    def test_a_log_that_cannot_be_written_fails_the_shard(self):
        for ended in (0, 65):
            with self.subTest(ended=ended):
                self.setUp()
                (self.ui / "xcodebuild.log").mkdir()
                self.plan(ended, failing(*([TAP] if ended else [])))
                log = self.assert_not_run_again("xcodebuild ended with 1")
                self.assertIn(f"::error::could not write {self.ui}/xcodebuild.log",
                              self.commands(log))

    def test_with_no_class_nothing_runs(self):
        for text in (None, "", "\n\n"):
            with self.subTest(text=text):
                path = self.ui / "classes.txt"
                path.unlink() if text is None else path.write_text(text)
                code, log = self.run_script()
                self.assertEqual(code, 1, log)
                self.assertEqual(self.commands(log), [
                    f"::error::{path} lists no test class, so there is nothing to run"])
                self.assertEqual(self.calls(), [])
                path.write_text("")

    def test_a_last_class_with_no_line_end_is_run(self):
        (self.ui / "classes.txt").write_text("\n".join(CLASSES))
        self.plan(0, failing())
        self.assertEqual(self.run_script()[0], 0)
        self.assert_arguments(self.calls()[0], "tests.xcresult", CLASSES)

    def test_nothing_runs_without_the_settings(self):
        for name in ("UI", "DESTINATION", "SHARD", "SHARDS"):
            for value in (None, ""):
                with self.subTest(name=name, value=value):
                    code, log = self.run_script(**{name: value})
                    self.assertNotEqual(code, 0, log)
                    self.assertIn(name, log)
                    self.assertEqual(self.calls(), [])


class SecondRunTest(Base):
    def second(self, ended, given, messages=("the tap was lost", "a second"), out="Again\n",
               read=0, first_out="Testing started\n", **env):
        """The shard's code and log when TAP failed in the first run and the
        second went as given."""
        self.plan(65, failing(TAP, messages=messages), out=first_out)
        self.plan(ended, given, out=out, read=read)
        code, log = self.run_script(**env)
        calls = self.calls()
        self.assertEqual(len(calls), 2, log)
        self.assert_arguments(calls[0], "tests.xcresult", CLASSES)
        self.assert_arguments(calls[1], "retry.xcresult", [f"{CLASSES[1]}/testTap"])
        return code, log

    def assert_files_kept(self):
        """The first run's files are as it left them, with the second run's
        beside them."""
        self.assertEqual(self.files(), sorted(FIRST_FILES + RETRY_FILES))
        self.assertEqual((self.ui / "xcodebuild.log").read_text(), "Testing started\n")
        self.assertEqual((self.ui / "retry.log").read_text(), "Again\n")
        for file, run in (("results.json", 1), ("retry.json", 2)):
            planned = json.loads((self.root / f"run{run}.json").read_text())["results"]
            self.assertEqual((self.ui / file).read_text(), planned)
            bundle = self.ui / ("tests.xcresult" if run == 1 else "retry.xcresult")
            self.assertEqual((bundle / "results.json").read_text(), planned)

    def assert_one_error(self, given, reason):
        code, log = given
        self.assertEqual(code, 1, log)
        commands = self.commands(log)
        self.assertEqual(len(commands), 1, log)
        self.assertTrue(commands[0].startswith("::error"), log)
        self.assertIn(f"{CLASSES[1]}/testTap", commands[0])
        self.assertIn(reason, commands[0])
        # The files are kept, as for any shard that failed.
        self.assertEqual(self.output.read_text(), "retried=true\n")

    def test_a_test_that_passes_the_second_time_passes_the_shard_with_a_warning(self):
        for outcome in ("Passed", "Expected Failure"):
            with self.subTest(outcome=outcome):
                self.setUp()
                code, log = self.second(0, results([TAP], outcome=outcome))
                self.assertEqual(code, 0, log)
                commands = self.commands(log)
                self.assertEqual(len(commands), 1, log)
                self.assertTrue(commands[0].startswith(
                    "::warning title=A failed iOS test passed when run again::"
                    f"{CLASSES[1]}/testTap failed, and passed when it was run once more."), log)
                self.assertTrue(commands[0].endswith("Its first failure: the tap was lost"), log)
                self.assertEqual(self.output.read_text(), "retried=true\n")
                self.assert_files_kept()

    def test_the_output_is_set_before_the_second_run_starts(self):
        # So that the files are kept if the job is stopped during it.
        self.second(0, results([TAP]))
        self.assertEqual([call["output"] for call in self.calls()], ["", "retried=true\n"])

    def test_a_test_that_fails_twice_fails_the_shard(self):
        self.assert_one_error(
            self.second(65, results([TAP], outcome="Failed", messages={TAP: ["still lost"]})),
            "failed twice")
        self.assert_files_kept()

    def test_a_second_run_that_shows_no_pass_fails_the_shard(self):
        for ended, given, reason in (
                # As xcodebuild ends when -only-testing matches no test.
                (0, results([]), "it did not run"),
                (0, results([TREE]), f"other tests ran: {'/'.join(TREE)}"),
                (0, results([TAP, TREE]), f"other tests ran: {'/'.join(TREE)}"),
                (0, results(MINE), "other tests ran"),
                (0, results([TAP], outcome="Skipped"), "its result is 'Skipped'"),
                (0, results([TAP], outcomes={TAP: ["Passed", "Passed"]}), "it ran 2 times"),
                (65, results([TAP]), "xcodebuild ended with 65"),
                (1, results([TAP]), "xcodebuild ended with 1"),
                (0, results([TAP], outcome="Failed"), "failed twice"),
                (0, None, "could not read the results of the second run"),
                (0, "{not json", "the test results are not JSON")):
            with self.subTest(ended=ended, reason=reason):
                self.setUp()
                self.assert_one_error(self.second(ended, given), reason)

    def test_results_xcresulttool_fails_on_are_not_used(self):
        self.assert_one_error(self.second(0, results([TAP]), read=1),
                              "could not read the results of the second run")

    def test_a_second_log_that_cannot_be_written_fails_the_shard(self):
        (self.ui / "retry.log").mkdir()
        code, log = self.second(0, results([TAP]))
        self.assertEqual(code, 1, log)
        self.assertNotIn("::warning", log)
        self.assertIn(f"::error::could not write {self.ui}/retry.log", self.commands(log))

    def test_a_message_cannot_start_a_line_of_the_log(self):
        text = "100% of “Date” lost\r\n::error::not an error\n::stop-commands::x\r::warning::no"
        escaped = ("100%25 of “Date” lost%0D%0A::error::not an error%0A"
                   "::stop-commands::x%0D::warning::no")
        code, log = self.second(0, results([TAP]), messages=(text,))
        self.assertEqual(code, 0, log)
        self.assertEqual(len(self.commands(log)), 1, log)
        self.assertTrue(self.commands(log)[0].endswith(f"Its first failure: {escaped}"), log)
        self.setUp()
        given = self.second(65, results([TAP], outcome="Failed", messages={TAP: [text]}),
                            messages=(text,))
        self.assert_one_error(given, f"The second time: {escaped}")

    def test_nothing_xcodebuild_writes_is_taken_as_a_command(self):
        # xcodebuild writes a failure's message with its line breaks. The
        # first two would make GitHub ignore the warning, add-mask would
        # blank a part of it, and GitHub shows ten warnings of a step only.
        for line in ("::stop-commands::x", "a line ##[stop-commands]x", "::add-mask::testTap",
                     "\n".join(["::warning::no"] * 10), "::error::no"):
            text = f"failed - page text:\n{line}\nmore\n"
            for outs in ({"first_out": text}, {"out": text}):
                with self.subTest(line=line, outs=list(outs)):
                    self.setUp()
                    code, log = self.second(0, results([TAP]), **outs)
                    self.assertEqual(code, 0, log)
                    self.assertIn(text, log)
                    commands = self.commands(log)
                    self.assertEqual(len(commands), 1, log)
                    self.assertTrue(commands[0].startswith("::warning title="), log)
                    self.assertTrue(commands[0].endswith("the tap was lost"), log)
                    # The log files hold what xcodebuild wrote, and no more.
                    self.assertEqual((self.ui / "xcodebuild.log").read_text(),
                                     outs.get("first_out", "Testing started\n"))
                    self.assertEqual((self.ui / "retry.log").read_text(),
                                     outs.get("out", "Again\n"))

    def test_the_token_that_turns_commands_on_again_is_a_new_one_each_time(self):
        tokens = set()
        for _ in range(2):
            self.setUp()
            self.plan(0, failing())
            tokens.update(re.findall(r"^::stop-commands::(\S+)$", self.run_script()[1], re.M))
        self.assertEqual(len(tokens), 2)
        self.assertGreater(min(map(len, tokens)), 32)

    def test_the_warning_starts_a_line_of_its_own(self):
        # GitHub reads a command only at the start of a line.
        code, log = self.second(0, results([TAP]), out="a last line with no end")
        self.assertEqual(code, 0, log)
        self.assertEqual(len(self.commands(log)), 1, log)

    def test_works_where_there_is_no_step_output(self):
        code, log = self.second(0, results([TAP]), GITHUB_OUTPUT=None)
        self.assertEqual(code, 0, log)

    def test_a_step_output_that_cannot_be_set_runs_nothing_again(self):
        self.plan(65, failing(TAP))
        self.plan(0, results([TAP]))
        code, log = self.run_script(GITHUB_OUTPUT=str(self.root / "gone" / "output"))
        self.assertEqual(code, 1, log)
        self.assertEqual(len(self.calls()), 1, log)
        self.assertIn(f"{CLASSES[1]}/testTap is not run again", self.commands(log)[-1])


class WorkflowTest(unittest.TestCase):
    """The parts of ci.yml that the script relies on."""

    def setUp(self):
        text = WORKFLOW.read_text()
        self.job = text[text.index("\n  ios-shard:\n"):text.index("\n  ios:\n")]

    def test_the_step_with_the_output_runs_the_script(self):
        step = re.search(r"- name: UI tests\n(.*?)\n      (?:#|- )", self.job, re.S).group(1)
        for line in ("id: tests", "working-directory: ios",
                     "SHARD: ${{ matrix.shard }}",
                     "SHARDS: ${{ needs.ios-plan.outputs.count }}",
                     "run: bash ../tool/ci_ios_tests.sh"):
            self.assertIn(line, [part.strip() for part in step.splitlines()])

    def test_the_files_of_both_runs_are_kept_when_a_test_was_run_again(self):
        upload = self.job[self.job.index("- uses: actions/upload-artifact"):]
        lines = [line.strip() for line in upload.splitlines()]
        self.assertIn("if: failure() || steps.tests.outputs.retried == 'true'", lines)
        for name in (*FIRST_FILES, *RETRY_FILES):
            if name != "classes.txt":
                self.assertIn(f"build/ios_ui/{name}", lines)


if __name__ == "__main__":
    unittest.main()
