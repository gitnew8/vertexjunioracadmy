export type OmrQuestion = {
  id: string;
  q_no: number;
  section: string;
  question: string;
  options: string[] | null;
  correct_answer: string;
  marks: number;
};

export type OmrQuestionWithChoices = OmrQuestion & { choices: string[] };

const PAGE_WIDTH_MM = 210;
const PAGE_HEIGHT_MM = 297;
const MARKER_SIZE_MM = 6;

// Layout Grid Constants (Matching Coral/Red Professional OMR Layout)
const ROWS_PER_COL = 25;
const GRID_START_Y_MM = 36.0;
const GRID_ROW_HEIGHT_MM = 5.0;
const COL_START_X_MM = [74.0, 105.0, 136.0, 167.0] as const;
const BUBBLE_OFFSETS_MM = [8.5, 13.5, 18.5, 23.5] as const;

export function getOmrEligibleQuestions(questions: OmrQuestion[]): OmrQuestionWithChoices[] {
  return questions.flatMap((question) => {
    const choices = question.section === "TrueFalse" ? ["True", "False"] : question.options || [];
    if (
      (question.section !== "MCQ" && question.section !== "TrueFalse") ||
      choices.length < 2 ||
      choices.length > 4 ||
      getCorrectChoiceIndex(question, choices) === null
    ) {
      return [];
    }
    return [{ ...question, choices }];
  });
}

export function getCorrectChoiceIndex(question: OmrQuestion, choices?: string[]) {
  const availableChoices = choices || (question.section === "TrueFalse" ? ["True", "False"] : question.options || []);
  const answer = question.correct_answer.trim().toLocaleLowerCase();
  if (!answer) return null;

  const textIndex = availableChoices.findIndex((choice) => choice.trim().toLocaleLowerCase() === answer);
  if (textIndex >= 0) return textIndex;

  if (question.section === "TrueFalse") {
    if (answer === "true" || answer === "t" || answer === "1") return 0;
    if (answer === "false" || answer === "f" || answer === "2") return 1;
  }

  // Support numeric 1, 2, 3, 4
  const numMatch = answer.match(/^([1-4])(?:$|[.)\s:-])/)?.[1];
  if (numMatch) {
    const idx = parseInt(numMatch, 10) - 1;
    if (idx < availableChoices.length) return idx;
  }

  // Support letters A, B, C, D
  const letter = answer.match(/^([a-d])(?:$|[.)\s:-])/i)?.[1]?.toUpperCase();
  if (!letter) return null;
  const index = letter.charCodeAt(0) - 65;
  return index < availableChoices.length ? index : null;
}

export function getOmrChoiceValue(question: OmrQuestionWithChoices, choiceIndex: number) {
  if (question.section === "TrueFalse") return choiceIndex === 0 ? "True" : "False";
  return String(choiceIndex + 1); // 1, 2, 3, 4
}

export function gradeOmrChoices(
  questions: OmrQuestionWithChoices[],
  selected: Record<string, number | null>,
) {
  let score = 0;
  let total = 0;
  const answers: Record<string, string> = {};
  const evaluations: Record<string, { verdict: "Correct" | "Wrong"; marks: number; feedback: string }> = {};

  for (const question of questions) {
    const choiceIndex = selected[question.id] ?? null;
    const correctIndex = getCorrectChoiceIndex(question, question.choices);
    const isCorrect = choiceIndex !== null && choiceIndex === correctIndex;
    total += question.marks;
    if (isCorrect) score += question.marks;

    const answerValue = choiceIndex === null ? "" : getOmrChoiceValue(question, choiceIndex);
    answers[question.id] = isCorrect && question.section === "MCQ" && !/^[1-4a-d](?:$|[.)\s:-])/i.test(question.correct_answer.trim())
      ? question.correct_answer
      : answerValue;
    evaluations[question.id] = {
      verdict: isCorrect ? "Correct" : "Wrong",
      marks: isCorrect ? question.marks : 0,
      feedback: isCorrect ? "Correct answer. Well done!" : `Correct answer: ${question.correct_answer}.`,
    };
  }

  return { score, total, answers, evaluations };
}

export function createOmrPrintDocument(
  test: { title: string; student_class: string; subject: string },
  questions: OmrQuestionWithChoices[],
) {
  const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[character] || character;
    });

  const totalCols = 4;
  const rowsPerCol = ROWS_PER_COLUMN;

  // Build 4 columns of 25 questions each (up to 100 questions)
  const columnsHtml = Array.from({ length: totalCols }, (_, colIndex) => {
    const colQuestions = Array.from({ length: rowsPerCol }, (_, rowIndex) => {
      const qIndex = colIndex * rowsPerCol + rowIndex;
      const question = questions[qIndex];
      const qNumStr = String(qIndex + 1).padStart(3, "0");
      const isEligible = !!question;
      const choicesCount = question ? question.choices.length : 4;

      const bubblesHtml = [1, 2, 3, 4]
        .map((num) => {
          const isAvailable = isEligible ? num <= choicesCount : false;
          return `<div class="q-bubble ${isAvailable ? "" : "unavailable"}">${num}</div>`;
        })
        .join("");

      return `
        <div class="q-row ${isEligible ? "" : "empty-row"}">
          <span class="q-row-no">${qNumStr}</span>
          <div class="q-row-bubbles">${bubblesHtml}</div>
        </div>
      `;
    }).join("");

    return `
      <div class="q-column">
        <div class="q-col-header">
          <span class="qno-head">Q.No.</span>
          <div class="resp-head">
            <span>(1)</span><span>(2)</span><span>(3)</span><span>(4)</span>
          </div>
        </div>
        <div class="q-rows-list">${colQuestions}</div>
      </div>
    `;
  }).join("");

  return `<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(test.title)} — OMR Answer Sheet</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: #f1f3f5;
      font-family: Arial, Helvetica, sans-serif;
      color: #111;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      position: relative;
      width: 210mm;
      height: 297mm;
      margin: 10px auto;
      background: #ffffff;
      box-shadow: 0 4px 20px rgba(0,0,0,0.12);
      overflow: hidden;
      border: 0.6mm solid #d32f2f;
    }
    @media print {
      body { background: #fff; }
      .sheet { margin: 0; box-shadow: none; border: none; }
      .print-button { display: none !important; }
    }

    /* 4 Corner Alignment Markers */
    .marker { position: absolute; width: ${MARKER_SIZE_MM}mm; height: ${MARKER_SIZE_MM}mm; background: #111; z-index: 50; }
    .marker.tl { left: 5mm; top: 5mm; }
    .marker.tr { right: 5mm; top: 5mm; }
    .marker.bl { left: 5mm; bottom: 5mm; }
    .marker.br { right: 5mm; bottom: 5mm; }

    /* Side Timing Tracks */
    .timing-track-left {
      position: absolute;
      left: 2mm;
      top: 22mm;
      bottom: 22mm;
      width: 2.2mm;
      background: repeating-linear-gradient(to bottom, #111 0, #111 2.2mm, transparent 2.2mm, transparent 4.4mm);
    }
    .timing-track-right {
      position: absolute;
      right: 2mm;
      top: 22mm;
      bottom: 22mm;
      width: 2.2mm;
      background: repeating-linear-gradient(to bottom, #111 0, #111 2.2mm, transparent 2.2mm, transparent 4.4mm);
    }

    /* Top Red Notice Strip */
    .top-strip {
      position: absolute;
      left: 12mm;
      right: 12mm;
      top: 6.5mm;
      height: 5.2mm;
      background: #d32f2f;
      color: #fff;
      font-size: 6.5pt;
      font-weight: 700;
      line-height: 5.2mm;
      padding: 0 3mm;
      display: flex;
      justify-content: space-between;
      align-items: center;
      letter-spacing: 0.3px;
    }

    /* Header */
    .header-main {
      position: absolute;
      left: 12mm;
      right: 12mm;
      top: 13mm;
      height: 14.5mm;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 0.6mm solid #d32f2f;
      padding-bottom: 1.5mm;
    }
    .school-info h1 {
      margin: 0;
      font-size: 13pt;
      font-weight: 900;
      color: #b71c1c;
      letter-spacing: 0.6px;
      text-transform: uppercase;
    }
    .school-info p {
      margin: 1mm 0 0 0;
      font-size: 7.2pt;
      color: #333;
      font-weight: 600;
    }
    .sheet-title-badge {
      text-align: right;
    }
    .sheet-title-badge .title {
      font-size: 12pt;
      font-weight: 900;
      color: #b71c1c;
      letter-spacing: 0.5px;
    }
    .badge-copy {
      display: inline-block;
      background: #d32f2f;
      color: #fff;
      padding: 0.7mm 2.8mm;
      font-size: 6.8pt;
      font-weight: 800;
      letter-spacing: 0.6px;
      border-radius: 0.8mm;
      margin-top: 1mm;
    }

    /* Left Pane */
    .left-pane {
      position: absolute;
      left: 12mm;
      top: 29.5mm;
      width: 59mm;
      bottom: 23mm;
      border-right: 0.5mm solid #d32f2f;
      padding-right: 2.5mm;
    }

    /* Grid blocks for Roll No & Booklet */
    .grid-block {
      margin-bottom: 3.2mm;
      border: 0.35mm solid #d32f2f;
    }
    .grid-block-header {
      background: #ffebee;
      color: #b71c1c;
      font-size: 7.2pt;
      font-weight: 800;
      text-align: center;
      padding: 0.9mm 0;
      border-bottom: 0.3mm solid #d32f2f;
      letter-spacing: 0.5px;
    }
    .digits-row {
      display: flex;
      justify-content: space-around;
      padding: 1mm 0.5mm;
      background: #fff;
      border-bottom: 0.3mm solid #d32f2f;
    }
    .digit-box {
      width: 5.4mm;
      height: 5.8mm;
      border: 0.3mm solid #444;
      background: #fff;
    }
    .bubbles-matrix {
      display: flex;
      justify-content: space-around;
      padding: 0.9mm 0.5mm;
      background: #fff5f5;
    }
    .bubble-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.65mm;
    }
    .omr-bubble {
      width: 4.1mm;
      height: 4.1mm;
      border: 0.3mm solid #d32f2f;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 5.5pt;
      font-weight: 700;
      color: #b71c1c;
      background: #fff;
    }

    /* Booklet Code Box */
    .code-block {
      border: 0.35mm solid #d32f2f;
      margin-bottom: 3.2mm;
    }
    .code-row {
      display: flex;
      justify-content: space-around;
      align-items: center;
      padding: 1.4mm 1mm;
      background: #fff;
    }
    .code-item {
      display: flex;
      align-items: center;
      gap: 1.5mm;
      font-size: 7.2pt;
      font-weight: 700;
      color: #333;
    }

    /* Barcode Section */
    .barcode-section {
      border: 0.35mm solid #d32f2f;
      padding: 1.8mm;
      text-align: center;
      background: #fff;
    }
    .barcode-strip {
      display: flex;
      justify-content: center;
      align-items: flex-end;
      height: 12.5mm;
      gap: 0.5mm;
      margin-bottom: 0.8mm;
    }
    .barcode-bar {
      background: #111;
      height: 100%;
    }
    .barcode-text {
      font-size: 7pt;
      font-family: monospace;
      font-weight: 700;
      letter-spacing: 2px;
    }
    .side-warning {
      margin-top: 2.8mm;
      font-size: 6.2pt;
      font-weight: 800;
      color: #b71c1c;
      text-align: center;
      letter-spacing: 0.3px;
      border: 0.3mm dashed #d32f2f;
      padding: 1mm;
      background: #fff5f5;
      line-height: 1.3;
    }

    /* Right Questions Area (4 Columns) */
    .right-area {
      position: absolute;
      left: 74mm;
      top: 29.5mm;
      right: 12mm;
      bottom: 23mm;
    }
    .questions-container {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      column-gap: 2.2mm;
      height: 100%;
    }
    .q-column {
      border: 0.35mm solid #d32f2f;
      background: #fff;
      display: flex;
      flex-direction: column;
    }
    .q-col-header {
      background: #ffebee;
      border-bottom: 0.35mm solid #d32f2f;
      padding: 0.7mm 0.4mm;
      display: grid;
      grid-template-columns: 7.5mm 1fr;
      align-items: center;
      text-align: center;
    }
    .q-col-header .qno-head {
      font-size: 5.8pt;
      font-weight: 800;
      color: #b71c1c;
    }
    .q-col-header .resp-head {
      display: flex;
      justify-content: space-around;
      font-size: 5.4pt;
      font-weight: 800;
      color: #b71c1c;
    }
    .q-rows-list {
      flex: 1;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 0.7mm 0.4mm;
    }
    .q-row {
      display: grid;
      grid-template-columns: 7.5mm 1fr;
      align-items: center;
      height: ${GRID_ROW_HEIGHT_MM}mm;
      border-bottom: 0.15mm dotted #ffd7d7;
    }
    .q-row:last-child {
      border-bottom: none;
    }
    .q-row.empty-row {
      opacity: 0.35;
    }
    .q-row-no {
      font-size: 5.8pt;
      font-weight: 700;
      color: #333;
      text-align: center;
      font-family: monospace;
    }
    .q-row-bubbles {
      display: flex;
      justify-content: space-around;
      align-items: center;
    }
    .q-bubble {
      width: 3.7mm;
      height: 3.7mm;
      border: 0.28mm solid #d32f2f;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 5.2pt;
      font-weight: 700;
      color: #b71c1c;
      background: #fff;
    }
    .q-bubble.unavailable {
      opacity: 0.25;
      border-color: #999;
      color: #999;
    }

    /* Bottom Signatures (Clean 2-Box Strip) */
    .bottom-strip {
      position: absolute;
      left: 12mm;
      right: 12mm;
      bottom: 6.5mm;
      height: 14.5mm;
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 5mm;
    }
    .sig-box {
      border: 0.35mm solid #d32f2f;
      background: #fff;
      padding: 1.2mm 2.8mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .sig-title {
      font-size: 7pt;
      font-weight: 800;
      color: #b71c1c;
      border-bottom: 0.2mm solid #ffebee;
      padding-bottom: 0.4mm;
    }
    .sig-space {
      height: 5.5mm;
    }
    .sig-sub {
      font-size: 5.8pt;
      color: #757575;
      font-style: italic;
    }

    .print-button {
      display: block;
      margin: 18px auto;
      padding: 12px 28px;
      font-size: 14px;
      font-weight: 700;
      color: #fff;
      background: #d32f2f;
      border: none;
      border-radius: 6px;
      cursor: pointer;
      box-shadow: 0 3px 8px rgba(211,47,47,0.35);
    }
    .print-button:hover {
      background: #b71c1c;
    }
  </style>
</head>
<body>
  <main class="sheet">
    <!-- Corner Alignment Markers -->
    <div class="marker tl"></div>
    <div class="marker tr"></div>
    <div class="marker bl"></div>
    <div class="marker br"></div>

    <!-- Timing Tracks -->
    <div class="timing-track-left"></div>
    <div class="timing-track-right"></div>

    <!-- Top Red Notice -->
    <div class="top-strip">
      <span>The candidate should ensure that Roll No. and Test Booklet No. have been correctly filled.</span>
      <span>USE BLUE / BLACK BALL POINT PEN ONLY</span>
    </div>

    <!-- Header -->
    <div class="header-main">
      <div class="school-info">
        <h1>VERTEX JUNIOR ACADEMY</h1>
        <p>Title: <strong>${escapeHtml(test.title)}</strong> &nbsp;|&nbsp; Class: <strong>${escapeHtml(test.student_class)}</strong> &nbsp;|&nbsp; Subject: <strong>${escapeHtml(test.subject)}</strong> &nbsp;|&nbsp; Total Qs: <strong>${questions.length}</strong></p>
      </div>
      <div class="sheet-title-badge">
        <div class="title">OMR ANSWER SHEET</div>
        <span class="badge-copy">ORIGINAL COPY</span>
      </div>
    </div>

    <!-- Left Pane -->
    <div class="left-pane">
      <!-- Roll No -->
      <div class="grid-block">
        <div class="grid-block-header">ROLL NO.</div>
        <div class="digits-row">
          ${Array.from({ length: 7 }, () => '<div class="digit-box"></div>').join("")}
        </div>
        <div class="bubbles-matrix">
          ${Array.from({ length: 7 }, () =>
            `<div class="bubble-col">${Array.from({ length: 10 }, (_, d) => `<div class="omr-bubble">${d}</div>`).join("")}</div>`
          ).join("")}
        </div>
      </div>

      <!-- Test Booklet No -->
      <div class="grid-block">
        <div class="grid-block-header">TEST BOOKLET NO.</div>
        <div class="digits-row">
          ${Array.from({ length: 7 }, () => '<div class="digit-box"></div>').join("")}
        </div>
        <div class="bubbles-matrix">
          ${Array.from({ length: 7 }, () =>
            `<div class="bubble-col">${Array.from({ length: 10 }, (_, d) => `<div class="omr-bubble">${d}</div>`).join("")}</div>`
          ).join("")}
        </div>
      </div>

      <!-- Booklet Code -->
      <div class="code-block">
        <div class="grid-block-header">TEST BOOKLET CODE</div>
        <div class="code-row">
          <div class="code-item"><span>A</span><div class="omr-bubble">A</div></div>
          <div class="code-item"><span>B</span><div class="omr-bubble">B</div></div>
          <div class="code-item"><span>C</span><div class="omr-bubble">C</div></div>
          <div class="code-item"><span>D</span><div class="omr-bubble">D</div></div>
        </div>
      </div>

      <!-- Barcode -->
      <div class="barcode-section">
        <div class="barcode-strip">
          ${Array.from({ length: 24 }, (_, i) => `<div class="barcode-bar" style="width:${(i * 3) % 4 + 1.2}mm;"></div>`).join("")}
        </div>
        <div class="barcode-text">*VJA-${escapeHtml(test.student_class).replace(/\s+/g, "")}-2026*</div>
      </div>

      <div class="side-warning">
        Candidate MUST NOT carry ORIGINAL or OFFICE Copy
      </div>
    </div>

    <!-- Right 4-Column Answer Area -->
    <div class="right-area">
      <div class="questions-container">
        ${columnsHtml}
      </div>
    </div>

    <!-- Bottom Signatures (Point 5 excluded) -->
    <div class="bottom-strip">
      <div class="sig-box">
        <div class="sig-title">CANDIDATE'S SIGNATURE</div>
        <div class="sig-space"></div>
        <div class="sig-sub">(To be signed in running handwriting in the presence of Invigilator)</div>
      </div>
      <div class="sig-box">
        <div class="sig-title">INVIGILATOR'S SIGNATURE WITH TIME</div>
        <div class="sig-space"></div>
        <div class="sig-sub">Certified that Roll No. and Booklet No. have been verified</div>
      </div>
    </div>
  </main>

  <button class="print-button" onclick="window.print()">🖨️ Print OMR Answer Sheet</button>
</body>
</html>`;
}

type Point = { x: number; y: number };
type MarkerCandidate = Point & { area: number };

export async function scanOmrImage(file: File, questions: OmrQuestionWithChoices[]) {
  if (questions.length === 0 || questions.length > 100) {
    throw new Error("This answer sheet must contain between 1 and 100 questions.");
  }

  const image = await loadImage(file);
  const scale = Math.min(1, 1200 / Math.max(image.width, image.height));
  const width = Math.max(1, Math.round(image.width * scale));
  const height = Math.max(1, Math.round(image.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The image could not be opened for scanning.");
  context.drawImage(image, 0, 0, width, height);
  if ("close" in image && typeof image.close === "function") image.close();
  const pixels = context.getImageData(0, 0, width, height).data;
  const markers = findMarkers(pixels, width, height);
  const targetMarkers = [
    { x: (5 + MARKER_SIZE_MM / 2) / PAGE_WIDTH_MM, y: (5 + MARKER_SIZE_MM / 2) / PAGE_HEIGHT_MM },
    { x: (PAGE_WIDTH_MM - 5 - MARKER_SIZE_MM / 2) / PAGE_WIDTH_MM, y: (5 + MARKER_SIZE_MM / 2) / PAGE_HEIGHT_MM },
    { x: (PAGE_WIDTH_MM - 5 - MARKER_SIZE_MM / 2) / PAGE_WIDTH_MM, y: (PAGE_HEIGHT_MM - 5 - MARKER_SIZE_MM / 2) / PAGE_HEIGHT_MM },
    { x: (5 + MARKER_SIZE_MM / 2) / PAGE_WIDTH_MM, y: (PAGE_HEIGHT_MM - 5 - MARKER_SIZE_MM / 2) / PAGE_HEIGHT_MM },
  ];
  const transform = solveHomography(targetMarkers, markers);

  const detected: Record<string, number | null> = {};
  const multipleMarks: string[] = [];
  questions.forEach((question, index) => {
    const column = Math.floor(index / ROWS_PER_COL);
    const row = index % ROWS_PER_COL;
    if (column >= 4) return;
    const colStartX = COL_START_X_MM[column];
    const y = GRID_START_Y_MM + row * GRID_ROW_HEIGHT_MM;

    const choices = Array.from({ length: question.choices.length }, (_, choiceIndex) => {
      const bubbleOffset = BUBBLE_OFFSETS_MM[choiceIndex];
      if (bubbleOffset === undefined) return false;
      const x = colStartX + bubbleOffset;
      return sampleBubble(pixels, width, height, transform, x / PAGE_WIDTH_MM, y / PAGE_HEIGHT_MM);
    });
    const filled = choices.flatMap((isFilled, choiceIndex) => (isFilled ? [choiceIndex] : []));
    detected[question.id] = filled.length === 1 ? (filled[0] ?? null) : null;
    if (filled.length > 1) multipleMarks.push(question.id);
  });

  return { detected, multipleMarks };
}

async function loadImage(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") return createImageBitmap(file);
  return new Promise((resolve, reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("The selected photo could not be opened."));
    };
    image.src = url;
  });
}

function findMarkers(pixels: Uint8ClampedArray, width: number, height: number): [Point, Point, Point, Point] {
  const pixelCount = width * height;
  const dark = new Uint8Array(pixelCount);
  const visited = new Uint8Array(pixelCount);
  const queue = new Int32Array(pixelCount);
  const expectedSize = (width * MARKER_SIZE_MM) / PAGE_WIDTH_MM;
  for (let index = 0; index < pixelCount; index++) {
    const offset = index * 4;
    const red = pixels[offset] ?? 255;
    const green = pixels[offset + 1] ?? 255;
    const blue = pixels[offset + 2] ?? 255;
    if (red * 0.3 + green * 0.59 + blue * 0.11 < 112) dark[index] = 1;
  }

  const candidates: MarkerCandidate[] = [];
  for (let start = 0; start < pixelCount; start++) {
    if (dark[start] !== 1 || visited[start] === 1) continue;
    let head = 0;
    let tail = 0;
    queue[tail++] = start;
    visited[start] = 1;
    let minX = width;
    let maxX = 0;
    let minY = height;
    let maxY = 0;
    let area = 0;

    while (head < tail) {
      const current = queue[head++] ?? 0;
      const x = current % width;
      const y = Math.floor(current / width);
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      area++;
      const neighbors = [current - 1, current + 1, current - width, current + width];
      for (const neighbor of neighbors) {
        if (neighbor < 0 || neighbor >= pixelCount || visited[neighbor] === 1 || dark[neighbor] !== 1) continue;
        if ((neighbor === current - 1 && x === 0) || (neighbor === current + 1 && x === width - 1)) continue;
        visited[neighbor] = 1;
        queue[tail++] = neighbor;
      }
    }

    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    const ratio = boxWidth / boxHeight;
    const boxArea = boxWidth * boxHeight;
    const minSide = Math.max(5, expectedSize * 0.32);
    const maxSide = Math.max(20, expectedSize * 1.8);
    if (
      boxWidth < minSide || boxHeight < minSide || boxWidth > maxSide || boxHeight > maxSide ||
      ratio < 0.72 || ratio > 1.28 || area / boxArea < 0.66 || area < expectedSize * expectedSize * 0.1
    ) {
      continue;
    }
    candidates.push({ x: (minX + maxX) / 2, y: (minY + maxY) / 2, area });
  }

  if (candidates.length < 4) {
    throw new Error("All four sheet corners were not found. Retake a clear, upright, full-page photo.");
  }

  const pick = (score: (point: MarkerCandidate) => number, direction: "min" | "max") => {
    const ordered = [...candidates].sort((a, b) => direction === "min" ? score(a) - score(b) : score(b) - score(a));
    const result = ordered[0];
    if (!result) throw new Error("The OMR page could not be aligned. Try another photo.");
    return result;
  };
  const topLeft = pick((point) => point.x + point.y, "min");
  const topRight = pick((point) => point.x - point.y, "max");
  const bottomRight = pick((point) => point.x + point.y, "max");
  const bottomLeft = pick((point) => point.y - point.x, "max");
  const chosen = [topLeft, topRight, bottomRight, bottomLeft];
  if (new Set(chosen).size !== 4) {
    throw new Error("The OMR page could not be aligned. Keep the whole sheet in the photo.");
  }
  return chosen.map(({ x, y }) => ({ x, y })) as [Point, Point, Point, Point];
}

function solveHomography(source: Point[], destination: Point[]) {
  const matrix: number[][] = [];
  source.forEach((point, index) => {
    const target = destination[index];
    if (!target) return;
    const { x, y } = point;
    const { x: u, y: v } = target;
    matrix.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    matrix.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let column = 0; column < 8; column++) {
    let pivot = column;
    for (let row = column + 1; row < 8; row++) {
      if (Math.abs(matrix[row]?.[column] ?? 0) > Math.abs(matrix[pivot]?.[column] ?? 0)) pivot = row;
    }
    const pivotRow = matrix[pivot];
    if (!pivotRow || Math.abs(pivotRow[column] ?? 0) < 1e-10) {
      throw new Error("The page corners are too distorted to scan. Retake a photo from above.");
    }
    [matrix[column], matrix[pivot]] = [matrix[pivot] || [], matrix[column] || []];
    const currentRow = matrix[column];
    if (!currentRow) throw new Error("The page corners are too distorted to scan.");
    const divisor = currentRow[column] ?? 1;
    for (let c = column; c <= 8; c++) currentRow[c] = (currentRow[c] ?? 0) / divisor;
    for (let row = 0; row < 8; row++) {
      if (row === column) continue;
      const nextRow = matrix[row];
      if (!nextRow) continue;
      const factor = nextRow[column] ?? 0;
      for (let c = column; c <= 8; c++) nextRow[c] = (nextRow[c] ?? 0) - factor * (currentRow[c] ?? 0);
    }
  }
  const values = matrix.map((row) => row[8] ?? 0);
  return (x: number, y: number): Point => {
    const denominator = (values[6] ?? 0) * x + (values[7] ?? 0) * y + 1;
    return {
      x: (((values[0] ?? 0) * x + (values[1] ?? 0) * y + (values[2] ?? 0)) / denominator) * 1,
      y: (((values[3] ?? 0) * x + (values[4] ?? 0) * y + (values[5] ?? 0)) / denominator) * 1,
    };
  };
}

function sampleBubble(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
  transform: (x: number, y: number) => Point,
  x: number,
  y: number,
) {
  let darkCount = 0;
  let samples = 0;
  const radiusMm = 0.8;
  const radiusX = radiusMm / PAGE_WIDTH_MM;
  const radiusY = radiusMm / PAGE_HEIGHT_MM;
  for (let gy = -2; gy <= 2; gy++) {
    for (let gx = -2; gx <= 2; gx++) {
      if (gx * gx + gy * gy > 5) continue;
      const point = transform(x + (gx / 2) * radiusX, y + (gy / 2) * radiusY);
      const pixelX = Math.round(point.x);
      const pixelY = Math.round(point.y);
      if (pixelX < 0 || pixelY < 0 || pixelX >= width || pixelY >= height) continue;
      const offset = (pixelY * width + pixelX) * 4;
      const red = pixels[offset] ?? 255;
      const green = pixels[offset + 1] ?? 255;
      const blue = pixels[offset + 2] ?? 255;
      if (red * 0.3 + green * 0.59 + blue * 0.11 < 158) darkCount++;
      samples++;
    }
  }
  return samples >= 9 && darkCount / samples >= 0.28;
}
