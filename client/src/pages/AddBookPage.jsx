import { useState } from 'react';
import { useNavigate } from 'react-router';
import { api } from '../api';
import { CATEGORIES, FORMATS } from '../format';
import ErrorMessage from '../components/ErrorMessage';

const MAX_COVER_BYTES = 2 * 1024 * 1024;

export default function AddBookPage() {
  const navigate = useNavigate();
  const [fields, setFields] = useState({ title: '', author: '', description: '', category: CATEGORIES[0] });
  const [stock, setStock] = useState(() => Object.fromEntries(FORMATS.map((format) => [format, { offered: false, copies: 1 }])));
  const [cover, setCover] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const setField = (name) => (event) => setFields({ ...fields, [name]: event.target.value });
  const setFormat = (format, change) => setStock({ ...stock, [format]: { ...stock[format], ...change } });

  async function handleSubmit(event) {
    event.preventDefault();
    const formats = FORMATS.filter((format) => stock[format].offered).map((format) => ({
      format,
      copies: Number(stock[format].copies),
    }));
    if (formats.length === 0) {
      setError({ message: 'Choose at least one format.' });
      return;
    }
    // The server checks this too; checking here saves a slow upload that would fail.
    if (cover && cover.size > MAX_COVER_BYTES) {
      setError({ message: 'The cover image must be 2 MB or smaller.' });
      return;
    }

    const form = new FormData();
    Object.entries(fields).forEach(([name, value]) => form.append(name, value));
    // Form fields are text, so the list of formats is sent as JSON.
    form.append('formats', JSON.stringify(formats));
    if (cover) {
      form.append('cover', cover);
    }

    setError(null);
    setBusy(true);
    try {
      const { book } = await api.addBook(form);
      navigate(`/books/${book.id}`);
    } catch (err) {
      setError(err);
      setBusy(false);
    }
  }

  return (
    <section className="narrow">
      <h1>Add a book</h1>
      <form className="stack" onSubmit={handleSubmit}>
        <label>
          Title
          <input required maxLength={200} value={fields.title} onChange={setField('title')} />
        </label>
        <label>
          Author
          <input required maxLength={120} value={fields.author} onChange={setField('author')} />
        </label>
        <label>
          Description
          <textarea required maxLength={2000} rows={4} value={fields.description} onChange={setField('description')} />
        </label>
        <label>
          Category
          <select value={fields.category} onChange={setField('category')}>
            {CATEGORIES.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <fieldset>
          <legend>Formats and copies</legend>
          {FORMATS.map((format) => (
            <div key={format} className="format-row">
              <label className="inline">
                <input
                  type="checkbox"
                  checked={stock[format].offered}
                  onChange={(event) => setFormat(format, { offered: event.target.checked })}
                />
                {format}
              </label>
              <input
                type="number"
                min={0}
                step={1}
                aria-label={`${format} copies`}
                disabled={!stock[format].offered}
                value={stock[format].copies}
                onChange={(event) => setFormat(format, { copies: event.target.value })}
              />
            </div>
          ))}
        </fieldset>
        <label>
          Cover image (JPEG, PNG or WebP, up to 2 MB)
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            required
            onChange={(event) => setCover(event.target.files[0] ?? null)}
          />
        </label>
        <ErrorMessage error={error} />
        <button type="submit" disabled={busy}>
          {busy ? 'Uploading…' : 'Add the book'}
        </button>
      </form>
    </section>
  );
}
