import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

export type ExamQuestion = {
  q_no: number;
  section: string;
  question: string;
  options: string[] | null;
  correct_answer: string;
  marks: number;
};

export type ExamMeta = {
  title: string;
  student_class: string;
  subject: string;
  chapter?: string | null;
  time_limit_min: number;
  total_marks: number;
  booklet_code?: string;
  booklet_number?: string;
  candidate_name?: string | null;
  candidate_roll?: string | number | null;
};

export type StudentCandidate = {
  id?: string;
  name: string;
  roll_number?: string | number | null;
  student_class?: string;
  booklet_number?: string | null;
  booklet_code?: string | null;
};

function renderStudentExamPages(
  doc: jsPDF,
  meta: ExamMeta,
  questions: ExamQuestion[],
  isFirstInDoc: boolean
): { startPage: number; endPage: number } {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentW = w - margin * 2;
  const code = meta.booklet_code || "A";

  if (!isFirstInDoc) {
    doc.addPage();
  }

  const startPage = doc.getNumberOfPages();

  function drawPageFrame(isFirstPage: boolean) {
    // Outer border
    doc.setDrawColor(60, 60, 60);
    doc.setLineWidth(0.4);
    doc.rect(margin, margin, contentW, h - margin * 2);

    // Inner hairline border
    doc.setDrawColor(180, 185, 195);
    doc.setLineWidth(0.15);
    doc.rect(margin + 1.2, margin + 1.2, contentW - 2.4, h - margin * 2 - 2.4);

    // Running header on pages 2+
    if (!isFirstPage) {
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(110, 110, 110);
      const studentTag = meta.candidate_name ? ` • Student: ${meta.candidate_name}` : "";
      doc.text(`Vertex Junior Academy • ${meta.title} • Set: ${code}${studentTag}`, margin + 3, margin + 4.5);
      doc.line(margin + 2, margin + 6, w - margin - 2, margin + 6);
    }
  }

  // Page 1
  drawPageFrame(true);
  let y = margin + 5;

  // 1. Booklet Code Box (Left)
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(80, 80, 80);
  doc.setLineWidth(0.35);
  doc.roundedRect(margin + 3, y, 30, 19, 1, 1, "FD");
  doc.setFontSize(6.8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(90, 90, 90);
  doc.text("BOOKLET CODE", margin + 18, y + 5, { align: "center" });
  doc.setFontSize(16);
  doc.setTextColor(190, 30, 45); // Coral / Red
  doc.text(code, margin + 18, y + 14.5, { align: "center" });

  // 2. School Header & Title (Center)
  doc.setFontSize(15);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(190, 30, 45);
  doc.text("VERTEX JUNIOR ACADEMY", w / 2, y + 6, { align: "center" });

  doc.setFontSize(10.5);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30, 41, 59);
  doc.text(meta.title.toUpperCase(), w / 2, y + 12.5, { align: "center" });

  // 3. Test Booklet No. (Right - 7 Digit Boxes)
  const boxStartX = w - margin - 3 - 7 * 5.8;
  doc.setFontSize(6.8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(90, 90, 90);
  doc.text("TEST BOOKLET NO.", boxStartX + 20, y + 5, { align: "center" });

  const bookletDigits = meta.booklet_number ? String(meta.booklet_number).padStart(7, "0").slice(-7) : "";
  for (let i = 0; i < 7; i++) {
    doc.setDrawColor(70, 70, 70);
    doc.setLineWidth(0.3);
    doc.setFillColor(255, 255, 255);
    const bx = boxStartX + i * 5.8;
    const by = y + 7;
    doc.rect(bx, by, 5.2, 7.5, "FD");

    if (bookletDigits && bookletDigits[i]) {
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(bookletDigits[i], bx + 2.6, by + 5.5, { align: "center" });
    }
  }

  y += 22;

  // 4. Meta Details Strip
  doc.setFillColor(248, 249, 250);
  doc.setDrawColor(205, 212, 224);
  doc.rect(margin + 3, y, contentW - 6, 8, "FD");
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(35, 35, 35);

  const metaText = `Class: ${meta.student_class}    |    Subject: ${meta.subject}${meta.chapter ? ` (${meta.chapter})` : ""}    |    Time: ${meta.time_limit_min} Min    |    Max Marks: ${meta.total_marks}`;
  doc.text(metaText, w / 2, y + 5.2, { align: "center" });

  y += 11;

  // 5. Candidate Roll No. & Verification Strip
  doc.setDrawColor(185, 190, 200);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin + 3, y, contentW - 6, 11, 1, 1, "FD");

  doc.setFontSize(7.8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(70, 70, 70);
  doc.text("Roll No:", margin + 5.5, y + 7);

  const rollStr =
    meta.candidate_roll !== undefined && meta.candidate_roll !== null && meta.candidate_roll !== ""
      ? String(meta.candidate_roll).padStart(7, "0").slice(-7)
      : "";

  for (let i = 0; i < 7; i++) {
    const rx = margin + 18 + i * 5.2;
    const ry = y + 2;
    doc.rect(rx, ry, 4.8, 6.8);
    if (rollStr && rollStr[i]) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(15, 23, 42);
      doc.text(rollStr[i], rx + 2.4, ry + 5, { align: "center" });
    }
  }

  if (meta.candidate_name) {
    doc.setFontSize(7.8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(70, 70, 70);
    doc.text("Candidate's Name:", margin + 58, y + 7);

    doc.setFontSize(8.5);
    doc.setTextColor(190, 30, 45); // Dark coral bold name
    const cleanName = meta.candidate_name.length > 30 ? meta.candidate_name.substring(0, 28) + "..." : meta.candidate_name;
    doc.text(cleanName.toUpperCase(), margin + 84, y + 7);
  } else {
    doc.setFontSize(7.8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(70, 70, 70);
    doc.text("Candidate's Name: _________________________________", margin + 58, y + 7);
  }

  doc.setFontSize(7.8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(70, 70, 70);
  doc.text("Sign: _________________", w - margin - 42, y + 7);

  y += 14;

  // 6. Instructions Box
  doc.setFillColor(253, 254, 255);
  doc.setDrawColor(210, 220, 235);
  doc.roundedRect(margin + 3, y, contentW - 6, 26, 1, 1, "FD");

  doc.setFontSize(7.8);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(190, 30, 45);
  doc.text("INSTRUCTIONS FOR CANDIDATES / परीक्षार्थियों के लिए महत्वपूर्ण निर्देश:", margin + 6, y + 5);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.2);
  doc.setTextColor(50, 50, 50);
  const instructions = [
    `1. This question booklet contains ${questions.length} questions. All questions are compulsory.`,
    "2. Each question has four options marked (1), (2), (3), and (4). Darken the corresponding bubble on the OMR sheet.",
    "3. Use only Blue or Black ball point pen to darken the OMR bubbles. Do not use gel pen or pencil.",
    "4. Ensure your Roll No. and Test Booklet No. are correctly filled and darkened in the OMR Sheet.",
    "5. Rough work must be done only in the space provided at the bottom of the pages.",
  ];
  instructions.forEach((line, idx) => {
    doc.text(line, margin + 6, y + 9.2 + idx * 3.7);
  });

  y += 29;

  // Divider line
  doc.setDrawColor(80, 80, 80);
  doc.setLineWidth(0.3);
  doc.line(margin + 3, y, w - margin - 3, y);
  y += 5;

  // Group questions by section
  const bySection = questions.reduce<Record<string, ExamQuestion[]>>((acc, q) => {
    const s = q.section?.trim() || "General";
    (acc[s] = acc[s] || []).push(q);
    return acc;
  }, {});

  for (const section of Object.keys(bySection)) {
    if (y > h - margin - 38) {
      doc.addPage();
      drawPageFrame(false);
      y = margin + 10;
    }

    doc.setFillColor(235, 240, 250);
    doc.setDrawColor(190, 205, 225);
    doc.rect(margin + 3, y, contentW - 6, 6, "FD");
    doc.setFontSize(8.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(25, 45, 85);
    doc.text(`SECTION: ${section.toUpperCase()}`, margin + 6, y + 4.2);
    y += 9;

    for (const q of bySection[section]) {
      const qPrefix = `Q.${q.q_no} `;
      const marksText = `[${q.marks} Mark${q.marks > 1 ? "s" : ""}]`;
      const qLines = doc.splitTextToSize(`${qPrefix}${q.question}`, contentW - 25);

      let cleanedOpts: string[] = [];
      let optHeight = 0;
      let optLayout2Col = false;

      if (q.options && q.options.length > 0) {
        cleanedOpts = q.options.map((opt, i) => {
          const clean = opt.replace(/^(\([A-Da-d1-4]\)|[A-Da-d1-4][.)])\s*/, "").trim();
          return `(${i + 1}) ${clean}`;
        });

        const colWidth = (contentW - 14) / 2;
        doc.setFontSize(8);
        const maxOptWidth = Math.max(...cleanedOpts.map((o) => doc.getTextWidth(o)));
        if (maxOptWidth < colWidth - 4 && cleanedOpts.length === 4) {
          optLayout2Col = true;
          optHeight = 11;
        } else {
          optHeight = cleanedOpts.length * 4.8;
        }
      }

      const totalNeeded = qLines.length * 4.2 + optHeight + 7;
      if (y + totalNeeded > h - margin - 22) {
        doc.addPage();
        drawPageFrame(false);
        y = margin + 10;
      }

      doc.setFontSize(8.8);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(20, 20, 20);
      doc.text(qLines, margin + 4, y);

      doc.setFontSize(7.2);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(110, 110, 110);
      doc.text(marksText, w - margin - 4, y, { align: "right" });

      y += qLines.length * 4.2 + 2;

      if (cleanedOpts.length > 0) {
        doc.setFontSize(8.2);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(40, 40, 40);

        if (optLayout2Col) {
          const colW = (contentW - 12) / 2;
          doc.text(cleanedOpts[0], margin + 8, y);
          doc.text(cleanedOpts[1], margin + 8 + colW, y);
          y += 5;
          doc.text(cleanedOpts[2], margin + 8, y);
          doc.text(cleanedOpts[3], margin + 8 + colW, y);
          y += 5;
        } else {
          for (const optText of cleanedOpts) {
            const splitOpt = doc.splitTextToSize(optText, contentW - 14);
            doc.text(splitOpt, margin + 8, y);
            y += splitOpt.length * 4.6;
          }
        }
      }

      y += 1.5;
      doc.setDrawColor(225, 225, 225);
      doc.setLineWidth(0.15);
      doc.line(margin + 4, y, w - margin - 4, y);
      y += 3.5;
    }
  }

  // Space for Rough Work
  if (y < h - margin - 22) {
    doc.setDrawColor(140, 140, 140);
    doc.setLineWidth(0.25);
    doc.line(margin + 3, h - margin - 22, w - margin - 3, h - margin - 22);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(110, 110, 110);
    doc.text("SPACE FOR ROUGH WORK / रफ़ कार्य के लिए स्थान", w / 2, h - margin - 18, { align: "center" });
  }

  const endPage = doc.getNumberOfPages();
  return { startPage, endPage };
}

export function exportTestPaperPDF(meta: ExamMeta, questions: ExamQuestion[], filename: string) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 10;
  const code = meta.booklet_code || "A";

  const { startPage, endPage } = renderStudentExamPages(doc, meta, questions, true);
  const totalPages = endPage - startPage + 1;

  for (let p = startPage; p <= endPage; p++) {
    doc.setPage(p);
    doc.setFontSize(7.5);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100, 100, 100);
    const subText = meta.candidate_name ? ` • Candidate: ${meta.candidate_name}` : "";
    doc.text(`Vertex Junior Academy • Set: ${code}${subText}`, margin + 3, h - margin - 3);
    doc.text(`Page ${p} of ${totalPages}`, w - margin - 3, h - margin - 3, { align: "right" });
  }

  doc.save(`${filename}.pdf`);
}

export function exportBulkTestPapersPDF(
  meta: ExamMeta,
  questions: ExamQuestion[],
  students: StudentCandidate[],
  filename: string,
  baseBookletNumber = 1158001
) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 10;

  students.forEach((student, index) => {
    const bookletNo = student.booklet_number || String(baseBookletNumber + index).padStart(7, "0");
    const bookletCode = student.booklet_code || meta.booklet_code || "A";

    const studentMeta: ExamMeta = {
      ...meta,
      booklet_number: bookletNo,
      booklet_code: bookletCode,
      candidate_name: student.name,
      candidate_roll: student.roll_number,
    };

    const { startPage, endPage } = renderStudentExamPages(doc, studentMeta, questions, index === 0);
    const totalStudentPages = endPage - startPage + 1;

    for (let p = startPage; p <= endPage; p++) {
      doc.setPage(p);
      const localP = p - startPage + 1;
      doc.setFontSize(7.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100, 100, 100);
      const rollTag = student.roll_number ? ` • Roll: ${student.roll_number}` : "";
      doc.text(
        `Vertex Junior Academy • Set: ${bookletCode} • Booklet: ${bookletNo}${rollTag} (${student.name})`,
        margin + 3,
        h - margin - 3
      );
      doc.text(`Page ${localP} of ${totalStudentPages}`, w - margin - 3, h - margin - 3, { align: "right" });
    }
  });

  doc.save(`${filename}.pdf`);
}

export function exportAnswerKeyPDF(meta: ExamMeta, questions: ExamQuestion[], filename: string) {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const code = meta.booklet_code || "A";

  doc.setDrawColor(70, 70, 70);
  doc.setLineWidth(0.4);
  doc.rect(10, 10, w - 20, 277);

  doc.setFontSize(14);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(190, 30, 45);
  doc.text("VERTEX JUNIOR ACADEMY", w / 2, 18, { align: "center" });

  doc.setFontSize(10.5);
  doc.setTextColor(30, 41, 59);
  doc.text(`${meta.title.toUpperCase()} — OFFICIAL ANSWER KEY`, w / 2, 24, { align: "center" });

  doc.setFontSize(8.2);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80, 80, 80);
  doc.text(
    `Class: ${meta.student_class}  |  Subject: ${meta.subject}  |  Set Code: ${code}  |  Total Questions: ${questions.length}  |  Max Marks: ${meta.total_marks}`,
    w / 2,
    30,
    { align: "center" }
  );

  autoTable(doc, {
    startY: 34,
    margin: { left: 14, right: 14 },
    head: [["Q.No", "Section", "Question Preview", "Correct Option (OMR)", "Marks"]],
    body: questions.map((q) => {
      let ansDisplay = q.correct_answer;
      if (ansDisplay === "1" || ansDisplay === "2" || ansDisplay === "3" || ansDisplay === "4") {
        ansDisplay = `Option (${ansDisplay})`;
      }
      return [
        `Q.${q.q_no}`,
        q.section || "General",
        q.question.length > 55 ? q.question.substring(0, 53) + "..." : q.question,
        ansDisplay,
        `${q.marks}M`,
      ];
    }),
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    headStyles: { fillColor: [190, 30, 45], textColor: [255, 255, 255], fontStyle: "bold" },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 16, halign: "center", fontStyle: "bold" },
      1: { cellWidth: 26 },
      2: { cellWidth: "auto" },
      3: { cellWidth: 38, halign: "center", fontStyle: "bold" },
      4: { cellWidth: 18, halign: "center" },
    },
  });

  doc.save(`${filename}.pdf`);
}
