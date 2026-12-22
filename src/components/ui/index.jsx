import { Link } from 'react-router-dom';
import { message } from '../../api/client';

export function Field({ label, error, as: Tag = 'input', children, ...props }) {
  return (
    <label>
      {label}
      <Tag aria-invalid={Boolean(error)} {...props}>{children}</Tag>
      {error && <span className="error" role="alert">{error.message}</span>}
    </label>
  );
}

export const Skeleton = () => <div className="skeleton" role="status" aria-label="Loading" />;

export function Empty({ title, to, action }) {
  return (
    <div className="panel">
      <h2>{title}</h2>
      {to && <Link className="btn" to={to}>{action}</Link>}
    </div>
  );
}

// Loading and error states for any React Query result
export function Query({ query, children }) {
  if (query.isPending) return <Skeleton />;
  if (query.isError) {
    return (
      <div className="panel" role="alert">
        <p className="error">{message(query.error)}</p>
        <button onClick={() => query.refetch()}>Try again</button>
      </div>
    );
  }
  return children(query.data);
}

export function Pager({ page, pages, onPage }) {
  if (pages <= 1) return null;
  return (
    <nav className="row" aria-label="Pages" style={{ marginTop: '1.5rem' }}>
      <button className="ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  );
}

export const Badge = ({ status }) => <span className={`badge ${status}`}>{status}</span>;
