# u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/MiftzAphonk/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/MiftzAphonk/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

The Vowel Thief — a masked thief has stolen every vowel from 166 phrases (proverbs, idioms, sayings, famous quotes and tongue twisters, in 5 categories), and you play the word detective who puts them back. Type A/E/I/O/U (or click the vowel tiles) to restore the missing vowels in order. Correct vowels build a streak multiplier (with a synth blip that climbs in pitch as the streak grows), wrong ones cost 5 seconds, and finishing a phrase pays a time bonus.

New in this case file:

- **3 modes** — Classic Hunt (10 phrases, 3 hearts), Blitz 90 (one shared 90-second clock, +2 s per restored phrase, chase 8), and Daily Case (5 phrases, a fresh deck seeded by the calendar date).
- **A difficulty curve** — phrases are dealt easiest first and the clock shrinks every round (45 s down to 26 s in Classic).
- **Golden vowels** — one ★ golden blank hides in every phrase and pays triple points.
- **Clues** — press C (or the CLUE button) to buy back a blank for 40 points.
- **Case file** — per-mode best scores plus lifetime stats (games, phrases restored, best streak, golden vowels) saved between visits.
- **Demo autopilot** — press D on the title screen (or open `?demo=1`) and the game plays itself.
- Synthesized WebAudio sound throughout (no audio files), a mute toggle, pause, and staged screenshot scenes (`?shot=title|howto|play|end&seed=7`).

Original game, vanilla JS + Canvas, zero dependencies, zero network requests.

## Run it

```sh
python3 -m http.server 8000 --directory game
```

Then open http://localhost:8000 in desktop Chrome. Controls: 1/2/3 pick a mode, type vowels to fill blanks, click a blank to jump to it, C clue, H how-to-play, P pause, M mute, Backspace undo, D demo autopilot on the title screen.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ne64sp4n&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
