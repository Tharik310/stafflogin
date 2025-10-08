'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';

// --- IMPORTANT ---
// 1. Create a folder e.g., `public/images/hero/`
// 2. Add your slider images there.
// 3. Update the paths in this array.
const sliderImages = [
  '/salon.png', // Replace with your first image
  '/hair spa.png', // Replace with your second image
  '/hairstyle.png', // Replace with your third image
  // Add as many images as you like!
];

const Hero = () => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const customGreen = '#8bd246';

  // This hook handles the automatic sliding logic
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentImageIndex((prevIndex) => (prevIndex + 1) % sliderImages.length);
    }, 5000); // Change image every 5 seconds

    return () => clearInterval(timer); // Cleanup on component unmount
  }, []);
  
  const variants = {
    enter: { opacity: 0, x: 200 },
    center: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -200 },
  };

  return (
    <section className="bg-gray-50">
      <div className="container mx-auto grid lg:grid-cols-2 gap-12 items-center px-4 pt-20 pb-24 sm:pt-24 sm:pb-32">
        {/* Text Content (No changes here) */}
        <motion.div 
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="text-center lg:text-left"
        >
          <h1 className="text-4xl font-extrabold tracking-tight text-gray-900 sm:text-5xl md:text-6xl">
            <span className="block xl:inline">Maximize Revenue,</span>
            <span style={{ color: customGreen }} className="block xl:inline"> Minimize Admin.</span>
          </h1>
          <p className="mt-6 text-lg text-gray-600 max-w-xl mx-auto lg:mx-0">
            All in One Software for Salons, Spas & Beauty Clinics. Streamline business operations, retain customers, increase revenue & profits.
          </p>
          <div className="mt-10">
            <Link href="/login" legacyBehavior>
              <motion.a
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                style={{ backgroundColor: customGreen }}
                className="inline-block cursor-pointer rounded-lg px-8 py-4 text-lg font-semibold text-white shadow-lg hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-green-400 focus:ring-offset-2 transition"
              >
                Experience The Power of Salon Capp
              </motion.a>
            </Link>
          </div>
        </motion.div>

        {/* --- IMAGE SLIDER --- */}
        <div className="relative w-full max-w-xl mx-auto h-80 sm:h-96 flex items-center justify-center">
          {/* Background shape */}
          <div className="absolute inset-0 bg-gray-200 rounded-2xl transform -rotate-6"></div>
          
          {/* Image container with overflow hidden to clip the sliding images */}
          <div className="relative w-full h-full rounded-2xl shadow-2xl bg-white overflow-hidden">
            <AnimatePresence>
              <motion.div
                key={currentImageIndex}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ x: { type: 'spring', stiffness: 300, damping: 30 }, opacity: { duration: 0.3 } }}
                className="absolute w-full h-full"
              >
                 <Image 
                  src={sliderImages[currentImageIndex]}
                  alt="Salon Capp Feature" 
                  layout="fill"
                  objectFit="cover" // Use "contain" if you want to see the whole image
                  priority={true}
                />
              </motion.div>
            </AnimatePresence>
          </div>

           {/* Navigation Dots */}
           <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex space-x-3">
              {sliderImages.map((_, index) => (
                <button
                  key={index}
                  onClick={() => setCurrentImageIndex(index)}
                  className={`w-3 h-3 rounded-full transition-colors duration-300 ${currentImageIndex === index ? 'bg-gray-800' : 'bg-gray-400 hover:bg-gray-500'}`}
                  aria-label={`Go to slide ${index + 1}`}
                />
              ))}
            </div>
        </div>
      </div>
    </section>
  );
};

export default Hero;