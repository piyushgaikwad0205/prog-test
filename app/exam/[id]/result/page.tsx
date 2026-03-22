"use client"

import { useState, useEffect, use } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import {
  CheckCircle2, XCircle, Award, Clock, FileText, BarChart2,
  ChevronRight, BookOpen, RefreshCw, TrendingUp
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
  examId: { _id: string; title: string; totalMarks: number; passMarks: number; duration: number }
  studentName: string
  rollNumber: string
  score: number
  maxScore: number
  percentage: number
  passed: boolean
  timeSpent: number
  submittedAt: string
  sectionResults?: SectionResult[]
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
        <p className="text-2xl font-extrabold leading-none mt-0.5">{value}</p>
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
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [showResults, setShowResults] = useState(true)

  useEffect(() => {
    if (!attemptId) { router.push(`/exam/${id}`); return }
    fetch(`/api/attempts/${attemptId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.error) { setError(d.error); setLoading(false); return }
        setResult(d.attempt)
        setShowResults(d.showResults ?? true)
        setLoading(false)
      })
      .catch(() => { setError("Failed to load results"); setLoading(false) })
  }, [attemptId, id, router])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <div className="w-12 h-12 border-4 border-[#2D3A4A] border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-500 text-sm font-medium">Loading your results...</p>
      </div>
    )
  }

  if (error || !result) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <XCircle size={48} className="text-red-400" />
        <h1 className="text-xl font-bold text-gray-800">Results Not Found</h1>
        <p className="text-gray-500 text-sm">{error || "Could not load results for this attempt."}</p>
        <Link href="/" className="text-[#10B981] underline text-sm">Return Home</Link>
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
  const totalCorrect = result.answers?.filter((a) => a.correct).length ?? 0

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between sticky top-0 z-10">
        <ProcrentureLogo />
        <div className="flex items-center gap-3">
          <Link
            href={`/exam/${id}/result/analytics?attemptId=${attemptId}`}
            className="px-4 py-2 border border-[#2D3A4A] text-[#2D3A4A] text-sm font-semibold rounded-lg hover:bg-gray-50 flex items-center gap-2"
          >
            <BarChart2 size={14} />
            View Analytics
          </Link>
          <Link
            href={`/exam/${id}`}
            className="px-4 py-2 bg-[#2D3A4A] text-white text-sm font-semibold rounded-lg hover:bg-[#1a2535] flex items-center gap-2"
          >
            <RefreshCw size={14} />
            Retake Exam
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-10">
        {/* Result Hero */}
        <div className={`rounded-3xl p-8 mb-8 flex flex-col sm:flex-row items-center gap-8 ${!showResults ? "bg-blue-50 border border-blue-200" : passed ? "bg-[#f0fdf9] border border-[#10B981]/30" : "bg-red-50 border border-red-200"}`}>
          {/* Score Ring */}
          <div className="relative w-36 h-36 shrink-0">
            <svg width="144" height="144" viewBox="0 0 144 144" className="-rotate-90">
              <circle cx="72" cy="72" r={radius} fill="none" stroke={!showResults ? "#dbeafe" : passed ? "#d1fae5" : "#fecaca"} strokeWidth="10" />
              <circle
                cx="72" cy="72" r={radius} fill="none"
                stroke={!showResults ? "#3b82f6" : passed ? "#10B981" : "#ef4444"}
                strokeWidth="10"
                strokeDasharray={circumference}
                strokeDashoffset={!showResults ? 0 : dashOffset}
                strokeLinecap="round"
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className={`text-3xl font-extrabold leading-none ${!showResults ? "text-blue-500" : passed ? "text-[#10B981]" : "text-red-500"}`}>
                {!showResults ? "✓" : `${percentage}%`}
              </span>
              <span className={`text-xs font-semibold mt-0.5 ${!showResults ? "text-blue-500" : passed ? "text-[#10B981]" : "text-red-500"}`}>
                {!showResults ? "Submitted" : "Score"}
              </span>
            </div>
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-bold mb-3 ${!showResults ? "bg-blue-500 text-white" : passed ? "bg-[#10B981] text-white" : "bg-red-500 text-white"}`}>
              {!showResults ? <CheckCircle2 size={16} /> : passed ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
              {!showResults ? "Exam Successfully Submitted" : passed ? "Congratulations - You Passed!" : "You Did Not Pass"}
            </div>
            <p className="text-[#1a2535] font-semibold text-lg">{exam?.title ?? "Exam"}</p>
            <p className="text-gray-500 text-sm mb-4">Submitted {submittedAt}</p>
            {!showResults ? (
               <div className="bg-blue-100/50 border border-blue-200 rounded-xl p-4 text-sm text-blue-800 font-medium">
                  <p>Your responses have been successfully recorded. Some questions in this exam may require manual evaluation by your instructor. You will be notified once your final score is released.</p>
               </div>
            ) : (
              <div className="flex items-center gap-3 mt-4 flex-wrap justify-center sm:justify-start">
                <span className="text-sm font-semibold text-gray-700">
                  Score: <span className={`font-extrabold ${passed ? "text-[#10B981]" : "text-red-500"}`}>{result.score}/{result.maxScore}</span>
                </span>
                <span className="text-gray-300">|</span>
                <span className="text-sm font-semibold text-gray-700">Pass Mark: <span className="font-bold">{exam?.passMarks ?? "N/A"}</span></span>
              </div>
            )}
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          <StatCard 
            icon={Award} 
            label={showResults ? "Your Score" : "Status"} 
            value={showResults ? `${result.score}/${result.maxScore}` : "Submitted"} 
            color={`border-gray-200 ${!showResults ? "bg-blue-50 text-blue-600" : passed ? "bg-green-50 text-[#10B981]" : "bg-red-50 text-red-500"}`} 
          />
          <StatCard icon={TrendingUp} label="Percentage" value={showResults ? `${percentage}%` : "---"} color="border-gray-200 bg-blue-50 text-blue-600" />
          <StatCard icon={Clock} label="Time Spent" value={timeSpentDisplay} color="border-gray-200 bg-purple-50 text-purple-600" />
          <StatCard icon={FileText} label="Attempted" value={`${totalAttempted}`} color="border-gray-200 bg-amber-50 text-amber-600" />
        </div>

        {/* Section Breakdown */}
        {result.sectionResults && result.sectionResults.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-[#1a2535] mb-5 flex items-center gap-2">
              <BarChart2 size={18} className="text-gray-400" />
              {showResults ? "Section-wise Performance" : "Section-wise Summary"}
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
                        {showResults ? (
                          <>
                            <span className="text-sm font-bold text-[#1a2535]">{sec.score}/{sec.maxScore}</span>
                            <span className="ml-2 text-xs text-gray-400">{secPct}%</span>
                          </>
                        ) : (
                          <span className="text-xs font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">Attempted</span>
                        )}
                      </div>
                    </div>
                    {showResults && (
                      <div className="w-full bg-gray-100 rounded-full h-2.5">
                        <div
                          className={`h-2.5 rounded-full transition-all duration-700 ${secPct >= 70 ? "bg-[#10B981]" : secPct >= 40 ? "bg-[#F59E0B]" : "bg-red-500"}`}
                          style={{ width: `${secPct}%` }}
                        />
                      </div>
                    )}
                    <div className="flex justify-between mt-1 text-[10px] text-gray-400">
                      <span>Attempted: {sec.attempted}/{sec.total}</span>
                      {showResults && <span>Correct/Marked: {sec.correctOrMarked}</span>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Answer Review Summary */}
        {showResults && result.answers && result.answers.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-8">
            <h2 className="text-lg font-bold text-[#1a2535] mb-4 flex items-center gap-2">
              <BookOpen size={18} className="text-gray-400" />
              Answer Overview
            </h2>
            <div className="grid grid-cols-3 gap-4 mb-4">
              {[
                { label: "Total Questions", value: result.answers.length, color: "text-[#2D3A4A]" },
                { label: "Correct", value: totalCorrect, color: "text-[#10B981]" },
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

        {/* Actions */}
        <div className="flex items-center justify-center gap-4 mt-6">
          <Link
            href={`/exam/${id}`}
            className="px-6 py-3 bg-[#2D3A4A] text-white font-bold rounded-xl hover:bg-[#1a2535] flex items-center gap-2"
          >
            <RefreshCw size={16} />
            Retake Exam
          </Link>
        </div>
      </main>

      <footer className="text-center py-5 text-xs text-gray-400 border-t border-gray-100 mt-10">
        Powered by Progrentures Solution — Empower Your Growth
      </footer>
    </div>
  )
}
