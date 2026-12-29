import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ErrorAlert } from '@/components/common/error-alert'
import { FormField, TextAreaField } from '@/components/common/form-field'
import { Button } from '@/components/ui/button'
import { AdminNav } from '@/features/admin/admin-nav'
import {
  archiveMaterial,
  createCategory,
  createMaterial,
  listAdminCategories,
  listAdminMaterials,
  restoreMaterial,
  uploadMaterialImage,
  type Category,
  type Material,
} from '@/features/catalog/catalog-api'
import { ApiError } from '@/lib/api'

export function AdminCatalogPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [materials, setMaterials] = useState<Material[]>([])
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [imageFiles, setImageFiles] = useState<Record<string, File>>({})

  const load = useCallback(async () => {
    try {
      const [categoryResult, materialResult] = await Promise.all([
        listAdminCategories(),
        listAdminMaterials(),
      ])
      setCategories(categoryResult.categories)
      setMaterials(materialResult.materials)
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to load catalog.')
    }
  }, [])

  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    void load()
  }, [load])

  async function handleCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await createCategory({
        name: String(form.get('name') ?? ''),
        description: String(form.get('description') ?? ''),
      })
      formElement.reset()
      setMessage('Category created.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create category.')
    }
  }

  async function handleMaterial(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    setMessage(null)
    const formElement = event.currentTarget
    const form = new FormData(formElement)
    try {
      await createMaterial({
        categoryId: String(form.get('categoryId') ?? ''),
        name: String(form.get('name') ?? ''),
        description: String(form.get('description') ?? ''),
        unit: String(form.get('unit') ?? ''),
        brand: String(form.get('brand') ?? ''),
        grade: String(form.get('grade') ?? ''),
      })
      formElement.reset()
      setMessage('Material created.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to create material.')
    }
  }

  async function toggleArchive(material: Material) {
    setError(null)
    setMessage(null)
    try {
      if (material.isArchived) {
        await restoreMaterial(material.id)
        setMessage('Material restored. Existing offers remain inactive until reactivated.')
      } else {
        await archiveMaterial(material.id)
        setMessage('Material archived and active offers deactivated.')
      }
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to update material.')
    }
  }

  async function handleImageUpload(materialId: string) {
    const file = imageFiles[materialId]
    if (!file) {
      setError('Choose a catalog image first.')
      return
    }
    setError(null)
    setMessage(null)
    try {
      await uploadMaterialImage(materialId, file)
      setImageFiles((current) => {
        const next = { ...current }
        delete next[materialId]
        return next
      })
      setMessage('Catalog image uploaded.')
      await load()
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to upload image.')
    }
  }

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Administration</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight">Master material catalog</h1>
      <p className="mt-2 text-muted-foreground">
        Manage categories, approved materials, archive behavior, and catalog images.
      </p>

      <AdminNav />

      {error && <div className="mt-4"><ErrorAlert message={error} /></div>}
      {message && (
        <p className="mt-4 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-2 text-sm text-emerald-700">
          {message}
        </p>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <form className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm" onSubmit={handleCategory}>
          <h2 className="text-lg font-semibold tracking-tight">Create category</h2>
          <FormField id="category-name" name="name" label="Category name" required />
          <TextAreaField id="category-description" name="description" label="Description (optional)" />
          <Button type="submit">Create category</Button>
        </form>

        <form className="space-y-4 rounded-2xl border border-border bg-card p-6 shadow-sm" onSubmit={handleMaterial}>
          <h2 className="text-lg font-semibold tracking-tight">Create material</h2>
          <div>
            <label htmlFor="material-category" className="text-sm font-medium">Category</label>
            <select
              id="material-category"
              name="categoryId"
              className="mt-1 block h-10 w-full rounded-lg border border-input bg-background px-3 text-sm"
              required
            >
              <option value="">Select a category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
          </div>
          <FormField id="material-name" name="name" label="Material name" required />
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="material-unit" name="unit" label="Unit" required />
            <FormField id="material-brand" name="brand" label="Brand (optional)" />
          </div>
          <FormField id="material-grade" name="grade" label="Grade (optional)" />
          <TextAreaField id="material-description" name="description" label="Description (optional)" />
          <Button type="submit">Create material</Button>
        </form>
      </div>

      <div className="mt-8 space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Materials</h2>
        {materials.length === 0 && (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            No materials created yet.
          </p>
        )}
        {materials.map((material) => (
          <article key={material.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
              <div className="flex gap-4">
                {material.imageUrl ? (
                  <img src={material.imageUrl} alt={material.name} className="size-20 rounded-lg object-cover" />
                ) : (
                  <div className="flex size-20 items-center justify-center rounded-lg bg-muted text-xs text-muted-foreground">
                    No image
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-semibold tracking-tight">{material.name}</h3>
                  <p className="text-sm text-muted-foreground">
                    {material.categoryName} · {material.unit}
                    {material.brand ? ` · ${material.brand}` : ''}
                    {material.grade ? ` · ${material.grade}` : ''}
                  </p>
                  <span className={`mt-2 inline-block rounded-full px-2 py-1 text-xs ${material.isArchived ? 'bg-destructive/10 text-destructive' : 'bg-emerald-500/10 text-emerald-700'}`}>
                    {material.isArchived ? 'Archived' : 'Active'}
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-2 md:items-end">
                <Button type="button" size="sm" variant={material.isArchived ? 'default' : 'destructive'} onClick={() => void toggleArchive(material)}>
                  {material.isArchived ? 'Restore material' : 'Archive material'}
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="max-w-56 text-xs text-muted-foreground"
                    onChange={(event) =>
                      setImageFiles((current) => ({
                        ...current,
                        [material.id]: event.target.files?.[0] as File,
                      }))
                    }
                    aria-label={`Catalog image for ${material.name}`}
                  />
                  <Button type="button" size="sm" variant="outline" onClick={() => void handleImageUpload(material.id)}>
                    Upload image
                  </Button>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
