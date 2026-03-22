import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import connectDB from "@/lib/mongodb"
import Exam from "@/models/Exam"
import Attempt from "@/models/Attempt"

// GET /api/admin/stats
export async function GET() {
  const session = await getSession()
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    await connectDB()
    const [totalExams, activeExams, attempts, allExams] = await Promise.all([
      Exam.countDocuments(),
      Exam.countDocuments({ status: "active" }),
      Attempt.countDocuments(),
      Exam.find({}, "sections"),
    ])

    const totalQuestions = allExams.reduce((sum, exam) => {
      return sum + exam.sections.reduce((s: number, sec: { questions: unknown[] }) => s + sec.questions.length, 0)
    }, 0)

    const thisMonth = new Date()
    thisMonth.setDate(1)
    thisMonth.setHours(0, 0, 0, 0)
    const examsThisMonth = await Exam.countDocuments({ createdAt: { $gte: thisMonth } })
    const studentsThisMonth = await Attempt.countDocuments({ startedAt: { $gte: thisMonth } })

    return NextResponse.json({
      totalExams,
      activeExams,
      totalQuestions,
      studentsEnrolled: attempts,
      examsThisMonth,
      studentsThisMonth,
    })
  } catch (error) {
    console.error("Stats error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
