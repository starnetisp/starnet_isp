'use client';

import Link from 'next/link';
import { useAppStore } from '@/store/store';

interface Guide {
  icon: string;
  color: string;
  href: string;
  title: [bn: string, en: string];
  steps: [bn: string, en: string][];
}

const GUIDES: Guide[] = [
  {
    icon: 'fa-wifi', color: 'from-purple-500 to-violet-700', href: '/dashboard/packages',
    title: ['১. আগে প্যাকেজ বানান', '1. Create your packages first'],
    steps: [
      ['মেনু থেকে "প্যাকেজ" খুলুন', 'Open "Packages" from the menu'],
      ['"যোগ করুন" বাটনে চাপ দিন', 'Press the add button'],
      ['নাম, স্পিড ও মাসিক দাম লিখে সেভ করুন', 'Enter name, speed and monthly price, then save'],
    ],
  },
  {
    icon: 'fa-user-plus', color: 'from-blue-500 to-indigo-600', href: '/dashboard/customers?new=1',
    title: ['২. গ্রাহক যোগ করুন', '2. Add a customer'],
    steps: [
      ['উপরের "+ নতুন" → "নতুন গ্রাহক" চাপুন', 'Press "+ New" → "New customer"'],
      ['নাম, ফোন ও ঠিকানা লিখুন', 'Enter name, phone and address'],
      ['প্যাকেজ বেছে সেভ করুন', 'Choose a package and save'],
    ],
  },
  {
    icon: 'fa-file-invoice-dollar', color: 'from-amber-400 to-orange-600', href: '/dashboard/billing',
    title: ['৩. মাসের বিল তৈরি করুন', '3. Create the monthly bills'],
    steps: [
      ['"ইনভয়েস" পেজ খুলুন', 'Open the "Invoices" page'],
      ['বাল্ক বিল বাটনে চাপ দিয়ে মাস বাছুন', 'Press the bulk bill button and pick the month'],
      ['সব সক্রিয় গ্রাহকের বিল একসাথে তৈরি হবে', 'Bills are made for all active customers at once'],
    ],
  },
  {
    icon: 'fa-money-bill-wave', color: 'from-emerald-500 to-emerald-700', href: '/dashboard/dues',
    title: ['৪. টাকা জমা নিন', '4. Take a payment'],
    steps: [
      ['"বকেয়া" পেজে গ্রাহক খুঁজুন', 'Find the customer on the "Dues" page'],
      ['পেমেন্ট বাটনে চাপ দিন', 'Press the payment button'],
      ['টাকা ও মাধ্যম (ক্যাশ/বিকাশ/নগদ/ব্যাংক) দিয়ে সেভ করুন', 'Enter amount and method (cash/bKash/Nagad/bank), then save'],
    ],
  },
  {
    icon: 'fa-book', color: 'from-brandRed to-red-700', href: '/dashboard/daily-accounts',
    title: ['৫. দিন শেষে হিসাব মেলান', '5. Check the accounts at day end'],
    steps: [
      ['"দৈনিক হিসাব" খুলুন', 'Open "Daily accounts"'],
      ['আজকের আয় ও খরচ মিলিয়ে দেখুন', "Compare today's income and expense"],
      ['দরকার হলে পিডিএফ ডাউনলোড করুন', 'Download a PDF if you need one'],
    ],
  },
];

const TIPS: { icon: string; text: [bn: string, en: string] }[] = [
  { icon: 'fa-magnifying-glass', text: ['উপরের খোঁজার বাটনে গ্রাহকের নাম বা ফোন লিখলেই পাবেন (কম্পিউটারে Ctrl + K)', 'Use the search button on top to find anyone by name or phone (Ctrl + K on a computer)'] },
  { icon: 'fa-text-height', text: ['লেখা ছোট লাগলে উপরের "অ" বাটনে বড় করুন', 'If text is small, use the "A" button on top to enlarge it'] },
  { icon: 'fa-language', text: ['ইংরেজি/বাংলা বদলাতে উপরের ভাষা বাটন চাপুন', 'Switch English/Bangla with the language button on top'] },
  { icon: 'fa-file-pdf', text: ['প্রায় সব তালিকায় PDF বাটন আছে', 'Almost every list has a PDF button'] },
  { icon: 'fa-mobile-screen', text: ['ব্রাউজারের মেনু থেকে "Add to Home Screen" দিলে অ্যাপের মতো চলবে', 'Use "Add to Home Screen" in your browser to run it like an app'] },
];

export default function HelpPage() {
  const language = useAppStore((s) => s.language);
  const i = language === 'bn' ? 0 : 1;

  return (
    <div className="space-y-5 fade-in">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {GUIDES.map((g) => (
          <section key={g.href} className="premium-card p-5 flex flex-col">
            <div className="flex items-center gap-3 mb-4">
              <span className={`w-11 h-11 shrink-0 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shadow-md ${g.color}`}>
                <i className={`fa-solid ${g.icon}`} />
              </span>
              <h2 className="font-black text-gray-900 dark:text-white">{g.title[i]}</h2>
            </div>
            <ol className="space-y-2.5 flex-1">
              {g.steps.map((step, n) => (
                <li key={step[1]} className="flex gap-2.5 text-sm text-gray-600 dark:text-gray-300">
                  <span className="w-5 h-5 mt-0.5 shrink-0 rounded-full bg-brandRed/10 text-brandRed text-[11px] font-black flex items-center justify-center">{n + 1}</span>
                  <span>{step[i]}</span>
                </li>
              ))}
            </ol>
            <Link href={g.href} className="btn-secondary mt-4 text-center">
              {language === 'bn' ? 'এখনই করুন' : 'Do it now'} <i className="fa-solid fa-arrow-right ml-1" />
            </Link>
          </section>
        ))}

        <section className="premium-card p-5">
          <h2 className="font-black text-gray-900 dark:text-white mb-4">
            <i className="fa-solid fa-lightbulb text-amber-500 mr-2" />
            {language === 'bn' ? 'সহজ টিপস' : 'Handy tips'}
          </h2>
          <ul className="space-y-3">
            {TIPS.map((tip) => (
              <li key={tip.icon} className="flex gap-3 text-sm text-gray-600 dark:text-gray-300">
                <i className={`fa-solid ${tip.icon} w-4 mt-1 text-center text-brandRed shrink-0`} />
                <span>{tip.text[i]}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
