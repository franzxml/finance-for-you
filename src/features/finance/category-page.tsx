import { formatMessage, messages } from "../../lib/i18n";
import { ChevronDown, RotateCcw } from "lucide-react";
import { PageHeading } from "../../components/page-heading";
import { AppearanceIcon, categoryAppearance } from "./appearance-ui";
import { ArchiveButton, CategoryButton } from "./forms";
import { kindLabels } from "./labels";
import type { CategoryView } from "./types";

const kinds = ["expense", "income"] as const;

export function CategoryPage({ categories }: { categories: CategoryView[] }) {
  return (
    <>
      <PageHeading title={messages.categories} />
      <div className="category-grid">
        {kinds.map((kind) => {
          const entries = categories.filter(
            (category) => category.kind === kind,
          );
          const active = entries.filter((category) => !category.archivedAt);
          const archived = entries.filter((category) => category.archivedAt);
          return (
            <section
              className="panel category-panel"
              aria-labelledby={`category-${kind}`}
              key={kind}
            >
              <header className="panel-heading">
                <div>
                  <h2 id={`category-${kind}`} tabIndex={-1}>
                    {kindLabels[kind]}
                  </h2>
                  <p>
                    {formatMessage(messages.activeCategoryCount, {
                      count: active.length,
                    })}
                  </p>
                </div>
                <CategoryButton initialKind={kind} />
              </header>
              {active.length > 0 ? (
                <ul className="category-list" role="list">
                  {active.map((category) => (
                    <CategoryRow category={category} key={category.id} />
                  ))}
                </ul>
              ) : (
                <p className="category-empty">
                  {formatMessage(messages.noActiveCategories, {
                    type: (kind === "expense"
                      ? messages.expenseType
                      : messages.income
                    ).toLowerCase(),
                  })}
                </p>
              )}
              {archived.length > 0 && (
                <details className="category-archive">
                  <summary>
                    {formatMessage(messages.archiveCount, {
                      count: archived.length,
                    })}{" "}
                    <ChevronDown
                      className="disclosure-chevron"
                      size={17}
                      aria-hidden="true"
                    />
                  </summary>
                  <ul className="category-list" role="list">
                    {archived.map((category) => (
                      <CategoryRow category={category} key={category.id} />
                    ))}
                  </ul>
                </details>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}

function CategoryRow({ category }: { category: CategoryView }) {
  const { icon, color } = categoryAppearance[category.kind];
  return (
    <li className="category-row">
      <span className="item-icon" data-finance-color={category.color ?? color}>
        <AppearanceIcon name={category.icon ?? icon} size={20} />
      </span>
      <div className="category-name">
        <strong>{category.name}</strong>
        <small>{category.builtin ? messages.builtIn : messages.custom}</small>
      </div>
      <div className="item-actions">
        <CategoryButton category={category} />
        <ArchiveButton
          item={category}
          entity="category"
          focusId={`category-${category.kind}`}
          trigger={
            category.archivedAt ? (
              <button
                type="button"
                className="button secondary"
                aria-label={formatMessage(messages.restoreNamedItem, {
                  name: category.name,
                })}
              >
                <RotateCcw size={17} aria-hidden="true" /> {messages.restore}
              </button>
            ) : undefined
          }
        />
      </div>
    </li>
  );
}
