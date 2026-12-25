import type { MainsQuestion } from '../types';

export const MAINS_PRACTICE_BANK: MainsQuestion[] = [
  {
    id: 'mains-digital-interop',
    gsPaper: 'GS-II',
    topicKey: 'digital-governance-telecom',
    topicLabel: 'Governance & Digital Policy',
    marks: 15,
    wordLimit: 250,
    timeMinutes: 11,
    difficulty: 'Hard',
    directive: 'Critically examine',
    question:
      'Mandating interoperability, portability, and user verification across digital messaging platforms raises a tension between consumer choice, national security, and the fundamental right to privacy. Critically examine.',
    linkedArticleId: 'seed-1',
    linkedArticleTitle:
      'Govt proposes interoperability, portability in messaging apps, verification of online accounts',
    pyqTrend: 'GS-II 2021–2024 theme: Regulatory Governance & Digital Rights',
    staticRefs: [
      'Constitution of India: Art. 19(1)(a) & Art. 21',
      'K.S. Puttaswamy (2017) Proportionality Test',
      'DPDP Act, 2023 & Telecommunications Act, 2023',
    ],
    sourceRefs: [
      { label: 'MeitY Portal', type: 'official', url: 'https://www.meity.gov.in/' },
      { label: 'PRS Legislative Research', type: 'legislature', url: 'https://prsindia.org/' },
    ],
    framework: {
      intro:
        'Define messaging interoperability/portability briefly and situate the debate within India’s expanding Digital Public Infrastructure (DPI) and rising online fraud/misinformation.',
      bodyPoints: [
        'Pro-regulation case: lowers switching costs, curbs Big Tech lock-in, protects consumers, and enhances lawful traceability against impersonation & cyber fraud.',
        'Privacy & encryption concerns: end-to-end encryption (E2EE) degradation across heterogeneous protocols; risk of chilling effect on free speech.',
        'Security & operational challenges: verifying accounts securely without Aadhaar-style over-collection; cross-border server jurisdiction.',
        'Proportionality test: apply Puttaswamy benchmarks — legality, legitimate aim, necessity (least intrusive alternative), and procedural safeguards.',
      ],
      dataOrCaseLaws: [
        'K.S. Puttaswamy v. Union of India (2017) — Right to Privacy under Art. 21',
        'EU Digital Markets Act (DMA) — interoperability mandate for gatekeepers',
        'Anuradha Bhasin (2020) — proportionality in internet restrictions',
      ],
      wayForward: [
        'Adopt open, end-to-end encrypted protocols (e.g., MLS — Messaging Layer Security) before mandating portability.',
        'Use privacy-preserving verification tokens (zero-knowledge proofs / hashed metadata) instead of blanket KYC storage.',
        'Establish an independent multi-stakeholder Data Protection & Telecom oversight mechanism.',
      ],
      conclusion:
        'India should pursue rights-respecting, standards-led interoperability that empowers users and deters harm without compromising constitutional privacy.',
    },
    rubricChecklist: [
      'Defined interoperability & portability clearly in the introduction',
      'Balanced consumer choice, security, and privacy perspectives',
      'Cited K.S. Puttaswamy (2017) or statutory acts (DPDP / IT / Telecom)',
      'Suggested concrete technical/regulatory way forward (e.g., open E2EE, EU DMA)',
      'Maintained coherent Intro → Body → Conclusion within ~250 words',
    ],
  },
  {
    id: 'mains-welfare-federalism',
    gsPaper: 'GS-II',
    topicKey: 'polity-constitution-judiciary',
    topicLabel: 'Polity & Governance',
    marks: 10,
    wordLimit: 150,
    timeMinutes: 7,
    difficulty: 'Moderate',
    directive: 'Discuss',
    question:
      'Discuss the constitutional distinction between targeted welfare transfers and fiscally unsustainable electoral freebies in light of Article 282 and Directive Principles of State Policy.',
    linkedArticleId: 'seed-3',
    linkedArticleTitle:
      'High Court reviews constitutional scope of state welfare cash schemes ahead of polls',
    pyqTrend: 'GS-II 2022–2024 theme: Welfare State, Federalism & Judiciary',
    staticRefs: [
      'Articles 38, 39, 41 (DPSP) vs Article 282 (Discretionary Grants)',
      'FRBM Act & Fifteenth Finance Commission norms',
      'S. Subramaniam Balaji v. State of Tamil Nadu (2013)',
    ],
    sourceRefs: [
      { label: 'Supreme Court of India', type: 'judiciary', url: 'https://www.sci.gov.in/' },
      { label: 'India Code — Constitution', type: 'official', url: 'https://www.indiacode.nic.in/' },
    ],
    framework: {
      intro:
        'Highlight that India is a constitutional welfare state (DPSP Art. 38–41), yet judicial scrutiny has sharpened over unfunded pre-poll cash transfers impacting state fiscal space.',
      bodyPoints: [
        'Constitutional mandate: Art. 282 enables discretionary grants for "public purpose"; DPSPs justify social safety nets.',
        'Line of distinction: capability-enhancing welfare (nutrition, education, health) vs short-term consumption subsidies crowding out capital expenditure.',
        'Judicial restraint vs fiscal oversight: courts generally defer to legislative policy (Balaji 2013) while urging transparent fiscal disclosure.',
      ],
      dataOrCaseLaws: [
        'S. Subramaniam Balaji (2013) — electoral promises vs corrupt practice',
        'RBI Report on State Finances — rising committed/subsidy expenditure concerns',
      ],
      wayForward: [
        'Mandatory fiscal impact disclosures in election manifestos and State budgets.',
        'Outcome-linked DBT targeting using verified socio-economic registries.',
      ],
      conclusion:
        'Democratic welfare and fiscal discipline are complementary; transparent budgeting preserves both equity and intergenerational fairness.',
    },
    rubricChecklist: [
      'Mentioned DPSP (Art. 38/39/41) and Art. 282 accurately',
      'Differentiated productive welfare vs unfunded short-term doles',
      'Referenced judicial position (e.g., Balaji case) or RBI State Finances',
      'Included fiscal-accountability reform suggestions',
      'Crisp 150-word structure with direct addressing of the directive',
    ],
  },
  {
    id: 'mains-border-management',
    gsPaper: 'GS-II',
    topicKey: 'international-relations-neighborhood',
    topicLabel: 'International Relations',
    marks: 10,
    wordLimit: 150,
    timeMinutes: 7,
    difficulty: 'Easy',
    directive: 'Analyze',
    question:
      'Analyze how integrated check posts and smart border surveillance can simultaneously advance India’s neighbourhood trade and border security along the India–Bangladesh frontier.',
    linkedArticleId: 'seed-2',
    linkedArticleTitle:
      'BSF on high alert ahead of proposed cross-border movement at Benapole land port',
    pyqTrend: 'GS-II / GS-III theme: Neighbourhood First & Border Management',
    staticRefs: [
      'India–Bangladesh 4,096 km border & BSF mandate',
      'Land Ports Authority of India (LPAI)',
      'Comprehensive Integrated Border Management System (CIBMS)',
    ],
    sourceRefs: [
      { label: 'Ministry of External Affairs', type: 'official', url: 'https://www.mea.gov.in/' },
      { label: 'Ministry of Home Affairs', type: 'official', url: 'https://www.mha.gov.in/' },
    ],
    framework: {
      intro:
        'Note that India shares its longest land border (~4,096 km) with Bangladesh, where land ports like Petrapole–Benapole serve as both economic lifelines and sensitive security nodes.',
      bodyPoints: [
        'Trade facilitation: digitised customs, faster cargo clearance, and lower logistics cost boosting North-East connectivity.',
        'Security dividends: CIBMS smart sensors, thermal imaging, and coordinated BSF–BGB patrolling deter smuggling and irregular crossings.',
        'Challenges: riverine terrain, enclave legacy, local livelihood dependence, and diplomatic sensitivities.',
      ],
      dataOrCaseLaws: [
        'Petrapole–Benapole handles the largest share of bilateral land-route trade',
        'Neighbourhood First & SAGAR/BIMSTEC regional connectivity synergy',
      ],
      wayForward: [
        'Deepen joint border haats for community buy-in and legal local trade.',
        'Expand interoperable customs portals and institutional BSF–BGB confidence-building mechanisms.',
      ],
      conclusion:
        'Framing borders as secure bridges transforms frontier management from zero-sum vigilance to shared regional prosperity.',
    },
    rubricChecklist: [
      'Correctly cited India–Bangladesh border context & Petrapole–Benapole',
      'Covered both trade facilitation and security dimensions',
      'Mentioned technological tools (CIBMS/smart fencing/digital customs)',
      'Addressed local livelihoods or diplomatic sensitivities',
      'Concluded cleanly within ~150 words',
    ],
  },
  {
    id: 'mains-rbi-inflation-growth',
    gsPaper: 'GS-III',
    topicKey: 'economy-monetary-fiscal',
    topicLabel: 'Indian Economy',
    marks: 15,
    wordLimit: 250,
    timeMinutes: 11,
    difficulty: 'Moderate',
    directive: 'Examine',
    question:
      'Examine the trade-offs faced by the Reserve Bank of India in managing liquidity, sovereign bond yields, and core inflation without choking private investment and credit growth.',
    linkedArticleId: 'seed-4',
    linkedArticleTitle:
      'RBI liquidity operations and inflation outlook guide sovereign bond yields in Q3',
    pyqTrend: 'GS-III 2019–2024 theme: Monetary Policy & Macroeconomic Stability',
    staticRefs: [
      'RBI Act, 1934 (Section 45ZB) — 4% ± 2% CPI target',
      'Monetary Policy Instruments: Repo, SDF, OMO, VRRR, CRR',
      'Fiscal-Monetary coordination & FRBM Act',
    ],
    sourceRefs: [
      { label: 'Reserve Bank of India', type: 'institution', url: 'https://www.rbi.org.in/' },
      { label: 'Economic Survey Portal', type: 'official', url: 'https://www.indiabudget.gov.in/' },
    ],
    framework: {
      intro:
        'Situate RBI’s mandate under the flexible inflation targeting framework (4% ± 2% CPI) and explain why calibrated liquidity operations are essential for growth stability.',
      bodyPoints: [
        'Inflation control vs growth cost: high repo rates anchor expectations and currency stability but raise borrowing costs for MSMEs and housing.',
        'Bond yields & fiscal borrowing: excessive government borrowing keeps G-Sec yields elevated, crowding out private capex.',
        'External spillovers: global rate cycles, crude volatility, and capital flows complicate domestic liquidity management.',
        'Supply-side limits: monetary policy cannot directly fix food/weather shocks without fiscal supply management.',
      ],
      dataOrCaseLaws: [
        'Urjit Patel Committee (2014) recommendations on CPI targeting',
        'Inverse G-Sec price-yield mechanism in Open Market Operations (OMO)',
      ],
      wayForward: [
        'Improve monetary transmission through external benchmark lending rates.',
        'Pair cautious monetary stance with fiscal consolidation and supply-chain investments (cold storage, buffers).',
      ],
      conclusion:
        'Sustained growth rests on harmonious fiscal-monetary coordination rather than overburdening the central bank alone.',
    },
    rubricChecklist: [
      'Referenced flexible inflation targeting (4% ± 2% CPI / MPC)',
      'Explained link between liquidity, G-Sec yields, and private credit',
      'Recognised supply-side inflation & global spillover constraints',
      'Added fiscal-monetary coordination way forward',
      'Well-structured 250-word analytical flow',
    ],
  },
  {
    id: 'mains-wildlife-corridors',
    gsPaper: 'GS-III',
    topicKey: 'environment-ecology-climate',
    topicLabel: 'Environment & Ecology',
    marks: 10,
    wordLimit: 150,
    timeMinutes: 7,
    difficulty: 'Moderate',
    directive: 'Evaluate',
    question:
      'Why are wildlife corridors vital for the long-term success of Tiger Reserves in India? Evaluate institutional and developmental challenges in preserving habitat connectivity.',
    linkedArticleId: 'seed-5',
    linkedArticleTitle:
      'Tiger reserve habitat expansion strengthens northern wildlife corridor conservation',
    pyqTrend: 'GS-III 2018–2024 theme: Biodiversity Conservation & EIA',
    staticRefs: [
      'Wild Life (Protection) Act, 1972 & NTCA guidelines',
      'Project Tiger (1973) & Kunming-Montreal GBF (30x30)',
      'Wildlife Institute of India (WII) corridor mitigation norms',
    ],
    sourceRefs: [
      { label: 'NTCA Portal', type: 'institution', url: 'https://ntca.gov.in/' },
      { label: 'MoEFCC Portal', type: 'official', url: 'https://moef.gov.in/' },
    ],
    framework: {
      intro:
        'Define wildlife corridors as ecological passages linking fragmented habitats to ensure genetic exchange, dispersal, and viable metapopulations.',
      bodyPoints: [
        'Ecological value: prevents inbreeding depression, sustains prey base, and reduces human-wildlife conflict outside isolated reserves.',
        'Challenges: linear infrastructure (highways, rail, power lines), mining/land-use change, climate-driven habitat shifts, and weak legal status of corridor buffers.',
      ],
      dataOrCaseLaws: [
        'Section 38W WLPA 1972 — Tiger Reserve protection',
        'WII Eco-Friendly Measures to Mitigate Impacts of Linear Infrastructure',
      ],
      wayForward: [
        'Mandate wildlife overpasses/underpasses in linear infrastructure clearances.',
        'Incentivise community-led eco-tourism and voluntary relocation packages in buffer corridors.',
      ],
      conclusion:
        'Expanding isolated reserves alone is insufficient; securing connected landscapes turns conservation into a climate-resilient reality.',
    },
    rubricChecklist: [
      'Explained genetic diversity & human-wildlife conflict linkage',
      'Identified linear infrastructure & legal-status challenges',
      'Cited WLPA 1972 / NTCA / WII guidelines',
      'Provided development-conservation balance solutions',
      'Adhered closely to the 150-word limit',
    ],
  },
  {
    id: 'mains-ethics-digital-accountability',
    gsPaper: 'GS-IV',
    topicKey: 'ethics-integrity-governance',
    topicLabel: 'Ethics, Integrity & Aptitude',
    marks: 10,
    wordLimit: 150,
    timeMinutes: 7,
    difficulty: 'Moderate',
    directive: 'Explain',
    question:
      'In an era of algorithmic governance and AI-assisted welfare delivery, how can civil servants uphold empathy, transparency, and accountability toward vulnerable citizens?',
    pyqTrend: 'GS-IV theme: Ethical Governance, Nolan Principles & Public Service',
    staticRefs: [
      'Nolan Committee — Seven Principles of Public Life',
      'Second ARC — 4th Report (Ethics in Governance)',
      'Principles of Natural Justice & RTI Act',
    ],
    sourceRefs: [
      { label: 'DARPG Good Governance', type: 'official', url: 'https://darpg.gov.in/' },
    ],
    framework: {
      intro:
        'Note that efficiency through digital systems must never override human dignity; technology is a means to ethical governance, not a substitute for moral judgment.',
      bodyPoints: [
        'Empathy: provide human-in-the-loop grievance redressal when biometric or algorithmic exclusion blocks entitlements.',
        'Transparency: publish plain-language eligibility criteria and audit automated decision rules.',
        'Accountability: assign clear officer-level responsibility rather than blaming "system errors".',
      ],
      dataOrCaseLaws: [
        'Antyodaya ethos & Gandhian Talisman (impact on the poorest citizen)',
        'Nolan Principles: Openness, Integrity, Objectivity, Accountability',
      ],
      wayForward: [
        'Maintain offline fallback delivery modes and periodic social audits of digital welfare portals.',
      ],
      conclusion:
        'True good governance blends digital precision with compassionate administrative discretion.',
    },
    rubricChecklist: [
      'Connected technology with human dignity / Gandhian Talisman',
      'Addressed all three values: empathy, transparency, accountability',
      'Proposed human-in-the-loop & offline grievance safeguards',
      'Used ethical terminology (Nolan / Second ARC / natural justice)',
      'Crisp 150-word ethical reasoning',
    ],
  },
];

