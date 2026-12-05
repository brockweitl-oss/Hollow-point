#!/bin/bash
# renders every character (resumable: existing frames are skipped)
B="/c/Program Files/Blender Foundation/Blender 5.2/blender.exe"; cd "$(dirname "$0")/../.."
for c in ${@:-hero guard rifle heavy shield vip dog}; do "$B" -b --factory-startup -P tools/b3d/char.py -- --char $c > art/b3d/$c.log 2>&1 & done; wait
for c in ${@:-hero guard rifle heavy shield vip dog}; do echo "$c $(grep -E 'RENDERED|Error' art/b3d/$c.log | tail -1)"; done
