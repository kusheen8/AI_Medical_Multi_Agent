export function calculateAgeFromDob(dob) {
  if (!dob) return null;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  return age;
}

export function isPatientElderly(userData) {
  const computed = calculateAgeFromDob(userData?.dob);
  const age =
    computed ??
    (typeof userData?.age === "number" ? userData.age : Number(userData?.age));
  return Number.isFinite(age) && age >= 60;
}
