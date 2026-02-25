# zpk1

Strict parser / validator / packer for the **ZPK1** packed payload protocol.

ZPK1 is a deterministic, pipe-delimited, human-readable format for pre-hashed payloads intended for timestamping or attestation without transmitting raw data.

This package is intentionally:
- minimal
- strict
- dependency-free
- non-normalizing (no “helpful” corrections)

## Install

```bash
npm i zpk1