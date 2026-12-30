#!/bin/bash
# One case of the trial: by-hand, recovers, fails or stalls.
set -u
case=$1; work=$RUNNER_TEMP/probe; mkdir -p "$work"
image='system-images;android-35;google_apis;x86_64'
real=$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager
printf '#!/bin/bash\nexec "%s" --no_https --proxy=http --proxy_host=127.0.0.1 --proxy_port=8099 "$@"\n' "$real" > "$work/sdkmanager"
chmod +x "$work/sdkmanager"
case $case in
  by-hand)  echo '["short", "pass"]' ;;
  recovers) echo '["short", "garbled", "pass"]' ;;
  fails)    echo '["garbled", "short", "garbled"]' ;;
  stalls)   echo '["stall", "pass"]' ;;
esac > "$work/plan.json"
python3 probe/proxy.py "$work" & proxy=$!
sleep 1
left() {
  echo "-- $1"
  "$real" --list_installed 2>/dev/null | grep -E 'emulator|system-images' || echo "neither is installed"
  find "$ANDROID_HOME" -maxdepth 1 -name '.*' -not -name '.' | sort
  find "$ANDROID_HOME/.temp" "$ANDROID_HOME/.downloadIntermediates" "$ANDROID_HOME/system-images" -maxdepth 6 2>/dev/null -printf '%s %P\n' | head -20
}
echo "sdkmanager $("$real" --version 2>/dev/null)"
left "before"
if [ "$case" = by-hand ]; then
  for n in 1 2; do
    start=$SECONDS
    yes 2>/dev/null | "$work/sdkmanager" --install "$image" --channel=0 > /dev/null
    echo "call $n ended with ${PIPESTATUS[1]} after $((SECONDS - start)) s"
    left "after call $n"
  done
else
  [ "$case" = stalls ] && export TRY_SECONDS=60
  start=$SECONDS
  SDKMANAGER=$work/sdkmanager bash tool/ci_android_sdk.sh emulator "$image"
  echo "the script ended with $? after $((SECONDS - start)) s"
  left "after the script"
  echo "== the action's own calls" >> "$work/requests.txt"
  if [ "$case" != fails ]; then
    for p in emulator "$image"; do
      sh -c "\"$work/sdkmanager\" --install '$p' --channel=0 > /dev/null"; echo "$p: ended with $?"
    done
  fi
fi
echo "== requests"; grep -vE 'addon|extras|xml.*304' "$work/requests.txt" | cut -c1-230
kill $proxy
exit 0
