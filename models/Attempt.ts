import mongoose, { Schema, Document } from "mongoose"

export interface IAttempt extends Document {
  _id: string
  examId: string
  studentName: string
  studentEmail: string
  rollNumber: string
  startedAt: Date
  submittedAt?: Date
  timeSpent?: number
  status: "in-progress" | "submitted" | "auto-submitted"
  answers: {
    questionId: string
    sectionType: string
    answer: string | string[]
    isMarkedForReview?: boolean
    testResults?: any
    totalPassed?: number
    totalCases?: number
  }[]
  score?: number
  maxScore?: number
  percentage?: number
  passed?: boolean
  proctoring: {
    warnings: number
    events: {
      type: "tab-switch" | "face-not-detected" | "fullscreen-exit" | "multiple-faces" | "no-face"
      timestamp: Date
      details?: string
    }[]
    autoSubmitted?: boolean
  }
  timeLeft?: number
  lastSavedAt?: Date
}

const AttemptSchema = new Schema<IAttempt>(
  {
    examId: { type: Schema.Types.ObjectId, ref: "Exam", required: true, index: true },
    studentName: { type: String, required: true },
    studentEmail: { type: String, required: true },
    rollNumber: { type: String, required: true },
    startedAt: { type: Date, default: Date.now },
    submittedAt: Date,
    timeSpent: Number,
    status: { type: String, enum: ["in-progress", "submitted", "auto-submitted"], default: "in-progress" },
    answers: [
      {
        questionId: String,
        sectionType: String,
        answer: Schema.Types.Mixed,
        isMarkedForReview: { type: Boolean, default: false },
        testResults: Schema.Types.Mixed,
        totalPassed: Number,
        totalCases: Number,
      },
    ],
    score: Number,
    maxScore: Number,
    percentage: Number,
    passed: Boolean,
    proctoring: {
      warnings: { type: Number, default: 0 },
      events: [
        {
          type: { type: String, enum: ["tab-switch", "face-not-detected", "fullscreen-exit", "multiple-faces", "no-face"] },
          timestamp: { type: Date, default: Date.now },
          details: String,
        },
      ],
      autoSubmitted: { type: Boolean, default: false },
    },
    timeLeft: Number,
    lastSavedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
)

export default mongoose.models.Attempt
  ? (mongoose.models.Attempt as mongoose.Model<IAttempt>)
  : mongoose.model<IAttempt>("Attempt", AttemptSchema)
