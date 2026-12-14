export function Section({ id, kicker, title, lede, children, tone }) {
  return (
    <section id={id} className={`section ${tone ?? ""}`}>
      <div className="wrap">
        <header className="section-head">
          {kicker ? <p className="kicker">{kicker}</p> : null}
          <h2>{title}</h2>
          {lede ? <p className="lede">{lede}</p> : null}
        </header>
        {children}
      </div>
    </section>
  );
}

export function Callout({ kind = "note", title, children }) {
  return (
    <aside className={`callout ${kind}`}>
      {title ? <strong>{title}</strong> : null}
      <div>{children}</div>
    </aside>
  );
}
