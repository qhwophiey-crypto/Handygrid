import React, { useState } from 'react';
import type { CustomerProfile, SavedAddress } from '../types/dashboard';
import { MapPinIcon } from './Icons';

interface SettingsPageProps {
  profile: CustomerProfile;
  addresses: SavedAddress[];
  onSaveProfile: (updated: CustomerProfile) => void;
  onAddAddress: (address: Omit<SavedAddress, 'id'>) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  profile,
  addresses,
  onSaveProfile,
  onAddAddress,
}) => {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  const [phone, setPhone] = useState(profile.phone);
  const [savedNotice, setSavedNotice] = useState(false);

  const [newLabel, setNewLabel] = useState('');
  const [newStreet, setNewStreet] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newState, setNewState] = useState('');
  const [newZip, setNewZip] = useState('');

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ ...profile, name, email, phone });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleAddressSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newStreet.trim() || !newZip.trim()) return;
    onAddAddress({
      label: newLabel.trim(),
      street: newStreet.trim(),
      city: newCity.trim(),
      state: newState.trim(),
      zip: newZip.trim(),
    });
    setNewLabel('');
    setNewStreet('');
    setNewCity('');
    setNewState('');
    setNewZip('');
  };

  return (
    <div className="row g-4">
      <div className="col-lg-6">
        <div className="hg-card p-4 h-100">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h2 className="h5 fw-bold mb-0">Customer Profile</h2>
            {savedNotice && <span className="hg-badge-solid">Saved</span>}
          </div>

          <form onSubmit={handleProfileSubmit} className="d-flex flex-column gap-3">
            <div>
              <label className="form-label fw-semibold" htmlFor="prof-name">
                Full Name
              </label>
              <input
                id="prof-name"
                type="text"
                className="form-control"
                placeholder="Enter full name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label fw-semibold" htmlFor="prof-email">
                Email Address
              </label>
              <input
                id="prof-email"
                type="email"
                className="form-control"
                placeholder="Enter email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <label className="form-label fw-semibold" htmlFor="prof-phone">
                Phone Number
              </label>
              <input
                id="prof-phone"
                type="tel"
                className="form-control"
                placeholder="Enter phone number"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="pt-2">
              <button type="submit" className="btn btn-hg-navy">
                Save Profile Changes
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="col-lg-6">
        <div className="hg-card p-4 h-100">
          <h2 className="h5 fw-bold mb-3">Saved Service Addresses</h2>
          {addresses.length === 0 ? (
            <div className="p-3 rounded-3 border border-navy-subtle text-navy-muted mb-4">
              No saved addresses yet. Add a property below or sync from your backend.
            </div>
          ) : (
            <div className="d-flex flex-column gap-2 mb-4">
              {addresses.map((addr) => (
                <div
                  key={addr.id}
                  className="p-3 rounded-3 border border-navy-subtle d-flex justify-content-between align-items-start gap-2"
                >
                  <div>
                    <div className="fw-bold d-flex align-items-center gap-1">
                      <MapPinIcon size={15} />
                      <span>{addr.label}</span>
                    </div>
                    <div className="small text-navy-muted mt-1">
                      {addr.street}, {addr.city}, {addr.state} {addr.zip}
                    </div>
                    {addr.notes && <div className="small mt-1">{addr.notes}</div>}
                  </div>
                  {addr.id === profile.defaultAddressId && (
                    <span className="hg-badge-solid">Default</span>
                  )}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleAddressSubmit} className="pt-3 border-top border-navy-subtle">
            <h3 className="h6 fw-bold mb-3">Add New Property</h3>
            <div className="row g-2">
              <div className="col-sm-6">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Label"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  required
                />
              </div>
              <div className="col-sm-6">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Street Address"
                  value={newStreet}
                  onChange={(e) => setNewStreet(e.target.value)}
                  required
                />
              </div>
              <div className="col-sm-5">
                <input
                  type="text"
                  className="form-control"
                  placeholder="City"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  required
                />
              </div>
              <div className="col-sm-3">
                <input
                  type="text"
                  className="form-control"
                  placeholder="State"
                  value={newState}
                  onChange={(e) => setNewState(e.target.value)}
                  required
                />
              </div>
              <div className="col-sm-4">
                <input
                  type="text"
                  className="form-control"
                  placeholder="Postal Code"
                  value={newZip}
                  onChange={(e) => setNewZip(e.target.value)}
                  required
                />
              </div>
            </div>
            <button type="submit" className="btn btn-hg-outline mt-3">
              Add Address
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
