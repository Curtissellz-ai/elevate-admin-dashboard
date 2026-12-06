import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { isFollowUpOverdue } from '../services/followUps';
import type { FollowUpItem } from '../types/automation';
import { getTodayIsoDate } from '../utils/formatters';

interface FollowUpCalendarProps {
  followUps: FollowUpItem[];
  selectedDate: string | null;
  onSelectDate: (isoDate: string | null) => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function FollowUpCalendar({
  followUps,
  selectedDate,
  onSelectDate,
}: FollowUpCalendarProps) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const todayIso = getTodayIsoDate();

  const itemsByDate = useMemo(() => {
    const map = new Map<
      string,
      { total: number; overdue: number; completed: number; open: number }
    >();
    for (const item of followUps) {
      if (!item.dueDate) continue;
      const entry = map.get(item.dueDate) ?? {
        total: 0,
        overdue: 0,
        completed: 0,
        open: 0,
      };
      entry.total += 1;
      if (item.status === 'Completed') {
        entry.completed += 1;
      } else {
        entry.open += 1;
        if (isFollowUpOverdue(item)) {
          entry.overdue += 1;
        }
      }
      map.set(item.dueDate, entry);
    }
    return map;
  }, [followUps]);

  const calendarCells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-indexed offset (0 = Mon ... 6 = Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{
      isoDate: string;
      dayNum: number;
      inCurrentMonth: boolean;
    }> = [];

    // Leading days from previous month
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startOffset - 1; i >= 0; i -= 1) {
      const d = new Date(year, month - 1, prevMonthLastDay - i);
      cells.push({
        isoDate: getTodayIsoDate(d),
        dayNum: d.getDate(),
        inCurrentMonth: false,
      });
    }

    // Current month days
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      cells.push({
        isoDate: getTodayIsoDate(d),
        dayNum: day,
        inCurrentMonth: true,
      });
    }

    // Trailing days to complete 6 rows (or 5 if exact)
    const remainder = cells.length % 7;
    if (remainder !== 0) {
      const needed = 7 - remainder;
      for (let i = 1; i <= needed; i += 1) {
        const d = new Date(year, month + 1, i);
        cells.push({
          isoDate: getTodayIsoDate(d),
          dayNum: d.getDate(),
          inCurrentMonth: false,
        });
      }
    }

    return cells;
  }, [cursor]);

  const monthLabel = new Intl.DateTimeFormat('en-GB', {
    month: 'long',
    year: 'numeric',
  }).format(cursor);

  const handleJumpToday = () => {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    onSelectDate(todayIso);
  };

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-[#0D1120] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">{monthLabel}</h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Select a date to filter scheduled follow-ups
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleJumpToday}
            className="h-8 rounded-lg border border-slate-800 bg-[#070913] px-2.5 text-xs font-medium text-slate-300 hover:border-violet-500/40 hover:text-white"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() =>
              setCursor(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1),
              )
            }
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-300 hover:border-violet-500/40 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() =>
              setCursor(
                (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1),
              )
            }
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#070913] text-slate-300 hover:border-violet-500/40 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Weekday Header */}
      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-1.5 text-[11px] font-medium text-slate-500"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Days Grid */}
      <div className="mt-1 grid grid-cols-7 gap-1">
        {calendarCells.map((cell) => {
          const stats = itemsByDate.get(cell.isoDate);
          const isToday = cell.isoDate === todayIso;
          const isSelected = selectedDate === cell.isoDate;

          return (
            <button
              key={cell.isoDate}
              type="button"
              onClick={() =>
                onSelectDate(isSelected ? null : cell.isoDate)
              }
              aria-pressed={isSelected}
              className={`flex min-h-[54px] flex-col items-start justify-between rounded-xl border p-1.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 ${
                isSelected
                  ? 'border-violet-500 bg-violet-600/20 text-white'
                  : isToday
                    ? 'border-violet-500/45 bg-[#070913] text-slate-100'
                    : cell.inCurrentMonth
                      ? 'border-slate-800/70 bg-[#070913]/60 text-slate-200 hover:border-slate-700'
                      : 'border-transparent bg-transparent text-slate-600 hover:bg-slate-900/40'
              }`}
            >
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  isToday
                    ? 'font-bold text-violet-300'
                    : cell.inCurrentMonth
                      ? 'font-medium'
                      : 'text-slate-600'
                }`}
              >
                {cell.dayNum}
              </span>

              {stats && stats.total > 0 && (
                <div className="flex w-full items-center justify-between gap-1 font-mono text-[10px] tabular-nums">
                  {stats.overdue > 0 ? (
                    <span className="font-semibold text-rose-400">
                      {stats.overdue} late
                    </span>
                  ) : stats.open > 0 ? (
                    <span className="font-semibold text-violet-300">
                      {stats.open} due
                    </span>
                  ) : (
                    <span className="text-emerald-400">{stats.completed} done</span>
                  )}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-rose-400 font-mono">late = Overdue</span>
          <span className="text-violet-300 font-mono">due = Scheduled</span>
          <span className="text-emerald-400 font-mono">done = Completed</span>
        </div>
        {selectedDate && (
          <button
            type="button"
            onClick={() => onSelectDate(null)}
            className="text-violet-300 hover:underline"
          >
            Clear selected date
          </button>
        )}
      </div>
    </div>
  );
}
