#!/usr/bin/env python3
"""campaign.py SERVER ASSETS: every step of `campaign.blood` is at an order that the files have, and the chapters follow from the steps themselves."""
import json, re, subprocess, sys

server, assets = sys.argv[1:]
# How many steps are beside the story.
SIDES = {1: 13, 2: 19}
AWAY = {1: [4, 22, 29, 37, 45], 2: [12, 13, 16, 17, 26, 27, 54, 57, 69]}
for game, copies in ((1, ['lba1-gog-dosbox']), (2, ['lba2-gog-dosbox', 'lba2-gog-classic'])):
    for copy in copies:
        said = subprocess.run([sys.executable, 'scripts/try_mcp.py', server, f'{assets}/{copy}', 'campaign', json.dumps({'game': game})], capture_output=True, text=True, check=True).stdout
        steps, sides, chapter, beside = [], [], None, False
        for line in said.splitlines():
            if m := re.match(r'Chapter (\d+):$', line): chapter = int(m[1])
            if m := re.match(r'Beside the story, in chapter (\d+): \w', line): chapter, beside = int(m[1]), True
            if m := re.match(r'  \d+\. .* \[scene (\d+).*, byte \d+: (LM_[^\]]*)\]$', line): (sides if beside else steps).append((chapter, int(m[1]), m[2]))
        assert len(steps) > 25 and len(sides) == SIDES[game], said
        odd = [s for s in steps + sides if 'another order' in s[2]]
        assert not odd, (copy, odd)
        # The films and things that come with the steps: each is at its order, a thing has a name, and a film is there to be played.
        brings = [line.strip() for line in said.splitlines() if line.startswith('      ')]
        films = subprocess.run([sys.executable, 'scripts/try_mcp.py', server, f'{assets}/{copy}', 'films', json.dumps({'game': game})], capture_output=True, text=True, check=True).stdout
        for line in brings:
            m = re.match(r'(?:film (\w+)|gets object \d+: [^\[ ][^\[]*) \[scene \d+.*, life, byte \d+\]$', line)
            assert m and (not m[1] or 'is not' in films or re.search(rf'\b{m[1]}\b', films)), (copy, line)
        assert len(brings) == (38 if game == 1 else 63), (copy, len(brings))
        # The step that begins a chapter is the last of the one before.
        for (now, scene, order), after in zip(steps, steps[1:] + [None]):
            begins = game == 1 and order == 'LM_INC_CHAPTER' or order.startswith('LM_SET_VAR_GAME 253,')
            last = after is None or after[0] != now
            if begins and not last: sys.exit(f'{copy}: a chapter begins in scene {scene}, but chapter {now} goes on')
            if last and after and not begins: sys.exit(f'{copy}: nothing in scene {scene} ends chapter {now}')
            if order.startswith('LM_SET_VAR_GAME 253,') and after: assert int(order.split(',')[1]) == after[0], order
        story, steps = len(steps), steps + sides
        # What a step asks for can come about by the orders before it, and whoever it is about is in the scene then, but for these:
        # they come once Twinsen is near, are only a script, or are left by somebody who has to be beaten first. Releases differ in some.
        ask = [x for n in range(1, len(steps) + 1) for x in ('campaign', json.dumps({'game': game, 'step': n}))]
        told = subprocess.run([sys.executable, 'scripts/try_mcp.py', server, f'{assets}/{copy}', *ask], capture_output=True, text=True, check=True).stdout.split('== campaign')[1:]
        guessed = [n + 1 for n, one in enumerate(told) if 'no order was found' in one]
        assert len(told) == len(steps) and not guessed, (copy, 'guessed', guessed)
        who = [int(re.search(r'(?:no\. (\d+)[^,]*|Twinsen), life, byte', one)[1] or 0) for one in told]
        ask = [x for n, one in enumerate(told) if who[n] for x in ('story', json.dumps({'game': game, 'scene': steps[n][1], 'chapter': steps[n][0], 'notes': [{'number': int(a), 'value': int(b)} for a, b in re.findall(r'^  note (\d+).*?: (\d+)', one, re.M)]}))]
        lives = subprocess.run([sys.executable, 'scripts/try_mcp.py', server, f'{assets}/{copy}', *ask], capture_output=True, text=True, check=True).stdout.split('== story')[1:]
        there = [n for n in range(len(told)) if who[n]]
        away = [n + 1 for n, one in zip(there, lives) if not re.search(rf'^  {who[n]}: there', one, re.M)]
        assert set(away) <= set(AWAY[game]), (copy, 'away', away)
        print(f"same: {story} steps of LBA{game}'s campaign, and {len(sides)} beside it, are at their orders in {copy}, and each chapter begins where the one before ends; what each asks for comes about before it; so are its {len(brings)} films and things")
