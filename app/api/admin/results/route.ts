import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import connectDB from "@/lib/mongodb"
import Attempt from "@/models/Attempt"
import Exam from "@/models/Exam"

// GET /api/admin/results
export async function GET(req: Request) {
  const session = await getSession()
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    await connectDB()
    const { searchParams } = new URL(req.url)
    const examId = searchParams.get("examId")
    const query = examId ? { examId, status: { $ne: "in-progress" } } : { status: { $ne: "in-progress" } }

    const attempts = await Attempt.find(query).sort({ submittedAt: -1 }).lean()
    const examIds = [...new Set(attempts.map((a) => a.examId))]
    const exams = await Exam.find({ _id: { $in: examIds } }, "title subject").lean()
    const examMap = Object.fromEntries(exams.map((e) => [e._id.toString(), e]))

    const enriched = attempts.map((a) => ({
      ...a,
      examId: a.examId.toString(), // Ensure ID is string
      examTitle: examMap[a.examId]?.title || "Unknown",
      examSubject: examMap[a.examId]?.subject || "",
      isGraded: !!a.isGraded
    }))

    return NextResponse.json({ results: enriched })
  } catch (error) {
    console.error("Results error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
