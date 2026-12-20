import type { SpamSample } from '../types';

export const SPAM_SAMPLE_MESSAGES: SpamSample[] = [
  {
    id: 'promo-reward',
    label: 'Prize Alert Example',
    category: 'Promotional',
    text: 'URGENT! You have been selected for a complimentary $500 gift voucher. Reply CLAIM now or click the verification link before midnight to unlock your reward.',
  },
  {
    id: 'routine-study',
    label: 'Study Group Note',
    category: 'Routine',
    text: 'Hey, are we still meeting at the campus library around 4:30 PM to review the probability notes? Let me know if you want me to bring the printed slides.',
  },
  {
    id: 'suspicious-bank',
    label: 'Account Warning Example',
    category: 'Suspicious',
    text: 'Notice: Unusual sign-in detected on your mobile banking profile. Confirm your PIN and card digits immediately at http://verify-account-now.example to avoid suspension.',
  },
  {
    id: 'delivery-update',
    label: 'Order Update Example',
    category: 'Notification',
    text: 'Your parcel #4821 has arrived at the local distribution center and is scheduled for delivery tomorrow between 10 AM and 2 PM. No reply is needed.',
  },
];
