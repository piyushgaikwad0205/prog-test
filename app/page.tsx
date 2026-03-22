"use client"

import Link from "next/link"
import Image from "next/image"
import {
  BookOpen,
  Clock,
  BarChart2,
  Shield,
  ChevronRight,
  CheckCircle2,
} from "lucide-react"

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white font-sans">
      {/* Navbar */}
      <header className="border-b border-gray-200 bg-white sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 flex items-center justify-between h-16">
          <Link href="/" className="flex items-center">
            <Image src="/logo.png" alt="Progrentures Solution" width={160} height={40} priority loading="eager" className="object-contain" />
          </Link>
          <nav className="hidden md:flex items-center gap-8">
            {["Home", "Exams", "Results", "About Us", "Contact"].map((item) => (
              <Link
                key={item}
                href="#"
                className="text-sm text-gray-600 hover:text-[#2D3A4A] transition-colors font-medium"
              >
                {item}
              </Link>
            ))}
          </nav>
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="px-5 py-2 text-sm font-semibold text-[#2D3A4A] border-2 border-[#2D3A4A] rounded-md hover:bg-[#2D3A4A] hover:text-white transition-colors"
            >
              Login
            </Link>
            <Link
              href="/admin"
              className="px-5 py-2 text-sm font-semibold text-white bg-[#2D3A4A] rounded-md hover:bg-[#1a2535] transition-colors"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#f0f4f8] to-[#e8f0f7] py-20">
        <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 bg-white border border-gray-200 rounded-full px-4 py-1.5 text-xs text-gray-600 font-medium mb-6">
              <span className="w-2 h-2 bg-[#10B981] rounded-full" />
              Trusted by 10,000+ Students
            </div>
            <h1 className="text-4xl md:text-5xl font-extrabold text-[#1a2535] leading-tight mb-5 text-balance">
              Ace Your Exams with Smart Online Testing
            </h1>
            <p className="text-gray-500 text-base leading-relaxed mb-8 max-w-md">
              Take practice tests, mock exams, and skill assessments anytime, anywhere. Track your progress and improve your scores with detailed analytics.
            </p>
            <div className="flex items-center gap-4">
              <Link
                href="/admin"
                className="px-6 py-3 bg-[#2D3A4A] text-white font-semibold rounded-md hover:bg-[#1a2535] transition-colors"
              >
                Start Free Exam
              </Link>
              <Link
                href="#"
                className="px-6 py-3 border-2 border-gray-300 text-[#2D3A4A] font-semibold rounded-md hover:border-[#2D3A4A] transition-colors"
              >
                Browse Exams
              </Link>
            </div>
          </div>
          <div className="bg-white rounded-2xl shadow-lg p-6 flex flex-col items-center">
            <Image
              src="/hero-illustration.jpg"
              alt="Students taking online exam"
              width={480}
              height={300}
              loading="eager"
              priority
              className="rounded-lg object-cover w-full"
            />
            <p className="text-[#10B981] font-bold text-sm mt-4 tracking-widest uppercase">
              Digital Assessment Platform
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-[#1a2535] mb-3 text-balance">Why Choose Our Platform?</h2>
            <p className="text-gray-500">Everything you need to prepare, practice, and succeed in your examinations</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: BookOpen, title: "Diverse Exam Library", desc: "Access thousands of practice questions across multiple subjects, difficulty levels, and exam patterns." },
              { icon: Clock, title: "Timed Assessments", desc: "Experience real exam conditions with timed tests, auto-submit, and section-wise time tracking." },
              { icon: BarChart2, title: "Detailed Analytics", desc: "Get comprehensive reports with performance insights, weak areas, and improvement suggestions." },
              { icon: Shield, title: "Secure Testing", desc: "Advanced proctoring, anti-cheating measures, and secure browser mode for fair assessments." },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="border border-gray-200 rounded-xl p-6 hover:shadow-md transition-shadow">
                <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center mb-4">
                  <Icon className="w-5 h-5 text-[#2D3A4A]" />
                </div>
                <h3 className="font-bold text-[#1a2535] mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 bg-[#f8fafc]">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-14">
            <h2 className="text-3xl font-bold text-[#1a2535] mb-3">How It Works</h2>
            <p className="text-gray-500">Get started in three simple steps</p>
          </div>
          <div className="grid md:grid-cols-3 gap-10 relative">
            <div className="hidden md:block absolute top-10 left-1/6 right-1/6 h-0.5 bg-gray-200" />
            {[
              { num: "1", title: "Create Account", desc: "Sign up with your email or phone number. Complete your profile with basic details." },
              { num: "2", title: "Choose Your Exam", desc: "Browse our library and select the exam you want to take. Filter by subject or difficulty." },
              { num: "3", title: "Take Test and Improve", desc: "Complete the exam, get instant results with detailed analytics, and track your progress." },
            ].map(({ num, title, desc }) => (
              <div key={num} className="flex flex-col items-center text-center">
                <div className="w-14 h-14 bg-[#2D3A4A] rounded-full flex items-center justify-center text-white font-bold text-xl mb-5 relative z-10">
                  {num}
                </div>
                <h3 className="font-bold text-[#1a2535] text-lg mb-2">{title}</h3>
                <p className="text-sm text-gray-500 leading-relaxed max-w-xs">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 bg-[#2D3A4A]">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
          {[
            { value: "10,000+", label: "Students Registered" },
            { value: "500+", label: "Practice Exams" },
            { value: "50,000+", label: "Questions Available" },
            { value: "95%", label: "Success Rate" },
          ].map(({ value, label }) => (
            <div key={label}>
              <div className="text-4xl font-extrabold text-white mb-1">{value}</div>
              <div className="text-gray-400 text-sm">{label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 bg-white">
        <div className="max-w-2xl mx-auto px-6 text-center">
          <h2 className="text-3xl font-bold text-[#1a2535] mb-3 text-balance">Ready to Start Your Exam Journey?</h2>
          <p className="text-gray-500 mb-8">Join thousands of students who are already improving their scores</p>
          <Link
            href="/admin"
            className="inline-block px-8 py-3 bg-[#2D3A4A] text-white font-semibold rounded-md hover:bg-[#1a2535] transition-colors"
          >
            Get Started Free
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#2D3A4A] py-6">
        <div className="max-w-7xl mx-auto px-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-gray-400 text-sm">2026 Progrentures Solution. All rights reserved.</p>
          <div className="flex items-center gap-6">
            {["Privacy Policy", "Terms of Service", "Contact Us"].map((item) => (
              <Link key={item} href="#" className="text-gray-400 text-sm hover:text-white transition-colors">
                {item}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  )
}
