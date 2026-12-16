import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Pencil, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { apiRequest, ApiClientError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import type { Paginated, VendorResponse } from '../types/api';
import { Badge } from '../components/ui/Badge';
import { Card } from '../components/ui/Card';
import { Spinner } from '../components/ui/Spinner';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui/Button';

export function VendorsPage() {
  const { activeOrganizationId, hasPermission } = useAuth();
  const { notifyError, notifySuccess } = useToast();

  const [vendors, setVendors] = useState<VendorResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState('');
  const [gstin, setGstin] = useState('');
  const [erpCode, setErpCode] = useState('');
  const [email, setEmail] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit vendor state
  const [editingVendor, setEditingVendor] = useState<VendorResponse | null>(null);
  const [editName, setEditName] = useState('');
  const [editGstin, setEditGstin] = useState('');
  const [editPan, setEditPan] = useState('');
  const [editErpCode, setEditErpCode] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editAddress, setEditAddress] = useState('');
  const [editRiskTier, setEditRiskTier] = useState<'low' | 'medium' | 'high'>('low');
  const [updating, setUpdating] = useState(false);

  const orgParam = activeOrganizationId ? { organization_id: activeOrganizationId } : {};

  const loadVendors = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<Paginated<VendorResponse>>('/api/v1/vendors', {
        params: { page: 1, page_size: 50, search: search.trim() || undefined, ...orgParam },
      });
      setVendors(res.items);
      setTotal(res.total);
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to load vendors.');
    } finally {
      setLoading(false);
    }
  }, [search, activeOrganizationId, notifyError]);

  useEffect(() => {
    void loadVendors();
  }, [loadVendors]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/api/v1/vendors', {
        method: 'POST',
        params: orgParam,
        body: {
          name,
          gstin: gstin.trim() || undefined,
          erp_vendor_code: erpCode.trim() || undefined,
          email: email.trim() || undefined,
        },
      });
      notifySuccess('Vendor registered.');
      setName('');
      setGstin('');
      setErpCode('');
      setEmail('');
      setShowCreate(false);
      void loadVendors();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to create vendor.');
    } finally {
      setCreating(false);
    }
  };

  const startEdit = (v: VendorResponse) => {
    setEditingVendor(v);
    setEditName(v.name);
    setEditGstin(v.gstin || '');
    setEditPan(v.pan || '');
    setEditErpCode(v.erp_vendor_code || '');
    setEditEmail(v.email || '');
    setEditPhone(v.phone || '');
    setEditAddress(v.address || '');
    setEditRiskTier(v.risk_tier);
  };

  const handleUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingVendor) return;
    setUpdating(true);
    try {
      await apiRequest(`/api/v1/vendors/${editingVendor.id}`, {
        method: 'PATCH',
        params: orgParam,
        body: {
          name: editName.trim(),
          gstin: editGstin.trim() || undefined,
          pan: editPan.trim() || undefined,
          erp_vendor_code: editErpCode.trim() || undefined,
          email: editEmail.trim() || undefined,
          phone: editPhone.trim() || undefined,
          address: editAddress.trim() || undefined,
          risk_tier: editRiskTier,
        },
      });
      notifySuccess(`Updated vendor ${editName.trim()}.`);
      setEditingVendor(null);
      void loadVendors();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Failed to update vendor.');
    } finally {
      setUpdating(false);
    }
  };

  const handleVerifyToggle = async (vendor: VendorResponse) => {
    try {
      await apiRequest(`/api/v1/vendors/${vendor.id}/verify`, {
        method: 'POST',
        params: { verified: !vendor.is_verified, ...orgParam },
      });
      notifySuccess(
        vendor.is_verified ? 'Vendor marked unverified.' : `Verified ${vendor.name}.`
      );
      void loadVendors();
    } catch (err) {
      notifyError(err instanceof ApiClientError ? err.message : 'Action failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Vendor Master Directory ({total})</h1>
          <p className="text-sm text-slate-500">
            Manage supplier GSTINs, ERP vendor codes, risk tiers, and verification status.
          </p>
        </div>
        {hasPermission('invoices:process') && (
          <Button variant="primary" size="sm" icon={Plus} type="button" onClick={() => setShowCreate((s) => !s)}>Add vendor</Button>
        )}
      </div>

      {showCreate && (
        <Card title="Register New Vendor">
          <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Legal Vendor Name"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value.toUpperCase())}
              placeholder="GSTIN (15 chars, optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            <input
              type="text"
              value={erpCode}
              onChange={(e) => setErpCode(e.target.value)}
              placeholder="ERP Code (e.g. VEND-001)"
              className="rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Billing Email (optional)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="sm:col-span-2 lg:col-span-4">
              <Button variant="primary" size="sm" type="submit" disabled={creating}>{creating ? 'Saving...' : 'Save vendor'}</Button>
            </div>
          </form>
        </Card>
      )}

      {editingVendor && (
        <Card
          title={`Edit Vendor: ${editingVendor.name}`}
          actions={
            <Button variant="ghost" size="sm" iconOnly icon={X} aria-label="Close" type="button" onClick={() => setEditingVendor(null)} />
          }
        >
          <form onSubmit={handleUpdate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <label className="block text-xs font-semibold text-slate-600">Vendor Name</label>
              <input
                type="text"
                required
                minLength={2}
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">GSTIN</label>
              <input
                type="text"
                maxLength={20}
                value={editGstin}
                onChange={(e) => setEditGstin(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">PAN</label>
              <input
                type="text"
                maxLength={20}
                value={editPan}
                onChange={(e) => setEditPan(e.target.value.toUpperCase())}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">ERP Vendor Code</label>
              <input
                type="text"
                value={editErpCode}
                onChange={(e) => setEditErpCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Email</label>
              <input
                type="email"
                value={editEmail}
                onChange={(e) => setEditEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Phone</label>
              <input
                type="text"
                value={editPhone}
                onChange={(e) => setEditPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Risk Tier</label>
              <select
                value={editRiskTier}
                onChange={(e) => setEditRiskTier(e.target.value as 'low' | 'medium' | 'high')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-night-field px-3 py-2 text-sm"
              >
                <option value="low">Low Risk</option>
                <option value="medium">Medium Risk</option>
                <option value="high">High Risk</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600">Address</label>
              <input
                type="text"
                value={editAddress}
                onChange={(e) => setEditAddress(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex gap-2">
              <Button variant="primary" size="sm" type="submit" disabled={updating}>{updating ? 'Saving...' : 'Save changes'}</Button>
              <Button variant="secondary" size="sm" type="button" onClick={() => setEditingVendor(null)}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      <Card>
        <div className="relative mb-4 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search vendor name, GSTIN, ERP code..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
          />
        </div>

        {loading ? (
          <Spinner label="Loading vendors..." />
        ) : vendors.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-500">No vendors found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="pb-2.5 font-semibold">Vendor</th>
                  <th className="pb-2.5 font-semibold">GSTIN</th>
                  <th className="pb-2.5 font-semibold">ERP Code</th>
                  <th className="pb-2.5 font-semibold">Risk Tier</th>
                  <th className="pb-2.5 font-semibold">Verification</th>
                  <th className="pb-2.5 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {vendors.map((v) => (
                  <tr key={v.id}>
                    <td className="py-3">
                      <div className="font-semibold text-slate-900">{v.name}</div>
                      <div className="text-[11px] text-slate-500">{v.email || '—'}</div>
                    </td>
                    <td className="py-3 font-mono text-slate-700">{v.gstin || '—'}</td>
                    <td className="py-3 font-mono text-slate-700">{v.erp_vendor_code || '—'}</td>
                    <td className="py-3">
                      <Badge>{v.risk_tier}</Badge>
                    </td>
                    <td className="py-3">
                      {v.is_verified ? (
                        <Badge tone="success">
                          <span className="inline-flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" /> Verified
                          </span>
                        </Badge>
                      ) : (
                        <Badge tone="warning">Unverified</Badge>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {hasPermission('invoices:process') && (
                          <Button variant="secondary" size="xs" icon={Pencil} type="button" onClick={() => startEdit(v)}>Edit</Button>
                        )}
                        {hasPermission('approvals:decide') && (
                          <Button variant="secondary" size="xs" icon={ShieldCheck} type="button" onClick={() => void handleVerifyToggle(v)}>{v.is_verified ? 'Unverify' : 'Verify'}</Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
