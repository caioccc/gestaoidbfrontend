import { describe, expect, it } from 'vitest';
import { getGrowthGroupAttendanceInsights } from './growthGroupAttendanceInsights';

function meeting(group: number, groupName: string, status: 'REALIZADO' | 'CANCELADO', present: number, absent: number) {
  return {
    group,
    group_name: groupName,
    status,
    attendances: Array.from({ length: present + absent }, (_, index) => ({
      member: index + 1,
      person_name: '',
      is_visitor: false,
      present: index < present,
    })),
  };
}

describe('getGrowthGroupAttendanceInsights', () => {
  it('calculates weighted participation and ranks realized group attendance', () => {
    const result = getGrowthGroupAttendanceInsights([
      meeting(1, 'GC Um', 'REALIZADO', 2, 0),
      meeting(2, 'GC Dois', 'REALIZADO', 3, 1),
      meeting(3, 'GC Três', 'REALIZADO', 2, 3),
      meeting(4, 'GC Quatro', 'REALIZADO', 0, 3),
      meeting(5, 'GC Cancelado', 'CANCELADO', 5, 0),
    ]);

    expect(result.averageRate).toBe(50);
    expect(result.top3.map((row) => row.key)).toEqual([1, 2, 3]);
    expect(result.atRiskTop3.map((row) => row.key)).toEqual([4, 3]);
    expect(result.groupsWithData).toBe(4);
  });

  it('leaves reports without attendance records unranked', () => {
    const result = getGrowthGroupAttendanceInsights([
      {
        group: 1,
        group_name: 'GC Sem presença',
        status: 'REALIZADO',
        attendances: [],
      },
    ]);

    expect(result.averageRate).toBe(0);
    expect(result.groupsWithData).toBe(0);
    expect(result.top3).toEqual([]);
    expect(result.atRiskTop3).toEqual([]);
  });
});
