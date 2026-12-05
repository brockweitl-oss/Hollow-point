#!/bin/bash
# renders the character portraits and converts them: game/assets/img/port_<id>.webp (384) + port_<id>_w.jpg (1280x853, for story panels)
# usage: bash tools/b3d/portraits.sh [id ...]      ids: hero boss surgeon vane guard officer
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"; cd "$(dirname "$0")/../.."; mkdir -p art/port
RES=${RES:-768}
for id in ${@:-hero boss surgeon vane guard officer}; do c=$id; [ $id = boss ] && c=heavy
  "$B" -b --factory-startup -P tools/b3d/portrait.py -- --char $c --id $id --res $RES > art/port/$id.log 2>&1
  if [ -z "$NOWIDE" ] && { [ $id = hero ] || [ $id = vane ]; }; then "$B" -b --factory-startup -P tools/b3d/portrait.py -- --char $c --id $id --res 853 --wide 1 > art/port/${id}_w.log 2>&1; fi
  echo "$id $(grep -E 'RENDERED|Error' art/port/$id.log | tail -1 | cut -c1-40)"
done
[ -n "$NOCONV" ] || python tools/b3d/portrait_conv.py
