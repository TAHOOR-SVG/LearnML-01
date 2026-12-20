import type { SpamSample } from '../types';

export const SPAM_SAMPLE_MESSAGES: SpamSample[] = [
  {
    id: 'promo-offer',
    label: 'Promotional Offer',
    category: 'Promotional Offer',
    text: 'FLASH SALE! Enjoy 70% off weekend bundles today only. Reply SHOP to subscribe or visit http://deals-bundle.example for instant promo codes.',
  },
  {
    id: 'prize-notification',
    label: 'Prize Notification',
    category: 'Prize Notification',
    text: 'URGENT! You have won a complimentary $500 cash prize voucher. Reply CLAIM now or call 09061701461 before midnight to collect your reward.',
  },
  {
    id: 'college-announcement',
    label: 'College Announcement',
    category: 'College Announcement',
    text: 'Reminder from the Electronics & Computer Science office: project review presentations begin Friday at 10:30 AM in Lab 3. Bring your printed summary.',
  },
  {
    id: 'personal-message',
    label: 'Personal Message',
    category: 'Personal Message',
    text: 'Hey, are we still meeting at the campus library around 4:30 PM to review our probability notes? Let me know if you want me to bring extra pens.',
  },
  {
    id: 'delivery-update',
    label: 'Delivery Update',
    category: 'Delivery Update',
    text: 'Your parcel 4821 has arrived at the local distribution hub and is scheduled for delivery tomorrow between 10 AM and 2 PM. No reply is needed.',
  },
  {
    id: 'bank-notification',
    label: 'Bank Notification',
    category: 'Bank Notification',
    text: 'Alert: A card transaction of Rs. 850 was completed at Metro Books on Tuesday at 14:18. Call the number on the back of your card if you did not authorize it.',
  },
  {
    id: 'job-offer',
    label: 'Job Offer',
    category: 'Job Offer',
    text: 'Part-time remote data entry work! Earn guaranteed weekly cash bonuses from your phone with no interview. Text START now for immediate registration.',
  },
  {
    id: 'suspicious-link',
    label: 'Suspicious Link',
    category: 'Suspicious Link',
    text: 'Account notice: Unusual login detected. Verify your PIN and mobile number immediately at http://verify-account-login.example to stop account suspension.',
  },
];
