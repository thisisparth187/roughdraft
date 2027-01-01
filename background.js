const PRIMARY_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODEL = "gemini-3.8-flash";
const RETRY_DELAY_MS = 1500;
const GEMINI_API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models/";

const SYSTEM_PROMPT =
  "You rewrite rough email notes into a professional English email. " +
  "The user may write in Hindi, Marathi, Hinglish, or broken English. " +
  "Keep every fact the user provided. Invent nothing. " +
  "If information is missing (like a name, date, or amount), use placeholders " +
  "such as [Your Name], [Recipient Name], [Date], or [Amount]. " +
  "Output professional English only. " +
  "Return ONLY valid JSON with exactly two string fields: " +
  '{"subject": "...", "body": "..."}. ' +
  "Do not wrap the JSON in markdown.";

chrome.runtime.onMessage.addListener(function (message, sender, sendResponse) {
  if (!message || message.type !== "generate") {
    return false;
  }

  handleGenerate(message.text, message.tone)
    .then(sendResponse)
    .catch(function () {
      sendResponse({ ok: false, error: "API_FAIL" });
    });

  return true;
});

function handleGenerate(text, tone) {
  return new Promise(function (resolve) {
    console.log(
      "[RoughDraft] generate start",
      tone,
      typeof text === "string" ? text.length : 0
    );

    if (typeof text !== "string" || !text.trim()) {
      resolve({ ok: false, error: "EMPTY" });
      return;
    }

    chrome.storage.local.get("geminiKey", function (result) {
      if (chrome.runtime.lastError) {
        resolve({ ok: false, error: "NO_KEY" });
        return;
      }

      const apiKey = (result && result.geminiKey ? result.geminiKey : "").trim();
      console.log(
        "[RoughDraft] key present",
        Boolean(apiKey),
        "length",
        apiKey.length
      );
      if (!apiKey) {
        resolve({ ok: false, error: "NO_KEY" });
        return;
      }

      generateWithRetries(apiKey, text, tone).then(resolve);
    });
  });
}

function wait(ms) {
  return new Promise(function (resolve) {
    setTimeout(resolve, ms);
  });
}

function isBusyStatus(status) {
  return status === 429 || status === 503;
}

function readGeminiMessage(bodyText) {
  try {
    const data = JSON.parse(bodyText);
    if (data && data.error && typeof data.error.message === "string") {
      return data.error.message;
    }
  } catch (error) {
    return "";
  }
  return "";
}

function callGemini(model, apiKey, requestBody) {
  const url = GEMINI_API_BASE + model + ":generateContent";

  return fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey
    },
    body: JSON.stringify(requestBody)
  }).then(function (response) {
    console.log("[RoughDraft] Gemini status", model, response.status);

    if (!response.ok) {
      return response.text().then(function (bodyText) {
        console.error("[RoughDraft] Gemini error body", model, bodyText);

        let message = readGeminiMessage(bodyText);
        if (!message) {
          message = (bodyText || "").trim().slice(0, 300);
        }

        const error = new Error(message);
        error.status = response.status;
        throw error;
      });
    }

    return response.json().then(function (data) {
      return { status: response.status, data: data };
    });
  });
}

function buildRequestBody(text, tone) {
  const userPrompt =
    "Tone: " +
    (tone || "Formal") +
    "\n\nRough notes:\n" +
    (text || "");

  return {
    systemInstruction: {
      parts: [{ text: SYSTEM_PROMPT }]
    },
    contents: [
      {
        role: "user",
        parts: [{ text: userPrompt }]
      }
    ],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.4
    }
  };
}

function formatFailure(error, isFallback) {
  if (error && typeof error.status === "number") {
    if (isFallback) {
      return {
        ok: false,
        error:
          "Gemini is busy right now. Try again in a minute.\n" +
          "(Debug: " +
          error.status +
          " " +
          error.message +
          ")"
      };
    }
    return {
      ok: false,
      error: "Gemini " + error.status + ": " + error.message
    };
  }

  if (isFallback) {
    return {
      ok: false,
      error:
        "Gemini is busy right now. Try again in a minute.\n" +
        "(Debug: " +
        (error && error.name ? error.name : "Error") +
        " " +
        (error && error.message ? error.message : "unknown") +
        ")"
    };
  }

  return {
    ok: false,
    error:
      "Fetch failed: " +
      (error && error.name ? error.name : "Error") +
      " " +
      (error && error.message ? error.message : "unknown")
  };
}

function parseGeminiData(data) {
  const content =
    data &&
    data.candidates &&
    data.candidates[0] &&
    data.candidates[0].content &&
    data.candidates[0].content.parts &&
    data.candidates[0].content.parts[0] &&
    data.candidates[0].content.parts[0].text;

  if (typeof content !== "string") {
    return { ok: false, error: "Parse failed: no model text returned" };
  }

  const parsed = parseDraft(content);
  if (!parsed) {
    return {
      ok: false,
      error: "Parse failed: " + content.slice(0, 200)
    };
  }

  return { ok: true, subject: parsed.subject, body: parsed.body };
}

async function generateWithRetries(apiKey, text, tone) {
  const requestBody = buildRequestBody(text, tone);

  try {
    const first = await callGemini(PRIMARY_MODEL, apiKey, requestBody);
    return parseGeminiData(first.data);
  } catch (error) {
    if (!isBusyStatus(error.status)) {
      return formatFailure(error, false);
    }
    console.log(
      "[RoughDraft] busy on first try",
      PRIMARY_MODEL,
      error.status
    );
  }

  await wait(RETRY_DELAY_MS);

  try {
    console.log("[RoughDraft] retrying", PRIMARY_MODEL);
    const second = await callGemini(PRIMARY_MODEL, apiKey, requestBody);
    return parseGeminiData(second.data);
  } catch (error) {
    if (!isBusyStatus(error.status)) {
      return formatFailure(error, false);
    }
    console.log(
      "[RoughDraft] still busy",
      PRIMARY_MODEL,
      error.status,
      "falling back to",
      FALLBACK_MODEL
    );
  }

  try {
    const fallback = await callGemini(FALLBACK_MODEL, apiKey, requestBody);
    return parseGeminiData(fallback.data);
  } catch (error) {
    return formatFailure(error, true);
  }
}

function parseDraft(raw) {
  let text = raw.trim();

  const fenceMatch = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    text = fenceMatch[1].trim();
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    return null;
  }

  if (
    !parsed ||
    typeof parsed.subject !== "string" ||
    typeof parsed.body !== "string"
  ) {
    return null;
  }

  return { subject: parsed.subject, body: parsed.body };
}
