/**
 * Attempts to open an LE connection to a device.
 * @param address The address of the device.
 */
export declare function createLEConnection(address: string): Promise<void>;
/**
 * Attempts to open an extended LE connection to a device.
 * @param address The address of the device.
 */
export declare function createExtendedLEConnection(address: string): Promise<void>;
/**
 * Determines whether the host supports creating extended LE connections.
 * @returns A boolean or undefined.
 */
export declare function determineExtendedCreateConnectionSupport(): Promise<boolean | undefined>;
declare const hcitool: {
    createLEConnection: typeof createLEConnection;
    createExtendedLEConnection: typeof createExtendedLEConnection;
    determineExtendedCreateConnectionSupport: typeof determineExtendedCreateConnectionSupport;
};
export default hcitool;
//# sourceMappingURL=hcitool.d.ts.map