#!/usr/bin/env bash
# Takes the studio shots and joins them: scripts/shoot.sh out.png [views...]
cd "$(dirname "$0")/.."
out=$1; shift
views=("$@"); [ ${#views[@]} = 0 ] && views=(front threequarter side back closeup profile chest core decrypting denied)
node scripts/robot-shots.mjs "${views[@]}"
python scripts/sheet.py "screenshots/$out" 0.4 5 $(printf "screenshots/robot/%s.png " "${views[@]}") 
