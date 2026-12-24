import type {
  DecodedDocument,
  NormalizedRecipe,
  NormalizedStep,
} from "@coffeejson/core";
import {
  DEFAULT_STEP_KIND,
  defaultLabels,
  fmtClock,
  fmtFinish,
  fmtMeasurement,
  vocabularyLabel,
} from "@coffeejson/core";
import { BrewControls, RecipeCard, useBrewAlong } from "@coffeejson/react";
import { useEffect, useRef } from "react";
import { PourCurve } from "./r-curve";
import { SaveCta } from "./r-shared";

/** What to do at a step: its text, or its kind where it states no target either. */
const stepWords = (step: NormalizedStep): string =>
  step.text ||
  (step.toWater
    ? ""
    : vocabularyLabel(defaultLabels.stepKinds, step.kind || DEFAULT_STEP_KIND));

export function Brew({
  doc,
  recipe,
  onBack,
}: {
  doc: DecodedDocument;
  recipe: NormalizedRecipe;
  onBack: () => void;
}) {
  // The clock of a brew printed as a window runs to the window's last second.
  // The page shows the window and never that second.
  const { finishWindowS } = recipe;
  const brew = useBrewAlong(recipe);
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  const requestWakeLock = async () => {
    try {
      wakeLock.current = (await navigator.wakeLock?.request("screen")) ?? null;
    } catch {
      /* unsupported */
    }
  };

  // Once the brew finishes, hold NEITHER — otherwise the page keeps asking
  // "leave site?" and keeping the screen awake.
  useEffect(() => {
    if (brew.state.finished) return;
    if (brew.running) void requestWakeLock();
    const onVis = () => {
      if (document.visibilityState === "visible" && brew.running)
        void requestWakeLock();
    };
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("beforeunload", guard);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("beforeunload", guard);
      void wakeLock.current?.release();
    };
  }, [brew.running, brew.state.finished]);

  // The view was replaced by this screen: focus goes to its first control, so a
  // keyboard reader is on Pause rather than back at the top of the page.
  const stage = useRef<HTMLDivElement>(null);
  useEffect(() => {
    stage.current?.parentElement
      ?.querySelector<HTMLElement>(".brew-controls button")
      ?.focus();
  }, []);

  // Space pauses and resumes, the way every timer does — unless a control has
  // focus, where Space is already that control's own key.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== " " || brew.state.finished) return;
      if ((e.target as HTMLElement | null)?.closest("button, a, input")) return;
      e.preventDefault();
      if (brew.running) brew.pause();
      else brew.resume();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [brew.running, brew.state.finished, brew.pause, brew.resume]);

  // Vibrate once per active-step change (skipping the null "no active step
  // yet" state), and in a distinct pattern when the brew finishes.
  useEffect(() => {
    if (brew.state.currentIndex !== null) navigator.vibrate?.(200);
  }, [brew.state.currentIndex]);
  useEffect(() => {
    if (brew.state.finished) navigator.vibrate?.([200, 100, 200]);
  }, [brew.state.finished]);

  // The haptic cue says "something happened", not what to do, so the STEP is
  // announced. The clock stays aria-live="off", because a per-second ticker read
  // aloud is unusable.
  const step =
    brew.state.currentIndex !== null
      ? recipe.steps[brew.state.currentIndex]
      : null;
  // Formatted once, so the cue and the announcement cannot differ. Not from
  // `value`, which a target stated as a window does not have.
  const target = step ? fmtMeasurement(step.toWater) : "";
  const announcement = brew.state.finished
    ? "Brew finished."
    : step
      ? [
          `Step ${brew.state.currentIndex! + 1} of ${recipe.steps.length}.`,
          stepWords(step),
          target ? `${defaultLabels.brew.pourTo} ${target}.` : "",
          brew.state.awaitingTap ? "Tap done when finished." : "",
        ]
          .filter(Boolean)
          .join(" ")
      : "";

  // Besides the time, a brew timer shows one thing, which is what happens
  // next and how long until it does.
  const upcoming =
    brew.state.nextTimedIndex !== null
      ? recipe.steps[brew.state.nextTimedIndex]!
      : null;
  const countdown = (to: number) =>
    fmtClock(Math.max(0, Math.ceil(to - brew.elapsedS)));
  const next = brew.state.finished
    ? ""
    : upcoming && upcoming.atS !== null
      ? `Next: ${stepWords(upcoming) || "pour"} in ${countdown(upcoming.atS)}`
      : recipe.finishS !== null
        ? `Finish in ${countdown(recipe.finishS)}`
        : finishWindowS !== null
          ? `Finish at ${fmtFinish(recipe)}`
          : "";

  return (
    <>
      <header className="site-header">
        <a href="/">
          <strong>CoffeeJSON</strong>
        </a>
      </header>
      <h1>{recipe.title ?? defaultLabels.recipeFallback}</h1>
      <div
        ref={stage}
        className="brew-stage"
        data-paused={!brew.running && !brew.state.finished ? "" : undefined}
      >
        <div className="brew-now">
          <div className="clock" aria-live="off">
            {fmtClock(brew.elapsedS)}
          </div>
          {/* What the announcement says, for the eye. Hidden from assistive
              technology, because the live region below is the one announced. */}
          <p className="brew-cue" aria-hidden="true">
            {brew.state.finished ? (
              "Brew finished."
            ) : step ? (
              <>
                {stepWords(step)}
                {target ? <span className="brew-target">{target}</span> : null}
              </>
            ) : (
              "Ready."
            )}
          </p>
          <p className="brew-next num" aria-hidden="true">
            {brew.running || brew.state.finished
              ? next
              : brew.elapsedS === 0
                ? "Not started"
                : "Paused"}
          </p>
        </div>
        <PourCurve recipe={recipe} elapsedS={brew.elapsedS} />
      </div>
      <p className="visually-hidden" role="status" aria-live="polite">
        {announcement}
      </p>
      <div className="row brew-controls">
        <BrewControls brew={brew} variant="text" />
        <button
          type="button"
          className="btn btn--ghost btn--lg"
          data-brew="back"
          onClick={onBack}
        >
          Back
        </button>
      </div>
      <div className="cj-view cj-brewing">
        <RecipeCard recipe={recipe} activeStepIndex={brew.state.currentIndex} />
      </div>
      {brew.state.finished ? <SaveCta doc={doc} prominent /> : null}
    </>
  );
}
