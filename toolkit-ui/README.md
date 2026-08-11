# toolkit-ui

This is the Flask-based frontend UI for the WhisperPair testing harness.
It interacts with the [`toolkit-server`](../toolkit-server/) to test WhisperPair attacks.

> [!NOTE]
> If you are looking for the implementation of the attacks, they are located in the [`toolkit-server`](../toolkit-server/) directory. Specifically, in [`../toolkit-server/src/fast-pair-service.ts`](../toolkit-server/src/fast-pair-service.ts) and [`../toolkit-server/src/protocol.ts`](../toolkit-server/src/protocol.ts).

## Prerequisites

1. Install Python 3 (`python3`).
2. Install Python dependencies:

```bash
pip install -r requirements.txt
```

## Setup

### Automated (Recommended)

Ensure the `.env` file contains the URL of the server.  
If possible, you can update it using `update_server_url.sh`:

```bash
bash update_server_url.sh <YOUR_URL>
```

> [!NOTE]
> If you are running the UI and server on the same host, the default value of `http://localhost:8000` is correct.

Run the provided `build.sh` script to install dependencies:

```bash
bash build.sh
```

## Usage

Start the Flask UI:

```bash
bash start.sh
```

The UI will become available at [http://localhost:3000](http://localhost:3000).

The UI will attempt to connect to the server on startup.  
When the connection is successful, a "Connected" status pill will be displayed in the header.

Evaluating whether a device is vulnerable requires three steps: discovering the device, setting its Model ID, and running an attack.
