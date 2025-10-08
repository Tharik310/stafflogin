'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Instagram, Youtube, MapPin, Phone, Mail } from 'lucide-react';

export default function Footer() {
  return (
    // ADD id="footer" HERE
    <footer id="footer" className="bg-[#f8fff2] text-gray-900 pt-20 relative overflow-hidden">
      {/* Background Wave Graphics */}
      <div className="absolute top-0 left-0 w-full h-full z-0">
        <svg className="absolute top-0 left-0 w-full opacity-50" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 320">
          <path fill="#e6f7d4" fillOpacity="1" d="M0,128L80,149.3C160,171,320,213,480,208C640,203,800,149,960,138.7C1120,128,1280,160,1360,176L1440,192L1440,0L1360,0C1280,0,1120,0,960,0C800,0,640,0,480,0C320,0,160,0,80,0L0,0Z"></path>
        </svg>
        <svg className="absolute bottom-0 left-0 w-full opacity-60" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 320">
          <path fill="#e6f7d4" fillOpacity="1" d="M0,224L80,208C160,192,320,160,480,170.7C640,181,800,235,960,240C1120,245,1280,203,1360,181.3L1440,160L1440,320L1360,320C1280,320,1120,320,960,320C800,320,640,320,480,320C320,320,160,320,80,320L0,320Z"></path>
        </svg>
      </div>

      <div className="container mx-auto px-4 relative z-10">
        {/* Main Footer Content */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12">
          
          {/* Column 1: About & Social Links */}
          <div className="space-y-6">
            <div className="-mt-5">
              <Image src="/salon-capp-logo.png" alt="SalonCapp Logo" width={150} height={150} />
            </div>
            <p className="text-sm text-gray-800 leading-relaxed">
              Saloncapp is a cloud-based software to efficiently manage modern beauty and wellness businesses. It offers powerful features to simplify operations, boost efficiency and drive higher profits.
            </p>
            <div>
              <h3 className="font-extrabold text-lg mb-4">Social Links</h3>
              <div className="w-24 h-0.5 bg-[#8bd246] mb-4"></div>
              <div className="flex space-x-4">
                <Link href="https://www.instagram.com/saloncapp_tamilversion?igsh=NHZ0azVncmNobXR2" className="p-2 border-2 border-green-400 border-dashed rounded-full text-[#8bd246] hover:bg-[#8bd246] hover:text-white transition-colors">
                  <Instagram size={20} />
                </Link>
                <Link href="http://www.youtube.com/@SalonCapp" className="p-2 border-2 border-green-400 border-dashed rounded-full text-[#8bd246] hover:bg-[#8bd246] hover:text-white transition-colors">
                  <Youtube size={20} />
                </Link>
              </div>
            </div>
          </div>

          {/* Column 2: Solutions */}
          <div className="space-y-4">
            <h3 className="font-extrabold text-xl mb-4">Solutions</h3>
            <ul className="space-y-3 text-sm">
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Hair Salon</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Beauty Salon</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Spa & Wellness</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Pet Grooming</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Tattoo Parlour</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Nails Studio</Link></li>
            </ul>
          </div>

          {/* Column 3: Company */}
          <div className="space-y-4">
            <h3 className="font-extrabold text-xl mb-4">Company</h3>
            <ul className="space-y-3 text-sm">
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Contact Us</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Terms & Condition</Link></li>
              <li><Link href="#" className="hover:text-[#8bd246] transition-colors">Privacy Policy</Link></li>
            </ul>
          </div>

          {/* Column 4: Contact Information */}
          <div className="space-y-4">
            <h3 className="font-extrabold text-xl mb-4">Contact Information</h3>
            <div className="flex items-start space-x-3 text-sm">
              <MapPin className="w-5 h-5 text-[#8bd246] mt-1 flex-shrink-0" />
              <span>Address: next to Gandhi Park<br /> opposite to Rotary Coronation Hospital,<br />Valayapettai Agraharam, Kumbakonam, Tamil Nadu 612001.</span>
            </div>
            <div className="flex items-center space-x-3 text-sm">
              <Phone className="w-5 h-5 text-[#8bd246] flex-shrink-0" />
              <span>Contact: +91 7380478047</span>
            </div>
            <div className="flex items-center space-x-3 text-sm">
              <Mail className="w-5 h-5 text-[#8bd246] flex-shrink-0" />
              <span>Email: saloncapp@gmail.com</span>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-16 py-6 border-t border-green-200 flex flex-col sm:flex-row justify-between items-center text-gray-800">
          <p className="mb-4 sm:mb-0 text-center sm:text-left">
            &copy; {new Date().getFullYear()} SalonCapp | All Rights Reserved
          </p>
          <div className="flex items-center space-x-3">
            {/* MODIFICATION: Made text black and bold */}
            <span className="text-base font-bold text-black">Powered by</span>
            <Image src="/tech logo.png" alt="Tech Vaseegrah Logo" width={300} height={68} />
          </div>
        </div>
      </div>
    </footer>
  );
}