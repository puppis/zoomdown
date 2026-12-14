#!/bin/sh
# The zoomdown command of the ZoomDown app (macOS, Linux): the app's own program runs ZoomDown's
# command-line tool, as Node.js would, so that no Node.js is needed. The app's setup (ZoomDown ▸
# Set Up the Command, Editors and AI Assistants…) links this file into a folder on the PATH:
# /usr/local/bin on macOS, ~/.local/bin on Linux. Through the link it finds the app it belongs to.
self=$0
while [ -h "$self" ]; do
  link=$(readlink "$self")
  case $link in
    /*) self=$link ;;
    *) self=$(dirname "$self")/$link ;;
  esac
done
bin=$(cd "$(dirname "$self")" && pwd -P)
app=$(dirname "$(dirname "$bin")")
resources=$(dirname "$app")
if [ -x "$resources/../MacOS/ZoomDown" ]; then
  program="$resources/../MacOS/ZoomDown"
else
  program="$(dirname "$resources")/zoomdown"
fi
ELECTRON_RUN_AS_NODE=1 exec "$program" "$app/bin/zoomdown.mjs" "$@"
