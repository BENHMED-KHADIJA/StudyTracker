export default function PageHeading({ title, description, action, onAction, children }) {
  return (
    <section className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {(action || children) && (
        <div className="page-heading-actions">
          {children}
          {action && (
            <button className="add-btn" onClick={onAction}>
              {action}
            </button>
          )}
        </div>
      )}
    </section>
  )
}
