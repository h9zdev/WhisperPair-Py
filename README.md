# WhisperPair-Py: Python/Flask Port of the WhisperPair Testing Harness

[![License: CC BY 4.0](https://img.shields.io/badge/License-CC--BY--4.0-lightgrey.svg)](https://creativecommons.org/licenses/by/4.0/)
[![OS](https://img.shields.io/badge/Server-Linux%20%28BlueZ%29-green)](#setup-and-requirements)
[![Hardware](https://img.shields.io/badge/Requires-Bluetooth%20Adapter-orange)](#setup-and-requirements)
[![Stack](https://img.shields.io/badge/Server-Python%20%2F%20Flask-blue)](#setup-and-requirements)
[![Fork of](https://img.shields.io/badge/Fork%20of-KULeuven--COSIC%2FWhisperPair-black)](https://github.com/KULeuven-COSIC/WhisperPair)

> A Python-only port of the WhisperPair testing harness, replacing the original Node.js/TypeScript server with a Flask backend so the whole toolkit runs on a single Python stack.

This repository is a fork of the original **WhisperPair** testing harness for evaluating the security of Google Fast Pair devices. The upstream project's Node.js/pnpm server (`toolkit-server`) has been reimplemented in Python using Flask, so both the server and the UI now run on the same Python 3 stack — no Node.js, npm, or pnpm required.

Functionality, attack logic, and the underlying Fast Pair protocol implementation follow the original project. This fork changes the *server runtime* only.

## Credits and Attribution

This project is a derivative work of the original WhisperPair testing harness and artifact:

- **Original repository:** [KULeuven-COSIC/WhisperPair](https://github.com/KULeuven-COSIC/WhisperPair)
- **Original authors:** Sayon Duttagupta, Seppe Wyns, Nikola Antonijević, Dave Singelée, Bart Preneel (COSIC & DistriNet research groups, KU Leuven)
- **Paper:** *One Tap to Hijack Them All: A Security Analysis of the Google Fast Pair Protocol*, IEEE Symposium on Security and Privacy (S&P) 2026
- **Project website:** [whisperpair.eu](https://whisperpair.eu)
- **License:** Original work licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); this fork is distributed under the same license, as required.

All credit for the underlying research, the discovered vulnerabilities, and the original toolkit design belongs to the original authors. This fork's only contribution is porting the server component from Node.js/TypeScript to Python/Flask.

If you use this work, please cite the original paper:

```bibtex
@inproceedings{whisperpair2026,
  title     = {One Tap to Hijack Them All: A Security Analysis of the Google Fast Pair Protocol},
  author    = {Duttagupta, Sayon and Wyns, Seppe and Antonijević, Nikola and Singelée, Dave and Preneel, Bart},
  booktitle = {2026 IEEE Symposium on Security and Privacy (S\&P)},
  year      = {2026},
}
```

The full version of the paper is available [here](https://cosicdatabase.esat.kuleuven.be/backend/publications/files/conferencepaper/4189).

## Disclaimer and Responsible Use

The materials in this repository are provided to enable reproducibility of the original evaluation and to assist researchers in performing defensive testing. Use these materials only for authorized security research and defensive verification on devices you own or have explicit permission to test. As the code in this repository demonstrates vulnerabilities in consumer accessories, do not use it to attack third-party devices without clear written permission. By running these tools you agree to use them only for defensive research, reproduction of the original results, or device self-testing.

## Setup and Requirements

> [!NOTE]
> **Summary:** ensure you have a Linux machine with a Bluetooth adapter and Python 3 installed.
> You can run both the UI and server on the same machine by running `bash build.sh` followed by `bash start.sh`.

This repository contains a testing harness for evaluating whether a target device correctly implements certain security requirements of Google Fast Pair. The harness can test whether the pairing state predicate is correctly implemented, whether messages with reused nonces are rejected, and whether the device is vulnerable to an invalid curve attack. The harness consists of a backend server and a frontend web UI — both are now Flask (Python) applications.

The toolkit consists of two components: the [server](./toolkit-server/) and the [UI](./toolkit-ui/). Both can run on the same Linux machine, or on separate hosts (see [Running the UI and server on different hosts](#running-the-ui-and-server-on-different-hosts)).

### Prerequisites

A Linux machine with [BlueZ](https://www.bluez.org) and Python 3 (3.10+) installed.

#### Python environment

Both `toolkit-server` and `toolkit-ui` are Flask apps managed with a standard `pip`/`venv` workflow:

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

`build.sh` runs the above for each component automatically.

#### Additional tooling

The harness also requires `hcitool` and `l2ping`. Depending on your Linux distribution, `hcitool` might not be available — you may need to install `bluez-deprecated-tools`.

If the Bluetooth adapter is not powered on, the server will attempt to use `rfkill` to turn it on. Testing the Audio Switch extension requires `rfcomm`.

> [!NOTE]
> The server checks for the availability of these tools on startup. Information about features that may not be available will be printed to the console.

Reproducing the results requires physical access to a vulnerable device. Most vendors have released firmware updates addressing WhisperPair, so you may need devices with outdated firmware. See [Selecting a device](#selecting-a-device) for details on the devices used in the original evaluation.

### Quick Setup

If you want to run the UI and server on the same (Linux) machine, use the `build.sh` and `start.sh` scripts. First, install dependencies for both components:

```bash
bash build.sh
```

Ensure Bluetooth is enabled:

```bash
sudo rfkill unblock bluetooth
```

Then run the UI and the server:

```bash
bash start.sh
```

The UI should now be reachable at [http://localhost:3000](http://localhost:3000) (or the port your Flask UI config specifies).

### Running the UI and server on different hosts

You can run the UI and server on different hosts — for example, the server on a Linux machine with a Bluetooth adapter, and the UI running locally.

1. Make sure the `toolkit-server` directory is available on the Linux machine.
2. Install its dependencies: `bash build.sh` (or `pip install -r toolkit-server/requirements.txt`).
3. Update the `.env` file in `toolkit-ui` so `SERVER_URL` points at the server. You can run `bash update_server_url.sh <YOUR_URL>` to do this automatically.
4. Install the `toolkit-ui` dependencies the same way.
5. Start the server: `bash start_server.sh`.
6. Start the UI: `bash start_ui.sh`.

The UI should now be reachable at [http://localhost:3000](http://localhost:3000).

### Manual Server Setup

As an alternative to the `build.sh`/`start.sh` scripts, you can set up the Flask server manually — create a virtual environment, `pip install -r requirements.txt`, and run it with `flask run` or `python app.py` (see [`toolkit-server`](./toolkit-server/) for exact entry point).

### Manual UI Setup

Likewise, the Flask UI can be started manually from within `toolkit-ui` — create a virtual environment, install dependencies, and run the Flask app directly.

## Usage

### Selecting a device

You need a Fast Pair-compatible accessory to perform the attacks and use the toolkit. The original evaluation covered 25 devices from 16 vendors (see table below). If you have one of those devices and its firmware hasn't been updated since September 2025, you can reproduce the original results.

You can also evaluate devices that weren't tested in the original study, though you may encounter unexpected errors depending on the target's Bluetooth chipset reliability.

When performing attacks, make sure you know whether the target device is in pairing mode — some attacks require the device to be out of pairing mode and may produce false positives otherwise; others require pairing mode to work at all.

If you're looking for Fast Pair-compatible devices, use the [Model IDs list](./model_ids.csv).

#### `Model not included in test set` warning message

The UI shows a warning if the selected device wasn't in the original test set. This is based on Model ID, which can vary across colours/regions for the same device — you can safely ignore this warning if you believe the firmware is the same.

#### `No device with Model ID <number> was found` error message

Due to rate limiting on the Fast Pair gRPC API, some model-data requests may return empty successful responses, producing this error. If you're certain the Model ID exists, wait a few minutes and retry.

> [!NOTE]
> Model data for devices in the original test set is included in this repository and read from a local cache — evaluating those devices doesn't require a call to the gRPC service.

### UI Manual

The UI attempts to connect to the server on startup; a "Connected to the server" message appears in the bottom-right corner once successful.

Evaluating a device requires three steps: discovering it, setting its Model ID, and running an attack.

#### 1. Discovering devices

The harness continuously scans for BLE devices, shown on the left of the screen (Fast Pair devices are listed first). Click "Select" on a device to see its details on the right.

#### 2. Setting a Model ID

If the device exposes the Fast Pair GATT characteristic, a "Read Model ID" button appears in the device details. Many devices don't implement this correctly and return invalid IDs — you can instead set the Model ID manually via "Set Model ID," picking from evaluated devices or entering a custom value. A full list is in [`model_ids.csv`](./model_ids.csv).

#### 3. Running an attack

Click "Attack" in the device details pane. Three attacks are implemented: pairing state predicate enforcement, nonce reuse, and an invalid curve attack. Checking "Reconnect" disconnects and reconnects before the attack if already connected.

Pairing state predicate enforcement offers additional options:

- **Switch back**: attempts to switch back to the original host via Audio Switch, if supported.
- **Bond**: performs BR/EDR pairing if the pairing state predicate isn't enforced.
- **Write account key**: writes a hardcoded account key after pairing.

Logs stream in real time during an attack; duration is shown once complete.

#### Task management

Cancel a long-running attack or pairing via the "Cancel" button in its dialog, or via the task manager (top right) if you reloaded the UI mid-task. Tasks may take up to 20 seconds to cancel.

#### Troubleshooting

If the Bluetooth adapter gets "stuck," reset it via the wrench icon → "Reset BLE adapter" → "Reset."

If the server hits a fatal error, `start.sh` (or `start_server.sh`) automatically restarts it — this also covers the rare D-Bus errors that can occur with many nearby BLE devices.

## Results and evaluated devices

These results are from the original study; see [Credits and Attribution](#credits-and-attribution).

| _Manufacturer_ | _Device name_      | _Model ID_ | _Vulnerable to hijack_ | _Time-to-hijack (s)_ | _Vulnerable to nonce reuse_ | _Vulnerable to invalid curve attack_ |
| -------------- | ------------------ | ---------- | ---------------------- | -------------------- | --------------------------- | ------------------------------------ |
| Apple          | Beats Solo Buds    | 6980580    | No                     |                      | Yes                         | No                                   |
| Google         | Pixel Buds Pro 2   | 12934265   | Yes                    | 6.89                 | No                          | No                                   |
| Jabra          | Elite 8 Active     | 3778746    | Yes                    | 32.01                | No                          | No                                   |
| JBL            | Tune Beam          | 3293323    | Yes                    | 6.91                 | Only in same session        | No                                   |
| Marshall       | MOTIF II A.N.C.    | 15473012   | Yes                    | 9.49                 | Yes                         | No                                   |
| Nothing        | Ear (a)            | 8625818    | Yes                    | 38.80                | Only in same session        | No                                   |
| OnePlus        | Nord Buds Pro 3    | 13394952   | Yes                    | 10.19                | Only in same session        | No                                   |
| HP             | Poly VFree 60      | 15984097   | No                     |                      | No                          | No                                   |
| Redmi          | Buds 5 Pro         | 11155060   | Yes                    | 8.32                 | Only in same session        | No                                   |
| Soundcore      | Liberty 4 NC       | 5409858    | Yes                    | 15.27                | Yes                         | No                                   |
| Sony           | WF-1000XM5         | 12499626   | Yes                    | 9.43                 | Yes                         | No                                   |
| Audio-Technica | ATH-M20xBT         | 13285048   | No                     |                      | Only in same session        | No                                   |
| Bose           | QuietComfort Ultra | 5723549    | No                     |                      | No                          | No                                   |
| JBL            | Live 775 NC        | 14502233   | Yes                    | 7.62                 | Only in same session        | No                                   |
| Marshall       | Major V            | 12915160   | Yes                    | 11.70                | Only in same session        | No                                   |
| Sonos          | Ace V              | 7340495    | No                     |                      | No                          | No                                   |
| Sony           | WH-1000XM4         | 13386638   | Yes                    | 9.69                 | Yes                         | No                                   |
| Sony           | WH-1000XM5         | 13911719   | Yes                    | 12.38                | Yes                         | No                                   |
| Sony           | WH-1000XM6         | 6360443    | Yes                    | 12.94                | Only in same session        | No                                   |
| Sony           | WH-CH720N          | 16003068   | Yes                    | 7.46                 | Yes                         | No                                   |
| Bang & Olufsen | Beosound A1        | 2431472    | No                     |                      | No                          | No                                   |
| Jabra          | Speak2 55 UC       | 9888885    | No                     |                      | No                          | No                                   |
| JBL            | Clip 5             | 1917389    | Yes                    | 36.19                | Yes                         | No                                   |
| JBL            | Flip 6             | 7278954    | No                     |                      | No                          | No                                   |
| Logitech       | Wonderboom 4       | 11575855   | Yes                    | 11.96                | Only in same session        | No                                   |

If you're looking for Fast Pair-compatible devices, use the [Model IDs list](./model_ids.csv) to view all Fast Pair-certified devices.

## Acknowledgments

The original WhisperPair research was supported by the Flemish Government through the Cybersecurity Research Program, grant number VOEWICS02. This fork exists to make the toolkit easier to run on Python-only environments — all credit for the research and original implementation goes to the original authors listed above.
