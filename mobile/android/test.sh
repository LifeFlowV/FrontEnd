#!/usr/bin/env bash
# Testes do código Android que não depende de um aparelho (só precisa do JDK).
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
out="$(mktemp -d)"
trap 'rm -rf "$out"' EXIT
javac -encoding utf-8 -d "$out" "$here/java/app/lifeflow/mobile/Schedule.java" "$here/test/ScheduleTest.java"
java -cp "$out" app.lifeflow.mobile.ScheduleTest
