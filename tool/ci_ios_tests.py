"""Splits the iOS UI test classes into CI shards, and checks a shard's run.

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
checked nothing, though xcodebuild passes. A failed test counts as run;
whether the tests passed is xcodebuild's to say. Skips of some of a
class's tests are allowed: every class has at least one, its VoiceOver
test, which compiles to a skip before Xcode 27. No class skipped every
test on CI (run 47659190388, Xcode 26.6: at most 13 of V01's 22), so no
class is allowed to.

    xcrun simctl list devices available -j \
      | python3 tool/ci_ios_tests.py simulator SDK_VERSION
prints the id of the simulator every xcodebuild call of a shard uses: an
iPhone on the newest iOS that this Xcode's simulator SDK (SDK_VERSION, from
`xcrun --sdk iphonesimulator --show-sdk-version`) can run, the first by
name. An image can have simulators for several iOS versions, some newer
than its Xcode, and a name alone means "that name on the newest iOS",
which may not exist. Enumerating the tests needs a concrete simulator.

    ls -d /Applications/Xcode_*.app \
      | python3 tool/ci_ios_tests.py xcode MAJOR --want VERSION
prints the path of the newest released Xcode MAJOR on the image (no beta
or release candidate), and warns if it is older than VERSION, the Xcode
the hosted runner has. It fails if the image has no released Xcode MAJOR.

classes and check fail on an enumeration with errors (xcodebuild exits 0 when it could
not list the tests, for example on a destination that is not a concrete
device) or with anything but single tests of RunnerUITests in it, on a bad
shard, and on a shard with no class. Exit code 0 if all is well, 1 if not.
"""

import argparse
import json
import re
import sys

TARGET = "RunnerUITests"
TEST_ID = re.compile(rf"^{TARGET}/([A-Za-z_][A-Za-z0-9_]*)/([^/]+)$")
SHARD_NUMBER = re.compile(r"[1-9][0-9]{0,2}")


class Problem(Exception):
    """Something that fails the check, said in one line."""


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
    # A test that ran more than once (a retry) counts as executed if any of
    # its runs was.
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


XCODE_APP = re.compile(r"Xcode_(\d+)((?:\.\d+){0,2})\.app")


def version_of(text):
    """(major, minor, patch) of a version such as 26.6 or 26.1.1."""
    if not re.fullmatch(r"\d+(\.\d+){0,2}", text.strip()):
        raise Problem(f"'{text}' is not a version")
    parts = [int(p) for p in text.strip().split(".")]
    return tuple(parts + [0] * (3 - len(parts)))


def dotted(version):
    """26.6 for (26, 6, 0), 26.1.1 for (26, 1, 1)."""
    return ".".join(str(v) for v in (version[:2] if version[2] == 0 else version))


def pick_xcode(paths, major):
    """(path, version) of the newest released Xcode `major` among `paths`,
    the image's /Applications/Xcode_*.app. A beta or release candidate
    (Xcode_26.4-Beta.app, Xcode_26.1_beta.app) has more after its number,
    and is never picked."""
    best = None
    for path in (p.strip().rstrip("/") for p in paths):
        found = XCODE_APP.fullmatch(path.rsplit("/", 1)[-1])
        if not found or int(found.group(1)) != major:
            continue
        version = version_of(found.group(1) + found.group(2))
        if best is None or version > best[1]:
            best = (path, version)
    if best is None:
        raise Problem(f"no released Xcode {major} among: {', '.join(p.strip() for p in paths) or 'none'}")
    return best


def main(argv=None, stdin=None):
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    sub = parser.add_subparsers(dest="command", required=True)
    simulator = sub.add_parser("simulator")
    simulator.add_argument("sdk", help="the simulator SDK's version, such as 26.5")
    xcode = sub.add_parser("xcode")
    xcode.add_argument("major", type=int, help="the Xcode major version, such as 26")
    xcode.add_argument("--want", required=True,
                       help="the Xcode the hosted runner has, such as 26.6; an older pick is warned of")
    for name in ("classes", "check"):
        command = sub.add_parser(name)
        command.add_argument("tests", help="xcodebuild's test enumeration, as JSON")
        if name == "check":
            command.add_argument("results", help="xcresulttool's test results, as JSON")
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
            print(f"::error::ci_ios_tests: {error}", file=sys.stderr)
            return 1
        print(f"ci_ios_tests: using simulator {name}, iOS {version[0]}.{version[1]}, {udid}",
              file=sys.stderr)
        print(udid)
        return 0
    if args.command == "xcode":
        try:
            want = version_of(args.want)
            path, version = pick_xcode((stdin or sys.stdin).read().splitlines(), args.major)
        except Problem as error:
            print(f"::error::ci_ios_tests: {error}", file=sys.stderr)
            return 1
        print(f"ci_ios_tests: using Xcode {dotted(version)}, {path}", file=sys.stderr)
        if version < want:
            print(f"::warning::ci_ios_tests: this image's newest Xcode {args.major} is "
                  f"{dotted(version)}, older than the {dotted(want)} the hosted runner has",
                  file=sys.stderr)
        print(path)
        return 0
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
        with open(args.results, encoding="utf-8") as file:
            try:
                results = json.load(file)
            except ValueError as error:
                raise Problem(f"the test results are not JSON: {error}")
        said, problems = check_run(tests, results, picked)
    except (Problem, OSError) as error:
        print(f"::error::ci_ios_tests: {error}", file=sys.stderr)
        return 1
    for line in said:
        print(f"ci_ios_tests: {line}")
    for line in problems:
        print(f"::error::ci_ios_tests: {line}")
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
