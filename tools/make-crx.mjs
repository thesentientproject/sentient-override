#!/usr/bin/env node
// Pack a zip into a CRX3 file the way Chromium's components/crx_file/crx_creator.cc does:
//   "Cr24" | u32le(3) | u32le(header_len) | CrxFileHeader | zip
//   proof = RSA PKCS#1 v1.5 / SHA-256 over "CRX3 SignedData\0" + u32le(len) + SignedData + zip
//   crx_id = sha256(DER SubjectPublicKeyInfo)[:16]  (first 128 bits, per crx3.proto)
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const [zipPath, crxPath, keyPath] = process.argv.slice(2);
if (!zipPath || !crxPath || !keyPath) {
  console.error("usage: make-crx.mjs <zip> <out.crx> <key.pem>");
  process.exit(2);
}

// Reuse the signing key so the extension id stays stable across rebuilds.
let privateKey;
if (existsSync(keyPath)) {
  privateKey = createPrivateKey(readFileSync(keyPath, "utf8"));
} else {
  privateKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
  writeFileSync(keyPath, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
}
const spki = createPublicKey(privateKey).export({ type: "spki", format: "der" });

const varint = (n) => {
  const b = [];
  do {
    let v = n & 0x7f;
    n >>>= 7;
    if (n) v |= 0x80;
    b.push(v);
  } while (n);
  return Buffer.from(b);
};
const field = (no, payload) => Buffer.concat([varint((no << 3) | 2), varint(payload.length), payload]);

const crxId = createHash("sha256").update(spki).digest().subarray(0, 16);
const signedHeader = field(1, crxId); // SignedData { crx_id = 1 }

const zip = readFileSync(zipPath);
const sizeOctets = Buffer.alloc(4);
sizeOctets.writeUInt32LE(signedHeader.length);
const signedInput = Buffer.concat([Buffer.from("CRX3 SignedData\0", "latin1"), sizeOctets, signedHeader, zip]);
const signature = sign("sha256", signedInput, privateKey);

const proof = Buffer.concat([field(1, spki), field(2, signature)]);
const header = Buffer.concat([field(2, proof), field(10000, signedHeader)]);

// Self-check: proof verifies against the public key and the file frame is consistent.
if (!verify("sha256", signedInput, createPublicKey(privateKey), signature)) {
  console.error("self-check failed: signature does not verify");
  process.exit(1);
}
const headerSize = Buffer.alloc(4);
headerSize.writeUInt32LE(header.length);
const out = Buffer.concat([Buffer.from("Cr24"), Buffer.from([3, 0, 0, 0]), headerSize, header, zip]);
if (out.subarray(0, 4).toString("latin1") !== "Cr24" || out.readUInt32LE(4) !== 3 ||
    out.length !== 12 + header.length + zip.length) {
  console.error("self-check failed: bad CRX frame");
  process.exit(1);
}
writeFileSync(crxPath, out);

const extId = Buffer.from(crxId).toString("hex").replace(/[0-9a-f]/g, (c) => "abcdefghijklmnop"[parseInt(c, 16)]);
console.log(`Built ${crxPath} (${out.length} bytes, id ${extId})`);
