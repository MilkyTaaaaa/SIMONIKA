export default function StatCard({ label, value, unit, note, tone = 'plain', side }) {
  return (
    <article className={`stat stat--${tone}`}>
      <p className="stat__label">{label}</p>
      <div className="stat__row">
        <p className="stat__value">
          <span>{value}</span>
          {unit && <span className="stat__unit" style={{ fontSize: '18px', fontWeight: 600, color: '#0f172a', marginLeft: '6px' }}>{unit}</span>}
        </p>
        {side && <p className="stat__side">{side}</p>}
      </div>
      {note && <p className="stat__note">{note}</p>}
    </article>
  );
}
