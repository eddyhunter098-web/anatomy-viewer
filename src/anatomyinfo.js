// src/anatomyInfo.js
export const ANATOMY_INFO = {
  femur: {
    system: "Skeletal System",
    region: "Lower Limb (Thigh)",
    description: "The longest, heaviest, and strongest bone in the human body, supporting body weight and enabling locomotion.",
    articulations: "Hip joint (acetabulum) proximally; knee joint (tibia and patella) distally."
  },
  humerus: {
    system: "Skeletal System",
    region: "Upper Limb (Arm)",
    description: "Long bone of the upper arm connecting the shoulder girdle to the forearm.",
    articulations: "Glenohumeral (shoulder) joint proximally; elbow joint (radius and ulna) distally."
  },
  tibia: {
    system: "Skeletal System",
    region: "Lower Limb (Leg)",
    description: "The larger, weight-bearing medial bone of the lower leg (shinbone).",
    articulations: "Femur, fibula, and talus."
  },
  fibula: {
    system: "Skeletal System",
    region: "Lower Limb (Leg)",
    description: "Slender lateral bone of the lower leg providing muscle attachment and ankle stability.",
    articulations: "Tibia and talus."
  },
  radius: {
    system: "Skeletal System",
    region: "Upper Limb (Forearm)",
    description: "Lateral bone of the forearm that pivots around the ulna during pronation and supination.",
    articulations: "Humerus, ulna, and carpal bones."
  },
  ulna: {
    system: "Skeletal System",
    region: "Upper Limb (Forearm)",
    description: "Medial bone of the forearm forming the main hinge of the elbow joint.",
    articulations: "Humerus and radius."
  },
  clavicle: {
    system: "Skeletal System",
    region: "Pectoral Girdle",
    description: "S-shaped bone connecting the sternum to the scapula, acting as a strut for the shoulder.",
    articulations: "Sternum (sternoclavicular) and scapula (acromioclavicular)."
  },
  scapula: {
    system: "Skeletal System",
    region: "Pectoral Girdle",
    description: "Flat triangular shoulder blade providing attachment for rotator cuff and back muscles.",
    articulations: "Humerus and clavicle."
  },
  sternum: {
    system: "Skeletal System",
    region: "Thorax",
    description: "Flat midline breastbone protecting the heart, lungs, and major mediastinal vessels.",
    articulations: "Clavicles and costal cartilages of ribs 1–7."
  },
  mandible: {
    system: "Skeletal System",
    region: "Head & Neck",
    description: "The largest, strongest, and only movable bone of the facial skeleton (lower jaw).",
    articulations: "Temporal bones via the temporomandibular joints (TMJ)."
  },
  incus: {
    system: "Skeletal System",
    region: "Middle Ear (Ossicles)",
    description: "Anvil-shaped auditory ossicle that transmits vibrations from the malleus to the stapes.",
    articulations: "Malleus and stapes."
  },
  malleus: {
    system: "Skeletal System",
    region: "Middle Ear (Ossicles)",
    description: "Hammer-shaped auditory ossicle attached to the tympanic membrane (eardrum).",
    articulations: "Tympanic membrane and incus."
  },
  stapes: {
    system: "Skeletal System",
    region: "Middle Ear (Ossicles)",
    description: "Stirrup-shaped smallest bone in the human body; transmits sound vibrations into the oval window.",
    articulations: "Incus and oval window of cochlea."
  },
  patella: {
    system: "Skeletal System",
    region: "Lower Limb (Knee)",
    description: "Largest sesamoid bone in the body, embedded in the quadriceps tendon to increase knee extension leverage.",
    articulations: "Femur (patellofemoral joint)."
  },
  sacrum: {
    system: "Skeletal System",
    region: "Pelvis / Vertebral Column",
    description: "Triangular bone formed by five fused sacral vertebrae forming the posterior pelvic wall.",
    articulations: "L5 vertebra, coccyx, and left/right ilia."
  }
};

/**
 * Cleans raw Z-Anatomy mesh names like "Incus_1", "Femur.l", "Malleus 1"
 * into readable labels and groups duplicates.
 */
export function cleanStructureName(rawName) {
  if (!rawName) return "Unknown Structure";

  let cleaned = rawName
    .replace(/\.00\d+$/i, "")       // Remove Blender .001 suffixes
    .replace(/[_.-]?\d+$/g, "")     // Remove trailing numbers like " 1" or "_2"
    .replace(/_/g, " ")             // Underscores to spaces
    .trim();

  // Detect Left / Right indicators (.l, .r, _L, _R)
  let side = "";
  if (/(\.l|\bl\b|\bleft\b)$/i.test(cleaned)) {
    side = " (Left)";
    cleaned = cleaned.replace(/(\.l|\bl\b|\bleft\b)$/i, "").trim();
  } else if (/(\.r|\br\b|\bright\b)$/i.test(cleaned)) {
    side = " (Right)";
    cleaned = cleaned.replace(/(\.r|\br\b|\bright\b)$/i, "").trim();
  }

  // Title Case
  cleaned = cleaned
    .split(/\s+/)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");

  return `${cleaned}${side}`;
}

export function getStructureDetails(cleanName, systemName = "Anatomical Structure") {
  const baseKey = cleanName
    .replace(/\((Left|Right)\)/gi, "")
    .trim()
    .toLowerCase();

  for (const [key, data] of Object.entries(ANATOMY_INFO)) {
    if (baseKey.includes(key)) {
      return {
        name: cleanName,
        system: data.system || systemName,
        region: data.region,
        description: data.description,
        articulations: data.articulations
      };
    }
  }

  return {
    name: cleanName,
    system: systemName,
    region: "Human Anatomy",
    description: `Anatomical component belonging to the ${systemName.toLowerCase()}. Use Isolate or X-Ray to inspect its spatial relationships.`,
    articulations: "Click adjacent structures to explore surrounding anatomy."
  };
}
