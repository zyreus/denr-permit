import { useQuery } from '@tanstack/react-query';
import { permitAPI } from '../../services/api';

export default function PermitFilters({ filters, onChange }) {
  const { data: options } = useQuery({
    queryKey: ['permitFilters'],
    queryFn: () => permitAPI.filters().then((r) => r.data.data),
  });

  const update = (key, value) => onChange({ ...filters, [key]: value || undefined });

  return (
    <div className="card grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
      <div>
        <label className="label">Search</label>
        <input className="input-field" placeholder="Permit no, holder..." value={filters.search || ''} onChange={(e) => update('search', e.target.value)} />
      </div>
      <div>
        <label className="label">Region</label>
        <select className="input-field" value={filters.region || ''} onChange={(e) => update('region', e.target.value)}>
          <option value="">All</option>
          {options?.regions?.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div>
        <label className="label">District</label>
        <select className="input-field" value={filters.district || ''} onChange={(e) => update('district', e.target.value)}>
          <option value="">All</option>
          {options?.districts?.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Municipality</label>
        <select className="input-field" value={filters.muniCity || ''} onChange={(e) => update('muniCity', e.target.value)}>
          <option value="">All</option>
          {options?.municipalities?.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Status</label>
        <select className="input-field" value={filters.status || ''} onChange={(e) => update('status', e.target.value)}>
          <option value="">All</option>
          <option value="ACTIVE">Active</option>
          <option value="EXPIRING_SOON">Expiring Soon</option>
          <option value="EXPIRED">Expired</option>
        </select>
      </div>
      <div>
        <label className="label">Land Type</label>
        <select className="input-field" value={filters.typeLd || ''} onChange={(e) => update('typeLd', e.target.value)}>
          <option value="">All</option>
          {options?.landTypes?.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="col-span-full flex gap-2">
        <button onClick={() => onChange({})} className="btn-secondary text-sm">Clear Filters</button>
      </div>
    </div>
  );
}
