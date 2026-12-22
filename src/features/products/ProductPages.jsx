import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { http } from '../../api/client';
import { useAuth } from '../../lib/store';
import { money, toCents } from '../../lib/format';
import { Query, Empty, Pager, Field } from '../../components/ui';
import { useCart } from '../cart/useCart';
import Reviews from '../reviews/Reviews';

const useCategories = () => useQuery({ queryKey: ['categories'], queryFn: () => http.get('/categories') });
const useProducts = (params) =>
  useQuery({ queryKey: ['products', params], queryFn: () => http.get('/products', { params }), placeholderData: keepPreviousData });

function Cards({ products }) {
  return (
    <ul className="grid" style={{ listStyle: 'none', padding: 0 }}>
      {products.map((p) => (
        <li className="card" key={p._id}>
          <Link to={`/products/${p.slug}`}>
            <img src={p.images[0]?.url} alt={p.name} width="600" height="600" loading="lazy" />
            <h3>{p.name}</h3>
            <span className="price">{money(p.price)}</span>
            <div>{p.reviewCount ? `★ ${p.avgRating} (${p.reviewCount})` : 'No reviews yet'}</div>
            {p.stock === 0 && <span className="error">Out of stock</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}

export function Home() {
  const categories = useCategories();
  const featured = useProducts({ sort: 'rating', limit: 8 });
  return (
    <>
      <section className="hero">
        <h1>Gear, clothes and things for home</h1>
        <p>Pick what you need and pay securely.</p>
        <Query query={categories}>
          {(list) => (
            <div className="row">
              {list.map((c) => <Link className="btn" key={c._id} to={`/products?category=${c.slug}`}>{c.name}</Link>)}
            </div>
          )}
        </Query>
      </section>
      <h2>Featured products</h2>
      <Query query={featured}>
        {(d) => (d.items.length ? <Cards products={d.items} /> : <Empty title="No products yet" />)}
      </Query>
    </>
  );
}

const rupees = z.string().refine((v) => v === '' || Number(v) >= 0, 'Enter 0 or more');
const priceSchema = z.object({ min: rupees, max: rupees });

function PriceFilter({ min, max, onApply }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(priceSchema),
    defaultValues: { min: min ? String(min / 100) : '', max: max ? String(max / 100) : '' },
  });
  return (
    <form onSubmit={handleSubmit((v) => onApply({ minPrice: v.min && toCents(v.min), maxPrice: v.max && toCents(v.max) }))}>
      <Field label="Minimum price (₹)" type="number" min="0" error={errors.min} {...register('min')} />
      <Field label="Maximum price (₹)" type="number" min="0" error={errors.max} {...register('max')} />
      <button className="ghost">Apply price</button>
    </form>
  );
}

export function ProductList() {
  const [params, setParams] = useSearchParams();
  const values = Object.fromEntries(params);
  const q = values.q || '';
  const [text, setText] = useState(q);
  const categories = useCategories();
  const query = useProducts(values);

  // Changing any filter returns to page 1
  const update = (changes, options) =>
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      if (!('page' in changes)) next.delete('page');
      for (const [key, value] of Object.entries(changes)) {
        if (value === '' || value === false) next.delete(key);
        else next.set(key, value);
      }
      return next;
    }, options);

  useEffect(() => setText(q), [q]);
  useEffect(() => {
    if (text === q) return undefined;
    const timer = setTimeout(() => update({ q: text }, { replace: true }), 400);
    return () => clearTimeout(timer);
  }, [text]); // eslint-disable-line react-hooks/exhaustive-deps

  const select = (name, label, options) => (
    <Field label={label} as="select" value={values[name] || ''} onChange={(e) => update({ [name]: e.target.value })}>
      {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </Field>
  );

  return (
    <>
      <h1>Shop</h1>
      <div className="split side">
        <aside>
          <Field label="Search" type="search" maxLength={100} value={text} onChange={(e) => setText(e.target.value)} />
          {select('category', 'Category', [['', 'All categories'], ...(categories.data || []).map((c) => [c.slug, c.name])])}
          {select('sort', 'Sort by', [['', 'Newest'], ['price_asc', 'Price: low to high'], ['price_desc', 'Price: high to low'], ['rating', 'Top rated']])}
          {select('minRating', 'Rating', [['', 'Any rating'], ['4', '4 stars and up'], ['3', '3 stars and up']])}
          <label className="row">
            <input type="checkbox" style={{ width: 'auto' }} checked={values.inStock === 'true'}
              onChange={(e) => update({ inStock: e.target.checked && 'true' })} />
            In stock only
          </label>
          <PriceFilter key={`${values.minPrice}-${values.maxPrice}`} min={values.minPrice} max={values.maxPrice} onApply={update} />
        </aside>
        <section aria-busy={query.isFetching}>
          <Query query={query}>
            {(d) =>
              d.items.length ? (
                <>
                  <p>{d.total} products</p>
                  <Cards products={d.items} />
                  <Pager page={d.page} pages={d.pages} onPage={(page) => update({ page })} />
                </>
              ) : (
                <Empty title="No products match these filters" to="/products" action="Clear filters" />
              )
            }
          </Query>
        </section>
      </div>
    </>
  );
}

function Detail({ product, related }) {
  const [active, setActive] = useState(0);
  const user = useAuth((s) => s.user);
  const { add } = useCart();
  const image = product.images[active];
  return (
    <>
      <div className="split">
        <div className="gallery">
          <img src={image?.url} alt={product.name} width="600" height="600" />
          <div className="row" style={{ marginTop: '.5rem' }}>
            {product.images.length > 1 && product.images.map((img, i) => (
              <button className="ghost" key={img.publicId} onClick={() => setActive(i)} aria-label={`Show image ${i + 1}`} aria-pressed={i === active}>
                <img src={img.url} alt="" width="56" height="56" style={{ width: 56 }} />
              </button>
            ))}
          </div>
        </div>
        <div>
          <h1>{product.name}</h1>
          <p className="price">{money(product.price)}</p>
          <p>{product.description}</p>
          <p className={product.stock ? 'ok' : 'error'}>
            {product.stock === 0 ? 'Out of stock' : product.stock < 5 ? `Only ${product.stock} left` : 'In stock'}
          </p>
          {user?.role !== 'admin' && (
            <button disabled={!product.stock || add.isPending} onClick={() => add.mutate(product)}>Add to cart</button>
          )}
        </div>
      </div>
      <Reviews product={product} />
      {related.length > 0 && (
        <>
          <h2>Related products</h2>
          <Cards products={related} />
        </>
      )}
    </>
  );
}

export function ProductDetail() {
  const { slug } = useParams();
  const query = useQuery({ queryKey: ['product', slug], queryFn: () => http.get(`/products/${slug}`) });
  return <Query query={query}>{(d) => <Detail key={d.product._id} {...d} />}</Query>;
}
