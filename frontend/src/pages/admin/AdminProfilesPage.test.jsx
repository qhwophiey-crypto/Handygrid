import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import AdminProfilesPage from './AdminProfilesPage'

const authState = vi.hoisted(() => ({
  value: {
    user: { id: 'adm_1', email: 'admin@handygrid.gh', role: 'SUPER_ADMIN' },
  },
}))

vi.mock('../../context/AdminAuthContext.jsx', () => ({
  useAdminAuth: () => authState.value,
}))

const serviceMocks = vi.hoisted(() => ({
  fetchAdminProfiles: vi.fn(),
  createAdminProfile: vi.fn(),
}))

vi.mock('../../services/adminProfilesService.js', () => serviceMocks)

function renderPage() {
  return render(
    <MemoryRouter>
      <AdminProfilesPage />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.clearAllMocks()
  authState.value = {
    user: { id: 'adm_1', email: 'admin@handygrid.gh', role: 'SUPER_ADMIN' },
  }
})

describe('AdminProfilesPage (separate admin model)', () => {
  it('lists administrator accounts from the account API for SUPER_ADMIN', async () => {
    serviceMocks.fetchAdminProfiles.mockResolvedValue([
      {
        id: 'adm_1',
        email: 'admin@handygrid.gh',
        firstName: 'HandyGrid',
        lastName: 'Admin',
        role: 'SUPER_ADMIN',
      },
      {
        id: 'adm_2',
        email: 'operator@handygrid.gh',
        firstName: 'Ops',
        lastName: 'One',
        role: 'ADMIN',
      },
    ])

    renderPage()

    expect(await screen.findByText('HandyGrid Admin')).toBeInTheDocument()
    expect(screen.getByText('operator@handygrid.gh')).toBeInTheDocument()
    expect(screen.getByText('Super Admin')).toBeInTheDocument()
    expect(screen.getByText('Admin')).toBeInTheDocument()
    expect(screen.getByText('Create administrator')).toBeInTheDocument()
  })

  it('creates an admin account with the qhwophiey payload and updates the list', async () => {
    serviceMocks.fetchAdminProfiles.mockResolvedValue([])
    serviceMocks.createAdminProfile.mockResolvedValue({
      id: 'adm_3',
      email: 'new.admin@handygrid.gh',
      firstName: 'New',
      lastName: 'Admin',
      role: 'ADMIN',
    })

    renderPage()
    await screen.findByText('No administrator accounts found.')

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'New' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Admin' } })
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'New.Admin@handygrid.gh' },
    })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'AdminPass123' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'AdminPass123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    await waitFor(() =>
      expect(serviceMocks.createAdminProfile).toHaveBeenCalledWith({
        firstName: 'New',
        lastName: 'Admin',
        email: 'new.admin@handygrid.gh',
        password: 'AdminPass123',
        role: 'ADMIN',
      }),
    )
    expect(await screen.findByText('new.admin@handygrid.gh')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('/admin/login')
  })

  it('shows a clear no-permission view and does not call the API for ordinary ADMIN', () => {
    authState.value = {
      user: { id: 'adm_2', email: 'operator@handygrid.gh', role: 'ADMIN' },
    }

    renderPage()

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Only Super Administrators can view or create administrator accounts.',
    )
    expect(screen.queryByRole('button', { name: 'Create admin account' })).not.toBeInTheDocument()
    expect(serviceMocks.fetchAdminProfiles).not.toHaveBeenCalled()
  })

  it('maps duplicate email errors onto the email field', async () => {
    serviceMocks.fetchAdminProfiles.mockResolvedValue([])
    serviceMocks.createAdminProfile.mockRejectedValue({
      code: 'EMAIL_TAKEN',
      status: 409,
      message: 'An account with this email address already exists.',
      fieldErrors: [],
    })

    renderPage()
    await screen.findByText('No administrator accounts found.')

    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Dup' } })
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Admin' } })
    fireEvent.change(screen.getByLabelText('Email address'), {
      target: { value: 'admin@handygrid.gh' },
    })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'AdminPass123' } })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'AdminPass123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create admin account' }))

    expect(
      await screen.findByText('This email already has an administrator account.'),
    ).toBeInTheDocument()
  })
})
