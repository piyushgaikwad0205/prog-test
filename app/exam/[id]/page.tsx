"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { Clock, FileText, CheckCircle, Award, User, Mail, Hash, Shield, AlertCircle } from "lucide-react"
import { ProcrentureLogo } from "@/components/exam/ExamShared"

interface ExamData {
  _id: string
  title: string
  subject: string
  class?: string
  description: string
  instructions: string[]
  duration: number
  totalMarks: number
  passMarks: number
  status: string
  sections: { name: string; questions: unknown[] }[]
  proctoring: {
    enabled: boolean
    faceDetection: boolean
    tabSwitch: boolean
    fullscreenExit: boolean
    maxWarnings: number
  }
}

async function getExam(id: string): Promise<ExamData | null> {
  try {
    const res = await fetch(`/api/exams/${id}`)
    if (!res.ok) return null
    const data = await res.json()
    return data.exam
  } catch {
    return null
  }
}

export default function ExamLoginPage({ params }: { params: Promise<{ id: string }> }) {
  const [id, setId] = useState<string>("")
  const router = useRouter()
  const [exam, setExam] = useState<ExamData | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ name: "", email: "", roll: "", agreed: false })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [fetchError, setFetchError] = useState("")

  // Resolve params then fetch exam
  useEffect(() => {
    params.then(({ id: resolvedId }) => {
      setId(resolvedId)
      getExam(resolvedId).then((e) => {
        setExam(e)
        setLoading(false)
        if (!e) setFetchError("Exam not found or has been removed.")
      })
    })
  }, [params])

  const totalQuestions = exam?.sections?.reduce((s, sec) => s + (sec.questions?.length || 0), 0) || 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const newErrors: Record<string, string> = {}
    if (!form.name.trim()) newErrors.name = "Full name is required"
    if (!form.email.trim()) newErrors.email = "Email address is required"
    if (!form.roll.trim()) newErrors.roll = "Roll number is required"
    if (!form.agreed) newErrors.agreed = "You must agree to the exam rules"
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors)
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch("/api/attempts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          examId: id,
          studentName: form.name,
          studentEmail: form.email,
          rollNumber: form.roll,
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to start exam")
      router.push(`/exam/${id}/take?attemptId=${data.attempt._id}`)
    } catch (err) {
      setErrors({ submit: (err as Error).message })
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-[#2D3A4A] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Loading exam details...</p>
        </div>
      </div>
    )
  }

  if (fetchError || !exam) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center gap-4">
        <AlertCircle size={40} className="text-red-400" />
        <h1 className="text-xl font-bold text-gray-800">Exam Not Found</h1>
        <p className="text-gray-500 text-sm">{fetchError}</p>
        <Link href="/" className="text-[#10B981] underline text-sm">Go back to home</Link>
      </div>
    )
  }

  const instructions = exam.instructions?.length
    ? exam.instructions
    : [
        "Read each question carefully before answering. All questions are compulsory.",
        "Do not refresh or close the browser during the exam. Your progress is auto-saved.",
        "You can navigate between questions using the question palette on the right.",
        'Click "Submit Exam" only when you have completed all questions.',
      ]

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <header className="bg-white border-b border-gray-200 px-8 py-4 flex items-center justify-between">
        <ProcrentureLogo />
        <button className="px-5 py-2 bg-[#2D3A4A] text-white text-sm font-semibold rounded-lg hover:bg-[#1a2535] transition-colors">
          Need Help?
        </button>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-10 grid md:grid-cols-[1fr_420px] gap-8 items-start">
        {/* Left */}
        <div className="bg-white rounded-2xl border border-gray-200 p-8">
          <div className="mb-6">
            <span className="inline-block bg-gray-100 text-gray-600 text-xs font-semibold px-3 py-1.5 rounded-full mb-4 tracking-wider uppercase">
              Online Examination
            </span>
            <h1 className="text-3xl font-extrabold text-[#1a2535] mb-2 text-balance">{exam.title}</h1>
            {exam.class && <p className="text-gray-500">{exam.class}</p>}
            {exam.description && <p className="text-gray-500 text-sm mt-1">{exam.description}</p>}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
            {[
              { icon: Clock, label: "Duration", value: `${exam.duration} Minutes`, highlight: false },
              { icon: FileText, label: "Questions", value: `${totalQuestions} Questions`, highlight: false },
              { icon: Award, label: "Total Marks", value: `${exam.totalMarks} Marks`, highlight: false },
              { icon: CheckCircle, label: "Pass Marks", value: `${exam.passMarks} Marks`, highlight: true },
            ].map(({ icon: Icon, label, value, highlight }) => (
              <div key={label} className={`border rounded-xl p-4 ${highlight ? "border-[#10B981] bg-[#f0fdf9]" : "border-gray-200"}`}>
                <Icon className={`w-5 h-5 mb-2 ${highlight ? "text-[#10B981]" : "text-gray-400"}`} />
                <p className="text-xs text-gray-500 mb-0.5">{label}</p>
                <p className={`font-bold text-sm ${highlight ? "text-[#10B981]" : "text-[#1a2535]"}`}>{value}</p>
              </div>
            ))}
          </div>

          {exam.proctoring?.enabled && (
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-xl">
              <div className="flex items-center gap-2 mb-2">
                <Shield size={16} className="text-blue-600" />
                <span className="text-sm font-semibold text-blue-700">Proctoring Enabled</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {exam.proctoring.faceDetection && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">Face Detection</span>}
                {exam.proctoring.tabSwitch && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">Tab Switch Detection</span>}
                {exam.proctoring.fullscreenExit && <span className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded-full">Fullscreen Monitoring</span>}
                <span className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded-full">Max {exam.proctoring.maxWarnings} Warnings</span>
              </div>
            </div>
          )}

          <div className="mb-8">
            <h2 className="text-lg font-bold text-[#1a2535] mb-3">About This Exam</h2>
            <p className="text-sm text-gray-500 leading-relaxed">
              {exam.description || `This examination covers the ${exam.subject} curriculum. The exam is designed to assess your understanding and problem-solving abilities.`}
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-[#1a2535] mb-4">Instructions</h2>
            <div className="space-y-3">
              {instructions.map((text, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 border border-gray-100">
                  <div className="w-6 h-6 rounded-full bg-gray-200 flex items-center justify-center text-xs font-bold text-gray-600 shrink-0">{i + 1}</div>
                  <p className="text-sm text-gray-600 leading-relaxed">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right - Form */}
        <div className="bg-white rounded-2xl border border-gray-200 p-8 sticky top-6">
          <h2 className="text-xl font-bold text-[#1a2535] mb-1">Student Registration</h2>
          <p className="text-sm text-gray-500 mb-6">Please enter your details to start the exam</p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {[
              { key: "name", label: "Full Name", icon: User, type: "text", placeholder: "Enter your full name" },
              { key: "email", label: "Email Address", icon: Mail, type: "email", placeholder: "Enter your email address" },
              { key: "roll", label: "Roll Number", icon: Hash, type: "text", placeholder: "Enter your roll number" },
            ].map(({ key, label, icon: Icon, type, placeholder }) => (
              <div key={key}>
                <label className="block text-sm font-semibold text-[#1a2535] mb-1.5">
                  {label} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Icon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={form[key as keyof typeof form] as string}
                    onChange={(e) => { setForm({ ...form, [key]: e.target.value }); setErrors({ ...errors, [key]: "" }) }}
                    className={`w-full pl-10 pr-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#2D3A4A]/20 focus:border-[#2D3A4A] transition-colors ${errors[key] ? "border-red-300 bg-red-50" : "border-gray-200"}`}
                  />
                </div>
                {errors[key] && <p className="text-xs text-red-500 mt-1">{errors[key]}</p>}
              </div>
            ))}

            <div>
              <label className="flex items-start gap-3 cursor-pointer">
                <input type="checkbox" checked={form.agreed} onChange={(e) => setForm({ ...form, agreed: e.target.checked })} className="mt-0.5 w-4 h-4 rounded border-gray-300 accent-[#2D3A4A]" />
                <span className="text-sm text-gray-600">I agree to the exam rules and guidelines</span>
              </label>
              {errors.agreed && <p className="text-xs text-red-500 mt-1">{errors.agreed}</p>}
            </div>

            {errors.submit && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-600">{errors.submit}</div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 bg-[#2D3A4A] text-white font-bold rounded-xl hover:bg-[#1a2535] transition-colors text-sm disabled:opacity-60 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  Starting Exam...
                </>
              ) : "Start Examination"}
            </button>
          </form>

          <div className="mt-5 flex items-center gap-2 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
            <Shield className="w-4 h-4 text-gray-400 shrink-0" />
            <p className="text-xs text-gray-500">Your data is secure and will only be used for examination purposes</p>
          </div>
        </div>
      </main>

      <footer className="text-center py-5 text-xs text-gray-400 border-t border-gray-100 bg-white mt-10">
        Powered by Progrentures Solution - Empower Your Growth
      </footer>
    </div>
  )
}
