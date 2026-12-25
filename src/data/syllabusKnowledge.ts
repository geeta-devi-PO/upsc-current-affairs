import type {
  GsPaper,
  SourceReference,
  StaticConnection,
  SyllabusMapping,
} from '../types';

export interface TopicBlueprint {
  topicKey: string;
  paper: GsPaper;
  section: string;
  subtopic: string;
  syllabusCode: string;
  pattern: RegExp;
  weight: number;
  prelimsFocus: string;
  mainsHint: string;
  mainsDimensions: string[];
  staticConnections: StaticConnection[];
  primarySources: SourceReference[];
}

export const TOPIC_BLUEPRINTS: TopicBlueprint[] = [
  {
    topicKey: 'polity-constitution-judiciary',
    paper: 'GS-II',
    section: 'Polity & Governance',
    subtopic: 'Constitutional Framework, Judiciary & Federalism',
    syllabusCode: 'GS2-P1',
    pattern:
      /\b(supreme court|high court|constitution|article\s*\d+|judiciary|judicial|tribunal|governor|election commission|anti-defection|tenth schedule|federalism|parliament|lok sabha|rajya sabha|bill|act|amendment|lokpal|cbi|vigilance|panchayat|model code|article 282|welfare cash|freebies)\b/i,
    weight: 30,
    prelimsFocus:
      'Focus on relevant Constitutional Articles, Schedules, statutory bodies, appointment/removal procedures, and landmark judgments.',
    mainsHint:
      'Evaluate constitutional provisions, checks and balances, judicial review, and cooperative federalism.',
    mainsDimensions: [
      'Constitutional mandate & relevant Articles/Schedules',
      'Institutional accountability & separation of powers',
      'Balancing fiscal prudence, rights, and federalism',
      'Law Commission / Second ARC / Committee reforms',
    ],
    staticConnections: [
      {
        subject: 'Indian Polity',
        sourceBook: 'M. Laxmikanth',
        chapterOrProvision: 'Constitutional Bodies, Judiciary & Federal System',
        conceptNote: 'Review writs (Art. 32/226), discretionary grants (Art. 282), and judicial review boundaries.',
      },
      {
        subject: 'Governance',
        sourceBook: 'NCERT Class XI — Indian Constitution at Work',
        chapterOrProvision: 'Ch. 6 Judiciary & Ch. 7 Federalism',
        conceptNote: 'Connect institutional autonomy with democratic accountability in Centre-State relations.',
      },
    ],
    primarySources: [
      {
        label: 'PRS Legislative Research',
        type: 'legislature',
        url: 'https://prsindia.org/',
      },
      {
        label: 'Supreme Court of India',
        type: 'judiciary',
        url: 'https://www.sci.gov.in/',
      },
      {
        label: 'India Code (Acts & Rules)',
        type: 'official',
        url: 'https://www.indiacode.nic.in/',
      },
    ],
  },
  {
    topicKey: 'digital-governance-telecom',
    paper: 'GS-II',
    section: 'Governance & Digital Policy',
    subtopic: 'Regulatory Mechanisms, Data Privacy & Telecom',
    syllabusCode: 'GS2-G2',
    pattern:
      /\b(telecom|messaging|interoperability|portability|account verification|digital public infrastructure|dpdp|data protection|trai|meity|it rules|intermediary|online|platform|digital governance|e-governance|aadhaar|upi governance)\b/i,
    weight: 28,
    prelimsFocus:
      'Note the statutory regulator (TRAI/MeitY), provisions of the Telecommunications Act / IT Act / DPDP Act, and technical terminology.',
    mainsHint:
      'Balance user privacy, encryption, platform accountability, competition, and national security.',
    mainsDimensions: [
      'Regulatory framework: IT Act, DPDP Act & Telecom Act',
      'Privacy & encryption vs lawful interception (Puttaswamy test)',
      'Interoperability, market competition & consumer choice',
      'Global benchmarks (EU DMA / GDPR) & India DPI model',
    ],
    staticConnections: [
      {
        subject: 'Polity & Rights',
        sourceBook: 'M. Laxmikanth',
        chapterOrProvision: 'Fundamental Rights — Art. 19(1)(a) & Art. 21',
        conceptNote: 'Apply the K.S. Puttaswamy proportionality test: legality, necessity, and legitimate aim.',
      },
      {
        subject: 'Governance',
        sourceBook: 'Second ARC Report (11th Report)',
        chapterOrProvision: 'Promoting e-Governance: The SMART Way Forward',
        conceptNote: 'Link digital platform regulation with citizen-centric, transparent service delivery.',
      },
    ],
    primarySources: [
      {
        label: 'PIB (Press Information Bureau)',
        type: 'official',
        url: 'https://pib.gov.in/',
      },
      {
        label: 'MeitY Official Portal',
        type: 'official',
        url: 'https://www.meity.gov.in/',
      },
      {
        label: 'TRAI Regulations',
        type: 'institution',
        url: 'https://www.trai.gov.in/',
      },
    ],
  },
  {
    topicKey: 'international-relations-neighborhood',
    paper: 'GS-II',
    section: 'International Relations',
    subtopic: 'India & Its Neighborhood, Diplomacy & Global Groupings',
    syllabusCode: 'GS2-IR1',
    pattern:
      /\b(un|united nations|treaty|bilateral|summit|g20|brics|quad|asean|border|bsf|benapole|land port|diplomacy|foreign|ambassador|bangladesh|china|usa|russia|pakistan|nepal|sri lanka|myanmar|indo-pacific|wto|imf|world bank|trade pact|fta)\b/i,
    weight: 28,
    prelimsFocus:
      'Track map locations (land ports, straits, borders), member countries of groupings, bilateral treaties, and river-sharing pacts.',
    mainsHint:
      'Analyze India’s Neighbourhood First policy, strategic autonomy, border management, and geoeconomic leverage.',
    mainsDimensions: [
      'Geostrategic stakes & Neighbourhood First policy',
      'Integrated border management & internal security linkage',
      'Trade, connectivity & people-to-people cooperation',
      'Way forward: constructive diplomacy & regional stability',
    ],
    staticConnections: [
      {
        subject: 'International Relations',
        sourceBook: 'NCERT Class XII — Contemporary World Politics',
        chapterOrProvision: 'Contemporary South Asia & International Organisations',
        conceptNote: 'Map India’s land border length, guarding forces (BSF/SSB/ITBP/AR), and treaty frameworks.',
      },
      {
        subject: 'Internal Security',
        sourceBook: 'Challenge to Internal Security (Ashok Kumar)',
        chapterOrProvision: 'Border Management & Land Ports Authority of India',
        conceptNote: 'Distinguish security surveillance from cross-border trade facilitation at ICPs.',
      },
    ],
    primarySources: [
      {
        label: 'Ministry of External Affairs',
        type: 'official',
        url: 'https://www.mea.gov.in/',
      },
      {
        label: 'Ministry of Home Affairs',
        type: 'official',
        url: 'https://www.mha.gov.in/',
      },
      {
        label: 'United Nations Portal',
        type: 'institution',
        url: 'https://www.un.org/en/',
      },
    ],
  },
  {
    topicKey: 'economy-monetary-fiscal',
    paper: 'GS-III',
    section: 'Indian Economy',
    subtopic: 'Monetary Policy, Banking, Growth & Fiscal Stability',
    syllabusCode: 'GS3-E1',
    pattern:
      /\b(rbi|repo rate|mpc|monetary policy|inflation|cpi|wpi|gdp|fiscal|budget|sebi|sovereign bond|yield|liquidity|exports|imports|rupee|banking|credit growth|msme|tax|gst|startup|manufacturing|pli|employment|disinvestment|fdi|tariff|economy|growth)\b/i,
    weight: 28,
    prelimsFocus:
      'Verify exact definitions (CPI vs WPI, OMO, SDF, CRR/SLR), RBI statutory mandates, bond-yield inverse relation, and fiscal ratios.',
    mainsHint:
      'Link macroeconomic stability, monetary transmission, private capex revival, and inclusive growth.',
    mainsDimensions: [
      'Macroeconomic context & inflation-growth trade-off',
      'Monetary-fiscal policy coordination (MPC & FRBM)',
      'Impact on banking credit, MSMEs, and bond yields',
      'Structural reforms for resilient long-term growth',
    ],
    staticConnections: [
      {
        subject: 'Macroeconomics',
        sourceBook: 'NCERT Class XII — Introductory Macroeconomics',
        chapterOrProvision: 'Ch. 3 Money and Banking & Ch. 5 Government Budget',
        conceptNote: 'Revise how RBI liquidity tools (OMO, VRRR, Repo) affect bond yields and credit cost.',
      },
      {
        subject: 'Indian Economy',
        sourceBook: 'Economic Survey & Ramesh Singh',
        chapterOrProvision: 'Monetary Management & Financial Intermediation',
        conceptNote: 'Compare headline vs core inflation and flexible inflation targeting (4% ± 2%).',
      },
    ],
    primarySources: [
      {
        label: 'Reserve Bank of India (RBI)',
        type: 'institution',
        url: 'https://www.rbi.org.in/',
      },
      {
        label: 'Economic Survey / Union Budget',
        type: 'official',
        url: 'https://www.indiabudget.gov.in/',
      },
      {
        label: 'PIB Economy Releases',
        type: 'official',
        url: 'https://pib.gov.in/',
      },
    ],
  },
  {
    topicKey: 'science-tech-security',
    paper: 'GS-III',
    section: 'Science, Tech & Security',
    subtopic: 'Space, AI, Emerging Tech & Defence Indigenisation',
    syllabusCode: 'GS3-ST1',
    pattern:
      /\b(isro|space|satellite|launch|aditya|gaganyaan|ai|artificial intelligence|quantum|semiconductor|biotech|vaccine|nuclear|cyber|5g|6g|drdo|missile|defence|genome|robotics|supercomputer|drone)\b/i,
    weight: 30,
    prelimsFocus:
      'Focus on launch vehicles/orbits, mission objectives, nodal agency, key technical terms, and international partnerships.',
    mainsHint:
      'Assess indigenous R&D capacity, commercial ecosystem benefits, ethical safeguards, and strategic deterrence.',
    mainsDimensions: [
      'Technological breakthrough & institutional architecture',
      'Strategic autonomy & Atmanirbhar Bharat applications',
      'Governance, safety, dual-use & ethical challenges',
      'Global standing & private-sector participation',
    ],
    staticConnections: [
      {
        subject: 'Science & Technology',
        sourceBook: 'NCERT Class XI–XII Physics / Biology (selected)',
        chapterOrProvision: 'Communication Systems, Biotechnology & Space Orbits',
        conceptNote: 'Connect current missions with basic concepts (LEO/GEO/Lagrange points, semiconductors, AI ethics).',
      },
      {
        subject: 'National Security',
        sourceBook: 'NITI Aayog & MeitY Strategy Papers',
        chapterOrProvision: 'National Strategy for AI / India Semiconductor Mission',
        conceptNote: 'Link critical technologies to economic sovereignty and defence preparedness.',
      },
    ],
    primarySources: [
      {
        label: 'ISRO Official Portal',
        type: 'institution',
        url: 'https://www.isro.gov.in/',
      },
      {
        label: 'Dept. of Science & Technology',
        type: 'official',
        url: 'https://dst.gov.in/',
      },
      {
        label: 'PIB Science & Tech',
        type: 'official',
        url: 'https://pib.gov.in/',
      },
    ],
  },
  {
    topicKey: 'environment-ecology-climate',
    paper: 'GS-III',
    section: 'Environment & Ecology',
    subtopic: 'Biodiversity Conservation, Wildlife Corridors & Climate Action',
    syllabusCode: 'GS3-EN1',
    pattern:
      /\b(climate|tiger reserve|project tiger|biodiversity|wildlife|corridor|forest|emission|carbon|solar|renewable|pollution|aqi|monsoon|glacier|wetland|ramsar|conservation|cyclone|disaster|ndrf|flood|ntca|iucn|cop\d+|net zero)\b/i,
    weight: 30,
    prelimsFocus:
      'Check exact protected area locations, river basins, IUCN status, statutory authority (NTCA/NBWL), and international treaties.',
    mainsHint:
      'Connect habitat/ecological conservation with community livelihoods, climate adaptation, and sustainable development.',
    mainsDimensions: [
      'Statutory & institutional protection (WLPA 1972 / NTCA)',
      'Ecological connectivity vs linear infrastructure pressures',
      'Human-wildlife conflict & community participation',
      'Climate commitments (NDCs / Kunming-Montreal GBF)',
    ],
    staticConnections: [
      {
        subject: 'Environment',
        sourceBook: 'Shankar IAS Environment & NCERT Class XII Biology',
        chapterOrProvision: 'Ch. 15 Biodiversity & Conservation; Protected Areas',
        conceptNote: 'Differentiate Core vs Buffer zones, Wildlife Corridors, National Parks, and Tiger Reserves.',
      },
      {
        subject: 'Indian Geography',
        sourceBook: 'NCERT Class XI — India: Physical Environment',
        chapterOrProvision: 'Ch. 5 Natural Vegetation & Drainage Basins',
        conceptNote: 'Map reserves against mountain ranges, rivers, and forest biomes.',
      },
    ],
    primarySources: [
      {
        label: 'MoEFCC Official Portal',
        type: 'official',
        url: 'https://moef.gov.in/',
      },
      {
        label: 'National Tiger Conservation Authority',
        type: 'institution',
        url: 'https://ntca.gov.in/',
      },
      {
        label: 'UNFCCC Climate Portal',
        type: 'institution',
        url: 'https://unfccc.int/',
      },
    ],
  },
  {
    topicKey: 'society-culture-education',
    paper: 'GS-I',
    section: 'Society, History & Culture',
    subtopic: 'Social Empowerment, Education, Heritage & Demographics',
    syllabusCode: 'GS1-S1',
    pattern:
      /\b(heritage|unesco|archaeology|culture|history|tribe|tribal|census|urbanisation|women|literacy|social|education|nep|university|demographic|migration|skill|poverty|health|malnutrition)\b/i,
    weight: 24,
    prelimsFocus:
      'Note historical sites, UNESCO listings, tribal groups & states, flagship social schemes, and constitutional safeguards.',
    mainsHint:
      'Examine socio-cultural diversity, human capital equity, demographic dividend, and heritage stewardship.',
    mainsDimensions: [
      'Socio-economic & demographic context (data-backed)',
      'Constitutional provisions & flagship welfare schemes',
      'Access, quality, equity & institutional challenges',
      'Community-led, inclusive way forward',
    ],
    staticConnections: [
      {
        subject: 'Indian Society',
        sourceBook: 'NCERT Class XII — Indian Society & Social Change',
        chapterOrProvision: 'Demographic Structure & Social Institutions',
        conceptNote: 'Connect current policy news with equity indicators (GER, FLFPR, multidimensional poverty).',
      },
      {
        subject: 'Art & Culture',
        sourceBook: 'NCERT Class XI — Fine Arts (Introduction to Indian Art)',
        chapterOrProvision: 'Temple Architecture, Heritage & Intangible Culture',
        conceptNote: 'Link cultural discoveries to regional dynasties, timelines, and conservation agencies (ASI).',
      },
    ],
    primarySources: [
      {
        label: 'Ministry of Education',
        type: 'official',
        url: 'https://www.education.gov.in/',
      },
      {
        label: 'Ministry of Culture / ASI',
        type: 'official',
        url: 'https://www.indiaculture.gov.in/',
      },
      {
        label: 'NITI Aayog Reports',
        type: 'institution',
        url: 'https://www.niti.gov.in/',
      },
    ],
  },
  {
    topicKey: 'ethics-integrity-governance',
    paper: 'GS-IV',
    section: 'Ethics, Integrity & Aptitude',
    subtopic: 'Public Service Values, Accountability & Ethical Governance',
    syllabusCode: 'GS4-ET1',
    pattern:
      /\b(ethics|integrity|corruption|whistleblower|conflict of interest|transparency|code of conduct|probity|empathy|accountability|civic|moral|ombudsman|citizen charter|rti)\b/i,
    weight: 26,
    prelimsFocus:
      'Focus on statutory integrity bodies (CVC, Lokpal, CIC), RTI exemptions, and Citizen Charter principles.',
    mainsHint:
      'Apply ethical frameworks (deontology, utilitarianism, constitutional morality) and real administrative case studies.',
    mainsDimensions: [
      'Stakeholder analysis & ethical dilemmas involved',
      'Foundational civil service values (Nolan Committee)',
      'Institutional mechanisms: RTI, social audit, CVC/Lokpal',
      'Balanced, empathetic, rule-of-law resolution',
    ],
    staticConnections: [
      {
        subject: 'Ethics & Probity',
        sourceBook: 'Second ARC — 4th Report (Ethics in Governance)',
        chapterOrProvision: 'Code of Ethics, Transparency & Conflict of Interest',
        conceptNote: 'Tie news examples directly to Nolan’s Seven Principles of Public Life.',
      },
    ],
    primarySources: [
      {
        label: 'DARPG (Good Governance)',
        type: 'official',
        url: 'https://darpg.gov.in/',
      },
      {
        label: 'Central Vigilance Commission',
        type: 'institution',
        url: 'https://cvc.gov.in/',
      },
    ],
  },
];

export const DEFAULT_SYLLABUS_BY_PAPER: Record<GsPaper, TopicBlueprint> = {
  'GS-I': TOPIC_BLUEPRINTS.find((t) => t.topicKey === 'society-culture-education')!,
  'GS-II': TOPIC_BLUEPRINTS.find((t) => t.topicKey === 'polity-constitution-judiciary')!,
  'GS-III': TOPIC_BLUEPRINTS.find((t) => t.topicKey === 'economy-monetary-fiscal')!,
  'GS-IV': TOPIC_BLUEPRINTS.find((t) => t.topicKey === 'ethics-integrity-governance')!,
  Prelims: TOPIC_BLUEPRINTS.find((t) => t.topicKey === 'polity-constitution-judiciary')!,
};

export function getTopicBlueprint(topicKey: string, paperFallback: GsPaper = 'GS-II'): TopicBlueprint {
  return (
    TOPIC_BLUEPRINTS.find((t) => t.topicKey === topicKey) ??
    DEFAULT_SYLLABUS_BY_PAPER[paperFallback]
  );
}

export function getSyllabusMappingFromBlueprint(bp: TopicBlueprint): SyllabusMapping {
  return {
    topicKey: bp.topicKey,
    paper: bp.paper,
    section: bp.section,
    subtopic: bp.subtopic,
    syllabusCode: bp.syllabusCode,
  };
}

