// The Edit profile dialog on the farmer and truck owner dashboards. It holds
// the Profile tab and, for a truck owner, the Vehicles tab.

'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { Profile } from '@/lib/dashboard'
import type { LoadType } from '@/lib/queries/load-types'
import type { EditorTruck } from '@/lib/queries/profile-editor'
import { EditProfilePanel } from './edit-profile-panel'
import { EditVehiclesPanel } from './edit-vehicles-panel'

type Tab = 'profile' | 'vehicles'

export function EditProfileModal({
  profile,
  email,
  truckPlate,
  loadTypes,
  trucks,
}: {
  profile: Profile
  email?: string | null
  truckPlate?: string | null
  loadTypes: LoadType[]
  trucks: EditorTruck[]
}) {
  const isTruckOwner = profile.role === 'truck_owner'
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('profile')
  const [dirtyTabs, setDirtyTabs] = useState({ profile: false, vehicles: false })
  const dialogRef = useRef<HTMLDialogElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const dirty = dirtyTabs.profile || dirtyTabs.vehicles

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  // Scroll lock while the dialog is open; the page behind it does not move.
  useEffect(() => {
    if (!open) return

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  const requestClose = useCallback(() => {
    if (
      dirty &&
      !window.confirm('You have unsaved changes. Close without saving?')
    ) {
      return
    }

    setOpen(false)
  }, [dirty])

  const onDirtyProfile = useCallback(
    () => setDirtyTabs((current) => ({ ...current, profile: true })),
    [],
  )
  const onSavedProfile = useCallback(
    () => setDirtyTabs((current) => ({ ...current, profile: false })),
    [],
  )
  const onDirtyVehicles = useCallback(
    () => setDirtyTabs((current) => ({ ...current, vehicles: true })),
    [],
  )
  const onSavedVehicles = useCallback(
    () => setDirtyTabs((current) => ({ ...current, vehicles: false })),
    [],
  )

  function handleClose() {
    setOpen(false)
    setDirtyTabs({ profile: false, vehicles: false })
    setTab('profile')
    triggerRef.current?.focus()
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="button button--secondary button--small"
        aria-haspopup="dialog"
        onClick={() => {
          setDirtyTabs({ profile: false, vehicles: false })
          setOpen(true)
        }}
      >
        Edit
      </button>

      <dialog
        ref={dialogRef}
        className="edit-profile-dialog"
        aria-labelledby="edit-profile-title"
        onCancel={(event) => {
          event.preventDefault()
          requestClose()
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) requestClose()
        }}
        onClose={handleClose}
      >
        {open ? (
          <div className="edit-profile-dialog__inner">
            <header className="edit-profile-dialog__head">
              <h2 id="edit-profile-title">Edit profile</h2>
              <button
                type="button"
                className="edit-profile-dialog__close"
                aria-label="Close the edit profile dialog"
                onClick={requestClose}
              >
                ×
              </button>
            </header>

            <div
              className="edit-profile-tablist"
              role="tablist"
              aria-label="Edit profile sections"
            >
              <button
                type="button"
                role="tab"
                id="edit-tab-profile"
                className="edit-profile-tab"
                aria-selected={tab === 'profile'}
                aria-controls="edit-panel-profile"
                onClick={() => setTab('profile')}
              >
                Profile
              </button>

              {isTruckOwner ? (
                <button
                  type="button"
                  role="tab"
                  id="edit-tab-vehicles"
                  className="edit-profile-tab"
                  aria-selected={tab === 'vehicles'}
                  aria-controls="edit-panel-vehicles"
                  onClick={() => setTab('vehicles')}
                >
                  Vehicles
                </button>
              ) : null}
            </div>

            <div className="edit-profile-dialog__body">
              <div
                role="tabpanel"
                id="edit-panel-profile"
                aria-labelledby="edit-tab-profile"
                hidden={tab !== 'profile'}
              >
                <EditProfilePanel
                  profile={profile}
                  email={email}
                  truckPlate={truckPlate}
                  onDirty={onDirtyProfile}
                  onSaved={onSavedProfile}
                />
              </div>

              {isTruckOwner ? (
                <div
                  role="tabpanel"
                  id="edit-panel-vehicles"
                  aria-labelledby="edit-tab-vehicles"
                  hidden={tab !== 'vehicles'}
                >
                  <EditVehiclesPanel
                    trucks={trucks}
                    loadTypes={loadTypes}
                    onDirty={onDirtyVehicles}
                    onSaved={onSavedVehicles}
                  />
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </dialog>
    </>
  )
}
