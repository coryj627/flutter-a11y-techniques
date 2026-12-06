"""Checks that every shard job of a CI matrix passed in a run attempt.

CI's `android` job runs this after the `android-shard` matrix, and its
`ios` job after the `ios-shard` matrix (--job ios-shard), with the jobs of
the run attempt from GitHub's API on standard input:

    gh api repos/OWNER/REPO/actions/runs/RUN/attempts/ATTEMPT/jobs --paginate \\
      | python3 tool/ci_android_gate.py SHARDS --attempt ATTEMPT [--job JOB]

JOB is the matrix job's name, android-shard by default. The `needs` result
of the matrix is checked too, in the workflow, but it is not trusted
alone: a leg cancelled before a runner took it has been reported to leave
that result a success. So each of the jobs "JOB (1)" to "JOB (SHARDS)"
must be in the list exactly once, completed, with the conclusion success,
and from this attempt. A job that is missing, not finished, cancelled,
skipped or failed, a name that is there twice, or a shard job outside 1 to
SHARDS fails the check. Jobs of other names are not looked at.

In an attempt that re-ran failed jobs only, the attempt's list still has
the jobs that passed before, each with this attempt's number and its
earlier conclusion (as run 47411711008's attempts 2 and 3 show), so they
count.

The input is the API's pages as `--paginate` prints them, one JSON object
after another, each with a "jobs" list; a list of jobs, or jobs one per
line, is taken too. Exit code 0 if every shard passed, 1 if not, 2 for
input or arguments it cannot use.
"""

import argparse
import json
import re
import sys

DEFAULT_JOB = "android-shard"
JOB_NAME = re.compile(r"[a-z][a-z0-9-]*")


def read_jobs(text):
    """Every job object in `text`, a run of JSON values."""
    decoder = json.JSONDecoder()
    jobs, at = [], 0
    while True:
        while at < len(text) and text[at].isspace():
            at += 1
        if at == len(text):
            return jobs
        value, at = decoder.raw_decode(text, at)
        if isinstance(value, dict) and "jobs" in value:
            value = value["jobs"]
        elif isinstance(value, dict):
            value = [value]
        if not isinstance(value, list) or not all(
                isinstance(job, dict) and "name" in job for job in value):
            raise ValueError(f"not a page of jobs, a job, or a list of jobs: {str(value)[:80]}")
        jobs.extend(value)


def check(jobs, shards, attempt=None, prefix=DEFAULT_JOB):
    """The problems with the shard jobs `prefix` in `jobs`, one line each,
    and a line for each shard that passed. No problem means every shard
    passed."""
    problems, passed = [], []
    by_name = {}
    shard_name = re.compile(rf"^{re.escape(prefix)}(?: \((.*)\))?$")
    for job in jobs:
        name = str(job.get("name", ""))
        if shard_name.match(name):
            by_name.setdefault(name, []).append(job)
    expected = [f"{prefix} ({shard})" for shard in range(1, shards + 1)]
    for name in sorted(set(by_name) - set(expected)):
        problems.append(f"{name}: not one of the {shards} expected shards")
    for name in expected:
        found = by_name.get(name, [])
        if not found:
            problems.append(f"{name}: missing from this attempt's jobs")
            continue
        if len(found) > 1:
            problems.append(f"{name}: listed {len(found)} times, ids "
                            + ", ".join(str(job.get("id")) for job in found))
            continue
        job = found[0]
        status, conclusion = job.get("status"), job.get("conclusion")
        if status != "completed":
            problems.append(f"{name}: not finished (status {status})")
        elif conclusion != "success":
            problems.append(f"{name}: {conclusion}")
        elif attempt is not None and job.get("run_attempt") != attempt:
            problems.append(f"{name}: from attempt {job.get('run_attempt')}, not {attempt}")
        else:
            passed.append(f"{name}: success")
    return problems, passed


def main(argv=None, stdin=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("shards", help="how many shards the matrix has")
    parser.add_argument("--attempt", type=int, help="the run attempt the jobs must be from")
    parser.add_argument("--job", default=DEFAULT_JOB,
                        help=f"the matrix job's name (default {DEFAULT_JOB})")
    args = parser.parse_args(argv)
    if not JOB_NAME.fullmatch(args.job):
        print(f"ci_android_gate: the job name must be lower-case letters, digits and "
              f"hyphens, not '{args.job}'", file=sys.stderr)
        return 2
    if not re.fullmatch(r"[1-9][0-9]{0,2}", args.shards):
        print(f"ci_android_gate: the number of shards must be a whole number from 1 to 999, "
              f"not '{args.shards}'", file=sys.stderr)
        return 2
    shards = int(args.shards)
    try:
        jobs = read_jobs((stdin or sys.stdin).read())
    except ValueError as error:
        print(f"ci_android_gate: cannot read the jobs: {error}", file=sys.stderr)
        return 2
    problems, passed = check(jobs, shards, args.attempt, args.job)
    for line in passed:
        print(line)
    for line in problems:
        print(f"::error::{line}")
    if problems:
        print(f"ci_android_gate: not every one of the {shards} {args.job} jobs passed")
        return 1
    print(f"ci_android_gate: all {shards} {args.job} jobs passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
