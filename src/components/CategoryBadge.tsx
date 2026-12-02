import { categoryColor, categoryLabel } from '../lib/categories'
import type { Category } from '../lib/types'

export function CategoryBadge({ category }: { category: Category }) {
  const color = categoryColor(category)
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap"
      style={{ background: `${color}1a`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {categoryLabel(category)}
    </span>
  )
}
