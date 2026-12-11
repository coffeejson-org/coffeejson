import additionTypes from "../../../../registries/addition-types.json";
import gear from "../../../../registries/gear.json";
import implementations from "../../../../registries/implementations.json";
import producerRoles from "../../../../registries/producer-roles.json";
import varietals from "../../../../registries/varietals.json";
import gearChanges from "../generated/gear-changes.json";
import { LICENSE_CORPUS, siteFooter } from "../lib/footer.mjs";
import { siteHeader } from "../lib/site-header.mjs";

const REPO = "https://github.com/coffeejson-org/coffeejson";
const VOCABULARIES = "/docs/spec/06-vocabularies/";

const FILES = [
  {
    file: "gear.json",
    count: gear.gear.length,
    noun: ["entry", "entries"],
    what: "Brewers, grinders, baskets, scales and kettles: a stable kebab-case <code>id</code>, a neutral <code>label</code>, its <code>roles</code>, a <code>category</code> for a brewer, and <code>brand</code> and <code>model</code> where unambiguous.",
    section: `${VOCABULARIES}#gear-registry`,
    page: "/gear/",
  },
  {
    file: "varietals.json",
    count: varietals.varietals.length,
    noun: ["name", "names"],
    what: "Coffee variety names: the canonical <code>name</code>, its <code>kind</code>, its <code>species</code>, and the <code>aliases</code> and breeding codes it absorbs.",
    section: `${VOCABULARIES}#varietal-registry`,
    page: "/varietals/",
  },
  {
    file: "addition-types.json",
    count: additionTypes.addition_types.length,
    noun: ["value", "values"],
    what: "Recommended values for <code>recipe.additions[].type</code>.",
    section: `${VOCABULARIES}#addition-type`,
  },
  {
    file: "producer-roles.json",
    count: producerRoles.producer_roles.length,
    noun: ["value", "values"],
    what: "Recommended values for <code>producers[].role</code>.",
    section: `${VOCABULARIES}#producer-role`,
  },
  {
    file: "implementations.json",
    count: implementations.implementations.length,
    noun: ["entry", "entries"],
    what: "Software that reads or writes CoffeeJSON, each entry self-declared.",
    section: "/showcase/",
  },
];

const rows = (): string =>
  FILES.map(
    (f) => `
      <tr>
        <th scope="row" data-label="File"><a href="/registries/${f.file}"><code>${f.file}</code></a></th>
        <td data-label="What it lists">${f.what} ${f.page ? `<a href="${f.page}">See the list</a>. ` : ""}<a href="${f.section}">Fields</a>.</td>
        <td data-label="Size">${f.count} ${f.noun[f.count === 1 ? 0 : 1]}</td>
      </tr>`,
  ).join("");

/** The registries body. Prerendered — see the note on `landingBody`. */
export const registriesBody = (): string => `
  ${siteHeader("/registries/")}

  <h1>The registries</h1>
  <p>Open lists that a CoffeeJSON document points into, served as JSON under
  CC0. The gear registry names grinders, brewers, baskets, scales and kettles,
  each with an id that never changes, so two apps that use it mean the same
  grinder. The varietal registry gives coffee variety names with the synonyms
  and breeding codes they absorb. Both are useful on their own, with or without
  the format.</p>

  <table class="impl">
    <thead><tr><th scope="col">File</th><th scope="col">What it lists</th><th scope="col">Size</th></tr></thead>
    <tbody>${rows()}
    </tbody>
  </table>

  <p>Each file is one JSON object: a <code>$comment</code> that states its rules,
  and one array of entries. <code>gear.json</code> also states its
  <code>version</code>, the date of its last change. The files on this site are the
  <a href="${REPO}/tree/main/registries" rel="noopener">repository's</a> as of the
  last deploy.</p>

  <h2>What changed</h2>
  <p>The gear registry's newest version, <code>${gearChanges.date}</code>:</p>
  ${gearChanges.html}
  <p>Every earlier version, and each id renamed with its old id kept as an
  alias, is in the <a href="/registries/CHANGELOG.md">list of gear registry
  changes</a>.</p>

  <h2>Using the data</h2>
  <p>A published gear <code>id</code> or variety <code>name</code> is not renamed.
  A misspelled id gets an alias, and a published alias that names more than one
  product is removed
  (<a href="/docs/spec/07-versioning/#registry-governance">registry governance</a>).
  Adding an entry bumps no version of the format, and no schema lists gear ids:
  to take a newer gear list, replace the file. Pin a commit of the repository
  to hold a fixed copy.</p>
  <p>Neither list is complete. A document can name gear the registry lacks with
  <code>id: "custom"</code> and a <code>label</code>, and a reader passes an
  unknown variety name through as written.</p>

  <h2>License</h2>
  <p>CC0 1.0 Universal: no attribution required. The gear registry names products
  by their makers' brand and model names; CC0 covers the data, not those marks.</p>

  <h2>Adding an entry</h2>
  <p>Open a pull request against the file. The
  <a href="${REPO}/blob/main/CONTRIBUTING.md#registry-entries" rel="noopener">contributing guide</a>
  has the house rules.</p>

  ${siteFooter(LICENSE_CORPUS)}`;
