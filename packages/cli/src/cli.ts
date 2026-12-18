import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { parseArgs } from "node:util";
import { deflateSync } from "node:zlib";
import {
  type DecodeResult,
  decodeDocumentText,
  decodePayload,
  decodeScanned,
  documentWarnings,
  encodePayload,
  type GearRegistry,
  gearRegistryIssues,
  MAX_PAYLOAD_BYTES,
} from "@coffeejson/core";

export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
  readFile: (path: string) => Uint8Array;
}

const defaultIo: Io = {
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
  readFile: (path) => readFileSync(path),
};

const USAGE = `usage: coffeejson <command> [options]

Validate, decode and encode CoffeeJSON documents.

commands:
  validate <file>... [--strict]
                               validate document files against the schema
                               (--strict: the authoring schema, and no
                               brand or model beside a registered gear id)
  decode <url-or-payload>      print the document a share URL or a bare
                               payload carries, unchanged
  encode <file> [--compress] [--url] [--host <host>]
                               encode a document file as a share payload
                               (--url: a share URL; --host defaults to
                               coffeejson.org)`;

class UsageError extends Error {}

const WRAPPER_KEYWORDS = new Set(["if", "propertyNames"]);
const HAS_SCHEME = /^\s*[A-Za-z][A-Za-z0-9+.-]*:/;
const UTF8_BOM = [0xef, 0xbb, 0xbf];

interface Issue {
  instancePath: string;
  keyword: string;
  message?: string;
  params?: Record<string, unknown>;
}

const LISTED_VALUES_AT_MOST = 12;

function enumMessage(issue: Issue): string {
  const message = issue.message ?? "";
  const allowed = issue.params?.["allowedValues"];
  return Array.isArray(allowed) && allowed.length <= LISTED_VALUES_AT_MOST
    ? `${message}: ${allowed.join(", ")}`
    : message;
}
type Validator = ((doc: unknown) => boolean) & { errors?: Issue[] | null };

const require = createRequire(import.meta.url);
const validators = new Map<boolean, Validator>();

function validatorFor(strict: boolean): Validator {
  let validate = validators.get(strict);
  if (!validate) {
    const Ajv2020 = require("ajv/dist/2020.js").default;
    const addFormats = require("ajv-formats").default;
    const ajv = new Ajv2020({ allErrors: true });
    addFormats(ajv);
    validate = ajv.compile(
      require(
        strict
          ? "@coffeejson/core/schema/authoring"
          : "@coffeejson/core/schema",
      ),
    ) as Validator;
    validators.set(strict, validate);
  }
  return validate;
}

function readDocument(io: Io, path: string): DecodeResult {
  let bytes = io.readFile(path);
  if (UTF8_BOM.every((b, i) => bytes[i] === b)) bytes = bytes.subarray(3);
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: { kind: "not_utf8" } };
  }
  return decodeDocumentText(text);
}

// The wire grammar is MAJOR.MINOR, and a version outside it names no major.
const MAJOR_MINOR = /^(0|[1-9][0-9]*)\.[0-9]+$/;

// A reason, a warning and a key can quote the file: a version, the text a
// parser stopped at, a locale tag, an id. A control character in one must not
// start a line or reach the terminal.
const oneLine = (text: string): string =>
  Array.from(text, (c) => {
    const code = c.codePointAt(0) ?? 0;
    const control =
      code < 0x20 ||
      (code >= 0x7f && code <= 0x9f) ||
      code === 0x2028 ||
      code === 0x2029;
    return control ? `\\u${code.toString(16).padStart(4, "0")}` : c;
  }).join("");

function reportDecodeError(
  io: Io,
  result: DecodeResult & { ok: false },
  prefix = "",
) {
  const { kind, detail } = result.error;
  const reason =
    kind === "unsupported_version" &&
    detail !== undefined &&
    !MAJOR_MINOR.test(detail)
      ? `${detail}: write the version as MAJOR.MINOR`
      : detail;
  io.err(
    `${prefix}error: ${kind}${reason === undefined ? "" : ` (${oneLine(reason)})`}`,
  );
  return 1;
}

// A key is document data: quoting anything else keeps a newline or escape
// sequence in it from forging a line or reaching the terminal. Not the JSON
// string alone, which keeps DEL, a C1 control and the two line separators.
const PLAIN_KEY = /^[\w.-]+$/;
const plainOrQuoted = (key: string) =>
  PLAIN_KEY.test(key) ? key : oneLine(JSON.stringify(key));

function pointerPath(instancePath: string): string {
  const segments = instancePath
    .split("/")
    .slice(1)
    .map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))
    .map(plainOrQuoted);
  return `/${segments.join("/")}`;
}

function validateAll(io: Io, files: string[], strict: boolean): number {
  let status = 0;
  for (const file of files) {
    // One file's error line names no file, as the Python CLI prints it.
    const prefix = files.length > 1 ? `${file}: ` : "";
    try {
      if (validate(io, file, strict, prefix) !== 0) status = 1;
    } catch (e) {
      io.err(`${prefix}error: ${(e as Error).message}`);
      status = 1;
    }
  }
  return status;
}

function validate(
  io: Io,
  file: string,
  strict: boolean,
  prefix: string,
): number {
  const read = readDocument(io, file);
  if (!read.ok) return reportDecodeError(io, read, prefix);
  const check = validatorFor(strict);
  // Not every ajv issue as ajv lists it: `if` and `propertyNames` only wrap an
  // inner issue that is already listed, and ajv reports each extra member of
  // one object apart. The Python CLI reports one issue per object, so the
  // extra members share one line, named in the order ajv found them.
  const found = new Map<string, string[]>();
  for (const issue of check(read.document) ? [] : (check.errors ?? [])) {
    if (WRAPPER_KEYWORDS.has(issue.keyword)) continue;
    const message =
      issue.keyword === "enum" ? enumMessage(issue) : (issue.message ?? "");
    const line = `${pointerPath(issue.instancePath)}: ${issue.keyword}: ${message}`;
    const members = found.get(line) ?? [];
    found.set(line, members);
    const member = issue.params?.["additionalProperty"];
    if (issue.keyword === "additionalProperties" && typeof member === "string")
      members.push(plainOrQuoted(member));
  }
  const lines = new Set(
    [...found].map(([line, members]) =>
      members.length > 0 ? `${line}: ${members.join(", ")}` : line,
    ),
  );
  if (strict)
    for (const issue of gearRegistryIssues(
      read.document,
      require("@coffeejson/core/registries/gear.json") as GearRegistry,
    ))
      lines.add(`${issue.path}: registry: ${issue.message}`);
  const issues = [...lines];
  for (const line of issues) io.out(line);
  for (const { path, message } of documentWarnings(read.document))
    io.err(`${file}: warning: ${oneLine(`${path}: ${message}`)}`);
  if (issues.length > 0) {
    io.err(`${file}: ${issues.length} issue(s)`);
    return 1;
  }
  io.out(`${file}: valid`);
  return 0;
}

function decode(io: Io, input: string): number {
  const result = HAS_SCHEME.test(input)
    ? decodeScanned(input)
    : decodePayload(input);
  if (!result.ok) return reportDecodeError(io, result);
  io.out(JSON.stringify(result.document, null, 2));
  return 0;
}

function withoutNullMembers(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutNullMembers);
  if (value !== null && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, withoutNullMembers(v)]),
    );
  return value;
}

function base64url(bytes: Uint8Array): string {
  return Buffer.from(bytes)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export function payloadFor(doc: unknown, compress: boolean): string {
  const plain = encodePayload(withoutNullMembers(doc));
  const json = Buffer.from(plain, "base64url");
  if (json.length > MAX_PAYLOAD_BYTES)
    throw new Error(
      `the document is ${json.length} bytes of JSON; a share payload carries at most ${MAX_PAYLOAD_BYTES}`,
    );
  return compress ? base64url(deflateSync(json, { level: 9 })) : plain;
}

function encode(
  io: Io,
  file: string,
  options: { compress: boolean; url: boolean; host: string },
): number {
  const read = readDocument(io, file);
  if (!read.ok) return reportDecodeError(io, read);
  const payload = payloadFor(read.document, options.compress);
  io.out(options.url ? `https://${options.host}/r?d=${payload}` : payload);
  return 0;
}

function parseMany(args: string[], booleans: string[], strings: string[] = []) {
  const options: Record<string, { type: "boolean" | "string" }> = {};
  for (const name of booleans) options[name] = { type: "boolean" };
  for (const name of strings) options[name] = { type: "string" };
  try {
    const { values, positionals } = parseArgs({
      args,
      options,
      allowPositionals: true,
    });
    return { values, positionals };
  } catch (e) {
    throw new UsageError((e as Error).message);
  }
}

function parse(args: string[], booleans: string[], strings: string[] = []) {
  const { values, positionals } = parseMany(args, booleans, strings);
  if (positionals.length !== 1)
    throw new UsageError("expected exactly one argument");
  return { values, arg: positionals[0] as string };
}

export function run(argv: string[], io: Io = defaultIo): number {
  const [command, ...rest] = argv;
  try {
    switch (command) {
      case "validate": {
        const { values, positionals } = parseMany(rest, ["strict"]);
        if (positionals.length === 0)
          throw new UsageError("expected at least one file");
        return validateAll(io, positionals, values.strict === true);
      }
      case "decode":
        return decode(io, parse(rest, []).arg);
      case "encode": {
        const { values, arg } = parse(rest, ["compress", "url"], ["host"]);
        return encode(io, arg, {
          compress: values.compress === true,
          url: values.url === true,
          host:
            typeof values.host === "string" ? values.host : "coffeejson.org",
        });
      }
      case "-h":
      case "--help":
        io.out(USAGE);
        return 0;
      default:
        throw new UsageError(
          command === undefined
            ? "a command is required"
            : `unknown command ${JSON.stringify(command)}`,
        );
    }
  } catch (e) {
    if (e instanceof UsageError) {
      io.err(USAGE);
      io.err(`coffeejson: error: ${e.message}`);
      return 2;
    }
    io.err(`error: ${(e as Error).message}`);
    return 1;
  }
}
