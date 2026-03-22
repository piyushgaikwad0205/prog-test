import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"
import connectDB from "@/lib/mongodb"
import Exam from "@/models/Exam"

// GET /api/exams
export async function GET(req: Request) {
  try {
    await connectDB()
    const { searchParams } = new URL(req.url)
    const status = searchParams.get("status")
    const query = status ? { status } : {}
    const exams = await Exam.find(query).sort({ createdAt: -1 }).lean()
    return NextResponse.json({ exams })
  } catch (error) {
    console.error("Get exams error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}

// POST /api/exams
export async function POST(req: Request) {
  const session = await getSession()
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }
  try {
    await connectDB()
    const body = await req.json()
    console.log("Creating exam with body:", JSON.stringify(body, null, 2))
    const exam = await Exam.create({ ...body, createdBy: session.id })
    return NextResponse.json({ exam }, { status: 201 })
  } catch (error) {
    console.error("Create exam error detail:", error)
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 })
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
  }
}
