# Gear registry changes

What changed in [`gear.json`](gear.json), newest first. The file's `version` is
the date of its last change, and each section below is one such date.

## 2026-12-07

- Nine brewers gain `names` in Japanese (`ja`), each the name its maker prints
  on a page the entry cites: `hario-pegasus`, `hario-switch`,
  `hario-syphon-next`, `hario-syphon-technica`, `hario-v60`, `hario-v60-mugen`,
  `hario-v60-neo`, `torch-donut` and `torch-mountain`.
- No entry is added and no id is renamed.

## 2026-12-04

- The file states its `version`, the date of its last change.
- An entry may carry `former_labels`, the labels it had before, newest first,
  and `names`, the name its maker publishes in a language with the page that
  prints it. No entry carries either yet.
- No schema lists gear ids any more. `@coffeejson/core` and
  `coffeejson validate --strict` look an id up in this file, so a new entry
  changes no schema.
- No entry is added and no id is renamed. The file holds 272 entries.

## Before the file carried a version

- **Format 1.2 (2026-12-01).** 180 entries added, and the `scale` and `kettle`
  roles. Grinders go from 37 to 130, brewers from 54 to 120, baskets from 5 to
  7, and the first 10 scales and 9 kettles appear. The added entries name 64
  makers, among them 1Zpresso, Acaia, Bodum, Bonavita, Ceado, Compak,
  De'Longhi, Hamilton Beach, KINGrinder, KINTO, Mahlkönig, Synesso, Timemore,
  Wacaco and Wilfa. Six ids follow the maker's name, and each old id is kept
  as an alias of its entry:

  | Old id, now an alias | New id |
  |---|---|
  | `lelit-mara-x` | `lelit-marax` |
  | `mahlkonig-e80` | `mahlkonig-e80s` |
  | `slayer-single-group` | `slayer-espresso-single-group` |
  | `timemore-b75` | `timemore-crystal-eye-b75` |
  | `timemore-c3` | `timemore-chestnut-c3` |
  | `wafo-spirit` | `wafo-soe-spirit` |

  New aliases: `sage-barista-pro` (`breville-barista-pro`),
  `sage-smart-grinder-pro` (`breville-smart-grinder-pro`) and
  `hario-v60-switch` (`hario-switch`). The aliases `toddy` and `wafo-basket`
  are removed, because each named more than one product; a consumer treats
  them as unknown ids. `fellow-espresso-series-1` is a brewer only, no longer
  a grinder.
- **Format 1.1 (2026-09-11).** Entries gain `roles` (`brewer`, `grinder`,
  `basket`), and `category` says only how a brewer brews. The list grows by
  33 entries: grinders go from 19 to 37, brewers from 36 to 54, baskets from 4
  to 5. The four per-dose basket ids `ims-precision-18g`, `vst-precision-15g`,
  `vst-precision-18g` and `vst-precision-20g`, and their aliases, are retired
  without an alias; `ims-precision` and `vst-precision` name the families, with
  the dose in the document's `variant`. `df64` gains the aliases `turin-df64`
  and `miicoffee-df64`.
- **Format 1.0 (2026-08-29).** The first list: 59 entries, 19 grinders, 36
  brewers and 4 baskets.
