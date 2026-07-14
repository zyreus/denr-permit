import { useForm } from 'react-hook-form';
import { useMutation, useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { permitAPI, reportAPI } from '../../services/api';

export default function PermitForm({ permit, onSuccess }) {
  const { register, handleSubmit, formState: { errors } } = useForm({
    defaultValues: permit || {},
  });

  const { data: clients } = useQuery({
    queryKey: ['clients'],
    queryFn: () => reportAPI.clients().then((r) => r.data.data),
  });

  const mutation = useMutation({
    mutationFn: (data) => permit ? permitAPI.update(permit.id, data) : permitAPI.create(data),
    onSuccess: () => { toast.success(permit ? 'Permit updated' : 'Permit created'); onSuccess(); },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed'),
  });

  const onSubmit = (data) => {
    if (data.clientId) data.clientId = parseInt(data.clientId, 10);
    mutation.mutate(data);
  };

  const fields = [
    { name: 'permNo', label: 'Permit Number', required: true },
    { name: 'permHoldr', label: 'Permit Holder' },
    { name: 'proprietor', label: 'Proprietor' },
    { name: 'region', label: 'Region' },
    { name: 'penro', label: 'PENRO' },
    { name: 'district', label: 'District' },
    { name: 'cenro', label: 'CENRO' },
    { name: 'muniCity', label: 'Municipality/City' },
    { name: 'psgc', label: 'PSGC' },
    { name: 'capDr', label: 'CAP/DR' },
    { name: 'typeLd', label: 'Land Type' },
    { name: 'northings', label: 'Northings' },
    { name: 'eastings', label: 'Eastings' },
    { name: 'dateIssd', label: 'Date Issued', type: 'date' },
    { name: 'dateExpy', label: 'Expiration Date', type: 'date' },
  ];

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {fields.map((f) => (
          <div key={f.name}>
            <label className="label">{f.label}</label>
            <input
              type={f.type || 'text'}
              className="input-field"
              defaultValue={permit?.[f.name] ? (f.type === 'date' ? new Date(permit[f.name]).toISOString().split('T')[0] : permit[f.name]) : ''}
              {...register(f.name, f.required ? { required: `${f.label} is required` } : {})}
            />
            {errors[f.name] && <p className="text-red-500 text-xs mt-1">{errors[f.name].message}</p>}
          </div>
        ))}
        <div>
          <label className="label">Client</label>
          <select className="input-field" {...register('clientId')} defaultValue={permit?.clientId || ''}>
            <option value="">No client assigned</option>
            {clients?.map((c) => <option key={c.id} value={c.id}>{c.fullname} ({c.email})</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label">Remarks</label>
        <textarea className="input-field" rows={3} {...register('remarks')} defaultValue={permit?.remarks || ''} />
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="submit" disabled={mutation.isPending} className="btn-primary">
          {mutation.isPending ? 'Saving...' : permit ? 'Update Permit' : 'Create Permit'}
        </button>
      </div>
    </form>
  );
}
