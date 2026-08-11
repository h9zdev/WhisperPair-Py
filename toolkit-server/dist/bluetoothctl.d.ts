/** Represents a `bluetoothctl` session. */
export declare class BluetoothCtlSession {
    private readonly process;
    private readonly disconnectedAddresses;
    private readonly eventEmitter;
    constructor();
    private waitForAddressDisconnection;
    /** Initiates a pairing with a given address. */
    pair(address: string, signal?: AbortSignal): Promise<number>;
    /** Confirms a pairing. */
    confirm(signal?: AbortSignal): Promise<void>;
    /** Closes the session. */
    close(): void;
}
//# sourceMappingURL=bluetoothctl.d.ts.map