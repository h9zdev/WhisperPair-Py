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
exports.fetchObservedDevice = fetchObservedDevice;
exports.getDeviceInfo = getDeviceInfo;
const protoLoader = __importStar(require("@grpc/proto-loader"));
const grpc = __importStar(require("@grpc/grpc-js"));
const node_path_1 = __importDefault(require("node:path"));
const cache_1 = require("../cache");
const logger_1 = __importDefault(require("../logger"));
// grpc setup
const PROTOS_DIR = process.env.PROTOS_DIR ?? "./protos";
const packageDefinition = protoLoader.loadSync(node_path_1.default.join(PROTOS_DIR, "rpc.proto"), {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
});
const protoDescriptor = grpc.loadPackageDefinition(packageDefinition);
const nearby = protoDescriptor.location.nearby.v1;
const NearbyDevicesService = nearby.NearbyDevicesService;
// create a client
const client = new NearbyDevicesService("nearbydevices-pa.googleapis.com", grpc.credentials.createSsl());
// add required metadata
const meta = new grpc.Metadata();
meta.add("x-android-package", "com.google.android.gms");
meta.add("x-android-cert", "38918A453D07199354F8B19AF05EC6562CED5788");
meta.add("x-goog-api-key", "AIzaSyAP-gfH3qvi6vgHZbSYwQ_XHqV_mXHhzIk");
/** Fetches device information given a model ID. */
function fetchObservedDevice(model_id) {
    return new Promise((resolve, reject) => {
        client.GetObservedDevice({ model_id, flag: true }, meta, (err, response) => {
            if (err) {
                reject(err);
            }
            else if (!response.device.name &&
                !response.device.image_url &&
                response.device.device_type == "DEVICE_TYPE_UNSPECIFIED") {
                resolve(undefined);
            }
            else {
                resolve({
                    name: response.device.name,
                    imageUrl: response.device.image_url,
                    deviceType: response.device.device_type,
                    companyName: response.device.company_name,
                    displayName: response.device.display_name,
                    features: response.device.features,
                    publicKey: response.device.anti_spoofing_key_pair.public_key.toString("hex"),
                    image: response.image.toString("base64"),
                });
            }
        });
    });
}
/** A local cache for API requests. */
let cache = undefined;
/** Gets device information given a model ID. */
async function getDeviceInfo(modelId) {
    if (!cache)
        cache = await cache_1.Cache.open("device-info");
    const cached = cache.get(modelId.toString());
    if (cached)
        return cached;
    logger_1.default.info(`Model information for ${modelId} is not available in the local cache`);
    let device = await fetchObservedDevice(modelId);
    if (!device) {
        logger_1.default.info("Automatically retrying gRPC call");
        device = await fetchObservedDevice(modelId);
    }
    if (!device)
        throw new Error(`No device with model ID ${modelId} was found.`);
    cache.set(modelId.toString(), device);
    return device;
}
//# sourceMappingURL=index.js.map