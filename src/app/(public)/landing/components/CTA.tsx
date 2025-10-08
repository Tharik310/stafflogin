'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion, AnimatePresence, useInView, Variants } from 'framer-motion';

// --- Data for Industries ---
const industries = [
  {
    name: 'Hair Salon',
    image: '/Hair Salon.png', // Replace with your image path
  },
  {
    name: 'Nail Studio',
    image: '/nail Shop.png', // Replace with your image path
  },
  {
    name: 'Spa & Wellness',
    image: '/spa2.png', // Replace with your image path
  },
  {
    name: 'Tattoo Parlor',
    image: '/tatto par.png', // Replace with your image path
  },
  {
    name: 'Pet Grooming',
    image: '/petgromming.png', // Replace with your image path
  },
];

// --- Animation Variants ---
const sectionVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: 0.5, staggerChildren: 0.2 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.6, ease: 'easeOut' },
  },
};

export default function CTA() {
  const [activeIndex, setActiveIndex] = useState(0);
  const activeIndustry = industries[activeIndex];

  const sectionRef = useRef(null);
  const isInView = useInView(sectionRef, { once: true, amount: 0.2 });

  return (
    <section id="use-cases" ref={sectionRef} className="relative bg-white py-16 sm:py-24 overflow-hidden">
      <motion.div
        className="container mx-auto px-4"
        variants={sectionVariants}
        initial="hidden"
        animate={isInView ? 'visible' : 'hidden'}
      >
        <motion.div variants={itemVariants} className="text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            Supercharge Your Business with Salon Capp
          </h2>
          <p className="mt-4 text-lg leading-6 text-gray-600">
            Login now to experience the future of salon management.
          </p>
        </motion.div>

        <div className="mt-20">
          <div className="grid grid-cols-1 gap-12 md:grid-cols-2 items-center">
            {/* Left Column: Industry List */}
            <motion.div variants={itemVariants} className="space-y-8">
              <motion.div variants={sectionVariants}>
                <motion.h3 variants={itemVariants} className="text-2xl font-bold text-gray-900">
                  Adaptable to Your Unique Business
                </motion.h3>
                <motion.p variants={itemVariants} className="mt-3 text-gray-600">
                  Salon Capp is designed for a variety of service-based industries, providing the tools you need to improve efficiency and simplify your operations.
                </motion.p>
              </motion.div>

              <div className="space-y-2">
                {industries.map((industry, index) => (
                  <div
                    key={industry.name}
                    className="relative cursor-pointer"
                    onClick={() => setActiveIndex(index)}
                  >
                    {/* === THIS IS THE UPDATED H4 WITH HOVER ANIMATION === */}
                    <motion.h4
                      className="py-4 text-lg font-semibold origin-left" // origin-left makes the scale animation start from the left
                      // Animate color based on active state (now green)
                      animate={{ color: activeIndex === index ? '#8bd246' : '#374151' }}
                      // On hover, change color to green and apply scale/shift animation
                      whileHover={{ color: '#8bd246', scale: 1.03, x: 10 }}
                      // Use a spring transition for a bouncy, natural feel
                      transition={{ type: 'spring', stiffness: 400, damping: 15 }}
                    >
                      {industry.name}
                    </motion.h4>
                    
                    <div className="absolute bottom-0 left-0 w-full h-0.5 bg-gray-200" />

                    {activeIndex === index && (
                      <motion.div
                        key={activeIndex}
                        className="absolute bottom-0 left-0 h-0.5"
                        style={{ backgroundColor: '#8bd246' }}
                        initial={{ width: '0%' }}
                        animate={{ width: '100%' }}
                        transition={{ duration: 0.6, ease: 'easeInOut' }}
                      />
                    )}
                  </div>
                ))}
              </div>
            </motion.div>

            {/* Right Column: Illustration and CTA */}
            <motion.div variants={itemVariants} className="text-center">
              <div className="relative h-80 w-full overflow-hidden rounded-lg shadow-xl border">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeIndustry.name}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    transition={{ duration: 0.4, ease: 'easeInOut' }}
                    className="absolute inset-0"
                  >
                    <Image
                      src={activeIndustry.image}
                      alt={`${activeIndustry.name} Illustration`}
                      layout="fill"
                      objectFit="cover"
                    />
                  </motion.div>
                </AnimatePresence>
              </div>
              <div className="mt-8">
                <Link
                  href="/login"
                  className="inline-block rounded-md px-10 py-3 text-lg font-semibold text-white shadow-lg transition-transform duration-200 hover:scale-105"
                  style={{ backgroundColor: '#8bd246' }}
                >
                  Login Now
                </Link>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}