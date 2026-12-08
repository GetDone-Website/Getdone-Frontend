import test from "node:test";
import assert from "node:assert/strict";

function createLocalStorage() {
  const store = new Map();
  return {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
}

globalThis.localStorage = createLocalStorage();
globalThis.window = { dispatchEvent: () => true };
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

const { STORAGE_KEYS } = await import("../src/utils/constants.js");
const { getCourses, getOnboarding } = await import("../src/services/academicData.js");
const { importOnboardingCourses, isCurrentCourse, loadCourses, saveCourses } = await import("../src/services/courseService.js");
const { resolveOnboardingPeriod } = await import("../src/services/onboardingService.js");

test("mata kuliah dari onboarding hanya ditarik sekali dan tidak muncul lagi setelah dihapus", () => {
  localStorage.clear();
  localStorage.setItem(STORAGE_KEYS.courses, JSON.stringify([]));
  localStorage.setItem(
    STORAGE_KEYS.onboarding,
    JSON.stringify({
      activeSemester: 3,
      courses: [{ name: "Pemrograman Web Lanjut", code: "CS304", credits: 3 }],
      arrears: [{ name: "Kalkulus I", code: "MAT101", credits: 3 }],
      coursesSynced: false,
      savedAt: "2026-11-28T00:00:00.000Z",
    }),
  );

  // Kunjungan pertama setelah onboarding: kedua mata kuliah masuk ke daftar.
  const initial = loadCourses();
  assert.equal(initial.length, 2);
  assert.equal(getOnboarding().coursesSynced, true);

  // User menghapus mata kuliah default/onboarding di halaman Mata Kuliah.
  const remaining = initial.filter((c) => c.name !== "Pemrograman Web Lanjut");
  saveCourses(remaining);

  // Pindah ke sidebar lain lalu kembali ke Mata Kuliah (memanggil loadCourses & getCourses lagi).
  const reloaded = loadCourses();
  assert.equal(reloaded.length, 1);
  assert.equal(reloaded[0].name, "Kalkulus I");
  assert.equal(getCourses().length, 1);

  // Menghapus sisa mata kuliah juga tetap tersimpan kosong.
  saveCourses([]);
  assert.deepEqual(loadCourses(), []);
  assert.deepEqual(getCourses(), []);
});

test("data onboarding lama tanpa flag coursesSynced tidak memunculkan kembali matkul yang sudah dihapus saat login ulang", () => {
  localStorage.clear();
  // Simulasi kondisi setelah login: server mengembalikan courses=[] (sudah dihapus user) dan onboarding lama tanpa coursesSynced.
  localStorage.setItem(STORAGE_KEYS.courses, JSON.stringify([]));
  localStorage.setItem(
    STORAGE_KEYS.onboarding,
    JSON.stringify({
      entryYear: 2024,
      activeSemester: 5,
      courses: [{ name: "Pemrograman Web Lanjut", code: "CS304", credits: 3 }],
      arrears: [],
    }),
  );

  const loaded = loadCourses();
  assert.deepEqual(loaded, []);
  assert.deepEqual(getCourses(), []);
  assert.equal(getOnboarding().coursesSynced, true);
});

test("importOnboardingCourses mengimpor matkul onboarding secara langsung tanpa menduplikasi", () => {
  localStorage.clear();
  localStorage.setItem(STORAGE_KEYS.courses, JSON.stringify([]));
  const imported = importOnboardingCourses({
    courses: [{ name: "Algoritma", code: "CS101", credits: 3 }],
    arrears: [{ name: "Kalkulus I", code: "MAT101", credits: 3 }],
    activeSemester: 3,
  });
  assert.equal(imported.length, 2);
  saveCourses([]);
  assert.deepEqual(loadCourses(), []);
});

test("resolveOnboardingPeriod membaca data lengkap maupun menurunkan semesterTerm dan academicStartYear dari data lama", () => {
  const full = resolveOnboardingPeriod({
    entryYear: 2024,
    academicStartYear: 2026,
    semesterTerm: "ganjil",
    activeSemester: 5,
  });
  assert.equal(full.label, "Semester 5 • Ganjil 2026/2027");

  const strippedOdd = resolveOnboardingPeriod({ entryYear: 2024, activeSemester: 5 });
  assert.equal(strippedOdd.semesterTerm, "ganjil");
  assert.equal(strippedOdd.academicStartYear, 2026);
  assert.equal(strippedOdd.label, "Semester 5 • Ganjil 2026/2027");

  const strippedEven = resolveOnboardingPeriod({ entryYear: 2024, activeSemester: 4 });
  assert.equal(strippedEven.semesterTerm, "genap");
  assert.equal(strippedEven.academicStartYear, 2025);
  assert.equal(strippedEven.label, "Semester 4 • Genap 2025/2026");

  assert.equal(resolveOnboardingPeriod({}).label, null);
});

test("isCurrentCourse hanya meloloskan mata kuliah semester berjalan (bukan passed/failed)", () => {
  assert.equal(isCurrentCourse({ name: "Pemweb", semesterStatus: "current" }), true);
  assert.equal(isCurrentCourse({ name: "Tanpa Status" }), true);
  assert.equal(isCurrentCourse({ name: "Basis Data", semesterStatus: "failed" }), false);
  assert.equal(isCurrentCourse({ name: "Algoritma", semesterStatus: "passed" }), false);
});
