export default function ErrorMessage({ error }) {
  if (!error) {
    return null;
  }
  const details = Array.isArray(error.details) ? error.details : [];
  return (
    <div className="alert alert-error" role="alert">
      <p>{error.message || String(error)}</p>
      {details.length > 0 && (
        <ul>
          {details.map((detail) => (
            <li key={`${detail.path}-${detail.message}`}>
              {detail.path ? `${detail.path}: ` : ''}
              {detail.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
