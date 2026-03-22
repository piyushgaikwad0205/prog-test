import { NextResponse } from "next/server"
import { getSession } from "@/lib/auth"

// Regex patterns to detect question types and extract content
const MCQ_OPTION_RE = /^[A-Da-d][.)]\s+(.+)$/
const BLANK_RE = /_{2,}/g
const TRUE_FALSE_RE = /\b(true|false)\b/i
const QUESTION_NUMBER_RE = /^(?:Q(?:uestion)?\.?\s*)?(\d+)[.)]\s+(.+)/i

interface ExtractedQuestion {
  type: "mcq" | "truefalse" | "descriptive" | "fillblanks"
  questionText: string
  difficulty: "easy" | "medium" | "hard"
  marks: number
  options?: string[]
  correctAnswer?: string
  explanation?: string
  blanks?: { answer: string; alsoAccept: string[] }[]
  caseInsensitive?: boolean
  wordLimit?: string
  modelAnswer?: string
  rubric?: string[]
}

function detectDifficulty(text: string): "easy" | "medium" | "hard" {
  const lower = text.toLowerCase()
  if (lower.includes("[hard]") || lower.includes("(hard)") || lower.includes("difficulty: hard")) return "hard"
  if (lower.includes("[easy]") || lower.includes("(easy)") || lower.includes("difficulty: easy")) return "easy"
  return "medium"
}

function detectMarks(text: string): number {
  const match = text.match(/\[(\d+)\s*marks?\]/i) || text.match(/\((\d+)\s*marks?\)/i)
  return match ? parseInt(match[1]) : 2
}

function extractMCQOptions(lines: string[]): { options: string[]; correctAnswer: string } {
  const options: string[] = []
  let correctAnswer = ""
  for (const line of lines) {
    const m = line.match(MCQ_OPTION_RE)
    if (m) {
      const opt = m[1].replace(/\s*\*\s*$/, "").replace(/^\*\s*/, "")
      const isCorrect = line.includes("*") || line.includes("[correct]") || line.toLowerCase().includes("(correct)")
      options.push(opt)
      if (isCorrect && !correctAnswer) correctAnswer = String.fromCharCode(65 + options.length - 1)
    }
  }
  return { options, correctAnswer: correctAnswer || (options.length > 0 ? "A" : "") }
}

export async function POST(req: Request) {
  const session = await getSession()
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const formData = await req.formData()
    const file = formData.get("file") as File | null
    if (!file) return NextResponse.json({ error: "No file uploaded" }, { status: 400 })
    if (file.type !== "application/pdf") return NextResponse.json({ error: "File must be a PDF" }, { status: 400 })

    // Dynamically import pdf-parse to avoid edge runtime issues
    const pdfParse = (await import("pdf-parse")).default
    const buffer = Buffer.from(await file.arrayBuffer())
    const parsed = await pdfParse(buffer)
    const text = parsed.text

    // Split into question blocks
    const lines = text.split("\n").map(l => l.trim()).filter(Boolean)
    const questions: ExtractedQuestion[] = []
    let currentLines: string[] = []
    let inQuestion = false

    const processBlock = (block: string[]) => {
      if (block.length === 0) return
      const fullText = block.join(" ")
      const questionLine = block[0]
      const marks = detectMarks(fullText)
      const difficulty = detectDifficulty(fullText)
      const cleanText = questionLine.replace(/\[.*?\]/g, "").replace(/\(.*?marks?\)/gi, "").trim()

      // Detect Fill in Blanks
      if (BLANK_RE.test(fullText)) {
        const blanksCount = (fullText.match(BLANK_RE) || []).length
        questions.push({
          type: "fillblanks",
          questionText: cleanText,
          difficulty, marks,
          blanks: Array.from({ length: blanksCount }, () => ({ answer: "", alsoAccept: [] })),
          caseInsensitive: true,
        })
        return
      }

      // Detect True/False
      const isTF = TRUE_FALSE_RE.test(fullText) && (fullText.toLowerCase().includes("true or false") || fullText.toLowerCase().includes("true/false"))
      if (isTF) {
        questions.push({
          type: "truefalse",
          questionText: cleanText,
          difficulty, marks,
          correctAnswer: "True",
          explanation: "",
        })
        return
      }

      // Detect MCQ (has A. B. C. D. options)
      const optionLines = block.filter(l => MCQ_OPTION_RE.test(l))
      if (optionLines.length >= 2) {
        const { options, correctAnswer } = extractMCQOptions(block)
        questions.push({
          type: "mcq",
          questionText: cleanText,
          difficulty, marks,
          options: options.length > 0 ? options : ["", "", "", ""],
          correctAnswer,
          explanation: "",
        })
        return
      }

      // Default: Descriptive
      questions.push({
        type: "descriptive",
        questionText: cleanText,
        difficulty, marks,
        wordLimit: "",
        modelAnswer: "",
        rubric: [],
      })
    }

    for (const line of lines) {
      const isNewQuestion = QUESTION_NUMBER_RE.test(line)
      if (isNewQuestion) {
        if (inQuestion && currentLines.length > 0) processBlock(currentLines)
        const m = line.match(QUESTION_NUMBER_RE)
        currentLines = [m ? m[2] : line]
        inQuestion = true
      } else if (inQuestion) {
        currentLines.push(line)
      }
    }
    if (inQuestion && currentLines.length > 0) processBlock(currentLines)

    // Fallback: if no numbered questions found, try splitting by blank lines
    if (questions.length === 0) {
      const blocks = text.split(/\n{2,}/).map(b => b.trim()).filter(b => b.length > 20)
      for (const block of blocks.slice(0, 30)) {
        const blockLines = block.split("\n").map(l => l.trim()).filter(Boolean)
        if (blockLines.length > 0) processBlock(blockLines)
      }
    }

    return NextResponse.json({ questions, count: questions.length })
  } catch (error) {
    console.error("PDF parse error:", error)
    return NextResponse.json({ error: "Failed to parse PDF. Make sure it is a text-based PDF." }, { status: 500 })
  }
}
