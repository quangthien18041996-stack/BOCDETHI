/**
 * exporter.js
 * Xuất đề thi ra file Word (.docx) có nhúng đầy đủ hình ảnh, gói nhiều đề (.zip), bảng đáp án và JSON ngân hàng
 */

const ExamExporter = (() => {
  function escapeXml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');
  }

  function makeParagraph(text, opts = {}) {
    const { bold = false, italic = false, align = 'left', size = 24, spaceAfter = 100, spaceBefore = 0, color = '' } = opts;
    const alignTag = align !== 'left' ? `<w:jc w:val="${align}"/>` : '';
    const rPr = [
      '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>',
      bold ? '<w:b/>' : '',
      italic ? '<w:i/>' : '',
      `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`,
      color ? `<w:color w:val="${color}"/>` : '',
    ].join('');

    const lines = String(text || '').split('\n');
    const runs = lines
      .map((line, i) => {
        const br = i > 0 ? '<w:br/>' : '';
        return `<w:r><w:rPr>${rPr}</w:rPr>${br}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`;
      })
      .join('');

    return `<w:p><w:pPr>${alignTag}<w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="276" w:lineRule="auto"/></w:pPr>${runs}</w:p>`;
  }

  function makeQuestionParagraph(prefix, body, opts = {}) {
    const { size = 24, spaceAfter = 80, spaceBefore = 100 } = opts;
    const rFont = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>';
    const sz = `<w:sz w:val="${size}"/><w:szCs w:val="${size}"/>`;
    const bodyLines = String(body || '').split('\n');
    const bodyRuns = bodyLines
      .map((line, i) => {
        const br = i > 0 ? '<w:br/>' : '';
        return `<w:r><w:rPr>${rFont}${sz}</w:rPr>${br}<w:t xml:space="preserve">${escapeXml(line)}</w:t></w:r>`;
      })
      .join('');

    return `<w:p><w:pPr><w:spacing w:before="${spaceBefore}" w:after="${spaceAfter}" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${rFont}<w:b/>${sz}</w:rPr><w:t xml:space="preserve">${escapeXml(prefix)}</w:t></w:r>${bodyRuns}</w:p>`;
  }

  function getImageDimensions(dataUrl) {
    return new Promise((resolve) => {
      if (typeof Image === 'undefined') {
        resolve({ width: 320, height: 200 });
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxW = 420;
        const maxH = 280;
        let w = img.naturalWidth || 320;
        let h = img.naturalHeight || 200;
        const scale = Math.min(1, maxW / w, maxH / h);
        resolve({ width: Math.round(w * scale), height: Math.round(h * scale) });
      };
      img.onerror = () => resolve({ width: 320, height: 200 });
      img.src = dataUrl;
    });
  }

  function makeImageParagraph(rId, docPrId, widthPx, heightPx) {
    const cx = Math.round(widthPx * 9525);
    const cy = Math.round(heightPx * 9525);
    return `<w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:before="60" w:after="100"/></w:pPr>
      <w:r>
        <w:drawing>
          <wp:inline distT="0" distB="0" distL="0" distR="0">
            <wp:extent cx="${cx}" cy="${cy}"/>
            <wp:effectExtent l="0" t="0" r="0" b="0"/>
            <wp:docPr id="${docPrId}" name="Picture ${docPrId}"/>
            <wp:cNvGraphicFramePr>
              <a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/>
            </wp:cNvGraphicFramePr>
            <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
              <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
                <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
                  <pic:nvPicPr>
                    <pic:cNvPr id="${docPrId}" name="image_${docPrId}"/>
                    <pic:cNvPicPr/>
                  </pic:nvPicPr>
                  <pic:blipFill>
                    <a:blip r:embed="${rId}"/>
                    <a:stretch><a:fillRect/></a:stretch>
                  </pic:blipFill>
                  <pic:spPr>
                    <a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
                    <a:prstGeom prst="rect"><a:avLst/></a:prstGeom>
                  </pic:spPr>
                </pic:pic>
              </a:graphicData>
            </a:graphic>
          </wp:inline>
        </w:drawing>
      </w:r>
    </w:p>`;
  }

  async function appendQuestionImages(paragraphs, q, mediaRegistry) {
    if (!Array.isArray(q.images) || q.images.length === 0) return;
    for (const dataUrl of q.images) {
      const m = String(dataUrl || '').match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,(.+)$/i);
      if (!m) continue;
      let ext = m[1].toLowerCase();
      if (ext === 'jpeg') ext = 'jpg';
      const base64 = m[2];
      const idx = mediaRegistry.length + 1;
      const rId = `rIdImg${idx}`;
      const fileName = `image${idx}.${ext}`;
      mediaRegistry.push({ rId, fileName, base64, ext });
      const dims = await getImageDimensions(dataUrl);
      paragraphs.push(makeImageParagraph(rId, idx, dims.width, dims.height));
    }
  }

  function buildDocxXmlFromBody(bodyXml) {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:wpc="http://schemas.microsoft.com/office/word/2010/wordprocessingCanvas"
  xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"
  xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"
  xmlns:v="urn:schemas-microsoft-com:vml"
  xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"
  xmlns:w10="urn:schemas-microsoft-com:office:word"
  xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
  xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"
  xmlns:wpg="http://schemas.microsoft.com/office/word/2010/wordprocessingGroup"
  xmlns:wpi="http://schemas.microsoft.com/office/word/2010/wordprocessingInk"
  xmlns:wne="http://schemas.microsoft.com/office/word/2006/wordml"
  xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"
  mc:Ignorable="w14">
  <w:body>
    ${bodyXml}
    <w:sectPr>
      <w:pgSz w:w="11906" w:h="16838"/>
      <w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/>
    </w:sectPr>
  </w:body>
</w:document>`;
  }

  async function packDocxBlob(documentXml, mediaRegistry = []) {
    const zip = new JSZip();
    zip.file(
      '[Content_Types].xml',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Default Extension="png" ContentType="image/png"/>
  <Default Extension="jpg" ContentType="image/jpeg"/>
  <Default Extension="jpeg" ContentType="image/jpeg"/>
  <Default Extension="gif" ContentType="image/gif"/>
  <Default Extension="webp" ContentType="image/webp"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
    );
    zip.file(
      '_rels/.rels',
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
    );

    if (mediaRegistry.length > 0) {
      const relEntries = mediaRegistry
        .map(
          (m) =>
            `<Relationship Id="${m.rId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.fileName}"/>`
        )
        .join('\n  ');
      zip.file(
        'word/_rels/document.xml.rels',
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${relEntries}
</Relationships>`
      );
      mediaRegistry.forEach((m) => {
        zip.file(`word/media/${m.fileName}`, m.base64, { base64: true });
      });
    }

    zip.file('word/document.xml', documentXml);
    return await zip.generateAsync({
      type: 'blob',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
  }

  async function buildExamParagraphs(exam, includeAnswers = false, showCodes = false) {
    const p = [];
    const mediaRegistry = [];
    const m = exam.meta;

    p.push(makeParagraph(`${m.department} — ${m.school}`, { bold: true, align: 'center', size: 24, spaceAfter: 40 }));
    p.push(makeParagraph(`${m.examTitle} (${m.schoolYear})`, { bold: true, align: 'center', size: 26, spaceAfter: 40 }));
    p.push(makeParagraph(`MÔN: ${m.subject}   |   Thời gian làm bài: ${m.duration} phút`, { bold: true, align: 'center', size: 24, spaceAfter: 60 }));
    p.push(makeParagraph(`MÃ ĐỀ THI: ${exam.examCode}`, { bold: true, align: 'center', size: 26, spaceAfter: 160, color: '1E3A8A' }));
    p.push(makeParagraph('Họ, tên thí sinh: ..................................................................... Số báo danh: ............................', { italic: true, size: 22, spaceAfter: 160 }));

    // Phần I
    if (exam.parts.P1.length > 0) {
      p.push(
        makeParagraph(
          `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn. Thí sinh trả lời từ câu 1 đến câu ${exam.parts.P1.length}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`,
          { bold: true, size: 24, spaceBefore: 120, spaceAfter: 100 }
        )
      );

      for (let idx = 0; idx < exam.parts.P1.length; idx++) {
        const q = exam.parts.P1[idx];
        const codeTag = showCodes && q.code ? `[${q.code}] ` : '';
        p.push(makeQuestionParagraph(`Câu ${idx + 1}. `, `${codeTag}${q.stem}`));
        await appendQuestionImages(p, q, mediaRegistry);
        q.options.forEach((opt) => {
          const mark = includeAnswers && opt.isCorrect ? ' [ĐÁP ÁN ĐÚNG]' : '';
          p.push(
            makeParagraph(`    ${opt.label}. ${opt.text}${mark}`, {
              size: 24,
              spaceAfter: 40,
              bold: includeAnswers && opt.isCorrect,
              color: includeAnswers && opt.isCorrect ? 'B91C1C' : '',
            })
          );
        });
      }
    }

    // Phần II
    if (exam.parts.P2.length > 0) {
      p.push(
        makeParagraph(
          `PHẦN II. Câu trắc nghiệm đúng sai. Thí sinh trả lời từ câu 1 đến câu ${exam.parts.P2.length}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`,
          { bold: true, size: 24, spaceBefore: 180, spaceAfter: 100 }
        )
      );

      for (let idx = 0; idx < exam.parts.P2.length; idx++) {
        const q = exam.parts.P2[idx];
        const codeTag = showCodes && q.code ? `[${q.code}] ` : '';
        p.push(makeQuestionParagraph(`Câu ${idx + 1}. `, `${codeTag}${q.stem}`));
        await appendQuestionImages(p, q, mediaRegistry);
        q.statements.forEach((st) => {
          const mark = includeAnswers ? (st.isTrue ? ' [ĐÚNG]' : ' [SAI]') : '';
          p.push(
            makeParagraph(`    ${st.label}) ${st.text}${mark}`, {
              size: 24,
              spaceAfter: 40,
              color: includeAnswers ? (st.isTrue ? '15803D' : 'B91C1C') : '',
            })
          );
        });
      }
    }

    // Phần III
    if (exam.parts.P3.length > 0) {
      p.push(
        makeParagraph(
          `PHẦN III. Câu trắc nghiệm trả lời ngắn. Thí sinh trả lời từ câu 1 đến câu ${exam.parts.P3.length}.`,
          { bold: true, size: 24, spaceBefore: 180, spaceAfter: 100 }
        )
      );

      for (let idx = 0; idx < exam.parts.P3.length; idx++) {
        const q = exam.parts.P3[idx];
        const codeTag = showCodes && q.code ? `[${q.code}] ` : '';
        p.push(makeQuestionParagraph(`Câu ${idx + 1}. `, `${codeTag}${q.stem}`));
        await appendQuestionImages(p, q, mediaRegistry);
        if (includeAnswers && q.answer) {
          p.push(makeParagraph(`    A. ${q.answer}`, { bold: true, color: 'B91C1C', size: 24, spaceAfter: 60 }));
        }
      }
    }

    p.push(makeParagraph('-------------------- HẾT --------------------', { bold: true, align: 'center', size: 24, spaceBefore: 220, spaceAfter: 120 }));
    return { bodyXml: p.join('\n'), mediaRegistry };
  }

  function buildAnswerKeyParagraphs(exams) {
    const p = [];
    p.push(makeParagraph('BẢNG ĐÁP ÁN TỔNG HỢP CÁC MÃ ĐỀ THI', { bold: true, align: 'center', size: 28, spaceAfter: 160, color: '1E3A8A' }));

    exams.forEach((exam) => {
      p.push(makeParagraph(`MÃ ĐỀ ${exam.examCode}`, { bold: true, size: 26, spaceBefore: 160, spaceAfter: 80, color: '1E40AF' }));

      if (exam.parts.P1.length > 0) {
        const p1Line = exam.parts.P1.map((q, i) => `${i + 1}${q.correctAnswer || '?'}`).join('   |   ');
        p.push(makeQuestionParagraph('Phần I (Trắc nghiệm): ', p1Line));
      }

      if (exam.parts.P2.length > 0) {
        const p2Line = exam.parts.P2.map((q, i) => {
          const vals = q.statements.map((s) => `${s.label}-${s.isTrue ? 'Đ' : 'S'}`).join(', ');
          return `Câu ${i + 1}: (${vals})`;
        }).join('  ;  ');
        p.push(makeQuestionParagraph('Phần II (Đúng/Sai): ', p2Line));
      }

      if (exam.parts.P3.length > 0) {
        const p3Line = exam.parts.P3.map((q, i) => `Câu ${i + 1}: ${q.answer || '(chưa có)'}`).join('   |   ');
        p.push(makeQuestionParagraph('Phần III (Trả lời ngắn): ', p3Line));
      }
    });

    return p.join('\n');
  }

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 300);
  }

  function slugifySubject(name) {
    return (
      String(name || 'THPT')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .toUpperCase() || 'THPT'
    );
  }

  async function downloadSingleExamDocx(exam, includeAnswers = false, showCodes = false) {
    const { bodyXml, mediaRegistry } = await buildExamParagraphs(exam, includeAnswers, showCodes);
    const docXml = buildDocxXmlFromBody(bodyXml);
    const blob = await packDocxBlob(docXml, mediaRegistry);
    const suffix = includeAnswers ? '_CoDapAn' : '';
    const subj = slugifySubject(exam.meta && exam.meta.subject);
    triggerDownload(blob, `De_${subj}_Ma_${exam.examCode}${suffix}.docx`);
  }

  async function downloadAnswerKeyDocx(exams) {
    const bodyXml = buildAnswerKeyParagraphs(exams);
    const docXml = buildDocxXmlFromBody(bodyXml);
    const blob = await packDocxBlob(docXml);
    const subj = slugifySubject(exams[0] && exams[0].meta && exams[0].meta.subject);
    triggerDownload(blob, `Bang_Dap_An_${subj}_${exams.length}_De.docx`);
  }

  async function downloadAllExamsZip(exams, showCodes = false) {
    const masterZip = new JSZip();
    const subj = slugifySubject(exams[0] && exams[0].meta && exams[0].meta.subject);
    for (const exam of exams) {
      const noAns = await buildExamParagraphs(exam, false, showCodes);
      const blob = await packDocxBlob(buildDocxXmlFromBody(noAns.bodyXml), noAns.mediaRegistry);
      masterZip.file(`De_Thi/De_${subj}_Ma_${exam.examCode}.docx`, blob);

      const withAns = await buildExamParagraphs(exam, true, showCodes);
      const blobAns = await packDocxBlob(buildDocxXmlFromBody(withAns.bodyXml), withAns.mediaRegistry);
      masterZip.file(`De_Co_Dap_An/De_${subj}_Ma_${exam.examCode}_DapAn.docx`, blobAns);
    }

    const keyBlob = await packDocxBlob(buildDocxXmlFromBody(buildAnswerKeyParagraphs(exams)));
    masterZip.file(`Bang_Dap_An_${subj}.docx`, keyBlob);

    const zipBlob = await masterZip.generateAsync({ type: 'blob' });
    triggerDownload(zipBlob, `Bo_${exams.length}_De_${subj}_KhongTrung.zip`);
  }

  function downloadBankJson(bank, subjectName = 'THPT') {
    const subj = slugifySubject(subjectName);
    const blob = new Blob([JSON.stringify(bank, null, 2)], { type: 'application/json;charset=utf-8' });
    triggerDownload(blob, `Ngan_Hang_${subj}_${bank.length}_Cau.json`);
  }

  function makeMarkedChoiceParagraph(label, text, isMarkedCorrect = false) {
    const rFont = '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:cs="Times New Roman"/>';
    const sz = '<w:sz w:val="24"/><w:szCs w:val="24"/>';
    const labelStyle = isMarkedCorrect ? '<w:b/><w:u w:val="single"/><w:color w:val="C00000"/>' : '<w:b/>';
    return `<w:p><w:pPr><w:spacing w:before="0" w:after="60" w:line="276" w:lineRule="auto"/></w:pPr><w:r><w:rPr>${rFont}${labelStyle}${sz}</w:rPr><w:t xml:space="preserve">${escapeXml(label)}</w:t></w:r><w:r><w:rPr>${rFont}${sz}</w:rPr><w:t xml:space="preserve"> ${escapeXml(text)}</w:t></w:r></w:p>`;
  }

  async function downloadTemplateDocx(subject) {
    const subjName = subject ? subject.name : 'Vật lí';
    const p1 = subject ? subject.p1 : 18;
    const p2 = subject ? subject.p2 : 4;
    const p3 = subject ? subject.p3 : 6;
    const p = [];

    if (p1 > 0) {
      p.push(
        makeParagraph(
          `PHẦN I. Câu trắc nghiệm nhiều phương án lựa chọn. Thí sinh trả lời từ câu 1 đến câu ${p1}. Mỗi câu hỏi thí sinh chỉ chọn một phương án.`,
          { bold: true, size: 24, spaceBefore: 80, spaceAfter: 100 }
        )
      );
      for (let i = 1; i <= Math.min(p1, 5); i++) {
        p.push(makeQuestionParagraph(`Câu ${i}. `, `Nội dung câu hỏi trắc nghiệm số ${i} môn ${subjName} (đáp án đúng gạch chân hoặc bôi đỏ chữ cái đầu):`));
        p.push(makeMarkedChoiceParagraph('A.', `Phương án đúng của câu ${i}.`, true));
        p.push(makeMarkedChoiceParagraph('B.', `Phương án B của câu ${i}.`, false));
        p.push(makeMarkedChoiceParagraph('C.', `Phương án C của câu ${i}.`, false));
        p.push(makeMarkedChoiceParagraph('D.', `Phương án D của câu ${i}.`, false));
      }
    }

    if (p2 > 0) {
      p.push(
        makeParagraph(
          `PHẦN II. Câu trắc nghiệm đúng sai. Thí sinh trả lời từ câu 1 đến câu ${p2}. Trong mỗi ý a), b), c), d) ở mỗi câu, thí sinh chọn đúng hoặc sai.`,
          { bold: true, size: 24, spaceBefore: 160, spaceAfter: 100 }
        )
      );
      for (let i = 1; i <= Math.min(p2, 2); i++) {
        p.push(makeQuestionParagraph(`Câu ${i}. `, `Nội dung tình huống / dữ kiện câu đúng sai số ${i} môn ${subjName} (ý Đúng gạch chân hoặc bôi đỏ chữ cái đầu):`));
        p.push(makeMarkedChoiceParagraph('a)', `Nhận định a đúng (được gạch chân/đỏ).`, true));
        p.push(makeMarkedChoiceParagraph('b)', `Nhận định b sai.`, false));
        p.push(makeMarkedChoiceParagraph('c)', `Nhận định c đúng (được gạch chân/đỏ).`, true));
        p.push(makeMarkedChoiceParagraph('d)', `Nhận định d sai.`, false));
      }
    }

    if (p3 > 0) {
      p.push(
        makeParagraph(
          `PHẦN III. Câu trắc nghiệm trả lời ngắn. Thí sinh trả lời từ câu 1 đến câu ${p3}.`,
          { bold: true, size: 24, spaceBefore: 160, spaceAfter: 100 }
        )
      );
      for (let i = 1; i <= Math.min(p3, 3); i++) {
        p.push(makeQuestionParagraph(`Câu ${i}. `, `Nội dung câu hỏi trả lời ngắn số ${i} môn ${subjName}?`));
        p.push(makeParagraph(`A. ${i * 2}`, { size: 24, spaceAfter: 80 }));
      }
    }

    const docXml = buildDocxXmlFromBody(p.join('\n'));
    const blob = await packDocxBlob(docXml);
    const slug = slugifySubject(subject ? subject.subjectUpper || subject.name : 'THPT');
    triggerDownload(blob, `Mau_Chuan_Ngan_Hang_${slug}.docx`);
  }

  return {
    downloadSingleExamDocx,
    downloadAnswerKeyDocx,
    downloadAllExamsZip,
    downloadBankJson,
    downloadTemplateDocx,
    triggerDownload,
  };
})();
