import type { NormalizedRecipe, NormalizedStep } from "./normalize.js";

export interface TimerState {
  currentIndex: number | null;
  awaitingTap: boolean;
  nextTimedIndex: number | null;
  doneIndexes: number[];
  finished: boolean;
}

/**
 * The second a timer runs to: the finish the recipe states, else the last
 * second of the window its source prints, because a brew printed as 2:00 to
 * 2:30 is not over at its last pour. `null` where the recipe states neither,
 * and a timer then ends at its last cue. A second taken from a window is
 * derived: show the window, which `fmtFinish` gives, and never this second as
 * the author's time.
 */
export function brewEndS(
  recipe: Pick<NormalizedRecipe, "finishS"> &
    Partial<Pick<NormalizedRecipe, "finishWindowS">>,
): number | null {
  return (
    recipe.finishS ??
    recipe.finishWindowS?.max ??
    recipe.finishWindowS?.min ??
    null
  );
}

/** Where a brew stands `elapsedS` seconds in. Given the recipe, the timer finds
 *  the end of the brew itself, with `brewEndS`. */
export function timerState(
  recipe: Pick<NormalizedRecipe, "steps" | "finishS"> &
    Partial<Pick<NormalizedRecipe, "finishWindowS">>,
  elapsedS: number,
  acked: ReadonlySet<number>,
): TimerState;
/** Given the steps and the one second to run to, for a caller with an end of
 *  its own. `finishS: null` ends the brew at its last cue. */
export function timerState(
  steps: NormalizedStep[],
  finishS: number | null,
  elapsedS: number,
  acked: ReadonlySet<number>,
): TimerState;
export function timerState(
  brew:
    | NormalizedStep[]
    | (Pick<NormalizedRecipe, "steps" | "finishS"> &
        Partial<Pick<NormalizedRecipe, "finishWindowS">>),
  second: number | null,
  third: number | ReadonlySet<number>,
  fourth?: ReadonlySet<number>,
): TimerState {
  const fromRecipe = !Array.isArray(brew);
  const steps = fromRecipe ? brew.steps : brew;
  const finishS = fromRecipe ? brewEndS(brew) : second;
  const elapsedS = (fromRecipe ? second : third) as number;
  const acked = (fromRecipe ? third : fourth) as ReadonlySet<number>;
  // Everything before the latest fired cue is done, auto-acknowledging untimed
  // steps in between, because array order is authoritative.
  let lastFired = -1;
  steps.forEach((s, i) => {
    if (s.atS !== null && s.atS <= elapsedS) lastFired = i;
  });

  const done = new Set<number>();
  for (let i = 0; i < steps.length; i++)
    if (i < lastFired || acked.has(i)) done.add(i);

  // The clock decides the fired timed step; an untimed successor is current until
  // tapped, but only up to the next (future) timed cue.
  let currentIndex: number | null =
    lastFired >= 0 && !done.has(lastFired) ? lastFired : null;
  let awaitingTap = false;
  for (let i = lastFired + 1; i < steps.length; i++) {
    const step = steps[i]!;
    if (step.atS !== null) break;
    if (!done.has(i)) {
      currentIndex = i;
      awaitingTap = true;
      break;
    }
  }

  const nextTimed = steps.findIndex((s) => s.atS !== null && s.atS > elapsedS);
  const untimedRemaining = steps.some(
    (s, i) => s.atS === null && i > lastFired && !done.has(i),
  );
  const allSteps = steps.length > 0;
  const finished =
    allSteps &&
    nextTimed === -1 &&
    !untimedRemaining &&
    (finishS === null || elapsedS >= finishS);

  return {
    currentIndex: finished ? null : currentIndex,
    awaitingTap,
    nextTimedIndex: nextTimed === -1 ? null : nextTimed,
    doneIndexes: [...done].sort((a, b) => a - b),
    finished,
  };
}

/**
 * Gate the "Brew along" affordance on this: an espresso or fully user-paced
 * recipe has no timed cue to count toward, and returns false.
 */
export function hasSchedule(recipe: NormalizedRecipe): boolean {
  return recipe.steps.some((s) => s.atS !== null);
}
