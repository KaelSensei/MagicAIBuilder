#!/usr/bin/env bash
# Prints every Lighthouse run's scores and Core Web Vitals as a Markdown table,
# one line per run, for the job's log and its summary page
# (.github/workflows/lighthouse.yml). `lhci assert` prints only what it
# rejects, so a passing run otherwise shows no number at all, and the first
# measure of a new page would be readable only in the downloaded reports.
#
# Usage: bash scripts/lighthouse-summary.sh   (from the repository root, after
# scripts/lighthouse-ci.sh). It prints a line instead of a table for a folder
# with no report, and always exits 0: the audit's own step decides the job.
# Tested by scripts/lighthouse-summary.test.ts.
set -uo pipefail

ROW='def score(name): (.categories[name].score // 0) * 100 | round;
  def value(name): .audits[name].numericValue // 0;
  "| \(.requestedUrl | sub("^https?://[^/]+"; "")) | \(score("performance")) | \(score("accessibility")) | \(score("best-practices")) | \(score("seo")) | \(value("largest-contentful-paint") | round) | \(value("cumulative-layout-shift") * 1000 | round / 1000) |"'

table() {
  local title="$1" folder="$2" reports
  reports=("$folder"/lhr-*.json)
  echo "### $title"
  echo
  if [[ ! -e "${reports[0]}" ]]; then
    echo "No report in $folder: the run stopped before it measured a page. See the audit step's log."
    echo
    return
  fi
  echo "| Page | Performance | Accessibility | Best practices | SEO | LCP (ms) | CLS |"
  echo "| --- | --- | --- | --- | --- | --- | --- |"
  jq -r "$ROW" "${reports[@]}" | sort
  echo
}

if [[ -d .lighthouseci-first-attempt ]]; then
  table "First attempt, which failed" .lighthouseci-first-attempt
fi
table "Lighthouse, every run" .lighthouseci
exit 0
