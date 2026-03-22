"use client"

import { useState, useEffect, useCallback, use } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { CheckCircle2, Terminal } from "lucide-react"
import { ExamHeader, ProctoringCamera } from "@/components/exam/ExamShared"
import { ProctoringWarning } from "@/components/exam/ProctoringWarning"
import { useProctoring } from "@/hooks/use-proctoring"

interface TestCase { input: string; expectedOutput: string; hidden?: boolean }
interface CodingQuestion {
  _id: string
  questionText: string
  marks: number
  difficulty?: string
  codeTemplate?: string
  testCases?: TestCase[]
  constraints?: string[]
  timeLimit?: number
  memoryLimit?: number
}
interface ExamData {
  _id: string
  title: string
  duration: number
  sections: { name: string; type: string; questionRange: string; questions: CodingQuestion[] }[]
  proctoring: { enabled: boolean; tabSwitch: boolean; fullscreenExit: boolean; faceDetection: boolean; maxWarnings: number }
}

const LANGUAGES = ["Python", "Java", "C++", "JavaScript"]

const DEFAULT_CODE: Record<string, string> = {
  Python: `class Solution:\n    def solve(self):\n        # Write your solution here\n        pass`,
  Java: `class Solution {\n    public int[] solve() {\n        // Write your solution here\n        return new int[]{};\n    }\n}`,
  "C++": `#include <vector>\nusing namespace std;\n\nclass Solution {\npublic:\n    vector<int> solve() {\n        // Write your solution here\n        return {};\n    }\n};`,
  JavaScript: `/**\n * @param {number[]} nums\n * @param {number} target\n * @return {number[]}\n */\nvar solve = function(nums, target) {\n    // Write your solution here\n};`,
}

// Syntax highlight tokens for the dark editor
function highlightPython(code: string): string { return code }

export default function CodingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const searchParams = useSearchParams()
  const attemptId = searchParams.get("attemptId")
  const router = useRouter()

  const [exam, setExam] = useState<ExamData | null>(null)
  const [timeLeft, setTimeLeft] = useState(0)
  const [currentQ, setCurrentQ] = useState(0)
  const [lang, setLang] = useState("Python")
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [activeCase, setActiveCase] = useState(0)
  const [testResults, setTestResults] = useState<Record<number, { output: string; passed: boolean } | null>>({})
  const [running, setRunning] = useState(false)
  const [activeDescTab, setActiveDescTab] = useState<"description" | "solutions" | "submissions">("description")
  const [activeWarning, setActiveWarning] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!attemptId) { router.push(`/exam/${id}`); return }
    fetch(`/api/exams/${id}`).then((r) => r.json()).then((d) => {
      setExam(d.exam)
      setTimeLeft(d.exam.duration * 60)
      // Seed default code for each question
      const section = d.exam.sections?.find((s: { type: string }) => s.type === "coding")
      if (section) {
        const initCodes: Record<string, string> = {}
        section.questions.forEach((q: CodingQuestion) => {
          initCodes[q._id] = q.codeTemplate || DEFAULT_CODE["Python"]
        })
        setCodes(initCodes)
      }
    })
  }, [id, attemptId, router])

  const handleAutoSubmit = useCallback(() => {
    if (!attemptId || !exam) return
    setSubmitting(true)
    const section = exam.sections.find((s) => s.type === "coding")
    const answers = section?.questions.map((q) => ({
      questionId: q._id,
      sectionType: "coding",
      answer: codes[q._id] ?? "",
    })) ?? []
    fetch(`/api/attempts/${attemptId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, autoSubmit: true }),
    }).then(() => router.push(`/exam/${id}/result?attemptId=${attemptId}`))
  }, [attemptId, exam, codes, id, router])

  const { state: procState, requestFullscreen } = useProctoring({
    attemptId,
    maxWarnings: exam?.proctoring?.maxWarnings ?? 3,
    enableFaceDetection: exam?.proctoring?.faceDetection ?? false,
    enableTabSwitch: exam?.proctoring?.tabSwitch ?? true,
    enableFullscreen: exam?.proctoring?.fullscreenExit ?? true,
    onAutoSubmit: handleAutoSubmit,
    onWarning: (type) => setActiveWarning(type),
  })

  useEffect(() => {
    if (exam?.proctoring?.fullscreenExit) requestFullscreen()
  }, [exam, requestFullscreen])

  useEffect(() => {
    if (!exam || timeLeft <= 0) return
    const t = setInterval(() => setTimeLeft((p) => { if (p <= 1) { clearInterval(t); handleAutoSubmit(); return 0 } return p - 1 }), 1000)
    return () => clearInterval(t)
  }, [exam, handleAutoSubmit, timeLeft])

  const handleRunCode = async () => {
    if (!exam) return
    const section = exam.sections.find((s) => s.type === "coding")
    const q = section?.questions[currentQ]
    if (!q?.testCases?.length) return
    setRunning(true)
    // Simulate run (in a real app this would call a code execution API)
    await new Promise((r) => setTimeout(r, 1200))
    const results: Record<number, { output: string; passed: boolean }> = {}
    q.testCases.forEach((tc, i) => {
      results[i] = { output: tc.expectedOutput, passed: Math.random() > 0.3 }
    })
    setTestResults(results)
    setRunning(false)
  }

  const handleSubmitCode = async () => {
    if (!attemptId || !exam) return
    setSubmitting(true)
    const section = exam.sections.find((s) => s.type === "coding")
    const answers = section?.questions.map((q) => ({
      questionId: q._id,
      sectionType: "coding",
      answer: codes[q._id] ?? "",
    })) ?? []
    await fetch(`/api/attempts/${attemptId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, autoSubmit: false, timeSpent: exam.duration * 60 - timeLeft }),
    })
    router.push(`/exam/${id}/result?attemptId=${attemptId}`)
  }

  if (!exam) return <div className="flex h-screen items-center justify-center"><div className="w-10 h-10 border-4 border-[#2D3A4A] border-t-transparent rounded-full animate-spin" /></div>

  const section = exam.sections.find((s) => s.type === "coding")
  if (!section) return <div className="flex h-screen items-center justify-center text-gray-400">No coding section found.</div>

  const questions = section.questions
  const question = questions[currentQ]
  const currentCode = codes[question?._id] ?? DEFAULT_CODE[lang]
  const testCases = question?.testCases ?? []

  const sectionTabs = exam.sections.map((s, i) => {
    const paths: Record<string, string> = { mcq: "take", truefalse: "take", descriptive: "descriptive", fillblanks: "fill-blanks", coding: "coding" }
    return { label: `${s.name} (${s.questionRange})`, path: paths[s.type] ?? "take" }
  })

  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
      <ProctoringWarning
        warningCount={procState.warnings}
        maxWarnings={exam.proctoring?.maxWarnings ?? 3}
        warningType={activeWarning}
        onDismiss={() => setActiveWarning(null)}
        autoSubmitted={procState.autoSubmitted}
      />

      <ExamHeader
        title={exam.title}
        section={section.name}
        timeLeft={timeLeft}
        studentName="Student"
        rollNo="N/A"
        onSubmit={handleSubmitCode}
        warningCount={procState.warnings}
        maxWarnings={exam.proctoring?.maxWarnings ?? 3}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Left: Description */}
        <div className="w-[360px] border-r border-gray-200 bg-white flex flex-col overflow-hidden shrink-0">
          <div className="flex border-b border-gray-200 px-4 pt-3 gap-1">
            {(["description", "solutions", "submissions"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveDescTab(tab)}
                className={`px-3 py-2 text-sm font-semibold rounded-t-lg capitalize ${activeDescTab === tab ? "bg-[#2D3A4A] text-white" : "text-gray-500 hover:text-[#2D3A4A]"}`}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </button>
            ))}
          </div>
          <div className="flex-1 overflow-y-auto p-5">
            {activeDescTab === "description" && question && (
              <>
                <div className="flex items-center gap-3 mb-4">
                  <h2 className="text-xl font-extrabold text-[#1a2535]">Question {currentQ + 1}</h2>
                  {question.difficulty && (
                    <span className={`px-2.5 py-1 text-xs font-semibold rounded-full ${question.difficulty === "easy" ? "bg-green-100 text-green-600" : question.difficulty === "medium" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-600"}`}>
                      {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
                    </span>
                  )}
                  <span className="px-2.5 py-1 bg-gray-100 text-gray-600 text-xs font-semibold rounded-full">{question.marks}M</span>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed mb-5">{question.questionText}</p>

                {testCases.filter((tc) => !tc.hidden).map((tc, i) => (
                  <div key={i} className="mb-4">
                    <p className="text-xs font-bold text-[#1a2535] uppercase tracking-wider mb-2">Example {i + 1}</p>
                    <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 font-mono text-xs text-gray-700 space-y-1">
                      <p>Input: {tc.input}</p>
                      <p>Output: {tc.expectedOutput}</p>
                    </div>
                  </div>
                ))}

                {question.constraints && question.constraints.length > 0 && (
                  <div className="mb-4">
                    <p className="text-xs font-bold text-[#1a2535] uppercase tracking-wider mb-2">Constraints</p>
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-3">
                      {question.constraints.map((c, i) => (
                        <p key={i} className="text-xs text-amber-700 font-medium">• {c}</p>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-6 text-xs text-gray-500 mt-4">
                  {question.timeLimit && <span>Time Limit: {question.timeLimit}s</span>}
                  {question.memoryLimit && <span>Memory: {question.memoryLimit} MB</span>}
                </div>
              </>
            )}
            {activeDescTab === "solutions" && (
              <div className="flex flex-col items-center justify-center h-40 text-gray-400 text-sm">Solutions visible after exam ends</div>
            )}
            {activeDescTab === "submissions" && (
              <div className="flex flex-col items-center justify-center h-40 text-gray-400 text-sm">No submissions yet</div>
            )}
          </div>
        </div>

        {/* Middle: Code Editor */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Language Tabs */}
          <div className="bg-white border-b border-gray-200 px-4 py-2 flex items-center gap-1 shrink-0">
            {LANGUAGES.map((l) => (
              <button
                key={l}
                onClick={() => setLang(l)}
                className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors ${l === lang ? "bg-[#2D3A4A] text-white" : "text-gray-500 hover:bg-gray-100"}`}
              >
                {l}
              </button>
            ))}
            <div className="ml-auto flex gap-2">
              <button
                onClick={() => setCodes((p) => ({ ...p, [question._id]: DEFAULT_CODE[lang] }))}
                className="px-3 py-1.5 text-xs font-semibold border border-gray-200 text-gray-600 rounded-lg hover:bg-gray-50"
              >
                Reset
              </button>
            </div>
          </div>

          {/* Code Area */}
          <div className="flex-1 bg-[#1e1e2e] overflow-auto">
            <div className="flex min-h-full">
              <div className="p-4 pr-2 select-none shrink-0">
                {currentCode.split("\n").map((_, i) => (
                  <div key={i} className="text-gray-600 text-sm font-mono leading-6 text-right pr-3 min-w-[32px]">{i + 1}</div>
                ))}
              </div>
              <textarea
                value={currentCode}
                onChange={(e) => setCodes((p) => ({ ...p, [question._id]: e.target.value }))}
                className="flex-1 p-4 pl-0 bg-transparent text-gray-200 font-mono text-sm leading-6 resize-none focus:outline-none"
                spellCheck={false}
              />
            </div>
          </div>

          {/* Test Cases Panel */}
          <div className="bg-white border-t border-gray-200 shrink-0" style={{ height: "210px" }}>
            <div className="flex items-center gap-2 px-4 py-2 border-b border-gray-100">
              <Terminal size={14} className="text-gray-500" />
              <span className="text-sm font-semibold text-gray-600">Test Cases</span>
              <div className="flex gap-1 ml-2">
                {testCases.filter((tc) => !tc.hidden).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveCase(i)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors ${i === activeCase ? "bg-[#2D3A4A] text-white" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                  >
                    Case {i + 1}
                  </button>
                ))}
              </div>
              {testResults[activeCase] && (
                <div className={`ml-auto flex items-center gap-1.5 ${testResults[activeCase]!.passed ? "text-[#10B981]" : "text-red-500"}`}>
                  <CheckCircle2 size={14} />
                  <span className="text-sm font-semibold">{testResults[activeCase]!.passed ? "Passed" : "Failed"}</span>
                </div>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 p-3 overflow-auto h-[calc(100%-41px)]">
              {["Input", "Expected Output", "Your Output"].map((col, ci) => (
                <div key={col}>
                  <p className="text-xs font-semibold text-gray-500 mb-1.5">{col}</p>
                  <div className={`rounded-xl p-3 font-mono text-xs min-h-[80px] ${ci === 2 && testResults[activeCase]?.passed ? "border border-[#10B981] text-[#10B981] bg-[#f0fdf4]" : "bg-gray-50 border border-gray-200 text-gray-700"}`}>
                    {ci === 0 && testCases[activeCase]?.input}
                    {ci === 1 && testCases[activeCase]?.expectedOutput}
                    {ci === 2 && (testResults[activeCase]?.output ?? "")}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Actions */}
          <div className="bg-white border-t border-gray-200 px-4 py-3 flex items-center justify-end gap-3 shrink-0">
            <button
              onClick={handleRunCode}
              disabled={running}
              className="px-6 py-2.5 border-2 border-gray-300 text-[#1a2535] text-sm font-bold rounded-xl hover:bg-gray-50 disabled:opacity-60 flex items-center gap-2"
            >
              {running ? <><div className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" /> Running...</> : "Run Code"}
            </button>
            <button
              onClick={handleSubmitCode}
              disabled={submitting}
              className="px-6 py-2.5 bg-[#2D3A4A] text-white text-sm font-bold rounded-xl hover:bg-[#1a2535] disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Code"}
            </button>
          </div>
        </div>

        {/* Right Sidebar */}
        <aside className="w-56 bg-white border-l border-gray-200 flex flex-col overflow-y-auto shrink-0">
          {/* Section nav */}
          <div className="p-3 border-b border-gray-100">
            <div className="grid grid-cols-2 gap-1.5">
              {sectionTabs.map((tab, i) => {
                const short = exam.sections[i]?.name?.slice(0, 10) ?? tab.label
                const isCoding = exam.sections[i]?.type === "coding"
                return (
                  <button
                    key={i}
                    onClick={() => router.push(`/exam/${id}/${tab.path}?attemptId=${attemptId}`)}
                    className={`px-2 py-2 text-[10px] font-semibold rounded-lg transition-colors ${isCoding ? "bg-[#2D3A4A] text-white" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                  >
                    {short}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Question Palette */}
          <div className="p-3 border-b border-gray-100">
            <div className="flex flex-wrap gap-1.5 justify-center">
              {questions.map((q, i) => (
                <button
                  key={q._id}
                  onClick={() => setCurrentQ(i)}
                  className={`w-9 h-9 rounded-full text-xs font-semibold transition-all ${i === currentQ ? "bg-[#2D3A4A] text-white ring-2 ring-offset-1 ring-[#2D3A4A]" : codes[q._id] ? "bg-[#10B981] text-white" : "bg-gray-100 text-gray-600"}`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-1 mt-2.5">
              {[["bg-[#10B981]", "Answered"], ["bg-gray-200", "Not Visited"]].map(([color, label]) => (
                <div key={label} className="flex items-center gap-1.5">
                  <span className={`w-3 h-3 rounded-sm ${color}`} />
                  <span className="text-[9px] text-gray-500">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Camera */}
          <div className="p-3 border-b border-gray-100">
            <ProctoringCamera />
          </div>

          {/* Actions */}
          <div className="p-3 space-y-2 mt-auto">
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setCurrentQ(Math.max(0, currentQ - 1))} className="py-2 border border-gray-200 text-xs font-semibold text-gray-600 rounded-lg hover:bg-gray-50">Previous</button>
              <button onClick={() => setCurrentQ(Math.min(questions.length - 1, currentQ + 1))} className="py-2 border border-gray-200 text-xs font-semibold text-gray-600 rounded-lg hover:bg-gray-50">Next</button>
            </div>
            <button
              onClick={handleSubmitCode}
              disabled={submitting}
              className="w-full py-2.5 bg-[#10B981] text-white text-xs font-bold rounded-xl hover:bg-[#059669] disabled:opacity-60"
            >
              {submitting ? "Submitting..." : `Submit ${section.name}`}
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
