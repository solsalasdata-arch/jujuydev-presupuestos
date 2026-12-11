type Page = {
  data: unknown
  count: number | null
  error: { message: string } | null
}

export async function readAllPages<T extends { id: string }>(
  fetchPage: (from: number, to: number) => PromiseLike<Page>,
): Promise<T[]> {
  const rows: T[] = []
  const ids = new Set<string>()
  let total: number | null = null
  do {
    const { data, count, error } = await fetchPage(rows.length, rows.length + 499)
    if (error) throw new Error(error.message)
    const page = data as T[]
    total ??= count
    if (total == null || count !== total || rows.length + page.length > total ||
        (page.length === 0 && rows.length < total)) {
      throw new Error('No se pudo obtener la rendición completa. Volvé a cargar la página.')
    }
    for (const row of page) {
      if (ids.has(row.id)) throw new Error('Los datos cambiaron al cargar la rendición. Volvé a intentarlo.')
      ids.add(row.id)
      rows.push(row)
    }
  } while (rows.length < total)
  return rows
}
