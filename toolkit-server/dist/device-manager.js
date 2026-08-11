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
exports.LinuxDeviceManager = exports.LinuxDevice = exports.AbstractDeviceManager = exports.AbstractDevice = exports.Service = exports.ServiceData = void 0;
const dbus_next_1 = __importStar(require("dbus-next"));
const node_child_process_1 = __importDefault(require("node:child_process"));
const events_1 = __importDefault(require("events"));
const util_1 = require("util");
const fast_pair_service_1 = require("./fast-pair-service");
const device_map_js_1 = require("./device-map.js");
const constants_1 = __importDefault(require("./constants"));
const hcitool_1 = __importDefault(require("./hcitool"));
const logger_1 = __importDefault(require("./logger"));
const company_ids_json_1 = __importDefault(require("./known-identifiers/company_ids.json"));
const service_uuids_json_1 = __importDefault(require("./known-identifiers/service_uuids.json"));
const serviceUUIDsMap = new Map(service_uuids_json_1.default.map((data) => [data.uuid, data]));
const exec = (0, util_1.promisify)(node_child_process_1.default.exec);
const BLUEZ_DEVICE_NAME = "org.bluez.Device1";
/**
 * Represents service data that is advertised by BLE devices.
 */
class ServiceData {
    map = new Map();
    /** Parses the service data. */
    parseServiceData({ uid, rawValue }) {
        if (uid !== constants_1.default.FAST_PAIR_SERVICE_UUID)
            return rawValue.toString("hex");
        const hex = rawValue.toString("hex");
        if (rawValue.length === 3) {
            return {
                type: "model-id",
                value: Number("0x" + hex),
            };
        }
        else {
            return {
                type: "account-key-list",
                value: hex,
            };
        }
    }
    /** Updates the service data. */
    update(serviceData) {
        if (!serviceData)
            return this.map.clear();
        for (const uid of Object.keys(serviceData.value)) {
            const service = { uid, rawValue: serviceData.value[uid].value };
            this.map.set(uid, service);
        }
    }
    /** Gets the model ID stored in the service data. */
    getModelId() {
        const service = this.map.get(constants_1.default.FAST_PAIR_SERVICE_UUID);
        if (!service || service.rawValue.length !== 3)
            return undefined;
        return Number("0x" + service.rawValue.toString("hex"));
    }
    toJSON() {
        return Array.from(this.map.values(), (s) => ({
            uid: s.uid,
            type: s.uid == constants_1.default.FAST_PAIR_SERVICE_UUID ? "Fast Pair" : "Unknown Service",
            data: this.parseServiceData(s),
        }));
    }
}
exports.ServiceData = ServiceData;
/**
 * Represents a GATT service that is available on a BLE device.
 */
class Service {
    path;
    uid;
    characteristics = new Set();
    constructor(path, uid) {
        this.path = path;
        this.uid = uid;
    }
    toJSON() {
        let meta = {};
        if (this.uid.endsWith("0000-1000-8000-00805f9b34fb")) {
            const data = serviceUUIDsMap.get(this.uid.substring(4, 8).toUpperCase()) ||
                serviceUUIDsMap.get(this.uid);
            if (data)
                meta = { name: data.name };
        }
        if (this.uid == constants_1.default.FAST_PAIR_SERVICE_UUID)
            meta = { name: "Fast Pair" };
        return {
            uid: this.uid,
            characteristics: Array.from(this.characteristics.values()),
            ...meta,
        };
    }
}
exports.Service = Service;
/** An abstract device class. */
class AbstractDevice extends events_1.default {
}
exports.AbstractDevice = AbstractDevice;
/** An abstract device manager. */
class AbstractDeviceManager extends events_1.default {
}
exports.AbstractDeviceManager = AbstractDeviceManager;
/** A device for Linux hosts. */
class LinuxDevice extends AbstractDevice {
    address;
    path;
    name = "Unknown";
    rssi = -1;
    manufacturerData = [];
    serviceData;
    resolvingName = false;
    connected = false;
    paired = false;
    services = new Map();
    proxy;
    properties;
    cleanups;
    manager;
    /** Cached fast pair service. */
    _fastPairService = undefined;
    /** Time this device was last updated. */
    lastUpdated;
    modelId = undefined;
    async getFastPairService() {
        if (this._fastPairService)
            return this._fastPairService;
        // search for the service
        const service = Array.from(this.services.values()).find((s) => s.uid == constants_1.default.FAST_PAIR_SERVICE_UUID);
        if (service) {
            // create it
            const objectManager = this.manager.rootProxy.getInterface("org.freedesktop.DBus.ObjectManager");
            return (this._fastPairService = await fast_pair_service_1.FastPairService.fromPath(service.path, objectManager, this.manager.bus, this, this.manager));
        }
        throw new Error("Device does not expose the Fast Pair service");
    }
    saveModelId(value) {
        this.modelId = { from: "manual", value };
        this.emit("updated", this);
    }
    async unpair() {
        await this.manager.removeDevice(this.path);
    }
    toJSON() {
        return {
            address: this.address,
            name: this.name,
            rssi: this.rssi,
            connected: this.connected,
            paired: this.paired,
            modelId: this.modelId,
            manufacturerData: this.manufacturerData,
            serviceData: this.serviceData,
            services: Array.from(this.services.values()),
        };
    }
    updateModelId() {
        if (this.modelId?.from == "manual")
            return;
        const newModelId = this.serviceData.getModelId();
        if (newModelId === undefined)
            return;
        this.modelId = {
            from: "advertisement",
            value: newModelId,
        };
    }
    constructor(address, path, proxy, properties, manager) {
        super();
        // set properties
        this.address = address;
        this.path = path;
        this.proxy = proxy;
        this.properties = properties;
        this.lastUpdated = Date.now();
        this.serviceData = new ServiceData();
        this.manager = manager;
        const onPropertiesChanged = (iface, changed, invalidated) => {
            if (changed.RSSI)
                this.rssi = changed.RSSI.value;
            if (changed.Name)
                this.name = changed.Name.value;
            if (changed.Connected)
                this.connected = changed.Connected.value;
            if (changed.Paired)
                this.paired = changed.Paired.value;
            // updated last seen timestamp
            this.lastUpdated = Date.now();
            // update service data and model ID if needed
            if (changed.ServiceData) {
                this.serviceData.update(changed.ServiceData);
                this.updateModelId();
            }
            // use smaller RSSI update event if possible
            if (Object.keys(changed).length == 1 && Object.keys(changed).includes("RSSI")) {
                this.emit("updatedRssi", this);
            }
            else {
                this.emit("updated", this);
            }
        };
        properties.on("PropertiesChanged", onPropertiesChanged);
        this.cleanups = [() => properties.off("PropertiesChanged", onPropertiesChanged)];
    }
    /**
     * Create a new device for Linux hosts.
     * @param address The BLE address of the device.
     * @param path The D-Bus path of the device object.
     * @param bus The D-Bus message bus.
     * @param manager The device's manager.
     * @returns A new device object.
     */
    static async create(address, path, bus, manager) {
        const proxy = await bus.getProxyObject("org.bluez", path);
        const properties = proxy.getInterface("org.freedesktop.DBus.Properties");
        const device = new this(address, path, proxy, properties, manager);
        // try to set properties if they are available
        async function setProperty(name, objectName) {
            try {
                const property = await properties.Get(BLUEZ_DEVICE_NAME, name);
                device[objectName] = property.value;
            }
            catch { }
        }
        await setProperty("Name", "name");
        await setProperty("RSSI", "rssi");
        await setProperty("Connected", "connected");
        await setProperty("Paired", "paired");
        // handle manufacturer data
        try {
            const manufacturerData = await properties.Get(BLUEZ_DEVICE_NAME, "ManufacturerData");
            device.manufacturerData = Object.entries(manufacturerData.value).map(([identifier, value]) => ({
                identifier,
                name: company_ids_json_1.default[+identifier]?.name,
                value: value.value.toString("hex"),
            }));
        }
        catch { }
        // handle service data
        try {
            const serviceData = await properties.Get(BLUEZ_DEVICE_NAME, "ServiceData");
            device.serviceData.update(serviceData);
            device.updateModelId();
        }
        catch { }
        return device;
    }
    async connect(signal) {
        return await new Promise((resolve, reject) => {
            const properties = this.properties;
            // detect when services have been resolved
            async function onPropertiesChanged(iface, changed, invalidated) {
                try {
                    if (changed.ServicesResolved) {
                        properties.off("PropertiesChanged", onPropertiesChanged);
                        resolve();
                    }
                }
                catch (e) {
                    reject(e);
                }
            }
            signal?.addEventListener("abort", () => {
                properties.off("PropertiesChanged", onPropertiesChanged);
                reject(signal.reason);
            });
            properties.Get(BLUEZ_DEVICE_NAME, "ServicesResolved")
                .then(async (result) => {
                if (!result.value)
                    properties.on("PropertiesChanged", onPropertiesChanged);
                // try based on capabilities
                try {
                    if (this.manager.extendedLEConnectionSupport) {
                        await hcitool_1.default.createExtendedLEConnection(this.address);
                    }
                    else {
                        await hcitool_1.default.createLEConnection(this.address);
                    }
                }
                catch (e) {
                    // if that fails, try the other one
                    if (signal?.aborted)
                        return reject(signal.reason);
                    try {
                        if (this.manager.extendedLEConnectionSupport) {
                            await hcitool_1.default.createLEConnection(this.address);
                        }
                        else {
                            await hcitool_1.default.createExtendedLEConnection(this.address);
                        }
                    }
                    catch (e) {
                        reject(new Error("Could not open BLE connection to device. If the problem persists, try resetting the BLE adapter using the troubleshooting menu."));
                    }
                }
                if (result.value)
                    resolve();
            })
                .catch((e) => reject(e));
        });
    }
    async disconnect() {
        this._fastPairService = undefined;
        if (!this.connected)
            return;
        const device = this.proxy.getInterface(BLUEZ_DEVICE_NAME);
        await device.Disconnect();
    }
    cleanup() {
        this.cleanups.forEach((cleanup) => cleanup());
    }
    dead() {
        // we consider a device dead if it hasn't been updated in 7.5s
        return Date.now() - this.lastUpdated > 7500;
    }
    async resolveName() {
        this.resolvingName = true;
        try {
            // connecting and disconnecting should trigger bluez to resolve the name
            await this.connect();
            await this.disconnect();
        }
        catch (_) {
        }
        finally {
            this.resolvingName = false;
        }
    }
}
exports.LinuxDevice = LinuxDevice;
/** A device manager for Linux hosts. */
class LinuxDeviceManager extends AbstractDeviceManager {
    bus;
    hciProxy;
    rootProxy;
    deviceMap;
    extendedLEConnectionSupport;
    cleanupDiscoveryCallback = undefined;
    constructor(bus, hciProxy, rootProxy, extendedLEConnectionSupport) {
        super();
        this.bus = bus;
        this.hciProxy = hciProxy;
        this.rootProxy = rootProxy;
        this.deviceMap = new device_map_js_1.DeviceMap();
        this.extendedLEConnectionSupport = extendedLEConnectionSupport;
    }
    async removeDevice(path) {
        const adapter = this.hciProxy.getInterface("org.bluez.Adapter1");
        await adapter.RemoveDevice(path);
    }
    static async create() {
        try {
            const extendedLEConnectionSupport = await hcitool_1.default.determineExtendedCreateConnectionSupport();
            const bus = dbus_next_1.default.systemBus();
            const hciProxy = await bus.getProxyObject("org.bluez", "/org/bluez/hci0");
            const rootProxy = await bus.getProxyObject("org.bluez", "/");
            return new this(bus, hciProxy, rootProxy, extendedLEConnectionSupport);
        }
        catch (e) {
            if (e instanceof dbus_next_1.DBusError &&
                e.reply?.errorName == "org.freedesktop.DBus.Error.ServiceUnknown") {
                throw new Error("The BlueZ D-Bus service could not be found. Please ensure that BlueZ is installed.", { cause: e });
            }
            throw e;
        }
    }
    async startDiscovery() {
        const adapter = this.hciProxy.getInterface("org.bluez.Adapter1");
        const properties = this.hciProxy.getInterface("org.freedesktop.DBus.Properties");
        const objectManager = this.rootProxy.getInterface("org.freedesktop.DBus.ObjectManager");
        const discovering = await properties.Get("org.bluez.Adapter1", "Discovering");
        if (discovering.value)
            return;
        const onInterfacesAdded = (path, data) => this.onInterfaceAdded(path, data);
        const onInterfacesRemoved = (path, data) => this.onInterfaceRemoved(path, data);
        objectManager.on("InterfacesAdded", onInterfacesAdded);
        objectManager.on("InterfacesRemoved", onInterfacesRemoved);
        this.cleanupDiscoveryCallback = () => {
            objectManager.off("InterfacesAdded", onInterfacesAdded);
            objectManager.off("InterfacesRemoved", onInterfacesRemoved);
        };
        // make sure bluetooth is powered on
        await this.ensurePoweredOn(properties);
        await adapter.SetDiscoveryFilter({ Transport: new dbus_next_1.Variant("s", "le") });
        const objects = await objectManager.GetManagedObjects();
        await adapter.StartDiscovery();
        for (const [path, data] of Object.entries(objects)) {
            this.onInterfaceAdded(path, data);
        }
    }
    async ensurePoweredOn(properties) {
        const powered = await properties.Get("org.bluez.Adapter1", "Powered");
        if (powered.value)
            return;
        logger_1.default.info("Bluetooth adapter is not powered on, attempting to turn it on using rfkill");
        await exec("rfkill unblock bluetooth");
        // wait for bluetooth to be turned on
        await new Promise((resolve, reject) => {
            async function onPropertiesChanged(iface, changed, invalidated) {
                if (changed.Powered) {
                    properties.off("PropertiesChanged", onPropertiesChanged);
                    resolve();
                }
            }
            properties.on("PropertiesChanged", onPropertiesChanged);
            properties.Get("org.bluez.Adapter1", "Powered")
                .then((powered) => {
                if (powered.value) {
                    properties.off("PropertiesChanged", onPropertiesChanged);
                    resolve();
                }
            })
                .catch((err) => reject(err));
        });
        logger_1.default.info("Bluetooth adapter powered on");
    }
    async stopDiscovery() {
        const adapter = this.hciProxy.getInterface("org.bluez.Adapter1");
        await adapter.StopDiscovery();
        this.cleanupDiscoveryCallback?.();
    }
    async waitForDevice(address, signal) {
        const objectManager = this.rootProxy.getInterface("org.freedesktop.DBus.ObjectManager");
        const objects = await objectManager.GetManagedObjects();
        for (const [path, data] of Object.entries(objects)) {
            const device = data[BLUEZ_DEVICE_NAME];
            const addr = device?.Address?.value;
            if (addr == address)
                return [path, data];
        }
        return await new Promise((resolve, reject) => {
            function onDevice(path, data) {
                const device = data[BLUEZ_DEVICE_NAME];
                const addr = device?.Address?.value;
                if (addr == address) {
                    objectManager.off("InterfacesAdded", onDevice);
                    resolve([path, data]);
                }
            }
            objectManager.on("InterfacesAdded", onDevice);
            signal?.addEventListener("abort", () => {
                reject(signal.reason);
                objectManager.off("InterfacesAdded", onDevice);
            });
        });
    }
    queuedServices = new Map();
    queuedCharacteristics = new Map();
    async onInterfaceRemoved(path, data) {
        const device = this.deviceMap.getByPath(path);
        if (!device || !data.includes("org.bluez.Device1"))
            return;
        device?.cleanup();
        this.deviceMap.delete(device);
        this.emit("deviceRemoved", device.address);
    }
    async onInterfaceAdded(path, data) {
        const parts = path.split("/");
        const queuedServices = this.queuedServices;
        const queuedCharacteristics = this.queuedCharacteristics;
        if (parts.length == 6 && parts[5]?.startsWith("service")) {
            // service discovered
            const gattService = data["org.bluez.GattService1"];
            const uuid = gattService.UUID.value;
            const devicePath = gattService.Device.value.trim();
            const device = this.deviceMap.getByPath(devicePath);
            const service = new Service(path, uuid);
            if (device) {
                device.services.set(path, service);
                device.emit("updated", device);
            }
            else {
                const queued = queuedServices.get(devicePath) || [];
                queued.push(service);
                queuedServices.set(devicePath, queued);
            }
            return;
        }
        else if (parts.length === 7 && parts[6]?.startsWith("char")) {
            // service discovered
            const gattService = data["org.bluez.GattCharacteristic1"];
            const uuid = gattService.UUID.value;
            const devicePath = parts.slice(0, 5).join("/");
            const device = this.deviceMap.getByPath(devicePath);
            if (device) {
                const service = device.services.get(gattService.Service.value);
                service?.characteristics.add(uuid);
            }
            else {
                const queued = queuedServices.get(devicePath);
                const service = queued?.find((service) => service.path == gattService.Service.value);
                if (service) {
                    service?.characteristics.add(uuid);
                }
                else {
                    const chars = queuedCharacteristics.get(devicePath) || [];
                    chars.push([gattService.Service.value, uuid]);
                    queuedCharacteristics.set(devicePath, chars);
                }
            }
            return;
        }
        else if (parts.length !== 5) {
            return;
        }
        const device = data[BLUEZ_DEVICE_NAME];
        const address = device?.Address?.value;
        if (!address)
            return;
        const linuxDevice = await LinuxDevice.create(address, path, this.bus, this);
        if (queuedServices.has(linuxDevice.path)) {
            queuedServices
                .get(linuxDevice.path)
                ?.forEach((service) => linuxDevice.services.set(service.path, service));
        }
        this.deviceMap.add(linuxDevice);
        this.emit("newDevice", linuxDevice);
        linuxDevice.on("updated", (device) => this.emit("deviceUpdated", device));
        linuxDevice.on("updatedRssi", (device) => this.emit("deviceRssiUpdated", device));
    }
    devices() {
        return this.deviceMap.all();
    }
    aliveDevices() {
        return this.devices().filter((device) => !device.dead());
    }
    async createFastPairService(device) {
        const path = device.path;
        const objectManager = this.rootProxy.getInterface("org.freedesktop.DBus.ObjectManager");
        const objects = await objectManager.GetManagedObjects();
        const services = Object.entries(objects).filter(([p, _]) => {
            if (!p.startsWith(path))
                return false;
            const parts = p.substring(path.length + 1).split("/");
            return parts.length === 1 && parts[0] !== "";
        });
        for (const [path, data] of services) {
            const gattService = data["org.bluez.GattService1"];
            const uuid = gattService.UUID.value;
            if (uuid == constants_1.default.FAST_PAIR_SERVICE_UUID) {
                return await fast_pair_service_1.FastPairService.fromPath(path, objectManager, this.bus, device, this);
            }
        }
        throw new Error("Fast pair service not found.");
    }
    async ensureDisconnected(path) {
        const device = this.deviceMap.getByPath(path);
        if (!device)
            throw new Error("Unknown device path.");
        await device.disconnect();
    }
    async reset() {
        await this.stopDiscovery();
        this.deviceMap.all().forEach((device) => device.cleanup());
        this.deviceMap.clear();
        this.emit("clear");
        return this;
    }
}
exports.LinuxDeviceManager = LinuxDeviceManager;
//# sourceMappingURL=device-manager.js.map