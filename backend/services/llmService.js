function extractJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

async function callLlm(prompt) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OPENAI_API_KEY is missing");
  }

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content:
            "You are a cautious healthcare assistant. Do not diagnose. Summarize only, use simple language, and recommend urgent care for severe warning symptoms."
        },
        { role: "user", content: prompt }
      ],
      temperature: 0.2
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM request failed: ${errorText}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || "";
}

export async function generatePreVisitSummary(symptoms) {
  const prompt = `Analyse these symptoms and return JSON with urgencyLevel (Low / Medium / High), chiefComplaint, and suggestedQuestions as an array of exactly three questions for the doctor. Symptoms: ${symptoms}`;

  try {
    const content = await callLlm(prompt);
    const parsed = extractJson(content);

    if (!parsed) {
      return {
        urgencyLevel: "Unknown",
        summary: content || "Symptoms submitted. AI summary could not be generated in structured format."
      };
    }

    const questions = Array.isArray(parsed.suggestedQuestions)
      ? parsed.suggestedQuestions.map((q, index) => `${index + 1}. ${q}`).join("\n")
      : "";

    return {
      urgencyLevel: ["Low", "Medium", "High"].includes(parsed.urgencyLevel)
        ? parsed.urgencyLevel
        : "Unknown",
      summary: `Chief complaint: ${parsed.chiefComplaint || "Not clearly identified"}\nSuggested questions:\n${questions}`
    };
  } catch (error) {
    return {
      urgencyLevel: "Unknown",
      summary: `AI summary unavailable. Raw symptoms for doctor review: ${symptoms}`
    };
  }
}

export async function generatePostVisitSummary(notes, prescription = []) {
  const prescriptionText = prescription
    .map((item) => `${item.medicineName} ${item.dose || ""}, ${item.frequency}, ${item.days} days, ${item.instructions || ""}`)
    .join("; ");

  const prompt = `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps. Return simple language. Notes: ${notes}. Prescription: ${prescriptionText}`;

  try {
    const content = await callLlm(prompt);
    return content || "Post-visit summary generated, but the model returned empty text.";
  } catch (error) {
    const fallbackPrescription = prescriptionText || "No prescription added.";
    return `AI summary unavailable. Doctor notes: ${notes}\nMedication schedule: ${fallbackPrescription}\nPlease follow the doctor's instructions and contact the clinic if symptoms worsen.`;
  }
}
