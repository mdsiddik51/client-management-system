'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/Button';

export function CTA() {
  return (
    <section className="py-20 md:py-28 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl bg-gradient-to-r from-[#FF3C00] to-[#E63500] p-8 sm:p-14 lg:p-16 text-center text-white overflow-hidden shadow-apple">
          {/* Subtle background circles */}
          <div className="absolute -top-24 -right-24 w-72 h-72 rounded-full bg-white/15 blur-2xl pointer-events-none" />
          <div className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-white/10 blur-2xl pointer-events-none" />

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="max-w-3xl mx-auto relative z-10"
          >
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight">
              Ready to elevate your client experience?
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#FFF0EA] max-w-xl mx-auto">
              Join forward-thinking agencies and teams who manage their operations with clarity, speed, and elegance.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/register">
                <Button
                  size="lg"
                  className="bg-white text-[#FF3C00] hover:bg-[#FAF6F1] font-semibold shadow-md hover:shadow-lg border-0"
                >
                  Start Free Trial
                  <ArrowRight className="w-4 h-4 ml-1.5" />
                </Button>
              </Link>
              <Link href="/login">
                <Button
                  variant="ghost"
                  size="lg"
                  className="text-white hover:bg-white/15 border border-white/30"
                >
                  Sign In to Portal
                </Button>
              </Link>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}

export default CTA;
