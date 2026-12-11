import './style.css';
import * as THREE from 'three';
import { createClient } from '@supabase/supabase-js';
import { anatomyData } from './anatomyData.js';
import {
  formatMeshName,
  getAnatomyInfo,
  isNervousMeshName,
  normalizeAnatomyKey,
  registerAnatomyNode
} from './anatomyLookup.js';
import {
  scene, camera, controls, loader, renderer,
  loadedSystems, interactableMeshes, fitCameraToVisible
} from './viewer.js';
import { tissueData } from './tissueData.js';
import { initTissueViewer, showTissue } from './tissueViewer.js';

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
const appTabButtons = document.querySelectorAll('#app-tabs [data-view]');
const mobileControlsToggle = document.getElementById('mobile-controls-toggle');
const studyPage = document.getElementById('study-page');
const leaderboardPage = document.getElementById('leaderboard-page');
const flashcardNameInput = document.getElementById('flashcard-name');
const flashcardStartRow = document.getElementById('flashcard-start-row');
const flashcardStartBtn = document.getElementById('flashcard-start');
const flashcardEl = document.getElementById('flashcard');
const flashcardProgressEl = document.getElementById('flashcard-progress');
const flashcardPromptEl = document.getElementById('flashcard-prompt');
const flashcardFactEl = document.getElementById('flashcard-fact');
const flashcardChoicesEl = document.getElementById('flashcard-choices');
const flashcardFeedbackEl = document.getElementById('flashcard-feedback');
const flashcardNextBtn = document.getElementById('flashcard-next');
const flashcardStatusEl = document.getElementById('flashcard-status');
const leaderboardStatusEl = document.getElementById('leaderboard-status');
const leaderboardBodyEl = document.getElementById('leaderboard-body');
const leaderboardRefreshBtn = document.getElementById('leaderboard-refresh');
const tissuesPage = document.getElementById('tissues-page');
const tissueListEl = document.getElementById('tissue-list');
const tissueSearchInput = document.getElementById('tissue-search');
const tissueStage = document.getElementById('tissue-stage');
const tissueLabelLayer = document.getElementById('tissue-label-layer');
const tissueDetailsEl = document.getElementById('tissue-details');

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
let flashcardQuestions = [];
let flashcardIndex = 0;
let flashcardCorrect = 0;
let flashcardAnswered = false;
let flashcardAdvancing = false;
let flashcardRunId = '';
let flashcardResultSaved = false;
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

function getAnatomicalColor(meshName, systemName) {
  const lower = (meshName || '').toLowerCase();
  if (lower.includes('vein') || lower.includes('vena') || lower.includes('venous') || lower.includes('sinus')) return 0x2563eb;
  if (lower.includes('artery') || lower.includes('arterial') || lower.includes('aorta') || lower.includes('trunk') || systemName === 'cardiovascular') return 0xdc2626;
  if (lower.includes('nerve') || lower.includes('plexus') || lower.includes('ganglion') || lower.includes('cord') || systemName === 'nervous') return 0xfacc15;
  if (lower.includes('muscle') || systemName === 'muscular') return 0x9a6548;
  if (systemName === 'skeletal') return 0xf8fafc;

  const fallback = {
    joints: 0x93c5fd,
    lymphoid: 0x22c55e,
    visceral: 0xf97316,
    tissue: 0xf0c6a5,
    regions: 0xa78bfa,
    'references points and movements': 0x38bdf8
  };
  return fallback[systemName] || 0xe2e8f0;
}

function createTissueModel() {
  const model = new THREE.Group();
  model.name = 'Tissue & Fascia';

  const tissueLayers = [
    { name: 'Epidermis', color: 0xd9a36f, scale: 1.02, opacity: 0.78 },
    { name: 'Dermis', color: 0xc98b78, scale: 0.98, opacity: 0.76 },
    { name: 'Hypodermis', color: 0xe4c66a, scale: 0.94, opacity: 0.72 },
    { name: 'Deep_fascia', color: 0xdde3d7, scale: 0.89, opacity: 0.58 }
  ];

  const addEllipsoid = (layer, partName, position, scale) => {
    const geometry = new THREE.SphereGeometry(1, 24, 16);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: layer.color,
      roughness: 0.72,
      metalness: 0.01,
      transparent: true,
      opacity: layer.opacity,
      side: THREE.DoubleSide,
      depthWrite: layer.name === 'Epidermis'
    }));
    mesh.name = layer.name;
    mesh.position.set(...position);
    mesh.scale.set(
      scale[0] * layer.scale,
      scale[1] * layer.scale,
      scale[2] * layer.scale
    );
    mesh.userData.originalColor = layer.color;
    mesh.userData.system = 'tissue';
    mesh.userData.peeled = false;
    mesh.userData.tissuePart = partName;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    registerAnatomyNode(mesh.name);
    interactableMeshes.push(mesh);
    model.add(mesh);
  };

  const addCapsule = (layer, partName, position, radius, length, rotationZ = 0) => {
    const geometry = new THREE.CapsuleGeometry(radius, length, 8, 16);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({
      color: layer.color,
      roughness: 0.72,
      metalness: 0.01,
      transparent: true,
      opacity: layer.opacity,
      side: THREE.DoubleSide,
      depthWrite: layer.name === 'Epidermis'
    }));
    mesh.name = layer.name;
    mesh.position.set(...position);
    mesh.rotation.z = rotationZ;
    mesh.scale.setScalar(layer.scale);
    mesh.userData.originalColor = layer.color;
    mesh.userData.system = 'tissue';
    mesh.userData.peeled = false;
    mesh.userData.tissuePart = partName;
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    registerAnatomyNode(mesh.name);
    interactableMeshes.push(mesh);
    model.add(mesh);
  };

  tissueLayers.forEach((layer) => {
    addEllipsoid(layer, 'Head', [0, 1.48, 0], [0.16, 0.21, 0.16]);
    addEllipsoid(layer, 'Neck', [0, 1.25, 0], [0.09, 0.15, 0.09]);
    addEllipsoid(layer, 'Torso', [0, 0.91, 0], [0.34, 0.48, 0.18]);
    addEllipsoid(layer, 'Pelvis', [0, 0.48, 0], [0.31, 0.25, 0.19]);
    addCapsule(layer, 'Left upper arm', [-0.43, 0.98, 0], 0.075, 0.28, -0.18);
    addCapsule(layer, 'Right upper arm', [0.43, 0.98, 0], 0.075, 0.28, 0.18);
    addCapsule(layer, 'Left forearm', [-0.52, 0.56, 0], 0.065, 0.30, -0.12);
    addCapsule(layer, 'Right forearm', [0.52, 0.56, 0], 0.065, 0.30, 0.12);
    addCapsule(layer, 'Left thigh', [-0.20, 0.08, 0], 0.105, 0.38);
    addCapsule(layer, 'Right thigh', [0.20, 0.08, 0], 0.105, 0.38);
    addCapsule(layer, 'Left lower leg', [-0.21, -0.43, 0], 0.075, 0.42);
    addCapsule(layer, 'Right lower leg', [0.21, -0.43, 0], 0.075, 0.42);
    addEllipsoid(layer, 'Feet', [-0.21, -0.72, 0.05], [0.09, 0.05, 0.16]);
    addEllipsoid(layer, 'Feet', [0.21, -0.72, 0.05], [0.09, 0.05, 0.16]);
  });

  model.visible = true;
  return model;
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

  if (systemName === 'tissue') {
    statusEl.textContent = 'Building tissue model...';
    const model = createTissueModel();
    loadedSystems[systemName] = model;
    scene.add(model);
    statusEl.textContent = '';
    applyXrayState();
    buildStructureList(searchInput.value);
    fitCameraToVisible();
    return;
  }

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
          if (systemName === 'visceral' && isNervousMeshName(child.name)) {
            child.visible = false;
            child.userData.exportContaminant = 'nervous';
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
          registerAnatomyNode(child.name);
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
const chatReplyPreview = document.getElementById('chat-reply-preview');
const chatReplyPreviewSender = document.getElementById('chat-reply-preview-sender');
const chatReplyPreviewText = document.getElementById('chat-reply-preview-text');
const chatReplyCancel = document.getElementById('chat-reply-cancel');
const CHAT_ROOM = 'Anatomy Study Room';
const MOBILE_UI_IDLE_DELAY = 5000;
let mobileUiHideTimeout = null;

function isMobileExplorer() {
  return window.matchMedia('(max-width: 760px)').matches && document.body.dataset.view === 'explorer';
}

function clearMobileUiHideTimeout() {
  if (mobileUiHideTimeout !== null) {
    window.clearTimeout(mobileUiHideTimeout);
    mobileUiHideTimeout = null;
  }
}

function scheduleMobileUiAutoHide() {
  clearMobileUiHideTimeout();
  if (!isMobileExplorer()) {
    document.body.classList.remove('mobile-ui-hidden');
    return;
  }

  document.body.classList.remove('mobile-ui-hidden');
  if (!chatPanel.classList.contains('hidden')) return;

  mobileUiHideTimeout = window.setTimeout(() => {
    mobileUiHideTimeout = null;
    const activeElement = document.activeElement;
    const isEditingText = activeElement?.matches('input, textarea, select, [contenteditable="true"]') &&
      !chatPanel.contains(activeElement) &&
      activeElement.getClientRects().length > 0;
    if (!isMobileExplorer() || !chatPanel.classList.contains('hidden') || isEditingText) return;
    document.body.classList.add('mobile-ui-hidden');
  }, MOBILE_UI_IDLE_DELAY);
}

document.addEventListener('pointerdown', (event) => {
  if (!isMobileExplorer() || mobileControlsToggle.contains(event.target)) return;
  if (document.body.classList.contains('mobile-ui-hidden') && !renderer.domElement.contains(event.target)) return;
  scheduleMobileUiAutoHide();
}, true);

renderer.domElement.addEventListener('pointermove', (event) => {
  if (event.buttons !== 0) scheduleMobileUiAutoHide();
});

mobileControlsToggle.addEventListener('click', scheduleMobileUiAutoHide);

document.addEventListener('focusout', () => {
  if (isMobileExplorer() &&
      chatPanel.classList.contains('hidden') &&
      !document.body.classList.contains('mobile-ui-hidden')) {
    scheduleMobileUiAutoHide();
  }
});

window.addEventListener('resize', scheduleMobileUiAutoHide);

const CHAT_STORAGE_KEY = 'anatomy-chat-local-v1';
const CHAT_LEGACY_MESSAGE_COLUMNS = 'id,sender,message,student_id,created_at,room';
const CHAT_LEGACY_REPLY_MESSAGE_COLUMNS = `${CHAT_LEGACY_MESSAGE_COLUMNS},reply_to_id,reply_to_sender,reply_to_message`;
const CHAT_BASE_MESSAGE_COLUMNS = `${CHAT_LEGACY_MESSAGE_COLUMNS},owner_id`;
const CHAT_REPLY_MESSAGE_COLUMNS = `${CHAT_LEGACY_REPLY_MESSAGE_COLUMNS},owner_id`;
const seenChatMessageIds = new Set();
let activeReply = null;
let chatOwnerId = null;
let studentId = localStorage.getItem('anatomy-chat-student-id');
if (!studentId) {
  studentId = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  localStorage.setItem('anatomy-chat-student-id', studentId);
}

chatNameInput.value = localStorage.getItem('anatomy-chat-name') || '';
flashcardNameInput.value = chatNameInput.value;

const FLASHCARD_ROUND_SIZE = 10;

function createFlashcardQuestionPool() {
  const entriesByName = new Map();
  Object.entries(anatomyData).forEach(([key, info]) => {
    const name = info.name || key.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
    const normalizedName = normalizeAnatomyKey(name);
    if (normalizedName && !entriesByName.has(normalizedName)) entriesByName.set(normalizedName, { name, info });
  });

  tissueData.forEach((tissue) => {
    const name = tissue.name;
    const normalizedName = normalizeAnatomyKey(name);
    if (normalizedName && !entriesByName.has(normalizedName)) {
      entriesByName.set(normalizedName, {
        name,
        info: {
          location: tissue.location,
          function: tissue.function,
          tissueFeatures: tissue.features
        }
      });
    }
  });

  const entries = [...entriesByName.values()];
  const fields = [
    ['clinicalRelevance', 'clinical relevance', 5],
    ['innervation', 'innervation', 5],
    ['bloodSupply', 'blood supply', 5],
    ['location', 'location', 3],
    ['action', 'function', 3],
    ['function', 'function', 3],
    ['tissueFeatures', 'histology and tissue feature', 4]
  ];
  const questions = [];

  entries.forEach((entry) => {
    fields.forEach(([field, label, weight]) => {
      const fact = entry.info[field]?.trim();
      if (!fact || fact.length > 280) return;
      const sourceText = `${entry.name} ${fact}`.toLowerCase();
      const sourceWords = new Set(sourceText.match(/[a-z]{4,}/g) || []);
      const rankedCandidates = entries
        .filter((candidate) => candidate.name !== entry.name)
        .map((candidate) => {
          const candidateText = `${candidate.name} ${Object.values(candidate.info).join(' ')}`.toLowerCase();
          const candidateWords = candidateText.match(/[a-z]{4,}/g) || [];
          let overlap = 0;
          candidateWords.forEach((word) => {
            if (sourceWords.has(word)) overlap++;
          });
          const sameFirstWord = candidate.name.toLowerCase().split(/\s+/)[0] === entry.name.toLowerCase().split(/\s+/)[0];
          return { name: candidate.name, score: overlap * 3 + (sameFirstWord ? 5 : 0) + Math.random() };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 3)
        .map((candidate) => candidate.name);

      questions.push({
        name: entry.name,
        label,
        fact,
        weight,
        choices: shuffleArray([
          entry.name,
          ...rankedCandidates
        ])
      });
    });
  });

  const weightedPool = [];
  const groups = new Map();
  questions.forEach((question) => {
    if (!groups.has(question.weight)) groups.set(question.weight, []);
    groups.get(question.weight).push(question);
  });
  [5, 4, 3].forEach((weight) => {
    const group = groups.get(weight) || [];
    weightedPool.push(...shuffleArray(group));
  });
  return weightedPool;
}

function shuffleArray(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
}

function createQuizRunId() {
  if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const random = Math.floor(Math.random() * 16);
    return (character === 'x' ? random : (random & 0x3) | 0x8).toString(16);
  });
}

let activeTissueId = '';
let tissueViewerReady = false;

function renderTissueDetails(item) {
  tissueDetailsEl.innerHTML = `
    <h1>${item.name}</h1>
    <p class="tissue-category">${item.group}</p>
    <div class="tissue-detail"><strong>Overview</strong><span>${item.description}</span></div>
    <div class="tissue-detail"><strong>Location</strong><span>${item.location}</span></div>
    <div class="tissue-detail"><strong>Key features</strong><span>${item.features}</span></div>
    <div class="tissue-detail"><strong>Function</strong><span>${item.function}</span></div>
  `;
}

function selectTissue(item) {
  activeTissueId = item.id;
  tissueListEl.querySelectorAll('.tissue-item').forEach((button) => {
    button.classList.toggle('active', button.dataset.tissueId === item.id);
  });
  renderTissueDetails(item);
  showTissue(item, tissueStage, tissueLabelLayer);
}

function renderTissueList(filter = '') {
  const term = filter.trim().toLowerCase();
  tissueListEl.replaceChildren();
  const groups = [...new Set(tissueData.map((item) => item.group))];
  groups.forEach((group) => {
    const items = tissueData.filter((item) =>
      item.group === group &&
      (!term || `${item.name} ${item.description} ${item.location} ${item.features}`.toLowerCase().includes(term))
    );
    if (!items.length) return;
    const heading = document.createElement('div');
    heading.className = 'tissue-group-title';
    heading.textContent = group;
    tissueListEl.appendChild(heading);
    items.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'tissue-item';
      button.dataset.tissueId = item.id;
      button.textContent = item.name;
      button.classList.toggle('active', item.id === activeTissueId);
      button.addEventListener('click', () => selectTissue(item));
      tissueListEl.appendChild(button);
    });
  });
  if (!tissueListEl.children.length) {
    const empty = document.createElement('div');
    empty.className = 'tissue-group-title';
    empty.textContent = 'No matching tissues';
    tissueListEl.appendChild(empty);
  }
}

tissueSearchInput.addEventListener('input', () => renderTissueList(tissueSearchInput.value));
renderTissueList();

function setAppView(view) {
  document.body.dataset.view = view;
  appTabButtons.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.view === view));
  });
  studyPage.classList.toggle('hidden', view !== 'flashcards');
  leaderboardPage.classList.toggle('hidden', view !== 'leaderboard');
  tissuesPage.classList.toggle('hidden', view !== 'tissues');
  if (view === 'leaderboard') loadLeaderboard();
  if (view === 'tissues') {
    if (!tissueViewerReady) {
      initTissueViewer(tissueStage, tissueLabelLayer);
      tissueViewerReady = true;
    }
    const item = tissueData.find((candidate) => candidate.id === activeTissueId) || tissueData[0];
    selectTissue(item);
  }
  scheduleMobileUiAutoHide();
}

appTabButtons.forEach((button) => {
  button.addEventListener('click', () => setAppView(button.dataset.view));
});

function renderFlashcard() {
  const question = flashcardQuestions[flashcardIndex];
  flashcardEl.classList.remove('swiping-up');
  flashcardProgressEl.textContent = `Question ${flashcardIndex + 1} of ${flashcardQuestions.length} · Score ${flashcardCorrect}`;
  flashcardPromptEl.textContent = `Which structure matches this ${question.label}?`;
  flashcardFactEl.textContent = question.fact;
  flashcardFeedbackEl.textContent = '';
  flashcardFeedbackEl.className = '';
  flashcardChoicesEl.replaceChildren();
  question.choices.forEach((choice) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'flashcard-choice';
    button.textContent = choice;
    button.addEventListener('click', () => answerFlashcard(choice, question));
    flashcardChoicesEl.appendChild(button);
  });
  flashcardNextBtn.classList.add('hidden');
}

function answerFlashcard(choice, question) {
  if (flashcardAnswered) return;
  flashcardAnswered = true;
  const isCorrect = choice === question.name;
  if (isCorrect) flashcardCorrect++;

  flashcardChoicesEl.querySelectorAll('.flashcard-choice').forEach((button) => {
    button.disabled = true;
    if (button.textContent === question.name) button.classList.add('correct');
    else if (button.textContent === choice) button.classList.add('incorrect');
  });
  flashcardFeedbackEl.className = isCorrect ? 'correct' : 'incorrect';
  flashcardFeedbackEl.textContent = isCorrect
    ? `Correct! The answer is ${question.name}.`
    : `Not quite. The correct answer is ${question.name}.`;
  flashcardFeedbackEl.textContent += ' Swipe up or tap Next question to continue.';
  flashcardNextBtn.textContent = flashcardIndex + 1 === flashcardQuestions.length ? 'Finish round' : 'Next question';
  flashcardNextBtn.classList.remove('hidden');
}

async function advanceFlashcard() {
  if (!flashcardAnswered || flashcardAdvancing) return;
  flashcardAdvancing = true;
  flashcardEl.classList.add('swiping-up');
  await new Promise((resolve) => window.setTimeout(resolve, 180));

  if (flashcardIndex + 1 < flashcardQuestions.length) {
    flashcardIndex++;
    flashcardAnswered = false;
    renderFlashcard();
  } else {
    flashcardEl.classList.add('hidden');
    flashcardStartRow.classList.remove('hidden');
    await saveFlashcardResult();
  }
  flashcardAdvancing = false;
}

let flashcardTouchStart = null;
flashcardEl.addEventListener('touchstart', (event) => {
  if (!flashcardAnswered || event.touches.length !== 1) return;
  flashcardTouchStart = {
    x: event.touches[0].clientX,
    y: event.touches[0].clientY
  };
}, { passive: true });

flashcardEl.addEventListener('touchend', (event) => {
  if (!flashcardTouchStart || !event.changedTouches.length) return;
  const deltaX = event.changedTouches[0].clientX - flashcardTouchStart.x;
  const deltaY = event.changedTouches[0].clientY - flashcardTouchStart.y;
  flashcardTouchStart = null;
  if (deltaY < -60 && Math.abs(deltaY) > Math.abs(deltaX)) advanceFlashcard();
}, { passive: true });

flashcardEl.addEventListener('touchcancel', () => {
  flashcardTouchStart = null;
}, { passive: true });

flashcardStartBtn.addEventListener('click', () => {
  const name = flashcardNameInput.value.trim();
  if (!name) {
    flashcardStatusEl.textContent = 'Enter your name to appear on the leaderboard.';
    flashcardNameInput.focus();
    return;
  }

  const pool = shuffleArray(createFlashcardQuestionPool());
  const usedNames = new Set();
  flashcardQuestions = [];
  for (const question of pool) {
    const key = normalizeAnatomyKey(question.name);
    if (usedNames.has(key)) continue;
    usedNames.add(key);
    flashcardQuestions.push(question);
    if (flashcardQuestions.length === FLASHCARD_ROUND_SIZE) break;
  }
  if (!flashcardQuestions.length) {
    flashcardStatusEl.textContent = 'No flashcard questions are available right now.';
    return;
  }

  localStorage.setItem('anatomy-chat-name', name);
  chatNameInput.value = name;
  flashcardRunId = createQuizRunId();
  flashcardIndex = 0;
  flashcardCorrect = 0;
  flashcardAnswered = false;
  flashcardAdvancing = false;
  flashcardResultSaved = false;
  flashcardStatusEl.textContent = '';
  flashcardStartBtn.textContent = 'Start another round';
  flashcardStartRow.classList.add('hidden');
  flashcardEl.classList.remove('hidden');
  renderFlashcard();
});

async function saveFlashcardResult() {
  if (flashcardResultSaved) return;
  flashcardResultSaved = true;
  const name = flashcardNameInput.value.trim();
  if (!navigator.onLine) {
    saveLocalFlashcardResult(name);
    flashcardStatusEl.textContent = `Round complete: ${flashcardCorrect} / ${flashcardQuestions.length}. Your score was saved on this device.`;
    return;
  }
  if (!supabase) {
    saveLocalFlashcardResult(name);
    flashcardStatusEl.textContent = `Round complete: ${flashcardCorrect} / ${flashcardQuestions.length}. Your score was saved on this device.`;
    return;
  }

  const { error } = await supabase.from('quiz_score_sessions').insert({
    session_id: flashcardRunId,
    student_id: studentId,
    student_name: name,
    correct_answers: flashcardCorrect,
    total_questions: flashcardQuestions.length
  });
  if (error) {
    console.error('Unable to save flashcard score.', error);
    saveLocalFlashcardResult(name);
    flashcardStatusEl.textContent = `Round complete: ${flashcardCorrect} / ${flashcardQuestions.length}. Database saving was unavailable, so your score was saved on this device.`;
    return;
  }
  flashcardStatusEl.textContent = `Round complete: ${flashcardCorrect} / ${flashcardQuestions.length}. Your score has been added to the shared leaderboard.`;
}

const LOCAL_LEADERBOARD_KEY = 'anatomy-local-leaderboard';

function readLocalLeaderboard() {
  try {
    const scores = JSON.parse(localStorage.getItem(LOCAL_LEADERBOARD_KEY) || '[]');
    return Array.isArray(scores) ? scores : [];
  } catch {
    return [];
  }
}

function saveLocalFlashcardResult(name) {
  const scores = readLocalLeaderboard();
  scores.push({
    session_id: flashcardRunId,
    student_id: studentId,
    student_name: name,
    correct_answers: flashcardCorrect,
    total_questions: flashcardQuestions.length,
    created_at: new Date().toISOString()
  });
  localStorage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(scores.slice(-500)));
}

function aggregateLocalLeaderboard(scores) {
  const totals = new Map();
  scores.forEach((score) => {
    const existing = totals.get(score.student_id) || {
      student_id: score.student_id,
      student_name: score.student_name,
      correct_answers: 0,
      total_questions: 0,
      rounds_played: 0,
      latest: score.created_at || ''
    };
    existing.correct_answers += Number(score.correct_answers) || 0;
    existing.total_questions += Number(score.total_questions) || 0;
    existing.rounds_played += 1;
    if ((score.created_at || '') >= existing.latest) {
      existing.student_name = score.student_name;
      existing.latest = score.created_at || '';
    }
    totals.set(score.student_id, existing);
  });
  return [...totals.values()].sort((a, b) =>
    b.correct_answers - a.correct_answers ||
    b.total_questions - a.total_questions ||
    a.student_name.localeCompare(b.student_name)
  );
}

function renderLeaderboardRows(students) {
  leaderboardBodyEl.replaceChildren();
  students.forEach((student, index) => {
    const row = document.createElement('tr');
    [String(index + 1), student.student_name, String(student.correct_answers), String(student.total_questions), String(student.rounds_played)]
      .forEach((value) => {
        const cell = document.createElement('td');
        cell.textContent = value;
        row.appendChild(cell);
      });
    leaderboardBodyEl.appendChild(row);
  });
}

flashcardNextBtn.addEventListener('click', async () => {
  await advanceFlashcard();
});

async function loadLeaderboard() {
  if (!supabase) {
    const localStudents = aggregateLocalLeaderboard(readLocalLeaderboard());
    renderLeaderboardRows(localStudents);
    leaderboardStatusEl.textContent = localStudents.length
      ? 'Device leaderboard - scores are saved on this browser.'
      : 'No scores yet on this device. Complete a flashcard round to claim the first spot!';
    return;
  }

  leaderboardRefreshBtn.disabled = true;
  leaderboardStatusEl.textContent = 'Loading leaderboard...';
  const { data, error } = await supabase
    .from('quiz_leaderboard')
    .select('student_id,student_name,correct_answers,total_questions,rounds_played')
    .order('correct_answers', { ascending: false })
    .order('total_questions', { ascending: false })
    .limit(100);
  leaderboardRefreshBtn.disabled = false;

  if (error) {
    console.error('Unable to load quiz leaderboard.', error);
    const localStudents = aggregateLocalLeaderboard(readLocalLeaderboard());
    renderLeaderboardRows(localStudents);
    leaderboardStatusEl.textContent = localStudents.length
      ? 'Device leaderboard - scores are saved on this browser.'
      : 'No scores yet on this device. Complete a flashcard round to claim the first spot!';
    return;
  }

  renderLeaderboardRows(data || []);
  leaderboardStatusEl.textContent = data?.length ? 'Ranked by total correct answers, with total questions as the tiebreaker.' : 'No scores yet. Complete a flashcard round to claim the first spot!';
}

leaderboardRefreshBtn.addEventListener('click', loadLeaderboard);

function setChatOpen(isOpen) {
  chatPanel.classList.toggle('hidden', !isOpen);
  chatToggle.classList.toggle('hidden', isOpen);
  chatToggle.setAttribute('aria-expanded', String(isOpen));
  if (isOpen) {
    clearMobileUiHideTimeout();
    document.body.classList.remove('mobile-ui-hidden');
    chatInput.focus();
  } else {
    scheduleMobileUiAutoHide();
  }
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

function setReplyTarget(message) {
  if (!message) {
    activeReply = null;
    chatReplyPreview.classList.remove('visible');
    chatInput.placeholder = 'Ask a study question...';
    return;
  }

  activeReply = {
    id: message.id || null,
    sender: String(message.sender || 'Student'),
    message: String(message.message || '')
  };
  chatReplyPreviewSender.textContent = `Replying to ${activeReply.sender}`;
  chatReplyPreviewText.textContent = activeReply.message;
  chatReplyPreview.classList.add('visible');
  chatInput.placeholder = `Reply to ${activeReply.sender}...`;
  if (sharedChatReady && !sharedChatRepliesReady) {
    chatStatus.textContent = 'Apply Supabase setup.sql to enable shared replies.';
  }
  chatInput.focus();
}

chatReplyCancel.addEventListener('click', () => setReplyTarget(null));

function updateRenderedChatMessage(id, text) {
  const row = [...chatMessagesEl.children].find(
    (element) => element.dataset.chatMessageId === String(id)
  );
  const textEl = row?.querySelector('.chat-message-text');
  if (textEl) textEl.textContent = String(text || '');
}

function removeRenderedChatMessage(id) {
  const row = [...chatMessagesEl.children].find(
    (element) => element.dataset.chatMessageId === String(id)
  );
  row?.remove();
}

async function saveChatMessageEdit(message, text) {
  const newText = text.trim();
  if (!newText) {
    chatStatus.textContent = 'A message cannot be empty.';
    return false;
  }
  if (newText.length > 500) {
    chatStatus.textContent = 'Messages must be 500 characters or fewer.';
    return false;
  }

  if (typeof message.id === 'string' && message.id.startsWith('local-')) {
    const messages = readLocalChat();
    const storedMessage = messages.find((item) => String(item.id) === message.id);
    if (!storedMessage) {
      chatStatus.textContent = 'This local message could not be found.';
      return false;
    }
    storedMessage.message = newText;
    saveLocalChat(messages);
    message.message = newText;
    updateRenderedChatMessage(message.id, newText);
    chatChannel?.postMessage({ room: CHAT_ROOM, type: 'update', id: message.id, message: newText });
    chatStatus.textContent = 'Message updated.';
    return true;
  }

  if (!supabase || !sharedChatReady || !sharedChatOwnershipReady || !chatOwnerId) {
    chatStatus.textContent = 'Message editing requires a signed-in chat session.';
    return false;
  }

  const { data, error } = await supabase
    .from('chat_messages')
    .update({ message: newText })
    .eq('id', message.id)
    .eq('owner_id', chatOwnerId)
    .select(sharedChatRepliesReady ? CHAT_REPLY_MESSAGE_COLUMNS : CHAT_BASE_MESSAGE_COLUMNS)
    .single();

  if (error) {
    console.error('Unable to edit chat message.', error);
    chatStatus.textContent = 'Message could not be edited.';
    return false;
  }

  message.message = data.message;
  updateRenderedChatMessage(data.id, data.message);
  chatStatus.textContent = 'Message updated.';
  return true;
}

async function deleteChatMessage(message) {
  if (typeof message.id === 'string' && message.id.startsWith('local-')) {
    const messages = readLocalChat().filter((item) => String(item.id) !== message.id);
    saveLocalChat(messages);
    removeRenderedChatMessage(message.id);
    chatChannel?.postMessage({ room: CHAT_ROOM, type: 'delete', id: message.id });
    chatStatus.textContent = 'Message deleted.';
    return true;
  }

  if (!supabase || !sharedChatReady || !sharedChatOwnershipReady || !chatOwnerId) {
    chatStatus.textContent = 'Message deletion requires a signed-in chat session.';
    return false;
  }

  const { data, error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('id', message.id)
    .eq('owner_id', chatOwnerId)
    .select('id')
    .single();

  if (error) {
    console.error('Unable to delete chat message.', error);
    chatStatus.textContent = 'Message could not be deleted.';
    return false;
  }

  removeRenderedChatMessage(data.id);
  chatStatus.textContent = 'Message deleted.';
  return true;
}

function appendChatMessage(message) {
  const sender = String(message.sender || 'Student');
  const text = String(message.message || '');
  if (!text) return;
  if (message.id && seenChatMessageIds.has(message.id)) return;
  if (message.id) seenChatMessageIds.add(message.id);

  const row = document.createElement('div');
  row.className = `chat-message-row${message.student_id === studentId ? ' mine' : ''}`;
  row.dataset.chatMessageId = String(message.id || '');

  const replyAction = document.createElement('span');
  replyAction.className = 'chat-reply-action';
  replyAction.textContent = '↩';
  replyAction.setAttribute('aria-hidden', 'true');

  const wrapper = document.createElement('div');
  wrapper.className = `chat-message${message.student_id === studentId ? ' mine' : ''}`;
  const senderEl = document.createElement('strong');
  senderEl.textContent = sender;

  const replySender = String(message.reply_to_sender || '');
  const replyText = String(message.reply_to_message || '');
  if (replySender && replyText) {
    const quoteEl = document.createElement('div');
    quoteEl.className = 'chat-reply-quote';
    const quoteSenderEl = document.createElement('strong');
    quoteSenderEl.textContent = replySender;
    const quoteTextEl = document.createElement('span');
    quoteTextEl.textContent = replyText;
    quoteEl.append(quoteSenderEl, quoteTextEl);
    wrapper.append(quoteEl);
  }

  const textEl = document.createElement('span');
  textEl.className = 'chat-message-text';
  textEl.textContent = text;
  wrapper.append(senderEl, textEl);

  const isLocalMessage = typeof message.id === 'string' && message.id.startsWith('local-');
  const canManageMessage = (Boolean(chatOwnerId) && message.owner_id === chatOwnerId) ||
    (isLocalMessage && message.student_id === studentId);
  if (canManageMessage) {
    const actions = document.createElement('div');
    actions.className = 'chat-message-actions';
    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'chat-message-action';
    editButton.textContent = 'Edit';
    editButton.setAttribute('aria-label', `Edit message from ${sender}`);
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'chat-message-action danger';
    deleteButton.textContent = 'Delete';
    deleteButton.setAttribute('aria-label', `Delete message from ${sender}`);

    editButton.addEventListener('click', () => {
      const editor = document.createElement('textarea');
      editor.className = 'chat-message-edit-input';
      editor.maxLength = 500;
      editor.value = message.message;
      editor.setAttribute('aria-label', 'Edit your message');
      const saveButton = document.createElement('button');
      saveButton.type = 'button';
      saveButton.className = 'chat-message-action';
      saveButton.textContent = 'Save';
      const cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.className = 'chat-message-action';
      cancelButton.textContent = 'Cancel';
      const closeEditor = () => {
        textEl.hidden = false;
        editor.remove();
        actions.replaceChildren(editButton, deleteButton);
      };

      textEl.hidden = true;
      wrapper.insertBefore(editor, actions);
      actions.replaceChildren(saveButton, cancelButton);
      editor.focus();
      saveButton.addEventListener('click', async () => {
        saveButton.disabled = true;
        if (await saveChatMessageEdit(message, editor.value)) {
          textEl.textContent = message.message;
          closeEditor();
        } else {
          saveButton.disabled = false;
        }
      });
      cancelButton.addEventListener('click', closeEditor);
    });

    deleteButton.addEventListener('click', () => {
      const confirmation = document.createElement('span');
      confirmation.className = 'chat-delete-confirmation';
      confirmation.textContent = 'Delete?';
      const confirmButton = document.createElement('button');
      confirmButton.type = 'button';
      confirmButton.className = 'chat-message-action danger';
      confirmButton.textContent = 'Confirm';
      const cancelButton = document.createElement('button');
      cancelButton.type = 'button';
      cancelButton.className = 'chat-message-action';
      cancelButton.textContent = 'Cancel';
      actions.replaceChildren(confirmation, confirmButton, cancelButton);
      confirmButton.addEventListener('click', async () => {
        confirmButton.disabled = true;
        if (await deleteChatMessage(message)) removeRenderedChatMessage(message.id);
        else confirmButton.disabled = false;
      });
      cancelButton.addEventListener('click', () => actions.replaceChildren(editButton, deleteButton));
    });

    actions.append(editButton, deleteButton);
    wrapper.appendChild(actions);
  }
  row.append(replyAction, wrapper);

  let startX = 0;
  let startY = 0;
  let deltaX = 0;
  let tracking = false;
  let horizontalSwipe = false;
  let activePointerId = null;

  row.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    tracking = true;
    horizontalSwipe = false;
    activePointerId = event.pointerId;
    startX = event.clientX;
    startY = event.clientY;
    deltaX = 0;
  });

  row.addEventListener('pointermove', (event) => {
    if (!tracking) return;
    const horizontal = event.clientX - startX;
    const vertical = event.clientY - startY;
    if (!horizontalSwipe && Math.max(Math.abs(horizontal), Math.abs(vertical)) < 8) return;
    if (!horizontalSwipe && Math.abs(vertical) >= Math.abs(horizontal)) {
      tracking = false;
      row.style.transform = '';
      row.classList.remove('swiping');
      return;
    }
    horizontalSwipe = true;
    row.setPointerCapture?.(event.pointerId);
    if (event.cancelable) event.preventDefault();
    if (horizontal <= 0) return;
    deltaX = Math.min(horizontal, 72);
    row.classList.add('swiping');
    row.style.transform = `translateX(${deltaX}px)`;
  });

  row.addEventListener('pointerup', (event) => {
    if (!tracking) return;
    tracking = false;
    if (activePointerId !== null && row.hasPointerCapture?.(activePointerId)) {
      row.releasePointerCapture(activePointerId);
    }
    activePointerId = null;
    row.style.transform = '';
    row.classList.remove('swiping');
    if (deltaX >= 44) {
      row.classList.add('reply-ready');
      setReplyTarget(message);
      window.setTimeout(() => row.classList.remove('reply-ready'), 350);
    }
  });

  row.addEventListener('pointercancel', () => {
    tracking = false;
    activePointerId = null;
    row.style.transform = '';
    row.classList.remove('swiping');
  });

  chatMessagesEl.appendChild(row);
  chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
}

function renderLocalChat() {
  chatMessagesEl.innerHTML = '';
  const messages = readLocalChat();
  let hasNewIds = false;
  messages.forEach((message) => {
    if (!message.id) {
      message.id = `local-${createQuizRunId()}`;
      hasNewIds = true;
    }
  });
  if (hasNewIds) saveLocalChat(messages);
  messages.forEach(appendChatMessage);
}

const chatChannel = 'BroadcastChannel' in window
  ? new BroadcastChannel('anatomy-study-room')
  : null;

if (chatChannel) {
  chatChannel.addEventListener('message', (event) => {
    if (event.data?.room !== CHAT_ROOM) return;
    if (event.data.type === 'update') {
      updateRenderedChatMessage(event.data.id, event.data.message);
      return;
    }
    if (event.data.type === 'delete') {
      removeRenderedChatMessage(event.data.id);
      return;
    }
    appendChatMessage(event.data);
  });
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
let supabase = null;
let sharedChatReady = false;
let sharedChatRepliesReady = false;
let sharedChatOwnershipReady = false;
let sharedChatConnecting = false;
let sharedChatRetryTimer = null;
let sharedChatRetryDelay = 5000;

function getSharedChatStatus() {
  if (!sharedChatOwnershipReady) return 'Connected - apply setup.sql to enable message editing';
  if (!chatOwnerId) return 'Connected - enable anonymous sign-in to edit messages';
  if (!sharedChatRepliesReady) return 'Connected - apply setup.sql to enable replies';
  return 'Connected - Anatomy Study Room';
}

function scheduleSharedChatRetry() {
  if (!supabase || sharedChatRetryTimer !== null || !navigator.onLine) return;
  sharedChatRetryTimer = window.setTimeout(() => {
    sharedChatRetryTimer = null;
    initializeChat();
  }, sharedChatRetryDelay);
  sharedChatRetryDelay = Math.min(sharedChatRetryDelay * 2, 60000);
}

async function initializeChat() {
  renderLocalChat();

  if (!supabaseUrl || !supabaseKey) {
    chatStatus.textContent = 'Local chat - available on this device';
    return;
  }
  if (sharedChatReady || sharedChatConnecting) return;

  sharedChatConnecting = true;
  chatStatus.textContent = 'Connecting...';

  try {
    supabase = supabase || createClient(supabaseUrl, supabaseKey);

    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) {
      console.error('Unable to restore the student chat session.', sessionError);
    } else {
      chatOwnerId = sessionData.session?.user.id || null;
    }
    if (!chatOwnerId) {
      const { data: authData, error: authError } = await supabase.auth.signInAnonymously();
      if (authError) {
        console.error('Unable to create an anonymous student chat session.', authError);
      } else {
        chatOwnerId = authData.user?.id || null;
      }
    }

    let { data, error } = await supabase
      .from('chat_messages')
      .select(CHAT_REPLY_MESSAGE_COLUMNS)
      .eq('room', CHAT_ROOM)
      .order('created_at', { ascending: true })
      .limit(100);

    if (!error) {
      sharedChatOwnershipReady = true;
      sharedChatRepliesReady = true;
    }
    if (error?.code === '42703') {
      const replyColumnsResult = await supabase
        .from('chat_messages')
        .select(CHAT_LEGACY_REPLY_MESSAGE_COLUMNS)
        .eq('room', CHAT_ROOM)
        .order('created_at', { ascending: true })
        .limit(100);
      data = replyColumnsResult.data;
      error = replyColumnsResult.error;
      if (!error) {
        sharedChatRepliesReady = true;
      } else if (error.code === '42703') {
        const legacyResult = await supabase
          .from('chat_messages')
          .select(CHAT_LEGACY_MESSAGE_COLUMNS)
          .eq('room', CHAT_ROOM)
          .order('created_at', { ascending: true })
          .limit(100);
        data = legacyResult.data;
        error = legacyResult.error;
      }
    }

    if (error) {
      console.error('Unable to load shared chat.', error);
      chatStatus.textContent = 'Shared chat unavailable - retrying connection';
      scheduleSharedChatRetry();
      return;
    }

    chatMessagesEl.innerHTML = '';
    seenChatMessageIds.clear();
    (data || []).forEach(appendChatMessage);
    sharedChatReady = true;
    sharedChatRetryDelay = 5000;
    if (sharedChatRetryTimer !== null) {
      window.clearTimeout(sharedChatRetryTimer);
      sharedChatRetryTimer = null;
    }
    chatStatus.textContent = getSharedChatStatus();

    supabase
      .channel('anatomy-study-room')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `room=eq.${CHAT_ROOM}`
      }, (payload) => appendChatMessage(payload.new))
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'chat_messages'
      }, (payload) => updateRenderedChatMessage(payload.new.id, payload.new.message))
      .on('postgres_changes', {
        event: 'DELETE',
        schema: 'public',
        table: 'chat_messages'
      }, (payload) => removeRenderedChatMessage(payload.old.id))
      .subscribe();
  } catch (error) {
    console.error('Unable to initialize shared chat.', error);
    chatStatus.textContent = 'Shared chat unavailable - retrying connection';
    scheduleSharedChatRetry();
  } finally {
    sharedChatConnecting = false;
  }
}

window.addEventListener('online', () => {
  if (sharedChatRetryTimer !== null) {
    window.clearTimeout(sharedChatRetryTimer);
    sharedChatRetryTimer = null;
  }
  sharedChatRetryDelay = 5000;
  initializeChat();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && !sharedChatReady) initializeChat();
});

chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;

  const sender = chatNameInput.value.trim();
  if (!sender) {
    chatStatus.textContent = 'Enter your name so other students can see who asked the question.';
    chatNameInput.focus();
    return;
  }
  if (activeReply && sharedChatReady && !sharedChatRepliesReady) {
    chatStatus.textContent = 'Apply Supabase setup.sql before sending shared replies.';
    return;
  }
  localStorage.setItem('anatomy-chat-name', sender);
  const message = {
    room: CHAT_ROOM,
    sender,
    message: text,
    student_id: studentId,
    created_at: new Date().toISOString(),
    reply_to_id: activeReply?.id || null,
    reply_to_sender: activeReply?.sender || null,
    reply_to_message: activeReply?.message || null
  };

  chatInput.value = '';
  setReplyTarget(null);

  if (sharedChatReady && supabase) {
    chatStatus.textContent = 'Sending...';
    const insertMessage = {
      room: CHAT_ROOM,
      sender,
      message: text,
      student_id: studentId
    };
    if (sharedChatOwnershipReady && chatOwnerId) {
      insertMessage.owner_id = chatOwnerId;
    }
    if (sharedChatRepliesReady) {
      Object.assign(insertMessage, {
        reply_to_id: message.reply_to_id,
        reply_to_sender: message.reply_to_sender,
        reply_to_message: message.reply_to_message
      });
    }
    const selectedMessageColumns = sharedChatRepliesReady
      ? (sharedChatOwnershipReady ? CHAT_REPLY_MESSAGE_COLUMNS : CHAT_LEGACY_REPLY_MESSAGE_COLUMNS)
      : (sharedChatOwnershipReady ? CHAT_BASE_MESSAGE_COLUMNS : CHAT_LEGACY_MESSAGE_COLUMNS);
    const { data, error } = await supabase
      .from('chat_messages')
      .insert(insertMessage)
      .select(selectedMessageColumns)
      .single();

    if (error) {
      console.error('Unable to send shared chat message.', error);
      sharedChatReady = false;
      chatStatus.textContent = 'Shared send failed - saved locally';
    } else {
      appendChatMessage(data);
      chatStatus.textContent = getSharedChatStatus();
      return;
    }
  }

  message.id = `local-${createQuizRunId()}`;
  const localMessages = readLocalChat();
  localMessages.push(message);
  saveLocalChat(localMessages);
  appendChatMessage(message);
  chatChannel?.postMessage(message);
});

function initializeApp() {
  window.addEventListener('online', refreshConnectionStatus);
  window.addEventListener('offline', refreshConnectionStatus);

  if (!('serviceWorker' in navigator)) {
    connectionStatusEl.textContent = 'Offline caching is not supported by this browser';
    toggleSystem('skeletal', true);
    return;
  }

  connectionStatusEl.textContent = 'Preparing offline support...';
  let reloadingForUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
  });

  navigator.serviceWorker.register(
    `${import.meta.env.BASE_URL}service-worker.js`,
    { updateViaCache: 'none' }
  )
    .then((registration) => {
      registration.active?.postMessage({ type: 'CACHE_MODELS' });

      const checkForUpdates = () => {
        if (navigator.onLine) {
          registration.update().catch((error) => {
            console.error('Unable to check for app updates.', error);
          });
        }
      };

      checkForUpdates();
      window.setInterval(() => {
        checkForUpdates();
      }, 5 * 60 * 1000);

      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') checkForUpdates();
      });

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
  const seenNames = new Set();
  interactableMeshes.forEach((mesh) => {
    if (!loadedSystems[mesh.userData.system]?.visible) return;
    const displayName = formatMeshName(mesh.name);
    if (!displayName.toLowerCase().includes(query) && !mesh.name.toLowerCase().includes(query)) return;
    const structureKey = normalizeAnatomyKey(displayName);
    if (seenNames.has(structureKey)) return;
    seenNames.add(structureKey);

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
