import type { GrowthGroupMeetingReport } from '../types';

type AttendanceReport = Pick<GrowthGroupMeetingReport, 'group' | 'group_name' | 'status' | 'attendances'>;

export type AttendanceInsight = {
  key: number;
  name: string;
  rate: number;
  present: number;
  total: number;
};

export function getGrowthGroupAttendanceInsights(reports: readonly AttendanceReport[]) {
  const totalsByGroup = new Map<number, { name: string; present: number; total: number }>();
  let presentTotal = 0;
  let attendanceTotal = 0;

  reports.forEach((report) => {
    if (report.status !== 'REALIZADO') return;

    const attendances = report.attendances || [];
    if (attendances.length === 0) return;

    const group = totalsByGroup.get(report.group) || {
      name: report.group_name,
      present: 0,
      total: 0,
    };

    attendances.forEach((attendance) => {
      group.total += 1;
      attendanceTotal += 1;
      if (attendance.present) {
        group.present += 1;
        presentTotal += 1;
      }
    });

    totalsByGroup.set(report.group, group);
  });

  const rows: AttendanceInsight[] = Array.from(totalsByGroup.entries()).map(([key, group]) => ({
    key,
    name: group.name,
    rate: Math.round((group.present / group.total) * 100),
    present: group.present,
    total: group.total,
  }));
  const top3 = [...rows]
    .sort((a, b) => b.rate - a.rate || b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, 3);
  const atRiskTop3 = rows
    .filter((row) => row.rate < 50)
    .sort((a, b) => a.rate - b.rate || b.total - a.total || a.name.localeCompare(b.name))
    .slice(0, 3);

  return {
    averageRate: attendanceTotal > 0 ? Math.round((presentTotal / attendanceTotal) * 100) : 0,
    groupsWithData: rows.length,
    top3,
    atRiskTop3,
  };
}
