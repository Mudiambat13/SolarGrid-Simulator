import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Clock, RotateCcw, XCircle } from 'lucide-react';
import { ASSESSMENT_QUESTIONS, type AssessmentCategory } from '../../data/assessments';
import { getLocalizedText } from '../../data/lessons';
import type { Language } from '../../i18n/translations';
import { useSimulationStore } from '../../store/useSimulationStore';
import { KpiTile, ScadaPanel } from '../ui/ScadaPrimitives';

export const AssessmentModule: React.FC = () => {
  const language = useSimulationStore((s) => s.language);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(600); // 10-minute timed engineering exam
  const [levelFilter, setLevelFilter] = useState<number | 'all'>('all');

  const filteredQuestions =
    levelFilter === 'all'
      ? ASSESSMENT_QUESTIONS
      : ASSESSMENT_QUESTIONS.filter((q) => q.level === levelFilter);

  useEffect(() => {
    if (submitted) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [submitted]);

  const handleRestart = () => {
    setAnswers({});
    setSubmitted(false);
    setSecondsLeft(600);
  };

  const correctCount = filteredQuestions.filter((q) => answers[q.id] === q.correctIndex).length;
  const totalCount = filteredQuestions.length;
  const overallPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

  const categoryScore = (cat: AssessmentCategory) => {
    const qs = filteredQuestions.filter((q) => q.category === cat);
    if (qs.length === 0) return 100;
    const ok = qs.filter((q) => answers[q.id] === q.correctIndex).length;
    return Math.round((ok / qs.length) * 100);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-5">
      {/* Exam Header */}
      <div className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0f1623] flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            {language === 'fr'
              ? 'Évaluation & Examen Ingénierie Smart Grid'
              : 'Smart Grid Engineering Assessment & Exam'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {language === 'fr'
              ? 'QCM, calculs triphasés, diagnostic de défauts et séquences de manœuvre SCADA.'
              : 'Multiple-choice, three-phase calculations, fault diagnosis scenarios, and switching procedures.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={levelFilter}
            onChange={(e) => {
              const v = e.target.value;
              setLevelFilter(v === 'all' ? 'all' : Number(v));
              setSubmitted(false);
            }}
            className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
          >
            <option value="all">{language === 'fr' ? 'Tous les Niveaux (1–6)' : 'All Levels (1–6)'}</option>
            {[1, 2, 3, 4, 5, 6].map((lvl) => (
              <option key={lvl} value={lvl}>
                {language === 'fr' ? `Niveau ${lvl}` : `Level ${lvl}`}
              </option>
            ))}
          </select>

          <div className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] font-mono text-xs flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3.5 h-3.5 text-amber-500" />
            <span>{formatTimer(secondsLeft)}</span>
          </div>

          <button
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{language === 'fr' ? 'Nouvel Essai' : 'Retake Exam'}</span>
          </button>
        </div>
      </div>

      {/* Results Breakdown when Submitted */}
      {submitted && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <KpiTile
              label={language === 'fr' ? 'Score Global' : 'Overall Score'}
              value={`${overallPct}`}
              unit="%"
              tone={overallPct >= 70 ? 'running' : 'warning'}
              subtext={`${correctCount} / ${totalCount} ${language === 'fr' ? 'correctes' : 'correct'}`}
            />
            <KpiTile
              label={language === 'fr' ? 'Précision Technique' : 'Technical Accuracy'}
              value={`${categoryScore('technical_accuracy')}`}
              unit="%"
            />
            <KpiTile
              label={language === 'fr' ? 'Procédures SCADA' : 'Operating Procedure'}
              value={`${categoryScore('procedure')}`}
              unit="%"
            />
            <KpiTile
              label={language === 'fr' ? 'Diagnostic Défauts' : 'Fault Diagnosis'}
              value={`${categoryScore('fault_diagnosis')}`}
              unit="%"
            />
            <KpiTile
              label={language === 'fr' ? 'Principes Électriques' : 'Electrical Principles'}
              value={`${categoryScore('electrical_principles')}`}
              unit="%"
            />
          </div>
        </div>
      )}

      {/* Question Cards */}
      <div className="space-y-4">
        {filteredQuestions.map((q, qIdx) => {
          const chosen = answers[q.id];
          const isCorrect = chosen === q.correctIndex;

          return (
            <ScadaPanel
              key={q.id}
              title={`${qIdx + 1}. [${q.id} · LVL ${q.level}] ${q.format.replace(/_/g, ' ').toUpperCase()}`}
              subtitle={getLocalizedText(q.prompt, language)}
            >
              <div className="space-y-2 text-xs">
                {q.options[language as Language].map((opt, idx) => {
                  const isSelected = chosen === idx;
                  const isRightOpt = idx === q.correctIndex;
                  let cls =
                    'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#131b2b] hover:border-amber-500/50';
                  if (submitted) {
                    if (isRightOpt) {
                      cls = 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold';
                    } else if (isSelected && !isRightOpt) {
                      cls = 'border-red-500 bg-red-500/15 text-red-700 dark:text-red-300';
                    }
                  } else if (isSelected) {
                    cls = 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold';
                  }

                  return (
                    <button
                      key={idx}
                      disabled={submitted}
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: idx }))}
                      className={`w-full text-left px-3 py-2 rounded border transition-colors flex items-center justify-between gap-2 ${cls}`}
                    >
                      <span>{opt}</span>
                      {submitted && isRightOpt && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                      {submitted && isSelected && !isRightOpt && (
                        <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                      )}
                    </button>
                  );
                })}

                {submitted && (
                  <div
                    className={`mt-2 p-2.5 rounded border ${
                      isCorrect
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                        : 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200'
                    }`}
                  >
                    <span className="font-bold">
                      {isCorrect
                        ? language === 'fr'
                          ? 'Bonne réponse : '
                          : 'Correct: '
                        : language === 'fr'
                          ? 'Correction détaillée : '
                          : 'Detailed Explanation: '}
                    </span>
                    {getLocalizedText(q.explanation, language)}
                  </div>
                )}
              </div>
            </ScadaPanel>
          );
        })}
      </div>

      {/* Submit Action */}
      {!submitted && (
        <div className="flex justify-end">
          <button
            onClick={() => setSubmitted(true)}
            className="px-6 py-2.5 rounded font-semibold text-sm bg-emerald-600 text-white hover:bg-emerald-500"
          >
            {language === 'fr'
              ? `Soumettre l’Évaluation (${Object.keys(answers).length}/${totalCount} répondues)`
              : `Submit Assessment (${Object.keys(answers).length}/${totalCount} answered)`}
          </button>
        </div>
      )}
    </div>
  );
};
