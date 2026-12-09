const NO_GUESS: string[] = [
  'Street View waited. You never came back. Bold.',
  'No pin? The map is not going to guess itself.',
  'Timer ran out. The ode to indecision.',
]

const AWFUL: string[] = [
  'Wrong vibe, wrong island. Maybe try the map next time.',
  'That pin was on a vacation outside Singapore.',
  'Geography called. It declined to comment.',
  'Were you guessing from a different dimension?',
  'Hostile architecture, but for your score.',
]

const WEAK: string[] = [
  'You know it is one small island, right?',
  'Points for effort. The bar was underground.',
  'Not great, not terrible. Mostly not great.',
  'Your pin had wanderlust. The bad kind.',
  'Close-ish is still wrong-ish.',
]

const MID: string[] = [
  'Respectfully mid. The group chat might sigh.',
  'You have seen a bus stop before. Progress.',
  'Okay lah — room to level up.',
  'Decent guess; the bar was higher.',
  'Singapore shape-check: passed. Accuracy-check: eh.',
]

const GOOD: string[] = [
  'Solid work. You might know where you are.',
  'The pin landed with confidence. Deserved.',
  'Friends will nod. Quietly impressed.',
  'You are in the conversation now.',
  'Not bad at all. Mean people hate this one.',
]

const GREAT: string[] = [
  'You eat makan centres for breakfast. Metaphorically.',
  'That was clean. Almost smug.',
  'Cartographers whisper your name.',
  'Host might need a minute.',
  'Compliment unlocked. No notes.',
]

const ELITE: string[] = [
  'Were you in the Street View car?',
  'GPS wants your autograph.',
  'This is glazing and I stand by it.',
  'Illegal levels of Singapore brain.',
  'Main character of the round.',
]

const PERFECT: string[] = [
  '5000 points. Go touch grass — or HDB corridor.',
  'Perfection. The rest of us are scenery.',
  'Dev-level accuracy. Unfair to mortals.',
  'You did not guess. You remembered.',
]

function pick(pool: string[]): string {
  return pool[Math.floor(Math.random() * pool.length)] ?? pool[0]!
}

/**
 * Short quip after a round, scaled to total points (base + speed bonus).
 */
export function roundScoreComment(
  totalPoints: number,
  options: { hadGuess: boolean },
): string {
  if (!options.hadGuess || totalPoints <= 0) {
    return pick(NO_GUESS)
  }
  if (totalPoints >= 5000) {
    return pick(PERFECT)
  }
  if (totalPoints >= 4200) {
    return pick(ELITE)
  }
  if (totalPoints >= 3200) {
    return pick(GREAT)
  }
  if (totalPoints >= 2200) {
    return pick(GOOD)
  }
  if (totalPoints >= 1200) {
    return pick(MID)
  }
  if (totalPoints >= 400) {
    return pick(WEAK)
  }
  return pick(AWFUL)
}