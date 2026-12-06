import React, { useState } from 'react';
import { CheckCircle2, Plus, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useBaton } from '../context/BatonContext';
import { getRoleLabel, RoleId, ROLES } from '../types/baton';

const ALL_ROLE_IDS = Object.keys(ROLES) as RoleId[];

export const TeamAccessPage: React.FC = () => {
  const {
    state,
    supabaseStatus,
    approveTeamUser,
    rejectTeamUser,
    updateTeamUser,
    inviteTeamUser,
  } = useBaton();

  const [showInviteModal, setShowInviteModal] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteTitle, setInviteTitle] = useState('');
  const [inviteRoles, setInviteRoles] = useState<RoleId[]>(['planner_writer']);
  const [inviteClients, setInviteClients] = useState<string[]>(
    state.clients.map((c) => c.id)
  );

  // Per-pending user selected role state
  const [pendingRoleSelection, setPendingRoleSelection] = useState<Record<string, RoleId[]>>({});

  const pendingUsers = state.profiles.filter((p) => p.approvalStatus === 'pending');
  const approvedUsers = state.profiles.filter((p) => p.approvalStatus === 'approved');

  const togglePendingRole = (userId: string, roleId: RoleId) => {
    const current =
      pendingRoleSelection[userId] ||
      state.profiles.find((p) => p.id === userId)?.roles ||
      ['planner_writer'];
    const next = current.includes(roleId)
      ? current.filter((r) => r !== roleId)
      : [...current, roleId];
    setPendingRoleSelection((prev) => ({
      ...prev,
      [userId]: next.length > 0 ? next : [roleId],
    }));
  };

  const toggleActiveUserRole = (userId: string, roleId: RoleId) => {
    const user = state.profiles.find((p) => p.id === userId);
    if (!user) return;
    const exists = user.roles.includes(roleId);
    if (exists && user.roles.length === 1) return; // keep at least 1 role
    const nextRoles = exists
      ? user.roles.filter((r) => r !== roleId)
      : [...user.roles, roleId];
    updateTeamUser(userId, { roles: nextRoles });
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    inviteTeamUser({
      fullName: inviteName.trim(),
      email: inviteEmail.trim(),
      jobTitle: inviteTitle.trim(),
      roles: inviteRoles,
      assignedClientIds: inviteClients,
    });
    setInviteName('');
    setInviteEmail('');
    setInviteTitle('');
    setShowInviteModal(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Team &amp; access</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Step 2 of onboarding: Approve new work email registrations, assign roles, and scope client portal accounts.
          </p>
        </div>

        {!supabaseStatus.configured && (
          <button
            type="button"
            onClick={() => setShowInviteModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B70] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#072950]"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add team / client user
          </button>
        )}
      </div>

      {supabaseStatus.configured && (
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-3 text-xs text-slate-700">
          <strong>Live Onboarding:</strong> Have each teammate register with their work email on the
          BATON sign-in screen (<strong>Register Work Email</strong>). They will appear right here
          in <strong>Pending Registration Approvals</strong> for you to approve and assign roles.
        </div>
      )}

      {/* Pending Registrations Queue */}
      {pendingUsers.length > 0 && (
        <div className="rounded-xl border-2 border-amber-300 bg-amber-50/50 p-5 space-y-4">
          <div className="text-sm font-bold text-amber-900">
            Pending Registration Approvals ({pendingUsers.length})
          </div>
          {pendingUsers.map((user) => {
            const selectedRoles = pendingRoleSelection[user.id] || user.roles;
            return (
              <div
                key={user.id}
                className="rounded-xl bg-white border border-amber-200 p-4 space-y-3 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900">{user.fullName}</div>
                    <div className="text-slate-500">
                      {user.email} · {user.jobTitle}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        approveTeamUser(
                          user.id,
                          selectedRoles,
                          state.clients.map((c) => c.id)
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-bold text-white hover:bg-emerald-700"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve &amp; Assign Roles
                    </button>
                    <button
                      type="button"
                      onClick={() => rejectTeamUser(user.id)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-[#D9232E] hover:bg-red-50"
                    >
                      Decline
                    </button>
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-600 mb-1.5">Assign Role(s):</div>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ROLE_IDS.map((r) => {
                      const active = selectedRoles.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => togglePendingRole(user.id, r)}
                          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors ${
                            active
                              ? 'bg-[#0B3B70] text-white border-[#0B3B70]'
                              : 'bg-white text-slate-600 border-slate-200'
                          }`}
                        >
                          {getRoleLabel(r)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Active Team & Client Accounts */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto shadow-sm">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0B3B70]" />
          <h2 className="text-sm font-bold text-slate-900">
            Active Accounts &amp; Multi-Role Permissions ({approvedUsers.length})
          </h2>
        </div>

        <table className="w-full text-xs text-left">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px] tracking-wider">
            <tr>
              <th className="py-3 px-4">Member</th>
              <th className="py-3 px-4">Assigned Roles (click to toggle)</th>
              <th className="py-3 px-4">Client Access Scope</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {approvedUsers.map((user) => (
              <tr key={user.id}>
                <td className="py-3 px-4 align-top">
                  <div className="font-bold text-slate-900">{user.fullName}</div>
                  <div className="text-slate-500">{user.email}</div>
                  <div className="text-[11px] text-slate-400">{user.jobTitle}</div>
                </td>
                <td className="py-3 px-4">
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_ROLE_IDS.map((r) => {
                      const active = user.roles.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => toggleActiveUserRole(user.id, r)}
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold border transition-colors ${
                            active
                              ? 'bg-[#E8F0FA] text-[#0B3B70] border-[#0B3B70]/40'
                              : 'bg-white text-slate-400 border-slate-200 hover:text-slate-600'
                          }`}
                        >
                          {getRoleLabel(r)}
                        </button>
                      );
                    })}
                  </div>
                </td>
                <td className="py-3 px-4 align-top text-slate-600">
                  {user.assignedClientIds.length === state.clients.length
                    ? 'All clients'
                    : user.assignedClientIds
                        .map((id) => state.clients.find((c) => c.id === id)?.name)
                        .filter(Boolean)
                        .join(', ') || 'None'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Member Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleInvite}
            className="max-w-lg w-full rounded-2xl bg-white p-6 space-y-4 shadow-xl text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900">Add Team or Client Account</h2>
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Job Title</label>
              <input
                type="text"
                value={inviteTitle}
                onChange={(e) => setInviteTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">Roles</label>
              <div className="flex flex-wrap gap-1.5">
                {ALL_ROLE_IDS.map((r) => {
                  const active = inviteRoles.includes(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() =>
                        setInviteRoles((prev) =>
                          prev.includes(r)
                            ? prev.length > 1
                              ? prev.filter((x) => x !== r)
                              : prev
                            : [...prev, r]
                        )
                      }
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border ${
                        active
                          ? 'bg-[#0B3B70] text-white border-[#0B3B70]'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {getRoleLabel(r)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1.5">
                Assigned Clients (for Client Portal or scoped staff)
              </label>
              <div className="flex flex-wrap gap-2">
                {state.clients.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={inviteClients.includes(c.id)}
                      onChange={(e) =>
                        setInviteClients((prev) =>
                          e.target.checked
                            ? [...prev, c.id]
                            : prev.filter((id) => id !== c.id)
                        )
                      }
                    />
                    {c.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInviteModal(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#0B3B70] px-4 py-2 font-semibold text-white"
              >
                <Plus className="w-3.5 h-3.5" />
                Create Account
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
