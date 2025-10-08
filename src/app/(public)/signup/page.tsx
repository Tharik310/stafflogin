// src/app/(public)/signup/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';

function SignupForm() {
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    console.log(formData);
    // Add your signup logic here
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700">Name</label>
        <input id="name" name="name" onChange={handleChange} placeholder="Enter your full name" required className="mt-1 w-full border-gray-300 p-2 border rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700">Email</label>
        <input id="email" name="email" type="email" onChange={handleChange} placeholder="you@example.com" required className="mt-1 w-full border-gray-300 p-2 border rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
      </div>
      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700">Password</label>
        <input id="password" name="password" type="password" onChange={handleChange} placeholder="••••••••" required className="mt-1 w-full border-gray-300 p-2 border rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500" />
      </div>
      <button type="submit" className="w-full bg-indigo-600 text-white py-2.5 rounded-md hover:bg-indigo-700 font-semibold shadow-sm transition-colors">
        Create Account
      </button>
    </form>
  );
}

export default function SignupPage() {
    return (
        <div className="flex flex-col justify-center items-center py-16 sm:py-24 px-4 bg-gray-50">
            <div className="w-full max-w-md">
                <div className="text-center mb-8">
                    <h2 className="text-3xl font-extrabold text-gray-900">Create an Account</h2>
                    <p className="mt-2 text-sm text-gray-600">
                        Already have an account?{' '}
                        <Link href="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
                            Sign in
                        </Link>
                    </p>
                </div>
                <div className="bg-white p-8 shadow-2xl rounded-2xl">
                    <SignupForm />
                </div>
            </div>
        </div>
    );
}