import { NextResponse } from "next/server"
import connectDB from "@/lib/mongodb"
import Attempt from "@/models/Attempt"
import Exam from "@/models/Exam"

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    await connectDB()
    const attempt = await Attempt.findById(id).populate("examId")
    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 })
    return NextResponse.json({ attempt })
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const { answers } = await req.json()

    await connectDB()

    const attempt = await Attempt.findById(id).populate("examId")
    if (!attempt) {
      return NextResponse.json({ error: "Attempt not found" }, { status: 404 })
    }

    // Update answers explicitly
    const updatedAnswers = attempt.answers.map((ans: any) => {
      const g = answers.find((a: any) => a.questionId === ans.questionId)
      if (g) {
        return { ...ans, manualScore: g.manualScore }
      }
      return ans
    })

    // Assign back and mark modified
    attempt.answers = updatedAnswers
    attempt.markModified("answers")

    let newTotalScore = 0
    const exam = attempt.examId as any
    const sections = exam?.sections || []
    const allQuestions = sections.flatMap((s: any) => s.questions || [])

    attempt.answers.forEach((ans: any) => {
      const question = allQuestions.find((q: any) => q._id.toString() === ans.questionId)

      if (question) {
        // If a manual score was provided (even if 0), use it. 
        // We know it was provided because we just updated ans.manualScore in the previous loop 
        // based on the request body 'answers' array.
        const providedGrade = answers.find((a: any) => a.questionId === ans.questionId)
        
        if (providedGrade !== undefined) {
           newTotalScore += (ans.manualScore || 0)
        } else {
           // Fallback to auto-grading if not explicitly graded in this request
           if (ans.manualScore !== undefined && (attempt.isGraded || ans.manualScore > 0)) {
             newTotalScore += ans.manualScore
           } else if (ans.correct) {
             newTotalScore += question.marks || 0
           } else if (ans.marks) {
             newTotalScore += ans.marks || 0
           }
        }
      }
    })

    attempt.score = newTotalScore
    attempt.isGraded = true
    attempt.status = "graded"

    // Update percentage and passed status
    if (attempt.maxScore) {
      attempt.percentage = Math.round((newTotalScore / attempt.maxScore) * 100)
      const passMarks = (attempt.examId as any)?.passMarks || 40
      attempt.passed = attempt.percentage >= passMarks
    }

    await attempt.save()

    return NextResponse.json({ success: true, newScore: newTotalScore })
  } catch (error: any) {
    console.error("Grading error:", error)
    return NextResponse.json({ error: error.message }, { status: 500 })
  }
}
