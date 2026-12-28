#!/usr/bin/env python3
"""Runs every test of tool/test_*.py, several at once.

The same tests as `python3 -m unittest discover -s tool -p 'test_*.py'`,
which runs them one after another: that had come to more than 20 minutes on
GitHub. Most of the time goes to the tests that run a VoiceOver web walk on
stand-ins, each of which waits and reads for seconds.

Each class is a process of its own, and in the modules of the web walks each
test is. The modules that use the device lock, or signals, run one after
another in one process, as the lock is one for the machine.

It passes only if every test that was found has run: a process that ends
early, or a module that cannot be loaded, is a failure.

Use: python3 tool/python_tests.py [--jobs N]
"""
import argparse
import concurrent.futures
import os
import re
import subprocess
import sys
import time
import unittest

TOOL = os.path.dirname(os.path.abspath(__file__))
# One after another: they take the device lock or send signals.
ONE_LANE = ("test_device_lock", "test_evidence", "test_evidence_common", "test_talkback")
# One process for each test: these hold the slow ones.
EACH_TEST = "test_voiceover_web_"


def found(folder):
    """The tests in `folder`, as {"module.Class": [test names]}."""
    classes = {}

    def add(suite):
        for item in suite:
            if isinstance(item, unittest.TestSuite):
                add(item)
                continue
            kind = type(item)
            if kind.__module__ == "unittest.loader":  # a module that did not load
                raise ImportError(str(getattr(item, "_exception", item)))
            classes.setdefault(f"{kind.__module__}.{kind.__qualname__}", []).append(item._testMethodName)

    if folder not in sys.path:
        sys.path.insert(0, folder)
    add(unittest.TestLoader().discover(folder, pattern="test_*.py", top_level_dir=folder))
    return classes


def parts(classes):
    """(the one lane, the rest): lists of (names for unittest, number of tests)."""
    lane, rest = [], []
    for name, tests in classes.items():
        module = name.split(".")[0]
        if module in ONE_LANE:
            lane.append((name, len(tests)))
        elif module.startswith(EACH_TEST):
            rest += [([f"{name}.{test}"], 1) for test in tests]
        else:
            rest.append(([name], len(tests)))
    # The slow ones first, so that none is left to run alone at the end.
    rest.sort(key=lambda part: not part[0][0].startswith(EACH_TEST))
    one = [([name for name, _ in lane], sum(count for _, count in lane))] if lane else []
    return one, rest


def run(folder, names, count):
    """Runs `names` in a process; (names, passed, tests run, skipped, seconds, output)."""
    began = time.monotonic()
    done = subprocess.run(
        [sys.executable, "-m", "unittest", *names],
        cwd=folder,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        universal_newlines=True,
    )
    ran = re.findall(r"^Ran (\d+) tests? in ", done.stdout, re.M)
    skipped = re.findall(r"^(?:OK|FAILED) \(.*?skipped=(\d+)", done.stdout, re.M)
    ran = int(ran[-1]) if ran else 0
    passed = done.returncode == 0 and ran == count
    return names, passed, ran, int(skipped[-1]) if skipped else 0, time.monotonic() - began, done.stdout


def main(folder=TOOL, jobs=None):
    began = time.monotonic()
    classes = found(folder)
    total = sum(len(tests) for tests in classes.values())
    if not total:
        print("No tests were found.")
        return 1
    one, rest = parts(classes)
    jobs = jobs or os.cpu_count() or 1
    results = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=jobs) as pool:
        for future in concurrent.futures.as_completed(
            [pool.submit(run, folder, names, count) for names, count in one + rest]
        ):
            result = future.result()
            results.append(result)
            if not result[1]:
                print(f"FAILED: {' '.join(result[0])}\n{result[5]}", flush=True)
    failed = [result for result in results if not result[1]]
    ran = sum(result[2] for result in results)
    print("Slowest: " + ", ".join(f"{r[0][0]} {r[4]:.0f} s" for r in sorted(results, key=lambda r: -r[4])[:3]))
    print(
        f"Ran {ran} of {total} tests in {time.monotonic() - began:.0f} s, {jobs} at once; "
        f"{sum(result[3] for result in results)} skipped."
    )
    for result in failed:
        print("FAILED: " + " ".join(result[0]))
    if ran != total:
        print("Not every test ran.")
    return 1 if failed or ran != total else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--jobs", type=int, help="how many processes at once (default: one for each processor)")
    sys.exit(main(jobs=parser.parse_args().jobs))
