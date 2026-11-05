import { ResourcePage, type CreateField } from '../components/ResourcePage'
import { Toggle } from '../components/ui'
import { api } from '../lib/api'
import { formatNumber } from '../lib/format'
import { useAction } from '../lib/actions'
import { useApi } from '../lib/useApi'
import type { Area, City, Country, DeliveryRegion, State } from '../types'

// Countries, states, cities and areas make up the address picker at checkout. Each level belongs to the one above.

export function CountriesPage() {
  const { data, error, loading, reload } = useApi<Country[]>('/admin/countries')
  const act = useAction(reload)
  const fields: CreateField[] = [
    { name: 'name', label: 'Country name', required: true },
    { name: 'code', label: 'ISO code', hint: 'Two letters, for example NG', required: true },
  ]
  return (
    <ResourcePage
      title="Countries"
      description="Where Sokoni operates. Turn a country off to stop new listings and checkouts from it."
      rows={data}
      loading={loading}
      error={error}
      columns={[
        { key: 'name', header: 'Country', render: (country) => <span className="cell-title">{country.name}</span> },
        { key: 'code', header: 'Code', render: (country) => <span className="mono">{country.code}</span> },
        { key: 'states', header: 'States', align: 'right', render: (country) => formatNumber(country.stateCount) },
        {
          key: 'active',
          header: 'Open for selling',
          render: (country) => (
            <Toggle
              defaultChecked={country.active}
              label={country.active ? 'Open' : 'Closed'}
              onChange={(on) => act(() => api.patch(`/admin/countries/${country.id}`, { active: on }), on ? 'Country open' : 'Country closed')}
            />
          ),
        },
      ]}
      getRowKey={(country) => country.id}
      searchText={(country) => `${country.name} ${country.code}`}
      createLabel="Add country"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/countries', { name: values.name, code: values.code }), 'Country added')}
      editFields={fields}
      initialValues={(country) => ({ name: country.name, code: country.code })}
      onEdit={(country, values) => act(() => api.patch(`/admin/countries/${country.id}`, { name: values.name, code: values.code }), 'Country saved')}
    />
  )
}

export function StatesPage() {
  const { data, error, loading, reload } = useApi<State[]>('/admin/states')
  const countries = useApi<Country[]>('/admin/countries')
  const act = useAction(reload)
  const fields: CreateField[] = [
    { name: 'name', label: 'State name', required: true },
    { name: 'parentId', label: 'Country', kind: 'select', required: true, options: (countries.data ?? []).map((c) => ({ value: c.id, label: c.name })) },
  ]
  return (
    <ResourcePage
      title="States"
      description="The first level under a country. Sellers pick a state, then a city, then an area."
      rows={data}
      loading={loading}
      error={error}
      columns={[
        { key: 'name', header: 'State', render: (state) => <span className="cell-title">{state.name}</span> },
        { key: 'country', header: 'Country', render: (state) => state.countryName },
        { key: 'cities', header: 'Cities', align: 'right', render: (state) => formatNumber(state.cityCount) },
        {
          key: 'active',
          header: 'Active',
          render: (state) => (
            <Toggle
              defaultChecked={state.active}
              label={state.active ? 'Active' : 'Inactive'}
              onChange={(on) => act(() => api.patch(`/admin/states/${state.id}`, { active: on }), on ? 'State active' : 'State inactive')}
            />
          ),
        },
      ]}
      getRowKey={(state) => state.id}
      searchText={(state) => `${state.name} ${state.countryName}`}
      createLabel="Add state"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/states', { name: values.name, parentId: values.parentId }), 'State added')}
      editFields={[{ name: 'name', label: 'State name', required: true }]}
      initialValues={(state) => ({ name: state.name })}
      onEdit={(state, values) => act(() => api.patch(`/admin/states/${state.id}`, { name: values.name }), 'State saved')}
      onDelete={(state) => act(() => api.del(`/admin/states/${state.id}`), 'State deleted')}
      deleteQuestion={(state) => `Delete ${state.name}? States with cities cannot be deleted.`}
    />
  )
}

export function CitiesPage() {
  const { data, error, loading, reload } = useApi<City[]>('/admin/cities')
  const states = useApi<State[]>('/admin/states')
  const act = useAction(reload)
  const fields: CreateField[] = [
    { name: 'name', label: 'City name', required: true },
    { name: 'parentId', label: 'State', kind: 'select', required: true, options: (states.data ?? []).map((s) => ({ value: s.id, label: s.name })) },
  ]
  return (
    <ResourcePage
      title="Cities"
      description="Cities inside each state. Areas sit under a city."
      rows={data}
      loading={loading}
      error={error}
      columns={[
        { key: 'name', header: 'City', render: (city) => <span className="cell-title">{city.name}</span> },
        { key: 'state', header: 'State', render: (city) => city.stateName },
        { key: 'areas', header: 'Areas', align: 'right', render: (city) => formatNumber(city.areaCount) },
        {
          key: 'active',
          header: 'Active',
          render: (city) => (
            <Toggle
              defaultChecked={city.active}
              label={city.active ? 'Active' : 'Inactive'}
              onChange={(on) => act(() => api.patch(`/admin/cities/${city.id}`, { active: on }), on ? 'City active' : 'City inactive')}
            />
          ),
        },
      ]}
      getRowKey={(city) => city.id}
      searchText={(city) => `${city.name} ${city.stateName}`}
      createLabel="Add city"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/cities', { name: values.name, parentId: values.parentId }), 'City added')}
      editFields={[{ name: 'name', label: 'City name', required: true }]}
      initialValues={(city) => ({ name: city.name })}
      onEdit={(city, values) => act(() => api.patch(`/admin/cities/${city.id}`, { name: values.name }), 'City saved')}
      onDelete={(city) => act(() => api.del(`/admin/cities/${city.id}`), 'City deleted')}
      deleteQuestion={(city) => `Delete ${city.name}? Cities with areas cannot be deleted.`}
    />
  )
}

export function AreasPage() {
  const { data, error, loading, reload } = useApi<Area[]>('/admin/areas')
  const cities = useApi<City[]>('/admin/cities')
  const regions = useApi<DeliveryRegion[]>('/admin/delivery-regions')
  const act = useAction(reload)
  const regionOptions = [{ value: '', label: 'No delivery region' }, ...(regions.data ?? []).map((r) => ({ value: r.id, label: r.name }))]
  const createFields: CreateField[] = [
    { name: 'name', label: 'Area name', required: true },
    { name: 'parentId', label: 'City', kind: 'select', required: true, options: (cities.data ?? []).map((c) => ({ value: c.id, label: `${c.name}, ${c.stateName}` })) },
    { name: 'deliveryRegionId', label: 'Delivery region', kind: 'select', options: regionOptions },
    { name: 'deliverable', label: 'Couriers deliver here', kind: 'checkbox', defaultValue: 'true' },
  ]
  const editFields: CreateField[] = [
    { name: 'name', label: 'Area name', required: true },
    { name: 'deliveryRegionId', label: 'Delivery region', kind: 'select', options: regionOptions },
    { name: 'deliverable', label: 'Couriers deliver here', kind: 'checkbox' },
  ]
  return (
    <ResourcePage
      title="Areas"
      description="Neighbourhoods inside a city. Couriers only deliver to areas marked deliverable."
      rows={data}
      loading={loading}
      error={error}
      columns={[
        { key: 'name', header: 'Area', render: (area) => <span className="cell-title">{area.name}</span> },
        {
          key: 'place',
          header: 'City and state',
          render: (area) => (
            <>
              {area.cityName}
              <span className="cell-sub">{area.stateName}</span>
            </>
          ),
        },
        { key: 'zone', header: 'Delivery region', render: (area) => area.deliveryZone || '—' },
        {
          key: 'deliverable',
          header: 'Deliverable',
          render: (area) => (
            <Toggle
              defaultChecked={area.deliverable}
              label={area.deliverable ? 'Deliverable' : 'Not deliverable'}
              onChange={(on) => act(() => api.patch(`/admin/areas/${area.id}`, { deliverable: on }), on ? 'Area deliverable' : 'Area not deliverable')}
            />
          ),
        },
      ]}
      getRowKey={(area) => area.id}
      searchText={(area) => `${area.name} ${area.cityName} ${area.stateName} ${area.deliveryZone}`}
      tabs={[
        { id: 'all', label: 'All', match: () => true },
        { id: 'deliverable', label: 'Deliverable', match: (area) => area.deliverable },
        { id: 'blocked', label: 'Not deliverable', match: (area) => !area.deliverable },
      ]}
      createLabel="Add area"
      createFields={createFields}
      onCreate={(values) =>
        act(
          () => api.post('/admin/areas', { name: values.name, parentId: values.parentId, deliveryRegionId: values.deliveryRegionId || null, deliverable: values.deliverable === 'true' }),
          'Area added',
        )
      }
      editFields={editFields}
      initialValues={(area) => ({ name: area.name, deliveryRegionId: '', deliverable: String(area.deliverable) })}
      onEdit={(area, values) =>
        act(() => api.patch(`/admin/areas/${area.id}`, { name: values.name, deliveryRegionId: values.deliveryRegionId || null, deliverable: values.deliverable === 'true' }), 'Area saved')
      }
      onDelete={(area) => act(() => api.del(`/admin/areas/${area.id}`), 'Area deleted')}
      deleteQuestion={(area) => `Delete ${area.name}?`}
    />
  )
}
