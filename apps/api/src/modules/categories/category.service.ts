import { and, asc, eq, sql } from "drizzle-orm";
import { db } from "../../db/client.js";
import { categories } from "../../db/schema/categories.js";
import { AppError } from "../../utils/app-error.js";
import type {
  CreateCategoryInput,
  UpdateCategoryInput,
} from "./category.schemas.js";

function findDatabaseError(
  error: unknown,
  predicate: (candidate: {
    code?: string;
    constraint_name?: string;
    constraint?: string;
  }) => boolean,
): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as {
    code?: string;
    constraint_name?: string;
    constraint?: string;
    cause?: unknown;
  };
  return (
    predicate(candidate) ||
    (candidate.cause !== undefined &&
      findDatabaseError(candidate.cause, predicate))
  );
}

const isDuplicateCategory = (error: unknown) =>
  findDatabaseError(
    error,
    (candidate) =>
      candidate.code === "23505" &&
      (candidate.constraint_name === "categories_organization_name_uidx" ||
        candidate.constraint === "categories_organization_name_uidx"),
  );

const isCategoryInUse = (error: unknown) =>
  findDatabaseError(
    error,
    (candidate) =>
      candidate.code === "23503" &&
      (candidate.constraint_name === "products_organization_category_fk" ||
        candidate.constraint === "products_organization_category_fk"),
  );

export async function listCategories(organizationId: string) {
  return db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
      createdAt: categories.createdAt,
      updatedAt: categories.updatedAt,
    })
    .from(categories)
    .where(eq(categories.organizationId, organizationId))
    .orderBy(asc(categories.name), asc(categories.id));
}

export async function createCategory(
  organizationId: string,
  input: CreateCategoryInput,
) {
  try {
    return await db.transaction(async (tx) => {
      const lockKey = `${organizationId}:${input.name.toLocaleLowerCase("en-US")}`;
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
      );

      const [existing] = await tx
        .select({ id: categories.id })
        .from(categories)
        .where(
          and(
            eq(categories.organizationId, organizationId),
            sql`lower(${categories.name}) = lower(${input.name})`,
          ),
        )
        .limit(1);

      if (existing) {
        throw new AppError(
          "A category with this name already exists in this shop.",
          409,
        );
      }

      const [category] = await tx
        .insert(categories)
        .values({
          organizationId,
          name: input.name,
          description: input.description,
        })
        .returning({
          id: categories.id,
          name: categories.name,
          description: categories.description,
          createdAt: categories.createdAt,
          updatedAt: categories.updatedAt,
        });

      if (!category) throw new Error("Category insert did not return a row.");
      return category;
    });
  } catch (error) {
    if (isDuplicateCategory(error)) {
      throw new AppError(
        "A category with this name already exists in this shop.",
        409,
      );
    }
    throw error;
  }
}

export async function updateCategory(
  organizationId: string,
  categoryId: string,
  input: UpdateCategoryInput,
) {
  try {
    return await db.transaction(async (tx) => {
      if (input.name !== undefined) {
        const lockKey = `${organizationId}:${input.name.toLocaleLowerCase("en-US")}`;
        await tx.execute(
          sql`select pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
        );

        const [existing] = await tx
          .select({ id: categories.id })
          .from(categories)
          .where(
            and(
              eq(categories.organizationId, organizationId),
              sql`lower(${categories.name}) = lower(${input.name})`,
              sql`${categories.id} <> ${categoryId}`,
            ),
          )
          .limit(1);

        if (existing) {
          throw new AppError(
            "A category with this name already exists in this shop.",
            409,
          );
        }
      }

      const [category] = await tx
        .update(categories)
        .set({ ...input, updatedAt: new Date() })
        .where(
          and(
            eq(categories.id, categoryId),
            eq(categories.organizationId, organizationId),
          ),
        )
        .returning({
          id: categories.id,
          name: categories.name,
          description: categories.description,
          createdAt: categories.createdAt,
          updatedAt: categories.updatedAt,
        });

      if (!category) throw new AppError("Category not found.", 404);
      return category;
    });
  } catch (error) {
    if (isDuplicateCategory(error)) {
      throw new AppError(
        "A category with this name already exists in this shop.",
        409,
      );
    }
    throw error;
  }
}

export async function deleteCategory(
  organizationId: string,
  categoryId: string,
) {
  try {
    const [category] = await db
      .delete(categories)
      .where(
        and(
          eq(categories.id, categoryId),
          eq(categories.organizationId, organizationId),
        ),
      )
      .returning({ id: categories.id });

    if (!category) throw new AppError("Category not found.", 404);
    return category;
  } catch (error) {
    if (isCategoryInUse(error)) {
      throw new AppError(
        "This category is assigned to one or more products. Remove or reassign those products before deleting it.",
        409,
      );
    }
    throw error;
  }
}
