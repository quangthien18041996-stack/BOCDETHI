const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3005;

// Tăng giới hạn body để hỗ trợ nạp đề có ảnh base64 và gửi bộ đề gốc lớn
app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// Expose JSZip locally
app.get('/vendor/jszip.min.js', (req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules', 'jszip', 'dist/jszip.min.js'));
});

// ==================== DATA DIRECTORIES ====================
const DATA_DIR = path.join(__dirname, 'data');
const BANKS_DIR = path.join(DATA_DIR, 'banks');
const SUBMISSIONS_DIR = path.join(DATA_DIR, 'submissions');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const CUSTOM_SUBJECTS_FILE = path.join(DATA_DIR, 'custom_subjects.json');
const SUBMISSIONS_INDEX_FILE = path.join(DATA_DIR, 'submissions_index.json');

[DATA_DIR, BANKS_DIR, SUBMISSIONS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// ==================== PASSWORD & TOKEN HELPERS ====================
function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, originalHash] = stored.split(':');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

// Active sessions in memory: token -> { username, role, subjectId, displayName, createdAt }
const sessions = new Map();

// ==================== DEFAULT ACCOUNTS ====================
const DEFAULT_ACCOUNTS = [
  { username: 'admin', password: '123', role: 'admin', subjectId: null, displayName: 'Quản trị viên (Admin)' },
  { username: 'toan', password: '123', role: 'subject', subjectId: 'toan', displayName: 'Tổ Toán học' },
  { username: 'vatli', password: '123', role: 'subject', subjectId: 'vat-li', displayName: 'Tổ Vật lí' },
  { username: 'hoahoc', password: '123', role: 'subject', subjectId: 'hoa-hoc', displayName: 'Tổ Hóa học' },
  { username: 'sinhhoc', password: '123', role: 'subject', subjectId: 'sinh-hoc', displayName: 'Tổ Sinh học' },
  { username: 'lichsu', password: '123', role: 'subject', subjectId: 'lich-su', displayName: 'Tổ Lịch sử' },
  { username: 'diali', password: '123', role: 'subject', subjectId: 'dia-li', displayName: 'Tổ Địa lí' },
  { username: 'gdktpl', password: '123', role: 'subject', subjectId: 'gdktpl', displayName: 'Tổ GDKT & PL' },
  { username: 'tinhoc', password: '123', role: 'subject', subjectId: 'tin-hoc', displayName: 'Tổ Tin học' },
  { username: 'congnghe', password: '123', role: 'subject', subjectId: 'cong-nghe', displayName: 'Tổ Công nghệ' },
  { username: 'tienganh', password: '123', role: 'subject', subjectId: 'tieng-anh', displayName: 'Tổ Tiếng Anh' },
];

function loadJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function saveJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function ensureUsersInitialized() {
  if (!fs.existsSync(USERS_FILE)) {
    const initial = DEFAULT_ACCOUNTS.map((acc) => ({
      username: acc.username,
      passwordHash: hashPassword(acc.password),
      role: acc.role,
      subjectId: acc.subjectId,
      displayName: acc.displayName,
    }));
    saveJson(USERS_FILE, initial);
  }
}

ensureUsersInitialized();

function getUsers() {
  return loadJson(USERS_FILE, []);
}

function saveUsers(users) {
  saveJson(USERS_FILE, users);
}

function sanitizeId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9_-]/g, '');
}

// ==================== AUTH MIDDLEWARE ====================
function requireAuth(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !sessions.has(token)) {
    return res.status(401).json({ error: 'Vui lòng đăng nhập để tiếp tục.' });
  }
  req.user = sessions.get(token);
  req.token = token;
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Chỉ tài khoản Admin mới có quyền thực hiện thao tác này.' });
  }
  next();
}

function requireSubjectAccess(req, res, next) {
  const targetSubjectId = sanitizeId(req.params.subjectId);
  if (!targetSubjectId) {
    return res.status(400).json({ error: 'Mã môn không hợp lệ.' });
  }
  if (req.user.role !== 'admin' && req.user.subjectId !== targetSubjectId) {
    return res.status(403).json({ error: 'Bạn không có quyền truy cập dữ liệu của môn học khác.' });
  }
  req.targetSubjectId = targetSubjectId;
  next();
}

// ==================== AUTH ROUTES ====================
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', app: 'boc-de-thpt' });
});

app.post('/api/auth/login', (req, res) => {
  const username = String(req.body.username || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  const users = getUsers();
  const found = users.find((u) => u.username.toLowerCase() === username);
  if (!found || !verifyPassword(password, found.passwordHash)) {
    return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không đúng.' });
  }

  const token = crypto.randomBytes(32).toString('hex');
  const sessionUser = {
    username: found.username,
    role: found.role,
    subjectId: found.subjectId,
    displayName: found.displayName,
    createdAt: new Date().toISOString(),
  };
  sessions.set(token, sessionUser);

  res.json({ token, user: sessionUser });
});

app.get('/api/auth/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/auth/logout', requireAuth, (req, res) => {
  sessions.delete(req.token);
  res.json({ ok: true });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 3) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 3 ký tự.' });
  }
  const users = getUsers();
  const idx = users.findIndex((u) => u.username === req.user.username);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
  if (!verifyPassword(currentPassword, users[idx].passwordHash)) {
    return res.status(400).json({ error: 'Mật khẩu hiện tại không đúng.' });
  }
  users[idx].passwordHash = hashPassword(newPassword);
  saveUsers(users);
  res.json({ ok: true });
});

// ==================== ADMIN: ACCOUNTS & CUSTOM SUBJECTS ====================
app.get('/api/admin/users', requireAuth, requireAdmin, (req, res) => {
  const users = getUsers().map((u) => ({
    username: u.username,
    role: u.role,
    subjectId: u.subjectId,
    displayName: u.displayName,
  }));
  res.json({ users });
});

app.post('/api/admin/users/reset-password', requireAuth, requireAdmin, (req, res) => {
  const { username, newPassword } = req.body || {};
  if (!username || !newPassword || String(newPassword).length < 3) {
    return res.status(400).json({ error: 'Vui lòng nhập tài khoản và mật khẩu mới (tối thiểu 3 ký tự).' });
  }
  const users = getUsers();
  const idx = users.findIndex((u) => u.username === username);
  if (idx === -1) return res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
  users[idx].passwordHash = hashPassword(newPassword);
  saveUsers(users);
  res.json({ ok: true });
});

app.get('/api/custom-subjects', requireAuth, (req, res) => {
  const customSubjects = loadJson(CUSTOM_SUBJECTS_FILE, []);
  if (req.user.role === 'admin') {
    return res.json({ customSubjects });
  }
  return res.json({
    customSubjects: customSubjects.filter((s) => s.id === req.user.subjectId),
  });
});

app.post('/api/custom-subjects', requireAuth, requireAdmin, (req, res) => {
  const { subject, accountUsername, accountPassword } = req.body || {};
  if (!subject || !subject.id || !subject.name) {
    return res.status(400).json({ error: 'Thiếu thông tin môn thi.' });
  }
  const customSubjects = loadJson(CUSTOM_SUBJECTS_FILE, []);
  customSubjects.push(subject);
  saveJson(CUSTOM_SUBJECTS_FILE, customSubjects);

  // Tự động tạo tài khoản riêng cho môn mới nếu có nhập username
  if (accountUsername && String(accountUsername).trim()) {
    const cleanUser = String(accountUsername).trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '');
    const users = getUsers();
    if (cleanUser && !users.some((u) => u.username === cleanUser)) {
      users.push({
        username: cleanUser,
        passwordHash: hashPassword(accountPassword || '123'),
        role: 'subject',
        subjectId: subject.id,
        displayName: `Tổ ${subject.name}`,
      });
      saveUsers(users);
    }
  }

  res.json({ ok: true, subject });
});

app.delete('/api/custom-subjects/:subjectId', requireAuth, requireAdmin, (req, res) => {
  const sid = sanitizeId(req.params.subjectId);
  let customSubjects = loadJson(CUSTOM_SUBJECTS_FILE, []);
  customSubjects = customSubjects.filter((s) => s.id !== sid);
  saveJson(CUSTOM_SUBJECTS_FILE, customSubjects);

  // Xóa tài khoản gắn với môn tùy chỉnh này
  let users = getUsers();
  users = users.filter((u) => u.subjectId !== sid);
  saveUsers(users);

  // Xóa file ngân hàng môn tùy chỉnh nếu có
  const bankFile = path.join(BANKS_DIR, `${sid}.json`);
  if (fs.existsSync(bankFile)) fs.unlinkSync(bankFile);

  res.json({ ok: true });
});

// ==================== PER-SUBJECT BANK & STATE ====================
app.get('/api/subjects/summary', requireAuth, (req, res) => {
  const summary = {};
  const files = fs.existsSync(BANKS_DIR) ? fs.readdirSync(BANKS_DIR) : [];
  files.forEach((f) => {
    if (!f.endsWith('.json')) return;
    const sid = f.replace(/\.json$/, '');
    if (req.user.role !== 'admin' && req.user.subjectId !== sid) return;
    const data = loadJson(path.join(BANKS_DIR, f), null);
    if (data) {
      summary[sid] = {
        questionCount: Array.isArray(data.bank) ? data.bank.length : 0,
        generatedCount: Array.isArray(data.generatedExams) ? data.generatedExams.length : 0,
      };
    }
  });
  res.json({ summary });
});

app.get('/api/subjects/:subjectId/state', requireAuth, requireSubjectAccess, (req, res) => {
  const bankFile = path.join(BANKS_DIR, `${req.targetSubjectId}.json`);
  const data = loadJson(bankFile, null);
  res.json({ data });
});

app.put('/api/subjects/:subjectId/state', requireAuth, requireSubjectAccess, (req, res) => {
  const bankFile = path.join(BANKS_DIR, `${req.targetSubjectId}.json`);
  const payload = req.body && req.body.data ? req.body.data : null;
  if (!payload) return res.status(400).json({ error: 'Thiếu dữ liệu cần lưu.' });
  saveJson(bankFile, payload);
  res.json({ ok: true });
});

// ==================== ADMIN VAULT (ĐỀ GỐC CÁC MÔN GỬI VỀ) ====================
app.post('/api/submissions', requireAuth, (req, res) => {
  const { subjectId, subjectName, note, exams, audit } = req.body || {};
  const sid = sanitizeId(subjectId);
  if (!sid || !Array.isArray(exams) || exams.length === 0) {
    return res.status(400).json({ error: 'Không có bộ đề nào để gửi về Admin.' });
  }
  if (req.user.role !== 'admin' && req.user.subjectId !== sid) {
    return res.status(403).json({ error: 'Bạn chỉ được phép gửi đề của đúng môn mình quản lý.' });
  }

  const id = `SUB_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  const metaRecord = {
    id,
    subjectId: sid,
    subjectName: subjectName || sid,
    submittedBy: req.user.username,
    submittedByName: req.user.displayName,
    submittedAt: new Date().toISOString(),
    note: String(note || '').trim(),
    examCount: exams.length,
    examCodes: exams.map((e) => e.examCode),
    totalQuestions: audit ? audit.totalQuestionsAssigned : 0,
    duplicateCount: audit ? audit.duplicateCount : 0,
    auditPassed: audit ? !!audit.passed : true,
  };

  // Lưu chi tiết bộ đề gốc ra file riêng
  saveJson(path.join(SUBMISSIONS_DIR, `${id}.json`), {
    ...metaRecord,
    exams,
    audit,
  });

  // Cập nhật chỉ mục submissions
  const index = loadJson(SUBMISSIONS_INDEX_FILE, []);
  index.unshift(metaRecord);
  saveJson(SUBMISSIONS_INDEX_FILE, index);

  res.json({ ok: true, submission: metaRecord });
});

// Danh sách các bộ đề gốc đã gửi (Admin thấy tất cả; tài khoản môn chỉ thấy lịch sử gửi của môn mình)
app.get('/api/submissions', requireAuth, (req, res) => {
  const index = loadJson(SUBMISSIONS_INDEX_FILE, []);
  if (req.user.role === 'admin') {
    return res.json({ submissions: index });
  }
  return res.json({
    submissions: index.filter((s) => s.subjectId === req.user.subjectId),
  });
});

// Xem chi tiết 1 bộ đề gốc trong kho lưu trữ
app.get('/api/submissions/:id', requireAuth, (req, res) => {
  const id = sanitizeId(req.params.id);
  const filePath = path.join(SUBMISSIONS_DIR, `${id}.json`);
  const record = loadJson(filePath, null);
  if (!record) return res.status(404).json({ error: 'Không tìm thấy bộ đề lưu trữ này.' });
  if (req.user.role !== 'admin' && record.subjectId !== req.user.subjectId) {
    return res.status(403).json({ error: 'Bạn không có quyền xem bộ đề của môn khác.' });
  }
  res.json({ submission: record });
});

// Admin xóa 1 bộ đề gốc khỏi kho lưu trữ
app.delete('/api/submissions/:id', requireAuth, requireAdmin, (req, res) => {
  const id = sanitizeId(req.params.id);
  const filePath = path.join(SUBMISSIONS_DIR, `${id}.json`);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  const index = loadJson(SUBMISSIONS_INDEX_FILE, []).filter((s) => s.id !== id);
  saveJson(SUBMISSIONS_INDEX_FILE, index);
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Web Bốc Đề Thi đang chạy tại: http://localhost:${PORT}`);
});
