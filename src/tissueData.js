export const tissueData = [
  {
    id: 'simple-squamous', group: 'Epithelial tissue', name: 'Simple squamous epithelium', kind: 'epithelium-flat',
    image: 'image6.jpeg',
    description: 'A single layer of thin, flat cells that allows rapid diffusion and filtration.',
    location: 'Alveoli, parietal layer of Bowman capsule, endothelium of vessels, mesothelium.',
    features: 'Flat polygonal cells; flattened nuclei; thin basement membrane.',
    function: 'Diffusion, filtration, gas exchange, and formation of a smooth lining.',
    labels: ['Thin surface cell', 'Flattened nucleus', 'Basement membrane']
  },
  {
    id: 'simple-cuboidal', group: 'Epithelial tissue', name: 'Simple cuboidal epithelium', kind: 'epithelium-cuboid',
    image: 'image13.png',
    description: 'A single layer of cube-shaped cells with centrally placed round nuclei.',
    location: 'Renal tubules, thyroid follicles, small ducts, and glandular acini.',
    features: 'Central nuclei; approximately equal height and width.',
    function: 'Secretion and absorption.',
    labels: ['Follicular lumen', 'Cuboidal cell', 'Central nucleus', 'Basement membrane']
  },
  {
    id: 'simple-columnar', group: 'Epithelial tissue', name: 'Simple columnar epithelium', kind: 'epithelium-columnar',
    image: 'image6.jpeg',
    description: 'Tall cells arranged in a single layer, often modified with microvilli or goblet cells.',
    location: 'Stomach, intestines, gallbladder, and uterine lining.',
    features: 'Basally positioned nuclei and an apical brush border in absorptive regions.',
    function: 'Absorption and secretion.',
    labels: ['Apical surface', 'Columnar cell', 'Basal nucleus', 'Basement membrane']
  },
  {
    id: 'pseudostratified', group: 'Epithelial tissue', name: 'Pseudostratified ciliated epithelium', kind: 'epithelium-ciliated',
    image: 'image6.jpeg',
    description: 'Appears layered because nuclei occur at different heights, but all cells contact the basement membrane.',
    location: 'Most of the respiratory tract, including trachea and bronchi.',
    features: 'Cilia and goblet cells; nuclei at varying levels.',
    function: 'Moves mucus and trapped particles toward the pharynx.',
    labels: ['Cilia', 'Goblet cell', 'Basal nuclei', 'Basement membrane']
  },
  {
    id: 'stratified-squamous', group: 'Epithelial tissue', name: 'Stratified squamous epithelium', kind: 'epithelium-stratified',
    image: 'image6.jpeg',
    description: 'Multiple layers of cells with flattened surface cells, keratinized or non-keratinized.',
    location: 'Skin (keratinized); oral cavity, oesophagus, vagina (non-keratinized).',
    features: 'Basal, polygonal, and surface squamous layers.',
    function: 'Protection against abrasion and dehydration.',
    labels: ['Surface layer', 'Squamous cell', 'Basal layer', 'Basement membrane']
  },
  {
    id: 'stratified-cuboidal', group: 'Epithelial tissue', name: 'Stratified cuboidal epithelium', kind: 'epithelium-cuboid',
    image: 'image6.jpeg',
    description: 'Usually two layers of cuboidal cells lining large gland ducts.',
    location: 'Sweat gland ducts and other large exocrine ducts.',
    features: 'Double layer of cuboidal cells.',
    function: 'Secretion and protection in duct systems.',
    labels: ['Luminal cuboidal cells', 'Outer cuboidal layer', 'Duct lumen', 'Basement membrane']
  },
  {
    id: 'transitional', group: 'Epithelial tissue', name: 'Transitional epithelium (urothelium)', kind: 'epithelium-transitional',
    image: 'image6.jpeg',
    description: 'A stretchable stratified epithelium with dome-shaped umbrella cells at the surface.',
    location: 'Renal pelvis, ureters, urinary bladder, and proximal urethra.',
    features: 'Rounded surface cells and multiple intermediate layers.',
    function: 'Allows distension while maintaining a permeability barrier.',
    labels: ['Umbrella cell', 'Intermediate cell', 'Basal cell', 'Basement membrane']
  },
  {
    id: 'glandular-exocrine', group: 'Glands', name: 'Exocrine gland', kind: 'gland-exocrine',
    image: 'image10.jpeg',
    description: 'Glandular epithelium with ducts that deliver secretions to an epithelial surface.',
    location: 'Sweat, salivary, sebaceous, and pancreatic exocrine glands.',
    features: 'Secretory acini and ducts; secretions may be serous, mucous, or mixed.',
    function: 'Merocrine, apocrine, or holocrine secretion onto a surface.',
    labels: ['Exocrine gland', 'Secretory surface', 'Duct', 'Blood vessel']
  },
  {
    id: 'glandular-endocrine', group: 'Glands', name: 'Endocrine gland', kind: 'gland-endocrine',
    image: 'image10.jpeg',
    description: 'Ductless glandular tissue that releases hormones into blood or lymph.',
    location: 'Pituitary, thyroid, parathyroid, adrenal, and endocrine pancreas.',
    features: 'Clusters or cords of secretory cells surrounded by fenestrated capillaries.',
    function: 'Hormone production and systemic regulation.',
    labels: ['Endocrine gland', 'Hormone secretion', 'Blood stream', 'Target tissue']
  },
  {
    id: 'mesenchyme', group: 'Embryonic connective tissue', name: 'Mesenchyme', kind: 'mesenchyme',
    image: 'image6.png',
    description: 'Primitive embryonic connective tissue containing multipotent star-shaped cells.',
    location: 'Embryonic mesoderm and fetal connective tissue.',
    features: 'Loose extracellular matrix, pale ground substance, and sparse reticular fibers.',
    function: 'Gives rise to connective tissues, muscle, blood vessels, and blood cells.',
    labels: ['Mesenchymal cell', 'Multipotent nucleus', 'Ground substance', 'Reticular fiber']
  },
  {
    id: 'mucous-tissue', group: 'Embryonic connective tissue', name: 'Mucous connective tissue', kind: 'mesenchyme',
    image: 'image7.png',
    description: 'Embryonic gelatinous connective tissue rich in hyaluronic acid.',
    location: 'Umbilical cord (Wharton jelly) and developing fetal tissues.',
    features: 'Sparse fibroblasts and thin collagen fibers in a gelatinous matrix.',
    function: 'Protects fetal vessels and supports developing tissue.',
    labels: ['Fibroblast', 'Gelatinous ground substance', 'Collagen fiber', 'Tissue space']
  },
  {
    id: 'loose-ct', group: 'Connective tissue proper', name: 'Loose (areolar) connective tissue', kind: 'loose',
    image: 'image10.png',
    description: 'The general packing tissue with loosely arranged fibers and many resident and migrant cells.',
    location: 'Beneath epithelia, around vessels and nerves, and around organs.',
    features: 'Collagen and elastic fibers, fibroblasts, macrophages, mast cells, and ground substance.',
    function: 'Support, diffusion, immune defence, and tissue filling.',
    labels: ['Collagen fiber', 'Elastic fiber', 'Fibroblast', 'Macrophage']
  },
  {
    id: 'reticular-ct', group: 'Connective tissue proper', name: 'Reticular connective tissue', kind: 'reticular',
    image: 'image4.png',
    description: 'A scaffold of fine reticular fibers supporting cellular organs.',
    location: 'Bone marrow, spleen, lymph nodes, and liver.',
    features: 'Type III collagen meshwork with reticular cells and lymphoid cells.',
    function: 'Forms the stroma of hematopoietic and lymphoid organs.',
    labels: ['Reticular fiber', 'Reticular cell', 'Lymphocyte', 'Tissue mesh']
  },
  {
    id: 'dense-irregular', group: 'Connective tissue proper', name: 'Dense irregular connective tissue', kind: 'dense-irregular',
    image: 'image9.png',
    description: 'Dense collagen bundles arranged in multiple directions.',
    location: 'Dermis, organ capsules, perichondrium, periosteum.',
    features: 'Thick, interwoven collagen fibers with sparse fibroblasts.',
    function: 'Resists tensile stress from multiple directions.',
    labels: ['Collagen bundle', 'Fibroblast', 'Crossed fibers', 'Ground substance']
  },
  {
    id: 'dense-regular', group: 'Connective tissue proper', name: 'Dense regular connective tissue', kind: 'dense-regular',
    image: 'image3.png',
    description: 'Parallel collagen bundles with flattened fibroblast nuclei.',
    location: 'Tendons and most ligaments.',
    features: 'Closely packed parallel collagen fibers.',
    function: 'Transmits one-directional tensile forces.',
    labels: ['Parallel collagen', 'Tendon fibroblast', 'Fascicle', 'Endotendineum']
  },
  {
    id: 'elastic-tissue', group: 'Connective tissue proper', name: 'Elastic connective tissue', kind: 'dense-regular',
    image: 'image5.png',
    description: 'A regular connective tissue dominated by elastic fibers.',
    location: 'Elastic ligaments, large artery walls, and vocal ligaments.',
    features: 'Parallel elastic fibers interspersed with sparse collagen.',
    function: 'Provides recoil and allows repeated stretch.',
    labels: ['Elastic fiber', 'Fibroblast', 'Collagen fiber', 'Ground substance']
  },
  {
    id: 'white-adipose', group: 'Specialized connective tissue', name: 'White adipose tissue', kind: 'adipose',
    image: 'image13.png',
    description: 'Unilocular adipose tissue storing lipid in a single large droplet.',
    location: 'Subcutaneous tissue and visceral fat depots.',
    features: 'Signet-ring adipocytes, thin rim of cytoplasm, eccentric nuclei.',
    function: 'Energy storage, insulation, cushioning, and endocrine signalling.',
    labels: ['Adipocyte', 'Lipid droplet', 'Peripheral nucleus', 'Capillary']
  },
  {
    id: 'brown-adipose', group: 'Specialized connective tissue', name: 'Brown adipose tissue', kind: 'brown-adipose',
    image: 'https://upload.wikimedia.org/wikipedia/commons/1/16/Tecido_adiposo_multilocular_brown_adipose_tissue.gif',
    description: 'Multilocular adipose tissue rich in mitochondria.',
    location: 'Neonatal interscapular and perirenal regions.',
    features: 'Multiple lipid droplets, central nuclei, abundant mitochondria.',
    function: 'Non-shivering heat production through uncoupling of oxidation.',
    labels: ['Brown adipocyte', 'Multiple lipid droplets', 'Central nucleus', 'Capillary']
  },
  {
    id: 'hyaline-cartilage', group: 'Cartilage', name: 'Hyaline cartilage', kind: 'cartilage',
    image: 'image14.png',
    description: 'Glassy, smooth cartilage with isogenous chondrocyte groups.',
    location: 'Articular surfaces, airway, nose, costal cartilage, and growth plates.',
    features: 'Homogeneous ground substance and perichondrium on most surfaces.',
    function: 'Smooth joint movement, support, and bone growth template.',
    labels: ['Chondrocyte', 'Lacuna', 'Isogenous group', 'Glassy matrix']
  },
  {
    id: 'elastic-cartilage', group: 'Cartilage', name: 'Elastic cartilage', kind: 'elastic-cartilage',
    image: 'image15.png',
    description: 'Cartilage containing a dense network of elastic fibers.',
    location: 'External ear, epiglottis, and auditory tube.',
    features: 'Elastin fibers and chondrocytes in lacunae.',
    function: 'Flexible support while maintaining shape.',
    labels: ['Chondrocyte', 'Elastic fiber', 'Lacuna', 'Perichondrium']
  },
  {
    id: 'fibrocartilage', group: 'Cartilage', name: 'Fibrocartilage', kind: 'fibrocartilage',
    image: 'image16.png',
    description: 'Tough cartilage dominated by thick type I collagen bundles.',
    location: 'Intervertebral discs, pubic symphysis, menisci, and tendon attachments.',
    features: 'Few chondrocytes in lacunae and no true perichondrium.',
    function: 'Resists compression and shear in strong joints.',
    labels: ['Fibroblast', 'Chondrocyte', 'Collagen bundle', 'Lacuna']
  },
  {
    id: 'compact-bone', group: 'Bone', name: 'Compact (cortical) bone', kind: 'bone',
    image: 'image22.png',
    description: 'Dense bone organized into osteons around central canals.',
    location: 'Outer shafts of long bones and thin outer shells of flat bones.',
    features: 'Lamellae, osteocytes in lacunae, Haversian canals, and Volkmann canals.',
    function: 'Mechanical strength and protection.',
    labels: ['Haversian canal', 'Concentric lamella', 'Osteocyte lacuna', 'Interstitial lamella']
  },
  {
    id: 'spongy-bone', group: 'Bone', name: 'Spongy (cancellous) bone', kind: 'spongy-bone',
    image: 'image19.png',
    description: 'Porous bone formed by trabeculae separated by marrow spaces.',
    location: 'Epiphyses and internal regions of bones.',
    features: 'Irregular trabeculae and marrow spaces without osteons.',
    function: 'Reduces weight, contains marrow, and distributes forces.',
    labels: ['Trabecula', 'Bone marrow', 'Osteocyte', 'Endosteum']
  },
  {
    id: 'blood', group: 'Specialized connective tissue', name: 'Blood', kind: 'blood',
    image: 'https://upload.wikimedia.org/wikipedia/commons/b/b6/Blood_smear_labelled.png',
    description: 'Fluid connective tissue containing cells suspended in plasma.',
    location: 'Circulatory vessels and heart.',
    features: 'Red blood cells, white blood cells, platelets, and plasma.',
    function: 'Transport, gas exchange, immunity, and haemostasis.',
    labels: ['Red blood cell', 'Lymphocyte', 'Neutrophil', 'Platelets']
  },
  {
    id: 'lymph-node', group: 'Lymphoid tissue', name: 'Lymph node', kind: 'lymph-node',
    image: 'https://upload.wikimedia.org/wikipedia/commons/d/da/Lymph_node_histology.jpg',
    description: 'Encapsulated lymphoid organ organized into cortex and medulla.',
    location: 'Along lymphatic vessels throughout the body.',
    features: 'Capsule, cortex, follicles, medulla, and medullary cords.',
    function: 'Filters lymph and supports lymphocyte activation.',
    labels: ['Capsule', 'Cortex', 'Germinal center', 'Medullary cord']
  },
  {
    id: 'spleen', group: 'Lymphoid tissue', name: 'Spleen', kind: 'spleen',
    image: 'https://upload.wikimedia.org/wikipedia/commons/6/60/Histology_of_Spleen.jpg',
    description: 'A large lymphoid organ organized into white pulp and red pulp.',
    location: 'Left upper quadrant of the abdomen, between the stomach and diaphragm.',
    features: 'Capsule and trabeculae, central arteries, periarteriolar lymphoid sheaths, splenic cords, and sinusoids.',
    function: 'Filters blood, removes aged erythrocytes, and supports lymphocyte activation.',
    labels: ['Capsule', 'White pulp', 'Central artery', 'Red pulp']
  },
  {
    id: 'thymus', group: 'Lymphoid tissue', name: 'Thymus', kind: 'thymus',
    image: 'https://upload.wikimedia.org/wikipedia/commons/6/6c/Histology_of_thymus.jpg',
    description: 'A lobulated lymphoid organ where T lymphocytes mature.',
    location: 'Superior mediastinum anterior to great vessels.',
    features: 'Capsule, cortex, medulla, and Hassall corpuscles.',
    function: 'T-cell maturation and central immune tolerance.',
    labels: ['Capsule', 'Cortex', 'Medulla', 'Hassall corpuscle']
  }
];
