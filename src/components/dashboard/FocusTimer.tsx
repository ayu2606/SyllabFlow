import { useEffect, useState } from 'react';
import { Pause, Play, Plus, RotateCcw, Timer } from 'lucide-react';
import type { Subject } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { useToast } from '@/components/ui/Toast';
import { Button, Card, Select } from '@/components/ui/Primitives';
import { formatMinutes } from '@/lib/utils';

const PRESETS = [
  { label: '25m', minutes: 25 },
  { label: '45m', minutes: 45 },
  { label: '60m', minutes: 60 },
];

export function FocusTimer({ subjects }: { subjects: Subject[] }) {
  const { state, dispatch } = useAcademicStore();
  const { pushToast } = useToast();
  const [selectedSubjectId, setSelectedSubjectId] = useState(subjects[0]?.id || '');
  const [durationMin, setDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [justLogged, setJustLogged] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSubjectId && subjects[0]?.id) {
      setSelectedSubjectId(subjects[0].id);
    }
  }, [subjects, selectedSubjectId]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          if (selectedSubjectId) {
            dispatch({
              type: 'LOG_STUDY_MINUTES',
              payload: { subjectId: selectedSubjectId, minutes: durationMin },
            });
            setJustLogged(`+${durationMin}m logged!`);
            window.setTimeout(() => setJustLogged(null), 3500);
          }
          return durationMin * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, durationMin, selectedSubjectId, dispatch]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const logNow = () => {
    const elapsedMin = Math.max(1, Math.round((durationMin * 60 - secondsLeft) / 60));
    if (!selectedSubjectId) return;
    dispatch({
      type: 'LOG_STUDY_MINUTES',
      payload: { subjectId: selectedSubjectId, minutes: elapsedMin },
    });
    setRunning(false);
    setSecondsLeft(durationMin * 60);
    setJustLogged(`+${elapsedMin}m logged!`);
    window.setTimeout(() => setJustLogged(null), 3000);
  };

  const logQuick = (minutes: number) => {
    if (!selectedSubjectId) return;
    dispatch({
      type: 'LOG_STUDY_MINUTES',
      payload: { subjectId: selectedSubjectId, minutes },
    });
    const sub = subjects.find((s) => s.id === selectedSubjectId);
    pushToast(`Logged +${minutes}m for ${sub?.code || 'subject'}`);
  };

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const todayMinutes = state.studyLogs
    .filter((l) => l.completedAt.startsWith(todayPrefix))
    .reduce((acc, l) => acc + l.minutes, 0);
  const dailyGoalMin = Math.max(30, Math.round(state.dashboardConfig.dailyStudyHours * 60));
  const goalPct = Math.min(100, Math.round((todayMinutes / dailyGoalMin) * 100));

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Timer className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">Focus Session</h3>
        </div>
        <div className="flex gap-1">
          {PRESETS.map((p) => (
            <button
              key={p.minutes}
              type="button"
              onClick={() => {
                setRunning(false);
                setDurationMin(p.minutes);
                setSecondsLeft(p.minutes * 60);
              }}
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors ${
                durationMin === p.minutes
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="text-center py-2">
        <div className="font-mono-num text-4xl font-bold tracking-tight text-[var(--text)]">
          {mins}:{secs}
        </div>
        {justLogged && (
          <div className="mt-1 text-xs font-medium text-[var(--success)]">{justLogged}</div>
        )}
      </div>

      {subjects.length > 0 && (
        <div className="mt-3">
          <Select
            value={selectedSubjectId}
            onChange={(e) => setSelectedSubjectId(e.target.value)}
            className="text-xs py-1.5"
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="mt-3 flex items-center gap-2">
        <Button
          variant="primary"
          size="sm"
          className="flex-1"
          onClick={() => setRunning((r) => !r)}
        >
          {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {running ? 'Pause' : 'Start Focus'}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          title="Reset timer"
          onClick={() => {
            setRunning(false);
            setSecondsLeft(durationMin * 60);
          }}
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </Button>
        {secondsLeft < durationMin * 60 && (
          <Button variant="soft" size="sm" onClick={logNow}>
            Log
          </Button>
        )}
      </div>

      {/* Quick manual log & today's goal progress */}
      <div className="mt-3.5 border-t border-[var(--border)] pt-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="text-[var(--text-muted)]">Today&apos;s Goal</span>
          <span className="font-mono-num font-semibold text-[var(--text)]">
            {formatMinutes(todayMinutes)} / {formatMinutes(dailyGoalMin)} ({goalPct}%)
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
          <div
            className="h-full rounded-full bg-[var(--success)] transition-all duration-300"
            style={{ width: `${goalPct}%` }}
          />
        </div>
        {subjects.length > 0 && (
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[11px] text-[var(--text-muted)]">Quick log:</span>
            <div className="flex gap-1.5">
              <Button variant="ghost" size="sm" className="px-2 py-1 text-[11px]" onClick={() => logQuick(15)}>
                <Plus className="h-3 w-3" /> 15m
              </Button>
              <Button variant="ghost" size="sm" className="px-2 py-1 text-[11px]" onClick={() => logQuick(30)}>
                <Plus className="h-3 w-3" /> 30m
              </Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
