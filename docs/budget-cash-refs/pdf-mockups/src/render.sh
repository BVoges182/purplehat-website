#!/bin/bash
# usage: render.sh Name   (reads src/Name.html -> Name.pdf + png/Name-N.png)
set -e
cd /workspace/pdf-mockups
google-chrome --headless=new --no-sandbox --disable-gpu --no-pdf-header-footer --print-to-pdf="$1.pdf" "file:///workspace/pdf-mockups/src/$1.html" 2>/dev/null
rm -f png/$1-*.png
pdftoppm -png -r 80 "$1.pdf" "png/$1"
pdfinfo "$1.pdf" | grep -E "Pages|Page size"
ls png | grep "$1"
