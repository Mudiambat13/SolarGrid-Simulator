import type { BilingualList, BilingualText } from './lessons';

export type AssessmentCategory =
  | 'technical_accuracy'
  | 'procedure'
  | 'fault_diagnosis'
  | 'electrical_principles';

export type QuestionFormat = 'multiple_choice' | 'calculation' | 'fault_diagnosis' | 'network_config';

export interface AssessmentQuestion {
  id: string;
  level: 1 | 2 | 3 | 4 | 5 | 6;
  format: QuestionFormat;
  category: AssessmentCategory;
  prompt: BilingualText;
  options: BilingualList;
  correctIndex: number;
  explanation: BilingualText;
}

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    id: 'Q1',
    level: 1,
    format: 'calculation',
    category: 'technical_accuracy',
    prompt: {
      en: 'A balanced 3-phase 110 kV transmission line carries 38.1 MVA at unity power factor. What is the approximate line current?',
      fr: 'Une ligne triphasée 110 kV transporte 38,1 MVA à facteur de puissance unitaire. Quel est le courant de ligne approximatif ?',
    },
    options: {
      en: ['100 A', '200 A', '346 A', '600 A'],
      fr: ['100 A', '200 A', '346 A', '600 A'],
    },
    correctIndex: 1,
    explanation: {
      en: 'I = S / (√3 × V_L) = 38.1×10⁶ / (1.732 × 110×10³) = 200.0 A.',
      fr: 'I = S / (√3 × U) = 38,1×10⁶ / (1,732 × 110×10³) = 200,0 A.',
    },
  },
  {
    id: 'Q2',
    level: 1,
    format: 'multiple_choice',
    category: 'electrical_principles',
    prompt: {
      en: 'Which electrical quantity directly reflects the instantaneous balance between Active Power Generation and Consumer Demand + Losses?',
      fr: 'Quelle grandeur électrique reflète directement l’équilibre instantané entre Production Active et Demande + Pertes ?',
    },
    options: {
      en: ['Grid Frequency (Hz)', 'Insulation Resistance (MΩ)', 'Transformer Oil Color', 'Solar Azimuth (°)'],
      fr: ['La Fréquence du réseau (Hz)', 'La résistance d’isolement (MΩ)', 'La couleur d’huile', 'L’azimut solaire (°)'],
    },
    correctIndex: 0,
    explanation: {
      en: 'Excess generation accelerates synchronous rotors (>50.00 Hz); excess load decelerates them (<50.00 Hz).',
      fr: 'Un excès de production accélère les machines (>50,00 Hz) ; un déficit les ralentit (<50,00 Hz).',
    },
  },
  {
    id: 'Q3',
    level: 2,
    format: 'multiple_choice',
    category: 'electrical_principles',
    prompt: {
      en: 'Why does solar PV efficiency decrease as ambient temperature rises from 25 °C to 45 °C on a windless afternoon?',
      fr: 'Pourquoi le rendement d’un module PV baisse-t-il lorsque la température ambiante passe de 25 °C à 45 °C ?',
    },
    options: {
      en: [
        'Cell open-circuit voltage drops with temperature (negative temp coefficient ~ -0.35%/°C)',
        'Irradiance becomes reactive power',
        'DC cables convert to AC',
        'Inverter MPPT turns off at 30 °C',
      ],
      fr: [
        'La tension à vide des cellules diminue avec la chaleur (coefficient thermique négatif ~ -0,35 %/°C)',
        'L’éclairement devient réactif',
        'Les câbles DC passent en AC',
        'Le MPPT s’éteint à 30 °C',
      ],
    },
    correctIndex: 0,
    explanation: {
      en: 'Silicon solar cells lose ~0.35% power per °C above STC 25 °C primarily due to thermal reduction in bandgap open-circuit voltage.',
      fr: 'Les cellules silicium perdent environ 0,35 %/°C au-dessus de 25 °C STC par baisse de la tension à vide.',
    },
  },
  {
    id: 'Q4',
    level: 3,
    format: 'calculation',
    category: 'technical_accuracy',
    prompt: {
      en: 'A 20 km, 33 kV feeder has R = 0.2 Ω/km (total R = 4 Ω/phase) and carries 100 A per phase. What is the total 3-phase resistive loss?',
      fr: 'Un départ 33 kV de 20 km a R = 0,2 Ω/km (4 Ω/phase) et transporte 100 A. Quelles sont les pertes Joule triphasées totales ?',
    },
    options: {
      en: ['40 kW', '80 kW', '120 kW', '400 kW'],
      fr: ['40 kW', '80 kW', '120 kW', '400 kW'],
    },
    correctIndex: 2,
    explanation: {
      en: 'Three-phase resistive loss P_loss = 3 × I² × R = 3 × (100)² × 4 Ω = 120,000 W = 120 kW.',
      fr: 'P_pertes = 3 × I² × R = 3 × 100² × 4 Ω = 120 000 W = 120 kW.',
    },
  },
  {
    id: 'Q5',
    level: 3,
    format: 'network_config',
    category: 'procedure',
    prompt: {
      en: 'To safely isolate Transmission Line LINE-110-SOLAR for maintenance, which switching sequence respects substation interlocking?',
      fr: 'Pour consigner la ligne LINE-110-SOLAR en toute sécurité, quelle séquence respecte le verrouillage du poste ?',
    },
    options: {
      en: [
        '1. Open Disconnector DS → 2. Open Circuit Breaker CB',
        '1. Open Circuit Breaker CB → 2. Verify I = 0 A → 3. Open Disconnector DS',
        '1. Close Earthing Switch → 2. Open Circuit Breaker CB',
        '1. Trip Relay 87 → 2. Leave Disconnector closed',
      ],
      fr: [
        '1. Ouvrir Sectionneur DS → 2. Ouvrir Disjoncteur CB',
        '1. Ouvrir Disjoncteur CB → 2. Vérifier I = 0 A → 3. Ouvrir Sectionneur DS',
        '1. Fermer mise à la terre → 2. Ouvrir Disjoncteur CB',
        '1. Déclencher relais 87 → 2. Laisser le sectionneur fermé',
      ],
    },
    correctIndex: 1,
    explanation: {
      en: 'Only the Circuit Breaker can interrupt load/fault current. Disconnectors are strictly no-load devices interlocked against CB closure.',
      fr: 'Seul le disjoncteur peut couper un courant en charge. Le sectionneur est verrouillé tant que le disjoncteur est fermé.',
    },
  },
  {
    id: 'Q6',
    level: 4,
    format: 'fault_diagnosis',
    category: 'fault_diagnosis',
    prompt: {
      en: 'SCADA displays "RTU COMMS TIMEOUT" on Substation SUB-DIST-33, while feeder currents remain normal on local CT meters. What is the diagnosis?',
      fr: 'Le SCADA affiche « RTU COMMS TIMEOUT » sur SUB-DIST-33 alors que les ampèremètres locaux sont normaux. Quel est le diagnostic ?',
    },
    options: {
      en: [
        'The substation busbar exploded',
        'Telemetry/fiber link between RTU and Master SCADA failed; local protection relays remain active',
        'All transformers tripped simultaneously',
        'BESS battery SOC reached 100%',
      ],
      fr: [
        'Le jeu de barres a explosé',
        'Perte de liaison fibre/télémétrie RTU vers SCADA ; les protections locales restent actives',
        'Tous les transformateurs ont déclenché',
        'La batterie BESS est à 100 % SOC',
      ],
    },
    correctIndex: 1,
    explanation: {
      en: 'Local IED relays protect the substation independently of SCADA WAN communications; a comms alarm indicates lost remote supervision/control.',
      fr: 'Les relais locaux protègent le poste indépendamment de la liaison WAN SCADA ; l’alarme signale une perte de télésurveillance.',
    },
  },
  {
    id: 'Q7',
    level: 5,
    format: 'fault_diagnosis',
    category: 'fault_diagnosis',
    prompt: {
      en: 'During a Phase-to-Ground fault on a 110 kV line, which ANSI protection functions isolate the faulted line in under 60 ms?',
      fr: 'Lors d’un défaut Phase-Terre sur une ligne 110 kV, quelles fonctions ANSI isolent le tronçon en moins de 60 ms ?',
    },
    options: {
      en: [
        'ANSI 50N / 51N Earth Fault & ANSI 21 Distance Relay',
        'ANSI 25 Synchrocheck only',
        'Thermal Ambient Sensor',
        'Manual Capacitor Bank Switch',
      ],
      fr: [
        'ANSI 50N / 51N Protection Terre & ANSI 21 Protection de Distance',
        'ANSI 25 Synchrocheck uniquement',
        'Sonde de température ambiante',
        'Gradin de condensateurs manuel',
      ],
    },
    correctIndex: 0,
    explanation: {
      en: 'Zero-sequence/earth fault relays (50N/51N) and high-speed distance relays (21) detect line-to-ground faults and trip the line CB within ~2–3 cycles.',
      fr: 'Les protections homopolaires (50N/51N) et de distance (21) détectent le défaut terre et ouvrent le disjoncteur en ~2–3 cycles.',
    },
  },
  {
    id: 'Q8',
    level: 5,
    format: 'fault_diagnosis',
    category: 'fault_diagnosis',
    prompt: {
      en: 'A 110 kV Grid Failure occurs at 14:00. All solar inverters immediately trip with "Anti-Islanding (ANSI 27/81)". Why is this mandatory?',
      fr: 'Une perte réseau 110 kV survient à 14h00. Tous les onduleurs solaires déclenchent en « Anti-Îlotage (ANSI 27/81) ». Pourquoi ?',
    },
    options: {
      en: [
        'To maximize solar revenue',
        'To prevent grid-following inverters from energizing dead utility lines and endangering line crews',
        'To heat up the PV modules',
        'To discharge the BESS to 0%',
      ],
      fr: [
        'Pour maximiser la production',
        'Pour éviter qu’un onduleur n’alimente une ligne hors tension et mette en danger les équipes d’intervention',
        'Pour chauffer les panneaux PV',
        'Pour vider le BESS à 0 %',
      ],
    },
    correctIndex: 1,
    explanation: {
      en: 'IEEE 1547 / IEC standards require grid-following inverters to disconnect on grid loss so utility lines are guaranteed de-energized for repair.',
      fr: 'Les normes imposent la déconnexion anti-îlotage pour garantir la mise hors tension des lignes lors des interventions.',
    },
  },
  {
    id: 'Q9',
    level: 6,
    format: 'network_config',
    category: 'procedure',
    prompt: {
      en: 'During a total blackout, what is the correct first energizing step of a Microgrid Black Start sequence?',
      fr: 'Après un black-out total, quelle est la première étape d’une séquence Black Start sur microréseau ?',
    },
    options: {
      en: [
        'Close all residential and industrial loads simultaneously',
        'Open PCC breaker (confirm dead bus), then energize the Grid-Forming BESS / Black-Start Diesel before picking up Priority 1 loads',
        'Start fixed solar inverters on an unenergized bus',
        'Close the 220 kV external tie immediately',
      ],
      fr: [
        'Connecter toutes les charges résidentielles et industrielles en même temps',
        'Ouvrir le PCC (jeu de barres mort), puis démarrer le BESS Grid-Forming / Diesel avant les charges Priorité 1',
        'Démarrer les onduleurs PV seuls sur un jeu de barres hors tension',
        'Fermer immédiatement la liaison 220 kV',
      ],
    },
    correctIndex: 1,
    explanation: {
      en: 'Grid-following PV cannot start on a dead bus. First isolate the PCC, establish voltage/frequency reference with a Grid-Forming BESS/Diesel, then restore critical loads incrementally.',
      fr: 'Les onduleurs PV ne démarrent pas sur un bus mort. Il faut isoler le PCC, établir la référence V/f avec le BESS Grid-Forming ou Diesel, puis reprendre les charges critiques.',
    },
  },
  {
    id: 'Q10',
    level: 6,
    format: 'multiple_choice',
    category: 'electrical_principles',
    prompt: {
      en: 'How does an EMS (Energy Management System) use Economic Merit-Order Dispatch alongside Demand Response during peak evening demand?',
      fr: 'Comment l’EMS combine-t-il le Dispatch Économique (Merit-Order) et l’Effacement (Demand Response) lors de la pointe du soir ?',
    },
    options: {
      en: [
        'Dispatches lowest marginal-cost renewables/hydro/BESS first and curtails flexible loads instead of starting expensive Diesel peakers',
        'Runs Diesel at 100% and shuts down Hydro',
        'Opens all hospital feeders permanently',
        'Turns off protection relays to save power',
      ],
      fr: [
        'Engage d’abord les EnR/Hydraulique/BESS les moins coûteux et module les charges flexibles plutôt que de démarrer le Diesel coûteux',
        'Fait tourner le Diesel à 100 % et coupe l’hydraulique',
        'Coupe définitivement l’hôpital',
        'Désactive les relais de protection',
      ],
    },
    correctIndex: 0,
    explanation: {
      en: 'Merit-order prioritizes zero/low marginal cost resources first, while Peak Shaving (BESS) and Demand Response shave peaks economically.',
      fr: 'Le merit-order engage les sources à faible coût marginal en priorité, tandis que BESS et Demand Response écrêtent la pointe.',
    },
  },
];
