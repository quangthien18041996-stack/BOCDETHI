/**
 * parser.js
 * Bộ phân tích đề mã hóa đa định dạng: .docx, .tex (ex_test), .txt/.md, .json
 * Hỗ trợ cấu trúc Thi Tốt Nghiệp THPT 2025:
 *  - P1: Phần I - Trắc nghiệm nhiều phương án lựa chọn (A, B, C, D)
 *  - P2: Phần II - Trắc nghiệm Đúng/Sai (a, b, c, d)
 *  - P3: Phần III - Trắc nghiệm Trả lời ngắn
 */

const ExamParser = (() => {
  // Chuẩn hóa chuỗi để tạo fingerprint phát hiện trùng lặp câu hỏi
  function createFingerprint(question) {
    const clean = (str) =>
      (str || '')
        .toLowerCase()
        .replace(/<[^>]+>/g, ' ')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/[.,;:!?'"`~()]/g, '')
        .trim();

    let base = `${question.part}|${clean(question.stem)}`;
    if (question.part === 'P1' && Array.isArray(question.options)) {
      const sortedOpts = question.options.map((o) => clean(o.text)).sort();
      base += '|' + sortedOpts.join('|');
    } else if (question.part === 'P2' && Array.isArray(question.statements)) {
      const sortedStmts = question.statements.map((s) => clean(s.text)).sort();
      base += '|' + sortedStmts.join('|');
    }
    return base;
  }

  // Suy luận mức độ (NB, TH, VD) từ mã hóa câu hỏi
  function inferLevel(code, rawText = '') {
    const src = `${code || ''} ${rawText || ''}`.toUpperCase();
    // Kiểm tra tag trực tiếp
    if (/\b(VDC|VẬN DỤNG CAO|VD CAO)\b/.test(src)) return 'VD';
    if (/\b(VD|VẬN DỤNG)\b/.test(src)) return 'VD';
    if (/\b(TH|THÔNG HIỂU)\b/.test(src)) return 'TH';
    if (/\b(NB|NHẬN BIẾT)\b/.test(src)) return 'NB';

    // Chuẩn mã ID Việt Nam: VD 2D1N1-1, 12D1H2-2, 2H3V3-1, 2D1C2-3
    if (code) {
      const idMatch = code.match(/[0-9][A-Z][0-9]([NHVC])[0-9]-[0-9]/i);
      if (idMatch) {
        const lvlChar = idMatch[1].toUpperCase();
        if (lvlChar === 'N') return 'NB';
        if (lvlChar === 'H') return 'TH';
        if (lvlChar === 'V' || lvlChar === 'C') return 'VD';
      }
      // Chuẩn cũ 5 ký tự: 2D1-1, 2D1-2, 2D1-3, 2D1-4
      const shortMatch = code.match(/-([1-4])\b/);
      if (shortMatch) {
        const num = shortMatch[1];
        if (num === '1') return 'NB';
        if (num === '2') return 'TH';
        if (num === '3' || num === '4') return 'VD';
      }
    }
    return 'KHAC';
  }

  // Trích xuất mã chủ đề (topic) từ mã hóa câu hỏi
  function extractTopic(code) {
    if (!code) return 'CHUNG';
    // VD: [2D1N1-1] -> 2D1, [12-C1-NB] -> 12-C1, [C2-TH] -> C2
    const clean = code.replace(/[\[\]%{}()]/g, '').trim();
    const vnId = clean.match(/^([0-9]{1,2}[A-Z][0-9])/i);
    if (vnId) return vnId[1].toUpperCase();
    const parts = clean.split(/[-_./\s]+/).filter(Boolean);
    if (parts.length >= 2) {
      const filtered = parts.filter((p) => !/^(NB|TH|VD|VDC|[1-4])$/i.test(p));
      if (filtered.length > 0) return filtered.slice(0, 2).join('-').toUpperCase();
    }
    return clean.toUpperCase() || 'CHUNG';
  }

  // Tách các ngoặc nhọn cân bằng trong LaTeX: \cmd{a}{b}{c}{d}
  function extractBracedArgs(str, startIndex, maxArgs = 4) {
    const args = [];
    let i = startIndex;
    while (i < str.length && args.length < maxArgs) {
      while (i < str.length && /\s/.test(str[i])) i++;
      if (str[i] !== '{') break;
      let depth = 0;
      let start = i + 1;
      for (; i < str.length; i++) {
        if (str[i] === '\\' && i + 1 < str.length) {
          i++;
          continue;
        }
        if (str[i] === '{') depth++;
        else if (str[i] === '}') {
          depth--;
          if (depth === 0) {
            args.push(str.slice(start, i).trim());
            i++;
            break;
          }
        }
      }
    }
    return { args, endIndex: i };
  }

  // Phân tích file LaTeX chuẩn ex_test
  function parseLatex(content, fileName) {
    const questions = [];
    const blockRegex = /\\begin\{(ex|bt)\}([\s\S]*?)\\end\{\1\}/g;
    let match;
    let idx = 0;

    while ((match = blockRegex.exec(content)) !== null) {
      idx++;
      let body = match[2];

      // Trích mã ID dạng %[2D1N1-1] hoặc [2D1N1-1] ở đầu block
      let code = '';
      const codeMatch = body.match(/^\s*%?\s*\[([^\]]+)\]/);
      if (codeMatch) {
        code = codeMatch[1].trim();
        body = body.slice(codeMatch[0].length).trim();
      }

      // Trích lời giải \loigiai{...}
      let explanation = '';
      const lgIdx = body.indexOf('\\loigiai');
      if (lgIdx !== -1) {
        const res = extractBracedArgs(body, lgIdx + '\\loigiai'.length, 1);
        if (res.args.length > 0) {
          explanation = res.args[0];
          body = (body.slice(0, lgIdx) + body.slice(res.endIndex)).trim();
        }
      }

      // Kiểm tra loại câu hỏi
      const tfIdx = body.indexOf('\\choiceTF');
      const choiceIdx = body.indexOf('\\choice');
      const shortIdx = body.indexOf('\\shortans');

      if (tfIdx !== -1) {
        // Phần II: Đúng / Sai
        const stem = body.slice(0, tfIdx).replace(/%.*$/gm, '').trim();
        const res = extractBracedArgs(body, tfIdx + '\\choiceTF'.length, 4);
        const labels = ['a', 'b', 'c', 'd'];
        const statements = res.args.map((arg, i) => {
          const isTrue = /\\True\b/.test(arg);
          return {
            label: labels[i] || String.fromCharCode(97 + i),
            text: arg.replace(/\\True\b/g, '').trim(),
            isTrue,
          };
        });
        const q = {
          id: `${fileName}_tex_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          part: 'P2',
          code: code || 'TEX-P2',
          topic: extractTopic(code),
          level: inferLevel(code),
          stem,
          statements,
          explanation,
          sourceFile: fileName,
        };
        q.fingerprint = createFingerprint(q);
        questions.push(q);
      } else if (choiceIdx !== -1) {
        // Phần I: Trắc nghiệm 4 lựa chọn
        const stem = body.slice(0, choiceIdx).replace(/%.*$/gm, '').trim();
        const res = extractBracedArgs(body, choiceIdx + '\\choice'.length, 4);
        const labels = ['A', 'B', 'C', 'D'];
        let correctIndex = -1;
        const options = res.args.map((arg, i) => {
          const isCorrect = /\\True\b/.test(arg);
          if (isCorrect) correctIndex = i;
          return {
            label: labels[i] || String.fromCharCode(65 + i),
            text: arg.replace(/\\True\b/g, '').trim(),
            isCorrect,
          };
        });
        const q = {
          id: `${fileName}_tex_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          part: 'P1',
          code: code || 'TEX-P1',
          topic: extractTopic(code),
          level: inferLevel(code),
          stem,
          options,
          correctAnswer: correctIndex >= 0 ? labels[correctIndex] : '',
          explanation,
          sourceFile: fileName,
        };
        q.fingerprint = createFingerprint(q);
        questions.push(q);
      } else if (shortIdx !== -1) {
        // Phần III: Trả lời ngắn
        const stem = body.slice(0, shortIdx).replace(/%.*$/gm, '').trim();
        let afterCmd = shortIdx + '\\shortans'.length;
        // Bỏ qua optional [oly] hoặc tương tự
        const optBracket = body.slice(afterCmd).match(/^\s*\[[^\]]*\]/);
        if (optBracket) afterCmd += optBracket[0].length;
        const res = extractBracedArgs(body, afterCmd, 1);
        const answer = res.args[0] ? res.args[0].replace(/^\$|\$$/g, '').trim() : '';
        const q = {
          id: `${fileName}_tex_${idx}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          part: 'P3',
          code: code || 'TEX-P3',
          topic: extractTopic(code),
          level: inferLevel(code),
          stem,
          answer,
          explanation,
          sourceFile: fileName,
        };
        q.fingerprint = createFingerprint(q);
        questions.push(q);
      }
    }

    return questions;
  }

  // Phân tích nội dung văn bản thuần (từ .txt, .md, hoặc đã trích xuất từ .docx)
  // formattedLines là mảng { text, underlinedPrefixes: Set<'A'|'B'|'C'|'D'|'a'|'b'|'c'|'d'>, images: string[] }
  function parseStructuredLines(lines, fileName) {
    const questions = [];
    let currentPart = null; // 'P1' | 'P2' | 'P3'
    let currentQ = null;
    let inAnswerKeySection = false;
    const globalAnswerKey = {}; // { "P1_1": "A", "1": "A", ... }

    const partHeaderP1 = /^\s*(PHẦN\s*(I|1)\b|I\.\s*TRẮC\s*NGHIỆM\s*(NHIỀU|KHÁCH))/i;
    const partHeaderP2 = /^\s*(PHẦN\s*(II|2)\b|II\.\s*(TRẮC\s*NGHIỆM\s*)?ĐÚNG\s*[\/\-]?\s*SAI)/i;
    const partHeaderP3 = /^\s*(PHẦN\s*(III|3)\b|III\.\s*(TRẮC\s*NGHIỆM\s*)?TRẢ\s*LỜI\s*NGẮN)/i;
    const answerKeyHeader = /^\s*(BẢNG\s*ĐÁP\s*ÁN|ĐÁP\s*ÁN\s*(CHI\s*TIẾT|THAM\s*KHẢO|ĐỀ|CHUNG)|HƯỚNG\s*DẪN\s*CHẤM)\s*:?\s*$/i;
    const questionStartRegex = /^\s*(?:Câu|Bài|Question)\s*(\d+)\s*[:.)\-]\s*(.*)$/i;

    function finalizeQuestion(q) {
      if (!q) return;
      q.stem = q.stemLines.join('\n').trim();
      delete q.stemLines;

      // Xác định lại phần thi nếu chưa rõ
      if (q.options.length >= 2) {
        q.part = 'P1';
      } else if (q.statements.length >= 2) {
        q.part = 'P2';
      } else if (!q.part) {
        q.part = 'P3';
      }

      // Chuẩn hóa đáp án cho P1
      if (q.part === 'P1') {
        const correctOpt = q.options.find((o) => o.isCorrect);
        if (correctOpt) {
          q.correctAnswer = correctOpt.label;
        } else if (q.correctAnswer) {
          const found = q.options.find((o) => o.label.toUpperCase() === q.correctAnswer.toUpperCase());
          if (found) found.isCorrect = true;
        }
      }

      // Lọc bỏ câu rỗng
      if (!q.stem && q.options.length === 0 && q.statements.length === 0) return;

      q.topic = extractTopic(q.code);
      if (!q.level || q.level === 'KHAC') {
        q.level = inferLevel(q.code, q.rawHeader);
      }
      delete q.rawHeader;

      q.fingerprint = createFingerprint(q);
      questions.push(q);
    }

    for (let i = 0; i < lines.length; i++) {
      const item = typeof lines[i] === 'string' ? { text: lines[i], underlinedTokens: new Set(), images: [] } : lines[i];
      const line = (item.text || '').trim();
      const images = item.images || [];

      if (!line && images.length === 0) continue;

      // Kiểm tra mục bảng đáp án cuối đề
      if (answerKeyHeader.test(line)) {
        finalizeQuestion(currentQ);
        currentQ = null;
        inAnswerKeySection = true;
        continue;
      }

      if (inAnswerKeySection) {
        // Bắt các cặp đáp án như "1A 2B 3C" hoặc "Câu 1: A" hoặc "1. A"
        const pairs = line.matchAll(/(?:Câu\s*)?(\d+)\s*[:.\-]?\s*([ABCD])\b/gi);
        for (const p of pairs) {
          globalAnswerKey[p[1]] = p[2].toUpperCase();
        }
        continue;
      }

      // Kiểm tra tiêu đề Phần I, II, III
      if (partHeaderP3.test(line)) {
        finalizeQuestion(currentQ);
        currentQ = null;
        currentPart = 'P3';
        continue;
      }
      if (partHeaderP2.test(line)) {
        finalizeQuestion(currentQ);
        currentQ = null;
        currentPart = 'P2';
        continue;
      }
      if (partHeaderP1.test(line)) {
        finalizeQuestion(currentQ);
        currentQ = null;
        currentPart = 'P1';
        continue;
      }

      // Kiểm tra bắt đầu câu hỏi mới
      const qMatch = line.match(questionStartRegex);
      if (qMatch) {
        finalizeQuestion(currentQ);
        const qNum = qMatch[1];
        let rest = qMatch[2].trim();

        // Trích xuất các mã hóa [CODE] [NB] ở đầu câu
        const codes = [];
        let levelHint = 'KHAC';
        while (true) {
          const tagMatch = rest.match(/^\s*[\[\(\{]\s*([^\]\)\}]+?)\s*[\]\)\}]\s*/);
          if (!tagMatch) break;
          const tag = tagMatch[1].trim();
          const lvl = inferLevel(tag);
          if (/^(NB|TH|VD|VDC|NHẬN BIẾT|THÔNG HIỂU|VẬN DỤNG|VẬN DỤNG CAO)$/i.test(tag)) {
            levelHint = lvl;
          } else {
            codes.push(tag);
            if (levelHint === 'KHAC' && lvl !== 'KHAC') levelHint = lvl;
          }
          rest = rest.slice(tagMatch[0].length).trim();
        }

        const primaryCode = codes.join(' | ') || (currentPart ? `AUTO-${currentPart}` : 'AUTO');

        currentQ = {
          id: `${fileName}_q${qNum}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          originalNumber: qNum,
          part: currentPart || null,
          code: primaryCode,
          level: levelHint,
          rawHeader: line,
          stemLines: rest ? [rest] : [],
          images: [...images],
          options: [],
          statements: [],
          correctAnswer: '',
          answer: '',
          explanation: '',
          sourceFile: fileName,
        };
        continue;
      }

      if (!currentQ) continue;

      if (images.length > 0) {
        currentQ.images.push(...images);
      }

      // Quy tắc chuẩn Phần III (Trả lời ngắn): đáp án ghi dạng "A. <giá trị>" (VD: A. 2, A. 0.33)
      if (currentQ.part === 'P3') {
        const p3AnsMatch = line.match(/^\s*\*?A[\.\)]\s*(.+)$/);
        if (p3AnsMatch) {
          currentQ.answer = p3AnsMatch[1].trim();
          continue;
        }
      }

      // Kiểm tra dòng đáp án / lời giải riêng
      const ansMatch = line.match(/^(?:Đáp\s*án|Chọn|Trả\s*lời|Key)\s*[:.\-]\s*(.+)$/i);
      if (ansMatch) {
        const val = ansMatch[1].trim();
        if (currentQ.part === 'P1' || /^[ABCD]$/i.test(val)) {
          currentQ.correctAnswer = val.charAt(0).toUpperCase();
        } else if (currentQ.part === 'P2') {
          // VD: Đáp án: a-Đ, b-S, c-Đ, d-S hoặc Đ S Đ S
          const tfTokens = val.match(/[ĐDSFT]/gi);
          if (tfTokens && tfTokens.length >= 4 && currentQ.statements.length >= 4) {
            for (let k = 0; k < 4; k++) {
              const t = tfTokens[k].toUpperCase();
              currentQ.statements[k].isTrue = t === 'Đ' || t === 'D' || t === 'T';
            }
          }
        } else {
          currentQ.answer = val;
        }
        continue;
      }

      const expMatch = line.match(/^(?:Lời\s*giải|Giải|HD|Hướng\s*dẫn)\s*[:.\-]\s*(.*)$/i);
      if (expMatch) {
        currentQ.explanation = (currentQ.explanation ? currentQ.explanation + '\n' : '') + expMatch[1].trim();
        continue;
      }

      // Kiểm tra phương án Phần I: có thể nhiều phương án trên cùng 1 dòng (A. ... B. ... C. ... D. ...)
      if (currentQ.part !== 'P2' && currentQ.part !== 'P3') {
        const p1Inline = splitInlineOptionsP1(line, item.underlinedTokens);
        if (p1Inline.length > 0) {
          currentQ.part = 'P1';
          p1Inline.forEach((opt) => currentQ.options.push(opt));
          continue;
        }
      }

      // Kiểm tra ý Phần II (Đúng/Sai): a) ... b) ... c) ... d) ...
      if (currentQ.part !== 'P1' && currentQ.part !== 'P3') {
        const p2Inline = splitInlineStatementsP2(line, item.underlinedTokens);
        if (p2Inline.length > 0) {
          currentQ.part = 'P2';
          p2Inline.forEach((stmt) => currentQ.statements.push(stmt));
          continue;
        }
      }

      // Nếu đang ở trong lời giải hoặc phương án cuối cùng thì nối tiếp, ngược lại nối vào đề bài
      if (currentQ.explanation) {
        currentQ.explanation += '\n' + line;
      } else if (currentQ.options.length > 0) {
        currentQ.options[currentQ.options.length - 1].text += ' ' + line;
      } else if (currentQ.statements.length > 0) {
        currentQ.statements[currentQ.statements.length - 1].text += ' ' + line;
      } else {
        currentQ.stemLines.push(line);
      }
    }

    finalizeQuestion(currentQ);

    // Áp dụng bảng đáp án cuối đề nếu câu P1 chưa có đáp án
    questions.forEach((q) => {
      if (q.part === 'P1' && !q.correctAnswer && q.originalNumber && globalAnswerKey[q.originalNumber]) {
        const ans = globalAnswerKey[q.originalNumber];
        q.correctAnswer = ans;
        const found = q.options.find((o) => o.label === ans);
        if (found) found.isCorrect = true;
      }
    });

    return questions;
  }

  // Tách các phương án A. B. C. D. trên cùng một dòng hoặc từng dòng riêng
  function splitInlineOptionsP1(line, underlinedTokens = new Set()) {
    // Khớp *A. hoặc A. ở đầu dòng hoặc sau tab / khoảng trắng (>=2 space)
    const regex = /(?:^|\t|\s{2,})(\*?)([ABCD])[\.\)]\s*/g;
    const singleStart = /^\s*(\*?)([ABCD])[\.\)]\s*/;
    const matches = [];

    if (!singleStart.test(line)) return [];

    let m;
    while ((m = regex.exec(line)) !== null) {
      matches.push({
        index: m.index,
        fullLen: m[0].length,
        hasStar: m[1] === '*',
        label: m[2].toUpperCase(),
      });
    }

    if (matches.length === 0) {
      const s = line.match(singleStart);
      if (s) {
        matches.push({
          index: 0,
          fullLen: s[0].length,
          hasStar: s[1] === '*',
          label: s[2].toUpperCase(),
        });
      }
    }

    const result = [];
    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const next = matches[i + 1];
      const textStart = cur.index + cur.fullLen;
      const textEnd = next ? next.index : line.length;
      const text = line.slice(textStart, textEnd).trim();
      const isCorrect = cur.hasStar || underlinedTokens.has(cur.label);
      result.push({
        label: cur.label,
        text,
        isCorrect,
      });
    }
    return result;
  }

  // Tách các ý Đúng/Sai a) b) c) d) (hỗ trợ cả 1 ý/dòng hoặc nhiều ý ngăn cách tab)
  function splitInlineStatementsP2(line, underlinedTokens = new Set()) {
    const singleStart = /^\s*(\*?)([abcd])\)\s*/;
    if (!singleStart.test(line)) return [];

    const regex = /(?:^|\t|\s{2,})(\*?)([abcd])\)\s*/g;
    const matches = [];
    let m;
    while ((m = regex.exec(line)) !== null) {
      matches.push({
        index: m.index,
        fullLen: m[0].length,
        hasStar: m[1] === '*',
        label: m[2].toLowerCase(),
      });
    }
    if (matches.length === 0) {
      const s = line.match(singleStart);
      if (s) {
        matches.push({
          index: 0,
          fullLen: s[0].length,
          hasStar: s[1] === '*',
          label: s[2].toLowerCase(),
        });
      }
    }

    const suffixTrue = /\s*[\[\(]\s*(Đ|Đúng|True|T)\s*[\]\)]\s*$/i;
    const suffixFalse = /\s*[\[\(]\s*(S|Sai|False|F)\s*[\]\)]\s*$/i;

    return matches.map((cur, i) => {
      const next = matches[i + 1];
      let text = line.slice(cur.index + cur.fullLen, next ? next.index : line.length).trim();
      let isTrue = cur.hasStar || underlinedTokens.has(cur.label);
      if (suffixTrue.test(text)) {
        isTrue = true;
        text = text.replace(suffixTrue, '').trim();
      } else if (suffixFalse.test(text)) {
        isTrue = false;
        text = text.replace(suffixFalse, '').trim();
      }
      return { label: cur.label, text, isTrue };
    });
  }

  // Đọc file .docx bằng JSZip (giữ nguyên nhận diện gạch chân/màu đỏ đáp án + hình ảnh nhúng)
  async function parseDocx(arrayBuffer, fileName) {
    if (typeof JSZip === 'undefined') {
      throw new Error('Thư viện JSZip chưa được tải. Không thể đọc file .docx.');
    }
    const zip = await JSZip.loadAsync(arrayBuffer);
    const docXmlFile = zip.file('word/document.xml');
    if (!docXmlFile) {
      throw new Error(`File "${fileName}" không phải định dạng Word (.docx) hợp lệ.`);
    }

    // Đọc rels để map rId -> ảnh trong word/media/
    const relsMap = {};
    const relsFile = zip.file('word/_rels/document.xml.rels');
    if (relsFile) {
      const relsXml = await relsFile.async('string');
      const parser = new DOMParser();
      const relsDoc = parser.parseFromString(relsXml, 'application/xml');
      const relNodes = relsDoc.getElementsByTagName('Relationship');
      for (let i = 0; i < relNodes.length; i++) {
        const id = relNodes[i].getAttribute('Id');
        const target = relNodes[i].getAttribute('Target');
        if (id && target && target.startsWith('media/')) {
          relsMap[id] = 'word/' + target;
        }
      }
    }

    // Chuyển ảnh sang data URL base64
    const imageCache = {};
    async function getImageDataUrl(mediaPath) {
      if (imageCache[mediaPath]) return imageCache[mediaPath];
      const imgFile = zip.file(mediaPath);
      if (!imgFile) return null;
      const base64 = await imgFile.async('base64');
      const ext = mediaPath.split('.').pop().toLowerCase();
      const mimeMap = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
      const mime = mimeMap[ext] || 'image/png';
      const url = `data:${mime};base64,${base64}`;
      imageCache[mediaPath] = url;
      return url;
    }

    const xmlString = await docXmlFile.async('string');
    const xmlDoc = new DOMParser().parseFromString(xmlString, 'application/xml');
    const paragraphs = xmlDoc.getElementsByTagName('w:p');
    const formattedLines = [];

    for (let i = 0; i < paragraphs.length; i++) {
      const p = paragraphs[i];
      let pText = '';
      const underlinedTokens = new Set();
      const images = [];

      const runs = p.getElementsByTagName('w:r');
      for (let r = 0; r < runs.length; r++) {
        const run = runs[r];

        // Kiểm tra định dạng gạch chân, màu đỏ hoặc highlight (dấu hiệu đáp án đúng trong đề Word)
        const rPr = run.getElementsByTagName('w:rPr')[0];
        let isMarkedCorrect = false;
        if (rPr) {
          const uNode = rPr.getElementsByTagName('w:u')[0];
          if (uNode && uNode.getAttribute('w:val') !== 'none') {
            isMarkedCorrect = true;
          }
          const colorNode = rPr.getElementsByTagName('w:color')[0];
          if (colorNode) {
            const cVal = (colorNode.getAttribute('w:val') || '').toUpperCase();
            if (cVal && cVal !== '000000' && cVal !== 'AUTO' && /^(FF0000|C00000|EE0000|DC2626|E11D48|B91C1C|991B1B|FF3300|CC0000|ED1C24)$/.test(cVal)) {
              isMarkedCorrect = true;
            }
          }
          const hlNode = rPr.getElementsByTagName('w:highlight')[0];
          if (hlNode && hlNode.getAttribute('w:val') && hlNode.getAttribute('w:val') !== 'none') {
            isMarkedCorrect = true;
          }
        }

        // Lấy text của run
        let runText = '';
        const children = run.childNodes;
        for (let c = 0; c < children.length; c++) {
          const node = children[c];
          if (node.nodeName === 'w:t') {
            runText += node.textContent || '';
          } else if (node.nodeName === 'w:tab') {
            runText += '\t';
          } else if (node.nodeName === 'w:br') {
            runText += '\n';
          }
        }
        // Chuẩn hóa dấu trừ font Symbol (\uf02d) và ký tự đặc biệt thường gặp trong đề Vật lí/Toán Word
        runText = runText.replace(/\uf02d/g, '-');

        if (isMarkedCorrect && runText.trim()) {
          const trimmed = runText.trim();
          const atTokenBoundary = pText === '' || /[\t\s]$/.test(pText);
          if (atTokenBoundary) {
            const mP1 = trimmed.match(/^([ABCD])(?:[\.\)]|$)/);
            if (mP1) underlinedTokens.add(mP1[1]);
            const mP2 = trimmed.match(/^([abcd])(?:\)|$)/);
            if (mP2) underlinedTokens.add(mP2[1]);
          }
        }

        pText += runText;

        // Lấy ảnh nhúng trong run: cả DrawingML (a:blip) và VML cũ (v:imagedata)
        const blips = run.getElementsByTagName('a:blip');
        for (let b = 0; b < blips.length; b++) {
          const rId = blips[b].getAttribute('r:embed') || blips[b].getAttribute('r:link');
          if (rId && relsMap[rId]) {
            const dataUrl = await getImageDataUrl(relsMap[rId]);
            if (dataUrl) images.push(dataUrl);
          }
        }
        const vmlImgs = run.getElementsByTagName('v:imagedata');
        for (let v = 0; v < vmlImgs.length; v++) {
          const rId = vmlImgs[v].getAttribute('r:id') || vmlImgs[v].getAttribute('o:relid');
          if (rId && relsMap[rId]) {
            const dataUrl = await getImageDataUrl(relsMap[rId]);
            if (dataUrl) images.push(dataUrl);
          }
        }
      }

      // Hỗ trợ công thức OMML cơ bản (m:t) nếu có
      const mathTexts = p.getElementsByTagName('m:t');
      if (mathTexts.length > 0 && !pText.trim()) {
        for (let m = 0; m < mathTexts.length; m++) {
          pText += mathTexts[m].textContent || '';
        }
      }

      if (pText.trim() || images.length > 0) {
        formattedLines.push({ text: pText, underlinedTokens, images });
      }
    }

    return parseStructuredLines(formattedLines, fileName);
  }

  // Hàm chính phân tích 1 file bất kỳ
  async function parseFile(file) {
    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'docx') {
      const buffer = await file.arrayBuffer();
      return await parseDocx(buffer, file.name);
    }

    const text = await file.text();

    if (ext === 'json') {
      const parsed = JSON.parse(text);
      const arr = Array.isArray(parsed) ? parsed : parsed.questions || [];
      return arr.map((q, i) => {
        const normalized = {
          id: q.id || `${file.name}_json_${i}_${Date.now()}`,
          part: q.part || 'P1',
          code: q.code || 'JSON',
          topic: q.topic || extractTopic(q.code),
          level: q.level || inferLevel(q.code),
          stem: q.stem || '',
          options: q.options || [],
          statements: q.statements || [],
          correctAnswer: q.correctAnswer || '',
          answer: q.answer || '',
          explanation: q.explanation || '',
          images: q.images || [],
          sourceFile: q.sourceFile || file.name,
        };
        normalized.fingerprint = createFingerprint(normalized);
        return normalized;
      });
    }

    if (ext === 'tex' || /\\begin\{(ex|bt)\}/.test(text)) {
      return parseLatex(text, file.name);
    }

    // Mặc định .txt / .md
    const lines = text.split(/\r?\n/);
    return parseStructuredLines(lines, file.name);
  }

  // Phân tích từ chuỗi văn bản dán trực tiếp
  function parseRawText(text, sourceName = 'Văn bản dán trực tiếp') {
    const cleaned = String(text || '').replace(/\uf02d/g, '-');
    if (/\\begin\{(ex|bt)\}/.test(cleaned)) {
      return parseLatex(cleaned, sourceName);
    }
    const lines = cleaned.split(/\r?\n/);
    return parseStructuredLines(lines, sourceName);
  }

  return {
    parseFile,
    parseRawText,
    createFingerprint,
    inferLevel,
    extractTopic,
  };
})();
