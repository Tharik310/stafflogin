'use client';

import { motion } from 'framer-motion';
import { CheckCircle } from 'lucide-react';
import Image from 'next/image';

// --- DATA FOR ALL 8 FEATURES ---
// This data structure is correct. Just ensure the image paths point
// to images that have their backgrounds removed.
const featuresData = [
  {
    title: 'POS & WhatsApp E-Billing',
    description: 'Our salon and spa point-of-sale is a fully integrated powerhouse. It seamlessly connects your digital catalog, appointments, and feedback, placing all data in one place. Generate reports, accept payments, and instantly send professional e-bills directly to clients via WhatsApp.',
    image: '/POS.jpg',
    altText: 'POS Billing Software Dashboard',
  },
  {
    title: 'Online Appointments & Booking',
    description: 'Reimagine your scheduling with a secure and efficient platform for both walk-in and online bookings. Our system minimizes no-shows through automated WhatsApp reminders and e-confirmations, making it the most convenient way to manage your salon’s calendar.',
    // IMPORTANT: Make sure '/Appointment2.png' is an image with a transparent background.
    image: '/Appointment3.jpg', 
    altText: 'Online Appointment Booking Calendar',
  },
  {
    title: 'Customer Relationship Management',
    description: 'Build lasting relationships with our powerful CRM. Track essential customer data, from service history and visit frequency to personal notes. Use this intelligence to personalize their experience, send targeted offers, and foster loyalty with automated birthday wishes.',
    image: '/CRM.png',
    altText: 'CRM Dashboard with Customer Profiles',
  },
  {
    title: 'Advanced User & Staff Management',
    description: 'Empower your team with a robust and secure user management system. Create distinct roles like admin, manager, or stylist, each with tailored access levels to ensure they only see what they need.',
    listItems: [
        'Role-Based Access Control',
        'Secure Onboarding with Aadhaar',
        'Login & Activity Monitoring',
        'Centralized Profile Management'
    ],
    image: '/UserManagement.jpg',
    altText: 'User and Staff Management System',
  },
  {
    title: 'Comprehensive Reports',
    description: 'Make data-driven decisions with our extensive reporting module. Gain deep insights into every aspect of your salon\'s performance with detailed, customizable, and easy-to-understand reports on sales, products, staff performance, and more.',
    image: '/Reports.jpg',
    altText: 'Dashboard showing comprehensive reports and analytics',
  },
  {
    title: 'Inventory & Stock Management',
    description: 'Take complete control of your product stock with a powerful inventory system. Add products, automate stock deduction for services, receive low-stock and expiry alerts, and make tracking waste effortless for perfect stock accuracy.',
    image: '/Inventory.jpg',
    altText: 'Inventory management system showing product stock levels',
  },
  {
    title: 'Streamlined Procurement',
    description: 'Simplify your purchasing process with an integrated procurement system. Managers can raise purchase orders which are routed through a multi-level approval workflow. Track the status of every order from "Requested" to "Received" and update inventory instantly upon delivery.',
    image: '/Procurement1.jpg',
    altText: 'Diagram of the streamlined procurement workflow',
  },
  {
    title: 'Day End Closing',
    description: 'Ensure a perfect end to every business day. Our systematic closing process provides a comprehensive summary of collections and requires staff to perform cash reconciliation. Once closed, billing is locked, and a summary report is automatically sent to the owner’s WhatsApp or email.',
    image: '/DayEnd.jpg',
    altText: 'Day End Closing Report Summary',
  },
];


export default function Features() {
  return (
    <section id="features" className="py-20 bg-white">
      <div className="container mx-auto px-4">
        {/* Section Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl lg:text-5xl font-extrabold text-gray-900 leading-tight">
            Key Features
          </h1>
          <div className="w-24 h-1.5 bg-[#8bd246] mx-auto mt-4 rounded-full"></div>
        </div>

        {/* Features List */}
        <div className="space-y-20">
          {featuresData.map((feature, index) => (
            <motion.div
              key={index}
              className={`grid lg:grid-cols-2 gap-12 lg:gap-16 items-center`}
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.7, ease: 'easeOut' }}
            >
              {/* Text Column */}
              <div className={index % 2 !== 0 ? 'lg:order-last' : ''}>
                <h2 className="text-3xl font-bold text-gray-900 mb-3">{feature.title}</h2>
                <div className="w-20 h-1 bg-[#8bd246] rounded-full mb-6"></div>
                <p className="text-gray-600 text-lg leading-relaxed mb-6">{feature.description}</p>
                
                {feature.listItems && (
                  <ul className="space-y-3">
                    {feature.listItems.map((item, i) => (
                      <li key={i} className="flex items-center text-gray-700">
                        <CheckCircle className="w-5 h-5 text-green-500 mr-3 flex-shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Image Column */}
              <div className="flex justify-center">
                <Image 
                  src={feature.image}
                  alt={feature.altText} 
                  width={600}
                  height={450}
                  // The "shadow-2xl" class has been removed from here
                  className="rounded-lg object-cover w-full max-w-lg"
                />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}