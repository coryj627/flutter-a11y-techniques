"""Tests for tool/ci_android_gate.py."""

import io
import json
import subprocess
import sys
import unittest
from contextlib import redirect_stderr, redirect_stdout
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import ci_android_gate  # noqa: E402

SCRIPT = Path(__file__).resolve().parent / "ci_android_gate.py"


def job(name, conclusion="success", status="completed", attempt=1, job_id=None):
    return {"id": job_id or sum(map(ord, name)), "name": name, "status": status,
            "conclusion": conclusion, "run_attempt": attempt}


def shard(number, **kwargs):
    return job(f"android-shard ({number})", **kwargs)


def page(*jobs):
    """One page of the API's answer."""
    return {"total_count": len(jobs), "jobs": list(jobs)}


def others(attempt=1):
    """The run's other jobs, one of them the gate itself, still running."""
    return [job("analyze-test", attempt=attempt), job("web", attempt=attempt),
            job("ios", attempt=attempt),
            job("android", conclusion=None, status="in_progress", attempt=attempt)]


class GateTest(unittest.TestCase):
    def gate(self, text, *args):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err):
            code = ci_android_gate.main(list(args), stdin=io.StringIO(text))
        return code, out.getvalue(), err.getvalue()

    def jobs(self, *jobs, shards="3", attempt=None):
        text = json.dumps(page(*others(), *jobs))
        args = [shards] + (["--attempt", str(attempt)] if attempt is not None else [])
        return self.gate(text, *args)

    def assert_fails(self, result, *messages):
        code, out, err = result
        self.assertEqual(code, 1, out + err)
        self.assertIn("not every one of the 3 android-shard jobs passed", out)
        for message in messages:
            self.assertIn(f"::error::{message}", out)

    def test_passes_when_every_shard_passed(self):
        code, out, err = self.jobs(shard(1), shard(2), shard(3))
        self.assertEqual(code, 0, out + err)
        self.assertIn("all 3 android-shard jobs passed", out)
        self.assertNotIn("::error::", out)

    def test_fails_when_a_shard_is_missing(self):
        self.assert_fails(self.jobs(shard(1), shard(3)),
                          "android-shard (2): missing from this attempt's jobs")

    def test_fails_when_a_shard_was_cancelled(self):
        self.assert_fails(self.jobs(shard(1), shard(2, conclusion="cancelled"), shard(3)),
                          "android-shard (2): cancelled")

    def test_fails_when_a_shard_was_skipped(self):
        self.assert_fails(self.jobs(shard(1), shard(2), shard(3, conclusion="skipped")),
                          "android-shard (3): skipped")

    def test_fails_when_a_shard_failed(self):
        self.assert_fails(self.jobs(shard(1, conclusion="failure"), shard(2), shard(3)),
                          "android-shard (1): failure")

    def test_fails_when_a_shard_is_still_running(self):
        for status in ("in_progress", "queued", "waiting", "pending"):
            with self.subTest(status=status):
                self.assert_fails(
                    self.jobs(shard(1), shard(2, conclusion=None, status=status), shard(3)),
                    f"android-shard (2): not finished (status {status})")

    def test_fails_when_a_shard_is_listed_twice(self):
        self.assert_fails(
            self.jobs(shard(1), shard(2, job_id=21), shard(2, job_id=22), shard(3)),
            "android-shard (2): listed 2 times, ids 21, 22")

    def test_fails_on_a_shard_job_outside_the_expected_ones(self):
        for extra in (shard(4), shard(0), job("android-shard"), job("android-shard (1, x)")):
            with self.subTest(extra=extra["name"]):
                self.assert_fails(self.jobs(shard(1), shard(2), shard(3), extra),
                                  f"{extra['name']}: not one of the 3 expected shards")

    def test_fails_when_the_number_of_shards_does_not_match(self):
        code, out, err = self.jobs(shard(1), shard(2), shard(3), shards="2")
        self.assertEqual(code, 1)
        self.assertIn("::error::android-shard (3): not one of the 2 expected shards", out)
        code, out, err = self.jobs(shard(1), shard(2), shard(3), shards="4")
        self.assertEqual(code, 1)
        self.assertIn("::error::android-shard (4): missing from this attempt's jobs", out)

    def test_refuses_a_number_of_shards_it_cannot_use(self):
        for shards in ("", "0", "x", "-1", "1.5", "03", "1000"):
            with self.subTest(shards=shards):
                code, out, err = self.jobs(shard(1), shard(2), shard(3), shards=shards)
                self.assertEqual(code, 2)
                self.assertIn(f"not '{shards}'", err)

    def test_counts_shards_that_passed_in_an_earlier_attempt_as_this_attempts(self):
        # A re-run of failed jobs lists the jobs that passed before with the
        # new attempt's number, as run 47411711008's attempt 3 did.
        code, out, err = self.jobs(shard(1, attempt=3), shard(2, attempt=3),
                                   shard(3, attempt=3), attempt=3)
        self.assertEqual(code, 0, out + err)

    def test_fails_on_a_shard_job_from_another_attempt(self):
        self.assert_fails(
            self.jobs(shard(1, attempt=2), shard(2, attempt=2), shard(3, attempt=1), attempt=2),
            "android-shard (3): from attempt 1, not 2")

    def test_reads_several_pages_as_gh_api_paginate_prints_them(self):
        text = (json.dumps(page(*others(), shard(1))) + "\n"
                + json.dumps(page(shard(2))) + json.dumps(page(shard(3))))
        self.assertEqual(self.gate(text, "3")[0], 0)
        self.assertEqual(self.gate(json.dumps(page(*others(), shard(1))) + "\n"
                                   + json.dumps(page(shard(3))), "3")[0], 1)

    def test_reads_a_list_of_jobs_or_one_job_a_line(self):
        jobs = [shard(1), shard(2), shard(3)]
        self.assertEqual(self.gate(json.dumps(jobs), "3")[0], 0)
        self.assertEqual(self.gate("\n".join(json.dumps(j) for j in jobs), "3")[0], 0)

    def test_fails_when_there_are_no_jobs(self):
        for text in ("", json.dumps(page())):
            with self.subTest(text=text):
                code, out, err = self.gate(text, "3")
                self.assertEqual(code, 1)
                self.assertIn("::error::android-shard (1): missing", out)

    def test_refuses_input_that_is_not_jobs(self):
        for text in ("{not json", '"text"', "[1, 2]", '{"message": "Not Found"} 5'):
            with self.subTest(text=text):
                code, out, err = self.gate(text, "3")
                self.assertEqual(code, 2)
                self.assertIn("cannot read the jobs", err)

    # The iOS shards: the same check for another matrix job's name.

    def test_checks_the_shards_of_the_job_it_is_given(self):
        ios = [job(f"ios-shard ({n})") for n in (1, 2, 3, 4)]
        text = json.dumps(page(*others(), shard(1, conclusion="failure"), *ios))
        code, out, err = self.gate(text, "4", "--job", "ios-shard")
        self.assertEqual(code, 0, out + err)
        self.assertIn("all 4 ios-shard jobs passed", out)
        self.assertNotIn("android-shard", out)

    def test_fails_for_a_cancelled_or_missing_shard_of_the_job_it_is_given(self):
        ios = [job("ios-shard (1)"), job("ios-shard (2)", conclusion="cancelled"),
               job("ios-shard (4)")]
        text = json.dumps(page(*others(), shard(1), shard(2), shard(3), *ios))
        code, out, err = self.gate(text, "4", "--job", "ios-shard")
        self.assertEqual(code, 1)
        self.assertIn("::error::ios-shard (2): cancelled", out)
        self.assertIn("::error::ios-shard (3): missing from this attempt's jobs", out)
        self.assertIn("not every one of the 4 ios-shard jobs passed", out)

    def test_a_job_name_that_starts_like_another_is_not_its_shard(self):
        text = json.dumps(page(job("ios-shard (1)"), job("ios-shard-extra (2)"),
                               job("ios-shards (1)")))
        code, out, err = self.gate(text, "1", "--job", "ios-shard")
        self.assertEqual(code, 0, out + err)

    def test_refuses_a_job_name_it_cannot_use(self):
        for name in ("", "iOS shard", "ios-shard (1)", "a.*"):
            with self.subTest(name=name):
                code, out, err = self.gate(json.dumps(page(shard(1))), "1", "--job", name)
                self.assertEqual(code, 2)
                self.assertIn(f"not '{name}'", err)

    def test_runs_from_the_command_line(self):
        text = json.dumps(page(*others(), shard(1), shard(2, conclusion="cancelled"), shard(3)))
        result = subprocess.run([sys.executable, str(SCRIPT), "3", "--attempt", "1"],
                                input=text, capture_output=True, text=True, timeout=30)
        self.assertEqual(result.returncode, 1)
        self.assertIn("android-shard (1): success", result.stdout)
        self.assertIn("::error::android-shard (2): cancelled", result.stdout)


if __name__ == "__main__":
    unittest.main()
