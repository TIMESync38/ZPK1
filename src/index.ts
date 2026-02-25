export type ZPK1Canon = "utf8_exact" | "json_sorted_compact" | "bytes_b64";
export type ZPK1Algo = "blake3" | "sha256";

export type ZPK1Parsed = {
  version: "ZPK1";
  canon: ZPK1Canon;
  algo: ZPK1Algo;
  digest: string; // 64 lowercase hex chars
  tag?: string;
};

export type ZPK1ErrorCode =
  | "ZPK1_BAD_PREFIX"
  | "ZPK1_WHITESPACE"
  | "ZPK1_BAD_ORDER"
  | "ZPK1_MISSING_FIELD"
  | "ZPK1_EXTRA_FIELD"
  | "ZPK1_BAD_KV"
  | "ZPK1_BAD_CANON"
  | "ZPK1_BAD_ALGO"
  | "ZPK1_BAD_DIGEST"
  | "ZPK1_BAD_TAG";

export class ZPK1Error extends Error {
  code: ZPK1ErrorCode;
  details?: Record<string, unknown>;
  constructor(code: ZPK1ErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = "ZPK1Error";
    this.code = code;
    this.details = details;
  }
}

const ALLOWED_CANON: ReadonlySet<string> = new Set(["utf8_exact", "json_sorted_compact", "bytes_b64"]);
const ALLOWED_ALGO: ReadonlySet<string> = new Set(["blake3", "sha256"]);

const HEX64 = /^[0-9a-f]{64}$/;

function hasWhitespace(s: string): boolean {
  // Disallow any whitespace anywhere
  return /\s/.test(s);
}

function parseKV(part: string): { key: string; value: string } {
  const idx = part.indexOf("=");
  if (idx <= 0 || idx === part.length - 1) {
    throw new ZPK1Error("ZPK1_BAD_KV", "Malformed key/value field (expected key=value).", { part });
  }
  const key = part.slice(0, idx);
  const value = part.slice(idx + 1);
  return { key, value };
}

export function parse(zpk: string): ZPK1Parsed {
  if (typeof zpk !== "string") {
    throw new ZPK1Error("ZPK1_BAD_PREFIX", "Input must be a string.");
  }
  if (hasWhitespace(zpk)) {
    throw new ZPK1Error("ZPK1_WHITESPACE", "Whitespace is not permitted in ZPK1.");
  }

  const parts = zpk.split("|");
  if (parts.length < 4) {
    throw new ZPK1Error("ZPK1_MISSING_FIELD", "ZPK1 requires at least 4 pipe-delimited parts.");
  }

  const prefix = parts[0];
  if (prefix !== "ZPK1") {
    throw new ZPK1Error("ZPK1_BAD_PREFIX", "ZPK1 must begin with literal prefix 'ZPK1'.", { prefix });
  }

  // Allowed field sequences:
  // ZPK1|canon=...|algo=...|digest=...
  // ZPK1|canon=...|algo=...|tag=...|digest=...
  const kvs = parts.slice(1).map(parseKV);

  // Enforce exact keys and order
  const keys = kvs.map(k => k.key);
  const hasTag = keys.includes("tag");

  const expected = hasTag
    ? ["canon", "algo", "tag", "digest"]
    : ["canon", "algo", "digest"];

  // No extra fields allowed
  if (keys.length !== expected.length) {
    throw new ZPK1Error("ZPK1_EXTRA_FIELD", "Unexpected number of fields.", { keys, expected });
  }
  for (let i = 0; i < expected.length; i++) {
    if (keys[i] !== expected[i]) {
      throw new ZPK1Error("ZPK1_BAD_ORDER", "Fields must appear in strict order.", { keys, expected });
    }
  }

  const canon = kvs[0].value;
  const algo = kvs[1].value;

  if (!ALLOWED_CANON.has(canon)) {
    throw new ZPK1Error("ZPK1_BAD_CANON", "Unsupported canon value.", { canon });
  }
  if (!ALLOWED_ALGO.has(algo)) {
    throw new ZPK1Error("ZPK1_BAD_ALGO", "Unsupported algo value.", { algo });
  }

  let tag: string | undefined;
  let digest: string;

  if (hasTag) {
    tag = kvs[2].value;
    digest = kvs[3].value;

    if (!tag || tag.length === 0) {
      throw new ZPK1Error("ZPK1_BAD_TAG", "Tag must not be empty.");
    }
    if (tag.includes("|") || tag.includes("=")) {
      throw new ZPK1Error("ZPK1_BAD_TAG", "Tag must not contain '|' or '='.", { tag });
    }
  } else {
    digest = kvs[2].value;
  }

  if (!HEX64.test(digest)) {
    throw new ZPK1Error("ZPK1_BAD_DIGEST", "Digest must be 64 lowercase hex characters.", { digest });
  }

  return {
    version: "ZPK1",
    canon: canon as ZPK1Canon,
    algo: algo as ZPK1Algo,
    digest,
    ...(tag ? { tag } : {}),
  };
}

export function isZPK1(zpk: string): boolean {
  try {
    parse(zpk);
    return true;
  } catch {
    return false;
  }
}

export function assert(zpk: string): ZPK1Parsed {
  return parse(zpk);
}

export function validate(zpk: string):
  | { ok: true; value: ZPK1Parsed }
  | { ok: false; error: ZPK1Error } {
  try {
    return { ok: true, value: parse(zpk) };
  } catch (e: any) {
    return { ok: false, error: e instanceof ZPK1Error ? e : new ZPK1Error("ZPK1_BAD_KV", "Unknown ZPK1 error.") };
  }
}

export function pack(input: { canon: ZPK1Canon; algo: ZPK1Algo; digest: string; tag?: string }): string {
  // Validate using same rules (don’t allow pack to create invalid strings)
  const base = `ZPK1|canon=${input.canon}|algo=${input.algo}`;
  const mid = input.tag !== undefined ? `${base}|tag=${input.tag}|digest=${input.digest}` : `${base}|digest=${input.digest}`;
  // Re-parse to enforce strictness
  parse(mid);
  return mid;
}