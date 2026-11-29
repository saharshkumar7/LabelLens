#!/usr/bin/env sh
# LabelLens local launcher (macOS / Linux). Usage: sh start.sh
cd "$(dirname "$0")" || exit 1
PORT=8080
URL="http://localhost:$PORT"
echo ""
echo "  LabelLens is starting at $URL"
echo "  Press Ctrl+C to stop."
echo ""
open_url() { (command -v xdg-open >/dev/null && xdg-open "$URL") || (command -v open >/dev/null && open "$URL") || true; }
if command -v python3 >/dev/null 2>&1; then
  (sleep 1; open_url) & python3 -m http.server "$PORT"
elif command -v python >/dev/null 2>&1; then
  (sleep 1; open_url) & python -m http.server "$PORT"
elif command -v npx >/dev/null 2>&1; then
  (sleep 2; open_url) & npx --yes http-server -p "$PORT" -c-1
else
  echo "  Python or Node.js not found. Open index.html directly, or install Python 3."
fi
