'use client';

import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const faqs = [
  {
    question: 'How do the Admin and Client roles differ?',
    answer: 'Admins have complete operational control over all client profiles, user privileges, projects, tasks, and system analytics. Clients only have access to their own projects, assigned tasks, and company information via their dedicated portal.',
  },
  {
    question: 'Can clients update their own tasks?',
    answer: 'Yes! Clients can update task statuses (e.g. marking deliverables as in review or done) and view progress updates directly from their client dashboard.',
  },
  {
    question: 'How secure is our client data?',
    answer: 'ClientHub employs industry-standard Better Auth session management, server-side role validation, secure cookies, and granular database query filters to guarantee strict data segregation.',
  },
  {
    question: 'Can I upload profile pictures and attachments?',
    answer: 'Yes. Profile image uploads are handled seamlessly via Cloudinary integration with automated image optimization and CDN delivery.',
  },
  {
    question: 'Is there a dark mode?',
    answer: 'Absolutely. ClientHub is crafted with first-class light and dark mode support inspired by modern macOS design principles, respecting both system preferences and manual toggles.',
  },
  {
    question: 'Can I export analytics or reports?',
    answer: 'The admin analytics dashboard aggregates live metrics including client growth, active project stages, and task status breakdowns with interactive visualization charts.',
  },
];

export function FAQ() {
  const [openIdx, setOpenIdx] = useState(null);

  const toggle = (idx) => {
    setOpenIdx(openIdx === idx ? null : idx);
  };

  return (
    <section id="faq" className="py-20 md:py-32 bg-[var(--background)]">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <h2 className="text-xs font-bold uppercase tracking-widest text-[#FF3C00] mb-3">
            Got Questions?
          </h2>
          <p className="text-3xl sm:text-4xl font-bold text-[var(--text-primary)] tracking-tight">
            Frequently Asked Questions
          </p>
          <p className="mt-4 text-base text-[var(--text-secondary)]">
            Everything you need to know about getting started with ClientHub.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIdx === idx;
            return (
              <div
                key={faq.question}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  onClick={() => toggle(idx)}
                  className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
                >
                  <span className="text-base font-semibold text-[var(--text-primary)]">
                    {faq.question}
                  </span>
                  <ChevronDown
                    className={cn(
                      'w-5 h-5 text-[var(--text-muted)] transition-transform duration-200',
                      isOpen && 'rotate-180 text-[#FF3C00]'
                    )}
                  />
                </button>
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="px-6 pb-5 pt-2 text-sm text-[var(--text-secondary)] leading-relaxed border-t border-[var(--border-light)]">
                        {faq.answer}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default FAQ;
