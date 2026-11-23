// The Vehicles tab of the Edit profile modal: pick one of the owner's trucks,
// edit its details, add a vehicle or delete the selected one.

'use client'

import { useActionState, useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { FormMessage } from '@/app/components/form-message'
import type { ActionState } from '@/lib/auth/types'
import { addTruck, deleteTruck, saveTruckDetails } from '@/lib/actions/trucks'
import type { EditorTruck } from '@/lib/queries/profile-editor'
import type { LoadType } from '@/lib/queries/load-types'
import {
  evaluateTruckChanges,
  type TruckChangeRules,
} from '@/lib/trucks/change-rules'
import { formatNumber } from '@/lib/format'
import {
  CAPACITY_INPUT_PROPS,
  YEAR_INPUT_PROPS,
} from '@/lib/forms/number-props'
import { VEHICLE_TYPES } from '@/lib/trucks/validate'

const initialState: ActionState = { error: null }

type TruckValues = {
  plate_number: string
  capacity_kg: string
  vehicle_type: string
  make_model: string
  year: string
  load_type_ids: string[]
}

const emptyValues: TruckValues = {
  plate_number: '',
  capacity_kg: '',
  vehicle_type: '',
  make_model: '',
  year: '',
  load_type_ids: [],
}

function valuesFromTruck(truck: EditorTruck): TruckValues {
  return {
    plate_number: truck.plate_number,
    capacity_kg: String(truck.capacity_kg),
    vehicle_type: truck.vehicle_type ?? '',
    make_model: truck.make_model ?? '',
    year: truck.year === null ? '' : String(truck.year),
    load_type_ids: [...truck.load_type_ids],
  }
}

export function EditVehiclesPanel({
  trucks,
  loadTypes,
  onDirty,
  onSaved,
}: {
  trucks: EditorTruck[]
  loadTypes: LoadType[]
  onDirty: () => void
  onSaved: () => void
}) {
  const router = useRouter()
  const [saveState, saveAction, savePending] = useActionState(
    saveTruckDetails,
    initialState,
  )

  const lastSave = useRef<ActionState | null>(null)

  const [selectedId, setSelectedId] = useState(trucks[0]?.id ?? '')
  const [values, setValues] = useState<TruckValues>(
    trucks[0] ? valuesFromTruck(trucks[0]) : emptyValues,
  )
  const [showAdd, setShowAdd] = useState(false)

  const selectedTruck =
    trucks.find((truck) => truck.id === selectedId) ?? trucks[0] ?? null

  useEffect(() => {
    if (!selectedTruck) {
      setSelectedId('')
      setValues(emptyValues)
      return
    }

    setSelectedId(selectedTruck.id)
    setValues(valuesFromTruck(selectedTruck))
  }, [selectedTruck?.id, trucks])

  useEffect(() => {
    if (saveState === lastSave.current) return
    lastSave.current = saveState
    if (!saveState.message) return

    onSaved()
    router.refresh()
  }, [saveState, onSaved, router])

  const rules: TruckChangeRules | null = selectedTruck
    ? evaluateTruckChanges({
        truck: selectedTruck,
        trips: selectedTruck.trips,
        shipmentInProgress: selectedTruck.shipment_in_progress,
      })
    : null

  const plateDisabled = rules ? !rules.plate.allowed : false
  const capacityDisabled = rules ? !rules.capacity.allowed : false
  const loadTypesDisabled = rules ? !rules.loadTypes.allowed : false
  const lockedLoadTypeIds = rules?.lockedLoadTypeIds ?? []
  const minimumCapacityKg = rules?.minimumCapacityKg ?? 0

  const capacityBelowMinimum =
    !capacityDisabled &&
    minimumCapacityKg > 0 &&
    Number(values.capacity_kg) < minimumCapacityKg

  const selectedLoadTypeNames = selectedTruck
    ? loadTypes
        .filter((loadType) => lockedLoadTypeIds.includes(loadType.id))
        .map((loadType) => loadType.name)
    : []

  function selectTruck(truck: EditorTruck) {
    setSelectedId(truck.id)
    setValues(valuesFromTruck(truck))
  }

  return (
    <div className="edit-vehicles">
      <div className="edit-vehicles__head">
        <p className="meta">
          Pick a vehicle to edit it, or add another one to your fleet.
        </p>
        <button
          className="button button--secondary button--small"
          type="button"
          onClick={() => setShowAdd((open) => !open)}
        >
          {showAdd ? 'Cancel adding' : 'Add a vehicle'}
        </button>
      </div>

      {trucks.length === 0 ? (
        <p className="empty">
          You have not added a truck yet. Add one with its plate number,
          capacity and the load types it can carry.
        </p>
      ) : (
        <div className="vehicle-picker" aria-label="Your vehicles">
          {trucks.map((truck) => {
            const isSelected = truck.id === selectedTruck?.id

            return (
              <button
                key={truck.id}
                type="button"
                className={`vehicle-card${isSelected ? ' vehicle-card--selected' : ''}`}
                aria-pressed={isSelected}
                onClick={() => selectTruck(truck)}
              >
                <strong>{truck.plate_number}</strong>
                <span className="meta">
                  {formatNumber(truck.capacity_kg)} kg
                  {truck.load_type_names.length > 0
                    ? ` · ${truck.load_type_names.join(', ')}`
                    : ''}
                </span>
                {truck.shipment_in_progress ? (
                  <span className="badge">Shipment in progress</span>
                ) : null}
              </button>
            )
          })}
        </div>
      )}

      {showAdd ? (
        <AddVehicleForm
          loadTypes={loadTypes}
          onDirty={onDirty}
          onSaved={onSaved}
          onDone={() => setShowAdd(false)}
        />
      ) : null}

      {selectedTruck ? (
        <form
          action={saveAction}
          className="form vehicle-form"
          onChange={onDirty}
        >
          <h3>Edit {selectedTruck.plate_number}</h3>

          {saveState.error ? (
            <FormMessage kind="error">{saveState.error}</FormMessage>
          ) : null}
          {saveState.message ? (
            <FormMessage kind="success">{saveState.message}</FormMessage>
          ) : null}

          <input type="hidden" name="truck_id" value={selectedTruck.id} />

          <TruckFields
            idPrefix="edit"
            values={values}
            onChange={setValues}
            loadTypes={loadTypes}
            errors={saveState.fieldErrors ?? {}}
            plateDisabled={plateDisabled}
            plateReason={rules?.plate.reason ?? null}
            capacityDisabled={capacityDisabled}
            capacityReason={
              capacityBelowMinimum
                ? `The capacity cannot be less than ${formatNumber(minimumCapacityKg)} kg, which is already booked on an upcoming trip.`
                : (rules?.capacity.reason ?? null)
            }
            loadTypesDisabled={loadTypesDisabled}
            loadTypesReason={rules?.loadTypes.reason ?? null}
            lockedLoadTypeIds={lockedLoadTypeIds}
            lockedLoadTypeNames={selectedLoadTypeNames}
          />

          <div className="edit-profile-actions">
            <button className="button" type="submit" disabled={savePending}>
              {savePending ? 'Saving vehicle...' : 'Save vehicle'}
            </button>
          </div>
        </form>
      ) : null}

      {selectedTruck ? (
        <DeleteVehicle
          key={selectedTruck.id}
          truck={selectedTruck}
          disabled={!rules || !rules.delete.allowed}
          reason={rules?.delete.reason ?? null}
          onSaved={onSaved}
        />
      ) : null}
    </div>
  )
}

function AddVehicleForm({
  loadTypes,
  onDirty,
  onSaved,
  onDone,
}: {
  loadTypes: LoadType[]
  onDirty: () => void
  onSaved: () => void
  onDone: () => void
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(addTruck, initialState)
  const lastState = useRef<ActionState | null>(null)
  const [values, setValues] = useState<TruckValues>(emptyValues)

  useEffect(() => {
    if (state === lastState.current) return
    lastState.current = state
    if (!state.message) return

    onSaved()
    onDone()
    router.refresh()
  }, [state, onSaved, onDone, router])

  return (
    <form action={formAction} className="form vehicle-form" onChange={onDirty}>
      <h3>Add a vehicle</h3>

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}

      <TruckFields
        idPrefix="add"
        values={values}
        onChange={setValues}
        loadTypes={loadTypes}
        errors={state.fieldErrors ?? {}}
      />

      <div className="edit-profile-actions">
        <button className="button" type="submit" disabled={pending}>
          {pending ? 'Adding vehicle...' : 'Add vehicle'}
        </button>
      </div>
    </form>
  )
}

function DeleteVehicle({
  truck,
  disabled,
  reason,
  onSaved,
}: {
  truck: EditorTruck
  disabled: boolean
  reason: string | null
  onSaved: () => void
}) {
  const router = useRouter()
  const [state, formAction, pending] = useActionState(deleteTruck, initialState)
  const lastState = useRef<ActionState | null>(null)
  const [confirm, setConfirm] = useState(false)

  useEffect(() => {
    if (state === lastState.current) return
    lastState.current = state
    if (!state.message) return

    onSaved()
    setConfirm(false)
    router.refresh()
  }, [state, onSaved, router])

  return (
    <div className="vehicle-delete">
      <h3>Delete this vehicle</h3>

      {state.error ? (
        <FormMessage kind="error">{state.error}</FormMessage>
      ) : null}
      {state.message ? (
        <FormMessage kind="success">{state.message}</FormMessage>
      ) : null}

      {disabled && reason ? (
        <FormMessage kind="warning" compact>
          {reason}
        </FormMessage>
      ) : null}

      {!confirm ? (
        <button
          className="button button--secondary button--small"
          type="button"
          disabled={disabled}
          onClick={() => setConfirm(true)}
        >
          Delete this vehicle
        </button>
      ) : (
        <div className="vehicle-delete__confirm">
          <p>
            Delete <strong>{truck.plate_number}</strong> from your fleet? This
            cannot be undone.
          </p>
          <form action={formAction} className="row-actions">
            <input type="hidden" name="truck_id" value={truck.id} />
            <button
              className="button button--small"
              type="submit"
              disabled={pending}
            >
              {pending ? 'Deleting...' : 'Yes, delete it'}
            </button>
            <button
              className="button button--secondary button--small"
              type="button"
              onClick={() => setConfirm(false)}
              disabled={pending}
            >
              Cancel
            </button>
          </form>
        </div>
      )}
    </div>
  )
}

function TruckFields({
  idPrefix,
  values,
  onChange,
  loadTypes,
  errors,
  plateDisabled = false,
  plateReason = null,
  capacityDisabled = false,
  capacityReason = null,
  loadTypesDisabled = false,
  loadTypesReason = null,
  lockedLoadTypeIds = [],
  lockedLoadTypeNames = [],
}: {
  idPrefix: string
  values: TruckValues
  onChange: (values: TruckValues) => void
  loadTypes: LoadType[]
  errors: Record<string, string>
  plateDisabled?: boolean
  plateReason?: string | null
  capacityDisabled?: boolean
  capacityReason?: string | null
  loadTypesDisabled?: boolean
  loadTypesReason?: string | null
  lockedLoadTypeIds?: string[]
  lockedLoadTypeNames?: string[]
}) {
  function setField<K extends keyof TruckValues>(
    field: K,
    value: TruckValues[K],
  ) {
    onChange({ ...values, [field]: value })
  }

  function toggleLoadType(loadTypeId: string, checked: boolean) {
    setField(
      'load_type_ids',
      checked
        ? Array.from(new Set([...values.load_type_ids, loadTypeId]))
        : values.load_type_ids.filter((id) => id !== loadTypeId),
    )
  }

  return (
    <>
      <div className="grid-2">
        <div className="field">
          <label htmlFor={`${idPrefix}_plate_number`}>Plate number</label>
          <input
            id={`${idPrefix}_plate_number`}
            name="plate_number"
            type="text"
            placeholder="LAG-482-ABC"
            maxLength={12}
            value={values.plate_number}
            onChange={(event) => setField('plate_number', event.target.value)}
            disabled={plateDisabled}
            required
            aria-invalid={errors.plate_number ? true : undefined}
          />
          {plateDisabled ? (
            <input
              type="hidden"
              name="plate_number"
              value={values.plate_number}
            />
          ) : null}
          {errors.plate_number ? (
            <FormMessage kind="error" compact>
              {errors.plate_number}
            </FormMessage>
          ) : plateDisabled && plateReason ? (
            <p className="field-hint">{plateReason}</p>
          ) : (
            <p className="meta">5 to 12 letters, digits, spaces or dashes.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}_capacity_kg`}>Capacity (kg)</label>
          <input
            id={`${idPrefix}_capacity_kg`}
            name="capacity_kg"
            {...CAPACITY_INPUT_PROPS}
            placeholder="5000"
            value={values.capacity_kg}
            onChange={(event) => setField('capacity_kg', event.target.value)}
            disabled={capacityDisabled}
            required
            aria-invalid={errors.capacity_kg ? true : undefined}
          />
          {capacityDisabled ? (
            <input
              type="hidden"
              name="capacity_kg"
              value={values.capacity_kg}
            />
          ) : null}
          {errors.capacity_kg ? (
            <FormMessage kind="error" compact>
              {errors.capacity_kg}
            </FormMessage>
          ) : capacityReason ? (
            <p className="field-hint">{capacityReason}</p>
          ) : (
            <p className="meta">A whole number up to 60,000 kg.</p>
          )}
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}_vehicle_type`}>Vehicle type</label>
          <select
            id={`${idPrefix}_vehicle_type`}
            name="vehicle_type"
            value={values.vehicle_type}
            onChange={(event) => setField('vehicle_type', event.target.value)}
            aria-invalid={errors.vehicle_type ? true : undefined}
          >
            <option value="">Not set</option>
            {VEHICLE_TYPES.map((type) => (
              <option key={type.value} value={type.value}>
                {type.label}
              </option>
            ))}
          </select>
          {errors.vehicle_type ? (
            <FormMessage kind="error" compact>
              {errors.vehicle_type}
            </FormMessage>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}_make_model`}>Make and model</label>
          <input
            id={`${idPrefix}_make_model`}
            name="make_model"
            type="text"
            placeholder="Mitsubishi Fuso"
            value={values.make_model}
            onChange={(event) => setField('make_model', event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor={`${idPrefix}_year`}>Year</label>
          <input
            id={`${idPrefix}_year`}
            name="year"
            {...YEAR_INPUT_PROPS}
            placeholder="2018"
            value={values.year}
            onChange={(event) => setField('year', event.target.value)}
            aria-invalid={errors.year ? true : undefined}
          />
          {errors.year ? (
            <FormMessage kind="error" compact>
              {errors.year}
            </FormMessage>
          ) : null}
        </div>
      </div>

      <fieldset className="fieldset">
        <legend>Load types this truck can carry</legend>
        <div className="checkbox-grid">
          {loadTypes.map((loadType) => {
            const inputId = `${idPrefix}_load_type_${loadType.id.replace(/[^a-zA-Z0-9_-]/g, '')}`
            const isLocked = lockedLoadTypeIds.includes(loadType.id)
            const isChecked = values.load_type_ids.includes(loadType.id)
            const isDisabled = loadTypesDisabled || isLocked

            return (
              <label
                className="checkbox-option"
                key={loadType.id}
                htmlFor={inputId}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  name="load_type_ids"
                  value={loadType.id}
                  checked={isChecked}
                  onChange={(event) =>
                    toggleLoadType(loadType.id, event.target.checked)
                  }
                  disabled={isDisabled}
                />
                {loadType.name}
              </label>
            )
          })}
        </div>

        {loadTypes.map((loadType) =>
          values.load_type_ids.includes(loadType.id) &&
          (loadTypesDisabled || lockedLoadTypeIds.includes(loadType.id)) ? (
            <input
              key={`hidden-${loadType.id}`}
              type="hidden"
              name="load_type_ids"
              value={loadType.id}
            />
          ) : null,
        )}

        {errors.load_type_ids ? (
          <FormMessage kind="error" compact>
            {errors.load_type_ids}
          </FormMessage>
        ) : loadTypesReason ? (
          <p className="field-hint">{loadTypesReason}</p>
        ) : lockedLoadTypeNames.length > 0 ? (
          <p className="field-hint">
            Already booked on an upcoming trip, so they cannot be removed:{' '}
            {lockedLoadTypeNames.join(', ')}.
          </p>
        ) : null}
      </fieldset>
    </>
  )
}
