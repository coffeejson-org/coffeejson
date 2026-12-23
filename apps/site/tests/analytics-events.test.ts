// @vitest-environment jsdom

import type { CaptureResult } from "posthog-js";
import posthog from "posthog-js";
import { expect, it } from "vitest";
import { POSTHOG_TOKEN, posthogOptions } from "../src/lib/analytics";

const PAYLOAD = "eyJjb2ZmZWVqc29uIjoiMS4wIn0";
const TITLE = "Sunday V60 with Nano Challa";

// The SDK fills these events, not a list written here: a property that no such
// list names is how a title could leave the page unseen.
it("the events the SDK builds on a share page hold no word of the document", () => {
  Object.defineProperty(document, "referrer", {
    value: `https://coffeejson.org/r/?d=${PAYLOAD}`,
  });
  window.history.replaceState({}, "", `/r/?d=${PAYLOAD}#${PAYLOAD}`);
  document.title = `${TITLE} — CoffeeJSON`;

  const built: string[] = [];
  const sent: CaptureResult[] = [];
  posthog.init(POSTHOG_TOKEN, {
    ...posthogOptions,
    capture_pageview: false,
    // jsdom names itself in the user agent, and the SDK drops a bot's events.
    opt_out_useragent_filter: true,
    before_send: (event) => {
      built.push(JSON.stringify(event));
      const scrubbed = posthogOptions.before_send(event);
      if (scrubbed) sent.push(scrubbed);
      // Null drops the event, so the suite sends nothing.
      return null;
    },
  });
  const names = ["$pageview", "$pageleave", "an event of our own"];
  for (const name of names) posthog.capture(name);

  expect(sent.map((event) => event.event)).toEqual(names);
  expect(built[0]).toContain(TITLE);
  for (const [i, event] of sent.entries()) {
    expect(built[i]).toContain(PAYLOAD);
    expect(JSON.stringify(event), names[i]).not.toContain(PAYLOAD);
    expect(JSON.stringify(event), names[i]).not.toContain(TITLE);
  }
});
