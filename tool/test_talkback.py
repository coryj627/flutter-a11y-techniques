"""Tests for the accessibility-settings handling in talkback.py.

Run: python3 -m unittest discover -s tool -p 'test_*.py'
"""
import json
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

import talkback as tb

OTHER = "com.example.reader/.ReaderService"


class FakeDevice:
    """Stands in for adb: keeps secure settings in a dict.

    `fail` decides which calls fail: it is given the adb arguments and the
    number of settings calls made so far.
    """

    def __init__(self, settings, fail=lambda args, count: False, log_level="ERROR"):
        self.settings = dict(settings)
        self.fail = fail
        self.calls = 0
        self.log_level = log_level
        self.during_log_setup = []
        self.fail_log_change = None

    def set_log_level(self, level, on_read=None):
        """Stands in for driving TalkBack's settings screen."""
        self.during_log_setup.append(dict(self.settings))
        previous = self.log_level
        if on_read:
            on_read(previous)
        if self.fail_log_change == level:
            raise tb.AdbError(f'TalkBack settings: could not find "{level}"')
        self.log_level = level
        return previous

    def adb(self, *args):
        self.calls += 1
        if self.fail(args, self.calls):
            raise tb.AdbError(f"adb {' '.join(args)} failed")
        if args[:3] == ("shell", "settings", "get"):
            return self.settings.get(args[4], "null") + "\n"
        if args[:3] == ("shell", "settings", "put"):
            # The device shell turns the quoted empty string into empty.
            self.settings[args[4]] = "" if args[5] == '""' else args[5]
        if args[:3] == ("shell", "settings", "delete"):
            self.settings.pop(args[4], None)
        return ""


class RunWithTalkBack(unittest.TestCase):
    def run_on(self, settings, action=lambda: "done"):
        device = FakeDevice(settings)
        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level):
            try:
                result = tb.run_with_talkback(action)
            except BaseException as error:  # SystemExit included
                result = error
        return device, result

    def test_talkback_is_on_and_other_services_kept_during_the_run(self):
        seen = {}
        device = FakeDevice({tb.SERVICES: OTHER, tb.ENABLED: "1"})

        def action():
            seen.update(device.settings)

        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level):
            tb.run_with_talkback(action)
        self.assertEqual(seen[tb.SERVICES], f"{OTHER}:{tb.TALKBACK}")
        self.assertEqual(seen[tb.ENABLED], "1")

    def test_services_are_off_while_the_settings_screen_is_driven(self):
        device = FakeDevice({tb.SERVICES: OTHER, tb.ENABLED: "1"})
        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level):
            tb.run_with_talkback(lambda: None)
        # Once to turn verbose logging on, once to put it back.
        self.assertEqual(device.during_log_setup,
                         [{tb.SERVICES: "", tb.ENABLED: "0"}] * 2)

    def test_restores_existing_services_after_success(self):
        before = {tb.SERVICES: OTHER, tb.ENABLED: "1"}
        device, result = self.run_on(before)
        self.assertEqual(result, "done")
        self.assertEqual(device.settings, before)

    def test_restores_existing_services_when_the_walk_raises(self):
        before = {tb.SERVICES: OTHER, tb.ENABLED: "1"}

        def fail():
            raise OSError("gradlew could not start")

        device, result = self.run_on(before, fail)
        self.assertIsInstance(result, OSError)
        self.assertEqual(device.settings, before)

    def test_restores_when_setup_exits(self):
        before = {tb.SERVICES: OTHER, tb.ENABLED: "1"}
        device = FakeDevice(before)
        device.fail_log_change = "VERBOSE"
        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level):
            with self.assertRaises(tb.AdbError):
                tb.run_with_talkback(lambda: None)
        self.assertEqual(device.settings, before)
        self.assertEqual(device.log_level, "ERROR")

    def test_unset_settings_are_unset_again(self):
        device, _ = self.run_on({})
        self.assertEqual(device.settings, {})

    def test_talkback_already_on_is_not_added_twice_and_stays_on(self):
        before = {tb.SERVICES: tb.TALKBACK, tb.ENABLED: "1"}
        device, _ = self.run_on(before)
        self.assertEqual(device.settings, before)
        self.assertEqual(tb.with_talkback(tb.TALKBACK), tb.TALKBACK)


class Failures(unittest.TestCase):
    BEFORE = {tb.SERVICES: OTHER, tb.ENABLED: "1"}

    def run_failing(self, fail, action=lambda: "done"):
        device = FakeDevice(self.BEFORE, fail)
        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level), \
                mock.patch("sys.stderr"):
            with self.assertRaises(tb.AdbError) as raised:
                tb.run_with_talkback(action)
        return device, raised.exception

    def test_failed_first_read_changes_nothing(self):
        device, _ = self.run_failing(lambda args, count: args[2] == "get" and count == 1)
        self.assertEqual(device.settings, self.BEFORE)
        self.assertEqual(device.calls, 1)

    def test_failed_second_read_changes_nothing(self):
        device, _ = self.run_failing(lambda args, count: args[2] == "get" and count == 2)
        self.assertEqual(device.settings, self.BEFORE)
        self.assertEqual(device.calls, 2)

    def test_failed_write_during_setup_still_restores(self):
        # The fourth settings call is the write that turns services off.
        device, _ = self.run_failing(lambda args, count: count == 4)
        self.assertEqual(device.settings, self.BEFORE)

    def test_failed_restore_is_reported_with_the_value_to_set(self):
        ran = []
        # Calls 1-2 read, 3-6 write for the run, 7-8 switch services off to
        # put the log level back, 9 is the first restore.
        device, error = self.run_failing(lambda args, count: count == 9,
                                         action=lambda: ran.append(True))
        self.assertEqual(ran, [True])
        self.assertIn("Could not restore", str(error))
        self.assertIn(OTHER, str(error))
        # The other setting was still restored.
        self.assertEqual(device.settings[tb.ENABLED], "1")


class Reads(unittest.TestCase):
    def read(self, stdout, returncode=0):
        result = mock.Mock(stdout=stdout, stderr="device offline", returncode=returncode)
        with mock.patch.object(tb.subprocess, "run", return_value=result):
            return tb.read_setting(tb.SERVICES)

    def test_null_means_not_set(self):
        self.assertIsNone(self.read("null\n"))

    def test_value_is_returned(self):
        self.assertEqual(self.read(OTHER + "\n"), OTHER)

    def test_failed_command_is_an_error_not_an_absent_setting(self):
        with self.assertRaises(tb.AdbError):
            self.read("", returncode=1)

    def test_no_output_is_an_error_not_an_absent_setting(self):
        with self.assertRaises(tb.AdbError):
            self.read("")

    def test_bare_newline_is_an_empty_value(self):
        self.assertEqual(self.read("\n"), "")


class EmptyServices(unittest.TestCase):
    def test_run_from_an_empty_services_list_restores_it_empty(self):
        before = {tb.SERVICES: "", tb.ENABLED: "0"}
        device = FakeDevice(before)
        during = {}
        puts = []

        def adb(*args):
            if args[:3] == ("shell", "settings", "put"):
                puts.append(args[5])
            return device.adb(*args)

        with mock.patch.object(tb, "adb_checked", adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level):
            tb.run_with_talkback(lambda: during.update(device.settings))
        self.assertEqual(during, {tb.SERVICES: tb.TALKBACK, tb.ENABLED: "1"})
        self.assertEqual(device.settings, before)
        # Never sent as a bare empty argument, which the device shell drops.
        self.assertNotIn("", puts)


class LogLevel(unittest.TestCase):
    BEFORE = {tb.SERVICES: OTHER, tb.ENABLED: "1"}

    def run_on(self, device, action=lambda: None):
        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level), \
                mock.patch("sys.stderr"):
            try:
                tb.run_with_talkback(action)
            except BaseException as error:
                return error

    def test_verbose_during_the_run_and_restored_after_success(self):
        device = FakeDevice(self.BEFORE, log_level="ERROR")
        during = []
        self.run_on(device, lambda: during.append(device.log_level))
        self.assertEqual(during, ["VERBOSE"])
        self.assertEqual(device.log_level, "ERROR")
        self.assertEqual(device.settings, self.BEFORE)

    def test_restored_when_the_walk_raises(self):
        device = FakeDevice(self.BEFORE, log_level="WARN")

        def fail():
            raise OSError("gradlew could not start")

        self.assertIsInstance(self.run_on(device, fail), OSError)
        self.assertEqual(device.log_level, "WARN")
        self.assertEqual(device.settings, self.BEFORE)

    def test_already_verbose_is_left_alone(self):
        device = FakeDevice(self.BEFORE, log_level="VERBOSE")
        self.run_on(device)
        self.assertEqual(device.log_level, "VERBOSE")
        self.assertEqual(len(device.during_log_setup), 1)

    def test_failed_log_restore_is_reported_and_settings_still_restored(self):
        device = FakeDevice(self.BEFORE, log_level="ERROR")
        device.fail_log_change = "ERROR"
        error = self.run_on(device)
        self.assertIsInstance(error, tb.AdbError)
        self.assertIn("log output level should be ERROR", str(error))
        self.assertEqual(device.settings, self.BEFORE)


    def flaky_restore(self, device, raised):
        real, calls = device.set_log_level, []

        def flaky(level, on_read=None):
            calls.append(level)
            if len(calls) == 2:  # the restore, in cleanup
                raise raised
            return real(level, on_read)

        return (mock.patch.object(tb, "adb_checked", device.adb),
                mock.patch.object(tb, "set_log_level", flaky),
                mock.patch("sys.stderr"))

    def test_any_error_in_log_restore_still_restores_the_settings(self):
        for raised in (ValueError("'Log output level' is not in list"),
                       IndexError("list index out of range")):
            device = FakeDevice(self.BEFORE, log_level="ERROR")
            a, b, c = self.flaky_restore(device, raised)
            with a, b, c:
                with self.assertRaises(tb.AdbError) as caught:
                    tb.run_with_talkback(lambda: None)
            self.assertEqual(device.settings, self.BEFORE, type(raised).__name__)
            self.assertIn("log output level should be ERROR", str(caught.exception))

    def test_an_interrupt_in_log_restore_stays_an_interrupt_and_settings_are_restored(self):
        for raised in (KeyboardInterrupt(), SystemExit(143)):
            device = FakeDevice(self.BEFORE, log_level="ERROR")
            a, b, c = self.flaky_restore(device, raised)
            with a, b, c:
                with self.assertRaises(type(raised)):
                    tb.run_with_talkback(lambda: None)
            self.assertEqual(device.settings, self.BEFORE, type(raised).__name__)


class ReadingTheLogLevel(unittest.TestCase):
    def test_reads_the_level_under_the_label(self):
        texts = ["Developer settings", "Log output level", "WARN", "Other"]
        self.assertEqual(tb.current_log_level(texts), "WARN")

    def test_empty_or_incomplete_screen_dump_is_an_error(self):
        for texts in ([], ["Developer settings"], ["Log output level"],
                      ["Log output level", "Filter accessibility event logging"]):
            with self.assertRaises(tb.AdbError, msg=texts):
                tb.current_log_level(texts)

    def test_a_bad_screen_read_during_cleanup_leaves_settings_restored(self):
        before = {tb.SERVICES: OTHER, tb.ENABLED: "1"}
        device = FakeDevice(before)
        screens = iter([["Log output level", "ERROR"]])  # setup; cleanup gets []
        with mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "tap"), \
                mock.patch.object(tb.time, "sleep"), \
                mock.patch.object(tb, "screen",
                                  side_effect=lambda: [(t, 0, 0) for t in next(screens, [])]), \
                mock.patch("sys.stderr"):
            with self.assertRaises(tb.AdbError) as caught:
                tb.run_with_talkback(lambda: None)
        self.assertEqual(device.settings, before)
        self.assertIn("log output level should be ERROR", str(caught.exception))


class Decoding(unittest.TestCase):
    def test_invalid_utf8_in_device_output_does_not_fail_the_run(self):
        # A real device log contained a byte that is not valid UTF-8.
        script = "import sys; sys.stdout.buffer.write(b'Speaking \\xc0 fragment\\n')"
        with mock.patch.object(tb, "ADB", sys.executable):
            output = tb.adb("-c", script)
        self.assertIn("Speaking", output)
        self.assertIn("fragment", output)


def log_for(speech):
    """A device log in which each element was focused and spoke `speech`."""
    lines = []
    for ident, fragments in speech.items():
        lines.append(f"11-13 10:00:00.000  1  1 I C01TB   : FOCUS {ident}")
        lines += [f'V talkback: SpeechControllerImpl: Speaking fragment text="{f}", utteranceId=x'
                  for f in fragments]
    lines.append("11-13 10:00:01.000  1  1 I C01TB   : END slug")
    return "\n".join(lines)


class Walks(unittest.TestCase):
    OK = mock.Mock(returncode=0, stdout="")

    def walker(self, logs):
        logs = iter(logs)
        self.walks = 0

        def walk_once():
            self.walks += 1
            return self.OK, next(logs)

        return walk_once

    def test_one_walk_when_everything_is_heard(self):
        speech = {"a": ["Save", "Button"], "b": ["Close. Button"]}
        spoken, retried = tb.walk_until_heard(self.walker([log_for(speech)]))
        self.assertEqual((spoken, retried, self.walks), (speech, [], 1))

    def test_a_silent_element_is_walked_again_and_only_it_is_replaced(self):
        first = {"a": ["Save", "Button"], "b": []}
        second = {"a": ["Different"], "b": ["Submit", "Button. disabled"]}
        spoken, retried = tb.walk_until_heard(self.walker([log_for(first), log_for(second)]))
        self.assertEqual(spoken, {"a": ["Save", "Button"], "b": ["Submit", "Button. disabled"]})
        self.assertEqual((retried, self.walks), (["b"], 2))

    def test_an_element_spoken_over_by_a_notification_is_walked_again(self):
        ident = "c01-good-text-filled"
        first = {ident: ["Google Play Protect is turned on"]}
        second = {ident: ["Save", "Button", "Double-tap to activate"]}
        spoken, retried = tb.walk_until_heard(self.walker([log_for(first), log_for(second)]))
        self.assertEqual(spoken[ident], second[ident])
        self.assertEqual((retried, self.walks), ([ident], 2))

    def test_an_element_that_keeps_failing_is_left_failing_after_three_walks(self):
        ident = "c01-good-disabled-submit"
        wrong = log_for({ident: ["Submit", "Button"]})  # never says disabled
        spoken, retried = tb.walk_until_heard(self.walker([wrong] * 5))
        self.assertEqual(spoken[ident], ["Submit", "Button"])
        self.assertEqual((retried, self.walks), ([ident], tb.MAX_WALKS))
        self.assertTrue(tb.problems(ident, spoken[ident]))

    def test_a_bad_example_is_not_retried_for_having_its_defect(self):
        ident = "c01-bad-unlabelled-icon-close"
        speech = {ident: ["Button", "Double-tap to activate"]}
        spoken, retried = tb.walk_until_heard(self.walker([log_for(speech)]))
        self.assertEqual((retried, self.walks), ([], 1))

    def test_a_failed_walk_exits(self):
        failed = mock.Mock(returncode=1, stdout="BUILD FAILED")
        with mock.patch("builtins.print"), self.assertRaises(SystemExit):
            tb.walk_until_heard(lambda: (failed, ""))


class StrictWalks(unittest.TestCase):
    """walk_strictly, which C05 uses: a walk is judged whole. A wrong
    reading fails for good, only a walk shown to be incomplete is walked
    again, and no element's speech is taken from another walk."""
    OK = mock.Mock(returncode=0, stdout="")
    PREFIX = "c05-"

    def setUp(self):
        self.expected = [i for i in tb.EXPECT if i.startswith(self.PREFIX)]
        # A right reading for each element: the phrases it must have.
        self.right = {i: list(tb.EXPECT[i][0]) for i in self.expected}
        for ident, fragments in self.right.items():
            self.assertEqual(tb.problems(ident, fragments), [], ident)

    def walker(self, logs):
        logs = iter(logs)
        self.walks = 0

        def walk_once():
            self.walks += 1
            return self.OK, next(logs)

        return walk_once

    def wrong_at(self, ident):
        """A whole walk, right but for `ident`, which says it is expanded
        while closed."""
        speech = dict(self.right)
        speech[ident] = speech[ident] + ["expanded"]
        self.assertTrue(tb.problems(ident, speech[ident]))
        return log_for(speech)

    def test_two_complete_walks_wrong_at_different_rows_fail(self):
        # The case Codex reproduced: neither walk is right on its own.
        first = self.wrong_at("c05-good-material-closed")
        second = self.wrong_at("c05-good-cupertino-closed")
        tries = tb.walk_strictly(self.PREFIX, self.walker([first, second]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1, "no walk after a wrong one")
        failures, out = tb.strict_report(tries)
        self.assertTrue(failures)
        self.assertIn("Result: FAIL", out)
        # walk_until_heard, which other techniques keep, makes the two into
        # one passing composite: the difference this guards.
        spoken, _ = tb.walk_until_heard(self.walker([first, second]))
        self.assertFalse(any(tb.problems(i, spoken[i]) for i in self.expected))

    def test_an_incomplete_walk_then_a_right_one_passes_on_the_second(self):
        short = dict(self.right)
        del short["c05-good-custom-panel"]  # never focused
        tries = tb.walk_strictly(self.PREFIX, self.walker([log_for(short), log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["incomplete", "right"])
        failures, out = tb.strict_report(tries)
        self.assertEqual(failures, [])
        self.assertIn("Result: PASS", out)
        # Both walks are in the transcript.
        self.assertIn("## Walk 1 (incomplete)", out)
        self.assertIn("## Walk 2 (right)", out)
        self.assertIn("- Walk 1: incomplete (c05-good-custom-panel: never focused)", out)

    def test_an_incomplete_walk_then_a_wrong_one_fails(self):
        silent = dict(self.right)
        silent["c05-good-material-open"] = []
        tries = tb.walk_strictly(self.PREFIX, self.walker(
            [log_for(silent), self.wrong_at("c05-good-cupertino-closed")]))
        self.assertEqual([t.verdict for t in tries], ["incomplete", "wrong"])
        failures, _ = tb.strict_report(tries)
        self.assertTrue(any("c05-good-cupertino-closed" in f for f in failures))

    def test_a_cut_off_capture_is_incomplete(self):
        log = log_for(self.right).replace(
            "END slug",
            "FOCUS c05-good-material-closed\n"
            'V talkback: SpeechControllerImpl: Speaking fragment text="Shipping\n'
            "11-13 10:00:02.000  1  1 I C05TB   : END slug")
        verdict, reasons = tb.judge_walk(tb.parse_speech(log), self.expected)
        self.assertEqual(verdict, "incomplete")
        self.assertEqual(reasons, ["c05-good-material-closed: speech capture was cut off"])

    def cut_log(self, ident, whole, captured):
        """A whole walk, right but for `ident`, which speaks the fragments
        `whole` and then one more that is cut off after its lines
        `captured` (logcat splits a fragment at its line breaks)."""
        rest = {i: f for i, f in self.right.items() if i != ident}
        tag = 'V talkback: SpeechControllerImpl: '
        lines = [f"11-13 10:00:00.000  1  1 I C05TB   : FOCUS {ident}"]
        lines += [f'{tag}Speaking fragment text="{f}", utteranceId=x' for f in whole]
        lines.append(f'{tag}Speaking fragment text="{captured[0]}')
        lines += [f"{tag}{line}" for line in captured[1:]]
        return "\n".join(lines) + "\n" + log_for(rest)

    def test_a_forbidden_phrase_beside_a_cut_off_fragment_fails_for_good(self):
        # Codex's case: "expanded", forbidden while closed, is said in a
        # fragment captured whole, and the next fragment is cut off. The
        # walk is wrong, and a right walk after it changes nothing.
        ident = "c05-good-material-closed"
        log = self.cut_log(ident, ["expanded", "Shipping"], ["Button. Heading"])
        tries = tb.walk_strictly(self.PREFIX, self.walker([log, log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1)
        failures, out = tb.strict_report(tries)
        self.assertEqual(failures, [f'{ident}: did not expect "expanded" in '
                                    f'"expanded | shipping | button. heading"'])
        self.assertIn("Result: FAIL", out)
        # The captured lines are in the transcript.
        self.assertTrue(any('captured of the cut-off speech: "Button. Heading"' in line
                            for line in out))

    def test_a_forbidden_phrase_in_the_captured_lines_of_a_cut_off_fragment_is_wrong(self):
        # A cut-off fragment's captured lines are whole lines of what was
        # said: one that holds the whole forbidden phrase was said.
        ident = "c05-good-material-closed"
        log = self.cut_log(ident, ["Shipping"], ["collapsed, Button", "expanded"])
        tries = tb.walk_strictly(self.PREFIX, self.walker([log, log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1)

    def test_a_required_phrase_lost_to_the_cut_is_incomplete(self):
        # "Heading" and the hint were in the lost part: nothing heard is
        # wrong, so the walk is incomplete and walked again.
        ident = "c05-good-material-closed"
        log = self.cut_log(ident, ["collapsed. ", "Shipping"], ["Button."])
        tries = tb.walk_strictly(self.PREFIX, self.walker([log, log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["incomplete", "right"])
        self.assertEqual(tries[0].reasons, [f"{ident}: speech capture was cut off"])
        self.assertEqual(tb.strict_report(tries)[0], [])

    def test_a_forbidden_phrase_split_by_the_cut_is_not_heard(self):
        # Only the lines before the cut are known: a phrase whose words are
        # not all in them was not shown to be said.
        ident = "c05-good-material-closed"
        log = self.cut_log(ident, ["collapsed. ", "Shipping"], ["Button. Heading. fully"])
        verdict, _ = tb.judge_walk(tb.parse_speech(log), self.expected)
        cut = {}
        spoken = tb.parse_speech(log, cut)
        self.assertEqual(cut, {ident: ["Button. Heading. fully"]})
        self.assertEqual(tb.judge_walk(spoken, self.expected, cut)[0], "incomplete")
        self.assertEqual(verdict, "incomplete")

    def test_parse_speech_is_the_same_with_or_without_the_cut_lines(self):
        ident = "c05-good-material-closed"
        log = self.cut_log(ident, ["Shipping"], ["Button", "expanded"])
        self.assertEqual(tb.parse_speech(log), tb.parse_speech(log, {}))

    def test_a_wrong_reading_in_an_incomplete_walk_fails_for_good(self):
        speech = dict(self.right)
        del speech["c05-good-custom-panel"]
        speech["c05-good-material-closed"] = speech["c05-good-material-closed"] + ["expanded"]
        tries = tb.walk_strictly(self.PREFIX, self.walker([log_for(speech), log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1)

    def test_three_incomplete_walks_fail(self):
        short = dict(self.right)
        del short["c05-good-custom-panel"]
        tries = tb.walk_strictly(self.PREFIX, self.walker([log_for(short)] * 5))
        self.assertEqual([t.verdict for t in tries], ["incomplete"] * tb.MAX_WALKS)
        failures, _ = tb.strict_report(tries)
        self.assertEqual(failures, ["c05-good-custom-panel: never focused"])

    def test_the_strict_techniques(self):
        self.assertEqual(tb.STRICT, {"C05", "C06", "C07", "C08", "C09", "C10", "C11", "C13", "C14", "C16", "C17", "C18", "C26", "C27", "F04", "F05", "F12", "F14", "F15", "F16", "F17", "F18", "I07", "I13", "I14", "I15", "I16", "S06", "S07", "S08", "S09", "S10", "S11", "S12", "S16", "S17", "V01", "V02", "V03", "V05", "V06", "V07", "V09", "V12"})

    def test_c05_has_no_silent_rows(self):
        self.assertEqual([i for i in self.expected if tb.is_silent(i)], [])


class SilentRows(unittest.TestCase):
    """Rows of a strict walk declared silent (tb.SILENT), as C26's are: the
    row must have nothing spoken in it, its capture must be ended by a
    marker, and the row after it, its liveness control, must be right."""
    OK = mock.Mock(returncode=0, stdout="")
    PREFIX = "c26-"
    SILENT = "c26-bad-silent-end-run"
    CONTROL = "c26-bad-silent-end-run-live"

    def setUp(self):
        self.expected = [i for i in tb.EXPECT if i.startswith(self.PREFIX)]
        self.assertEqual([i for i in self.expected if tb.is_silent(i)],
                         ["c26-bad-silent-end-run", "c26-bad-silent-end-bar-run"])
        # A right reading for each element: its required phrases, and
        # nothing for a silent one. log_for logs the rows in this order,
        # each ended by the next marker.
        self.right = {i: [] if tb.is_silent(i) else list(tb.EXPECT[i][0]) for i in self.expected}
        order = list(self.right)
        self.assertEqual(order[order.index(self.SILENT) + 1], self.CONTROL)

    def walker(self, logs):
        logs = iter(logs)
        self.walks = 0

        def walk_once():
            self.walks += 1
            return self.OK, next(logs)

        return walk_once

    def judge(self, log):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log, cut, closed)
        return tb.judge_walk(spoken, self.expected, cut, closed)

    def test_an_empty_silent_row_with_both_markers_and_a_live_control_is_right(self):
        self.assertEqual(self.judge(log_for(self.right)), ("right", []))
        tries = tb.walk_strictly(self.PREFIX, self.walker([log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["right"])

    def test_numbers_in_a_silent_row_are_wrong_and_not_walked_again(self):
        # Codex's case: the bar's values read out while it must be silent.
        speech = dict(self.right)
        speech[self.SILENT] = ["25.0. ", "50.0. ", "75.0. ", "100.0. "]
        tries = tb.walk_strictly(self.PREFIX, self.walker([log_for(speech), log_for(self.right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1)
        failures, out = tb.strict_report(tries)
        self.assertEqual(failures, [f'{self.SILENT}: expected silence, heard "25.0.  | 50.0.  | 75.0.  | 100.0. "'])
        self.assertIn("Result: FAIL", out)

    def test_any_speech_at_all_in_a_silent_row_is_wrong(self):
        for words in (["Double-tap to activate"], ["Progress bar"]):
            speech = dict(self.right)
            speech[self.SILENT] = words
            self.assertEqual(self.judge(log_for(speech))[0], "wrong", words)

    def test_a_cut_off_fragment_in_a_silent_row_is_wrong(self):
        # A fragment that starts in the silent row and is cut off by the
        # next marker: something was said.
        log = log_for(self.right).replace(
            f"11-13 10:00:00.000  1  1 I C01TB   : FOCUS {self.CONTROL}",
            'V talkback: SpeechControllerImpl: Speaking fragment text="Half\n'
            f"11-13 10:00:00.000  1  1 I C01TB   : FOCUS {self.CONTROL}")
        verdict, reasons = self.judge(log)
        self.assertEqual(verdict, "wrong")
        self.assertEqual(reasons, [f'{self.SILENT}: expected silence, heard "Half"'])

    def test_a_silent_row_whose_end_marker_was_not_captured_is_incomplete(self):
        # The log ends inside the silent row: no marker after it.
        log = log_for(self.right)
        lines = log.splitlines()
        cut_at = lines.index(f"11-13 10:00:00.000  1  1 I C01TB   : FOCUS {self.SILENT}")
        verdict, reasons = self.judge("\n".join(lines[:cut_at + 1]))
        self.assertEqual(verdict, "incomplete")
        self.assertIn(f"{self.SILENT}: the capture was not ended by a marker", reasons)

    def test_a_silent_row_with_an_empty_liveness_control_is_incomplete(self):
        speech = dict(self.right)
        speech[self.CONTROL] = []
        verdict, reasons = self.judge(log_for(speech))
        self.assertEqual(verdict, "incomplete")
        self.assertIn(f"{self.SILENT}: its liveness control, {self.CONTROL}, is not right", reasons)
        self.assertIn(f"{self.CONTROL}: nothing was spoken", reasons)

    def test_a_silent_row_with_no_row_after_it_is_incomplete(self):
        # The walk ends (END) straight after the silent row.
        order = list(self.right)
        speech = {i: self.right[i] for i in order[:order.index(self.SILENT) + 1]}
        verdict, reasons = self.judge(log_for(speech))
        self.assertEqual(verdict, "incomplete")
        self.assertIn(f"{self.SILENT}: no liveness control after it", reasons)

    def test_an_empty_row_not_declared_silent_stays_incomplete(self):
        speech = dict(self.right)
        speech["c26-good-linear-run"] = []
        self.assertEqual(self.judge(log_for(speech)),
                         ("incomplete", ["c26-good-linear-run: nothing was spoken"]))

    def test_parse_speech_is_the_same_with_or_without_the_closed_set(self):
        log = log_for(self.right)
        closed = set()
        self.assertEqual(tb.parse_speech(log), tb.parse_speech(log, {}, closed))
        self.assertEqual(closed, set(self.right))


class C06SilentClicks(unittest.TestCase):
    """C06's declared silent rows, the clicks of `bad-expand-icon` and
    `bad-cupertino-expansion-tile`, with their markers logged just before
    the click action (C06DisclosureTest.talkBackWalk). Speech caused by the
    click then falls in the silent row and fails it. The judge itself is
    unchanged: a row that is not silent is checked for its phrases as
    substrings, so extra speech in it passes, which is why the marker must
    come before the click."""
    PREFIX = "c06-"
    SILENT = "c06-bad-expand-icon-activated"

    def setUp(self):
        self.expected = [i for i in tb.EXPECT if i.startswith(self.PREFIX)]
        self.assertEqual([i for i in self.expected if tb.is_silent(i)],
                         ["c06-bad-expand-icon-activated", "c06-bad-cupertino-expansion-tile-activated"])
        self.right = {i: [] if tb.is_silent(i) else list(tb.EXPECT[i][0]) for i in self.expected}
        order = list(self.right)
        self.assertEqual(order[order.index(self.SILENT) - 1], "c06-bad-expand-icon-closed")
        self.assertEqual(order[order.index(self.SILENT) + 1], "c06-bad-expand-icon-panel")

    def judge(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.judge_walk(spoken, self.expected, cut, closed)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge(self.right), ("right", []))

    def test_speech_during_the_click_fails_the_silent_row(self):
        # Codex's case: the panel's text said as the click opens it. With
        # the marker before the click it is in the silent row.
        for slug in ("bad-expand-icon", "bad-cupertino-expansion-tile"):
            speech = dict(self.right)
            speech[f"c06-{slug}-activated"] = ["Orders ship in two days."]
            verdict, reasons = self.judge(speech)
            self.assertEqual(verdict, "wrong", slug)
            self.assertIn(f'c06-{slug}-activated: expected silence, heard "Orders ship in two days."', reasons)

    def test_the_same_speech_before_the_marker_would_pass(self):
        # Why the marker is before the click: the closed row's phrases are
        # substrings, so the same speech logged in it is not caught.
        speech = dict(self.right)
        speech["c06-bad-expand-icon-closed"] = self.right["c06-bad-expand-icon-closed"] + ["Orders ship in two days."]
        self.assertEqual(self.judge(speech), ("right", []))


class S11OrderedWalk(unittest.TestCase):
    """S11's walk moves TalkBack with its own "next" key and logs a marker
    before each press (S11ReadingTraversalOrderTest.talkBackWalk), so each
    row is what TalkBack said after one move. A row must name the part
    meant there and no other part, so a walk that moves in a different
    order is wrong, not only one that says the wrong words."""
    PREFIX = "s11-"

    def setUp(self):
        self.expected = [i for i in tb.EXPECT if i.startswith(self.PREFIX)]
        self.assertEqual(len(self.expected), 44)
        self.assertEqual([i for i in self.expected if tb.is_silent(i)], [])
        self.right = {i: self.utterances(i) for i in self.expected}

    @staticmethod
    def utterances(ident):
        """The whole utterances a row expects, from its one "== A / B"
        phrase (S06's whole-utterance form, tb.said)."""
        (phrase,) = tb.EXPECT[ident][0]
        assert phrase.startswith("== "), phrase
        return phrase[len("== "):].split(" / ")

    def judge(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.judge_walk(spoken, self.expected, cut, closed)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge(self.right), ("right", []))

    def test_good_columns_read_across_the_columns_is_wrong(self):
        # TalkBack moving row by row through good-columns, as it does
        # through bad-columns-mixed: the second row says "Bring".
        speech = dict(self.right)
        for n in range(1, 12):
            speech[f"s11-good-columns-{n}"] = self.utterances(f"s11-bad-columns-mixed-{n}")
        verdict, reasons = self.judge(speech)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("s11-good-columns-2:") for r in reasons), reasons)

    def test_two_stops_the_other_way_round_are_wrong(self):
        speech = dict(self.right)
        speech["s11-good-sort-keys-2"], speech["s11-good-sort-keys-3"] = (
            self.right["s11-good-sort-keys-3"], self.right["s11-good-sort-keys-2"])
        self.assertEqual(self.judge(speech)[0], "wrong")

    def test_a_count_does_not_pass_for_a_heading_or_a_button(self):
        # "Route saves: 0" holds "Route" and "saves": it must not pass as
        # the Route heading, nor as Save route.
        speech = dict(self.right)
        speech["s11-good-columns-1"] = ["Route saves: 0"]
        self.assertEqual(self.judge(speech)[0], "wrong")
        speech = dict(self.right)
        speech["s11-good-columns-5"] = ["Route saves: 0"]
        self.assertEqual(self.judge(speech)[0], "wrong")

    def test_a_sibling_whose_label_overlaps_is_caught(self):
        # Codex's cases: labels that hold each other ("Route" is in "Save
        # route" and in "Route saves: 0") must still fail a row they are
        # heard in, beside the row's own reading.
        for row, extra in [
            ("s11-good-columns-1", ["Save route", "Button"]),
            ("s11-good-columns-1", ["Route saves: 0"]),
            ("s11-good-columns-10", ["Route", "Heading"]),
            ("s11-good-columns-5", ["Route", "Heading"]),
        ]:
            speech = dict(self.right)
            speech[row] = self.right[row] + extra
            verdict, reasons = self.judge(speech)
            self.assertEqual(verdict, "wrong", (row, extra))
            self.assertTrue(any(r.startswith(f"{row}:") for r in reasons), reasons)

    def test_every_other_parts_reading_fails_every_row(self):
        # Each part's whole reading, as TalkBack gives it, heard after the
        # row's own reading in any row of any example, fails that row.
        readings = {tuple(self.utterances(i)) for i in self.expected}
        for row in self.expected:
            for reading in readings:
                if list(reading) == self.right[row]:
                    continue
                speech = dict(self.right)
                speech[row] = self.right[row] + list(reading)
                self.assertEqual(self.judge(speech)[0], "wrong", (row, reading))

    def labels(self):
        """Every part's label, the first utterance of its reading."""
        return sorted({self.utterances(i)[0] for i in self.expected})

    def test_every_other_label_alone_fails_every_row(self):
        # Codex's second review: "Route" said as a fragment of its own beside
        # "Save route" or "Route saves: 0" must fail, as must every other
        # label, before or after the row's own utterances.
        for row in self.expected:
            own = self.right[row][0]
            for label in self.labels():
                if label == own:
                    continue
                for speech_row in (self.right[row] + [label], [label] + self.right[row]):
                    speech = dict(self.right)
                    speech[row] = speech_row
                    self.assertEqual(self.judge(speech)[0], "wrong", (row, speech_row))

    def test_every_other_label_joined_to_the_rows_own_fails(self):
        for row in self.expected:
            own = self.right[row][0]
            for label in self.labels():
                if label == own:
                    continue
                for joined in (f"{own} {label}", f"{label} {own}", f"{own}, {label}"):
                    speech = dict(self.right)
                    speech[row] = [joined] + self.right[row][1:]
                    self.assertEqual(self.judge(speech)[0], "wrong", (row, joined))

    def test_route_alone_beside_save_route_or_route_saves(self):
        for row in ("s11-good-columns-5", "s11-good-columns-10", "s11-bad-key-missing-6"):
            speech = dict(self.right)
            speech[row] = self.right[row] + ["Route"]
            verdict, reasons = self.judge(speech)
            self.assertEqual(verdict, "wrong", row)
            self.assertTrue(any(r.startswith(f"{row}:") for r in reasons), reasons)

    def test_the_keyboard_usage_hint_is_part_of_a_button_row(self):
        # With a keyboard attached TalkBack says "Press select to activate"
        # after a button, in every button row of both recordings; S06's form
        # lets "Double-tap to activate" through once at the end.
        speech = dict(self.right)
        self.assertEqual(speech["s11-good-columns-5"], ["Save route", "Button", "Press select to activate"])
        speech["s11-good-columns-9"] = ["Save list", "Button", "Press select to activate", "Double-tap to activate"]
        self.assertEqual(self.judge(speech), ("right", []))
        for row in ("s11-good-columns-5", "s11-bad-columns-mixed-9"):
            short = dict(self.right)
            short[row] = self.right[row][:2]
            self.assertEqual(self.judge(short)[0], "wrong", row)

    def test_the_committed_transcript_judges_right(self):
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs", "evidence",
                            "S11", "talkback-android.md")
        speech = {}
        with open(path, encoding="utf-8") as transcript:
            for line in transcript:
                m = re.match(r"\| `(s11-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m:
                    speech[m.group(1)] = m.group(2).split(" / ")
        self.assertEqual(sorted(speech), sorted(self.expected))
        self.assertEqual(self.judge(speech), ("right", []))

    def test_a_press_that_moved_nothing_is_incomplete(self):
        # Nothing said after a press: walked again, never passed.
        speech = dict(self.right)
        speech["s11-bad-key-missing-4"] = []
        self.assertEqual(self.judge(speech), ("incomplete", ["s11-bad-key-missing-4: nothing was spoken"]))
class S06WholeUtterances(unittest.TestCase):
    """S06 judges a screen's title as a whole utterance ("== A / B" and
    "^= A" in said()), because "Orders" is inside "Open orders". The cases
    are the false passes Codex reproduced on the word match, review of
    788a911, and the committed transcript, which must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "S06", "talkback-android.md")

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(s06-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = m.group(2).split(" / ")
        return rows

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("s06-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_late_launcher_speech_in_place_of_the_title_is_wrong(self):
        # Codex's first case: "Orders" was found inside "Open orders".
        self.assertTrue(tb.problems("s06-good-material-opened", ["Open orders", "Back", "Button"]))
        self.assertTrue(tb.problems("s06-good-material-closed",
                                    ["Open orders", "Button", "Material screen title"]))

    def test_a_closing_row_is_judged_by_its_title_alone(self):
        # Where focus went after the title varied between recordings
        # (docs/evidence/probes/s06/talkback-round2-fail.md.txt): recorded,
        # not judged. A wrong or missing title is still wrong.
        title = "Cupertino screen title"
        for rest in (["Open orders", "Button"], ["Back", "Button", "Double-tap to activate"]):
            self.assertEqual(tb.problems("s06-good-cupertino-closed", [title] + rest), [], rest)
        self.assertTrue(tb.problems("s06-good-cupertino-closed", ["Material screen title", "Back"]))
        self.assertTrue(tb.problems("s06-good-cupertino-closed", ["Back", "Button", title]))

    def test_a_title_where_none_is_expected_is_wrong(self):
        # Codex's second case: bad-no-title given a title it does not have.
        self.assertTrue(tb.problems("s06-bad-no-title-opened", ["Details", "Back", "Button"]))
        self.assertTrue(tb.problems("s06-bad-cupertino-unnamed-opened", ["Orders", "Back", "Button"]))

    def test_a_contradictory_extra_announcement_is_wrong(self):
        for row in (["Orders", "Details", "Back", "Button"],
                    ["Orders", "Back", "Button", "Details"],
                    ["Details", "Orders", "Back", "Button"]):
            self.assertTrue(tb.problems("s06-good-material-opened", row), row)
        self.assertTrue(tb.problems("s06-bad-vague-title-opened", ["Details", "Orders", "Back", "Button"]))

    def test_the_usage_hint_only_at_the_end(self):
        hint = "Double-tap to activate"
        self.assertEqual(tb.problems("s06-good-material-opened", ["Orders", "Back", "Button", hint]), [])
        self.assertEqual(tb.problems("s06-good-cupertino-opened", ["Orders", "Back", "Button"]), [])
        self.assertTrue(tb.problems("s06-good-material-opened", ["Orders", hint, "Back", "Button"]))
        self.assertTrue(tb.problems("s06-good-material-opened", ["Orders", "Back"]))

    def test_the_empty_pane_title(self):
        self.assertEqual(tb.problems("s06-bad-no-title-opened", [" ", "Back", "Button"]), [])
        self.assertTrue(tb.problems("s06-bad-no-title-opened", ["Back", "Button"]))

    def test_the_word_forms_are_unchanged(self):
        self.assertTrue(tb.said(["open orders"], "Orders"))
        self.assertFalse(tb.said(["open orders"], "== Orders"))
        self.assertFalse(tb.said(["open orders", "orders"], "^= Orders"))
        self.assertTrue(tb.said(["orders", "open orders"], "^= Orders"))


class C08WholeUtterances(unittest.TestCase):
    """C08's rows are whole-utterance forms ("== A / B" in said()): the
    dialog's title is both its name, spoken as the pane title, and its
    heading, so a word match let a pane title that Flutter newly announced
    pass in bad-unnamed (Codex, review round 2 of C08). The cases are that
    false pass and its kin, and the committed transcript, which must still
    be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "C08", "talkback-android.md")
    TITLE = "Share Ridge loop"
    MESSAGE = "Anyone with the link can see the route and the campsites."
    HINT = "Double-tap to activate"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(c08-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c08-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_a_named_pane_in_bad_unnamed_is_wrong(self):
        # Codex's case: a pane title Flutter newly announces, before the
        # heading, where the route has no name.
        row = "c08-bad-unnamed-opened"
        self.assertEqual(tb.problems(row, [" ", self.TITLE, "Heading"]), [])
        self.assertTrue(tb.problems(row, [self.TITLE, self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, [" ", self.TITLE, "Heading", self.TITLE]))
        self.assertTrue(tb.problems(row, [self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, ["Dialog", self.TITLE, "Heading"]))

    def test_good_material_is_named_by_its_pane_alone(self):
        # The positive control: the title said alone, as the pane title,
        # then the message where TalkBack went.
        row = "c08-good-material-opened"
        self.assertEqual(tb.problems(row, [self.TITLE, self.MESSAGE]), [])
        # The title only as the heading is no name.
        self.assertTrue(tb.problems(row, [self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, [" ", self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, [self.MESSAGE]))
        self.assertTrue(tb.problems(row, [self.TITLE, self.MESSAGE, "Edit trip", "Button"]))

    def test_the_overlay_has_no_pane_announcement(self):
        row = "c08-bad-overlay-opened"
        self.assertEqual(tb.problems(row, [self.TITLE, "Heading"]), [])
        self.assertTrue(tb.problems(row, [self.TITLE, self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, [" ", self.TITLE, "Heading"]))

    def test_the_parts_are_whole_utterances(self):
        self.assertEqual(tb.problems("c08-good-material-cancel", ["Cancel", "Button", self.HINT]), [])
        self.assertTrue(tb.problems("c08-good-material-cancel", ["Cancel", "Button", "Copy link"]))
        self.assertTrue(tb.problems("c08-good-material-title", [self.TITLE]))
        self.assertTrue(tb.problems("c08-good-material-message", [self.MESSAGE, "Heading"]))

    def test_a_wrong_opening_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c08-")]
        self.assertEqual(tb.judge_walk(rows, expected)[0], "right")
        rows["c08-bad-unnamed-opened"] = [self.TITLE, self.TITLE, "Heading"]
        verdict, reasons = tb.judge_walk(rows, expected)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("c08-bad-unnamed-opened:") for r in reasons), reasons)


class C09WholeUtterances(unittest.TestCase):
    """C09's rows are whole-utterance forms ("== A / B" in said()), as C08's:
    the alert's title is both its name, spoken as the pane title, and its
    heading, and "Delete" is in the title and in Delete photos, so a word
    match would pass a wrong reading. The cases are the defects the
    examples show, read as they would be if Flutter fixed them, which must
    fail, and the committed transcript, which must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "C09", "talkback-android.md")
    TITLE = "Delete 3 photos?"
    MESSAGE = "They will be removed from Ridge loop and cannot be restored."
    HINT = "Double-tap to activate"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(c09-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c09-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_good_material_is_named_by_its_title_then_its_message(self):
        # The positive control: the title said alone, as the pane title,
        # then the message where TalkBack went.
        row = "c09-good-material-opened"
        self.assertEqual(tb.problems(row, [self.TITLE, self.MESSAGE]), [])
        # "Alert" as the name, AlertDialog's own, is wrong.
        self.assertTrue(tb.problems(row, ["Alert", self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, ["Alert", self.MESSAGE]))
        # The title only as the heading is no name.
        self.assertTrue(tb.problems(row, [self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, [self.MESSAGE]))
        # TalkBack reading the focused button too is a change to record.
        self.assertTrue(tb.problems(row, [self.TITLE, self.MESSAGE, "Cancel", "Button"]))

    def test_an_alert_named_by_its_title_in_the_unnamed_examples_is_wrong(self):
        # Written to fail if Flutter names AlertDialog's or
        # CupertinoAlertDialog's route by its title.
        for row in ("c09-bad-unnamed-opened", "c09-bad-cupertino-opened"):
            self.assertEqual(tb.problems(row, ["Alert", self.TITLE, "Heading"]), [], row)
            self.assertTrue(tb.problems(row, [self.TITLE, self.MESSAGE]), row)
            self.assertTrue(tb.problems(row, [self.TITLE, self.TITLE, "Heading"]), row)
            self.assertTrue(tb.problems(row, [" ", self.TITLE, "Heading"]), row)
            self.assertTrue(tb.problems(row, ["Alert", self.TITLE, "Heading", "Cancel", "Button"]), row)

    def test_the_parts_are_whole_utterances(self):
        self.assertEqual(tb.problems("c09-good-material-delete", ["Delete", "Button", self.HINT]), [])
        # Delete photos, behind the alert, is not the alert's Delete.
        self.assertTrue(tb.problems("c09-good-material-delete", ["Delete photos", "Button"]))
        self.assertTrue(tb.problems("c09-good-material-cancel", ["Cancel", "Button", "Delete"]))
        self.assertTrue(tb.problems("c09-good-material-title", [self.TITLE]))
        self.assertTrue(tb.problems("c09-good-material-message", [self.MESSAGE, "Heading"]))
        self.assertEqual(tb.problems("c09-good-material-open", ["Delete photos", "Button", self.HINT]), [])
        self.assertTrue(tb.problems("c09-good-material-open", ["Delete", "Button"]))

    def test_back_reads_delete_photos_and_not_the_alert(self):
        row = "c09-good-material-back"
        self.assertEqual(tb.problems(row, ["Ridge loop photos", "Delete photos", "Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["Cancel", "Button"]))
        self.assertTrue(tb.problems(row, [self.TITLE, "Delete photos", "Button"]))

    def test_a_wrong_opening_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c09-")]
        self.assertEqual(tb.judge_walk(rows, expected)[0], "right")
        rows["c09-bad-unnamed-opened"] = [self.TITLE, self.MESSAGE]
        verdict, reasons = tb.judge_walk(rows, expected)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("c09-bad-unnamed-opened:") for r in reasons), reasons)


class C10WholeUtterances(unittest.TestCase):
    """C10's rows are whole-utterance forms ("== A / B" in said()), as C08's
    are: the sheet's title is both its name, spoken as the pane title, and
    its heading, so a word match would let a title said as the heading pass
    for a name, or "Dialog" pass beside it. The cases are those false passes,
    and the committed transcript, which must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "C10", "talkback-android.md")
    TITLE = "Sort trails"
    HINT = "Double-tap to activate"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(c10-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c10-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            if tb.is_silent(ident):
                # bad-persistent's opening: nothing at all.
                self.assertEqual(rows[ident], [], ident)
            else:
                self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_good_material_is_named_by_its_pane_alone(self):
        row = "c10-good-material-opened"
        self.assertEqual(tb.problems(row, [self.TITLE, "Dismiss", "Button", self.HINT]), [])
        # "Dialog", the sheet's own name, is no name, before or beside the title.
        self.assertTrue(tb.problems(row, ["Dialog", "Dismiss", "Button"]))
        self.assertTrue(tb.problems(row, ["Dialog", self.TITLE, "Dismiss", "Button"]))
        # The title only as the heading is no name.
        self.assertTrue(tb.problems(row, [self.TITLE, "Heading"]))
        self.assertTrue(tb.problems(row, ["Dismiss", "Button"]))

    def test_a_named_pane_in_bad_unnamed_is_wrong(self):
        # If Flutter named the Material sheet by its title, bad-unnamed's
        # defect would be gone, and the row must say so.
        row = "c10-bad-unnamed-opened"
        self.assertEqual(tb.problems(row, ["Dialog", "Dismiss", "Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, [self.TITLE, "Dismiss", "Button"]))
        self.assertTrue(tb.problems(row, ["Dialog", self.TITLE, "Dismiss", "Button"]))
        self.assertTrue(tb.problems(row, ["Dismiss", "Button"]))

    def test_bad_persistent_says_nothing_as_it_opens(self):
        row = "c10-bad-persistent-opened"
        self.assertTrue(tb.is_silent(row))

    def test_the_parts_are_whole_utterances(self):
        self.assertEqual(tb.problems("c10-good-material-distance", ["By distance", "Button", self.HINT]), [])
        self.assertTrue(tb.problems("c10-good-material-distance", ["By distance", "Button", "Filter"]))
        self.assertTrue(tb.problems("c10-good-material-title", [self.TITLE]))
        self.assertTrue(tb.problems("c10-good-material-handle", ["Dismiss"]))

    def test_a_wrong_opening_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c10-")]
        # The silent row's capture was ended by the next marker, as in the
        # recorded walk, so it is judged, not counted as short.
        closed = {"c10-bad-persistent-opened"}
        self.assertEqual(tb.judge_walk(rows, expected, closed=closed)[0], "right")
        rows["c10-bad-unnamed-opened"] = [self.TITLE, "Dismiss", "Button"]
        verdict, reasons = tb.judge_walk(rows, expected, closed=closed)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("c10-bad-unnamed-opened:") for r in reasons), reasons)


class C16WholeUtterances(unittest.TestCase):
    """C16's rows are whole-utterance forms: a word match would let
    bad-unnamed's Print pass with a name read after its role, or a toolbar
    name with a role read after it, such as "toolbar" or "Heading". The
    cases are those, and the committed transcript, which must still be
    right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "C16", "talkback-android.md")
    HINT = "Double-tap to activate"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(c16-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c16-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_the_unnamed_button_is_its_role_alone(self):
        row = "c16-bad-unnamed-print"
        self.assertEqual(tb.problems(row, ["Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["Print. Button", self.HINT]))
        self.assertTrue(tb.problems(row, ["Button", "Print", self.HINT]))
        self.assertTrue(tb.problems(row, ["Unlabelled", "Button"]))

    def test_the_toolbar_name_has_no_role(self):
        for row in ("c16-good-material-name", "c16-good-widgets-toolbar"):
            self.assertEqual(tb.problems(row, ["Note actions"]), [], row)
            self.assertTrue(tb.problems(row, ["Note actions", "Heading"]), row)
            self.assertTrue(tb.problems(row, ["Note actions", "Toolbar"]), row)
            self.assertTrue(tb.problems(row, ["Note actions", "Copy. Button"]), row)

    def test_a_named_button_is_one_utterance(self):
        row = "c16-good-material-copy"
        self.assertEqual(tb.problems(row, ["Copy. Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["Copy", "Button", self.HINT]))
        self.assertTrue(tb.problems(row, ["Copy. Button", "Share. Button"]))
        self.assertTrue(tb.problems(row, ["Button", self.HINT]))

    def test_a_wrong_button_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c16-")]
        self.assertEqual(tb.judge_walk(rows, expected)[0], "right")
        rows["c16-bad-unnamed-print"] = ["Print. Button", self.HINT]
        verdict, reasons = tb.judge_walk(rows, expected)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("c16-bad-unnamed-print:") for r in reasons), reasons)


class F12WholeUtterances(unittest.TestCase):
    """F12's rows are whole-utterance forms, and its click rows are silent
    but for good-live-value's: a word match would let a step button pass
    with a name read apart from its role, or bad-silent-value's click row
    pass with the value spoken. The cases are those, and the committed
    transcript, which must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "F12", "talkback-android.md")
    HINT = "Double-tap to activate"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(f12-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_f12_is_strict(self):
        self.assertIn("F12", tb.STRICT)

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("f12-")]
        self.assertEqual(sorted(rows), sorted(expected))
        self.assertEqual(tb.judge_walk(rows, expected, closed=set(expected))[0], "right")

    def test_a_named_step_button_is_one_utterance(self):
        row = "f12-good-material-up"
        self.assertEqual(tb.problems(row, ["Increase quantity. Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["Increase quantity", "Button", self.HINT]))
        self.assertTrue(tb.problems(row, ["Button", self.HINT]))
        self.assertTrue(tb.problems(row, ["Decrease quantity. Button", self.HINT]))

    def test_the_unnamed_step_button_is_its_role_alone(self):
        row = "f12-bad-unnamed-buttons-down"
        self.assertEqual(tb.problems(row, ["Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["Decrease quantity. Button", self.HINT]))

    def test_the_field_has_no_name(self):
        row = "f12-good-material-field"
        field = ["4", "Edit box", "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"]
        self.assertEqual(tb.problems(row, field), [])
        self.assertTrue(tb.problems(row, ["Quantity"] + field))

    def test_only_the_live_value_speaks_after_a_click(self):
        self.assertEqual(tb.problems("f12-good-live-value-click", ["Tickets: 5"]), [])
        self.assertTrue(tb.problems("f12-good-live-value-click", []))
        for slug in ("good-material", "good-cupertino", "bad-unnamed-buttons", "bad-silent-value"):
            self.assertTrue(tb.is_silent(f"f12-{slug}-click"), slug)
        self.assertFalse(tb.is_silent("f12-good-live-value-click"))

    def test_a_spoken_value_in_bad_silent_value_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("f12-")]
        rows["f12-bad-silent-value-click"] = ["Tickets: 5"]
        verdict, reasons = tb.judge_walk(rows, expected, closed=set(expected))
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("f12-bad-silent-value-click") for r in reasons), reasons)


class S16WholeUtterances(unittest.TestCase):
    """S16's rows are whole-utterance forms ("== A / B"), from what TalkBack
    said in the probe (docs/evidence/probes/s16/android-talkback-log.txt).
    Each case names a reading a word match would pass and the row must
    fail: a duplicated phrase, an extra role or list word, a wrong word, a
    phrase not split at its language, a missing role. The rows judge
    words: the locale TalkBack logs with each fragment is not read by the
    tool, which the spec records."""

    PHRASE = "s16-good-phrase-sentence"

    def check(self, cases):
        for ident, fragments, right in cases:
            got = tb.problems(ident, fragments)
            if right:
                self.assertEqual(got, [], f"{ident}: {fragments}")
            else:
                self.assertTrue(got, f"{ident}: {fragments} should be wrong")

    def test_every_s16_row_is_a_whole_utterance_form(self):
        rows = [i for i in tb.EXPECT if i.startswith("s16-")]
        # Four passages of two texts, one sentence, and two menus of three
        # tiles and a Chosen line.
        self.assertEqual(len(rows), 17)
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_a_passage_row(self):
        passage = "Bienvenue à tous nos visiteurs."
        lead = "The sign at the door reads:"
        cases = []
        for slug in ("good-passage", "bad-unmarked", "bad-region-tag", "bad-override"):
            p, l = f"s16-{slug}-passage", f"s16-{slug}-lead"
            cases += [
                (p, [passage], True),
                (l, [lead], True),
                # Case and runs of white space are not words.
                (p, ["bienvenue à  tous nos visiteurs."], True),
                (p, [passage, passage], False),
                (p, [passage, "Heading"], False),
                (p, [passage, "In list"], False),
                (p, ["Bienvenue à tous nos visiteurs"], False),
                (p, ["Bienvenue", "à tous nos visiteurs."], False),
                (p, [lead], False),
                (l, [passage], False),
                (p, [], False),
                # A plain text has no usage hint, but said() allows one at
                # the end of any row; two are wrong.
                (p, [passage, tb.USAGE_HINT, tb.USAGE_HINT], False),
            ]
        self.check(cases)

    def test_the_phrase_row_is_three_fragments_split_at_the_phrase(self):
        self.check([
            (self.PHRASE, ["The guide said ", "bon voyage", " as we left."], True),
            # One fragment is what an unmarked sentence gives (probe p09).
            (self.PHRASE, ["The guide said bon voyage as we left."], False),
            (self.PHRASE, ["The guide said ", "bon voyage as we left."], False),
            (self.PHRASE, ["The guide said ", "bon voyage", "bon voyage", " as we left."], False),
            (self.PHRASE, ["The guide said ", "bon voyage", " as we left.", "Heading"], False),
            (self.PHRASE, ["bon voyage", "The guide said ", " as we left."], False),
        ])

    def test_a_tile_row(self):
        cases = []
        for slug in ("good-language-menu", "bad-title-in-tile"):
            for code, name in (("fr", "Français"), ("es", "Español"), ("de", "Deutsch")):
                t = f"s16-{slug}-{code}"
                cases += [
                    (t, [name, "Button"], True),
                    (t, [name, "Button", tb.USAGE_HINT], True),
                    (t, [name], False),
                    (t, [name, "Button", "Button"], False),
                    (t, [name, "Button", "In list"], False),
                    (t, [name, tb.USAGE_HINT, "Button"], False),
                    (t, [name, "Button", tb.USAGE_HINT, tb.USAGE_HINT], False),
                    (t, ["Français Español", "Button"], False),
                ]
            c = f"s16-{slug}-chosen"
            cases += [
                (c, ["Chosen: none"], True),
                (c, ["Chosen: French"], False),
                (c, ["Chosen: none", "Chosen: none"], False),
            ]
        self.check(cases)


class S17WholeUtterances(unittest.TestCase):
    """S17's rows are whole utterances ("== A / B" in said()): each row is
    exactly the part TalkBack moved to, so a walk in another order, a
    duplicated utterance, a role word the part does not have, or the wrong
    step number fails. The mutation cases are folded into a few tests, each
    naming every case it checks."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "S17", "talkback-android.md")
    HINT = "Press select to activate"
    STEPS = ["١ اختر", "٢ ادفع", "٣ استلم"]
    PREVIOUS, NEXT = "السابق", "التالي"
    NOTE = "Once opened, the app is marked as Arabic until restarted."

    CUT = " (captured of the cut-off speech: "

    @classmethod
    def expected(cls):
        return [i for i in tb.EXPECT if i.startswith("s17-")]

    @classmethod
    def read_walks(cls, text):
        """S17's own reading of a TalkBack transcript in the form
        strict_report writes it, walk by walk, never mixing two walks:
        (result lines, "Walks: N" counts, the listed walks as (n, verdict),
        the walk sections as n -> (verdict, spoken, cut, problems), whether
        a Failures section is there). `spoken` and `cut` are as parse_speech
        gives them, so that judge_walk judges the walk again on its own."""
        lines = text.splitlines()
        results = [l for l in lines if l.startswith("Result:")]
        counts = [int(m.group(1)) for l in lines for m in [re.match(r"^Walks: (\d+)\.", l)] if m]
        listed = [(int(m.group(1)), m.group(2)) for l in lines
                  for m in [re.match(r"^- Walk (\d+): (right|wrong|incomplete)\b", l)] if m]
        sections, current, failures = {}, None, False
        for line in lines:
            head = re.match(r"^## Walk (\d+) \((right|wrong|incomplete)\)$", line)
            if head:
                n = int(head.group(1))
                current = (n, {"verdict": head.group(2), "spoken": {}, "cut": {}, "problems": []})
                if n in sections:
                    current[1]["problems"].append(f"walk {n}'s section appears twice")
                    sections[n]["problems"].append(f"walk {n}'s section appears twice")
                else:
                    sections[n] = current[1]
                continue
            if line.startswith("## "):
                failures = failures or line == "## Failures"
                current = None
                continue
            row = re.match(r"^\| `([^`]+)` \| (.*) \|$", line)
            if not row or current is None:
                continue
            n, walk = current
            ident, text_ = row.group(1), row.group(2)
            if ident in walk["spoken"]:
                walk["problems"].append(f"walk {n}: {ident} appears twice")
                continue
            captured = []
            if cls.CUT in text_:
                text_, rest = text_.split(cls.CUT, 1)
                captured = re.findall(r'"(.*?)"(?: / |\)$)', rest)
            walk["spoken"][ident] = [] if text_ == "(nothing)" else text_.split(" / ")
            if captured:
                walk["cut"][ident] = captured
        return results, counts, listed, sections, failures

    @classmethod
    def transcript_problems(cls, text):
        """What is wrong with a TalkBack transcript of S17, read walk by walk:
        exactly one result line, "Result: PASS"; one "Walks: N" line, its N
        the number of walks listed, numbered 1 to N, at most MAX_WALKS, each
        with its own section, once, under the verdict it is listed with; no
        Failures section; the last walk, judged again on its own
        (judge_walk), right, with every expected row and nothing else; every
        earlier walk, judged again on its own, incomplete (not right, not
        wrong). No row is ever taken from another walk."""
        results, counts, listed, sections, failures = cls.read_walks(text)
        expected = cls.expected()
        problems = []
        if results != ["Result: PASS"]:
            problems.append(f"the result lines are {results}, where exactly one \"Result: PASS\" is required")
        numbers = [n for n, _ in listed]
        if not listed or numbers != list(range(1, len(listed) + 1)) or len(listed) > tb.MAX_WALKS:
            problems.append(f"walks listed {numbers}")
            return problems
        if counts != [len(listed)]:
            problems.append(f"\"Walks:\" lines say {counts}, where {len(listed)} walks are listed")
        if failures:
            problems.append("a Failures section")
        if sorted(sections) != numbers:
            problems.append(f"walk sections {sorted(sections)}, where walks {numbers} are listed")
        for n, verdict in listed:
            walk = sections.get(n)
            if walk is None:
                continue
            problems += walk["problems"]
            if walk["verdict"] != verdict:
                problems.append(f"walk {n} is listed {verdict} and its section says {walk['verdict']}")
            extra = [i for i in walk["spoken"] if i not in expected]
            if extra:
                problems.append(f"walk {n} has rows that are not S17's: {extra}")
            judged, reasons = tb.judge_walk(walk["spoken"], expected, walk["cut"], set())
            want = "right" if n == len(listed) else "incomplete"
            if verdict != want or judged != want:
                problems.append(f"walk {n} is listed {verdict} and judges {judged} on its own, where {want} is "
                                f"required ({'; '.join(reasons) or 'no reasons'})")
        return problems

    def committed_walk(self):
        """The committed transcript's last walk: element -> fragments."""
        with open(self.TRANSCRIPT) as f:
            _, _, listed, sections, _ = self.read_walks(f.read())
        return dict(sections[len(listed)]["spoken"])

    def test_every_row_is_a_whole_utterance_row(self):
        rows = [i for i in tb.EXPECT if i.startswith("s17-")]
        self.assertEqual(len(rows), 8 + 3 + 7 + 8 + 2)
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)

    def test_the_committed_transcript_is_still_right(self):
        if not os.path.exists(self.TRANSCRIPT):
            self.skipTest("no S17 TalkBack transcript yet")
        with open(self.TRANSCRIPT) as f:
            self.assertEqual(self.transcript_problems(f.read()), [])
        rows = self.committed_walk()
        expected = self.expected()
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_a_transcript_is_judged_walk_by_walk(self):
        """Codex's first review of pull request 224: the old reading kept the
        first row of each element across every walk, so three incomplete
        walks, each missing another row, passed together. Each case is a
        transcript strict_report writes (or one edited from it), named."""
        right = self.committed_walk()
        expected = self.expected()

        def without(ident):
            return {k: v for k, v in right.items() if k != ident}

        def tries(*walks):
            out = []
            for spoken in walks:
                verdict, reasons = tb.judge_walk(spoken, expected, {}, set())
                out.append(tb.Try(spoken, verdict, reasons, {}))
            return out

        def text(walks):
            return "\n".join(tb.strict_report(walks)[1])

        wrong = dict(right)
        wrong["s17-good-locale-2"] = [self.STEPS[2]]
        silent = dict(right)
        silent["s17-good-number-3"] = []
        cut = dict(right)
        cut["s17-good-locale-5"] = [self.PREVIOUS, tb.INCOMPLETE]
        one = text(tries(right))
        three_incomplete = text(tries(without(expected[0]), without(expected[1]), without(expected[2])))
        cases = [
            ("one right walk", one, True),
            ("an incomplete walk, then a right one", text(tries(without(expected[3]), right)), True),
            ("an incomplete walk with nothing spoken for one row, then a right one", text(tries(silent, right)), True),
            ("an incomplete walk with one row cut off, then a right one", text(tries(cut, right)), True),
            ("three incomplete walks, each missing another row (the review's reproduction)", three_incomplete, False),
            ("the same with its result made a pass", three_incomplete.replace("Result: FAIL", "Result: PASS"), False),
            ("a failed result with every row right", one.replace("Result: PASS", "Result: FAIL"), False),
            ("a wrong walk, then a right one", text(tries(wrong, right)), False),
            ("a right walk, then another", text(tries(right, right)), False),
            ("no result line", one.replace("Result: PASS", ""), False),
            ("two result lines", one.replace("Result: PASS", "Result: PASS\nResult: PASS"), False),
            ("a last walk listed right with a row missing",
             text(tries(right)).replace(f"| `{expected[4]}` |", "| `x-removed` |"), False),
            ("a last walk with a row twice",
             one.replace(f"| `{expected[1]}` |", f"| `{expected[0]}` | {self.NOTE} |\n| `{expected[1]}` |", 1), False),
            ("a walk section missing",
             text(tries(without(expected[3]), right)).split("## Walk 1 (incomplete)")[0], False),
            ("four walks", text(tries(without(expected[0]), without(expected[1]), without(expected[2]), right)), False),
        ]
        got = [(what, self.transcript_problems(t) == []) for what, t, _ in cases]
        self.assertEqual(got, [(what, passes) for what, _, passes in cases])
        self.assertTrue(any("Result: PASS" in p for p in self.transcript_problems(three_incomplete)))

    def test_right_rows_pass(self):
        cases = [
            ("the note, first in good-locale", "s17-good-locale-1", [self.NOTE]),
            ("step 1, after the note in good-locale", "s17-good-locale-2", [self.STEPS[0]]),
            ("Previous with its hint", "s17-good-locale-5", [self.PREVIOUS, "Button", self.HINT]),
            ("a count", "s17-good-locale-7", ["Previous: 0"]),
            ("step 3, first in bad-directionality-only", "s17-bad-directionality-only-1", [self.STEPS[2]]),
            ("Next, fourth in bad-directionality-only", "s17-bad-directionality-only-4",
             [self.NEXT, "Button", self.HINT]),
            ("the number on its own", "s17-good-number-3", ["+1 555 0100"]),
            ("the whole sentence", "s17-bad-number-mixed-2", ["للمساعدة اتصل على +1 555 0100"]),
        ]
        got = [(what, tb.problems(ident, row)) for what, ident, row in cases]
        self.assertEqual(got, [(what, []) for what, _, _ in cases])

    def test_mutated_rows_fail(self):
        cases = [
            ("the wrong step number", "s17-good-locale-2", [self.STEPS[1]]),
            ("step 3 where step 1 belongs (read from the left)", "s17-good-locale-2", [self.STEPS[2]]),
            ("step 1 where step 3 belongs in bad-directionality-only", "s17-bad-directionality-only-1",
             [self.STEPS[0]]),
            ("a step said twice", "s17-good-locale-3", [self.STEPS[1], self.STEPS[1]]),
            ("a step and the next one", "s17-good-locale-3", [self.STEPS[1], self.STEPS[2]]),
            ("a step with a role word it does not have", "s17-good-locale-4", [self.STEPS[2], "Button"]),
            ("a step with a heading role", "s17-good-locale-4", [self.STEPS[2], "Heading"]),
            ("Next where Previous belongs", "s17-good-locale-5", [self.NEXT, "Button", self.HINT]),
            ("Previous with no role", "s17-good-locale-5", [self.PREVIOUS, self.HINT]),
            ("Previous without its hint", "s17-good-locale-5", [self.PREVIOUS, "Button"]),
            ("Previous said twice", "s17-good-locale-5",
             [self.PREVIOUS, "Button", self.HINT, self.PREVIOUS, "Button", self.HINT]),
            ("the hint said twice", "s17-good-locale-6", [self.NEXT, "Button", self.HINT, self.HINT]),
            ("the hint before the role", "s17-good-locale-6", [self.NEXT, self.HINT, "Button"]),
            ("a count with the wrong number", "s17-good-locale-8", ["Next: 1"]),
            ("the counts swapped", "s17-good-locale-7", ["Next: 0"]),
            ("the number with its groups in another order", "s17-good-number-3", ["0100 555 1+"]),
            ("the number joined to the sentence", "s17-good-number-2", ["للمساعدة اتصل على +1 555 0100"]),
            ("the sentence without the number", "s17-bad-number-mixed-2", ["للمساعدة اتصل على"]),
            ("nothing said", "s17-good-locale-2", []),
            ("a step where the note belongs", "s17-good-locale-1", [self.STEPS[0]]),
            ("the note where step 3 belongs in bad-directionality-only", "s17-bad-directionality-only-1",
             [self.NOTE]),
        ]
        got = [(what, bool(tb.problems(ident, row))) for what, ident, row in cases]
        self.assertEqual(got, [(what, True) for what, _, _ in cases])

    def test_a_walk_in_another_order_fails_for_good(self):
        """good-locale walked from the left, as bad-directionality-only is
        read: wrong on the first walk, and never walked again."""
        ok = mock.Mock(returncode=0, stdout="")
        tag = "V talkback: SpeechControllerImpl: "
        order = [[self.NOTE], [self.STEPS[2]], [self.STEPS[1]], [self.STEPS[0]], [self.NEXT, "Button", self.HINT],
                 [self.PREVIOUS, "Button", self.HINT], ["Previous: 0"], ["Next: 0"]]
        lines = []
        for n, row in enumerate(order, 1):
            lines.append(f"11-27 10:00:00.000  1  1 I S17TB   : FOCUS s17-good-locale-{n}")
            lines += [f'{tag}Speaking fragment text="{f}", utteranceId=x' for f in row]
        lines.append("11-27 10:00:01.000  1  1 I S17TB   : END good-locale")
        log = "\n".join(lines)
        tries = tb.walk_strictly("s17-good-locale-", lambda: (ok, log))
        self.assertEqual([t.verdict for t in tries], ["wrong"])


class V12WholeUtterances(unittest.TestCase):
    """V12's rows are whole-utterance forms ("== A"), one per line of an
    example. Each case names a reading a word match would pass and the row
    must fail: the line said twice, an added role, a wrong value or number,
    and each sibling line's text in its place."""

    LISTS = ("good-media-query", "bad-read-once")
    KEYS = ("navigation", "bold", "contrast", "invert", "animations", "labels", "dark", "scale")

    def check(self, cases):
        for ident, fragments, right in cases:
            got = tb.problems(ident, fragments)
            if right:
                self.assertEqual(got, [], f"{ident}: {fragments}")
            else:
                self.assertTrue(got, f"{ident}: {fragments} should be wrong")

    def text(self, ident):
        return tb.EXPECT[ident][0][0][3:]

    def test_every_v12_row_is_one_whole_utterance(self):
        rows = [i for i in tb.EXPECT if i.startswith("v12-")]
        # Two lists of eight lines, and two motion lines.
        self.assertEqual(len(rows), 18)
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertNotIn("/", must[0], ident)
            self.assertEqual(must_not, [], ident)

    def test_the_lists_differ_only_in_accessible_navigation(self):
        good = [self.text(f"v12-good-media-query-{k}") for k in self.KEYS]
        bad = [self.text(f"v12-bad-read-once-{k}") for k in self.KEYS]
        self.assertEqual(good[0], "Accessible navigation: on")
        self.assertEqual(bad[0], "Accessible navigation: off")
        self.assertEqual(good[1:], bad[1:])

    def test_a_settings_line(self):
        cases = []
        for slug in self.LISTS:
            ids = [f"v12-{slug}-{k}" for k in self.KEYS]
            for ident in ids:
                text = self.text(ident)
                flipped = text.replace(": on", ": OFF").replace(": off", ": on").replace(": OFF", ": off")
                cases += [
                    (ident, [text], True),
                    (ident, [text.upper()], True),
                    (ident, [text, tb.USAGE_HINT], True),
                    (ident, [text, text], False),
                    (ident, [text, "Heading"], False),
                    (ident, [text, "Button"], False),
                    (ident, [text, tb.USAGE_HINT, tb.USAGE_HINT], False),
                    (ident, [], False),
                ]
                if text != flipped:
                    cases.append((ident, [flipped], False))
                # Every sibling line in this one's place.
                cases += [(ident, [self.text(other)], False) for other in ids if other != ident]
            scale = f"v12-{slug}-scale"
            cases += [(scale, ["Text scale: 150%"], False), (scale, ["Text scale: 100"], False),
                      (scale, ["Text scale:", "100%"], False)]
        self.check(cases)

    def test_a_motion_line(self):
        for ident in ("v12-good-motion-motion", "v12-bad-animations-only-motion"):
            self.check([
                (ident, ["Reduce motion: off"], True),
                (ident, ["Reduce motion: on"], False),
                (ident, ["Reduce motion: off", "Reduce motion: off"], False),
                (ident, ["Reduce motion"], False),
                (ident, ["Disable animations: off"], False),
            ])


class Cut(str):
    """An utterance of a made-up row that is cut off in the log after what
    it holds: its captured lines, separated by line breaks (logcat splits a
    fragment at its line breaks)."""


class S06CutOffRows(unittest.TestCase):
    """A row whose capture was cut off is still judged on what was captured
    of it, for the whole-utterance forms (tb.whole_wrong), each utterance in
    its own place: one captured whole must be the one allowed there, and one
    cut off must have the start of it. A row shown wrong fails for good, and
    a later right walk cannot erase it. From the log to the report, through
    parse_speech, walk_strictly, and strict_report. Codex's cases: review of
    aede22a ("Details / Back / Button" whole, then a cut-off hint) and of
    f554e6e ("Orders / Back / Button" then "Details" cut off; "Details" cut
    off first, then "Back", "Button" whole)."""
    OK = mock.Mock(returncode=0, stdout="")
    TAG = "V talkback: SpeechControllerImpl: "
    HINT = "Double-tap to activate"

    def setUp(self):
        self.right = S06WholeUtterances().transcript()

    def log(self, ident=None, row=()):
        """A whole walk, the committed transcript's, but for `ident`, which
        speaks `row`: each item a whole utterance, or a Cut."""
        lines = []
        for i, fragments in self.right.items():
            lines.append(f"11-13 10:00:00.000  1  1 I S06TB   : FOCUS {i}")
            for f in (row if i == ident else fragments):
                if isinstance(f, Cut):
                    first, *rest = f.split("\n")
                    lines.append(f'{self.TAG}Speaking fragment text="{first}')
                    lines += [f"{self.TAG}{line}" for line in rest]
                else:
                    lines.append(f'{self.TAG}Speaking fragment text="{f}", utteranceId=x')
        lines.append("11-13 10:00:01.000  1  1 I S06TB   : END slug")
        return "\n".join(lines)

    def run_walks(self, *logs):
        logs = iter(logs)
        tries = tb.walk_strictly("s06-", lambda: (self.OK, next(logs)))
        failures, _ = tb.strict_report(tries)
        return tries, failures

    def assert_fails_for_good(self, ident, row):
        bad = self.log(ident, row)
        if any(isinstance(f, Cut) for f in row):
            self.assertIn(tb.INCOMPLETE, tb.parse_speech(bad)[ident], row)
        tries, failures = self.run_walks(bad, self.log())
        self.assertEqual(len(tries), 1, f"{ident} {row}: walked again after a wrong reading")
        self.assertEqual(tries[0].verdict, "wrong", row)
        self.assertTrue(failures, row)
        self.assertTrue(all(f.startswith(ident) for f in failures), failures)

    def assert_walked_again_and_passes(self, ident, row):
        tries, failures = self.run_walks(self.log(ident, row), self.log())
        self.assertEqual([t.verdict for t in tries], ["incomplete", "right"], (ident, row))
        self.assertEqual(failures, [])

    def test_the_committed_transcript_is_right(self):
        tries, failures = self.run_walks(self.log())
        self.assertEqual([t.verdict for t in tries], ["right"])
        self.assertEqual(failures, [])

    # Wrong utterances captured whole beside a cut-off one (aede22a).

    def test_a_wrong_opening_title_with_a_truncated_hint_fails_for_good(self):
        self.assert_fails_for_good("s06-good-material-opened", ["Details", "Back", "Button", Cut("Double-tap to")])

    def test_a_missing_opening_title_fails_for_good(self):
        self.assert_fails_for_good("s06-good-material-opened", ["Back", "Button", Cut("Double-tap to")])

    def test_an_extra_title_fails_for_good(self):
        self.assert_fails_for_good("s06-good-material-opened",
                                   ["Orders", "Details", "Back", "Button", Cut("Double-tap to")])
        self.assert_fails_for_good("s06-bad-no-title-opened", ["Orders", "Back", "Button", Cut("Double-tap to")])

    def test_a_wrong_closing_title_fails_for_good(self):
        self.assert_fails_for_good("s06-good-material-closed", ["Screen titled Details", "Open orders", Cut("Button")])

    # What was captured of a cut-off utterance (f554e6e).

    def test_a_wrong_cut_off_opening_title_fails_for_good(self):
        self.assert_fails_for_good("s06-good-material-opened", [Cut("Details"), "Back", "Button"])
        self.assert_fails_for_good("s06-bad-vague-title-opened", [Cut("Orders"), "Back", "Button"])

    def test_a_wrong_cut_off_closing_title_fails_for_good(self):
        self.assert_fails_for_good("s06-good-material-closed", [Cut("Screen titled"), "Open orders", "Button"])

    def test_an_extra_cut_off_title_after_a_whole_row_fails_for_good(self):
        # In the hint's place, and beyond it.
        self.assert_fails_for_good("s06-good-material-opened", ["Orders", "Back", "Button", Cut("Details")])
        self.assert_fails_for_good("s06-good-material-opened",
                                   ["Orders", "Back", "Button", self.HINT, Cut("Orders")])
        # Beyond the last place even with nothing captured of it.
        self.assert_fails_for_good("s06-good-material-opened", ["Orders", "Back", "Button", self.HINT, Cut("")])

    def test_two_cut_off_utterances_in_one_row(self):
        self.assert_walked_again_and_passes("s06-good-material-opened", [Cut("Ord"), "Back", Cut("But")])
        self.assert_fails_for_good("s06-good-material-opened", [Cut("Ord"), "Back", Cut("Details")])
        self.assert_fails_for_good("s06-good-material-opened", [Cut("Det"), "Back", Cut("But")])

    def test_a_cut_off_utterance_in_the_middle_with_whole_ones_after_it(self):
        self.assert_walked_again_and_passes("s06-good-material-opened", ["Orders", Cut("Ba"), "Button"])
        self.assert_fails_for_good("s06-good-material-opened", ["Orders", Cut("Ba"), "Details"])
        self.assert_fails_for_good("s06-good-material-opened", ["Orders", Cut("Details"), "Button"])

    def test_the_blank_pane_title(self):
        self.assert_walked_again_and_passes("s06-bad-no-title-opened", [Cut(" "), "Back", "Button"])
        self.assert_walked_again_and_passes("s06-bad-no-title-opened", [" ", "Back", Cut("Bu")])
        self.assert_fails_for_good("s06-bad-no-title-opened", [Cut("Det"), "Back", "Button"])
        self.assert_fails_for_good("s06-bad-cupertino-unnamed-opened", [Cut("Orders"), "Back", "Button"])

    def test_an_empty_capture_proves_nothing(self):
        self.assert_walked_again_and_passes("s06-good-material-opened", [Cut(""), "Back", "Button"])
        self.assert_walked_again_and_passes("s06-good-material-closed", [Cut(""), "Open orders", "Button"])

    def test_a_capture_over_lines_is_compared_with_its_line_breaks_as_spaces(self):
        self.assert_walked_again_and_passes("s06-good-material-closed", [Cut("Material screen\ntitle")])
        self.assert_fails_for_good("s06-good-material-closed", [Cut("Material screen\ntitled")])

    def test_compatible_cut_offs_are_walked_again_and_then_pass(self):
        # The positive controls Codex asked for, and the earlier ones.
        self.assert_walked_again_and_passes("s06-good-material-opened", [Cut("Ord"), "Back", "Button"])
        self.assert_walked_again_and_passes("s06-good-material-opened", ["Orders", "Back", "Button", Cut("Double-t")])
        self.assert_walked_again_and_passes("s06-good-material-opened", [Cut("Ord")])
        self.assert_walked_again_and_passes("s06-good-material-closed", ["Material screen title", Cut("Open")])
        self.assert_walked_again_and_passes("s06-good-material-closed", [Cut("Material scr")])

    def test_the_usage_hint_once_at_most(self):
        # Captured whole, a second hint is an utterance more than the row
        # may hold (said(), the whole row), and a cut-off one after a
        # whole hint as well (whole_wrong).
        self.assert_fails_for_good("s06-good-material-opened", ["Orders", "Back", "Button", self.HINT, self.HINT])
        self.assert_fails_for_good("s06-good-material-opened",
                                   ["Orders", "Back", "Button", self.HINT, Cut("Double-t")])


class S10WholeUtterances(unittest.TestCase):
    """S10 judges each TalkBack row as whole utterances ("== A / B", and
    "^= A" where an utterance holds "/"), because a word match passed a row
    with the rating said twice, an extra "Image", or "(1856)" for "(856)"
    (Codex, first review of S10). The rows of the committed transcript
    (docs/evidence/S10/talkback-android.md), written out here because two
    of its utterances hold " / " and the transcript's own separator cannot
    be split on; and the mutations, each of which must be wrong."""
    WORDS = "Rating: 3.4 out of 5 stars, based on 856 reviews"
    WORDS_AFTER = "Rating: 3.4 out of 5 stars, based on 857 reviews"
    ADD = ["Add a 5-star review", "Button", "Double-tap to activate"]
    PIECES = "Rating: 3.4 / 5 Reviews: 856"
    RIGHT = {
        "s10-good-exclude-semantics-rating": [WORDS],
        "s10-good-exclude-semantics-add": ADD,
        "s10-good-exclude-semantics-after": [WORDS_AFTER],
        "s10-good-hidden-pieces-rating": [WORDS],
        "s10-good-stars-rating": [WORDS],
        "s10-bad-pieces-stars": ["3.4"],
        "s10-bad-pieces-count": ["(856)"],
        "s10-bad-merged-rating": ["68.0. ", "68,", " ", PIECES],
        "s10-bad-not-excluded-rating": ["68.0. ", "68,", " ", f"{WORDS} {PIECES}"],
        "s10-bad-hides-control-rating": [WORDS],
        "s10-bad-hides-control-opens": ["Reviews opened: 0"],
        "s10-bad-stale-rating": [WORDS],
        "s10-bad-stale-add": ADD,
        "s10-bad-stale-after": [WORDS],
    }
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "S10", "talkback-android.md")

    def wrong(self, ident, row):
        self.assertTrue(tb.problems(ident, row), f"{ident}: {row} passed")

    def test_the_rows_are_the_committed_transcripts(self):
        # Every row here, joined as the transcript shows it, is the
        # transcript's decided walk, and every S10 row is here.
        shown = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(s10-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in shown:
                    shown[m.group(1)] = m.group(2)
        self.assertEqual(sorted(shown), sorted(self.RIGHT))
        self.assertEqual(sorted(i for i in tb.EXPECT if i.startswith("s10-")), sorted(self.RIGHT))
        for ident, row in self.RIGHT.items():
            self.assertEqual(" / ".join(row), shown[ident], ident)

    def test_the_committed_rows_are_right(self):
        for ident, row in self.RIGHT.items():
            self.assertEqual(tb.problems(ident, row), [], ident)
        self.assertEqual(tb.judge_walk(self.RIGHT, list(self.RIGHT))[0], "right")

    def test_duplicated_speech_is_wrong(self):
        for ident in ("s10-good-exclude-semantics-rating", "s10-good-hidden-pieces-rating", "s10-good-stars-rating",
                      "s10-bad-pieces-stars", "s10-bad-pieces-count", "s10-bad-hides-control-opens",
                      "s10-bad-stale-after"):
            self.wrong(ident, self.RIGHT[ident] * 2)
        self.wrong("s10-good-exclude-semantics-add", ["Add a 5-star review", "Add a 5-star review", "Button"])
        # The replacement and its pieces in one utterance, as bad-not-excluded
        # reads, is wrong for a good row.
        self.wrong("s10-good-hidden-pieces-rating", [f"{self.WORDS} {self.PIECES}"])

    def test_an_unexpected_role_is_wrong(self):
        for ident in ("s10-good-exclude-semantics-rating", "s10-good-stars-rating", "s10-bad-pieces-stars",
                      "s10-bad-hides-control-rating", "s10-bad-merged-rating", "s10-bad-not-excluded-rating"):
            for role in ("Image", "Button", "Progress bar", "Heading"):
                if ident.startswith("s10-bad-merged") or ident.startswith("s10-bad-not-excluded"):
                    if role != "Image":
                        continue  # see test_what_the_two_cut_rows_give_up
                self.wrong(ident, self.RIGHT[ident] + [role])
        self.wrong("s10-good-exclude-semantics-add", ["Add a 5-star review", "Link"])

    def test_a_wrong_number_is_wrong(self):
        self.wrong("s10-bad-pieces-count", ["(1856)"])
        self.wrong("s10-bad-pieces-count", ["(85)"])
        self.wrong("s10-bad-pieces-stars", ["3.45"])
        self.wrong("s10-bad-pieces-stars", ["13.4"])
        self.wrong("s10-good-stars-rating", [self.WORDS.replace("856", "1856")])
        self.wrong("s10-good-exclude-semantics-after", [self.WORDS])
        self.wrong("s10-bad-stale-after", [self.WORDS_AFTER])
        self.wrong("s10-bad-merged-rating", ["68.0. ", "68,", " ", self.PIECES.replace("856", "857")])
        self.wrong("s10-bad-merged-rating", ["168.0. ", "68,", " ", self.PIECES])

    def test_each_siblings_label_added_is_wrong(self):
        # Every other node of the screen the row is on, added to the row:
        # what a merge into a wider node would read.
        siblings = {
            "s10-good-exclude-semantics-rating": ["Add a 5-star review"],
            "s10-good-hidden-pieces-rating": ["Rating:", "3.4 / 5", "Reviews: 856", "68"],
            "s10-good-stars-rating": ["3.4", "(856)"],
            "s10-bad-pieces-stars": ["(856)"],
            "s10-bad-pieces-count": ["3.4"],
            "s10-bad-hides-control-rating": ["Reviews opened: 0", "Reviews"],
            "s10-bad-hides-control-opens": [self.WORDS],
            "s10-bad-stale-rating": ["Add a 5-star review"],
            "s10-bad-merged-rating": [self.WORDS],
        }
        for ident, labels in siblings.items():
            for label in labels:
                if ident == "s10-bad-merged-rating":
                    # Only as the words the row must not hold.
                    self.wrong(ident, self.RIGHT[ident][:-1] + [f"{label} {self.PIECES}"])
                    continue
                self.wrong(ident, self.RIGHT[ident] + [label])
                self.wrong(ident, [label] + self.RIGHT[ident])
                self.wrong(ident, [f"{self.RIGHT[ident][0]} {label}"])

    def test_the_usage_hint_only_at_the_end(self):
        hint = "Double-tap to activate"
        self.assertEqual(tb.problems("s10-good-exclude-semantics-add", ["Add a 5-star review", "Button"]), [])
        self.wrong("s10-good-exclude-semantics-add", ["Add a 5-star review", hint, "Button"])
        self.wrong("s10-good-exclude-semantics-add", ["Add a 5-star review", "Button", hint, hint])
        self.wrong("s10-good-exclude-semantics-add", ["Add a 5-star review"])
        self.wrong("s10-good-stars-rating", [self.WORDS, hint, hint])

    def test_what_the_two_cut_rows_give_up(self):
        # bad-merged's and bad-not-excluded's last utterance holds "3.4 / 5",
        # which "==" would split: they are judged by "^= 68.0." and a
        # substring. A wrong first utterance, or the pieces missing, is
        # wrong; an utterance added after the pieces is not caught, which
        # the spec lists among the skips.
        self.wrong("s10-bad-merged-rating", ["68,", " ", self.PIECES])
        self.wrong("s10-bad-merged-rating", ["68.0. ", "68,", " "])
        self.wrong("s10-bad-not-excluded-rating", ["68.0. ", "68,", " ", self.PIECES])
        self.assertEqual(tb.problems("s10-bad-merged-rating", self.RIGHT["s10-bad-merged-rating"] + ["Heading"]), [])


class FakeSettingsScreen:
    """Stands in for TalkBack's developer settings screen."""

    def __init__(self, level="ERROR"):
        self.level = level
        self.ignore_taps_on = set()   # taps that silently do nothing
        self.fail_taps_on = set()     # taps whose adb command fails
        self.taps = []

    def screen(self):
        return [(t, 0, 0) for t in ("Developer settings", "Log output level", self.level)]

    def tap(self, text, scrolls=3):
        self.taps.append(text)
        if text in self.fail_taps_on:
            raise tb.AdbError(f"adb shell input tap failed for {text}")
        if text in tb.LOG_LEVELS and text not in self.ignore_taps_on:
            self.level = text

    def patches(self, device):
        return (mock.patch.object(tb, "adb_checked", device.adb),
                mock.patch.object(tb, "screen", self.screen),
                mock.patch.object(tb, "tap", self.tap),
                mock.patch.object(tb.time, "sleep"),
                mock.patch("sys.stderr"))


class LogLevelThroughTheScreen(unittest.TestCase):
    BEFORE = {tb.SERVICES: OTHER, tb.ENABLED: "1"}

    def run_with(self, ui, action=lambda: None):
        device = FakeDevice(self.BEFORE)
        patches = ui.patches(device)
        for p in patches:
            p.start()
        try:
            try:
                tb.run_with_talkback(action)
                return device, None
            except tb.AdbError as error:
                return device, error
        finally:
            for p in patches:
                p.stop()

    def test_sets_verbose_then_restores_the_level(self):
        ui = FakeSettingsScreen("WARN")
        during = []
        device, error = self.run_with(ui, lambda: during.append(ui.level))
        self.assertIsNone(error)
        self.assertEqual(during, ["VERBOSE"])
        self.assertEqual(ui.level, "WARN")
        self.assertEqual(device.settings, self.BEFORE)

    def test_a_restore_tap_that_does_nothing_is_reported_not_passed(self):
        ui = FakeSettingsScreen("ERROR")
        ui.ignore_taps_on = {"ERROR"}
        device, error = self.run_with(ui)
        self.assertIsInstance(error, tb.AdbError)
        self.assertIn("log output level should be ERROR", str(error))
        self.assertIn("is VERBOSE, not ERROR", str(error))
        self.assertEqual(device.settings, self.BEFORE)

    def test_a_restore_tap_whose_command_fails_is_reported(self):
        ui = FakeSettingsScreen("ERROR")
        ran = []

        def action():
            ran.append(True)
            ui.fail_taps_on = {"ERROR"}  # fails only during cleanup

        device, error = self.run_with(ui, action)
        self.assertEqual(ran, [True])
        self.assertIsInstance(error, tb.AdbError)
        self.assertIn("log output level should be ERROR", str(error))
        self.assertEqual(device.settings, self.BEFORE)

    def test_a_setup_tap_that_does_nothing_stops_the_run_and_restores(self):
        ui = FakeSettingsScreen("ERROR")
        ui.ignore_taps_on = {"VERBOSE"}
        ran = []
        device, error = self.run_with(ui, lambda: ran.append(True))
        self.assertEqual(ran, [])
        self.assertIsInstance(error, tb.AdbError)
        self.assertEqual(device.settings, self.BEFORE)


class Taps(unittest.TestCase):
    def test_tap_raises_when_the_tap_command_fails(self):
        def adb(*args):
            if args[:3] == ("shell", "input", "tap"):
                raise tb.AdbError("device offline")
            return ""

        with mock.patch.object(tb, "adb_checked", adb), \
                mock.patch.object(tb, "screen", return_value=[("ERROR", 5, 5)]), \
                mock.patch.object(tb.time, "sleep"):
            with self.assertRaises(tb.AdbError):
                tb.tap("ERROR")

    def test_tap_raises_when_the_text_is_not_on_screen(self):
        with mock.patch.object(tb, "adb_checked", return_value=""), \
                mock.patch.object(tb, "screen", return_value=[]), \
                mock.patch.object(tb.time, "sleep"):
            with self.assertRaises(tb.AdbError):
                tb.tap("ERROR")

    def test_screen_retries_a_failed_dump_then_raises(self):
        calls = []

        def adb(*args):
            calls.append(args)
            raise tb.AdbError("could not get idle state")

        with mock.patch.object(tb, "adb_checked", adb), mock.patch.object(tb.time, "sleep"):
            with self.assertRaises(tb.AdbError):
                tb.screen()
        self.assertEqual(len(calls), 3)


class Checks(unittest.TestCase):
    def test_role_in_a_name_does_not_count_as_the_role(self):
        self.assertFalse(tb.said(["close button"], "Button"))
        self.assertTrue(tb.said(["close button. button"], "Button"))

    def test_state_in_a_name_does_not_count_as_the_state(self):
        self.assertFalse(tb.said(["bluetooth on.", "switch"], "on"))
        self.assertFalse(tb.said(["bluetooth off"], "off"))
        self.assertTrue(tb.said(["checked. on.  ", "bluetooth on"], "on"))
        self.assertTrue(tb.said(["off, ", "repeat"], "Off"))

    def test_not_checked_does_not_count_as_checked(self):
        self.assertFalse(tb.said(["not checked. on."], "checked"))
        self.assertTrue(tb.said(["not checked. on."], "not checked"))
        self.assertTrue(tb.said(["checked. on."], "checked"))

    def test_a_switch_whose_name_says_its_state_must_say_the_state_as_well(self):
        self.assertTrue(tb.problems(
            "f09-bad-label-changes-bluetooth", ["Bluetooth off.", "Switch"]))
        self.assertTrue(tb.problems(
            "f09-bad-label-changes-bluetooth-changed",
            ["checked.", "Bluetooth on.", "Switch"]))
        self.assertTrue(tb.problems(
            "f09-good-tile-bluetooth-changed",
            ["not checked. on.", "Bluetooth", "Switch"]))
        self.assertEqual(tb.problems(
            "f09-bad-label-changes-bluetooth-changed",
            ["checked. on.  ", "Bluetooth on", "Switch"]), [])

    def test_forbidding_checked_forbids_not_checked_as_well(self):
        self.assertTrue(tb.unwanted(["not checked. off."], "checked"))
        self.assertTrue(tb.unwanted(["checked. on."], "checked"))
        self.assertFalse(tb.unwanted(["off.  ", "bluetooth"], "checked"))
        checked = 0
        for ident, (must, must_not) in tb.EXPECT.items():
            if "checked" not in [p.lower() for p in must_not]:
                continue
            checked += 1
            # Speech with everything the element must say passes; the same
            # speech with "not checked." in front fails, and for that reason.
            speech = [p + "." for p in must]
            self.assertEqual(tb.problems(ident, speech), [], ident)
            found = tb.problems(ident, ["not checked."] + speech)
            self.assertEqual(len(found), 1, ident)
            self.assertIn('did not expect "checked"', found[0])
        self.assertGreater(checked, 20)

    def test_expected_and_unexpected_phrases(self):
        self.assertEqual(tb.problems("c01-good-text-filled", ["Save", "Button"]), [])
        self.assertTrue(tb.problems("c01-good-text-filled", ["Save"]))
        self.assertTrue(tb.problems("c01-bad-gesture-only-save", ["Save", "Button"]))


SIGNAL_SCRIPT = r"""
import json, sys, time
sys.path.insert(0, sys.argv[1])
import talkback as tb

state_file, phase = sys.argv[2], sys.argv[3]
state = {"settings": {tb.SERVICES: "com.example.reader/.ReaderService", tb.ENABLED: "1"},
         "log_level": "ERROR", "ready": False}

def save():
    with open(state_file, "w") as f:
        json.dump(state, f)

walked = []

def adb(*args):
    # Cleanup's first write, before anything has been restored.
    if phase == "restore" and walked and not state["ready"]:
        wait_for_signal()
    if args[:3] == ("shell", "settings", "get"):
        return state["settings"].get(args[4], "null") + "\n"
    if args[:3] == ("shell", "settings", "put"):
        state["settings"][args[4]] = "" if args[5] == '""' else args[5]
    if args[:3] == ("shell", "settings", "delete"):
        state["settings"].pop(args[4], None)
    save()
    return ""

def wait_for_signal():
    state["ready"] = True
    save()
    # In cleanup the signal is deferred, so the wait is not cut short.
    time.sleep(1.5 if phase == "restore" else 30)

def set_log_level(level, on_read=None):
    previous = state["log_level"]
    if on_read:
        on_read(previous)
    state["log_level"] = level
    save()
    if phase == "setup" and level == "VERBOSE":
        wait_for_signal()
    return previous

tb.adb_checked = adb
tb.set_log_level = set_log_level
tb.exit_on_termination_signals()
tb.run_with_talkback(wait_for_signal if phase == "walk" else (lambda: walked.append(True)))
"""


@unittest.skipIf(sys.platform == "win32", "POSIX signals")
class Termination(unittest.TestCase):
    """A real process is sent a real signal while the device is changed."""

    def terminate_during(self, phase, signum):
        tool = os.path.dirname(os.path.abspath(__file__))
        with tempfile.TemporaryDirectory() as folder:
            state_file = os.path.join(folder, "state.json")
            process = subprocess.Popen(
                [sys.executable, "-c", SIGNAL_SCRIPT, tool, state_file, phase],
                stderr=subprocess.DEVNULL)
            try:
                deadline = time.time() + 20
                while time.time() < deadline:
                    try:
                        with open(state_file) as f:
                            if json.load(f)["ready"]:
                                break
                    except (OSError, ValueError):
                        pass
                    time.sleep(0.05)
                else:
                    self.fail("the script never reached the point to interrupt")
                with open(state_file) as f:
                    changed = json.load(f)
                process.send_signal(signum)
                code = process.wait(timeout=20)
            finally:
                process.kill()
            with open(state_file) as f:
                return changed, json.load(f), code

    def assert_restored(self, phase, signum):
        changed, after, code = self.terminate_during(phase, signum)
        # The device really was in a changed state when the signal arrived.
        self.assertEqual(changed["log_level"], "VERBOSE")
        self.assertNotEqual(code, 0)
        self.assertEqual(after["log_level"], "ERROR", (phase, signum))
        self.assertEqual(after["settings"],
                         {tb.SERVICES: OTHER, tb.ENABLED: "1"}, (phase, signum))

    def test_sigterm_during_the_walk_restores_the_device(self):
        self.assert_restored("walk", signal.SIGTERM)

    def test_sighup_during_the_walk_restores_the_device(self):
        self.assert_restored("walk", signal.SIGHUP)

    def test_sigterm_during_setup_restores_the_device(self):
        self.assert_restored("setup", signal.SIGTERM)

    def test_sighup_during_setup_restores_the_device(self):
        self.assert_restored("setup", signal.SIGHUP)

    def test_sigterm_during_restoration_still_restores_the_device(self):
        self.assert_restored("restore", signal.SIGTERM)

    def test_sighup_during_restoration_still_restores_the_device(self):
        self.assert_restored("restore", signal.SIGHUP)

    def test_interrupt_during_restoration_still_restores_the_device(self):
        self.assert_restored("restore", signal.SIGINT)

    def test_without_the_handler_a_signal_would_skip_cleanup(self):
        # Guards the test itself: with default handling the state stays changed.
        script = SIGNAL_SCRIPT.replace("tb.exit_on_termination_signals()", "")
        with mock.patch(__name__ + ".SIGNAL_SCRIPT", script):
            changed, after, _ = self.terminate_during("walk", signal.SIGTERM)
        self.assertEqual(after["log_level"], "VERBOSE")


class Timeouts(unittest.TestCase):
    STALL = [sys.executable, "-c", "import time; time.sleep(30)"]

    def stalled(self):
        """Patches so every adb call is a process that never finishes."""
        real_run = subprocess.run
        return (mock.patch.object(tb, "ADB_TIMEOUT", 0.3),
                mock.patch.object(tb.subprocess, "run",
                                  lambda cmd, **kw: real_run(self.STALL, **kw)))

    def test_a_stalled_checked_command_raises_instead_of_waiting(self):
        patches = self.stalled()
        started = time.time()
        with patches[0], patches[1]:
            with self.assertRaises(tb.AdbError) as caught:
                tb.adb_checked("shell", "settings", "get", "secure", tb.SERVICES)
        self.assertLess(time.time() - started, 5)
        self.assertIn("did not finish", str(caught.exception))

    def test_a_stalled_unchecked_command_returns_nothing(self):
        patches = self.stalled()
        with patches[0], patches[1]:
            self.assertEqual(tb.adb("logcat", "-d"), "")

    def test_a_stall_in_log_level_restore_still_restores_both_settings(self):
        before = {tb.SERVICES: OTHER, tb.ENABLED: "1"}
        device = FakeDevice(before)
        attempts = []

        def set_log_level(level, on_read=None):
            attempts.append(level)
            if len(attempts) == 2:  # the restore: a real stalled adb command
                patches = self.stalled()
                with patches[0], patches[1]:
                    tb.__dict__["_real_adb_checked"]("shell", "input", "tap", "1", "1")
            return device.set_log_level(level, on_read)

        started = time.time()
        with mock.patch.dict(tb.__dict__, {"_real_adb_checked": tb.adb_checked}), \
                mock.patch.object(tb, "adb_checked", device.adb), \
                mock.patch.object(tb, "set_log_level", set_log_level), \
                mock.patch("sys.stderr"):
            with self.assertRaises(tb.AdbError) as caught:
                tb.run_with_talkback(lambda: None)
        self.assertLess(time.time() - started, 5)
        self.assertEqual(device.settings, before)
        self.assertIn("log output level should be ERROR", str(caught.exception))
        self.assertIn("did not finish", str(caught.exception))

    def test_stalled_restore_writes_are_each_attempted_and_reported(self):
        before = {tb.SERVICES: OTHER, tb.ENABLED: "1"}
        device = FakeDevice(before, log_level="VERBOSE")  # no log-level cleanup
        calls = []

        def adb(*args):
            calls.append(args)
            if len(calls) > 6:  # the two restore writes
                raise tb.AdbError(f"adb {' '.join(args)} did not finish in 60 seconds")
            return device.adb(*args)

        with mock.patch.object(tb, "adb_checked", adb), \
                mock.patch.object(tb, "set_log_level", device.set_log_level), \
                mock.patch("sys.stderr"):
            with self.assertRaises(tb.AdbError) as caught:
                tb.run_with_talkback(lambda: None)
        self.assertEqual(len(calls), 8)  # both restores were tried
        message = str(caught.exception)
        self.assertIn(f"{tb.SERVICES} should be {OTHER!r}", message)
        self.assertIn(f"{tb.ENABLED} should be '1'", message)


class Techniques(unittest.TestCase):
    def test_heading_is_a_role_word_like_button(self):
        self.assertTrue(tb.said(["profile", "heading"], "Heading"))
        # The word inside a name is not the role.
        self.assertFalse(tb.said(["profile, heading"], "Heading"))
        self.assertEqual(tb.problems("s05-bad-fake-label-profile", ["Profile, heading"]), [])
        self.assertTrue(tb.problems("s05-bad-fake-label-profile", ["Profile", "Heading"]))

    def test_log_markers_from_any_technique_are_parsed(self):
        log = "\n".join([
            "I C01TB   : FOCUS c01-a",
            'V talkback: SpeechControllerImpl: Speaking fragment text="Save", utteranceId=x',
            "I S05TB   : FOCUS s05-b",
            'V talkback: SpeechControllerImpl: Speaking fragment text="Profile", utteranceId=x',
            "I S05TB   : END slug",
        ])
        self.assertEqual(tb.parse_speech(log), {"c01-a": ["Save"], "s05-b": ["Profile"]})

    def test_a_fragment_split_over_log_lines_is_joined(self):
        log = "\n".join([
            "I S02TB   : FOCUS s02-a",
            '11-14 14:05:20.227 1 1 V talkback: SpeechControllerImpl: Speaking fragment text="Delayed',
            '11-14 14:05:20.227 1 1 V talkback: SpeechControllerImpl: Order 1043", utteranceId=x',
            'V talkback: SpeechControllerImpl: Speaking fragment text="Image", utteranceId=x',
            "I S02TB   : END slug",
        ])
        self.assertEqual(tb.parse_speech(log), {"s02-a": ["Delayed Order 1043", "Image"]})

    def test_an_unfinished_fragment_never_takes_other_lines(self):
        speech = "11-14 14:05:20.227 1 1 V talkback: SpeechControllerImpl: "
        # Cut off by an unrelated log line that happens to hold the words.
        log = "\n".join([
            "I S02TB   : FOCUS s02-a",
            speech + 'Speaking fragment text="Delayed',
            '11-14 14:05:20.300 9 9 I Other: Order 1043", utteranceId=x',
            "I S02TB   : END slug",
        ])
        self.assertEqual(tb.parse_speech(log), {"s02-a": [tb.INCOMPLETE]})
        # Cut off by the next element's marker: its speech stays its own.
        log = "\n".join([
            "I S02TB   : FOCUS s02-a",
            speech + 'Speaking fragment text="Delayed',
            "I S02TB   : FOCUS s02-b",
            speech + 'Speaking fragment text="Image", utteranceId=x',
            "I S02TB   : END slug",
        ])
        self.assertEqual(tb.parse_speech(log), {"s02-a": [tb.INCOMPLETE], "s02-b": ["Image"]})
        # Cut off by another fragment.
        log = "\n".join([
            "I S02TB   : FOCUS s02-a",
            speech + 'Speaking fragment text="Delayed',
            speech + 'Speaking fragment text="Image", utteranceId=x',
            speech + 'Order 1043", utteranceId=x',
            "I S02TB   : END slug",
        ])
        self.assertEqual(tb.parse_speech(log), {"s02-a": [tb.INCOMPLETE, "Image"]})

    def test_cut_off_speech_fails_even_when_the_required_speech_was_heard(self):
        speech = "11-14 14:05:20.227 1 1 V talkback: SpeechControllerImpl: "
        # "Order 1042" is heard whole; a second fragment, which may have been
        # the forbidden "Delivered", is cut off.
        log = "\n".join([
            "I S02TB   : FOCUS s02-bad-icon-no-label-first",
            speech + 'Speaking fragment text="Order 1042", utteranceId=x',
            speech + 'Speaking fragment text="Delivered',
            "I S02TB   : END slug",
        ])
        heard = tb.parse_speech(log)["s02-bad-icon-no-label-first"]
        self.assertEqual(heard, ["Order 1042", tb.INCOMPLETE])
        self.assertTrue(tb.problems("s02-bad-icon-no-label-first", heard))
        self.assertFalse(tb.problems("s02-bad-icon-no-label-first", ["Order 1042"]))

    def test_a_missing_or_unknown_technique_is_refused(self):
        import evidence_common as common
        for argv in (["tool"], ["tool", "ZZZ"]):
            with self.assertRaises(SystemExit) as caught:
                common.technique_argument(argv, "Usage: x <ID>")
            self.assertIn("C01", str(caught.exception))
        self.assertEqual(common.technique_argument(["tool", "s05"], "Usage"), "S05")

    def test_a_technique_with_no_ios_voiceover_test_is_refused_with_a_reason(self):
        import voiceover_ios
        entry = {"X99": ("X99 Example", "X99Test", None, "x99_vo.spec.js")}
        with mock.patch.object(sys, "argv", ["voiceover_ios.py", "X99"]), \
                mock.patch.dict(voiceover_ios.TECHNIQUES, entry), \
                mock.patch.object(voiceover_ios.subprocess, "run") as run:
            with self.assertRaises(SystemExit) as caught:
                voiceover_ios.main()
        self.assertIn("no VoiceOver test on iOS", str(caught.exception))
        run.assert_not_called()

    def test_the_button_with_an_identifier_inside_must_be_read_without_its_name(self):
        # FL-007: what was captured passes, and a named button would fail.
        ident = "s22-bad-inside-button"
        self.assertEqual(tb.problems(ident, ["Button", "Double-tap to activate"]), [])
        self.assertTrue(tb.problems(ident, ["Save draft", "Button", "Double-tap to activate"]))
        # An identifier that was read aloud fails a good example.
        self.assertEqual(tb.problems("s22-good-merged-save", ["Save draft", "Button"]), [])
        self.assertTrue(tb.problems("s22-good-merged-save", ["s22 good merged save", "Button"]))

    def test_every_listed_technique_has_expectations(self):
        import evidence_common as common
        for technique in common.TECHNIQUES:
            prefix = technique.lower() + "-"
            self.assertTrue(any(k.startswith(prefix) for k in tb.EXPECT), technique)


class S12WholeUtterances(unittest.TestCase):
    """S12's strict rows are whole-utterance rows ("== A / B" in said()):
    the false passes S10's review found on substring rows, a duplicated
    phrase, an unexpected role word, a wrong token, and a sibling's label,
    must each be wrong for every row, and the committed transcript must
    still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "S12", "talkback-android.md")

    def rows(self):
        return {i: tb.EXPECT[i] for i in tb.EXPECT if i.startswith("s12-")}

    def heard(self, ident):
        """The utterances a right reading of `ident` has: its "==" row."""
        (phrase,), _ = tb.EXPECT[ident]
        self.assertTrue(phrase.startswith("== "), ident)
        return [p.strip() for p in phrase[3:].split(" / ")]

    def test_every_row_is_a_whole_utterance_row(self):
        rows = self.rows()
        self.assertEqual(len(rows), 17)
        for ident, (must, must_not) in rows.items():
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_the_committed_transcript_is_still_right(self):
        found = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(s12-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in found:
                    found[m.group(1)] = m.group(2).split(" / ")
        self.assertEqual(sorted(found), sorted(self.rows()))
        for ident, fragments in found.items():
            self.assertEqual(tb.problems(ident, fragments), [], ident)

    def test_each_mutation_of_each_row_is_wrong(self):
        # Every row, its right reading and four kinds of wrong one. Each
        # case is named in its message.
        rows = self.rows()
        labels = {ident: self.heard(ident)[0] for ident in rows}
        for ident in rows:
            right = self.heard(ident)
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + ["Double-tap to activate"]), [],
                             f"{ident}: right, with the usage hint")
            cases = {
                "duplicated speech": right + right,
                "an unexpected role": right + ["Button"] if right[-1] != "Button" else right + ["Heading"],
                "a wrong token": [right[0].replace("3", "4").replace("0", "1").replace("ridge", "ride")
                                  .replace("guide", "guides").replace("off.", "on.").replace("✦ ✦ ✦", "✦ ✦")
                                  .replace("❝", "❞").replace("Copy", "Cop").replace("999", "998")] + right[1:],
                "the usage hint twice": right + ["Double-tap to activate", "Double-tap to activate"],
            }
            for other, label in labels.items():
                if label != right[0]:
                    cases[f"the sibling label of {other}"] = [label] + right[1:]
                    cases[f"the sibling label of {other} before its own"] = [label] + right
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")

    def test_a_switch_row_requires_its_own_hint_and_its_state(self):
        ident = "s12-good-visibility-show"
        self.assertEqual(tb.problems(ident, ["off. ", "Show tracking", "Switch", "Double-tap to toggle"]), [])
        self.assertTrue(tb.problems(ident, ["off. ", "Show tracking", "Switch"]))
        self.assertTrue(tb.problems(ident, ["on. ", "Show tracking", "Switch", "Double-tap to toggle"]))
        self.assertTrue(tb.problems(ident, ["checked. off. ", "Show tracking", "Switch", "Double-tap to toggle"]))


class V06WholeUtterances(unittest.TestCase):
    """V06's rows are whole-utterance forms ("== A / B"), written from what
    TalkBack read in the walk (docs/evidence/V06/talkback-android.md). For
    each row, the right reading passes, with and without the usage hint once
    at the end, and each mutation fails: the speech said twice, an added
    role, a wrong word or number, the usage hint twice, and each sibling
    part's reading in place of the row's own, or before it."""

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v06-")]

    def heard(self, ident):
        """The utterances the row was written from, in order."""
        return tb.row_slots(tb.EXPECT[ident][0][0])[:-1]

    def test_every_v06_row_is_a_whole_utterance_form(self):
        rows = self.rows()
        # Five tags twice, two lines, twelve cells and the table's two
        # buttons, two pages and six destinations, two paragraphs.
        self.assertEqual(len(rows), 36)
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_each_row_passes_its_reading_and_fails_each_mutation(self):
        rows = self.rows()
        for ident in rows:
            right = self.heard(ident)
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + ["Double-tap to activate"]), [],
                             f"{ident}: right, with the usage hint")
            wrong_word = [right[0] + " more"] + right[1:]
            cases = {
                "the speech said twice": right + right,
                "an added role": right + ["Heading"],
                "a button's role": right + ["Button"],
                "a wrong word": wrong_word,
                "the usage hint twice": right + ["Double-tap to activate", "Double-tap to activate"],
            }
            slug = ident[len("v06-"):].rsplit("-", 1)[0]
            for other in rows:
                if other == ident or not other.startswith(f"v06-{slug.split('-')[0]}-{slug.split('-')[1]}-"):
                    continue
                heard = self.heard(other)
                if heard != right:
                    cases[f"the sibling reading of {other}"] = heard
                    cases[f"the sibling reading of {other} before its own"] = heard + right
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")

    def test_v06_is_judged_whole(self):
        self.assertIn("V06", tb.STRICT)

    # The committed transcript, read walk by walk (S17's reading, after its
    # first Codex review, copied here: no shared helper is changed).
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V06", "talkback-android.md")
    CUT = " (captured of the cut-off speech: "

    @classmethod
    def expected(cls):
        return [i for i in tb.EXPECT if i.startswith("v06-")]

    @classmethod
    def read_walks(cls, text):
        """V03's own reading of a TalkBack transcript in the form
        strict_report writes it, walk by walk, never mixing two walks:
        (result lines, "Walks: N" counts, the listed walks as (n, verdict),
        the walk sections as n -> {verdict, spoken, cut, problems}, whether
        a Failures section is there). `spoken` and `cut` are as parse_speech
        gives them, so that judge_walk judges each walk again on its own."""
        lines = text.splitlines()
        results = [l for l in lines if l.startswith("Result:")]
        counts = [int(m.group(1)) for l in lines for m in [re.match(r"^Walks: (\d+)\.", l)] if m]
        listed = [(int(m.group(1)), m.group(2)) for l in lines
                  for m in [re.match(r"^- Walk (\d+): (right|wrong|incomplete)\b", l)] if m]
        sections, current, failures = {}, None, False
        for line in lines:
            head = re.match(r"^## Walk (\d+) \((right|wrong|incomplete)\)$", line)
            if head:
                n = int(head.group(1))
                current = (n, {"verdict": head.group(2), "spoken": {}, "cut": {}, "problems": []})
                if n in sections:
                    current[1]["problems"].append(f"walk {n}'s section appears twice")
                    sections[n]["problems"].append(f"walk {n}'s section appears twice")
                else:
                    sections[n] = current[1]
                continue
            if line.startswith("## "):
                failures = failures or line == "## Failures"
                current = None
                continue
            row = re.match(r"^\| `([^`]+)` \| (.*) \|$", line)
            if not row or current is None:
                continue
            n, walk = current
            ident, text_ = row.group(1), row.group(2)
            if ident in walk["spoken"]:
                walk["problems"].append(f"walk {n}: {ident} appears twice")
                continue
            captured = []
            if cls.CUT in text_:
                text_, rest = text_.split(cls.CUT, 1)
                captured = re.findall(r'"(.*?)"(?: / |\)$)', rest)
            walk["spoken"][ident] = [] if text_ == "(nothing)" else text_.split(" / ")
            if captured:
                walk["cut"][ident] = captured
        return results, counts, listed, sections, failures

    @classmethod
    def transcript_problems(cls, text):
        """What is wrong with a TalkBack transcript of V06, read walk by walk:
        exactly one result line, "Result: PASS"; one "Walks: N" line, its N
        the number of walks listed, numbered 1 to N, at most MAX_WALKS, each
        with its own section, once, under the verdict it is listed with; no
        Failures section; the last walk, judged again on its own
        (judge_walk), right, with every expected row and nothing else; every
        earlier walk, judged again on its own, incomplete (not right, not
        wrong). No row is ever taken from another walk."""
        results, counts, listed, sections, failures = cls.read_walks(text)
        expected = cls.expected()
        problems = []
        if results != ["Result: PASS"]:
            problems.append(f"the result lines are {results}, where exactly one \"Result: PASS\" is required")
        numbers = [n for n, _ in listed]
        if not listed or numbers != list(range(1, len(listed) + 1)) or len(listed) > tb.MAX_WALKS:
            problems.append(f"walks listed {numbers}")
            return problems
        if counts != [len(listed)]:
            problems.append(f"\"Walks:\" lines say {counts}, where {len(listed)} walks are listed")
        if failures:
            problems.append("a Failures section")
        if sorted(sections) != numbers:
            problems.append(f"walk sections {sorted(sections)}, where walks {numbers} are listed")
        for n, verdict in listed:
            walk = sections.get(n)
            if walk is None:
                continue
            problems += walk["problems"]
            if walk["verdict"] != verdict:
                problems.append(f"walk {n} is listed {verdict} and its section says {walk['verdict']}")
            extra = [i for i in walk["spoken"] if i not in expected]
            if extra:
                problems.append(f"walk {n} has rows that are not V06's: {extra}")
            judged, reasons = tb.judge_walk(walk["spoken"], expected, walk["cut"], set())
            want = "right" if n == len(listed) else "incomplete"
            if verdict != want or judged != want:
                problems.append(f"walk {n} is listed {verdict} and judges {judged} on its own, where {want} is "
                                f"required ({'; '.join(reasons) or 'no reasons'})")
        return problems

    def committed_walk(self):
        """The committed transcript's last walk: element -> fragments."""
        with open(self.TRANSCRIPT) as f:
            _, _, listed, sections, _ = self.read_walks(f.read())
        return dict(sections[len(listed)]["spoken"])

    def test_the_committed_transcript_is_right_walk_by_walk(self):
        with open(self.TRANSCRIPT) as f:
            self.assertEqual(self.transcript_problems(f.read()), [])
        rows = self.committed_walk()
        expected = self.expected()
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_a_transcript_is_judged_walk_by_walk(self):
        """S17's first Codex review: a reading that kept the first row of each
        element across every walk let three incomplete walks, each missing
        another row, pass together. Each case is a transcript strict_report
        writes (or one edited from it), named."""
        right = self.committed_walk()
        expected = self.expected()

        def without(ident):
            return {k: v for k, v in right.items() if k != ident}

        def tries(*walks):
            out = []
            for spoken in walks:
                verdict, reasons = tb.judge_walk(spoken, expected, {}, set())
                out.append(tb.Try(spoken, verdict, reasons, {}))
            return out

        def text(walks):
            return "\n".join(tb.strict_report(walks)[1])

        wrong = dict(right)
        wrong["v06-good-wrap-tag-1"] = ["No nuts"]
        silent = dict(right)
        silent["v06-good-expanded-line"] = []
        cut = dict(right)
        cut["v06-good-text-spacing-paragraph"] = [tb.INCOMPLETE]
        one = text(tries(right))
        three_incomplete = text(tries(without(expected[0]), without(expected[1]), without(expected[2])))
        cases = [
            ("one right walk", one, True),
            ("an incomplete walk, then a right one", text(tries(without(expected[3]), right)), True),
            ("an incomplete walk with nothing spoken for one row, then a right one", text(tries(silent, right)), True),
            ("an incomplete walk with one row cut off, then a right one", text(tries(cut, right)), True),
            ("three incomplete walks, each missing another row (S17's review's reproduction)", three_incomplete, False),
            ("the same with its result made a pass", three_incomplete.replace("Result: FAIL", "Result: PASS"), False),
            ("a failed result with every row right", one.replace("Result: PASS", "Result: FAIL"), False),
            ("a wrong walk, then a right one", text(tries(wrong, right)), False),
            ("a right walk, then another", text(tries(right, right)), False),
            ("no result line", one.replace("Result: PASS", ""), False),
            ("two result lines", one.replace("Result: PASS", "Result: PASS\nResult: PASS"), False),
            ("a last walk listed right with a row missing",
             one.replace(f"| `{expected[4]}` |", "| `x-removed` |"), False),
            ("a last walk with a row twice",
             one.replace(f"| `{expected[1]}` |", f"| `{expected[0]}` | Vegan |\n| `{expected[1]}` |", 1),
             False),
            ("a walk section missing",
             text(tries(without(expected[3]), right)).split("## Walk 1 (incomplete)")[0], False),
            ("four walks", text(tries(without(expected[0]), without(expected[1]), without(expected[2]), right)), False),
        ]
        got = [(what, self.transcript_problems(t) == []) for what, t, _ in cases]
        self.assertEqual(got, [(what, passes) for what, _, passes in cases])
        self.assertTrue(any("Result: PASS" in p for p in self.transcript_problems(three_incomplete)))


class V02WholeUtterances(unittest.TestCase):
    """V02's strict rows are whole-utterance rows ("== A / B" in said()),
    predicted from the semantics tree and V01's rows, and the field in
    error's written from what TalkBack said in the first walk, which failed
    on it alone (docs/evidence/probes/v02/talkback-round1-fail.md.txt); the
    second walk heard every row (docs/evidence/V02/talkback-android.md).
    V01's class, on V02's rows: each mutation a word match would pass must be
    wrong for every row: speech said twice, an added role, a wrong word, and
    each sibling's label, alone in place of the row's own or before it. The
    walk is judged whole (V02 is in STRICT), and the committed transcript
    must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V02", "talkback-android.md")

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v02-")]

    def heard(self, ident):
        """The utterances a right reading of `ident` has: its "==" row."""
        (phrase,), _ = tb.EXPECT[ident]
        self.assertTrue(phrase.startswith("== "), ident)
        return [p.strip() for p in phrase[3:].split(" / ")]

    def label(self, ident):
        """The row's name: its first utterance."""
        return self.heard(ident)[0]

    def judge(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.judge_walk(spoken, self.rows(), cut, closed)

    def test_every_row_is_a_whole_utterance_row(self):
        rows = self.rows()
        # Three Material forms of three rows each, and two Cupertino fields.
        self.assertEqual(len(rows), 11)
        self.assertEqual([i for i in rows if tb.is_silent(i)], [])
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge({i: self.heard(i) for i in self.rows()}), ("right", []))

    CUT = " (captured of the cut-off speech: "

    @classmethod
    def read_walks(cls, text):
        """V02's own reading of a TalkBack transcript in the form
        strict_report writes it, walk by walk, never mixing two walks (S17's
        reading, after the first review of its pull request): (result lines,
        "Walks: N" counts, the listed walks as (n, verdict), the walk
        sections as n -> {verdict, spoken, cut, problems}, whether a Failures
        section is there)."""
        lines = text.splitlines()
        results = [l for l in lines if l.startswith("Result:")]
        counts = [int(m.group(1)) for l in lines for m in [re.match(r"^Walks: (\d+)\.", l)] if m]
        listed = [(int(m.group(1)), m.group(2)) for l in lines
                  for m in [re.match(r"^- Walk (\d+): (right|wrong|incomplete)\b", l)] if m]
        sections, current, failures = {}, None, False
        for line in lines:
            head = re.match(r"^## Walk (\d+) \((right|wrong|incomplete)\)$", line)
            if head:
                n = int(head.group(1))
                current = (n, {"verdict": head.group(2), "spoken": {}, "cut": {}, "problems": []})
                if n in sections:
                    sections[n]["problems"].append(f"walk {n}'s section appears twice")
                else:
                    sections[n] = current[1]
                continue
            if line.startswith("## "):
                failures = failures or line == "## Failures"
                current = None
                continue
            row = re.match(r"^\| `([^`]+)` \| (.*) \|$", line)
            if not row or current is None:
                continue
            n, walk = current
            ident, spoken = row.group(1), row.group(2)
            if ident in walk["spoken"]:
                walk["problems"].append(f"walk {n}: {ident} appears twice")
                continue
            captured = []
            if cls.CUT in spoken:
                spoken, rest = spoken.split(cls.CUT, 1)
                captured = re.findall(r'"(.*?)"(?: / |\)$)', rest)
            walk["spoken"][ident] = [] if spoken == "(nothing)" else spoken.split(" / ")
            if captured:
                walk["cut"][ident] = captured
        return results, counts, listed, sections, failures

    def transcript_problems(self, text):
        """What is wrong with a TalkBack transcript of V02, read walk by
        walk: exactly one result line, "Result: PASS"; one "Walks: N" line,
        its N the number of walks listed, numbered 1 to N, at most
        MAX_WALKS, each with its own section, once, under the verdict it is
        listed with; no Failures section; the last walk, judged again on its
        own (judge_walk), right, with every expected row and nothing else;
        every earlier walk, judged again on its own, incomplete (not right,
        not wrong). No row is ever taken from another walk."""
        results, counts, listed, sections, failures = self.read_walks(text)
        expected = self.rows()
        problems = []
        if results != ["Result: PASS"]:
            problems.append(f"the result lines are {results}, where exactly one \"Result: PASS\" is required")
        numbers = [n for n, _ in listed]
        if not listed or numbers != list(range(1, len(listed) + 1)) or len(listed) > tb.MAX_WALKS:
            problems.append(f"walks listed {numbers}")
            return problems
        if counts != [len(listed)]:
            problems.append(f"\"Walks:\" lines say {counts}, where {len(listed)} walks are listed")
        if failures:
            problems.append("a Failures section")
        if sorted(sections) != numbers:
            problems.append(f"walk sections {sorted(sections)}, where walks {numbers} are listed")
        for n, verdict in listed:
            walk = sections.get(n)
            if walk is None:
                continue
            problems += walk["problems"]
            if walk["verdict"] != verdict:
                problems.append(f"walk {n} is listed {verdict} and its section says {walk['verdict']}")
            extra = [i for i in walk["spoken"] if i not in expected]
            if extra:
                problems.append(f"walk {n} has rows that are not V02's: {extra}")
            judged, reasons = tb.judge_walk(walk["spoken"], expected, walk["cut"], set())
            want = "right" if n == len(listed) else "incomplete"
            if verdict != want or judged != want:
                problems.append(f"walk {n} is listed {verdict} and judges {judged} on its own, where {want} is "
                                f"required ({'; '.join(reasons) or 'no reasons'})")
        return problems

    def test_the_committed_transcript_is_still_right(self):
        if not os.path.exists(self.TRANSCRIPT):
            self.fail("V02's TalkBack transcript is missing: python3 tool/talkback.py V02")
        with open(self.TRANSCRIPT) as f:
            self.assertEqual(self.transcript_problems(f.read()), [])

    def test_a_transcript_is_judged_walk_by_walk(self):
        """S17's first review (2026-12-03): a reading that kept the first row
        of each element across every walk let three incomplete walks, each
        missing another row, pass together. Each case is a transcript
        strict_report writes from the expected rows (or one edited from it),
        named."""
        expected = self.rows()
        right = {i: self.heard(i) for i in expected}

        def without(ident):
            return {k: v for k, v in right.items() if k != ident}

        def tries(*walks):
            out = []
            for spoken in walks:
                verdict, reasons = tb.judge_walk(spoken, expected, {}, set())
                out.append(tb.Try(spoken, verdict, reasons, {}))
            return out

        def text(walks):
            return "\n".join(tb.strict_report(walks)[1])

        wrong = dict(right)
        wrong[expected[1]] = [self.label(expected[2])]
        one = text(tries(right))
        three_incomplete = text(tries(without(expected[0]), without(expected[1]), without(expected[2])))
        cases = [
            ("one right walk", one, True),
            ("an incomplete walk, then a right one", text(tries(without(expected[3]), right)), True),
            ("three incomplete walks, each missing another row (S17's review's reproduction)", three_incomplete, False),
            ("the same with its result made a pass", three_incomplete.replace("Result: FAIL", "Result: PASS"), False),
            ("a failed result with every row right", one.replace("Result: PASS", "Result: FAIL"), False),
            ("a wrong walk, then a right one", text(tries(wrong, right)), False),
            ("a right walk, then another", text(tries(right, right)), False),
            ("no result line", one.replace("Result: PASS", ""), False),
            ("two result lines", one.replace("Result: PASS", "Result: PASS\nResult: PASS"), False),
            ("a last walk with a row renamed", one.replace(f"| `{expected[4]}` |", "| `x-removed` |"), False),
            ("a walk section missing",
             text(tries(without(expected[3]), right)).split("## Walk 1 (incomplete)")[0], False),
        ]
        got = [(what, self.transcript_problems(t) == []) for what, t, _ in cases]
        self.assertEqual(got, [(what, passes) for what, _, passes in cases])
        self.assertTrue(any("Result: PASS" in p for p in self.transcript_problems(three_incomplete)))

    def walker(self, logs):
        logs = iter(logs)
        self.walks = 0

        def walk_once():
            self.walks += 1
            return mock.Mock(returncode=0, stdout=""), next(logs)

        return walk_once

    def test_a_wrong_walk_fails_for_good_and_an_incomplete_one_is_walked_again(self):
        right = {i: self.heard(i) for i in self.rows()}
        # The field in error read without its error: wrong, and no walk after it.
        wrong = dict(right)
        wrong["v02-bad-hovered-error-email"] = right["v02-good-material-email"]
        tries = tb.walk_strictly("v02-", self.walker([log_for(wrong), log_for(right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1, "no walk after a wrong one")
        failures, out = tb.strict_report(tries)
        self.assertTrue(any(f.startswith("v02-bad-hovered-error-email:") for f in failures), failures)
        self.assertIn("Result: FAIL", out)
        # A text never focused: incomplete, walked again, and the right walk
        # that follows decides on its own.
        short = dict(right)
        del short["v02-good-material-body"]
        tries = tb.walk_strictly("v02-", self.walker([log_for(short), log_for(right)]))
        self.assertEqual([t.verdict for t in tries], ["incomplete", "right"])
        self.assertEqual(self.walks, 2)
        failures, out = tb.strict_report(tries)
        self.assertEqual(failures, [])
        self.assertIn("Result: PASS", out)

    def test_each_mutation_of_each_row_is_wrong(self):
        labels = {ident: self.label(ident) for ident in self.rows()}
        for ident in self.rows():
            right = self.heard(ident)
            own = labels[ident]
            at = right.index(own)
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + [tb.USAGE_HINT]), [],
                             f"{ident}: right, with the usage hint")
            first = own.split(" ")[0]
            wrong_word = own.replace(first, first + "s", 1)
            cases = {
                "speech said twice": right + right,
                "the name said twice": right[:at + 1] + [own] + right[at + 1:],
                "an added role": right + (["Heading"] if "Button" in right else ["Button"]),
                "an added role inside": right[:at + 1] + ["Heading"] + right[at + 1:],
                "a wrong word": right[:at] + [wrong_word] + right[at + 1:],
                "the usage hint twice": right + [tb.USAGE_HINT, tb.USAGE_HINT],
            }
            for other, label in labels.items():
                if label != own:
                    cases[f"the sibling label of {other}"] = right[:at] + [label] + right[at + 1:]
                    cases[f"the sibling label of {other} before its own"] = [label] + right
                    cases[f"the sibling label of {other} after its own"] = right + [label]
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")
                speech = {i: self.heard(i) for i in self.rows()}
                speech[ident] = fragments
                verdict, reasons = self.judge(speech)
                self.assertEqual(verdict, "wrong", f"{ident}: {what}")
                self.assertTrue(any(r.startswith(f"{ident}:") for r in reasons), reasons)

    def test_each_field_is_its_own_name_and_hint(self):
        # Each field with another field's name is wrong, and a field with a
        # button's or a toggle's hint is wrong.
        fields = [i for i in self.rows() if i.endswith("-email")]
        names = {self.heard(i)[0] for i in fields}
        self.assertGreater(len(names), 1)
        for ident in fields:
            right = self.heard(ident)
            for name in names - {right[0]}:
                self.assertTrue(tb.problems(ident, [name] + right[1:]), f"{ident} as {name}")
            for hint in ("Double-tap to activate", "Double-tap to toggle"):
                self.assertTrue(tb.problems(ident, right[:2] + [hint]), f"{ident} with {hint}")


class V01WholeUtterances(unittest.TestCase):
    """V01's strict rows are whole-utterance rows ("== A / B" in said()),
    written from what TalkBack said (docs/evidence/V01/talkback-android.md).
    Each mutation a word match would pass must be wrong for every row:
    speech said twice, an added role, a wrong word, and each sibling's
    label, alone in place of the row's own or before it. The walk is judged
    whole (V01 is in STRICT), and the committed transcript must still be
    right, read walk by walk (transcript_problems): a pass, decided by its
    last walk alone, every earlier walk incomplete."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V01", "talkback-android.md")
    STATES = ("checked.", "selected.")

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v01-")]

    def heard(self, ident):
        """The utterances a right reading of `ident` has: its "==" row."""
        (phrase,), _ = tb.EXPECT[ident]
        self.assertTrue(phrase.startswith("== "), ident)
        return [p.strip() for p in phrase[3:].split(" / ")]

    def label(self, ident):
        """The row's name: its first utterance that is not a state."""
        return next(u for u in self.heard(ident) if u not in self.STATES)

    def judge(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.judge_walk(spoken, self.rows(), cut, closed)

    def test_every_row_is_a_whole_utterance_row(self):
        rows = self.rows()
        # good-material 4, good-cupertino 2, the captions 1 each, the two
        # choices 4 each, and each field of the bad examples 1.
        self.assertEqual(len(rows), 18)
        self.assertEqual([i for i in rows if tb.is_silent(i)], [])
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge({i: self.heard(i) for i in self.rows()}), ("right", []))

    # The transcript's lines before the walks: the title, the generator
    # line, and the metadata, as main() writes them.
    META = re.compile(r"^- (Date|Device|Android|TalkBack|Flutter|Method): ")
    WALK = re.compile(r"^## Walk (\d+) \((\w+)\)$")
    ROW = re.compile(r"^\| `([^`]+)` \| (.*) \|$")
    CUT = re.compile(r"^(.*) \(captured of the cut-off speech: (.*)\)$")

    def walks_of(self, lines):
        """Each walk's table of `lines`, by walk number: (spoken, cut, the
        verdict its heading gives), and the problems found reading them. A
        row is read back as strict_report wrote it: " / " between
        utterances, "(nothing)" for none, and the captured lines of a
        cut-off fragment in quotes after it. No row is taken from another
        walk's table."""
        walks, problems, current = {}, [], None
        for line in lines:
            heading = self.WALK.match(line)
            if heading:
                n = int(heading.group(1))
                if n in walks:
                    problems.append(f"walk {n} has two tables")
                current = walks[n] = ({}, {}, heading.group(2))
                continue
            if line.startswith("## "):
                current = None
                continue
            row = self.ROW.match(line)
            if not row or current is None:
                continue
            spoken, cut, _ = current
            ident, text = row.groups()
            if ident in spoken:
                problems.append(f"walk {n}: {ident} has two rows")
            captured = self.CUT.match(text)
            if captured:
                text = captured.group(1)
                cut[ident] = [c[1:-1] for c in captured.group(2).split(" / ")]
            spoken[ident] = [] if text == "(nothing)" else text.split(" / ")
        return walks, problems

    def transcript_problems(self, text):
        """What is wrong with a committed V01 transcript, [] when nothing is.

        Read walk by walk (walks_of), each walk is judged again on its own
        table alone (judge_walk), and the lines after the metadata must be
        exactly what strict_report writes for those walks: one overall
        "Result: PASS", the walk count, each walk's verdict, the deciding
        walk's table first. The deciding (last) walk must hold every
        expected row and nothing else, and judge right on its own; every
        earlier walk must judge incomplete (not right, and not wrong: a
        wrong walk ends the run); no more than MAX_WALKS walks. A gap in one
        walk is never filled from another."""
        if not text.endswith("\n"):
            return ["the transcript does not end with a line break"]
        lines = text[:-1].split("\n")
        at = 4
        while at < len(lines) and self.META.match(lines[at]):
            at += 1
        problems = []
        if at == 4:
            problems.append("no metadata")
        body = lines[at:]
        walks, read = self.walks_of(body)
        problems += read
        count = len(walks)
        if sorted(walks) != list(range(1, count + 1)):
            return problems + [f"the walks are numbered {sorted(walks)}, not 1 to {count}"]
        if count > tb.MAX_WALKS:
            problems.append(f"{count} walks, more than {tb.MAX_WALKS}")
        expected = self.rows()
        tries = []
        for n in range(1, count + 1):
            spoken, cut, said = walks[n]
            verdict, reasons = tb.judge_walk(spoken, expected, cut)
            if said != verdict:
                problems.append(f"walk {n}: its heading says {said}, its table judges {verdict}")
            tries.append(tb.Try(spoken, verdict, reasons, cut))
            if n < count and verdict != "incomplete":
                problems.append(f"walk {n}: an earlier walk judges {verdict}, not incomplete")
        last = tries[-1]
        if sorted(last.spoken) != sorted(expected):
            problems.append("the deciding walk's rows are not exactly the expected rows: "
                            f"missing {sorted(set(expected) - set(last.spoken))}, "
                            f"extra {sorted(set(last.spoken) - set(expected))}")
        if last.verdict != "right":
            problems.append(f"the deciding walk judges {last.verdict}: {last.reasons}")
        failures, written = tb.strict_report(tries)
        if failures:
            problems.append(f"failures: {failures}")
        if body != written:
            wrong = next(i for i in range(max(len(body), len(written)))
                         if i >= len(body) or i >= len(written) or body[i] != written[i])
            problems.append("not as strict_report writes these walks, from line "
                            f"{at + wrong + 1}: {body[wrong] if wrong < len(body) else '(end)'!r}, "
                            f"written {written[wrong] if wrong < len(written) else '(end)'!r}")
        if [line for line in body if line.startswith("Result")] != ["Result: PASS"]:
            problems.append("the overall result is not one line, \"Result: PASS\"")
        return problems

    def committed(self):
        with open(self.TRANSCRIPT) as f:
            return f.read()

    def transcript(self, tries):
        """A transcript of `tries` as main() writes one, with the committed
        transcript's metadata."""
        head = self.committed().split("\n")
        at = 4
        while self.META.match(head[at]):
            at += 1
        return "\n".join(head[:at] + tb.strict_report(tries)[1]) + "\n"

    def attempt(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.Try(spoken, *tb.judge_walk(spoken, self.rows(), cut, closed), cut)

    def test_the_committed_transcript_is_still_right(self):
        text = self.committed()
        self.assertEqual(self.transcript_problems(text), [])
        walks, _ = self.walks_of(text.split("\n"))
        spoken, _, _ = walks[max(walks)]
        self.assertEqual(sorted(spoken), sorted(self.rows()))
        for ident, fragments in spoken.items():
            self.assertEqual(tb.problems(ident, fragments), [], ident)

    def test_a_transcript_the_tool_writes_passes_only_on_a_right_last_walk(self):
        right = {i: self.heard(i) for i in self.rows()}
        short = dict(right)
        del short["v01-good-caption-caption"]
        # An incomplete walk, then a right one: as walk_strictly makes them.
        text = self.transcript([self.attempt(short), self.attempt(right)])
        self.assertEqual(self.transcript_problems(text), [])
        self.assertEqual(self.transcript_problems(self.transcript([self.attempt(right)])), [])
        # An earlier walk cut off in the log, its captured lines written
        # after the row, reads back as the same incomplete walk.
        cut_off = dict(right)
        cut_off["v01-good-material-send"] = ["Send", tb.INCOMPLETE]
        cut = {"v01-good-material-send": ["Button"]}
        first = tb.Try(cut_off, *tb.judge_walk(cut_off, self.rows(), cut), cut)
        self.assertEqual(first.verdict, "incomplete")
        text = self.transcript([first, self.attempt(right)])
        self.assertIn('(captured of the cut-off speech: "Button")', text)
        self.assertEqual(self.transcript_problems(text), [])

    def test_three_incomplete_walks_each_missing_a_different_row_fail(self):
        right = {i: self.heard(i) for i in self.rows()}
        tries = []
        for gone in ("v01-good-material-body", "v01-good-caption-caption", "v01-bad-faint-edge-email"):
            short = dict(right)
            del short[gone]
            tries.append(self.attempt(short))
        self.assertEqual([t.verdict for t in tries], ["incomplete"] * 3)
        text = self.transcript(tries)
        self.assertIn("Result: FAIL", text)
        problems = self.transcript_problems(text)
        self.assertTrue(any("deciding walk" in p for p in problems), problems)
        # The same walks with the result made a pass and the failures taken
        # out: the rows each walk lacks are not filled from the others.
        passed = text.replace("Result: FAIL", "Result: PASS").split("\n\n## Failures")[0] + "\n"
        problems = self.transcript_problems(passed)
        self.assertTrue(any("missing ['v01-bad-faint-edge-email']" in p for p in problems), problems)

    def test_a_failed_result_with_complete_rows_fails(self):
        text = self.committed()
        self.assertEqual(text.count("Result: PASS"), 1)
        problems = self.transcript_problems(text.replace("Result: PASS", "Result: FAIL"))
        self.assertTrue(problems)
        self.assertTrue(any("Result" in p for p in problems), problems)

    def test_a_wrong_earlier_walk_followed_by_a_right_one_fails(self):
        right = {i: self.heard(i) for i in self.rows()}
        wrong = dict(right)
        wrong["v01-bad-colour-only-week"] = right["v01-bad-colour-only-week"][1:]
        tries = [self.attempt(wrong), self.attempt(right)]
        self.assertEqual([t.verdict for t in tries], ["wrong", "right"])
        # strict_report judges by the last walk alone, so it writes a pass.
        text = self.transcript(tries)
        self.assertIn("Result: PASS", text)
        problems = self.transcript_problems(text)
        self.assertIn("walk 1: an earlier walk judges wrong, not incomplete", problems)
        # A right earlier walk is no more an attempt walk_strictly would
        # have walked again.
        problems = self.transcript_problems(self.transcript([self.attempt(right), self.attempt(right)]))
        self.assertIn("walk 1: an earlier walk judges right, not incomplete", problems)

    def test_a_missing_result_fails(self):
        text = self.committed()
        lines = text.split("\n")
        gone = "\n".join(line for line in lines if line != "Result: PASS")
        problems = self.transcript_problems(gone)
        self.assertIn("the overall result is not one line, \"Result: PASS\"", problems)
        # Two results, one of them a pass, fail as well.
        twice = text.replace("Result: PASS", "Result: PASS\n\nResult: FAIL")
        self.assertIn("the overall result is not one line, \"Result: PASS\"", self.transcript_problems(twice))

    def test_a_table_edited_by_hand_fails(self):
        text = self.committed()
        # A row's speech changed: its walk judges wrong.
        edited = text.replace("| `v01-good-caption-caption` | Harbour |", "| `v01-good-caption-caption` | Harbor |")
        self.assertNotEqual(edited, text)
        self.assertTrue(self.transcript_problems(edited))
        # A row taken out of the deciding walk: incomplete, not right.
        gone = text.replace("| `v01-good-caption-caption` | Harbour |\n", "")
        problems = self.transcript_problems(gone)
        self.assertTrue(any("missing ['v01-good-caption-caption']" in p for p in problems), problems)
        # A row given twice in one walk.
        twice = text.replace("| `v01-good-caption-caption` | Harbour |\n",
                             "| `v01-good-caption-caption` | Harbour |\n| `v01-good-caption-caption` | Harbour |\n")
        self.assertIn("walk 1: v01-good-caption-caption has two rows", self.transcript_problems(twice))
        # The heading's verdict changed.
        self.assertTrue(self.transcript_problems(text.replace("## Walk 1 (right)", "## Walk 1 (incomplete)")))

    def walker(self, logs):
        """A walk_once for walk_strictly that gives `logs` in turn, counting
        the walks made in self.walks."""
        logs = iter(logs)
        self.walks = 0

        def walk_once():
            self.walks += 1
            return mock.Mock(returncode=0, stdout=""), next(logs)

        return walk_once

    def test_a_wrong_walk_fails_for_good_and_an_incomplete_one_is_walked_again(self):
        right = {i: self.heard(i) for i in self.rows()}
        # The chosen tile's state not heard: wrong, and no walk is made after it.
        wrong = dict(right)
        wrong["v01-bad-colour-only-week"] = right["v01-bad-colour-only-week"][1:]
        tries = tb.walk_strictly("v01-", self.walker([log_for(wrong), log_for(right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1, "no walk after a wrong one")
        failures, out = tb.strict_report(tries)
        self.assertTrue(any(f.startswith("v01-bad-colour-only-week:") for f in failures), failures)
        self.assertIn("Result: FAIL", out)
        # A caption never focused: incomplete, walked again, and the right
        # walk that follows decides on its own.
        short = dict(right)
        del short["v01-good-caption-caption"]
        tries = tb.walk_strictly("v01-", self.walker([log_for(short), log_for(right)]))
        self.assertEqual([t.verdict for t in tries], ["incomplete", "right"])
        self.assertEqual(self.walks, 2)
        failures, out = tb.strict_report(tries)
        self.assertEqual(failures, [])
        self.assertIn("Result: PASS", out)

    def test_each_mutation_of_each_row_is_wrong(self):
        labels = {ident: self.label(ident) for ident in self.rows()}
        for ident in self.rows():
            right = self.heard(ident)
            own = labels[ident]
            at = right.index(own)
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + [tb.USAGE_HINT]), [],
                             f"{ident}: right, with the usage hint")
            first = own.split(" ")[0]
            wrong_word = own.replace(first, first + "s", 1)
            cases = {
                "speech said twice": right + right,
                "the name said twice": right[:at + 1] + [own] + right[at + 1:],
                "an added role": right + (["Heading"] if "Button" in right else ["Button"]),
                "an added role inside": right[:at + 1] + ["Heading"] + right[at + 1:],
                "a wrong word": right[:at] + [wrong_word] + right[at + 1:],
                "the usage hint twice": right + [tb.USAGE_HINT, tb.USAGE_HINT],
            }
            for other, label in labels.items():
                if label != own:
                    cases[f"the sibling label of {other}"] = right[:at] + [label] + right[at + 1:]
                    cases[f"the sibling label of {other} before its own"] = [label] + right
                    cases[f"the sibling label of {other} after its own"] = right + [label]
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")
                speech = {i: self.heard(i) for i in self.rows()}
                speech[ident] = fragments
                verdict, reasons = self.judge(speech)
                self.assertEqual(verdict, "wrong", f"{ident}: {what}")
                self.assertTrue(any(r.startswith(f"{ident}:") for r in reasons), reasons)

    def test_a_state_must_be_the_one_heard(self):
        # The chosen radio button says "checked." and the chosen tile
        # "selected."; each without it, the other's, or on a sibling is wrong.
        for slug, state in (("good-selection", "checked."), ("bad-colour-only", "selected.")):
            week = f"v01-{slug}-week"
            right = self.heard(week)
            other = "selected." if state == "checked." else "checked."
            self.assertEqual(tb.problems(week, ["checked.  " if state == "checked." else "selected.  "]
                                         + right[1:]), [], week)
            self.assertTrue(tb.problems(week, right[1:]), f"{week} with no state")
            self.assertTrue(tb.problems(week, [other] + right[1:]), f"{week} {other}")
            day = f"v01-{slug}-day"
            self.assertTrue(tb.problems(day, [state] + self.heard(day)), f"{day} {state}")

    def test_each_field_is_its_own_name_and_hint(self):
        # The Material field says "Email" alone and the Cupertino field
        # "Email Required"; each with the other's name is wrong, and a field
        # with a button's or a toggle's hint is wrong.
        material = ["v01-good-material-email", "v01-bad-faint-edge-email"]
        cupertino = ["v01-good-cupertino-email", "v01-bad-cupertino-placeholder-email"]
        for ident in material + cupertino:
            right = self.heard(ident)
            name = "Email Required" if ident in material else "Email"
            self.assertTrue(tb.problems(ident, [name] + right[1:]), f"{ident} as {name}")
            for hint in ("Double-tap to activate", "Double-tap to toggle"):
                self.assertTrue(tb.problems(ident, right[:2] + [hint]), f"{ident} with {hint}")
        # A toggle's own hint is required as heard.
        updates = self.heard("v01-good-material-updates")
        self.assertTrue(tb.problems("v01-good-material-updates", updates[:2]))
        self.assertTrue(tb.problems("v01-good-material-updates", updates[:2] + [tb.USAGE_HINT]))


class V03WholeUtterances(unittest.TestCase):
    """V03's rows are whole-utterance forms ("== A / B"), predicted from the
    tree and read exactly so by TalkBack in the first walk
    (docs/evidence/V03/talkback-android.md). For each row,
    the right reading passes, with and without the usage hint once at the
    end, and each mutation fails: the speech said twice, an added role, a
    wrong word or number, the usage hint twice, and each sibling part's
    label in place of the row's own, or before it."""

    # The utterances each row was written from, in order.
    HEARD = {
        "status": ["Your files are backed up."],
        "time": ["Last backup: today"],
        "tile": ["Wi-Fi"],
        "line": ["Connected to Home."],
        "picture": ["Uploaded", "Image"],
        "file": ["report.pdf"],
        "text": ["Teal section"],
    }

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v03-")]

    def test_every_v03_row_is_a_whole_utterance_form(self):
        rows = self.rows()
        # Eight examples of two parts and one of one.
        self.assertEqual(len(rows), 17)
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)
            self.assertEqual(must[0], "== " + " / ".join(self.HEARD[ident.rsplit("-", 1)[1]]), ident)

    def test_each_row_passes_its_reading_and_fails_each_mutation(self):
        for ident in self.rows():
            slug, part = ident[len("v03-"):].rsplit("-", 1)
            right = self.HEARD[part]
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + ["Double-tap to activate"]), [],
                             f"{ident}: right, with the usage hint")
            cases = {
                "the speech said twice": right + right,
                "an added role": right + (["Heading"] if part == "picture" else ["Image"]),
                "a button's role": right + ["Button"],
                "a wrong word": [right[0].replace("backed up", "backed").replace("today", "yesterday")
                                 .replace("Wi-Fi", "Wi-Fi off").replace("Home", "Work")
                                 .replace("Uploaded", "Upload").replace("report.pdf", "report2.pdf")
                                 .replace("Teal", "Blue")] + right[1:],
                "the usage hint twice": right + ["Double-tap to activate", "Double-tap to activate"],
            }
            if part == "picture":
                cases["the picture with no role"] = right[:1]
            siblings = {p: h for p, h in self.HEARD.items() if f"v03-{slug}-{p}" in tb.EXPECT and p != part}
            for other, heard in siblings.items():
                cases[f"the sibling label of {other}"] = heard
                cases[f"the sibling label of {other} before its own"] = heard + right
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")

    def test_v03_is_judged_whole(self):
        self.assertIn("V03", tb.STRICT)

    # The committed transcript, read walk by walk (S17's reading, after its
    # first Codex review, copied here: no shared helper is changed).
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V03", "talkback-android.md")
    CUT = " (captured of the cut-off speech: "

    @classmethod
    def expected(cls):
        return [i for i in tb.EXPECT if i.startswith("v03-")]

    @classmethod
    def read_walks(cls, text):
        """V03's own reading of a TalkBack transcript in the form
        strict_report writes it, walk by walk, never mixing two walks:
        (result lines, "Walks: N" counts, the listed walks as (n, verdict),
        the walk sections as n -> {verdict, spoken, cut, problems}, whether
        a Failures section is there). `spoken` and `cut` are as parse_speech
        gives them, so that judge_walk judges each walk again on its own."""
        lines = text.splitlines()
        results = [l for l in lines if l.startswith("Result:")]
        counts = [int(m.group(1)) for l in lines for m in [re.match(r"^Walks: (\d+)\.", l)] if m]
        listed = [(int(m.group(1)), m.group(2)) for l in lines
                  for m in [re.match(r"^- Walk (\d+): (right|wrong|incomplete)\b", l)] if m]
        sections, current, failures = {}, None, False
        for line in lines:
            head = re.match(r"^## Walk (\d+) \((right|wrong|incomplete)\)$", line)
            if head:
                n = int(head.group(1))
                current = (n, {"verdict": head.group(2), "spoken": {}, "cut": {}, "problems": []})
                if n in sections:
                    current[1]["problems"].append(f"walk {n}'s section appears twice")
                    sections[n]["problems"].append(f"walk {n}'s section appears twice")
                else:
                    sections[n] = current[1]
                continue
            if line.startswith("## "):
                failures = failures or line == "## Failures"
                current = None
                continue
            row = re.match(r"^\| `([^`]+)` \| (.*) \|$", line)
            if not row or current is None:
                continue
            n, walk = current
            ident, text_ = row.group(1), row.group(2)
            if ident in walk["spoken"]:
                walk["problems"].append(f"walk {n}: {ident} appears twice")
                continue
            captured = []
            if cls.CUT in text_:
                text_, rest = text_.split(cls.CUT, 1)
                captured = re.findall(r'"(.*?)"(?: / |\)$)', rest)
            walk["spoken"][ident] = [] if text_ == "(nothing)" else text_.split(" / ")
            if captured:
                walk["cut"][ident] = captured
        return results, counts, listed, sections, failures

    @classmethod
    def transcript_problems(cls, text):
        """What is wrong with a TalkBack transcript of V03, read walk by walk:
        exactly one result line, "Result: PASS"; one "Walks: N" line, its N
        the number of walks listed, numbered 1 to N, at most MAX_WALKS, each
        with its own section, once, under the verdict it is listed with; no
        Failures section; the last walk, judged again on its own
        (judge_walk), right, with every expected row and nothing else; every
        earlier walk, judged again on its own, incomplete (not right, not
        wrong). No row is ever taken from another walk."""
        results, counts, listed, sections, failures = cls.read_walks(text)
        expected = cls.expected()
        problems = []
        if results != ["Result: PASS"]:
            problems.append(f"the result lines are {results}, where exactly one \"Result: PASS\" is required")
        numbers = [n for n, _ in listed]
        if not listed or numbers != list(range(1, len(listed) + 1)) or len(listed) > tb.MAX_WALKS:
            problems.append(f"walks listed {numbers}")
            return problems
        if counts != [len(listed)]:
            problems.append(f"\"Walks:\" lines say {counts}, where {len(listed)} walks are listed")
        if failures:
            problems.append("a Failures section")
        if sorted(sections) != numbers:
            problems.append(f"walk sections {sorted(sections)}, where walks {numbers} are listed")
        for n, verdict in listed:
            walk = sections.get(n)
            if walk is None:
                continue
            problems += walk["problems"]
            if walk["verdict"] != verdict:
                problems.append(f"walk {n} is listed {verdict} and its section says {walk['verdict']}")
            extra = [i for i in walk["spoken"] if i not in expected]
            if extra:
                problems.append(f"walk {n} has rows that are not V03's: {extra}")
            judged, reasons = tb.judge_walk(walk["spoken"], expected, walk["cut"], set())
            want = "right" if n == len(listed) else "incomplete"
            if verdict != want or judged != want:
                problems.append(f"walk {n} is listed {verdict} and judges {judged} on its own, where {want} is "
                                f"required ({'; '.join(reasons) or 'no reasons'})")
        return problems

    def committed_walk(self):
        """The committed transcript's last walk: element -> fragments."""
        with open(self.TRANSCRIPT) as f:
            _, _, listed, sections, _ = self.read_walks(f.read())
        return dict(sections[len(listed)]["spoken"])

    def test_the_committed_transcript_is_right_walk_by_walk(self):
        with open(self.TRANSCRIPT) as f:
            self.assertEqual(self.transcript_problems(f.read()), [])
        rows = self.committed_walk()
        expected = self.expected()
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_a_transcript_is_judged_walk_by_walk(self):
        """S17's first Codex review: a reading that kept the first row of each
        element across every walk let three incomplete walks, each missing
        another row, pass together. Each case is a transcript strict_report
        writes (or one edited from it), named."""
        right = self.committed_walk()
        expected = self.expected()

        def without(ident):
            return {k: v for k, v in right.items() if k != ident}

        def tries(*walks):
            out = []
            for spoken in walks:
                verdict, reasons = tb.judge_walk(spoken, expected, {}, set())
                out.append(tb.Try(spoken, verdict, reasons, {}))
            return out

        def text(walks):
            return "\n".join(tb.strict_report(walks)[1])

        wrong = dict(right)
        wrong["v03-good-material-status"] = ["Last backup: today"]
        silent = dict(right)
        silent["v03-good-cupertino-tile"] = []
        cut = dict(right)
        cut["v03-good-tinted-image-picture"] = ["Uploaded", tb.INCOMPLETE]
        one = text(tries(right))
        three_incomplete = text(tries(without(expected[0]), without(expected[1]), without(expected[2])))
        cases = [
            ("one right walk", one, True),
            ("an incomplete walk, then a right one", text(tries(without(expected[3]), right)), True),
            ("an incomplete walk with nothing spoken for one row, then a right one", text(tries(silent, right)), True),
            ("an incomplete walk with one row cut off, then a right one", text(tries(cut, right)), True),
            ("three incomplete walks, each missing another row (S17's review's reproduction)", three_incomplete, False),
            ("the same with its result made a pass", three_incomplete.replace("Result: FAIL", "Result: PASS"), False),
            ("a failed result with every row right", one.replace("Result: PASS", "Result: FAIL"), False),
            ("a wrong walk, then a right one", text(tries(wrong, right)), False),
            ("a right walk, then another", text(tries(right, right)), False),
            ("no result line", one.replace("Result: PASS", ""), False),
            ("two result lines", one.replace("Result: PASS", "Result: PASS\nResult: PASS"), False),
            ("a last walk listed right with a row missing",
             one.replace(f"| `{expected[4]}` |", "| `x-removed` |"), False),
            ("a last walk with a row twice",
             one.replace(f"| `{expected[1]}` |", f"| `{expected[0]}` | Your files are backed up. |\n| `{expected[1]}` |", 1),
             False),
            ("a walk section missing",
             text(tries(without(expected[3]), right)).split("## Walk 1 (incomplete)")[0], False),
            ("four walks", text(tries(without(expected[0]), without(expected[1]), without(expected[2]), right)), False),
        ]
        got = [(what, self.transcript_problems(t) == []) for what, t, _ in cases]
        self.assertEqual(got, [(what, passes) for what, _, passes in cases])
        self.assertTrue(any("Result: PASS" in p for p in self.transcript_problems(three_incomplete)))


class V05WholeUtterances(unittest.TestCase):
    """V05's rows are whole-utterance forms ("== A / B"), written from what
    TalkBack read (docs/evidence/V05/talkback-android.md; the predictions of
    the first walk are kept in docs/evidence/probes/v05/). For each row,
    the right reading passes, with and without the usage hint once at the
    end, and each mutation fails: the speech said twice, an added role, a
    wrong word or number, the usage hint twice, and each sibling part's
    label in place of the row's own, or before it."""

    # The utterances each row was written from, in order.
    HEARD = {
        "title": ["Parcel delivered"],
        "detail": ["Left with the neighbour at number 12."],
        "button": ["Track parcel", "Button"],
        "count": ["Tracked: 0"],
        # One utterance: the label's line break is a space in the log.
        "tile": ["Parcel delivered Left with the neighbour at number 12."],
        "arrival": ["Arrives Tuesday"],
    }

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v05-")]

    def test_every_v05_row_is_a_whole_utterance_form(self):
        rows = self.rows()
        # Four examples of four parts, four of one.
        self.assertEqual(len(rows), 20)
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)
            self.assertEqual(must[0], "== " + " / ".join(self.HEARD[ident.rsplit("-", 1)[1]]), ident)

    def test_each_row_passes_its_reading_and_fails_each_mutation(self):
        for ident in self.rows():
            slug, part = ident[len("v05-"):].rsplit("-", 1)
            right = self.HEARD[part]
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + ["Double-tap to activate"]), [],
                             f"{ident}: right, with the usage hint")
            cases = {
                "the speech said twice": right + right,
                "an added role": right + (["Heading"] if part == "button" else ["Button"]),
                "a wrong word": [right[0].replace("delivered", "sent").replace("12", "21")
                                 .replace("Track", "Find").replace("0", "1")
                                 .replace("Tuesday", "Monday")] + right[1:],
                "the text cut short": [right[0][:len(right[0]) // 2] + "…"] + right[1:],
                "the usage hint twice": right + ["Double-tap to activate", "Double-tap to activate"],
            }
            if part == "button":
                cases["the button with no role"] = right[:1]
            if part == "tile":
                cases["the tile's subtitle missing"] = ["Parcel delivered"]
                cases["the tile read as two utterances"] = ["Parcel delivered", "Left with the neighbour at number 12."]
            siblings = {p: h for p, h in self.HEARD.items() if f"v05-{slug}-{p}" in tb.EXPECT and p != part}
            for other, heard in siblings.items():
                cases[f"the sibling label of {other}"] = heard
                cases[f"the sibling label of {other} before its own"] = heard + right
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")

    def test_v05_is_judged_whole(self):
        self.assertIn("V05", tb.STRICT)

    # The committed transcript, read walk by walk (S17's reading, after its
    # first Codex review, copied here: no shared helper is changed).
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V05", "talkback-android.md")
    CUT = " (captured of the cut-off speech: "

    @classmethod
    def expected(cls):
        return [i for i in tb.EXPECT if i.startswith("v05-")]

    @classmethod
    def read_walks(cls, text):
        """V05's own reading of a TalkBack transcript in the form
        strict_report writes it, walk by walk, never mixing two walks:
        (result lines, "Walks: N" counts, the listed walks as (n, verdict),
        the walk sections as n -> {verdict, spoken, cut, problems}, whether
        a Failures section is there). `spoken` and `cut` are as parse_speech
        gives them, so that judge_walk judges each walk again on its own."""
        lines = text.splitlines()
        results = [l for l in lines if l.startswith("Result:")]
        counts = [int(m.group(1)) for l in lines for m in [re.match(r"^Walks: (\d+)\.", l)] if m]
        listed = [(int(m.group(1)), m.group(2)) for l in lines
                  for m in [re.match(r"^- Walk (\d+): (right|wrong|incomplete)\b", l)] if m]
        sections, current, failures = {}, None, False
        for line in lines:
            head = re.match(r"^## Walk (\d+) \((right|wrong|incomplete)\)$", line)
            if head:
                n = int(head.group(1))
                current = (n, {"verdict": head.group(2), "spoken": {}, "cut": {}, "problems": []})
                if n in sections:
                    current[1]["problems"].append(f"walk {n}'s section appears twice")
                    sections[n]["problems"].append(f"walk {n}'s section appears twice")
                else:
                    sections[n] = current[1]
                continue
            if line.startswith("## "):
                failures = failures or line == "## Failures"
                current = None
                continue
            row = re.match(r"^\| `([^`]+)` \| (.*) \|$", line)
            if not row or current is None:
                continue
            n, walk = current
            ident, text_ = row.group(1), row.group(2)
            if ident in walk["spoken"]:
                walk["problems"].append(f"walk {n}: {ident} appears twice")
                continue
            captured = []
            if cls.CUT in text_:
                text_, rest = text_.split(cls.CUT, 1)
                captured = re.findall(r'"(.*?)"(?: / |\)$)', rest)
            walk["spoken"][ident] = [] if text_ == "(nothing)" else text_.split(" / ")
            if captured:
                walk["cut"][ident] = captured
        return results, counts, listed, sections, failures

    @classmethod
    def transcript_problems(cls, text):
        """What is wrong with a TalkBack transcript of V05, read walk by walk:
        exactly one result line, "Result: PASS"; one "Walks: N" line, its N
        the number of walks listed, numbered 1 to N, at most MAX_WALKS, each
        with its own section, once, under the verdict it is listed with; no
        Failures section; the last walk, judged again on its own
        (judge_walk), right, with every expected row and nothing else; every
        earlier walk, judged again on its own, incomplete (not right, not
        wrong). No row is ever taken from another walk."""
        results, counts, listed, sections, failures = cls.read_walks(text)
        expected = cls.expected()
        problems = []
        if results != ["Result: PASS"]:
            problems.append(f"the result lines are {results}, where exactly one \"Result: PASS\" is required")
        numbers = [n for n, _ in listed]
        if not listed or numbers != list(range(1, len(listed) + 1)) or len(listed) > tb.MAX_WALKS:
            problems.append(f"walks listed {numbers}")
            return problems
        if counts != [len(listed)]:
            problems.append(f"\"Walks:\" lines say {counts}, where {len(listed)} walks are listed")
        if failures:
            problems.append("a Failures section")
        if sorted(sections) != numbers:
            problems.append(f"walk sections {sorted(sections)}, where walks {numbers} are listed")
        for n, verdict in listed:
            walk = sections.get(n)
            if walk is None:
                continue
            problems += walk["problems"]
            if walk["verdict"] != verdict:
                problems.append(f"walk {n} is listed {verdict} and its section says {walk['verdict']}")
            extra = [i for i in walk["spoken"] if i not in expected]
            if extra:
                problems.append(f"walk {n} has rows that are not V05's: {extra}")
            judged, reasons = tb.judge_walk(walk["spoken"], expected, walk["cut"], set())
            want = "right" if n == len(listed) else "incomplete"
            if verdict != want or judged != want:
                problems.append(f"walk {n} is listed {verdict} and judges {judged} on its own, where {want} is "
                                f"required ({'; '.join(reasons) or 'no reasons'})")
        return problems

    def committed_walk(self):
        """The committed transcript's last walk: element -> fragments."""
        with open(self.TRANSCRIPT) as f:
            _, _, listed, sections, _ = self.read_walks(f.read())
        return dict(sections[len(listed)]["spoken"])

    def test_the_committed_transcript_is_right_walk_by_walk(self):
        with open(self.TRANSCRIPT) as f:
            self.assertEqual(self.transcript_problems(f.read()), [])
        rows = self.committed_walk()
        expected = self.expected()
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_a_transcript_is_judged_walk_by_walk(self):
        """S17's first Codex review: a reading that kept the first row of each
        element across every walk let three incomplete walks, each missing
        another row, pass together. Each case is a transcript strict_report
        writes (or one edited from it), named."""
        right = self.committed_walk()
        expected = self.expected()

        def without(ident):
            return {k: v for k, v in right.items() if k != ident}

        def tries(*walks):
            out = []
            for spoken in walks:
                verdict, reasons = tb.judge_walk(spoken, expected, {}, set())
                out.append(tb.Try(spoken, verdict, reasons, {}))
            return out

        def text(walks):
            return "\n".join(tb.strict_report(walks)[1])

        wrong = dict(right)
        wrong["v05-good-material-title"] = ["Tracked: 0"]
        silent = dict(right)
        silent["v05-good-cupertino-tile"] = []
        cut = dict(right)
        cut["v05-good-material-button"] = ["Track parcel", tb.INCOMPLETE]
        one = text(tries(right))
        three_incomplete = text(tries(without(expected[0]), without(expected[1]), without(expected[2])))
        cases = [
            ("one right walk", one, True),
            ("an incomplete walk, then a right one", text(tries(without(expected[3]), right)), True),
            ("an incomplete walk with nothing spoken for one row, then a right one", text(tries(silent, right)), True),
            ("an incomplete walk with one row cut off, then a right one", text(tries(cut, right)), True),
            ("three incomplete walks, each missing another row (S17's review's reproduction)", three_incomplete, False),
            ("the same with its result made a pass", three_incomplete.replace("Result: FAIL", "Result: PASS"), False),
            ("a failed result with every row right", one.replace("Result: PASS", "Result: FAIL"), False),
            ("a wrong walk, then a right one", text(tries(wrong, right)), False),
            ("a right walk, then another", text(tries(right, right)), False),
            ("no result line", one.replace("Result: PASS", ""), False),
            ("two result lines", one.replace("Result: PASS", "Result: PASS\nResult: PASS"), False),
            ("a last walk listed right with a row missing",
             one.replace(f"| `{expected[4]}` |", "| `x-removed` |"), False),
            ("a last walk with a row twice",
             one.replace(f"| `{expected[1]}` |", f"| `{expected[0]}` | Parcel delivered |\n| `{expected[1]}` |", 1),
             False),
            ("a walk section missing",
             text(tries(without(expected[3]), right)).split("## Walk 1 (incomplete)")[0], False),
            ("four walks", text(tries(without(expected[0]), without(expected[1]), without(expected[2]), right)), False),
        ]
        got = [(what, self.transcript_problems(t) == []) for what, t, _ in cases]
        self.assertEqual(got, [(what, passes) for what, _, passes in cases])
        self.assertTrue(any("Result: PASS" in p for p in self.transcript_problems(three_incomplete)))


class V07WholeUtterances(unittest.TestCase):
    """V07's strict rows are whole-utterance rows ("== A / B" in said()),
    written from what TalkBack said (docs/evidence/V07/talkback-android.md),
    in portrait and, for two examples, in landscape. V01's class, copied
    with V07's rows; V01's tests of states are left out, as no V07 row has
    one.
    Each mutation a word match would pass must be wrong for every row:
    speech said twice, an added role, a wrong word, and each sibling's
    label, alone in place of the row's own or before it. The walk is judged
    whole (V07 is in STRICT), and the committed transcript must still be
    right, read walk by walk (transcript_problems): a pass, decided by its
    last walk alone, every earlier walk incomplete."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V07", "talkback-android.md")
    STATES = ()

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v07-")]

    def heard(self, ident):
        """The utterances a right reading of `ident` has: its "==" row."""
        (phrase,), _ = tb.EXPECT[ident]
        self.assertTrue(phrase.startswith("== "), ident)
        return [p.strip() for p in phrase[3:].split(" / ")]

    def label(self, ident):
        """The row's name: its first utterance that is not a state."""
        return next(u for u in self.heard(ident) if u not in self.STATES)

    def judge(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.judge_walk(spoken, self.rows(), cut, closed)

    def test_every_row_is_a_whole_utterance_row(self):
        rows = self.rows()
        # Four cards of four parts in portrait, good-follows-device's four
        # again in landscape, and bad-portrait-message's message there.
        self.assertEqual(len(rows), 21)
        self.assertEqual([i for i in rows if tb.is_silent(i)], [])
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge({i: self.heard(i) for i in self.rows()}), ("right", []))

    # The transcript's lines before the walks: the title, the generator
    # line, and the metadata, as main() writes them.
    META = re.compile(r"^- (Date|Device|Android|TalkBack|Flutter|Method): ")
    WALK = re.compile(r"^## Walk (\d+) \((\w+)\)$")
    ROW = re.compile(r"^\| `([^`]+)` \| (.*) \|$")
    CUT = re.compile(r"^(.*) \(captured of the cut-off speech: (.*)\)$")

    def walks_of(self, lines):
        """Each walk's table of `lines`, by walk number: (spoken, cut, the
        verdict its heading gives), and the problems found reading them. A
        row is read back as strict_report wrote it: " / " between
        utterances, "(nothing)" for none, and the captured lines of a
        cut-off fragment in quotes after it. No row is taken from another
        walk's table."""
        walks, problems, current = {}, [], None
        for line in lines:
            heading = self.WALK.match(line)
            if heading:
                n = int(heading.group(1))
                if n in walks:
                    problems.append(f"walk {n} has two tables")
                current = walks[n] = ({}, {}, heading.group(2))
                continue
            if line.startswith("## "):
                current = None
                continue
            row = self.ROW.match(line)
            if not row or current is None:
                continue
            spoken, cut, _ = current
            ident, text = row.groups()
            if ident in spoken:
                problems.append(f"walk {n}: {ident} has two rows")
            captured = self.CUT.match(text)
            if captured:
                text = captured.group(1)
                cut[ident] = [c[1:-1] for c in captured.group(2).split(" / ")]
            spoken[ident] = [] if text == "(nothing)" else text.split(" / ")
        return walks, problems

    def transcript_problems(self, text):
        """What is wrong with a committed V07 transcript, [] when nothing is.

        Read walk by walk (walks_of), each walk is judged again on its own
        table alone (judge_walk), and the lines after the metadata must be
        exactly what strict_report writes for those walks: one overall
        "Result: PASS", the walk count, each walk's verdict, the deciding
        walk's table first. The deciding (last) walk must hold every
        expected row and nothing else, and judge right on its own; every
        earlier walk must judge incomplete (not right, and not wrong: a
        wrong walk ends the run); no more than MAX_WALKS walks. A gap in one
        walk is never filled from another."""
        if not text.endswith("\n"):
            return ["the transcript does not end with a line break"]
        lines = text[:-1].split("\n")
        at = 4
        while at < len(lines) and self.META.match(lines[at]):
            at += 1
        problems = []
        if at == 4:
            problems.append("no metadata")
        body = lines[at:]
        walks, read = self.walks_of(body)
        problems += read
        count = len(walks)
        if sorted(walks) != list(range(1, count + 1)):
            return problems + [f"the walks are numbered {sorted(walks)}, not 1 to {count}"]
        if count > tb.MAX_WALKS:
            problems.append(f"{count} walks, more than {tb.MAX_WALKS}")
        expected = self.rows()
        tries = []
        for n in range(1, count + 1):
            spoken, cut, said = walks[n]
            verdict, reasons = tb.judge_walk(spoken, expected, cut)
            if said != verdict:
                problems.append(f"walk {n}: its heading says {said}, its table judges {verdict}")
            tries.append(tb.Try(spoken, verdict, reasons, cut))
            if n < count and verdict != "incomplete":
                problems.append(f"walk {n}: an earlier walk judges {verdict}, not incomplete")
        last = tries[-1]
        if sorted(last.spoken) != sorted(expected):
            problems.append("the deciding walk's rows are not exactly the expected rows: "
                            f"missing {sorted(set(expected) - set(last.spoken))}, "
                            f"extra {sorted(set(last.spoken) - set(expected))}")
        if last.verdict != "right":
            problems.append(f"the deciding walk judges {last.verdict}: {last.reasons}")
        failures, written = tb.strict_report(tries)
        if failures:
            problems.append(f"failures: {failures}")
        if body != written:
            wrong = next(i for i in range(max(len(body), len(written)))
                         if i >= len(body) or i >= len(written) or body[i] != written[i])
            problems.append("not as strict_report writes these walks, from line "
                            f"{at + wrong + 1}: {body[wrong] if wrong < len(body) else '(end)'!r}, "
                            f"written {written[wrong] if wrong < len(written) else '(end)'!r}")
        if [line for line in body if line.startswith("Result")] != ["Result: PASS"]:
            problems.append("the overall result is not one line, \"Result: PASS\"")
        return problems

    def committed(self):
        with open(self.TRANSCRIPT) as f:
            return f.read()

    def transcript(self, tries):
        """A transcript of `tries` as main() writes one, with the committed
        transcript's metadata."""
        head = self.committed().split("\n")
        at = 4
        while self.META.match(head[at]):
            at += 1
        return "\n".join(head[:at] + tb.strict_report(tries)[1]) + "\n"

    def attempt(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.Try(spoken, *tb.judge_walk(spoken, self.rows(), cut, closed), cut)

    def test_the_committed_transcript_is_still_right(self):
        text = self.committed()
        self.assertEqual(self.transcript_problems(text), [])
        walks, _ = self.walks_of(text.split("\n"))
        spoken, _, _ = walks[max(walks)]
        self.assertEqual(sorted(spoken), sorted(self.rows()))
        for ident, fragments in spoken.items():
            self.assertEqual(tb.problems(ident, fragments), [], ident)

    def test_a_transcript_the_tool_writes_passes_only_on_a_right_last_walk(self):
        right = {i: self.heard(i) for i in self.rows()}
        short = dict(right)
        del short["v07-bad-rotated-line"]
        # An incomplete walk, then a right one: as walk_strictly makes them.
        text = self.transcript([self.attempt(short), self.attempt(right)])
        self.assertEqual(self.transcript_problems(text), [])
        self.assertEqual(self.transcript_problems(self.transcript([self.attempt(right)])), [])
        # An earlier walk cut off in the log, its captured lines written
        # after the row, reads back as the same incomplete walk.
        cut_off = dict(right)
        cut_off["v07-good-follows-device-add"] = ["Add a stop", tb.INCOMPLETE]
        cut = {"v07-good-follows-device-add": ["Button"]}
        first = tb.Try(cut_off, *tb.judge_walk(cut_off, self.rows(), cut), cut)
        self.assertEqual(first.verdict, "incomplete")
        text = self.transcript([first, self.attempt(right)])
        self.assertIn('(captured of the cut-off speech: "Button")', text)
        self.assertEqual(self.transcript_problems(text), [])

    def test_three_incomplete_walks_each_missing_a_different_row_fail(self):
        right = {i: self.heard(i) for i in self.rows()}
        tries = []
        for gone in ("v07-good-follows-device-line", "v07-bad-rotated-map", "v07-bad-portrait-message-message-landscape"):
            short = dict(right)
            del short[gone]
            tries.append(self.attempt(short))
        self.assertEqual([t.verdict for t in tries], ["incomplete"] * 3)
        text = self.transcript(tries)
        self.assertIn("Result: FAIL", text)
        problems = self.transcript_problems(text)
        self.assertTrue(any("deciding walk" in p for p in problems), problems)
        # The same walks with the result made a pass and the failures taken
        # out: the rows each walk lacks are not filled from the others.
        passed = text.replace("Result: FAIL", "Result: PASS").split("\n\n## Failures")[0] + "\n"
        problems = self.transcript_problems(passed)
        self.assertTrue(any("missing ['v07-bad-portrait-message-message-landscape']" in p for p in problems), problems)

    def test_a_failed_result_with_complete_rows_fails(self):
        text = self.committed()
        self.assertEqual(text.count("Result: PASS"), 1)
        problems = self.transcript_problems(text.replace("Result: PASS", "Result: FAIL"))
        self.assertTrue(problems)
        self.assertTrue(any("Result" in p for p in problems), problems)

    def test_a_wrong_earlier_walk_followed_by_a_right_one_fails(self):
        right = {i: self.heard(i) for i in self.rows()}
        wrong = dict(right)
        wrong["v07-good-follows-device-add-landscape"] = right["v07-good-follows-device-add-landscape"][:1]
        tries = [self.attempt(wrong), self.attempt(right)]
        self.assertEqual([t.verdict for t in tries], ["wrong", "right"])
        # strict_report judges by the last walk alone, so it writes a pass.
        text = self.transcript(tries)
        self.assertIn("Result: PASS", text)
        problems = self.transcript_problems(text)
        self.assertIn("walk 1: an earlier walk judges wrong, not incomplete", problems)
        # A right earlier walk is no more an attempt walk_strictly would
        # have walked again.
        problems = self.transcript_problems(self.transcript([self.attempt(right), self.attempt(right)]))
        self.assertIn("walk 1: an earlier walk judges right, not incomplete", problems)

    def test_a_missing_result_fails(self):
        text = self.committed()
        lines = text.split("\n")
        gone = "\n".join(line for line in lines if line != "Result: PASS")
        problems = self.transcript_problems(gone)
        self.assertIn("the overall result is not one line, \"Result: PASS\"", problems)
        # Two results, one of them a pass, fail as well.
        twice = text.replace("Result: PASS", "Result: PASS\n\nResult: FAIL")
        self.assertIn("the overall result is not one line, \"Result: PASS\"", self.transcript_problems(twice))

    def test_a_table_edited_by_hand_fails(self):
        text = self.committed()
        # A row's speech changed: its walk judges wrong.
        edited = text.replace("| `v07-bad-rotated-count` | Stops added: 0 |", "| `v07-bad-rotated-count` | Stops added: 1 |")
        self.assertNotEqual(edited, text)
        self.assertTrue(self.transcript_problems(edited))
        # A row taken out of the deciding walk: incomplete, not right.
        gone = text.replace("| `v07-bad-rotated-count` | Stops added: 0 |\n", "")
        problems = self.transcript_problems(gone)
        self.assertTrue(any("missing ['v07-bad-rotated-count']" in p for p in problems), problems)
        # A row given twice in one walk.
        twice = text.replace("| `v07-bad-rotated-count` | Stops added: 0 |\n",
                             "| `v07-bad-rotated-count` | Stops added: 0 |\n| `v07-bad-rotated-count` | Stops added: 0 |\n")
        self.assertIn("walk 1: v07-bad-rotated-count has two rows", self.transcript_problems(twice))
        # The heading's verdict changed.
        self.assertTrue(self.transcript_problems(text.replace("## Walk 1 (right)", "## Walk 1 (incomplete)")))

    def walker(self, logs):
        """A walk_once for walk_strictly that gives `logs` in turn, counting
        the walks made in self.walks."""
        logs = iter(logs)
        self.walks = 0

        def walk_once():
            self.walks += 1
            return mock.Mock(returncode=0, stdout=""), next(logs)

        return walk_once

    def test_a_wrong_walk_fails_for_good_and_an_incomplete_one_is_walked_again(self):
        right = {i: self.heard(i) for i in self.rows()}
        # The button's role not heard: wrong, and no walk is made after it.
        wrong = dict(right)
        wrong["v07-good-follows-device-add-landscape"] = right["v07-good-follows-device-add-landscape"][:1]
        tries = tb.walk_strictly("v07-", self.walker([log_for(wrong), log_for(right)]))
        self.assertEqual([t.verdict for t in tries], ["wrong"])
        self.assertEqual(self.walks, 1, "no walk after a wrong one")
        failures, out = tb.strict_report(tries)
        self.assertTrue(any(f.startswith("v07-good-follows-device-add-landscape:") for f in failures), failures)
        self.assertIn("Result: FAIL", out)
        # A line never focused: incomplete, walked again, and the right
        # walk that follows decides on its own.
        short = dict(right)
        del short["v07-bad-rotated-line"]
        tries = tb.walk_strictly("v07-", self.walker([log_for(short), log_for(right)]))
        self.assertEqual([t.verdict for t in tries], ["incomplete", "right"])
        self.assertEqual(self.walks, 2)
        failures, out = tb.strict_report(tries)
        self.assertEqual(failures, [])
        self.assertIn("Result: PASS", out)

    def test_each_mutation_of_each_row_is_wrong(self):
        labels = {ident: self.label(ident) for ident in self.rows()}
        for ident in self.rows():
            right = self.heard(ident)
            own = labels[ident]
            at = right.index(own)
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + [tb.USAGE_HINT]), [],
                             f"{ident}: right, with the usage hint")
            first = own.split(" ")[0]
            wrong_word = own.replace(first, first + "s", 1)
            cases = {
                "speech said twice": right + right,
                "the name said twice": right[:at + 1] + [own] + right[at + 1:],
                "an added role": right + (["Heading"] if "Button" in right else ["Button"]),
                "an added role inside": right[:at + 1] + ["Heading"] + right[at + 1:],
                "a wrong word": right[:at] + [wrong_word] + right[at + 1:],
                "the usage hint twice": right + [tb.USAGE_HINT, tb.USAGE_HINT],
            }
            for other, label in labels.items():
                if label != own:
                    cases[f"the sibling label of {other}"] = right[:at] + [label] + right[at + 1:]
                    cases[f"the sibling label of {other} before its own"] = [label] + right
                    cases[f"the sibling label of {other} after its own"] = right + [label]
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")
                speech = {i: self.heard(i) for i in self.rows()}
                speech[ident] = fragments
                verdict, reasons = self.judge(speech)
                self.assertEqual(verdict, "wrong", f"{ident}: {what}")
                self.assertTrue(any(r.startswith(f"{ident}:") for r in reasons), reasons)


class V09WholeUtterances(unittest.TestCase):
    """V09's strict rows are whole-utterance rows ("== A / B" in said()),
    written from what TalkBack said in the first walk
    (docs/evidence/probes/v09/talkback-first-walk.txt). Each mutation a word
    match would pass must be wrong for every row, alone and in a whole walk:
    speech said twice, an added role, a wrong word, and each sibling's
    label. The walk is judged whole (V09 is in STRICT), and the committed
    transcript must still be right, read walk by walk with V01's reader."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "V09", "talkback-android.md")
    FIRST_WALK = os.path.join(tb.ROOT, "docs", "evidence", "probes", "v09", "talkback-first-walk.txt")

    # The transcript reader and writer are V01's, which name no V01 row.
    META, WALK, ROW, CUT = V01WholeUtterances.META, V01WholeUtterances.WALK, V01WholeUtterances.ROW, V01WholeUtterances.CUT
    walks_of = V01WholeUtterances.walks_of
    transcript_problems = V01WholeUtterances.transcript_problems
    committed = V01WholeUtterances.committed
    transcript = V01WholeUtterances.transcript
    attempt = V01WholeUtterances.attempt
    judge = V01WholeUtterances.judge
    heard = V01WholeUtterances.heard

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("v09-")]

    def test_v09_is_judged_whole(self):
        self.assertIn("V09", tb.STRICT)

    def test_every_row_is_a_whole_utterance_row(self):
        rows = self.rows()
        # Each example's moving region, and its button where it has one:
        # bad-no-pause has none.
        self.assertEqual(len(rows), 9)
        self.assertEqual([i for i in rows if tb.is_silent(i)], [])
        for ident in rows:
            must, must_not = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)
            self.assertEqual(must_not, [], ident)

    def test_the_rows_are_the_first_walk(self):
        # The rows were written from the first walk's table, not predicted.
        with open(self.FIRST_WALK) as f:
            walks, problems = self.walks_of(f.read().split("\n"))
        self.assertEqual(problems, [])
        spoken, _, said = walks[1]
        self.assertEqual(said, "right")
        self.assertEqual(sorted(spoken), sorted(self.rows()))
        for ident, fragments in spoken.items():
            hint = fragments[-1].lower() == tb.USAGE_HINT
            self.assertEqual(fragments[:-1] if hint else fragments, self.heard(ident), ident)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge({i: self.heard(i) for i in self.rows()}), ("right", []))

    def test_the_committed_transcript_is_still_right(self):
        text = self.committed()
        self.assertEqual(self.transcript_problems(text), [])
        walks, _ = self.walks_of(text.split("\n"))
        spoken, _, _ = walks[max(walks)]
        self.assertEqual(sorted(spoken), sorted(self.rows()))
        for ident, fragments in spoken.items():
            self.assertEqual(tb.problems(ident, fragments), [], ident)

    def test_a_table_edited_by_hand_fails(self):
        text = self.committed()
        # The row as the deciding (last) walk recorded it, read from the
        # transcript rather than copied, so that a walk recorded again is
        # tested the same way.
        lines = text.split("\n")
        at = [i for i, line in enumerate(lines) if line.startswith("| `v09-bad-no-pause-track` |")]
        self.assertTrue(at, "no v09-bad-no-pause-track row in the committed transcript")
        last = at[-1]
        row = lines[last]
        self.assertIn("van", row)

        def edited(new):
            return "\n".join(lines[:last] + ([] if new is None else [new]) + lines[last + 1:])

        self.assertEqual(edited(row), text)
        # A row's speech changed: its walk judges wrong.
        self.assertTrue(self.transcript_problems(edited(row.replace("van", "truck"))))
        # A row taken out of the deciding walk: incomplete, not right.
        problems = self.transcript_problems(edited(None))
        self.assertTrue(any("missing ['v09-bad-no-pause-track']" in p for p in problems), problems)
        # The result made a failure.
        self.assertTrue(self.transcript_problems(text.replace("Result: PASS", "Result: FAIL")))

    def test_an_incomplete_walk_then_a_right_one_passes_and_a_wrong_one_does_not(self):
        right = {i: self.heard(i) for i in self.rows()}
        short = dict(right)
        del short["v09-bad-no-pause-track"]
        self.assertEqual(self.transcript_problems(self.transcript([self.attempt(short), self.attempt(right)])), [])
        wrong = dict(right)
        wrong["v09-good-pause-button"] = ["Play animation", "Button"]
        tries = [self.attempt(wrong), self.attempt(right)]
        self.assertEqual([t.verdict for t in tries], ["wrong", "right"])
        self.assertIn("walk 1: an earlier walk judges wrong, not incomplete",
                      self.transcript_problems(self.transcript(tries)))

    def test_each_mutation_of_each_row_is_wrong(self):
        labels = {ident: self.heard(ident)[0] for ident in self.rows()}
        for ident in self.rows():
            right = self.heard(ident)
            own = right[0]
            self.assertEqual(tb.problems(ident, right), [], f"{ident}: right")
            self.assertEqual(tb.problems(ident, right + [tb.USAGE_HINT]), [],
                             f"{ident}: right, with the usage hint")
            first = own.split(" ")[0]
            cases = {
                "speech said twice": right + right,
                "the name said twice": [own] + right,
                "an added role": right + (["Heading"] if "Button" in right else ["Button"]),
                "a wrong word": [own.replace(first, first + "s", 1)] + right[1:],
                "the usage hint twice": right + [tb.USAGE_HINT, tb.USAGE_HINT],
            }
            if "Button" in right:
                # The button's other name, the one it has once pressed.
                cases["the button's other name"] = [own.replace("Pause", "Play")] + right[1:]
                cases["no role"] = right[:-1]
            for other, label in labels.items():
                if label != own:
                    cases[f"the sibling label of {other}"] = [label] + right[1:]
                    cases[f"the sibling label of {other} before its own"] = [label] + right
                    cases[f"the sibling label of {other} after its own"] = right + [label]
            for what, fragments in cases.items():
                self.assertNotEqual(fragments, right, f"{ident}: {what} is a mutation")
                self.assertTrue(tb.problems(ident, fragments), f"{ident}: {what}: {fragments}")
                speech = {i: self.heard(i) for i in self.rows()}
                speech[ident] = fragments
                verdict, reasons = self.judge(speech)
                self.assertEqual(verdict, "wrong", f"{ident}: {what}")
                self.assertTrue(any(r.startswith(f"{ident}:") for r in reasons), reasons)

class C11WholeUtterances(unittest.TestCase):
    """C11's rows are whole-utterance forms ("== A / B" in said()), as
    C08's are: a word match let extra speech pass, and credited Close's
    speech, said after Difficulty, to Difficulty's row (Codex, review round
    1 of C11). The cases are speech merged from two rows, extra speech,
    speech in another order, and a contradictory state; each must fail.
    The committed transcript must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "C11", "talkback-android.md")
    HINT = "Double-tap to activate"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(c11-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_c11_is_strict(self):
        self.assertIn("C11", tb.STRICT)

    def test_every_row_is_a_whole_utterance_form(self):
        rows = [i for i in tb.EXPECT if i.startswith("c11-")]
        self.assertEqual(len(rows), 5 * 8)
        for ident in rows:
            must, _ = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c11-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)
        self.assertEqual(tb.judge_walk(rows, expected)[0], "right")

    def test_merged_speech_is_wrong(self):
        # Close's speech, from the refocus before Back, credited to the
        # `open` row: what the first round's walk logged.
        row = "c11-good-material-open"
        self.assertEqual(tb.problems(row, ["fully expanded.", "Difficulty", "Button", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["fully expanded.", "Difficulty", "Button", "Close", "Button", self.HINT]))
        # Difficulty's usage hint at the start of the next row.
        self.assertTrue(tb.problems("c11-good-material-opened", [self.HINT, "Close", "Button", self.HINT]))

    def test_extra_speech_is_wrong(self):
        self.assertTrue(tb.problems("c11-good-material-heading", ["Moderate", "Heading", "300 m of climbing."]))
        self.assertTrue(tb.problems("c11-good-material-text", ["300 m of climbing.", "Heading"]))
        self.assertTrue(tb.problems("c11-good-material-close", ["Close", "Button", self.HINT, self.HINT]))
        self.assertTrue(tb.problems("c11-good-material-back", ["collapsed", "collapsed.", "Difficulty", "Button", "Moderate"]))
        self.assertTrue(tb.problems("c11-good-material-opened", ["fully expanded", "Close", "Button", "Moderate", "Heading"]))
        self.assertTrue(tb.problems("c11-bad-tab-skips-opened", ["fully expanded", "Close", "Button"]))

    def test_reordered_speech_is_wrong(self):
        self.assertTrue(tb.problems("c11-good-material-closed", ["Difficulty", "collapsed.", "Button"]))
        self.assertTrue(tb.problems("c11-good-material-heading", ["Heading", "Moderate"]))
        self.assertTrue(tb.problems("c11-bad-back-leaves-back", ["Back", "Button", "Popover"]))
        self.assertTrue(tb.problems("c11-good-material-opened", ["Close", "Button", "fully expanded"]))
        self.assertTrue(tb.problems("c11-good-material-back", ["collapsed.", "Difficulty", "Button", "collapsed"]))

    def test_a_contradictory_state_is_wrong(self):
        self.assertTrue(tb.problems("c11-good-material-closed", ["fully expanded.", "Difficulty", "Button"]))
        self.assertTrue(tb.problems("c11-good-material-open", ["collapsed.", "Difficulty", "Button"]))
        self.assertTrue(tb.problems("c11-good-widgets-back", ["fully expanded", "fully expanded.", "Difficulty", "Button"]))
        self.assertTrue(tb.problems("c11-good-widgets-opened", ["collapsed", "Close", "Button"]))
        # The change of state announced, but the old state read on focus.
        self.assertTrue(tb.problems("c11-good-widgets-back", ["collapsed", "fully expanded.", "Difficulty", "Button"]))
        self.assertTrue(tb.problems("c11-bad-tab-skips-opened", ["collapsed"]))
        # A state where the button has none, and none where it has one.
        self.assertTrue(tb.problems("c11-bad-no-state-open", ["fully expanded.", "Difficulty", "Button"]))
        self.assertTrue(tb.problems("c11-good-material-open", ["Difficulty", "Button"]))
        # "expanded" inside "fully expanded" is no match for a word test here.
        self.assertTrue(tb.problems("c11-bad-tab-skips-opened", ["expanded"]))

    def test_a_wrong_row_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("c11-")]
        rows["c11-good-widgets-open"] = rows["c11-good-widgets-open"][:3] + ["Close", "Button"]
        verdict, reasons = tb.judge_walk(rows, expected)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("c11-good-widgets-open:") for r in reasons), reasons)

class RowAlternatives(unittest.TestCase):
    """The "== A / B || == C / D" form (said()): a row that is exactly any
    one of its alternatives is right; a cut-off row is wrong only when
    every alternative is shown wrong (whole_wrong); rows without "||" are
    judged as before."""
    ROW = "x-row"
    PHRASE = "== Name / collapsed / Title / Back / Button || == collapsed / Title / collapsed. Sort. Button"

    def setUp(self):
        patcher = mock.patch.dict(tb.EXPECT, {self.ROW: ([self.PHRASE], [])})
        patcher.start()
        self.addCleanup(patcher.stop)

    def test_either_alternative_is_right(self):
        self.assertEqual(tb.problems(self.ROW, ["Name", "collapsed", "Title", "Back", "Button"]), [])
        self.assertEqual(tb.problems(self.ROW, ["collapsed", "Title", "collapsed. Sort. Button"]), [])
        # The usage hint, once at the end, as for any "==" row.
        self.assertEqual(tb.problems(self.ROW, ["collapsed", "Title", "collapsed. Sort. Button", "Double-tap to activate"]), [])

    def test_anything_else_is_wrong(self):
        for row in (
            ["collapsed", "Title"],                                  # no destination
            ["collapsed", "Title", "Date", "Button"],                # an item of the menu
            ["collapsed", "Title", "Share", "Button"],               # an unrelated control
            ["Name", "collapsed", "Title", "collapsed. Sort. Button"],  # half of each
            ["collapsed", "Title", "collapsed. Sort. Button", "Back", "Button"],
            ["Name", "collapsed", "Title", "Back", "Button", "Double-tap to activate", "Double-tap to activate"],
            [],
        ):
            self.assertTrue(tb.problems(self.ROW, row), row)

    def test_a_cut_row_is_wrong_only_when_every_alternative_is(self):
        # Fits the second alternative so far: incomplete, not wrong.
        self.assertEqual(tb.whole_wrong(self.ROW, ["collapsed", tb.INCOMPLETE], ["Tit"]), [])
        # Fits the first so far.
        self.assertEqual(tb.whole_wrong(self.ROW, ["Name", tb.INCOMPLETE], ["coll"]), [])
        # Fits neither.
        found = tb.whole_wrong(self.ROW, ["Date", tb.INCOMPLETE], ["Bu"])
        self.assertEqual(len(found), 1)
        self.assertIn("alternative 1", found[0])
        self.assertIn("alternative 2", found[0])
        # Longer than either.
        self.assertTrue(tb.whole_wrong(self.ROW, ["Name", "collapsed", "Title", "Back", "Button", "x", tb.INCOMPLETE], ["y"]))

    def test_every_alternative_must_be_a_whole_row(self):
        with self.assertRaises(ValueError):
            tb.alternatives("== A / B || collapsed")
        self.assertFalse(tb.is_alternatives("== A / B"))
        self.assertFalse(tb.is_alternatives("A || B"))

    def test_a_row_without_alternatives_is_judged_as_before(self):
        with mock.patch.dict(tb.EXPECT, {self.ROW: (["== A / B"], [])}):
            self.assertEqual(tb.problems(self.ROW, ["A", "B"]), [])
            self.assertTrue(tb.problems(self.ROW, ["A"]))
            self.assertEqual(tb.whole_wrong(self.ROW, ["C", tb.INCOMPLETE], ["x"]),
                             ['x-row: expected "== A / B" in "c | x<cut off>": utterance 1, "c", captured whole, cannot be "a"'])


class C14BackRows(unittest.TestCase):
    """C14's two PopupMenuButton Back rows: the whole sequences measured,
    and nothing that merely holds "collapsed" and the title (Codex, review
    round 1 of C14)."""
    HINT = "Double-tap to activate"

    def test_the_measured_sequences_are_right(self):
        self.assertEqual(tb.problems("c14-good-popup-back", [
            "Name", "collapsed", "PopupMenuButton with an icon", "Back", "Button", self.HINT]), [])
        self.assertEqual(tb.problems("c14-good-popup-back", [
            "collapsed", "PopupMenuButton with an icon", "collapsed. Sort. Button", "collapsed. Sort. Button", self.HINT]), [])
        self.assertEqual(tb.problems("c14-bad-popup-child-back", [
            "collapsed", "PopupMenuButton with a child", "collapsed. ", "Sort", "Show menu",
            "collapsed. ", "Sort", "Show menu"]), [])

    def test_menu_speech_a_missing_destination_or_another_control_is_wrong(self):
        for row in (
            ["collapsed", "PopupMenuButton with an icon"],
            ["collapsed", "PopupMenuButton with an icon", "Date", "Share", "Button"],
            ["collapsed", "PopupMenuButton with an icon", "Size", self.HINT],
            ["collapsed", "PopupMenuButton with an icon", "Share", "Button"],
            ["Date", "collapsed", "PopupMenuButton with an icon", "Back", "Button"],
        ):
            self.assertTrue(tb.problems("c14-good-popup-back", row), row)
        for row in (
            ["collapsed", "PopupMenuButton with a child"],
            ["collapsed", "PopupMenuButton with a child", "Back", "Button"],
            ["collapsed", "PopupMenuButton with a child", "collapsed. ", "Sort", "Show menu", "Name"],
        ):
            self.assertTrue(tb.problems("c14-bad-popup-child-back", row), row)


class F04WholeUtterances(unittest.TestCase):
    """F04's rows are whole-utterance forms: a word match would let a field
    read with another field's name, a merged name and role, a password read
    without its flag, or a field followed by more speech pass. The cases are
    those, and the committed transcript, which must still be right."""
    TRANSCRIPT = os.path.join(tb.ROOT, "docs", "evidence", "F04", "talkback-android.md")
    HINT = "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"

    def transcript(self):
        """The decided walk of the committed transcript: element -> fragments."""
        rows = {}
        with open(self.TRANSCRIPT) as f:
            for line in f:
                m = re.match(r"^\| `(f04-[^`]+)` \| (.*) \|$", line.rstrip("\n"))
                if m and m.group(1) not in rows:
                    rows[m.group(1)] = [] if m.group(2) == "(nothing)" else m.group(2).split(" / ")
        return rows

    def test_f04_is_judged_whole(self):
        self.assertIn("F04", tb.STRICT)

    def test_the_committed_transcript_is_still_right(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("f04-")]
        self.assertEqual(sorted(rows), sorted(expected))
        for ident in expected:
            self.assertEqual(tb.problems(ident, rows[ident]), [], ident)

    def test_a_field_is_its_name_role_and_hint_alone(self):
        row = "f04-good-address-city"
        self.assertEqual(tb.problems(row, ["City", "Edit box", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["City Edit box", self.HINT]))
        self.assertTrue(tb.problems(row, ["Town", "Edit box", self.HINT]))
        self.assertTrue(tb.problems(row, ["City", "Edit box", self.HINT, "State or region"]))
        self.assertTrue(tb.problems(row, ["City", "Edit box"]))
        self.assertTrue(tb.problems(row, ["Edit box", self.HINT]))

    def test_a_password_says_its_flag(self):
        row = "f04-good-new-account-password"
        self.assertEqual(tb.problems(row, ["New password", "password. Edit box", self.HINT]), [])
        self.assertTrue(tb.problems(row, ["New password", "Edit box", self.HINT]))
        self.assertTrue(tb.problems(row, ["New password", "password", "Edit box", self.HINT]))
        # A field that is not a password must not say the flag.
        self.assertTrue(tb.problems("f04-good-new-account-email", ["Email", "password. Edit box", self.HINT]))

    def test_a_wrong_field_makes_the_walk_wrong(self):
        rows = self.transcript()
        expected = [i for i in tb.EXPECT if i.startswith("f04-")]
        self.assertEqual(tb.judge_walk(rows, expected)[0], "right")
        rows["f04-bad-wrong-hint-family"] = ["Full name", "Edit box", self.HINT]
        verdict, reasons = tb.judge_walk(rows, expected)
        self.assertEqual(verdict, "wrong")
        self.assertTrue(any(r.startswith("f04-bad-wrong-hint-family:") for r in reasons), reasons)


if __name__ == "__main__":
    unittest.main()


class F16WholeUtterances(unittest.TestCase):
    """F16's rows are whole-utterance rows ("== A / B"), from the first
    recording (docs/evidence/F16/talkback-android.md), and its walk is judged
    whole (F16 is in STRICT). A reading a word match would pass must be
    wrong: a row said twice, an added word, and another row's speech in its
    place."""

    def rows(self):
        return [i for i in tb.EXPECT if i.startswith("f16-")]

    def heard(self, ident):
        (phrase,), _ = tb.EXPECT[ident]
        self.assertTrue(phrase.startswith("== "), ident)
        return [p.strip() for p in phrase[3:].split(" / ")]

    def judge(self, speech):
        cut, closed = {}, set()
        spoken = tb.parse_speech(log_for(speech), cut, closed)
        return tb.judge_walk(spoken, self.rows(), cut, closed)

    def test_f16_is_strict_and_every_row_is_whole(self):
        self.assertIn("F16", tb.STRICT)
        rows = self.rows()
        self.assertEqual(len(rows), 18)
        for ident in rows:
            must, _ = tb.EXPECT[ident]
            self.assertEqual(len(must), 1, ident)
            self.assertTrue(must[0].startswith("== "), ident)

    def test_the_right_walk_is_right(self):
        self.assertEqual(self.judge({i: self.heard(i) for i in self.rows()}), ("right", []))

    def test_readings_a_word_match_would_pass_are_wrong(self):
        rows = self.rows()
        right = {i: self.heard(i) for i in rows}
        for ident in rows:
            for wrong in (right[ident] * 2,
                          right[ident][:-1] + [right[ident][-1] + " extra"]):
                speech = dict(right, **{ident: wrong})
                self.assertEqual(self.judge(speech)[0], "wrong", f"{ident}: {wrong}")
        # Another row's speech in its place: the hour's new value for the
        # month's, the date button for the time button.
        for ident, other in (("f16-bad-cupertino-wheel-month-changed", "f16-good-time-hour-changed"),
                             ("f16-good-time-open", "f16-good-date-open"),
                             ("f16-good-date-chosen", "f16-good-date-today")):
            speech = dict(right, **{ident: right[other]})
            self.assertEqual(self.judge(speech)[0], "wrong", ident)
