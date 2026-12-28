const encode = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
function decode(s: string, length?: number) {
  if (!/^[\w-]+$/.test(s)) throw Error();
  const data = Uint8Array.from(
    atob(s.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  if ((length && data.length !== length) || encode(data) !== s) throw Error();
  return data;
}
function engine() {
  if (!window.crypto?.subtle)
    throw Error("Encryption requires HTTPS or localhost.");
  return window.crypto.subtle;
}
export async function encryptVaultSecret(plaintext: string) {
  const subtle = engine();
  const key = await subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
  ]);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const server = window.crypto.getRandomValues(new Uint8Array(32));
  const bytes = new TextEncoder().encode(plaintext);
  try {
    if (bytes.length > 38384)
      throw Error("A secret exceeds 38,384 UTF-8 bytes. Shorten the message.");
    const encrypted = await subtle.encrypt({ name: "AES-GCM", iv }, key, bytes);
    const raw = new Uint8Array(await subtle.exportKey("raw", key));
    try {
      return {
        encryptedPayload: encode(new Uint8Array(encrypted)),
        iv: encode(iv),
        serverKeyShare: encode(server),
        recipientKeyShare: encode(raw.map((b, i) => b ^ server[i])),
      };
    } finally {
      raw.fill(0);
    }
  } finally {
    bytes.fill(0);
  }
}
export async function decryptVaultSecret(
  encryptedPayload: string,
  iv: string,
  serverKeyShare: string,
  recipientKeyShare: string,
) {
  const subtle = engine();
  if (!recipientKeyShare)
    throw Error("Paste the private share from the end of your link.");
  const raw = new Uint8Array(32);
  try {
    const a = decode(serverKeyShare, 32),
      b = decode(recipientKeyShare, 32);
    for (let i = 0; i < 32; i++) raw[i] = a[i] ^ b[i];
    const key = await subtle.importKey("raw", raw, "AES-GCM", false, [
      "decrypt",
    ]);
    const bytes = new Uint8Array(
      await subtle.decrypt(
        { name: "AES-GCM", iv: decode(iv, 12) },
        key,
        decode(encryptedPayload),
      ),
    );
    try {
      return new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(
        bytes,
      );
    } finally {
      bytes.fill(0);
    }
  } catch {
    throw Error(
      "Could not decrypt this packet. Check that your private share matches this link.",
    );
  } finally {
    raw.fill(0);
  }
}

// Domain separation keeps practice independent from the vault encryption key.
async function practiceKey(share: string, salt: Uint8Array<ArrayBuffer>) {
  const subtle = engine();
  const material = await subtle.importKey(
    "raw",
    decode(share, 32),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt,
      info: new TextEncoder().encode("PulseProtocol rehearsal v1"),
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
export async function createRehearsal(share: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    proof = crypto.getRandomValues(new Uint8Array(32));
  const cipher = await engine().encrypt(
    { name: "AES-GCM", iv },
    await practiceKey(share, salt),
    proof,
  );
  const digest = await engine().digest(
    "SHA-256",
    new TextEncoder().encode(encode(proof)),
  );
  return {
    rehearsal: [encode(salt), encode(iv), encode(new Uint8Array(cipher))].join(
      ".",
    ),
    proofHash: Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join(""),
  };
}
export async function practiceUnlock(bundle: string, share: string) {
  try {
    const [salt, iv, cipher] = bundle.split(".");
    const key = await practiceKey(share, decode(salt, 16));
    return encode(
      new Uint8Array(
        await engine().decrypt(
          { name: "AES-GCM", iv: decode(iv, 12) },
          key,
          decode(cipher, 48),
        ),
      ),
    );
  } catch {
    throw Error(
      "Practice failed. Reopen the complete private link for this packet.",
    );
  }
}
