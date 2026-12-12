import type { Language } from '../i18n/translations';

export type ExperimentModelType =
  | 'ohms_law'
  | 'power_energy'
  | 'three_phase_ac'
  | 'power_factor'
  | 'generation_dispatch'
  | 'line_losses'
  | 'transformer_ratio'
  | 'ring_vs_radial'
  | 'scada_telemetry'
  | 'relay_coordination'
  | 'microgrid_balance';

export interface BilingualText {
  en: string;
  fr: string;
}

export interface BilingualList {
  en: string[];
  fr: string[];
}

export interface LessonQuizCheck {
  question: BilingualText;
  options: BilingualList;
  correctIndex: number;
  explanation: BilingualText;
}

export interface LessonDefinition {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  title: BilingualText;
  durationMin: number;
  relatedModuleLabel: BilingualText;
  relatedModuleId:
    | 'scada_dashboard'
    | 'single_line_diagram'
    | 'power_generation'
    | 'transmission_network'
    | 'substations'
    | 'distribution_consumers'
    | 'ems_smartgrid'
    | 'protection_faults'
    | 'microgrid'
    | 'scada_alarms';
  objectives: BilingualList;
  theory: BilingualText;
  formula: string;
  experimentType: ExperimentModelType;
  steps: BilingualList;
  expectedResults: BilingualText;
  quiz: LessonQuizCheck;
}

export interface CurriculumLevel {
  level: 1 | 2 | 3 | 4 | 5 | 6;
  title: BilingualText;
  subtitle: BilingualText;
}

export const CURRICULUM_LEVELS: CurriculumLevel[] = [
  {
    level: 1,
    title: { en: 'Level 1: Electrical Fundamentals', fr: 'Niveau 1 : Fondamentaux Électriques' },
    subtitle: {
      en: 'Voltage, Current, Resistance, Power, 3-Phase AC & Power Factor',
      fr: 'Tension, Courant, Résistance, Puissance, Triphasé & Facteur de Puissance',
    },
  },
  {
    level: 2,
    title: { en: 'Level 2: Power Generation', fr: 'Niveau 2 : Production Électrique' },
    subtitle: {
      en: 'Hydro, Thermal, Solar PV, Wind & Synchronous Machine Control',
      fr: 'Hydraulique, Thermique, Solaire PV, Éolien & Machines Synchrones',
    },
  },
  {
    level: 3,
    title: { en: 'Level 3: Transmission & Distribution', fr: 'Niveau 3 : Transport & Distribution' },
    subtitle: {
      en: 'HV Lines, Substations, Busbars, Transformers & Ring/Radial Feeders',
      fr: 'Lignes HTB, Postes, Jeux de Barres, Transformateurs & Boucle/Radial',
    },
  },
  {
    level: 4,
    title: { en: 'Level 4: SCADA & Automation', fr: 'Niveau 4 : SCADA & Automatisation' },
    subtitle: {
      en: 'RTU/PLC Architecture, IEC 61850 Telemetry, Alarms & Remote Switching',
      fr: 'Architecture RTU/PLC, Télémétrie IEC 61850, Alarmes & Télécommande',
    },
  },
  {
    level: 5,
    title: { en: 'Level 5: Power System Protection', fr: 'Niveau 5 : Protection des Réseaux' },
    subtitle: {
      en: 'Circuit Breakers, Interlocks, Overcurrent 50/51, Differential 87 & Earth Fault',
      fr: 'Disjoncteurs, Verrouillages, Max de Courant 50/51, Différentielle 87 & Terre',
    },
  },
  {
    level: 6,
    title: { en: 'Level 6: Advanced Smart Grid', fr: 'Niveau 6 : Smart Grid Avancé' },
    subtitle: {
      en: 'Renewable Variability, Microgrids, Black Start, BESS & EMS Dispatch',
      fr: 'Énergies Renouvelables, Microréseaux, Black Start, BESS & Dispatch EMS',
    },
  },
];

export const LESSONS: LessonDefinition[] = [
  // LEVEL 1
  {
    id: 'L1-01',
    level: 1,
    title: {
      en: '1.1 Voltage, Current, Resistance & Ohm’s Law',
      fr: '1.1 Tension, Courant, Résistance & Loi d’Ohm',
    },
    durationMin: 15,
    relatedModuleLabel: { en: 'Open PV & DC Bus', fr: 'Ouvrir Champ PV & Bus DC' },
    relatedModuleId: 'scada_dashboard',
    objectives: {
      en: [
        'Relate electrical potential (V), current flow (I), and circuit resistance (R).',
        'Observe linear proportionality between voltage and current at constant resistance.',
        'Compute conductor thermal dissipation P = I²R.',
      ],
      fr: [
        'Relier la tension (V), l’intensité (I) et la résistance (R).',
        'Observer la proportionnalité linéaire entre tension et courant.',
        'Calculer la dissipation thermique P = R·I².',
      ],
    },
    theory: {
      en: 'Ohm’s Law states that the electric current flowing through a metallic conductor is directly proportional to the applied voltage across it and inversely proportional to its resistance (V = I × R). In power engineering, high resistance causes voltage drops and Joule heating (P = I²R).',
      fr: 'La loi d’Ohm stipule que le courant traversant un conducteur est proportionnel à la tension appliquée et inversement proportionnel à sa résistance (U = R × I). En électrotechnique, une forte résistance crée une chute de tension et des pertes Joule (P = R·I²).',
    },
    formula: 'V = I × R   |   P = V × I = I² × R',
    experimentType: 'ohms_law',
    steps: {
      en: [
        'Set Source Voltage V to 400 V and Load Resistance R to 20 Ω.',
        'Double the Voltage to 800 V and verify that Current I doubles to 40 A.',
        'Increase Resistance to 40 Ω and observe Current and Power drop.',
      ],
      fr: [
        'Réglez la tension source U à 400 V et la résistance R à 20 Ω.',
        'Doublez la tension à 800 V et vérifiez que le courant I double à 40 A.',
        'Augmentez R à 40 Ω et observez la baisse du courant et de la puissance.',
      ],
    },
    expectedResults: {
      en: 'At V = 400 V and R = 20 Ω, I = 20.0 A and P = 8.00 kW. Doubling V quadruples power P because P = V²/R.',
      fr: 'À U = 400 V et R = 20 Ω, I = 20,0 A et P = 8,00 kW. Doubler la tension quadruple la puissance P (P = U²/R).',
    },
    quiz: {
      question: {
        en: 'A 1500 V DC solar feeder carries current through a 0.5 Ω cable loop. If current is 200 A, what is the voltage drop along the cable?',
        fr: 'Un câble solaire DC 1500 V a une résistance de boucle de 0,5 Ω et transporte 200 A. Quelle est la chute de tension ?',
      },
      options: {
        en: ['50 V', '100 V', '400 V', '750 V'],
        fr: ['50 V', '100 V', '400 V', '750 V'],
      },
      correctIndex: 1,
      explanation: {
        en: 'By Ohm’s Law: ΔV = I × R = 200 A × 0.5 Ω = 100 V.',
        fr: 'Selon la loi d’Ohm : ΔU = I × R = 200 A × 0,5 Ω = 100 V.',
      },
    },
  },
  {
    id: 'L1-02',
    level: 1,
    title: {
      en: '1.2 Power vs. Energy (MW vs. MWh)',
      fr: '1.2 Puissance vs. Énergie (MW vs. MWh)',
    },
    durationMin: 15,
    relatedModuleLabel: { en: 'Open SCADA Overview', fr: 'Ouvrir Vue SCADA' },
    relatedModuleId: 'scada_dashboard',
    objectives: {
      en: [
        'Distinguish instantaneous active power (kW/MW) from accumulated energy (kWh/MWh).',
        'Calculate daily plant production and electricity revenue over time.',
      ],
      fr: [
        'Distinguer la puissance instantanée (kW/MW) de l’énergie cumulée (kWh/MWh).',
        'Calculer la production journalière et la valorisation énergétique.',
      ],
    },
    theory: {
      en: 'Power (P, in Watts, kW, or MW) is the instantaneous rate of energy transfer. Energy (E = ∫P dt, in kWh or MWh) is total power delivered over time. A 10 MW generator running at full load for 6 hours produces 60 MWh of electrical energy.',
      fr: 'La puissance (P, en W, kW ou MW) est le débit instantané de transfert d’énergie. L’énergie (E = P × t, en kWh ou MWh) est la puissance intégrée dans le temps. Un groupe de 10 MW fonctionnant 6 heures produit 60 MWh.',
    },
    formula: 'E (MWh) = P (MW) × t (hours)',
    experimentType: 'power_energy',
    steps: {
      en: [
        'Set Generator Power Output to 12 MW and Operating Duration to 5 hours.',
        'Verify Energy = 60 MWh.',
        'Adjust Electricity Tariff and observe total generation value.',
      ],
      fr: [
        'Réglez la puissance à 12 MW et la durée à 5 heures.',
        'Vérifiez que l’énergie produite vaut 60 MWh.',
        'Modifiez le tarif ($/kWh) pour observer le revenu généré.',
      ],
    },
    expectedResults: {
      en: 'Power remains 12 MW regardless of duration, while Energy accumulates linearly at 12 MWh per hour.',
      fr: 'La puissance reste 12 MW quelle que soit la durée, tandis que l’énergie croît linéairement à 12 MWh par heure.',
    },
    quiz: {
      question: {
        en: 'A 20 MWh BESS discharges continuously at 5 MW. How many hours can it sustain this output from 100% to 0% SOC?',
        fr: 'Une batterie BESS de 20 MWh décharge à 5 MW constants. Combien d’heures tient-elle de 100 % à 0 % SOC ?',
      },
      options: {
        en: ['2 hours', '4 hours', '5 hours', '10 hours'],
        fr: ['2 heures', '4 heures', '5 heures', '10 heures'],
      },
      correctIndex: 1,
      explanation: {
        en: 'Duration t = Energy / Power = 20 MWh / 5 MW = 4 hours.',
        fr: 'Durée t = Énergie / Puissance = 20 MWh / 5 MW = 4 heures.',
      },
    },
  },
  {
    id: 'L1-03',
    level: 1,
    title: {
      en: '1.3 Three-Phase AC Systems & Power Factor',
      fr: '1.3 Réseaux Triphasés AC & Facteur de Puissance',
    },
    durationMin: 20,
    relatedModuleLabel: { en: 'Open Network SLD', fr: 'Ouvrir Schéma Unifilaire' },
    relatedModuleId: 'single_line_diagram',
    objectives: {
      en: [
        'Compute 3-phase apparent power S = √3 × V_L × I_L.',
        'Understand Active (P, MW), Reactive (Q, MVAr), and Power Factor (cos φ).',
        'See why poor power factor increases line current and losses for the same MW load.',
      ],
      fr: [
        'Calculer la puissance apparente triphasée S = √3 × U × I.',
        'Comprendre Puissance Active (P), Réactive (Q) et Facteur de Puissance (cos φ).',
        'Observer l’augmentation du courant et des pertes lorsque cos φ diminue.',
      ],
    },
    theory: {
      en: 'Industrial power grids use balanced three-phase AC. Apparent power S = √3·V·I (MVA) combines real working power P = S·cos(φ) (MW) and magnetic/reactive power Q = S·sin(φ) (MVAr). Low power factor forces conductors to carry extra current for the same real work.',
      fr: 'Les réseaux utilisent le triphasé équilibré. La puissance apparente S = √3·U·I (MVA) combine la puissance active P = S·cos(φ) (MW) et réactive Q = S·sin(φ) (MVAr). Un faible cos(φ) augmente le courant en ligne à puissance active égale.',
    },
    formula: 'S = √3 · V · I   |   P = S · cos(φ)   |   Q = S · sin(φ)',
    experimentType: 'power_factor',
    steps: {
      en: [
        'Set Active Load P = 10 MW at Line Voltage V = 33 kV.',
        'Lower Power Factor cos(φ) from 0.98 down to 0.70.',
        'Observe Reactive Power Q and Line Current I rise sharply.',
      ],
      fr: [
        'Fixez la charge active P = 10 MW sous U = 33 kV.',
        'Baissez le facteur de puissance cos(φ) de 0,98 à 0,70.',
        'Observez l’augmentation rapide de Q (MVAr) et du courant ligne I (A).',
      ],
    },
    expectedResults: {
      en: 'At 10 MW and PF = 0.70, apparent power rises to 14.29 MVA and reactive demand reaches 10.20 MVAr, increasing current by 40%.',
      fr: 'À 10 MW et cos(φ) = 0,70, S monte à 14,29 MVA et Q atteint 10,20 MVAr, soit +40 % de courant.',
    },
    quiz: {
      question: {
        en: 'For a constant 20 MW industrial load at 33 kV, what happens to line current if Power Factor improves from 0.75 to 0.95?',
        fr: 'Pour une charge constante de 20 MW à 33 kV, qu’advient-il du courant si le facteur de puissance passe de 0,75 à 0,95 ?',
      },
      options: {
        en: ['Current increases by 21%', 'Current decreases by ~21%', 'Current stays constant', 'Frequency increases'],
        fr: ['Le courant augmente de 21 %', 'Le courant diminue d’environ 21 %', 'Le courant reste constant', 'La fréquence augmente'],
      },
      correctIndex: 1,
      explanation: {
        en: 'I = P / (√3 · V · cos φ). Raising cos φ from 0.75 to 0.95 lowers current by 1 - (0.75/0.95) ≈ 21%.',
        fr: 'I = P / (√3 · U · cos φ). Augmenter cos φ de 0,75 à 0,95 réduit le courant d’environ 21 %.',
      },
    },
  },

  // LEVEL 2
  {
    id: 'L2-01',
    level: 2,
    title: {
      en: '2.1 Multi-Source Generation & Dispatch Characteristics',
      fr: '2.1 Production Multi-Sources & Caractéristiques de Dispatch',
    },
    durationMin: 20,
    relatedModuleLabel: { en: 'Open Power Generation', fr: 'Ouvrir Production Électrique' },
    relatedModuleId: 'power_generation',
    objectives: {
      en: [
        'Compare Hydro, Thermal, Solar PV, Wind, Diesel, and BESS technologies.',
        'Balance variable renewable output (Wind/Solar) with dispatchable Hydro/Thermal inertia.',
      ],
      fr: [
        'Comparer hydraulique, thermique, solaire PV, éolien, diesel et BESS.',
        'Équilibrer la variabilité solaire/éolienne avec les groupes pilotables.',
      ],
    },
    theory: {
      en: 'A modern grid blends low-marginal-cost variable renewables (Solar PV, Wind) with synchronous dispatchable plants (Hydroelectric, Thermal) and fast-response Diesel/BESS units. Grid frequency stays at 50.00 Hz only when Total Generation equals Total Load plus Network Losses.',
      fr: 'Un réseau moderne associe des EnR à coût marginal quasi nul (Solaire, Éolien) à des centrales synchrones pilotables (Hydraulique, Thermique) et au stockage BESS. La fréquence reste à 50,00 Hz lorsque Production = Demande + Pertes.',
    },
    formula: 'Σ P_gen(t) = Σ P_load(t) + Σ P_losses(t)   →   Δf ≈ 0 Hz',
    experimentType: 'generation_dispatch',
    steps: {
      en: [
        'Set Solar + Wind to 25 MW and Total Consumer Load to 45 MW.',
        'Adjust Hydro + Thermal setpoints to cover the remaining 20 MW.',
        'Verify System Frequency converges to 50.00 Hz.',
      ],
      fr: [
        'Réglez Solaire + Éolien à 25 MW et la charge totale à 45 MW.',
        'Ajustez les consignes Hydraulique + Thermique pour fournir les 20 MW restants.',
        'Vérifiez que la fréquence converge vers 50,00 Hz.',
      ],
    },
    expectedResults: {
      en: 'When generation matches demand + losses, frequency stabilizes at 50.00 Hz. Any deficit causes frequency droop below 50 Hz.',
      fr: 'Lorsque la production égale demande + pertes, la fréquence se stabilise à 50,00 Hz. Tout déficit entraîne une baisse de fréquence.',
    },
    quiz: {
      question: {
        en: 'Which generation technology provides the fastest sub-second synthetic inertia and bidirectional power balancing?',
        fr: 'Quelle technologie offre l’équilibrage bidirectionnel le plus rapide (sub-seconde) ?',
      },
      options: {
        en: ['Coal/Gas Thermal Boiler', 'Battery Energy Storage System (BESS)', 'Diesel Engine', 'Fixed Solar PV'],
        fr: ['Chaudière Thermique', 'Système de Stockage Batterie (BESS)', 'Moteur Diesel', 'Solaire PV fixe'],
      },
      correctIndex: 1,
      explanation: {
        en: 'Power-electronic BESS inverters respond in milliseconds and can both absorb excess power (charge) and inject power (discharge).',
        fr: 'Les onduleurs BESS répondent en quelques millisecondes et peuvent absorber (charge) ou injecter (décharge) de la puissance.',
      },
    },
  },

  // LEVEL 3
  {
    id: 'L3-01',
    level: 3,
    title: {
      en: '3.1 High-Voltage Transmission & I²R Line Losses',
      fr: '3.1 Transport Haute Tension & Pertes en Ligne I²R',
    },
    durationMin: 20,
    relatedModuleLabel: { en: 'Open Transmission Network', fr: 'Ouvrir Transport HTB' },
    relatedModuleId: 'transmission_network',
    objectives: {
      en: [
        'Prove mathematically why power grids step voltage up to 110 kV / 220 kV for long distances.',
        'Calculate 3-phase line current, resistive Joule losses (3·I²·R), and voltage drop ΔV%.',
      ],
      fr: [
        'Démontrer pourquoi le réseau élève la tension à 110 kV / 220 kV pour les longues distances.',
        'Calculer le courant de ligne, les pertes Joule (3·R·I²) et la chute de tension ΔU%.',
      ],
    },
    theory: {
      en: 'Since P = √3·V·I·cos(φ), transmitting a given power P at 10× higher voltage reduces current I by 10×. Because resistive heat losses scale with the SQUARE of current (P_loss = 3·I²·R), stepping voltage from 22 kV to 220 kV cuts transmission losses by 100×!',
      fr: 'Puisque P = √3·U·I·cos(φ), multiplier la tension par 10 divise le courant I par 10. Comme les pertes Joule dépendent du CARRÉ du courant (P_pertes = 3·R·I²), passer de 22 kV à 220 kV réduit les pertes d’un facteur 100 !',
    },
    formula: 'P_loss = 3 · I² · R_line = (P² · R_line) / (V² · cos²φ)',
    experimentType: 'line_losses',
    steps: {
      en: [
        'Transmit 40 MW over a 50 km line (0.12 Ω/km) at 33 kV.',
        'Record the huge line current and I²R losses.',
        'Switch the line voltage up to 220 kV and observe losses collapse by >97%.',
      ],
      fr: [
        'Transportez 40 MW sur 50 km (0,12 Ω/km) sous 33 kV.',
        'Relevez le courant élevé et les pertes Joule.',
        'Passez la tension à 220 kV et observez l’effondrement des pertes (>97 %).',
      ],
    },
    expectedResults: {
      en: 'At 33 kV, 40 MW requires ~736 A causing ~9.7 MW loss. At 220 kV, current drops to ~110 A and losses fall to ~0.22 MW.',
      fr: 'À 33 kV, 40 MW exigent ~736 A soit ~9,7 MW de pertes. À 220 kV, le courant tombe à ~110 A et les pertes à ~0,22 MW.',
    },
    quiz: {
      question: {
        en: 'If transmission voltage is doubled from 110 kV to 220 kV for the same MW and PF, resistive line losses change by:',
        fr: 'Si on double la tension de transport de 110 kV à 220 kV à puissance égale, les pertes Joule sont :',
      },
      options: {
        en: ['Reduced to 1/2 (50%)', 'Reduced to 1/4 (25%)', 'Doubled (200%)', 'Unchanged'],
        fr: ['Divisées par 2 (50 %)', 'Divisées par 4 (25 %)', 'Doublées (200 %)', 'Inchangées'],
      },
      correctIndex: 1,
      explanation: {
        en: 'Doubling V halves current I. Since losses = 3·I²·R, (1/2)² = 1/4 of original losses.',
        fr: 'Doubler U divise le courant par 2. Les pertes 3·R·I² deviennent (1/2)² = 1/4 des pertes initiales.',
      },
    },
  },
  {
    id: 'L3-02',
    level: 3,
    title: {
      en: '3.2 Power Transformers & Step-Up/Down Ratios',
      fr: '3.2 Transformateurs de Puissance & Rapports de Transformation',
    },
    durationMin: 15,
    relatedModuleLabel: { en: 'Open Interactive Substations', fr: 'Ouvrir Postes Électriques' },
    relatedModuleId: 'substations',
    objectives: {
      en: [
        'Apply the ideal transformer turns ratio V₁/V₂ = N₁/N₂ = I₂/I₁.',
        'Calculate primary & secondary currents and MVA loading percentage.',
      ],
      fr: [
        'Appliquer le rapport de transformation U₁/U₂ = N₁/N₂ = I₂/I₁.',
        'Calculer les courants primaire/secondaire et le taux de charge en MVA.',
      ],
    },
    theory: {
      en: 'Power transformers link voltage levels inside substations (e.g., 33 kV MV to 110 kV HV or 220 kV EHV). Neglecting small iron/copper losses, apparent power is conserved (S₁ ≈ S₂), meaning the low-voltage winding always carries proportionally higher current than the high-voltage winding.',
      fr: 'Les transformateurs relient les niveaux de tension dans les postes (ex. 33 kV vers 110 kV ou 220 kV). La puissance apparente étant conservée (S₁ ≈ S₂), l’enroulement basse tension porte toujours un courant proportionnellement plus élevé.',
    },
    formula: 'V₁ / V₂ = I₂ / I₁ = N₁ / N₂   |   Loading % = (S_actual / S_rated) × 100',
    experimentType: 'transformer_ratio',
    steps: {
      en: [
        'Set a 40 MVA transformer with V₁ = 33 kV and V₂ = 110 kV.',
        'Apply 30 MW load and compare primary vs. secondary currents.',
        'Increase load past 40 MVA to observe overload warning (>100%).',
      ],
      fr: [
        'Configurez un transformateur 40 MVA avec U₁ = 33 kV et U₂ = 110 kV.',
        'Appliquez 30 MW et comparez les courants primaire et secondaire.',
        'Dépassez 40 MVA pour observer l’alarme de surcharge (>100 %).',
      ],
    },
    expectedResults: {
      en: 'Primary current at 33 kV is 3.33× larger than secondary current at 110 kV.',
      fr: 'Le courant primaire à 33 kV est 3,33 fois supérieur au courant secondaire à 110 kV.',
    },
    quiz: {
      question: {
        en: 'A 30 MVA, 33 kV / 110 kV substation transformer delivers 33 MVA. What is its loading status?',
        fr: 'Un transformateur 30 MVA (33 kV / 110 kV) délivre 33 MVA. Quel est son état de charge ?',
      },
      options: {
        en: ['90% Normal', '100% Nominal', '110% Overload', '75% Underloaded'],
        fr: ['90 % Normal', '100 % Nominal', '110 % Surcharge', '75 % Sous-chargé'],
      },
      correctIndex: 2,
      explanation: {
        en: 'Loading = (33 MVA / 30 MVA) × 100 = 110%, exceeding thermal rating and triggering ANSI 49 overload alarm.',
        fr: 'Charge = (33 / 30) × 100 = 110 %, déclenchant une alarme thermique de surcharge ANSI 49.',
      },
    },
  },
  {
    id: 'L3-03',
    level: 3,
    title: {
      en: '3.3 Ring vs. Radial Distribution Topologies',
      fr: '3.3 Topologies de Distribution : Boucle vs. Radial',
    },
    durationMin: 15,
    relatedModuleLabel: { en: 'Open EMS & Topology', fr: 'Ouvrir EMS & Topologie' },
    relatedModuleId: 'ems_smartgrid',
    objectives: {
      en: [
        'Compare N-1 reliability, feeder losses, and voltage profile between Radial and Ring networks.',
      ],
      fr: [
        'Comparer la fiabilité N-1, les pertes et la chute de tension entre réseau Radial et Bouclé.',
      ],
    },
    theory: {
      en: 'A radial feeder supplies loads from a single path—simple and cheap, but any upstream fault disconnects all downstream customers. A ring (loop) topology feeds loads from two directions, cutting effective line impedance, lowering voltage drop, and allowing fault isolation with uninterrupted supply.',
      fr: 'Un départ radial alimente les charges par un chemin unique : un défaut prive tous les clients en aval. Une architecture bouclée alimente par deux côtés, réduisant l’impédance, les chutes de tension et assurant la continuité de service N-1.',
    },
    formula: 'Ring ΔV ≈ 0.5 × Radial ΔV   |   Ring Loss ≈ 0.65 × Radial Loss',
    experimentType: 'ring_vs_radial',
    steps: {
      en: [
        'Switch Topology between Radial and Ring at 15 MW load.',
        'Observe voltage drop % and distribution feeder losses drop in Ring mode.',
      ],
      fr: [
        'Basculez entre topologie Radiale et Boucle sous 15 MW.',
        'Observez la réduction des pertes et de la chute de tension en mode Boucle.',
      ],
    },
    expectedResults: {
      en: 'Ring operation significantly lowers feeder ΔV% and losses while providing dual-path N-1 redundancy.',
      fr: 'Le fonctionnement en boucle réduit nettement ΔU% et les pertes tout en offrant une redondance N-1.',
    },
    quiz: {
      question: {
        en: 'Why do critical hospitals and urban substations prefer Ring distribution over pure Radial feeders?',
        fr: 'Pourquoi les hôpitaux et réseaux urbains privilégient-ils la distribution en boucle ?',
      },
      options: {
        en: [
          'Lower voltage drop and N-1 backup path during a cable fault',
          'Eliminates the need for circuit breakers',
          'Converts AC to DC automatically',
          'Doubles system frequency to 100 Hz',
        ],
        fr: [
          'Chute de tension réduite et secours N-1 en cas de défaut câble',
          'Supprime le besoin de disjoncteurs',
          'Convertit AC en DC automatiquement',
          'Double la fréquence à 100 Hz',
        ],
      },
      correctIndex: 0,
      explanation: {
        en: 'A ring network supplies power from two directions, reducing losses/voltage drop and keeping healthy sections energized after fault isolation.',
        fr: 'Une boucle alimente par deux extrémités, réduisant les pertes et maintenant la desserte après isolement d’un tronçon en défaut.',
      },
    },
  },

  // LEVEL 4
  {
    id: 'L4-01',
    level: 4,
    title: {
      en: '4.1 SCADA Architecture, RTUs & Industrial Protocols',
      fr: '4.1 Architecture SCADA, RTU & Protocoles Industriels',
    },
    durationMin: 15,
    relatedModuleLabel: { en: 'Open Alarms & Control', fr: 'Ouvrir Alarmes & Contrôle' },
    relatedModuleId: 'scada_alarms',
    objectives: {
      en: [
        'Understand the 3-tier SCADA chain: Field IEDs/CTs/VTs → Substation RTU/PLC → Master Control Center.',
        'Examine scan cycle latency, analog vs. digital telemetry, and RTU communication loss.',
      ],
      fr: [
        'Comprendre la chaîne SCADA : Capteurs/IED → RTU/PLC de poste → Poste de Conduite.',
        'Analyser les télémesures (TM), télésignalisations (TS) et la perte de communication RTU.',
      ],
    },
    theory: {
      en: 'SCADA (Supervisory Control And Data Acquisition) polls Substation RTUs/IEDs over fiber optic links using IEC 61850, DNP3, or Modbus TCP. Digital inputs (TS) report breaker open/closed states; Analog inputs (TM) measure kV, A, MW, Hz; Control outputs (TC) execute remote switching.',
      fr: 'Le SCADA interroge les RTU/IED de poste via fibre optique (IEC 61850, DNP3, Modbus). Les TS remontent l’état des disjoncteurs, les TM mesurent kV/A/MW/Hz, et les TC exécutent les commandes d’ouverture/fermeture à distance.',
    },
    formula: 'Poll Period (ms) + Fiber Propagation + IED Processing = End-to-End Telemetry Latency',
    experimentType: 'scada_telemetry',
    steps: {
      en: [
        'Adjust SCADA polling rate and inject a communication packet loss.',
        'Observe telemetry staleness and automatic SCADA Comms Alarm triggers.',
      ],
      fr: [
        'Modifiez la période d’acquisition SCADA et simulez une perte de paquets.',
        'Observez l’état périmé des données et l’alarme de perte communication RTU.',
      ],
    },
    expectedResults: {
      en: 'When RTU communication drops, local protection relays still operate autonomously, while remote SCADA visibility freezes and raises a High-priority Comms Alarm.',
      fr: 'En cas de perte RTU, les relais locaux continuent de protéger le réseau, mais la supervision SCADA perd la visibilité et génère une alarme majeure.',
    },
    quiz: {
      question: {
        en: 'Which modern substation automation standard uses object-oriented GOOSE messaging for ultra-fast protection tripping (< 4 ms)?',
        fr: 'Quelle norme d’automatisation de poste utilise les messages GOOSE pour le déclenchement rapide (< 4 ms) ?',
      },
      options: {
        en: ['HTTP/REST', 'IEC 61850', 'SMTP', 'RS-232 ASCII'],
        fr: ['HTTP/REST', 'IEC 61850', 'SMTP', 'RS-232 ASCII'],
      },
      correctIndex: 1,
      explanation: {
        en: 'IEC 61850 defines GOOSE (Generic Object Oriented Substation Event) over Ethernet for deterministic sub-4 ms protection interlocking and tripping.',
        fr: 'La norme IEC 61850 définit les messages GOOSE sur Ethernet pour des déclenchements et verrouillages < 4 ms.',
      },
    },
  },

  // LEVEL 5
  {
    id: 'L5-01',
    level: 5,
    title: {
      en: '5.1 Protection Relays (50/51, 87, 51N) & Switchgear Interlocks',
      fr: '5.1 Relais de Protection (50/51, 87, 51N) & Verrouillages',
    },
    durationMin: 20,
    relatedModuleLabel: { en: 'Open Protection & Faults', fr: 'Ouvrir Protection & Défauts' },
    relatedModuleId: 'protection_faults',
    objectives: {
      en: [
        'Distinguish Circuit Breakers (fault-interrupting under load) from Disconnectors (no-load isolators).',
        'Calculate overcurrent trip timing using ANSI 50/51 pickup thresholds.',
      ],
      fr: [
        'Distinguer le Disjoncteur (pouvoir de coupure en charge/court-circuit) du Sectionneur (manœuvre à vide).',
        'Calculer les seuils de déclenchement à maximum de courant ANSI 50/51.',
      ],
    },
    theory: {
      en: 'A Disconnector (DS) has NO arc-quenching chamber—opening it under load creates a lethal electric arc. Electrical interlocking prevents DS operation unless the Circuit Breaker (CB) is OPEN. Protection relays monitor CT currents: ANSI 51 triggers IDMT curves on overload, while ANSI 50 trips instantaneously (<40 ms) on short-circuits.',
      fr: 'Un sectionneur (DS) ne possède pas de chambre de coupure d’arc : l’ouvrir en charge provoque un arc destructeur. Le verrouillage interdit toute manœuvre du DS tant que le disjoncteur (CB) est FERMÉ. ANSI 51 gère la temporisation de surcharge, et ANSI 50 le déclenchement instantané (<40 ms).',
    },
    formula: 'I_fault = V_phase / Z_total   |   Trip if I_measured > I_pickup (ANSI 50/51)',
    experimentType: 'relay_coordination',
    steps: {
      en: [
        'Set Rated Line Current and ANSI 51 Pickup Threshold (e.g. 1.2× rated).',
        'Raise Fault Current above Instantaneous ANSI 50 threshold (e.g. 5× rated).',
        'Observe Relay Trip status and Breaker open command.',
      ],
      fr: [
        'Réglez le courant nominal et le seuil ANSI 51 (ex. 1,2× In).',
        'Augmentez le courant au-delà du seuil instantané ANSI 50 (ex. 5× In).',
        'Observez le déclenchement du relais et l’ouverture du disjoncteur.',
      ],
    },
    expectedResults: {
      en: 'Moderate overloads trip via inverse-time ANSI 51 after seconds; severe short-circuits trigger instantaneous ANSI 50 in ~30 ms.',
      fr: 'Les surcharges modérées déclenchent en temps inverse (ANSI 51) ; les courts-circuits sévères déclenchent instantanément (ANSI 50) en ~30 ms.',
    },
    quiz: {
      question: {
        en: 'What is the mandatory switching sequence to isolate a transmission line safely for maintenance?',
        fr: 'Quelle est la séquence obligatoire pour consigner une ligne en toute sécurité ?',
      },
      options: {
        en: [
          'Open Disconnector first, then open Circuit Breaker',
          'Open Circuit Breaker first, verify zero current, then open Disconnector, then close Earthing Switch',
          'Close Earthing Switch while Circuit Breaker is closed',
          'Turn off SCADA server only',
        ],
        fr: [
          'Ouvrir le sectionneur puis le disjoncteur',
          'Ouvrir le disjoncteur d’abord, vérifier I = 0 A, ouvrir le sectionneur, puis fermer le sectionneur de terre',
          'Fermer la mise à la terre disjoncteur fermé',
          'Éteindre uniquement le poste SCADA',
        ],
      },
      correctIndex: 1,
      explanation: {
        en: 'Always break load/fault current with the Circuit Breaker first, then create physical air-gap isolation with the Disconnector, and finally ground with the Earthing Switch.',
        fr: 'Toujours couper le courant par le disjoncteur, puis isoler à vide par le sectionneur, et enfin mettre à la terre.',
      },
    },
  },

  // LEVEL 6
  {
    id: 'L6-01',
    level: 6,
    title: {
      en: '6.1 Microgrids, Islanding, Synchrocheck & Black Start',
      fr: '6.1 Microréseaux, Îlotage, Synchrocheck & Black Start',
    },
    durationMin: 20,
    relatedModuleLabel: { en: 'Open Microgrid & Black Start', fr: 'Ouvrir Microréseau' },
    relatedModuleId: 'microgrid',
    objectives: {
      en: [
        'Manage local generation vs. critical priority loads during Islanded operation.',
        'Verify ANSI 25 Synchrocheck limits (ΔV, Δf, Δθ) before reconnecting to the main grid.',
      ],
      fr: [
        'Équilibrer production locale et charges prioritaires en fonctionnement îloté.',
        'Vérifier les conditions ANSI 25 (ΔU, Δf, Δθ) avant reconnexion au réseau.',
      ],
    },
    theory: {
      en: 'During a main grid outage, a Microgrid opens its PCC breaker, sheds non-critical loads (Priority 3) if local power is scarce, and maintains voltage/frequency using a Grid-Forming BESS or Diesel generator. Reconnection requires ANSI 25 Synchrocheck: ΔV < 5%, Δf < 0.1 Hz, Phase Angle Δθ < 10°.',
      fr: 'En cas de perte du réseau principal, le microréseau ouvre le disjoncteur PCC, déleste les charges non prioritaires et régule tension/fréquence via le BESS Grid-Forming ou le Diesel. La resynchronisation exige ANSI 25 : ΔU < 5 %, Δf < 0,1 Hz, Δθ < 10°.',
    },
    formula: 'ANSI 25 OK iff:  |ΔV| < 5%   AND   |Δf| < 0.10 Hz   AND   |Δθ| < 10°',
    experimentType: 'microgrid_balance',
    steps: {
      en: [
        'Set Islanded Local Generation below Total Load to trigger Priority 3 Load Shedding.',
        'Adjust BESS/Diesel output to restore all Critical Priority 1 & 2 feeders.',
        'Tune ΔV, Δf, and Δθ inside ANSI 25 limits to enable PCC Breaker closure.',
      ],
      fr: [
        'Réduisez la production locale sous la charge totale pour observer le délestage Priorité 3.',
        'Ajustez BESS/Diesel pour alimenter les charges critiques Priorité 1 & 2.',
        'Réglez ΔU, Δf et Δθ dans la fenêtre ANSI 25 pour autoriser le couplage.',
      ],
    },
    expectedResults: {
      en: 'Automatic load shedding protects hospital and water-treatment supply, while Synchrocheck prevents dangerous out-of-phase breaker closure.',
      fr: 'Le délestage automatique protège l’hôpital et l’eau potable, tandis que l’ANSI 25 empêche tout couplage hors phase.',
    },
    quiz: {
      question: {
        en: 'What happens if a PCC breaker closes between an islanded microgrid and the main grid with a 90° phase angle mismatch?',
        fr: 'Que se passe-t-il si l’on ferme le disjoncteur PCC avec un déphasage de 90° entre microréseau et réseau ?',
      },
      options: {
        en: [
          'Smooth power transfer occurs',
          'Massive transient torque & circulating fault currents damage generators and trip relays',
          'BESS charges twice as fast',
          'Nothing happens',
        ],
        fr: [
          'Transfert de puissance fluide',
          'Courant de court-circuit transitoire et couple mécanique destructeur sur les machines',
          'Le BESS charge deux fois plus vite',
          'Aucun effet',
        ],
      },
      correctIndex: 1,
      explanation: {
        en: 'Out-of-phase closing creates huge voltage difference (ΔV = 2·V·sin(θ/2)), generating severe fault currents and shaft torque shocks.',
        fr: 'Un couplage hors phase crée une différence de tension énorme provoquant des surintensités destructrices.',
      },
    },
  },
];

export function getLocalizedText(text: BilingualText, lang: Language): string {
  return text[lang];
}
