import { expect, test } from "vitest";
import gear from "../../../registries/gear.json";
import varietals from "../../../registries/varietals.json";
import { esc } from "../src/lib/text.mjs";
import { gearBody, varietalsBody } from "../src/pages/registry-lists";

test("the gear page lists every entry's id once for each role it plays", () => {
  const body = gearBody();
  for (const { id, roles } of gear.gear)
    expect(body.split(`<code>${id}</code>`).length - 1, id).toBe(roles.length);
});

test("the variety page lists every canonical name", () => {
  const body = varietalsBody();
  for (const { name } of varietals.varietals)
    expect(body).toContain(`data-label="Name">${esc(name)}</th>`);
});
