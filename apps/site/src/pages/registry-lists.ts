import gear from "../../../../registries/gear.json";
import varietals from "../../../../registries/varietals.json";
import { LICENSE_CORPUS, siteFooter } from "../lib/footer.mjs";
import { siteHeader } from "../lib/site-header.mjs";
import { esc } from "../lib/text.mjs";

const REPO = "https://github.com/coffeejson-org/coffeejson";
const SITE = "https://coffeejson.org";

interface GearEntry {
  id: string;
  roles: string[];
  label: string;
  category?: string;
  aliases?: string[];
}
interface Varietal {
  name: string;
  kind: string;
  species?: string;
  aliases?: string[];
}

const GEAR = gear.gear as GearEntry[];
const VARIETALS = varietals.varietals as Varietal[];

const ROLES = [
  ["grinder", "Grinders"],
  ["brewer", "Brewers"],
  ["basket", "Baskets"],
  ["scale", "Scales"],
  ["kettle", "Kettles"],
] as const;

const words = (token: string): string => token.replace(/[_-]/g, " ");

const gearTable = (role: string, heading: string): string => {
  const entries = GEAR.filter((e) => e.roles.includes(role)).sort((a, b) =>
    a.label.localeCompare(b.label, "en"),
  );
  const brewer = role === "brewer";
  return `
  <h2 id="${role}s">${heading} <span class="num muted">${entries.length}</span></h2>
  <table class="impl">
    <thead><tr><th scope="col">Name</th><th scope="col">id</th>${
      brewer ? '<th scope="col">Category</th>' : ""
    }</tr></thead>
    <tbody>${entries
      .map(
        (e) => `
      <tr><th scope="row" data-label="Name">${esc(e.label)}</th><td data-label="id"><code>${esc(e.id)}</code></td>${
        brewer
          ? `<td data-label="Category">${esc(words(e.category ?? ""))}</td>`
          : ""
      }</tr>`,
      )
      .join("")}
    </tbody>
  </table>`;
};

/** The gear database body. Prerendered. */
export const gearBody = (): string => `
  ${siteHeader("/gear/")}

  <h1>Coffee gear database</h1>
  <p class="lede">An open list of coffee grinders and brewers, with baskets,
  scales and kettles. Each has an id that does not change. It is one JSON file
  under CC0: copy it into your app, with no account and no attribution.</p>

  <div class="row"><a class="btn" href="/registries/gear.json">Get gear.json</a>
    <a class="btn btn--ghost" href="/registries/CHANGELOG.md">What changed</a></div>

  <pre><code>const { gear } = await fetch("${SITE}/registries/gear.json").then((r) =&gt; r.json());
const grinders = gear.filter((g) =&gt; g.roles.includes("grinder"));</code></pre>

  <p>The list holds names and ids. It holds no burr sizes, prices or grind
  settings. A machine with a built-in grinder is in both lists. Version
  <code>${esc(gear.version)}</code>.</p>
  ${ROLES.map(([role, heading]) => gearTable(role, heading)).join("")}

  <h2>Something missing?</h2>
  <p>Open a pull request against
  <a href="${REPO}/blob/main/registries/gear.json" rel="noopener">the file</a>.
  The <a href="${REPO}/blob/main/CONTRIBUTING.md#registry-entries" rel="noopener">contributing guide</a>
  has the house rules. The fields are described in
  <a href="/docs/spec/06-vocabularies/#gear-registry">the specification</a>, and
  the other lists are on <a href="/registries/">the registries page</a>.</p>

  <p class="muted">Brand and model names belong to their makers. CC0 covers the
  data, not those marks.</p>

  ${siteFooter(LICENSE_CORPUS)}`;

/** The variety names body. Prerendered. */
export const varietalsBody = (): string => `
  ${siteHeader("/varietals/")}

  <h1>Coffee variety names</h1>
  <p class="lede">An open list of coffee variety names, each with the synonyms,
  breeding codes and spellings that mean the same one. It is one JSON file under
  CC0: copy it into your app, with no account and no attribution.</p>

  <div class="row"><a class="btn" href="/registries/varietals.json">Get varietals.json</a></div>

  <p>The list names varieties and does not describe them. For how a variety
  grows and yields, read
  <a href="https://varieties.worldcoffeeresearch.org/" rel="noopener">World Coffee
  Research’s catalog</a>.</p>

  <h2>Names <span class="num muted">${VARIETALS.length}</span></h2>
  <table class="impl">
    <thead><tr><th scope="col">Name</th><th scope="col">Also written</th><th scope="col">Kind</th><th scope="col">Species</th></tr></thead>
    <tbody>${[...VARIETALS]
      .sort((a, b) => a.name.localeCompare(b.name, "en"))
      .map(
        (v) => `
      <tr><th scope="row" data-label="Name">${esc(v.name)}</th><td data-label="Also written">${esc((v.aliases ?? []).join(", ")) || "—"}</td><td data-label="Kind">${esc(words(v.kind))}</td><td data-label="Species">${esc(v.species ?? "—")}</td></tr>`,
      )
      .join("")}
    </tbody>
  </table>

  <h2>Something missing?</h2>
  <p>Open a pull request against
  <a href="${REPO}/blob/main/registries/varietals.json" rel="noopener">the file</a>.
  The <a href="${REPO}/blob/main/CONTRIBUTING.md#registry-entries" rel="noopener">contributing guide</a>
  has the house rules. The fields are described in
  <a href="/docs/spec/06-vocabularies/#varietal-registry">the specification</a>,
  and the other lists are on <a href="/registries/">the registries page</a>.</p>

  ${siteFooter(LICENSE_CORPUS)}`;

const dataset = (
  path: string,
  file: string,
  name: string,
  description: string,
  keywords: string[],
) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  "@id": `${SITE}${path}#dataset`,
  name,
  description,
  url: `${SITE}${path}`,
  license: "https://creativecommons.org/publicdomain/zero/1.0/",
  isAccessibleForFree: true,
  creator: {
    "@type": "Organization",
    "@id": `${SITE}/#organization`,
    name: "CoffeeJSON",
    url: `${SITE}/`,
  },
  keywords,
  distribution: [
    {
      "@type": "DataDownload",
      encodingFormat: "application/json",
      contentUrl: `${SITE}/registries/${file}`,
    },
  ],
});

export const gearDataset = () => ({
  ...dataset(
    "/gear/",
    "gear.json",
    "Coffee gear database",
    "An open list of coffee grinders, brewers, baskets, scales and kettles as one JSON file. Each entry has an id that does not change, a name, its roles, and its brand and model where they are unambiguous.",
    [
      "coffee grinders",
      "coffee brewers",
      "espresso machines",
      "coffee equipment",
      "open data",
      "JSON",
    ],
  ),
  version: gear.version,
  dateModified: gear.version,
});

export const varietalsDataset = () =>
  dataset(
    "/varietals/",
    "varietals.json",
    "Coffee variety names",
    "An open list of coffee variety names as one JSON file. Each entry has a canonical name, its kind, its species where that is settled, and the synonyms, breeding codes and spellings that mean the same variety.",
    [
      "coffee varieties",
      "coffee varietals",
      "coffee cultivars",
      "arabica",
      "open data",
      "JSON",
    ],
  );
