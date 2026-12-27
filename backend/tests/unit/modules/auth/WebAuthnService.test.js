import crypto from "node:crypto";
import {
  verifyRegistration,
  verifyAssertion,
  base64url,
} from "../../../../src/modules/auth/infrastructure/security/WebAuthnService.js";

const RP_ID = "localhost";
const ORIGINS = ["http://localhost:5173"];
const CHALLENGE = base64url.encode(crypto.randomBytes(32));

/** Test için elle CBOR kodlu ES256 COSE anahtarı üret. */
const coseKeyBytes = (jwk) => {
  const x = base64url.decode(jwk.x);
  const y = base64url.decode(jwk.y);
  return Buffer.concat([
    Buffer.from([0xa5, 0x01, 0x02, 0x03, 0x26, 0x20, 0x01, 0x21, 0x58, 0x20]),
    x,
    Buffer.from([0x22, 0x58, 0x20]),
    y,
  ]);
};

const buildAttestationObject = (authData) => {
  const fmt = Buffer.from("none");
  const key = Buffer.from("fmt");
  const authDataKey = Buffer.from("authData");
  const attStmtKey = Buffer.from("attStmt");

  return Buffer.concat([
    Buffer.from([0xa3]), // map(3)
    Buffer.from([0x63]), key, // text(3) "fmt"
    Buffer.from([0x64]), fmt, // text(4) "none"
    Buffer.from([0x68]), authDataKey, // text(8) "authData"
    Buffer.from([0x58, authData.length]), authData, // bytes(1-byte len)
    Buffer.from([0x67]), attStmtKey, // text(7) "attStmt"
    Buffer.from([0xa0]), // map(0)
  ]);
};

const buildClientData = (type) =>
  Buffer.from(
    JSON.stringify({ type, origin: ORIGINS[0], challenge: CHALLENGE }),
    "utf8"
  );

const makeCredential = () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const jwk = publicKey.export({ format: "jwk" });

  const rpIdHash = crypto.createHash("sha256").update(RP_ID).digest();
  const credId = crypto.randomBytes(16);
  const flags = 0x45; // UP | UV | AT
  const counter = Buffer.from([0, 0, 0, 0]);

  const authData = Buffer.concat([
    rpIdHash,
    Buffer.from([flags]),
    counter,
    crypto.randomBytes(16), // aaguid
    Buffer.from([0x00, credId.length]), // credIdLen (2 byte BE)
    credId,
    coseKeyBytes(jwk),
  ]);

  const clientDataJSON = buildClientData("webauthn.create");
  const attestationObject = buildAttestationObject(authData);

  return {
    privateKey,
    jwk,
    credId,
    credential: {
      id: base64url.encode(credId),
      response: {
        attestationObject: base64url.encode(attestationObject),
        clientDataJSON: base64url.encode(clientDataJSON),
      },
    },
  };
};

const makeAssertion = ({ privateKey, credId, counter }) => {
  const rpIdHash = crypto.createHash("sha256").update(RP_ID).digest();
  const authData = Buffer.concat([
    rpIdHash,
    Buffer.from([0x05]), // UP | UV
    Buffer.from([(counter >>> 24) & 0xff, (counter >>> 16) & 0xff, (counter >>> 8) & 0xff, counter & 0xff]),
  ]);
  const clientDataJSON = buildClientData("webauthn.get");
  const clientHash = crypto.createHash("sha256").update(clientDataJSON).digest();

  const signature = crypto.sign(
    "sha256",
    Buffer.concat([authData, clientHash]),
    privateKey
  );

  return {
    id: base64url.encode(credId),
    response: {
      authenticatorData: base64url.encode(authData),
      clientDataJSON: base64url.encode(clientDataJSON),
      signature: base64url.encode(signature),
    },
  };
};

describe("WebAuthnService (bağımlılıksız passkey doğrulama)", () => {
  it("should verify a synthetic ES256 registration and assertion end-to-end", () => {
    const { credential, privateKey, jwk, credId } = makeCredential();

    // Kayıt: CBOR → COSE → JWK çıkarımı + challenge/origin/rpIdHash kontrolleri
    const registered = verifyRegistration({
      credential,
      expectedChallenge: CHALLENGE,
      rpId: RP_ID,
      origins: ORIGINS,
    });

    expect(registered.credentialId).toBe(base64url.encode(credId));
    const storedJwk = JSON.parse(registered.publicKeyJwk);
    expect(storedJwk.kty).toBe("EC");
    expect(storedJwk.crv).toBe("P-256");
    expect(storedJwk.x).toBe(jwk.x);
    expect(storedJwk.y).toBe(jwk.y);

    // Assertion: imza doğrulaması + sayaç ilerlemesi
    const stored = [
      { credentialId: registered.credentialId, publicKeyJwk: registered.publicKeyJwk, counter: 0 },
    ];
    const assertion = makeAssertion({ privateKey, credId, counter: 42 });

    const result = verifyAssertion({
      credential: assertion,
      expectedChallenge: CHALLENGE,
      storedCredentials: stored,
      rpId: RP_ID,
      origins: ORIGINS,
    });

    expect(result.credentialId).toBe(base64url.encode(credId));
    expect(result.counter).toBe(42);
  });

  it("should reject a signature made with a different key", () => {
    const { credential, credId } = makeCredential();
    const registered = verifyRegistration({
      credential,
      expectedChallenge: CHALLENGE,
      rpId: RP_ID,
      origins: ORIGINS,
    });

    // Farklı bir anahtarla imzalanmış assertion
    const attacker = makeCredential();
    const assertion = makeAssertion({
      privateKey: attacker.privateKey,
      credId,
      counter: 1,
    });

    expect(() =>
      verifyAssertion({
        credential: assertion,
        expectedChallenge: CHALLENGE,
        storedCredentials: [
          { credentialId: registered.credentialId, publicKeyJwk: registered.publicKeyJwk, counter: 0 },
        ],
        rpId: RP_ID,
        origins: ORIGINS,
      })
    ).toThrow("imzası geçersiz");
  });

  it("should reject a stale counter (clone detection)", () => {
    const { credential, privateKey, credId } = makeCredential();
    const registered = verifyRegistration({
      credential,
      expectedChallenge: CHALLENGE,
      rpId: RP_ID,
      origins: ORIGINS,
    });

    const stale = makeAssertion({ privateKey, credId, counter: 5 });

    expect(() =>
      verifyAssertion({
        credential: stale,
        expectedChallenge: CHALLENGE,
        storedCredentials: [
          { credentialId: registered.credentialId, publicKeyJwk: registered.publicKeyJwk, counter: 42 },
        ],
        rpId: RP_ID,
        origins: ORIGINS,
      })
    ).toThrow("sayacı");
  });

  it("should reject a mismatched challenge (replay)", () => {
    const { credential } = makeCredential();

    expect(() =>
      verifyRegistration({
        credential,
        expectedChallenge: base64url.encode(crypto.randomBytes(32)),
        rpId: RP_ID,
        origins: ORIGINS,
      })
    ).toThrow("Challenge");
  });

  it("should reject an origin outside the allowlist", () => {
    const { credential } = makeCredential();

    expect(() =>
      verifyRegistration({
        credential,
        expectedChallenge: CHALLENGE,
        rpId: RP_ID,
        origins: ["https://example.com"],
      })
    ).toThrow("origin");
  });
});
