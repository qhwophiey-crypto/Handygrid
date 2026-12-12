/**
 * Owner: Member 5 (Admin Dashboard)
 * Purpose: Categories & services management — displays the real shared
 * catalog (data/categories.js) with search. Create/edit/archive connect once
 * the categories API exists; until then they surface the service-layer error
 * instead of mutating fake data.
 */
import { useEffect, useState } from 'react';
import usePageMeta from '../../hooks/usePageMeta.js';
import { fetchCategories, createCategory, updateCategory, archiveCategory } from '../../services/adminService.js';
import Icon from '../../components/common/Icon.jsx';

export default function CategoryManagementPage() {
  usePageMeta({ title: 'Categories & Services — Administration' });

  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [query, setQuery] = useState('');

  const load = async (q = '') => {
    setLoading(true);
    setError('');
    try {
      setCategories(await fetchCategories(q));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleSearch = (e) => {
    const value = e.target.value;
    setQuery(value);
    load(value);
  };

  // All three mutations currently resolve to the same honest outcome:
  // the endpoint does not exist yet. They live here so the wiring is done.
  const notConnected = (fn) => async () => {
    setNotice('');
    setError('');
    try {
      await fn();
      setNotice('Category updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreate = notConnected(() => createCategory({ name: '', slug: '', description: '', displayOrder: 0 }));
  const handleEdit = (cat) => notConnected(() => updateCategory(cat.id, {}))();
  const handleArchive = (cat) => notConnected(() => archiveCategory(cat.id))();

  return (
    <div>
      {error && (
        <div className="alert alert-danger d-flex align-items-start gap-2" role="alert">
          <Icon name="exclamation-triangle" className="mt-1" />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className="alert alert-success d-flex align-items-start gap-2" role="status">
          <Icon name="check-circle" className="mt-1" />
          <span>{notice}</span>
        </div>
      )}

      <div className="hg-admin-panel">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="hg-admin-search flex-grow-1">
            <Icon name="search" />
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder="Search categories…"
              value={query}
              onChange={handleSearch}
              aria-label="Search categories"
            />
          </div>
          <button
            type="button"
            className="btn btn-sm hg-btn-primary"
            onClick={handleCreate}
            title="Create a new category"
          >
            <Icon name="plus-lg" className="me-1" />
            New category
          </button>
        </div>

        {loading && (
          <p className="text-secondary mb-0" aria-live="polite">
            <Icon name="hourglass-split" className="me-2" />
            Loading categories…
          </p>
        )}

        {!loading && categories.length === 0 && (
          <p className="text-secondary text-center py-4 mb-0">No categories match your search.</p>
        )}

        {!loading && categories.length > 0 && (
          <ul className="list-unstyled mb-0 d-grid gap-3">
            {categories.map((cat) => (
              <li key={cat.id} className="hg-admin-queue-item">
                <div className="d-flex flex-wrap justify-content-between gap-3">
                  <div>
                    <p className="fw-bold text-hg-navy mb-1">
                      {cat.name}{' '}
                      <code className="small">{cat.slug}</code>
                    </p>
                    <p className="small text-secondary mb-2">{cat.description}</p>
                    <div className="d-flex flex-wrap gap-2">
                      {cat.examples.map((ex) => (
                        <span key={ex} className="hg-admin-doc-chip">{ex}</span>
                      ))}
                    </div>
                  </div>
                  <div className="d-flex flex-column gap-2 align-items-end">
                    <button
                      type="button"
                      className="btn btn-sm hg-btn-outline"
                      onClick={() => handleEdit(cat)}
                    >
                      <Icon name="pencil" className="me-1" />
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm hg-btn-outline"
                      onClick={() => handleArchive(cat)}
                    >
                      <Icon name="archive" className="me-1" />
                      Archive
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}