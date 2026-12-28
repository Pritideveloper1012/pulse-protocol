function duration(s: number) {
  return [
    [86400, "d"],
    [3600, "h"],
    [60, "m"],
    [1, "s"],
  ]
    .map(([n, u]) => {
      const k = Math.floor(s / Number(n));
      s %= Number(n);
      return k ? k + String(u) : "";
    })
    .filter(Boolean)
    .join(" ");
}
export function Timeline({
  pulse,
  grace,
  count,
}: {
  pulse: number;
  grace: number;
  count: number;
}) {
  if (
    !Number.isInteger(pulse) ||
    !Number.isInteger(grace) ||
    pulse < 15 ||
    grace < 5 ||
    pulse > 31536000 ||
    grace > 2592000
  )
    return <p>Enter valid pulse and grace intervals to preview release.</p>;
  return (
    <section
      className="rounded-xl border border-[#254149] bg-[#081319] p-4"
      aria-label="Handoff preview"
    >
      <div className="micro">
        Handoff preview · {count} {count === 1 ? "recipient" : "recipients"}
      </div>
      <ol className="my-4 grid grid-cols-3 text-sm">
        {["Check-in", "Warning", "Release"].map((label, i) => (
          <li key={label} className="relative border-t border-[#405660] pt-3">
            <span
              className={
                "absolute -top-1 left-0 size-2 rounded-full " +
                (i === 2 ? "bg-amber-300" : "bg-teal-300")
              }
            />
            {label}
            <div className="font-mono text-xs text-slate-300">
              {
                ["Start", "+" + duration(pulse), "+" + duration(pulse + grace)][
                  i
                ]
              }
            </div>
          </li>
        ))}
      </ol>
      <p className="text-sm">
        If you miss a check-in, you have {duration(grace)} of grace before
        release. Checking in restarts the schedule.
      </p>
      {pulse < 3600 && (
        <p className="mt-2 text-sm text-amber-200">
          Short timer. Use sample data for testing. Release cannot be undone.
        </p>
      )}
    </section>
  );
}
