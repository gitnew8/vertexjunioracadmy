import { createFileRoute } from "@tanstack/react-router";

type OCRRequest = {
  image?: string;
  language?: "hin" | "eng" | "hi" | "en";
};

type OCRSpaceResponse = {
  IsErroredOnProcessing?: boolean;
  ErrorMessage?: string[] | string;
  ParsedResults?: Array<{
    ParsedText?: string;
    ErrorMessage?: string;
  }>;
};

type LovableAIResponse = {
  choices?: Array<{
    message?: {
      content?: string | Array<{ type?: string; text?: string }>;
    };
  }>;
};

function cleanText(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}

function extractDataUri(image: string): string {
  const value = image.trim();
  if (/^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(value)) {
    return value;
  }
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(value)) {
    return `data:image/jpeg;base64,${value}`;
  }
  throw new Error("A valid base64 image data URI is required.");
}

async function extractWithOCRSpace(
  image: string,
  language: "hin" | "eng",
  apiKey: string,
): Promise<string> {
  const formData = new FormData();
  formData.append("base64Image", image);
  formData.append("language", language);
  formData.append("OCREngine", "2"); // Engine 2 is best for Indian languages & numbers
  formData.append("isTable", "false");
  formData.append("scale", "true");

  const response = await fetch("https://api.ocr.space/parse/image", {
    method: "POST",
    headers: {
      apikey: apiKey,
    },
    body: formData,
  });

  if (!response.ok) {
    throw new Error(`OCR.space returned HTTP ${response.status}.`);
  }

  const result = (await response.json()) as OCRSpaceResponse;

  if (result.IsErroredOnProcessing) {
    const message = Array.isArray(result.ErrorMessage)
      ? result.ErrorMessage.join(" ")
      : result.ErrorMessage;
    throw new Error(message || "OCR.space processing failed.");
  }

  const text = (result.ParsedResults ?? [])
    .map((item) => item.ParsedText ?? "")
    .filter(Boolean)
    .join("\n");

  const cleaned = cleanText(text);
  if (!cleaned) {
    throw new Error("OCR.space returned no readable text.");
  }

  return cleaned;
}

async function extractWithLovableAI(
  image: string,
  language: "hin" | "eng",
  apiKey: string,
): Promise<string> {
  const response = await fetch(
    "https://ai.gateway.lovable.dev/v1/chat/completions",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text:
                  language === "hin"
                    ? "Extract all visible text from this image exactly as written. Preserve Hindi and English characters, numbers, punctuation, and reading order. Do not translate, summarize, explain, or add commentary. Return only the extracted text."
                    : "Extract all visible text from this image exactly as written. Preserve English characters, numbers, punctuation, and reading order. Do not translate, summarize, explain, or add commentary. Return only the extracted text.",
              },
              {
                type: "image_url",
                image_url: {
                  url: image,
                },
              },
            ],
          },
        ],
        temperature: 0,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Lovable AI returned HTTP ${response.status}.`);
  }

  const result = (await response.json()) as LovableAIResponse;
  const content = result.choices?.[0]?.message?.content;

  const text =
    typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content
            .filter((item) => item.type === "text" && typeof item.text === "string")
            .map((item) => item.text!)
            .join("\n")
        : "";

  const cleaned = cleanText(text);
  if (!cleaned) {
    throw new Error("Lovable AI returned no readable text.");
  }

  return cleaned;
}

export const Route = createFileRoute("/api/public/reading-ocr")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = (await request.json()) as OCRRequest;

          if (typeof body.image !== "string" || !body.image.trim()) {
            return Response.json(
              { error: "An image is required." },
              { status: 400 },
            );
          }

          // Handles both "hi"/"hin" and "en"/"eng" correctly
          const language: "hin" | "eng" =
            body.language === "hin" || body.language === "hi" ? "hin" : "eng";

          let image: string;
          try {
            image = extractDataUri(body.image);
          } catch {
            return Response.json(
              { error: "Invalid image data. Provide a base64 image data URI." },
              { status: 400 },
            );
          }

          const ocrSpaceKey = process.env.OCR_SPACE_API_KEY?.trim();
          const lovableApiKey = process.env.LOVABLE_API_KEY?.trim();

          // 1. First Priority: OCR.space (0 AI token cost)
          if (ocrSpaceKey) {
            try {
              const text = await extractWithOCRSpace(
                image,
                language,
                ocrSpaceKey,
              );
              return Response.json({ text });
            } catch (error) {
              console.error(
                "OCR.space failed; attempting Lovable AI fallback:",
                error instanceof Error ? error.message : "Unknown error",
              );
            }
          }

          // 2. Second Priority / Fallback: Lovable AI Vision
          if (lovableApiKey) {
            try {
              const text = await extractWithLovableAI(
                image,
                language,
                lovableApiKey,
              );
              return Response.json({ text });
            } catch (error) {
              console.error(
                "Lovable AI OCR fallback failed:",
                error instanceof Error ? error.message : "Unknown error",
              );
            }
          }

          return Response.json(
            {
              error:
                "OCR is temporarily unavailable. Configure OCR_SPACE_API_KEY or LOVABLE_API_KEY and try again.",
            },
            { status: 503 },
          );
        } catch (error) {
          console.error(
            "Reading OCR request failed:",
            error instanceof Error ? error.message : "Unknown error",
          );

          return Response.json(
            { error: "Unable to process the OCR request." },
            { status: 500 },
          );
        }
      },
    },
  },
});
