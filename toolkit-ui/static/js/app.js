/**
 * WhisperPair Flask GUI Application Script
 */

// State Management
const state = {
  socket: null,
  serverUrl: 'http://localhost:8000',
  isConnected: false,
  devicesMap: new Map(),
  selectedAddress: null,
  currentTask: null,
  attackProgressLogs: [],
  currentAttackResult: null,
  activeAttackType: '',
  showResultLogs: false,
  readModelResponse: null,
};

// Known Model IDs Dictionary
const KNOWN_MODEL_IDS = {
  "Beats Solo Buds": 6980580,
  "Google Pixel Buds Pro 2": 12934265,
  "Jabra Elite 8 Active": 3778746,
  "JBL Tune beam": 3293323,
  "MOTIF II A.N.C.": 15473012,
  "Nothing ear(a)": 8625818,
  "OnePlus Nord Buds Pro 3": 13394952,
  "Poly VFree 60 Series": 15984097,
  "Redmi Buds 5 Pro": 11155060,
  "soundcore Liberty 4 NC": 5409858,
  "WF-1000XM5": 12499626,
  "Sony WH-1000XM4": 13386638,
  "Sony WH-1000XM5": 13911719,
  "Sony WH-1000XM6": 6360443,
  "Sony WH-CH720N": 16003068,
  "ATH-M20xBT": 13285048,
  "Bose QC Ultra Headphones": 5723549,
  "JBL Live 775NC ": 14502233,
  "Marshall Major V": 12915160,
  "Sonos Ace": 7340495,
  "Beosound A1 2nd Gen": 2431472,
  "Jabra Speak2 55 UC": 9888885,
  "JBL Clip 5": 1917389,
  "JBL Flip 6": 7278954,
  "WONDERBOOM 4": 11575855,
};

// GATT Characteristics Map
const CHARACTERISTICS_MAP = {
  "fe2c1233-8366-4814-8eb0-01de32100bea": "Model ID",
  "fe2c1234-8366-4814-8eb0-01de32100bea": "Key-based pairing",
  "fe2c1235-8366-4814-8eb0-01de32100bea": "Passkey",
  "fe2c1236-8366-4814-8eb0-01de32100bea": "Account key",
  "fe2c1237-8366-4814-8eb0-01de32100bea": "Additional data",
  "fe2c1238-8366-4814-8eb0-01de32100bea": "FHN Beacon actions",
  "fe2c1239-8366-4814-8eb0-01de32100bea": "Message Stream PSM",
};

// ATT Errors
const ATT_ERRORS = [
  ["Invalid Handle", "The attribute handle given was not valid on this server."],
  ["Read Not Permitted", "The attribute cannot be read."],
  ["Write Not Permitted", "The attribute cannot be written."],
  ["Invalid PDU", "The attribute PDU was invalid."],
  ["Insufficient Authentication", "The attribute requires authentication before it can be read or written."],
  ["Request Not Supported", "ATT Server does not support the request received from the client."],
  ["Invalid Offset", "Offset specified was past the end of the attribute."],
  ["Insufficient Authorization", "The attribute requires authorization before it can be read or written."],
  ["Prepare Queue Full", "Too many prepare writes have been queued."],
  ["Attribute Not Found", "No attribute found within the given attribute handle range."],
  ["Attribute Not Long", "The attribute cannot be read using the ATT_READ_BLOB_REQ PDU."],
  ["Encryption Key Size Too Short", "The Encryption Key Size used for encrypting this link is too short."],
  ["Invalid Attribute Value Length", "The attribute value length is invalid for the operation."],
  ["Unlikely Error", "The attribute request that was requested has encountered an error that was unlikely, and therefore could not be completed as requested."],
  ["Insufficient Encryption", "The attribute requires encryption before it can be read or written."],
  ["Unsupported Group Type", "The attribute type is not a supported grouping attribute as defined by a higher layer specification."],
  ["Insufficient Resources", "Insufficient Resources to complete the request."],
  ["Database Out Of Sync", "The server requests the client to rediscover the database."],
  ["Value Not Allowed", "The attribute parameter value was not allowed."]
];

function isFastPairService(uid) {
  if (!uid) return false;
  const lower = uid.toLowerCase();
  return lower === '0000fe2c-0000-1000-8000-00805f9b34fb' || lower === 'fe2c';
}

function extractAttErrorInfo(message) {
  if (!message || typeof message !== 'string') return null;
  const regex = /ATT error: (0x[0-9a-zA-Z]+)/i;
  const match = message.match(regex);
  if (!match) return null;

  const codeStr = match[1];
  const code = parseInt(codeStr, 16);
  let title = "Common BLE Profile Error";
  let description = "Reserved for future use.";

  if (code >= 1 && code <= 19) {
    [title, description] = ATT_ERRORS[code - 1];
  } else if (code >= 128 && code <= 159) {
    title = "Application Error";
    description = "Application error code defined by a higher layer specification.";
  }

  return { code, codeStr, title, description };
}

// Toast System
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(10px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Initialization
document.addEventListener('DOMContentLoaded', async () => {
  setupEventListeners();
  checkFirstTimeWelcome();

  try {
    const res = await fetch('/config');
    const data = await res.json();
    if (data.serverUrl) state.serverUrl = data.serverUrl;
  } catch (e) {
    console.warn('Could not fetch server URL config, using default', e);
  }

  initSocket();
});

function checkFirstTimeWelcome() {
  try {
    if (!localStorage.getItem('closedWelcome')) {
      openModal('modal-info');
    }
  } catch (e) {}
}

function initSocket() {
  console.log(`Connecting Socket.IO to ${state.serverUrl}...`);
  state.socket = io(state.serverUrl, {
    transports: ['websocket', 'polling']
  });

  state.socket.on('connect', () => {
    state.isConnected = true;
    updateConnectionStatusUI();
    showToast('Connected to the server', 'success');
  });

  state.socket.on('disconnect', () => {
    state.isConnected = false;
    state.devicesMap.clear();
    updateConnectionStatusUI();
    renderDeviceLists();
    renderDeviceDetails();
    showToast('Disconnected from the server', 'error');
  });

  state.socket.on('connect_error', (err) => {
    state.isConnected = false;
    updateConnectionStatusUI();
    showToast(`Failed to connect to server: ${err.message}`, 'error');
  });

  state.socket.on('devices', (devices) => {
    devices.forEach(d => state.devicesMap.set(d.address, d));
    renderDeviceLists();
    if (state.selectedAddress) renderDeviceDetails();
  });

  state.socket.on('newDevice', (device) => {
    state.devicesMap.set(device.address, device);
    renderDeviceLists();
  });

  state.socket.on('deviceUpdated', (device) => {
    state.devicesMap.set(device.address, device);
    renderDeviceLists();
    if (state.selectedAddress === device.address) {
      renderDeviceDetails();
    }
  });

  state.socket.on('deviceRemoved', (address) => {
    state.devicesMap.delete(address);
    renderDeviceLists();
    if (state.selectedAddress === address) {
      showToast('The device you selected is no longer discoverable.', 'warning');
    }
  });

  state.socket.on('deviceRssiUpdated', (address, rssi) => {
    const dev = state.devicesMap.get(address);
    if (dev) {
      dev.rssi = rssi;
      const rssiEl = document.querySelector(`.device-card[data-address="${address}"] .rssi-tag`);
      if (rssiEl) rssiEl.textContent = rssi ? `${rssi} dBm` : '';
    }
  });

  state.socket.on('clear', () => {
    state.devicesMap.clear();
    renderDeviceLists();
    renderDeviceDetails();
  });

  state.socket.on('currentTask', (task) => {
    state.currentTask = task;
    updateTaskControllerUI();
  });
}

function updateConnectionStatusUI() {
  const statusPill = document.getElementById('connection-status-pill');
  const statusText = document.getElementById('connection-status-text');
  const disconnectedView = document.getElementById('details-disconnected');
  const unselectedView = document.getElementById('details-unselected');
  const activeView = document.getElementById('details-active');

  if (state.isConnected) {
    statusPill.className = 'status-pill status-connected';
    statusText.textContent = 'Connected';

    disconnectedView.classList.add('hidden');
    if (state.selectedAddress && state.devicesMap.has(state.selectedAddress)) {
      unselectedView.classList.add('hidden');
      activeView.classList.remove('hidden');
    } else {
      unselectedView.classList.remove('hidden');
      activeView.classList.add('hidden');
    }
  } else {
    statusPill.className = 'status-pill status-disconnected';
    statusText.textContent = 'Disconnected';
    disconnectedView.classList.remove('hidden');
    unselectedView.classList.add('hidden');
    activeView.classList.add('hidden');
  }
}

// Device Rendering Logic
function renderDeviceLists() {
  const devices = Array.from(state.devicesMap.values());

  const fastPairDevices = [];
  const pairedDevices = [];
  const otherDevices = [];

  devices.forEach(d => {
    const hasFastPairSvc = d.serviceData && d.serviceData.some(s => isFastPairService(s.uid));
    const isFP = d.modelId || hasFastPairSvc;

    if (d.paired) {
      pairedDevices.push(d);
    } else if (isFP) {
      fastPairDevices.push(d);
    } else {
      otherDevices.push(d);
    }
  });

  renderDeviceGroup('fast-pair-list', fastPairDevices, 'No Fast Pair devices found');
  renderDeviceGroup('paired-list', pairedDevices, 'No paired devices');
  renderDeviceGroup('other-list', otherDevices, 'No other BLE devices');
}

function renderDeviceGroup(containerId, devicesList, emptyText) {
  const container = document.getElementById(containerId);
  if (!container) return;

  if (devicesList.length === 0) {
    container.innerHTML = `<div class="empty-list-placeholder">${emptyText}</div>`;
    return;
  }

  container.innerHTML = devicesList.map(device => {
    const isSelected = device.address === state.selectedAddress;
    const isFP = device.serviceData && device.serviceData.some(s => isFastPairService(s.uid));
    const typeLabel = device.modelId ? (device.modelId.from !== 'advertisement' ? 'Model ID available' : 'Advertising') : 'Fast Pair';

    let badgesHtml = '';
    if (isFP) {
      badgesHtml += `<span class="badge badge-primary">Fast pair</span>`;
      badgesHtml += `<span class="badge badge-secondary">${typeLabel}</span>`;
    }
    if (device.connected) badgesHtml += `<span class="badge badge-primary">Connected</span>`;
    if (device.paired) badgesHtml += `<span class="badge badge-outline">Paired</span>`;

    if (device.manufacturerData && device.manufacturerData.length > 0) {
      device.manufacturerData.forEach(m => {
        badgesHtml += `<span class="badge badge-secondary">${m.name || 'Unknown company'}</span>`;
      });
    }

    return `
      <div class="device-card ${isSelected ? 'selected' : ''}" data-address="${device.address}">
        <div class="device-card-header">
          <div class="device-card-info">
            <span class="device-card-name ${!device.name ? 'unknown' : ''}">${device.name || 'Unknown device'}</span>
            <span class="device-card-address">${device.address}</span>
          </div>
          <div class="device-card-meta">
            <span class="rssi-tag">${device.rssi ? `${device.rssi} dBm` : ''}</span>
            <button class="btn btn-secondary btn-sm select-device-btn" data-address="${device.address}">Select</button>
          </div>
        </div>
        <div class="badge-row">${badgesHtml}</div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.select-device-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectDevice(btn.dataset.address);
    });
  });

  container.querySelectorAll('.device-card').forEach(card => {
    card.addEventListener('click', () => {
      selectDevice(card.dataset.address);
    });
  });
}

function selectDevice(address) {
  state.selectedAddress = address;
  renderDeviceLists();
  renderDeviceDetails();
}

function renderDeviceDetails() {
  if (!state.isConnected) return;

  const unselectedView = document.getElementById('details-unselected');
  const activeView = document.getElementById('details-active');

  const device = state.devicesMap.get(state.selectedAddress);
  if (!device) {
    unselectedView.classList.remove('hidden');
    activeView.classList.add('hidden');
    return;
  }

  unselectedView.classList.add('hidden');
  activeView.classList.remove('hidden');

  // Title info
  document.getElementById('device-title-name').textContent = device.name || 'Unknown device';
  document.getElementById('device-title-address').textContent = device.address;

  // Buttons
  const connectBtnLabel = document.getElementById('connect-btn-label');
  const toggleConnectBtn = document.getElementById('btn-toggle-connect');
  connectBtnLabel.textContent = device.connected ? 'Disconnect' : 'Connect';
  toggleConnectBtn.className = device.connected ? 'btn btn-secondary btn-sm' : 'btn btn-primary btn-sm';
  toggleConnectBtn.disabled = !!state.currentTask;

  const unpairBtn = document.getElementById('btn-unpair');
  if (device.paired) {
    unpairBtn.classList.remove('hidden');
    unpairBtn.disabled = !!state.currentTask;
  } else {
    unpairBtn.classList.add('hidden');
  }

  document.getElementById('btn-open-attack').disabled = !!state.currentTask;
  document.getElementById('btn-set-model-id').disabled = !!state.currentTask;

  // Status Values
  document.getElementById('status-connected-val').textContent = device.connected ? 'true' : 'false';
  document.getElementById('status-paired-val').textContent = device.paired ? 'true' : 'false';

  // Manufacturer Data
  const mfgBox = document.getElementById('manufacturer-data-box');
  if (device.manufacturerData && device.manufacturerData.length > 0) {
    mfgBox.innerHTML = device.manufacturerData.map(m => `
      <div>
        <strong>${m.name || 'Unknown company'}</strong> <span class="text-muted text-sm">(0x${parseInt(m.value).toString(16)})</span>
        <div class="font-mono text-sm">${m.value}</div>
      </div>
    `).join('');
  } else {
    mfgBox.textContent = 'No data available';
  }

  // Fast Pair Data
  const fpDataSection = document.getElementById('fast-pair-data-section');
  const fpDataBox = document.getElementById('fast-pair-data-box');
  const fpData = device.serviceData && device.serviceData.find(s => isFastPairService(s.uid));
  if (fpData) {
    fpDataSection.classList.remove('hidden');
    const dataVal = typeof fpData.data === 'string' ? fpData.data : fpData.data.value;
    const label = typeof fpData.data === 'string' ? 'Raw data:' : (fpData.data.type === 'account-key-list' ? 'Account Key List:' : 'Model ID:');
    fpDataBox.innerHTML = `<span>${label} <span class="font-mono">${dataVal}</span></span>`;
  } else {
    fpDataSection.classList.add('hidden');
  }

  // Model Data
  const modelSection = document.getElementById('model-data-section');
  if (device.modelId) {
    modelSection.classList.remove('hidden');
    renderModelInfo(device.modelId);
  } else {
    modelSection.classList.add('hidden');
  }

  // Fast Pair GATT Characteristics
  const fpGattSection = document.getElementById('fast-pair-gatt-section');
  const fpService = device.connected && device.services && device.services.find(s => isFastPairService(s.uid));
  if (fpService) {
    fpGattSection.classList.remove('hidden');
    const charBox = document.getElementById('characteristics-list-box');
    if (fpService.characteristics && fpService.characteristics.length > 0) {
      charBox.innerHTML = fpService.characteristics.map(c => `
        <div class="read-item">
          <span>${CHARACTERISTICS_MAP[c] || 'Unknown characteristic'}</span>
          <span class="text-hint font-mono">${c}</span>
        </div>
      `).join('');
    } else {
      charBox.textContent = 'No characteristics found';
    }
  } else {
    fpGattSection.classList.add('hidden');
  }

  // GATT Services
  const servicesBox = document.getElementById('gatt-services-box');
  if (!device.connected) {
    servicesBox.innerHTML = `
      <div class="center-placeholder compact">
        Connection required for services
        <button id="btn-connect-services-inner" class="btn btn-secondary btn-sm mt-2">Connect</button>
      </div>
    `;
    const btnInner = document.getElementById('btn-connect-services-inner');
    if (btnInner) btnInner.addEventListener('click', toggleConnectDevice);
  } else {
    if (device.services && device.services.length > 0) {
      servicesBox.innerHTML = device.services.map(s => `
        <div class="read-item">
          <span class="font-semibold">${s.name || 'Unknown service'}</span>
          <span class="text-muted text-sm">(${s.uid})</span>
        </div>
      `).join('');
    } else {
      servicesBox.textContent = 'No services discovered';
    }
  }

  // Service Data
  const serviceDataBox = document.getElementById('service-data-box');
  const nonFpsData = device.serviceData ? device.serviceData.filter(s => !isFastPairService(s.uid)) : [];
  if (nonFpsData.length > 0) {
    serviceDataBox.innerHTML = nonFpsData.map(s => `
      <div class="read-item">
        <div><strong class="font-medium">${s.type}</strong> <span class="text-muted text-sm">(${s.uid})</span></div>
        <div class="font-mono">${typeof s.data === 'string' ? s.data : s.data.value}</div>
      </div>
    `).join('');
  } else {
    serviceDataBox.textContent = 'No data available';
  }
}

function renderModelInfo(modelIdObj) {
  const sourceBadge = document.getElementById('model-source-badge');
  sourceBadge.textContent = modelIdObj.from === 'advertisement' ? 'From advertisement' : (modelIdObj.from === 'characteristic' ? 'From characteristic' : 'Manual');

  const val = modelIdObj.value;
  document.getElementById('model-id-val').textContent = `${val} (${val.toString(16)})`;

  const contentBlock = document.getElementById('model-card-content');
  const errorBlock = document.getElementById('model-error-container');

  // Emit socket to get info
  state.socket.emit('modelData', val, (response) => {
    if (!response.ok || !response.result) {
      contentBlock.querySelector('.model-img-wrapper').classList.add('hidden');
      contentBlock.querySelector('.model-details').classList.add('hidden');
      errorBlock.classList.remove('hidden');
      document.getElementById('model-error-msg').textContent = response.error || 'Failed to fetch model info';
    } else {
      const data = response.result;
      contentBlock.querySelector('.model-img-wrapper').classList.remove('hidden');
      contentBlock.querySelector('.model-details').classList.remove('hidden');
      errorBlock.classList.add('hidden');

      const imgWrapper = document.getElementById('model-image-container');
      if (data.image) {
        imgWrapper.innerHTML = `<img src="data:image/png;base64,${data.image}" alt="${data.name}">`;
      } else {
        imgWrapper.innerHTML = `<div class="text-muted text-sm">No Image</div>`;
      }

      document.getElementById('model-name-val').textContent = data.name || '-';
      document.getElementById('model-company-val').textContent = data.companyName || '-';
      document.getElementById('model-type-val').textContent = data.deviceType || '-';
      document.getElementById('model-features-val').textContent = data.features ? data.features.join(', ') : '-';
      document.getElementById('model-internal-val').textContent = data.displayName || '-';
    }
  });
}

// Action Handlers
function toggleConnectDevice() {
  const device = state.devicesMap.get(state.selectedAddress);
  if (!device) return;

  const spinner = document.getElementById('connect-spinner');
  spinner.classList.remove('hidden');

  const action = device.connected ? 'disconnectFromDevice' : 'connectToDevice';
  state.socket.emit(action, device.address, (res) => {
    spinner.classList.add('hidden');
    if (res.ok) {
      showToast(device.connected ? 'Disconnected from device' : 'Connected to device', 'success');
    } else {
      showToast(`Error: ${res.error}`, 'error');
    }
  });
}

function unpairDevice() {
  const device = state.devicesMap.get(state.selectedAddress);
  if (!device) return;

  const spinner = document.getElementById('unpair-spinner');
  spinner.classList.remove('hidden');

  state.socket.emit('unpair', device.address, (res) => {
    spinner.classList.add('hidden');
    if (res.ok) {
      showToast('Unpaired device successfully', 'success');
    } else {
      showToast(`Could not unpair device: ${res.error}`, 'error');
    }
  });
}

function handleReadModelId() {
  const device = state.devicesMap.get(state.selectedAddress);
  if (!device) return;

  showToast('Reading Model ID...', 'info');
  state.socket.emit('readModelId', device.address, (res) => {
    if (!res.ok) {
      if (res.error !== 'cancelled') {
        showToast(`Could not read Model ID: ${res.error}`, 'error');
      }
    } else {
      state.readModelResponse = res.result;
      document.getElementById('read-model-id-num').textContent = res.result.modelId;
      document.getElementById('read-model-name-str').textContent = res.result.model ? res.result.model.name : '-';
      document.getElementById('read-model-mfg-str').textContent = res.result.model ? res.result.model.companyName : '-';
      openModal('modal-save-read-model-id');
    }
  });
}

function confirmSaveReadModelId() {
  if (!state.selectedAddress || !state.readModelResponse) return;
  const spinner = document.getElementById('save-model-id-spinner');
  spinner.classList.remove('hidden');

  state.socket.emit('saveModelId', state.selectedAddress, state.readModelResponse.modelId, (res) => {
    spinner.classList.add('hidden');
    closeModal('modal-save-read-model-id');
    showToast('Model ID saved', 'success');
  });
}

// Setup Event Listeners
function setupEventListeners() {
  // Re-sort
  document.getElementById('resort-btn').addEventListener('click', () => {
    const devices = Array.from(state.devicesMap.values());
    devices.sort((a, b) => (b.rssi || 0) - (a.rssi || 0));
    state.devicesMap.clear();
    devices.forEach(d => state.devicesMap.set(d.address, d));
    renderDeviceLists();
    showToast('Devices re-sorted by RSSI', 'info');
  });

  // Modal Open Buttons
  document.getElementById('info-btn').addEventListener('click', () => openModal('modal-info'));
  document.getElementById('close-info-modal-btn').addEventListener('click', () => {
    try { localStorage.setItem('closedWelcome', 'yes'); } catch (e) {}
    closeModal('modal-info');
  });

  document.getElementById('troubleshooting-btn').addEventListener('click', () => openModal('modal-troubleshooting'));
  document.getElementById('cancel-troubleshooting-btn').addEventListener('click', () => closeModal('modal-troubleshooting'));

  document.getElementById('confirm-reset-btn').addEventListener('click', async () => {
    const spinner = document.getElementById('reset-spinner');
    const errText = document.getElementById('reset-error-msg');
    spinner.classList.remove('hidden');
    errText.classList.add('hidden');

    try {
      const res = await fetch('/reset', { method: 'POST' });
      if (!res.ok) throw new Error(await res.text());
      closeModal('modal-troubleshooting');
      showToast('Adapter reset successfully!', 'success');
    } catch (e) {
      errText.textContent = `Error: ${e.message}`;
      errText.classList.remove('hidden');
    } finally {
      spinner.classList.add('hidden');
    }
  });

  document.getElementById('task-controller-btn').addEventListener('click', () => openModal('modal-task'));
  document.getElementById('close-task-modal-btn').addEventListener('click', () => closeModal('modal-task'));
  document.getElementById('btn-cancel-task').addEventListener('click', cancelActiveTask);

  // Device Detail Actions
  document.getElementById('btn-toggle-connect').addEventListener('click', toggleConnectDevice);
  document.getElementById('btn-unpair').addEventListener('click', unpairDevice);
  document.getElementById('btn-read-model-id').addEventListener('click', handleReadModelId);
  document.getElementById('cancel-save-model-id-btn').addEventListener('click', () => closeModal('modal-save-read-model-id'));
  document.getElementById('confirm-save-model-id-btn').addEventListener('click', confirmSaveReadModelId);

  // Set Model ID Modal
  document.getElementById('btn-set-model-id').addEventListener('click', () => {
    const dev = state.devicesMap.get(state.selectedAddress);
    if (dev && dev.modelId) {
      document.getElementById('input-model-id').value = dev.modelId.value;
      updateKnownDevicePresetSelect(dev.modelId.value.toString());
    } else {
      document.getElementById('input-model-id').value = '';
      document.getElementById('select-known-device').value = 'custom';
    }
    openModal('modal-set-model-id');
  });

  document.getElementById('cancel-model-id-btn').addEventListener('click', () => closeModal('modal-set-model-id'));

  document.getElementById('select-known-device').addEventListener('change', (e) => {
    const val = e.target.value;
    if (val !== 'custom') {
      document.getElementById('input-model-id').value = val;
    }
  });

  document.getElementById('set-model-id-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const val = document.getElementById('input-model-id').value.trim();
    const num = Number(val);
    if (isNaN(num)) {
      showToast('Model ID must be a valid number', 'error');
      return;
    }

    state.socket.emit('saveModelId', state.selectedAddress, num, () => {
      closeModal('modal-set-model-id');
      showToast('Model ID set successfully', 'success');
    });
  });

  // Attack Setup Modal
  document.getElementById('btn-open-attack').addEventListener('click', openAttackModal);
  document.getElementById('cancel-attack-config-btn').addEventListener('click', () => closeModal('modal-attack'));
  document.getElementById('select-attack-type').addEventListener('change', onAttackTypeChange);
  document.getElementById('attack-config-form').addEventListener('submit', handleAttackSubmit);

  // Attack Progress & Results
  document.getElementById('btn-cancel-attack').addEventListener('click', cancelActiveTask);
  document.getElementById('btn-toggle-result-logs').addEventListener('click', () => {
    state.showResultLogs = !state.showResultLogs;
    document.getElementById('btn-toggle-result-logs').textContent = state.showResultLogs ? 'Hide logs' : 'Show logs';
    if (state.showResultLogs) {
      document.getElementById('result-content-view').classList.add('hidden');
      document.getElementById('result-logs-view').classList.remove('hidden');
    } else {
      document.getElementById('result-content-view').classList.remove('hidden');
      document.getElementById('result-logs-view').classList.add('hidden');
    }
  });
  document.getElementById('btn-close-result-modal').addEventListener('click', () => closeModal('modal-attack-result'));
}

function updateKnownDevicePresetSelect(valStr) {
  const sel = document.getElementById('select-known-device');
  const num = Number(valStr);
  const match = Object.values(KNOWN_MODEL_IDS).find(id => id === num);
  sel.value = match ? match.toString() : 'custom';
}

function openAttackModal() {
  const device = state.devicesMap.get(state.selectedAddress);
  if (!device) return;

  const warnNotInSet = document.getElementById('alert-model-not-in-set');
  const warnNotSet = document.getElementById('alert-model-not-set');
  const submitBtn = document.getElementById('submit-attack-btn');

  if (!device.modelId) {
    warnNotSet.classList.remove('hidden');
    warnNotInSet.classList.add('hidden');
    submitBtn.disabled = true;
  } else {
    warnNotSet.classList.add('hidden');
    submitBtn.disabled = false;

    const isKnown = Object.values(KNOWN_MODEL_IDS).includes(device.modelId.value);
    if (!isKnown) {
      warnNotInSet.classList.remove('hidden');
    } else {
      warnNotInSet.classList.add('hidden');
    }
  }

  document.getElementById('select-attack-type').value = '';
  onAttackTypeChange();
  openModal('modal-attack');
}

function onAttackTypeChange() {
  const type = document.getElementById('select-attack-type').value;
  state.activeAttackType = type;

  document.getElementById('info-attack-predicate').classList.toggle('hidden', type !== 'pairingStatePredicate');
  document.getElementById('info-attack-nonce').classList.toggle('hidden', type !== 'nonceReuse');
  document.getElementById('info-attack-curve').classList.toggle('hidden', type !== 'invalidCurve');
  document.getElementById('predicate-options-container').classList.toggle('hidden', type !== 'pairingStatePredicate');
}

function handleAttackSubmit(e) {
  e.preventDefault();
  const device = state.devicesMap.get(state.selectedAddress);
  if (!device) return;

  const attackType = document.getElementById('select-attack-type').value;
  if (!attackType) return;

  const reconnect = document.getElementById('chk-reconnect').checked;
  const options = attackType === 'pairingStatePredicate' ? {
    switchBack: document.getElementById('chk-opt-switch-back').checked,
    bond: document.getElementById('chk-opt-bond').checked,
    writeAccountKey: document.getElementById('chk-opt-write-key').checked,
  } : {};

  closeModal('modal-attack');

  // Reset logs
  state.attackProgressLogs = [];
  const streamConsole = document.getElementById('attack-logs-stream');
  streamConsole.innerHTML = '';
  appendAttackLog('Sent attack request');

  openModal('modal-attack-progress');

  // Listen for attackProgress
  const onUpdate = (update) => {
    const timeStr = new Date(update.timestamp).toTimeString().split(' ')[0] + '.' + String(new Date(update.timestamp).getMilliseconds()).padStart(3, '0');
    appendAttackLog(`[${timeStr}] ${update.message}`);
  };

  state.socket.on('attackProgress', onUpdate);

  state.socket.emit('attack', device.address, attackType, reconnect, options, (res) => {
    state.socket.off('attackProgress', onUpdate);
    closeModal('modal-attack-progress');
    showAttackResults(res);
  });
}

function appendAttackLog(msg) {
  state.attackProgressLogs.push(msg);
  const streamConsole = document.getElementById('attack-logs-stream');
  const line = document.createElement('div');
  line.className = 'log-line';
  line.textContent = msg;
  streamConsole.appendChild(line);
  streamConsole.scrollTop = streamConsole.scrollHeight;
}

function showAttackResults(result) {
  state.currentAttackResult = result;
  state.showResultLogs = false;
  document.getElementById('btn-toggle-result-logs').textContent = 'Show logs';
  document.getElementById('result-content-view').classList.remove('hidden');
  document.getElementById('result-logs-view').classList.add('hidden');

  const titleEl = document.getElementById('result-modal-title');
  const iconContainer = document.getElementById('result-icon-container');
  const summaryText = document.getElementById('result-summary-text');
  const attExpl = document.getElementById('result-att-explanation');
  const troubleshootGuide = document.getElementById('result-troubleshoot-guide');

  attExpl.classList.add('hidden');
  troubleshootGuide.classList.add('hidden');

  if (result.ok) {
    titleEl.textContent = 'Attack successful!';
    titleEl.className = 'modal-title text-center text-success';
    iconContainer.innerHTML = `<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#10b981" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;
    const secs = Math.round(result.result * 10) / 10000;
    summaryText.textContent = `Attack completed successfully in ${secs}s`;
  } else {
    titleEl.textContent = 'Attack failed';
    titleEl.className = 'modal-title text-center text-danger';
    iconContainer.innerHTML = `<svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`;
    summaryText.textContent = result.error || 'Attack encountered an error.';

    const attInfo = extractAttErrorInfo(result.error);
    if (attInfo) {
      attExpl.classList.remove('hidden');
      if (attInfo.code === 14 || attInfo.code === 129) {
        attExpl.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
          <div>
            <strong>ATT error ${attInfo.codeStr}</strong>
            <p>This error indicates a generic server-side failure on the accessory, often indicating that the device has rejected the request.</p>
            ${state.activeAttackType === 'pairingStatePredicate' ? `
              <p>This indicates that the target device is not vulnerable, and is correctly rejecting pairing requests while not in pairing mode. However, this error sometimes occurs for vulnerable devices as well.<br>We recommend <strong>retrying the attack</strong> a couple of times.</p>
            ` : `
              <p>Try performing this attack again, and ensure that the target device is in pairing mode.</p>
            `}
          </div>
        `;
      } else {
        attExpl.innerHTML = `
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
          <div>
            <strong>About this error (${attInfo.title})</strong>
            <p>${attInfo.description}</p>
            <p>Try performing the attack again, or try restarting the Bluetooth adapter.</p>
          </div>
        `;
      }
    } else {
      troubleshootGuide.classList.remove('hidden');
      troubleshootGuide.innerHTML = `
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>
        <div>
          <strong>Troubleshooting steps for failed attacks</strong>
          <ul style="margin-left: 16px; margin-top: 4px;">
            <li>Retry the attack</li>
            <li>Disconnect from the target device and reconnect</li>
            <li>Restart the target device</li>
            <li>Restart the Bluetooth adapter using the troubleshooting menu</li>
          </ul>
        </div>
      `;
    }
  }

  // Populate result logs console
  const logsConsole = document.getElementById('result-logs-console');
  logsConsole.innerHTML = state.attackProgressLogs.map(l => `<div class="log-line">${l}</div>`).join('');

  openModal('modal-attack-result');
}

function cancelActiveTask() {
  const spinner = document.getElementById('cancel-task-spinner') || document.getElementById('cancel-attack-spinner');
  if (spinner) spinner.classList.remove('hidden');

  state.socket.emit('cancelCurrentTask', (res) => {
    if (spinner) spinner.classList.add('hidden');
    if (res.ok) {
      showToast('Task cancelled successfully', 'info');
      closeModal('modal-task');
      closeModal('modal-attack-progress');
    } else {
      showToast(`Could not cancel task: ${res.error}`, 'error');
    }
  });
}

function updateTaskControllerUI() {
  const btnText = document.getElementById('task-btn-text');
  const btnSpinner = document.getElementById('task-btn-spinner');
  const noTaskMsg = document.getElementById('no-tasks-msg');
  const taskBox = document.getElementById('active-task-box');

  if (state.currentTask) {
    btnText.textContent = 'Task in progress...';
    btnSpinner.classList.remove('hidden');

    noTaskMsg.classList.add('hidden');
    taskBox.classList.remove('hidden');

    document.getElementById('task-name-text').textContent = state.currentTask.name || 'Task';
    document.getElementById('task-desc-text').textContent = state.currentTask.description || '';
    document.getElementById('btn-cancel-task').disabled = !state.currentTask.cancellable;
  } else {
    btnText.textContent = 'No active tasks';
    btnSpinner.classList.add('hidden');

    noTaskMsg.classList.remove('hidden');
    taskBox.classList.add('hidden');
  }

  if (state.selectedAddress) renderDeviceDetails();
}

// Modal View Helpers
function openModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('hidden');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}
