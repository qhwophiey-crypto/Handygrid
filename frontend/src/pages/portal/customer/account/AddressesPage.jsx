import { useEffect, useState } from 'react'
import { Alert, Badge, Button, Card, ListGroup } from 'react-bootstrap'
import {
  createAddress,
  deleteAddress,
  fetchAddresses,
  updateAddress,
} from '../../../../services/accountService'
import AddressFields from '../../../../components/account/AddressFields'
import { blankAddress } from '../../../../features/account/addressForm'

/**
 * Addresses surface (flow 7 + A-9): the list with its REAL empty state (the
 * ui-spec §3 craft — explain what is missing + the useful action), an
 * add/edit form fed by the API's region/city lists (never hard-coded), and
 * default management (one default, server-authoritative).
 */
export default function AddressesPage() {
  const [addresses, setAddresses] = useState(null)
  const [draft, setDraft] = useState(null) // null = closed form
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState(null)
  const [working, setWorking] = useState(false)

  useEffect(() => {
    let alive = true
    reload()
    function reload() {
      fetchAddresses()
        .then((list) => alive && setAddresses(list))
        .catch((cause) => alive && setError(cause))
    }
    return () => {
      alive = false
    }
  }, [])

  if (addresses === null) {
    return <p role="status">Loading your addresses…</p>
  }
  if (error) {
    return (
      <Alert variant="danger" role="alert">
        {error.message}{' '}
        <Button variant="link" onClick={() => window.location.reload()}>
          Reload the page
        </Button>
      </Alert>
    )
  }

  function openAdd() {
    setEditingId(null)
    setDraft(blankAddress())
  }

  function openEdit(address) {
    setEditingId(address.id)
    setDraft(blankAddress(address))
  }

  async function save(submitted) {
    setWorking(true)
    try {
      if (editingId) await updateAddress(editingId, submitted)
      else await createAddress(submitted)
      const list = await fetchAddresses()
      setAddresses(list)
      setDraft(null)
      setEditingId(null)
    } catch (cause) {
      setError(cause)
    } finally {
      setWorking(false)
    }
  }

  async function makeDefault(address) {
    setWorking(true)
    try {
      await updateAddress(address.id, { isDefault: true })
      setAddresses(await fetchAddresses())
    } catch (cause) {
      setError(cause)
    } finally {
      setWorking(false)
    }
  }

  async function remove(address) {
    setWorking(true)
    try {
      await deleteAddress(address.id)
      setAddresses(await fetchAddresses())
    } catch (cause) {
      setError(cause)
    } finally {
      setWorking(false)
    }
  }

  return (
    <div>
      <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
        <h2 className="h5 mb-0">Your addresses</h2>
        {draft === null && (
          <Button
            variant="outline-primary"
            size="sm"
            onClick={openAdd}
            data-testid="add-address"
          >
            Add an address
          </Button>
        )}
      </div>

      {addresses.length === 0 && draft === null ? (
        <Card style={{ background: 'var(--hg-surface)' }} data-testid="addresses-empty">
          <Card.Body className="text-center py-4">
            <p className="mb-1" style={{ color: 'var(--hg-fg-muted)' }}>
              No addresses yet. Craftspeople need somewhere to find you — add
              your home or work address and pick a default.
            </p>
            <Button variant="primary" onClick={openAdd}>
              Add your first address
            </Button>
          </Card.Body>
        </Card>
      ) : (
        draft === null && (
          <ListGroup variant="flush" className="rounded-3 overflow-hidden mb-3" data-testid="address-list">
            {addresses.map((address) => (
              <ListGroup.Item
                key={address.id}
                className="d-flex flex-wrap justify-content-between gap-2 align-items-start"
                style={{ background: 'var(--hg-surface)' }}
              >
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <strong>{address.label}</strong>
                    {address.isDefault && (
                      <Badge bg="none" className="hg-badge-elevated" data-testid="default-badge">
                        default
                      </Badge>
                    )}
                  </div>
                  <div style={{ color: 'var(--hg-fg-muted)' }}>
                    {address.recipientName} · {address.phone}
                    <br />
                    {address.addressLine1}
                    {address.area ? `, ${address.area}` : ''},{' '}
                    {address.city}, {address.region}
                  </div>
                </div>
                <div className="d-flex gap-2">
                  {!address.isDefault && (
                    <Button
                      variant="outline-secondary"
                      size="sm"
                      disabled={working}
                      onClick={() => makeDefault(address)}
                    >
                      Make default
                    </Button>
                  )}
                  <Button
                    variant="outline-secondary"
                    size="sm"
                    onClick={() => openEdit(address)}
                  >
                    Edit
                  </Button>
                  <Button
                    variant="outline-danger"
                    size="sm"
                    disabled={working}
                    onClick={() => remove(address)}
                  >
                    Remove
                  </Button>
                </div>
              </ListGroup.Item>
            ))}
          </ListGroup>
        )
      )}

      {draft !== null && (
        <Card style={{ background: 'var(--hg-surface)' }} data-testid="address-form">
          <Card.Body>
            <h3 className="h6 mb-2">
              {editingId ? 'Edit this address' : 'Add an address'}
            </h3>
            <AddressFields
              draft={draft}
              onChange={(patch) => setDraft((current) => ({ ...current, ...patch }))}
              onSubmit={save}
              submitting={working}
              submitLabel={editingId ? 'Save changes' : 'Add address'}
            />
            <Button variant="link" onClick={() => { setDraft(null); setEditingId(null) }}>
              Cancel
            </Button>
          </Card.Body>
        </Card>
      )}
    </div>
  )
}
