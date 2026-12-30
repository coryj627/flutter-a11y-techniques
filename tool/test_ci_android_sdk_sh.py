"""Tests for tool/ci_android_sdk.sh, with stand-ins for sdkmanager and timeout.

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

SCRIPT = Path(__file__).resolve().parent / "ci_android_sdk.sh"
WORKFLOW = SCRIPT.parents[1] / ".github/workflows/ci.yml"
BASH = shutil.which("bash")
IMAGE = "system-images;android-35;google_apis;x86_64"
BROKEN = "Error reading Zip content from a SeekableByteChannel."

# Call n ends with the nth number of `ends`, and with 99 if there is none.
# As the real one does for a license it has not been given, it reads an
# answer. A call that ends with anything but 0 says why on standard error.
SDKMANAGER = """\
import json, os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(root, "calls"), "a") as file:
    file.write(json.dumps({"arguments": sys.argv[1:], "answer": sys.stdin.readline(),
                           "limit": os.environ.get("LIMIT")}) + "\\n")
with open(os.path.join(root, "calls")) as file:
    number = len(file.readlines())
with open(os.path.join(root, "ends")) as file:
    ends = json.load(file)
print("[=====     ] 50% Unzipping...")
ended = ends[number - 1] if number <= len(ends) else 99
if ended:
    sys.stderr.write(f"Warning: call {number}: Error reading Zip content from a SeekableByteChannel.\\n")
sys.exit(ended)
"""

# GNU timeout, which macOS lacks. It records its limit and runs the command.
TIMEOUT = """\
import os, sys
if sys.argv[1:3] != ["-k", "10"]:
    sys.exit(f"the stand-in timeout does not know {sys.argv[1:]}")
os.environ["LIMIT"] = sys.argv[3]
os.execv(sys.argv[4], sys.argv[4:])
"""

SLEEP = """\
import os, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(root, "sleeps"), "a") as file:
    file.write(sys.argv[1] + "\\n")
"""


class SdkTest(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.tools = self.root / "tools"
        self.sdk = self.root / "sdk"
        manager = self.sdk / "cmdline-tools/latest/bin/sdkmanager"
        self.tools.mkdir()
        manager.parent.mkdir(parents=True)
        for path, text in ((self.tools / "sdkmanager.py", SDKMANAGER),
                           (self.tools / "timeout", TIMEOUT), (self.tools / "sleep", SLEEP)):
            path.write_text(f"#!{sys.executable}\n{text}")
            path.chmod(0o755)
        manager.write_text(f'#!{BASH}\nexec "{self.tools}/sdkmanager.py" "$@"\n')
        manager.chmod(0o755)
        (self.tools / "yes").symlink_to(shutil.which("yes"))

    def run_script(self, ends, *packages, **variables):
        (self.root / "ends").write_text(json.dumps(ends))
        environment = {"PATH": str(self.tools), "ANDROID_HOME": str(self.sdk), **variables}
        done = subprocess.run([BASH, str(SCRIPT), *packages], env=environment, text=True,
                              stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=60)
        return done.returncode, done.stdout

    def lines(self, name):
        path = self.root / name
        return path.read_text().splitlines() if path.exists() else []

    def calls(self):
        return [json.loads(line) for line in self.lines("calls")]

    def test_one_call_is_enough_when_it_works(self):
        code, log = self.run_script([0], "emulator", IMAGE)
        self.assertEqual(code, 0, log)
        self.assertEqual(self.calls(), [{
            "arguments": ["--install", "emulator", IMAGE, "--channel=0"],
            "answer": "y\n", "limit": "240"}])
        self.assertEqual(self.lines("sleeps"), [])
        self.assertNotIn("::", log)

    def test_a_failed_call_is_made_again_with_a_warning(self):
        for ends in ([1, 0], [1, 1, 0]):
            with self.subTest(ends=ends):
                for name in ("calls", "sleeps"):
                    (self.root / name).unlink(missing_ok=True)
                code, log = self.run_script(ends, "emulator", IMAGE)
                self.assertEqual(code, 0, log)
                calls = self.calls()
                self.assertEqual(len(calls), len(ends), log)
                self.assertTrue(all(call == calls[0] for call in calls), calls)
                self.assertEqual(self.lines("sleeps"), ["15"] * (len(ends) - 1))
                self.assertEqual(
                    [line for line in log.splitlines() if line.startswith("::")],
                    [f"::warning title=Android SDK download::Installing emulator {IMAGE} "
                     f"took {len(ends)} tries. This step's log has the errors."])

    def test_the_third_failure_fails_the_job(self):
        code, log = self.run_script([1, 1, 1, 0], "emulator", IMAGE)
        self.assertEqual(code, 1, log)
        self.assertEqual(len(self.calls()), 3, log)
        self.assertEqual(self.lines("sleeps"), ["15", "15"])
        self.assertEqual(
            [line for line in log.splitlines() if line.startswith("::")],
            [f"::error title=Android SDK download::Installing emulator {IMAGE} "
             "failed 3 times. No test has run."])

    def test_the_log_has_each_failure_and_no_progress_bar(self):
        _, log = self.run_script([1, 7, 0], IMAGE)
        self.assertIn(f"call 1: {BROKEN}", log)
        self.assertIn(f"call 2: {BROKEN}", log)
        self.assertIn("Try 1 failed: sdkmanager ended with 1.", log)
        self.assertIn("Try 2 failed: sdkmanager ended with 7.", log)
        self.assertNotIn("Unzipping", log)

    def test_a_call_that_was_stopped_is_made_again(self):
        # timeout ends with 124, or with 137 when it had to kill the command.
        for ended in (124, 137):
            with self.subTest(ended=ended):
                (self.root / "calls").unlink(missing_ok=True)
                code, log = self.run_script([ended, 0], IMAGE, TRY_SECONDS="7")
                self.assertEqual(code, 0, log)
                self.assertIn("Try 1 was stopped after 7 seconds.", log)
                self.assertEqual([call["limit"] for call in self.calls()], ["7", "7"])

    def test_it_needs_a_package_and_an_sdk(self):
        code, log = self.run_script([0])
        self.assertEqual(code, 2, log)
        self.assertIn("usage", log)
        code, log = self.run_script([0], IMAGE, ANDROID_HOME="")
        self.assertNotEqual(code, 0, log)
        self.assertIn("ANDROID_HOME", log)
        self.assertEqual(self.calls(), [])


class WorkflowTest(unittest.TestCase):
    """The step of ci.yml that runs the script, and the action after it."""

    def setUp(self):
        text = WORKFLOW.read_text()
        job = text[text.index("\n  android-shard:\n"):text.index("\n  android:\n")]
        self.before, self.action = job.split("- uses: reactivecircus/android-emulator-runner@", 1)

    def test_the_script_installs_what_the_action_uses(self):
        given = {name: re.search(rf"^ +{name}: (\S+)$", self.action, re.M).group(1)
                 for name in ("api-level", "target", "arch")}
        image = f"system-images;android-{given['api-level']};{given['target']};{given['arch']}"
        self.assertIn(f"\n        run: bash tool/ci_android_sdk.sh emulator '{image}'\n",
                      self.before)

    def test_the_action_installs_the_same_channel_and_no_fixed_build(self):
        for name in ("channel", "emulator-build", "system-image-api-level"):
            self.assertNotRegex(self.action, rf"(?m)^ +{name}:")


if __name__ == "__main__":
    unittest.main()
