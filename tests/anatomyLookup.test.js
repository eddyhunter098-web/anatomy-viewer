import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatMeshName, getAnatomyInfo, isNervousMeshName } from '../src/anatomyLookup.js';
import { tissueData } from '../src/tissueData.js';

function readModelNames(fileName) {
  const filePath = fileURLToPath(new URL(`../public/models/${fileName}`, import.meta.url));
  const bytes = readFileSync(filePath);
  const jsonLength = bytes.readUInt32LE(12);
  const document = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  return [...new Set(
    document.nodes
      .map((node) => node.name)
      .filter(Boolean)
      .map((name) => name.replace(/\.[lr]$/i, ''))
  )];
}

const muscleNamePattern = /(muscle|muscles|abductor|adductor|anconeus|bucinator|corrugator|depressor|diaphragm|extensor|flexor|gemellus|gluteal|levator|lumbrical|masseter|mentalis|multifidus|mylohyoid|nasalis|obturator|occipitalis|opponens|orbicularis|palatopharyngeus|pectineus|piriformis|plantaris|platysma|pronator|psoas|quadratus|risorius|rotatores|scalenus|serratus|semispinalis|spinalis|splenius|supinator|temporalis|transversus|zygomaticus|iliocostalis|interspinales|levatores|longissimus)/i;
const nonMuscleNamePattern = /(bursa|fascia|tendon|retinaculum|sheath|septum|aponeurosis|ligament|tarsus|arch of|linea alba|tendinous arch|trochlea)/i;

test('every skeletal model label resolves to detailed anatomy data', () => {
  const names = readModelNames('skeletal.glb');
  for (const name of names) {
    const info = getAnatomyInfo(name);
    assert.ok(info, `Missing skeletal record: ${name}`);
    assert.ok(info.location && info.function && info.clinicalRelevance, `Incomplete skeletal record: ${name}`);
  }
});

test('every modeled muscle resolves to attachments, action, and innervation', () => {
  const names = readModelNames('muscular.glb').filter((name) =>
    muscleNamePattern.test(name) && !nonMuscleNamePattern.test(name)
  );
  assert.ok(names.length > 0);
  for (const name of names) {
    const info = getAnatomyInfo(name);
    assert.ok(info, `Missing muscle record: ${name}`);
    assert.ok(info.origin && info.insertion && info.action && info.innervation, `Incomplete muscle record: ${name}`);
  }
});

test('duplicate mesh suffixes are removed only when a catalog match exists', () => {
  assert.equal(formatMeshName('Vertebra T12 1'), 'Vertebra T12');
  assert.equal(formatMeshName('Incus 1'), 'Incus');
  assert.equal(formatMeshName('Long head of biceps brachii 1'), 'Long head of biceps brachii');
  assert.equal(formatMeshName('Rib 1'), 'Rib 1');
});

test('hip-bone and pubic-symphysis records identify distinct structures', () => {
  const hipBone = getAnatomyInfo('Hip bone.l');
  const pubicSymphysis = getAnatomyInfo('Pubic symphysis');
  assert.match(hipBone.function, /whole hip bone, not the pubis alone/i);
  assert.match(hipBone.location, /ilium, ischium, and pubis/i);
  assert.equal(pubicSymphysis.name, 'Pubic Symphysis');
});

test('nervous mesh names are distinguishable from visceral meshes', () => {
  assert.equal(isNervousMeshName('Vagus nerve (X).l'), true);
  assert.equal(isNervousMeshName('Sympathetic trunk.l'), true);
  assert.equal(isNervousMeshName('Spinal cord'), true);
  assert.equal(isNervousMeshName('Stomach'), false);
  assert.equal(isNervousMeshName('Liver'), false);
});

test('tissue layers resolve to detailed anatomy records', () => {
  for (const name of ['Epidermis', 'Dermis', 'Hypodermis', 'Deep_fascia']) {
    const info = getAnatomyInfo(name);
    assert.ok(info, `Missing tissue record: ${name}`);
    assert.ok(info.location && info.function && info.clinicalRelevance, `Incomplete tissue record: ${name}`);
  }
});

test('every microscopic tissue has a slide and tissue-specific labels', () => {
  assert.ok(tissueData.length >= 25);
  const ids = new Set();
  for (const tissue of tissueData) {
    assert.ok(!ids.has(tissue.id), `Duplicate tissue id: ${tissue.id}`);
    ids.add(tissue.id);
    assert.ok(tissue.name && tissue.description && tissue.location && tissue.features && tissue.function);
    assert.ok(tissue.image, `Missing slide for ${tissue.name}`);
    assert.ok(tissue.labels.length >= 3, `Incomplete labels for ${tissue.name}`);
  }
});

test('flashcards prioritize high-yield fields and do not use origin or insertion', () => {
  const mainSource = readFileSync(fileURLToPath(new URL('../src/main.js', import.meta.url)), 'utf8');
  const poolStart = mainSource.indexOf('const fields = [');
  const poolEnd = mainSource.indexOf('];', poolStart);
  const poolDefinition = mainSource.slice(poolStart, poolEnd);
  assert.match(poolDefinition, /clinicalRelevance/);
  assert.match(poolDefinition, /innervation/);
  assert.match(poolDefinition, /bloodSupply/);
  assert.doesNotMatch(poolDefinition, /\['origin'/);
  assert.doesNotMatch(poolDefinition, /\['insertion'/);
});
