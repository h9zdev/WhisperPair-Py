import { SendableRFCOMMMessage } from "./parser";
/** A message stream session. */
export declare class MessageStreamSession {
    private readonly port;
    private readonly macConfig;
    private hasAudioSwitch;
    private constructor();
    static open(address: string, accountKey: Buffer): Promise<MessageStreamSession>;
    /** Send an RFCOMM message. */
    send(message: SendableRFCOMMMessage): void;
    /** Send an acknowledgement. */
    sendAck(message: SendableRFCOMMMessage): Promise<void>;
    /** Wait for an audio switch capability message. */
    waitForAudioSwitch(signal?: AbortSignal): Promise<boolean>;
    close(): void;
}
//# sourceMappingURL=session.d.ts.map