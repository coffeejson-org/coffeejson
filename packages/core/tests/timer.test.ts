import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import type { NormalizedRecipe, NormalizedStep } from "../src/normalize";
import { normalize } from "../src/normalize";
import { brewEndS, hasSchedule, timerState } from "../src/timer";

const recipe = (name: string): NormalizedRecipe =>
  normalize(
    JSON.parse(
      readFileSync(
        fileURLToPath(
          new URL(`../../../fixtures/valid/${name}`, import.meta.url),
        ),
        "utf8",
      ),
    ),
  ).recipes[0]!;
const none = new Set<number>();

describe("typical-pour-over (all timed: 0s, 35s, 80s, finish 150)", () => {
  const { steps, finishS } = recipe("typical-pour-over.json");
  test("first cue at 0", () =>
    expect(timerState(steps, finishS, 0, none)).toMatchObject({
      currentIndex: 0,
      awaitingTap: false,
      nextTimedIndex: 1,
      finished: false,
    }));
  test("mid-brew", () =>
    expect(timerState(steps, finishS, 40, none)).toMatchObject({
      currentIndex: 1,
      nextTimedIndex: 2,
      doneIndexes: [0],
    }));
  test("after last cue", () =>
    expect(timerState(steps, finishS, 100, none)).toMatchObject({
      currentIndex: 2,
      nextTimedIndex: null,
      finished: false,
    }));
  test("finished", () =>
    expect(timerState(steps, finishS, 150, none)).toMatchObject({
      finished: true,
      currentIndex: null,
    }));
});

describe("aeropress-mixed-steps", () => {
  const { steps, finishS } = recipe("aeropress-mixed-steps.json");
  const prepAcked = new Set([0]);
  test("at 0 pour current, prep done", () =>
    expect(timerState(steps, finishS, 0, prepAcked)).toMatchObject({
      currentIndex: 1,
      awaitingTap: false,
      doneIndexes: [0],
    }));
  test("untimed flip awaits tap, press upcoming", () =>
    expect(timerState(steps, finishS, 20, prepAcked)).toMatchObject({
      currentIndex: 3,
      awaitingTap: true,
      nextTimedIndex: 4,
    }));
  test("tapping flip resumes clock flow", () =>
    expect(timerState(steps, finishS, 20, new Set([0, 3]))).toMatchObject({
      currentIndex: 2,
      awaitingTap: false,
      nextTimedIndex: 4,
    }));
  test("unacked flip auto-acks when press cues", () => {
    const s = timerState(steps, finishS, 90, prepAcked);
    expect(s.doneIndexes).toContain(3);
    expect(s).toMatchObject({ currentIndex: 4, awaitingTap: false });
  });
  test("finished only after finishS", () => {
    expect(timerState(steps, finishS, 100, prepAcked).finished).toBe(false);
    expect(timerState(steps, finishS, 115, prepAcked).finished).toBe(true);
  });
});

describe("edges", () => {
  const untimed: NormalizedStep[] = [
    { kind: "prep", atS: null, toWater: null, pourDelta: null, text: "a" },
    { kind: "press", atS: null, toWater: null, pourDelta: null, text: "b" },
  ];
  test("all-untimed is fully user-paced", () => {
    expect(timerState(untimed, null, 500, none)).toMatchObject({
      currentIndex: 0,
      awaitingTap: true,
      finished: false,
    });
    expect(timerState(untimed, null, 500, new Set([0]))).toMatchObject({
      currentIndex: 1,
      awaitingTap: true,
    });
    expect(timerState(untimed, null, 500, new Set([0, 1])).finished).toBe(true);
  });
  test("no finishS: finished once every step done", () => {
    const steps: NormalizedStep[] = [
      {
        kind: null,
        atS: 0,
        toWater: { value: 500, unit: "gram" },
        pourDelta: null,
        text: "",
      },
      { kind: "stir", atS: 240, toWater: null, pourDelta: null, text: "" },
      {
        kind: "press",
        atS: null,
        toWater: null,
        pourDelta: null,
        text: "press",
      },
    ];
    expect(timerState(steps, null, 300, none)).toMatchObject({
      currentIndex: 2,
      awaitingTap: true,
      finished: false,
    });
    expect(timerState(steps, null, 300, new Set([2]))).toMatchObject({
      finished: true,
      currentIndex: null,
    });
  });
});

describe("hasSchedule — gates the brew-along affordance", () => {
  const recipeOf = (r: object): NormalizedRecipe =>
    normalize({ coffeejson: "1.0", recipes: [r] }).recipes[0]!;
  test("true when a step carries a timed cue", () => {
    expect(
      hasSchedule(
        recipeOf({ title: "V60", steps: [{ at_s: 0, instruction: "Bloom" }] }),
      ),
    ).toBe(true);
  });
  test("false when no step is timed (all user-paced)", () => {
    expect(
      hasSchedule(
        recipeOf({
          title: "Aero",
          steps: [
            { instruction: "Rinse filter" },
            { kind: "press", instruction: "Press down" },
          ],
        }),
      ),
    ).toBe(false);
  });
  test("false for a recipe with no steps (espresso)", () => {
    expect(
      hasSchedule(
        recipeOf({
          title: "Shot",
          method: "espresso",
          coffee: { value: 18, unit: "gram" },
          yield: { value: 40, unit: "gram" },
        }),
      ),
    ).toBe(false);
  });
});

describe("the timer finds the end of the brew in the recipe", () => {
  const steps: NormalizedStep[] = [
    { kind: null, atS: 0, toWater: null, pourDelta: null, text: "Bloom" },
    { kind: null, atS: 90, toWater: null, pourDelta: null, text: "Pour" },
  ];
  const timed = (
    finishS: number | null,
    finishWindowS: { min: number | null; max: number | null } | null,
  ) => ({ steps, finishS, finishWindowS });

  test("a stated finish is the end, whatever window stands beside it", () => {
    expect(brewEndS(timed(150, null))).toBe(150);
    expect(brewEndS(timed(150, { min: 120, max: 180 }))).toBe(150);
  });

  test("a brew printed as a window ends when the window does", () => {
    expect(brewEndS(timed(null, { min: 120, max: 150 }))).toBe(150);
    expect(brewEndS(timed(null, { min: null, max: 180 }))).toBe(180);
    expect(brewEndS(timed(null, { min: 120, max: null }))).toBe(120);
  });

  test("a recipe that states neither has no end of its own", () => {
    expect(brewEndS(timed(null, null))).toBeNull();
    expect(brewEndS({ finishS: null })).toBeNull();
  });

  test("given the recipe, the timer is not finished at its last cue while the window is open", () => {
    const windowed = timed(null, { min: 120, max: 150 });
    expect(timerState(windowed, 100, none).finished).toBe(false);
    expect(timerState(windowed, 149, none).finished).toBe(false);
    expect(timerState(windowed, 150, none).finished).toBe(true);
  });

  test("given the recipe, it answers as it does for the same steps and end", () => {
    const stated = timed(150, null);
    for (const elapsed of [0, 40, 95, 149, 150, 400])
      expect(timerState(stated, elapsed, none)).toEqual(
        timerState(steps, 150, elapsed, none),
      );
  });

  test("the call with steps and one end second still ends where it is told to", () => {
    expect(timerState(steps, null, 95, none).finished).toBe(true);
    expect(timerState(steps, 150, 95, none).finished).toBe(false);
  });
});
