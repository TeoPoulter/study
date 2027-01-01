#!/bin/sh
# Joins the pieces into worker.js. Run after changing any of them.
cd "$(dirname "$0")" && cat head.js ../hifz/core.js body.js > worker.js && node --check --input-type=module < worker.js
