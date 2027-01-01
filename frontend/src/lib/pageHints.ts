/** One plain sentence per page saying what it is for — shown under the page title. */
const HINTS: [path: string, bn: string, en: string][] = [
  ['/dashboard/operations/collections', 'কে কার কাছ থেকে টাকা তুলবে, তা এখানে দেখুন', 'Who collects from whom'],
  ['/dashboard/operations', 'মাঠের কাজ ও কালেকশন', 'Field work and collections'],
  ['/dashboard/customers', 'গ্রাহক যোগ করুন, খুঁজুন ও তথ্য বদলান', 'Add, find and edit customers'],
  ['/dashboard/packages', 'ইন্টারনেট প্যাকেজ ও মাসিক দাম', 'Internet plans and monthly prices'],
  ['/dashboard/billing', 'মাসের বিল তৈরি ও প্রিন্ট করুন', 'Create and print monthly bills'],
  ['/dashboard/dues', 'যাদের টাকা বাকি — এখান থেকেই পেমেন্ট নিন', 'Who still owes — take payment here'],
  ['/dashboard/payments', 'জমা হওয়া সব পেমেন্ট', 'Every payment received'],
  ['/dashboard/advance-payments', 'আগাম জমা দেওয়া টাকা', 'Money paid in advance'],
  ['/dashboard/finance', 'আয়, খরচ, অ্যাকাউন্ট ও অংশীদার', 'Income, expense, accounts and partners'],
  ['/dashboard/daily-accounts', 'আজ কত এলো, কত খরচ হলো', 'What came in and went out today'],
  ['/dashboard/monthly-accounts', 'মাসভিত্তিক হিসাব', 'Accounts month by month'],
  ['/dashboard/reports', 'ব্যবসার রিপোর্ট দেখুন ও ডাউনলোড করুন', 'View and download business reports'],
  ['/dashboard/admin/sms-logs', 'গ্রাহকদের পাঠানো মেসেজ', 'Messages sent to customers'],
  ['/dashboard/admin/users', 'কে কে সফটওয়্যার ব্যবহার করবে', 'Who can use the software'],
  ['/dashboard/admin/roles', 'কোন পদের কী করার অনুমতি', 'What each role may do'],
  ['/dashboard/admin/permissions', 'অনুমতির তালিকা', 'List of permissions'],
  ['/dashboard/admin/activity-logs', 'কে কখন কী করেছে', 'Who did what, and when'],
  ['/dashboard/admin/login-history', 'কে কখন লগইন করেছে', 'Who signed in, and when'],
  ['/dashboard/admin/settings', 'প্রতিষ্ঠানের সেটিংস ও ব্যাকআপ', 'Company settings and backup'],
  ['/dashboard/help', 'ধাপে ধাপে ব্যবহার শিখুন', 'Learn step by step'],
  ['/dashboard', 'আপনার ব্যবসার আজকের অবস্থা', 'Your business at a glance'],
];

export function pageHint(pathname: string, language: 'en' | 'bn'): string {
  const row = HINTS.find(([path]) => pathname.startsWith(path));
  return row ? row[language === 'bn' ? 1 : 2] : '';
}
