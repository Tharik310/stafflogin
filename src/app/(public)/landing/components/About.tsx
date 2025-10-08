'use client';

import Image from 'next/image';
import { motion } from 'framer-motion';

const About = () => {
  return (
    <section id="about" className="py-24 bg-white">
      <div className="container mx-auto grid lg:grid-cols-2 gap-16 items-center px-4">
        
        {/* Image Content - Appears on the left on large screens */}
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="flex items-center justify-center p-4"
        >
          <div className="relative w-full max-w-xl">
             {/* You can add a background shape here too if you like */}
             {/* <div className="absolute -top-8 -right-8 w-full h-full bg-gray-100 rounded-2xl transform rotate-6"></div> */}
             <Image 
              src="/Life Cycle.png" // <-- IMPORTANT: Create and replace with your workflow/lifecycle graphic
              alt="Salon Capp Workflow Diagram" 
              width={800} 
              height={450} 
              className="relative w-full h-auto rounded-2xl" 
            />
          </div>
        </motion.div>

        {/* Text Content - Appears on the right on large screens */}
        <motion.div 
          initial={{ opacity: 0, x: 50 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: true, amount: 0.5 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          className="text-center lg:text-left"
        >
          <h2 className="text-3xl font-extrabold text-gray-900 sm:text-4xl">
            About Salon Capp
          </h2>
          <p className="mt-6 text-lg text-gray-600 max-w-xl mx-auto lg:mx-0">
            Salon Capp is a cloud-based software to efficiently manage modern beauty and wellness businesses. From marketing to online appointment booking, billing to inventory, and sales summary to staff incentives, we automate it all.
          </p>
          {/* Optional: You can add a button here if you want */}
          {/* <div className="mt-8">
            <a href="#" className="text-indigo-600 font-semibold hover:underline">
              Learn More About Our Mission &rarr;
            </a>
          </div> */}
        </motion.div>

      </div>
    </section>
  );
};

export default About;