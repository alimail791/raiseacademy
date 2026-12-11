// ReKnow (reknow.yneet.in) — Discovery Replays.
//
// Each concept is told the way it was first found: a few steps from history,
// and at each step the student guesses what the scientist worked out next.
// After the replay the student explains the idea in their own words
// ("Redefine It") and Claude scores that against keyIdeas.
//
// band: "junior" = Class 6–8, "foundation" = Class 9–10, "neet" = 11, 12, Dropper.
// steps[].correct is 0-based. keyIdeas[].words are lower-case hints for the
// fallback scorer, used only when the AI call fails.

export const BANDS = {
  junior: { label: "Class 6–8", classes: ["6", "7", "8"] },
  foundation: { label: "Class 9–10", classes: ["9", "10"] },
  neet: { label: "Class 11, 12 & Droppers", classes: ["11", "12", "Dropper"] },
};

export const bandForClass = (c) => {
  const s = String(c || "");
  if (["6", "7", "8"].includes(s)) return "junior";
  if (["9", "10"].includes(s)) return "foundation";
  return "neet";
};

export const CONCEPTS = [
  // ── Class 6–8 ────────────────────────────────────────────────────────────
  {
    id: "photosynthesis",
    band: "junior",
    subject: "Biology",
    title: "Photosynthesis",
    hook: "Where does a giant tree get all its weight from?",
    steps: [
      {
        chip: "1640s · Brussels",
        story: "Jan van Helmont plants a small willow in a pot of carefully weighed soil and gives it nothing but water. Five years later the tree has gained about 74 kg, but the soil has lost only about 57 grams.",
        question: "The soil hardly changed. What does that tell you?",
        options: ["The tree's mass came mostly from the soil", "The tree's mass came from something other than the soil", "His weighing scale was broken"],
        correct: 1,
        reveal: "Van Helmont decided the mass came from the water. He was partly right, but he never thought to look at the air.",
      },
      {
        chip: "1771 · England",
        story: "Joseph Priestley puts a burning candle in a sealed glass jar and it soon goes out. Then he puts a sprig of mint in that same jar of 'used' air and waits a few days. A candle lit in the jar burns again.",
        question: "What did the mint plant do to the air?",
        options: ["It cooled the air down", "It put back something the candle had used up", "Nothing, it was a coincidence"],
        correct: 1,
        reveal: "The plant was giving out oxygen, which the burning candle needs. Priestley had found that plants refresh the air.",
      },
      {
        chip: "1779 · England",
        story: "Jan Ingenhousz repeats these experiments hundreds of times. Plants refresh the air in bright sunlight, but in the dark they don't, and only their green parts do it.",
        question: "What does a plant need to make food and refresh the air?",
        options: ["Darkness and extra soil", "Light, captured by its green parts", "Warm air only"],
        correct: 1,
        reveal: "Green chlorophyll captures sunlight. With that energy the plant joins carbon dioxide from the air and water into sugar, and releases oxygen.",
      },
    ],
    summary: "In photosynthesis, green plants use light energy captured by chlorophyll to turn carbon dioxide from the air and water into glucose (food), giving out oxygen. Most of a tree's mass comes from carbon dioxide in the air.",
    keyIdeas: [
      { idea: "Uses carbon dioxide from the air", words: ["carbon dioxide", "co2", "air"] },
      { idea: "Uses water", words: ["water"] },
      { idea: "Needs light or sunlight energy", words: ["light", "sun"] },
      { idea: "Chlorophyll or green leaves capture the light", words: ["chlorophyll", "green", "leaf", "leaves"] },
      { idea: "Makes glucose, sugar or food", words: ["glucose", "sugar", "food", "starch"] },
      { idea: "Gives out oxygen", words: ["oxygen"] },
    ],
    juniorDoubt: "If a tree eats air, why can't I just stand in the sun and get fat?",
  },
  {
    id: "cell-theory",
    band: "junior",
    subject: "Biology",
    title: "Cells: the units of life",
    hook: "What did the first microscopes see that nobody had ever seen before?",
    steps: [
      {
        chip: "1665 · London",
        story: "Robert Hooke cuts a very thin slice of cork and looks at it through his microscope. He sees it is full of tiny empty boxes, packed side by side like rooms in a building.",
        question: "What are these tiny boxes?",
        options: ["Holes made by insects", "Tiny compartments that the cork is built from", "Air bubbles in the glass lens"],
        correct: 1,
        reveal: "Hooke named them 'cells', after small rooms. In cork they were the empty walls of dead cells.",
      },
      {
        chip: "1670s · Delft",
        story: "Antonie van Leeuwenhoek grinds his own powerful lenses. In a drop of pond water, and in scrapings from his teeth, he sees tiny creatures swimming about.",
        question: "What does this suggest about living things?",
        options: ["Some living things are just one tiny cell", "Pond water itself is alive", "His lenses created illusions"],
        correct: 0,
        reveal: "He was seeing single-celled organisms such as bacteria and protozoa. Life can exist as a single cell.",
      },
      {
        chip: "1838–1855 · Germany",
        story: "Matthias Schleiden finds every plant he studies is made of cells. Theodor Schwann finds the same in animals. Later Rudolf Virchow watches cells closely as tissues grow.",
        question: "Where do new cells come from?",
        options: ["They form from non-living matter", "Existing cells divide to make new cells", "They come from the food we eat"],
        correct: 1,
        reveal: "Virchow concluded that every cell comes from a cell that already existed, by division.",
      },
    ],
    summary: "Cell theory: all living things are made of one or more cells, the cell is the basic unit of structure and function of life, and all new cells come from existing cells by division.",
    keyIdeas: [
      { idea: "All living things are made of cells", words: ["all living", "made of cells", "every living"] },
      { idea: "The cell is the basic unit of life", words: ["basic unit", "unit of life", "building block"] },
      { idea: "Some organisms are a single cell", words: ["single", "one cell", "unicellular", "bacteria"] },
      { idea: "New cells come from existing cells by division", words: ["divide", "division", "existing cell", "from cells"] },
    ],
    juniorDoubt: "If I'm made of cells, are my cells alive on their own?",
  },
  {
    id: "gravity",
    band: "junior",
    subject: "Physics",
    title: "Gravity",
    hook: "Why doesn't the Moon fall down on us like an apple does?",
    steps: [
      {
        chip: "1666 · Woolsthorpe, England",
        story: "Isaac Newton, home from university during a plague, sees an apple fall from a tree. It always falls straight down, towards the centre of the Earth.",
        question: "Why does the apple fall towards the Earth?",
        options: ["The Earth pulls objects towards itself", "Air pushes the apple down", "Apples are heavier than air"],
        correct: 0,
        reveal: "Newton thought of it as a pull from the Earth: gravity.",
      },
      {
        chip: "1666 · The big question",
        story: "Newton wonders: does the Earth's pull stop at the treetops, or does it reach all the way to the Moon?",
        question: "If the Earth pulls the Moon, why doesn't the Moon crash into us?",
        options: ["There is no gravity in space", "The Moon moves sideways so fast that it keeps falling around the Earth", "The Moon is too light to be pulled"],
        correct: 1,
        reveal: "The Moon is falling all the time, but it moves sideways fast enough to keep missing the Earth. That is an orbit.",
      },
      {
        chip: "1687 · Principia",
        story: "Newton shows that every object pulls every other object. The pull is stronger for bigger masses and gets weaker as the objects get further apart.",
        question: "Why do astronauts weigh less on the Moon?",
        options: ["There is no air on the Moon", "The Moon has less mass, so it pulls them less", "They lose mass on the journey"],
        correct: 1,
        reveal: "Weight is the pull of gravity. The Moon's smaller mass pulls with about one sixth of the Earth's force, though the astronaut's mass stays the same.",
      },
    ],
    summary: "Gravity is a force of attraction between all objects with mass. It is stronger for bigger masses and weaker at greater distances. It makes things fall, gives us weight, and keeps the Moon and planets in orbit.",
    keyIdeas: [
      { idea: "Every object with mass attracts every other", words: ["every object", "attract", "pull", "mass"] },
      { idea: "Bigger mass means a stronger pull", words: ["bigger", "more mass", "heavier"] },
      { idea: "The pull gets weaker with distance", words: ["distance", "further", "farther"] },
      { idea: "It keeps the Moon and planets in orbit", words: ["orbit", "moon", "planet"] },
      { idea: "Weight is the pull of gravity on a mass", words: ["weight"] },
    ],
    juniorDoubt: "If everything pulls everything, why don't I get pulled towards my friend?",
  },
  {
    id: "electromagnet",
    band: "junior",
    subject: "Physics",
    title: "Electricity makes magnetism",
    hook: "How did a twitching compass needle lead to every electric motor?",
    steps: [
      {
        chip: "1820 · Copenhagen",
        story: "During a lecture, Hans Christian Ørsted switches on an electric current in a wire. A compass needle lying close by suddenly swings away from north.",
        question: "Why might the needle move?",
        options: ["The wire became hot", "The electric current creates a magnetic effect", "The table shook"],
        correct: 1,
        reveal: "A current flowing in a wire produces a magnetic field around it. Electricity and magnetism are linked.",
      },
      {
        chip: "1820 · Testing it",
        story: "Ørsted reverses the battery so the current flows the other way. The needle now swings the opposite way.",
        question: "What does this tell you?",
        options: ["The direction of the magnetic effect depends on the direction of the current", "The battery was faulty", "Compasses can't be trusted near wires"],
        correct: 0,
        reveal: "Reverse the current and the magnetic field around the wire reverses too.",
      },
      {
        chip: "1825 · England",
        story: "William Sturgeon winds a wire around a piece of iron and passes a current. The iron becomes a strong magnet that can lift heavy loads, and stops being a magnet when the current is switched off.",
        question: "How could you make this electromagnet stronger?",
        options: ["Paint the iron", "Use more turns of wire or a bigger current", "Use a shorter piece of wire"],
        correct: 1,
        reveal: "More turns of wire and more current both make a stronger magnetic field. That is how cranes, bells and motors use electromagnets.",
      },
    ],
    summary: "An electric current produces a magnetic field around the wire; reversing the current reverses the field. Winding the wire into a coil around iron makes an electromagnet, which is stronger with more turns or more current and can be switched on and off.",
    keyIdeas: [
      { idea: "A current produces a magnetic field", words: ["current", "magnetic field", "magnetism"] },
      { idea: "Reversing the current reverses the field", words: ["reverse", "opposite", "direction"] },
      { idea: "A coil around iron makes an electromagnet", words: ["coil", "iron", "electromagnet"] },
      { idea: "More turns or more current makes it stronger", words: ["turns", "more current", "stronger"] },
      { idea: "It can be switched on and off", words: ["switch", "off", "on and off"] },
    ],
    juniorDoubt: "So can I turn any metal spoon into a magnet with a battery?",
  },

  // ── Class 9–10 ───────────────────────────────────────────────────────────
  {
    id: "nuclear-atom",
    band: "foundation",
    subject: "Chemistry",
    title: "The nucleus of the atom",
    hook: "How did firing particles at gold foil reveal what an atom looks like?",
    steps: [
      {
        chip: "1909 · Manchester",
        story: "Most scientists picture the atom as Thomson's 'plum pudding': positive charge spread out evenly, with electrons dotted through it. Ernest Rutherford's team fires fast alpha particles at a sheet of gold foil only a few hundred atoms thick. Almost all of them go straight through.",
        question: "What does that tell you about the atom?",
        options: ["The atom is mostly empty space", "Gold is a liquid", "Alpha particles have no charge"],
        correct: 0,
        reveal: "If most particles pass straight through, most of the atom must be empty space.",
      },
      {
        chip: "1909 · The shock",
        story: "Hans Geiger and Ernest Marsden notice that about 1 in 8,000 alpha particles bounces back at a large angle. Rutherford said it was as if a shell fired at tissue paper had come back and hit you.",
        question: "What could turn back a fast, heavy, positive alpha particle?",
        options: ["The electrons in the atom", "A tiny, dense, positively charged centre", "Air between the gold atoms"],
        correct: 1,
        reveal: "Only a tiny core holding almost all the atom's mass and positive charge could repel an alpha particle that strongly. Rutherford called it the nucleus (1911).",
      },
      {
        chip: "1911 · The new model",
        story: "Rutherford now has a nucleus that is tiny compared to the whole atom, and he knows the atom is neutral overall.",
        question: "Where must the electrons be?",
        options: ["Inside the nucleus", "Moving around the nucleus, outside it", "Spread evenly through the gold foil"],
        correct: 1,
        reveal: "The electrons move around the nucleus in the mostly empty space. Bohr later improved this model with fixed energy levels.",
      },
    ],
    summary: "Rutherford's gold foil (alpha scattering) experiment showed that an atom is mostly empty space, with a tiny, dense, positively charged nucleus holding almost all its mass, and electrons moving around the nucleus.",
    keyIdeas: [
      { idea: "Most alpha particles passed straight through, so the atom is mostly empty space", words: ["empty space", "straight through", "passed"] },
      { idea: "A few bounced back at large angles", words: ["bounce", "deflect", "back"] },
      { idea: "There is a tiny dense positive nucleus", words: ["nucleus", "positive", "dense", "tiny", "centre", "center"] },
      { idea: "The nucleus holds almost all the mass", words: ["mass"] },
      { idea: "Electrons move around the nucleus", words: ["electron", "around", "revolve", "orbit"] },
    ],
    juniorDoubt: "If atoms are mostly empty, why can't I walk through a wall?",
  },
  {
    id: "em-induction",
    band: "foundation",
    subject: "Physics",
    title: "Electromagnetic induction",
    hook: "If electricity can make a magnet, can a magnet make electricity?",
    steps: [
      {
        chip: "1831 · London",
        story: "Michael Faraday knows Ørsted showed a current makes a magnetic field. He wonders whether a magnet can make a current. He connects a coil of wire to a galvanometer and pushes a bar magnet into the coil. The needle flicks, then returns to zero while the magnet rests inside.",
        question: "When is a current produced?",
        options: ["Whenever the magnet is near the coil", "Only while the magnetic field through the coil is changing", "All the time once the circuit is connected"],
        correct: 1,
        reveal: "A current is induced only when the magnetic field linked with the coil changes, here because the magnet is moving.",
      },
      {
        chip: "1831 · Pulling it out",
        story: "Faraday pulls the magnet back out of the coil. The needle flicks again, but this time the other way.",
        question: "Why does the needle move the opposite way?",
        options: ["The direction of the current depends on how the field changes", "The magnet lost its magnetism", "The galvanometer reset itself"],
        correct: 0,
        reveal: "Increasing and decreasing the field induce currents in opposite directions.",
      },
      {
        chip: "1831 · More power",
        story: "Faraday experiments with faster movements, stronger magnets and coils with more turns.",
        question: "Which of these would give a bigger induced current?",
        options: ["Moving the magnet more slowly", "Moving it faster, using more turns or a stronger magnet", "Using a thicker galvanometer needle"],
        correct: 1,
        reveal: "A faster change, more turns or a stronger magnet all give a bigger induced current. This is how every power-station generator works.",
      },
    ],
    summary: "Electromagnetic induction: a changing magnetic field through a coil induces a current in it. The current flows only while the field changes, its direction depends on whether the field increases or decreases, and it is larger with faster change, more turns or a stronger magnet. Generators work this way.",
    keyIdeas: [
      { idea: "A changing magnetic field induces a current", words: ["chang", "induce", "moving magnet", "motion"] },
      { idea: "No current when the magnet is still", words: ["still", "stationary", "rest", "no current"] },
      { idea: "Direction depends on the direction of change", words: ["direction", "opposite", "reverse"] },
      { idea: "Faster change, more turns or a stronger magnet give more current", words: ["faster", "turns", "stronger"] },
      { idea: "Used in generators", words: ["generator", "dynamo", "power"] },
    ],
    juniorDoubt: "So if I just wave a magnet near my phone, will it charge?",
  },
  {
    id: "mendel",
    band: "foundation",
    subject: "Biology",
    title: "Mendel's laws of inheritance",
    hook: "How did a monk with pea plants crack the code of heredity?",
    steps: [
      {
        chip: "1856–1863 · Brno",
        story: "Gregor Mendel crosses pure-breeding tall pea plants with pure-breeding dwarf ones. Every plant in the next generation (F1) is tall.",
        question: "Where did the 'dwarf' trait go?",
        options: ["It disappeared for ever", "It is still there but hidden by the tall trait", "The tall plants destroyed it"],
        correct: 1,
        reveal: "Tall is dominant and dwarf is recessive: the dwarf factor is present in F1 plants but masked.",
      },
      {
        chip: "Next season",
        story: "Mendel lets the F1 plants self-pollinate. In the F2 generation he counts 787 tall and 277 dwarf plants, close to 3 : 1.",
        question: "What explains the dwarf plants coming back in a 3 : 1 ratio?",
        options: ["Each plant carries two factors, one from each parent, and they separate into the gametes", "The weather changed", "Dwarf plants grew from leftover seeds"],
        correct: 0,
        reveal: "This is the law of segregation: the two factors (alleles) separate during gamete formation, so Tt × Tt gives 1 TT : 2 Tt : 1 tt, which is 3 tall : 1 dwarf.",
      },
      {
        chip: "Two traits at once",
        story: "Mendel crosses plants with round yellow seeds and plants with wrinkled green seeds. In F2 he gets about 9 round yellow : 3 round green : 3 wrinkled yellow : 1 wrinkled green.",
        question: "What does the 9 : 3 : 3 : 1 ratio show?",
        options: ["Seed shape and colour are always inherited together", "Factors for different traits are inherited independently", "Green seeds are dominant"],
        correct: 1,
        reveal: "This is the law of independent assortment: factors for different characters sort into gametes independently of each other.",
      },
    ],
    summary: "Mendel showed that traits are controlled by pairs of factors (genes/alleles), one from each parent. Dominant alleles mask recessive ones (law of dominance), the two alleles separate when gametes form giving a 3 : 1 F2 ratio (law of segregation), and different traits are inherited independently, giving 9 : 3 : 3 : 1 (law of independent assortment).",
    keyIdeas: [
      { idea: "Traits are controlled by pairs of factors, one from each parent", words: ["pair", "two factors", "allele", "gene", "each parent"] },
      { idea: "Dominant traits mask recessive ones", words: ["dominant", "recessive", "hidden", "mask"] },
      { idea: "Factors separate into gametes (segregation)", words: ["segregat", "separate", "gamete"] },
      { idea: "3 : 1 ratio in F2", words: ["3:1", "3 : 1", "three to one"] },
      { idea: "Different traits are inherited independently", words: ["independent", "9:3:3:1", "assortment"] },
    ],
    juniorDoubt: "If tall is dominant, why isn't everyone in the world tall by now?",
  },
  {
    id: "buoyancy",
    band: "foundation",
    subject: "Physics",
    title: "Archimedes' principle",
    hook: "How do you check if a king's crown is pure gold without melting it?",
    steps: [
      {
        chip: "c. 250 BCE · Syracuse (the famous story)",
        story: "King Hiero suspects his new gold crown has cheaper silver mixed in. Archimedes must find out without damaging it. Stepping into a full bath, he sees the water spill over the edge.",
        question: "What idea could this give him?",
        options: ["An object pushes aside water equal to its own volume", "Hot water makes gold float", "Baths are a good place to think"],
        correct: 0,
        reveal: "A submerged object displaces its own volume of water, so he can measure the crown's volume without changing its shape.",
      },
      {
        chip: "The test",
        story: "Archimedes compares the crown with a lump of pure gold of exactly the same mass. The crown pushes more water out of the vessel than the gold lump does.",
        question: "What does that mean?",
        options: ["The crown has a larger volume for the same mass, so it is less dense than gold", "The crown is heavier than the gold", "Gold absorbs water"],
        correct: 0,
        reveal: "Same mass but larger volume means lower density, so the crown had a lighter metal such as silver mixed in.",
      },
      {
        chip: "Floating and sinking",
        story: "Archimedes notices that objects feel lighter in water, and that some float while others sink.",
        question: "By how much does an object seem lighter in water?",
        options: ["By its own weight", "By the weight of the water it displaces", "It doesn't change"],
        correct: 1,
        reveal: "The upward buoyant force equals the weight of fluid displaced. If that force can equal the object's weight before it is fully under, the object floats.",
      },
    ],
    summary: "Archimedes' principle: an object fully or partly immersed in a fluid feels an upward buoyant force equal to the weight of the fluid it displaces. Displacement also measures volume, which with mass gives density, and an object floats when the buoyant force can balance its weight.",
    keyIdeas: [
      { idea: "Immersed objects feel an upward buoyant force", words: ["upward", "buoyant", "upthrust", "force"] },
      { idea: "The force equals the weight of fluid displaced", words: ["displace", "weight of", "water pushed"] },
      { idea: "Displacement measures volume", words: ["volume"] },
      { idea: "Density decides floating or sinking", words: ["density", "dense", "float", "sink"] },
    ],
    juniorDoubt: "Then why does a huge iron ship float but a small iron nail sinks?",
  },

  // ── Class 11, 12 & Droppers (NEET) ───────────────────────────────────────
  {
    id: "raman-effect",
    band: "neet",
    subject: "Physics",
    title: "The Raman effect",
    hook: "How did C.V. Raman find new colours hidden in scattered light?",
    steps: [
      {
        chip: "1921 · On a ship to Europe",
        story: "Young C.V. Raman stares at the deep blue Mediterranean Sea. The accepted explanation is that the sea simply reflects the blue sky. Raman is not convinced.",
        question: "What do you think really makes the sea blue?",
        options: ["It only reflects the blue sky", "Water molecules themselves scatter the light", "Salt in the water is blue"],
        correct: 1,
        reveal: "Raman showed on the voyage, with simple optics, that the blue comes from light scattered by water molecules.",
      },
      {
        chip: "28 February 1928 · Kolkata",
        story: "With K.S. Krishnan, Raman passes filtered sunlight of one colour through pure liquids. Most of the scattered light has the same colour, but a faint light of slightly different colours also appears.",
        question: "Why could new colours appear in the scattered light?",
        options: ["Dust in the liquid", "Light gains or loses energy when it interacts with molecules", "Their eyes were tired"],
        correct: 1,
        reveal: "A photon can give energy to, or take energy from, a molecule's vibrations, so it comes out with a different frequency and colour. India celebrates 28 February as National Science Day.",
      },
      {
        chip: "1928–1930 · The details",
        story: "The new lines are very faint, and their shift in frequency is different for each liquid but always the same for a given substance.",
        question: "What does the fixed shift for each substance tell us?",
        options: ["It matches that molecule's own vibrational energy levels, like a fingerprint", "It is caused by the colour of the container", "It is random noise"],
        correct: 0,
        reveal: "Only a tiny fraction of photons exchange energy, and the shift equals the molecule's vibrational energy. Raman spectroscopy now identifies substances this way. Raman won the 1930 Nobel Prize.",
      },
    ],
    summary: "Raman effect: when light is scattered by molecules, most photons keep their frequency (Rayleigh scattering), but a tiny fraction gain or lose energy to the molecule's vibrations and come out with shifted frequencies. The shift is characteristic of the molecule, so it works like a fingerprint (Raman spectroscopy).",
    keyIdeas: [
      { idea: "Light is scattered by molecules", words: ["scatter", "molecule"] },
      { idea: "Most scattered light keeps the same frequency", words: ["same frequency", "same colour", "same color", "rayleigh", "most"] },
      { idea: "A small fraction gains or loses energy", words: ["gain", "lose", "energy", "small fraction", "few"] },
      { idea: "Frequency or wavelength shifts", words: ["frequency", "wavelength", "shift"] },
      { idea: "The shift matches molecular vibrations and identifies the substance", words: ["vibration", "fingerprint", "identify", "characteristic"] },
    ],
    juniorDoubt: "So light changes colour like a chameleon? Why only a few rays and not all of them?",
  },
  {
    id: "dna-helix",
    band: "neet",
    subject: "Biology",
    title: "The DNA double helix",
    hook: "How did a blurry X-shaped photo reveal the shape of life's code?",
    steps: [
      {
        chip: "1950 · New York",
        story: "Erwin Chargaff measures the four bases in DNA from many species. The amounts vary between species, but in every sample adenine equals thymine and guanine equals cytosine.",
        question: "What could explain A always equalling T, and G equalling C?",
        options: ["A pairs with T, and G pairs with C", "All four bases are identical", "It is a measuring error"],
        correct: 0,
        reveal: "Chargaff's rule hints at base pairing, though he didn't know the structure yet.",
      },
      {
        chip: "1952 · King's College London",
        story: "Rosalind Franklin and Raymond Gosling take X-ray diffraction images of DNA fibres. 'Photo 51' shows a sharp X-shaped pattern.",
        question: "What does the X-shaped pattern suggest?",
        options: ["DNA is a helix", "DNA is a flat sheet", "DNA is made of protein"],
        correct: 0,
        reveal: "An X pattern is the signature of a helix, and the spacing gave its dimensions.",
      },
      {
        chip: "1953 · Cambridge",
        story: "James Watson and Francis Crick build a model: two strands twisted into a helix, sugar-phosphate backbones outside, bases paired inside, the strands running in opposite directions.",
        question: "How could this structure copy itself?",
        options: ["The two strands separate and each acts as a template for a new strand", "The whole helix splits sideways", "Proteins copy it letter by letter from memory"],
        correct: 0,
        reveal: "Because A pairs with T and G with C, each strand specifies its partner. Meselson and Stahl confirmed this semi-conservative replication in 1958.",
      },
    ],
    summary: "DNA is a double helix of two antiparallel polynucleotide strands with sugar-phosphate backbones outside and complementary bases inside, paired by hydrogen bonds (A with T, G with C, matching Chargaff's rule). Because each strand is complementary, DNA replicates semi-conservatively.",
    keyIdeas: [
      { idea: "Two strands form a double helix", words: ["double helix", "two strands", "helix"] },
      { idea: "Complementary base pairing: A with T, G with C", words: ["a with t", "a-t", "g-c", "pair", "complementary"] },
      { idea: "Sugar-phosphate backbone outside, bases inside", words: ["backbone", "sugar", "phosphate"] },
      { idea: "Strands are antiparallel", words: ["antiparallel", "opposite direction"] },
      { idea: "Each strand is a template, so replication is semi-conservative", words: ["template", "semi-conservative", "semiconservative", "replicat"] },
    ],
    juniorDoubt: "If DNA is just four letters, how can it make something as different as a tiger and a mango tree?",
  },
  {
    id: "transforming-principle",
    band: "neet",
    subject: "Biology",
    title: "DNA is the genetic material",
    hook: "How did dead bacteria prove that DNA, not protein, carries genes?",
    steps: [
      {
        chip: "1928 · London",
        story: "Frederick Griffith works with Streptococcus pneumoniae. Live S strain (smooth, with a capsule) kills mice; live R strain (rough) does not; heat-killed S strain does not. Then he injects heat-killed S together with live R. The mice die, and he finds live S bacteria in them.",
        question: "What happened?",
        options: ["Something from the dead S bacteria transformed the R bacteria into S", "The heat-killed S bacteria came back to life", "The mice were already sick"],
        correct: 0,
        reveal: "Griffith called it the 'transforming principle', but he didn't know what it was.",
      },
      {
        chip: "1944 · New York",
        story: "Oswald Avery, Colin MacLeod and Maclyn McCarty purify the extract of heat-killed S cells. Treating it with protein-digesting or RNA-digesting enzymes does not stop transformation. Treating it with DNase does.",
        question: "What is the transforming principle?",
        options: ["Protein", "RNA", "DNA"],
        correct: 2,
        reveal: "Only destroying DNA stopped transformation, so DNA carries the hereditary information.",
      },
      {
        chip: "1952 · Cold Spring Harbor",
        story: "Alfred Hershey and Martha Chase grow bacteriophages with radioactive phosphorus (32P, in DNA) or radioactive sulphur (35S, in protein), let them infect bacteria, then blend and centrifuge. The bacteria hold the 32P; the 35S stays outside.",
        question: "What do you conclude?",
        options: ["Protein enters the bacteria and carries the genes", "DNA enters the bacteria and is the genetic material", "Both enter equally"],
        correct: 1,
        reveal: "Only phage DNA entered the bacteria, confirming DNA is the genetic material.",
      },
    ],
    summary: "Griffith (1928) found heat-killed S pneumococci could transform live R cells. Avery, MacLeod and McCarty (1944) showed the transforming principle is DNA, because only DNase stopped transformation. Hershey and Chase (1952) showed with 32P and 35S labels that only phage DNA enters bacteria, so DNA is the genetic material.",
    keyIdeas: [
      { idea: "Griffith: heat-killed S transformed live R bacteria", words: ["griffith", "transform", "heat-killed", "r strain", "s strain"] },
      { idea: "Avery: only DNase stopped transformation, so DNA is the transforming principle", words: ["avery", "dnase", "enzyme", "protease"] },
      { idea: "Hershey–Chase used 32P for DNA and 35S for protein", words: ["32p", "35s", "phosphorus", "sulphur", "sulfur", "radioactive"] },
      { idea: "Only DNA entered the bacteria", words: ["entered", "inside", "only dna"] },
      { idea: "DNA is the genetic material", words: ["genetic material", "hereditary"] },
    ],
    juniorDoubt: "If the bacteria were dead, how could they still change other bacteria?",
  },
  {
    id: "photoelectric",
    band: "neet",
    subject: "Physics",
    title: "The photoelectric effect",
    hook: "Why couldn't the brightest light knock out a single electron?",
    steps: [
      {
        chip: "1887–1902 · Germany",
        story: "Heinrich Hertz notices that ultraviolet light helps sparks jump. Philipp Lenard finds light on a metal knocks out electrons. Brighter light gives more electrons, but not faster ones.",
        question: "Why is this surprising if light is just a wave?",
        options: ["A brighter wave carries more energy, so electrons should come out faster", "Waves cannot touch metals", "It isn't surprising at all"],
        correct: 0,
        reveal: "In wave theory more intensity means more energy per electron, but the maximum kinetic energy didn't change with brightness.",
      },
      {
        chip: "The threshold puzzle",
        story: "Below a certain frequency, no electrons come out at all, however bright the light is. Above it, electrons come out instantly, even with very dim light.",
        question: "What could explain a threshold frequency?",
        options: ["Light comes in packets (photons), each with energy hν, and one photon frees one electron", "The metal needs time to warm up", "Dim light travels more slowly"],
        correct: 0,
        reveal: "Einstein (1905): each photon gives all its energy hν to one electron. If hν is less than the work function, no electron can escape.",
      },
      {
        chip: "1905 · Einstein's equation",
        story: "Einstein writes K_max = hν − φ, where φ is the work function of the metal. Millikan's careful experiments (1914–16) confirm it, and Einstein wins the 1921 Nobel Prize for it.",
        question: "If you raise the frequency of the light, what happens to the maximum kinetic energy?",
        options: ["It increases linearly with frequency", "It stays the same", "It decreases"],
        correct: 0,
        reveal: "K_max rises linearly with ν with slope h; brightness changes only the number of electrons (the photocurrent).",
      },
    ],
    summary: "Photoelectric effect: light behaves as photons of energy hν. One photon ejects one electron if hν exceeds the work function φ, so there is a threshold frequency, and K_max = hν − φ rises linearly with frequency. Intensity changes only the number of photoelectrons (current), not their maximum energy.",
    keyIdeas: [
      { idea: "Light is made of photons with energy hν", words: ["photon", "hv", "hν", "packet", "quanta", "quantum"] },
      { idea: "There is a threshold frequency or work function", words: ["threshold", "work function", "φ"] },
      { idea: "Kmax = hν − φ, increasing with frequency", words: ["kinetic energy", "k max", "kmax", "frequency"] },
      { idea: "Intensity changes the number of electrons, not their energy", words: ["intensity", "brightness", "number", "current"] },
      { idea: "Emission is instantaneous", words: ["instant", "no delay", "immediately"] },
    ],
    juniorDoubt: "So a very bright red torch can't knock out electrons, but a dim UV light can? That sounds backwards!",
  },
];

export const conceptById = (id) => CONCEPTS.find((c) => c.id === id) || null;

// Today's concept for a band: rotates daily (IST), so everyone in a band shares it.
export const todayKey = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
export const dailyConcept = (band) => {
  const list = CONCEPTS.filter((c) => c.band === band);
  const day = Math.floor(Date.parse(todayKey()) / 864e5);
  return list[day % list.length];
};
