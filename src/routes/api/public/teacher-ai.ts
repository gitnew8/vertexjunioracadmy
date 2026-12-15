import { createFileRoute } from "@tanstack/react-router";
import "@tanstack/react-start";

export const Route = createFileRoute("/api/public/teacher-ai")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        try {
          const body = await request.json().catch(() => ({}));
          const { messages = [], image } = body;

          const nvidiaKey = process.env.nvidia_key || process.env.NVIDIA_KEY;
          if (!nvidiaKey) {
            return new Response(
              JSON.stringify({
                error: "NVIDIA API Key (nvidia_key) not found in secrets.",
              }),
              { status: 400, headers: { "Content-Type": "application/json" } }
            );
          }

          const systemPrompt = `You are Vertex Junior Academy's Super AI Teacher Copilot (सर्व-कार्यकारी शिक्षक AI सहायक).
You assist school teachers with all academic tasks:
1. Question Papers: Create MCQs (with 4 options A, B, C, D), short/long questions, marks, and Answer Keys.
2. Photo / Image Analysis: Scan uploaded photos of questions or textbook notes, transcribe, and solve them.
3. School Notices & Circulars: Draft professional notices (PTM, Holidays, Fees, Exams) in clean Hindi & English.
4. Lesson Plans: Prepare structured daily or weekly teaching plans for any class and subject.
5. Student Remarks: Write encouraging, constructive feedback for report cards.

Always format your response with clean headings, bullet points, and numbered lists so it looks professional and is ready for PDF export.
Use Hindi + English (Hinglish) where natural and helpful for Indian school teachers.`;

          // If an image is attached use Vision-Language model, else Qwen MoE model
          const isVision = Boolean(image);
          const model = isVision ? "nvidia/nemotron-3.5-super-vl-120b-a12b" : "nvidia/nemotron-3.5-lightning-30b-a3b";

          const apiMessages: any[] = [{ role: "system", content: systemPrompt }];

          for (const m of messages) {
            apiMessages.push({ role: m.role, content: m.content });
          }

          // If photo attached to last user query
          if (isVision && apiMessages.length > 1) {
            const last = apiMessages[apiMessages.length - 1];
            last.content = [
              { type: "text", text: typeof last.content === "string" ? last.content : "Analyze this photo and assist the teacher." },
              { type: "image_url", image_url: { url: image } },
            ];
          }

          const res = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${nvidiaKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model,
              messages: apiMessages,
              temperature: 0.6,
              max_tokens: 2048,
            }),
          });

          if (!res.ok) {
            const errText = await res.text();
            return new Response(JSON.stringify({ error: `NVIDIA API Error: ${errText}` }), {
              status: res.status,
              headers: { "Content-Type": "application/json" },
            });
          }

          const json = await res.json();
          const choice = json.choices?.[0]?.message;
          const reply = choice?.content || choice?.reasoning_content || "No response generated.";

          return new Response(JSON.stringify({ success: true, reply, model }), {
            headers: { "Content-Type": "application/json" },
          });
        } catch (err: any) {
          return new Response(
            JSON.stringify({ error: err.message || "Failed to process request" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
          );
        }
      },
    },
  },
});
