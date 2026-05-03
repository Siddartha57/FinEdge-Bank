function StatCard({ label, value, detail }) {
  return (
    <article className="stat-card card">
      <p className="stat-label">{label}</p>
      <h3>{value}</h3>
      {detail ? <p className="muted-text">{detail}</p> : null}
    </article>
  );
}

export default StatCard;
