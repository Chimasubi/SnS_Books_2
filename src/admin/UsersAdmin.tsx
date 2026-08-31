import { useCallback, useEffect, useState } from 'react';
import type { AdminUserRow } from '@/services/auth.service';
import { listUserProfiles, setProfileDisabled, updateProfileRole } from '@/services/auth.service';
import { listProducts } from '@/services/products.service';
import { grantEntitlement, revokeEntitlement } from '@/services/orders.service';
import { useToast } from '@/context/ToastContext';
import { EmptyState, Skeleton } from '@/components/ui';
import { IconSearch, IconUsers } from '@/components/icons';
import { formatDate } from '@/lib/format';
import type { CatalogProduct, Role } from '@/types';

const ROLE_LABEL: Record<Role, string> = {
  USER: 'Reader',
  AUTHOR: 'Author',
  ADMIN: 'Admin',
};

export function AdminUsers() {
  const { toast } = useToast();
  const [rows, setRows] = useState<AdminUserRow[] | null>(null);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await listUserProfiles();
    setRows(data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    listProducts().then(setProducts);
  }, []);

  const toggleDisable = async (u: AdminUserRow) => {
    setBusy(true);
    try {
      await setProfileDisabled(u.id, !u.disabled);
      toast(`${u.name} ${u.disabled ? 're-enabled' : 'disabled'}.`, 'info');
      await load();
      setSelected((s) => (s && s.id === u.id ? { ...s, disabled: !u.disabled } : s));
    } catch {
      toast('Could not update account status.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const setRole = async (u: AdminUserRow, role: Role) => {
    setBusy(true);
    try {
      await updateProfileRole(u.id, role);
      toast(`Role updated to ${ROLE_LABEL[role]}.`, 'success');
      await load();
      setSelected((s) => (s && s.id === u.id ? { ...s, role } : s));
    } catch {
      toast('Could not update role.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const grant = async (bookSlug: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      await grantEntitlement({ userId: selected.id, bookSlug });
      toast('E-book access granted.', 'success');
    } catch {
      toast('Could not grant access.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (bookSlug: string) => {
    if (!selected) return;
    setBusy(true);
    try {
      await revokeEntitlement(selected.id, bookSlug);
      toast('E-book access revoked.', 'info');
    } catch {
      toast('Could not revoke access.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (rows === null) return <Skeleton style={{ height: 300 }} />;

  const ebookProducts = products.filter((p) => p.editions.some((e) => e.type === 'ebook'));
  const filtered = rows.filter(
    (u) => `${u.name} ${u.email} ${u.country}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div className="stack">
      <div className="row-between flex-wrap">
        <p className="muted">{rows.length} accounts</p>
        <div className="searchbox" style={{ maxWidth: 320 }}>
          <IconSearch size={16} />
          <input
            className="input"
            placeholder="Search name, email, country"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search accounts"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<IconUsers size={24} />} title="No reader accounts yet" body="Reader accounts appear here as people register on the site." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Reader</th>
                <th>Country</th>
                <th>Role</th>
                <th>Joined</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td>
                    <strong>{u.name || '(no name)'}</strong>
                    <p className="muted" style={{ fontSize: 'var(--fs-xs)' }}>{u.email}</p>
                  </td>
                  <td>{u.country}</td>
                  <td>
                    <select
                      className="select select-sm"
                      value={u.role}
                      disabled={busy}
                      onChange={(e) => setRole(u, e.target.value as Role)}
                      aria-label={`Role for ${u.name || u.email}`}
                    >
                      <option value="USER">{ROLE_LABEL.USER}</option>
                      <option value="AUTHOR">{ROLE_LABEL.AUTHOR}</option>
                    </select>
                  </td>
                  <td>{formatDate(u.createdAt)}</td>
                  <td>
                    <span className={`chip ${u.disabled ? '' : 'chip-success'}`}>
                      {u.disabled ? 'Disabled' : 'Active'}
                    </span>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 'var(--space-2)' }}>
                      <button className="btn btn-outline btn-sm" onClick={() => setSelected(u)}>Manage</button>
                      <button
                        className="btn btn-ghost btn-sm"
                        disabled={busy}
                        onClick={() => void toggleDisable(u)}
                      >
                        {u.disabled ? 'Re-enable' : 'Disable'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="admin-modal-backdrop" onClick={() => setSelected(null)}>
          <div className="admin-modal" onClick={(e) => e.stopPropagation()}>
            <div className="row-between mb-3">
              <h3 style={{ fontSize: 'var(--fs-lg)' }}>{selected.name || 'Reader account'}</h3>
              <button className="btn btn-ghost btn-sm" onClick={() => setSelected(null)}>Close</button>
            </div>

            <div className="stack-sm" style={{ fontSize: 'var(--fs-sm)' }}>
              <p><strong>Email:</strong> {selected.email}</p>
              <p><strong>Country:</strong> {selected.country || '—'}</p>
              <p><strong>Role:</strong> {ROLE_LABEL[selected.role]}</p>
            </div>

            <h4 className="mt-4 mb-2" style={{ fontSize: 'var(--fs-sm)', textTransform: 'uppercase', letterSpacing: 'var(--tracking-wide)' }}>
              E-book library access
            </h4>
            {ebookProducts.length === 0 ? (
              <p className="muted" style={{ fontSize: 'var(--fs-sm)' }}>No e-book products configured yet.</p>
            ) : (
              <div className="stack-sm">
                {ebookProducts.map((p) => (
                  <div key={p.bookSlug} className="row-between" style={{ padding: 'var(--space-2) 0', borderBottom: '1px solid var(--sns-border)' }}>
                    <span style={{ fontSize: 'var(--fs-sm)' }}>{p.title}</span>
                    <button
                      className="btn btn-outline btn-sm"
                      disabled={busy}
                      onClick={() => void grant(p.bookSlug)}
                    >
                      Grant
                    </button>
                    <button
                      className="btn btn-ghost btn-sm"
                      disabled={busy}
                      onClick={() => void revoke(p.bookSlug)}
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}