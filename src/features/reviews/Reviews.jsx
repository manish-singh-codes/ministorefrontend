import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { http, message } from '../../api/client';
import { useAuth } from '../../lib/store';
import { date } from '../../lib/format';
import { Query, Pager, Field } from '../../components/ui';

const schema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(1, 'Write a comment').max(1000),
});

function ReviewForm({ review, onSave, saving }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { rating: review?.rating || 5, comment: review?.comment || '' },
  });
  return (
    <form className="panel" onSubmit={handleSubmit(onSave)}>
      <h3>{review ? 'Edit your review' : 'Write a review'}</h3>
      <Field label="Rating" as="select" {...register('rating')}>
        {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}
      </Field>
      <Field label="Comment" as="textarea" rows="3" error={errors.comment} {...register('comment')} />
      <button disabled={saving}>Save review</button>
    </form>
  );
}

export default function Reviews({ product }) {
  const user = useAuth((s) => s.user);
  const [page, setPage] = useState(1);
  const queryClient = useQueryClient();
  const base = `/products/${product._id}/reviews`;
  const list = useQuery({ queryKey: ['reviews', product._id, page], queryFn: () => http.get(base, { params: { page, limit: 5 } }) });
  const mine = useQuery({ queryKey: ['reviews', product._id, 'mine', user?._id], queryFn: () => http.get(`${base}/me`), enabled: Boolean(user) });

  const change = useMutation({
    mutationFn: ({ method, url, data }) => http({ method, url, data }),
    onSuccess: (_d, { done }) => {
      toast.success(done);
      queryClient.invalidateQueries({ queryKey: ['reviews', product._id] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
    },
    onError: (error) => toast.error(message(error)),
  });

  const own = mine.data?.review;
  return (
    <section style={{ marginBlock: '2rem' }}>
      <h2>Reviews</h2>
      <p>{product.reviewCount ? `★ ${product.avgRating} out of 5 from ${product.reviewCount} reviews` : 'No reviews yet'}</p>
      <Query query={list}>
        {(d) => (
          <>
            {d.total > 0 && [5, 4, 3, 2, 1].map((n) => (
              <div className="row" key={n}>
                <span>{n} ★</span>
                <meter min="0" max={d.total} value={d.distribution[n] || 0} />
                <span>{d.distribution[n] || 0}</span>
              </div>
            ))}
            {d.items.map((r) => (
              <article key={r._id} className="line" style={{ display: 'block' }}>
                <strong>★ {r.rating} by {r.user?.name || 'Customer'}</strong>, {date(r.createdAt)}
                <p>{r.comment}</p>
                {(user?.role === 'admin' || r.user?._id === user?._id) && user && (
                  <button className="ghost" onClick={() => change.mutate({ method: 'delete', url: `/reviews/${r._id}`, done: 'Review deleted' })}>
                    Delete review
                  </button>
                )}
              </article>
            ))}
            <Pager page={d.page} pages={d.pages} onPage={setPage} />
          </>
        )}
      </Query>
      {user?.role === 'customer' && (own || mine.data?.canReview) && (
        <ReviewForm key={own?._id || 'new'} review={own} saving={change.isPending}
          onSave={(data) => change.mutate(own
            ? { method: 'patch', url: `/reviews/${own._id}`, data, done: 'Review saved' }
            : { method: 'post', url: base, data, done: 'Review saved' })} />
      )}
    </section>
  );
}
