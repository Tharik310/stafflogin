'use client';
import Link from 'next/link';
import Image from 'next/image';
import { Phone } from 'lucide-react';
import { motion } from 'framer-motion';
import { MouseEvent } from 'react';

export default function Header() {
  const handleScroll = (e: MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();

    // Find our custom scrollable container from layout.tsx
    const scrollContainer = document.getElementById('main-scroll-container');
    if (!scrollContainer) return;

    // Find the specific element we want to scroll to
    const element = document.getElementById(targetId);
    if (!element) return;

    const headerOffset = 80; // Space for the sticky header

    // Calculate the final position
    const elementTop = element.getBoundingClientRect().top;
    const containerTop = scrollContainer.getBoundingClientRect().top;
    const scrollPosition = elementTop - containerTop + scrollContainer.scrollTop - headerOffset;

    // Scroll directly to that element smoothly
    scrollContainer.scrollTo({
      top: scrollPosition,
      behavior: 'smooth',
    });
  };

  return (
    <motion.header
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.5 }}
      whileHover={{ scale: 1.02, boxShadow: "0px 10px 20px rgba(0,0,0,0.1)" }}
      className="sticky top-0 z-50 bg-white/80 backdrop-blur-lg shadow-sm"
    >
      <div className="container mx-auto flex h-16 items-center justify-between px-4">
        {/* Logo */}
        <Link href="/landing" className="flex items-center">
          <motion.div whileHover={{ scale: 1.05 }}>
            <Image
              src="/salon-capp-logo.png"
              alt="Salon Capp Logo"
              width={100}
              height={30}
              className="h-auto w-auto"
            />
          </motion.div>
        </Link>

        {/* Navigation and Actions */}
        <div className="flex items-center space-x-6">
          <nav className="hidden items-center space-x-6 md:flex">
            <a href="#about" onClick={(e) => handleScroll(e, 'about')} className="text-sm font-medium text-gray-600 hover:text-[#8bd246] transition-colors">
              About me
            </a>
            <a href="#features" onClick={(e) => handleScroll(e, 'features')} className="text-sm font-medium text-gray-600 hover:text-[#8bd246] transition-colors">
              Feature
            </a>
            <a href="#use-cases" onClick={(e) => handleScroll(e, 'use-cases')} className="text-sm font-medium text-gray-600 hover:text-[#8bd246] transition-colors">
              Use Case
            </a>
            <a href="#faq" onClick={(e) => handleScroll(e, 'faq')} className="text-sm font-medium text-gray-600 hover:text-[#8bd246] transition-colors">
              Why Choose salon capp
            </a>
            <a href="#footer" onClick={(e) => handleScroll(e, 'footer')} className="text-sm font-medium text-gray-600 hover:text-[#8bd246] transition-colors">
              Contact
            </a>
          </nav>

          <div className="flex items-center space-x-4">
            <a href="tel:+91 7380478047 " className="text-gray-600 hover:text-[#8bd246] transition-colors">
              <Phone size={20} />
            </a>
            <Link
              href="/login"
              className="inline-block rounded-md px-4 py-2 text-sm font-semibold text-white shadow-md transition-transform hover:scale-105 hover:brightness-95"
              style={{ backgroundColor: '#8bd246' }}
            >
              Login
            </Link>
          </div>
        </div>
      </div>
    </motion.header>
  );
}