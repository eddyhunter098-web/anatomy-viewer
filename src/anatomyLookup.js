import { anatomyData } from './anatomyData.js';

export function normalizeAnatomyKey(name) {
  return name
    .replace(/\.[lr]$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
}

const anatomyDataByName = new Map(
  Object.entries(anatomyData).map(([key, info]) => [normalizeAnatomyKey(key), info])
);
const fallbackAnatomyDataByName = new Map();
const musclePartPrefixes = [
  'abdominal_part_of_',
  'acromial_part_of_',
  'ary_epiglottic_part_of_',
  'anterior_belly_of_',
  'clavicular_head_of_',
  'clavicular_part_of_',
  'deep_head_of_',
  'deep_part_of_',
  'dorsal_parts_of_',
  'external_part_of_',
  'humeral_head_of_',
  'humero_ulnar_head_of_',
  'inferior_head_of_',
  'lateral_head_of_',
  'long_head_of_',
  'medial_head_of_',
  'oblique_head_of_',
  'oblique_part_of_',
  'orbital_part_of_',
  'palpebral_part_of_',
  'posterior_belly_of_',
  'radial_head_of_',
  'scapular_spinal_part_of_',
  'short_head_of_',
  'superficial_head_of_',
  'superficial_part_of_',
  'superior_head_of_',
  'sternocostal_head_of_',
  'straight_part_of_',
  'transverse_head_of_',
  'thyro_epiglottic_part_of_',
  'ulnar_head_of_',
  'ventral_parts_of_'
];

function findDataRecord(key) {
  const exact = anatomyDataByName.get(key) ||
    anatomyDataByName.get(`${key}_muscle`) ||
    anatomyDataByName.get(`${key}_muscles`) ||
    anatomyDataByName.get(`${key}_bone`);
  if (exact) return exact;

  const withoutDuplicateSuffix = key.replace(/_\d+$/, '');
  if (withoutDuplicateSuffix !== key) return findDataRecord(withoutDuplicateSuffix);
  return undefined;
}

export function getAnatomyInfo(name) {
  const key = normalizeAnatomyKey(name);
  const directMatch = findDataRecord(key);
  if (directMatch) return directMatch;

  for (const prefix of musclePartPrefixes) {
    if (!key.startsWith(prefix)) continue;
    const parentMatch = findDataRecord(key.slice(prefix.length));
    if (parentMatch) return { ...parentMatch, name: undefined };
  }

  return fallbackAnatomyDataByName.get(key);
}

function createFallbackAnatomyInfo(name) {
  const displayName = name
    .replace(/\.[lr]$/i, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return {
    name: displayName,
    location: 'Modeled anatomical structure.',
    function: 'Available for identification and inspection in the 3D viewer.',
    clinicalRelevance: 'Specific clinical information has not been added for this structure yet.'
  };
}

export function registerAnatomyNode(name) {
  const key = normalizeAnatomyKey(name);
  if (!key || getAnatomyInfo(name)) return;
  if (!fallbackAnatomyDataByName.has(key)) {
    fallbackAnatomyDataByName.set(key, createFallbackAnatomyInfo(name));
  }
}

export function formatMeshName(rawName) {
  if (!rawName) return 'Unnamed Structure';
  const cleanSide = rawName.replace(/\.[lr]$/i, '');
  const withoutDuplicateSuffix = cleanSide.replace(/\s+\d+$/, '');
  const displayName = withoutDuplicateSuffix !== cleanSide && getAnatomyInfo(withoutDuplicateSuffix)
    ? withoutDuplicateSuffix
    : cleanSide;
  return getAnatomyInfo(rawName)?.name || displayName.replace(/_/g, ' ');
}

export function isNervousMeshName(rawName) {
  if (!rawName) return false;
  return /(?:\bnerves?\b|\bnerve\b|plexus|ganglion|spinal cord|spinal dura|sympathetic trunk|brain|cerebrum|cerebellum|medulla oblongata|midbrain|pons|thalamus|hypothalamus|amygdaloid|hippocampus|caudate nucleus|lentiform nucleus|choroid plexus)/i.test(rawName);
}
