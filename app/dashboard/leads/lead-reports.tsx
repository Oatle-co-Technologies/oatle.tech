import styles from "./lead-reports.module.css";

const timeZone = "Africa/Johannesburg";
const calendarDate = new Intl.DateTimeFormat("sv-SE", {
  timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const displayDate = new Intl.DateTimeFormat("en-ZA", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "numeric",
});

type LeadActivity = {
  created_at?: string | null;
  last_contacted_at: string | null;
  next_follow_up_at: string | null;
};

function businessDate(value: string | null | undefined) {
  if (!value) return "";
  // Legacy timestamps without an offset represent UTC.
  const date = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(value) ? value : value + "Z");
  return Number.isNaN(date.getTime()) ? "" : calendarDate.format(date);
}

function addCalendarDays(key: string, days: number) {
  const date = new Date(key + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export default function LeadReports({ leads, loading }: {
  leads: LeadActivity[];
  loading: boolean;
}) {
  const today = calendarDate.format(new Date());
  const day = new Date(today + "T00:00:00Z").getUTCDay();
  const monday = addCalendarDays(today, -((day + 6) % 7));
  const sunday = addCalendarDays(monday, 6);
  const periods = [
    { title: "Daily report", start: today, end: today },
    { title: "Weekly report", start: monday, end: sunday },
  ];

  return (
    <section className={styles.reports} aria-labelledby="lead-reports-heading">
      <h2 id="lead-reports-heading">Lead reports</h2>
      <p>South Africa time · Monday to Sunday</p>
      {loading ? <p role="status">Loading reports…</p> : (
        <div className={styles.grid}>
          {periods.map(({ title, start, end }) => {
            const count = (field: keyof LeadActivity) => leads.filter((lead) => {
              const date = businessDate(lead[field]);
              return date >= start && date <= end;
            }).length;

            return (
              <article className="dashboard-panel" key={title}>
                <h3>{title}</h3>
                <p>{displayDate.formatRange(new Date(start), new Date(end))}</p>
                <dl className={styles.metrics}>
                  <div><dt>New leads</dt><dd>{count("created_at")}</dd></div>
                  <div><dt>Leads last contacted</dt><dd>{count("last_contacted_at")}</dd></div>
                  <div><dt>Follow-ups scheduled</dt><dd>{count("next_follow_up_at")}</dd></div>
                </dl>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
