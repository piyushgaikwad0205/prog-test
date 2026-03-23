"use client"

import { useState, useEffect, useCallback, use } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { ExamHeader, ProctoringCamera, QuestionStatus, statusColorMap, ProcrentureLogo } from "@/components/exam/ExamShared"
import { Code, Shield, AlertCircle, FileText } from "lucide-react"
import { ProctoringWarning } from "@/components/exam/ProctoringWarning"
import { useProctoring } from "@/hooks/use-proctoring"

// ─── Micro-toast types ────────────────────────────────────────────────────────
interface Toast { id: number; message: string; type: "warn" | "info" | "danger" }
let _toastId = 0

interface Question {
  _id: string
  type: "mcq" | "truefalse" | "descriptive" | "fillblanks" | "coding"
  questionText: string
  options?: string[]
  marks: number
  difficulty?: string
  wordLimit?: number
  blanks?: { id: number; label: string; answer: string }[]
  codeTemplate?: string
  testCases?: { input: string; expectedOutput: string; hidden?: boolean }[]
  constraints?: string[]
  timeLimit?: number
  memoryLimit?: number
  scoringMode?: "all" | "partial"
  codeTemplates?: Record<string, string>
  driverCode?: Record<string, string>
  languages?: string[]
}

interface Section {
  name: string
  type: string
  questionRange: string
  questions: Question[]
}

interface ExamData {
  _id: string
  title: string
  subject: string
  duration: number
  totalMarks: number
  passMarks: number
  sections: Section[]
  settings?: { randomize?: boolean }
  proctoring: {
    enabled: boolean
    faceDetection: boolean
    tabSwitch: boolean
    fullscreenExit: boolean
    maxWarnings: number
  }
}

interface Answer {
  questionId: string
  sectionType: string
  answer: string | string[]
  isMarkedForReview?: boolean
}

export default function ExamTakePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const searchParams = useSearchParams()
  const attemptId = searchParams.get("attemptId")
  const router = useRouter()

  const [exam, setExam] = useState<ExamData | null>(null)
  const [loading, setLoading] = useState(true)
  const [timeLeft, setTimeLeft] = useState(0)
  const [currentSection, setCurrentSection] = useState(0)
  const [currentQ, setCurrentQ] = useState(0)
  const [answers, setAnswers] = useState<Answer[]>([])
  const [activeWarning, setActiveWarning] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [studentName, setStudentName] = useState("Student")
  const [studentRoll, setStudentRoll] = useState("N/A")
  // Fill-in-blank per-blank input state: map of questionId -> blank answers array
  const [blankInputs, setBlankInputs] = useState<Record<string, string[]>>({})
  // Toasts for micro-notifications
  const [toasts, setToasts] = useState<Toast[]>([])
  const [stateRestored, setStateRestored] = useState(false)
  const [serverStateLoaded, setServerStateLoaded] = useState(false)
  const [initialWarnings, setInitialWarnings] = useState(0)
  // Coding runner state
  const [codeLanguage, setCodeLanguage] = useState<Record<string, string>>({})
  // LeetCode-style test case results
  type TCResult = { caseIndex: number; input: string | null; expectedOutput: string | null; actualOutput: string | null; stderr: string | null; passed: boolean; hidden: boolean; status: string; time: string | null; memory: number | null }
  const [testCaseResults, setTestCaseResults] = useState<Record<string, TCResult[]>>({})
  const [activeTestCase, setActiveTestCase] = useState<Record<string, number>>({})
  const [codeSubmitted, setCodeSubmitted] = useState<Record<string, boolean>>({})
  const [testCaseRunning, setTestCaseRunning] = useState<Record<string, boolean>>({})
  const [isStarted, setIsStarted] = useState(false)
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false)

  const addToast = useCallback((message: string, type: Toast["type"] = "warn") => {
    const id = ++_toastId
    setToasts((p) => [...p, { id, message, type }])
    setTimeout(() => setToasts((p) => p.filter((t) => t.id !== id)), 3000)
  }, [])

  // Save exam state to localStorage
  const saveExamState = useCallback(() => {
    if (!attemptId) return
    const examState = {
      attemptId,
      examId: id,
      currentSection,
      currentQ,
      answers,
      blankInputs,
      timeLeft,
      codeLanguage,
      timestamp: Date.now(),
    }
    try {
      localStorage.setItem(`exam-state-${id}`, JSON.stringify(examState))
    } catch (e) {
      console.error("Failed to save exam state:", e)
    }
  }, [attemptId, id, currentSection, currentQ, answers, blankInputs, timeLeft, codeLanguage])

  // Restore exam state from localStorage + Server merging
  const restoreExamState = useCallback((serverAttempt?: any) => {
    try {
      const saved = localStorage.getItem(`exam-state-${id}`)
      let localState = null
      if (saved) {
        localState = JSON.parse(saved)
        if (localState.attemptId !== attemptId) localState = null
      }

      // 1. Restore Answers
      const serverAnswers = serverAttempt?.answers || []
      const localAnswers = localState?.answers || []
      // Merge answers: local usually more recent, but server is the backup
      const mergedAnswers = [...serverAnswers]
      localAnswers.forEach((la: Answer) => {
        const idx = mergedAnswers.findIndex(sa => sa.questionId === la.questionId)
        if (idx >= 0) mergedAnswers[idx] = la
        else mergedAnswers.push(la)
      })
      setAnswers(mergedAnswers)
      
      // 2. Restore Timer (Prioritize server-side timeLeft if it exists, else local, else full duration)
      if (serverAttempt?.timeLeft !== undefined) {
          setTimeLeft(serverAttempt.timeLeft)
      } else if (localState?.timeLeft !== undefined) {
          setTimeLeft(localState.timeLeft)
      }
      
      // 3. Restore Warnings
      if (serverAttempt?.proctoring?.warnings !== undefined) {
          setInitialWarnings(serverAttempt.proctoring.warnings)
      }

      // 4. Other UI states
      if (localState) {
          setCurrentSection(localState.currentSection || 0)
          setCurrentQ(localState.currentQ || 0)
          setBlankInputs(localState.blankInputs || {})
          setCodeLanguage(localState.codeLanguage || {})
      }
      
      setStateRestored(true)
      setServerStateLoaded(true)
      if (localState || serverAnswers.length > 0) {
        addToast("Your previous progress has been restored", "info")
      }
      return true
    } catch (e) {
      console.error("Failed to restore exam state:", e)
    }
    return false
  }, [id, attemptId, addToast])

  const runCode = async (qId: string, code: string) => {
    const lang = codeLanguage[qId] || "python"
    setCodeRunning((p) => ({ ...p, [qId]: true }))
    setCodeOutput((p) => ({ ...p, [qId]: null }))
    try {
      const res = await fetch("/api/code/run", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, language: lang }),
      })
      const data = await res.json()
      setCodeOutput((p) => ({ ...p, [qId]: data }))
    } catch {
      setCodeOutput((p) => ({ ...p, [qId]: { stdout: "", stderr: "Network error — could not reach execution service.", compile_output: "", exit_code: 1 } }))
    } finally {
      setCodeRunning((p) => ({ ...p, [qId]: false }))
    }
  }
  // Load exam
  useEffect(() => {
    if (!attemptId) { router.push(`/exam/${id}`); return }
    Promise.all([
      fetch(`/api/exams/${id}`).then((r) => r.json()),
      fetch(`/api/attempts/${attemptId}`).then((r) => r.json()),
    ])
      .then(([examRes, attemptRes]) => {
        if (!examRes.exam || examRes.exam.status !== "active") { 
          router.push(`/exam/${id}`)
          return 
        }
        // 1. Check if already submitted
        const attempt = attemptRes.attempt || attemptRes
        if (attempt && (attempt.status === "submitted" || attempt.status === "auto-submitted")) {
          const showResults = examRes.exam?.settings?.showResults ?? true
          if (showResults) {
            router.push(`/exam/${id}/result?attemptId=${attemptId}`)
          } else {
            router.push(`/exam/${id}/result/analytics?attemptId=${attemptId}`)
          }
          return
        }

        const examData: ExamData = examRes.exam
        // Optionally randomize questions per section
        if (examData.settings?.randomize) {
          examData.sections = examData.sections.map((sec) => ({
            ...sec,
            questions: [...sec.questions].sort(() => Math.random() - 0.5),
          }))
        }
        setExam(examData)
        setTimeLeft(examData.duration * 60)

        // 2. Load student info from attempt
        if (attempt) {
          setStudentName(attempt.studentName || "Student")
          setStudentRoll(attempt.rollNumber || "N/A")
        }
        // Restore state IMMEDIATELY with attempt data
        restoreExamState(attempt)
        setLoading(false)
      })
      .catch(() => router.push(`/exam/${id}`))
  }, [id, attemptId, router, restoreExamState])

  // Auto-submit
  const handleAutoSubmit = useCallback(() => {
    if (!attemptId || submitting) return
    setSubmitting(true)
    fetch(`/api/attempts/${attemptId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, autoSubmit: true, timeSpent: exam ? exam.duration * 60 - timeLeft : 0 }),
    }).then((r) => r.json()).then((data) => {
      // Clear saved state
      try {
        localStorage.removeItem(`exam-state-${id}`)
      } catch (e) {
        console.error("Failed to clear exam state:", e)
      }
      const showResults = data.showResults ?? true
      if (showResults) {
        router.push(`/exam/${id}/result?attemptId=${attemptId}`)
      } else {
        router.push(`/exam/${id}/result/analytics?attemptId=${attemptId}`)
      }
    })
  }, [attemptId, answers, exam, timeLeft, id, router, submitting])

  const handleWarning = useCallback((type: string) => {
    setActiveWarning(type)
    const msgs: Record<string, string> = {
      "tab-switch": "Tab switch detected — stay on this page",
      "fullscreen-exit": "Fullscreen exited — please stay fullscreen",
      "no-face": "Face not detected — look at the camera",
      "multiple-faces": "Multiple faces detected — plagiarism alert!",
    }
    addToast(msgs[type] || "Proctoring violation detected", type === "multiple-faces" ? "danger" : "warn")
  }, [addToast])

  const { state: procState, requestFullscreen, logEvent } = useProctoring({
    attemptId,
    maxWarnings: exam?.proctoring?.maxWarnings ?? 3,
    enableFaceDetection: exam?.proctoring?.faceDetection ?? false,
    enableTabSwitch: exam?.proctoring?.tabSwitch ?? true,
    enableFullscreen: exam?.proctoring?.fullscreenExit ?? true,
    onAutoSubmit: handleAutoSubmit,
    onWarning: handleWarning,
    initialWarnings: initialWarnings,
    isActive: isStarted,
  })

  useEffect(() => {
    if (isStarted && exam?.proctoring?.fullscreenExit) requestFullscreen()
  }, [isStarted, exam, requestFullscreen])

  // Countdown timer
  useEffect(() => {
    if (!exam || timeLeft <= 0 || !isStarted) return
    const t = setInterval(() => {
      setTimeLeft((p) => {
        if (p <= 1) { 
          clearInterval(t); 
          addToast("Time is up! Please submit your exam now.", "danger");
          setShowSubmitConfirm(true);
          return 0;
        }
        return p - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [exam, handleAutoSubmit, timeLeft])

  // Periodically save to localStorage
  useEffect(() => {
    if (!attemptId || !stateRestored) return
    const t = setInterval(() => {
      saveExamState()
    }, 10000)
    return () => clearInterval(t)
  }, [attemptId, stateRestored, saveExamState])

  useEffect(() => {
    if (!attemptId || !stateRestored || !serverStateLoaded) return
    const t = setInterval(() => {
      fetch(`/api/attempts/${attemptId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers, timeLeft }),
      })
      saveExamState()
    }, 30000)
    return () => clearInterval(t)
  }, [attemptId, answers, timeLeft, stateRestored, serverStateLoaded, saveExamState])

  // Clipboard / copy detection
  useEffect(() => {
    const handleCopy = () => addToast("Content copied — this action has been logged", "warn")
    const handlePaste = () => addToast("Paste detected — this action has been logged", "danger")
    document.addEventListener("copy", handleCopy)
    document.addEventListener("paste", handlePaste)
    return () => {
      document.removeEventListener("copy", handleCopy)
      document.removeEventListener("paste", handlePaste)
    }
  }, [addToast])

  // Fullscreen lock — re-request fullscreen if user exits via keyboard (ESC blocked via fullscreenchange)
  useEffect(() => {
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && exam?.proctoring?.fullscreenExit) {
        addToast("Fullscreen exited — re-entering fullscreen", "warn")
        setTimeout(() => {
          document.documentElement.requestFullscreen().catch(() => {})
        }, 500)
      }
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange)
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange)
  }, [exam, addToast])

  // ── Answer helpers ──────────────────────────────────────────────
  const getAnswer = (qId: string) => answers.find((a) => a.questionId === qId)
  const isReview = (qId: string) => getAnswer(qId)?.isMarkedForReview ?? false

  const setAnswer = async (qId: string, value: string | string[], sectionType: string, saveToDb: boolean = false) => {
    let updatedAnswers: Answer[] = []
    setAnswers((prev) => {
      const idx = prev.findIndex((a) => a.questionId === qId)
      const entry: Answer = { questionId: qId, sectionType, answer: value, isMarkedForReview: isReview(qId) }
      if (idx >= 0) { 
          updatedAnswers = [...prev]; 
          updatedAnswers[idx] = entry; 
      } else {
          updatedAnswers = [...prev, entry];
      }
      return updatedAnswers
    })

    if (saveToDb && attemptId) {
      try {
        await fetch(`/api/attempts/${attemptId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answers: updatedAnswers }),
        })
      } catch (e) {
        addToast("Failed to save answer to server", "danger")
      }
    }
  }

  const toggleReview = async (qId: string, sectionType: string) => {
    let updatedAnswers: Answer[] = []
    setAnswers((prev) => {
      const idx = prev.findIndex((a) => a.questionId === qId)
      if (idx >= 0) {
        updatedAnswers = [...prev];
        updatedAnswers[idx] = { ...updatedAnswers[idx], isMarkedForReview: !updatedAnswers[idx].isMarkedForReview };
      } else {
        updatedAnswers = [...prev, { questionId: qId, sectionType, answer: "", isMarkedForReview: true }];
      }
      return updatedAnswers
    })

    if (attemptId) {
      // Immediate save to DB for review toggle
      setTimeout(async () => {
         try {
           await fetch(`/api/attempts/${attemptId}`, {
             method: "PATCH",
             headers: { "Content-Type": "application/json" },
             body: JSON.stringify({ 
                answers: updatedAnswers.length > 0 ? updatedAnswers : undefined 
             }),
           })
         } catch (e) { console.error("Auto-sync for review toggle failed") }
      }, 0)
    }
  }

  const getStatus = (secIdx: number, qIdx: number, q: Question): QuestionStatus => {
    const a = getAnswer(q._id)
    if (a?.isMarkedForReview) return "review"
    const hasAnswer = Array.isArray(a?.answer) ? a!.answer.some(Boolean) : !!a?.answer
    if (hasAnswer) return "answered"
    const flatCurrent = exam!.sections.slice(0, currentSection).reduce((s, sec) => s + sec.questions.length, 0) + currentQ
    const flatThis = exam!.sections.slice(0, secIdx).reduce((s, sec) => s + sec.questions.length, 0) + qIdx
    if (flatThis < flatCurrent) return "not-answered"
    return "not-visited"
  }

  // ��─ Navigation ──────────────────────────────────────────────────
  // goNext: Move to next question, but do NOT auto-submit after last question
  const goNext = () => {
    if (!exam) return
    // Use filteredQuestions for navigation (handles coding/non-coding tabs)
    if (currentQ < filteredQuestions.length - 1) {
      setCurrentQ(currentQ + 1)
    }
    // If at last question, do nothing (user will see submit screen handled below)
  }

  const goPrev = () => {
    if (!exam) return
    if (currentQ > 0) { setCurrentQ(currentQ - 1) }
    else if (currentSection > 0) {
      setCurrentSection(currentSection - 1)
      setCurrentQ(exam.sections[currentSection - 1].questions.length - 1)
    }
  }

  const handleSubmitExam = () => {
    setShowSubmitConfirm(true)
  }

  const confirmSubmit = async () => {
    if (!attemptId) return
    setSubmitting(true)
    setShowSubmitConfirm(false)
    const res = await fetch(`/api/attempts/${attemptId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, autoSubmit: false, timeSpent: exam ? exam.duration * 60 - timeLeft : 0 }),
    })
    const data = await res.json()
    // Clear saved state
    try {
      localStorage.removeItem(`exam-state-${id}`)
    } catch (e) {
      console.error("Failed to clear exam state:", e)
    }
    const showResults = data.showResults ?? true
    if (showResults) {
      router.push(`/exam/${id}/result?attemptId=${attemptId}`)
    } else {
      router.push(`/exam/${id}/result/analytics?attemptId=${attemptId}`)
    }
  }

  // ── Code execution (test cases) ─────────────────────────────────
  const runTestCases = async (questionId: string, code: string, testCases: Question["testCases"], visibleOnly: boolean, question: Question) => {
    if (!code.trim()) return
    const key = questionId
    setTestCaseRunning(p => ({ ...p, [key]: true }))
    try {
      const res = await fetch("/api/code/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          language: codeLanguage[key] || "python",
          testCases: testCases || [],
          timeLimit: question.timeLimit || 5,
          memoryLimit: question.memoryLimit || 128,
          visibleOnly,
          driverCode: question.driverCode?.[codeLanguage[key] || "python"] || "",
        }),
      })
      const data = await res.json()
      if (data.results) {
        setTestCaseResults(p => ({ ...p, [key]: data.results }))
        setActiveTestCase(p => ({ ...p, [key]: 0 }))
      }
      return data
    } catch {
      addToast("Code execution failed", "danger")
    } finally {
      setTestCaseRunning(p => ({ ...p, [key]: false }))
    }
  }

  const submitCode = async (questionId: string, code: string, question: Question) => {
    const data = await runTestCases(questionId, code, question.testCases, false, question)
    if (!data) return
    // Save test results into the answer
    setAnswers(prev => {
      const idx = prev.findIndex(a => a.questionId === questionId)
      const entry: Answer = {
        questionId,
        sectionType: "coding",
        answer: code,
        isMarkedForReview: prev[idx]?.isMarkedForReview ?? false,
        // @ts-ignore
        testResults: data.results,
        totalPassed: data.totalPassed,
        totalCases: data.totalCases,
      }
      if (idx >= 0) { const n = [...prev]; n[idx] = entry; return n }
      return [...prev, entry]
    })
    setCodeSubmitted(p => ({ ...p, [questionId]: true }))
    if (data.allPassed) {
      addToast("All test cases passed! 🎉", "info")
    } else {
      addToast(`${data.totalPassed}/${data.totalCases} test cases passed`, "warn")
    }
  }

  // ── Loading / Error / Instructions ──────────────────────────────────────────
  if (loading || !exam) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Loading exam...</p>
        </div>
      </div>
    )
  }

  if (!isStarted) {
    const rules = exam.instructions?.length ? exam.instructions : [
      "This is a proctored examination. Your activity is being monitored.",
      `Maximum of ${exam.proctoring.maxWarnings} warnings are allowed before auto-submission.`,
      "Do not switch tabs or minimize the browser window.",
      "Ensure you are in a well-lit room and your face is clearly visible.",
      "The exam will automatically submit when the timer reaches zero."
    ];

    return (
      <div className="min-h-screen bg-[#f8f9fc] flex items-center justify-center p-6">
        <div className="bg-white rounded-3xl border border-gray-100 shadow-2xl max-w-2xl w-full overflow-hidden">
          <div className="bg-primary px-8 py-10 text-white text-center flex flex-col items-center">
            <div className="bg-white p-4 rounded-2xl mb-8 shadow-xl">
              <ProcrentureLogo large />
            </div>
            <h1 className="text-3xl font-black mb-2 tracking-tight">General Instructions</h1>
            <p className="text-lg opacity-90 font-semibold text-blue-100">{exam.title}</p>
          </div>
          <div className="p-8">
            <div className="space-y-6 mb-8">
              <div>
                <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <div className="w-1.5 h-3 bg-blue-500 rounded-full" />
                  Exam Rules
                </h3>
                <div className="space-y-3">
                  {rules.map((rule, i) => (
                    <div key={i} className="flex gap-3 text-sm text-gray-600 font-medium leading-relaxed bg-gray-50/50 p-3 rounded-xl border border-gray-100/50">
                      <div className="w-5 h-5 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">{i+1}</div>
                      <p>{rule}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl flex gap-3">
                <AlertCircle size={18} className="text-amber-600 shrink-0" />
                <p className="text-xs text-amber-800 leading-relaxed font-semibold">
                  <strong>Important:</strong> By clicking 'Start Examination', your browser will enter fullscreen mode and your camera will be activated for proctoring purposes.
                </p>
              </div>
            </div>

            <button
              onClick={() => setIsStarted(true)}
              className="w-full py-4 bg-primary text-white rounded-xl font-bold text-sm hover:bg-accent transition-all transform hover:scale-[1.01] active:scale-[0.99] shadow-lg flex items-center justify-center gap-2"
            >
              Start Examination
            </button>
            <p className="text-center text-[10px] text-gray-400 mt-4 uppercase tracking-widest font-bold">Progrentures Solution</p>
          </div>
        </div>
      </div>
    )
  }

  // --- Section/question logic for separated tabs ---
  // -1: Questions (non-coding), -2: Coding Problems, >=0: original section
  let section: Section | null = null
  let question: Question | null = null
  let filteredQuestions: Question[] = []
  if (currentSection === -1) {
    // Only non-coding questions in Questions tab
    filteredQuestions = exam.sections.flatMap(sec => sec.questions.filter(q => q.type !== "coding"))
    question = filteredQuestions[currentQ] || null
  } else if (currentSection === -2) {
    // Only coding questions in Coding Problems tab
    filteredQuestions = exam.sections.flatMap(sec => sec.questions.filter(q => q.type === "coding"))
    question = filteredQuestions[currentQ] || null
  } else {
    // For section tabs, filter out coding questions from display and navigation
    section = exam.sections[currentSection]
    if (section) {
      const nonCodingQuestions = section.questions.filter(q => q.type !== "coding")
      filteredQuestions = nonCodingQuestions
      question = nonCodingQuestions[currentQ] || null
    }
  }

  // If user has finished all questions in the current tab, show a submit screen/button
  if (!question) {
    return (
      <div className="flex flex-col items-center justify-center h-full p-8">
        <h2 className="text-2xl font-bold mb-4 text-foreground">You have reached the end of this section.</h2>
        <p className="mb-6 text-gray-600">Please review your answers or submit your exam when ready.</p>
        <button
          onClick={handleSubmitExam}
          className="px-8 py-3 bg-[#10B981] text-white text-lg font-bold rounded-xl hover:bg-[#059669] transition-colors"
          disabled={submitting}
        >
          {submitting ? "Submitting..." : "Submit Exam"}
        </button>
      </div>
    )
  }

  const allQuestions = exam.sections.flatMap(sec => sec.questions)
  const totalQuestions = allQuestions.length
  const totalAnswered = answers.filter((a) => Array.isArray(a.answer) ? a.answer.some(Boolean) : !!a.answer).length
  const hasCodingQuestions = exam.sections.some(sec => sec.questions.some(q => q.type === "coding"))
  const answeredInSection = currentSection >= 0 && section ? section.questions.filter((q) => {
    const a = getAnswer(q._id)
    return Array.isArray(a?.answer) ? a!.answer.some(Boolean) : !!a?.answer
  }).length : 0

  const optionKeys = ["A", "B", "C", "D", "E"]

  return (
    <div className="flex flex-col h-screen bg-gray-50 overflow-hidden">
      <ProctoringWarning
        warningCount={procState.warnings}
        maxWarnings={exam.proctoring?.maxWarnings ?? 3}
        warningType={activeWarning}
        onDismiss={() => { if (!procState.autoSubmitted) setActiveWarning(null) }}
        autoSubmitted={procState.autoSubmitted}
      />

      <ExamHeader
        title={exam.title}
        section={section ? section.name : (currentSection === -2 ? "Coding Problems" : "Questions")}
        timeLeft={timeLeft}
        duration={exam.duration * 60}
        studentName={studentName}
        rollNo={studentRoll}
        onSubmit={handleSubmitExam}
        warningCount={procState.warnings}
        maxWarnings={exam.proctoring?.maxWarnings ?? 3}
      />

      {/* Section Tabs: Questions and Coding Problems */}
      <div className="bg-white border-b border-gray-200 px-6 py-2.5 flex items-center gap-2 overflow-x-auto shrink-0 sticky top-0 z-20">
        <button
          className={`px-4 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${currentSection === -1 ? "bg-accent text-white" : "text-gray-500 hover:bg-gray-100"}`}
          onClick={() => { setCurrentSection(-1); setCurrentQ(0) }}
        >
          Questions
        </button>
        {hasCodingQuestions && (
          <button
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold whitespace-nowrap transition-colors ${currentSection === -2 ? "bg-accent text-white" : "text-gray-500 hover:bg-gray-100"}`}
            onClick={() => { setCurrentSection(-2); setCurrentQ(0) }}
          >
            Coding Problems <Code className="inline w-4 h-4 ml-1 align-text-bottom" />
          </button>
        )}
        <span className="ml-auto text-sm font-semibold text-[#10B981] whitespace-nowrap">
          {totalAnswered}/{totalQuestions} answered
        </span>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Main question area */}
        <main className="flex-1 overflow-y-auto p-6" style={{ maxHeight: 'calc(100vh - 180px)', overflowY: 'auto' }}>
          {/* Section header and instructions */}
          {currentSection === -1 && (
            <div className="mb-6 flex items-center gap-3">
              <span className="inline-flex items-center px-3 py-1.5 bg-accent text-white rounded-lg font-semibold text-base"><svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>Questions</span>
            </div>
          )}
          {currentSection === -2 && (
            <div className="mb-6 flex items-center gap-3">
              <span className="inline-flex items-center px-3 py-1.5 bg-[#059669] text-white rounded-lg font-semibold text-base"><Code className="w-5 h-5 mr-2" />Coding Problems</span>
              <span className="text-xs text-gray-500 ml-2">Write and run code in the editor below. Make sure to test your solution before saving.</span>
            </div>
          )}
          {/* Question meta */}
          <div className="flex items-center gap-3 mb-5 flex-wrap">
            <div className="w-10 h-10 rounded-xl bg-accent flex items-center justify-center shrink-0">
              <span className="text-white font-bold text-sm">Q{currentQ + 1}</span>
            </div>
            <span className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs font-semibold rounded-full uppercase tracking-wide">
              {question.type === "fillblanks" ? "Fill in the Blanks" : question.type === "truefalse" ? "True / False" : question.type}
            </span>
            <span className="px-3 py-1.5 bg-gray-100 text-gray-600 text-xs font-semibold rounded-full">
              {question.marks} Mark{question.marks !== 1 ? "s" : ""}
            </span>
            {question.difficulty && (
              <span className={`px-3 py-1.5 text-xs font-semibold rounded-full ${
                question.difficulty === "easy" ? "bg-green-100 text-green-600" :
                question.difficulty === "medium" ? "bg-blue-100 text-blue-600" :
                "bg-red-100 text-red-600"
              }`}>
                {question.difficulty.charAt(0).toUpperCase() + question.difficulty.slice(1)}
              </span>
            )}
            <div className="ml-auto flex items-center gap-2">
              <button
                onClick={() => toggleReview(question._id, section?.type || question.type || "unknown")}
                className={`px-4 py-2 text-sm font-semibold border rounded-xl transition-colors ${
                  isReview(question._id)
                    ? "border-[#F59E0B] bg-amber-50 text-[#F59E0B]"
                    : "border-[#F59E0B] text-[#F59E0B] hover:bg-amber-50"
                }`}
              >
                {isReview(question._id) ? "Marked for Review" : "Mark for Review"}
              </button>
              <button
                onClick={() => setAnswer(question._id, "", section?.type || question.type || "unknown", true)}
                className="px-4 py-2 text-sm font-semibold border border-gray-300 text-gray-600 rounded-xl hover:bg-gray-50 transition-colors"
              >
                Clear Option
              </button>
            </div>
          </div>

          {/* Question text (non-coding) */}
          {question.type !== "coding" && (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 mb-5 space-y-4">
              <p className="text-foreground font-bold text-base leading-relaxed">{question.questionText}</p>
              {question.questionImage && (
                <div className="relative w-full max-h-[400px] rounded-xl overflow-hidden border border-gray-100 bg-gray-50 shadow-sm flex items-center justify-center">
                   <img src={question.questionImage} alt="Question" className="max-w-full max-h-[400px] object-contain" />
                </div>
              )}
            </div>
          )}

          {/* MCQ */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {question.options.map((opt, oi) => {
                const key = optionKeys[oi] || String(oi)
                const selected = getAnswer(question._id)?.answer === key
                const optImg = question.optionImages?.[oi]
                return (
                  <button
                    key={oi}
                    onClick={() => setAnswer(question._id, key, section?.type || question.type || "mcq", true)}
                    className={`flex flex-col border-2 rounded-2xl text-left transition-all ${
                      selected ? "border-primary bg-blue-50/20" : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    {optImg && (
                      <div className="w-full aspect-video bg-gray-50 border-b border-gray-100 flex items-center justify-center overflow-hidden">
                         <img src={optImg} alt={`Option ${key}`} className="w-full h-full object-contain" />
                      </div>
                    )}
                    <div className="flex items-center gap-4 px-5 py-4">
                       <div className={`w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0 font-bold text-sm ${
                         selected ? "border-primary bg-primary text-white" : "border-gray-300 text-gray-500"
                       }`}>{key}</div>
                       <span className={`font-bold ${selected ? "text-foreground" : "text-gray-600"}`}>{opt}</span>
                    </div>
                  </button>
                )
              })}
            </div>

          {/* True / False */}
          {question.type === "truefalse" && (
            <div className="flex gap-4">
              {["True", "False"].map((val) => {
                const selected = getAnswer(question._id)?.answer === val
                return (
                  <button
                    key={val}
                    onClick={() => setAnswer(question._id, val, section?.type || question.type)}
                    className={`flex-1 py-6 border-2 rounded-2xl text-center font-bold text-lg transition-all ${
                      selected ? "border-[#2D3A4A] bg-[#2D3A4A] text-white" : "border-gray-200 bg-white hover:border-gray-300 text-gray-600"
                    }`}
                  >
                    {val}
                  </button>
                )
              })}
            </div>
          )}

          {/* Descriptive */}
          {question.type === "descriptive" && (
            <div>
              <textarea
                rows={8}
                placeholder="Write your answer here..."
                value={(getAnswer(question._id)?.answer as string) || ""}
                onChange={(e) => setAnswer(question._id, e.target.value, section?.type || question.type)}
                className="w-full border-2 border-gray-200 rounded-2xl p-4 text-sm text-[#1a2535] focus:outline-none focus:border-[#2D3A4A] resize-none transition-colors"
              />
              {question.wordLimit && (
                <p className="text-xs text-gray-400 mt-1 text-right">
                  {((getAnswer(question._id)?.answer as string) || "").trim().split(/\s+/).filter(Boolean).length} / {question.wordLimit} words
                </p>
              )}
            </div>
          )}

          {/* Fill in the Blanks */}
          {question.type === "fillblanks" && question.blanks && (
            <div className="space-y-4">
              {question.blanks.map((blank, bi) => {
                const inputs = blankInputs[question._id] || []
                return (
                  <div key={bi} className="flex items-center gap-3">
                    <span className="w-7 h-7 rounded-full bg-[#F59E0B] text-white text-xs font-bold flex items-center justify-center shrink-0">{bi + 1}</span>
                    <label className="text-sm text-gray-600 font-medium min-w-0 truncate">{blank.label || `Blank ${bi + 1}`}</label>
                    <input
                      type="text"
                      placeholder={`Answer for blank ${bi + 1}`}
                      value={inputs[bi] || ""}
                      onChange={(e) => {
                        const updated = [...(blankInputs[question._id] || question.blanks!.map(() => ""))]
                        updated[bi] = e.target.value
                        setBlankInputs((prev) => ({ ...prev, [question._id]: updated }))
                        setAnswer(question._id, updated, section?.type || question.type)
                      }}
                      className="flex-1 border-2 border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[#F59E0B] transition-colors"
                    />
                  </div>
                )
              })}
            </div>
          )}

          {/* Coding — LeetCode-style layout */}
          {question.type === "coding" && (() => {
            const qId = question._id
            const lang = codeLanguage[qId] || "python"
            const code = (getAnswer(qId)?.answer as string) || (question.codeTemplates && question.codeTemplates[lang]) || question.codeTemplate || ""
            const visibleCases = (question.testCases || []).filter(tc => !tc.hidden)
            const results = testCaseResults[qId] || []
            const visibleResults = results.filter(r => !r.hidden)
            const activeCase = activeTestCase[qId] ?? 0
            const isRunning = testCaseRunning[qId]
            const submitted = codeSubmitted[qId]
            const allPassed = submitted && results.length > 0 && results.every(r => r.passed)
            const passedCount = results.filter(r => r.passed).length

            const DIFF_COLOR: Record<string, string> = {
              easy: "text-green-400", medium: "text-yellow-400", hard: "text-red-400"
            }

            return (
              <div className="flex gap-4 h-[calc(100vh-180px)] min-h-[500px]">
                {/* ── LEFT: Problem Panel */}
                <div className="w-[380px] shrink-0 flex flex-col bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-[#1a2535]">Problem</span>
                      <span className={`text-xs font-semibold capitalize ${DIFF_COLOR[question.difficulty || "medium"]}`}>
                        {question.difficulty || "medium"}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-gray-400">{question.marks} pts</span>
                  </div>
                  <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                    <p className="text-sm text-[#1a2535] leading-relaxed whitespace-pre-wrap">{question.questionText}</p>
                    {question.constraints && question.constraints.length > 0 && (
                      <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3">
                        <p className="text-[10px] font-bold text-amber-600 uppercase tracking-wider mb-1.5">Constraints</p>
                        <ul className="space-y-0.5">
                          {question.constraints.map((c, ci) => (
                            <li key={ci} className="text-xs text-amber-800 font-mono">{c}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {visibleCases.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Examples</p>
                        {visibleCases.map((tc, ti) => (
                          <div key={ti} className="bg-gray-50 border border-gray-200 rounded-xl p-3">
                            <p className="text-[10px] font-bold text-gray-400 mb-1">Example {ti + 1}</p>
                            <div className="space-y-1">
                              <div>
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Input: </span>
                                <code className="text-xs text-gray-700 font-mono">{tc.input || "(none)"}</code>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold text-gray-500 uppercase">Output: </span>
                                <code className="text-xs text-gray-700 font-mono">{tc.expectedOutput}</code>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-4 text-xs text-gray-400">
                      <span>⏱ {question.timeLimit || 5}s</span>
                      <span>💾 {question.memoryLimit || 128}MB</span>
                    </div>
                  </div>
                </div>

                {/* ── RIGHT: Editor + Test Cases */}
                <div className="flex-1 flex flex-col gap-3 min-w-0">
                  {/* Language selector + action buttons */}
                  <div className="bg-[#1e2a38] rounded-t-2xl px-4 py-2.5 flex items-center gap-3">
                    <div className="relative">
                      {(() => {
                        const availableLangs = question.languages && question.languages.length > 0 
                          ? question.languages 
                          : ["Python"]; // DEFAULT FALLBACK
                        
                        return (
                          <div className="flex items-center gap-2">
                             <select
                              value={lang}
                              onChange={(e) => {
                                const newLang = e.target.value;
                                const currentAns = getAnswer(qId)?.answer;
                                const oldTemplate = (question.codeTemplates && question.codeTemplates[lang]) || question.codeTemplate || "";
                                const newTemplate = (question.codeTemplates && question.codeTemplates[newLang]) || "";
                                
                                setCodeLanguage(p => ({ ...p, [qId]: newLang }));
                                if (!currentAns || currentAns === oldTemplate) {
                                  setAnswer(qId, newTemplate, "coding");
                                }
                              }}
                              className="bg-[#2d3a4a] text-xs font-bold text-white px-3 py-1.5 rounded-lg border border-gray-700 focus:outline-none hover:bg-[#3a4a5a] cursor-pointer appearance-none pr-8 min-w-[120px]"
                            >
                              {availableLangs.map(l => (
                                <option key={l.toLowerCase()} value={l.toLowerCase()}>{l}</option>
                              ))}
                            </select>
                            <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-gray-400">
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" /></svg>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                    <span className="text-[10px] text-gray-500 ml-auto flex items-center gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                      Judge0 CE
                    </span>
                  </div>

                  {/* Code editor */}
                  <div className="relative flex-1 bg-[#1e2a38]">
                    <textarea
                      value={code}
                      onChange={e => setAnswer(qId, e.target.value, section?.type || "coding")}
                      className="w-full h-full min-h-[280px] p-4 text-sm text-[#d4d4d4] font-mono focus:outline-none resize-none bg-[#1e2a38] leading-relaxed"
                      spellCheck={false}
                      placeholder="# Write your solution here"
                    />
                  </div>

                  {/* Test case panel */}
                  <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
                    {/* Header */}
                    <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-100">
                      <div className="flex items-center gap-1">
                        {/* Tab for each visible test case */}
                        {visibleCases.map((_, ti) => {
                          const res = visibleResults[ti]
                          return (
                            <button key={ti}
                              onClick={() => setActiveTestCase(p => ({ ...p, [qId]: ti }))}
                              className={`px-3 py-1 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 ${
                                activeCase === ti ? "bg-[#1e2a38] text-white" : "text-gray-500 hover:text-gray-700 hover:bg-gray-50"
                              }`}
                            >
                              {res && (
                                <span className={`w-1.5 h-1.5 rounded-full ${res.passed ? "bg-green-400" : "bg-red-400"}`} />
                              )}
                              Case {ti + 1}
                            </button>
                          )
                        })}
                        {submitted && results.some(r => r.hidden) && (
                          <span className="ml-2 text-xs text-gray-400">
                            + {results.filter(r => r.hidden).length} hidden: {results.filter(r => r.hidden && r.passed).length} passed
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {submitted && (
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                            allPassed ? "bg-green-100 text-green-600" : "bg-red-100 text-red-500"
                          }`}>
                            {allPassed ? "✓ All Passed" : `${passedCount}/${results.length} Passed`}
                          </span>
                        )}
                        <button
                          onClick={() => runTestCases(qId, code, question.testCases, true, question)}
                          disabled={isRunning}
                          className="flex items-center gap-1.5 px-4 py-1.5 border border-gray-300 text-xs font-semibold rounded-lg text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
                        >
                          {isRunning && !submitted ? (
                            <span className="w-3 h-3 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
                          ) : (
                            <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" /></svg>
                          )}
                          Run Code
                        </button>
                        <button
                          onClick={() => submitCode(qId, code, question)}
                          disabled={isRunning}
                          className="flex items-center gap-1.5 px-4 py-1.5 bg-[#2D3A4A] text-white text-xs font-semibold rounded-lg hover:bg-[#1e2a38] disabled:opacity-50 transition-colors"
                        >
                          {isRunning && submitted ? (
                            <span className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          ) : "Submit Code"}
                        </button>
                      </div>
                    </div>

                    {/* Test case results body */}
                    <div className="px-4 py-3">
                      {!isRunning && visibleResults.length === 0 && (
                        <p className="text-xs text-gray-400 py-2">Click "Run Code" to test against sample cases, or "Submit Code" to run all test cases.</p>
                      )}
                      {isRunning && (
                        <div className="flex items-center gap-2 py-2">
                          <span className="w-4 h-4 border-2 border-[#2D3A4A] border-t-transparent rounded-full animate-spin" />
                          <p className="text-xs text-gray-500">Executing your code...</p>
                        </div>
                      )}
                      {!isRunning && visibleResults[activeCase] && (() => {
                        const r = visibleResults[activeCase]
                        return (
                          <div className="grid grid-cols-3 gap-3">
                            <div>
                              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1.5">Input</p>
                              <div className="bg-gray-50 rounded-lg p-2.5 font-mono text-xs text-gray-700 min-h-[48px] whitespace-pre-wrap">
                                {r.input || "(no input)"}
                              </div>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1.5">Expected Output</p>
                              <div className="bg-gray-50 rounded-lg p-2.5 font-mono text-xs text-gray-700 min-h-[48px] whitespace-pre-wrap">
                                {r.expectedOutput}
                              </div>
                            </div>
                            <div>
                              <p className="text-[10px] font-bold text-gray-400 uppercase mb-1.5">
                                Your Output
                                {r.passed ? (
                                  <span className="ml-1.5 text-green-500">✓ Passed</span>
                                ) : (
                                  <span className="ml-1.5 text-red-500">✗ {r.status === "Accepted" ? "Wrong Answer" : r.status}</span>
                                )}
                              </p>
                              <div className={`rounded-lg p-2.5 font-mono text-xs min-h-[48px] whitespace-pre-wrap border ${
                                r.passed ? "bg-green-50 border-green-200 text-green-800" : "bg-red-50 border-red-200 text-red-800"
                              }`}>
                                {r.stderr ? r.stderr : r.actualOutput ?? "(no output)"}
                              </div>
                            </div>
                          </div>
                        )
                      })()}
                    </div>
                  </div>
                </div>
              </div>
            )
          })()}

          {/* Navigation buttons */}
          <div className="flex items-center justify-between mt-8">
            <button
              onClick={goPrev}
              disabled={currentQ === 0 && currentSection === 0}
              className="px-5 py-2.5 border border-gray-200 text-gray-600 text-sm font-semibold rounded-xl hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <div className="flex items-center gap-3">
              <button
                onClick={async () => {
                  await setAnswer(question._id, getAnswer(question._id)?.answer || "", section?.type || question.type, true);
                  goNext();
                }}
                className="px-5 py-2.5 border border-gray-200 text-gray-600 text-sm font-semibold rounded-xl hover:bg-gray-50"
              >
                Skip
              </button>
              <button
                onClick={async () => {
                  await setAnswer(question._id, getAnswer(question._id)?.answer || "", section?.type || question.type, true);
                  goNext();
                }}
                className="px-6 py-2.5 bg-[#2D3A4A] text-white text-sm font-bold rounded-xl hover:bg-[#1a2535]"
              >
                Save & Next
              </button>
            </div>
          </div>
        </main>

        {/* Right sidebar — question palette */}
        <aside className="w-64 bg-white border-l border-gray-200 flex flex-col overflow-y-auto shrink-0">
          {/* Legend */}
          <div className="p-4 border-b border-gray-100">
            <p className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3">Question Palette</p>
            <div className="grid grid-cols-2 gap-1.5">
              {(["answered", "not-answered", "review", "not-visited"] as QuestionStatus[]).map((s) => (
                <div key={s} className="flex items-center gap-1.5">
                  <span className={`w-3 h-3 rounded-sm ${statusColorMap[s]}`} />
                  <span className="text-[10px] text-gray-500 capitalize">{s.replace("-", " ")}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Per-section palette */}
          <div className="p-4 flex-1 space-y-5">
            {currentSection === -2 ? (
              // Coding Problems tab: show only coding questions in palette
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider truncate">Coding Problems</p>
                  <span className="text-xs text-[#10B981] font-semibold ml-1 shrink-0">
                    {exam.sections.flatMap(sec => sec.questions.filter(q => q.type === "coding")).filter((q) => { const a = getAnswer(q._id); return Array.isArray(a?.answer) ? a!.answer.some(Boolean) : !!a?.answer }).length}
                    /
                    {exam.sections.flatMap(sec => sec.questions.filter(q => q.type === "coding")).length}
                  </span>
                </div>
                <div className="grid grid-cols-6 gap-1.5">
                  {exam.sections.flatMap(sec => sec.questions.filter(q => q.type === "coding")).map((q, qi) => {
                    const status = getAnswer(q._id)?.isMarkedForReview
                      ? "review"
                      : (Array.isArray(getAnswer(q._id)?.answer) ? getAnswer(q._id)?.answer.some(Boolean) : !!getAnswer(q._id)?.answer)
                        ? "answered"
                        : "not-answered"
                    return (
                      <button
                        key={q._id}
                        onClick={() => { setCurrentSection(-2); setCurrentQ(qi) }}
                        className={`w-8 h-8 rounded-full text-xs font-semibold transition-all ${currentSection === -2 && currentQ === qi ? "ring-2 ring-offset-1 ring-[#2D3A4A] " : ""}${statusColorMap[status]}`}
                      >
                        {qi + 1}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              // Default: show per-section palette for non-coding questions
              exam.sections.map((sec, si) => {
                const nonCodingQuestions = sec.questions.filter(q => q.type !== "coding")
                if (nonCodingQuestions.length === 0) return null
                return (
                  <div key={si}>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-bold text-gray-500 uppercase tracking-wider truncate">{sec.name}</p>
                      <span className="text-xs text-[#10B981] font-semibold ml-1 shrink-0">
                        {nonCodingQuestions.filter((q) => { const a = getAnswer(q._id); return Array.isArray(a?.answer) ? a!.answer.some(Boolean) : !!a?.answer }).length}/{nonCodingQuestions.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-6 gap-1.5">
                      {nonCodingQuestions.map((q, qi) => {
                        const status = getAnswer(q._id)?.isMarkedForReview
                          ? "review"
                          : (Array.isArray(getAnswer(q._id)?.answer) ? getAnswer(q._id)?.answer.some(Boolean) : !!getAnswer(q._id)?.answer)
                            ? "answered"
                            : "not-answered"
                        return (
                          <button
                            key={q._id}
                            onClick={() => { setCurrentSection(si); setCurrentQ(qi) }}
                            className={`w-8 h-8 rounded-full text-xs font-semibold transition-all ${si === currentSection && qi === currentQ ? "ring-2 ring-offset-1 ring-[#2D3A4A] " : ""}${statusColorMap[status]}`}
                          >
                            {qi + 1}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Summary + submit */}
          <div className="p-4 border-t border-gray-100">
            {isStarted && <ProctoringCamera onFaceEvent={(evt) => {
              if (evt === "no-face") logEvent("no-face", "Face not visible in camera")
              else if (evt === "multiple-faces") logEvent("multiple-faces", "Multiple faces detected — possible plagiarism")
            }} />}
            <div className="text-xs space-y-1.5 text-gray-600 mb-3">
              {[
                { label: "Answered", val: answers.filter((a) => Array.isArray(a.answer) ? a.answer.some(Boolean) : !!a.answer).length, color: "text-[#10B981]" },
                { label: "Not Answered", val: totalQuestions - totalAnswered, color: "text-red-500" },
                { label: "Marked for Review", val: answers.filter((a) => a.isMarkedForReview).length, color: "text-[#F59E0B]" },
              ].map(({ label, val, color }) => (
                <div key={label} className="flex justify-between">
                  <span>{label}</span>
                  <span className={`font-semibold ${color}`}>{val}</span>
                </div>
              ))}
            </div>
            <button
              onClick={handleSubmitExam}
              disabled={submitting}
              className="w-full py-2.5 bg-[#10B981] text-white text-sm font-bold rounded-xl hover:bg-[#059669] transition-colors disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Exam"}
            </button>
          </div>
        </aside>
      </div>

      {/* Submission Confirmation Modal */}
      {showSubmitConfirm && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[#1a2535]/80 backdrop-blur-sm" onClick={() => setShowSubmitConfirm(false)} />
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md relative overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-[#2D3A4A] p-6 text-white text-center">
              <div className="w-16 h-16 bg-white/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <FileText size={32} />
              </div>
              <h3 className="text-xl font-bold">Ready to Submit?</h3>
              <p className="text-sm opacity-70">Please review your attempt summary below.</p>
            </div>
            
            <div className="p-6">
              <div className="grid grid-cols-2 gap-3 mb-6">
                <div className="bg-green-50 p-4 rounded-2xl border border-green-100">
                  <p className="text-[10px] font-bold text-green-600 uppercase mb-1">Answered</p>
                  <p className="text-2xl font-black text-green-700">{totalAnswered}</p>
                </div>
                <div className="bg-red-50 p-4 rounded-2xl border border-red-100">
                  <p className="text-[10px] font-bold text-red-600 uppercase mb-1">Remaining</p>
                  <p className="text-2xl font-black text-red-700">{totalQuestions - totalAnswered}</p>
                </div>
              </div>

              <div className="space-y-3 mb-8">
                <div className="flex items-center justify-between text-sm py-2 border-b border-gray-100">
                  <span className="text-gray-500 font-medium">Total Questions</span>
                  <span className="font-bold text-[#1a2535]">{totalQuestions}</span>
                </div>
                <div className="flex items-center justify-between text-sm py-2 border-b border-gray-100">
                  <span className="text-gray-500 font-medium">Marked for Review</span>
                  <span className="font-bold text-amber-500">{answers.filter(a => a.isMarkedForReview).length}</span>
                </div>
                <div className="flex items-center justify-between text-sm py-2 border-b border-gray-100">
                  <span className="text-gray-500 font-medium">Proctoring Warnings</span>
                  <span className={`font-bold ${procState.warnings > 0 ? "text-red-500" : "text-green-500"}`}>
                    {procState.warnings} / {exam.proctoring.maxWarnings}
                  </span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setShowSubmitConfirm(false)}
                  className="flex-1 py-3 border border-gray-200 text-gray-600 font-bold rounded-xl hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmSubmit}
                  className="flex-1 py-3 bg-[#10B981] text-white font-bold rounded-xl hover:bg-[#059669] shadow-lg shadow-green-200 transition-colors"
                >
                  Confirm & Submit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Micro-notification toasts */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 pointer-events-none text-right">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-sm font-semibold text-white animate-in slide-in-from-right-4 duration-300 ${
              t.type === "danger" ? "bg-red-600" : t.type === "info" ? "bg-blue-600" : "bg-amber-500"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-white/70 shrink-0" />
            {t.message}
          </div>
        ))}
      </div>
    </div>
  )
}
