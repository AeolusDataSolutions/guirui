"use client"

import { track } from "@lib/klaviyo"
import { methodPath, selectMethods } from "@lib/preparation"
import { gradeCode } from "@lib/util/grade"
import {
  QUIZ_QUESTIONS,
  QuizAnswers,
  recommendGrade,
} from "@lib/util/quiz"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Eyebrow } from "@modules/common/components/label"
import { clx } from "@modules/common/components/ui"
import NewsletterForm from "@modules/marketing/components/newsletter-form"
import { useEffect, useState } from "react"

export type QuizGrade = {
  level: number
  name: string
  handle: string
  subtitle: string
  description: string
  price?: string
  use?: string[]
  kind?: string
}

export default function MatchaQuiz({ grades }: { grades: QuizGrade[] }) {
  const [answers, setAnswers] = useState<Partial<QuizAnswers>>({})
  const step = QUIZ_QUESTIONS.findIndex((q) => !answers[q.key])
  const done = step === -1
  const level = done ? recommendGrade(answers as QuizAnswers) : null
  const result = grades.find((g) => g.level === level)
  const guide = result
    ? selectMethods({ kind: result.kind, use: result.use })[0]?.method
    : undefined

  useEffect(() => {
    if (done && result) {
      track("Completed Matcha Quiz", { ...answers, RecommendedGrade: result.name })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, result?.name])

  if (done && result) {
    return (
      <div className="label-box bg-paper" data-testid="quiz-result">
        <div className="grid grid-cols-[auto_1fr] border-b-rule border-ink">
          <div className="bg-ink text-paper px-6 py-5 flex items-center">
            <span className="display text-7xl">{gradeCode(result.level)}</span>
          </div>
          <div className="px-6 py-5 flex flex-col justify-center gap-1">
            <Eyebrow>Your grade</Eyebrow>
            <span className="display text-5xl">{result.name}</span>
            <span className="text-sm text-ink-muted">{result.subtitle}</span>
          </div>
        </div>
        <div className="p-6 flex flex-col gap-5">
          <p className="text-ink-soft leading-relaxed">{result.description}</p>
          <div className="flex flex-col xsmall:flex-row gap-3">
            <LocalizedClientLink href={`/products/${result.handle}`} className="btn-ink">
              Shop {result.name}
              {result.price ? ` · from ${result.price}` : ""}
            </LocalizedClientLink>
            <LocalizedClientLink href="/products/fanjingshan-flight" className="btn-outline">
              Or taste all six first
            </LocalizedClientLink>
          </div>
          {guide && (
            <p className="text-sm text-ink-soft">
              How to prepare it:{" "}
              <LocalizedClientLink
                href={methodPath(guide.id)}
                className="font-mono text-xs uppercase tracking-label text-ink underline underline-offset-4 hover:text-matcha-dark"
              >
                {guide.name} guide →
              </LocalizedClientLink>
            </p>
          )}
          <div className="border-t-rule border-ink pt-5 flex flex-col gap-3">
            <Eyebrow>Get brewing notes for {result.name}</Eyebrow>
            <NewsletterForm
              source="Find your matcha"
              cta="Send"
              properties={{
                quiz_grade: `${gradeCode(result.level)} ${result.name}`,
                quiz_drink: String(answers.drink),
                quiz_taste: String(answers.taste),
                quiz_budget: String(answers.budget),
              }}
            />
          </div>
          <button
            type="button"
            className="self-start font-mono text-xs uppercase tracking-label underline underline-offset-4"
            onClick={() => setAnswers({})}
          >
            Start over
          </button>
        </div>
      </div>
    )
  }

  const question = QUIZ_QUESTIONS[step]

  return (
    <div className="label-box bg-paper" data-testid="quiz">
      <div className="flex justify-between border-b-rule border-ink px-5 py-3">
        <Eyebrow className="text-ink">
          Question {step + 1} of {QUIZ_QUESTIONS.length}
        </Eyebrow>
        {step > 0 && (
          <button
            type="button"
            className="label-eyebrow underline underline-offset-4"
            onClick={() => {
              const prev = QUIZ_QUESTIONS[step - 1].key
              setAnswers(({ [prev]: _removed, ...rest }) => rest)
            }}
          >
            Back
          </button>
        )}
      </div>
      <fieldset className="p-5 small:p-8 flex flex-col gap-6">
        <legend className="sr-only">{question.question}</legend>
        <p className="display text-4xl small:text-5xl" aria-hidden>
          {question.question}
        </p>
        <div className="grid grid-cols-1 xsmall:grid-cols-2 gap-[1.5px] bg-ink border-rule border-ink">
          {question.options.map((option) => (
            <button
              key={option.value}
              type="button"
              className={clx(
                "bg-paper hover:bg-ink hover:text-paper transition-colors text-left p-5 flex flex-col gap-1"
              )}
              onClick={() =>
                setAnswers((prev) => ({ ...prev, [question.key]: option.value }))
              }
              data-testid={`quiz-option-${option.value}`}
            >
              <span className="display text-2xl">{option.label}</span>
              <span className="text-sm opacity-70">{option.hint}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}

