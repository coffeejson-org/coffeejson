import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";
import { beanJsonLd, documentJsonLd, recipeJsonLd } from "../src/jsonld";
import { normalize } from "../src/normalize";

const repo = fileURLToPath(new URL("../../..", import.meta.url));
const bag = JSON.parse(
  readFileSync(join(repo, "fixtures/valid/bilingual-bag.json"), "utf8"),
);
const text = (locale?: string | string[]) => {
  const { beans, recipes } = normalize(
    bag,
    locale === undefined ? undefined : { locale },
  );
  const r = recipes[0]!;
  return {
    bean: beans[0]!.name,
    notes: beans[0]!.roasterNotes,
    title: r.title,
    lang: r.lang,
    steps: r.steps.map((s) => s.text),
  };
};
const JA = {
  bean: "エチオピア イルガチェフェ",
  notes: ["ジャスミン", "ピーチ", "紅茶"],
  title: "4:6メソッド",
  lang: "ja",
  steps: ["1投目 — 甘さを決める", "2投目", "3投目 — 濃度を決める"],
};
const EN = {
  bean: "Ethiopia Yirgacheffe",
  notes: ["Jasmine", "Peach", "Black tea"],
  title: "4:6 Method",
  lang: "en",
  // The publisher left the second step untranslated.
  steps: ["first pour — sets sweetness", "2投目", "third pour — sets strength"],
};

describe("a reader's locale picks the wording", () => {
  test("no locale keeps the document's own language", () => {
    expect(text()).toEqual(JA);
  });

  test("a tag narrows until a localization carries it", () => {
    expect(text("en")).toEqual(EN);
    expect(text("en-US")).toEqual(EN);
    expect(text("EN-Latn-GB")).toEqual(EN);
  });

  test("the document's own language is never traded for a later choice", () => {
    expect(text("ja-JP")).toEqual(JA);
    expect(text(["ja-JP", "en-US"])).toEqual(JA);
    expect(text(["en-US", "ja"])).toEqual(EN);
  });

  // `URLSearchParams.get` gives null for a parameter the address does not have.
  test("a locale that is no tag, or a list that holds one, reads as none", () => {
    for (const wrong of [null, 7, {}, [null], ["en", null], [7, "en"]]) {
      const locale = wrong as unknown as string;
      const said = JSON.stringify(wrong);
      expect(text(locale), said).toEqual(JA);
      expect(documentJsonLd(bag, { locale })[0]!["name"], said).toBe(JA.title);
    }
  });

  test("no match renders the base text, and a later tag in the list still can match", () => {
    expect(text("fr")).toEqual(JA);
    expect(text(["fr-FR", "en"])).toEqual(EN);
    expect(text([])).toEqual(JA);
    expect(text("")).toEqual(JA);
  });

  test("a base tag with a region is still the reader's language", () => {
    const doc = {
      coffeejson: "1.3",
      recipes: [
        {
          title: "Base",
          lang: "en-US",
          localizations: { ja: { title: "基本" } },
        },
      ],
    };
    expect(normalize(doc, { locale: ["en", "ja"] }).recipes[0]!.title).toBe(
      "Base",
    );
  });
});

describe("only wording moves", () => {
  const read = (recipe: object, locale = "en") =>
    normalize({ coffeejson: "1.3", recipes: [recipe] }, { locale }).recipes[0]!;
  const gram = (value: number) => ({ value, unit: "gram" });

  test("a quantity inside a localization is ignored", () => {
    const r = read({
      title: "基本",
      lang: "ja",
      coffee: gram(20),
      finish_s: 210,
      localizations: {
        en: { title: "Basic", coffee: gram(99), finish_s: 1, lang: "fr" },
      },
    });
    expect(r.title).toBe("Basic");
    expect(r.coffee).toEqual(gram(20));
    expect(r.finishS).toBe(210);
    expect(r.lang).toBe("en");
  });

  test("step wording of another length is ignored whole", () => {
    const r = read({
      title: "基本",
      lang: "ja",
      steps: [{ instruction: "一" }, { instruction: "二" }],
      localizations: {
        en: { title: "Basic", steps: [{ instruction: "one" }] },
      },
    });
    expect(r.title).toBe("Basic");
    expect(r.steps.map((s) => s.text)).toEqual(["一", "二"]);
  });

  test("step wording pairs by position in the array as written", () => {
    const r = read({
      title: "基本",
      lang: "ja",
      steps: [null, { at_s: 5, instruction: "二" }],
      localizations: {
        en: { steps: [{ instruction: "one" }, { instruction: "two" }] },
      },
    });
    expect(r.steps.map((s) => [s.atS, s.text])).toEqual([[5, "two"]]);
  });

  test("a blank or missing localized title falls back to the recipe's own", () => {
    for (const en of [{ title: "  " }, { title: 4 }, {}]) {
      const r = read({ title: "基本", lang: "ja", localizations: { en } });
      expect(r.title).toBe("基本");
      expect(r.lang).toBe("ja");
    }
  });

  test("localizations without lang are matched as usual", () => {
    const r = read({
      title: "基本",
      localizations: { en: { title: "Basic" } },
    });
    expect(r.title).toBe("Basic");
  });

  test("any JSON value is accepted in every position", () => {
    for (const localizations of [null, 1, [], { en: null }, { en: 3 }])
      expect(read({ title: "基本", lang: "ja", localizations }).title).toBe(
        "基本",
      );
    expect(read({ title: "基本", lang: 7, localizations: {} }).title).toBe(
      "基本",
    );
  });
});

test("the JSON-LD follows the locale the page shows", () => {
  const ld = recipeJsonLd(bag, 0, { locale: "en-US" })!;
  expect(ld["name"]).toBe("4:6 Method");
  expect(ld["inLanguage"]).toBe("en");
  expect((ld["recipeIngredient"] as string[])[0]).toBe(
    "20 g coffee — Ethiopia Yirgacheffe (Example 焙煎所)",
  );
  expect(beanJsonLd(bag, 0, { locale: "en" })!["name"]).toBe(
    "Ethiopia Yirgacheffe",
  );
  expect(documentJsonLd(bag, { locale: "en" })[0]!["name"]).toBe("4:6 Method");
  expect(documentJsonLd(bag)[0]!["name"]).toBe("4:6メソッド");
  const two = { coffeejson: "1.3", beans: [bag.beans[0], { name: "B" }] };
  expect(documentJsonLd(two, { locale: "en" }).map((n) => n["name"])).toEqual([
    "Ethiopia Yirgacheffe",
    "B",
  ]);
});
