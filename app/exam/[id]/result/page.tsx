"use client"

import { useState, useEffect, use } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  CheckCircle2, XCircle, Award, Clock, FileText, BarChart2,
  ChevronRight, BookOpen, RefreshCw, TrendingUp,
  Home, Check, Calendar, LayoutDashboard, Mail, Bell, EyeOff
} from "lucide-react"
import { ProcrentureLogo } from "@/components/exam/ExamShared"

interface SectionResult {
  name: string
  type: string
  attempted: number
  total: number
  correctOrMarked: number
  score: number
  maxScore: number
}

interface AttemptResult {
  _id: string
  examId: { _id: string; title: string; totalMarks: number; passMarks: number; duration: number; sections?: any[] }
  studentName: string
  rollNumber: string
  score: number
  maxScore: number
  percentage: number
  passed: boolean
  timeSpent: number
  submittedAt: string
  sectionResults?: SectionResult[]
  totalQuestions?: number
  answers: { questionId: string; sectionType: string; answer: string | string[]; correct?: boolean; marks?: number }[]
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}m ${s}s`
}

function StatCard({ icon: Icon, label, value, color }: { icon: React.ElementType; label: string; value: string | number; color: string }) {
  return (
    <div className={`border rounded-2xl p-5 flex items-center gap-4 ${color}`}>
      <div className="w-12 h-12 rounded-xl bg-white/60 flex items-center justify-center shrink-0">
        <Icon className="w-6 h-6" />
      </div>
      <div>
        <p className="text-xs font-semibold opacity-70 uppercase tracking-wider">{label}</p>
        <p className="text-xl font-bold">{value}</p>
      </div>
    </div>
  )
}

export default function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const searchParams = useSearchParams()
  const attemptId = searchParams.get("attemptId")
  const router = useRouter()

  const [result, setResult] = useState<AttemptResult | null>(null)
  const [showResults, setShowResults] = useState(true)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!attemptId) {
      router.push(`/exam/${id}`)
      return
    }
    fetch(`/api/attempts/${attemptId}`)
      .then((r) => r.json())
      .then((data) => {
        setResult(data.attempt)
        setShowResults(data.showResults ?? true)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [id, attemptId, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-500 font-medium tracking-wide">Fetching your results...</p>
        </div>
      </div>
    )
  }

  if (!result) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        <div className="max-w-md w-full bg-white rounded-3xl p-8 shadow-sm border border-gray-100 text-center">
          <div className="w-16 h-16 bg-red-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <XCircle size={32} className="text-red-500" />
          </div>
          <h2 className="text-xl font-bold text-foreground mb-2">No Result Found</h2>
          <p className="text-gray-500 text-sm mb-6">We couldn't find the attempt record you're looking for.</p>
          <Link href={`/exam/${id}`} className="block w-full py-3 bg-primary text-white font-semibold rounded-xl hover:bg-accent transition-colors">
            Go Back to Exam
          </Link>
        </div>
      </div>
    )
  }

  const percentage = result.percentage ?? Math.round((result.score / result.maxScore) * 100)
  const passed = result.passed
  const exam = result.examId
  const timeSpentDisplay = result.timeSpent ? formatTime(result.timeSpent) : "N/A"
  const submittedAt = result.submittedAt ? new Date(result.submittedAt).toLocaleString() : "N/A"

  // Score ring circumference
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (percentage / 100) * circumference

  const totalAttempted = result.answers?.length ?? 0
  const totalQuestionsList = exam?.sections ? (exam.sections as any[]).flatMap((s: any) => s.questions).length : 0
  const totalQuestions = result.totalQuestions || totalQuestionsList || 0

  if (!showResults) {
    // ── NEW "HIDDEN RESULTS" UI (matches user screenshot) ──────────────────
    return (
      <div className="min-h-screen bg-[#f1f3f6] font-sans flex flex-col">
        {/* Top Navbar */}
        <header className="bg-white px-8 py-3 flex items-center justify-between border-b border-gray-100 shadow-sm">
          <div className="flex items-center gap-4">
            <ProcrentureLogo />
            <div className="h-6 w-px bg-gray-200" />
            <span className="text-foreground font-bold text-sm tracking-tight">Exam Portal</span>
          </div>
          <Link href="/" className="flex items-center gap-2 px-5 py-2 bg-primary text-white rounded-xl text-sm font-semibold hover:bg-accent transition-all shadow-md">
            <Home size={16} />
            <span>Home</span>
          </Link>
        </header>

        <main className="flex-1 flex items-center justify-center p-6">
          <div className="bg-white rounded-[40px] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] w-full max-w-[850px] overflow-hidden animate-in fade-in zoom-in duration-500">
            <div className="p-10 flex flex-col items-center text-center">
              
              {/* Success Icon Animation Wrapper */}
              <div className="relative mb-8">
                <div className="absolute inset-0 bg-blue-100 rounded-full blur-2xl opacity-40 animate-pulse" />
                <div className="relative w-28 h-28 bg-[#edf2ff] rounded-full flex items-center justify-center border-8 border-white shadow-lg">
                  <div className="absolute inset-0 rounded-full border-4 border-dashed border-blue-400/30 animate-[spin_10s_linear_infinite]" />
                  {/* Floating dots (match screenshot) */}
                  <span className="absolute top-0 right-0 w-3 h-3 bg-amber-400 rounded-full border-2 border-white shadow-sm" />
                  <span className="absolute -top-2 left-1/4 w-2 h-2 bg-emerald-400 rounded-full" />
                  <span className="absolute bottom-4 -left-2 w-2.5 h-2.5 bg-blue-400 rounded-full" />
                  <div className="w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center shadow-lg shadow-blue-200">
                    <Check size={36} className="text-white stroke-[4px]" />
                  </div>
                </div>
              </div>

              <h1 className="text-3xl font-black text-[#1a2535] mb-2 tracking-tight">Exam Submitted Successfully!</h1>
              <p className="text-gray-500 font-medium mb-8 leading-relaxed max-w-md">
                Thank you for completing the examination. Your responses have been recorded.
              </p>

              {/* Status Box */}
              <div className="w-full max-w-xl bg-[#f5f8ff] border border-blue-100 rounded-3xl p-6 mb-4 relative overflow-hidden group">
                <div className="absolute top-0 left-0 w-1.5 h-full bg-blue-500" />
                <div className="flex items-center justify-center mb-1">
                  <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0 mb-2">
                    <EyeOff size={16} className="text-blue-600" />
                  </div>
                </div>
                <h3 className="text-sm font-bold text-[#1a2535] mb-1">Results Will Be Announced Soon</h3>
                <p className="text-xs text-gray-400 font-medium">The examiner has chosen to release results at a later date. You will be notified via email once results are available.</p>
              </div>

              {/* Expected Date */}
              <div className="w-full max-w-xl bg-[#fff9ee] border border-[#ffecce] rounded-2xl py-3 px-6 mb-8 flex items-center justify-center gap-3">
                <Calendar size={18} className="text-amber-500" />
                <span className="text-sm font-bold text-amber-700">
                  Expected Result Date: {new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
                </span>
              </div>

              {/* Submission Details Bar Chart / Stats */}
              <div className="w-full max-w-2xl bg-[#f8fbff] rounded-3xl p-8 mb-8 text-left border border-gray-50 flex flex-col md:flex-row gap-8">
                
                {/* Stats Table */}
                <div className="flex-1 space-y-3.5">
                  <p className="text-[10px] font-black text-blue-500 uppercase tracking-[2px] mb-4">Submission Details</p>
                  {[
                    { label: "Exam Name", value: exam?.title, weight: "font-black" },
                    { label: "Total Questions", value: totalQuestions, weight: "font-black" },
                    { label: "Questions Attempted", value: `${totalAttempted} / ${totalQuestions}`, weight: "font-black text-blue-600" },
                    { label: "Time Taken", value: timeSpentDisplay, weight: "font-black" },
                    { label: "Submitted At", value: submittedAt, weight: "font-black" },
                  ].map((item, i) => (
                    <div key={i} className="flex justify-between items-center text-sm group">
                      <span className="text-gray-400 font-bold group-hover:text-gray-500 transition-colors">{item.label}</span>
                      <span className={`text-[#1a2535] text-right truncate max-w-[200px] ${item.weight}`}>{item.value}</span>
                    </div>
                  ))}
                </div>

                {/* Pie Chart / Visual Stat (Added as requested) */}
                <div className="w-px bg-gray-100 hidden md:block" />
                <div className="flex flex-col items-center justify-center px-4">
                   <p className="text-[10px] font-black text-gray-400 uppercase tracking-[2px] mb-4 text-center">Completion</p>
                   <div className="relative w-32 h-32">
                      <svg viewBox="0 0 36 36" className="w-full h-full transform -rotate-90">
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#edf2ff" strokeWidth="3" />
                        <circle cx="18" cy="18" r="15" fill="none" stroke="#3b82f6" strokeWidth="3"
                          strokeDasharray={`${(totalAttempted / Math.max(totalQuestions, 1)) * 100} 100`}
                          strokeLinecap="round"
                          className="transition-all duration-1000"
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span className="text-lg font-black text-[#1a2535] leading-none">{Math.round((totalAttempted / Math.max(totalQuestions, 1)) * 100)}%</span>
                        <span className="text-[8px] font-bold text-gray-400 uppercase mt-1">Attempted</span>
                      </div>
                   </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap gap-4 w-full max-w-xl justify-center">
                <Link href="/dashboard" className="flex-1 min-w-[200px] flex items-center justify-center gap-3 py-4 bg-[#344054] text-white rounded-2xl font-black text-sm hover:bg-[#1a2535] transition-all shadow-xl shadow-gray-200">
                  <LayoutDashboard size={18} />
                  Go to Dashboard
                </Link>
                <button className="flex-1 min-w-[200px] flex items-center justify-center gap-3 py-4 border-2 border-gray-100 text-[#475467] rounded-2xl font-black text-sm hover:bg-gray-50 transition-all">
                  <Mail size={18} />
                  Notify When Ready
                </button>
              </div>

            </div>
            
            {/* Footer Tip */}
            <div className="bg-[#eff4ff] py-4 px-6 flex items-center justify-center gap-3 border-t border-blue-50">
              <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center shadow-sm">
                <Bell size={16} className="text-blue-500" />
              </div>
              <p className="text-xs text-blue-600 font-bold">You will receive an email notification when your results are published. Check your inbox regularly.</p>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const totalCorrect = result.answers?.filter((a) => a.correct).length ?? 0

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
        <ProcrentureLogo />
        <div className="flex items-center gap-3">
          <Link
            href={`/exam/${id}/result/analytics?attemptId=${attemptId}`}
            className="px-4 py-2 border border-primary text-primary text-sm font-semibold rounded-lg hover:bg-gray-50 flex items-center gap-2"
          >
            <BarChart2 size={14} />
            View Analytics
          </Link>
          <Link
            href={`/exam/${id}`}
            className="px-4 py-2 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-accent flex items-center gap-2"
          >
            <RefreshCw size={14} />
            Retake Exam
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Result Hero */}
        <div className={`rounded-3xl p-8 mb-8 flex flex-col sm:flex-row items-center gap-8 ${passed ? "bg-[#f0fdf9] border border-primary/30" : "bg-red-50 border border-red-200"}`}>
          {/* Score Ring */}
          <div className="relative w-36 h-36 shrink-0">
            <svg width="144" height="144" viewBox="0 0 144 144" className="-rotate-90">
              <circle cx="72" cy="72" r={radius} fill="none" stroke={passed ? "#d1fae5" : "#fecaca"} strokeWidth="10" />
              <circle
                cx="72" cy="72" r={radius} fill="none"
                stroke={passed ? "#45505F" : "#ef4444"}
                strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl font-extrabold leading-none ${passed ? "text-primary" : "text-red-500"}`}>{percentage}%</span>
              <span className={`text-xs font-semibold mt-0.5 ${passed ? "text-primary" : "text-red-500"}`}>Score</span>
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold mb-3 ${passed ? "bg-primary text-white" : "bg-red-500 text-white"}`}>
              {passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              {passed ? "Congratulations - You Passed!" : "You Did Not Pass"}
            </div>
            <p className="text-[#1a2535] font-semibold text-lg">{exam?.title ?? "Exam"}</p>
            <p className="text-gray-500 text-sm mb-4">Submitted {submittedAt}</p>
            <div className="flex items-center gap-3 mt-4 flex-wrap justify-center sm:justify-start">
              <span className="text-sm font-semibold text-gray-700">
                Score: <span className={`font-extrabold ${passed ? "text-primary" : "text-red-500"}`}>{result.score}/{result.maxScore}</span>
              </span>
              <span className="text-gray-300">|</span>
              <span className="text-sm font-semibold text-gray-700">Pass Mark: <span className="font-bold">{exam?.passMarks ?? "N/A"}</span></span>
            </div>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <StatCard icon={Award} label="Your Score" value={`${result.score}/${result.maxScore}`} color={`border-gray-200 ${passed ? "bg-green-50 text-primary" : "bg-red-50 text-red-500"}`} />
          <StatCard icon={TrendingUp} label="Percentage" value={`${percentage}%`} color="border-gray-200 bg-blue-50 text-blue-600" />
          <StatCard icon={Clock} label="Time Spent" value={timeSpentDisplay} color="border-gray-200 bg-purple-50 text-purple-600" />
          <StatCard icon={FileText} label="Attempted" value={`${totalAttempted}`} color="border-gray-200 bg-amber-50 text-amber-600" />
        </div>

        {/* Section Breakdown */}
        {result.sectionResults && result.sectionResults.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-[#1a2535] mb-5 flex items-center gap-2">
              <BarChart2 size={18} className="text-gray-400" />
              Section-wise Performance
            </h2>
            <div className="space-y-4">
              {result.sectionResults.map((sec) => {
                const secPct = sec.maxScore > 0 ? Math.round((sec.score / sec.maxScore) * 100) : 0
                return (
                  <div key={sec.name}>
                    <div className="flex items-center justify-between mb-1.5">
                      <div>
                        <span className="text-sm font-semibold text-[#1a2535]">{sec.name}</span>
                        <span className="ml-2 text-xs text-gray-400 capitalize">({sec.type})</span>
                      </div>
                      <div className="text-right">
                        <span className="text-sm font-bold text-[#1a2535]">{sec.score}/{sec.maxScore}</span>
                        <span className="ml-2 text-xs text-gray-400">{secPct}%</span>
                      </div>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-2.5">
                      <div
                        className={`h-2.5 rounded-full transition-all duration-700 ${secPct >= 70 ? "bg-primary" : secPct >= 40 ? "bg-[#F59E0B]" : "bg-red-500"}`}
                        style={{ width: `${secPct}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-1 text-[10px] text-gray-400">
                      <span>Attempted: {sec.attempted}/{sec.total}</span>
                      <span>Correct/Marked: {sec.correctOrMarked}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Answer Review Summary */}
        {result.answers && result.answers.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-[#1a2535] mb-4 flex items-center gap-2">
              <BookOpen size={18} className="text-gray-400" />
              Answer Overview
            </h2>
            <div className="grid grid-cols-3 gap-4 mb-4">
              {[
                { label: "Total Questions", value: result.answers.length, color: "text-foreground" },
                { label: "Correct", value: totalCorrect, color: "text-primary" },
                { label: "Incorrect / Unanswered", value: result.answers.length - totalCorrect, color: "text-red-500" },
              ].map(({ label, value, color }) => (
                <div key={label} className="text-center p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <div className={`text-2xl font-extrabold ${color}`}>{value}</div>
                  <div className="text-xs text-gray-500 mt-0.5">{label}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  )
}
