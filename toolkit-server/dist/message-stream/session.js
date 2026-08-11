"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MessageStreamSession = void 0;
const rfcomm_1 = __importDefault(require("./rfcomm"));
const serialport_1 = require("serialport");
const logger_1 = __importDefault(require("../logger"));
const parser_1 = require("./parser");
/** A message stream session. */
class MessageStreamSession {
    port;
    macConfig;
    hasAudioSwitch;
    constructor(port, macConfig) {
        this.port = port;
        this.macConfig = macConfig;
        this.hasAudioSwitch = "unknown";
    }
    static async open(address, accountKey) {
        // find the channel
        const channel = await rfcomm_1.default.findFastPairRFCOMMChannel(address);
        // open a socket
        const id = await rfcomm_1.default.open(address, channel);
        // start reading
        const port = new serialport_1.SerialPort({
            path: `/dev/${id}`,
            baudRate: 9600,
        });
        const parser = port.pipe(new parser_1.FastPairRFCOMMParser());
        const macConfig = {
            sessionNonce: Buffer.alloc(0),
            accountKey,
        };
        const instance = new this(port, macConfig);
        // register data callback
        parser.on("data", (msg) => {
            if (msg instanceof parser_1.SessionNonceMessage) {
                macConfig.sessionNonce = msg.sessionNonce;
            }
            if (msg instanceof parser_1.GetAudioSwitchCapabilityMessage) {
                // reply
                const reply = new parser_1.NotifyAudioSwitchCapabilityFromSeekerMessage();
                const payload = reply.payload(macConfig);
                port.write(payload);
                instance.hasAudioSwitch = "yes";
            }
        });
        setTimeout(() => {
            if (instance.hasAudioSwitch == "unknown") {
                instance.hasAudioSwitch = "no";
            }
        }, 5000);
        port.on("close", () => logger_1.default.info(`RFCOMM connection closed on ${address}`));
        return instance;
    }
    /** Send an RFCOMM message. */
    send(message) {
        if (this.port.closed)
            throw new Error("Tried sending message on a closed RFCOMM connection.");
        const payload = message.payload(this.macConfig);
        this.port.write(payload);
    }
    /** Send an acknowledgement. */
    async sendAck(message) {
        this.send(message);
    }
    /** Wait for an audio switch capability message. */
    async waitForAudioSwitch(signal) {
        const instance = this;
        if (this.hasAudioSwitch !== "unknown")
            return this.hasAudioSwitch == "yes";
        return await new Promise((resolve, reject) => {
            function check() {
                if (signal?.aborted)
                    return reject(signal.reason);
                if (instance.hasAudioSwitch !== "unknown")
                    return resolve(instance.hasAudioSwitch == "yes");
                if (instance.port.closed)
                    return reject(new Error("RFCOMM connection has closed."));
                setTimeout(check, 500);
            }
            check();
        });
    }
    close() {
        this.port.close();
    }
}
exports.MessageStreamSession = MessageStreamSession;
//# sourceMappingURL=session.js.map