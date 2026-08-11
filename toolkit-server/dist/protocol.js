"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateKeyBasedPairingMessage = generateKeyBasedPairingMessage;
exports.generatePossibleInvalidKeyBasedPairingMessages = generatePossibleInvalidKeyBasedPairingMessages;
exports.generatePasskeyMessage = generatePasskeyMessage;
const elliptic_1 = require("elliptic");
const crypto_1 = __importDefault(require("crypto"));
const bn_js_1 = require("bn.js");
/** Removes : from a Bluetooth address. */
function convertAddressToHex(address) {
    return address.replaceAll(":", "").toLowerCase();
}
/** Generates a session key for Fast Pair communication. */
function generateSharedSecret(publicKey) {
    // generate an ephemeral elliptic curve key pair
    const ecdh = crypto_1.default.createECDH("prime256v1");
    ecdh.generateKeys();
    const generatedPublicKey = ecdh.getPublicKey();
    const generatedPrivateKey = ecdh.getPrivateKey();
    const e = new elliptic_1.ec("p256");
    const k1 = e.keyFromPrivate(generatedPrivateKey.toString("hex"), "hex");
    const k2 = e.keyFromPublic("04" + publicKey.toString("hex"), "hex");
    const sharedSecret = Buffer.from(k1.derive(k2.getPublic()).toString("hex"), "hex");
    return {
        secret: crypto_1.default.createHash("sha256").update(sharedSecret).digest().subarray(0, 16),
        generatedPublicKey,
    };
}
/** Generate an invalid shared secret. */
function generateInvalidSharedSecret() {
    // point with order 5
    const fakePublicKey = Buffer.concat([
        Buffer.from([0x04]),
        Buffer.from("b70bf043c144935756f8f4578c369cf960ee510a5a0f90e93a373a21f0d1397f", "hex"),
        Buffer.from("4a2e0ded57a5156bb82eb4314c37fd4155395a7e51988af289cce531b9c17192", "hex"),
    ]);
    // there are a couple of possible messages
    const set = new Set();
    const e = new elliptic_1.ec("p256");
    const seekerKey = e.keyFromPublic(fakePublicKey.toString("hex"), "hex");
    for (let i = 0; i < 5; i++) {
        try {
            const possibleSharedPoint = seekerKey.getPublic().mul(new bn_js_1.BN(i, 10));
            set.add(possibleSharedPoint.getX().toString("hex"));
        }
        catch { }
    }
    const possibleSecrets = Array.from(set.values()).map((secret) => crypto_1.default.createHash("sha256").update(secret).digest().subarray(0, 16));
    return {
        secrets: possibleSecrets,
        generatedPublicKey: fakePublicKey,
    };
}
/** Generates a payload for the initial pairing request. */
function generatePayload(address, secret, generatedPublicKey) {
    const nonce = crypto_1.default.randomBytes(8);
    const rawRequest = Buffer.concat([
        Buffer.from([0x00, 0x00]),
        Buffer.from(convertAddressToHex(address), "hex"),
        nonce,
    ]);
    // cipher configuration
    const cipher = crypto_1.default.createCipheriv("aes-128-ecb", secret, null);
    const decipher = crypto_1.default.createDecipheriv("aes-128-ecb", secret, null);
    cipher.setAutoPadding(false);
    decipher.setAutoPadding(false);
    const encryptedRequest = cipher.update(rawRequest);
    // full payload
    const payload = Buffer.concat([encryptedRequest, generatedPublicKey.subarray(1)]);
    return { payload, cipher, decipher };
}
/** Generates an encrypted key based pairing message. */
function generateKeyBasedPairingMessage(address, publicKey) {
    const { secret, generatedPublicKey } = generateSharedSecret(publicKey);
    return generatePayload(address, secret, generatedPublicKey);
}
/** Generates pairing messages using an invalid curve. */
function generatePossibleInvalidKeyBasedPairingMessages(address) {
    const { secrets, generatedPublicKey } = generateInvalidSharedSecret();
    return secrets.map((secret) => generatePayload(address, secret, generatedPublicKey));
}
/** Generates an encrypted passkey message. */
async function generatePasskeyMessage(cipher, passkey) {
    const passkeyBuffer = Buffer.alloc(3);
    passkeyBuffer.writeUIntBE(passkey, 0, 3);
    const plaintext = Buffer.concat([Buffer.from([0x02]), passkeyBuffer, crypto_1.default.randomBytes(12)]);
    return cipher.update(plaintext);
}
const protocol = {
    generateKeyBasedPairingMessage,
    generatePasskeyMessage,
    generatePossibleInvalidKeyBasedPairingMessages,
};
exports.default = protocol;
//# sourceMappingURL=protocol.js.map