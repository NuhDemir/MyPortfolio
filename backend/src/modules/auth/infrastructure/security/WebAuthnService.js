import crypto from "node:crypto";

/**
 * Bağımlılıksız WebAuthn (passkey) doğrulaması — @simplewebauthn paketi
 * kurulamadığı için L3 spec'in sunucu tarafı zorunlu kontrolleri elle uygulanır:
 *
 *  - clientDataJSON: type / origin / challenge eşleşmesi
 *  - authenticatorData: rpIdHash + flags (UP/UV/AT) + counter
 *  - İmza: ES256 (ECDSA P-256, DER) veya RS256 — Node crypto JWK import ile
 *  - Attestation: "none" kabul edilir (kayıt anında yalnız genel anahtar saklanır);
 *    güvenlik iddiası assertion kontrollerinden gelir (challenge + rpId + imza + counter)
 *
 * Konfigürasyon:
 *  - WEBAUTHN_RP_ID (default: FRONTEND_URL hostname'i)
 *  - WEBAUTHN_ORIGINS (default: FRONTEND_URL + http://localhost:5173)
 */

export const getWebAuthnConfig = () => {
  const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
  const rpId =
    process.env.WEBAUTHN_RP_ID || new URL(frontendUrl).hostname;
  const origins = (
    process.env.WEBAUTHN_ORIGINS ||
    `${frontendUrl},http://localhost:5173`
  )
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return { rpId, origins };
};

export const base64url = {
  encode: (buffer) => Buffer.from(buffer).toString("base64url"),
  decode: (value) => Buffer.from(String(value), "base64url"),
};

export const generateWebAuthnChallenge = () =>
  base64url.encode(crypto.randomBytes(32));

// ── Minimal CBOR çözümleyici (definite uzunluklar; tipler 0-5) ────────────
export const cborDecode = (data, offset = 0) => {
  if (offset >= data.length) {
    throw new Error("CBOR: veri bitti");
  }

  const initial = data[offset];
  const major = initial >>> 5;
  const info = initial & 0x1f;
  offset += 1;

  let length;
  if (info < 24) {
    length = info;
  } else if (info === 24) {
    length = data.readUInt8(offset);
    offset += 1;
  } else if (info === 25) {
    length = data.readUInt16BE(offset);
    offset += 2;
  } else if (info === 26) {
    length = data.readUInt32BE(offset);
    offset += 4;
  } else {
    throw new Error("CBOR: desteklenmeyen uzunluk kodlaması");
  }

  if (major === 0) {
    let value = 0;
    for (let i = 0; i < length; i++) value = value * 256 + data[offset + i];
    return { value, offset: offset + length };
  }

  if (major === 1) {
    let value = 0;
    for (let i = 0; i < length; i++) value = value * 256 + data[offset + i];
    return { value: -1 - value, offset: offset + length };
  }

  if (major === 2 || major === 3) {
    const slice = data.subarray(offset, offset + length);
    return {
      value: major === 2 ? Buffer.from(slice) : slice.toString("utf8"),
      offset: offset + length,
    };
  }

  if (major === 4 || major === 5) {
    const isMap = major === 5;
    const result = isMap ? new Map() : [];
    for (let i = 0; i < length; i++) {
      const key = cborDecode(data, offset);
      offset = key.offset;
      const val = cborDecode(data, offset);
      offset = val.offset;
      if (isMap) result.set(key.value, val.value);
      else result.push(val.value);
    }
    return { value: result, offset };
  }

  throw new Error("CBOR: desteklenmeyen tip");
};

// ── authenticatorData çözümleme ─────────────────────────────────────────────
export const parseAuthenticatorData = (authData) => {
  if (authData.length < 37) {
    throw new Error("authenticatorData çok kısa");
  }

  const rpIdHash = authData.subarray(0, 32);
  const flagsByte = authData[32];
  const counter = authData.readUInt32BE(33);

  const parsed = {
    rpIdHash,
    counter,
    flags: {
      up: Boolean(flagsByte & 0x01), // user present
      uv: Boolean(flagsByte & 0x04), // user verified
      at: Boolean(flagsByte & 0x40), // attested credential data var
    },
  };

  if (parsed.flags.at) {
    if (authData.length < 55) {
      throw new Error("attested credential data eksik");
    }
    const credIdLength = authData.readUInt16BE(53);
    if (authData.length < 55 + credIdLength) {
      throw new Error("credentialId alanı eksik");
    }
    parsed.credentialId = authData.subarray(55, 55 + credIdLength);
    const cose = cborDecode(authData, 55 + credIdLength);
    parsed.coseKey = cose.value;
  }

  return parsed;
};

/** COSE key → JWK (Node crypto JWK import'u ile doğrulama için). */
export const coseKeyToJwk = (coseKey) => {
  if (!(coseKey instanceof Map)) {
    throw new Error("COSE anahtarı bir map olmalı");
  }

  const kty = coseKey.get(1);
  const alg = coseKey.get(3);

  if (kty === 2 && alg === -7) {
    // EC2 / ES256 (P-256)
    const crv = coseKey.get(-1);
    if (crv !== 1) throw new Error("Yalnız P-256 eğrisi desteklenir");
    return {
      kty: "EC",
      crv: "P-256",
      x: base64url.encode(coseKey.get(-2)),
      y: base64url.encode(coseKey.get(-3)),
      ext: true,
    };
  }

  if (kty === 3 && alg === -257) {
    // RSA / RS256
    return {
      kty: "RSA",
      n: base64url.encode(coseKey.get(-1)),
      e: base64url.encode(coseKey.get(-2)),
      ext: true,
    };
  }

  throw new Error(`Desteklenmeyen COSE algoritması (kty=${kty}, alg=${alg})`);
};

const checkClientData = (clientDataJSON, { expectedType, expectedChallenge, origins }) => {
  const clientData = JSON.parse(clientDataJSON.toString("utf8"));

  if (clientData.type !== expectedType) {
    throw new Error(`clientData.type beklendiği gibi değil (${expectedType}).`);
  }
  if (!origins.includes(clientData.origin)) {
    throw new Error("clientData.origin izinli kaynak listesinde değil.");
  }
  if (clientData.challenge !== expectedChallenge) {
    throw new Error("Challenge eşleşmiyor — istek yeniden oynatılmış olabilir.");
  }

  return clientData;
};

const checkRpIdHash = (authData, rpId) => {
  const expected = crypto.createHash("sha256").update(rpId).digest();
  if (Buffer.compare(authData.rpIdHash, expected) !== 0) {
    throw new Error("rpIdHash eşleşmiyor.");
  }
};

/**
 * Kayıt (attestation) doğrulaması — fmt "none"/"packed" umursamaz; güvenlik
 * iddiası: challenge + origin + rpId + UP/AT flag'leri + geçerli COSE anahtarı.
 * Dönen değer saklanır: credentialId + JWK + counter.
 */
export const verifyRegistration = ({
  credential,
  expectedChallenge,
  rpId,
  origins,
}) => {
  const attestationObject = base64url.decode(credential.response.attestationObject);
  const clientDataJSON = base64url.decode(credential.response.clientDataJSON);

  checkClientData(clientDataJSON, {
    expectedType: "webauthn.create",
    expectedChallenge,
    origins,
  });

  const { value: attestation } = cborDecode(attestationObject);
  const authData = parseAuthenticatorData(attestation.authData);

  checkRpIdHash(authData, rpId);

  if (!authData.flags.up || !authData.flags.at || !authData.credentialId) {
    throw new Error("authenticatorData kayıt bilgisi içermiyor (UP/AT).");
  }

  if (credential.id !== base64url.encode(authData.credentialId)) {
    throw new Error("credentialId alanları eşleşmiyor.");
  }

  return {
    credentialId: credential.id,
    publicKeyJwk: JSON.stringify(coseKeyToJwk(authData.coseKey)),
    counter: authData.counter,
    transports: credential.response.transports ?? [],
  };
};

/**
 * Login (assertion) doğrulaması: imza = ES256/RS256(authData ‖ sha256(clientData)).
 * Counter klon tespiti: yeni counter saklananın ilerisinde olmalı (0 özel durum).
 */
export const verifyAssertion = ({
  credential,
  expectedChallenge,
  storedCredentials,
  rpId,
  origins,
}) => {
  const authDataBuffer = base64url.decode(credential.response.authenticatorData);
  const clientDataJSON = base64url.decode(credential.response.clientDataJSON);
  const signature = base64url.decode(credential.response.signature);

  checkClientData(clientDataJSON, {
    expectedType: "webauthn.get",
    expectedChallenge,
    origins,
  });

  const authData = parseAuthenticatorData(authDataBuffer);
  checkRpIdHash(authData, rpId);

  if (!authData.flags.up) {
    throw new Error("Kullanıcı mevcut değil (UP flag).");
  }

  const stored = storedCredentials.find(
    (item) => item.credentialId === credential.id
  );
  if (!stored) {
    throw new Error("Bu cihaz kayıtlı passkey'ler arasında değil.");
  }

  const publicKey = crypto.createPublicKey({
    key: JSON.parse(stored.publicKeyJwk),
    format: "jwk",
  });

  const clientDataHash = crypto
    .createHash("sha256")
    .update(clientDataJSON)
    .digest();

  const valid = crypto.verify(
    "sha256",
    Buffer.concat([authDataBuffer, clientDataHash]),
    publicKey,
    signature
  );
  if (!valid) {
    throw new Error("Passkey imzası geçersiz.");
  }

  // Klon tespiti: sayaç geri gitti mi? (0 sayaçlı authenticator'lar muaf)
  if (stored.counter > 0 && authData.counter !== 0 && authData.counter <= stored.counter) {
    throw new Error(
      "Passkey sayacı geri gitti — olası klonlanmış authenticator. Passkey'i kaldırıp yeniden ekleyin."
    );
  }

  return { credentialId: stored.credentialId, counter: authData.counter };
};

/** Tarayıcıya verilecek kayıt seçenekleri. */
export const buildRegistrationOptions = ({
  userId,
  username,
  email,
  challenge,
  rpId,
  existingCredentials,
}) => ({
  challenge,
  rp: { name: "MyPortfolio Admin", id: rpId },
  user: {
    id: base64url.encode(String(userId)),
    name: email || username,
    displayName: username,
  },
  pubKeyCredParams: [
    { type: "public-key", alg: -7 },
    { type: "public-key", alg: -257 },
  ],
  timeout: 60000,
  attestation: "none",
  authenticatorSelection: {
    residentKey: "discouraged",
    userVerification: "preferred",
  },
  excludeCredentials: (existingCredentials ?? []).map((item) => ({
    type: "public-key",
    id: item.credentialId,
  })),
});

export default {
  getWebAuthnConfig,
  generateWebAuthnChallenge,
  verifyRegistration,
  verifyAssertion,
  buildRegistrationOptions,
  parseAuthenticatorData,
  cborDecode,
  coseKeyToJwk,
  base64url,
};
