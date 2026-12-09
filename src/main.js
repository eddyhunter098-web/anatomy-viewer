import './style.css';
import * as THREE from 'three';
import { createClient } from '@supabase/supabase-js';
import { anatomyData } from './anatomyData.js';
import {
  scene, camera, controls, loader, renderer,
  loadedSystems, interactableMeshes, fitCameraToVisible
} from './viewer.js';

const statusEl = document.getElementById('loading-status');
const connectionStatusEl = document.getElementById('connection-status');
const structureListEl = document.getElementById('structure-list');
const searchInput = document.getElementById('search-input');
const peelBtn = document.getElementById('peel-btn');
const isolateBtn = document.getElementById('isolate-btn');
const xrayBtn = document.getElementById('xray-btn');
const resetBtn = document.getElementById('reset-btn');
const detailsDiv = document.getElementById('details');
const selectionPromptEl = document.getElementById('selection-prompt');
const structureFactsEl = document.getElementById('structure-facts');
const structureUnavailableEl = document.getElementById('structure-unavailable');
const leftPanelEl = document.getElementById('left-panel');
const rightPanelEl = document.getElementById('right-panel');
const explorerToggleBtn = document.getElementById('explorer-toggle');
const detailsToggleBtn = document.getElementById('details-toggle');

const quizToggleBtn = document.getElementById('quiz-toggle-btn');
const quizBanner = document.getElementById('quiz-banner');
const quizPromptEl = document.querySelector('#quiz-prompt strong');
const quizScoreEl = document.getElementById('quiz-score');
const quizFeedbackEl = document.getElementById('quiz-feedback');
const quizSkipBtn = document.getElementById('quiz-skip-btn');
const quizExitBtn = document.getElementById('quiz-exit-btn');

let selectedMesh = null;
let isXrayActive = false;
let isIsolated = false;
let isQuizMode = false;
let quizTargetMesh = null;
let quizCorrect = 0;
let quizTotal = 0;
let quizAnswerLocked = false;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerStart = null;

function setMobilePanel(panel, button, isOpen) {
  panel.classList.toggle('mobile-collapsed', !isOpen);
  button.setAttribute('aria-expanded', String(isOpen));
  button.textContent = isOpen ? 'Hide' : 'Show';
}

explorerToggleBtn.addEventListener('click', () => {
  setMobilePanel(leftPanelEl, explorerToggleBtn, leftPanelEl.classList.contains('mobile-collapsed'));
});

detailsToggleBtn.addEventListener('click', () => {
  setMobilePanel(rightPanelEl, detailsToggleBtn, rightPanelEl.classList.contains('mobile-collapsed'));
});

function normalizeAnatomyKey(name) {
  return name
    .replace(/\.[lr]$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

const anatomyDataByName = new Map(
  Object.entries(anatomyData).map(([key, info]) => [normalizeAnatomyKey(key), info])
);

function getAnatomyInfo(name) {
  const key = normalizeAnatomyKey(name);
  const directMatch = anatomyDataByName.get(key) || anatomyDataByName.get(`${key}_muscle`);
  if (directMatch) return directMatch;

  const musclePart = key.replace(
    /^(?:(?:long|short|humeral|ulnar|radial|deep|superficial|oblique|transverse|humero_ulnar)_head_of_|scapular_spinal_part_of_)/,
    ''
  );
  if (musclePart === key) return undefined;

  const parentMatch = anatomyDataByName.get(musclePart) || anatomyDataByName.get(`${musclePart}_muscle`);
  return parentMatch ? { ...parentMatch, name: undefined } : undefined;
}

function getAnatomicalColor(meshName, systemName) {
  const lower = (meshName || '').toLowerCase();
  if (lower.includes('vein') || lower.includes('vena') || lower.includes('venous') || lower.includes('sinus')) return 0x2563eb;
  if (lower.includes('artery') || lower.includes('arterial') || lower.includes('aorta') || lower.includes('trunk') || systemName === 'cardiovascular') return 0xdc2626;
  if (lower.includes('nerve') || lower.includes('plexus') || lower.includes('ganglion') || lower.includes('cord') || systemName === 'nervous') return 0xfacc15;
  if (lower.includes('muscle') || systemName === 'muscular') return 0xb91c1c;
  if (systemName === 'skeletal') return 0xf8fafc;

  const fallback = {
    joints: 0x93c5fd,
    lymphoid: 0x22c55e,
    visceral: 0xf97316,
    regions: 0xa78bfa,
    'references points and movements': 0x38bdf8
  };
  return fallback[systemName] || 0xe2e8f0;
}

function formatMeshName(rawName) {
  if (!rawName) return 'Unnamed Structure';
  const baseName = rawName.replace(/\.[lr]$/i, '');
  return getAnatomyInfo(rawName)?.name || baseName.replace(/_/g, ' ');
}

function toggleSystem(systemName, isVisible) {
  if (loadedSystems[systemName]) {
    loadedSystems[systemName].visible = isVisible;
    if (!isVisible && selectedMesh) clearSelection();
    buildStructureList(searchInput.value);
    fitCameraToVisible();
    return;
  }
  if (!isVisible) return;

  statusEl.textContent = `Loading ${systemName}... 0%`;
  loader.load(
    `${import.meta.env.BASE_URL}models/${encodeURIComponent(systemName)}.glb`,
    (gltf) => {
      const model = gltf.scene;
      model.traverse((n) => {
        n.visible = true;
        if (n.scale.x === 0 || n.scale.y === 0 || n.scale.z === 0) n.scale.set(1, 1, 1);
      });

      model.traverse((child) => {
        if (child.isMesh) {
          if (child.name.toLowerCase().startsWith('how_to') || child.name.endsWith('g')) {
            child.visible = false;
            return;
          }
          if (child.geometry) {
            child.geometry.computeBoundingBox();
            child.geometry.computeBoundingSphere();
          }
          const colorHex = getAnatomicalColor(child.name, systemName);
          child.material = new THREE.MeshStandardMaterial({
            color: colorHex,
            roughness: 0.45,
            metalness: 0.05,
            side: THREE.DoubleSide
          });
          child.visible = true;
          child.userData.originalColor = colorHex;
          child.userData.system = systemName;
          child.userData.peeled = false;
          interactableMeshes.push(child);
        }
      });

      loadedSystems[systemName] = model;
      scene.add(model);
      statusEl.textContent = '';
      applyXrayState();
      buildStructureList(searchInput.value);
      fitCameraToVisible();
    },
    (xhr) => {
      if (xhr.total > 0) statusEl.textContent = `Loading ${systemName}... ${Math.round((xhr.loaded / xhr.total) * 100)}%`;
    },
    () => {
      statusEl.textContent = `Error loading ${systemName}.glb`;
      const cb = document.querySelector(`input[data-system="${systemName}"]`);
      if (cb) cb.checked = false;
    }
  );
}

document.querySelectorAll('#system-toggles input[type="checkbox"]').forEach((cb) => {
  cb.addEventListener('change', (e) => {
    const input = e.target;
    toggleSystem(input.dataset.system || input.value, input.checked);
  });
});

let offlineCacheReady = false;

function refreshConnectionStatus() {
  if (!navigator.onLine) {
    connectionStatusEl.textContent = 'Offline - previously loaded systems are available';
  } else if (offlineCacheReady) {
    connectionStatusEl.textContent = 'Online - loaded systems are saved for offline use';
  }
}

const chatPanel = document.getElementById('chat-panel');
const chatToggle = document.getElementById('chat-toggle');
const chatClose = document.getElementById('chat-close');
const chatNameInput = document.getElementById('chat-name');
const chatMessagesEl = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatStatus = document.getElementById('chat-status');
const CHAT_ROOM = 'Anatomy Study Room';
const CHAT_STORAGE_KEY = 'anatomy-chat-local-v1';
const seenChatMessageIds = new Set();
let studentId = localStorage.getItem('anatomy-chat-student-id');
if (!studentId) {
  studentId = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  localStorage.setItem('anatomy-chat-student-id', studentId);
}

chatNameInput.value = localStorage.getItem('anatomy-chat-name') || '';

function setChatOpen(isOpen) {
  chatPanel.classList.toggle('hidden', !isOpen);
  chatToggle.classList.toggle('hidden', isOpen);
  chatToggle.setAttribute('aria-expanded', String(isOpen));
  if (isOpen) chatInput.focus();
}

chatToggle.addEventListener('click', () => setChatOpen(true));
chatClose.addEventListener('click', () => setChatOpen(false));

chatNameInput.addEventListener('change', () => {
  const name = chatNameInput.value.trim();
  localStorage.setItem('anatomy-chat-name', name);
});

function readLocalChat() {
  try {
    return JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]');
  } catch {
    return [];
  }
}

function saveLocalChat(messages) {
  localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-100)));
}

function appendChatMessage(message) {
  const sender = String(message.sender || 'Student');
  const text = String(message.message || '');
  if (!text) return;
  if (message.id && seenChatMessageIds.has(message.id)) return;
  if (message.id) seenChatMessageIds.add(message.id);

  const wrapper = document.createElement('div');
  wrapper.className = `chat-message${message.student_id === studentId ? ' mine' : ''}`;
  const senderEl = document.createElement('strong');
  senderEl.textContent = sender;
  const textEl = document.createElement('span');
  textEl.textContent = text;
  wrapper.append(senderEl, textEl);
  chatMessagesEl.appendChild(wrapper);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function renderLocalChat() {
  chatMessagesEl.innerHTML = '';
  readLocalChat().forEach(appendChatMessage);
}

const chatChannel = 'BroadcastChannel' in window
  ? new BroadcastChannel('anatomy-study-room')
  : null;

if (chatChannel) {
  chatChannel.addEventListener('message', (event) => {
    if (event.data?.room === CHAT_ROOM) appendChatMessage(event.data);
  });
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
let supabase = null;
let sharedChatReady = false;

async function initializeChat() {
  renderLocalChat();

  if (!supabaseUrl || !supabaseKey) {
    chatStatus.textContent = 'Local chat - available on this device';
    return;
  }

  supabase = createClient(supabaseUrl, supabaseKey);
  chatStatus.textContent = 'Connecting...';

  const { data, error } = await supabase
    .from('chat_messages')
    .select('id,sender,message,student_id,created_at,room')
    .eq('room', CHAT_ROOM)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    console.error('Unable to load shared chat.', error);
    chatStatus.textContent = 'Shared chat unavailable - local mode';
    return;
  }

  chatMessagesEl.innerHTML = '';
  seenChatMessageIds.clear();
  (data || []).forEach(appendChatMessage);
  sharedChatReady = true;
  chatStatus.textContent = 'Connected - Anatomy Study Room';

  supabase
    .channel('anatomy-study-room')
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'chat_messages',
      filter: `room=eq.${CHAT_ROOM}`
    }, (payload) => appendChatMessage(payload.new))
    .subscribe();
}

chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;

  const sender = chatNameInput.value.trim() || 'Student';
  localStorage.setItem('anatomy-chat-name', sender);
  const message = {
    room: CHAT_ROOM,
    sender,
    message: text,
    student_id: studentId,
    created_at: new Date().toISOString()
  };

  chatInput.value = '';

  if (sharedChatReady && supabase) {
    chatStatus.textContent = 'Sending...';
    const { data, error } = await supabase
      .from('chat_messages')
      .insert({ room: CHAT_ROOM, sender, message: text, student_id: studentId })
      .select('id,sender,message,student_id,created_at,room')
      .single();

    if (error) {
      console.error('Unable to send shared chat message.', error);
      sharedChatReady = false;
      chatStatus.textContent = 'Shared send failed - saved locally';
    } else {
      appendChatMessage(data);
      chatStatus.textContent = 'Connected - Anatomy Study Room';
      return;
    }
  }

  const localMessages = readLocalChat();
  localMessages.push(message);
  saveLocalChat(localMessages);
  appendChatMessage(message);
  chatChannel?.postMessage(message);
});

function initializeApp() {
  window.addEventListener('online', refreshConnectionStatus);
  window.addEventListener('offline', refreshConnectionStatus);

  if (!import.meta.env.PROD) {
    connectionStatusEl.textContent = 'Offline caching is enabled in the deployed app';
    toggleSystem('skeletal', true);
    return;
  }

  if (!('serviceWorker' in navigator)) {
    connectionStatusEl.textContent = 'Offline caching is not supported by this browser';
    toggleSystem('skeletal', true);
    return;
  }

  connectionStatusEl.textContent = 'Preparing offline support...';
  navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`)
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      offlineCacheReady = true;
      refreshConnectionStatus();
      toggleSystem('skeletal', true);
    })
    .catch((error) => {
      console.error('Service worker registration failed.', error);
      connectionStatusEl.textContent = 'Offline setup failed; online use is still available';
      toggleSystem('skeletal', true);
    });
}

initializeApp();
initializeChat();
setChatOpen(!window.matchMedia('(max-width: 760px)').matches);

function buildStructureList(filterText = '') {
  structureListEl.innerHTML = '';
  if (isQuizMode) {
    structureListEl.innerHTML = '<li style="color:#9ca3af;cursor:default;">Hidden during Quiz Mode</li>';
    return;
  }
  const query = filterText.toLowerCase();
  interactableMeshes.forEach((mesh) => {
    if (!loadedSystems[mesh.userData.system]?.visible) return;
    const displayName = formatMeshName(mesh.name);
    if (!displayName.toLowerCase().includes(query) && !mesh.name.toLowerCase().includes(query)) return;

    const li = document.createElement('li');
    li.className = 'structure-item';
    li.textContent = displayName;
    if (mesh === selectedMesh) li.classList.add('selected');
    if (mesh.userData.peeled) li.classList.add('peeled');
    li.addEventListener('click', () => {
      if (isIsolated) exitIsolateMode();
      mesh.userData.peeled = false;
      mesh.visible = true;
      selectStructure(mesh);
    });
    structureListEl.appendChild(li);
  });
}

searchInput.addEventListener('input', (e) => buildStructureList(e.target.value));

function updateInfoPanel(meshName) {
  const info = getAnatomyInfo(meshName);
  document.getElementById('structure-name').textContent = info?.name || formatMeshName(meshName);

  if (info) {
    document.getElementById('origin-label').textContent = info.origin ? 'Origin' : 'Location';
    document.getElementById('origin').textContent = info.origin || info.location || '—';
    document.getElementById('insertion-label').textContent = info.insertion ? 'Insertion' : 'Relations / attachments';
    document.getElementById('insertion').textContent = info.insertion || info.relations || '—';
    document.getElementById('action-label').textContent = info.action ? 'Action' : 'Function';
    document.getElementById('action').textContent = info.action || info.function || '—';
    document.getElementById('blood').textContent = info.bloodSupply || '—';
    document.getElementById('nerve').textContent = info.innervation || '—';
    document.getElementById('clinical').textContent = info.clinicalRelevance || '—';
  } else {
    document.getElementById('origin').textContent = '';
    document.getElementById('insertion').textContent = '';
    document.getElementById('action').textContent = '';
    document.getElementById('blood').textContent = '';
    document.getElementById('nerve').textContent = '';
    document.getElementById('clinical').textContent = '';
  }
  structureFactsEl.classList.toggle('hidden', !info);
  structureUnavailableEl.classList.toggle('hidden', Boolean(info));
  if (!info) {
    structureUnavailableEl.textContent = `Specific information for "${formatMeshName(meshName)}" has not been added to the database yet.`;
  }
  selectionPromptEl.classList.add('hidden');
  detailsDiv.classList.remove('hidden');
}

function selectStructure(mesh) {
  if (selectedMesh) selectedMesh.material.color.setHex(selectedMesh.userData.originalColor);
  selectedMesh = mesh;
  if (window.matchMedia('(max-width: 760px)').matches) {
    setMobilePanel(leftPanelEl, explorerToggleBtn, false);
    setMobilePanel(rightPanelEl, detailsToggleBtn, true);
  }
  selectedMesh.material.color.setHex(0x10b981);
  peelBtn.disabled = false;
  isolateBtn.disabled = false;
  applyXrayState();
  updateInfoPanel(selectedMesh.name);
  buildStructureList(searchInput.value);
}

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  pointerStart = { x: event.clientX, y: event.clientY, pointerId: event.pointerId };
});

renderer.domElement.addEventListener('pointerup', (event) => {
  if (!pointerStart || event.pointerId !== pointerStart.pointerId) return;
  const start = pointerStart;
  pointerStart = null;
  if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 5) return;

  const bounds = renderer.domElement.getBoundingClientRect();
  pointer.set(
    ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
    -((event.clientY - bounds.top) / bounds.height) * 2 + 1
  );
  raycaster.setFromCamera(pointer, camera);

  const visibleMeshes = interactableMeshes.filter(
    (mesh) => mesh.visible && loadedSystems[mesh.userData.system]?.visible
  );
  const [hit] = raycaster.intersectObjects(visibleMeshes, false);
  if (!hit) return;

  if (isQuizMode) {
    if (quizAnswerLocked) return;
    quizAnswerLocked = true;
    if (hit.object === quizTargetMesh) {
      quizCorrect++;
      quizTotal++;
      quizFeedbackEl.textContent = 'Correct!';
      quizFeedbackEl.style.color = '#86efac';
    } else {
      quizTotal++;
      quizFeedbackEl.textContent = `Not quite - try another structure`;
      quizFeedbackEl.style.color = '#fca5a5';
    }
    quizScoreEl.textContent = `Score: ${quizCorrect} / ${quizTotal}`;
    window.setTimeout(pickNextQuizTarget, 650);
    return;
  }

  selectStructure(hit.object);
});

renderer.domElement.addEventListener('pointercancel', () => {
  pointerStart = null;
});

function clearSelection() {
  if (selectedMesh) selectedMesh.material.color.setHex(selectedMesh.userData.originalColor);
  selectedMesh = null;
  if (window.matchMedia('(max-width: 760px)').matches) {
    setMobilePanel(rightPanelEl, detailsToggleBtn, false);
  }
  peelBtn.disabled = true;
  if (!isIsolated) isolateBtn.disabled = true;
  applyXrayState();
  detailsDiv.classList.add('hidden');
  selectionPromptEl.classList.remove('hidden');
}

function exitIsolateMode() {
  isIsolated = false;
  isolateBtn.textContent = 'Isolate';
  isolateBtn.classList.remove('active');
  interactableMeshes.forEach((m) => (m.visible = !m.userData.peeled));
  buildStructureList(searchInput.value);
  fitCameraToVisible();
}

peelBtn.addEventListener('click', () => {
  if (!selectedMesh) return;
  const meshToPeel = selectedMesh;
  if (isIsolated) exitIsolateMode();
  meshToPeel.userData.peeled = true;
  meshToPeel.visible = false;
  clearSelection();
  buildStructureList(searchInput.value);
});

isolateBtn.addEventListener('click', () => {
  if (isIsolated) return exitIsolateMode();
  if (!selectedMesh) return;
  isIsolated = true;
  isolateBtn.textContent = 'Exit Isolate';
  isolateBtn.classList.add('active');
  interactableMeshes.forEach((m) => (m.visible = m === selectedMesh));

  const box = new THREE.Box3().setFromObject(selectedMesh);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z, 0.08);
  controls.target.copy(center);
  camera.position.set(center.x, center.y, center.z + maxDim * 2.4);
  controls.update();
});

resetBtn.addEventListener('click', () => {
  if (isIsolated) {
    isIsolated = false;
    isolateBtn.textContent = 'Isolate';
    isolateBtn.classList.remove('active');
  }
  interactableMeshes.forEach((mesh) => {
    mesh.userData.peeled = false;
    mesh.visible = true;
  });
  clearSelection();
  buildStructureList(searchInput.value);
  fitCameraToVisible();
});

function applyXrayState() {
  interactableMeshes.forEach((mesh) => {
    mesh.material.transparent = isXrayActive && mesh !== selectedMesh;
    mesh.material.opacity = mesh.material.transparent ? 0.2 : 1.0;
    mesh.material.depthWrite = !mesh.material.transparent;
    mesh.material.needsUpdate = true;
  });
}

xrayBtn.addEventListener('click', () => {
  isXrayActive = !isXrayActive;
  xrayBtn.textContent = isXrayActive ? 'X-Ray: ON' : 'X-Ray';
  xrayBtn.classList.toggle('active', isXrayActive);
  applyXrayState();
});

function pickNextQuizTarget() {
  const active = interactableMeshes.filter((m) => loadedSystems[m.userData.system]?.visible && m.name);
  if (!active.length) return (quizPromptEl.textContent = 'Enable an organ system!');
  quizAnswerLocked = false;
  active.forEach((m) => (m.visible = true));
  clearSelection();
  quizTargetMesh = active[Math.floor(Math.random() * active.length)];
  quizPromptEl.textContent = formatMeshName(quizTargetMesh.name);
  quizFeedbackEl.textContent = 'Rotate & peel outer layers if needed';
  quizFeedbackEl.style.color = '#9ca3af';
}

quizToggleBtn.addEventListener('click', () => {
  if (isQuizMode) {
    quizExitBtn.click();
    return;
  }
  isQuizMode = true;
  quizAnswerLocked = false;
  if (isIsolated) exitIsolateMode();
  quizCorrect = 0;
  quizTotal = 0;
  quizScoreEl.textContent = 'Score: 0 / 0';
  quizBanner.classList.remove('hidden');
  quizToggleBtn.classList.add('active');
  quizToggleBtn.textContent = 'Exit Quiz';
  searchInput.disabled = true;
  buildStructureList();
  pickNextQuizTarget();
});

quizSkipBtn.addEventListener('click', () => {
  quizTotal++;
  quizScoreEl.textContent = `Score: ${quizCorrect} / ${quizTotal}`;
  pickNextQuizTarget();
});

quizExitBtn.addEventListener('click', () => {
  isQuizMode = false;
  quizAnswerLocked = false;
  quizTargetMesh = null;
  quizBanner.classList.add('hidden');
  quizToggleBtn.classList.remove('active');
  quizToggleBtn.textContent = 'Start Quiz';
  searchInput.disabled = false;
  buildStructureList(searchInput.value);
});
