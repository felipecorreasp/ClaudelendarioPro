import { useMemo, useState } from 'react';
import type { CalendarEvent } from '@/types';
import { currentSchoolSchedule, schoolEvents } from './schoolTimetable';
import { StudyTimerDialog } from './StudyControls';
import { StudyFriends, StudyProgress } from './StudyPanels';
import { studyEntries } from './studyCalendar';
import { addDays, dateKey, weekStart } from './studyPlan';
import { useStudy } from './useStudy';
import './study.css';

export function StudyPage({ page, events }: { page: 'progress' | 'friends'; events: CalendarEvent[] }) {
  const [school] = useState(currentSchoolSchedule);
  const week = dateKey(weekStart(new Date()));
  const plannerEvents = useMemo(() => {
    const monday = new Date(week + 'T12:00:00');
    const days = Array.from({ length: 7 }, (_, index) => addDays(monday, index));
    return [...studyEntries(events, days), ...schoolEvents(school, days)];
  }, [events, school, week]);
  const study = useStudy(plannerEvents);

  return <>
    {page === 'progress' ? <StudyProgress study={study} plan={study.currentPlan} /> : <StudyFriends study={study} />}
    {study.timerOpen && <StudyTimerDialog study={study} />}
  </>;
}
