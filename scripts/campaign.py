#!/usr/bin/env python3
"""campaign.py SERVER ASSETS: every step of `campaign.blood` is at an order that the files have, and the chapters follow from the steps themselves."""
import json, re, subprocess, sys

server, assets = sys.argv[1:]
for game, copies in ((1, ['lba1-gog-dosbox']), (2, ['lba2-gog-dosbox', 'lba2-gog-classic'])):
    for copy in copies:
        said = subprocess.run([sys.executable, 'scripts/try_mcp.py', server, f'{assets}/{copy}', 'campaign', json.dumps({'game': game})], capture_output=True, text=True, check=True).stdout
        steps, chapter = [], None
        for line in said.splitlines():
            if m := re.match(r'Chapter (\d+):$', line): chapter = int(m[1])
            if m := re.match(r'  \d+\. .* \[scene (\d+).*, byte \d+: (LM_[^\]]*)\]$', line): steps.append((chapter, int(m[1]), m[2]))
        assert len(steps) > 25, said
        odd = [s for s in steps if 'another order' in s[2]]
        assert not odd, (copy, odd)
        # The step that begins a chapter is the last of the one before.
        for (now, scene, order), after in zip(steps, steps[1:] + [None]):
            begins = game == 1 and order == 'LM_INC_CHAPTER' or order.startswith('LM_SET_VAR_GAME 253,')
            last = after is None or after[0] != now
            if begins and not last: sys.exit(f'{copy}: a chapter begins in scene {scene}, but chapter {now} goes on')
            if last and after and not begins: sys.exit(f'{copy}: nothing in scene {scene} ends chapter {now}')
            if order.startswith('LM_SET_VAR_GAME 253,') and after: assert int(order.split(',')[1]) == after[0], order
        print(f"same: {len(steps)} steps of LBA{game}'s campaign are at their orders in {copy}, and each chapter begins where the one before ends")
