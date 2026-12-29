"""Splits the iOS UI test classes into CI shards, and judges a shard's run.

tool/ci_ios_tests.sh runs a shard. What the run showed, whether a failed
test is run once more, and whether it then passed are decided here.

The class list is xcodebuild's own: the tests it would run for
-only-testing:RunnerUITests, from

    xcodebuild test-without-building ... -only-testing:RunnerUITests \\
      -enumerate-tests -test-enumeration-format json \\
      -test-enumeration-style flat -test-enumeration-output-path TESTS

So a class is listed if and only if the test runner has a test in it: a
helper or base class with no test is never listed, and a new test class
needs no entry anywhere. No source file is read.

    python3 tool/ci_ios_tests.py classes TESTS --shard N --shards M
prints the classes of shard N of M, one per line. The classes are dealt
out in turn in name order: class i (from 0) goes to shard i mod M + 1, as
tool/ci_android_tests.sh deals the Android classes. So every class is in
exactly one shard, the shards differ in size by at most one class, and a
new class moves only the classes after it.

    python3 tool/ci_ios_tests.py check TESTS RESULTS --shard N --shards M
checks the shard's run, where RESULTS is
`xcrun xcresulttool get test-results tests --path RUN.xcresult`: every
test of the shard's classes must be in it (passed, failed or skipped), and
no other test. Each of the shard's classes must also have at least one test
that executed (passed, failed or an expected failure), not one that was
skipped or has the result "unknown": XCTest can skip a test before its
body runs, in setUpWithError too, so a class whose every test skipped has
checked nothing, though xcodebuild passes. A failed test counts as run:
whether the tests passed is not this check's to say, but xcodebuild's and,
for a test that is run again, retried's (below). Skips of some of a
class's tests are allowed: every class has at least one, its VoiceOver
test, which compiles to a skip before Xcode 27. No class skipped every
test on CI (run 47659190388, Xcode 26.6: at most 13 of V01's 22), so no
class is allowed to.

    python3 tool/ci_ios_tests.py retry TESTS RESULTS --ended CODE \
      --shard N --shards M
prints the shard's one failed test as Class/test, the name -only-testing
takes, if it is to be run again. CODE is xcodebuild's exit code. A test is
run again only if xcodebuild ended with 65, its code for failed tests, the
check above finds no problem, that test's failure is the only one in the
results, every other test has a result, and the test's name is a plain
Class/test. Otherwise it prints no name, says why on stderr, and exits
with 1.

    python3 tool/ci_ios_tests.py retried RESULTS RETRY TEST --ended CODE
says whether TEST, run again on its own, passed: xcodebuild ended with 0,
and RETRY, the second run's results, holds that test and no other, once,
passed or failed as expected. xcodebuild also ends with 0 when no test has
the name it was given, and when the test was skipped, so its exit code
alone does not show it. If it passed, a warning on the run's page names the
test and gives its first failure from RESULTS, the first run's results. If
not, an error does; one for results that cannot be read names the test and
says that instead.

    xcrun simctl list devices available -j \
      | python3 tool/ci_ios_tests.py simulator SDK_VERSION
prints the id of the simulator every xcodebuild call of a shard uses: an
iPhone on the newest iOS that this Xcode's simulator SDK (SDK_VERSION, from
`xcrun --sdk iphonesimulator --show-sdk-version`) can run, the first by
name. An image can have simulators for several iOS versions, some newer
than its Xcode, and a name alone means "that name on the newest iOS",
which may not exist. Enumerating the tests needs a concrete simulator.

classes, check and retry fail on an enumeration with errors (xcodebuild
exits 0 when it could not list the tests, for example on a destination that
is not a concrete device) or with anything but single tests of
RunnerUITests in it, on a bad shard, and on a shard with no class. Exit code
0 if all is well, 1 if not.
"""

import argparse
import json
import re
import sys

TARGET = "RunnerUITests"
TEST_ID = re.compile(rf"^{TARGET}/([A-Za-z_][A-Za-z0-9_]*)/([^/]+)$")
SHARD_NUMBER = re.compile(r"[1-9][0-9]{0,2}")
# The names retry gives to -only-testing.
PLAIN_NAME = re.compile(r"[A-Za-z_][A-Za-z0-9_]*/[A-Za-z_][A-Za-z0-9_]*")
# xcodebuild's exit code when tests failed.
TESTS_FAILED = 65


class Problem(Exception):
    """Something that fails the check, said in one line."""


def annotation(kind, text, title=None):
    """The workflow command that shows `text` on the run's page on GitHub, a
    `kind` of "warning" or "error". It is always one line: a line break left
    in the text would start a line of the log, which GitHub would read as a
    command if it began with "::"."""
    def escaped(value):
        return value.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")

    properties = ""
    if title is not None:
        properties = " title=" + escaped(title).replace(":", "%3A").replace(",", "%2C")
    return f"::{kind}{properties}::{escaped(text)}"


def error_line(text):
    return annotation("error", f"ci_ios_tests: {text}")


def read_enumeration(text):
    """The tests in xcodebuild's enumeration, as (class, test) pairs, and
    the identifiers it lists as disabled."""
    try:
        data = json.loads(text)
    except ValueError as error:
        raise Problem(f"the test enumeration is not JSON: {error}")
    if not isinstance(data, dict) or not isinstance(data.get("values"), list):
        raise Problem("the test enumeration has no list of values")
    if data.get("errors"):
        raise Problem("xcodebuild could not list the tests: " + "; ".join(map(str, data["errors"])))
    tests, disabled = set(), []
    for value in data["values"]:
        for entry in value.get("enabledTests", []):
            identifier = str(entry.get("identifier", ""))
            match = TEST_ID.match(identifier)
            if not match:
                raise Problem(f"the test enumeration lists '{identifier}', not one test of {TARGET}")
            tests.add(match.groups())
        disabled += [str(entry.get("identifier", "")) for entry in value.get("disabledTests", [])]
    if not tests:
        raise Problem(f"the test enumeration lists no test of {TARGET}")
    return tests, disabled


def shard_of(classes, shard, shards):
    """The classes of shard `shard` of `shards`, from 1, in name order."""
    picked = sorted(classes)[shard - 1::shards]
    if not picked:
        raise Problem(f"shard {shard} of {shards} has no class: there are only "
                      f"{len(set(classes))} test classes")
    return picked


# The results xcresulttool gives a test whose body ran. The others are
# "Skipped" and "unknown".
EXECUTED = ("Passed", "Failed", "Expected Failure")
# The result of a test that passed, and those that do not fail a run.
PASSED = ("Passed", "Expected Failure")
HARMLESS = PASSED + ("Skipped",)


def ran_tests(results):
    """The tests in xcresulttool's test results, as a dict from (class,
    test) to the list of their results ("Passed", "Failed", "Skipped" ...),
    and those outside RunnerUITests, by name."""
    ran, elsewhere = {}, []

    def walk(node, bundle):
        kind = node.get("nodeType")
        if kind in ("UI test bundle", "Unit test bundle"):
            bundle = node.get("name")
        if kind == "Test Case":
            identifier = str(node.get("nodeIdentifier", ""))
            parts = identifier.split("/")
            if bundle == TARGET and len(parts) == 2:
                ran.setdefault(tuple(parts), []).append(str(node.get("result", "")))
            else:
                elsewhere.append(f"{bundle}/{identifier}")
        for child in node.get("children", []):
            walk(child, bundle)

    if not isinstance(results, dict) or not isinstance(results.get("testNodes"), list):
        raise Problem("the test results have no list of test nodes")
    for node in results["testNodes"]:
        walk(node, None)
    return ran, elsewhere


def listing(pairs, limit=20):
    names = sorted(f"{c}/{t}" for c, t in pairs)
    more = f" and {len(names) - limit} more" if len(names) > limit else ""
    return ", ".join(names[:limit]) + more


def check_run(tests, results, picked):
    """Lines saying how the run did, and the problems with it."""
    expected = {pair for pair in tests if pair[0] in picked}
    outcomes, elsewhere = ran_tests(results)
    ran = set(outcomes)
    # A test that is in the results more than once counts as executed if any
    # of its runs was. The second run of a failed test is not here: it has
    # results of its own (retry_problem).
    executed = {pair for pair, results in outcomes.items()
                if any(result in EXECUTED for result in results)}
    failed = {pair for pair, results in outcomes.items() if "Failed" in results}
    problems = []
    missing = expected - ran
    if missing:
        problems.append(f"{len(missing)} of the shard's {len(expected)} tests did not run: "
                        + listing(missing))
    outside = ran - expected
    if outside:
        problems.append(f"{len(outside)} tests outside the shard's classes ran: "
                        + listing(outside))
    if elsewhere:
        problems.append(f"tests outside {TARGET} ran: " + ", ".join(sorted(elsewhere)[:20]))
    no_test = sorted(c for c in picked if not any(pair[0] == c for pair in ran))
    if no_test:
        problems.append("no test ran in " + ", ".join(no_test))
    all_skipped = sorted(c for c in picked if c not in no_test
                         and not any(pair[0] == c for pair in executed))
    if all_skipped:
        problems.append("every test was skipped or has no result, so nothing was "
                        "checked, in "
                        + ", ".join(all_skipped))
    mine = ran & expected
    return [f"{len(mine)} of the shard's {len(expected)} tests ran, in {len(picked)} "
            f"classes: {len(mine & executed)} executed ({len(mine & failed)} of them "
            f"failed), {len(mine - executed)} skipped or with no result"], problems


def only_testing(pair):
    """A (class, test) pair as -only-testing names it: without the "()" the
    enumeration and the results give."""
    name, test = pair
    return f"{name}/{test[:-2] if test.endswith('()') else test}"


def failure_messages(results, pair):
    """The failure messages of one test, a (class, test) pair, in order."""
    messages = []

    def walk(node, mine):
        kind = node.get("nodeType")
        if kind == "Test Case":
            mine = node.get("nodeIdentifier") == "/".join(pair)
        if kind == "Failure Message" and mine:
            messages.append(str(node.get("name", "")))
        for child in node.get("children", []):
            walk(child, mine)

    for node in results["testNodes"]:
        walk(node, False)
    return messages


def failures_outside_tests(results):
    """What the results give as failed that is no test's failure: a failure
    message under a class or bundle, or one that failed with no failed test
    in it."""
    found = []

    def walk(node):
        """Whether the node is a failed test or holds one."""
        kind, name = node.get("nodeType"), str(node.get("name", ""))
        if kind == "Test Case":
            return node.get("result") == "Failed"
        if kind == "Failure Message":
            found.append(name)
            return False
        # A list, so that every child is looked at.
        holds = any([walk(child) for child in node.get("children", [])])
        if node.get("result") == "Failed" and not holds:
            found.append(f"{name} failed, with no failed test in it")
        return holds

    for node in results["testNodes"]:
        walk(node)
    return found


def test_to_run_again(tests, results, picked, ended):
    """The one failed test of a shard's run, as (class, test). A Problem says
    why no test is run again."""
    if ended != TESTS_FAILED:
        raise Problem(f"xcodebuild ended with {ended}, not with {TESTS_FAILED}, its code "
                      "for failed tests")
    problems = check_run(tests, results, picked)[1]
    if problems:
        raise Problem("the check of the run found a problem: " + "; ".join(problems))
    outcomes = ran_tests(results)[0]
    failed = [pair for pair, given in outcomes.items() if "Failed" in given]
    if not failed:
        raise Problem("no test failed in the results, though xcodebuild says so")
    if len(failed) > 1:
        raise Problem(f"{len(failed)} tests failed, and only a single one is run again: "
                      + listing(failed))
    # What the second run could not clear: it runs the failed test only.
    unknown = [pair for pair, given in outcomes.items()
               if pair != failed[0] and any(result not in HARMLESS for result in given)]
    if unknown:
        raise Problem("besides the failed test there are tests with no result: "
                      + listing(unknown))
    outside = failures_outside_tests(results)
    if outside:
        raise Problem("besides the failed test there is a failure that is no test's: "
                      + outside[0])
    if not PLAIN_NAME.fullmatch(only_testing(failed[0])):
        raise Problem(f"-only-testing cannot be given the name {only_testing(failed[0])}")
    return failed[0]


def retry_problem(retry, pair, ended):
    """Why the second run, of the test `pair` alone, does not show that it
    passed, or None if it does. `retry` is that run's results."""
    outcomes, elsewhere = ran_tests(retry)
    others = [f"{c}/{t}" for c, t in sorted(outcomes) if (c, t) != pair] + sorted(elsewhere)
    given = outcomes.get(pair, [])
    if others:
        return "other tests ran: " + ", ".join(others[:20])
    if not given:
        return "it did not run"
    if len(given) > 1:
        return f"it ran {len(given)} times, not once"
    if given[0] not in PASSED:
        return f"its result is '{given[0]}'"
    if ended != 0:
        return f"its result is '{given[0]}', but xcodebuild ended with {ended}"
    return None


def judge_retry(results, retry, test, ended):
    """Whether `test`, as -only-testing names it, passed when it was run
    again, and the annotation that says so."""
    failed = [pair for pair, given in ran_tests(results)[0].items()
              if "Failed" in given and only_testing(pair) == test]
    if len(failed) != 1:
        raise Problem(f"{test} is not a test that failed in the first run")
    pair = failed[0]
    first = (failure_messages(results, pair) or ["(the results give no message)"])[0]
    if "Failed" in ran_tests(retry)[0].get(pair, []):
        second = (failure_messages(retry, pair) or ["(the results give no message)"])[0]
        return False, annotation(
            "error", f"{test} failed twice: with the shard's other tests, and when it was run "
            f"once more on its own. The first time: {first}. The second time: {second}",
            title="An iOS test failed twice")
    problem = retry_problem(retry, pair, ended)
    if problem:
        return False, annotation(
            "error", f"{test} failed, and running it once more does not show that it passes: "
            f"{problem}. Its first failure: {first}", title="A failed iOS test did not pass")
    return True, annotation(
        "warning", f"{test} failed, and passed when it was run once more. The simulator may "
        "have lost a tap or a key, or the app may have a fault that is as rare. "
        f"Its first failure: {first}", title="A failed iOS test passed when run again")


def pick_simulator(devices, sdk):
    """(udid, name, version) of an iPhone on the newest iOS runtime not
    newer than `sdk`, from `simctl list devices available -j`."""
    match = re.fullmatch(r"(\d+)\.(\d+)(?:\.\d+)?", sdk.strip())
    if not match:
        raise Problem(f"'{sdk}' is not a simulator SDK version")
    limit = (int(match.group(1)), int(match.group(2)))
    if not isinstance(devices, dict) or not isinstance(devices.get("devices"), dict):
        raise Problem("simctl's list has no devices")
    best = None
    for runtime, listed in devices["devices"].items():
        found = re.search(r"SimRuntime\.iOS-(\d+)-(\d+)", runtime)
        if not found or not isinstance(listed, list):
            continue
        version = (int(found.group(1)), int(found.group(2)))
        phones = sorted((d.get("name", ""), d.get("udid", "")) for d in listed
                        if str(d.get("name", "")).startswith("iPhone")
                        and d.get("isAvailable", True) and d.get("udid"))
        if version <= limit and phones and (best is None or version > best[2]):
            best = (phones[0][1], phones[0][0], version)
    if best is None:
        raise Problem(f"no iPhone simulator for an iOS that SDK {sdk.strip()} can run")
    return best


def read_results(path):
    with open(path, encoding="utf-8") as file:
        try:
            return json.load(file)
        except ValueError as error:
            raise Problem(f"the test results are not JSON: {error}")


def main(argv=None, stdin=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    simulator = sub.add_parser("simulator")
    simulator.add_argument("sdk", help="the simulator SDK's version, such as 26.5")
    retried = sub.add_parser("retried")
    retried.add_argument("results", help="the first run's test results, as JSON")
    retried.add_argument("retry", help="the second run's test results, as JSON")
    retried.add_argument("test", help="the test that was run again, as retry printed it")
    retried.add_argument("--ended", type=int, required=True,
                         help="xcodebuild's exit code in the second run")
    for name in ("classes", "check", "retry"):
        command = sub.add_parser(name)
        command.add_argument("tests", help="xcodebuild's test enumeration, as JSON")
        if name != "classes":
            command.add_argument("results", help="xcresulttool's test results, as JSON")
        if name == "retry":
            command.add_argument("--ended", type=int, required=True,
                                 help="xcodebuild's exit code")
        command.add_argument("--shard", default="1")
        command.add_argument("--shards", default="1")
    args = parser.parse_args(argv)
    if args.command == "simulator":
        try:
            try:
                devices = json.loads((stdin or sys.stdin).read())
            except ValueError as error:
                raise Problem(f"simctl's list is not JSON: {error}")
            udid, name, version = pick_simulator(devices, args.sdk)
        except Problem as error:
            print(error_line(str(error)), file=sys.stderr)
            return 1
        print(f"ci_ios_tests: using simulator {name}, iOS {version[0]}.{version[1]}, {udid}",
              file=sys.stderr)
        print(udid)
        return 0
    if args.command == "retried":
        try:
            passed, said = judge_retry(read_results(args.results), read_results(args.retry),
                                       args.test, args.ended)
        except (Problem, OSError) as error:
            print(error_line(f"nothing shows that {args.test} passed when it was run again: "
                             f"{error}"), file=sys.stderr)
            return 1
        print(said)
        return 0 if passed else 1
    try:
        if not (SHARD_NUMBER.fullmatch(args.shard) and SHARD_NUMBER.fullmatch(args.shards)
                and int(args.shard) <= int(args.shards)):
            raise Problem("--shard and --shards must be whole numbers from 1 to 999, with "
                          f"--shard at most --shards (--shard '{args.shard}', "
                          f"--shards '{args.shards}')")
        shard, shards = int(args.shard), int(args.shards)
        with open(args.tests, encoding="utf-8") as file:
            tests, disabled = read_enumeration(file.read())
        classes = {c for c, _ in tests}
        picked = shard_of(classes, shard, shards)
        if args.command == "classes":
            print(f"ci_ios_tests: shard {shard} of {shards}: {len(picked)} of the "
                  f"{len(classes)} test classes, "
                  f"{sum(1 for c, _ in tests if c in picked)} of the {len(tests)} tests",
                  file=sys.stderr)
            if disabled:
                print(f"ci_ios_tests: disabled in the test plan, so not run: {', '.join(disabled)}",
                      file=sys.stderr)
            print("\n".join(picked))
            return 0
        results = read_results(args.results)
        if args.command == "retry":
            print(only_testing(test_to_run_again(tests, results, picked, args.ended)))
            return 0
        said, problems = check_run(tests, results, picked)
    except (Problem, OSError) as error:
        why = "no test is run again: " if args.command == "retry" else ""
        print(error_line(f"{why}{error}"), file=sys.stderr)
        return 1
    for line in said:
        print(f"ci_ios_tests: {line}")
    for line in problems:
        print(error_line(line))
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
