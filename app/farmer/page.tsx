// Farmer dashboard: post loads and follow them.

import { LogoutButton } from '@/app/components/logout-button'
import { requireProfile } from '@/lib/dashboard'
import { formatDate, formatNumber } from '@/lib/format'
import { getFarmerLoads } from '@/lib/queries/loads'
import { getLoadTypes } from '@/lib/queries/load-types'
import { CancelLoadButton } from './cancel-load-button'
import { LoadForm } from './load-form'

export const dynamic = 'force-dynamic'

export default async function FarmerDashboard() {
  const { profile } = await requireProfile('farmer')

  const [loadTypesResult, loadsResult] = await Promise.all([
    getLoadTypes(),
    getFarmerLoads(profile.id),
  ])

  const loadTypes = loadTypesResult.data
  const loads = loadsResult.data
  const errors = [loadTypesResult.error, loadsResult.error].filter(
    (error): error is string => Boolean(error),
  )

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <h1>Welcome, {profile.full_name ?? 'farmer'}</h1>
          <p className="subtitle">
            Role: <span className="badge">Farmer</span>
          </p>
        </div>
        <LogoutButton />
      </header>

      {errors.length > 0 ? (
        <div className="alert alert--error">{errors.join(' ')}</div>
      ) : null}

      <section className="section">
        <h2>Post a load</h2>

        <LoadForm loadTypes={loadTypes} />

        {loads.length === 0 ? (
          <p className="empty">Your loads will appear here.</p>
        ) : (
          <ul className="list">
            {loads.map((load) => (
              <li className="card-row" key={load.id}>
                <div>
                  <strong>
                    {load.load_type_name || 'Load'}: {load.origin} to {load.destination}
                  </strong>
                  <p className="meta">
                    {formatNumber(load.weight_kg)} kg
                    {load.deadline ? ` · deadline ${formatDate(load.deadline)}` : ''}
                  </p>
                  {load.description ? (
                    <p className="meta">{load.description}</p>
                  ) : null}
                  <span className={`badge badge--${load.status}`}>{load.status}</span>
                </div>

                {load.status === 'cancelled' ? null : (
                  <div className="row-actions">
                    <CancelLoadButton loadId={load.id} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
