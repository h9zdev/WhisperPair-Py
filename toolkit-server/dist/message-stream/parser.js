"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FastPairRFCOMMParser = exports.SwitchBackAudioSwitchMessage = exports.NotifyAudioSwitchCapabilityFromSeekerMessage = exports.SendableRFCOMMMessage = exports.NakMessage = exports.AckMessage = exports.ReplyMessage = exports.NotifyConnectionStatusMessage = exports.GetAudioSwitchCapabilityMessage = exports.SessionNonceMessage = void 0;
const node_stream_1 = require("node:stream");
const node_crypto_1 = __importDefault(require("node:crypto"));
const logger_1 = __importDefault(require("../logger"));
const utils_1 = __importDefault(require("../utils"));
/** Fast Pair message groups */
const MessageGroups = {
    deviceInformation: 0x03,
    audioSwitch: 0x07,
    acknowledgement: 0xff,
};
/** Fast Pair message codes */
const MessageCodes = {
    deviceInformation: {
        modelId: 0x01,
        bleAddressUpdate: 0x02,
        batteryUpdated: 0x03,
        remainingBatteryTime: 0x04,
        activeComponentsRequest: 0x05,
        activeComponentsResponse: 0x06,
        capabilities: 0x07,
        platformType: 0x08,
        firmwareVersion: 0x09,
        sessionNonce: 0x0a,
        currentFhnEphemeralIdentifier: 0x0b,
    },
    audioSwitch: {
        getCapability: 0x10,
        notifyConnectionStatus: 0x34,
    },
    acknowledgement: {
        ack: 0x01,
        nak: 0x02,
    },
};
/** An RFCOMM Fast Piar message */
class RFCOMMMessage {
    group;
    code;
    constructor(group, code) {
        this.group = group;
        this.code = code;
    }
    /** Create a new RFCOMM message given the group, code, and data. */
    static from(group, code, data) {
        switch (group) {
            case MessageGroups.deviceInformation: {
                const codes = MessageCodes.deviceInformation;
                switch (code) {
                    case codes.modelId:
                        return new ModelIDMessage(data.readUIntBE(0, data.length));
                    case codes.bleAddressUpdate:
                        return BLEAddressUpdateMessage.fromData(data);
                    case codes.batteryUpdated:
                        return BatteryUpdatedMessage.fromData(data);
                    case codes.firmwareVersion:
                        return FirmwareVersionMessage.fromData(data);
                    case codes.sessionNonce:
                        return new SessionNonceMessage(data);
                    case codes.currentFhnEphemeralIdentifier:
                        return CurrentFHNEphemeralIdentifierMessage.fromData(data);
                }
                break;
            }
            case MessageGroups.audioSwitch: {
                const codes = MessageCodes.audioSwitch;
                switch (code) {
                    case codes.getCapability:
                        return new GetAudioSwitchCapabilityMessage();
                    case codes.notifyConnectionStatus:
                        return NotifyConnectionStatusMessage.fromData(data);
                }
                break;
            }
            case MessageGroups.acknowledgement: {
                const codes = MessageCodes.acknowledgement;
                switch (code) {
                    case codes.ack:
                        return AckMessage.fromData(data);
                    case codes.nak:
                        return NakMessage.fromData(data);
                }
            }
        }
        logger_1.default.warn(`Unknown message of group: ${group} code: ${code}`);
        return undefined;
    }
}
/** A model ID notification message. */
class ModelIDMessage extends RFCOMMMessage {
    modelId;
    constructor(modelId) {
        super(0x03, 0x01);
        this.modelId = modelId;
    }
}
/** A BLE address update message. */
class BLEAddressUpdateMessage extends RFCOMMMessage {
    address;
    constructor(address) {
        super(0x03, 0x02);
        this.address = address;
    }
    static fromData(data) {
        const hex = data.toString("hex").toUpperCase();
        return new this(hex.match(/.{2}/g)?.join(":"));
    }
}
/** A battery updated message. */
class BatteryUpdatedMessage extends RFCOMMMessage {
    leftBudValue;
    rightBudValue;
    caseValue;
    constructor(leftBudValue, rightBudValue, caseValue) {
        super(0x03, 0x03);
        this.leftBudValue = leftBudValue;
        this.rightBudValue = rightBudValue;
        this.caseValue = caseValue;
    }
    static fromData(data) {
        new this(data[0], data[1], data[2]);
    }
}
/** A firmware version message. */
class FirmwareVersionMessage extends RFCOMMMessage {
    firmwareVersion;
    constructor(firmwareVersion) {
        super(0x03, 0x09);
        this.firmwareVersion = firmwareVersion;
    }
    static fromData(data) {
        new this(data.toString());
    }
}
/** A session nonce message. */
class SessionNonceMessage extends RFCOMMMessage {
    sessionNonce;
    constructor(sessionNonce) {
        super(0x03, 0x01);
        this.sessionNonce = sessionNonce;
    }
}
exports.SessionNonceMessage = SessionNonceMessage;
/** An Find Hub current ephemeral identifier message. */
class CurrentFHNEphemeralIdentifierMessage extends RFCOMMMessage {
    currentFHNEphemeralIdentifier;
    constructor(currentFHNEphemeralIdentifier) {
        super(0x03, 0x0b);
        this.currentFHNEphemeralIdentifier = currentFHNEphemeralIdentifier;
    }
    static fromData(data) {
        return new this(data);
    }
}
/** A get audio switch capabilities message. */
class GetAudioSwitchCapabilityMessage extends RFCOMMMessage {
    constructor() {
        super(0x07, 0x10);
    }
}
exports.GetAudioSwitchCapabilityMessage = GetAudioSwitchCapabilityMessage;
/** A notify connection status message. */
class NotifyConnectionStatusMessage extends RFCOMMMessage {
    constructor(activeDeviceFlag) {
        super(0x07, 0x34);
    }
    static fromData(data) {
        const activeDeviceFlag = data[0] == 0x00
            ? "passiveActiveSameKey"
            : data[0] == 0x01
                ? "active"
                : "passiveActiveNonAudioSwitch";
        return new this(activeDeviceFlag);
    }
}
exports.NotifyConnectionStatusMessage = NotifyConnectionStatusMessage;
/** A reply. */
class ReplyMessage extends RFCOMMMessage {
    acknowledgedGroup;
    acknowledgedCode;
    state;
    constructor(code, acknowledgedGroup, acknowledgedCode, state) {
        super(0xff, code);
        this.acknowledgedGroup = acknowledgedGroup;
        this.acknowledgedCode = acknowledgedCode;
        this.state = state;
    }
}
exports.ReplyMessage = ReplyMessage;
/** An acknowledgement message. */
class AckMessage extends ReplyMessage {
    constructor(acknowledgedGroup, acknowledgedCode, state) {
        super(0x01, acknowledgedGroup, acknowledgedCode, state);
    }
    static fromData(data) {
        return new this(data[0], data[1], data.subarray(2));
    }
}
exports.AckMessage = AckMessage;
/** A negative acknowledgement message. */
class NakMessage extends ReplyMessage {
    constructor(acknowledgedGroup, acknowledgedCode, state) {
        super(0x02, acknowledgedGroup, acknowledgedCode, state);
    }
    static fromData(data) {
        return new this(data[0], data[1], data.subarray(2));
    }
}
exports.NakMessage = NakMessage;
/** Generate a new message authentication code. */
function generateMAC(additionalData, config) {
    const messageNonce = node_crypto_1.default.randomBytes(8);
    const nonce = Buffer.concat([config.sessionNonce, messageNonce]);
    const K = Buffer.concat([config.accountKey, Buffer.alloc(48).fill(0)]);
    const opad = Buffer.alloc(64).fill(0x5c);
    const ipad = Buffer.alloc(64).fill(0x36);
    const m1 = node_crypto_1.default.createHash("sha256");
    const m2 = node_crypto_1.default.createHash("sha256");
    m1.update(Buffer.concat([utils_1.default.xor(K, ipad), nonce, additionalData]));
    m2.update(Buffer.concat([utils_1.default.xor(K, opad), m1.digest()]));
    const digest = m2.digest().subarray(0, 8);
    return Buffer.concat([messageNonce, digest]);
}
/** A sendable RFCOMM message. */
class SendableRFCOMMMessage extends RFCOMMMessage {
    macConfig;
    payload(macConfig) {
        const additionalData = this.additionalData();
        const length = additionalData.length + (macConfig ? 16 : 0);
        const lengthBuffer = Buffer.alloc(2);
        lengthBuffer.writeUInt16BE(length);
        return Buffer.concat([
            Buffer.from([this.group]),
            Buffer.from([this.code]),
            lengthBuffer,
            additionalData,
            ...(macConfig ? [generateMAC(additionalData, macConfig)] : []),
        ]);
    }
}
exports.SendableRFCOMMMessage = SendableRFCOMMMessage;
/** A notify audio switch capability message that can be sent by the seeker. */
class NotifyAudioSwitchCapabilityFromSeekerMessage extends SendableRFCOMMMessage {
    constructor() {
        super(0x07, 0x11);
    }
    additionalData() {
        return Buffer.from([0x01, 0x02, 0x00, 0x00]);
    }
}
exports.NotifyAudioSwitchCapabilityFromSeekerMessage = NotifyAudioSwitchCapabilityFromSeekerMessage;
/** A switch back audio switch message. */
class SwitchBackAudioSwitchMessage extends SendableRFCOMMMessage {
    constructor() {
        super(0x07, 0x31);
    }
    additionalData() {
        return Buffer.from([0x02]);
    }
}
exports.SwitchBackAudioSwitchMessage = SwitchBackAudioSwitchMessage;
/** A parser for Fast Pair RFCOMM messages. */
class FastPairRFCOMMParser extends node_stream_1.Transform {
    buffer = Buffer.alloc(0);
    constructor(opts) {
        super({ ...opts, readableObjectMode: true });
    }
    _transform(chunk, encoding, callback) {
        this.buffer = Buffer.concat([this.buffer, chunk]);
        this.readMessages();
        callback();
    }
    readMessages() {
        while (true) {
            if (this.buffer.length < 4)
                return;
            const group = this.buffer[0];
            const code = this.buffer[1];
            const length = this.buffer.readUInt16BE(2);
            if (this.buffer.length < 4 + length)
                return;
            const data = this.buffer.subarray(4, 4 + length);
            this.buffer = this.buffer.subarray(4 + length);
            const message = RFCOMMMessage.from(group, code, data);
            if (message)
                this.push(message);
        }
    }
}
exports.FastPairRFCOMMParser = FastPairRFCOMMParser;
//# sourceMappingURL=parser.js.map