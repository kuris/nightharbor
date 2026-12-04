#!/bin/zsh
set -e

capture_file=${1:-/private/tmp/night_harbor_capture.mov}
capture_seconds=${2:-180}
screencapture -v -A -V "$capture_seconds" -m "$capture_file" &
capture_pid=$!
sleep 2
osascript -e 'tell application "System Events" to set frontmost of process "BrowserOS neo" to true'
wait "$capture_pid"
