import { describe, it, expect } from "vitest";
import { parse, isZPK1, pack, validate } from "../src/index";

const GOOD_DIGEST = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

describe("zpk1-protocol", () => {
  it("parses without tag", () => {
    const z = `ZPK1|canon=utf8_exact|algo=blake3|digest=${GOOD_DIGEST}`;
    const p = parse(z);
    expect(p.version).toBe("ZPK1");
    expect(p.canon).toBe("utf8_exact");
    expect(p.algo).toBe("blake3");
    expect(p.digest).toBe(GOOD_DIGEST);
    expect(p.tag).toBeUndefined();
  });

  it("parses with tag", () => {
    const z = `ZPK1|canon=json_sorted_compact|algo=sha256|tag=invoice:v1|digest=${GOOD_DIGEST}`;
    const p = parse(z);
    expect(p.tag).toBe("invoice:v1");
  });

  it("rejects whitespace anywhere", () => {
    const z = `ZPK1|canon=utf8_exact|algo=blake3|digest=${GOOD_DIGEST} `;
    expect(() => parse(z)).toThrow();
  });

  it("rejects wrong field order", () => {
    const z = `ZPK1|algo=blake3|canon=utf8_exact|digest=${GOOD_DIGEST}`;
    const r = validate(z);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error.code).toBe("ZPK1_BAD_ORDER");
  });

  it("rejects extra fields", () => {
    const z = `ZPK1|canon=utf8_exact|algo=blake3|digest=${GOOD_DIGEST}|x=y`;
    const r = validate(z);
    expect(r.ok).toBe(false);
  });

  it("rejects uppercase hex", () => {
    const bad = GOOD_DIGEST.toUpperCase();
    const z = `ZPK1|canon=utf8_exact|algo=blake3|digest=${bad}`;
    const r = validate(z);
    expect(r.ok).toBe(false);
  });

  it("pack() emits valid zpk1 and round-trips via parse()", () => {
    const z = pack({ canon: "bytes_b64", algo: "sha256", tag: "demo", digest: GOOD_DIGEST });
    expect(isZPK1(z)).toBe(true);
    const p = parse(z);
    expect(p.canon).toBe("bytes_b64");
    expect(p.algo).toBe("sha256");
    expect(p.tag).toBe("demo");
  });

  it("tag cannot contain | or =", () => {
    expect(() => pack({ canon: "utf8_exact", algo: "blake3", tag: "no|pe", digest: GOOD_DIGEST })).toThrow();
    expect(() => pack({ canon: "utf8_exact", algo: "blake3", tag: "no=pe", digest: GOOD_DIGEST })).toThrow();
  });
});