import { Transform, TransformCallback, TransformOptions } from "node:stream";
/** An RFCOMM Fast Piar message */
declare class RFCOMMMessage {
    readonly group: number;
    readonly code: number;
    constructor(group: number, code: number);
    /** Create a new RFCOMM message given the group, code, and data. */
    static from(group: number, code: number, data: Buffer): void | ModelIDMessage | BLEAddressUpdateMessage | SessionNonceMessage | CurrentFHNEphemeralIdentifierMessage | GetAudioSwitchCapabilityMessage | NotifyConnectionStatusMessage | AckMessage | NakMessage;
}
/** A model ID notification message. */
declare class ModelIDMessage extends RFCOMMMessage {
    readonly modelId: number;
    constructor(modelId: number);
}
/** A BLE address update message. */
declare class BLEAddressUpdateMessage extends RFCOMMMessage {
    readonly address: string;
    constructor(address: string);
    static fromData(data: Buffer): BLEAddressUpdateMessage;
}
/** A session nonce message. */
export declare class SessionNonceMessage extends RFCOMMMessage {
    readonly sessionNonce: Buffer;
    constructor(sessionNonce: Buffer);
}
/** An Find Hub current ephemeral identifier message. */
declare class CurrentFHNEphemeralIdentifierMessage extends RFCOMMMessage {
    readonly currentFHNEphemeralIdentifier: Buffer;
    constructor(currentFHNEphemeralIdentifier: Buffer);
    static fromData(data: Buffer): CurrentFHNEphemeralIdentifierMessage;
}
/** A get audio switch capabilities message. */
export declare class GetAudioSwitchCapabilityMessage extends RFCOMMMessage {
    constructor();
}
/** A notify connection status message. */
export declare class NotifyConnectionStatusMessage extends RFCOMMMessage {
    constructor(activeDeviceFlag: "passiveActiveSameKey" | "active" | "passiveActiveNonAudioSwitch");
    static fromData(data: Buffer): NotifyConnectionStatusMessage;
}
/** A reply. */
export declare class ReplyMessage extends RFCOMMMessage {
    readonly acknowledgedGroup: number;
    readonly acknowledgedCode: number;
    readonly state: Buffer;
    constructor(code: number, acknowledgedGroup: number, acknowledgedCode: number, state: Buffer);
}
/** An acknowledgement message. */
export declare class AckMessage extends ReplyMessage {
    constructor(acknowledgedGroup: number, acknowledgedCode: number, state: Buffer);
    static fromData(data: Buffer): AckMessage;
}
/** A negative acknowledgement message. */
export declare class NakMessage extends ReplyMessage {
    constructor(acknowledgedGroup: number, acknowledgedCode: number, state: Buffer);
    static fromData(data: Buffer): NakMessage;
}
/** Message Authentication Code configuration */
export interface MACConfig {
    sessionNonce: Buffer;
    accountKey: Buffer;
}
/** A sendable RFCOMM message. */
export declare abstract class SendableRFCOMMMessage extends RFCOMMMessage {
    readonly macConfig?: MACConfig;
    abstract additionalData(): Buffer;
    payload(macConfig?: MACConfig): Buffer<ArrayBuffer>;
}
/** A notify audio switch capability message that can be sent by the seeker. */
export declare class NotifyAudioSwitchCapabilityFromSeekerMessage extends SendableRFCOMMMessage {
    constructor();
    additionalData(): Buffer;
}
/** A switch back audio switch message. */
export declare class SwitchBackAudioSwitchMessage extends SendableRFCOMMMessage {
    constructor();
    additionalData(): Buffer;
}
/** A parser for Fast Pair RFCOMM messages. */
export declare class FastPairRFCOMMParser extends Transform {
    private buffer;
    constructor(opts?: TransformOptions);
    _transform(chunk: Buffer, encoding: BufferEncoding, callback: TransformCallback): void;
    readMessages(): void;
}
export {};
//# sourceMappingURL=parser.d.ts.map