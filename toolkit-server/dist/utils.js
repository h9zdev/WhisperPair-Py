"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.exec = exports.Timeout = void 0;
exports.awaitWithTimeout = awaitWithTimeout;
exports.xor = xor;
exports.wrapSocketHandler = wrapSocketHandler;
exports.forwardEvent = forwardEvent;
const node_util_1 = require("node:util");
const childProcess = __importStar(require("node:child_process"));
/** A timeout error. */
class Timeout extends Error {
    constructor() {
        super("Timeout");
    }
}
exports.Timeout = Timeout;
/** Creates a timeout promise. */
function createTimeoutPromise(duration) {
    return new Promise((_, reject) => setTimeout(() => reject(new Timeout()), duration));
}
/** Await a promise with a timeout. */
function awaitWithTimeout(promise, duration) {
    return Promise.race([promise, createTimeoutPromise(duration)]);
}
/** XOR operation on two buffers. */
function xor(buf1, buf2) {
    if (buf1.length !== buf2.length)
        throw new Error("Buffers should have the same length.");
    return buf1.map((e, i) => e ^ buf2[i]);
}
/** Wraps a socket handler, and automatically returns the result using the provided callback function. */
function wrapSocketHandler(handler) {
    return async (...args) => {
        const params = args.slice(0, -1);
        const callback = args[args.length - 1];
        try {
            const result = await handler(...params);
            callback({ ok: true, result });
        }
        catch (e) {
            if (e instanceof Error) {
                callback({ ok: false, error: e.message });
            }
            else {
                callback({ ok: false, error: typeof e === "string" ? e : "unknown error" });
            }
        }
    };
}
/**
 * Starts forwarding events from the manager to all sockets.
 * @param param0 A context object containing the manager and a set of sockets.
 * @param eventName The name of the event that should be forwarded.
 * @param handler An optional handler that transforms the event arguments.
 */
function forwardEvent({ manager, sockets }, eventName, handler = (...args) => args) {
    // when the manager emits an event
    manager.on(eventName, (...args) => {
        // transform arguments
        const data = handler(...args);
        // send the event to every socket
        sockets.forEach((socket) => socket.emit(eventName, ...data));
    });
}
// promisified exec
const exec = (0, node_util_1.promisify)(childProcess.exec);
exports.exec = exec;
/**
 * Checks whether a tool is available in the current environment.
 * @param tool The tool name.
 * @returns A boolean.
 */
function isToolAvailable(tool) {
    try {
        childProcess.execSync(`which ${tool}`, { stdio: "ignore" });
        return true;
    }
    catch { }
}
const utils = {
    awaitWithTimeout,
    xor,
    Timeout,
    wrapSocketHandler,
    forwardEvent,
    exec,
    isToolAvailable,
};
exports.default = utils;
//# sourceMappingURL=utils.js.map