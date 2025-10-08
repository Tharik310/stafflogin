'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Heart, Zap, Shield } from 'lucide-react';
import Hero from './components/Hero';
import About from './components/About';
import Features from './components/Features';
import FAQ from './components/FAQ'; // <-- Import the new FAQ component
import CTA from './components/CTA'
// import UseCases from './components/UseCases'
export default function LandingPage() {
  return (
    <>
      {/* 1. Hero Section */}
      <Hero />

      {/* 2. About Section */}
      <About />

      {/* 3. Key Features Section */}
      <Features />
       <CTA/>
      {/* 4. FAQ / Why Choose Us Section */}
      <FAQ /> 
      
    </>
  );
}