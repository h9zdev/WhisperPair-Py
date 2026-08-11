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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const socket_io_1 = require("socket.io");
const express_1 = __importDefault(require("express"));
const node_http_1 = __importDefault(require("node:http"));
const utils_1 = __importStar(require("./utils"));
const device_manager_1 = require("./device-manager");
const model_id_resolver_1 = require("./model-id-resolver");
const dbus_next_1 = require("dbus-next");
const task_1 = require("./task");
const logger_1 = __importDefault(require("./logger"));
// express and socket.io setup
const app = (0, express_1.default)();
const server = node_http_1.default.createServer(app);
const io = new socket_io_1.Server(server);
/** Set of connected clients. */
const sockets = new Set();
/** Close server. */
async function close() {
    logger_1.default.info("Shutting down...");
    // close server as promise because it won't resolve until all connections are closed
    const promise = new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    server.closeAllConnections();
    io.close();
    promise.catch((e) => logger_1.default.error(e, "Failed to close server"));
    process.exit();
}
/** Start server. */
async function main() {
    logger_1.default.info("Starting server...");
    let majorVersion = Number(process.versions.node.split(".")[0]);
    if (Number.isNaN(majorVersion)) {
        logger_1.default.warn("Could not determine server Node.js version. Please ensure you are using a supported engine.");
    }
    else if (majorVersion < 24) {
        logger_1.default.warn(`The server is running on an outdated Node.js engine (${process.version}). You may encounter crashes, we recommend using Node.js v24 LTS instead.`);
    }
    const manager = await device_manager_1.LinuxDeviceManager.create();
    await manager.startDiscovery();
    const taskManager = new task_1.TaskManager(sockets);
    /** Get all the nearby devices. */
    app.get("/devices", async (req, res) => {
        res.json(manager.devices());
    });
    app.post("/reset", async (req, res) => {
        await taskManager.run(async () => {
            try {
                await manager.reset();
            }
            catch { }
            await (0, utils_1.exec)(`hciconfig hci0 down`);
            await (0, utils_1.exec)(`hciconfig hci0 reset`);
            await (0, utils_1.exec)(`hciconfig hci0 up`);
            await (0, utils_1.exec)(`systemctl restart bluetooth`);
            while (true) {
                try {
                    await manager.startDiscovery();
                    break;
                }
                catch (e) {
                    if (e instanceof dbus_next_1.DBusError) {
                        await new Promise((resolve) => setTimeout(resolve, 500));
                    }
                    else {
                        logger_1.default.error(e, "Unexpected error while resetting Bluetooth adapter");
                        throw e;
                    }
                }
            }
        }, {
            name: "Resetting adapter",
            description: `Resetting the Bluetooth adapter...`,
            cancellable: false,
        });
        res.status(200).end();
    });
    /** Listen for new socket.io connections. */
    io.on("connection", async (socket) => {
        sockets.add(socket);
        // logger function for attack progress
        const log = (message) => socket.emit("attackProgress", { timestamp: Date.now(), message });
        socket.on("cancelCurrentTask", (0, utils_1.wrapSocketHandler)(async () => {
            await taskManager.cancelCurrentTask(15000);
        }));
        /** Get the model data given a model ID. */
        socket.on("modelData", (0, utils_1.wrapSocketHandler)((id) => (0, model_id_resolver_1.getDeviceInfo)(id)));
        /** Connect to a device given its address. */
        socket.on("connectToDevice", (0, utils_1.wrapSocketHandler)(async (address) => {
            const device = manager.deviceMap.getByAddress(address);
            if (!device)
                throw new Error("Unknown device");
            await taskManager.run((a) => device.connect(a?.signal), {
                name: "Connecting",
                description: `Connecting to device ${address}...`,
                timeout: 10000,
                cancellable: true,
            });
        }));
        /** Disconnect from a device given its address. */
        socket.on("disconnectFromDevice", (0, utils_1.wrapSocketHandler)(async (address) => {
            const device = manager.deviceMap.getByAddress(address);
            if (!device)
                throw new Error("Unknown device");
            return await taskManager.run(() => device.disconnect(), {
                name: "Disconnecting",
                description: `Disconnecting from device ${address}...`,
                cancellable: false,
            });
        }));
        /** Read the Model ID of a device. */
        socket.on("readModelId", (0, utils_1.wrapSocketHandler)(async (address) => {
            const device = manager.deviceMap.getByAddress(address);
            if (!device)
                throw new Error("Unknown device");
            return await taskManager.run(async (controller) => {
                const signal = controller?.signal;
                const fastPairService = await device.getFastPairService();
                signal?.throwIfAborted();
                const modelId = await fastPairService.readModelIdCharacteristic();
                signal?.throwIfAborted();
                const model = await (0, model_id_resolver_1.getDeviceInfo)(modelId);
                return { modelId, model };
            }, {
                name: "Reading Model ID",
                description: `Reading Model ID of ${address}...`,
                timeout: 10000,
                cancellable: true,
            });
        }));
        /** Save the model ID for a device. */
        socket.on("saveModelId", (0, utils_1.wrapSocketHandler)(async (address, modelId) => {
            const device = manager.deviceMap.getByAddress(address);
            if (!device)
                throw new Error("Unknown device");
            device.saveModelId(modelId);
        }));
        /** Perform an attack on a device. */
        socket.on("attack", (0, utils_1.wrapSocketHandler)(async (address, attack, reconnect, options) => {
            const device = manager.deviceMap.getByAddress(address);
            if (!device)
                throw new Error("Unknown device");
            const attackText = attack == "pairingStatePredicate"
                ? "pairing state predicate"
                : attack == "nonceReuse"
                    ? "nonce reuse"
                    : "invalid curve";
            const start = performance.now();
            return await taskManager.run(async (controller) => {
                const signal = controller?.signal;
                if (reconnect || !device.connected) {
                    if (device.connected) {
                        log("disconnecting...");
                        await device.disconnect();
                    }
                    signal.throwIfAborted();
                    log("connecting...");
                    const timeout = setTimeout(() => log("Connection is taking long, the address of the target device might have rotated. You might have to cancel the attack and retry."), 7500);
                    await device.connect(signal);
                    clearTimeout(timeout);
                    log("connected!");
                }
                signal.throwIfAborted();
                // create a fast pair service
                const service = await device.getFastPairService();
                signal.throwIfAborted();
                // start the requested attack
                if (attack == "pairingStatePredicate") {
                    await service.testPairingStatePredicate(options, log, signal);
                }
                else if (attack == "nonceReuse") {
                    await service.testNonceReuse(log, signal);
                }
                else if (attack == "invalidCurve") {
                    await service.testInvalidCurve(log, signal);
                }
                else {
                    throw new Error("Unknown attack type");
                }
                const duration = performance.now() - start;
                log(`attack completed in ${duration}ms`);
                return duration;
            }, {
                name: "Running compliance test",
                description: `Running ${attackText} test on device ${device.address}`,
                timeout: 25000,
                cancellable: true,
            });
        }));
        /** Unpair a device. */
        socket.on("unpair", (0, utils_1.wrapSocketHandler)(async (address) => {
            const device = manager.deviceMap.getByAddress(address);
            if (!device)
                throw new Error("Unknown device");
            return await taskManager.run(() => device.unpair(), {
                name: "Unpairing",
                description: `Unpairing from device ${address}...`,
                cancellable: false,
            });
        }));
        /** When a client disconnects. */
        socket.on("disconnect", () => sockets.delete(socket));
        /** Automatically send all nearby devices. */
        socket.emit("devices", manager.devices());
        socket.emit("currentTask", taskManager.currentTask);
    });
    const context = { manager, sockets };
    // forward events emitted by the device manager
    (0, utils_1.forwardEvent)(context, "newDevice");
    (0, utils_1.forwardEvent)(context, "deviceUpdated");
    (0, utils_1.forwardEvent)(context, "deviceRemoved");
    (0, utils_1.forwardEvent)(context, "deviceRssiUpdated", (device) => [device.address, device.rssi]);
    (0, utils_1.forwardEvent)(context, "clear");
    // start listening
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(process.env.PORT || 8000, resolve);
    });
    process.on("SIGINT", close);
    logger_1.default.info("Server started");
}
// log fatal errors
function onError(err) {
    logger_1.default.fatal({ err }, "A fatal error has occurred");
    process.exit(1);
}
process.on("uncaughtException", onError);
process.on("unhandledRejection", onError);
// required tools
const requirements = [
    ["hcitool", "Connecting to a device or performing attacks may not be possible."],
    ["l2ping", "Completing a pairing may not be reliable."],
    ["rfkill", "If the Bluetooth adapter is turned off, the server will fail to start."],
    ["hciconfig", "Automatically resetting the Bluetooth adapter may not work."],
    ["systemctl", "Automatically resetting the Bluetooth adapter may not work."],
    ["rfcomm", "Switching back using the Audio Switch extension may not work."],
];
function checkTools() {
    logger_1.default.info("Checking if tools are available in this environment...");
    const unavailableTools = requirements
        .map((data) => [...data, utils_1.default.isToolAvailable(data[0])])
        .filter((data) => !data[2]);
    if (unavailableTools.length == 0) {
        logger_1.default.info("All tools are available!");
    }
    else {
        logger_1.default.info(`Some tools are unavailable:\n${unavailableTools.map((data) => ` * ${data[0]}: ${data[1]}`).join("\n")}`);
    }
}
checkTools();
main();
//# sourceMappingURL=index.js.map