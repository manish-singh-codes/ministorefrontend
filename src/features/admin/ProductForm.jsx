import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { http, applyServerErrors } from '../../api/client';
import { toCents } from '../../lib/format';
import { Field } from '../../components/ui';

const required = z.string().trim().min(1, 'Required');
const count = z.string().regex(/^\d+$/, 'Enter a whole number');
const base = {
  name: required.max(150), sku: required.max(50), category: required, description: required.max(5000),
  price: z.string().refine((v) => v !== '' && Number(v) >= 0, 'Enter a price'),
  images: z.any(),
};

export default function ProductForm({ product, categories, onDone }) {
  const [removed, setRemoved] = useState([]);
  const { register, handleSubmit, watch, setError, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(z.object(product ? base : { ...base, stock: count })),
    defaultValues: {
      name: product?.name || '', sku: product?.sku || '', description: product?.description || '',
      category: product?.category?._id || '', price: product ? String(product.price / 100) : '', stock: '0',
    },
  });
  const selected = watch('images');
  const files = useMemo(() => Array.from(selected || []), [selected]);
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews]);
  const kept = (product?.images || []).filter((i) => !removed.includes(i.publicId));

  async function submit({ images: _images, price, ...values }) {
    if (kept.length + files.length > 4) return setError('images', { message: 'At most 4 images' });
    if (files.some((f) => f.size > 3 * 1024 * 1024)) return setError('images', { message: 'Each image must be under 3 MB' });
    const body = new FormData();
    Object.entries({ ...values, price: toCents(price) }).forEach(([k, v]) => body.append(k, v));
    removed.forEach((id) => body.append('removeImages', id));
    files.forEach((f) => body.append('images', f));
    try {
      await (product ? http.patch(`/admin/products/${product._id}`, body) : http.post('/admin/products', body));
      toast.success('Product saved');
      onDone();
    } catch (error) {
      applyServerErrors(error, setError);
    }
  }

  return (
    <form className="panel" onSubmit={handleSubmit(submit)}>
      <h2>{product ? `Edit ${product.name}` : 'New product'}</h2>
      <div className="split">
        <div>
          <Field label="Name" error={errors.name} {...register('name')} />
          <Field label="SKU" error={errors.sku} {...register('sku')} />
          <Field label="Price (₹)" type="number" step="0.01" min="0" error={errors.price} {...register('price')} />
          {!product && <Field label="Stock" type="number" min="0" error={errors.stock} {...register('stock')} />}
        </div>
        <div>
          <Field label="Category" as="select" error={errors.category} {...register('category')}>
            <option value="">Choose a category</option>
            {categories.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
          </Field>
          <Field label="Description" as="textarea" rows="4" error={errors.description} {...register('description')} />
          <Field label="Add images" type="file" multiple accept="image/jpeg,image/png,image/webp" error={errors.images} {...register('images')} />
          <div className="row">
            {kept.map((i) => (
              <figure key={i.publicId} style={{ margin: 0 }}>
                <img src={i.url} alt="Current product" width="80" height="80" />
                <button type="button" className="ghost" onClick={() => setRemoved([...removed, i.publicId])}>Remove</button>
              </figure>
            ))}
            {previews.map((url, i) => <img key={url} src={url} alt={`New image ${i + 1}`} width="80" height="80" />)}
          </div>
        </div>
      </div>
      {errors.root && <p className="error" role="alert">{errors.root.message}</p>}
      <div className="row">
        <button disabled={isSubmitting}>Save product</button>
        <button type="button" className="ghost" onClick={onDone}>Close</button>
      </div>
    </form>
  );
}
