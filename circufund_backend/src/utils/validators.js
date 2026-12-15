// Same checks as the frontend's src/utils/validators.js. The backend repeats every
// check because the browser can be bypassed.

const isEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || "").trim());

// Philippine mobile numbers: 09XXXXXXXXX or +639XXXXXXXXX
const isPhMobile = (v) => /^(09|\+639)\d{9}$/.test(String(v || "").replace(/[\s-]/g, ""));

const isZip = (v) => /^\d{4}$/.test(String(v || "").trim());

function passwordProblems(password) {
  const problems = [];
  if (!password || password.length < 8) problems.push("at least 8 characters");
  if (!/[A-Za-z]/.test(password || "")) problems.push("a letter");
  if (!/\d/.test(password || "")) problems.push("a number");
  return problems;
}

module.exports = { isEmail, isPhMobile, isZip, passwordProblems };
