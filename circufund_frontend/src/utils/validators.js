// Frontend validation: fast feedback only. The backend must repeat every check
// (see docs/backend/08-business-rules.md, "Frontend vs backend validation").

export const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());

// Philippine mobile numbers: 09XXXXXXXXX or +639XXXXXXXXX
export const isPhMobile = (v) => /^(09|\+639)\d{9}$/.test(String(v || "").replace(/[\s-]/g, ""));

export const isZip = (v) => /^\d{4}$/.test(String(v || "").trim());

export const required = (v) => (typeof v === "string" ? v.trim().length > 0 : v !== null && v !== undefined && v !== "");

export function passwordProblems(password) {
  const problems = [];
  if (!password || password.length < 8) problems.push("at least 8 characters");
  if (!/[A-Za-z]/.test(password || "")) problems.push("a letter");
  if (!/\d/.test(password || "")) problems.push("a number");
  return problems;
}

/** Run a map of { field: [ [checkFn, message], ... ] } and return { field: message } for failures. */
export function validate(values, rules) {
  const errors = {};
  Object.entries(rules).forEach(([field, checks]) => {
    for (const [check, message] of checks) {
      if (!check(values[field], values)) {
        errors[field] = message;
        break;
      }
    }
  });
  return errors;
}
