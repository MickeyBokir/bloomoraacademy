// Definisi tabel. Dipakai server untuk membuat tabel, memuat, dan menyimpan baris.
// Kunci camelCase di aplikasi menjadi snake_case di PostgreSQL.
const T = 'text', N = 'integer', B = 'boolean', J = 'jsonb', D = 'text' /* tanggal WIB YYYY-MM-DD */;
const NN = ' not null';
export const TABLES = {
  settings: { data: J + NN },
  programs: { name: T + NN, description: T, active: B },
  guardians: { name: T + NN, phone: T, email: T, consentAt: T },
  tutors: { name: T + NN, phone: T, email: T, subjects: T, programIds: J, availability: J, rate: N + NN, cutType: T, cutValue: N, active: B, createdAt: T },
  packages: { programId: T + NN + ' references programs(id)', name: T + NN, sessions: N + NN, duration: N + NN, price: N + NN, active: B },
  students: { guardianId: T + NN + ' references guardians(id)', name: T + NN, grade: N + NN, address: T, subjects: T, note: T, active: B, createdAt: T },
  users: { name: T + NN, email: T, phone: T, role: T + NN, tutorId: T + ' references tutors(id)', guardianId: T + ' references guardians(id)', hash: T + NN, mustChange: B, active: B },
  enrollments: { studentId: T + NN + ' references students(id)', packageId: T + NN + ' references packages(id)', startMonth: T + NN, endMonth: T, status: T + NN },
  schedules: { enrollmentId: T + NN + ' references enrollments(id)', tutorId: T + NN + ' references tutors(id)', weekday: N + NN, start: T + NN, duration: N + NN, mode: T, link: T, active: B },
  sessions: { enrollmentId: T + NN + ' references enrollments(id)', studentId: T + NN + ' references students(id)', tutorId: T + NN + ' references tutors(id)', scheduleId: T, date: D + NN, start: T + NN, duration: N + NN, mode: T, link: T, status: T + NN, charged: B, note: T, markedAt: T, markedBy: T, replacesId: T, replacedById: T, movedFrom: T },
  invoices: { number: T + NN + ' unique', enrollmentId: T + NN + ' references enrollments(id)', studentId: T + NN + ' references students(id)', month: T + NN, description: T, amount: N + NN, paid: N + NN, due: D + NN, issuedAt: T, cancelled: B, cancelReason: T },
  payments: { number: T + NN + ' unique', invoiceId: T + NN + ' references invoices(id)', studentId: T + NN + ' references students(id)', amount: N + NN, method: T + NN, date: D + NN, note: T, proofId: T, recordedBy: T, createdAt: T, voided: B, voidReason: T },
  honors: { tutorId: T + NN + ' references tutors(id)', month: T + NN, rate: N + NN, cutType: T, cutValue: N, adjust: N, adjustNote: T, status: T + NN, paidDate: T, done: N, missed: N, cut: N, total: N },
  materials: { programId: T + NN + ' references programs(id)', title: T + NN, grade: N, level: T, topic: T, kind: T + NN, url: T, fileId: T, fileName: T, uploadedBy: T, uploaderName: T, createdAt: T, deleted: B },
  files: { kind: T + NN, refId: T, name: T + NN, type: T + NN, size: N, data: 'bytea' + NN },
  audit: { at: T + NN, userId: T, userName: T, action: T + NN, detail: T },
};
const snake = (s) => s.replace(/[A-Z]/g, (c) => '_' + c.toLowerCase());
export const col = snake;
export function ddl() {
  const out = Object.entries(TABLES).map(([t, cols]) =>
    `create table if not exists ${t} (id text primary key, ${Object.entries(cols).map(([c, d]) => `"${snake(c)}" ${d}`).join(', ')});\nalter table ${t} enable row level security;`);
  out.push(
    'create table if not exists login_sessions (token_hash text primary key, user_id text not null references users(id), expires_at bigint not null);',
    'alter table login_sessions enable row level security;',
    'create table if not exists login_attempts (key text primary key, count integer not null, until bigint not null);',
    'alter table login_attempts enable row level security;',
    'create unique index if not exists invoices_satu_per_bulan on invoices (enrollment_id, month) where not cancelled;',
    'create unique index if not exists honors_satu_per_bulan on honors (tutor_id, month);',
    'create unique index if not exists users_email on users (email) where email is not null;',
    'create unique index if not exists users_phone on users (phone) where phone is not null;',
    'create index if not exists sessions_tanggal on sessions (date);',
    'create index if not exists invoices_bulan on invoices (month);',
    'create index if not exists payments_tagihan on payments (invoice_id);',
    'create index if not exists audit_waktu on audit (at);',
  );
  return out.join('\n');
}
