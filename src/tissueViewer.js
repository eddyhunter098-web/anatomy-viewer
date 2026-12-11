let stage;
let image;
let labelLayer;
let scale = 1;
let panX = 0;
let panY = 0;
let dragStart = null;

function applyTransform() {
  if (!image) return;
  image.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
}

function resetView() {
  scale = 1;
  panX = 0;
  panY = 0;
  applyTransform();
}

export function initTissueViewer(container, labels) {
  stage = container;
  labelLayer = labels;
  stage.innerHTML = '';

  stage.addEventListener('wheel', (event) => {
    if (!image) return;
    event.preventDefault();
    const next = Math.min(3.5, Math.max(0.75, scale * (event.deltaY > 0 ? 0.92 : 1.08)));
    scale = next;
    applyTransform();
  }, { passive: false });

  stage.addEventListener('pointerdown', (event) => {
    if (!image || event.button !== 0) return;
    dragStart = { x: event.clientX - panX, y: event.clientY - panY };
    stage.setPointerCapture(event.pointerId);
  });

  stage.addEventListener('pointermove', (event) => {
    if (!dragStart) return;
    panX = event.clientX - dragStart.x;
    panY = event.clientY - dragStart.y;
    applyTransform();
  });

  stage.addEventListener('pointerup', (event) => {
    dragStart = null;
    if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
  });

  stage.addEventListener('dblclick', resetView);
}

export function showTissue(item, container, labels) {
  if (!stage) initTissueViewer(container, labels);
  resetView();
  stage.querySelectorAll('.tissue-microscope-image').forEach((node) => node.remove());

  image = document.createElement('img');
  image.className = 'tissue-microscope-image';
  image.src = item.image.startsWith('http')
    ? item.image
    : `${import.meta.env.BASE_URL}tissue-slides/${item.image}`;
  image.alt = `Microscopic histology diagram of ${item.name}`;
  image.draggable = false;
  stage.appendChild(image);

  labels.replaceChildren();
  item.labels.forEach((text, index) => {
    const label = document.createElement('div');
    label.className = 'tissue-label';
    label.textContent = text;
    label.style.left = `${index % 2 ? 72 : 28}%`;
    label.style.top = `${18 + (index * 20)}%`;
    labels.appendChild(label);
  });
}
