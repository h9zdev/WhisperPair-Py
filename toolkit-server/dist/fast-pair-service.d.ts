import dbus from "dbus-next";
import { LinuxDeviceManager, AbstractDevice, AbstractDeviceManager, LinuxDevice } from "./device-manager";
/**
 * An abstract Fast Pair service that can perform attacks against vulnerable devices.
 */
declare abstract class AbstractFastPairService {
    private manager;
    private device;
    constructor(manager: AbstractDeviceManager, device: AbstractDevice);
    abstract readModelIdCharacteristic(): Promise<number>;
    abstract onKeyBasedPairingNotify(cb: (buffer: Buffer) => any): Promise<() => void>;
    abstract writeKeyBasedPairing(data: Buffer): Promise<void>;
    abstract writePasskey(data: Buffer): Promise<void>;
    abstract writeAccountKey(data: Buffer): Promise<void>;
    /**
     * Tests whether the pairing state predicate is correctly enforced.
     * @param options Attack options.
     * @param log A function that can be used to indicate the progress of the attack.
     */
    testPairingStatePredicate(options: {
        bond: boolean;
        writeAccountKey: boolean;
        switchBack: boolean;
    }, log: (message: string) => void, signal: AbortSignal): Promise<void>;
    /**
     * Tests whether devices correctly reject requests with reused nonces.
     * @param log A function that can be used to indicate the progress of the attack.
     */
    testNonceReuse(log: ((message: string) => void) | undefined, signal: AbortSignal): Promise<string>;
    /**
     * Tests whether devices correctly ignore or reject requests that use a public key on the wrong curve.
     * @param log A function that can be used to indicate the progress of the attack.
     */
    testInvalidCurve(log: ((message: string) => void) | undefined, signal: AbortSignal): Promise<void>;
}
/**
 * Implementation of the Fast Pair service for Linux hosts.
 */
declare class LinuxFastPairService extends AbstractFastPairService {
    private modelIdProxy;
    private keyBasedPairingProxy;
    private passkeyProxy;
    private accountKeyProxy;
    constructor(modelIdProxy: dbus.ProxyObject | undefined, keyBasedPairingProxy: dbus.ProxyObject, passkeyProxy: dbus.ProxyObject, accountKeyProxy: dbus.ProxyObject, device: LinuxDevice, manager: LinuxDeviceManager);
    /**
     * Creates a new Fast Pair service from the service's D-Bus path.
     * @param path The service's D-Bus path.
     * @param objectManager The object manager of the device.
     * @param bus The main message bus.
     * @param device The device.
     * @param manager The device manager.
     * @returns
     */
    static fromPath(path: string, objectManager: dbus.ClientInterface, bus: dbus.MessageBus, device: LinuxDevice, manager: LinuxDeviceManager): Promise<LinuxFastPairService>;
    /**
     * Reads the model ID from its characteristic.
     * @returns The model ID.
     */
    readModelIdCharacteristic(): Promise<number>;
    /**
     * Registers a callback function that is called when the key based pairing characteristic is notified.
     * The handler is automatically cleaned up after the notification is processed.
     * @param cb The callback function.
     * @returns A cleanup function that cleans up the handler before a notification is processed.
     */
    onKeyBasedPairingNotify(cb: (buffer: Buffer) => any): Promise<() => dbus.ClientInterface>;
    /**
     * Writes a message to the key based pairing characteristic.
     * @param data The message payload.
     */
    writeKeyBasedPairing(data: Buffer): Promise<void>;
    /**
     * Writes a message to the passkey characteristic.
     * @param data The message payload.
     */
    writePasskey(data: Buffer): Promise<void>;
    /**
     * Writes a message to the account key characteristic.
     * @param data The message payload.
     */
    writeAccountKey(data: Buffer): Promise<void>;
}
export { LinuxFastPairService as FastPairService };
export default LinuxFastPairService;
//# sourceMappingURL=fast-pair-service.d.ts.map