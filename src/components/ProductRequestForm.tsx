import { useEffect, useState, type FormEvent } from 'react';
import { useCategories } from '../hooks/queries/useCategories';
import { submitProductRequest, type ProductRequestItem } from '../lib/productRequests';
import { showToast } from '../lib/toastBus';

interface ProductRequestFormProps {
  initialQuery: string;
  onSuccess?: (result: ProductRequestItem) => void;
  onCancel?: () => void;
}

export function ProductRequestForm({ initialQuery, onSuccess, onCancel }: ProductRequestFormProps) {
  const { data: categories = [] } = useCategories();
  const [productName, setProductName] = useState(initialQuery);
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState<ProductRequestItem | null>(null);

  useEffect(() => {
    setProductName(initialQuery);
    setSubmitted(null);
  }, [initialQuery]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const trimmed = productName.trim();
    if (trimmed.length < 2) {
      showToast('Please enter a product name (at least 2 characters).', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitProductRequest({
        productName: trimmed,
        categoryId: categoryId ? Number(categoryId) : null,
        description,
      });
      setSubmitted(result);
      showToast(
        result.deduplicated
          ? 'Thanks! We added your vote to an existing request for this product.'
          : 'Product request submitted! Our team will review it.',
        'success',
      );
      onSuccess?.(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Could not submit your product request.';
      showToast(message, 'error');
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="product-request-card product-request-success" role="status">
        <i className="fa-solid fa-circle-check" aria-hidden="true"></i>
        <div>
          <h4>{submitted.deduplicated ? 'Request recorded' : 'Product request submitted'}</h4>
          <p>
            {submitted.deduplicated
              ? `We noted your interest in “${submitted.productName}”. It has already been requested (${submitted.requestCount} requests total) and is on our team’s radar.`
              : `We received your request for “${submitted.productName}”. Our team reviews customer requests to onboard relevant sellers and stock.`}
          </p>
        </div>
      </div>
    );
  }

  return (
    <form className="product-request-card" onSubmit={handleSubmit}>
      <div className="product-request-header">
        <h4>Request this product</h4>
        <p>Tell us what you are looking for so AgroBaba can source it from verified sellers.</p>
      </div>
      <div className="product-request-fields">
        <div className="form-group">
          <label htmlFor="pr-name">Product name</label>
          <input
            id="pr-name"
            type="text"
            required
            minLength={2}
            maxLength={180}
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
            placeholder="e.g. Fish Vaccination Equipment"
          />
        </div>
        <div className="form-group">
          <label htmlFor="pr-cat">Category <span className="label-optional">(optional)</span></label>
          <select id="pr-cat" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            <option value="">Select a category (optional)</option>
            {categories.filter((c) => c.level <= 2).map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="pr-desc">Additional details <span className="label-optional">(optional)</span></label>
          <textarea
            id="pr-desc"
            rows={2}
            maxLength={1000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Brand, quantity, size, or delivery state…"
          />
        </div>
      </div>
      <div className="product-request-actions">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit product request'}
        </button>
        {onCancel && (
          <button type="button" className="btn-outline" onClick={onCancel} disabled={submitting}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
