#!/bin/sh
# Typesets the sample PDFs with pdflatex and copies each to the places that show it.
set -e
cd "$(dirname "$0")"
root=../..
out=$(mktemp -d)
for name in slides paper; do
  pdflatex -interaction=nonstopmode -halt-on-error -output-directory "$out" "$name.tex" >/dev/null
  pdflatex -interaction=nonstopmode -halt-on-error -output-directory "$out" "$name.tex" >/dev/null
done
cp "$out/slides.pdf" "$root/docs/site/live/slides.pdf"
cp "$out/slides.pdf" "$root/examples/tour/assets/slides.pdf"
cp "$out/paper.pdf" "$root/docs/site/live/paper.pdf"
cp "$out/paper.pdf" "$root/examples/document/paper.pdf"
rm -r "$out"
echo "Typeset slides.pdf and paper.pdf, and copied them to docs/site/live, examples/tour/assets and examples/document."
