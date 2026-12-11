/**
 * generator.js
 * Động cơ kiểm tra ngân hàng & bốc đề thi Tốt Nghiệp THPT không trùng câu giữa các đề
 */

const ExamGenerator = (() => {
  // Danh mục các môn thi Tốt nghiệp THPT từ năm 2025 (Bộ GD&ĐT) — mỗi môn bốc riêng
  const THPT_SUBJECTS = [
    {
      id: 'toan',
      name: 'Toán học',
      shortName: 'Toán',
      subjectUpper: 'TOÁN',
      duration: 90,
      p1: 12,
      p2: 4,
      p3: 6,
      description: '12 TN (3,0đ) • 4 Đ/S (4,0đ) • 6 TLN (3,0đ) • 90 phút',
    },
    {
      id: 'vat-li',
      name: 'Vật lí',
      shortName: 'Vật lí',
      subjectUpper: 'VẬT LÍ',
      duration: 50,
      p1: 18,
      p2: 4,
      p3: 6,
      description: '18 TN (4,5đ) • 4 Đ/S (4,0đ) • 6 TLN (1,5đ) • 50 phút',
    },
    {
      id: 'hoa-hoc',
      name: 'Hóa học',
      shortName: 'Hóa học',
      subjectUpper: 'HÓA HỌC',
      duration: 50,
      p1: 18,
      p2: 4,
      p3: 6,
      description: '18 TN (4,5đ) • 4 Đ/S (4,0đ) • 6 TLN (1,5đ) • 50 phút',
    },
    {
      id: 'sinh-hoc',
      name: 'Sinh học',
      shortName: 'Sinh học',
      subjectUpper: 'SINH HỌC',
      duration: 50,
      p1: 18,
      p2: 4,
      p3: 6,
      description: '18 TN (4,5đ) • 4 Đ/S (4,0đ) • 6 TLN (1,5đ) • 50 phút',
    },
    {
      id: 'lich-su',
      name: 'Lịch sử',
      shortName: 'Lịch sử',
      subjectUpper: 'LỊCH SỬ',
      duration: 50,
      p1: 24,
      p2: 4,
      p3: 0,
      description: '24 TN (6,0đ) • 4 Đ/S (4,0đ) • 0 TLN • 50 phút',
    },
    {
      id: 'dia-li',
      name: 'Địa lí',
      shortName: 'Địa lí',
      subjectUpper: 'ĐỊA LÍ',
      duration: 50,
      p1: 18,
      p2: 4,
      p3: 6,
      description: '18 TN (4,5đ) • 4 Đ/S (4,0đ) • 6 TLN (1,5đ) • 50 phút',
    },
    {
      id: 'gdktpl',
      name: 'GDKT & PL',
      shortName: 'GDKT & PL',
      subjectUpper: 'GIÁO DỤC KINH TẾ VÀ PHÁP LUẬT',
      duration: 50,
      p1: 24,
      p2: 4,
      p3: 0,
      description: '24 TN (6,0đ) • 4 Đ/S (4,0đ) • 0 TLN • 50 phút',
    },
    {
      id: 'tin-hoc',
      name: 'Tin học',
      shortName: 'Tin học',
      subjectUpper: 'TIN HỌC',
      duration: 50,
      p1: 24,
      p2: 4,
      p3: 0,
      description: '24 TN (6,0đ) • 4 Đ/S (4,0đ) • 0 TLN • 50 phút',
    },
    {
      id: 'cong-nghe',
      name: 'Công nghệ',
      shortName: 'Công nghệ',
      subjectUpper: 'CÔNG NGHỆ',
      duration: 50,
      p1: 24,
      p2: 4,
      p3: 0,
      description: '24 TN (6,0đ) • 4 Đ/S (4,0đ) • 0 TLN • 50 phút',
    },
    {
      id: 'tieng-anh',
      name: 'Tiếng Anh',
      shortName: 'Tiếng Anh',
      subjectUpper: 'TIẾNG ANH',
      duration: 50,
      p1: 40,
      p2: 0,
      p3: 0,
      description: '40 câu Trắc nghiệm (10,0đ) • 50 phút',
    },
  ];

  // Giữ THPT_PRESETS để tương thích ngược
  const THPT_PRESETS = THPT_SUBJECTS.reduce((acc, s) => {
    acc[s.id] = {
      id: s.id,
      name: `${s.name} (THPT 2025)`,
      subject: s.subjectUpper,
      duration: s.duration,
      p1: s.p1,
      p2: s.p2,
      p3: s.p3,
      description: s.description,
    };
    return acc;
  }, {});

  // Xáo trộn Fisher-Yates không thiên lệch
  function shuffle(array) {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Deep clone 1 câu hỏi để đảo đáp án không ảnh hưởng ngân hàng gốc
  function cloneQuestion(q) {
    return JSON.parse(JSON.stringify(q));
  }

  /**
   * Kiểm tra xem ngân hàng đề có đủ đáp ứng số lượng đề yêu cầu (không trùng câu) hay không.
   * @param {Array} bank - Danh sách câu hỏi duy nhất trong ngân hàng
   * @param {Object} config - { numExams, counts: { P1, P2, P3 }, useMatrix, matrixRules: [{ part, topic, level, countPerExam }] }
   */
  function validateBankCapacity(bank, config) {
    const numExams = Math.max(1, parseInt(config.numExams, 10) || 1);
    const shortages = [];

    if (!config.useMatrix) {
      // Kiểm tra theo cấu trúc 3 phần THPT
      const partMeta = {
        P1: { label: 'Phần I (Trắc nghiệm 4 lựa chọn)', needPerExam: Math.max(0, parseInt(config.counts.P1, 10) || 0) },
        P2: { label: 'Phần II (Trắc nghiệm Đúng/Sai)', needPerExam: Math.max(0, parseInt(config.counts.P2, 10) || 0) },
        P3: { label: 'Phần III (Trả lời ngắn)', needPerExam: Math.max(0, parseInt(config.counts.P3, 10) || 0) },
      };

      const totalNeedPerExam = partMeta.P1.needPerExam + partMeta.P2.needPerExam + partMeta.P3.needPerExam;
      if (totalNeedPerExam === 0) {
        return {
          isSufficient: false,
          maxPossibleExams: 0,
          shortages: [{ label: 'Cấu trúc đề', needed: 1, available: 0, missing: 1, message: 'Cấu trúc đề phải có ít nhất 1 câu hỏi.' }],
          partSummary: {},
        };
      }

      const partSummary = {};
      let maxPossibleExams = Infinity;

      ['P1', 'P2', 'P3'].forEach((partKey) => {
        const meta = partMeta[partKey];
        const available = bank.filter((q) => q.part === partKey).length;
        const totalNeeded = meta.needPerExam * numExams;
        const missing = Math.max(0, totalNeeded - available);
        const maxForPart = meta.needPerExam > 0 ? Math.floor(available / meta.needPerExam) : Infinity;

        if (meta.needPerExam > 0 && maxForPart < maxPossibleExams) {
          maxPossibleExams = maxForPart;
        }

        partSummary[partKey] = {
          label: meta.label,
          available,
          needPerExam: meta.needPerExam,
          totalNeeded,
          missing,
          maxForPart: maxForPart === Infinity ? null : maxForPart,
          ok: missing === 0,
        };

        if (missing > 0) {
          shortages.push({
            part: partKey,
            label: meta.label,
            needed: totalNeeded,
            available,
            missing,
            needPerExam: meta.needPerExam,
            message: `${meta.label}: cần ${totalNeeded} câu (${meta.needPerExam} câu × ${numExams} đề), ngân hàng chỉ có ${available} câu (thiếu ${missing} câu).`,
          });
        }
      });

      if (maxPossibleExams === Infinity) maxPossibleExams = 0;

      return {
        isSufficient: shortages.length === 0,
        maxPossibleExams,
        shortages,
        partSummary,
      };
    }

    // Chế độ Ma trận chi tiết theo Phần + Mã chủ đề + Mức độ
    const rules = (config.matrixRules || []).filter((r) => (parseInt(r.countPerExam, 10) || 0) > 0);
    if (rules.length === 0) {
      return {
        isSufficient: false,
        maxPossibleExams: 0,
        shortages: [{ label: 'Ma trận đề', needed: 1, available: 0, missing: 1, message: 'Vui lòng thêm ít nhất 1 dòng quy tắc trong ma trận đề.' }],
        partSummary: {},
        ruleSummary: [],
      };
    }

    // Gom nhóm các quy tắc trùng tiêu chí để kiểm tra chính xác không bị đếm đúp
    const ruleSummary = [];
    let maxPossibleExams = Infinity;

    // Bản đồ đếm câu hỏi đã được phân bổ cho các rule cụ thể
    const usedCountsByBucket = {};
    rules.forEach((rule, idx) => {
      const part = rule.part || 'P1';
      const topic = rule.topic || 'ALL';
      const level = rule.level || 'ALL';
      const key = `${part}__${topic}__${level}`;
      const countPerExam = parseInt(rule.countPerExam, 10) || 0;
      if (!usedCountsByBucket[key]) {
        usedCountsByBucket[key] = { part, topic, level, countPerExam: 0, indices: [] };
      }
      usedCountsByBucket[key].countPerExam += countPerExam;
      usedCountsByBucket[key].indices.push(idx);
    });

    // Kiểm tra từng nhóm tiêu chí + tổng từng phần
    const partTotalsNeeded = { P1: 0, P2: 0, P3: 0 };

    Object.values(usedCountsByBucket).forEach((bucket) => {
      const matched = bank.filter((q) => {
        if (q.part !== bucket.part) return false;
        if (bucket.topic !== 'ALL' && q.topic !== bucket.topic) return false;
        if (bucket.level !== 'ALL' && q.level !== bucket.level) return false;
        return true;
      });
      const available = matched.length;
      const totalNeeded = bucket.countPerExam * numExams;
      const missing = Math.max(0, totalNeeded - available);
      const maxForRule = Math.floor(available / bucket.countPerExam);
      if (maxForRule < maxPossibleExams) maxPossibleExams = maxForRule;

      partTotalsNeeded[bucket.part] = (partTotalsNeeded[bucket.part] || 0) + bucket.countPerExam;

      const partName = bucket.part === 'P1' ? 'Phần I' : bucket.part === 'P2' ? 'Phần II' : 'Phần III';
      const topicLabel = bucket.topic === 'ALL' ? 'Mọi mã' : `Mã ${bucket.topic}`;
      const levelLabel = bucket.level === 'ALL' ? 'Mọi mức độ' : `Mức ${bucket.level}`;
      const label = `${partName} • ${topicLabel} • ${levelLabel}`;

      ruleSummary.push({
        label,
        part: bucket.part,
        topic: bucket.topic,
        level: bucket.level,
        needPerExam: bucket.countPerExam,
        totalNeeded,
        available,
        missing,
        ok: missing === 0,
      });

      if (missing > 0) {
        shortages.push({
          part: bucket.part,
          label,
          needed: totalNeeded,
          available,
          missing,
          message: `${label}: cần ${totalNeeded} câu (${bucket.countPerExam} × ${numExams} đề), hiện có ${available} câu (thiếu ${missing} câu).`,
        });
      }
    });

    // Kiểm tra thêm tổng từng phần (phòng trường hợp có rule cụ thể + rule ALL cùng dùng chung pool)
    const partSummary = {};
    ['P1', 'P2', 'P3'].forEach((partKey) => {
      const needPerExam = partTotalsNeeded[partKey] || 0;
      const available = bank.filter((q) => q.part === partKey).length;
      const totalNeeded = needPerExam * numExams;
      const missing = Math.max(0, totalNeeded - available);
      if (needPerExam > 0) {
        const maxForPart = Math.floor(available / needPerExam);
        if (maxForPart < maxPossibleExams) maxPossibleExams = maxForPart;
      }
      partSummary[partKey] = {
        label: partKey === 'P1' ? 'Phần I' : partKey === 'P2' ? 'Phần II' : 'Phần III',
        available,
        needPerExam,
        totalNeeded,
        missing,
        ok: missing === 0,
      };
      if (missing > 0) {
        shortages.push({
          part: partKey,
          label: `Tổng ${partSummary[partKey].label}`,
          needed: totalNeeded,
          available,
          missing,
          message: `Tổng ${partSummary[partKey].label}: cần ${totalNeeded} câu, nhưng ngân hàng chỉ có tổng cộng ${available} câu (thiếu ${missing} câu).`,
        });
      }
    });

    if (maxPossibleExams === Infinity) maxPossibleExams = 0;

    return {
      isSufficient: shortages.length === 0,
      maxPossibleExams,
      shortages,
      partSummary,
      ruleSummary,
    };
  }

  /**
   * Sinh danh sách mã đề thi THPT (VD: 101, 102, 103... hoặc ngẫu nhiên 3 chữ số)
   */
  function generateExamCodes(numExams, startCode = 101, randomCodes = false) {
    if (!randomCodes) {
      const base = parseInt(startCode, 10) || 101;
      return Array.from({ length: numExams }, (_, i) => String(base + i).padStart(3, '0'));
    }
    const used = new Set();
    const codes = [];
    while (codes.length < numExams) {
      const code = String(Math.floor(100 + Math.random() * 900));
      if (!used.has(code)) {
        used.add(code);
        codes.push(code);
      }
    }
    return codes.sort();
  }

  /**
   * Đảo phương án trả lời A/B/C/D cho câu hỏi Phần I
   */
  function shuffleP1Options(q) {
    if (q.part !== 'P1' || !Array.isArray(q.options) || q.options.length < 2) return q;
    const labels = ['A', 'B', 'C', 'D', 'E', 'F'];
    const shuffled = shuffle(q.options);
    let newCorrect = '';
    q.options = shuffled.map((opt, idx) => {
      const newLabel = labels[idx] || String.fromCharCode(65 + idx);
      if (opt.isCorrect) newCorrect = newLabel;
      return { ...opt, label: newLabel };
    });
    q.correctAnswer = newCorrect;
    return q;
  }

  /**
   * Đảo thứ tự ý a/b/c/d cho câu hỏi Phần II
   */
  function shuffleP2Statements(q) {
    if (q.part !== 'P2' || !Array.isArray(q.statements) || q.statements.length < 2) return q;
    const labels = ['a', 'b', 'c', 'd', 'e', 'f'];
    const shuffled = shuffle(q.statements);
    q.statements = shuffled.map((stmt, idx) => ({
      ...stmt,
      label: labels[idx] || String.fromCharCode(97 + idx),
    }));
    return q;
  }

  /**
   * Bốc N đề thi đảm bảo KHÔNG TRÙNG CÂU GIỮA CÁC ĐỀ
   */
  function generateExams(bank, config) {
    const check = validateBankCapacity(bank, config);
    if (!check.isSufficient) {
      const err = new Error('NGAN_HANG_KHONG_DU');
      err.validation = check;
      throw err;
    }

    const numExams = Math.max(1, parseInt(config.numExams, 10) || 1);
    const examCodes = generateExamCodes(numExams, config.startCode, config.randomCodes);

    // Khởi tạo khung cho từng đề
    const exams = examCodes.map((code, idx) => ({
      examCode: code,
      index: idx + 1,
      meta: {
        department: config.department || 'SỞ GIÁO DỤC VÀ ĐÀO TẠO',
        school: config.school || 'TRƯỜNG THPT',
        examTitle: config.examTitle || 'KỲ THI TỐT NGHIỆP TRUNG HỌC PHỔ THÔNG',
        schoolYear: config.schoolYear || 'NĂM HỌC 2025 - 2026',
        subject: config.subject || 'TOÁN',
        duration: config.duration || 90,
      },
      parts: { P1: [], P2: [], P3: [] },
    }));

    const globallyUsedIds = new Set();

    if (!config.useMatrix) {
      // Bốc không hoàn lại theo từng phần P1, P2, P3
      ['P1', 'P2', 'P3'].forEach((partKey) => {
        const needPerExam = Math.max(0, parseInt(config.counts[partKey], 10) || 0);
        if (needPerExam === 0) return;

        const pool = shuffle(bank.filter((q) => q.part === partKey));
        let cursor = 0;

        for (let e = 0; e < numExams; e++) {
          const picked = pool.slice(cursor, cursor + needPerExam);
          cursor += needPerExam;
          picked.forEach((rawQ) => {
            globallyUsedIds.add(rawQ.id);
            let q = cloneQuestion(rawQ);
            if (partKey === 'P1' && config.shuffleOptions) q = shuffleP1Options(q);
            if (partKey === 'P2' && config.shuffleStatements) q = shuffleP2Statements(q);
            exams[e].parts[partKey].push(q);
          });
        }
      });
    } else {
      // Bốc theo Ma trận: ưu tiên các quy tắc cụ thể nhất trước (topic !== ALL & level !== ALL -> ... -> ALL)
      const rules = (config.matrixRules || [])
        .filter((r) => (parseInt(r.countPerExam, 10) || 0) > 0)
        .map((r) => ({
          ...r,
          specificity: (r.topic !== 'ALL' ? 2 : 0) + (r.level !== 'ALL' ? 1 : 0),
        }))
        .sort((a, b) => b.specificity - a.specificity);

      for (const rule of rules) {
        const countPerExam = parseInt(rule.countPerExam, 10) || 0;
        const totalNeeded = countPerExam * numExams;
        const availablePool = shuffle(
          bank.filter((q) => {
            if (globallyUsedIds.has(q.id)) return false;
            if (q.part !== rule.part) return false;
            if (rule.topic !== 'ALL' && q.topic !== rule.topic) return false;
            if (rule.level !== 'ALL' && q.level !== rule.level) return false;
            return true;
          })
        );

        if (availablePool.length < totalNeeded) {
          const err = new Error('NGAN_HANG_KHONG_DU');
          err.validation = {
            isSufficient: false,
            maxPossibleExams: Math.floor(availablePool.length / countPerExam),
            shortages: [
              {
                part: rule.part,
                label: `${rule.part} • ${rule.topic} • ${rule.level}`,
                needed: totalNeeded,
                available: availablePool.length,
                missing: totalNeeded - availablePool.length,
                message: `Không đủ câu không trùng cho quy tắc ${rule.part} / ${rule.topic} / ${rule.level} sau khi đã phân bổ các quy tắc ưu tiên hơn (cần ${totalNeeded}, còn lại ${availablePool.length}).`,
              },
            ],
          };
          throw err;
        }

        let cursor = 0;
        for (let e = 0; e < numExams; e++) {
          const picked = availablePool.slice(cursor, cursor + countPerExam);
          cursor += countPerExam;
          picked.forEach((rawQ) => {
            globallyUsedIds.add(rawQ.id);
            let q = cloneQuestion(rawQ);
            if (rule.part === 'P1' && config.shuffleOptions) q = shuffleP1Options(q);
            if (rule.part === 'P2' && config.shuffleStatements) q = shuffleP2Statements(q);
            exams[e].parts[rule.part].push(q);
          });
        }
      }

      // Tùy chọn xáo trộn thứ tự câu trong từng phần của mỗi đề
      if (config.shuffleQuestionOrder) {
        exams.forEach((ex) => {
          ex.parts.P1 = shuffle(ex.parts.P1);
          ex.parts.P2 = shuffle(ex.parts.P2);
          ex.parts.P3 = shuffle(ex.parts.P3);
        });
      }
    }

    // Tự kiểm chứng tuyệt đối không trùng câu giữa các đề
    const audit = verifyNoDuplicates(exams);
    return { exams, audit };
  }

  /**
   * Kiểm chứng độc lập đảm bảo 0 câu trùng lặp giữa các đề đã bốc
   */
  function verifyNoDuplicates(exams) {
    const seenIds = new Map();
    const seenFingerprints = new Map();
    const duplicates = [];
    let totalQuestionsAssigned = 0;

    exams.forEach((exam) => {
      ['P1', 'P2', 'P3'].forEach((partKey) => {
        exam.parts[partKey].forEach((q, idx) => {
          totalQuestionsAssigned++;
          if (seenIds.has(q.id)) {
            duplicates.push({
              type: 'ID',
              examA: seenIds.get(q.id),
              examB: exam.examCode,
              questionId: q.id,
            });
          } else {
            seenIds.set(q.id, exam.examCode);
          }

          if (q.fingerprint && seenFingerprints.has(q.fingerprint)) {
            duplicates.push({
              type: 'CONTENT',
              examA: seenFingerprints.get(q.fingerprint),
              examB: exam.examCode,
              questionId: q.id,
            });
          } else if (q.fingerprint) {
            seenFingerprints.set(q.fingerprint, exam.examCode);
          }
        });
      });
    });

    return {
      passed: duplicates.length === 0,
      duplicateCount: duplicates.length,
      totalQuestionsAssigned,
      uniqueQuestionsUsed: seenIds.size,
      duplicates,
    };
  }

  return {
    THPT_SUBJECTS,
    THPT_PRESETS,
    validateBankCapacity,
    generateExams,
    verifyNoDuplicates,
  };
})();
