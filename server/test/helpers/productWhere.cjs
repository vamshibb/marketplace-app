const matchesField = (value, condition) => {
  if (condition === null || typeof condition !== "object") return value === condition;
  if ("not" in condition && condition.not === null && value === null) return false;
  if ("in" in condition && !condition.in.includes(value)) return false;
  if ("equals" in condition) {
    const actual = condition.mode === "insensitive" ? value?.toLowerCase() : value;
    const expected = condition.mode === "insensitive" ? condition.equals.toLowerCase() : condition.equals;
    if (actual !== expected) return false;
  }
  if ("contains" in condition) {
    const actual = condition.mode === "insensitive" ? value?.toLowerCase() : value;
    const expected = condition.mode === "insensitive" ? condition.contains.toLowerCase() : condition.contains;
    if (!actual?.includes(expected)) return false;
  }
  if ("gte" in condition && value < condition.gte) return false;
  if ("lte" in condition && value > condition.lte) return false;
  return true;
};

const matchesProductWhere = (product, where) => {
  if (where.AND) {
    const conditions = Array.isArray(where.AND) ? where.AND : [where.AND];
    if (!conditions.every(condition => matchesProductWhere(product, condition))) return false;
  }
  if (where.OR && !where.OR.some(condition => matchesProductWhere(product, condition))) return false;
  return Object.entries(where)
    .filter(([key]) => key !== "AND" && key !== "OR")
    .every(([key, condition]) => matchesField(product[key], condition));
};

module.exports = { matchesProductWhere };
