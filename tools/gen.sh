#!/bin/bash
# gen.sh <workers> id...   jobs in art/jobs/<id>/prompt.txt (+ optional refs.txt listing ref image paths relative to art/)
cd "$(dirname "$0")/../art/jobs"
C="$LOCALAPPDATA/OpenAI/Codex/bin/9e1da79431da526b/codex.exe"
N=$1; shift
one() {
  j=$1
  [ -f "$j/out.png" ] && return
  mkdir "$j/.lock" 2>/dev/null || return
  ref=()
  if [ -f "$j/refs.txt" ]; then while read -r r; do [ -n "$r" ] && ref+=(-i "../../$r"); done < "$j/refs.txt"; fi
  for k in 1 2; do
    (cd "$j"; timeout 600 "$C" exec --skip-git-repo-check --ignore-user-config --disable hooks -s workspace-write -c 'notify=[]' "${ref[@]}" - < prompt.txt > out.log 2>&1)
    s=$(grep -oE 'session id: [0-9a-f-]+' "$j/out.log" | tail -1 | cut -c13-)
    f=$(ls -t ~/.codex/generated_images/$s/*.png 2>/dev/null | head -1)
    [ -n "$s" ] && [ -n "$f" ] && cp "$f" "$j/out.png" && break
  done
  rmdir "$j/.lock"
  echo "$(date +%T) $j $([ -f "$j/out.png" ] && echo ok || echo FAIL)" | tee -a ../run.log
}
work() { for j in "$@"; do one "$j"; done; }
for i in $(seq 1 $N); do work "$@" & done
wait; echo DONE
