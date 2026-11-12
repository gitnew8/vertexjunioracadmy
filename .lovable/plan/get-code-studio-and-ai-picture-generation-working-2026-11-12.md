# Get Code Studio and AI Picture Generation Working

## Goal
Make both student tools generate their intended result and show a useful, accurate message when a request fails.

## Work
1. Reproduce one Code Studio request and one picture request in the preview, capturing each endpoint's actual status and safe error response without exposing keys.
2. Trace each failure through the matching server route and its response handling; correct only the confirmed request, streaming, or error-reporting issue. Preserve the existing providers and model choices.
3. Verify each complete flow in the preview: generated HTML/CSS/JavaScript appears in Code Studio, and a completed image appears in AI Picture Generation. Check the latest build/runtime signals.

## Current evidence
Code Studio sends requests through the study-chat endpoint, which can use Gemini or the Lovable AI gateway. Picture generation uses a separate Lovable AI image endpoint and streaming response. No AI Gateway requests appeared in the available recent history, so the actual failure cause still needs reproduction.
