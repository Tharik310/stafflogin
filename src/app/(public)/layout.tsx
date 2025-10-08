// src/app/(public)/layout.tsx

import Header from './landing/components/Header';
import Footer from './landing/components/Footer';

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // Add id="main-scroll-container" to this div
    <div id="main-scroll-container" className="h-screen overflow-y-auto bg-white">
      
      <Header />
      
      <main>
        {children}
      </main>
      
      <Footer />
      
    </div>
  );
}