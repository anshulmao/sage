import { useMemo } from "react";

export function CheckInHeatmap({
  activities,
  onSelect,
  selected,
}: {
  activities: { logged_at: string }[];
  onSelect?: (date: string) => void;
  selected?: string | null;
}) {
  const weeks = 12;
  const days = weeks * 7;

  const grid = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const cells: { date: string; key: string; count: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(d.getDate() - i);
      cells.push({ date: d.toDateString(), key: d.toISOString().slice(0, 10), count: 0 });
    }
    for (const a of activities) {
      const k = new Date(a.logged_at).toDateString();
      const c = cells.find((x) => x.date === k);
      if (c) c.count++;
    }
    return cells;
  }, [activities, days]);

  const color = (n: number) =>
    n === 0
      ? "var(--border)"
      : n === 1
      ? "var(--sage-300)"
      : n === 2
      ? "var(--sage-400)"
      : "var(--sage-500)";

  // chunk into weeks (columns)
  const cols: typeof grid[] = [];
  for (let i = 0; i < grid.length; i += 7) cols.push(grid.slice(i, i + 7));

  return (
    <div className="overflow-x-auto scrollbar-hide -mx-2 px-2">
      <div className="flex gap-[3px]">
        <div className="flex flex-col gap-[3px] mr-1 pt-3">
          {["M", "", "W", "", "F", "", ""].map((d, i) => (
            <span key={i} className="h-[10px] text-[9px] text-[var(--light)] leading-[10px]">{d}</span>
          ))}
        </div>
        {cols.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-[3px]">
            {week.map((cell) => {
              const isSel = selected === cell.key;
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => onSelect?.(cell.key)}
                  title={`${cell.date} · ${cell.count}`}
                  className="size-[10px] rounded-[2px] transition"
                  style={{
                    backgroundColor: color(cell.count),
                    outline: isSel ? "2px solid var(--dark)" : "none",
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
