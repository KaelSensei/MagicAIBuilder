#!/usr/bin/env bash
# Runs Lighthouse CI for the "Performance, a11y and SEO audit" job
# (.github/workflows/lighthouse.yml), with one re-run of a failed run.
#
# I-71 slice 6 (docs/product/specs/i71-speed-uptime-and-recovery.md, 2.5):
# timing checks move with the shared runner's load, so a failure is re-run
# once inside the job and only a second failure fails it. Every attempt's
# numbers are kept: the second run's collect step deletes the `lhr-*` reports
# in `.lighthouseci/` (@lhci/cli 0.16.1, src/collect/collect.js, unless
# `--additive`), so the first attempt's folder is moved to
# `.lighthouseci-first-attempt/` before it, and the workflow uploads both.
# A first failure also prints a GitHub warning, so a drift shows on the run's
# summary before it fails the job.
#
# Usage: bash scripts/lighthouse-ci.sh   (from the repository root, after
# `pnpm build`). Exit status: the last Lighthouse run's.
# Tested by scripts/lighthouse-ci.test.ts.
set -uo pipefail

pnpm lighthouse && exit 0

echo "::warning title=Lighthouse::The first Lighthouse run failed; running it once more. Only a second failure fails this job. Its reports are in .lighthouseci-first-attempt/ in the lighthouse-reports artifact."
rm -rf .lighthouseci-first-attempt
mv .lighthouseci .lighthouseci-first-attempt
pnpm lighthouse
