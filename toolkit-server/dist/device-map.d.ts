import type { AbstractDevice } from "./device-manager.js";
export declare class DeviceMap<T extends AbstractDevice> {
    private readonly pathMap;
    private readonly addressMap;
    constructor();
    add(device: T): void;
    getByPath(path: string): T | undefined;
    getByAddress(address: string): T | undefined;
    all(): T[];
    delete(device: T): boolean;
    clear(): void;
}
//# sourceMappingURL=device-map.d.ts.map