import { ResourcePage, type CreateField, type Option } from '../components/ResourcePage'
import { Badge, Toggle } from '../components/ui'
import type { Column } from '../components/ui'
import { api } from '../lib/api'
import { formatNumber } from '../lib/format'
import { useAction } from '../lib/actions'
import { useApi } from '../lib/useApi'
import type { Brand, Category, Condition, CustomField, Size } from '../types'

const split = (text: string) => text.split(',').map((item) => item.trim()).filter(Boolean)

// Labels the sellers and staff see, and the values the API stores.
const FIELD_TYPES: Record<string, string> = {
  Text: 'TEXT',
  Number: 'NUMBER',
  Select: 'SELECT',
  'Multi-select': 'MULTI_SELECT',
  'Yes / no': 'YES_NO',
}
const FIELD_TYPE_LABELS = Object.keys(FIELD_TYPES)

/** Parents first, then their children, indented. Keeps the tree readable in a flat table. */
function categoryTree(categories: Category[]): (Category & { depth: number })[] {
  return categories
    .filter((category) => category.parentId === null)
    .flatMap((root) => [
      { ...root, depth: 0 },
      ...categories.filter((child) => child.parentId === root.id).map((child) => ({ ...child, depth: 1 })),
    ])
}

export function CategoriesPage() {
  const { data, error, loading, reload } = useApi<Category[]>('/admin/categories')
  const act = useAction(reload)
  const parentOptions: Option[] = [
    { value: '', label: 'None (top level)' },
    ...(data ?? []).filter((category) => !category.parentId).map((category) => ({ value: category.id, label: category.name })),
  ]
  const fields: CreateField[] = [
    { name: 'name', label: 'Name', required: true },
    { name: 'parentId', label: 'Parent category', kind: 'select', options: parentOptions },
  ]

  const columns: Column<Category & { depth: number }>[] = [
    {
      key: 'name',
      header: 'Category',
      render: (category) => (
        <span className="cell-title" style={{ paddingLeft: category.depth * 20 }}>
          {category.depth > 0 && <span className="muted">↳ </span>}
          {category.name}
        </span>
      ),
    },
    { key: 'listings', header: 'Listings', align: 'right', render: (category) => formatNumber(category.listingCount) },
    {
      key: 'active',
      header: 'Shown in app',
      render: (category) => (
        <Toggle
          defaultChecked={category.active}
          label={category.active ? 'Shown' : 'Hidden'}
          onChange={(on) => act(() => api.patch(`/admin/categories/${category.id}`, { active: on }), on ? 'Category shown' : 'Category hidden')}
        />
      ),
    },
  ]

  return (
    <ResourcePage
      title="Categories"
      description="The browse tree shoppers see. Hidden categories stay on existing listings but leave the menus."
      rows={data ? categoryTree(data) : undefined}
      loading={loading}
      error={error}
      columns={columns}
      getRowKey={(category) => category.id}
      searchText={(category) => category.name}
      createLabel="Add category"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/categories', { name: values.name, parentId: values.parentId || null }), 'Category added')}
      editFields={fields}
      initialValues={(category) => ({ name: category.name, parentId: category.parentId ?? '' })}
      onEdit={(category, values) =>
        act(() => api.patch(`/admin/categories/${category.id}`, { name: values.name, parentId: values.parentId || null }), 'Category saved')
      }
      onDelete={(category) => act(() => api.del(`/admin/categories/${category.id}`), 'Category deleted')}
      deleteQuestion={(category) => `Delete ${category.name}? Only categories with no listings or subcategories can be deleted.`}
    />
  )
}

export function BrandsPage() {
  const { data, error, loading, reload } = useApi<Brand[]>('/admin/brands')
  const act = useAction(reload)
  const fields: CreateField[] = [{ name: 'name', label: 'Brand name', required: true }]
  const columns: Column<Brand>[] = [
    { key: 'name', header: 'Brand', render: (brand) => <span className="cell-title">{brand.name}</span> },
    { key: 'listings', header: 'Listings', align: 'right', render: (brand) => formatNumber(brand.listingCount) },
    {
      key: 'active',
      header: 'Shown in filters',
      render: (brand) => (
        <Toggle
          defaultChecked={brand.active}
          label={brand.active ? 'Shown' : 'Hidden'}
          onChange={(on) => act(() => api.patch(`/admin/brands/${brand.id}`, { active: on }), on ? 'Brand shown' : 'Brand hidden')}
        />
      ),
    },
  ]
  return (
    <ResourcePage
      title="Brands"
      description="Brands sellers can pick from. Keep the list short so filters stay useful."
      rows={data}
      loading={loading}
      error={error}
      columns={columns}
      getRowKey={(brand) => brand.id}
      searchText={(brand) => brand.name}
      createLabel="Add brand"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/brands', { name: values.name }), 'Brand added')}
      editFields={fields}
      initialValues={(brand) => ({ name: brand.name })}
      onEdit={(brand, values) => act(() => api.patch(`/admin/brands/${brand.id}`, { name: values.name }), 'Brand saved')}
      onDelete={(brand) => act(() => api.del(`/admin/brands/${brand.id}`), 'Brand deleted')}
      deleteQuestion={(brand) => `Delete ${brand.name}? Brands in use by listings cannot be deleted.`}
    />
  )
}

export function SizesPage() {
  const { data, error, loading, reload } = useApi<Size[]>('/admin/sizes')
  const act = useAction(reload)
  const fields: CreateField[] = [
    { name: 'group', label: 'Size group', hint: 'For example Clothing or Shoes', required: true },
    { name: 'label', label: 'Label', required: true },
    { name: 'position', label: 'Sort order', kind: 'number', defaultValue: '0' },
  ]
  const columns: Column<Size>[] = [
    { key: 'group', header: 'Size group', render: (size) => <Badge>{size.group}</Badge> },
    { key: 'label', header: 'Size', render: (size) => <span className="cell-title">{size.label}</span> },
    { key: 'position', header: 'Sort order', align: 'right', render: (size) => size.position },
  ]
  return (
    <ResourcePage
      title="Sizes"
      description="Sizes grouped by type. Each category shows only the group it uses."
      rows={data}
      loading={loading}
      error={error}
      columns={columns}
      getRowKey={(size) => size.id}
      searchText={(size) => `${size.label} ${size.group}`}
      createLabel="Add size"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/sizes', { group: values.group, label: values.label, position: Number(values.position) }), 'Size added')}
      editFields={fields}
      initialValues={(size) => ({ group: size.group, label: size.label, position: String(size.position) })}
      onEdit={(size, values) =>
        act(() => api.patch(`/admin/sizes/${size.id}`, { group: values.group, label: values.label, position: Number(values.position) }), 'Size saved')
      }
      onDelete={(size) => act(() => api.del(`/admin/sizes/${size.id}`), 'Size deleted')}
      deleteQuestion={(size) => `Delete size ${size.label}?`}
    />
  )
}

export function ConditionsPage() {
  const { data, error, loading, reload } = useApi<Condition[]>('/admin/conditions')
  const act = useAction(reload)
  const fields: CreateField[] = [
    { name: 'name', label: 'Condition name', required: true },
    { name: 'rank', label: 'Rank (1 is best)', kind: 'number', required: true },
  ]
  const columns: Column<Condition>[] = [
    { key: 'rank', header: 'Rank', render: (condition) => condition.rank },
    { key: 'name', header: 'Condition', render: (condition) => <span className="cell-title">{condition.name}</span> },
    { key: 'listings', header: 'Listings', align: 'right', render: (condition) => formatNumber(condition.listingCount) },
  ]
  return (
    <ResourcePage
      title="Conditions"
      description="How used an item is. Sellers choose one when they list."
      rows={data}
      loading={loading}
      error={error}
      columns={columns}
      getRowKey={(condition) => condition.id}
      searchText={(condition) => condition.name}
      createLabel="Add condition"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/conditions', { name: values.name, rank: Number(values.rank) }), 'Condition added')}
      editFields={fields}
      initialValues={(condition) => ({ name: condition.name, rank: String(condition.rank) })}
      onEdit={(condition, values) =>
        act(() => api.patch(`/admin/conditions/${condition.id}`, { name: values.name, rank: Number(values.rank) }), 'Condition saved')
      }
      onDelete={(condition) => act(() => api.del(`/admin/conditions/${condition.id}`), 'Condition deleted')}
      deleteQuestion={(condition) => `Delete ${condition.name}? Conditions in use cannot be deleted.`}
    />
  )
}

export function CustomFieldsPage() {
  const { data, error, loading, reload } = useApi<CustomField[]>('/admin/custom-fields')
  const categories = useApi<Category[]>('/admin/categories')
  const act = useAction(reload)

  const toBody = (values: Record<string, string>) => {
    const names = split(values.categories ?? '')
    return {
      name: values.name,
      type: FIELD_TYPES[values.type],
      required: values.required === 'true',
      helpText: values.helpText || null,
      options: split(values.options ?? ''),
      categoryIds: (categories.data ?? []).filter((category) => names.includes(category.name)).map((category) => category.id),
    }
  }
  const fields: CreateField[] = [
    { name: 'name', label: 'Field name', required: true },
    { name: 'type', label: 'Input type', kind: 'select', options: FIELD_TYPE_LABELS, defaultValue: 'Text' },
    { name: 'required', label: 'Required for sellers', kind: 'checkbox' },
    { name: 'options', label: 'Options', hint: 'Separate with commas. Only for select inputs.' },
    { name: 'categories', label: 'Used in categories', hint: 'Category names separated by commas. Leave empty for all.' },
    { name: 'helpText', label: 'Help text for sellers', kind: 'textarea' },
  ]
  const columns: Column<CustomField>[] = [
    { key: 'name', header: 'Field', render: (field) => <span className="cell-title">{field.name}</span> },
    { key: 'type', header: 'Input type', render: (field) => <Badge>{field.type}</Badge> },
    { key: 'categories', header: 'Used in', render: (field) => field.categoryNames },
    { key: 'options', header: 'Options', align: 'right', render: (field) => (field.optionCount ? field.optionCount : '—') },
    {
      key: 'required',
      header: 'Required',
      render: (field) => (
        <Toggle
          defaultChecked={field.required}
          label={field.required ? 'Yes' : 'No'}
          onChange={(on) => act(() => api.patch(`/admin/custom-fields/${field.id}`, { required: on }), 'Field saved')}
        />
      ),
    },
  ]
  return (
    <ResourcePage
      title="Custom fields"
      description="Extra questions sellers answer for a category, such as size, colour or storage. They show on the listing form."
      rows={data}
      loading={loading}
      error={error}
      columns={columns}
      getRowKey={(field) => field.id}
      searchText={(field) => `${field.name} ${field.categoryNames}`}
      createLabel="Add field"
      createFields={fields}
      onCreate={(values) => act(() => api.post('/admin/custom-fields', toBody(values)), 'Field added')}
      editFields={fields}
      initialValues={(field) => ({
        name: field.name,
        type: field.type,
        required: String(field.required),
        options: field.options.join(', '),
        categories: field.categoryIds.length ? field.categoryNames : '',
        helpText: field.helpText ?? '',
      })}
      onEdit={(field, values) => act(() => api.patch(`/admin/custom-fields/${field.id}`, toBody(values)), 'Field saved')}
      onDelete={(field) => act(() => api.del(`/admin/custom-fields/${field.id}`), 'Field deleted')}
      deleteQuestion={(field) => `Delete the ${field.name} field?`}
    />
  )
}
