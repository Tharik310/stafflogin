'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Minus, ShieldCheck, Zap, Users } from 'lucide-react';

// --- DATA FOR YOUR FAQ & "WHY CHOOSE US" SECTIONS ---

const whyChooseUsData = {
  title: 'Why Choose SalonCapp?',
  headline: 'Manage, Automate & Thrive with a Unified Platform',
  description: 'Enhance customer satisfaction with online appointments, memberships, and loyalty programs while managing bookings, payments, and marketing—all from a single, easy-to-use platform that automates daily tasks, reduces errors, and helps grow your salon or spa business.',
};

const accordionItems = [
  {
    id: '01',
    icon: <ShieldCheck className="w-8 h-8 text-[#8bd246]" />, // <-- Changed color
    title: 'All-in-One Management',
    content: 'Handle bookings, payments, marketing, and more all from a single, easy-to-use platform.',
  },
  {
    id: '02',
    icon: <Zap className="w-8 h-8 text-[#8bd246]" />, // <-- Changed color
    title: 'Boost Efficiency & Profits',
    content: 'Automate daily tasks, reduce errors, and focus on growing your salon or spa business.',
  },
  {
    id: '03',
    icon: <Users className="w-8 h-8 text-[#8bd246]" />, // <-- Changed color
    title: 'Seamless Client Experience',
    content: 'Enhance customer satisfaction with online appointments, memberships, and loyalty programs.',
  },
];

const Accordion = () => {
  const [openId, setOpenId] = useState<string | null>(accordionItems[0].id); // Keep the first item open by default

  const toggleItem = (id: string) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <div className="w-full space-y-4">
      {accordionItems.map((item) => (
        <div key={item.id}>
          <div 
            className="flex justify-between items-center cursor-pointer py-4"
            onClick={() => toggleItem(item.id)}
          >
            <div className="flex items-center space-x-6">
              <span className="text-4xl font-light text-gray-200">{item.id}</span>
              <div className="p-3 bg-gray-100 rounded-full">{item.icon}</div>
              <h3 className="text-xl font-bold text-gray-900">{item.title}</h3>
            </div>
            {openId === item.id ? <Minus className="w-6 h-6 text-gray-500" /> : <Plus className="w-6 h-6 text-gray-500" />}
          </div>
          <AnimatePresence>
            {openId === item.id && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.3, ease: 'easeInOut' }}
                className="pl-24 overflow-hidden"
              >
                <p className="pb-4 border-b border-gray-200 text-gray-600">{item.content}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
};


export default function FAQ() {
  return (
    <section id="faq" className="py-24 bg-white">
      <div className="container mx-auto px-4">
        <div className="grid lg:grid-cols-2 gap-16 items-start">
          
          {/* Left Column: Text Content */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.5 }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="text-[#8bd246] font-bold mb-2">{whyChooseUsData.title}</h2> {/* <-- Changed color */}
            <h3 className="text-4xl font-extrabold text-gray-900 leading-tight mb-4">{whyChooseUsData.headline}</h3>
            <p className="text-gray-600 mb-6">{whyChooseUsData.description}</p>
            <div className="w-16 h-1 bg-[#8bd246] rounded-full"></div> {/* <-- Changed color */}
          </motion.div>

          {/* Right Column: Accordion */}
          <motion.div
             initial={{ opacity: 0, x: 50 }}
             whileInView={{ opacity: 1, x: 0 }}
             viewport={{ once: true, amount: 0.5 }}
             transition={{ duration: 0.6, delay: 0.2 }}
          >
            <Accordion />
          </motion.div>
        </div>
      </div>
    </section>
  );
}