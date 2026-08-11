export interface ObservedDevice {
    name: string;
    imageUrl: string;
    deviceType: string;
    companyName: string;
    displayName: string;
    features: (number | string)[];
    publicKey: string;
    image: string;
}
/** Fetches device information given a model ID. */
export declare function fetchObservedDevice(model_id: number): Promise<ObservedDevice | undefined>;
/** Gets device information given a model ID. */
export declare function getDeviceInfo(modelId: number): Promise<ObservedDevice>;
//# sourceMappingURL=index.d.ts.map