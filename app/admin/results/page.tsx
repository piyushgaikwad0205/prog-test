"use client"

import { useEffect, useState, Suspense } from "react"
import { useSearchParams } from "next/navigation"
import Link from "next/link"
import { ShieldAlert, CheckCircle, XCircle, Eye, Share2, Copy, Check } from "lucide-react"

interface Result {
  _id: string
  examTitle: string
  examSubject: string
  studentName: string
  studentEmail: string
  rollNumber: string
  score?: number
  maxScore?: number
  percentage?: number
  passed?: boolean
  status: string
  submittedAt?: string
  proctoring: { warnings: number; autoSubmitted?: boolean }
}

function ResultsPageInner() {
  const searchParams = useSearchParams()
  const examId = searchParams.get("examId")
  const [results, setResults] = useState<Result[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const copyShareLink = () => {
    if (!examId) return
    const url = `${window.location.origin}/exam/${examId}/results`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  useEffect(() => {
    const url = examId ? `/api/admin/results?examId=${examId}` : "/api/admin/results"
    fetch(url)
      .then((r) => r.json())
      .then((d) => { setResults(d.results || []); setLoading(false) })
  }, [examId])

  const avg = results.length
    ? Math.round(results.reduce((s, r) => s + (r.percentage || 0), 0) / results.length)
    : 0

  const passed = results.filter((r) => r.passed).length

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#2D3A4A]">
          {examId ? "Exam Results" : "All Results"}
        </h1>
        {examId && (
          <button
            onClick={copyShareLink}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              copied
                ? "bg-green-50 text-[#10B981] border border-green-200"
                : "bg-[#2D3A4A] text-white hover:bg-[#1e2a38] shadow-sm hover:shadow-md"
            }`}
          >
            {copied ? (
              <><Check size={15} /> Link Copied!</>
            ) : (
              <><Share2 size={15} /> Share Results Link</>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 gap-5 mb-6">
        {[
          { label: "Total Attempts", value: results.length, color: "text-blue-500", bg: "bg-blue-50" },
          { label: "Passed", value: passed, color: "text-green-500", bg: "bg-green-50" },
          { label: "Failed", value: results.length - passed, color: "text-red-500", bg: "bg-red-50" },
          { label: "Avg Score", value: `${avg}%`, color: "text-purple-500", bg: "bg-purple-50" },
        ].map((s) => (
          <div key={s.label} className="bg-white rounded-xl border border-gray-100 p-5">
            <div className={`w-8 h-8 ${s.bg} rounded-lg flex items-center justify-center mb-2`}>
              <span className={`text-sm font-bold ${s.color}`}>#</span>
            </div>
            <p className="text-xs text-gray-500">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-100">
        {loading ? (
          <div className="py-16 text-center text-gray-400 text-sm">Loading...</div>
        ) : (
          <table className="w-full">
            <thead>
              <tr className="border-b border-gray-100">
                {["Student", "Exam", "Score", "Percentage", "Result", "Warnings", "Submitted", "Actions"].map((h) => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wider px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.length === 0 && (
                <tr><td colSpan={8} className="text-center py-12 text-gray-400 text-sm">No results yet.</td></tr>
              )}
              {results.map((r) => (
                <tr key={r._id} className="border-b border-gray-50 hover:bg-gray-50 last:border-0">
                  <td className="px-5 py-4">
                    <p className="text-sm font-medium text-[#2D3A4A]">{r.studentName}</p>
                    <p className="text-xs text-gray-400">{r.rollNumber}</p>
                  </td>
                  <td className="px-5 py-4">
                    <p className="text-sm text-gray-700">{r.examTitle}</p>
                    <p className="text-xs text-gray-400">{r.examSubject}</p>
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">{r.score ?? "—"} / {r.maxScore ?? "—"}</td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <div className="w-16 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${(r.percentage || 0) >= 40 ? "bg-[#10B981]" : "bg-red-400"}`}
                          style={{ width: `${Math.min(r.percentage || 0, 100)}%` }}
                        />
                      </div>
                      <span className="text-sm">{r.percentage ?? "—"}%</span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    {r.passed ? (
                      <span className="flex items-center gap-1 text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full w-fit">
                        <CheckCircle size={11} /> Pass
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-xs text-red-500 bg-red-50 px-2 py-1 rounded-full w-fit">
                        <XCircle size={11} /> Fail
                      </span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`flex items-center gap-1 text-xs w-fit px-2 py-1 rounded-full ${r.proctoring.warnings > 0 ? "text-orange-600 bg-orange-50" : "text-gray-400 bg-gray-50"}`}>
                      <ShieldAlert size={11} /> {r.proctoring.warnings}
                      {r.proctoring.autoSubmitted && " (auto)"}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-500">
                    {r.submittedAt ? new Date(r.submittedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"}
                  </td>
                  <td className="px-5 py-4">
                    <Link href={`/admin/results/${r._id}`} title="View proctoring log">
                      <Eye size={15} className="text-gray-400 hover:text-blue-500" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

export default function ResultsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-gray-400">Loading...</div>}>
      <ResultsPageInner />
    </Suspense>
  )
}
