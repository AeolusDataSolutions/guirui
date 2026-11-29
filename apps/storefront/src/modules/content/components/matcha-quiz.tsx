"use client"

import Image from "next/image"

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
  tastingNotes?: string
  image?: string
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
      track("Completed Matcha Quiz", {
        ...answers,
        RecommendedGrade: result.name,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, result?.name])

  if (done && result) {
    return (
      <div
        className="border border-mist-strong bg-paper-light"
        data-testid="quiz-result"
      >
        <div className="border-b border-mist p-6 small:p-8 flex flex-col xsmall:flex-row gap-6 xsmall:items-center justify-between">
          <div className="flex items-start gap-5">
            <div className="bg-ink text-paper-light px-4 py-3 flex items-center justify-center shrink-0">
              <span className="display text-4xl small:text-5xl tabular-nums">
                {gradeCode(result.level)}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <Eyebrow>Your grade</Eyebrow>
              <h2 className="editorial-heading text-3xl small:text-4xl">
                {result.name}
              </h2>
              {result.subtitle && (
                <p className="text-sm text-ink-muted">{result.subtitle}</p>
              )}
            </div>
          </div>

          {result.image && (
            <div className="relative w-24 h-24 shrink-0 border border-mist bg-paper overflow-hidden">
              <Image
                src={result.image}
                alt={result.name}
                fill
                sizes="96px"
                className="object-cover object-center"
              />
            </div>
          )}
        </div>

        <div className="p-6 small:p-8 flex flex-col gap-6">
          <div className="flex flex-col gap-2 max-w-[500px]">
            <p className="text-base text-ink-soft leading-relaxed">
              {result.description}
            </p>
            {result.tastingNotes && (
              <p className="font-mono text-xs text-ink-muted pt-1">
                Notes · {result.tastingNotes}
              </p>
            )}
          </div>

          <div className="flex flex-col xsmall:flex-row gap-3">
            <LocalizedClientLink
              href={`/products/${result.handle}`}
              className="btn-ink"
            >
              Shop {result.name}
              {result.price ? ` · from ${result.price}` : ""}
            </LocalizedClientLink>
            <LocalizedClientLink
              href="/products/fanjingshan-flight"
              className="btn-outline"
            >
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
          <div className="border-t border-mist pt-6 flex flex-col gap-3 max-w-[480px]">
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
            className="self-start font-mono text-xs uppercase tracking-[0.14em] text-ink underline underline-offset-4 hover:text-matcha"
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
    <div
      className="border border-mist-strong bg-paper-light"
      data-testid="quiz"
    >
      <div className="flex items-center justify-between border-b border-mist px-6 py-4">
        <div className="flex items-center gap-4">
          <Eyebrow className="text-ink">
            Question {step + 1} of {QUIZ_QUESTIONS.length}
          </Eyebrow>
          <div className="flex items-center gap-1.5" aria-hidden>
            {QUIZ_QUESTIONS.map((q, index) => (
              <span
                key={q.key}
                className={clx(
                  "h-1.5 w-5 transition-colors",
                  index <= step ? "bg-matcha" : "bg-mist"
                )}
              />
            ))}
          </div>
        </div>
        {step > 0 && (
          <button
            type="button"
            className="font-mono text-[11px] uppercase tracking-[0.14em] text-ink-muted underline underline-offset-4 hover:text-ink min-h-[32px]"
            onClick={() => {
              const prev = QUIZ_QUESTIONS[step - 1].key
              setAnswers(({ [prev]: _removed, ...rest }) => rest)
            }}
          >
            Back
          </button>
        )}
      </div>

      <fieldset className="p-6 small:p-8 flex flex-col gap-6">
        <legend className="editorial-heading text-2xl xsmall:text-3xl small:text-4xl leading-[1.12] mb-6">
          {question.question}
        </legend>
        <div className="grid grid-cols-1 xsmall:grid-cols-2 gap-3">
          {question.options.map((option) => (
            <button
              key={option.value}
              type="button"
              className="group bg-paper border border-mist-strong hover:border-ink hover:bg-paper-deep/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-matcha transition-colors text-left p-5 flex flex-col gap-1.5 min-h-[92px]"
              onClick={() =>
                setAnswers((prev) => ({ ...prev, [question.key]: option.value }))
              }
              data-testid={`quiz-option-${option.value}`}
            >
              <span className="font-serif text-xl small:text-2xl font-normal text-ink group-hover:text-matcha transition-colors">
                {option.label}
              </span>
              <span className="text-sm text-ink-soft leading-snug">
                {option.hint}
              </span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  )
}
