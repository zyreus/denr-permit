import { useForm } from 'react-hook-form';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal';
import { permitAPI } from '../../services/api';

export default function RenewPermitModal({ isOpen, onClose, permit, onSuccess }) {
  const { register, handleSubmit } = useForm({
    defaultValues: permit ? {
      dateIssd: permit.dateIssd ? new Date(permit.dateIssd).toISOString().split('T')[0] : '',
      dateExpy: permit.dateExpy ? new Date(permit.dateExpy).toISOString().split('T')[0] : '',
    } : {},
  });

  const mutation = useMutation({
    mutationFn: (data) => permitAPI.renew(permit.id, data),
    onSuccess: () => {
      toast.success('Permit renewed successfully');
      onSuccess();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Renewal failed'),
  });

  if (!permit) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Renew Permit - ${permit.permNo}`}>
      <form onSubmit={handleSubmit((d) => mutation.mutate(d))} className="space-y-4">
        <div>
          <label className="label">Issue Date</label>
          <input type="date" className="input-field" {...register('dateIssd', { required: true })} />
        </div>
        <div>
          <label className="label">New Expiration Date</label>
          <input type="date" className="input-field" {...register('dateExpy', { required: true })} />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={mutation.isPending} className="btn-primary">
            {mutation.isPending ? 'Renewing...' : 'Renew Permit'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
