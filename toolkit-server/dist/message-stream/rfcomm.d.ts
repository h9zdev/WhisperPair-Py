/** Opens an RFCOMM socket to an address, given a channel number. */
export declare function open(address: string, channel: number): Promise<string>;
/** Attempts to find a Fast Pair RFCOMM channel. */
export declare function findFastPairRFCOMMChannel(address: string): Promise<number>;
declare const rfcomm: {
    findFastPairRFCOMMChannel: typeof findFastPairRFCOMMChannel;
    open: typeof open;
};
export default rfcomm;
//# sourceMappingURL=rfcomm.d.ts.map