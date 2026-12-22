import type { DataRow, Dataset, SampleDatasetMeta } from '../types/studio';
import { inferDatasetColumns } from '../preprocessing/profiler';

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randNormal(rng: () => number, mean = 0, std = 1): number {
  const u1 = Math.max(1e-7, rng());
  const u2 = rng();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mean + z * std;
}

function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export const SAMPLE_DATASETS_META: SampleDatasetMeta[] = [
  {
    id: 'house-prices',
    name: 'House Price Prediction',
    shortDescription: 'Predict residential selling prices from area, bedrooms, age, and neighbourhood.',
    description:
      'A clean synthetic educational housing table designed to teach multiple linear regression, feature scaling, and residual analysis without real personal property records.',
    rowCount: 180,
    featureCount: 6,
    problemType: 'regression',
    suggestedTarget: 'price_lakhs',
    recommendedAlgorithms: ['linear-regression', 'ridge-regression', 'random-forest-regressor'],
    difficulty: 'Beginner',
    learningObjectives: [
      'Understand numerical regression targets and units',
      'Compare MAE, RMSE and R² against a mean baseline',
      'Spot how area and location drive predictions',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 401)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'mint',
    targetUnits: '₹ Lakhs',
  },
  {
    id: 'student-performance',
    name: 'Student Performance',
    shortDescription: 'Estimate final exam marks from study hours, attendance, and prior scores.',
    description:
      'A synthetic educational table with realistic missing values (about 5%) so beginners can practise imputation, feature selection, and regression error interpretation.',
    rowCount: 160,
    featureCount: 5,
    problemType: 'regression',
    suggestedTarget: 'final_marks',
    recommendedAlgorithms: ['linear-regression', 'ridge-regression', 'knn-regressor'],
    difficulty: 'Beginner',
    learningObjectives: [
      'Handle missing values with median imputation',
      'Run What-If study-hour predictions safely',
      'Explain why correlation does not prove causation',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 402)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'blue',
    targetUnits: 'marks / 100',
  },
  {
    id: 'iris',
    name: 'Iris Flower Classification',
    shortDescription: 'Classify three iris species using petal and sepal dimensions.',
    description:
      'Classic three-species flower classification measurements inspired by R.A. Fisher (1936), generated faithfully to canonical species distributions (50 each) for offline browser learning.',
    rowCount: 150,
    featureCount: 4,
    problemType: 'classification',
    suggestedTarget: 'species',
    recommendedAlgorithms: ['logistic-regression', 'knn-classifier', 'decision-tree-classifier'],
    difficulty: 'Beginner',
    learningObjectives: [
      'Train a multiclass classifier on numerical measurements',
      'Read a 3×3 confusion matrix and per-class F1 score',
      'Compare linear boundaries against tree splits',
    ],
    source: 'Canonical Iris distribution synthetic replica (inspired by Fisher, 1936)',
    licence: 'Synthetic Replica — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'lavender',
  },
  {
    id: 'customer-segmentation',
    name: 'Customer Segmentation',
    shortDescription: 'Discover unlabelled shopper groups from income, spending score, and visits.',
    description:
      'Synthetic retail profiles with zero labels — ideal for exploring standardisation, K-Means clustering, DBSCAN density regions, and silhouette evaluation.',
    rowCount: 150,
    featureCount: 4,
    problemType: 'clustering',
    suggestedTarget: null,
    recommendedAlgorithms: ['k-means', 'dbscan', 'hierarchical'],
    difficulty: 'Beginner',
    learningObjectives: [
      'Explain why scaling matters before distance clustering',
      'Compare inertia and silhouette score across K values',
      'Interpret discovered clusters without accuracy scores',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 404)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'yellow',
  },
  {
    id: 'titanic-survival',
    name: 'Titanic Survival',
    shortDescription: 'Binary classification on passenger class, age, sex, and fare features.',
    description:
      'Synthetic educational dataset inspired by classic maritime survival modelling tasks. Contains intentional missing ages to teach cleaning pipelines and stratified splitting.',
    rowCount: 200,
    featureCount: 6,
    problemType: 'classification',
    suggestedTarget: 'survived',
    recommendedAlgorithms: ['logistic-regression', 'decision-tree-classifier', 'random-forest-classifier'],
    difficulty: 'Intermediate',
    learningObjectives: [
      'Clean missing numeric fields without test leakage',
      'Encode categorical attributes with one-hot encoding',
      'Inspect precision, recall and ROC-AUC on binary classes',
    ],
    source: 'Learnbit Synthetic Educational Dataset (inspired by historical survival benchmarks)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'peach',
  },
  {
    id: 'fruit-classification',
    name: 'Fruit Classification',
    shortDescription: 'Separate apples, oranges, and lemons using weight, diameter, and colour score.',
    description:
      'A friendly, intuitive synthetic dataset connecting directly with Phase 01 Train Your First Model — expanded to 3 fruit classes and 4 physical features.',
    rowCount: 140,
    featureCount: 4,
    problemType: 'classification',
    suggestedTarget: 'fruit',
    recommendedAlgorithms: ['knn-classifier', 'decision-tree-classifier', 'naive-bayes-gaussian'],
    difficulty: 'Beginner',
    learningObjectives: [
      'See how nearest neighbours vote in multi-feature space',
      'Compare Naive Bayes vs Decision Tree boundaries',
      'Test custom inputs inside Prediction Studio',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 406)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'mint',
  },
  {
    id: 'employee-attrition',
    name: 'Employee Attrition',
    shortDescription: 'Predict whether synthetic staff profiles stay or leave based on workload & satisfaction.',
    description:
      'Imbalanced synthetic workplace dataset (~22% attrition) teaching responsible evaluation with recall, F1, and feature-importance caveats. Contains zero real employee records.',
    rowCount: 160,
    featureCount: 6,
    problemType: 'classification',
    suggestedTarget: 'attrition',
    recommendedAlgorithms: ['logistic-regression', 'random-forest-classifier', 'linear-svm'],
    difficulty: 'Intermediate',
    learningObjectives: [
      'Spot class imbalance inside the EDA Lab',
      'Prioritise recall/F1 instead of raw accuracy alone',
      'Discuss ethical limits of workplace ML predictions',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 407)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'pink',
  },
  {
    id: 'sales-prediction',
    name: 'Sales Prediction',
    shortDescription: 'Forecast weekly store sales from ad spend, discount rate, and holiday flags.',
    description:
      'Chronologically ordered synthetic weekly sales series built to practise chronological splitting, ad-spend sensitivity, and avoiding random future-data leakage.',
    rowCount: 140,
    featureCount: 5,
    problemType: 'regression',
    suggestedTarget: 'weekly_sales_k',
    recommendedAlgorithms: ['linear-regression', 'ridge-regression', 'random-forest-regressor'],
    difficulty: 'Intermediate',
    learningObjectives: [
      'Use chronological splitting for ordered time series',
      'Engineer ratios and interaction effects safely',
      'Inspect largest residual forecast errors',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 408)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'yellow',
    targetUnits: '₹ Thousands',
  },
  {
    id: 'weather-classification',
    name: 'Weather Classification',
    shortDescription: 'Classify sunny, cloudy, and rainy days from humidity, pressure, wind, and temperature.',
    description:
      'Synthetic meteorological observations illustrating non-linear splits between humidity and air pressure — well suited for Decision Trees and Random Forests.',
    rowCount: 150,
    featureCount: 5,
    problemType: 'classification',
    suggestedTarget: 'condition',
    recommendedAlgorithms: ['decision-tree-classifier', 'random-forest-classifier', 'knn-classifier'],
    difficulty: 'Beginner',
    learningObjectives: [
      'Trace individual Decision Tree split rules',
      'Compare single-tree variance vs Random Forest voting',
      'Check class balance across all three conditions',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 409)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'blue',
  },
  {
    id: 'customer-churn',
    name: 'Customer Churn',
    shortDescription: 'Identify imbalanced telecom-style churn risk using tenure, plan, and monthly bill.',
    description:
      'Synthetic telecom subscription dataset with mixed numeric & categorical columns and ~24% churn imbalance — built for guided categorical encoding and precision/recall tradeoffs.',
    rowCount: 180,
    featureCount: 6,
    problemType: 'classification',
    suggestedTarget: 'churn',
    recommendedAlgorithms: ['logistic-regression', 'random-forest-classifier', 'linear-svm'],
    difficulty: 'Intermediate',
    learningObjectives: [
      'Combine categorical encoding and numeric scaling cleanly',
      'Compare accuracy vs precision/recall on minority class',
      'Explore What-If changes in tenure or support calls',
    ],
    source: 'Learnbit Synthetic Educational Generator (Seed 410)',
    licence: 'Synthetic — CC0 1.0 (Educational Use)',
    isSynthetic: true,
    accent: 'peach',
  },
];

function buildHousePrices(): DataRow[] {
  const rng = createRng(401);
  const neighbourhoods = ['Central', 'Suburban', 'Outer Ring', 'Waterfront'];
  const neighBonus: Record<string, number> = {
    Central: 18,
    Suburban: 6,
    'Outer Ring': -8,
    Waterfront: 32,
  };
  return Array.from({ length: 180 }, (_, idx) => {
    const area = Math.round(550 + rng() * 2250);
    const bedrooms = Math.max(1, Math.min(5, Math.round(area / 550 + randNormal(rng, 0, 0.5))));
    const age = Math.round(rng() * 32);
    const distKm = round(1.5 + rng() * 18, 1);
    const neighbourhood = neighbourhoods[Math.floor(rng() * neighbourhoods.length)];
    const hasParking = rng() > 0.35 ? 'Yes' : 'No';
    const price =
      16 +
      area * 0.042 +
      bedrooms * 6.5 -
      age * 0.55 -
      distKm * 1.15 +
      neighBonus[neighbourhood] +
      (hasParking === 'Yes' ? 4.5 : 0) +
      randNormal(rng, 0, 7.5);
    return {
      area_sqft: idx === 12 ? null : area,
      bedrooms,
      house_age_yrs: age,
      city_distance_km: distKm,
      neighbourhood,
      parking: hasParking,
      price_lakhs: round(Math.max(18, price), 1),
    };
  });
}

function buildStudentPerformance(): DataRow[] {
  const rng = createRng(402);
  const tracks = ['Science', 'Commerce', 'Arts'];
  return Array.from({ length: 160 }, (_, idx) => {
    const studyHours = round(Math.max(0.5, Math.min(9.5, 4.2 + randNormal(rng, 0, 2.1))), 1);
    const attendance = Math.round(Math.max(45, Math.min(100, 78 + randNormal(rng, 0, 12))));
    const prevScore = Math.round(Math.max(30, Math.min(99, 64 + randNormal(rng, 0, 14))));
    const sleepHours = round(Math.max(4.5, Math.min(9.5, 7 + randNormal(rng, 0, 1.1))), 1);
    const track = tracks[Math.floor(rng() * tracks.length)];
    const marks =
      10 +
      studyHours * 5.2 +
      attendance * 0.24 +
      prevScore * 0.42 +
      sleepHours * 1.4 +
      randNormal(rng, 0, 4.2);
    return {
      study_hours: idx % 23 === 4 ? null : studyHours,
      attendance_pct: idx % 31 === 7 ? null : attendance,
      previous_score: prevScore,
      sleep_hours: sleepHours,
      track,
      final_marks: round(Math.max(15, Math.min(100, marks)), 1),
    };
  });
}

function buildIrisReplica(): DataRow[] {
  const rng = createRng(403);
  const specs = [
    { name: 'Setosa', sl: [5.0, 0.35], sw: [3.4, 0.38], pl: [1.5, 0.17], pw: [0.25, 0.1] },
    { name: 'Versicolor', sl: [5.9, 0.51], sw: [2.8, 0.31], pl: [4.26, 0.47], pw: [1.33, 0.2] },
    { name: 'Virginica', sl: [6.6, 0.63], sw: [3.0, 0.32], pl: [5.55, 0.55], pw: [2.03, 0.27] },
  ];
  const rows: DataRow[] = [];
  for (const s of specs) {
    for (let i = 0; i < 50; i++) {
      rows.push({
        sepal_length_cm: round(Math.max(4.2, randNormal(rng, s.sl[0], s.sl[1])), 2),
        sepal_width_cm: round(Math.max(2.0, randNormal(rng, s.sw[0], s.sw[1])), 2),
        petal_length_cm: round(Math.max(1.0, randNormal(rng, s.pl[0], s.pl[1])), 2),
        petal_width_cm: round(Math.max(0.1, randNormal(rng, s.pw[0], s.pw[1])), 2),
        species: s.name,
      });
    }
  }
  return rows;
}

function buildCustomerSegmentation(): DataRow[] {
  const rng = createRng(404);
  const centers = [
    { inc: 28, spend: 78, age: 24, visits: 9 },
    { inc: 84, spend: 82, age: 33, visits: 11 },
    { inc: 85, spend: 19, age: 44, visits: 3 },
    { inc: 30, spend: 22, age: 51, visits: 2 },
  ];
  return Array.from({ length: 150 }, (_, i) => {
    const c = centers[i % centers.length];
    return {
      customer_id: `C${String(1001 + i)}`,
      age: Math.round(Math.max(18, Math.min(72, randNormal(rng, c.age, 5)))),
      annual_income_k: round(Math.max(15, randNormal(rng, c.inc, 7)), 1),
      spending_score: Math.round(Math.max(1, Math.min(100, randNormal(rng, c.spend, 9)))),
      monthly_visits: Math.max(1, Math.round(randNormal(rng, c.visits, 2))),
    };
  });
}

function buildTitanicEducational(): DataRow[] {
  const rng = createRng(405);
  const ports = ['Southampton', 'Cherbourg', 'Queenstown'];
  return Array.from({ length: 200 }, (_, i) => {
    const pclass = rng() < 0.25 ? 1 : rng() < 0.55 ? 2 : 3;
    const sex = rng() < 0.42 ? 'female' : 'male';
    const age = round(Math.max(1, Math.min(76, randNormal(rng, 29, 13))), 1);
    const siblings = rng() < 0.65 ? 0 : rng() < 0.85 ? 1 : 2;
    const fare = round(
      Math.max(7, (pclass === 1 ? 78 : pclass === 2 ? 26 : 11) + randNormal(rng, 0, pclass === 1 ? 24 : 7)),
      2,
    );
    const embarkPort = ports[Math.floor(rng() * ports.length)];
    const logit =
      -0.8 +
      (sex === 'female' ? 2.15 : -0.45) +
      (pclass === 1 ? 1.05 : pclass === 2 ? 0.25 : -0.95) +
      (age < 12 ? 0.9 : 0) -
      siblings * 0.22;
    const prob = 1 / (1 + Math.exp(-logit));
    const survived = rng() < prob ? 'Yes' : 'No';
    return {
      pclass: String(pclass),
      sex,
      age: i % 17 === 3 ? null : age,
      siblings_aboard: siblings,
      fare_usd: fare,
      embarked: embarkPort,
      survived,
    };
  });
}

function buildFruitClassification(): DataRow[] {
  const rng = createRng(406);
  const specs = [
    { fruit: 'Apple', w: [175, 18], d: [7.6, 0.5], s: [8.1, 0.8], brix: [13, 1.4] },
    { fruit: 'Orange', w: [148, 16], d: [7.1, 0.5], s: [4.2, 0.9], brix: [11, 1.2] },
    { fruit: 'Lemon', w: [74, 11], d: [5.2, 0.4], s: [2.1, 0.6], brix: [4.5, 0.9] },
  ];
  return Array.from({ length: 140 }, (_, i) => {
    const sp = specs[i % specs.length];
    return {
      weight_grams: round(Math.max(45, randNormal(rng, sp.w[0], sp.w[1])), 1),
      diameter_cm: round(Math.max(3.8, randNormal(rng, sp.d[0], sp.d[1])), 2),
      redness_score: round(Math.max(0.5, Math.min(10, randNormal(rng, sp.s[0], sp.s[1]))), 2),
      sweetness_brix: round(Math.max(2, randNormal(rng, sp.brix[0], sp.brix[1])), 1),
      fruit: sp.fruit,
    };
  });
}

function buildEmployeeAttrition(): DataRow[] {
  const rng = createRng(407);
  const depts = ['Engineering', 'Sales', 'Operations', 'Support'];
  return Array.from({ length: 160 }, () => {
    const tenure = round(Math.max(0.3, Math.min(14, 1.2 + rng() * 10)), 1);
    const satisfaction = Math.round(1 + rng() * 4);
    const overtime = rng() < 0.34 ? 'Yes' : 'No';
    const monthlySalaryK = Math.round(Math.max(28, 35 + tenure * 5.2 + randNormal(rng, 0, 11)));
    const distanceKm = round(1 + rng() * 28, 1);
    const department = depts[Math.floor(rng() * depts.length)];
    const logit =
      -0.85 +
      (overtime === 'Yes' ? 1.5 : -0.4) -
      satisfaction * 0.58 -
      tenure * 0.14 +
      distanceKm * 0.04;
    const p = 1 / (1 + Math.exp(-logit));
    return {
      tenure_years: tenure,
      satisfaction_1_to_5: satisfaction,
      overtime,
      monthly_salary_k: monthlySalaryK,
      commute_km: distanceKm,
      department,
      attrition: rng() < p ? 'Left' : 'Stayed',
    };
  });
}

function buildSalesPrediction(): DataRow[] {
  const rng = createRng(408);
  const baseDate = new Date('2024-01-01T00:00:00Z');
  return Array.from({ length: 140 }, (_, i) => {
    const dt = new Date(baseDate.getTime() + i * 7 * 86400_000);
    const weekDate = dt.toISOString().slice(0, 10);
    const adSpendK = round(10 + rng() * 40, 1);
    const discountPct = round(rng() * 25, 1);
    const isHoliday = i % 13 === 0 || i % 26 === 24 ? 'Yes' : 'No';
    const footfall = Math.round(450 + adSpendK * 12 + (isHoliday === 'Yes' ? 280 : 0) + randNormal(rng, 0, 65));
    const seasonal = Math.sin((i / 52) * Math.PI * 2) * 18;
    const sales =
      52 +
      adSpendK * 1.9 +
      discountPct * 0.95 +
      footfall * 0.045 +
      (isHoliday === 'Yes' ? 32 : 0) +
      seasonal +
      randNormal(rng, 0, 8.5);
    return {
      week_start: weekDate,
      ad_spend_k: adSpendK,
      discount_pct: discountPct,
      is_holiday: isHoliday,
      store_footfall: footfall,
      weekly_sales_k: round(Math.max(40, sales), 1),
    };
  });
}

function buildWeatherClassification(): DataRow[] {
  const rng = createRng(409);
  const specs = [
    { cond: 'Sunny', hum: [38, 10], pres: [1019, 4], temp: [30, 4], wind: [10, 4], cloud: [14, 10] },
    { cond: 'Cloudy', hum: [64, 9], pres: [1011, 4], temp: [22, 4], wind: [16, 5], cloud: [68, 12] },
    { cond: 'Rainy', hum: [86, 7], pres: [1001, 4], temp: [18, 3], wind: [26, 6], cloud: [90, 7] },
  ];
  return Array.from({ length: 150 }, (_, i) => {
    const sp = specs[i % specs.length];
    return {
      humidity_pct: Math.round(Math.max(15, Math.min(100, randNormal(rng, sp.hum[0], sp.hum[1])))),
      pressure_hpa: round(randNormal(rng, sp.pres[0], sp.pres[1]), 1),
      temperature_c: round(randNormal(rng, sp.temp[0], sp.temp[1]), 1),
      wind_kmh: round(Math.max(2, randNormal(rng, sp.wind[0], sp.wind[1])), 1),
      cloud_cover_pct: Math.round(Math.max(0, Math.min(100, randNormal(rng, sp.cloud[0], sp.cloud[1])))),
      condition: sp.cond,
    };
  });
}

function buildCustomerChurn(): DataRow[] {
  const rng = createRng(410);
  const contracts = ['Month-to-Month', 'One Year', 'Two Year'];
  const plans = ['Basic', 'Standard', 'Premium'];
  return Array.from({ length: 180 }, (_, idx) => {
    const tenureMonths = Math.round(1 + rng() * 68);
    const contract = contracts[rng() < 0.5 ? 0 : rng() < 0.78 ? 1 : 2];
    const plan = plans[Math.floor(rng() * plans.length)];
    const monthlyBill = round(
      (plan === 'Basic' ? 35 : plan === 'Standard' ? 62 : 95) + randNormal(rng, 0, 9),
      2,
    );
    const supportTickets = Math.max(0, Math.round(rng() * 5));
    const autopay = rng() < 0.52 ? 'Yes' : 'No';
    const logit =
      -1.2 +
      (contract === 'Month-to-Month' ? 1.65 : contract === 'One Year' ? -0.45 : -1.2) -
      tenureMonths * 0.042 +
      supportTickets * 0.52 +
      (monthlyBill > 80 ? 0.55 : 0) +
      (autopay === 'No' ? 0.35 : -0.3);
    const p = 1 / (1 + Math.exp(-logit));
    return {
      tenure_months: tenureMonths,
      monthly_bill_usd: idx % 29 === 5 ? null : monthlyBill,
      contract_type: contract,
      plan_tier: plan,
      support_tickets: supportTickets,
      autopay,
      churn: rng() < p ? 'Yes' : 'No',
    };
  });
}

const DATASET_BUILDERS: Record<string, () => DataRow[]> = {
  'house-prices': buildHousePrices,
  'student-performance': buildStudentPerformance,
  iris: buildIrisReplica,
  'customer-segmentation': buildCustomerSegmentation,
  'titanic-survival': buildTitanicEducational,
  'fruit-classification': buildFruitClassification,
  'employee-attrition': buildEmployeeAttrition,
  'sales-prediction': buildSalesPrediction,
  'weather-classification': buildWeatherClassification,
  'customer-churn': buildCustomerChurn,
};

export function loadSampleDataset(datasetId: string): Dataset | null {
  const meta = SAMPLE_DATASETS_META.find((m) => m.id === datasetId);
  const builder = DATASET_BUILDERS[datasetId];
  if (!meta || !builder) return null;
  const rows = builder();
  const columns = inferDatasetColumns(rows);
  return {
    id: meta.id,
    name: meta.name,
    source: meta.source,
    licence: meta.licence,
    isSynthetic: meta.isSynthetic,
    fileType: 'sample',
    fileName: `${meta.id}.csv`,
    rows,
    columns,
    missingMarkers: ['', 'NA', 'N/A', 'null', 'NULL', 'nan', 'NaN', '-'],
    importedAt: new Date().toISOString(),
  };
}

export function getSampleDatasetMeta(datasetId: string): SampleDatasetMeta | undefined {
  return SAMPLE_DATASETS_META.find((m) => m.id === datasetId);
}
