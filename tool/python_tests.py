#!/usr/bin/env python3
"""Runs every test of tool/test_*.py, several at once.

The same tests as `python3 -m unittest discover -s tool -p 'test_*.py'`,
which runs them one after another: that had come to more than 20 minutes on
GitHub. Most of the time goes to the tests that run a VoiceOver web walk on
stand-ins, each of which waits and reads for seconds.

Each class is a process of its own, and in the modules of the web walks each
test is. The modules that use the device lock, or signals, run one after
another in one process, as the lock is one for the machine.

Each process reports the names of the tests it started. It passes only if
every test that was found was started once, or was left out by a skip in its
class's or module's set-up: a process that ends early, or a module that cannot
be loaded, is a failure.

Use: python3 tool/python_tests.py [--jobs N]
"""
import argparse
import collections
import concurrent.futures
import json
import os
import subprocess
import sys
import tempfile
import time
import unittest

TOOL = os.path.dirname(os.path.abspath(__file__))
# One after another: they take the device lock or send signals.
ONE_LANE = ("test_device_lock", "test_evidence", "test_evidence_common", "test_talkback")
# One process for each test: these hold the slow ones.
EACH_TEST = "test_voiceover_web_"


class Loader(unittest.TestLoader):
    """Discovery hands every module and package it visits to loadTestsFromModule."""

    def loadTestsFromModule(self, module, *args, **kwargs):
        if hasattr(module, "load_tests"):
            # The tests it makes can differ from those of the same names, and
            # each process here makes its tests from their names.
            raise ValueError(f"{module.__name__} has load_tests, which python_tests.py cannot run")
        return super().loadTestsFromModule(module, *args, **kwargs)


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
    add(Loader().discover(folder, pattern="test_*.py", top_level_dir=folder))
    return classes


def parts(classes):
    """(the one lane, the rest): lists of (names for unittest, the tests in them)."""
    lane, rest = [], []
    for name, tests in classes.items():
        module = name.split(".")[0]
        ids = [f"{name}.{test}" for test in tests]
        if module in ONE_LANE:
            lane.append((name, ids))
        elif module.startswith(EACH_TEST):
            rest += [([test], [test]) for test in ids]
        else:
            rest.append(([name], ids))
    # The slow ones first, so that none is left to run alone at the end.
    rest.sort(key=lambda part: not part[0][0].startswith(EACH_TEST))
    one = [([name for name, _ in lane], [test for _, ids in lane for test in ids])] if lane else []
    return one, rest


class Recorder(unittest.TextTestResult):
    """Also notes the tests started, and the classes and modules whose set-up skipped them all."""

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.started, self.left_out = [], []

    def startTest(self, test):
        self.started.append(test.id())
        super().startTest(test)

    def addSkip(self, test, reason):
        # A skip in setUpClass or setUpModule comes with a stand-in for the
        # test, whose id is "setUpClass (module.Class)" or "setUpModule (module)".
        for set_up in ("setUpClass (", "setUpModule ("):
            if not isinstance(test, unittest.TestCase) and test.id().startswith(set_up):
                self.left_out.append(test.id()[len(set_up) : -1])
        super().addSkip(test, reason)


def run_here(report, names):
    """In a process of its own: runs `names`, and writes to `report` which tests were started."""
    sys.path.insert(0, os.getcwd())
    tests = unittest.defaultTestLoader.loadTestsFromNames(names)
    result = unittest.TextTestRunner(resultclass=Recorder, warnings="default").run(tests)
    with open(report, "w") as file:
        json.dump({"started": result.started, "left_out": result.left_out, "skipped": len(result.skipped)}, file)
    return 0 if result.wasSuccessful() else 1


Result = collections.namedtuple("Result", "names passed ran skipped missing seconds output")


def run(folder, names, tests):
    """Runs `names`, which hold `tests`, in a process of its own."""
    began = time.monotonic()
    with tempfile.TemporaryDirectory() as scratch:
        report = os.path.join(scratch, "report.json")
        done = subprocess.run(
            [sys.executable, os.path.abspath(__file__), "--report", report, *names],
            cwd=folder,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            universal_newlines=True,
        )
        said = {"started": [], "left_out": [], "skipped": 0}
        if os.path.exists(report):
            with open(report) as file:
                said = json.load(file)
    # "module.Class.test" is left out by a skip of "module.Class" or "module".
    left_out = [test for test in tests if any(test.startswith(f"{name}.") for name in said["left_out"])]
    missing = sorted(set(tests) - set(said["started"]) - set(left_out))
    once = len(said["started"]) == len(set(said["started"])) and set(said["started"]) <= set(tests)
    return Result(
        names,
        done.returncode == 0 and not missing and once,
        len(said["started"]),
        said["skipped"] - len(said["left_out"]) + len(left_out),
        missing,
        time.monotonic() - began,
        done.stdout,
    )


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
            [pool.submit(run, folder, names, tests) for names, tests in one + rest]
        ):
            result = future.result()
            results.append(result)
            if not result.passed:
                print(f"FAILED: {' '.join(result.names)}\n{result.output}", flush=True)
                if result.missing:
                    print("Not run: " + ", ".join(result.missing), flush=True)
    failed = [result for result in results if not result.passed]
    slowest = sorted(results, key=lambda result: -result.seconds)[:3]
    print("Slowest: " + ", ".join(f"{result.names[0]} {result.seconds:.0f} s" for result in slowest))
    print(
        f"Started {sum(result.ran for result in results)} of {total} tests in "
        f"{time.monotonic() - began:.0f} s, {jobs} processes at once; "
        f"{sum(result.skipped for result in results)} skipped."
    )
    for result in failed:
        print("FAILED: " + " ".join(result.names))
    return 1 if failed else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("--jobs", type=int, help="how many processes at once (default: one for each processor)")
    parser.add_argument("--report", help=argparse.SUPPRESS)
    parser.add_argument("names", nargs="*", help=argparse.SUPPRESS)
    options = parser.parse_args()
    if options.report:
        sys.exit(run_here(options.report, options.names))
    if options.names:
        parser.error("it runs every test; for some of them use python3 -m unittest")
    sys.exit(main(jobs=options.jobs))
