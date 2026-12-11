/**
 * app.js
 * Hệ thống Bốc Đề Thi — Phân quyền tài khoản theo từng môn + Kho lưu trữ đề gốc Admin
 */

(() => {
  const TOKEN_KEY = 'boc_de_thpt_auth_token';

  const state = {
    token: localStorage.getItem(TOKEN_KEY) || '',
    user: null, // { username, role: 'admin' | 'subject', subjectId, displayName }
    activeSubjectId: 'toan',
    customSubjects: [],
    subjectsSummary: {}, // { [subjectId]: { questionCount, generatedCount } }
    subjectsData: {},    // cache { [subjectId]: { bank, totalDuplicatesRemoved, config, generatedExams, lastAudit, activePreview } }
    submissions: [],     // Danh sách các bộ đề gốc (Admin: tất cả môn; Subject: chỉ môn mình)
    adminUsers: [],      // Danh sách tài khoản (chỉ Admin)
    activeVaultSubmission: null,
    activeVaultPreview: '0',
  };

  let saveTimer = null;

  // ==================== HELPERS ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTextHtml(str) {
    return escapeHtml(str).replace(/\n/g, '<br/>');
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    try {
      return new Date(iso).toLocaleString('vi-VN');
    } catch {
      return iso;
    }
  }

  function renderMathInElementSafe(el) {
    if (!el || typeof window.renderMathInElement !== 'function') return;
    try {
      window.renderMathInElement(el, {
        delimiters: [
          { left: '$$', right: '$$', display: true },
          { left: '$', right: '$', display: false },
          { left: '\\(', right: '\\)', display: false },
          { left: '\\[', right: '\\]', display: true },
        ],
        throwOnError: false,
      });
    } catch (_) {
      // Ignore
    }
  }

  async function apiFetch(url, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (state.token) headers.Authorization = `Bearer ${state.token}`;
    const res = await fetch(url, { ...options, headers });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && url !== '/api/auth/login') {
      handleForceLogout();
      throw new Error(data.error || 'Phiên đăng nhập đã hết hạn.');
    }
    if (!res.ok) {
      throw new Error(data.error || `Lỗi máy chủ (${res.status})`);
    }
    return data;
  }

  function getAllSubjects() {
    return [...ExamGenerator.THPT_SUBJECTS, ...state.customSubjects];
  }

  function getSubjectDef(subjectId) {
    return getAllSubjects().find((s) => s.id === subjectId) || ExamGenerator.THPT_SUBJECTS[0];
  }

  function createDefaultSubjectData(subjDef) {
    const matrixRules = [];
    if (subjDef.p1 > 0) {
      const nb = Math.ceil(subjDef.p1 / 2);
      const th = subjDef.p1 - nb;
      matrixRules.push({ part: 'P1', topic: 'ALL', level: 'NB', countPerExam: nb });
      if (th > 0) matrixRules.push({ part: 'P1', topic: 'ALL', level: 'TH', countPerExam: th });
    }
    if (subjDef.p2 > 0) matrixRules.push({ part: 'P2', topic: 'ALL', level: 'ALL', countPerExam: subjDef.p2 });
    if (subjDef.p3 > 0) matrixRules.push({ part: 'P3', topic: 'ALL', level: 'ALL', countPerExam: subjDef.p3 });

    return {
      bank: [],
      totalDuplicatesRemoved: 0,
      config: {
        numExams: 2,
        p1: subjDef.p1,
        p2: subjDef.p2,
        p3: subjDef.p3,
        useMatrix: false,
        matrixRules,
        startCode: 101,
        randomCodes: false,
        shuffleOptions: true,
        shuffleStatements: false,
        shuffleQuestionOrder: true,
        department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
        school: 'TRƯỜNG THPT CHUYÊN',
        examTitle: 'KỲ THI THỬ TỐT NGHIỆP TRUNG HỌC PHỔ THÔNG',
        subject: subjDef.subjectUpper || subjDef.name.toUpperCase(),
        duration: subjDef.duration || 50,
        schoolYear: 'NĂM HỌC 2025 - 2026',
      },
      generatedExams: [],
      lastAudit: null,
      activePreview: '0',
    };
  }

  function getActiveData() {
    const id = state.activeSubjectId;
    if (!state.subjectsData[id]) {
      state.subjectsData[id] = createDefaultSubjectData(getSubjectDef(id));
    }
    return state.subjectsData[id];
  }

  // ==================== SERVER SYNC ====================
  function scheduleSaveActiveSubject(immediate = false) {
    if (!state.user) return;
    const sid = state.activeSubjectId;
    const data = getActiveData();

    // Cập nhật summary ngay lập tức trên client
    state.subjectsSummary[sid] = {
      questionCount: data.bank.length,
      generatedCount: (data.generatedExams || []).length,
    };

    const doSave = async () => {
      try {
        await apiFetch(`/api/subjects/${encodeURIComponent(sid)}/state`, {
          method: 'PUT',
          body: JSON.stringify({ data }),
        });
      } catch (err) {
        console.error('Lỗi lưu dữ liệu môn lên server:', err);
      }
    };

    if (saveTimer) clearTimeout(saveTimer);
    if (immediate) {
      doSave();
    } else {
      saveTimer = setTimeout(doSave, 350);
    }
  }

  async function loadSubjectStateFromServer(subjectId) {
    try {
      const res = await apiFetch(`/api/subjects/${encodeURIComponent(subjectId)}/state`);
      if (res.data) {
        state.subjectsData[subjectId] = res.data;
      } else {
        state.subjectsData[subjectId] = createDefaultSubjectData(getSubjectDef(subjectId));
      }
    } catch (err) {
      console.error('Lỗi tải dữ liệu môn:', err);
      state.subjectsData[subjectId] = createDefaultSubjectData(getSubjectDef(subjectId));
    }
  }

  async function loadSubmissionsFromServer() {
    try {
      const res = await apiFetch('/api/submissions');
      state.submissions = res.submissions || [];
      $('#badge-vault-count').textContent = state.submissions.length;
      renderSubjectSubmissionsHistory();
      if (state.user && state.user.role === 'admin') {
        renderVaultTable();
      }
    } catch (err) {
      console.error('Lỗi tải kho lưu trữ đề:', err);
    }
  }

  async function loadAdminUsersFromServer() {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const res = await apiFetch('/api/admin/users');
      state.adminUsers = res.users || [];
      renderAdminUsersTable();
    } catch (err) {
      console.error('Lỗi tải danh sách tài khoản:', err);
    }
  }

  // ==================== AUTH FLOW ====================
  function showLoginScreen(errorMsg = '') {
    $('#login-screen').style.display = 'flex';
    $('#app-shell').style.display = 'none';
    const errEl = $('#login-error');
    if (errorMsg) {
      errEl.textContent = errorMsg;
      errEl.style.display = 'block';
    } else {
      errEl.style.display = 'none';
    }
  }

  function handleForceLogout() {
    state.token = '';
    state.user = null;
    state.subjectsData = {};
    state.subjectsSummary = {};
    state.submissions = [];
    state.adminUsers = [];
    state.activeVaultSubmission = null;
    localStorage.removeItem(TOKEN_KEY);
    showLoginScreen();
  }

  async function enterAppAfterAuth() {
    $('#login-screen').style.display = 'none';
    $('#app-shell').style.display = 'block';

    const isAdmin = state.user.role === 'admin';

    // Cập nhật thông tin user trên Header
    const roleBadge = $('#header-role-badge');
    roleBadge.textContent = isAdmin ? 'ADMIN' : 'TỔ BỘ MÔN';
    roleBadge.className = `user-role-badge ${isAdmin ? '' : 'subject'}`;
    $('#header-user-name').textContent = state.user.displayName || state.user.username;

    // Ẩn/hiện các tab theo vai trò:
    // - Admin: CHỈ thấy Tiến độ & Kho đề gốc + Quản lý môn & Tài khoản (không cấu hình bốc đề)
    // - Tổ bộ môn: CHỈ thấy 3 bước Ngân hàng -> Cấu hình & Bốc đề -> Kết quả của đúng môn mình
    $$('.subject-only-tab').forEach((el) => {
      el.style.display = isAdmin ? 'none' : 'inline-flex';
    });
    $$('.admin-only-tab').forEach((el) => {
      el.style.display = isAdmin ? 'inline-flex' : 'none';
    });
    $('#subject-bar').style.display = 'none';
    $('#subject-context-banner').style.display = isAdmin ? 'none' : 'flex';

    // Tải danh sách môn tùy chỉnh & tổng quan số câu
    try {
      const [customRes, sumRes] = await Promise.all([
        apiFetch('/api/custom-subjects'),
        apiFetch('/api/subjects/summary'),
      ]);
      state.customSubjects = customRes.customSubjects || [];
      state.subjectsSummary = sumRes.summary || {};
    } catch (err) {
      console.error(err);
    }

    if (isAdmin) {
      await loadSubmissionsFromServer();
      await loadAdminUsersFromServer();
      populateVaultSubjectFilter();
      renderAdminProgressDashboard();
      switchTab('vault');
    } else {
      state.activeSubjectId = state.user.subjectId;
      await loadSubjectStateFromServer(state.activeSubjectId);
      await loadSubmissionsFromServer();
      switchTab('bank');
      renderAllViews();
    }
  }

  // ==================== SUBJECT SWITCHING ====================
  function renderSubjectBar() {
    const isAdmin = state.user && state.user.role === 'admin';
    const activeDef = getSubjectDef(state.activeSubjectId);

    $('#active-subject-name').textContent = activeDef.name;
    $('#active-subject-desc').textContent = `Cấu trúc chuẩn THPT: ${activeDef.description} — ${isAdmin ? 'Chế độ Admin (xem tất cả các môn)' : 'Tài khoản bộ môn (chỉ quản lý môn này)'}.`;
    $('#lbl-sample-subject').textContent = activeDef.name;
    $('#lbl-config-subject').textContent = activeDef.name;
    $('#lbl-history-subject').textContent = activeDef.name;
    $('#btn-delete-custom-subject').style.display = isAdmin && activeDef.isCustom ? 'inline-flex' : 'none';

    if (!isAdmin) return;

    const pillsEl = $('#subject-pills');
    const allSubjects = getAllSubjects();

    pillsEl.innerHTML =
      allSubjects
        .map((s) => {
          const cached = state.subjectsData[s.id];
          const sum = state.subjectsSummary[s.id];
          const qCount = cached ? cached.bank.length : sum ? sum.questionCount : 0;
          const hasExams = cached
            ? (cached.generatedExams || []).length > 0
            : sum
            ? sum.generatedCount > 0
            : false;
          const isActive = s.id === state.activeSubjectId;

          return `
          <button type="button" class="subject-pill ${isActive ? 'active' : ''}" data-subject-id="${escapeHtml(s.id)}">
            ${hasExams ? '<span class="subj-done-dot" title="Đã bốc đề"></span>' : ''}
            <span>${escapeHtml(s.shortName || s.name)}</span>
            <span class="subj-count">${qCount}</span>
          </button>`;
        })
        .join('') +
      `<button type="button" class="subject-pill subject-pill-add" id="btn-open-add-subject">+ Thêm môn</button>`;
  }

  function syncFormFromActiveConfig() {
    const cfg = getActiveData().config;
    $('#cfg-p1').value = cfg.p1;
    $('#cfg-p2').value = cfg.p2;
    $('#cfg-p3').value = cfg.p3;
    $('#cfg-num-exams').value = cfg.numExams;
    $('#cfg-use-matrix').checked = !!cfg.useMatrix;
    $('#matrix-editor-wrap').style.display = cfg.useMatrix ? 'block' : 'none';
    $('#simple-counts-box').style.opacity = cfg.useMatrix ? '0.45' : '1';
    $('#cfg-start-code').value = cfg.startCode || 101;
    $('#cfg-random-codes').checked = !!cfg.randomCodes;
    $('#cfg-shuffle-options').checked = cfg.shuffleOptions !== false;
    $('#cfg-shuffle-statements').checked = !!cfg.shuffleStatements;
    $('#cfg-shuffle-order').checked = cfg.shuffleQuestionOrder !== false;

    $('#meta-dept').value = cfg.department || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO';
    $('#meta-school').value = cfg.school || 'TRƯỜNG THPT CHUYÊN';
    $('#meta-title').value = cfg.examTitle || 'KỲ THI THỬ TỐT NGHIỆP TRUNG HỌC PHỔ THÔNG';
    $('#meta-subject').value = cfg.subject || getSubjectDef(state.activeSubjectId).subjectUpper;
    $('#meta-duration').value = cfg.duration || 50;
    $('#meta-year').value = cfg.schoolYear || 'NĂM HỌC 2025 - 2026';
  }

  function persistFormToActiveConfig(immediate = false) {
    const data = getActiveData();
    data.config = {
      ...data.config,
      numExams: Math.max(1, parseInt($('#cfg-num-exams').value, 10) || 1),
      p1: Math.max(0, parseInt($('#cfg-p1').value, 10) || 0),
      p2: Math.max(0, parseInt($('#cfg-p2').value, 10) || 0),
      p3: Math.max(0, parseInt($('#cfg-p3').value, 10) || 0),
      useMatrix: $('#cfg-use-matrix').checked,
      startCode: parseInt($('#cfg-start-code').value, 10) || 101,
      randomCodes: $('#cfg-random-codes').checked,
      shuffleOptions: $('#cfg-shuffle-options').checked,
      shuffleStatements: $('#cfg-shuffle-statements').checked,
      shuffleQuestionOrder: $('#cfg-shuffle-order').checked,
      department: $('#meta-dept').value.trim(),
      school: $('#meta-school').value.trim(),
      examTitle: $('#meta-title').value.trim(),
      subject: $('#meta-subject').value.trim(),
      duration: parseInt($('#meta-duration').value, 10) || 50,
      schoolYear: $('#meta-year').value.trim(),
    };
    scheduleSaveActiveSubject(immediate);
  }

  async function selectSubject(subjectId) {
    if (!state.user || state.user.role !== 'admin') return;
    if (subjectId === state.activeSubjectId) return;

    persistFormToActiveConfig(true);
    state.activeSubjectId = subjectId;

    $('#filter-part').value = 'ALL';
    $('#filter-level').value = 'ALL';
    $('#filter-topic').value = 'ALL';
    $('#filter-search').value = '';
    $('#upload-feedback').innerHTML = '';
    $('#submit-status-banner').innerHTML = '';

    await loadSubjectStateFromServer(subjectId);
    renderAllViews();
  }

  function renderAllViews() {
    renderSubjectBar();
    syncFormFromActiveConfig();
    updateBankUI();
    renderMatrixEditor();
    updateCapacityCheck();
    renderResultsUI();
    renderSubjectSubmissionsHistory();
  }

  // ==================== BANK OPERATIONS ====================
  function addQuestionsToActiveBank(incomingQuestions) {
    const data = getActiveData();
    const existingFingerprints = new Set(data.bank.map((q) => q.fingerprint));
    let added = 0;
    let duplicates = 0;

    incomingQuestions.forEach((q) => {
      if (!q.fingerprint) q.fingerprint = ExamParser.createFingerprint(q);
      if (existingFingerprints.has(q.fingerprint)) {
        duplicates++;
      } else {
        existingFingerprints.add(q.fingerprint);
        data.bank.push(q);
        added++;
      }
    });

    data.totalDuplicatesRemoved += duplicates;
    scheduleSaveActiveSubject(true);
    return { added, duplicates };
  }

  function switchTab(tabName) {
    const isAdmin = state.user && state.user.role === 'admin';
    if ((tabName === 'vault' || tabName === 'accounts') && !isAdmin) return;
    if ((tabName === 'bank' || tabName === 'config' || tabName === 'results') && isAdmin) return;

    $$('.step-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    $$('.tab-panel').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `panel-${tabName}`);
    });
    $('#subject-context-banner').style.display = isAdmin ? 'none' : 'flex';

    if (tabName === 'config') {
      renderMatrixEditor();
      updateCapacityCheck();
    } else if (tabName === 'vault') {
      refreshAdminDashboard();
    } else if (tabName === 'accounts') {
      loadAdminUsersFromServer();
    }
  }

  async function refreshAdminDashboard() {
    if (!state.user || state.user.role !== 'admin') return;
    try {
      const [sumRes, subRes] = await Promise.all([
        apiFetch('/api/subjects/summary'),
        apiFetch('/api/submissions'),
      ]);
      state.subjectsSummary = sumRes.summary || {};
      state.submissions = subRes.submissions || [];
      $('#badge-vault-count').textContent = state.submissions.length;
      renderAdminProgressDashboard();
      renderVaultTable();
    } catch (err) {
      console.error('Lỗi cập nhật tiến độ Admin:', err);
    }
  }

  function renderAdminProgressDashboard() {
    const allSubjects = getAllSubjects();
    const totalSubjects = allSubjects.length;

    // Nhóm các bộ đề gốc đã gửi theo subjectId
    const subsBySubject = {};
    let totalExamsStored = 0;
    state.submissions.forEach((sub) => {
      if (!subsBySubject[sub.subjectId]) subsBySubject[sub.subjectId] = [];
      subsBySubject[sub.subjectId].push(sub);
      totalExamsStored += sub.examCount || 0;
    });

    const submittedSubjectCount = allSubjects.filter((s) => (subsBySubject[s.id] || []).length > 0).length;
    const pct = totalSubjects > 0 ? Math.round((submittedSubjectCount / totalSubjects) * 100) : 0;

    $('#admin-stat-total-subjects').textContent = totalSubjects;
    $('#admin-stat-submitted-subjects').textContent = `${submittedSubjectCount} / ${totalSubjects}`;
    $('#admin-stat-progress-pct').textContent = `Tiến độ hoàn thành: ${pct}%`;
    $('#admin-stat-total-batches').textContent = state.submissions.length;
    $('#admin-stat-total-exams').textContent = totalExamsStored;

    const tbody = $('#admin-progress-body');
    if (!tbody) return;

    tbody.innerHTML = allSubjects
      .map((subj) => {
        const sum = state.subjectsSummary[subj.id] || { questionCount: 0, generatedCount: 0 };
        const subs = subsBySubject[subj.id] || [];
        const latestSub = subs[0] || null;
        const totalSubExams = subs.reduce((acc, item) => acc + (item.examCount || 0), 0);

        let statusHtml = '<span class="tag tag-code">⚪ Chưa thực hiện</span>';
        if (subs.length > 0) {
          statusHtml = '<span class="tag tag-ok">🟢 Đã nộp đề gốc</span>';
        } else if (sum.generatedCount > 0) {
          statusHtml = `<span class="tag tag-th">🟡 Đã bốc ${sum.generatedCount} đề (chưa gửi)</span>`;
        } else if (sum.questionCount > 0) {
          statusHtml = '<span class="tag tag-p1">🔵 Đang nạp ngân hàng</span>';
        }

        const subSummaryHtml =
          subs.length > 0
            ? `<button type="button" class="btn btn-outline btn-sm" data-filter-vault-subj="${escapeHtml(subj.id)}"><strong>${subs.length} đợt</strong> (${totalSubExams} mã đề)</button>`
            : '<span style="color:var(--text-light);">Chưa nộp</span>';

        return `
        <tr>
          <td><strong>${escapeHtml(subj.name)}</strong></td>
          <td style="font-size:0.82rem; color:var(--text-muted);">${escapeHtml(subj.description)}</td>
          <td><strong>${sum.questionCount}</strong> câu</td>
          <td>${statusHtml}</td>
          <td>${subSummaryHtml}</td>
          <td style="font-size:0.82rem; color:var(--text-muted);">${latestSub ? escapeHtml(formatDateTime(latestSub.submittedAt)) : '—'}</td>
        </tr>`;
      })
      .join('');
  }

  // ==================== TAB 1: BANK RENDERING ====================
  function updateBankUI() {
    const data = getActiveData();
    const bank = data.bank;
    const p1 = bank.filter((q) => q.part === 'P1').length;
    const p2 = bank.filter((q) => q.part === 'P2').length;
    const p3 = bank.filter((q) => q.part === 'P3').length;
    const total = bank.length;

    $('#stat-total').textContent = total;
    $('#stat-p1').textContent = p1;
    $('#stat-p2').textContent = p2;
    $('#stat-p3').textContent = p3;
    $('#badge-bank-count').textContent = total;

    if (total === 0) {
      $('#stat-dup-info').textContent = `Chưa nạp đề môn ${getSubjectDef(state.activeSubjectId).name}`;
    } else if (data.totalDuplicatesRemoved > 0) {
      $('#stat-dup-info').textContent = `Đã tự động loại ${data.totalDuplicatesRemoved} câu trùng lặp`;
    } else {
      $('#stat-dup-info').textContent = '100% câu hỏi duy nhất (0 câu trùng)';
    }

    const sourceMap = new Map();
    bank.forEach((q) => {
      const src = q.sourceFile || 'Không rõ nguồn';
      sourceMap.set(src, (sourceMap.get(src) || 0) + 1);
    });

    const wrap = $('#source-files-wrap');
    const listEl = $('#source-files-list');
    if (sourceMap.size > 0) {
      wrap.style.display = 'block';
      listEl.innerHTML = Array.from(sourceMap.entries())
        .map(
          ([src, count]) => `
          <span class="file-chip">
            <span>📄 <strong>${escapeHtml(src)}</strong> (${count} câu)</span>
            <button type="button" title="Xóa nguồn này" data-remove-source="${escapeHtml(src)}">×</button>
          </span>`
        )
        .join('');
    } else {
      wrap.style.display = 'none';
      listEl.innerHTML = '';
    }

    const topics = Array.from(new Set(bank.map((q) => q.topic || 'CHUNG'))).sort();
    const topicSelect = $('#filter-topic');
    const prevTopic = topicSelect.value;
    topicSelect.innerHTML =
      '<option value="ALL">Tất cả mã chủ đề</option>' +
      topics.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)}</option>`).join('');
    if (topics.includes(prevTopic)) topicSelect.value = prevTopic;

    renderSubjectBar();
    renderBankTable();
    updateCapacityCheck();
  }

  function renderBankTable() {
    const bank = getActiveData().bank;
    const activeName = getSubjectDef(state.activeSubjectId).name;
    const partFilter = $('#filter-part').value;
    const levelFilter = $('#filter-level').value;
    const topicFilter = $('#filter-topic').value;
    const search = ($('#filter-search').value || '').trim().toLowerCase();

    const filtered = bank.filter((q) => {
      if (partFilter !== 'ALL' && q.part !== partFilter) return false;
      if (levelFilter !== 'ALL' && q.level !== levelFilter) return false;
      if (topicFilter !== 'ALL' && (q.topic || 'CHUNG') !== topicFilter) return false;
      if (search) {
        const hay = `${q.stem} ${q.code} ${q.topic} ${q.sourceFile}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    $('#filtered-count').textContent = filtered.length;
    const tbody = $('#bank-table-body');

    if (filtered.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7">
            <div class="empty-state">
              <h3>${bank.length === 0 ? `Ngân hàng môn ${escapeHtml(activeName)} đang trống` : 'Không tìm thấy câu hỏi phù hợp bộ lọc'}</h3>
              <p>${bank.length === 0 ? `Hãy nạp các file đề mã hóa môn <strong>${escapeHtml(activeName)}</strong> ở trên hoặc bấm <strong>"Nạp bộ đề mẫu (${escapeHtml(activeName)})"</strong>.` : 'Thử thay đổi điều kiện lọc hoặc từ khóa tìm kiếm.'}</p>
            </div>
          </td>
        </tr>`;
      return;
    }

    const partBadge = {
      P1: '<span class="tag tag-p1">Phần I (TN)</span>',
      P2: '<span class="tag tag-p2">Phần II (Đ/S)</span>',
      P3: '<span class="tag tag-p3">Phần III (TLN)</span>',
    };

    const levelBadge = (lvl) => {
      if (lvl === 'NB') return '<span class="tag tag-nb">NB</span>';
      if (lvl === 'TH') return '<span class="tag tag-th">TH</span>';
      if (lvl === 'VD') return '<span class="tag tag-vd">VD</span>';
      return '<span class="tag tag-code">—</span>';
    };

    const formatAnswerPreview = (q) => {
      if (q.part === 'P1') return q.correctAnswer ? `<strong>${escapeHtml(q.correctAnswer)}</strong>` : '<span style="color:var(--text-light)">Chưa gắn</span>';
      if (q.part === 'P2') return q.statements.map((s) => `${s.label}-${s.isTrue ? 'Đ' : 'S'}`).join(' ');
      return q.answer ? `<strong>${escapeHtml(q.answer)}</strong>` : '<span style="color:var(--text-light)">Chưa gắn</span>';
    };

    tbody.innerHTML = filtered
      .slice(0, 200)
      .map(
        (q, idx) => `
      <tr>
        <td>${idx + 1}</td>
        <td>${partBadge[q.part] || q.part}</td>
        <td>
          <div style="margin-bottom:4px;"><span class="tag tag-code">${escapeHtml(q.code || '—')}</span></div>
          <div>${levelBadge(q.level)}</div>
        </td>
        <td>
          <div style="max-width:460px; white-space:pre-line;">${escapeHtml(q.stem.slice(0, 220))}${q.stem.length > 220 ? '...' : ''}</div>
        </td>
        <td>${formatAnswerPreview(q)}</td>
        <td style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(q.sourceFile || '')}</td>
        <td>
          <button class="btn btn-danger-outline btn-sm" data-delete-q="${escapeHtml(q.id)}">Xóa</button>
        </td>
      </tr>`
      )
      .join('');

    renderMathInElementSafe(tbody);
  }

  function showUploadFeedback(type, title, detailsHtml = '') {
    $('#upload-feedback').innerHTML = `
      <div class="alert alert-${type}" style="margin-bottom:0;">
        <div class="alert-title">${title}</div>
        ${detailsHtml}
      </div>`;
  }

  // ==================== TAB 2: CONFIG & CAPACITY CHECK ====================
  function getCurrentConfig() {
    const data = getActiveData();
    return {
      numExams: Math.max(1, parseInt($('#cfg-num-exams').value, 10) || 1),
      counts: {
        P1: Math.max(0, parseInt($('#cfg-p1').value, 10) || 0),
        P2: Math.max(0, parseInt($('#cfg-p2').value, 10) || 0),
        P3: Math.max(0, parseInt($('#cfg-p3').value, 10) || 0),
      },
      useMatrix: $('#cfg-use-matrix').checked,
      matrixRules: data.config.matrixRules || [],
      startCode: parseInt($('#cfg-start-code').value, 10) || 101,
      randomCodes: $('#cfg-random-codes').checked,
      shuffleOptions: $('#cfg-shuffle-options').checked,
      shuffleStatements: $('#cfg-shuffle-statements').checked,
      shuffleQuestionOrder: $('#cfg-shuffle-order').checked,
      department: $('#meta-dept').value.trim(),
      school: $('#meta-school').value.trim(),
      examTitle: $('#meta-title').value.trim(),
      subject: $('#meta-subject').value.trim(),
      duration: parseInt($('#meta-duration').value, 10) || 50,
      schoolYear: $('#meta-year').value.trim(),
    };
  }

  function renderMatrixEditor() {
    const data = getActiveData();
    const bank = data.bank;
    const rules = data.config.matrixRules || [];
    const tbody = $('#matrix-table-body');
    const topics = Array.from(new Set(bank.map((q) => q.topic || 'CHUNG'))).sort();
    const numExams = Math.max(1, parseInt($('#cfg-num-exams').value, 10) || 1);

    tbody.innerHTML = rules
      .map((rule, idx) => {
        const available = bank.filter((q) => {
          if (q.part !== rule.part) return false;
          if (rule.topic !== 'ALL' && q.topic !== rule.topic) return false;
          if (rule.level !== 'ALL' && q.level !== rule.level) return false;
          return true;
        }).length;
        const totalNeeded = (parseInt(rule.countPerExam, 10) || 0) * numExams;
        const ok = available >= totalNeeded;

        return `
        <tr data-rule-idx="${idx}">
          <td>
            <select class="form-control matrix-part">
              <option value="P1" ${rule.part === 'P1' ? 'selected' : ''}>Phần I (TN)</option>
              <option value="P2" ${rule.part === 'P2' ? 'selected' : ''}>Phần II (Đ/S)</option>
              <option value="P3" ${rule.part === 'P3' ? 'selected' : ''}>Phần III (TLN)</option>
            </select>
          </td>
          <td>
            <select class="form-control matrix-topic">
              <option value="ALL" ${rule.topic === 'ALL' ? 'selected' : ''}>Tất cả mã</option>
              ${topics.map((t) => `<option value="${escapeHtml(t)}" ${rule.topic === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
            </select>
          </td>
          <td>
            <select class="form-control matrix-level">
              <option value="ALL" ${rule.level === 'ALL' ? 'selected' : ''}>Tất cả mức độ</option>
              <option value="NB" ${rule.level === 'NB' ? 'selected' : ''}>Nhận biết (NB)</option>
              <option value="TH" ${rule.level === 'TH' ? 'selected' : ''}>Thông hiểu (TH)</option>
              <option value="VD" ${rule.level === 'VD' ? 'selected' : ''}>Vận dụng (VD)</option>
            </select>
          </td>
          <td>
            <input type="number" class="form-control matrix-count" min="0" max="100" value="${rule.countPerExam}" />
          </td>
          <td><span class="tag ${ok ? 'tag-ok' : 'tag-err'}">${available} / ${totalNeeded}</span></td>
          <td><button type="button" class="btn btn-danger-outline btn-sm matrix-del">×</button></td>
        </tr>`;
      })
      .join('');
  }

  function updateCapacityCheck() {
    const bank = getActiveData().bank;
    const subjName = getSubjectDef(state.activeSubjectId).name;
    const config = getCurrentConfig();
    const validation = ExamGenerator.validateBankCapacity(bank, config);

    $('#lbl-num-exams').textContent = config.numExams;

    const statusBadge = $('#badge-config-status');
    if (bank.length === 0) statusBadge.textContent = 'Trống';
    else if (validation.isSufficient) statusBadge.textContent = `Đủ (tối đa ${validation.maxPossibleExams} đề)`;
    else statusBadge.textContent = 'Không đủ!';

    const alertBox = $('#capacity-alert-container');
    if (bank.length === 0) {
      alertBox.innerHTML = `
        <div class="alert alert-warning">
          <div class="alert-title">⚠️ Ngân hàng đề môn ${escapeHtml(subjName)} đang trống</div>
          <div>Vui lòng quay lại <strong>Bước 1</strong> để nạp các file đề mã hóa môn <strong>${escapeHtml(subjName)}</strong> trước khi bốc đề.</div>
        </div>`;
    } else if (validation.isSufficient) {
      alertBox.innerHTML = `
        <div class="alert alert-success">
          <div class="alert-title">✅ Ngân hàng môn ${escapeHtml(subjName)} ĐÁP ỨNG ĐỦ để bốc ${config.numExams} đề không trùng câu!</div>
          <div>Với cấu trúc hiện tại, ngân hàng môn ${escapeHtml(subjName)} có thể bốc tối đa <strong>${validation.maxPossibleExams} đề</strong> hoàn toàn không trùng lặp câu hỏi giữa các đề.</div>
        </div>`;
    } else {
      const shortageList = validation.shortages.map((s) => `<li>${escapeHtml(s.message)}</li>`).join('');
      const maxMsg =
        validation.maxPossibleExams > 0
          ? `Với ngân hàng môn ${escapeHtml(subjName)} hiện tại, bạn chỉ có thể bốc tối đa <strong>${validation.maxPossibleExams} đề</strong> không trùng câu.`
          : `Ngân hàng môn ${escapeHtml(subjName)} hiện tại chưa đủ để bốc dù chỉ <strong>1 đề</strong> theo cấu trúc này.`;

      alertBox.innerHTML = `
        <div class="alert alert-danger">
          <div class="alert-title">⛔ NGÂN HÀNG MÔN ${escapeHtml(subjName.toUpperCase())} KHÔNG ĐỦ ĐÁP ỨNG CHO ${config.numExams} ĐỀ KHÔNG TRÙNG CÂU!</div>
          <div>${maxMsg}</div>
          <ul>${shortageList}</ul>
        </div>`;
    }

    const tbody = $('#capacity-table-body');
    const rows = [];
    if (!config.useMatrix) {
      ['P1', 'P2', 'P3'].forEach((k) => {
        const s = validation.partSummary[k];
        if (!s) return;
        rows.push(`
          <tr>
            <td><strong>${escapeHtml(s.label)}</strong></td>
            <td>${s.needPerExam} câu</td>
            <td><strong>${s.totalNeeded} câu</strong></td>
            <td>${s.available} câu</td>
            <td>
              ${
                s.needPerExam === 0
                  ? '<span class="tag tag-code">Không yêu cầu</span>'
                  : s.ok
                  ? `<span class="tag tag-ok">✓ Đủ (dư ${s.available - s.totalNeeded} câu)</span>`
                  : `<span class="tag tag-err">✗ Thiếu ${s.missing} câu</span>`
              }
            </td>
          </tr>`);
      });
    } else if (validation.ruleSummary) {
      validation.ruleSummary.forEach((r) => {
        rows.push(`
          <tr>
            <td><strong>${escapeHtml(r.label)}</strong></td>
            <td>${r.needPerExam} câu</td>
            <td><strong>${r.totalNeeded} câu</strong></td>
            <td>${r.available} câu</td>
            <td>${r.ok ? '<span class="tag tag-ok">✓ Đủ</span>' : `<span class="tag tag-err">✗ Thiếu ${r.missing} câu</span>`}</td>
          </tr>`);
      });
    }
    tbody.innerHTML = rows.join('') || '<tr><td colspan="5" style="text-align:center; color:var(--text-muted);">Chưa có cấu trúc đề.</td></tr>';
    return validation;
  }

  // ==================== TAB 3: RESULTS & PREVIEW ====================
  function renderResultsUI() {
    const data = getActiveData();
    const exams = data.generatedExams || [];
    const count = exams.length;
    const subjName = getSubjectDef(state.activeSubjectId).name;
    $('#badge-results-count').textContent = count;

    if (count === 0) {
      $('#results-empty').style.display = 'block';
      $('#results-empty h3').textContent = `Chưa có bộ đề môn ${subjName} nào được bốc`;
      $('#results-content').style.display = 'none';
      return;
    }

    $('#results-empty').style.display = 'none';
    $('#results-content').style.display = 'block';

    const audit = data.lastAudit;
    if (audit && audit.passed) {
      $('#audit-banner').innerHTML = `
        <div class="alert alert-success">
          <div class="alert-title">✅ Đã bốc thành công ${count} đề môn ${escapeHtml(subjName)} — Xác thực 0 câu trùng lặp!</div>
          <div>Đối chiếu chéo toàn bộ <strong>${audit.totalQuestionsAssigned} câu hỏi</strong> trên ${count} mã đề (${exams.map((e) => e.examCode).join(', ')}): <strong>100% duy nhất (${audit.uniqueQuestionsUsed}/${audit.totalQuestionsAssigned})</strong>. Bạn có thể bấm <strong>"📤 Gửi bộ đề gốc về Admin lưu trữ"</strong> để nộp về kho Admin.</div>
        </div>`;
    }

    const switcher = $('#exam-switcher');
    switcher.innerHTML =
      exams
        .map(
          (ex, idx) => `
        <button class="exam-pill ${data.activePreview === String(idx) ? 'active' : ''}" data-preview="${idx}">
          Mã đề ${escapeHtml(ex.examCode)}
        </button>`
        )
        .join('') +
      `<button class="exam-pill ${data.activePreview === 'KEY' ? 'active' : ''}" data-preview="KEY">
        🔑 Bảng đáp án tổng hợp
      </button>`;

    renderActivePreview();
  }

  function renderActivePreview() {
    const data = getActiveData();
    const exams = data.generatedExams || [];
    const container = $('#exam-preview-area');
    const showAns = $('#toggle-show-answers').checked;
    const showCodes = $('#toggle-show-codes').checked;

    if (data.activePreview === 'KEY') {
      container.innerHTML = renderAnswerKeyHtml(exams);
      return;
    }

    const idx = parseInt(data.activePreview, 10) || 0;
    const exam = exams[idx];
    if (!exam) return;

    container.innerHTML = renderSingleExamHtml(exam, showAns, showCodes);
    renderMathInElementSafe(container);
  }

  function renderSubjectSubmissionsHistory() {
    const card = $('#subject-submissions-card');
    const tbody = $('#subject-submissions-body');
    const list = state.submissions.filter((s) => s.subjectId === state.activeSubjectId);

    if (list.length === 0) {
      card.style.display = 'none';
      return;
    }

    card.style.display = 'block';
    tbody.innerHTML = list
      .map(
        (s) => `
      <tr>
        <td>${escapeHtml(formatDateTime(s.submittedAt))}</td>
        <td><strong>${escapeHtml(s.submittedByName || s.submittedBy)}</strong></td>
        <td>${escapeHtml(s.note || '—')}</td>
        <td><span class="tag tag-p1">${s.examCount} đề: ${(s.examCodes || []).join(', ')}</span></td>
        <td><span class="tag tag-ok">✓ Đã lưu kho Admin (0 trùng)</span></td>
      </tr>`
      )
      .join('');
  }

  // ==================== TAB 4: ADMIN VAULT & USER MANAGEMENT ====================
  function populateVaultSubjectFilter() {
    const sel = $('#vault-filter-subject');
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML =
      '<option value="ALL">Tất cả các môn</option>' +
      getAllSubjects()
        .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)}</option>`)
        .join('');
    if (prev) sel.value = prev;
  }

  function renderVaultTable() {
    const filterSid = $('#vault-filter-subject').value;
    const list = state.submissions.filter((s) => filterSid === 'ALL' || s.subjectId === filterSid);
    const tbody = $('#vault-table-body');

    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><h3>Chưa có bộ đề gốc nào trong kho lưu trữ</h3><p>Khi các tài khoản môn bốc đề và bấm "Gửi bộ đề gốc về Admin lưu trữ", bộ đề sẽ xuất hiện tại đây.</p></div></td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map(
        (s) => `
      <tr>
        <td>${escapeHtml(formatDateTime(s.submittedAt))}</td>
        <td><span class="tag tag-p1">${escapeHtml(s.subjectName)}</span></td>
        <td><strong>${escapeHtml(s.submittedByName || s.submittedBy)}</strong><div style="font-size:0.76rem; color:var(--text-light);">@${escapeHtml(s.submittedBy)}</div></td>
        <td>${escapeHtml(s.note || '—')}</td>
        <td><strong>${s.examCount} đề</strong><div style="font-size:0.78rem; color:var(--text-muted);">Mã: ${(s.examCodes || []).join(', ')}</div></td>
        <td><span class="tag tag-ok">✓ 0 trùng (${s.totalQuestions} câu)</span></td>
        <td>
          <div class="btn-group">
            <button class="btn btn-primary btn-sm" data-vault-view="${escapeHtml(s.id)}">Xem đề gốc</button>
            <button class="btn btn-success btn-sm" data-vault-zip="${escapeHtml(s.id)}">Tải ZIP</button>
            <button class="btn btn-danger-outline btn-sm" data-vault-del="${escapeHtml(s.id)}">Xóa</button>
          </div>
        </td>
      </tr>`
      )
      .join('');
  }

  async function openVaultSubmissionDetail(id) {
    try {
      const res = await apiFetch(`/api/submissions/${encodeURIComponent(id)}`);
      state.activeVaultSubmission = res.submission;
      state.activeVaultPreview = '0';
      renderVaultDetail();
      $('#vault-detail-card').scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      alert('Không thể mở bộ đề gốc: ' + err.message);
    }
  }

  function renderVaultDetail() {
    const sub = state.activeVaultSubmission;
    const card = $('#vault-detail-card');
    if (!sub) {
      card.style.display = 'none';
      return;
    }
    card.style.display = 'block';
    $('#vault-detail-title').textContent = `Bộ đề gốc môn ${sub.subjectName} — ${sub.examCount} mã đề (${(sub.examCodes || []).join(', ')})`;
    $('#vault-detail-meta').textContent = `Gửi bởi: ${sub.submittedByName} (@${sub.submittedBy}) lúc ${formatDateTime(sub.submittedAt)}${sub.note ? ' • Ghi chú: ' + sub.note : ''}`;

    const switcher = $('#vault-exam-switcher');
    switcher.innerHTML =
      sub.exams
        .map(
          (ex, idx) => `
        <button class="exam-pill ${state.activeVaultPreview === String(idx) ? 'active' : ''}" data-vault-preview="${idx}">
          Mã đề ${escapeHtml(ex.examCode)}
        </button>`
        )
        .join('') +
      `<button class="exam-pill ${state.activeVaultPreview === 'KEY' ? 'active' : ''}" data-vault-preview="KEY">
        🔑 Bảng đáp án tổng hợp
      </button>`;

    const container = $('#vault-preview-area');
    const showAns = $('#vault-show-answers').checked;
    const showCodes = $('#vault-show-codes').checked;

    if (state.activeVaultPreview === 'KEY') {
      container.innerHTML = renderAnswerKeyHtml(sub.exams);
    } else {
      const idx = parseInt(state.activeVaultPreview, 10) || 0;
      const exam = sub.exams[idx];
      if (exam) {
        container.innerHTML = renderSingleExamHtml(exam, showAns, showCodes);
        renderMathInElementSafe(container);
      }
    }
  }

  function renderAdminUsersTable() {
    const tbody = $('#admin-users-body');
    if (!tbody) return;
    tbody.innerHTML = state.adminUsers
      .map((u) => {
        const subjDef = u.subjectId ? getSubjectDef(u.subjectId) : null;
        const scope =
          u.role === 'admin'
            ? '<span class="tag tag-vd">Admin — Nhận tiến độ &amp; Lưu trữ đề gốc</span>'
            : `<span class="tag tag-p1">Chỉ môn: ${escapeHtml(subjDef ? subjDef.name : u.subjectId)}</span>`;
        const delCustomBtn =
          subjDef && subjDef.isCustom
            ? `<button class="btn btn-danger-outline btn-sm" data-admin-del-subj="${escapeHtml(subjDef.id)}">Xóa môn</button>`
            : '';
        return `
        <tr>
          <td><strong><code>${escapeHtml(u.username)}</code></strong></td>
          <td>${escapeHtml(u.displayName)}</td>
          <td>${scope}</td>
          <td>
            <div class="btn-group">
              <button class="btn btn-outline btn-sm" data-reset-pw="${escapeHtml(u.username)}">Đặt lại mật khẩu</button>
              ${delCustomBtn}
            </div>
          </td>
        </tr>`;
      })
      .join('');
  }

  // ==================== SHARED EXAM RENDERERS ====================
  function renderSingleExamHtml(exam, showAns, showCodes) {
    const m = exam.meta;
    let html = `
      <article class="exam-paper">
        <div class="paper-header">
          <div class="paper-header-left">
            <div class="paper-dept">${escapeHtml(m.department)}</div>
            <div class="paper-school">${escapeHtml(m.school)}</div>
            <div style="font-size:0.85rem; margin-top:4px;"><em>(Đề thi gồm ${exam.parts.P1.length + exam.parts.P2.length + exam.parts.P3.length} câu)</em></div>
          </div>
          <div class="paper-header-right">
            <div class="paper-exam-title">${escapeHtml(m.examTitle)}</div>
            <div style="font-size:0.9rem; font-weight:700;">${escapeHtml(m.schoolYear)}</div>
            <div class="paper-subject">Môn: ${escapeHtml(m.subject)} — Thời gian: ${escapeHtml(m.duration)} phút</div>
            <div class="paper-code-box">MÃ ĐỀ: ${escapeHtml(exam.examCode)}</div>
          </div>
        </div>
        <div style="margin-bottom:14px; font-size:0.95rem;">
          Họ và tên thí sinh: ......................................................................... Số báo danh: ..............................
        </div>`;

    if (exam.parts.P1.length > 0) {
      html += `
        <div class="paper-part-title">PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn.</div>
        <div class="paper-part-note">Thí sinh trả lời từ câu 1 đến câu ${exam.parts.P1.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.</div>`;

      exam.parts.P1.forEach((q, i) => {
        const codeHtml = showCodes && q.code ? `<span class="tag tag-code" style="font-family:monospace; margin-right:6px;">${escapeHtml(q.code)}</span>` : '';
        const imgsHtml = (q.images || []).map((src) => `<img class="paper-q-img" src="${src}" alt="Hình minh họa" />`).join('');
        html += `
          <div class="paper-q">
            <div class="paper-q-stem"><strong>Câu ${i + 1}.</strong> ${codeHtml}${formatTextHtml(q.stem)}</div>
            ${imgsHtml}
            <div class="paper-options">
              ${q.options
                .map(
                  (opt) => `
                <div class="paper-option ${showAns && opt.isCorrect ? 'is-correct' : ''}">
                  <strong>${escapeHtml(opt.label)}.</strong> ${formatTextHtml(opt.text)}
                </div>`
                )
                .join('')}
            </div>
          </div>`;
      });
    }

    if (exam.parts.P2.length > 0) {
      html += `
        <div class="paper-part-title">PHẦN II. Câu trắc nghiệm đúng sai.</div>
        <div class="paper-part-note">Thí sinh trả lời từ câu 1 đến câu ${exam.parts.P2.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.</div>`;

      exam.parts.P2.forEach((q, i) => {
        const codeHtml = showCodes && q.code ? `<span class="tag tag-code" style="font-family:monospace; margin-right:6px;">${escapeHtml(q.code)}</span>` : '';
        const imgsHtml = (q.images || []).map((src) => `<img class="paper-q-img" src="${src}" alt="Hình minh họa" />`).join('');
        html += `
          <div class="paper-q">
            <div class="paper-q-stem"><strong>Câu ${i + 1}.</strong> ${codeHtml}${formatTextHtml(q.stem)}</div>
            ${imgsHtml}
            <div class="paper-statements">
              ${q.statements
                .map(
                  (st) => `
                <div class="paper-statement">
                  <strong>${escapeHtml(st.label)})</strong> ${formatTextHtml(st.text)}
                  ${showAns ? `<span class="ans-badge ${st.isTrue ? 'true' : 'false'}">${st.isTrue ? 'ĐÚNG' : 'SAI'}</span>` : ''}
                </div>`
                )
                .join('')}
            </div>
          </div>`;
      });
    }

    if (exam.parts.P3.length > 0) {
      html += `
        <div class="paper-part-title">PHẦN III. Câu trắc nghiệm trả lời ngắn.</div>
        <div class="paper-part-note">Thí sinh trả lời từ câu 1 đến câu ${exam.parts.P3.length}.</div>`;

      exam.parts.P3.forEach((q, i) => {
        const codeHtml = showCodes && q.code ? `<span class="tag tag-code" style="font-family:monospace; margin-right:6px;">${escapeHtml(q.code)}</span>` : '';
        const imgsHtml = (q.images || []).map((src) => `<img class="paper-q-img" src="${src}" alt="Hình minh họa" />`).join('');
        html += `
          <div class="paper-q">
            <div class="paper-q-stem"><strong>Câu ${i + 1}.</strong> ${codeHtml}${formatTextHtml(q.stem)}</div>
            ${imgsHtml}
            ${showAns ? `<div class="paper-short-ans">→ Đáp án: ${escapeHtml(q.answer || '(Chưa gắn đáp án)')}</div>` : ''}
          </div>`;
      });
    }

    html += `<div class="paper-footer">-------------------- HẾT --------------------</div></article>`;
    return html;
  }

  function renderAnswerKeyHtml(exams) {
    const subjTitle = exams[0] && exams[0].meta ? exams[0].meta.subject : '';
    let html = `<div class="card"><h2 style="text-align:center; margin-bottom:20px; color:#1e3a8a;">BẢNG ĐÁP ÁN TỔNG HỢP MÔN ${escapeHtml(subjTitle)} (${exams.length} MÃ ĐỀ)</h2>`;
    exams.forEach((exam) => {
      html += `<div style="margin-bottom:22px; padding-bottom:16px; border-bottom:1px solid var(--border);">
        <h3 style="color:var(--primary); margin-bottom:10px;">MÃ ĐỀ ${escapeHtml(exam.examCode)}</h3>`;

      if (exam.parts.P1.length > 0) {
        html += `<p style="margin-bottom:6px;"><strong>Phần I (Trắc nghiệm nhiều lựa chọn):</strong></p>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            ${exam.parts.P1.map((q, i) => `<span class="tag tag-p1">Câu ${i + 1}: ${escapeHtml(q.correctAnswer || '?')}</span>`).join('')}
          </div>`;
      }

      if (exam.parts.P2.length > 0) {
        html += `<p style="margin-bottom:6px;"><strong>Phần II (Trắc nghiệm Đúng/Sai):</strong></p>
          <div style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;">
            ${exam.parts.P2.map((q, i) => {
              const str = q.statements.map((s) => `${s.label}-${s.isTrue ? 'Đ' : 'S'}`).join(', ');
              return `<span class="tag tag-p2">Câu ${i + 1}: ${escapeHtml(str)}</span>`;
            }).join('')}
          </div>`;
      }

      if (exam.parts.P3.length > 0) {
        html += `<p style="margin-bottom:6px;"><strong>Phần III (Trả lời ngắn):</strong></p>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            ${exam.parts.P3.map((q, i) => `<span class="tag tag-p3">Câu ${i + 1}: ${escapeHtml(q.answer || '—')}</span>`).join('')}
          </div>`;
      }

      html += `</div>`;
    });
    html += `</div>`;
    return html;
  }

  // ==================== FILE UPLOAD HANDLER ====================
  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;

    const subjName = getSubjectDef(state.activeSubjectId).name;
    let totalAdded = 0;
    let totalDups = 0;
    const errors = [];
    const perFileLog = [];

    for (const file of files) {
      try {
        const parsed = await ExamParser.parseFile(file);
        if (parsed.length === 0) {
          errors.push(`File "${file.name}" không nhận diện được câu hỏi nào.`);
          continue;
        }
        const res = addQuestionsToActiveBank(parsed);
        totalAdded += res.added;
        totalDups += res.duplicates;
        perFileLog.push(`<li><strong>${escapeHtml(file.name)}</strong>: thêm ${res.added} câu mới${res.duplicates > 0 ? ` (bỏ qua ${res.duplicates} câu trùng)` : ''}.</li>`);
      } catch (err) {
        errors.push(`Lỗi đọc "${file.name}": ${err.message}`);
      }
    }

    updateBankUI();

    if (errors.length > 0 && totalAdded === 0) {
      showUploadFeedback('danger', `❌ Không thể nạp file đề vào môn ${escapeHtml(subjName)}`, `<ul>${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul>`);
    } else {
      const warnPart = errors.length > 0 ? `<div style="margin-top:8px; color:var(--danger);"><strong>Lưu ý lỗi:</strong><ul>${errors.map((e) => `<li>${escapeHtml(e)}</li>`).join('')}</ul></div>` : '';
      showUploadFeedback(
        'success',
        `✅ Đã nạp ${totalAdded} câu hỏi mới vào ngân hàng môn ${escapeHtml(subjName)}${totalDups > 0 ? ` (tự động loại ${totalDups} câu trùng)` : ''}`,
        `<ul>${perFileLog.join('')}</ul>${warnPart}`
      );
    }
  }

  // ==================== EVENT BINDINGS ====================
  function bindEvents() {
    // Login form & quick fill
    $('#login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const username = $('#login-username').value.trim();
      const password = $('#login-password').value;
      const errEl = $('#login-error');
      errEl.style.display = 'none';
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ username, password }),
        });
        state.token = res.token;
        state.user = res.user;
        localStorage.setItem(TOKEN_KEY, state.token);
        $('#login-password').value = '';
        await enterAppAfterAuth();
      } catch (err) {
        errEl.textContent = err.message;
        errEl.style.display = 'block';
      }
    });

    $('#login-quick-accounts').addEventListener('click', (e) => {
      const item = e.target.closest('[data-fill-user]');
      if (!item) return;
      $('#login-username').value = item.dataset.fillUser;
      $('#login-password').value = '123';
    });

    // Logout & Change password
    $('#btn-logout').addEventListener('click', async () => {
      try {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      } catch (_) {
        // ignore
      }
      handleForceLogout();
    });

    $('#btn-open-change-pw').addEventListener('click', () => {
      $('#pw-current').value = '';
      $('#pw-new').value = '';
      $('#modal-change-pw').classList.add('open');
    });

    $('#btn-submit-change-pw').addEventListener('click', async () => {
      try {
        await apiFetch('/api/auth/change-password', {
          method: 'POST',
          body: JSON.stringify({
            currentPassword: $('#pw-current').value,
            newPassword: $('#pw-new').value,
          }),
        });
        $('#modal-change-pw').classList.remove('open');
        alert('Đã đổi mật khẩu thành công!');
      } catch (err) {
        alert(err.message);
      }
    });

    // Subject selector (Admin)
    $('#subject-pills').addEventListener('click', (e) => {
      const addBtn = e.target.closest('#btn-open-add-subject');
      if (addBtn) {
        $('#modal-add-subject').classList.add('open');
        $('#new-subj-name').focus();
        return;
      }
      const pill = e.target.closest('.subject-pill[data-subject-id]');
      if (!pill) return;
      selectSubject(pill.dataset.subjectId);
    });

    // Create custom subject + account (Admin)
    $('#btn-submit-new-subject').addEventListener('click', async () => {
      const name = $('#new-subj-name').value.trim();
      if (!name) return alert('Vui lòng nhập tên môn thi.');
      const duration = Math.max(15, parseInt($('#new-subj-duration').value, 10) || 50);
      const p1 = Math.max(0, parseInt($('#new-subj-p1').value, 10) || 0);
      const p2 = Math.max(0, parseInt($('#new-subj-p2').value, 10) || 0);
      const p3 = Math.max(0, parseInt($('#new-subj-p3').value, 10) || 0);
      const accountUsername = $('#new-subj-username').value.trim();
      const accountPassword = $('#new-subj-password').value.trim() || '123';
      const id = 'custom-' + Date.now();
      const newSubj = {
        id,
        name,
        shortName: name,
        subjectUpper: name.toUpperCase(),
        duration,
        p1,
        p2,
        p3,
        description: `${p1} TN • ${p2} Đ/S • ${p3} TLN • ${duration} phút`,
        isCustom: true,
      };
      try {
        await apiFetch('/api/custom-subjects', {
          method: 'POST',
          body: JSON.stringify({ subject: newSubj, accountUsername, accountPassword }),
        });
        state.customSubjects.push(newSubj);
        state.subjectsData[id] = createDefaultSubjectData(newSubj);
        $('#modal-add-subject').classList.remove('open');
        $('#new-subj-name').value = '';
        $('#new-subj-username').value = '';
        populateVaultSubjectFilter();
        await loadAdminUsersFromServer();
        renderAdminProgressDashboard();
      } catch (err) {
        alert(err.message);
      }
    });

    // Reset preset / Delete custom subject
    $('#btn-reset-subject-preset').addEventListener('click', () => {
      const def = getSubjectDef(state.activeSubjectId);
      const data = getActiveData();
      data.config.p1 = def.p1;
      data.config.p2 = def.p2;
      data.config.p3 = def.p3;
      data.config.duration = def.duration;
      data.config.subject = def.subjectUpper;
      scheduleSaveActiveSubject(true);
      syncFormFromActiveConfig();
      updateCapacityCheck();
    });

    $('#btn-delete-custom-subject').addEventListener('click', async () => {
      const def = getSubjectDef(state.activeSubjectId);
      if (!def.isCustom) return;
      if (!confirm(`Xóa môn "${def.name}" cùng tài khoản và ngân hàng của môn này?`)) return;
      try {
        await apiFetch(`/api/custom-subjects/${encodeURIComponent(def.id)}`, { method: 'DELETE' });
        state.customSubjects = state.customSubjects.filter((s) => s.id !== def.id);
        delete state.subjectsData[def.id];
        state.activeSubjectId = 'toan';
        await loadSubjectStateFromServer('toan');
        populateVaultSubjectFilter();
        await loadAdminUsersFromServer();
        renderAllViews();
      } catch (err) {
        alert(err.message);
      }
    });

    // Tabs
    $$('.step-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    $('#btn-goto-config').addEventListener('click', () => switchTab('config'));
    $('#btn-back-to-config').addEventListener('click', () => switchTab('config'));

    // Upload
    const dropzone = $('#dropzone');
    const fileInput = $('#file-input');
    dropzone.addEventListener('click', () => fileInput.click());
    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('dragover'));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      handleFiles(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', (e) => {
      handleFiles(e.target.files);
      fileInput.value = '';
    });

    // Sample & Template
    $('#btn-load-sample').addEventListener('click', () => {
      const subj = getSubjectDef(state.activeSubjectId);
      const sampleFiles = SampleData.buildDemoBankForSubject(subj);
      let totalAdded = 0;
      let totalDups = 0;
      sampleFiles.forEach((f) => {
        const qs = ExamParser.parseRawText(f.content, f.name);
        const res = addQuestionsToActiveBank(qs);
        totalAdded += res.added;
        totalDups += res.duplicates;
      });
      updateBankUI();
      const validation = ExamGenerator.validateBankCapacity(getActiveData().bank, getCurrentConfig());
      showUploadFeedback(
        'success',
        `✅ Đã nạp bộ đề mã hóa mẫu môn ${escapeHtml(subj.name)} (${totalAdded} câu mới${totalDups > 0 ? `, bỏ qua ${totalDups} câu đã có` : ''})`,
        `<div>Ngân hàng môn <strong>${escapeHtml(subj.name)}</strong> hiện đủ để bốc tối đa <strong>${validation.maxPossibleExams} đề</strong> không trùng câu theo cấu trúc chuẩn THPT.</div>`
      );
    });

    $('#btn-download-template').addEventListener('click', async () => {
      const subj = getSubjectDef(state.activeSubjectId);
      await ExamExporter.downloadTemplateDocx(subj);
    });

    // Modals
    $('#btn-open-paste').addEventListener('click', () => $('#modal-paste').classList.add('open'));
    $('#btn-open-guide').addEventListener('click', () => $('#modal-guide').classList.add('open'));
    $$('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $(`#${btn.getAttribute('data-close-modal')}`).classList.remove('open');
      });
    });

    $('#btn-submit-paste').addEventListener('click', () => {
      const content = $('#paste-content').value.trim();
      const sourceName = $('#paste-source-name').value.trim() || 'Đề dán trực tiếp';
      if (!content) return alert('Vui lòng dán nội dung đề mã hóa trước.');
      const parsed = ExamParser.parseRawText(content, sourceName);
      if (parsed.length === 0) return alert('Không nhận diện được câu hỏi nào.');
      const res = addQuestionsToActiveBank(parsed);
      updateBankUI();
      $('#modal-paste').classList.remove('open');
      $('#paste-content').value = '';
      showUploadFeedback('success', `✅ Đã nạp ${res.added} câu hỏi từ "${escapeHtml(sourceName)}"`);
    });

    // Source file remove / clear bank / export JSON
    $('#source-files-list').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-remove-source]');
      if (!btn) return;
      const src = btn.getAttribute('data-remove-source');
      const data = getActiveData();
      data.bank = data.bank.filter((q) => q.sourceFile !== src);
      scheduleSaveActiveSubject(true);
      updateBankUI();
    });

    $('#btn-clear-bank').addEventListener('click', () => {
      const subjName = getSubjectDef(state.activeSubjectId).name;
      if (!confirm(`Xóa toàn bộ câu hỏi trong ngân hàng môn ${subjName}?`)) return;
      const data = getActiveData();
      data.bank = [];
      data.totalDuplicatesRemoved = 0;
      scheduleSaveActiveSubject(true);
      $('#upload-feedback').innerHTML = '';
      updateBankUI();
    });

    $('#btn-export-bank-json').addEventListener('click', () => {
      const data = getActiveData();
      if (data.bank.length === 0) return;
      ExamExporter.downloadBankJson(data.bank, getSubjectDef(state.activeSubjectId).subjectUpper);
    });

    // Bank filters & delete single question
    ['#filter-part', '#filter-level', '#filter-topic'].forEach((sel) => $(sel).addEventListener('change', renderBankTable));
    $('#filter-search').addEventListener('input', renderBankTable);
    $('#bank-table-body').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-delete-q]');
      if (!btn) return;
      const id = btn.getAttribute('data-delete-q');
      const data = getActiveData();
      data.bank = data.bank.filter((q) => q.id !== id);
      scheduleSaveActiveSubject(true);
      updateBankUI();
    });

    // Tab 2 inputs
    [
      '#cfg-p1', '#cfg-p2', '#cfg-p3', '#cfg-num-exams', '#cfg-start-code',
      '#meta-dept', '#meta-school', '#meta-title', '#meta-subject', '#meta-duration', '#meta-year',
    ].forEach((sel) => {
      $(sel).addEventListener('input', () => {
        persistFormToActiveConfig(false);
        if ($('#cfg-use-matrix').checked) renderMatrixEditor();
        updateCapacityCheck();
      });
    });

    ['#cfg-random-codes', '#cfg-shuffle-options', '#cfg-shuffle-statements', '#cfg-shuffle-order'].forEach((sel) => {
      $(sel).addEventListener('change', () => persistFormToActiveConfig(false));
    });

    $$('.quick-num-btn[data-num]').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#cfg-num-exams').value = btn.dataset.num;
        persistFormToActiveConfig(false);
        if ($('#cfg-use-matrix').checked) renderMatrixEditor();
        updateCapacityCheck();
      });
    });

    $('#btn-pick-max').addEventListener('click', () => {
      const v = ExamGenerator.validateBankCapacity(getActiveData().bank, getCurrentConfig());
      if (v.maxPossibleExams > 0) {
        $('#cfg-num-exams').value = v.maxPossibleExams;
        persistFormToActiveConfig(false);
        if ($('#cfg-use-matrix').checked) renderMatrixEditor();
        updateCapacityCheck();
      } else {
        alert('Ngân hàng môn này hiện chưa đủ câu hỏi để bốc tối thiểu 1 đề.');
      }
    });

    // Matrix Mode
    $('#cfg-use-matrix').addEventListener('change', (e) => {
      const on = e.target.checked;
      $('#matrix-editor-wrap').style.display = on ? 'block' : 'none';
      $('#simple-counts-box').style.opacity = on ? '0.45' : '1';
      persistFormToActiveConfig(false);
      if (on) renderMatrixEditor();
      updateCapacityCheck();
    });

    $('#btn-add-matrix-row').addEventListener('click', () => {
      getActiveData().config.matrixRules.push({ part: 'P1', topic: 'ALL', level: 'ALL', countPerExam: 2 });
      scheduleSaveActiveSubject(false);
      renderMatrixEditor();
      updateCapacityCheck();
    });

    $('#btn-auto-matrix').addEventListener('click', () => {
      const data = getActiveData();
      const bank = data.bank;
      const p1NB = bank.filter((q) => q.part === 'P1' && q.level === 'NB').length;
      const p1TH = bank.filter((q) => q.part === 'P1' && q.level === 'TH').length;
      const numExams = Math.max(1, parseInt($('#cfg-num-exams').value, 10) || 1);
      const nbPerExam = Math.min(parseInt($('#cfg-p1').value, 10) || 6, Math.floor(p1NB / numExams));
      const thPerExam = Math.min(Math.max(0, (parseInt($('#cfg-p1').value, 10) || 12) - nbPerExam), Math.floor(p1TH / numExams));
      const newRules = [];
      if (nbPerExam > 0) newRules.push({ part: 'P1', topic: 'ALL', level: 'NB', countPerExam: nbPerExam });
      if (thPerExam > 0) newRules.push({ part: 'P1', topic: 'ALL', level: 'TH', countPerExam: thPerExam });
      const p2Need = parseInt($('#cfg-p2').value, 10) || 0;
      const p3Need = parseInt($('#cfg-p3').value, 10) || 0;
      if (p2Need > 0) newRules.push({ part: 'P2', topic: 'ALL', level: 'ALL', countPerExam: p2Need });
      if (p3Need > 0) newRules.push({ part: 'P3', topic: 'ALL', level: 'ALL', countPerExam: p3Need });
      data.config.matrixRules = newRules;
      scheduleSaveActiveSubject(true);
      renderMatrixEditor();
      updateCapacityCheck();
    });

    $('#matrix-table-body').addEventListener('input', (e) => {
      const tr = e.target.closest('tr[data-rule-idx]');
      if (!tr) return;
      const rule = getActiveData().config.matrixRules[parseInt(tr.dataset.ruleIdx, 10)];
      if (!rule) return;
      rule.part = tr.querySelector('.matrix-part').value;
      rule.topic = tr.querySelector('.matrix-topic').value;
      rule.level = tr.querySelector('.matrix-level').value;
      rule.countPerExam = Math.max(0, parseInt(tr.querySelector('.matrix-count').value, 10) || 0);
      scheduleSaveActiveSubject(false);
      renderMatrixEditor();
      updateCapacityCheck();
    });

    $('#matrix-table-body').addEventListener('click', (e) => {
      const delBtn = e.target.closest('.matrix-del');
      if (!delBtn) return;
      const tr = delBtn.closest('tr[data-rule-idx]');
      getActiveData().config.matrixRules.splice(parseInt(tr.dataset.ruleIdx, 10), 1);
      scheduleSaveActiveSubject(true);
      renderMatrixEditor();
      updateCapacityCheck();
    });

    // Generate exams
    $('#btn-generate-exams').addEventListener('click', () => {
      persistFormToActiveConfig(true);
      const data = getActiveData();
      const config = getCurrentConfig();
      try {
        const { exams, audit } = ExamGenerator.generateExams(data.bank, config);
        data.generatedExams = exams;
        data.lastAudit = audit;
        data.activePreview = '0';
        $('#submit-status-banner').innerHTML = '';
        scheduleSaveActiveSubject(true);
        renderSubjectBar();
        renderResultsUI();
        switchTab('results');
      } catch (err) {
        if (err.message === 'NGAN_HANG_KHONG_DU') {
          updateCapacityCheck();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          alert('Có lỗi xảy ra khi bốc đề: ' + err.message);
        }
      }
    });

    // Submit exams to Admin Vault
    $('#btn-open-submit-admin').addEventListener('click', () => {
      const exams = getActiveData().generatedExams;
      if (!exams || exams.length === 0) return;
      const subj = getSubjectDef(state.activeSubjectId);
      $('#submit-admin-note').value = `Bộ ${exams.length} đề gốc môn ${subj.name} (${exams.map((e) => e.examCode).join(', ')})`;
      $('#modal-submit-admin').classList.add('open');
    });

    $('#btn-confirm-submit-admin').addEventListener('click', async () => {
      const data = getActiveData();
      const subj = getSubjectDef(state.activeSubjectId);
      const note = $('#submit-admin-note').value.trim();
      try {
        const res = await apiFetch('/api/submissions', {
          method: 'POST',
          body: JSON.stringify({
            subjectId: subj.id,
            subjectName: subj.name,
            note,
            exams: data.generatedExams,
            audit: data.lastAudit,
          }),
        });
        $('#modal-submit-admin').classList.remove('open');
        $('#submit-status-banner').innerHTML = `
          <div class="alert alert-info" style="margin-bottom:12px;">
            <div class="alert-title">📤 Đã gửi bộ đề gốc về Kho lưu trữ Admin thành công!</div>
            <div>Mã lưu trữ: <strong>${escapeHtml(res.submission.id)}</strong> • Thời gian: ${escapeHtml(formatDateTime(res.submission.submittedAt))} • Ghi chú: ${escapeHtml(res.submission.note || '—')}</div>
          </div>`;
        await loadSubmissionsFromServer();
      } catch (err) {
        alert('Lỗi gửi đề về Admin: ' + err.message);
      }
    });

    // Tab 3 preview & export
    $('#exam-switcher').addEventListener('click', (e) => {
      const btn = e.target.closest('.exam-pill');
      if (!btn) return;
      getActiveData().activePreview = btn.dataset.preview;
      renderResultsUI();
    });
    $('#toggle-show-answers').addEventListener('change', renderActivePreview);
    $('#toggle-show-codes').addEventListener('change', renderActivePreview);

    $('#btn-download-zip').addEventListener('click', async () => {
      const exams = getActiveData().generatedExams;
      if (!exams || exams.length === 0) return;
      await ExamExporter.downloadAllExamsZip(exams, $('#toggle-show-codes').checked);
    });
    $('#btn-download-current-docx').addEventListener('click', async () => {
      const data = getActiveData();
      const idx = data.activePreview === 'KEY' ? 0 : parseInt(data.activePreview, 10) || 0;
      const exam = data.generatedExams[idx];
      if (!exam) return;
      await ExamExporter.downloadSingleExamDocx(exam, $('#toggle-show-answers').checked, $('#toggle-show-codes').checked);
    });
    $('#btn-download-key-docx').addEventListener('click', async () => {
      const exams = getActiveData().generatedExams;
      if (!exams || exams.length === 0) return;
      await ExamExporter.downloadAnswerKeyDocx(exams);
    });
    $('#btn-print-exam').addEventListener('click', () => window.print());

    // Tab Admin: Progress, Vault & Account Management events
    $('#btn-refresh-admin-dashboard').addEventListener('click', refreshAdminDashboard);
    $('#btn-admin-add-subject').addEventListener('click', () => {
      $('#modal-add-subject').classList.add('open');
      $('#new-subj-name').focus();
    });
    $('#admin-progress-body').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter-vault-subj]');
      if (!btn) return;
      $('#vault-filter-subject').value = btn.dataset.filterVaultSubj;
      renderVaultTable();
      $('#vault-table-body').scrollIntoView({ behavior: 'smooth' });
    });

    $('#vault-filter-subject').addEventListener('change', renderVaultTable);
    $('#btn-refresh-vault').addEventListener('click', refreshAdminDashboard);
    $('#btn-vault-print').addEventListener('click', () => window.print());

    $('#vault-table-body').addEventListener('click', async (e) => {
      const viewBtn = e.target.closest('[data-vault-view]');
      if (viewBtn) {
        await openVaultSubmissionDetail(viewBtn.dataset.vaultView);
        return;
      }
      const zipBtn = e.target.closest('[data-vault-zip]');
      if (zipBtn) {
        try {
          const res = await apiFetch(`/api/submissions/${encodeURIComponent(zipBtn.dataset.vaultZip)}`);
          await ExamExporter.downloadAllExamsZip(res.submission.exams, false);
        } catch (err) {
          alert(err.message);
        }
        return;
      }
      const delBtn = e.target.closest('[data-vault-del]');
      if (delBtn) {
        if (!confirm('Xóa bộ đề gốc này khỏi kho lưu trữ Admin?')) return;
        try {
          await apiFetch(`/api/submissions/${encodeURIComponent(delBtn.dataset.vaultDel)}`, { method: 'DELETE' });
          if (state.activeVaultSubmission && state.activeVaultSubmission.id === delBtn.dataset.vaultDel) {
            state.activeVaultSubmission = null;
            renderVaultDetail();
          }
          await loadSubmissionsFromServer();
        } catch (err) {
          alert(err.message);
        }
      }
    });

    $('#btn-vault-close-detail').addEventListener('click', () => {
      state.activeVaultSubmission = null;
      renderVaultDetail();
    });

    $('#btn-vault-download-zip').addEventListener('click', async () => {
      if (!state.activeVaultSubmission) return;
      await ExamExporter.downloadAllExamsZip(state.activeVaultSubmission.exams, $('#vault-show-codes').checked);
    });

    $('#vault-exam-switcher').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-vault-preview]');
      if (!btn) return;
      state.activeVaultPreview = btn.dataset.vaultPreview;
      renderVaultDetail();
    });
    $('#vault-show-answers').addEventListener('change', renderVaultDetail);
    $('#vault-show-codes').addEventListener('change', renderVaultDetail);

    // Admin reset password & delete custom subject
    $('#admin-users-body').addEventListener('click', async (e) => {
      const delSubjBtn = e.target.closest('[data-admin-del-subj]');
      if (delSubjBtn) {
        const sid = delSubjBtn.dataset.adminDelSubj;
        if (!confirm('Xóa môn tùy chỉnh này cùng tài khoản đăng nhập của môn đó?')) return;
        try {
          await apiFetch(`/api/custom-subjects/${encodeURIComponent(sid)}`, { method: 'DELETE' });
          state.customSubjects = state.customSubjects.filter((s) => s.id !== sid);
          populateVaultSubjectFilter();
          await loadAdminUsersFromServer();
          renderAdminProgressDashboard();
        } catch (err) {
          alert(err.message);
        }
        return;
      }

      const btn = e.target.closest('[data-reset-pw]');
      if (!btn) return;
      const username = btn.dataset.resetPw;
      const newPassword = prompt(`Nhập mật khẩu mới cho tài khoản "${username}" (tối thiểu 3 ký tự):`);
      if (!newPassword) return;
      try {
        await apiFetch('/api/admin/users/reset-password', {
          method: 'POST',
          body: JSON.stringify({ username, newPassword }),
        });
        alert(`Đã đặt lại mật khẩu cho tài khoản "${username}" thành công!`);
      } catch (err) {
        alert(err.message);
      }
    });
  }

  // ==================== INIT ====================
  async function init() {
    bindEvents();
    if (state.token) {
      try {
        const res = await apiFetch('/api/auth/me');
        state.user = res.user;
        await enterAppAfterAuth();
        return;
      } catch (_) {
        state.token = '';
        localStorage.removeItem(TOKEN_KEY);
      }
    }
    showLoginScreen();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
