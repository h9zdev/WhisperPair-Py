import crypto from "crypto";
/** Generates an encrypted key based pairing message. */
export declare function generateKeyBasedPairingMessage(address: string, publicKey: Buffer): {
    payload: Buffer<ArrayBuffer>;
    cipher: crypto.Cipheriv;
    decipher: crypto.Decipheriv;
};
/** Generates pairing messages using an invalid curve. */
export declare function generatePossibleInvalidKeyBasedPairingMessages(address: string): {
    payload: Buffer<ArrayBuffer>;
    cipher: crypto.Cipheriv;
    decipher: crypto.Decipheriv;
}[];
/** Generates an encrypted passkey message. */
export declare function generatePasskeyMessage(cipher: crypto.Cipheriv, passkey: number): Promise<NonSharedBuffer>;
declare const protocol: {
    generateKeyBasedPairingMessage: typeof generateKeyBasedPairingMessage;
    generatePasskeyMessage: typeof generatePasskeyMessage;
    generatePossibleInvalidKeyBasedPairingMessages: typeof generatePossibleInvalidKeyBasedPairingMessages;
};
export default protocol;
//# sourceMappingURL=protocol.d.ts.map