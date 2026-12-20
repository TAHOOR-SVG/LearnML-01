import { loadSampleDataset } from '../../studio/datasets/sampleDatasets';
import type { DataRow } from '../../studio/types/studio';

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function rowsToCsv(columns: string[], rows: DataRow[]): string {
  const header = columns.map(escapeCsvCell).join(',');
  const body = rows.map((row) =>
    columns.map((col) => escapeCsvCell(row[col])).join(','),
  );
  return [header, ...body].join('\n');
}

const DATASET_ID_MAP: Record<string, string> = {
  'house_prices.csv': 'house-prices',
  'student_performance.csv': 'student-performance',
  'iris.csv': 'iris',
  'customer_segmentation.csv': 'customer-segmentation',
  'titanic_survival.csv': 'titanic-survival',
  'fruit_classification.csv': 'fruit-classification',
  'employee_attrition.csv': 'employee-attrition',
  'sales_prediction.csv': 'sales-prediction',
  'weather_classification.csv': 'weather-classification',
  'customer_churn.csv': 'customer-churn',
};

/**
 * Compact synthetic educational SMS spam dataset (CC0 — no real user messages).
 * Designed for genuine TF-IDF + Multinomial Naive Bayes experiments in Pyodide.
 */
const SMS_SPAM_CSV = [
  'label,message',
  'spam,"Congratulations! You won a FREE Rs 10000 voucher. Call now to claim!"',
  'spam,"URGENT! Your bank account will be suspended. Click http://verify-now.example"',
  'spam,"Claim your FREE prize ticket today! Reply WIN to 54321."',
  'spam,"Exclusive offer: 90% discount on luxury watches. Limited time only!"',
  'spam,"WINNER! Selected for instant cash reward. Send OTP to redeem."',
  'spam,"Free entry to our weekly jackpot draw! Text YES now."',
  'spam,"Lowest loan rates approved in 5 minutes! Apply at fastcash.example"',
  'spam,"You have 1 unclaimed reward waiting! Call 1800-000-000 immediately."',
  'spam,"Double your money guaranteed! Join our secret trading group today."',
  'spam,"Free mobile recharge worth Rs 500! Forward this link to 5 friends."',
  'spam,"Final notice: Update your KYC immediately or service stops tonight."',
  'spam,"Hot deal! Buy 1 get 3 free on electronics. Hurry ends midnight."',
  'spam,"Congrats dear customer, you received bonus points expiring in 2 hours."',
  'spam,"Get rich quick working 10 minutes daily from your phone. Msg JOIN."',
  'spam,"ALERT: Suspicious login detected. Reset password at fake-bank.example"',
  'spam,"You won a brand new smartphone! Pay small shipping fee to claim."',
  'spam,"Special promo: Free gym pass and cash voucher when you call now."',
  'spam,"Instant personal loan zero paperwork. Reply LOAN for approval."',
  'spam,"VIP invitation: Earn guaranteed daily income with crypto bot."',
  'spam,"Limited offer: Free cruise ticket for lucky winners. Click link."',
  'ham,"Hey, are we still meeting at the library at 4 pm today?"',
  'ham,"Please send me the Python lab notes whenever you get a chance."',
  'ham,"Mom asked if you want to have dinner at home tonight."',
  'ham,"Thanks for sharing the slides from yesterday lecture."',
  'ham,"I reached the station, waiting near platform two."',
  'ham,"Can we reschedule our project discussion to Friday morning?"',
  'ham,"Happy birthday! Hope you have a wonderful year ahead."',
  'ham,"Did you finish the linear regression exercise for homework?"',
  'ham,"I left my notebook on your desk, could you keep it safe?"',
  'ham,"Call me once you reach home safely."',
  'ham,"Our team presentation is confirmed for room 302 at 11 am."',
  'ham,"Just bought groceries, we do not need milk anymore."',
  'ham,"What time does the college bus leave tomorrow morning?"',
  'ham,"Great job on the seminar talk today, everyone liked the demo."',
  'ham,"Running 10 minutes late because of traffic near the crossing."',
  'ham,"Let me know which chapters are included in the mid-semester exam."',
  'ham,"Have a safe trip and send photos when you arrive."',
  'ham,"I checked the dataset and there are five missing rows in age."',
  'ham,"Sure, I will review your pull request after lunch."',
  'ham,"Remember to carry your student ID card for the workshop."',
  'spam,"FREE bonus cash! Deposit today and get triple credit instantly."',
  'spam,"Act now! Unbelievable discount voucher code WIN99 expires soon."',
  'spam,"Text CLAIM to win Rs 25000 shopping gift card right now."',
  'spam,"Earn Rs 5000 daily online! No experience needed. Click here."',
  'ham,"Could you bring an extra charger to the study group?"',
  'ham,"The professor uploaded the updated syllabus on the portal."',
  'ham,"See you at badminton practice this evening."',
  'ham,"Let us compare our accuracy scores after the lab session."',
].join('\n');

/**
 * Compact synthetic educational movie catalog for content-based recommendation.
 */
const MOVIES_CSV = [
  'movie_id,title,genre,year,rating,tags',
  '1,"Orbit Beyond",Sci-Fi,2021,8.6,"space exploration physics survival teamwork hope"',
  '2,"Quantum Signal",Sci-Fi,2023,8.3,"time travel science mystery space logic"',
  '3,"Red Planet Diary",Sci-Fi,2019,8.1,"mars astronaut engineering survival hope"',
  '4,"Midnight Algorithm",Thriller,2022,8.0,"coding hacker mystery cyber suspense"',
  '5,"The Last Clue",Thriller,2020,7.8,"detective crime mystery investigation twist"',
  '6,"Silent Corridor",Thriller,2018,7.6,"hospital mystery suspense detective secrets"',
  '7,"Chai & Rain",Drama,2021,8.4,"family friendship mumbai monsoon warmth"',
  '8,"Paper Boats",Drama,2019,8.2,"childhood school friendship dreams warmth"',
  '9,"Letter to Tomorrow",Drama,2023,8.5,"family hope memories music emotional"',
  '10,"Pixel Quest",Animation,2022,8.7,"adventure game friendship comedy colorful"',
  '11,"Skybound Lanterns",Animation,2020,8.3,"magic adventure family dreams colorful"',
  '12,"RoboBuddy",Animation,2024,7.9,"robot science comedy friendship school"',
  '13,"Cricket Under Lights",Sports,2021,8.2,"cricket teamwork underdog coach victory"',
  '14,"Fast Lane",Sports,2019,7.7,"racing engineering speed rivalry teamwork"',
  '15,"Mountain Sprint",Sports,2023,8.0,"running endurance coach mountain hope"',
  '16,"Campus Chaos",Comedy,2020,7.5,"college hostel friendship comedy exams"',
  '17,"The Wrong Train",Comedy,2022,7.8,"travel adventure comedy strangers friendship"',
  '18,"Baking Disaster",Comedy,2023,7.4,"cooking family comedy kitchen competition"',
  '19,"Stars Over Ladakh",Documentary,2022,8.8,"astronomy mountains nature science photography"',
  '20,"Code for Change",Documentary,2021,8.1,"technology education students impact science"',
].join('\n');

const cache = new Map<string, string>();

export function getDatasetCsvByFilename(filename: string): string | null {
  if (cache.has(filename)) {
    return cache.get(filename)!;
  }

  if (filename === 'sms_spam.csv') {
    cache.set(filename, SMS_SPAM_CSV);
    return SMS_SPAM_CSV;
  }

  if (filename === 'movies.csv') {
    cache.set(filename, MOVIES_CSV);
    return MOVIES_CSV;
  }

  const sampleId = DATASET_ID_MAP[filename];
  if (!sampleId) return null;

  try {
    const ds = loadSampleDataset(sampleId);
    const cols = ds.columns.map((c) => c.name);
    const csv = rowsToCsv(cols, ds.rows);
    cache.set(filename, csv);
    return csv;
  } catch {
    return null;
  }
}

export const PYTHON_DATASET_CATALOG = [
  { filename: 'house_prices.csv', label: 'House Prices (Synthetic)', rows: 180 },
  { filename: 'student_performance.csv', label: 'Student Performance (Synthetic)', rows: 160 },
  { filename: 'iris.csv', label: 'Iris Flowers (Synthetic Replica)', rows: 150 },
  { filename: 'customer_segmentation.csv', label: 'Customer Segmentation (Synthetic)', rows: 150 },
  { filename: 'titanic_survival.csv', label: 'Titanic Survival (Synthetic Educational)', rows: 200 },
  { filename: 'customer_churn.csv', label: 'Customer Churn (Synthetic)', rows: 180 },
  { filename: 'sms_spam.csv', label: 'SMS Spam Messages (Synthetic, 48 rows)', rows: 48 },
  { filename: 'movies.csv', label: 'Movie Catalog (Synthetic, 20 rows)', rows: 20 },
] as const;
