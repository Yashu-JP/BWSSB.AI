import React, { useEffect, useState } from 'react';
import { User, LogOut, CheckCircle2, Loader2 } from 'lucide-react';
import type { UserProfile } from '../types/bwssd';

interface ProfileViewProps {
  profile: UserProfile | null;
  email: string | undefined;
  isGuest?: boolean;
  onUpdateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  email,
  isGuest = false,
  onUpdateProfile,
  onSignOut,
}) => {
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [department, setDepartment] = useState(
    profile?.department ?? 'BWSSB Maintenance & Smart Detection'
  );
  const [designation, setDesignation] = useState(
    profile?.designation ?? 'Network Operations Engineer'
  );
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name ?? '');
      setDepartment(profile.department ?? 'BWSSB Maintenance & Smart Detection');
      setDesignation(profile.designation ?? 'Network Operations Engineer');
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    try {
      await onUpdateProfile({
        full_name: fullName.trim(),
        department: department.trim(),
        designation: designation.trim(),
      });
      setSaved(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-on-surface">User Profile</h2>
        <p className="text-sm text-outline">
          All authenticated staff have equal access to User Portal and Hardware Simulation features.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-surface-container-lowest rounded-2xl border border-outline-variant p-6 space-y-4"
      >
        <div className="flex items-center gap-3 pb-4 border-b border-outline-variant/60">
          <div className="w-12 h-12 rounded-full bg-primary text-on-primary flex items-center justify-center">
            <User className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-semibold text-on-surface">{fullName || email}</span>
              {isGuest && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-surface-container text-on-surface-variant">
                  Guest Session
                </span>
              )}
            </div>
            <div className="text-xs text-outline">{email}</div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-on-surface-variant mb-1">
            Full Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Department
            </label>
            <input
              type="text"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-on-surface-variant mb-1">
              Designation
            </label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="w-full px-3.5 py-2 rounded-lg bg-surface-container-low border border-outline-variant text-sm"
            />
          </div>
        </div>

        {saved && (
          <div className="p-2.5 rounded-lg bg-status-normal-container text-on-status-normal-container text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            Profile updated.
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          {!isGuest ? (
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary text-on-primary text-sm font-semibold inline-flex items-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              Save Profile
            </button>
          ) : (
            <span className="text-xs text-outline">
              Guest sessions have full operational &amp; simulation access.
            </span>
          )}

          <button
            type="button"
            onClick={onSignOut}
            className="px-4 py-2 rounded-lg bg-status-critical-container text-on-status-critical-container text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </form>
    </div>
  );
};
