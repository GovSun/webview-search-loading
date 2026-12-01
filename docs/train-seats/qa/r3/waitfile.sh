until [ -s /Users/izabirov/Documents/MTravel/webview-search-loading/docs/train-seats/qa/r3/t20-360-chromium.txt ] && ! pgrep -f "t20.mjs 360" >/dev/null; do sleep 3; done; echo ready
