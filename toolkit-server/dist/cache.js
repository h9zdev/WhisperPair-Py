"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.Cache = void 0;
const logger_1 = __importDefault(require("./logger"));
const promises_1 = __importDefault(require("fs/promises"));
const path_1 = require("path");
/** A key value cache. */
class Cache {
    /** Name of the cache. */
    name;
    /** Path where the cache should be stored. */
    path;
    /** An internal map representing the cache. */
    map;
    constructor(name, path, map) {
        this.name = name;
        this.path = path;
        this.map = map;
    }
    /** Open a cache by reading it from the filesystem. */
    static async open(name) {
        const path = (0, path_1.join)(process.env.CACHE_PATH ?? ".", `${name}.json`);
        try {
            const contents = await promises_1.default.readFile(path);
            const data = await JSON.parse(contents.toString());
            const map = new Map(Object.entries(data));
            return new this(name, path, map);
        }
        catch {
            return new this(name, path, new Map());
        }
    }
    /** Save a cache to the filesystem. */
    save() {
        promises_1.default.writeFile(this.path, JSON.stringify(Object.fromEntries(this.map))).catch((error) => {
            logger_1.default.error(error, `Failed to save the ${this.name} cache`);
        });
    }
    /** Get the value of a key. */
    get(key) {
        return this.map.get(key);
    }
    /** Set the value of a key. */
    set(key, value) {
        this.map.set(key, value);
        this.save();
    }
}
exports.Cache = Cache;
//# sourceMappingURL=cache.js.map