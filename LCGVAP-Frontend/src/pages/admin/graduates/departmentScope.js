const normalize = (value) => String(value || '').trim().toLowerCase();

/**
 * Departments offered at a university: its own departments plus the shared ones
 * (no university_id), one per name, with the university's own entry winning.
 * Without a university, every department name once.
 */
export const departmentsFor = (departments, universityId) => {
  const selected = universityId ? String(universityId) : '';
  const byName = new Map();

  departments.forEach((department) => {
    const owner = department.university_id ? String(department.university_id) : '';
    if (selected && owner && owner !== selected) return;
    const key = normalize(department.name);
    if (!key) return;
    if (!byName.has(key) || (selected && owner === selected)) byName.set(key, department);
  });

  return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
};

export { normalize };
