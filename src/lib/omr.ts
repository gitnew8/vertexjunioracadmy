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
const GRID_START_MM = 75;
const GRID_ROW_MM = 3.9;
const BUBBLE_X_MM = [44, 54, 64, 74, 137, 147, 157, 167] as const;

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
    if (answer === "true" || answer === "t") return 0;
    if (answer === "false" || answer === "f") return 1;
  }

  const letter = answer.match(/^([a-d])(?:$|[.)\s:-])/i)?.[1]?.toUpperCase();
  if (!letter) return null;
  const index = letter.charCodeAt(0) - 65;
  return index < availableChoices.length ? index : null;
}

export function getOmrChoiceValue(question: OmrQuestionWithChoices, choiceIndex: number) {
  if (question.section === "TrueFalse") return choiceIndex === 0 ? "True" : "False";
  return String.fromCharCode(65 + choiceIndex);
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
    answers[question.id] = isCorrect && question.section === "MCQ" && !/^[a-d](?:$|[.)\s:-])/i.test(question.correct_answer.trim())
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

  const marker = (position: string) => `<span class="marker ${position}" aria-hidden="true"></span>`;
  const row = (question: OmrQuestionWithChoices, index: number) => {
    const column = index < 50 ? 0 : 1;
    const rowIndex = index % 50;
    const xIndex = column * 4;
    const y = GRID_START_MM + rowIndex * GRID_ROW_MM;
    const bubbles = [0, 1, 2, 3]
      .map((choiceIndex) => {
        const isAvailable = choiceIndex < question.choices.length;
        const x = BUBBLE_X_MM[xIndex + choiceIndex] ?? 0;
        const letter = String.fromCharCode(65 + choiceIndex);
        return `<span class="choice ${isAvailable ? "" : "unavailable"}" style="left:${x}mm;top:${y}mm"><span class="bubble"></span><span class="choice-label">${letter}</span></span>`;
      })
      .join("");
    const questionX = column === 0 ? 15 : 108;
    return `<span class="q-number" style="left:${questionX}mm;top:${y}mm">${escapeHtml(String(question.q_no))}.</span>${bubbles}`;
  };

  const headers = [0, 1]
    .map((column) => {
      const xIndex = column * 4;
      const x = column === 0 ? 15 : 108;
      return `<span class="column-label" style="left:${x}mm;top:69mm">Q</span>${[0, 1, 2, 3]
        .map((choiceIndex) => `<span class="letter-header" style="left:${BUBBLE_X_MM[xIndex + choiceIndex]}mm;top:69mm">${String.fromCharCode(65 + choiceIndex)}</span>`)
        .join("")}`;
    })
    .join("");

  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(test.title)} — OMR Answer Sheet</title>
  <style>
    @page{size:A4 portrait;margin:0}
    *{box-sizing:border-box}
    html,body{margin:0;padding:0;background:#fff;color:#111;font-family:Arial,Helvetica,sans-serif}
    .sheet{position:relative;width:210mm;height:297mm;margin:0 auto;background:#fff;overflow:hidden}
    .marker{position:absolute;width:${MARKER_SIZE_MM}mm;height:${MARKER_SIZE_MM}mm;background:#111}
    .marker.tl{left:5mm;top:5mm}.marker.tr{right:5mm;top:5mm}.marker.bl{left:5mm;bottom:5mm}.marker.br{right:5mm;bottom:5mm}
    .school{position:absolute;left:15mm;top:13mm;font-size:10pt;font-weight:700}
    h1{position:absolute;left:15mm;right:15mm;top:18mm;margin:0;text-align:center;font-size:17pt;letter-spacing:1px}
    .test-title{position:absolute;left:15mm;right:15mm;top:28mm;text-align:center;font-size:10pt;font-weight:700}
    .meta{position:absolute;left:15mm;right:15mm;top:34mm;display:flex;justify-content:space-between;font-size:9pt}
    .student-fields{position:absolute;left:15mm;right:15mm;top:42mm;display:grid;grid-template-columns:1fr 54mm;gap:12mm;font-size:9pt}
    .field{height:8mm;border-bottom:.3mm solid #111;padding:0 0 1mm}
    .instructions{position:absolute;left:15mm;right:15mm;top:54mm;text-align:center;font-size:8pt}
    .column-label,.letter-header,.q-number,.choice{position:absolute}
    .column-label{font-size:7pt;font-weight:700;transform:translateY(-50%)}
    .letter-header{width:3.5mm;text-align:center;font-size:7pt;font-weight:700;transform:translate(-50%,-50%)}
    .q-number{width:8mm;text-align:right;font-size:7pt;line-height:3mm;transform:translateY(-50%)}
    .choice{height:3.4mm;display:flex;align-items:center;gap:.7mm;transform:translate(-50%,-50%)}
    .bubble{display:inline-block;width:3.1mm;height:3.1mm;border:.35mm solid #111;border-radius:50%;background:#fff}
    .choice-label{font-size:6pt;line-height:3mm}
    .choice.unavailable .bubble{border-color:#ccc}
    .choice.unavailable .choice-label{color:#aaa}
    .footer{position:absolute;left:15mm;right:15mm;bottom:12mm;text-align:center;font-size:7pt;color:#444}
    .print-button{display:block;margin:16px auto;padding:10px 18px;font:inherit}
    @media print{.print-button{display:none}.sheet{margin:0}}
  </style></head><body><main class="sheet">${marker("tl")}${marker("tr")}${marker("bl")}${marker("br")}
    <div class="school">VERTEX JUNIOR ACADEMY</div><h1>OMR ANSWER SHEET</h1>
    <div class="test-title">${escapeHtml(test.title)}</div>
    <div class="meta"><span>Class: ${escapeHtml(test.student_class)}</span><span>Subject: ${escapeHtml(test.subject)}</span><span>Questions: ${questions.length}</span></div>
    <div class="student-fields"><div class="field">Student name:</div><div class="field">Roll number:</div></div>
    <div class="instructions">Fill one circle completely using a dark pen or pencil. Do not tick or cross. Leave unanswered questions blank.</div>
    ${headers}${questions.map(row).join("")}
    <div class="footer">Keep this sheet flat and upright for scanning. Each question accepts one answer.</div>
  </main><button class="print-button" onclick="window.print()">Print OMR sheet</button></body></html>`;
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
    const column = index < 50 ? 0 : 1;
    const rowIndex = index % 50;
    const bubbleStart = column * 4;
    const y = GRID_START_MM + rowIndex * GRID_ROW_MM;
    const choices = Array.from({ length: question.choices.length }, (_, choiceIndex) => {
      const x = BUBBLE_X_MM[bubbleStart + choiceIndex];
      if (x === undefined) return false;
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