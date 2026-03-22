"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Eye, EyeOff, Pencil, Trash2, Link2, BarChart2, Plus } from "lucide-react"

interface Exam {
  _id: string
  title: string
  subject: string
  class?: string
  sections: { questions: unknown[] }[]
  duration: number
  status: string
  createdAt: string
  proctoring: { enabled: boolean; maxWarnings: number }
}

export default function ExamsListPage() {
  const [exams, setExams] = useState<Exam[]>([])
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState<string | null>(null)
  const [filter, setFilter] = useState("all")

  useEffect(() => {
    fetch("/api/exams")
      .then((r) => r.json())
      .then((d) => { setExams(d.exams || []); setLoading(false) })
  }, [])

  const handleToggleStatus = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "draft" : "active"
    setExams((prev) => prev.map((e) => e._id === id ? { ...e, status: newStatus } : e))
    try {
      await fetch(`/api/exams/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      })
    } catch (error) {
      console.error("Failed to toggle status:", error)
      // Revert on error
      setExams((prev) => prev.map((e) => e._id === id ? { ...e, status: currentStatus } : e))
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this exam?")) return
    await fetch(`/api/exams/${id}`, { method: "DELETE" })
    setExams((prev) => prev.filter((e) => e._id !== id))
  }

  const handleCopy = (id: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/exam/${id}`)
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const totalQ = (e: Exam) => e.sections?.reduce((s, sec) => s + (sec.questions?.length || 0), 0) || 0

  const filtered = exams.filter((e) => filter === "all" || e.status === filter)

  const statusColor = (s: string) => {
    if (s === "active") return "bg-green-100 text-green-700"
    if (s === "draft") return "bg-yellow-100 text-yellow-700"
    return "bg-gray-100 text-gray-600"
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-[#2D3A4A]">All Exams</h1>
        <Link href="/admin/exams/create" className="flex items-center gap-2 px-4 py-2 bg-[#2D3A4A] text-white rounded-lg text-sm font-medium hover:bg-[#1e2a38]">
          <Plus size={16} /> Create Exam
        </Link>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-5">
        {["all", "active", "draft", "closed"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium capitalize transition-colors ${
              filter === f ? "bg-[#2D3A4A] text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-100 overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-gray-400 text-sm">Loading...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-gray-100">
                {["Exam Name", "Subject", "Questions", "Duration", "Proctoring", "Status", "Created", "Actions"].map((h) => (
                  <th key={h} className="text-left text-xs font-semibold text-gray-400 uppercase tracking-wider px-5 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={8} className="text-center py-12 text-gray-400 text-sm">No exams found.</td></tr>
              )}
              {filtered.map((exam) => (
                <tr key={exam._id} className="border-b border-gray-50 hover:bg-gray-50 last:border-0 transition-colors">
                  <td className="px-5 py-4">
                    <p className="font-medium text-[#2D3A4A] text-sm">{exam.title}</p>
                    {exam.class && <p className="text-xs text-gray-400">{exam.class}</p>}
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-600">{exam.subject}</td>
                  <td className="px-5 py-4 text-sm text-gray-600">{totalQ(exam)}</td>
                  <td className="px-5 py-4 text-sm text-gray-600">{exam.duration} mins</td>
                  <td className="px-5 py-4">
                    {exam.proctoring?.enabled ? (
                      <span className="text-xs text-green-600 bg-green-50 px-2 py-1 rounded-full">On · {exam.proctoring.maxWarnings}w</span>
                    ) : (
                      <span className="text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded-full">Off</span>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize ${statusColor(exam.status)}`}>{exam.status}</span>
                  </td>
                  <td className="px-5 py-4 text-sm text-gray-500">
                    {new Date(exam.createdAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-2">
                      <button onClick={() => handleToggleStatus(exam._id, exam.status)} title={exam.status === "active" ? "Unpublish" : "Publish"}>
                        {exam.status === "active" ? (
                          <Eye size={15} className="text-blue-500 hover:text-blue-700" />
                        ) : (
                          <EyeOff size={15} className="text-gray-400 hover:text-gray-600" />
                        )}
                      </button>
                      <Link href={`/admin/exams/${exam._id}/edit`}><Pencil size={15} className="text-gray-400 hover:text-[#10B981]" /></Link>
                      <button onClick={() => handleDelete(exam._id)}><Trash2 size={15} className="text-gray-400 hover:text-red-500" /></button>
                      <button onClick={() => handleCopy(exam._id)} title={copied === exam._id ? "Copied!" : "Copy link"}>
                        <Link2 size={15} className={copied === exam._id ? "text-green-500" : "text-gray-400 hover:text-gray-600"} />
                      </button>
                      <Link href={`/admin/results?examId=${exam._id}`}><BarChart2 size={15} className="text-gray-400 hover:text-purple-500" /></Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
    </div>
  )
}
