import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  FileWarning,
  Inbox,
  UserCheck,
  X,
} from 'lucide-react';
import type { NotificationItem } from '../types/automation';

const INITIAL_VISIBLE_ALERTS = 40;

interface NotificationCenterProps {
  notifications: NotificationItem[];
  onSelectNotification: (item: NotificationItem) => void;
}

export function NotificationCenter({
  notifications,
  onSelectNotification,
}: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const visibleNotifications = useMemo(
    () => notifications.filter((n) => !dismissedIds.has(n.id)),
    [notifications, dismissedIds],
  );
  const urgentCount = useMemo(
    () =>
      visibleNotifications.reduce(
        (count, n) => (n.severity === 'urgent' ? count + 1 : count),
        0,
      ),
    [visibleNotifications],
  );

  const renderedNotifications = useMemo(() => {
    if (showAll || visibleNotifications.length <= INITIAL_VISIBLE_ALERTS) {
      return visibleNotifications;
    }
    return visibleNotifications.slice(0, INITIAL_VISIBLE_ALERTS);
  }, [visibleNotifications, showAll]);

  const getIcon = (category: NotificationItem['category']) => {
    switch (category) {
      case 'follow-up':
        return CalendarClock;
      case 'inquiry':
        return Inbox;
      case 'invoice':
        return FileWarning;
      case 'conversion':
        return UserCheck;
      default:
        return AlertCircle;
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() =>
          setIsOpen((prev) => {
            if (prev) setShowAll(false);
            return !prev;
          })
        }
        aria-expanded={isOpen}
        aria-label={`Notifications (${visibleNotifications.length} active)`}
        className="relative inline-flex h-9 items-center gap-2 rounded-xl border border-slate-800 bg-[#0D1120] px-3 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
      >
        <Bell
          className={`h-4 w-4 ${
            urgentCount > 0 ? 'text-rose-400' : 'text-violet-400'
          }`}
          aria-hidden="true"
        />
        <span className="hidden sm:inline">Alerts</span>
        {visibleNotifications.length > 0 && (
          <span
            className={`font-mono text-[11px] font-semibold tabular-nums ${
              urgentCount > 0 ? 'text-rose-400' : 'text-violet-300'
            }`}
          >
            {visibleNotifications.length}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="region"
          aria-label="Workspace notifications"
          className="absolute right-0 z-50 mt-2 w-[90vw] max-w-md rounded-2xl border border-slate-800 bg-[#0D1120] shadow-2xl shadow-black/70 overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-100">
                Notification Center
              </h2>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {visibleNotifications.length} active operational alert
                {visibleNotifications.length === 1 ? '' : 's'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {visibleNotifications.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setDismissedIds(
                      new Set(visibleNotifications.map((n) => n.id)),
                    )
                  }
                  className="text-[11px] font-medium text-slate-400 hover:text-slate-200"
                >
                  Dismiss all
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close notifications"
                className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto divide-y divide-slate-800/70">
            {visibleNotifications.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <CheckCircle2
                  className="mx-auto h-8 w-8 text-emerald-400"
                  aria-hidden="true"
                />
                <p className="mt-2.5 text-sm font-medium text-slate-100">
                  All caught up
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  No overdue follow-ups, unanswered leads, or overdue invoices right now.
                </p>
              </div>
            ) : (
              <>
                {renderedNotifications.map((item) => {
                  const Icon = getIcon(item.category);
                  return (
                    <div
                      key={item.id}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-slate-800/35"
                    >
                      <div
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          item.severity === 'urgent'
                            ? 'bg-rose-500/15 text-rose-400'
                            : item.severity === 'warning'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-violet-500/15 text-violet-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectNotification(item);
                          setIsOpen(false);
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100 line-clamp-1">
                            {item.title}
                          </span>
                          <span className="shrink-0 font-mono text-[10px] text-slate-500 tabular-nums">
                            {item.dateLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400 line-clamp-2">
                          {item.description}
                        </p>
                      </button>
                    </div>
                  );
                })}
                {!showAll &&
                  visibleNotifications.length > INITIAL_VISIBLE_ALERTS && (
                    <div className="px-4 py-2.5 text-center bg-[#070913]">
                      <button
                        type="button"
                        onClick={() => setShowAll(true)}
                        className="text-xs font-medium text-violet-300 hover:text-violet-200"
                      >
                        Show all {visibleNotifications.length} alerts (
                        {visibleNotifications.length - INITIAL_VISIBLE_ALERTS}{' '}
                        more)
                      </button>
                    </div>
                  )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
