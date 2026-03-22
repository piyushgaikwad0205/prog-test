"use client"

import { useState, useRef, useEffect, use } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import {
  Check, Plus, X, Trash2, Search, AlertCircle,
  FileText, CheckSquare, List, Code2, AlignLeft, Loader2
} from "lucide-react"

// ─── Types (same as create page) ─────────────────────────────────────────────

type Difficulty = "easy" | "medium" | "hard"
type QuestionType = "mcq" | "truefalse" | "descriptive" | "fillblanks" | "coding"

interface MCQQuestion {
  id: string; type: "mcq"
  questionText: string; difficulty: Difficulty; marks: number
  options: string[]; correctAnswer: string; explanation: string
}
interface TrueFalseQuestion {
  id: string; type: "truefalse"
  questionText: string; difficulty: Difficulty; marks: number
  correctAnswer: "True" | "False"; explanation: string
}
interface DescriptiveQuestion {
  id: string; type: "descriptive"
  questionText: string; difficulty: Difficulty; marks: number
  wordLimit: string; modelAnswer: string; rubric: string[]
}
interface FillBlanksQuestion {
  id: string; type: "fillblanks"
  questionText: string; difficulty: Difficulty; marks: number
  blanks: { answer: string; alsoAccept: string[] }[]
  caseInsensitive: boolean
}
interface CodingQuestion {
  id: string; type: "coding"
  questionText: string; difficulty: Difficulty; marks: number
  codeTemplate: string
  testCases: { input: string; expectedOutput: string; hidden?: boolean }[]
  constraints: string[]
  timeLimit: number
  memoryLimit: number
  scoringMode: "all" | "partial"
  driverCode?: Record<string, string>
}
type Question = MCQQuestion | TrueFalseQuestion | DescriptiveQuestion | FillBlanksQuestion | CodingQuestion

interface Step1Form {
  title: string; duration: string
  passMarks: string; totalMarks: string; instructions: string; questionsPerMin: string
}
interface Step2Form {
  startDate: string; startTime: string; endDate: string; endTime: string
  randomize: boolean; showResults: boolean; allowReview: boolean; negativeMarking: boolean
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const inputCls = "w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]/30 focus:border-[#10B981] bg-white"
const labelCls = "block text-sm font-medium text-[#2D3A4A] mb-1.5"

const DIFFICULTY_COLORS: Record<Difficulty, string> = {
  easy: "bg-green-100 text-green-700",
  medium: "bg-yellow-100 text-yellow-700",
  hard: "bg-red-100 text-red-700",
}
const TYPE_META: Record<QuestionType, { label: string; color: string; icon: React.ReactNode }> = {
  mcq:         { label: "MCQ",         color: "bg-blue-100 text-blue-700",     icon: <List size={13}/> },
  descriptive: { label: "Descriptive", color: "bg-purple-100 text-purple-700", icon: <AlignLeft size={13}/> },
  truefalse:   { label: "True/False",  color: "bg-teal-100 text-teal-700",     icon: <CheckSquare size={13}/> },
  fillblanks:  { label: "Fill Blanks", color: "bg-amber-100 text-amber-700",   icon: <FileText size={13}/> },
  coding:      { label: "Coding",      color: "bg-red-100 text-red-700",       icon: <Code2 size={13}/> },
}

// ─── Stepper ──────────────────────────────────────────────────────────────────

function Stepper({ step }: { step: number }) {
  const steps = [{ n: 1, label: "Exam Details" }, { n: 2, label: "Settings" }, { n: 3, label: "Questions" }]
  return (
    <div className="flex items-center justify-center gap-0">
      {steps.map((s, i) => (
        <div key={s.n} className="flex items-center">
          <div className="flex flex-col items-center gap-1">
            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-semibold border-2 transition-all
              ${step > s.n ? "bg-[#10B981] border-[#10B981] text-white"
                : step === s.n ? "bg-[#2D3A4A] border-[#2D3A4A] text-white"
                : "bg-white border-gray-200 text-gray-400"}`}>
              {step > s.n ? <Check size={16}/> : s.n}
            </div>
            <div className="text-center">
              <p className={`text-[10px] uppercase tracking-wide font-semibold ${step >= s.n ? "text-[#2D3A4A]" : "text-gray-400"}`}>STEP {s.n}</p>
              <p className={`text-xs font-medium ${step >= s.n ? "text-[#10B981]" : "text-gray-400"}`}>{s.label}</p>
            </div>
          </div>
          {i < steps.length - 1 && (
            <div className={`w-24 h-0.5 mx-3 mb-5 transition-colors ${step > s.n ? "bg-[#10B981]" : "bg-gray-200"}`} />
          )}
        </div>
      ))}
    </div>
  )
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button type="button" onClick={onChange}
      className={`relative w-12 h-6 rounded-full transition-colors focus:outline-none ${checked ? "bg-[#2D3A4A]" : "bg-gray-200"}`}>
      <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${checked ? "translate-x-6" : "translate-x-0"}`} />
    </button>
  )
}

// ─── Step 1 ───────────────────────────────────────────────────────────────────

function Step1({ form, setForm }: { form: Step1Form; setForm: React.Dispatch<React.SetStateAction<Step1Form>> }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-100 p-8">
      <h2 className="text-xl font-bold text-[#2D3A4A] mb-6">Basic Information</h2>
      <div className="space-y-5">
        <div>
          <label className={labelCls}>Exam Title <span className="text-red-500">*</span></label>
          <input value={form.title} onChange={e => setForm(f => ({...f, title: e.target.value}))}
            placeholder="Enter exam title..." className={inputCls} />
        </div>
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className={labelCls}>Duration (minutes) <span className="text-red-500">*</span></label>
            <input type="number" value={form.duration} onChange={e => setForm(f => ({...f, duration: e.target.value}))}
              placeholder="e.g., 60" min="1" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Questions Per Minute <span className="text-xs text-gray-400 font-normal">(Optional)</span></label>
            <input type="number" value={form.questionsPerMin} onChange={e => setForm(f => ({...f, questionsPerMin: e.target.value}))}
              placeholder="e.g., 1.5" min="0.1" step="0.1" className={inputCls} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-5">
          <div>
            <label className={labelCls}>Pass Marks <span className="text-red-500">*</span></label>
            <input type="number" value={form.passMarks} onChange={e => setForm(f => ({...f, passMarks: e.target.value}))}
              placeholder="e.g., 40" min="0" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Total Marks <span className="text-red-500">*</span></label>
            <input type="number" value={form.totalMarks} onChange={e => setForm(f => ({...f, totalMarks: e.target.value}))}
              placeholder="e.g., 100" min="1" className={inputCls} />
          </div>
        </div>
        <div>
          <label className={labelCls}>Instructions</label>
          <textarea value={form.instructions} onChange={e => setForm(f => ({...f, instructions: e.target.value}))}
            rows={4} placeholder="Enter exam instructions for students..." className={inputCls + " resize-none"} />
        </div>
      </div>
    </div>
  )
}

// ─── Step 2 ───────────────────────────────────────────────────────────────────

function Step2({ form, setForm }: { form: Step2Form; setForm: React.Dispatch<React.SetStateAction<Step2Form>> }) {
  const row = (label: string, desc: string, key: keyof Step2Form) => (
    <div className="flex items-center justify-between py-4 border-b border-gray-50 last:border-0">
      <div>
        <p className="text-sm font-medium text-[#2D3A4A]">{label}</p>
        <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
      </div>
      <Toggle checked={form[key] as boolean} onChange={() => setForm(f => ({...f, [key]: !f[key]}))} />
    </div>
  )
  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-gray-100 p-8">
        <h2 className="text-xl font-bold text-[#2D3A4A] mb-6">Schedule</h2>
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className={labelCls}>Start Date</label>
            <input type="date" value={form.startDate} onChange={e => setForm(f => ({...f, startDate: e.target.value}))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Start Time</label>
            <input type="time" value={form.startTime} onChange={e => setForm(f => ({...f, startTime: e.target.value}))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>End Date</label>
            <input type="date" value={form.endDate} onChange={e => setForm(f => ({...f, endDate: e.target.value}))} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>End Time</label>
            <input type="time" value={form.endTime} onChange={e => setForm(f => ({...f, endTime: e.target.value}))} className={inputCls} />
          </div>
        </div>
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 p-8">
        <h2 className="text-xl font-bold text-[#2D3A4A] mb-2">Exam Options</h2>
        {row("Randomize Questions", "Shuffle question order for each student", "randomize")}
        {row("Show Results", "Let students see their score immediately after", "showResults")}
        {row("Allow Review", "Let students review answers before final submission", "allowReview")}
        {row("Negative Marking", "Deduct marks for wrong answers", "negativeMarking")}
      </div>
    </div>
  )
}

// ─── Step 3 (Questions) ───────────────────────────────────────────────────────

type ModalType = QuestionType | null

function ModalShell({ title, icon, onClose, children }: {
  title: string; icon: React.ReactNode; onClose: () => void; children: React.ReactNode
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-gray-100">
          {icon}
          <h3 className="text-lg font-bold text-[#2D3A4A] flex-1">{title}</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={20}/></button>
        </div>
        <div className="overflow-y-auto flex-1 px-6 py-4">{children}</div>
      </div>
    </div>
  )
}

function ModalFooter({ note, onCancel, onSave }: { note: string; onCancel: () => void; onSave: () => void }) {
  return (
    <div className="flex items-center justify-between pt-4 border-t border-gray-100 mt-4">
      <p className="text-xs text-gray-400">{note}</p>
      <div className="flex gap-2">
        <button onClick={onCancel} className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</button>
        <button onClick={onSave} className="px-4 py-2 rounded-lg bg-[#2D3A4A] text-white text-sm font-medium hover:bg-[#1e2a38]">Save Question</button>
      </div>
    </div>
  )
}

function MCQModal({ onSave, onClose, initial }: { onSave: (q: MCQQuestion) => void; onClose: () => void; initial?: MCQQuestion }) {
  const blank = (): MCQQuestion => ({ id: Math.random().toString(36).slice(2), type: "mcq", questionText: "", difficulty: "medium", marks: 2, options: ["","","",""], correctAnswer: "", explanation: "" })
  const [q, setQ] = useState<MCQQuestion>(initial ?? blank())
  const [error, setError] = useState("")
  const save = () => {
    if (!q.questionText.trim()) return setError("Question text is required")
    if (q.options.filter(o => o.trim()).length < 2) return setError("At least 2 options required")
    if (!q.correctAnswer) return setError("Select the correct answer")
    onSave(q); onClose()
  }
  return (
    <ModalShell title={initial ? "Edit MCQ Question" : "Add MCQ Question"} icon={<div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center"><List size={18} className="text-blue-600"/></div>} onClose={onClose}>
      <div className="space-y-4">
        <div>
          <label className={labelCls}>Question Text *</label>
          <textarea value={q.questionText} onChange={e => setQ({...q, questionText: e.target.value})} rows={4} placeholder="Enter your question..." className={inputCls + " resize-none"} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className={labelCls}>Difficulty *</label>
            <select value={q.difficulty} onChange={e => setQ({...q, difficulty: e.target.value as Difficulty})} className={inputCls}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select></div>
          <div><label className={labelCls}>Marks *</label>
            <input type="number" value={q.marks} onChange={e => setQ({...q, marks: +e.target.value})} min={1} className={inputCls} /></div>
        </div>
        <div>
          <div className="flex items-center justify-between mb-2"><label className={labelCls + " mb-0"}>OPTIONS</label><span className="text-xs text-gray-400">Click a letter to mark correct</span></div>
          <div className="space-y-2">
            {q.options.map((opt, i) => (
              <div key={i} className={`flex items-center gap-3 border rounded-lg px-3 py-2 transition-colors ${q.correctAnswer === String.fromCharCode(65+i) ? "border-[#10B981] bg-green-50" : "border-gray-200"}`}>
                <button type="button" onClick={() => setQ({...q, correctAnswer: String.fromCharCode(65+i)})}
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 transition-colors ${q.correctAnswer === String.fromCharCode(65+i) ? "bg-[#10B981] text-white" : "border-2 border-gray-300 text-gray-400"}`}>
                  {q.correctAnswer === String.fromCharCode(65+i) ? <Check size={13}/> : String.fromCharCode(65+i)}
                </button>
                <input value={opt} onChange={e => { const opts = [...q.options]; opts[i] = e.target.value; setQ({...q, options: opts}) }}
                  placeholder={`Option ${String.fromCharCode(65+i)}...`} className="flex-1 text-sm bg-transparent focus:outline-none" />
              </div>
            ))}
          </div>
        </div>
        <div><label className={labelCls}>Explanation <span className="text-gray-400 font-normal">(Optional)</span></label>
          <textarea value={q.explanation} onChange={e => setQ({...q, explanation: e.target.value})} rows={2} className={inputCls + " resize-none"} /></div>
        {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle size={14}/>{error}</p>}
      </div>
      <ModalFooter note="* required" onCancel={onClose} onSave={save} />
    </ModalShell>
  )
}

function TrueFalseModal({ onSave, onClose, initial }: { onSave: (q: TrueFalseQuestion) => void; onClose: () => void; initial?: TrueFalseQuestion }) {
  const blank = (): TrueFalseQuestion => ({ id: Math.random().toString(36).slice(2), type: "truefalse", questionText: "", difficulty: "medium", marks: 1, correctAnswer: "True", explanation: "" })
  const [q, setQ] = useState<TrueFalseQuestion>(initial ?? blank())
  const [error, setError] = useState("")
  const save = () => { if (!q.questionText.trim()) return setError("Question text is required"); onSave(q); onClose() }
  return (
    <ModalShell title={initial ? "Edit True/False" : "Add True/False"} icon={<div className="w-9 h-9 rounded-lg bg-teal-50 flex items-center justify-center"><CheckSquare size={18} className="text-teal-600"/></div>} onClose={onClose}>
      <div className="space-y-4">
        <div><label className={labelCls}>Question Text *</label>
          <textarea value={q.questionText} onChange={e => setQ({...q, questionText: e.target.value})} rows={4} className={inputCls + " resize-none"} /></div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className={labelCls}>Difficulty</label>
            <select value={q.difficulty} onChange={e => setQ({...q, difficulty: e.target.value as Difficulty})} className={inputCls}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select></div>
          <div><label className={labelCls}>Marks</label>
            <input type="number" value={q.marks} onChange={e => setQ({...q, marks: +e.target.value})} min={1} className={inputCls} /></div>
        </div>
        <div>
          <label className={labelCls}>Correct Answer</label>
          <div className="flex gap-3">
            {["True","False"].map(v => (
              <button key={v} type="button" onClick={() => setQ({...q, correctAnswer: v as "True"|"False"})}
                className={`flex-1 py-2.5 rounded-lg border-2 text-sm font-semibold transition-colors ${q.correctAnswer === v ? v === "True" ? "border-[#10B981] bg-green-50 text-[#10B981]" : "border-red-400 bg-red-50 text-red-600" : "border-gray-200 text-gray-500"}`}>
                {v}
              </button>
            ))}
          </div>
        </div>
        {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle size={14}/>{error}</p>}
      </div>
      <ModalFooter note="* required" onCancel={onClose} onSave={save} />
    </ModalShell>
  )
}

function DescriptiveModal({ onSave, onClose, initial }: { onSave: (q: DescriptiveQuestion) => void; onClose: () => void; initial?: DescriptiveQuestion }) {
  const blank = (): DescriptiveQuestion => ({ id: Math.random().toString(36).slice(2), type: "descriptive", questionText: "", difficulty: "medium", marks: 5, wordLimit: "", modelAnswer: "", rubric: [] })
  const [q, setQ] = useState<DescriptiveQuestion>(initial ?? blank())
  const [error, setError] = useState("")
  const save = () => { if (!q.questionText.trim()) return setError("Question text is required"); onSave(q); onClose() }
  return (
    <ModalShell title={initial ? "Edit Descriptive" : "Add Descriptive"} icon={<div className="w-9 h-9 rounded-lg bg-purple-50 flex items-center justify-center"><AlignLeft size={18} className="text-purple-600"/></div>} onClose={onClose}>
      <div className="space-y-4">
        <div><label className={labelCls}>Question Text *</label>
          <textarea value={q.questionText} onChange={e => setQ({...q, questionText: e.target.value})} rows={4} className={inputCls + " resize-none"} /></div>
        <div className="grid grid-cols-3 gap-4">
          <div><label className={labelCls}>Difficulty</label>
            <select value={q.difficulty} onChange={e => setQ({...q, difficulty: e.target.value as Difficulty})} className={inputCls}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select></div>
          <div><label className={labelCls}>Marks</label>
            <input type="number" value={q.marks} onChange={e => setQ({...q, marks: +e.target.value})} min={1} className={inputCls} /></div>
          <div><label className={labelCls}>Word Limit</label>
            <input type="number" value={q.wordLimit} onChange={e => setQ({...q, wordLimit: e.target.value})} placeholder="0 = no limit" className={inputCls} /></div>
        </div>
        <div><label className={labelCls}>Model Answer</label>
          <textarea value={q.modelAnswer} onChange={e => setQ({...q, modelAnswer: e.target.value})} rows={3} className={inputCls + " resize-none"} /></div>
        {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle size={14}/>{error}</p>}
      </div>
      <ModalFooter note="* required" onCancel={onClose} onSave={save} />
    </ModalShell>
  )
}

function FillBlanksModal({ onSave, onClose, initial }: { onSave: (q: FillBlanksQuestion) => void; onClose: () => void; initial?: FillBlanksQuestion }) {
  const blank = (): FillBlanksQuestion => ({ id: Math.random().toString(36).slice(2), type: "fillblanks", questionText: "", difficulty: "medium", marks: 2, blanks: [{ answer: "", alsoAccept: [] }], caseInsensitive: true })
  const [q, setQ] = useState<FillBlanksQuestion>(initial ?? blank())
  const [error, setError] = useState("")
  const save = () => {
    if (!q.questionText.trim()) return setError("Question text is required")
    if (q.blanks.some(b => !b.answer.trim())) return setError("All blank answers are required")
    onSave(q); onClose()
  }
  return (
    <ModalShell title={initial ? "Edit Fill Blanks" : "Add Fill Blanks"} icon={<div className="w-9 h-9 rounded-lg bg-amber-50 flex items-center justify-center"><FileText size={18} className="text-amber-600"/></div>} onClose={onClose}>
      <div className="space-y-4">
        <div><label className={labelCls}>Question Text * <span className="text-xs text-gray-400">(use ___ for blanks)</span></label>
          <textarea value={q.questionText} onChange={e => setQ({...q, questionText: e.target.value})} rows={4} className={inputCls + " resize-none"} /></div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={labelCls + " mb-0"}>Blank Answers</label>
            <button type="button" onClick={() => setQ({...q, blanks: [...q.blanks, { answer: "", alsoAccept: [] }]})}
              className="text-xs text-[#10B981] font-medium flex items-center gap-1"><Plus size={13}/>Add Blank</button>
          </div>
          <div className="space-y-2">
            {q.blanks.map((b, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="text-xs text-gray-400 w-6">#{i+1}</span>
                <input value={b.answer} onChange={e => { const blanks = [...q.blanks]; blanks[i] = {...b, answer: e.target.value}; setQ({...q, blanks}) }}
                  placeholder="Correct answer..." className={inputCls + " flex-1"} />
                {q.blanks.length > 1 && <button type="button" onClick={() => setQ({...q, blanks: q.blanks.filter((_,j) => j !== i)})} className="text-gray-400 hover:text-red-500"><X size={15}/></button>}
              </div>
            ))}
          </div>
        </div>
        {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle size={14}/>{error}</p>}
      </div>
      <ModalFooter note="* required" onCancel={onClose} onSave={save} />
    </ModalShell>
  )
}

function CodingModal({ onSave, onClose, initial }: { onSave: (q: CodingQuestion) => void; onClose: () => void; initial?: CodingQuestion }) {
  const blank = (): CodingQuestion => ({
    id: Math.random().toString(36).slice(2), type: "coding",
    questionText: "", difficulty: "medium", marks: 10,
    codeTemplate: "# Write your solution here\n",
    testCases: [{ input: "", expectedOutput: "", hidden: false }],
    constraints: [], timeLimit: 5, memoryLimit: 128, scoringMode: "partial",
    driverCode: {
      python: "# Driver code for Python\nimport sys\n# Student code is prepended\nif __name__ == \"__main__\":\n    line = sys.stdin.read().strip()\n    nums = eval(line) if line else []\n    sol = Solution()\n    print(sol.sortArrayByParity(nums))",
      javascript: "// Driver code for JavaScript\nconst fs = require('fs');\n// Student code is prepended\nconst input = fs.readFileSync(0, 'utf8').trim();\nconst nums = JSON.parse(input);\nconst sol = new Solution();\nconsole.log(JSON.stringify(sol.sortArrayByParity(nums)));"
    }
  })
  const [q, setQ] = useState<CodingQuestion>(initial ?? blank())
  const [error, setError] = useState("")
  const [newConstraint, setNewConstraint] = useState("")
  const [selectedLang, setSelectedLang] = useState("python")

  const save = () => {
    if (!q.questionText.trim()) return setError("Question text is required")
    if (q.testCases.length === 0) return setError("Add at least one test case")
    if (q.testCases.some(tc => !tc.expectedOutput.trim())) return setError("All test cases need an expected output")
    onSave(q); onClose()
  }

  const addTestCase = () => setQ({ ...q, testCases: [...q.testCases, { input: "", expectedOutput: "", hidden: false }] })
  const removeTestCase = (i: number) => setQ({ ...q, testCases: q.testCases.filter((_, j) => j !== i) })
  const updateTestCase = (i: number, field: string, value: unknown) => {
    const t = [...q.testCases]; t[i] = { ...t[i], [field]: value }; setQ({ ...q, testCases: t })
  }

  const addConstraint = () => {
    if (!newConstraint.trim()) return
    setQ({ ...q, constraints: [...q.constraints, newConstraint.trim()] })
    setNewConstraint("")
  }

  return (
    <ModalShell title={initial ? "Edit Coding Question" : "Add Coding Question"} icon={<div className="w-9 h-9 rounded-lg bg-red-50 flex items-center justify-center"><Code2 size={18} className="text-red-600"/></div>} onClose={onClose}>
      <div className="space-y-5">
        {/* Question Text */}
        <div>
          <label className={labelCls}>Problem Statement *</label>
          <textarea value={q.questionText} onChange={e => setQ({...q, questionText: e.target.value})} rows={5}
            placeholder="Describe the problem, include examples in the text..."
            className={inputCls + " resize-none"} />
        </div>

        {/* Difficulty + Marks + Scoring */}
        <div className="grid grid-cols-3 gap-3">
          <div><label className={labelCls}>Difficulty</label>
            <select value={q.difficulty} onChange={e => setQ({...q, difficulty: e.target.value as Difficulty})} className={inputCls}>
              <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
            </select>
          </div>
          <div><label className={labelCls}>Marks</label>
            <input type="number" value={q.marks} onChange={e => setQ({...q, marks: +e.target.value})} min={1} className={inputCls} />
          </div>
          <div><label className={labelCls}>Scoring</label>
            <select value={q.scoringMode} onChange={e => setQ({...q, scoringMode: e.target.value as "all" | "partial"})} className={inputCls}>
              <option value="partial">Partial (per test case)</option>
              <option value="all">All-or-Nothing</option>
            </select>
          </div>
        </div>

        {/* Time + Memory */}
        <div className="grid grid-cols-2 gap-3">
          <div><label className={labelCls}>Time Limit (seconds)</label>
            <input type="number" value={q.timeLimit} onChange={e => setQ({...q, timeLimit: +e.target.value})} min={1} max={30} className={inputCls} />
          </div>
          <div><label className={labelCls}>Memory Limit (MB)</label>
            <input type="number" value={q.memoryLimit} onChange={e => setQ({...q, memoryLimit: +e.target.value})} min={32} max={512} className={inputCls} />
          </div>
        </div>

        {/* Driver Code (Hidden from student) */}
        <div>
          <label className={labelCls}>Driver Code <span className="text-xs text-gray-400">(Harness to call student function)</span></label>
          <div className="flex gap-2 mb-2">
            {['python', 'javascript'].map(l => (
              <button key={l} type="button" 
                onClick={() => setSelectedLang(l)}
                className={`px-3 py-1 text-xs rounded-md border ${selectedLang === l ? 'bg-[#2D3A4A] text-white' : 'bg-white text-gray-500 hover:bg-gray-50'}`}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <textarea 
            value={q.driverCode?.[selectedLang] || ""} 
            onChange={e => setQ({
              ...q, 
              driverCode: { ...(q.driverCode || {}), [selectedLang]: e.target.value }
            })} 
            rows={6}
            placeholder={`Enter ${selectedLang} driver code...`} 
            className={inputCls + " resize-none font-mono text-[11px] bg-gray-50"} />
        </div>

        {/* Constraints */}
        <div>
          <label className={labelCls}>Constraints</label>
          <div className="flex gap-2 mb-2">
            <input value={newConstraint} onChange={e => setNewConstraint(e.target.value)}
              onKeyDown={e => e.key === "Enter" && addConstraint()}
              placeholder="e.g. 1 ≤ n ≤ 10^5" className={inputCls + " flex-1"} />
            <button type="button" onClick={addConstraint}
              className="px-3 py-2 bg-[#2D3A4A] text-white text-xs font-semibold rounded-lg hover:bg-[#1e2a38]">Add</button>
          </div>
          {q.constraints.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {q.constraints.map((c, i) => (
                <span key={i} className="flex items-center gap-1 px-2 py-1 bg-amber-50 text-amber-700 text-xs rounded-full border border-amber-200">
                  {c}
                  <button onClick={() => setQ({...q, constraints: q.constraints.filter((_,j) => j !== i)})} className="hover:text-red-500"><X size={10}/></button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Test Cases */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className={labelCls + " mb-0"}>Test Cases</label>
            <button type="button" onClick={addTestCase}
              className="text-xs text-[#10B981] font-semibold flex items-center gap-1 hover:text-[#059669]"><Plus size={13}/>Add Case</button>
          </div>
          <div className="space-y-3">
            {q.testCases.map((tc, i) => (
              <div key={i} className="border border-gray-200 rounded-xl p-3 bg-gray-50">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-gray-500">Case {i + 1}</span>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input type="checkbox" checked={!!tc.hidden}
                        onChange={e => updateTestCase(i, "hidden", e.target.checked)}
                        className="w-3.5 h-3.5 accent-[#2D3A4A]" />
                      <span className="text-xs text-gray-500">Hidden (grading only)</span>
                    </label>
                    {q.testCases.length > 1 && (
                      <button onClick={() => removeTestCase(i)} className="text-gray-400 hover:text-red-500"><X size={14}/></button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Input (stdin)</p>
                    <textarea value={tc.input} onChange={e => updateTestCase(i, "input", e.target.value)}
                      rows={3} placeholder="Input values..." className={inputCls + " font-mono text-xs resize-none"} />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold text-gray-400 uppercase mb-1">Expected Output</p>
                    <textarea value={tc.expectedOutput} onChange={e => updateTestCase(i, "expectedOutput", e.target.value)}
                      rows={3} placeholder="Expected output..." className={inputCls + " font-mono text-xs resize-none"} />
                  </div>
                </div>
                {tc.hidden && (
                  <p className="text-[10px] text-amber-600 mt-1.5">⚠ Hidden — students won't see this input/output, only pass/fail</p>
                )}
              </div>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-500 flex items-center gap-1"><AlertCircle size={14}/>{error}</p>}
      </div>
      <ModalFooter note="* required" onCancel={onClose} onSave={save} />
    </ModalShell>
  )
}

// ─── Step 3 Component ─────────────────────────────────────────────────────────

function Step3({ questions, setQuestions }: { questions: Question[]; setQuestions: React.Dispatch<React.SetStateAction<Question[]>> }) {
  const [modal, setModal] = useState<ModalType>(null)
  const [editQ, setEditQ] = useState<Question | null>(null)
  const [search, setSearch] = useState("")

  const saveQuestion = (q: Question) => {
    setQuestions(prev => {
      const idx = prev.findIndex(p => p.id === q.id)
      if (idx >= 0) { const next = [...prev]; next[idx] = q; return next }
      return [...prev, q]
    })
  }

  const totalMarks = questions.reduce((s, q) => s + q.marks, 0)
  const filtered = questions.filter(q => q.questionText.toLowerCase().includes(search.toLowerCase()))

  const addBtns: { type: QuestionType; label: string }[] = [
    { type: "mcq", label: "MCQ" }, { type: "truefalse", label: "True/False" },
    { type: "descriptive", label: "Descriptive" }, { type: "fillblanks", label: "Fill Blanks" },
    { type: "coding", label: "Coding" },
  ]

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-[#2D3A4A]">Questions</h2>
            <p className="text-xs text-gray-400 mt-0.5">{questions.length} questions · {totalMarks} total marks</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {addBtns.map(b => (
              <button key={b.type} onClick={() => { setEditQ(null); setModal(b.type) }}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#F5F6FA] text-[#2D3A4A] hover:bg-[#e8eaf0] transition-colors border border-gray-200">
                <Plus size={12}/>{b.label}
              </button>
            ))}
          </div>
        </div>
        <div className="relative mb-4">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"/>
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search questions..."
            className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#10B981]/30" />
        </div>
        {filtered.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-sm border-2 border-dashed border-gray-200 rounded-xl">
            {questions.length === 0 ? "No questions yet. Add your first question above." : "No questions match your search."}
          </div>
        ) : (
          <div className="space-y-2 overflow-y-auto max-h-[50vh] pr-1">
            {filtered.map((q, idx) => {
              const meta = TYPE_META[q.type]
              return (
                <div key={q.id} className="flex items-start gap-4 p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors group">
                  <span className="text-xs font-bold text-gray-400 w-5 pt-0.5 shrink-0">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[#2D3A4A] font-medium line-clamp-2">{q.questionText || <span className="text-gray-400 italic">No question text</span>}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${meta.color}`}>{meta.icon}{meta.label}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${DIFFICULTY_COLORS[q.difficulty]}`}>{q.difficulty}</span>
                      <span className="text-[10px] text-gray-400">{q.marks} mark{q.marks !== 1 ? "s" : ""}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => { setEditQ(q); setModal(q.type) }} className="p-1.5 rounded-lg hover:bg-white text-gray-400 hover:text-[#2D3A4A]">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
                    </button>
                    <button onClick={() => setQuestions(prev => prev.filter(p => p.id !== q.id))} className="p-1.5 rounded-lg hover:bg-white text-gray-400 hover:text-red-500">
                      <Trash2 size={14}/>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
      {modal === "mcq"         && <MCQModal         onSave={saveQuestion as (q: MCQQuestion) => void}         onClose={() => { setModal(null); setEditQ(null) }} initial={editQ?.type === "mcq" ? editQ : undefined} />}
      {modal === "truefalse"   && <TrueFalseModal   onSave={saveQuestion as (q: TrueFalseQuestion) => void}   onClose={() => { setModal(null); setEditQ(null) }} initial={editQ?.type === "truefalse" ? editQ : undefined} />}
      {modal === "descriptive" && <DescriptiveModal onSave={saveQuestion as (q: DescriptiveQuestion) => void} onClose={() => { setModal(null); setEditQ(null) }} initial={editQ?.type === "descriptive" ? editQ : undefined} />}
      {modal === "fillblanks"  && <FillBlanksModal  onSave={saveQuestion as (q: FillBlanksQuestion) => void}  onClose={() => { setModal(null); setEditQ(null) }} initial={editQ?.type === "fillblanks" ? editQ : undefined} />}
      {modal === "coding"      && <CodingModal      onSave={saveQuestion as (q: CodingQuestion) => void}      onClose={() => { setModal(null); setEditQ(null) }} initial={editQ?.type === "coding" ? editQ : undefined} />}
    </div>
  )
}

// ─── Main Edit Page ───────────────────────────────────────────────────────────

export default function EditExamPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [notFound, setNotFound] = useState(false)

  const [step1, setStep1] = useState<Step1Form>({ title: "", duration: "", passMarks: "", totalMarks: "", instructions: "", questionsPerMin: "" })
  const [step2, setStep2] = useState<Step2Form>({ startDate: "", startTime: "", endDate: "", endTime: "", randomize: true, showResults: true, allowReview: false, negativeMarking: false })
  const [questions, setQuestions] = useState<Question[]>([])

  // Load existing exam data
  useEffect(() => {
    fetch(`/api/exams/${id}`)
      .then(r => r.json())
      .then(data => {
        if (!data.exam) { setNotFound(true); setLoading(false); return }
        const exam = data.exam
        setStep1({
          title: exam.title || "",
          duration: String(exam.duration || ""),
          passMarks: String(exam.passMarks || ""),
          totalMarks: String(exam.totalMarks || ""),
          instructions: (exam.instructions || []).join("\n"),
          questionsPerMin: exam.questionsPerMin ? String(exam.questionsPerMin) : "",
        })
        setStep2({
          startDate: exam.settings?.startDate ? exam.settings.startDate.split("T")[0] : "",
          startTime: exam.settings?.startDate ? exam.settings.startDate.split("T")[1]?.slice(0,5) : "",
          endDate: exam.settings?.endDate ? exam.settings.endDate.split("T")[0] : "",
          endTime: exam.settings?.endDate ? exam.settings.endDate.split("T")[1]?.slice(0,5) : "",
          randomize: exam.settings?.randomize ?? true,
          showResults: exam.settings?.showResults ?? true,
          allowReview: exam.settings?.allowReview ?? false,
          negativeMarking: exam.settings?.negativeMarking ?? false,
        })
        // Flatten all questions from all sections
        const allQ: Question[] = (exam.sections || []).flatMap((sec: { questions: Omit<Question, "id">[] }) =>
          (sec.questions || []).map((q: Omit<Question, "id">) => ({
            ...q,
            id: Math.random().toString(36).slice(2),
          }))
        )
        setQuestions(allQ as Question[])
        setLoading(false)
      })
      .catch(() => { setNotFound(true); setLoading(false) })
  }, [id])

  const validateStep1 = () => {
    if (!step1.title.trim()) return "Exam title is required"
    if (!step1.duration || +step1.duration < 1) return "Valid duration is required"
    if (!step1.totalMarks || +step1.totalMarks < 1) return "Total marks are required"
    if (!step1.passMarks || +step1.passMarks < 0) return "Pass marks are required"
    return ""
  }

  const handleNext = () => {
    setError("")
    if (step === 1) { const err = validateStep1(); if (err) return setError(err) }
    setStep(s => s + 1)
  }

  const handleSubmit = async (status: "draft" | "active") => {
    setError(""); setSaving(true)
    try {
      const sections = [{
        name: "Questions",
        type: questions[0]?.type || "mcq",
        questionRange: `1-${questions.length}`,
        questions: questions.map(({ id: _id, ...q }) => ({
          ...q,
          correctAnswer: q.type === "fillblanks"
            ? (q as FillBlanksQuestion).blanks.map(b => b.answer)
            : (q as MCQQuestion | TrueFalseQuestion).correctAnswer ?? ""
        }))
      }]
      const payload = {
        title: step1.title,
        subject: "",
        description: step1.instructions,
        instructions: step1.instructions.split("\n").filter(Boolean),
        duration: +step1.duration,
        totalMarks: +step1.totalMarks,
        passMarks: +step1.passMarks,
        questionsPerMin: step1.questionsPerMin ? +step1.questionsPerMin : undefined,
        status,
        sections,
        settings: {
          randomize: step2.randomize,
          showResults: step2.showResults,
          allowReview: step2.allowReview,
          negativeMarking: step2.negativeMarking,
          startDate: step2.startDate && step2.startTime ? `${step2.startDate}T${step2.startTime}` : undefined,
          endDate: step2.endDate && step2.endTime ? `${step2.endDate}T${step2.endTime}` : undefined,
        }
      }
      const res = await fetch(`/api/exams/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to save exam")
      router.push("/admin/exams")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save exam")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center">
        <div className="flex items-center gap-3 text-gray-500">
          <Loader2 className="animate-spin" size={20}/>
          <span className="text-sm">Loading exam...</span>
        </div>
      </div>
    )
  }

  if (notFound) {
    return (
      <div className="min-h-screen bg-[#F5F6FA] flex items-center justify-center">
        <div className="text-center">
          <p className="text-2xl font-bold text-[#2D3A4A] mb-2">Exam Not Found</p>
          <p className="text-gray-400 text-sm mb-6">This exam does not exist or has been deleted.</p>
          <Link href="/admin/exams" className="px-5 py-2.5 bg-[#2D3A4A] text-white rounded-lg text-sm font-medium hover:bg-[#1e2a38]">Back to Exams</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#F5F6FA]">
      <div className="bg-white border-b border-gray-100 px-8 py-4 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-400 mb-1">
            <Link href="/admin/exams" className="hover:text-[#10B981]">Exams</Link>
            <span>/</span>
            <span className="text-[#2D3A4A] font-medium">Edit Exam</span>
          </div>
          <h1 className="text-xl font-bold text-[#2D3A4A]">Edit: {step1.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/admin/exams" className="px-4 py-2 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">Cancel</Link>
          <button onClick={() => handleSubmit("draft")} disabled={saving}
            className="px-4 py-2 rounded-lg border border-[#2D3A4A] text-[#2D3A4A] text-sm font-medium hover:bg-gray-50 disabled:opacity-60">
            Save Draft
          </button>
        </div>
      </div>

      <div className="bg-white border-b border-gray-100 px-8 py-6">
        <Stepper step={step} />
      </div>

      <div className="max-w-4xl mx-auto px-8 py-8">
        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-600 flex items-center gap-2">
            <AlertCircle size={14}/>{error}
          </div>
        )}
        {step === 1 && <Step1 form={step1} setForm={setStep1} />}
        {step === 2 && <Step2 form={step2} setForm={setStep2} />}
        {step === 3 && <Step3 questions={questions} setQuestions={setQuestions} />}

        <div className="flex items-center justify-between mt-6">
          {step > 1 ? (
            <button onClick={() => setStep(s => s - 1)} className="px-6 py-2.5 rounded-lg border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50">Back</button>
          ) : <div />}
          {step < 3 ? (
            <button onClick={handleNext} className="px-6 py-2.5 rounded-lg bg-[#2D3A4A] text-white text-sm font-medium hover:bg-[#1e2a38]">
              {step === 1 ? "Next: Settings" : "Next: Questions"}
            </button>
          ) : (
            <button onClick={() => handleSubmit("active")} disabled={saving}
              className="px-6 py-2.5 rounded-lg bg-[#2D3A4A] text-white text-sm font-medium hover:bg-[#1e2a38] disabled:opacity-60">
              {saving ? "Saving..." : "Save Changes"}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
