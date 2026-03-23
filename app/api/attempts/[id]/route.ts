import { NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Attempt from "@/models/Attempt"
import Exam from "@/models/Exam"
import { IQuestion } from "@/models/Exam"

// GET /api/attempts/[id]
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB()
    const { id } = await params
    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return NextResponse.json({ error: "Not found" }, { status: 404 })
    }
    const attempt = await Attempt.findById(id).populate("examId", "title totalMarks passMarks duration subject settings sections").lean()
    if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 })
    const examData = attempt.examId as Record<string, unknown> | null
    const showResults = (examData as any)?.settings?.showResults ?? true
    
    // Sanitize attempt data if results are hidden
    const sanitizedAttempt = { ...attempt }
    if (!showResults) {
      delete (sanitizedAttempt as any).score
      delete (sanitizedAttempt as any).percentage
      delete (sanitizedAttempt as any).passed
      delete (sanitizedAttempt as any).manualScore
      if (sanitizedAttempt.answers) {
        sanitizedAttempt.answers = sanitizedAttempt.answers.map((ans: any) => {
          const { correct, marks, manualScore, ...rest } = ans
          return rest
        })
      }
    }

    return NextResponse.json({ attempt: sanitizedAttempt, showResults })
  } catch (error) {
    console.error("[v0] Get attempt error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// PATCH /api/attempts/[id] - save answers
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB()
    const { id } = await params
    const body = await req.json()

    const update: Record<string, unknown> = {}
    if (body.answers !== undefined) update.answers = body.answers
    if (body.proctoring !== undefined) update.proctoring = body.proctoring
    if (body.timeLeft !== undefined) update.timeLeft = body.timeLeft
    update.lastSavedAt = new Date()

    const attempt = await Attempt.findByIdAndUpdate(id, { $set: update }, { returnDocument: "after" })
    if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 })
    return NextResponse.json({ attempt })
  } catch (error) {
    console.error("[v0] Save attempt error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST /api/attempts/[id]/submit - submit and calculate score
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await connectDB()
    const { id } = await params
    const body = await req.json()

    const attempt = await Attempt.findById(id)
    if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 })

    if (body.answers) attempt.answers = body.answers
    if (body.proctoring) attempt.proctoring = body.proctoring
    if (body.autoSubmit) attempt.proctoring.autoSubmitted = true

    // Calculate score
    const exam = await Exam.findById(attempt.examId)
    let score = 0
    let maxScore = 0

    if (exam) {
      for (const section of exam.sections) {
        for (const q of section.questions as IQuestion[]) {
          maxScore += q.marks
          const studentAnswer = attempt.answers.find(
            (a: { questionId: string }) => a.questionId === q._id?.toString()
          )
          if (!studentAnswer) continue

          if (q.type === "mcq" || q.type === "truefalse") {
            const correct = Array.isArray(q.correctAnswer)
              ? q.correctAnswer[0]
              : q.correctAnswer
            if (studentAnswer.answer === correct) score += q.marks
          } else if (q.type === "fillblanks" && q.blanks) {
            const studentAnswers = Array.isArray(studentAnswer.answer)
              ? studentAnswer.answer
              : [studentAnswer.answer]
            let blankScore = 0
            q.blanks.forEach((blank: { answer: string }, i: number) => {
              if (
                studentAnswers[i] &&
                studentAnswers[i].trim() === blank.answer.trim()
              ) {
                blankScore += q.marks / q.blanks!.length
              }
            })
            score += blankScore
          } else if (q.type === "coding") {
            // Auto-grade based on test results saved when student clicked "Submit Code"
            const testResults = (studentAnswer as Record<string, unknown>).testResults as { passed: boolean }[] | undefined
            const totalCases = (studentAnswer as Record<string, unknown>).totalCases as number | undefined
            const totalPassed = (studentAnswer as Record<string, unknown>).totalPassed as number | undefined
            if (testResults && testResults.length > 0) {
              const scoringMode = (q as unknown as { scoringMode?: string }).scoringMode || "partial"
              const passed = totalPassed ?? testResults.filter(r => r.passed).length
              const total = totalCases ?? testResults.length
              if (scoringMode === "all") {
                // All-or-nothing: only award marks if ALL test cases pass
                if (passed === total) score += q.marks
              } else {
                // Partial: award proportional marks (rounded to 2 decimal places)
                score += q.marks * (passed / total)
              }
            }
            // If student never submitted code, coding question scores 0
          }
        }
      }
    }

    attempt.status = body.autoSubmit ? "auto-submitted" : "submitted"
    attempt.submittedAt = new Date()
    attempt.timeSpent = body.timeSpent || 0
    attempt.score = Math.round(score * 100) / 100
    attempt.maxScore = maxScore
    attempt.percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0
    // passed = scored at least passMarks (absolute, not relative)
    attempt.passed = exam ? attempt.score >= exam.passMarks : false

    await attempt.save()
    const showResults = exam?.settings?.showResults ?? true
    
    // Sanitize attempt data if results are hidden
    const sanitizedAttempt = { ...attempt.toObject() }
    if (!showResults) {
      delete (sanitizedAttempt as any).score
      delete (sanitizedAttempt as any).percentage
      delete (sanitizedAttempt as any).passed
      delete (sanitizedAttempt as any).manualScore
      if (sanitizedAttempt.answers) {
        sanitizedAttempt.answers = sanitizedAttempt.answers.map((ans: any) => {
          const { correct, marks, manualScore, ...rest } = ans
          return rest
        })
      }
    }

    return NextResponse.json({ attempt: sanitizedAttempt, showResults })
  } catch (error) {
    console.error("[v0] Submit attempt error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
