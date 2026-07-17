import { useForm } from 'react-hook-form';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { collectionAPI, permitAPI } from '../../services/api';
import { toDateInputValue } from '../../utils/helpers';

export default function CollectionForm({ collection, onSuccess }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: collection ? {
      ...collection,
      collectionDate: toDateInputValue(collection.collectionDate),
      amount: parseFloat(collection.amount),
    } : {},
  });

  const { data: permits } = useQuery({
    queryKey: ['permitsList'],
    queryFn: () => permitAPI.getAll({ limit: 1000 }).then((r) => r.data.data),
  });

  const mutation = useMutation({
    mutationFn: (data) => collection ? collectionAPI.update(collection.id, data) : collectionAPI.create(data),
    onSuccess: () => { toast.success(collection ? 'Updated' : 'Created'); onSuccess(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const onSubmit = (data) => {
    mutation.mutate({
      ...data,
      permitId: parseInt(data.permitId, 10),
      amount: parseFloat(data.amount),
    });
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="label">Permit</label>
        <select className="input-field" {...register('permitId', { required: 'Permit is required' })}>
          <option value="">Select permit</option>
          {permits?.map((p) => <option key={p.id} value={p.id}>{p.permNo} - {p.permHoldr}</option>)}
        </select>
        {errors.permitId && <p className="text-red-500 text-xs mt-1">{errors.permitId.message}</p>}
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">OR Number</label>
          <input className="input-field" {...register('orNumber', { required: 'Required' })} />
        </div>
        <div>
          <label className="label">Amount (₱)</label>
          <input type="number" step="0.01" className="input-field" {...register('amount', { required: 'Required', min: 0.01 })} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Collection Date</label>
          <input type="date" className="input-field" {...register('collectionDate', { required: 'Required' })} />
        </div>
        <div>
          <label className="label">Collector</label>
          <input className="input-field" {...register('collector')} />
        </div>
      </div>
      <div>
        <label className="label">Remarks</label>
        <textarea className="input-field" rows={2} {...register('remarks')} />
      </div>
      <button type="submit" disabled={mutation.isPending} className="btn-primary w-full">
        {mutation.isPending ? 'Saving...' : collection ? 'Update' : 'Create'}
      </button>
    </form>
  );
}
