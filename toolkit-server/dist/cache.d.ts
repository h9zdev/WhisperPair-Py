/** A local cache with key value pairs. */
export type LocalCache<K, V> = Cache<K, V> | undefined;
/** A key value cache. */
export declare class Cache<K, V> {
    /** Name of the cache. */
    readonly name: string;
    /** Path where the cache should be stored. */
    readonly path: string;
    /** An internal map representing the cache. */
    private readonly map;
    private constructor();
    /** Open a cache by reading it from the filesystem. */
    static open(name: string): Promise<Cache<any, any>>;
    /** Save a cache to the filesystem. */
    private save;
    /** Get the value of a key. */
    get(key: K): V | undefined;
    /** Set the value of a key. */
    set(key: K, value: V): void;
}
//# sourceMappingURL=cache.d.ts.map